// 「1つの公式情報を入れたら、どの機能に出るか」の対応表と、それが本当かを確かめる仕組み（2026-12-23 v461 auto10 新設）。
//
// 【何のためか】
//   このアプリは、同じ事実を1か所（js/data の決まったファイル）にだけ書き、画面・質問AI・全体検索・今日は何の日などは
//   そのファイルを import して毎回作る作り。だから「入れる先のファイル」さえ正しければ、関係する機能すべてに漏れなく出る。
//   ただ、画面の作りを直したときに、ある機能がそのファイルを読まなくなる（＝反映されなくなる）ことに気づきにくい。
//   ここでは、機能の入り口のファイルから import をたどり、「その機能が本当にそのデータを読んでいるか」を機械で確かめる。
//
// 【決まり】
//   ・ファイルを読む関数（readText）は外から渡す。node（fs）と tests.html（fetch）の両方で使えるように、ここでは何も import しない。
//   ・たどるのは、文字で書かれた import（import … from "./x.js"・import("./x.js")・export … from "./x.js"）だけ。
//     文字を組み立てる import（import(`./${name}.js`)）は、たどれない（技術の限界）。その形を使う機能は、入り口を複数書いて補う。
//   ・データは読むだけ。書き換えない。

// ---- 機能（画面・仕組み）と、その入り口のファイル ----
export const PROPAGATION_FEATURES = Object.freeze([
  { id: "quiz", label: "ゲーム（全モードの出題）", entries: ["js/songReadiness.js", "js/onlineBattleQuizCatalog.js"] },
  { id: "songList", label: "楽曲一覧・曲の動画ボタン", entries: ["js/songVideo.js", "js/songReadiness.js"] },
  { id: "discography", label: "CD・作品図鑑・年表", entries: ["js/discographyScreen.js", "js/cdBonusScreen.js"] },
  { id: "centers", label: "歴代センター", entries: ["js/centersScreen.js"] },
  { id: "members", label: "メンバーの個人ページ", entries: ["js/membersScreen.js"] },
  { id: "onThisDay", label: "今日はイコラブの何の日？", entries: ["js/onThisDayData.js"] },
  { id: "qa", label: "質問AI", entries: ["js/qaEngine.js"] },
  { id: "search", label: "全体検索", entries: ["js/appSearchIndex.js"] },
  { id: "officialVideos", label: "MV・公式動画図鑑", entries: ["js/officialVideos.js"] },
  { id: "seichi", label: "聖地巡礼", entries: ["js/seichiScreen.js"] },
  { id: "liveHub", label: "ライブ履歴・次のライブ", entries: ["js/liveHubScreen.js"] },
  { id: "setlist", label: "セットリスト・ライブ映像", entries: ["js/setlistView.js"] },
  { id: "calendar", label: "カレンダー", entries: ["js/calendarScreen.js"] },
  { id: "anniversary", label: "＝LOVEの歩み（周年）", entries: ["js/anniversaryScreen.js"] },
  { id: "tvMusic", label: "音楽番組", entries: ["js/tvAppearancesScreen.js"] },
  { id: "tvVariety", label: "テレビ出演（バラエティ・ラジオ）", entries: ["js/tvVarietyScreen.js"] },
  { id: "commercials", label: "CM・企業コラボ", entries: ["js/commercialsSection.js"] },
  { id: "magazines", label: "雑誌", entries: ["js/magazinesSection.js"] },
  { id: "goods", label: "歴代グッズ", entries: ["js/goodsScreen.js"] },
  { id: "dailyCheck", label: "毎日の自動の点検（確認待ちの Issue）", entries: ["scripts/candidates/find-candidates.mjs"] },
  { id: "dataCheck", label: "情報の点検（tools/data-check）", entries: ["tools/data-check/checks.mjs"] },
]);

