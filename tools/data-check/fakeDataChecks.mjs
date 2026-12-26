// 架空のデータ（撮影用・試験用の再生回数・公開日・再生記念）が本番に混ざらないかの点検（2026-12-26 v466 wf13 新設・本人の依頼【1】の最後の行）。
//
// 【なぜ要るか】MV ギャラリー・再生記念の画面は、撮影や試験のときに「架空の再生回数」「架空の再生記念（例：テスト用の架空の発表・example.com）」を
//   ブラウザの中だけで返して確かめている（v465 gal12 など）。決まりは「架空のデータは js/data・data/ に書かない（route で返すだけ）」。
//   うっかり js/data にコミットしたり、data/ に撮影用のファイルを置いたままにしたりすると、本番のアプリが「無いお祝い」「作った数」を出す。
// 【この点検が見るもの】（どれも読むだけ・外へは行かない・データを書き換えない）
//   1. js/data/mvMilestones.js：出典の種類（source.type）が test などでない・出典の URL が example.com などでない・
//      文に「テスト用」「架空」「模擬」「ダミー」「撮影用」などが無い → あれば重大（block）。決めていない出典の種類は軽い警告（warn）
//   2. js/data 全体：URL が example.com・.invalid・.test・localhost など（架空・試験用の宛先）→ 重大（block）
//   3. js/data 全体：再生回数などの YouTube の統計（viewCount など）を書いていない → あれば重大（block。API のデータは git に入れない決まり・作った数を混ぜない）
//   4. js/data・data/ のファイル：名前が fake・dummy・mock・架空・撮影用 など（撮影用の架空の再生回数のファイル）→ git に入っていれば重大、手元だけなら軽い警告
//      YouTube API のデータのファイル（data/official-video-stats.json など）→ git に入っていれば重大、手元だけなら軽い警告（撮る間だけ・終わったら消す）
//   5. 公開物の YouTube のデータ（ワークフローが作った data/official-video-stats.json など）：source が決まった値・fetchedAt が読めて未来でない・
//      再生回数のファイルに架空の印が無い・知らない動画 ID が無い（checkPublishedApiData。scripts/youtube/expiry-guard.mjs と safe-copy.mjs が公開の直前に使う）
// 【重さの理由】架空の数・お祝いは「はっきり間違った情報」なので、git の中にあれば公開を止める（直すのは人）。
//   公開の直前に作るファイル（毎回作り直す・取り直す）は、公開全体は止めず、そのファイル（項目）だけを公開物から外す（アプリは「準備中」と出す）。
//   全体を止めると、最新情報・カレンダーの更新まで止まり、架空のデータを外すという目的には大きすぎるため。
// 【しないこと】YouTube の動画の題（API の文字）は調べない：本物の題に「テスト」「ダミー」などの言葉が入りうるので、まちがって本物を外さないため。
//   node（scripts/checks/pre-publish-audit.mjs）と tests.html の両方から import できるよう、DOM・通信・ファイルに触れない。

// 架空・試験の印の言葉（データの文の中。題・名前の言葉と重なりにくいものだけ）
export const FAKE_TEXT_PATTERN = /テスト用|試験用|架空|模擬|ダミー|撮影用|見本のデータ|サンプルデータ|\bdummy\b|\bfake\b|\bmock\b|lorem ipsum|placeholder/i;
// 出典の種類に使ってはいけない値（撮影の道具が使った "test" など）
export const FAKE_SOURCE_TYPE_PATTERN = /^(?:test|tests|testing|fake|dummy|mock|sample|demo|sim|simulation|example|placeholder)$|test|fake|dummy|mock/i;
// MV メモリアルの出典の種類として決めたもの（js/data/mvMilestones.js）。ほかの値は軽い警告（新しい種類なら、ここに足す）
export const MILESTONE_SOURCE_TYPES = Object.freeze(["official-x", "label-press", "official-site"]);
// 架空・試験用の宛先（RFC 2606・6761 の予約名と、手元の宛先）
export const FAKE_HOST_SUFFIXES = Object.freeze(["example.com", "example.net", "example.org", "example", "invalid", "test", "localhost", "local"]);
const LOCAL_HOST_PATTERN = /^(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[?::1\]?|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2})$/i;
// YouTube の統計の項目の名前（js/data には書かない）
export const STAT_KEYS = Object.freeze(["viewCount", "viewCounts", "likeCount", "commentCount", "favoriteCount", "subscriberCount", "statistics"]);
// 撮影用・試験用のファイルの名前
export const FAKE_FILE_PATTERN = /fake|dummy|mock|架空|模擬|ダミー|撮影用|テスト用|sample[-_]?stats|test[-_]?stats|stats[-_]?(?:test|sample|shot|fake)/i;
// YouTube API のデータのファイル（git に入れない。Pages の公開物にだけ入る）
export const API_DATA_FILES = Object.freeze(["data/official-video-stats.json", "data/youtube-appearances.json", "data/auto-feed.json"]);
// 公開物の YouTube のデータの source（作る道具が書く値。scripts/youtube/videoStatsCore.mjs・js/youtubeRefreshCore.js）
export const API_SOURCES = Object.freeze({ stats: "youtube-data-api-v3", appearances: "YouTube Data API v3" });

