// YouTube のデータの期限の守り（2026-12-24 v463 ytp11 新設）。判断だけを置く（通信・ファイルには触れない。テストから直接呼べるように）。
// 呼ぶのは scripts/youtube/expiry-guard.mjs（.github/workflows/deploy-pages.yml の手順「YouTube のデータの期限の守り」）。
//
// 【なぜ要るか】YouTube API Services 開発者ポリシー III.E.4：API のデータ（統計・題・公開日など）は、取得から30日を超えて保存しない。
//   毎日の公開で取り直しているが、「その回は公開しない（deploy=false）」が続くと、Pages の最後の公開物（前に取ったデータ）がそのまま残る。
//   そこで、公開しない回でも、公開中の YouTube のデータが取得から27日以上なら、外した公開を強制する（実行の抜け・遅れ〈最大およそ2日〉の余裕 3日）。
// 【対象のファイル】（どれも git に入れない・Pages にだけ載せる）
//   data/youtube-appearances.json（出演図鑑：題・公開日・説明の要約など）
//   data/official-video-stats.json（再生回数：動画ごとの取得の日時つき）
//   data/auto-feed.json の kind "mv" の項目（索引の MV：題・公開日）。索引のほかの項目は公式サイトのデータなので残す
// 【強制しないとき】dry_run・古いコードの実行（新しい push の実行が公開する）・最新情報やカレンダーの block（入れ直せない＝外すと記事・予定が失われる）・
//   公開前の点検の重大なデータの食い違い。強制できないときは知らせる（YouTube 出演図鑑の Issue。新しい種類の通知は作らない）
// 【v465 audit12】公開前の点検が「点検できていない」（道具の失敗・時間切れ・出力が無い）だけの回は、取得から27日以上の自動の強制だけ許す
//   （YouTube の決まり〈30日〉を先に守る。点検していない版が出ることを Summary と Issue に書く）。手動の remove_youtube_data だけの回は、
//   audit_override の印も要る（点検できていない日の例外の公開は、本人の印の1回だけ）。→ v466 wf13 で、点検していない版は出さない形に変えた（下）
// 【手動で外す】workflow_dispatch の入力 remove_youtube_data＝true：YouTube のデータを全部外して公開する（block のときは公開しない＝記事を失わない側）
// 【v466 wf13・本人の依頼【5】】「点検していない新しい版（HEAD）を、期限のために出す」のをやめる。
//   この回の版（HEAD）を出せない日（公開前の点検が止めた〈重大な食い違い・点検できていない〉・最新情報やカレンダーを入れ直せない）は、
//   HEAD ではなく「最後に正常に公開した版」の控え（scripts/youtube/safeCopyCore.mjs）から、YouTube のデータだけを外した版を作って公開する（restore=true）。
//   控えが無い・壊れている・確かめに落ちたときは公開しない（強制しない）。Issue で「手動の対応が要る（期限まであと N 日・すること）」を知らせる。
//   HEAD を外して公開する（force=true）のは、HEAD が点検を通った回（止める理由が無いのに、YouTube の取得の失敗などで公開しない予定だった回）だけ。
//   手動の remove_youtube_data も同じ（止める理由がある日は控えから。audit_override の印は要らない）
import { YOUTUBE_DATA_MAX_AGE_DAYS, YOUTUBE_DATA_REUSE_DAYS } from "../../js/youtubeAppearanceData.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const EXPIRY_GUARD_LIMIT_DAYS = YOUTUBE_DATA_REUSE_DAYS; // 27（共通の決まり。置き場所は js/youtubeAppearanceData.js）
export const EXPIRY_GUARD_FILES = Object.freeze({
  appearances: "data/youtube-appearances.json",
  stats: "data/official-video-stats.json",
  feed: "data/auto-feed.json",
});
export const EXPIRY_GUARD_LABELS = Object.freeze({ appearances: "出演図鑑", stats: "再生回数", feed: "索引の MV の項目" });

const parseTime = (value) => {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
};

// 索引の MV の項目の取得の日時（無い古い形は「期限 − 30日」から逆に数える。どちらも無ければ null＝分からない）
function mvItemFetchedTime(item) {
  const fetched = parseTime(item?.fetchedAt);
  if (fetched !== null) return fetched;
  const expires = parseTime(item?.expiresAt);
  return expires !== null ? expires - YOUTUBE_DATA_MAX_AGE_DAYS * DAY_MS : null;
}