// ---- 公式情報の種類ごとの「入れる先」と「出るはずの機能」 ----
// sources：人が書くファイル（role：必須／条件つき）。expect：そのファイルを読んでいるはずの機能（PROPAGATION_FEATURES の id）。
// auto：入れなくても自動で出る所（公式 SCHEDULE・NEWS・YouTube から毎日作るもの）。decide：自動にしない理由・人が決めること。
// 【変えるとき】expect に書いた機能が本当にそのファイルを読んでいるかを、tests/propagationV461.test.js が毎回確かめる。
export const PROPAGATION_KINDS = Object.freeze([
  {
    id: "release",
    label: "新しいシングル・アルバム・配信曲の発表",
    sources: [
      { file: "js/data/songs.js", role: "必須" },
      { file: "js/data/discography.js", role: "必須" },
      { file: "js/data/cdBonus.js", role: "CD の作品なら必須" },
      { file: "js/data/centerSources.js", role: "センターを書いたら必須" },
      { file: "js/data/seichiMvLedger.js", role: "必須（MV が無ければ mv: \"none\"）" },
      { file: "js/data/cdSales.js", role: "発売後・公表されてから" },
    ],
    expect: ["quiz", "songList", "discography", "centers", "members", "onThisDay", "qa", "search", "officialVideos", "dailyCheck", "dataCheck"],
    auto: "公式 SCHEDULE の発売予定はカレンダーに毎日自動。公式 DISCOGRAPHY の新しい作品・曲は「自動の欄」に候補として出る",
    decide: "正式な曲名・曲 ID・表題曲かカップリングか・歌唱メンバー・センター（推測で決めない）。音源を入れるまでクイズには出ない",
  },
  {
    id: "mv",
    label: "新しい公式 MV（本編）の公開",
    sources: [
      { file: "js/data/songs.js", role: "必須（youtubeUrl）" },
      { file: "js/data/seichiMvLedger.js", role: "必須（videoUrl・publishedAt）" },
    ],
    expect: ["songList", "onThisDay", "qa", "officialVideos", "seichi", "dataCheck"],
    auto: "公式チャンネルの新しい本編らしい動画は「自動の欄」に候補（30日で消える）",
    decide: "どの曲の MV か（題から機械で決めきれない）・本編か別のバージョンか",
  },
  {
    id: "officialVideo",
    label: "公式動画（ライブ映像・Dance Practice・FAN CAM・歌唱映像など）",
    sources: [{ file: "js/data/officialVideos.js", role: "必須（MV 本編は書かない）" }],
    expect: ["officialVideos", "qa"],
    auto: "なし（動画の自動検出は mvdata10 の係が改善中）",
    decide: "曲・メンバー・公演・種類の対応（題の書き方がまちまち）",
  },
  {
    id: "mvMilestone",
    label: "公式が発表した MV 再生回数の節目",
    sources: [{ file: "js/data/mvMilestones.js", role: "必須（発表日・出典）" }],
    expect: ["officialVideos", "qa"],
    auto: "なし（公式 X は API が有料のため読まない）",
    decide: "公式の発表かどうか・発表日（達成日と分ける）",
  },
  {
    id: "liveAnnounced",
    label: "ライブ・公演の発表",
    sources: [{ file: "js/data/liveHistory.js", role: "必須（日付・会場・出典）" }],
    expect: ["liveHub", "onThisDay", "qa", "search", "dailyCheck", "dataCheck"],
    auto: "公式 SCHEDULE の公演はカレンダーに毎日自動。ライブ履歴に無い公演は「自動の欄」に候補",
    decide: "ツアーのまとめ方・公演名の正式な表記・中止や延期の扱い",
  },
  {
    id: "liveHeld",
    label: "ライブの開催（終わった）・セットリスト",
    sources: [
      { file: "js/data/liveHistory.js", role: "必須（status: held）" },
      { file: "js/data/setlists.js", role: "確かめた公演だけ" },
    ],
    expect: ["liveHub", "setlist", "onThisDay", "qa", "search", "dailyCheck", "dataCheck"],
    auto: "日付を過ぎても held にならないものは毎日の点検に出る（予定日を過ぎた公演）",
    decide: "開催されたか（日付を過ぎたことは証拠ではない）・曲順（公式の記事で確かめる）",
  },
  {
    id: "liveVideo",
    label: "ライブ映像（Blu-ray・DVD）の発売",
    sources: [
      { file: "js/data/setlists.js", role: "必須（LIVE_VIDEO_PRODUCTS）" },
      { file: "js/data/liveHistory.js", role: "必須（videoReleaseDate・blurayReleased。setlists.js と同じ日付）" },
    ],
    expect: ["setlist", "liveHub", "qa", "search", "dailyCheck"],
    auto: "発売日の言い方（予定・本日発売・日付）は日付で自動。発売日を迎えて直っていないものは毎日の点検に出る",
    decide: "発売されたか（status: released）・収録内容",
  },
  {
    id: "memberActivity",
    label: "メンバーの個人の活動（ソロ公演・連載・番組など）",
    sources: [{ file: "js/data/memberActivities.js", role: "必須" }],
    expect: ["members", "qa", "search", "onThisDay", "dailyCheck", "dataCheck"],
    auto: "NEWS の題から候補（役目・出演）。開始日を過ぎた「開始予定」は毎日の点検に出る",
    decide: "活動の種類・期間（終わりの日は公式に出ないことが多い）",
  },
  {
    id: "commercial",
    label: "CM・企業コラボ・キャンペーン",
    sources: [{ file: "js/data/commercials.js", role: "必須" }],
    expect: ["commercials", "members", "qa", "search", "dailyCheck", "dataCheck"],
    auto: "NEWS の題から候補",
    decide: "誰が出たか・期間",
  },
  {
    id: "stageVoice",
    label: "舞台・声の出演",
    sources: [{ file: "js/data/memberStageVoice.js", role: "必須" }],
    expect: ["members", "qa", "search", "dailyCheck"],
    auto: "NEWS の題から候補（役目・出演）",
    decide: "役名・期間",
  },
  {
    id: "magazine",
    label: "雑誌",
    sources: [{ file: "js/data/magazines.js", role: "必須" }],
    expect: ["magazines", "members", "qa", "search"],
    auto: "NEWS の題から候補",
    decide: "号・表紙か掲載か",
  },
  {
    id: "tvMusic",
    label: "音楽番組の出演（放送後）",
    sources: [{ file: "js/data/tvAppearances.js", role: "必須（build_tv.py で作り直す）" }],
    expect: ["tvMusic", "qa", "search", "dailyCheck", "dataCheck"],
    auto: "放送の予定はカレンダーに毎日自動。放送日を過ぎて音楽番組の記録に無い回は、情報の点検（propagationChecks）に出る",
    decide: "披露した曲（告知の「披露します」だけ）・放送されたか",
  },
  {
    id: "tvVariety",
    label: "バラエティ・ラジオの出演",
    sources: [{ file: "js/data/tvVariety.js", role: "必須" }],
    expect: ["tvVariety", "members", "qa", "search", "dataCheck"],
    auto: "放送の予定はカレンダーに毎日自動",
    decide: "誰が出たか（推測で人を決めない）",
  },
  {
    id: "history",
    label: "年表・周年の出来事（初出場・大きな公演など）",
    sources: [
      { file: "js/data/historyEvents.js", role: "大きな出来事だけ" },
      { file: "js/data/anniversaryHistory.js", role: "周年の歩み" },
    ],
    expect: ["discography", "anniversary", "onThisDay", "qa", "search", "dailyCheck"],
    auto: "NEWS の題から候補（大きな出来事）。予定日を過ぎた「予定」は毎日の点検に出る",
    decide: "年表に残すほどの出来事か（本人の判断）",
  },
  {
    id: "member",
    label: "メンバーの加入・卒業・休止",
    sources: [
      { file: "js/data/members.js", role: "必須" },
      { file: "js/data/memberProfiles.js", role: "加入のとき" },
      { file: "js/data/groupHistory.js", role: "休止・参加の例外" },
      { file: "js/data/callNameDictionary.js", role: "加入のとき（呼び名）" },
    ],
    expect: ["members", "centers", "onThisDay", "qa", "search", "dataCheck"],
    auto: "誕生日・年齢は日付で自動",
    decide: "すべて（在籍の事実は公式の発表だけ）",
  },
  {
    id: "seichi",
    label: "聖地（ロケ地・会場・コラボ施設）",
    sources: [
      { file: "js/data/seichiSpots.js", role: "必須" },
      { file: "js/data/seichiAppearances.js", role: "必須" },
      { file: "js/data/seichiSearchSummary.js", role: "作り直す（道具で）" },
      { file: "js/data/qaSeichiFacts.js", role: "作り直す（道具で）" },
    ],
    expect: ["seichi", "search", "qa", "dataCheck"],
    auto: "候補は毎日の実行のまとめ（Summary）に出す（seichi の係）",
    decide: "場所の根拠・私生活の場所でないか・期間限定か・訪れたのか予定か",
  },
  {
    id: "goods",
    label: "グッズ",
    sources: [{ file: "js/data/goods.js", role: "任意" }],
    expect: ["goods", "dailyCheck"],
    // 【事実 2026-12-23】goods.js は全体検索・質問AI に入っていない（グッズの画面の中の検索だけ）。入れるかは提案（auto10 NOTES）
    auto: "NEWS の題から候補（公式ショップは規約で読まない）",
    decide: "図鑑に残すか（数が多い）",
  },
  {
    id: "center",
    label: "センターの発表",
    sources: [
      { file: "js/data/songs.js", role: "必須（center・centerType）" },
      { file: "js/data/centerSources.js", role: "必須（根拠）" },
    ],
    expect: ["centers", "members", "qa", "search", "dataCheck"],
    auto: "なし",
    decide: "根拠（公式の発表・映像）の読み方",
  },
]);

