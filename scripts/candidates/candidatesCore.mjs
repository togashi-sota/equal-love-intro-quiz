// 確認待ちの候補を見つける（2026-12-04新設）。
//
// 毎日の自動取得ですでに手に入っている公式の最新情報（data/official-news.json）の題から、
// 図鑑に足すかもしれないお知らせを「確認待ちの候補」として拾うだけの、純粋な関数のまとまり。
//   ・外へは一切アクセスしない（ブラウザのテストからも、Node の手順からも同じように使える）
//   ・図鑑のデータ（js/data/*.js）には自動で入れない。人が公式で確かめてから書く
//   ・すでに登録済みのお知らせ（図鑑のデータの出典 URL に同じ news/detail の番号があるもの）は候補から外す
//
// 拾う決まり（題の言葉と、公式サイトの分類 category で判断。題は全角・半角・空白をそろえてから比べる）：
//   role      … メンバー名が題にあり、役目・出演の言葉（就任・アンバサダー・キャンペーンキャラクター・CM出演 等）がある。
//               または「CM・広告」と「出演・起用」、「〇〇役」と「出演・声優・キャスト」の組み合わせがある（【掲載情報】の雑誌は除く）
//   milestone … 初出場・受賞・ノミネート（グループ全体の大きな出来事。年表の確認待ち）
//   live      … ライブ・ツアー・公演・コンサート と 決定・開催 の両方がある。
//               ただしチケット・映像・発売・サイン会・抽選会・上映会・配信・グッズなど「ライブそのものの発表」でないものは除く。
//               フェス（FES）の出演決定も拾う。【出演情報】はテレビの音楽番組が多いので、放送の言葉が無いフェスだけを拾う
//   release   … シングル・アルバム・新曲 と 発売・リリース・決定 の両方がある（チケット・映像商品は除く）。
//               または公式サイトの分類が release で、映像商品ではないもの
//   video     … 映像商品・Blu-ray・DVD の発売・収録内容（サイン会・抽選会などの催しは除く）。setlists.js の LIVE_VIDEO_PRODUCTS の確認待ち
//   goods     … 公式サイトの分類が goods、または グッズ・生写真・ファンライト・物販 と 発売・販売・通販・ラインナップ の両方がある
//   setlist   … セットリスト・ライブレポート の言葉がある（2026-12-04追加）。曲順は間違えやすいので、自動では確定しない。
//               その公演の「セットリスト確認待ち」として Issue に出すだけ（人が公式の記事で確かめて setlists.js に書く）
//   overseas  … 【2026-12-05 v437 海外の聖地】海外の活動（国名・海外の都市・海外のイベント名・「海外公演」など）。
//               「海外の活動（聖地の候補）」として確認待ちに出すだけ（聖地のデータには自動で入れない・公開しない）。
//               国名・都市名は js/seichiOverseas.js の表で読む（「タイトル」の「タイ」・「中国地方」・「舞台北海道」の「台北」は国と読まない）。
//               海外への配信・海外発送・海外のファンへのお知らせなど、場所の話ではないものは除く
// 【2026-12-04 第2版】初めての毎日の実行のあと、過去90日の公式の最新情報（98件）に当てはめて直した。
//   拾いすぎ：「配信チケット発売」を CD、「映像商品発売決定」「〇〇ツアーの映像の発売」「サイン会 開催決定」をライブとしていた
//   拾い漏れ：「WebCMに〇〇の出演が決定」「〇〇役として出演」「9周年コンサート…開催決定」「生写真セット発売」「Fan Light 発売決定」「紅白 初出場決定」

import { findCountryMentions } from "../../js/seichiOverseas.js";

export const CANDIDATES_SCHEMA = 1;
export const CANDIDATES_NOTE = "確認待ちの候補（公式の最新情報の題から自動で見つけたもの。未確認・図鑑には入れていない）";
// 古いお知らせまで毎日並べないよう、候補にするのはこの日数以内に掲載されたものだけ
export const CANDIDATE_WINDOW_DAYS = 90;

