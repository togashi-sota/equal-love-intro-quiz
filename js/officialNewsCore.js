// 「＝LOVE 最新情報」の自動取得の中身（2026-11-03新設・R11 D）。公式サイトの HTML を読み、データを作り、検査し、公開のしかたを決める。
// GitHub Actions（scripts/news/refresh-news.mjs）とテスト（tests/officialNews.test.js）の両方から使う。DOM・ネットには触れない。
//
// 【決まり】
// - 取るもの：記事の ID・タイトル・発表日・カテゴリ・URL（公式の一覧のページに出ているものだけ）。本文・画像は取らない
// - 関連メンバー：タイトルに ＝LOVE のメンバーの名前（姓名）があるときだけ。≠ME・≒JOY のメンバーは数えない（名前の一覧に無い）
// - 重複：記事の ID で1件にする。前に公開したデータ（previous）から過去の分を引き継ぐ
// - 新着かどうかは ID の大小では決めない（公式の一覧は同じ日の中で ID の順に並ばない）。前のデータに無い ID ＝ 新しく見つけた記事
// - 既存の図鑑・個人ページのデータは書き換えない。「確認待ちの候補」の一覧を作るだけ
import { MEMBERS } from "./data/members.js";
import {
  OFFICIAL_NEWS_CATEGORIES,
  OFFICIAL_NEWS_DATA_PATH,
  OFFICIAL_NEWS_EARLIEST_DATE,
  OFFICIAL_NEWS_SCHEMA,
  OFFICIAL_SITE_ORIGIN,
  japanDateOf,
  validateOfficialNewsData,
} from "./officialNewsData.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const NEWS_SOURCE_LABEL = "equal-love.jp NEWS";
// 1回の取得で読む一覧のページの上限（1ページ10件）。新しい記事が無いページに来たら、そこで止める
export const NEWS_MAX_PAGES = 5;
// 1ページ目の件数がこれより少ないときは、一覧の形が変わったとみなして公開しない（いつもは10件）
export const NEWS_MIN_ITEMS_ON_FIRST_PAGE = 5;
// 件数の急減：引き継いだ件数が前の件数のこの割合を下回ったら公開しない
export const NEWS_SUDDEN_DROP_RATIO = 0.9;
// 残しておく期間・件数（古い記事から外す）
export const NEWS_KEEP_DAYS = 3 * 366;
export const NEWS_KEEP_MAX_ITEMS = 1000;
// 「前のデータに無い ID」でも、発表日が前の取得より7日以上前なら、新着として数えない（古い記事の掘り起こし・誤検出を避ける）
export const NEWS_BACKFILL_GRACE_DAYS = 7;

export function isAllowedNewsOutput(relativePath) {
  return String(relativePath ?? "").replace(/\\/g, "/").replace(/^\.\//, "") === OFFICIAL_NEWS_DATA_PATH;
}

// ---- HTML の読み取り（公式サイトの一覧のページ） ----
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
export function decodeHtml(text) {
  return String(text ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (whole, name) => {
    const lower = name.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(Number(lower.slice(1)));
    return ENTITIES[lower] ?? whole;
  });
}

function textOf(html) {
  return decodeHtml(String(html ?? "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function toIsoDate(year, month, day) {
  const text = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text ? text : null;
}

function categoryFromSite(siteClass, siteText) {
  const byClass = OFFICIAL_NEWS_CATEGORIES.find((category) => category.siteClass === siteClass);
  const text = String(siteText ?? "").trim();
  const byText = OFFICIAL_NEWS_CATEGORIES.find((category) => (category.siteLabel ?? category.label) === text);
  // 札の番号と文字が食い違う・どちらも知らない → 「その他」にして、知らせる（unknownCategory）
  if (byClass && (!text || byText === byClass)) return { key: byClass.key, unknown: false };
  if (byText && !siteClass) return { key: byText.key, unknown: false };
  return { key: "other", unknown: true, siteLabel: text || siteClass || "" };
}

// NEWS の一覧のページ → 記事の一覧。読めなかった記事は problems に入れる（黙って捨てない）
export function parseNewsListHtml(html) {
  const items = [];
  const problems = [];
  const anchor = /<a\s[^>]*href="(?:https:\/\/equal-love\.jp)?\/news\/detail\/(\d{1,9})"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchor.exec(String(html ?? "")))) {
    const sourceId = Number(match[1]);
    const inner = match[2];
    const dateHtml = /<p class="date">([\s\S]*?)<\/p>/i.exec(inner)?.[1];
    const titleHtml = /<p class="tit">([\s\S]*?)<\/p>/i.exec(inner)?.[1];
    if (dateHtml === undefined || titleHtml === undefined) {
      problems.push({ sourceId, reason: "日付・タイトルの場所が見つからない" });
      continue;
    }
    const cat = /<span class="(cat\d+)">([^<]*)<\/span>/i.exec(dateHtml);
    const dateText = textOf(dateHtml.replace(/<span[^>]*>[\s\S]*?<\/span>/gi, " "));
    const ymd = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(dateText);
    const publishedOn = ymd ? toIsoDate(ymd[1], ymd[2], ymd[3]) : null;
    const title = textOf(titleHtml);
    if (!publishedOn) problems.push({ sourceId, reason: `日付が読めない（${dateText.slice(0, 20)}）` });
    else if (!title) problems.push({ sourceId, reason: "タイトルが空" });
    else {
      const category = categoryFromSite(cat?.[1] ?? "", cat?.[2] ?? "");
      items.push({ sourceId, title, publishedOn, category: category.key, unknownCategory: category.unknown ? category.siteLabel : null, url: `${OFFICIAL_SITE_ORIGIN}/news/detail/${sourceId}` });
    }
  }
  const hasNext = /<div id="next">\s*<a href="[^"]*page=\d+/i.test(String(html ?? ""));
  return { items, problems, hasNext };
}