// ---- import のたどり方 ----
const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:[^"'`;]*?\sfrom\s*)?["']([^"'`]+)["']/g, // import x from "./a.js"・import "./a.js"・export { y } from "./b.js"
  /\bimport\s*\(\s*["']([^"'`]+)["']\s*\)/g, // import("./c.js")
];

// コメントの中の import は数えない（説明の文に import の例が書いてあることがあるため）
function stripComments(text) {
  return String(text)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}

// "js/a/b.js" と "../c.js" から "js/c.js" を作る（node の path を使わない）
export function resolveRelative(fromFile, spec) {
  if (!spec.startsWith("./") && !spec.startsWith("../")) return null; // 部品名・URL はたどらない
  const parts = fromFile.split("/").slice(0, -1);
  for (const piece of spec.split("/")) {
    if (piece === "." || piece === "") continue;
    if (piece === "..") parts.pop();
    else parts.push(piece);
  }
  return parts.join("/");
}

export function parseImports(fromFile, text) {
  const body = stripComments(text);
  const found = new Set();
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of body.matchAll(pattern)) {
      const target = resolveRelative(fromFile, match[1]);
      if (target) found.add(target);
    }
  }
  return [...found];
}

// 入り口から import をたどって、届くファイルを全部返す。readText(path) → 文字（無ければ null を返すか投げる）
export async function collectReachable(entries, readText, cache = new Map()) {
  const seen = new Set();
  const missing = [];
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!cache.has(file)) {
      let text = null;
      try {
        text = await readText(file);
      } catch (error) {
        text = null;
      }
      cache.set(file, text == null ? null : parseImports(file, text));
    }
    const imports = cache.get(file);
    if (imports == null) {
      missing.push(file);
      continue;
    }
    imports.forEach((target) => { if (!seen.has(target)) queue.push(target); });
  }
  return { reachable: seen, missing };
}

