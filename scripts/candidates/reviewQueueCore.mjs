// 確認待ちの管理（2026-12-05 v438 新設・自動更新の担当）。毎日の手順（find-candidates.mjs）で、js/autoFeedCore.js の buildAutoFeed の後に使う。
// 外へはアクセスしない（すでに取ってある data/*.json・固定データ js/data・人の判断のファイル・前に公開した索引だけを読む）。
//
// 【何をするか】
// 1. 人の判断（data/review/decisions.json）を6つの状態で読む：判断なし＝未確認／needs-fix＝訂正が必要／on-hold＝保留／verified＝確認済み／registered＝登録済み／rejected＝却下。
//    v437 の4つ（registered・verified・on-hold・rejected）の行はそのまま使える（古い形も読む）。壊れた行は使わず、状況（health）に「何件目の行か」を書く
// 2. 1件ごとの「内容の印」（hash：題・日付・会場・収録曲・出典。MV は YouTube の題を使わない）を台帳に残し、
//    確認済み・登録済み・保留にした後で公式の内容が変わったら「訂正が必要」に戻して知らせる（確かめ直したら decidedOn を新しい日付にする）
// 3. 図鑑に登録済みのお知らせ（固定データの出典にある公式 NEWS）の題が公式で変わったら、点検の項目にする（例：【公演中止】が付いた）
// 4. ライブ履歴の「開催予定」の公演が、公式 SCHEDULE で中止・延期・日程の変更・見当たらない、になったら点検の項目にする
// 5. 一度見つけた未確認のお知らせ・ライブは、公式の一覧から外れても判断まで残す（retained。最長365日）。
//    図鑑に登録された（出典が固定データに入った）ものは「自動で片づいた」（resolved）に移す
// 6. 毎日の Issue（新しく見つけたもの・内容が変わったものだけ）と、確認待ちの一覧の Issue（毎日書き直す）の本文を作る。
//    外の文字（公式の題）は、@ やコメントの印などを無害にしてから書く
// 7. 状況（health）：止まっている情報源・判断のファイルの壊れた行・確認待ちの急な消え方
import { AUTO_FEED_KINDS, ITEM_STATE, QUEUE_LABELS, QUEUE_STATE, REVIEW, deriveQueueState, issueTitleOf, issueWhenOf, japanDate, stateLabelOf, validateAutoFeed } from "../../js/autoFeedCore.js";
import { autoCheckKey, isAutoFeedKey, shortKey } from "../../js/autoFeedKeys.js";
import { AUTO_LIVE_RECENT_DAYS, isKnownLiveDate, matchesSoloRecord, soloLiveRecordsFrom } from "../../js/autoLiveMv.js";
import { EVENT_STATUS, fromStoredCalendarData, validateCalendarData } from "../../js/calendarCore.js";
import { releaseTitleKey } from "../../js/officialNewsCore.js";
import { reviewHintLines } from "./reviewHints.mjs"; // 【v461 auto10】
// 【v463 queue11】主要／その他／グッズの分け方（アプリの管理者の画面と同じ1つの決まり）
import { REVIEW_CATEGORY_LABELS, REVIEW_CATEGORY_SHORT, describeCategoryCounts, reviewCategoryOf, splitByReviewCategory } from "../../js/reviewCategory.js";

export const DECISION_STATES_V438 = Object.freeze(["registered", "verified", "on-hold", "rejected", "needs-fix"]);
const LEGACY_DECISION_STATES = new Set(["registered", "verified", "on-hold", "rejected"]);
// 判断まで残す日数（初めて見つけた日から）。これを過ぎたら「期限切れ」として片づける
export const RETAIN_MAX_DAYS = 365;
// 「自動で片づいたもの」を残す日数
export const RESOLVED_KEEP_DAYS = 30;
// 図鑑に登録済みのお知らせの題を見張る記録：公式の一覧で見かけなくなってから残す日数
export const WATCH_KEEP_DAYS = 14;
// 1日にこの件数以上の未確認が「片づいた理由なし」で消えたら、読み取りの形が変わった疑いとして知らせる
export const VANISH_ALERT_COUNT = 5;
export const LIST_ISSUE_TITLE = "＝LOVE 確認待ちの一覧（毎日自動で書き直し）";
const ISSUE_MAX_LINES = 40;
const LIST_MAX_LINES_PER_GROUP = 150;
const LIST_MAX_CHARS = 60000;
const DAY_MS = 24 * 60 * 60 * 1000;

const isIsoDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(String(text ?? "")) && Number.isFinite(Date.parse(`${text}T00:00:00Z`));
const addDays = (dateText, days) => new Date(Date.parse(`${dateText}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

// ---------------- 外の文字を Issue に書くとき ----------------
// 公式の題などに @（人への通知）・HTML のコメントの印（知らせの重複防止の印を壊す）・リンクの書き方・改行があっても無害にする
export function safeIssueText(text, max = 200) {
  return String(text ?? "")
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ")
    .replace(/<!--|-->/g, "")
    .replace(/@/g, "＠")
    .replace(/`/g, "｀")
    .replace(/\]\(/g, "] (")
    .replace(/[<>]/g, (char) => (char === "<" ? "＜" : "＞"))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// ---------------- 人の判断（6つの状態） ----------------
// 戻り値：map（key → { state, decidedOn, note }）・errors（人が読める理由。何件目か）・legacyJson（v437 の buildAutoFeed に渡す4つの状態だけの形）
export function readDecisionsV438(json) {
  const map = new Map();
  const errors = [];
  if (json == null) return { map, errors, legacyJson: null };
  if (typeof json !== "object" || !Array.isArray(json.decisions)) return { map, errors: ["decisions が [ ] の一覧になっていない（判断は使わない）"], legacyJson: null };
  json.decisions.forEach((entry, index) => {
    const where = `${index + 1}件目`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return errors.push(`${where}：{ } の形ではない`);
    if (!isAutoFeedKey(entry.key)) return errors.push(`${where}：key の形が違う（例 "news:12508"・"live:1a2b3c4d"）`);
    if (!DECISION_STATES_V438.includes(entry.state)) return errors.push(`${where}（${entry.key}）：state は ${DECISION_STATES_V438.join("・")} のどれか`);
    if (entry.decidedOn !== undefined && !isIsoDate(entry.decidedOn)) return errors.push(`${where}（${entry.key}）：decidedOn は "YYYY-MM-DD" の形`);
    if (map.has(entry.key)) errors.push(`${where}（${entry.key}）：同じ key の行が前にもある（後の行を使う）`);
    map.set(entry.key, { state: entry.state, decidedOn: entry.decidedOn ?? null, note: typeof entry.note === "string" ? entry.note.slice(0, 200) : null });
  });
  const legacyJson = {
    schema: 1,
    decisions: [...map].filter(([, decision]) => LEGACY_DECISION_STATES.has(decision.state)).map(([key, decision]) => ({ key, state: decision.state, ...(decision.decidedOn ? { decidedOn: decision.decidedOn } : {}) })),
  };
  return { map, errors, legacyJson };
}

// ---------------- 内容の印 ----------------
const normalize = (text) => String(text ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();

// 公式の内容が変わったかを比べるための印。日付で変わる状態（開催日を過ぎた・発売日を過ぎた）・取得日時は入れない。
// MV は YouTube の題を入れない（YouTube のデータを30日より長く残さない約束。動画の ID と公開日だけ）
export function itemContentHash(item) {
  const facts = { kind: item?.kind ?? null, date: item?.date ?? null, url: item?.source?.url ?? null };
  if (item?.kind !== "mv") facts.title = normalize(item?.title);
  if (item?.kind === "live") {
    facts.dates = item.dates ?? [];
    facts.venues = item.detail?.venues ?? [];
    facts.notice = item.state === ITEM_STATE.CANCELLED || item.state === ITEM_STATE.POSTPONED ? item.state : null;
  }
  if (item?.kind === "release") {
    facts.typeLabel = item.detail?.typeLabel ?? null;
    facts.tracks = (item.detail?.tracks ?? []).map((track) => normalize(track?.title));
  }
  if (item?.kind === "mv") facts.videoId = item.detail?.videoId ?? null;
  return shortKey(JSON.stringify(facts));
}

// ---------------- 図鑑に登録済みのお知らせの題を見張る ----------------
const newsNumberOf = (url) => /equal-love\.jp\/news\/detail\/(\d+)/.exec(String(url ?? ""))?.[1] ?? null;

// newsData の items のうち、固定データの出典にある番号（registeredNumbers）の題を記録し、前の記録から変わったら点検の項目を作る。
// 戻り値：{ watch（索引に残す記録：印・題・日付だけ）, items（点検の項目） }
export function buildRegisteredNewsWatch({ newsData, registeredNumbers = new Set(), previousWatch = [], decisions = new Map(), now = new Date() }) {
  const nowIso = now.toISOString();
  const previous = new Map((Array.isArray(previousWatch) ? previousWatch : []).filter((entry) => isAutoFeedKey(entry?.key)).map((entry) => [entry.key, entry]));
  const watch = new Map();
  const items = [];
  for (const news of newsData?.items ?? []) {
    const number = newsNumberOf(news?.url);
    if (!number || !registeredNumbers.has(number) || typeof news.title !== "string") continue;
    const key = `news:${number}`;
    const hash = shortKey(JSON.stringify([normalize(news.title), news.publishedOn ?? null]));
    const before = previous.get(key);
    // 題は公式の表記のまま残す（比べるのは全角・半角・空白をそろえた印）
    const shown = String(news.title).replace(/\s+/g, " ").trim().slice(0, 200);
    const entry = before ? { ...before, hash, title: shown, seenAt: nowIso } : { key, hash, baseHash: hash, title: shown, baseTitle: shown, seenAt: nowIso };
    if (entry.hash === entry.baseHash) {
      delete entry.changedAt;
      entry.baseTitle = entry.title;
    } else {
      entry.changedAt = entry.changedAt ?? nowIso;
      const checkKey = autoCheckKey("source-changed", `news-${number}`);
      const decision = decisions.get(checkKey);
      const acknowledged = decision && decision.state !== "needs-fix" && decision.state !== "on-hold" && (!decision.decidedOn || decision.decidedOn >= japanDate(new Date(entry.changedAt)));
      if (acknowledged) {
        // 人が確かめた（直した・直さなくてよい）→ 今の題を新しい基準にする
        entry.baseHash = entry.hash;
        entry.baseTitle = entry.title;
        delete entry.changedAt;
      } else {
        items.push({
          key: checkKey,
          kind: "check",
          title: `図鑑に登録済みのお知らせの題が公式で変わった：「${entry.title}」（前は「${entry.baseTitle ?? "記録なし"}」）`.slice(0, 300),
          date: isIsoDate(news.publishedOn) ? news.publishedOn : null,
          state: ITEM_STATE.NEEDS_UPDATE,
          review: REVIEW.PENDING,
          memberIds: Array.isArray(news.memberIds) ? news.memberIds : [],
          songIds: [],
          detail: { file: "図鑑のうち、この記事を出典にしているもの", newsNumber: number },
          source: { label: "＝LOVE 公式サイト NEWS", url: news.url },
          fetchedAt: news.lastSeenAt ?? null,
          todo: "公式の記事を開いて、図鑑の内容（日付・名前・中止や延期など）を直すか決める。確かめたら、この印を verified（直した・直さなくてよい）で decisions.json に書く",
          links: [],
        });
      }
    }
    watch.set(key, entry);
  }
  // 今日の一覧に無い記録は、しばらく残す（一覧から外れただけのことが多い）
  for (const [key, entry] of previous) {
    if (watch.has(key)) continue;
    if (now.getTime() - Date.parse(entry.seenAt ?? "") <= WATCH_KEEP_DAYS * DAY_MS) watch.set(key, entry);
  }
  return { watch: [...watch.values()].sort((a, b) => a.key.localeCompare(b.key)), items };
}

// ---------------- ライブ履歴の「開催予定」と公式 SCHEDULE の食い違い ----------------
const CANCEL_WORDS = /中止|見合わせ/;
const POSTPONE_WORDS = /延期/;

function liveDatesOf(event) {
  const days = [];
  if (isIsoDate(event?.startDate) && isIsoDate(event?.endDate) && event.startDate <= event.endDate) {
    for (let day = event.startDate; day <= event.endDate && days.length < 40; day = addDays(day, 1)) days.push(day);
  } else if (isIsoDate(event?.startDate)) days.push(event.startDate);
  (event?.venues ?? []).forEach((venue) => isIsoDate(venue?.date) && days.push(venue.date));
  return [...new Set(days)].sort();
}

// calendarData：保存の形のままでよい。liveEvents：liveHistory.js の LIVE_EVENTS。today：日本時間の YYYY-MM-DD
export function buildLiveScheduleChecks({ calendarData, liveEvents = [], today }) {
  const calendar = calendarData ? fromStoredCalendarData(calendarData) : null;
  if (!calendar || !validateCalendarData(calendar).ok) return [];
  const coverageTo = String(calendar.coverage?.to ?? "");
  const items = [];
  for (const event of liveEvents) {
    if (event?.status !== "announced") continue;
    const days = liveDatesOf(event);
    if (!days.length || days[days.length - 1] < today) continue; // 過ぎた公演は別の点検（開催日を過ぎた）
    if (!coverageTo || days[days.length - 1].slice(0, 7) > coverageTo) continue; // 公式の予定表をまだ読んでいない月
    const hits = (calendar.events ?? []).filter((entry) => entry?.category === "live" && Array.isArray(entry.dates) && entry.dates.some((date) => days.includes(date)));
    const reasons = [];
    if (!hits.length) reasons.push("その日のライブが公式の予定表に見当たらない（日程の変更・取り下げの可能性）");
    if (hits.some((entry) => entry.status === EVENT_STATUS.CANCELLED || CANCEL_WORDS.test(entry.title ?? ""))) reasons.push("公式の予定表に「中止」の印");
    if (hits.some((entry) => entry.status === EVENT_STATUS.POSTPONED || POSTPONE_WORDS.test(entry.title ?? ""))) reasons.push("公式の予定表に「延期」の印");
    if (hits.some((entry) => entry.status === EVENT_STATUS.CHANGED)) reasons.push("公式の予定表で日時が変わった");
    if (hits.length && hits.every((entry) => entry.missing === true)) reasons.push("公式の予定表から消えた");
    if (!reasons.length) continue;
    items.push({
      key: autoCheckKey("live-schedule", String(event.id).replace(/[^A-Za-z0-9_.-]/g, "-").slice(0, 80)),
      kind: "check",
      title: `「${normalize(event.title)}」：${reasons.join("・")}`.slice(0, 300),
      date: days[0],
      state: ITEM_STATE.NEEDS_UPDATE,
      review: REVIEW.PENDING,
      memberIds: [],
      songIds: [],
      detail: { file: "js/data/liveHistory.js", id: event.id, scheduleUrls: hits.map((entry) => entry.url).filter(Boolean).slice(0, 5) },
      source: { label: "＝LOVE 公式サイト SCHEDULE", url: hits.find((entry) => /^https:\/\//.test(entry.url ?? ""))?.url ?? null },
      fetchedAt: calendar.fetchedAt ?? null,
      todo: "公式の発表で確かめて、liveHistory.js の日程・状態を直すか決める（勝手に中止・延期にはしない）",
      links: [{ type: "open", screen: "liveHistory", params: {}, label: "ライブ履歴で見る" }],
    });
  }
  return items;
}

// ---------------- 確認待ちの管理を当てる ----------------
function decidedMarkOf(decision) {
  return decision ? `${decision.state}|${decision.decidedOn ?? "-"}` : null;
}

// 消えた項目が「図鑑に登録された」か（固定データに同じものが入った）
function resolvedHow(item, { registeredNumbers, fixed, today }) {
  if (item.kind === "news") return registeredNumbers.has(newsNumberOf(item.source?.url)) ? "registered-auto" : null;
  if (item.kind === "live") return (item.dates ?? [item.date]).some((date) => isKnownLiveDate(date, fixed.liveEvents ?? [])) ? "registered-auto" : null;
  if (item.kind === "song") return (fixed.songs ?? []).some((song) => releaseTitleKey(song.title) && releaseTitleKey(song.title) === releaseTitleKey(item.title)) ? "registered-auto" : "gone";
  if (item.kind === "release") {
    const id = /discography\/detail\/(\d+)/.exec(String(item.source?.url ?? ""))?.[1];
    return id && fixed.knownDiscographyIds?.has(Number(id)) ? "registered-auto" : "gone";
  }
  if (item.kind === "check") return "fixed";
  if (item.kind === "mv") return "gone";
  return "gone";
}

// 消えた未確認のお知らせ・ライブを残す理由（null なら残さない）
function retainReason(item, { newsData, today }) {
  if (item.kind === "news") {
    const dates = (newsData?.items ?? []).map((news) => news.publishedOn).filter(isIsoDate).sort();
    return dates.length && String(item.date ?? "") < dates[0] ? "aged-out" : "missing-from-source";
  }
  if (item.kind === "live") {
    const last = (item.dates ?? [item.date]).filter(isIsoDate).sort().pop();
    return last && last < addDays(today, -AUTO_LIVE_RECENT_DAYS) ? "aged-out" : "missing-from-source";
  }
  return null;
}

const RETAIN_LABELS = { "aged-out": "公式の一覧から外れた（古くなった）", "missing-from-source": "公式サイトで見当たらなくなった" };
const RESOLVED_LABELS = { "registered-auto": "図鑑に登録された（出典・日付が固定データに入った）", fixed: "図鑑が直った（点検の条件が消えた）", gone: "自動の一覧から消えた", decided: "判断が書かれた", expired: "判断の無いまま365日たった" };

// 入力：data / report（buildAutoFeed の結果）、decisions（readDecisionsV438 の map）、decisionErrors、previousFeed、
//       registeredNumbers（固定データの出典の公式 NEWS 番号）、newsData・calendarData（今日の取得）、fixed（{ songs, liveEvents, knownDiscographyIds }）、trigger、now
//       （台帳の拡張〈印・判断の基準〉は、buildAutoFeed が残した台帳の行〈180日〉に重ねて引き継ぐ）
// 戻り値：{ data（索引。queue・hash・health・resolved・watch・run を足したもの）, notice（毎日の Issue 用）}
export function applyReviewQueue({ data: built, report, decisions = new Map(), decisionErrors = [], previousFeed = null, registeredNumbers = new Set(), newsData = null, calendarData = null, fixed = {}, trigger = null, now = new Date() }) {
  const nowIso = now.toISOString();
  const today = japanDate(now);
  const previousValid = previousFeed && validateAutoFeed(previousFeed, { now }).ok ? previousFeed : null;
  const baseline = !previousValid;
  const previousLedger = new Map((previousValid?.ledger ?? []).map((entry) => [entry.key, entry]));
  const hiddenKeys = new Set(built.hiddenKeys ?? []);
  const rejectedKeys = new Set(built.rejectedKeys ?? []);
  const resolvedToday = [];
  // 0) 個人の活動に登録済みの1回きりの公演（ソロ公演など。ライブ履歴の範囲の外）は、ライブの確認待ちにしない（図鑑に登録済みとして片づける）
  const soloRecords = soloLiveRecordsFrom(fixed.memberActivities ?? []);
  const soloKeys = new Set(built.items.filter((item) => item.kind === "live" && matchesSoloRecord(item.title, item.dates ?? [item.date], soloRecords)).map((item) => item.key));
  soloKeys.forEach((key) => {
    hiddenKeys.add(key);
    if (!previousValid?.resolved?.some((entry) => entry.key === key)) resolvedToday.push({ key, how: "registered-auto", at: nowIso });
  });
  const data = { ...built, items: built.items.filter((item) => !soloKeys.has(item.key)) };
  const todayKeys = new Set([...data.items.map((item) => item.key), ...soloKeys]);

  // 1) 点検を足す（登録済みのお知らせの題の変化・ライブ履歴と公式 SCHEDULE の食い違い）
  const watched = buildRegisteredNewsWatch({ newsData, registeredNumbers, previousWatch: previousValid?.watch ?? [], decisions, now });
  const extra = [...watched.items, ...buildLiveScheduleChecks({ calendarData, liveEvents: fixed.liveEvents ?? [], today })].filter((item) => !todayKeys.has(item.key));

  // 2) 消えた未確認：図鑑に入ったものは「片づいた」、お知らせ・ライブは判断まで残す
  const retained = [];
  let vanishedUnexplained = 0;
  for (const old of previousValid?.items ?? []) {
    if (todayKeys.has(old.key) || extra.some((item) => item.key === old.key)) continue;
    if (old.kind === "mv" && (!old.expiresAt || Date.parse(old.expiresAt) <= now.getTime())) continue; // YouTube の30日
    const oldQueue = deriveQueueState(old);
    if (oldQueue !== QUEUE_STATE.UNREVIEWED && oldQueue !== QUEUE_STATE.NEEDS_FIX) continue;
    const decision = decisions.get(old.key);
    if (decision) {
      if (decision.state !== "needs-fix") {
        resolvedToday.push({ key: old.key, how: "decided", at: nowIso });
        continue;
      }
    }
    const how = resolvedHow(old, { registeredNumbers, fixed, today });
    if (how) {
      resolvedToday.push({ key: old.key, how, at: nowIso });
      continue;
    }
    const reason = retainReason(old, { newsData, today });
    if (!reason) continue;
    if (now.getTime() - Date.parse(old.firstSeenAt ?? nowIso) > RETAIN_MAX_DAYS * DAY_MS) {
      resolvedToday.push({ key: old.key, how: "expired", at: nowIso });
      continue;
    }
    if (!old.retained) vanishedUnexplained += reason === "missing-from-source" ? 1 : 0;
    const { decision: _decision, carriedOver: _carried, ...rest } = old;
    retained.push({ ...rest, review: old.kind === "news" ? REVIEW.PENDING : REVIEW.AUTO, retained: { reason, since: old.retained?.since ?? nowIso } });
  }

  // 3) 足した点検・残した項目に、人の判断を当てる（却下は外す）
  const decorate = (item) => {
    const decision = decisions.get(item.key);
    if (decision?.state === "rejected") {
      rejectedKeys.add(item.key);
      hiddenKeys.add(item.key);
      return null;
    }
    if (decision && LEGACY_DECISION_STATES.has(decision.state)) {
      if (decision.state === REVIEW.REGISTERED) hiddenKeys.add(item.key);
      return { ...item, review: decision.state, decision: { state: decision.state, decidedOn: decision.decidedOn } };
    }
    return item;
  };
  const items = [...data.items, ...extra.map(decorate).filter(Boolean), ...retained.map(decorate).filter(Boolean)];

  // 4) 内容の印・6つの状態・台帳
  const ledger = new Map((data.ledger ?? []).map((entry) => [entry.key, { ...(previousLedger.get(entry.key) ?? {}), ...entry }]));
  const newItems = baseline ? [] : [...(report?.newItems ?? [])];
  const newKeys = new Set(newItems.map((item) => item.key));
  const recheckItems = [];
  const changedItems = [];
  for (const item of items) {
    const before = previousLedger.get(item.key);
    const hash = itemContentHash(item);
    const decision = decisions.get(item.key);
    const entry = { ...(ledger.get(item.key) ?? {}), key: item.key, firstSeenAt: before?.firstSeenAt ?? item.firstSeenAt ?? nowIso, lastSeenAt: nowIso, hash };
    delete entry.title; // 台帳に題は入れない（YouTube の題を残さない約束）
    item.firstSeenAt = entry.firstSeenAt;
    item.lastSeenAt = item.retained ? item.lastSeenAt ?? nowIso : nowIso;
    item.hash = hash;
    let queue = QUEUE_STATE.UNREVIEWED;
    if (decision?.state === "needs-fix") {
      queue = QUEUE_STATE.NEEDS_FIX;
      item.review = REVIEW.PENDING;
      delete entry.decidedMark;
      delete entry.decidedHash;
      delete entry.changedAt;
    } else if (decision && LEGACY_DECISION_STATES.has(decision.state)) {
      const mark = decidedMarkOf(decision);
      if (!before || before.decidedMark !== mark || !before.decidedHash) {
        // 判断を初めて見た・書き直された（確かめ直した）→ 今の内容を基準にする
        entry.decidedMark = mark;
        entry.decidedHash = hash;
        delete entry.changedAt;
      } else if (before.decidedHash !== hash) {
        entry.changedAt = before.changedAt ?? nowIso;
        if (!before.changedAt) recheckItems.push(item);
      } else delete entry.changedAt;
      queue = entry.changedAt ? QUEUE_STATE.NEEDS_FIX : decision.state;
      if (entry.changedAt) {
        item.changedAt = entry.changedAt;
        item.review = REVIEW.PENDING;
      }
    } else {
      delete entry.decidedMark;
      delete entry.decidedHash;
      if (before?.hash && before.hash !== hash && !baseline) {
        entry.changedAt = nowIso;
        if (!newKeys.has(item.key)) changedItems.push(item);
      } else if (before?.changedAt && before.hash === hash) entry.changedAt = before.changedAt;
      if (entry.changedAt) item.changedAt = entry.changedAt;
      // 足した点検で、前の日に無かったもの → 新しく見つけたもの
      if (!baseline && !before && !newKeys.has(item.key) && !item.retained && extra.some((added) => added.key === item.key)) {
        newItems.push(item);
        newKeys.add(item.key);
      }
    }
    item.queue = queue;
    ledger.set(item.key, entry);
  }

  // 5) 自動で片づいたもの（最近30日）
  const keepFrom = now.getTime() - RESOLVED_KEEP_DAYS * DAY_MS;
  const resolvedMap = new Map((Array.isArray(previousValid?.resolved) ? previousValid.resolved : []).filter((entry) => isAutoFeedKey(entry?.key) && Date.parse(entry.at ?? "") >= keepFrom).map((entry) => [entry.key, entry]));
  resolvedToday.forEach((entry) => resolvedMap.set(entry.key, entry));
  items.forEach((item) => resolvedMap.delete(item.key));

  // 6) 状況（health）
  const alerts = [...(report?.alerts ?? [])];
  decisionErrors.slice(0, 10).forEach((error) => alerts.push(`判断のファイル（data/review/decisions.json）の行が読めない：${error}`));
  if (vanishedUnexplained >= VANISH_ALERT_COUNT) alerts.push(`未確認のお知らせ・ライブが ${vanishedUnexplained} 件、理由なく公式の一覧から消えた（読み取りの形が変わった可能性。項目は判断まで残しています）`);

  items.sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.key.localeCompare(b.key));
  const out = {
    ...data,
    items,
    hiddenKeys: [...hiddenKeys].sort(),
    rejectedKeys: [...rejectedKeys].sort(),
    ledger: [...ledger.values()].sort((a, b) => a.key.localeCompare(b.key)),
    watch: watched.watch,
    resolved: [...resolvedMap.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)) || a.key.localeCompare(b.key)),
    health: { ok: alerts.length === 0, alerts },
    run: { trigger: typeof trigger === "string" && trigger ? trigger.slice(0, 20) : null },
  };
  const undecided = items.filter((item) => item.queue === QUEUE_STATE.UNREVIEWED || item.queue === QUEUE_STATE.NEEDS_FIX);
  return { data: out, notice: { newItems, recheckItems, changedItems, undecided, baseline } };
}

// ---------------- Issue の本文 ----------------
// 【v463 ytp11】日付の書き方は js/autoFeedCore.js の issueWhenOf（MV は YouTube API の公開日なので書かない）
function whenOf(item) {
  return issueWhenOf(item);
}

function groupLabelOf(item) {
  if (item.kind === "news") return `お知らせ（${(item.detail?.topicLabels ?? [])[0] ?? "その他"}）`;
  return AUTO_FEED_KINDS[item.kind] ?? item.kind;
}

function itemLine(item, { withTodo = true, hints = false, now = new Date() } = {}) {
  const lines = [`- 【${item.key}】［${stateLabelOf(item) || "—"}］${safeIssueText(issueTitleOf(item))}（${whenOf(item)}）`];
  if (withTodo && item.todo) lines.push(`  すること：${safeIssueText(item.todo, 160)}`);
  if (/^https:\/\//.test(item.source?.url ?? "")) lines.push(`  出典：${safeIssueText(item.source.url, 300)}`);
  // 【v461 auto10】反映先（入れるとどの機能に出るか）と、decisions.json に貼る判断の1行（scripts/candidates/reviewHints.mjs）
  if (hints) lines.push(...reviewHintLines(item, { now }));
  return lines;
}

// 種類ごとにまとめて並べる（グッズのお知らせが多い日も読みやすく）。
// budget：{ left }（この呼び出しで並べてよい残りの件数。並べた分だけ減らす）。見出しの件数は、並べきれなくても本当の件数
function groupedLines(list, budget, options, { heading = "###", prefix = "" } = {}) {
  const groups = new Map();
  list.forEach((item) => {
    const label = groupLabelOf(item);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(item);
  });
  const lines = [];
  for (const [label, entries] of groups) {
    lines.push("", `${heading} ${prefix}${label}（${entries.length}件）`);
    for (const item of entries) {
      if (budget.left <= 0) break;
      lines.push(...itemLine(item, options));
      budget.left -= 1;
    }
  }
  return lines;
}

// 【v463 queue11】グッズの知らせの1行（毎日の知らせ）
export const GOODS_NOTICE_LEAD = (count) => `グッズのお知らせ ${count}件（一覧の Issue の最後にあります）`;

// 【v463 queue11】毎日の知らせの1つの節：主要 → その他 は今まで通り1件ずつ、グッズは1行と畳んだ一覧（<details>）。
// flat：種類の見出しを付けずに並べる（再確認・内容が変わったもの。今までも見出しなし）
function categorizedNoticeLines(list, max, options, { flat = false } = {}) {
  const split = splitByReviewCategory(list);
  const lines = [];
  const shownBudget = { left: max };
  const flatLines = (entries, budget, prefix = "") => {
    const out = [];
    entries.forEach((item) => {
      if (budget.left <= 0) return;
      const [first, ...rest] = itemLine(item, options);
      out.push(prefix ? first.replace(/^- /, `- ${prefix}`) : first, ...rest);
      budget.left -= 1;
    });
    return out;
  };
  if (flat) {
    lines.push(...flatLines(split.main, shownBudget), ...flatLines(split.other, shownBudget, "（その他）"));
  } else {
    lines.push(...groupedLines(split.main, shownBudget, options));
    if (split.other.length) lines.push(...groupedLines(split.other, shownBudget, options, { prefix: "その他・" }));
  }
  const notShown = split.main.length + split.other.length - (max - Math.max(0, shownBudget.left));
  if (notShown > 0) lines.push("", `ほか ${notShown}件（一覧の Issue・アプリの管理者の画面）`);
  if (split.goods.length) {
    const goodsBudget = { left: max };
    lines.push("", GOODS_NOTICE_LEAD(split.goods.length), "", "<details>", `<summary>グッズのお知らせ ${split.goods.length}件を開く</summary>`);
    lines.push(...(flat ? ["", ...flatLines(split.goods, goodsBudget)] : groupedLines(split.goods, goodsBudget, options)));
    if (split.goods.length > max) lines.push("", `ほか ${split.goods.length - max}件（一覧の Issue・アプリの管理者の画面）`);
    lines.push("", "</details>");
  }
  return lines;
}

export function noticeKeyOf(notice) {
  const parts = [...(notice?.newItems ?? []).map((item) => `n:${item.key}`), ...(notice?.recheckItems ?? []).map((item) => `r:${item.key}:${item.hash}`), ...(notice?.changedItems ?? []).map((item) => `c:${item.key}:${item.hash}`)].sort();
  return shortKey(parts.length ? parts.join("|") : `baseline:${notice?.undecided?.length ?? 0}`);
}

// 毎日の知らせ（＝LOVE 最新情報の Issue に足すコメント）：新しく見つけたもの・内容が変わったものだけ。無ければ空文字
export function describeDailyNotice(notice, { runUrl = "" } = {}) {
  const lines = [];
  const fresh = notice?.newItems ?? [];
  const recheck = notice?.recheckItems ?? [];
  const changed = notice?.changedItems ?? [];
  // 【v463 queue11】どの節も、主要 → その他 を1件ずつ、グッズは「グッズのお知らせ N件」の1行と畳んだ一覧にする。
  //   知らせを出すかどうか（下の !lines.length）と、重ねない印（noticeKeyOf）は今までと同じ
  if (fresh.length) {
    lines.push("", `## 確認待ち：新しく見つけたもの ${fresh.length}件（${describeCategoryCounts(fresh)}）`, "公式サイト・公式 YouTube から自動で見つけた、アプリの図鑑にまだ無いものです（図鑑には自動で入れていません）。");
    lines.push(...categorizedNoticeLines(fresh, ISSUE_MAX_LINES, { hints: true }));
  }
  if (recheck.length) {
    lines.push("", `## 公式の内容が変わったもの（確認済み・登録済みの再確認）${recheck.length}件`, "判断のあとで、公式の題・日付・会場・収録曲などが変わりました。確かめたら decisions.json の decidedOn を今日の日付に書き換えてください（直す必要があるときは state を needs-fix に）。");
    lines.push(...categorizedNoticeLines(recheck, ISSUE_MAX_LINES, { withTodo: false }, { flat: true }));
  }
  if (changed.length) {
    lines.push("", `## 未確認のまま内容が変わったもの ${changed.length}件`);
    lines.push(...categorizedNoticeLines(changed, ISSUE_MAX_LINES, { withTodo: false }, { flat: true }));
  }
  if (!lines.length && notice?.baseline && (notice?.undecided?.length ?? 0) > 0) {
    lines.push("", `## 確認待ち：${notice.undecided.length}件（前の記録が読めなかったので、今回は件数だけ）`, describeCategoryCounts(notice.undecided));
  }
  if (!lines.length) return "";
  const undecided = notice?.undecided?.length ?? 0;
  lines.push("", `まだ判断していないもの：${describeCategoryCounts(notice?.undecided ?? [])}（合計 ${undecided}件）。全部の一覧は Issue「${LIST_ISSUE_TITLE}」と、アプリ（フレンド → バックアップ管理 → 自動更新の状況・確認待ち）にあります。`);
  lines.push("判断は `data/review/decisions.json` に、【 】の中の印と state（registered＝図鑑に登録した／verified＝確かめた／on-hold＝保留／rejected＝誤検出／needs-fix＝図鑑の訂正が必要）を書きます。");
  if (runUrl) lines.push("", `実行の記録：${safeIssueText(runUrl, 300)}`);
  lines.push("", `<!-- auto-feed-key:${noticeKeyOf(notice)} -->`);
  return `\n${lines.join("\n")}\n`;
}

// 確認待ちの一覧（毎日書き直す Issue の本文）。中身が前と同じなら同じ印（review-list-key）
export function describeQueueList(data, { runUrl = "", now = new Date() } = {}) {
  const items = data?.items ?? [];
  const byQueue = (state) => items.filter((item) => deriveQueueState(item) === state);
  const needsFix = byQueue(QUEUE_STATE.NEEDS_FIX);
  const unreviewed = byQueue(QUEUE_STATE.UNREVIEWED);
  const onHold = byQueue(QUEUE_STATE.ON_HOLD);
  const counts = [QUEUE_STATE.UNREVIEWED, QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.ON_HOLD, QUEUE_STATE.VERIFIED, QUEUE_STATE.REGISTERED].map((state) => `${QUEUE_LABELS[state]} ${byQueue(state).length}`);
  counts.push(`${QUEUE_LABELS.rejected} ${(data?.rejectedKeys ?? []).length}`);
  // 【v463 queue11】主要／その他／グッズに分ける（判断の要る3つの状態：訂正が必要・未確認・保留）。合計は元の件数と同じ
  const active = [...needsFix, ...unreviewed, ...onHold];
  const split = splitByReviewCategory(active);
  const stateCounts = (list) => [QUEUE_STATE.UNREVIEWED, QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.ON_HOLD].map((state) => `${QUEUE_LABELS[state]} ${list.filter((item) => deriveQueueState(item) === state).length}`).join("・");
  const categoryCount = (category) => `${category === "main" ? REVIEW_CATEGORY_LABELS.main : REVIEW_CATEGORY_SHORT[category]} ${split[category].length}件（${stateCounts(split[category])}）`;
  const lines = [
    `## ${LIST_ISSUE_TITLE}`,
    "",
    "毎日の自動更新が、この本文を書き直します（コメントは増やしません）。新しく見つけたものの知らせは「＝LOVE 最新情報の自動取得：確認が必要です」の Issue に出ます。",
    "判断のしかた：`data/review/decisions.json` の decisions に `{ \"key\": \"news:12509\", \"state\": \"verified\", \"decidedOn\": \"YYYY-MM-DD\" }` の形で1行足します。state は registered（図鑑に登録した）・verified（確かめた）・on-hold（保留）・rejected（誤検出）・needs-fix（図鑑の訂正が必要）。",
    "",
    `数：${["main", "other", "goods"].map(categoryCount).join("／")}`,
    `全体の数：${counts.join("・")}`,
    "主要（ライブ・新曲・出演など）を先に並べ、グッズのお知らせは消さずに一番下にまとめています（畳んだ欄）。",
    `最後に書き直した日：${japanDate(now)}${runUrl ? `（実行の記録：${safeIssueText(runUrl, 300)}）` : ""}`,
  ];
  // 分け方の中を、状態（訂正が必要・未確認・保留）の見出し、その下を種類（ライブ・点検・お知らせ（役目・出演）など）でまとめる
  const section = (title, list, { heading = "###" } = {}) => {
    if (!list.length) return;
    lines.push("", `${heading} ${title}（${list.length}件）`);
    const groups = new Map();
    list.slice(0, LIST_MAX_LINES_PER_GROUP).forEach((item) => {
      const label = groupLabelOf(item);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    });
    for (const [label, entries] of groups) {
      lines.push("", `${heading}# ${label}（${entries.length}件）`);
      entries.forEach((item) => {
        lines.push(...itemLine(item, { withTodo: item.kind === "check", hints: deriveQueueState(item) !== QUEUE_STATE.NEEDS_FIX, now })); // 【v461 auto10】点検は直す先（すること）も一覧に
        const notes = [];
        if (item.changedAt) notes.push(`公式の内容が変わった（${japanDate(new Date(item.changedAt))}）`);
        if (item.retained) notes.push(`${RETAIN_LABELS[item.retained.reason] ?? item.retained.reason}・判断まで残しています`);
        if (item.detail?.suggestedFile) notes.push(`入れる先の目安：${safeIssueText(item.detail.suggestedFile, 120)}`);
        if (notes.length) lines.push(`  メモ：${notes.join("／")}`);
      });
    }
    if (list.length > LIST_MAX_LINES_PER_GROUP) lines.push(`- ほか ${list.length - LIST_MAX_LINES_PER_GROUP}件（アプリの管理者の画面・公開中の data/auto-feed.json）`);
  };
  const stateSections = (list) => {
    section("訂正が必要", list.filter((item) => deriveQueueState(item) === QUEUE_STATE.NEEDS_FIX));
    section("未確認", list.filter((item) => deriveQueueState(item) === QUEUE_STATE.UNREVIEWED));
    section("保留", list.filter((item) => deriveQueueState(item) === QUEUE_STATE.ON_HOLD));
  };
  // 1) 主要（0件の日も見出しを出す：主要に判断待ちが無いことが分かるように）
  lines.push("", `## ${REVIEW_CATEGORY_LABELS.main}（${split.main.length}件）`);
  if (split.main.length) stateSections(split.main);
  else lines.push("", "主要の確認待ちはありません。");
  // 2) その他（あるときだけ）
  if (split.other.length) {
    lines.push("", `## ${REVIEW_CATEGORY_LABELS.other}（${split.other.length}件）`);
    stateSections(split.other);
  }
  // 3) 自動で片づいたもの
  const resolved = data?.resolved ?? [];
  if (resolved.length) {
    lines.push("", `## 自動で片づいたもの（最近${RESOLVED_KEEP_DAYS}日・${resolved.length}件）`);
    resolved.slice(0, 60).forEach((entry) => lines.push(`- 【${entry.key}】${RESOLVED_LABELS[entry.how] ?? safeIssueText(entry.how, 40)}（${japanDate(new Date(entry.at))}）`));
  }
  // 4) グッズ（いつも最後。消さずに、畳んだ欄に全部）
  if (split.goods.length) {
    lines.push("", `## ${REVIEW_CATEGORY_LABELS.goods}（${split.goods.length}件）`, "", "グッズのお知らせです（主要の数には入れていません。消していません）。開くと全部出ます。", "", "<details>", `<summary>グッズ ${split.goods.length}件を開く（${stateCounts(split.goods)}）</summary>`);
    stateSections(split.goods);
    lines.push("", "</details>");
  }
  // 中身が同じなら同じ印（書き直さない）。【v463 queue11】分け方も印に入れる（分け方が変われば本文が変わるので）。
  //   印の作り方が変わったので、2段目の公開のあと最初の1回だけ一覧の本文を書き直す（本文の書き直しだけ。コメント・通知は増えない）
  const listKey = shortKey(active.map((item) => `${item.key}:${item.queue ?? ""}:${item.hash ?? ""}:${reviewCategoryOf(item)}`).sort().join("|") + `#${resolved.map((entry) => entry.key).join(",")}#split-v463`);
  let body = lines.join("\n");
  if (body.length > LIST_MAX_CHARS) {
    body = `${body.slice(0, LIST_MAX_CHARS)}\n\n（長すぎるので途中まで。全部はアプリの管理者の画面）`;
    // 畳んだ欄の途中で切れたら閉じる（外の文字の < > は safeIssueText で全角にしているので、数えるのは自分で書いた印だけ）
    if ((body.match(/<details>/g) ?? []).length > (body.match(/<\/details>/g) ?? []).length) body += "\n\n</details>";
  }
  return `${body}\n\n<!-- review-list-key:${listKey} -->\n`;
}