// DISCOGRAPHY の一覧のページ → 作品の一覧（作品名・種類・発売日・URL）
export function parseDiscographyListHtml(html) {
  const items = [];
  const problems = [];
  const anchor = /<a\s[^>]*href="(?:https:\/\/equal-love\.jp)?\/discography\/detail\/(\d{1,9})\/?"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchor.exec(String(html ?? "")))) {
    const sourceId = Number(match[1]);
    const inner = match[2];
    const dateHtml = /<p class="date">([\s\S]*?)<\/p>/i.exec(inner)?.[1];
    const titleHtml = /<p class="tit">([\s\S]*?)<\/p>/i.exec(inner)?.[1];
    if (dateHtml === undefined || titleHtml === undefined) {
      problems.push({ sourceId, reason: "発売日・作品名の場所が見つからない" });
      continue;
    }
    const kind = textOf(/<span class="cat\d+">([^<]*)<\/span>/i.exec(dateHtml)?.[1] ?? "");
    const ymd = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(textOf(dateHtml));
    const title = textOf(titleHtml);
    if (!title) problems.push({ sourceId, reason: "作品名が空" });
    else items.push({ sourceId, title, kind: kind || null, releaseOn: ymd ? toIsoDate(ymd[1], ymd[2], ymd[3]) : null, url: `${OFFICIAL_SITE_ORIGIN}/discography/detail/${sourceId}/` });
  }
  return { items, problems };
}

// ---- タイトルからの判断（関連メンバー・グループ・印） ----
// 表記の揺れをそろえる：全角・半角（NFKC）、髙→高、齋・齊・斎→斉、空白を消す
export function normalizeForMatch(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .replace(/髙/g, "高")
    .replace(/[齋齊斎]/g, "斉")
    .replace(/[\s　・･]/g, "");
}

const MEMBER_MATCHERS = MEMBERS.map((member) => ({ id: member.id, key: normalizeForMatch(member.name) }));

export function detectNewsMembers(title) {
  const text = normalizeForMatch(title);
  return MEMBER_MATCHERS.filter((matcher) => text.includes(matcher.key)).map((matcher) => matcher.id);
}

// ＝LOVE 以外のグループの名前（合同の企画の印。メンバーには数えない）
const OTHER_GROUPS = [
  { label: "≠ME", pattern: /≠ME|ノイミー/i },
  { label: "≒JOY", pattern: /≒JOY|ニアジョイ/i },
];
export function detectOtherGroups(title) {
  const text = String(title ?? "").normalize("NFKC");
  // 「IKONOIJOY Puzzle」（ゲームの名前）・「イコノイジョイ チャンネル」のように、3組の名前を合わせた言葉は合同の出演とは限らないので数えない
  return OTHER_GROUPS.filter((group) => group.pattern.test(text)).map((group) => group.label);
}

// 「※＝LOVE」「出演：＝LOVE」のように、グループ全体の出演・発表と分かるか
function mentionsWholeGroup(title) {
  const text = String(title ?? "").normalize("NFKC");
  return /※\s*=LOVE(?![A-Za-z])/.test(text) || /^=LOVE\s/.test(text) || /=LOVE\s*(?:\d+(?:st|nd|rd|th)|ニュー|NEW)/i.test(text) || /イコラブ/.test(text);
}

// 印：訂正・延期・中止・変更・終了（タイトルに書いてあるときだけ）
const FLAG_RULES = [
  { flag: "correction", pattern: /訂正|お詫び|おわび/ },
  { flag: "postponed", pattern: /延期/ },
  { flag: "cancelled", pattern: /中止|開催見合わせ|公演見合わせ/ },
  { flag: "changed", pattern: /変更/ },
  // 「受付終了」「販売終了」はチケット・グッズのお知らせで、番組・活動の終了ではないので数えない
  { flag: "ended", pattern: /番組終了|放送終了|最終回|連載終了|活動終了|配信終了/ },
];
export function detectNewsFlags(title) {
  const text = String(title ?? "");
  return FLAG_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.flag);
}

export function newsItemId(sourceId) {
  return `equal-love-news-${sourceId}`;
}

// 一覧から読んだ1件 → データの1件
export function buildNewsItem(raw, { fetchedAt }) {
  const memberIds = detectNewsMembers(raw.title);
  return {
    id: newsItemId(raw.sourceId),
    title: raw.title,
    publishedOn: raw.publishedOn,
    category: raw.category,
    memberIds,
    scope: memberIds.length ? "members" : mentionsWholeGroup(raw.title) ? "group" : "unknown",
    otherGroups: detectOtherGroups(raw.title),
    flags: detectNewsFlags(raw.title),
    url: raw.url,
    source: NEWS_SOURCE_LABEL,
    fetchedAt,
    lastSeenAt: fetchedAt,
  };
}

