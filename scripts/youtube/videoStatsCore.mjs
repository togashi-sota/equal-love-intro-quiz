// 「MV・公式動画図鑑」の再生回数のデータ（data/official-video-stats.json）を組み立てる決まり（2026-12-23 v460 mv9 新設）。
// 通信・ファイルには触れない（テストから直接呼べるように）。取得は refresh-video-stats.mjs。
//
// 【守ること】（YouTube API Services 開発者ポリシー III.E.4、2026-12-23 に確かめた）
//   - 統計（再生回数）は30日を超えて持たない：動画ごとに fetchedAt を持ち、30日を過ぎた数字は捨てる（延ばさない）
//   - 保存した数字は今の数字に合わせる努力をする：自動の更新で1日1回ほど取り直す
//   - 30日ごとに、動画が消されていないかを確かめる：取りに行って返ってこない動画は数字を捨て、unavailable に入れる
//   - 毎日の数字の履歴は残さない：持つのは最後に取れた1つの数字だけ（git にも入れない。Pages の成果物にだけ置く）
// 【取得に失敗したとき】0 にしない。前に取れた数字を、前の取得の日時のまま残す（取得から27日未満まで。下の VIDEO_STATS_REUSE_MAX_DAYS）。
// 【v463 mvui11】再生できるかの印（任意の項目。無ければ今まで通り）：
//   notEmbeddable：[{ id, checkedAt }] YouTube の設定で埋め込み（ほかのサイト・アプリの中での再生）が止められている動画（status.embeddable が false）
//   blockedInJapan：[{ id, checkedAt }] YouTube の設定で日本からは見られない動画（contentDetails.regionRestriction）
//   どちらも API のデータなので、再生回数と同じ期限（27日未満で使い回し・30日を超えて残さない）。題名・説明は持たない（ID と確かめた日時だけ）。
// 【鍵】このファイルにも出力にも、API キーは入らない（キーは refresh-video-stats.mjs が環境変数から読み、URL にだけ使う）。
export const VIDEO_STATS_SCHEMA = 1;
export const VIDEO_STATS_MAX_AGE_DAYS = 30;
// 【v463 mvui11】前のデータの数字・印を、取り直さずに使い回してよいのは取得から27日未満まで（27日以上なら外して公開する）。
//   30日は規約の上限（開発者ポリシー III.E.4）。実行の抜け・遅れ（最大およそ2日）があっても、公開物に30日を超えて残らないよう3日の余裕をとる。
//   アプリの表示（3日で「最新の数ではありません」・30日で出さない）は変えない（js/officialVideos.js）。ytp11（出演図鑑など）と同じ数字
export const VIDEO_STATS_REUSE_MAX_DAYS = 27;
export const VIDEO_STATS_OUTPUT = "data/official-video-stats.json";
// 1回の自動の更新で何度も取らない（push が続いた日など）。前の取得からこの時間がたっていなければ API を呼ばない
// 【v461 wf10】6時間 → 12時間。v460 の説明の「1日2回まで」を、コードでも守るため（6時間だと push が続く日は1日4回まで取りえた）。
//   毎日 03:06 ごろの合図で1回取り、その日の push は12時間を過ぎた分だけ取り直す → 24時間で最大2回（1回 約6ユニット）。
//   規約（III.E.4.e）の「今の数に合わせる努力」は、毎日1回の取り直しで満たす
export const VIDEO_STATS_MIN_INTERVAL_HOURS = 12;
// 前より大きく減った数字は、取り違えの恐れがあるので使わない（前の数字を残し、知らせる）
export const VIDEO_STATS_SUSPICIOUS_DROP_RATIO = 0.5;
const DAY_MS = 24 * 60 * 60 * 1000;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

export function isAllowedVideoStatsOutput(relativePath) {
  return String(relativePath ?? "").replace(/\\/g, "/").replace(/^\.\//, "") === VIDEO_STATS_OUTPUT;
}

// 前のデータのうち、まだ使える（取得から27日未満・形が正しい）動画の数字だけを返す
export function usablePreviousEntries(previous, now) {
  const out = {};
  if (!previous || typeof previous !== "object" || previous.schema !== VIDEO_STATS_SCHEMA || !previous.videos) return out;
  Object.entries(previous.videos).forEach(([id, entry]) => {
    const fetched = Date.parse(entry?.fetchedAt ?? "");
    if (!VIDEO_ID_PATTERN.test(id) || !/^[1-9]\d*$/.test(String(entry?.viewCount ?? ""))) return;
    if (!Number.isFinite(fetched) || now.getTime() - fetched >= VIDEO_STATS_REUSE_MAX_DAYS * DAY_MS) return;
    out[id] = { viewCount: String(entry.viewCount), fetchedAt: entry.fetchedAt, ...(entry.publishedOn ? { publishedOn: entry.publishedOn } : {}) };
  });
  return out;
}

// 【v463 mvui11】前のデータの「再生できるかの印」（notEmbeddable・blockedInJapan・unavailable の配列）のうち、
// まだ使い回してよいもの（形が正しい・確かめた日時から27日未満・今回取りに行く動画）だけを返す。
//   timeField：日時の項目の名前（印は checkedAt。unavailable は前からの形のまま since＝最初に見られなくなった日時なので、
//   unavailable はファイルの最後の取得（previous.fetchedAt）を、確かめた日時として使う）
function usablePreviousMarks(list, { now, wantedIds, timeOf }) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter((entry) => {
    const id = entry?.id;
    if (!VIDEO_ID_PATTERN.test(id ?? "") || !wantedIds.includes(id) || seen.has(id)) return false;
    const checked = Date.parse(timeOf(entry) ?? "");
    if (!Number.isFinite(checked) || now.getTime() - checked >= VIDEO_STATS_REUSE_MAX_DAYS * DAY_MS) return false;
    seen.add(id);
    return true;
  });
}