// 対応表を作る：機能ごとに届くデータファイル、種類ごとに「出るはず」と「実際に読む」機能
export async function buildPropagationReport(readText) {
  const cache = new Map();
  const featureReach = new Map();
  const missingEntries = [];
  for (const feature of PROPAGATION_FEATURES) {
    const { reachable, missing } = await collectReachable(feature.entries, readText, cache);
    featureReach.set(feature.id, reachable);
    feature.entries.filter((entry) => missing.includes(entry)).forEach((entry) => missingEntries.push(`${feature.id}：${entry}`));
  }
  const kinds = PROPAGATION_KINDS.map((kind) => {
    const files = kind.sources.map((source) => source.file);
    // その種類のデータ（どれか1つでも）を読む機能
    const actual = PROPAGATION_FEATURES.filter((feature) => files.some((file) => featureReach.get(feature.id).has(file))).map((feature) => feature.id);
    // 1つ目のファイル（いちばん大事な入れる先）を読まない「出るはず」の機能 → 対応表の誤り（または反映されなくなった）
    const notReached = kind.expect.filter((id) => !files.some((file) => featureReach.get(id)?.has(file)));
    const extra = actual.filter((id) => !kind.expect.includes(id));
    return { id: kind.id, label: kind.label, files, expect: kind.expect, actual, notReached, extra };
  });
  const unknownFeatureIds = PROPAGATION_KINDS.flatMap((kind) => kind.expect.filter((id) => !PROPAGATION_FEATURES.some((feature) => feature.id === id)).map((id) => `${kind.id}：${id}`));
  return { kinds, featureReach, missingEntries, unknownFeatureIds };
}