// ---- 前のデータとの引き継ぎ ----
// fetchedPages：今回読めたページの記事（読んだ順）。coverageComplete：最後に読んだページまでの範囲は全部読めたか
export function mergeNewsItems({ previousItems = [], fetchedRaw = [], now = new Date(), previousFetchedAt = null }) {
  const nowIso = now.toISOString();
  const byId = new Map(previousItems.map((item) => [item.id, { ...item, missingFromList: false }]));
  const seenIds = new Set();
  const added = [];
  const backfilled = [];
  const revised = [];
  const previousTime = Date.parse(previousFetchedAt ?? "");
  const backfillLimit = Number.isFinite(previousTime) ? japanDateOf(new Date(previousTime - NEWS_BACKFILL_GRACE_DAYS * DAY_MS)) : null;
  fetchedRaw.forEach((raw) => {
    const id = newsItemId(raw.sourceId);
    if (seenIds.has(id)) return; // 同じ取得の中で2回出た（ページの境目で記事がずれた）→ 1件にする
    seenIds.add(id);
    const fresh = buildNewsItem(raw, { fetchedAt: nowIso });
    const old = byId.get(id);
    if (!old) {
      byId.set(id, fresh);
      if (!previousItems.length) return; // 初回：全部が「新しく見つけた」になるので、新着としては数えない
      if (backfillLimit && fresh.publishedOn < backfillLimit) backfilled.push(id);
      else added.push(id);
      return;
    }
    // 同じ記事：タイトル・カテゴリ・日付が変わっていたら、公式の今の表示に合わせる（訂正の可能性の印を付ける）
    const changed = old.title !== fresh.title || old.publishedOn !== fresh.publishedOn || old.category !== fresh.category;
    byId.set(id, {
      ...fresh,
      fetchedAt: old.fetchedAt, // 初めて取得した日時は残す
      lastSeenAt: nowIso,
      ...(changed ? { titleRevised: true, revisedAt: nowIso } : old.titleRevised ? { titleRevised: true, revisedAt: old.revisedAt } : {}),
    });
    if (changed) revised.push(id);
  });
  // 今回読んだ範囲（いちばん古い日付より新しい日）にあるはずの前の記事が見当たらない → 削除・差し替えの可能性（消さずに印）
  const fetchedDates = fetchedRaw.map((raw) => raw.publishedOn).sort();
  const oldestRead = fetchedDates[0] ?? null;
  const missing = [];
  if (oldestRead) {
    byId.forEach((item, id) => {
      if (!seenIds.has(id) && item.publishedOn > oldestRead) {
        byId.set(id, { ...item, missingFromList: true });
        missing.push(id);
      }
    });
  }
  // 古い記事を外す（期間・件数）
  const keepFrom = japanDateOf(new Date(now.getTime() - NEWS_KEEP_DAYS * DAY_MS));
  const items = [...byId.values()]
    .filter((item) => item.publishedOn >= keepFrom)
    .sort((a, b) => (a.publishedOn === b.publishedOn ? newsSourceNumber(b.id) - newsSourceNumber(a.id) : a.publishedOn < b.publishedOn ? 1 : -1))
    .slice(0, NEWS_KEEP_MAX_ITEMS);
  const keptOut = byId.size - items.length;
  return { items, report: { added, backfilled, revised, missing, keptOut } };
}

function newsSourceNumber(id) {
  return Number(String(id).replace(/^equal-love-news-/, "")) || 0;
}

// ---- 確認待ちの候補（既存の図鑑は書き換えない） ----
// 公式の DISCOGRAPHY にあって、アプリの CD・特典映像図鑑（js/data/cdBonus.js の officialUrl）に無い作品
export function knownDiscographyIdsFrom(cdBonusModule) {
  const text = JSON.stringify(cdBonusModule ?? {});
  return new Set([...text.matchAll(/equal-love\.jp\/discography\/detail\/(\d+)/g)].map((match) => Number(match[1])));
}

// 【2026-12-04追加・楽曲・CD 図鑑の自動更新 第1段】
// 作品名の照合用のかぎ：「」があれば中の名前、無ければ題そのもの。全角・半角・空白をそろえる
export function releaseTitleKey(title) {
  const text = String(title ?? "");
  const quoted = /「([^」]+)」/.exec(text)?.[1];
  return normalizeForMatch(quoted ?? text);
}

// アプリにすでにある作品・曲の名前（songs.js の曲名と、upcomingRelease.js の発売予定の作品名）のかぎの集合。
// 表題曲が songs.js にある作品は「アプリにある」とみなして候補から外す（推測で曲名・songId を作らない）
export function knownReleaseTitlesFrom({ songs = [], upcomingRelease = null } = {}) {
  const keys = new Set();
  songs.forEach((song) => song?.title && keys.add(releaseTitleKey(song.title)));
  if (upcomingRelease?.title) keys.add(releaseTitleKey(upcomingRelease.title));
  keys.delete("");
  return keys;
}

// 一覧の作品数がこの割合より減ったら、ページの形の変化・取得の失敗とみなして、前の候補を守る
export const DISCOGRAPHY_SUDDEN_DROP_RATIO = 0.5;
export const DISCOGRAPHY_DROP_CHECK_MIN = 6;

export function buildReleaseCandidates({ discographyItems = [], knownIds = new Set(), knownTitles = new Set(), previousCandidates = [], now = new Date() }) {
  const nowIso = now.toISOString();
  const previousById = new Map(previousCandidates.map((candidate) => [candidate.sourceId, candidate]));
  return discographyItems
    .filter((item) => !knownIds.has(item.sourceId) && !knownTitles.has(releaseTitleKey(item.title)))
    .map((item) => ({
      kind: "discography",
      sourceId: item.sourceId,
      title: item.title,
      workKind: item.kind,
      releaseOn: item.releaseOn,
      url: item.url,
      // 何が確かか：公式の DISCOGRAPHY の作品名・種類・発売日。何が確認待ちか：収録内容・特典映像・TYPE ごとの中身
      confirmed: ["作品名", "種類", "発売日"].filter((label, index) => [item.title, item.kind, item.releaseOn][index]),
      needsReview: "収録曲・特典映像・TYPE ごとの中身は、公式の作品のページで確かめてから図鑑に足す",
      firstSeenAt: previousById.get(item.sourceId)?.firstSeenAt ?? nowIso,
      // 【2026-12-04追加】自動取得の作品（人が確かめた固定データとは別）。収録曲・TYPE・特典は一覧に無いので「詳細未発表」
      lastSeenAt: nowIso,
      review: "auto",
      details: "詳細未発表",
      // 【2026-12-04 第2段】前に読んだ公式の作品ページの中身（TYPE・収録曲）があれば引き継ぐ
      ...(previousById.get(item.sourceId)?.contents ? { contents: previousById.get(item.sourceId).contents } : {}),
    }));
}