// 【v463 mvui11】日本から見られないか（contentDetails.regionRestriction）。
//   allowed があって JP が無い（空なら全部の国で見られない）／blocked に JP がある → true。どちらも無ければ false
//   （YouTube Data API の videos の説明。2026-12-24 に読んだ）
export function isBlockedInJapan(regionRestriction) {
  if (!regionRestriction || typeof regionRestriction !== "object") return false;
  if (Array.isArray(regionRestriction.allowed)) return !regionRestriction.allowed.includes("JP");
  if (Array.isArray(regionRestriction.blocked)) return regionRestriction.blocked.includes("JP");
  return false;
}

// 前の取得から時間がたっていないか（たっていなければ API を呼ばず、前のデータをそのまま使う）
export function isRecentEnough(previous, now, minIntervalHours = VIDEO_STATS_MIN_INTERVAL_HOURS) {
  const fetched = Date.parse(previous?.fetchedAt ?? "");
  return Number.isFinite(fetched) && now.getTime() - fetched >= 0 && now.getTime() - fetched < minIntervalHours * 60 * 60 * 1000;
}

// 公開日を日本時間の日付に
function toJapanDate(iso) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return null;
  return new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 取得の結果（items：videos.list の items。失敗のときは null）と前のデータから、新しいデータを作る。
//   wantedIds：取りに行った動画 ID（図鑑の全部）
//   戻り値：{ data（書き出すもの。数字が1つも無ければ null）, report（知らせる内容） }
export function buildVideoStats({ wantedIds, items, previous, now, fetchError = null }) {
  const nowIso = now.toISOString();
  const kept = usablePreviousEntries(previous, now);
  const report = { fresh: 0, keptPrevious: 0, droppedExpired: 0, unavailable: 0, unlisted: 0, suspicious: [], hiddenCount: 0, fetchError };
  const previousCount = previous?.videos ? Object.keys(previous.videos).length : 0;
  report.droppedExpired = Math.max(0, previousCount - Object.keys(kept).length);
  const videos = {};
  const previousUnavailable = new Map((previous?.unavailable ?? []).filter((entry) => VIDEO_ID_PATTERN.test(entry?.id ?? "")).map((entry) => [entry.id, entry.since]));
  const unavailable = [];
  // 【v463 mvui11】再生できるかの印（任意の項目）
  const notEmbeddable = [];
  const blockedInJapan = [];

  if (!Array.isArray(items)) {
    // 取得に失敗：前の数字を前の日時のまま（取得から27日未満まで）残す。新しい数字は作らない
    Object.entries(kept).forEach(([id, entry]) => {
      if (wantedIds.includes(id)) videos[id] = entry;
    });
    report.keptPrevious = Object.keys(videos).length;
    // 【v463 mvui11】見られない動画の印も、最後に確かめた取得（ファイルの fetchedAt）から27日未満のときだけ残す
    usablePreviousMarks(previous?.unavailable, { now, wantedIds, timeOf: () => previous?.fetchedAt }).forEach((entry) => unavailable.push({ id: entry.id, since: entry.since }));
    usablePreviousMarks(previous?.notEmbeddable, { now, wantedIds, timeOf: (entry) => entry.checkedAt }).forEach((entry) => notEmbeddable.push({ id: entry.id, checkedAt: entry.checkedAt }));
    usablePreviousMarks(previous?.blockedInJapan, { now, wantedIds, timeOf: (entry) => entry.checkedAt }).forEach((entry) => blockedInJapan.push({ id: entry.id, checkedAt: entry.checkedAt }));
  } else {
    const returned = new Map(items.filter((item) => VIDEO_ID_PATTERN.test(item?.id ?? "")).map((item) => [item.id, item]));
    wantedIds.forEach((id) => {
      const item = returned.get(id);
      const privacy = item?.status?.privacyStatus;
      if (item && privacy === "unlisted") {
        // 【v460 レビュー S1】限定公開の公式動画：見られるので「非公開・削除の可能性」とは出さない。数字は持たない（公開の動画だけ数える）
        report.unlisted += 1;
        return;
      }
      if (!item || (privacy && privacy !== "public")) {
        // 返ってこない・公開でない：数字は持たない（消された・非公開の可能性）。いつからかを残す
        unavailable.push({ id, since: previousUnavailable.get(id) ?? nowIso });
        report.unavailable += 1;
        return;
      }
      // 【v463 mvui11】公開の動画の「再生できるか」：埋め込みが止められている・日本から見られない（数字の有無とは別に持つ）
      if (item.status?.embeddable === false) {
        notEmbeddable.push({ id, checkedAt: nowIso });
      }
      if (isBlockedInJapan(item.contentDetails?.regionRestriction)) {
        blockedInJapan.push({ id, checkedAt: nowIso });
      }
      const raw = item.statistics?.viewCount;
      const publishedOn = toJapanDate(item.snippet?.publishedAt);
      if (!/^[1-9]\d*$/.test(String(raw ?? ""))) {
        // 数字が出ていない（0・非表示）：0 は書かない。前の数字があれば前の日時のまま残す
        report.hiddenCount += 1;
        if (kept[id]) videos[id] = kept[id];
        return;
      }
      const before = kept[id] ? Number(kept[id].viewCount) : null;
      if (before && Number(raw) < before * VIDEO_STATS_SUSPICIOUS_DROP_RATIO) {
        report.suspicious.push({ id, before, after: Number(raw) });
        videos[id] = kept[id];
        return;
      }
      videos[id] = { viewCount: String(raw), fetchedAt: nowIso, ...(publishedOn ? { publishedOn } : {}) };
      report.fresh += 1;
    });
    report.keptPrevious = Object.values(videos).filter((entry) => entry.fetchedAt !== nowIso).length;
  }

  // 印の数（取得に失敗した日は、使い回した前の印の数）
  report.notEmbeddable = notEmbeddable.length;
  report.blockedInJapan = blockedInJapan.length;
  if (Object.keys(videos).length === 0) return { data: null, report };
  const times = Object.values(videos).map((entry) => Date.parse(entry.fetchedAt));
  const oldest = Math.min(...times);
  const newest = Math.max(...times);
  const data = {
    schema: VIDEO_STATS_SCHEMA,
    source: "youtube-data-api-v3",
    // 一番新しい取得の日時（画面の「最後の取得」）。期限は一番古い数字から30日
    fetchedAt: new Date(newest).toISOString(),
    expiresAt: new Date(oldest + VIDEO_STATS_MAX_AGE_DAYS * DAY_MS).toISOString(),
    videos,
    unavailable,
    // 【v463 mvui11】任意の項目：ある日だけ書く（無いファイルは v462 と同じ形。古いアプリも新しいアプリも読める）
    ...(notEmbeddable.length ? { notEmbeddable } : {}),
    ...(blockedInJapan.length ? { blockedInJapan } : {}),
  };
  return { data, report };
}