const ROLE_WORDS = ["就任", "アンバサダー", "キャンペーンキャラクター", "イメージキャラクター", "CM出演", "ブランドモデル", "声優", "主演", "出演決定", "レギュラー", "番組開始", "放送開始", "ブランド始動", "プロデュース", "連載開始", "連載スタート", "パーソナリティ", "新番組", "冠番組", "プレゼンター", "ナビゲーター", "サポーター"];
// 2つの言葉の組み合わせで役目・出演とみなすもの（題の頭の【出演情報】などを除いた本文で比べる）
const ROLE_PAIRS = [
  [["CM", "広告"], ["出演", "起用"]],
  [["役"], ["出演", "声優", "キャスト"]],
];
const MILESTONE_WORDS = ["初出場", "受賞", "ノミネート"];
const LIVE_WORDS = ["ライブ", "ツアー", "公演", "コンサート", "LIVE", "TOUR", "CONCERT"];
const LIVE_EXCLUDE = ["チケット", "映像", "発売", "サイン会", "特典会", "抽選会", "上映会", "配信", "キッチンカー", "グッズ", "物販", "会場にて", "購入"];
const FES_WORDS = ["フェス", "FES"];
const BROADCAST_WORDS = ["テレビ", "TV", "系", "放送", "番組", "ラジオ", "NHK"];
const RELEASE_WORDS = ["シングル", "アルバム", "新曲", "SINGLE", "ALBUM"];
const VIDEO_WORDS = ["映像商品", "映像作品", "BLU-RAY", "DVD"];
const EVENT_WORDS = ["サイン会", "特典会", "抽選会", "お話し会", "チケット"];
const GOODS_WORDS = ["グッズ", "生写真", "ファンライト", "FANLIGHT", "ペンライト", "物販"];
const MEMBER_STATUS_WORDS = ["卒業", "活動休止", "活動再開", "休養", "復帰", "加入", "新メンバー"];
// 【v437 海外】海外のイベント名・海外の活動を表す言葉（国名・都市名は js/seichiOverseas.js の表で読む）
const OVERSEAS_EVENT_WORDS = ["JAPAN EXPO", "ジャパンエキスポ", "ANIME EXPO", "アニメエキスポ", "KCON", "OTAKON", "ANIME FESTIVAL ASIA", "アニメフェスティバルアジア", "C3AFA", "ワールドツアー", "WORLD TOUR", "アジアツアー", "ASIA TOUR"];
const OVERSEAS_WORDS = ["海外", "国外"];
// 場所の話ではない「海外」（配信・発送・ファンへのお知らせ・販売）
const OVERSEAS_EXCLUDE = ["海外配信", "海外向け", "海外在住", "海外発送", "海外からの", "海外のファン", "海外ファン", "海外販売", "海外での配信", "海外でも配信", "海外通販", "国外からの"];

// 種類ごとの判定。ctx = { has（題全体に言葉があるか）, bodyHas（見出しを除いた本文にあるか）, heading（【】の見出し）, memberIds, category }
export const CANDIDATE_RULES = Object.freeze([
  {
    kind: "role",
    label: "役目・出演",
    test: ({ has, bodyHas, heading, memberIds }) =>
      memberIds.length > 0 && (has(ROLE_WORDS) || (heading !== "掲載情報" && ROLE_PAIRS.some(([first, second]) => bodyHas(first) && bodyHas(second)))),
  },
  { kind: "milestone", label: "大きな出来事（年表）", test: ({ has, heading }) => heading !== "掲載情報" && has(MILESTONE_WORDS) },
  {
    kind: "live",
    label: "ライブ・公演",
    test: ({ has, heading }) =>
      has(["決定", "開催"]) && !has(LIVE_EXCLUDE) && heading !== "掲載情報" &&
      (heading === "出演情報" ? has(FES_WORDS) && !has(BROADCAST_WORDS) : has([...LIVE_WORDS, ...FES_WORDS])),
  },
  {
    kind: "release",
    label: "CD・配信",
    test: ({ has, category }) =>
      !has(VIDEO_WORDS) && !has(["チケット", "映像"]) &&
      ((has(RELEASE_WORDS) && has(["発売", "リリース", "決定"])) || category === "release"),
  },
  { kind: "video", label: "映像商品", test: ({ has }) => has(VIDEO_WORDS) && !has(EVENT_WORDS) && has(["発売", "決定", "収録内容", "アートワーク", "ジャケット"]) },
  { kind: "goods", label: "グッズ", test: ({ has, category }) => category === "goods" || (has(GOODS_WORDS) && has(["発売", "販売", "通販", "ラインナップ"])) },
  { kind: "setlist", label: "セットリスト確認待ち", test: ({ has }) => has(["セットリスト", "セトリ", "SETLIST", "SET LIST", "ライブレポート", "ライブレポ", "LIVE REPORT", "公演レポート"]) },
  // 【2026-12-04 v437】メンバーの在籍の変化（卒業・活動休止・復帰・加入）。在籍の情報（members.js）と年表の確認待ち。自動では在籍を変えない
  { kind: "member", label: "メンバーの在籍（卒業・休止など）", test: ({ has, heading }) => heading !== "掲載情報" && has(MEMBER_STATUS_WORDS) && !has(["卒業ソング", "卒業式", "卒業アルバム"]) },
  // 【2026-12-05 v437 海外の聖地】海外の活動：国名・海外の都市・海外のイベント名・「海外公演」など。確認待ちに出すだけ（自動で確定・公開しない）
  {
    kind: "overseas",
    label: "海外の活動（聖地の候補）",
    test: ({ has, raw }) => !has(OVERSEAS_EXCLUDE) && (has(OVERSEAS_EVENT_WORDS) || has(OVERSEAS_WORDS) || findCountryMentions(raw).length > 0),
  },
]);