// ファイルの中の YouTube API のデータの「いちばん古い取得の日時」。
// 戻り値：{ present（YouTube のデータが入っているか）, oldest（ミリ秒。読めなければ null＝古さが分からない）, count（動画・項目の数） }
export function youtubeContentOf(kind, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { present: false, oldest: null, count: 0 };
  if (kind === "appearances") {
    const videos = Array.isArray(data.videos) ? data.videos.length : 0;
    const channel = Array.isArray(data.officialChannel?.videos) ? data.officialChannel.videos.length : 0;
    if (!videos && !channel) return { present: false, oldest: null, count: 0 };
    const times = [parseTime(data.fetchedAt), channel ? parseTime(data.officialChannel.fetchedAt) : undefined].filter((time) => time !== undefined);
    return { present: true, oldest: times.includes(null) ? null : Math.min(...times), count: videos };
  }
  if (kind === "stats") {
    const entries = data.videos && typeof data.videos === "object" && !Array.isArray(data.videos) ? Object.values(data.videos) : [];
    if (!entries.length) return { present: false, oldest: null, count: 0 };
    const times = entries.map((entry) => parseTime(entry?.fetchedAt));
    return { present: true, oldest: times.includes(null) ? null : Math.min(...times), count: entries.length };
  }
  if (kind === "feed") {
    const items = Array.isArray(data.items) ? data.items.filter((item) => item?.kind === "mv") : [];
    if (!items.length) return { present: false, oldest: null, count: 0 };
    const times = items.map(mvItemFetchedTime);
    return { present: true, oldest: times.includes(null) ? null : Math.min(...times), count: items.length };
  }
  return { present: false, oldest: null, count: 0 };
}

// 取得からの日数（小数）。分からなければ null
export function ageDaysOf(time, now) {
  return time === null || time === undefined ? null : (now.getTime() - time) / DAY_MS;
}

// 使い回してよいか（取得から27日未満）。古さが分からないものは使い回さない
export function isWithinGuardLimit(time, now, limitDays = EXPIRY_GUARD_LIMIT_DAYS) {
  const age = ageDaysOf(time, now);
  return age !== null && age < limitDays;
}

// 公開中のファイルの読み取りの結果（{ appearances: { state: "ok"|"absent"|"unreadable", data }, ... }）から、古さの表を作る
export function describePublished(read, now) {
  const out = {};
  for (const kind of Object.keys(EXPIRY_GUARD_FILES)) {
    const entry = read?.[kind] ?? { state: "unreadable", data: null };
    const content = entry.state === "ok" ? youtubeContentOf(kind, entry.data) : { present: false, oldest: null, count: 0 };
    const age = ageDaysOf(content.oldest, now);
    out[kind] = { state: entry.state, present: content.present, count: content.count, ageDays: age, overLimit: content.present && !isWithinGuardLimit(content.oldest, now) };
  }
  return out;
}

const isTrue = (value) => String(value ?? "").trim() === "true";

// 公開前の点検（steps.audit.outputs の block と status）を3つに分ける（v465 audit12）。
//   "pass"      … block=false（止めていない。audit_override の印で止めなかった回も）
//   "block"     … block=true で status が incomplete でない（重大なデータの食い違い。v463 の出力〈status が無い〉の true もこれ）
//   "unchecked" … block=true・status=incomplete（点検できていない）／block が空・おかしな値（点検の結果が無い）
export function auditStateOf(auditBlock, auditStatus) {
  const block = String(auditBlock ?? "").trim();
  if (block === "false") return "pass";
  if (block === "true" && String(auditStatus ?? "").trim() !== "incomplete") return "block";
  return "unchecked";
}