// 書き出す前の検査（鍵らしい文字列が無い・0 が無い・取得から27日未満・期限が30日以内・任意の印の形）
export function checkVideoStatsOutput(data, { now }) {
  const errors = [];
  if (!data || data.schema !== VIDEO_STATS_SCHEMA) errors.push("schema");
  const text = JSON.stringify(data ?? {});
  if (/AIza[0-9A-Za-z_-]{20,}/.test(text) || /"(?:key|apiKey|token)"/i.test(text)) errors.push("鍵のような文字列が入っている");
  Object.entries(data?.videos ?? {}).forEach(([id, entry]) => {
    if (!/^[1-9]\d*$/.test(String(entry.viewCount))) errors.push(`${id} の数字`);
    // 【v463 mvui11】30日 → 27日（使い回してよいのは27日未満。公開物に27日以上の数字を入れない）
    const age = now.getTime() - Date.parse(entry.fetchedAt);
    if (!(age < VIDEO_STATS_REUSE_MAX_DAYS * DAY_MS)) errors.push(`${id} が取得から27日以上たっている`);
  });
  // 【v463 mvui11】任意の印（無ければ検査しない＝v462 の形のまま通る）
  ["notEmbeddable", "blockedInJapan"].forEach((field) => {
    if (data?.[field] === undefined) return;
    if (!Array.isArray(data[field])) {
      errors.push(`${field} が配列ではない`);
      return;
    }
    data[field].forEach((entry) => {
      if (!VIDEO_ID_PATTERN.test(entry?.id ?? "")) errors.push(`${field} の動画 ID の形`);
      const age = now.getTime() - Date.parse(entry?.checkedAt ?? "");
      if (!(age < VIDEO_STATS_REUSE_MAX_DAYS * DAY_MS) || age < -DAY_MS) errors.push(`${field} の ${entry?.id} の日時（27日以上前・未来・無い）`);
      if (Object.keys(entry ?? {}).some((name) => !["id", "checkedAt"].includes(name))) errors.push(`${field} に決めていない項目がある`);
    });
  });
  if (Date.parse(data?.expiresAt ?? "") - Date.parse(data?.fetchedAt ?? "") > VIDEO_STATS_MAX_AGE_DAYS * DAY_MS) errors.push("期限が30日を超える");
  return { ok: errors.length === 0, errors };
}

// 使うユニット（videos.list は 1回 1ユニット・50本まで）
export function estimateUnits(idCount) {
  return Math.ceil(idCount / 50);
}