// 全角・半角をそろえ、空白・中黒を除き、英字は大文字に（「CM 出演」「ＣＭ出演」も同じに扱う）
export function normalizeTitle(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .replace(/[\s　・･]/g, "")
    .toUpperCase();
}

// 題に当てはまる決まりの種類（kind）の一覧。category は公式サイトの分類（data/official-news.json の項目の category。無くてもよい）
export function matchCandidateKinds(title, memberIds = [], category = null) {
  const text = normalizeTitle(title);
  const headingMatch = text.match(/^【([^】]*)】/);
  const heading = headingMatch ? headingMatch[1] : null;
  const body = headingMatch ? text.slice(headingMatch[0].length) : text;
  const includesAny = (source, words) => words.some((word) => source.includes(normalizeTitle(word)));
  const ctx = {
    raw: String(title ?? ""), // 【v437 海外】国名・都市名の読み取りは、区切り（空白・中黒）を残した題で（「タイ・バンコク」）
    has: (words) => includesAny(text, words),
    bodyHas: (words) => includesAny(body, words),
    heading,
    memberIds: memberIds ?? [],
    category: category ?? null,
  };
  return CANDIDATE_RULES.filter((rule) => rule.test(ctx)).map((rule) => rule.kind);
}

// 公式 NEWS の URL から番号を取り出す（無ければ null）
export function newsDetailNumber(url) {
  const match = String(url ?? "").match(/equal-love\.jp\/news\/detail\/(\d+)/);
  return match ? match[1] : null;
}