// ---- 公式の作品ページ（DISCOGRAPHY の detail）：TYPE・収録曲（2026-12-04 第2段） ----
// 1日に読む作品ページの数の上限と、読み直すまでの日数（公式サイトに負担をかけない）
export const DISCOGRAPHY_DETAIL_MAX_PER_RUN = 3;
export const DISCOGRAPHY_DETAIL_REFRESH_DAYS = 7;
const DETAIL_MAX_TRACKS = 40;
const DETAIL_MAX_TEXT = 120;

// 作品ページから、はっきり書かれているものだけを読む：種類（cat）・作品名・TYPE（作品名の [ ] の中）・発売日・ディスクごとの収録曲。
// 曲名は公式の表記そのまま（songId は作らない）。画像・品番・価格・説明文は持たない。
// 収録曲の一覧（ol.trackList）が無い・1曲も読めないときは ok: false（「詳細未発表」のまま）
export function parseDiscographyDetailHtml(html) {
  const source = String(html ?? "");
  const start = source.indexOf('class="txtBlock"');
  if (start < 0) return { ok: false, error: "作品の詳細の場所（txtBlock）が見つからない" };
  const block = source.slice(start);
  const kind = textOf(/<p class="cat\d*">([\s\S]*?)<\/p>/i.exec(block)?.[1] ?? "") || null;
  const title = textOf(/<p class="tit">([\s\S]*?)<\/p>/i.exec(block)?.[1] ?? "");
  const ymd = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(textOf(/<p class="date">([\s\S]*?)<\/p>/i.exec(block)?.[1] ?? ""));
  const typeLabel = /\[([^\]]+)\]\s*$/.exec(title)?.[1] ?? null;
  const listHtml = /<ol class="trackList">([\s\S]*?)<\/ol>/i.exec(block)?.[1];
  if (!title) return { ok: false, error: "作品名が読めない" };
  if (listHtml === undefined) return { ok: false, error: "収録曲の一覧が無い（詳細未発表）" };
  const discs = [];
  const itemPattern = /<li([^>]*)>([\s\S]*?)<\/li>/gi;
  let match;
  while ((match = itemPattern.exec(listHtml))) {
    const attrs = match[1];
    const inner = match[2];
    if (/class="[^"]*discType/i.test(attrs)) {
      discs.push({ disc: textOf(inner).slice(0, DETAIL_MAX_TEXT) || null, tracks: [] });
      continue;
    }
    const no = Number(textOf(/<span>([\s\S]*?)<\/span>/i.exec(inner)?.[1] ?? ""));
    const trackTitle = textOf(/<a[^>]*>([\s\S]*?)<\/a>/i.exec(inner)?.[1] ?? inner.replace(/<span>[\s\S]*?<\/span>/i, "")).slice(0, DETAIL_MAX_TEXT);
    if (!trackTitle) continue;
    if (discs.length === 0) discs.push({ disc: null, tracks: [] });
    const current = discs[discs.length - 1];
    if (current.tracks.length < DETAIL_MAX_TRACKS) current.tracks.push({ no: Number.isInteger(no) && no > 0 ? no : current.tracks.length + 1, title: trackTitle });
  }
  const withTracks = discs.filter((disc) => disc.tracks.length > 0);
  if (withTracks.length === 0) return { ok: false, error: "収録曲が1曲も読めない（詳細未発表）" };
  return { ok: true, kind, title, typeLabel, releaseOn: ymd ? toIsoDate(ymd[1], ymd[2], ymd[3]) : null, discs: withTracks };
}

// 今回、作品ページを読む候補（ライブ映像は CD 図鑑に出さないので読まない。まだ読んでいない／7日より前に読んだもの。新しく見つけた順に上限まで）
export function releaseCandidatesNeedingDetail(candidates = [], now = new Date()) {
  const limit = now.getTime() - DISCOGRAPHY_DETAIL_REFRESH_DAYS * 24 * 60 * 60 * 1000;
  return candidates
    .filter((candidate) => !/DVD|BD|BLU-?RAY|映像/i.test(String(candidate.workKind ?? "")))
    .filter((candidate) => !candidate.contents || !(Date.parse(candidate.contents.fetchedAt ?? "") >= limit))
    .sort((a, b) => String(b.firstSeenAt ?? "").localeCompare(String(a.firstSeenAt ?? "")))
    .slice(0, DISCOGRAPHY_DETAIL_MAX_PER_RUN);
}

// 読んだ作品ページの中身を候補に付ける（読めなかったときは前の中身のまま。固定データには何も書かない）
export function attachReleaseContents(candidate, parsed, now = new Date()) {
  if (!parsed?.ok) return candidate;
  return { ...candidate, details: "公式の作品ページの表記", contents: { typeLabel: parsed.typeLabel, discs: parsed.discs, fetchedAt: now.toISOString() } };
}