const DAY_MS = 24 * 60 * 60 * 1000;
// 公開物の fetchedAt を「未来」とみなす余裕（同じ実行で作ったものは今より前。時計のずれだけ許す）
export const FUTURE_TOLERANCE_MS = 60 * 60 * 1000;

const hostOf = (url) => {
  try {
    return new URL(String(url).trim()).hostname.toLowerCase();
  } catch {
    return null;
  }
};

// 架空・試験用の宛先か
export function isFakeHost(host) {
  const name = String(host ?? "").toLowerCase().replace(/\.$/, "");
  if (!name) return false;
  if (LOCAL_HOST_PATTERN.test(name)) return true;
  return FAKE_HOST_SUFFIXES.some((suffix) => name === suffix || name.endsWith(`.${suffix}`));
}

// 値の木の中の文字を1つずつ渡す（at は場所）
function walkStrings(value, at, visit) {
  if (typeof value === "string") visit(value, at);
  else if (Array.isArray(value)) value.forEach((item, index) => walkStrings(item, `${at}[${index}]`, visit));
  else if (value && typeof value === "object") Object.entries(value).forEach(([key, item]) => walkStrings(item, `${at}.${key}`, visit));
}
function walkKeys(value, at, visit) {
  if (Array.isArray(value)) value.forEach((item, index) => walkKeys(item, `${at}[${index}]`, visit));
  else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => {
      visit(key, item, at);
      if (item && typeof item === "object") walkKeys(item, `${at}.${key}`, visit);
    });
  }
}

// 文の中の架空の印（最初に見つかった言葉。無ければ null）
export function fakeMarkerOf(text) {
  const found = FAKE_TEXT_PATTERN.exec(String(text ?? ""));
  return found ? found[0] : null;
}

