// 確認待ちの「分け方」（主要／その他／グッズ）。2026-12-24 v463 queue11 新設。
//
// 【何のためか】
// 毎日の自動更新が見つけた確認待ちのうち、6割ほどがグッズのお知らせで、ライブ・新曲・出演などの主要な情報が埋もれていた。
// グッズの情報は消さずに、件数と並びだけを主要と分ける（本人の依頼 2026-12-24【3】）。
// 同じ分け方を、次の3か所が使う（どこでも同じ数になるように、分け方はこのファイルの1つだけ）：
//   ・確認待ちの一覧の Issue（scripts/candidates/reviewQueueCore.mjs の describeQueueList）
//   ・毎日の知らせ（同じファイルの describeDailyNotice）と、実行の記録の Summary（js/autoFeedCore.js の describeAutoFeedSummary）
//   ・アプリの管理者の画面（js/autoUpdateStatusPanel.js）
//
// 【決まり】
// ・今ある項目（kind・detail.topics・detail.topicLabels・key・お知らせの題）だけで決める純粋な関数。外へはアクセスしない・何も保存しない。
//   毎日の手順が新しい項目を書かなくても、今の（v462 の）data/auto-feed.json のままアプリの中で計算できる。
// ・迷うものは「主要が埋もれない側」に倒す：グッズ以外の主要な話題を1つでも持つお知らせは主要にする。
//   話題がグッズだけでも、題に公演そのものの発表・変更・チケットの言葉があれば主要にする（グッズの欄に畳まれて見落とさないように）。
// ・分からないもの（新しい話題・新しい種類）はグッズにしない（畳まずに「その他」に出す）。点検の新しい種類は主要（図鑑の誤りの疑いなので）。
// ・MV（kind: mv）は題を読まずに主要にする（YouTube のデータの題は、分け方にも使わない）。
// ・起動のときに読むファイルなので、古い Safari で動かない書き方（??=・.at()・後読みの正規表現など）は使わない。

export const REVIEW_CATEGORY = Object.freeze({ MAIN: "main", OTHER: "other", GOODS: "goods" });
// 並べる順：主要 → その他 → グッズ（グッズはいつも最後）
export const REVIEW_CATEGORY_ORDER = Object.freeze(["main", "other", "goods"]);
export const REVIEW_CATEGORY_LABELS = Object.freeze({ main: "主要（ライブ・新曲・出演など）", other: "その他", goods: "グッズ" });
export const REVIEW_CATEGORY_SHORT = Object.freeze({ main: "主要", other: "その他", goods: "グッズ" });

// 項目の種類（kind）ごと。お知らせ（news）と点検（check）は下の表で決める
export const KIND_CATEGORY = Object.freeze({ release: "main", song: "main", live: "main", mv: "main" });

// お知らせの話題（detail.topics。scripts/candidates/candidatesCore.mjs の CANDIDATE_RULES の kind と同じ名前）
export const NEWS_TOPIC_CATEGORY = Object.freeze({
  live: "main", // ライブ・公演
  release: "main", // CD・配信
  role: "main", // 役目・出演（CM・番組・舞台・声の出演）
  member: "main", // メンバーの在籍（卒業・休止など）
  milestone: "main", // 大きな出来事（初出場・受賞）
  video: "main", // 映像商品（ライブ映像の発売）
  setlist: "main", // セットリスト確認待ち（ライブの記録）
  overseas: "main", // 海外の活動（海外の公演・イベントの出演。ライブ・出演の決まりに当たらない書き方でもここに入るため）
  goods: "goods", // グッズ
});

// 古い形の索引（detail.topics が無く、topicLabels だけがある）のための、話題の名前 → 話題
export const NEWS_TOPIC_BY_LABEL = Object.freeze({
  "役目・出演": "role",
  "大きな出来事（年表）": "milestone",
  "ライブ・公演": "live",
  "CD・配信": "release",
  "映像商品": "video",
  "グッズ": "goods",
  "セットリスト確認待ち": "setlist",
  "メンバーの在籍（卒業・休止など）": "member",
  "海外の活動（聖地の候補）": "overseas",
});