// ---- 検査（公開してよいか） ----
export function checkNewsPublication({ data, firstPageCount, problems = [], previous = null, now = new Date(), memberIds = null }) {
  const errors = [];
  const warnings = [];
  const shape = validateOfficialNewsData(data, { now, memberIds });
  if (!shape.ok) errors.push(...shape.errors);
  if (firstPageCount < NEWS_MIN_ITEMS_ON_FIRST_PAGE) errors.push(`1ページ目の記事が ${firstPageCount} 件（いつもは10件）。公式サイトの形が変わった可能性`);
  if (problems.length > Math.max(2, firstPageCount * 0.3)) errors.push(`読めない記事が ${problems.length} 件`);
  else if (problems.length) warnings.push(`読めない記事が ${problems.length} 件（${problems.slice(0, 3).map((problem) => `${problem.sourceId}：${problem.reason}`).join("／")}）`);
  const previousCount = Array.isArray(previous?.items) ? previous.items.length : 0;
  const items = Array.isArray(data?.items) ? data.items : [];
  if (previousCount >= 10 && items.length < previousCount * NEWS_SUDDEN_DROP_RATIO) errors.push(`件数の急減（前 ${previousCount} 件 → ${items.length} 件）`);
  const newestNow = items.map((item) => item.publishedOn).sort().at(-1) ?? null;
  const newestBefore = (previous?.items ?? []).map((item) => item.publishedOn).sort().at(-1) ?? null;
  if (newestNow && newestBefore && newestNow < newestBefore) errors.push(`いちばん新しい発表日が前より古い（${newestBefore} → ${newestNow}）`);
  if (items.some((item) => item.publishedOn < OFFICIAL_NEWS_EARLIEST_DATE)) errors.push("結成より前の日付がある");
  return { ok: errors.length === 0, errors, warnings };
}

// 【2026-12-14 v448 ops2・N1】前に公開したデータの状態
// - ok：読めて形も正しい／repaired：形の合わない一部だけを直した・外した（9割以上が残った）
// - absent：本当に無い（404・まだ公開したことが無い）
// - unreadable：あるはずなのに読めない（通信の失敗・5xx・壊れた JSON）／invalid：読めたが形が合わず、直しても9割残らない
// unreadable・invalid のときに「前のデータ無し」として作り直すと、公式の一覧の5ページ（50件）より古い記事が公開から落ちる
// 【2026-12-14 v449 ops3】empty：読めたが記事が0件（公開する側は0件を公開しないので、0件が来たら壊れている）。これも作り直さない側
export const NEWS_PREVIOUS_STATE = Object.freeze({ OK: "ok", REPAIRED: "repaired", ABSENT: "absent", UNREADABLE: "unreadable", INVALID: "invalid", EMPTY: "empty" });
export const NEWS_PREVIOUS_BLOCKING_STATES = Object.freeze([NEWS_PREVIOUS_STATE.UNREADABLE, NEWS_PREVIOUS_STATE.INVALID, NEWS_PREVIOUS_STATE.EMPTY]);

// 形の合わない前のデータから、使える記事だけを残す（知らないメンバーの ID は外す・壊れた記事は外す・確認待ちの候補は壊れていれば空に）
// 例：検査の決まりを厳しくした・メンバーの ID を変えた日に、前のデータ全体を捨てて作り直さないため
export function salvageOfficialNewsPrevious(previous, { now = new Date(), memberIds = null } = {}) {
  if (!previous || typeof previous !== "object" || Array.isArray(previous) || !Array.isArray(previous.items)) return { data: null, kept: 0, dropped: 0, fixed: 0 };
  const head = { ...previous, schema: OFFICIAL_NEWS_SCHEMA, candidates: [] };
  let fixed = 0;
  const items = [];
  const seen = new Set();
  previous.items.forEach((item) => {
    if (!item || typeof item !== "object" || seen.has(item.id)) return;
    let next = item;
    if (memberIds && Array.isArray(item.memberIds) && item.memberIds.some((memberId) => !memberIds.has(memberId))) {
      next = { ...item, memberIds: item.memberIds.filter((memberId) => memberIds.has(memberId)) };
      fixed += 1;
    }
    if (validateOfficialNewsData({ ...head, items: [next] }, { now, memberIds }).ok) {
      items.push(next);
      seen.add(next.id);
    }
  });
  const candidatesOk = Array.isArray(previous.candidates) && validateOfficialNewsData({ ...head, items: [], candidates: previous.candidates }, { now, memberIds }).ok;
  const data = { ...head, items, candidates: candidatesOk ? previous.candidates : [] };
  if (!validateOfficialNewsData(data, { now, memberIds }).ok) return { data: null, kept: 0, dropped: previous.items.length, fixed };
  return { data, kept: items.length, dropped: previous.items.length - items.length, fixed };
}

// 読んだ結果（scripts/lib/previousData.mjs の readPreviousJson / readPreviousText）から、前のデータとして使えるかを決める
// 【2026-12-14 v449 ops3】kind（なぜ使えないか）も返す：ok／absent（404）／fetch-failed（取得失敗）／empty（空データ）／
// corrupt（破損データ：壊れた JSON・形が合わず直しても9割残らない）／partial（部分的：一部を外して9割以上残った＝repaired）
export function assessNewsPrevious(read, { now = new Date(), memberIds = null } = {}) {
  const detail = String(read?.detail ?? "");
  if (read?.state === "absent") return { state: NEWS_PREVIOUS_STATE.ABSENT, kind: "absent", previous: null, detail };
  if (read?.state !== "ok") {
    if (read?.kind === "empty") return { state: NEWS_PREVIOUS_STATE.EMPTY, kind: "empty", previous: null, detail: detail || "空データ" };
    return { state: NEWS_PREVIOUS_STATE.UNREADABLE, kind: read?.kind === "corrupt" ? "corrupt" : "fetch-failed", previous: null, detail: detail || "読めない" };
  }
  const data = read.data;
  // 読めたが記事が0件（{"items":[]}・{}）：公開する側は0件を公開しないので、空データとして扱う（作り直すと古い記事が落ちる）
  if (data && typeof data === "object" && !Array.isArray(data) && (!("items" in data) || (Array.isArray(data.items) && data.items.length === 0))) {
    return { state: NEWS_PREVIOUS_STATE.EMPTY, kind: "empty", previous: null, detail: `${detail || "読めた"}が、記事が0件（空データ）` };
  }
  const shape = validateOfficialNewsData(data, { now, memberIds });
  if (shape.ok) return { state: NEWS_PREVIOUS_STATE.OK, kind: "ok", previous: data, detail };
  const salvaged = salvageOfficialNewsPrevious(data, { now, memberIds });
  const total = Array.isArray(data?.items) ? data.items.length : 0;
  if (salvaged.data && total > 0 && salvaged.kept >= total * NEWS_SUDDEN_DROP_RATIO) {
    return { state: NEWS_PREVIOUS_STATE.REPAIRED, kind: "partial", previous: salvaged.data, detail: `形の合わない所を直した（${total} 件のうち ${salvaged.kept} 件を残した・メンバーの ID を直した ${salvaged.fixed} 件）：${shape.errors.slice(0, 3).join("／")}` };
  }
  return { state: NEWS_PREVIOUS_STATE.INVALID, kind: "corrupt", previous: null, detail: `形が合わない（${shape.errors.slice(0, 3).join("／")}）。直しても ${total} 件のうち ${salvaged.kept} 件しか残らない` };
}