// 1. MV メモリアル（再生記念）の架空のデータ
//   milestones：MV_MILESTONES の並び。戻り値：findings（{ level, area: "fake", file, id, message }）
export function checkMilestonesForFakeData(milestones) {
  const file = "js/data/mvMilestones.js";
  const findings = [];
  (milestones ?? []).forEach((entry, index) => {
    const at = `MV_MILESTONES[${index}]（${entry?.songId}・${entry?.views}）`;
    const type = String(entry?.source?.type ?? "");
    if (FAKE_SOURCE_TYPE_PATTERN.test(type)) findings.push({ level: "error", area: "fake", file, id: at, message: `出典の種類が「${type}」（撮影・試験用の架空の再生記念の印）。本番のアプリに無いお祝いが出る` });
    else if (!MILESTONE_SOURCE_TYPES.includes(type)) findings.push({ level: "warn", area: "fake", file, id: at, message: `出典の種類「${type || "（無い）"}」が決めた値（${MILESTONE_SOURCE_TYPES.join("・")}）ではない（新しい種類なら tools/data-check/fakeDataChecks.mjs に足す）` });
    const seen = new Set();
    walkStrings(entry, at, (text, where) => {
      const marker = fakeMarkerOf(text);
      if (marker && !seen.has(`m:${marker}`)) {
        seen.add(`m:${marker}`);
        findings.push({ level: "error", area: "fake", file, id: where, message: `文に「${marker}」がある（撮影・試験用の架空の再生記念の印）。本番のアプリに無いお祝いが出る` });
      }
      // 出典の URL（source.url・achievedSource）の宛先。js/data 全体の点検（checkModulesForFakeData）は MV_MILESTONES を飛ばすので、ここで見る
      for (const found of String(text).matchAll(/https?:\/\/[^\s"'<>)）]+/gi)) {
        const host = hostOf(found[0]);
        if (host && isFakeHost(host) && !seen.has(`h:${host}`)) {
          seen.add(`h:${host}`);
          findings.push({ level: "error", area: "fake", file, id: where, message: `出典の宛先 ${host} は架空・試験用の名前（撮影・試験用の架空の再生記念の印）。本番のアプリに無いお祝いが出る` });
        }
      }
    });
  });
  return findings;
}

// 2・3. js/data 全体：架空・試験用の宛先の URL と、YouTube の統計の項目
//   modules：{ "songs.js": そのファイルの export, … }
export function checkModulesForFakeData(modules) {
  const findings = [];
  Object.entries(modules ?? {}).forEach(([fileName, exports]) => {
    const file = `js/data/${fileName}`;
    Object.entries(exports ?? {}).forEach(([exportName, value]) => {
      // MV メモリアルの宛先は checkMilestonesForFakeData が見る（同じ食い違いを2回出さない）
      const milestoneList = fileName === "mvMilestones.js" && exportName === "MV_MILESTONES";
      if (!milestoneList) walkStrings(value, exportName, (text, at) => {
        for (const found of String(text).matchAll(/https?:\/\/[^\s"'<>)）]+/gi)) {
          const host = hostOf(found[0]);
          if (host && isFakeHost(host)) findings.push({ level: "error", area: "fake", file, id: at, message: `URL の宛先 ${host} は架空・試験用の名前（example.com・.invalid・localhost など）。本番のアプリが開けないリンク・架空の出典を出す` });
        }
      });
      walkKeys(value, exportName, (key, _item, at) => {
        if (STAT_KEYS.includes(key)) findings.push({ level: "error", area: "fake", file, id: `${at}.${key}`, message: `YouTube の統計（${key}）が js/data にある（API のデータは git に入れない決まり・作った数を本番に混ぜない。今の再生回数は data/official-video-stats.json〈公開物だけ〉から読む）` });
      });
    });
  });
  return findings;
}

// 4. js/data・data/ のファイル
//   present：今あるファイルの場所の並び（"js/data/x.js"・"data/a/b.json" の形）
//   tracked：git に入っているファイルの場所の Set（git が使えないとき null＝今あるもの全部を git にあるとみなす。止める側）
//   contents：{ 場所: 中身の JSON（読めなければ undefined）}（YouTube API のデータのファイルだけ）
export function checkDataFilesForFakeData({ present = [], tracked = null, contents = {} } = {}) {
  const findings = [];
  const inGit = (file) => tracked === null || tracked.has(file);
  present.forEach((file) => {
    const name = file.split("/").pop();
    if (FAKE_FILE_PATTERN.test(name)) {
      if (inGit(file)) findings.push({ level: "error", area: "fake", file, id: file, message: `撮影・試験用らしい名前のファイル（${name}）が git に入っている（架空の再生回数などを本番に混ぜない。ブラウザの中だけで返す決まり）` });
      else findings.push({ level: "warn", area: "fake", file, id: file, message: `撮影・試験用らしい名前のファイル（${name}）が手元の ${file.split("/").slice(0, -1).join("/")} にある（git には入っていない。架空のデータは js/data・data/ に置かない決まりなので、外へ移すか消す）` });
    }
  });
  API_DATA_FILES.forEach((file) => {
    if (!present.includes(file)) return;
    const data = contents[file];
    const marker = file.endsWith("official-video-stats.json") ? fakeStatsMarkerOf(data) : null;
    if (inGit(file)) {
      findings.push({ level: "error", area: "fake", file, id: file, message: `YouTube API のデータのファイルが git に入っている（取得から30日を超えて残る・${marker ? `架空の印「${marker}」がある` : "公開のたびに作り直すファイル"}）。git から外す（git rm --cached）` });
    } else {
      findings.push({ level: "warn", area: "fake", file, id: file, message: `手元に YouTube API のデータのファイルがある（git には入っていない）${marker ? `。架空の印「${marker}」がある（撮影用）` : ""}。撮る間だけ置き、終わったら消す決まり` });
    }
  });
  return findings;
}

// 再生回数のファイルの架空の印（source が違う・note などに架空の言葉）。無ければ null
export function fakeStatsMarkerOf(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if (data.source !== API_SOURCES.stats) return `source が「${String(data.source ?? "（無い）")}」`;
  // 題の無いファイル（数字と日時だけ）なので、文の項目（note など）を全部見てよい
  let found = null;
  walkStrings({ ...data, videos: undefined }, "stats", (text) => {
    found = found ?? fakeMarkerOf(text);
  });
  return found;
}

// 5. 公開物の YouTube のデータ（公開の直前）。kind："stats"｜"appearances"｜"feed"
//   knownVideoIds：アプリが知っている動画 ID（js/officialVideos.js の listAllOfficialVideos。再生回数のときだけ使う）
//   戻り値：{ ok（ファイルごと使ってよいか）, errors（ファイルごと外す理由）, dropIds（再生回数：外す動画 ID）, dropKeys（索引：外す MV の項目の key） }
export function checkPublishedApiData(kind, data, { now = new Date(), knownVideoIds = null } = {}) {
  const errors = [];
  const dropIds = [];
  const dropKeys = [];
  const nowMs = now.getTime();
  const timeProblem = (value, label) => {
    const time = Date.parse(value ?? "");
    if (!Number.isFinite(time)) return `${label} が読めない`;
    if (time > nowMs + FUTURE_TOLERANCE_MS) return `${label} が未来`;
    return null;
  };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, errors: ["JSON のオブジェクトではない"], dropIds, dropKeys };
  if (kind === "stats") {
    const marker = fakeStatsMarkerOf(data);
    if (marker) errors.push(`本物の取得の印でない（${marker}）`);
    const top = timeProblem(data.fetchedAt, "fetchedAt");
    if (top) errors.push(top);
    const known = knownVideoIds ? new Set(knownVideoIds) : null;
    Object.entries(data.videos && typeof data.videos === "object" && !Array.isArray(data.videos) ? data.videos : {}).forEach(([id, entry]) => {
      if (timeProblem(entry?.fetchedAt, "fetchedAt") || (known && !known.has(id))) dropIds.push(id);
    });
  } else if (kind === "appearances") {
    if (data.source !== API_SOURCES.appearances) errors.push(`本物の取得の印でない（source が「${String(data.source ?? "（無い）")}」）`);
    const marker = fakeMarkerOf(data.note ?? "");
    if (marker) errors.push(`本物の取得の印でない（note に「${marker}」）`);
    const top = timeProblem(data.fetchedAt, "fetchedAt");
    if (top) errors.push(top);
    if (data.officialChannel && data.officialChannel.fetchedAt !== undefined) {
      const channel = timeProblem(data.officialChannel.fetchedAt, "officialChannel.fetchedAt");
      if (channel) errors.push(channel);
    }
  } else if (kind === "feed") {
    // 索引は公式サイトの項目も持つので、ファイルごとは外さない。MV の項目（YouTube のデータ）だけ見る
    (Array.isArray(data.items) ? data.items : []).forEach((item) => {
      if (item?.kind !== "mv") return;
      const host = hostOf(item?.source?.url ?? "");
      const youtube = host === "youtube.com" || host === "www.youtube.com" || host === "youtu.be" || host === "m.youtube.com";
      // 取得の日時が無い古い形は、期限（expiresAt）が読めればよい（scripts/youtube/expiryGuard.mjs と同じく、期限から逆に数える）
      const timeIssue = item?.fetchedAt === undefined || item?.fetchedAt === null ? (Number.isFinite(Date.parse(item?.expiresAt ?? "")) ? null : "日時が無い") : timeProblem(item.fetchedAt, "fetchedAt");
      if (!youtube || timeIssue) dropKeys.push(String(item?.key ?? ""));
    });
  }
  return { ok: errors.length === 0, errors, dropIds, dropKeys };
}

// 公開前の点検（auditChecks.mjs）から呼ぶ入口：1〜4 をまとめて流す
//   files を渡さなければ 4 は飛ばす（ワークフローの v465 の点検の道具は files を渡さない＝2段階の公開の1段目でもそのまま動く）
export function runFakeDataChecks({ milestones = [], modules = null, files = null } = {}) {
  return [
    ...checkMilestonesForFakeData(milestones),
    ...(modules ? checkModulesForFakeData(modules) : []),
    ...(files ? checkDataFilesForFakeData(files) : []),
  ];
}

export const FAKE_DATA_DAY_MS = DAY_MS;