// 対応表を Markdown の表にする（NOTES・README 用。○＝出るはずで実際に読む、×＝出るはずなのに読まない）
export function describePropagationMarkdown(report) {
  const featureLabel = (id) => PROPAGATION_FEATURES.find((feature) => feature.id === id)?.label ?? id;
  const lines = ["| 公式情報 | 入れる先（人が書く） | 反映される機能（import で確かめた） | 自動で出る所 | 人が決めること |", "|---|---|---|---|---|"];
  report.kinds.forEach((row) => {
    const kind = PROPAGATION_KINDS.find((entry) => entry.id === row.id);
    const sources = kind.sources.map((source) => `${source.file.replace("js/data/", "")}（${source.role}）`).join("・");
    // extra（表に書いていないが読む機能）は出さない：共通の部品を経由して届くだけのことが多く、「出る」と誤解させるため（--json には残す）
    const marks = row.expect.map((id) => `${row.notReached.includes(id) ? "×" : "○"}${featureLabel(id)}`).join("・");
    lines.push(`| ${row.label} | ${sources} | ${marks} | ${kind.auto} | ${kind.decide} |`);
  });
  return lines.join("\n");
}

// 確認待ちの種類（data/auto-feed.json の kind・お知らせの種類）から、対応表の種類を引く（Issue の「反映先」に使う）
const QUEUE_KIND_TO_PROPAGATION = Object.freeze({
  release: "release",
  song: "release",
  mv: "mv",
  live: "liveAnnounced",
  "news:milestone": "history",
  "news:member": "member",
  "news:live": "liveAnnounced",
  "news:release": "release",
  "news:video": "liveVideo",
  "news:goods": "goods",
  "news:setlist": "liveHeld",
  "news:overseas": "seichi",
});

// お知らせは、入れる先の目安（suggestedFile。scripts/candidates/candidatesCore.mjs の suggestDataFile）を先に見る（種類より細かい）。
// 最初に書かれたファイルで決める（並びは目安の文の順）
const SUGGESTED_FILE_TO_PROPAGATION = Object.freeze([
  ["commercials.js", "commercial"],
  ["memberStageVoice.js", "stageVoice"],
  ["memberActivities.js", "memberActivity"],
  ["groupActivities.js", "commercial"],
  ["members.js", "member"],
  ["historyEvents.js", "history"],
  ["liveHistory.js", "liveAnnounced"],
  ["LIVE_VIDEO_PRODUCTS", "liveVideo"],
  ["setlists.js", "liveHeld"],
  ["discography.js", "release"],
  ["goods.js", "goods"],
  ["seichiSpots.js", "seichi"],
]);

export function propagationKindForQueueItem(item) {
  if (!item) return null;
  if (item.kind === "news") {
    const file = String(item.detail?.suggestedFile ?? "");
    const byFile = SUGGESTED_FILE_TO_PROPAGATION
      .map(([name, kindId]) => ({ at: file.indexOf(name), kindId }))
      .filter((entry) => entry.at >= 0)
      .sort((a, b) => a.at - b.at)[0]?.kindId;
    if (byFile) return byFile;
    const first = (item.detail?.topics ?? [])[0] ?? null; // js/autoFeedCore.js の buildNewsItems が付ける種類（candidatesCore の kind）
    if (first === "role") return "memberActivity";
    return first ? QUEUE_KIND_TO_PROPAGATION[`news:${first}`] ?? null : null;
  }
  if (item.kind === "check") return null; // 点検は「すること」に直す先が書いてある
  return QUEUE_KIND_TO_PROPAGATION[item.kind] ?? null;
}

// Issue に書く「入れると反映される機能」の短い文（ファイルを読まずに、表の expect から作る）
export function describeReflectTargets(kindId, { max = 6 } = {}) {
  const kind = PROPAGATION_KINDS.find((entry) => entry.id === kindId);
  if (!kind) return "";
  const labels = kind.expect
    .filter((id) => id !== "dataCheck" && id !== "dailyCheck")
    .map((id) => PROPAGATION_FEATURES.find((feature) => feature.id === id)?.label ?? id);
  const shown = labels.slice(0, max).join("・");
  const files = kind.sources.filter((source) => /必須/.test(source.role)).map((source) => source.file.replace("js/data/", ""));
  const head = files.length ? files.join("・") : kind.sources.map((source) => source.file.replace("js/data/", "")).join("・");
  return `${head} に入れると → ${shown}${labels.length > max ? ` ほか${labels.length - max}` : ""}`;
}