// 【2026-12-14 v449 ops3・N1】今回の取得の結果を5つに分ける（Issue・GITHUB_OUTPUT の fetch に出す。公開の判断は今までの検査のまま）
// - ok：全部読めて検査に通った
// - absent：公式の一覧が 404・410（ページの場所が変わった可能性）。取得失敗と同じく前のデータを守る
// - fetch-failed：1ページ目に繋がらない・5xx など
// - empty：1ページ目が0件
// - corrupt：形が変わった（読めない記事が多い・1ページ目が少ない・形の検査に通らない・日付が前より古い）
// - partial：一部だけ（2ページ目以降・DISCOGRAPHY・作品ページが読めない／DISCOGRAPHY の急減で前の候補を使った）。読めた分は前のデータと合わせて公開
// - drop：件数の急減（前の9割未満）。公開しない
export function classifyNewsFetch({ error = null, firstPageCount = null, check = null, partialError = null, discographyError = null, detailWarnings = 0 } = {}) {
  if (error) {
    const text = String(error);
    if (/HTTP (404|410)/.test(text)) return "absent";
    if (text.includes("前に公開したデータが読めない")) return "not-fetched";
    return "fetch-failed";
  }
  if (firstPageCount === 0) return "empty";
  if (check && !check.ok) return check.errors.some((item) => String(item).includes("急減")) ? "drop" : "corrupt";
  if (partialError || discographyError || detailWarnings > 0) return "partial";
  return "ok";
}