// 点検の種類（key の check:<種類>:…）。図鑑の更新漏れ・公式との食い違いなので、ふつうは主要
export const CHECK_TYPE_CATEGORY = Object.freeze({
  "live-past": "main", // ライブ履歴の開催日を過ぎた
  "live-schedule": "main", // ライブ履歴と公式 SCHEDULE の食い違い（中止・延期など）
  "live-video-released": "main", // ライブ映像の発売日を迎えた
  "live-video-date": "main", // ライブ履歴の映像の発売日を迎えた
  "upcoming-release-past": "main", // 発売予定の作品の発売日を過ぎた
  "activity-started": "main", // メンバーの個人活動の開始日を過ぎた
  "source-changed": "main", // 図鑑に登録済みのお知らせの題が公式で変わった（【公演中止】など）
  "history-past": "other", // 年表の予定の日付を過ぎた
  "anniversary-past": "other", // 周年の歩みの予定の日付を過ぎた
  "seichi-before-phrase": "other", // 聖地の題・場面の説明が「予定」のまま
});
// 表に無い点検の種類（これから足されるもの）：図鑑の誤りの疑いなので主要
const UNKNOWN_CHECK_CATEGORY = "main";

// 話題がグッズだけのお知らせでも、題にこれがあれば主要にする（公演そのものの発表・中止・延期・日程の変更・チケット）。
// 「プレミアムチケットグッズ」（チケットに付くグッズ）はチケットの話ではないので除く。
const GOODS_TITLE_MAIN_SIGNAL = /(開催|公演|出演|ライブ|LIVE|ツアー|TOUR|コンサート|CONCERT)が?(決定|中止|延期)|追加公演|振替公演|日程変更|【(公演)?(中止|延期)】|チケット(?!グッズ)/;

// 全角・半角をそろえ、空白を除き、英字は大文字に。中黒（・）は残す（「チケット・グッズ」〈チケットとグッズ〉と「チケットグッズ」〈チケットに付くグッズ〉を分けるため）
function normalizeTitle(text) {
  return String(text == null ? "" : text)
    .normalize("NFKC")
    .replace(/[\s　]/g, "")
    .replace(/･/g, "・")
    .toUpperCase();
}

// お知らせの話題の一覧（topics があればそれ。無ければ topicLabels から。どちらも無ければ空）
export function newsTopicsOf(item) {
  const detail = item && item.detail && typeof item.detail === "object" ? item.detail : {};
  const topics = Array.isArray(detail.topics) ? detail.topics.filter((topic) => typeof topic === "string" && topic) : [];
  if (topics.length) return topics;
  const labels = Array.isArray(detail.topicLabels) ? detail.topicLabels.filter((label) => typeof label === "string" && label) : [];
  return labels.map((label) => NEWS_TOPIC_BY_LABEL[label] || `label:${label}`);
}

function newsCategoryOf(item) {
  const topics = newsTopicsOf(item);
  if (!topics.length) return "other";
  const categories = topics.map((topic) => NEWS_TOPIC_CATEGORY[topic] || "other");
  if (categories.indexOf("main") >= 0) return "main";
  if (categories.every((category) => category === "goods")) return GOODS_TITLE_MAIN_SIGNAL.test(normalizeTitle(item.title)) ? "main" : "goods";
  return "other";
}

// 点検の種類（check:<種類>:… の <種類>）
export function checkTypeOf(item) {
  const match = /^check:([^:]+):/.exec(String(item && item.key != null ? item.key : ""));
  return match ? match[1] : null;
}

// 1件の分け方："main"（主要）・"other"（その他）・"goods"（グッズ）
export function reviewCategoryOf(item) {
  const kind = item && item.kind;
  if (KIND_CATEGORY[kind]) return KIND_CATEGORY[kind];
  if (kind === "news") return newsCategoryOf(item);
  if (kind === "check") return CHECK_TYPE_CATEGORY[checkTypeOf(item)] || UNKNOWN_CHECK_CATEGORY;
  return "other";
}

// 並びを変えずに3つに分ける（どれかに必ず入る。合計は元の件数と同じ）
export function splitByReviewCategory(items) {
  const out = { main: [], other: [], goods: [] };
  (Array.isArray(items) ? items : []).forEach((item) => out[reviewCategoryOf(item)].push(item));
  return out;
}

export function countByReviewCategory(items) {
  const split = splitByReviewCategory(items);
  return { main: split.main.length, other: split.other.length, goods: split.goods.length };
}

// 主要を先に並べ替える（同じ分け方の中は元の順のまま）
export function sortByReviewCategory(items) {
  const split = splitByReviewCategory(items);
  return [].concat(split.main, split.other, split.goods);
}

// 「主要 7件・その他 0件・グッズ 11件」（主要が先）
export function describeCategoryCounts(items, { separator = "・" } = {}) {
  const counts = countByReviewCategory(items);
  return REVIEW_CATEGORY_ORDER.map((category) => `${REVIEW_CATEGORY_SHORT[category]} ${counts[category]}件`).join(separator);
}