// 公開する回か・強制するか・知らせるかを決める。
// 入力（ワークフローの値は文字のまま渡してよい）：
//   event（github.event_name）・dryRun・removeRequested（workflow_dispatch の入力。手動の実行のときだけ効く）・
//   publishDeploy（steps.publish.outputs.deploy）・stale（古いコード）・newsBlock・calendarBlock（"false" のときだけ「止めていない」）・
//   auditBlock・auditStatus（公開前の点検。auditStateOf で分ける）・published（describePublished の結果）
// 戻り値：{ deploy（この回は公開するか）, force（公開しない回を、この回の版〈HEAD〉から外した公開に変えるか）,
//          restore（v466 wf13：HEAD は出せないので、最後に正常に公開した版の控えから外した公開を試すか）,
//          mode（"trim"＝27日以上を外す／"remove-all"＝全部外す）, alert（本人に知らせるか）, reason,
//          needs（外したい理由の一覧）, blockers（HEAD を出せない理由の一覧）, notes（本人に伝えておくこと。v466 からは空） }
export function decideExpiryGuard({ event, dryRun, removeRequested, publishDeploy, stale, newsBlock, calendarBlock, auditBlock, auditStatus, published = {} }) {
  const manual = event === "workflow_dispatch";
  const remove = manual && isTrue(removeRequested);
  const mode = remove ? "remove-all" : "trim";
  const base = { mode, needs: [], blockers: [], notes: [], restore: false };
  if (manual && isTrue(dryRun)) {
    return { ...base, deploy: false, force: false, alert: false, reason: `確かめるだけの実行（dry_run）なので公開しない${remove ? "（YouTube のデータを外す公開もしない）" : ""}` };
  }
  const deploy = isTrue(publishDeploy) && !isTrue(stale);
  if (deploy) {
    return { ...base, deploy: true, force: false, alert: false, reason: remove ? "この回は公開する（手動の指示で、YouTube のデータを全部外して載せる）" : `この回は公開する（YouTube のデータは取得から${EXPIRY_GUARD_LIMIT_DAYS}日未満のものだけを載せる）` };
  }
  const needs = [];
  if (remove) needs.push("手動の実行で「YouTube のデータを外して公開する」（remove_youtube_data）に印");
  for (const [kind, info] of Object.entries(published)) {
    if (info?.overLimit) needs.push(`公開中の${EXPIRY_GUARD_LABELS[kind] ?? kind}が取得から${info.ageDays === null ? "何日か分からない" : `${Math.floor(info.ageDays)}日`}（${EXPIRY_GUARD_LIMIT_DAYS}日以上）`);
  }
  if (!needs.length) {
    return { ...base, deploy: false, force: false, alert: false, reason: `この回は公開しない。公開中の YouTube のデータは取得から${EXPIRY_GUARD_LIMIT_DAYS}日未満（または無い・読めない）なので、そのままでよい` };
  }
  if (isTrue(stale)) {
    return { ...base, needs, deploy: false, force: false, alert: false, reason: "この実行のコードは master の先頭より古いので強制しない（新しい push の実行が公開する）" };
  }
  // 自動の強制（取得から27日以上）か。手動の指示だけで外すときは false
  const automatic = needs.some((need) => need.startsWith("公開中の"));
  const audit = auditStateOf(auditBlock, auditStatus);
  // この回の版（HEAD）を出せない理由（v466 wf13：どれかがあれば HEAD は出さない。点検できていない日も、自動・手動を問わず出さない）
  const blockers = [];
  if (String(newsBlock ?? "") !== "false") blockers.push("最新情報の前のデータを入れ直せない（この回の版を出すと、取得済みの記事が公開から消えて戻らない）");
  if (String(calendarBlock ?? "") !== "false") blockers.push("カレンダーの前のデータを入れ直せない（この回の版を出すと、取得済みの予定が公開から消える）");
  if (audit === "block") blockers.push("公開前のデータの点検が、重大なデータの食い違いで公開を止めた（壊れると分かっている版は出さない）");
  if (audit === "unchecked") blockers.push("公開前のデータの点検ができていない（道具の失敗・時間切れ。点検していない版は出さない）");
  if (blockers.length) {
    // 最後に正常に公開した版の控えから、YouTube のデータだけを外した版を作って公開する（safe-copy.mjs restore。できなければ公開しない・手動の対応を知らせる）。
    // 知らせるのは自動の回（取得・公開が長く止まっている印）。控えからの公開ができなかったときは、手動の回も safe-copy.mjs が知らせる
    return {
      ...base,
      needs,
      blockers,
      deploy: false,
      force: false,
      restore: true,
      alert: automatic,
      reason: `${needs.join("・")}ので YouTube のデータを外したいが、この回の版は出せない（${blockers.join("／")}）。最後に正常に公開した版（控え）から、YouTube のデータだけを外した版を作って公開する（できなければ公開しない）`,
    };
  }
  // この回の版は点検を通っている（止める理由が無い）。この回の版から外して公開する。
  // 自動で強制したときは知らせる（取得が長く止まっている印）。手動の指示だけで外したときは知らせない（本人が決めたこと）
  return { ...base, needs, deploy: false, force: true, alert: automatic, reason: `この回は公開しない予定だったが、${needs.join("・")}ので、この回の版（点検を通った版）から YouTube のデータを外して公開する` };
}