// 公開のしかたを決める
// - fresh.ok：取り直したデータを書く
// - 失敗して前のデータ（形が正しい）がある：前のデータに「直近の取得は失敗」の印を付けて書く（前の記事は壊さない・消さない）
// - 失敗して前のデータも無い：何も書かない（アプリは「まだ取得できていません」）
// 【2026-12-14 v448 ops2・N1】previousState・holdIfPreviousUnreadable（どちらも省略すると今までと同じ）
// - 前のデータが「読めない」（unreadable・invalid）で holdIfPreviousUnreadable のとき：作り直さず「hold」（書かない・公開を止めてもらう・知らせる）
// - 前のデータが無い・読めない・直したまま取り直せたとき：書くが、知らせる（黙って作り直さない）
// 【2026-12-16 v454 ops3】holdIfPreviousAbsent（省略すると今までと同じ）
// - 前のデータが「無い（2回とも 404）」でも、初回として作り直さず「hold」にする。
//   最新情報は v412（2026-11-03）からずっと公開しているので、今の 404 は「本当の初回」ではなく、公開の途中・配信の障害・
//   誤った公開のどれか。作り直すと公式の一覧の5ページ（50件）より古い記事が公開から落ち、二度と戻らない。
//   本当に作り直してよいとき（サイトを作り直した等）だけ、この指定を外す（v455 から：手動の実行の入力 news_first_build。decideNewsFirstBuild）
// 【v454 ops3】猶予の期限：止めた状態が続くと、アプリの更新・YouTube・カレンダーの公開も止まり続ける。
// 同じサイトの索引（auto-feed.json）が読め、その作成時刻（最後に公開できた時刻）から graceHours 以上たっていれば、止め続けない。
// 時刻が分からない（索引が読めない・サイトごと 404）ときは false（止める側。配信の障害の最中に作り直さない）
export const NEWS_ABSENT_GRACE_HOURS = 48;
export function isNewsAbsentGraceExpired({ lastPublishedMs, nowMs, graceHours = NEWS_ABSENT_GRACE_HOURS }) {
  if (!Number.isFinite(lastPublishedMs) || !Number.isFinite(nowMs) || !(graceHours > 0)) return false;
  if (lastPublishedMs > nowMs + 3600000) return false; // 未来の時刻（時計のずれ・壊れた索引）は信じない
  return nowMs - lastPublishedMs >= graceHours * 3600000;
}
// 【v455 ops4】作り直しの許可は「その1回の手動の実行だけ」にする。
// v454 ではリポジトリの変数 NEWS_FIRST_BUILD=allow で許可していたが、消し忘れると、それからずっと「一時的な 404 でも黙って作り直す」
// 動きに戻り、公開中の古い記事が落ちる（手元の再現 S34）。手動の実行の入力（news_first_build）は、その実行が終われば残らない。
export const NEWS_FIRST_BUILD_HINT = "本当に作り直してよいときだけ、［Actions］→「Deploy to GitHub Pages」→［Run workflow］で「最新情報を作り直す（news_first_build）」に印を付けて実行する（その1回だけ効く。scripts/news/README.md）";
export const NEWS_FIRST_BUILD_LEFTOVER_NOTE = "リポジトリの変数 NEWS_FIRST_BUILD が残っています。v455 からは変数では作り直さない（使われない）ので、［Settings］→［Secrets and variables］→［Actions］→［Variables］から消してください";
// 404 を「初回」として作り直してよいか（この実行だけで決める）
// - trigger：ワークフローのきっかけ（push・schedule・dispatch）。dispatch＝手動の実行・外からの合図
// - request：手動の実行の入力 news_first_build（"true" のときだけ許可）。外からの合図（Apps Script）はこの入力を送らない
// - variable：リポジトリの変数 NEWS_FIRST_BUILD の値（v454 の作り方）。どんな値でも許可には使わず、残っていることを知らせるだけ
export function decideNewsFirstBuild({ trigger = "", request = "", variable = "" } = {}) {
  const allow = trigger === "dispatch" && String(request).trim() === "true";
  const leftover = String(variable ?? "").trim() !== "";
  return { allow, leftover, notes: leftover ? [NEWS_FIRST_BUILD_LEFTOVER_NOTE] : [] };
}
export function decideNewsPublication({ fresh, previous = null, now = new Date(), memberIds = null, previousState = NEWS_PREVIOUS_STATE.OK, previousDetail = "", holdIfPreviousUnreadable = false, holdIfPreviousAbsent = false }) {
  const attemptAt = now.toISOString();
  const previousNote = previousDetail ? `：${String(previousDetail).slice(0, 200)}` : "";
  if (holdIfPreviousAbsent && previousState === NEWS_PREVIOUS_STATE.ABSENT) {
    return {
      action: "hold",
      alert: true,
      hold: true,
      reason: `前に公開したデータが 404（${previousState}${previousNote}）。最新情報は前から公開しているので初回とはみなさず、作り直さずに今回は公開しない（サイトは前のまま。古い記事を落とさない）。サイトが動いたまま最新情報だけが 404 で、最後の公開から ${NEWS_ABSENT_GRACE_HOURS} 時間たつと、止め続けずに作り直す。${NEWS_FIRST_BUILD_HINT}`,
      data: null,
    };
  }
  if (holdIfPreviousUnreadable && NEWS_PREVIOUS_BLOCKING_STATES.includes(previousState)) {
    return {
      action: "hold",
      alert: true,
      hold: true,
      reason: `前に公開したデータが読めない（${previousState}${previousNote}）。「読めない」と「無い」は違うので作り直さず、今回は公開しない（サイトは前のまま）`,
      data: null,
    };
  }
  if (fresh?.ok) {
    if (previousState === NEWS_PREVIOUS_STATE.OK) return { action: "write-fresh", alert: false, reason: "取り直したデータで公開", data: fresh.data };
    const why = {
      [NEWS_PREVIOUS_STATE.REPAIRED]: `前のデータの一部を直して引き継いだ${previousNote}`,
      [NEWS_PREVIOUS_STATE.ABSENT]: `前に公開したデータが無かった${previousNote}。公式の一覧の ${NEWS_MAX_PAGES} ページ分だけで作った`,
      [NEWS_PREVIOUS_STATE.UNREADABLE]: `前に公開したデータが読めないまま作り直した${previousNote}。公式の一覧の ${NEWS_MAX_PAGES} ページより古い記事は公開から落ちた可能性`,
      [NEWS_PREVIOUS_STATE.INVALID]: `前に公開したデータの形が合わないまま作り直した${previousNote}。公式の一覧の ${NEWS_MAX_PAGES} ページより古い記事は公開から落ちた可能性`,
      [NEWS_PREVIOUS_STATE.EMPTY]: `前に公開したデータが空（0件）のまま作り直した${previousNote}。公式の一覧の ${NEWS_MAX_PAGES} ページより古い記事は公開から落ちた可能性`,
    }[previousState] ?? `前のデータの状態：${previousState}`;
    return { action: "write-fresh", alert: true, reason: `取り直したデータで公開（${why}）`, data: fresh.data };
  }
  const error = String(fresh?.error ?? "不明な失敗").slice(0, 300);
  const previousUsable = previous && validateOfficialNewsData(previous, { now, memberIds }).ok;
  if (previousUsable) {
    const failures = Number(previous.lastAttempt?.ok === false ? previous.lastAttempt.consecutiveFailures ?? 1 : 0) + 1;
    return {
      action: "write-previous",
      alert: true,
      reason: `取得に失敗（${error}）。前のデータ（${previous.fetchedAt} に取得）のまま公開`,
      data: { ...previous, lastAttempt: { at: attemptAt, ok: false, error, consecutiveFailures: failures, deepReadAt: previous.lastAttempt?.deepReadAt ?? null, discographyOkAt: previous.lastAttempt?.discographyOkAt ?? null } },
    };
  }
  return { action: "write-nothing", alert: true, reason: `取得に失敗（${error}）し、前のデータも無い。データなしで公開`, data: null };
}