// 図鑑のデータ（配列やオブジェクト）から、出典として使っている公式 NEWS の番号の集合を作る。
// 【2026-12-04 第2版】url・newsUrl・sourceUrls・links だけでなく、項目の中のどこにある公式 NEWS の URL でも拾う
// （ライブ履歴・舞台と声の出演・テレビ出演・年表などは、出典の持ち方がそれぞれ違うため）
export function collectRegisteredNewsNumbers(dataLists) {
  const numbers = new Set();
  const seen = new Set();
  const visit = (value, depth) => {
    if (value == null || depth > 10) return;
    if (typeof value === "string") {
      for (const match of value.matchAll(/equal-love\.jp\/news\/detail\/(\d+)/g)) numbers.add(match[1]);
      return;
    }
    if (typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    for (const child of Array.isArray(value) ? value : Object.values(value)) visit(child, depth + 1);
  };
  for (const list of dataLists) visit(list, 0);
  return numbers;
}

// どの図鑑のデータに足すかの目安（最初に当てはまった種類で決める。人が確かめて決める）
export function suggestDataFile(title, kinds = [], memberIds = []) {
  const text = normalizeTitle(title);
  const first = kinds[0];
  if (first === "role") {
    if (/CM|広告|キャンペーン|アンバサダー|イメージキャラクター|ブランドモデル|大使/.test(text)) return "js/data/commercials.js（CM・広告・企業コラボ）";
    if (/声優|役|舞台|ミュージカル|朗読|キャスト|主演/.test(text)) return "js/data/memberStageVoice.js（舞台・声の出演）";
    return memberIds.length > 0 ? "js/data/memberActivities.js（個人の活動）" : "js/data/groupActivities.js（グループの活動）";
  }
  // 【v461 auto10】音源・配信のキャンペーン（例：「コンサート音源 LINE MUSICキャンペーン」）は、ライブ・作品の言葉を含んでもライブ履歴・CD 図鑑ではない
  if ((first === "live" || first === "release") && /キャンペーン/.test(text)) return "js/data/commercials.js（CM・広告・企業コラボ。音源の配信キャンペーンは groupActivities.js のことも）";
  const byKind = {
    milestone: "js/data/historyEvents.js（年表）",
    member: "js/data/members.js（在籍）と js/data/historyEvents.js（年表）",
    live: "js/data/liveHistory.js（ライブ履歴）",
    release: "js/data/discography.js・js/data/cdBonus.js（作品・CD 図鑑）",
    video: "js/data/setlists.js の LIVE_VIDEO_PRODUCTS（映像商品。収録順は披露順と分ける）",
    goods: "js/data/goods.js（グッズ図鑑。公式ショップは読まない）",
    setlist: "js/data/setlists.js（公式の記事で全曲・曲順を確かめてから）",
    overseas: "js/data/seichiSpots.js・seichiAppearances.js（海外の聖地。調査 → 検証 → tools/seichi/merge-overseas.mjs）と js/data/liveHistory.js（海外の公演）",
  };
  return byKind[first] ?? null;
}

function daysBefore(dateText, days) {
  const date = new Date(`${dateText}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

// newsData：data/official-news.json の中身。registeredNumbers：登録済みの NEWS 番号の集合。today：日本時間の YYYY-MM-DD
// 返す isNew は「今回の取得で初めて見つけたお知らせ」（項目の fetchedAt が、データ全体の fetchedAt と同じ）
export function buildReviewCandidates({ newsData, registeredNumbers = new Set(), today }) {
  const since = daysBefore(today, CANDIDATE_WINDOW_DAYS);
  const candidates = [];
  for (const item of newsData?.items ?? []) {
    if (typeof item?.publishedOn !== "string" || item.publishedOn < since) continue;
    const number = newsDetailNumber(item.url);
    if (number && registeredNumbers.has(number)) continue;
    const kinds = matchCandidateKinds(item.title, item.memberIds ?? [], item.category ?? null);
    if (kinds.length === 0) continue;
    candidates.push({
      id: `candidate-${item.id}`,
      newsId: item.id,
      title: item.title,
      publishedOn: item.publishedOn,
      url: item.url,
      memberIds: item.memberIds ?? [],
      kinds,
      isNew: Boolean(newsData?.fetchedAt) && item.fetchedAt === newsData.fetchedAt,
      review: "pending",
      // 【2026-12-04 v437】初めて取得した日時と、どの図鑑のデータに足すかの目安（人が分類を決めるときの手がかり。自動では書かない）
      fetchedAt: item.fetchedAt ?? null,
      suggestedFile: suggestDataFile(item.title, kinds, item.memberIds ?? []),
    });
  }
  candidates.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.id.localeCompare(b.id));
  return { schema: CANDIDATES_SCHEMA, note: CANDIDATES_NOTE, generatedOn: today, sourceFetchedAt: newsData?.fetchedAt ?? null, candidates };
}

// 毎日の Issue（＝LOVE 最新情報の知らせ）に足す文。新しい候補が無ければ空文字
// 【2026-12-04 v437】毎日の手順（find-candidates.mjs）は、索引の台帳で「新しく見つけたもの」を決める js/autoFeedCore.js の describeAutoFeedForIssue に移った。
// これは前の形（項目の fetchedAt で新しいかを決める）のまま残す（テストと、手元で候補だけを見るとき用）
export function describeCandidatesForIssue(result) {
  const fresh = (result?.candidates ?? []).filter((candidate) => candidate.isNew);
  if (fresh.length === 0) return "";
  const labelOf = (kind) => CANDIDATE_RULES.find((rule) => rule.kind === kind)?.label ?? kind;
  const lines = fresh.map((candidate) => `- ${candidate.publishedOn}［${candidate.kinds.map(labelOf).join("・")}］${candidate.title}\n  ${candidate.url}`);
  return `\n\n## 確認待ちの候補：新しい候補 ${fresh.length}件\n公式の最新情報の題から自動で見つけたものです。図鑑には入れていません。公式で確かめてから js/data に書いてください。\n\n${lines.join("\n")}\n`;
}