// この回の公開物（手元のファイル）を、決まりに合わせる。中身は変えず、外す・項目を抜くだけ（新しい数字・題は作らない）。
//   local：{ appearances, stats, feed }（読めたものの中身。無ければ null）
//   戻り値：{ appearances: { action: "keep"|"remove"|"none" }, stats: { action: "keep"|"trim"|"remove"|"none", data, removed },
//            feed: { action: "keep"|"strip"|"none", data, removed } }
export function planLocalCleanup(local, { now, mode = "trim", limitDays = EXPIRY_GUARD_LIMIT_DAYS } = {}) {
  const removeAll = mode === "remove-all";
  const plan = {};
  // 出演図鑑：1つのファイルに1回の取得。27日以上・古さが分からない・全部外す → ファイルごと外す
  const appearances = youtubeContentOf("appearances", local?.appearances);
  if (!local?.appearances) plan.appearances = { action: "none" };
  else if (removeAll || !appearances.present || !isWithinGuardLimit(appearances.oldest, now, limitDays)) plan.appearances = { action: "remove" };
  else plan.appearances = { action: "keep" };
  // 再生回数：動画ごとの取得の日時。27日以上の数字だけ抜く（全部抜けたらファイルごと外す）
  const stats = local?.stats;
  if (!stats) plan.stats = { action: "none", removed: 0 };
  else if (removeAll || !stats.videos || typeof stats.videos !== "object" || Array.isArray(stats.videos)) plan.stats = { action: "remove", removed: Object.keys(stats.videos ?? {}).length };
  else {
    const kept = Object.entries(stats.videos).filter(([, entry]) => isWithinGuardLimit(parseTime(entry?.fetchedAt), now, limitDays));
    const removed = Object.keys(stats.videos).length - kept.length;
    if (!kept.length) plan.stats = { action: "remove", removed };
    else if (!removed) plan.stats = { action: "keep", removed: 0 };
    else {
      const times = kept.map(([, entry]) => parseTime(entry.fetchedAt));
      plan.stats = {
        action: "trim",
        removed,
        data: { ...stats, fetchedAt: new Date(Math.max(...times)).toISOString(), expiresAt: new Date(Math.min(...times) + YOUTUBE_DATA_MAX_AGE_DAYS * DAY_MS).toISOString(), videos: Object.fromEntries(kept) },
      };
    }
  }
  // 索引：MV の項目だけ抜く（公式サイトの項目・印と日時の台帳は残す）
  const feed = local?.feed;
  if (!feed || !Array.isArray(feed.items)) plan.feed = { action: "none", removed: 0 };
  else {
    const items = feed.items.filter((item) => item?.kind !== "mv" || (!removeAll && isWithinGuardLimit(mvItemFetchedTime(item), now, limitDays)));
    const removed = feed.items.length - items.length;
    plan.feed = removed ? { action: "strip", removed, data: { ...feed, items } } : { action: "keep", removed: 0 };
  }
  return plan;
}

// 強制した回（公開しない予定だった回）に、手元に出演図鑑が無いとき（YouTube の取得に失敗して「前のまま（keep-live）」と決めた回）は、
// 公開中の出演図鑑が取得から27日未満なら、それを入れ直す（keep-previous.mjs と同じ決まり。外すのは27日以上のものだけで、
// まだ使い回してよい出演図鑑まで、再生回数・索引の都合で消さない）。手動で全部外す回（remove-all）は入れ直さない。
// 形の検査（validateYoutubePublishedData）は、呼ぶ側（expiry-guard.mjs）が書く前に行う
export function shouldRestorePublishedAppearances({ decision, localAppearances, publishedRead, now }) {
  if (!decision?.force || decision.mode !== "trim" || localAppearances) return false;
  if (publishedRead?.state !== "ok") return false;
  const content = youtubeContentOf("appearances", publishedRead.data);
  return content.present && isWithinGuardLimit(content.oldest, now);
}