// 取り直したデータを組み立てる
export function buildOfficialNewsData({ fetchedRaw, previous = null, discographyItems = null, knownDiscographyIds = new Set(), knownDiscographyTitles = new Set(), discographyError = null, now = new Date(), pagesRead = 0, partialError = null, deepRead = false }) {
  const previousItems = Array.isArray(previous?.items) ? previous.items : [];
  const { items, report } = mergeNewsItems({ previousItems, fetchedRaw, now, previousFetchedAt: previous?.fetchedAt ?? null });
  // 【2026-12-04追加】DISCOGRAPHY の作品数が前より急に減ったら（形の変化・取得の失敗）、今回の一覧は使わず前の候補を守る
  const previousDiscographyCount = Number(previous?.lastAttempt?.discographyCount) || 0;
  let discographyGuard = null;
  if (discographyItems && previousDiscographyCount >= DISCOGRAPHY_DROP_CHECK_MIN && discographyItems.length < previousDiscographyCount * DISCOGRAPHY_SUDDEN_DROP_RATIO) {
    discographyGuard = `DISCOGRAPHY の作品数の急減（前 ${previousDiscographyCount} 件 → ${discographyItems.length} 件）。確認待ちの候補は前のまま`;
    discographyError = discographyError ?? discographyGuard;
    discographyItems = null;
  }
  const discographyCount = discographyItems ? discographyItems.length : previousDiscographyCount || null;
  const candidates = discographyItems
    ? buildReleaseCandidates({ discographyItems, knownIds: knownDiscographyIds, knownTitles: knownDiscographyTitles, previousCandidates: previous?.candidates ?? [], now })
    : Array.isArray(previous?.candidates)
      ? previous.candidates
      : [];
  const nowIso = now.toISOString();
  // 【v453 ops2・穴③】DISCOGRAPHY を最後に読めた日時を、最新情報のデータ自身にも持たせる（前の索引が読めない回でも「最後の成功」を失わないため）。
  // 読めた回は今の時刻、読めなかった回（急減の守りを含む）は前のデータの値を引き継ぐ。アプリの形の検査は lastAttempt の中の知らない項目を見ない
  const discographyOkAt = discographyItems && !discographyError ? nowIso : previous?.lastAttempt?.discographyOkAt ?? null;
  const data = {
    schema: OFFICIAL_NEWS_SCHEMA,
    source: { name: "＝LOVE 公式サイト NEWS", url: `${OFFICIAL_SITE_ORIGIN}/news/`, discographyUrl: `${OFFICIAL_SITE_ORIGIN}/discography/` },
    fetchedAt: nowIso,
    lastAttempt: { at: nowIso, ok: true, error: null, consecutiveFailures: 0, pagesRead, partialError, discographyError, discographyCount, discographyOkAt, deepReadAt: deepRead && !partialError ? nowIso : previous?.lastAttempt?.deepReadAt ?? null },
    items,
    candidates,
  };
  const newCandidates = candidates.filter((candidate) => !(previous?.candidates ?? []).some((old) => old.sourceId === candidate.sourceId));
  return { data, report: { ...report, newCandidates: newCandidates.map((candidate) => candidate.sourceId), discographyGuard } };
}

// 次のページを読むか：新しい記事があり、次のページがあり、上限より前
export function shouldReadNextPage({ pageItems, hasNext, pageNumber, knownIds, deep = false }) {
  if (!hasNext || pageNumber >= NEWS_MAX_PAGES) return false;
  // 【2026-12-06 v439】週に1回の読み直し（deep）は、新着が無くても上限のページまで読む
  if (deep) return true;
  return pageItems.some((item) => !knownIds.has(newsItemId(item.sourceId)));
}

// 【2026-12-06 v439】週に1回の読み直し：ふだんは新着がある間だけ次のページを読む（1ページ目だけの日が多い）ので、
// 2ページ目より古い記事（確認待ちの多く）の題の訂正・削除に気づけない。前の読み直しから7日たったら、上限（5ページ）まで読む。
// 印は前のデータの lastAttempt.deepReadAt（項目を1つ足すだけ。アプリ〈v438 を含む〉の形の検査は lastAttempt の中の知らない項目を見ない）
export const NEWS_DEEP_READ_DAYS = 7;
export function isDeepReadDue(previous, now = new Date()) {
  if (!previous || !Array.isArray(previous.items) || !previous.items.length) return false; // 初回は新着として全部読むので要らない
  const last = Date.parse(previous.lastAttempt?.deepReadAt ?? "");
  return !Number.isFinite(last) || now.getTime() - last >= NEWS_DEEP_READ_DAYS * DAY_MS - 60 * 60 * 1000; // 定期実行の遅れで1時間早くても読む
}

// 最後に読んだページ（10件）の中に、前のデータに無い記事が残っていたか
export function hasUnreadNewItems({ fetchedRaw, knownIds, pagesRead }) {
  const lastPage = fetchedRaw.slice(Math.max(0, (pagesRead - 1) * 10));
  return lastPage.some((item) => !knownIds.has(newsItemId(item.sourceId)));
}

// Issue の本文（本文・キーは入れない）
export function describeNewsRefreshForIssue({ decision, check, report, trigger, runUrl, warnings = [] }) {
  const lines = [`＝LOVE 最新情報（公式サイトの NEWS）の自動取得で、確認が必要なことがありました（${trigger}）。`, "", `- 結果：${decision.reason}`];
  if (check && !check.ok) lines.push(`- 検査で見つかったこと：${check.errors.join("／")}`);
  warnings.forEach((warning) => lines.push(`- 注意：${warning}`));
  if (report?.missing?.length) lines.push(`- 公式の一覧から見当たらなくなった記事（削除・差し替えの可能性）：${report.missing.join(", ")}`);
  if (report?.newCandidates?.length) lines.push(`- アプリの CD・特典映像図鑑にまだ無い公式の作品（確認待ち）：DISCOGRAPHY ${report.newCandidates.join(", ")}`);
  if (runUrl) lines.push(`- 実行の記録：${runUrl}`);
  lines.push("", "YouTube 出演図鑑の自動更新とは別の知らせです。対処のしかたは scripts/news/README.md の「困ったとき」を見てください。");
  return lines.join("\n");
}