// 実行の記録（Summary）の1行。数と日数だけ（題・説明・再生回数は書かない）
export function describeGuardSummary({ decision, published, plan, restored = false }) {
  const ages = Object.entries(published ?? {})
    .map(([kind, info]) => `${EXPIRY_GUARD_LABELS[kind]} ${info.state === "ok" ? (info.present ? `取得から${info.ageDays === null ? "?" : info.ageDays.toFixed(1)}日` : "無し") : info.state === "absent" ? "無し（404）" : "読めない"}`)
    .join("・");
  const actions = plan
    ? [`出演図鑑 ${restored && plan.appearances.action === "keep" ? `公開中の分を入れ直した（${EXPIRY_GUARD_LIMIT_DAYS}日未満）` : { keep: "そのまま", remove: "外した", none: "無い" }[plan.appearances.action]}`, `再生回数 ${{ keep: "そのまま", trim: `${plan.stats.removed}本の数字を外した`, remove: "外した", none: "無い" }[plan.stats.action]}`, `索引の MV の項目 ${plan.feed.removed}件を外した`].join("・")
    : "公開物は変えない";
  return `YouTube のデータの期限の守り（${EXPIRY_GUARD_LIMIT_DAYS}日）：${decision.reason}。公開中：${ages}。この回の公開物：${actions}`;
}

// Issue（YouTube 出演図鑑の自動更新：確認が必要です）に足す文。数・日数・すること だけ（題・説明・再生回数は書かない）
export function describeGuardForIssue({ decision, published, runUrl = "" }) {
  if (!decision?.alert) return "";
  const lines = ["", "## YouTube のデータの期限（取得から30日を超えて残さない決まり）", ""];
  const ages = Object.entries(published ?? {})
    .filter(([, info]) => info.present)
    .map(([kind, info]) => `${EXPIRY_GUARD_LABELS[kind]}：取得から${info.ageDays === null ? "何日か分からない" : `${Math.floor(info.ageDays)}日`}（${info.count}件）`);
  if (ages.length) lines.push(`- 公開中の YouTube のデータ：${ages.join("・")}`);
  if (decision.force) {
    lines.push(`- この回は公開しない予定でしたが、取得から${EXPIRY_GUARD_LIMIT_DAYS}日以上のデータがあるので、この回の版（公開前の点検を通った版）から YouTube のデータを外して（${EXPIRY_GUARD_LIMIT_DAYS}日未満のものだけにして）公開します（このあとの Pages への公開が成功すれば、サイトから外れます。失敗したときは別の知らせが出ます）。`);
    (decision.notes ?? []).forEach((note) => lines.push(`- 注意：${note}。`));
    lines.push("- YouTube の取得・公開が長く止まっています。この Issue の前の知らせと、実行の記録を見てください（キー・割り当て・合図の止まり・公開前の点検）。");
  } else if (decision.restore) {
    // 【v466 wf13】この回の版は出せないので、最後に正常に公開した版の控えから外す。結果（できた／手動の対応が要る）は safe-copy.mjs がこの下に足す
    lines.push(`- 公開中の YouTube のデータが取得から${EXPIRY_GUARD_LIMIT_DAYS}日以上ですが、この回の版は出せません（点検していない・壊れると分かっている・記事や予定を失う版は出さない）。`);
    decision.blockers.forEach((blocker) => lines.push(`  - この回の版を出せない理由：${blocker}`));
    lines.push("- そこで、最後に正常に公開した版（控え）から、YouTube のデータだけを外した版を作って公開します。結果は下の節に書きます（できなかったときは公開せず、下の節に、することを書きます）。");
  } else {
    lines.push(`- 公開中の YouTube のデータが取得から${EXPIRY_GUARD_LIMIT_DAYS}日以上ですが、この回は公開できませんでした（サイトは前のまま）。`);
    decision.blockers.forEach((blocker) => lines.push(`  - 止めた理由：${blocker}`));
    lines.push("- 本人がすること：");
    lines.push("  1. 止めた理由を直す（最新情報・カレンダーの「読めない」は、公開中のサイトが開けるか・実行の記録のその行を見る。点検なら、点検の知らせの直し方）。直れば次の実行で自動で外れます。");
    lines.push("  2. 取得から30日に近づいても直らないとき：［Settings］→［Pages］で公開を止めると、YouTube のデータも消えます（アプリ全体が見られなくなります。本人の判断）。");
    lines.push("  3. 詳しくは scripts/youtube/SETUP.md の「YouTube のデータの期限」。");
  }
  if (runUrl) lines.push(`- 実行の記録：${runUrl}`);
  return `${lines.join("\n")}\n`;
}
