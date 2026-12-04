// 確認待ちの候補を見つける（2026-12-04新設）。
//
// 毎日の自動取得ですでに手に入っている公式の最新情報（data/official-news.json）の題から、
// 図鑑に足すかもしれないお知らせを「確認待ちの候補」として拾うだけの、純粋な関数のまとまり。
//   ・外へは一切アクセスしない（ブラウザのテストからも、Node の手順からも同じように使える）
//   ・図鑑のデータ（js/data/*.js）には自動で入れない。人が公式で確かめてから書く
//   ・すでに登録済みのお知らせ（図鑑のデータの出典 URL に同じ news/detail の番号があるもの）は候補から外す
//
// 拾う決まり（題の言葉で判断。題は全角・半角・空白をそろえてから比べる）：
//   role    … メンバー名が題にあり、役目・出演の言葉（就任・アンバサダー・キャンペーンキャラクター・CM出演 等）がある
//   live    … ライブ・ツアー・公演 と 決定・開催 の両方がある
//   release … シングル・アルバム・配信 と 発売・リリース の両方がある
//   goods   … グッズ と 発売・販売 の両方がある
//   setlist … セットリスト・ライブレポート の言葉がある（2026-12-04追加）。曲順は間違えやすいので、自動では確定しない。
//             その公演の「セットリスト確認待ち」として Issue に出すだけ（人が公式の記事で確かめて setlists.js に書く）

export const CANDIDATES_SCHEMA = 1;
export const CANDIDATES_NOTE = "確認待ちの候補（公式の最新情報の題から自動で見つけたもの。未確認・図鑑には入れていない）";
// 古いお知らせまで毎日並べないよう、候補にするのはこの日数以内に掲載されたものだけ
export const CANDIDATE_WINDOW_DAYS = 90;

const ROLE_WORDS = ["就任", "アンバサダー", "キャンペーンキャラクター", "イメージキャラクター", "CM出演", "ブランドモデル", "声優", "主演", "出演決定", "レギュラー", "番組開始", "放送開始", "ブランド始動", "プロデュース", "連載開始", "連載スタート"];

export const CANDIDATE_RULES = Object.freeze([
  { kind: "role", label: "役目・出演", needsMember: true, any: ROLE_WORDS, also: null },
  { kind: "live", label: "ライブ・公演", needsMember: false, any: ["ライブ", "ツアー", "公演", "LIVE", "TOUR"], also: ["決定", "開催"] },
  { kind: "release", label: "CD・配信", needsMember: false, any: ["シングル", "アルバム", "配信", "SINGLE", "ALBUM"], also: ["発売", "リリース"] },
  { kind: "goods", label: "グッズ", needsMember: false, any: ["グッズ"], also: ["発売", "販売"] },
  { kind: "setlist", label: "セットリスト確認待ち", needsMember: false, any: ["セットリスト", "セトリ", "SETLIST", "SET LIST", "ライブレポート", "ライブレポ", "LIVE REPORT", "公演レポート"], also: null },
]);

// 全角・半角をそろえ、空白・中黒を除き、英字は大文字に（「CM 出演」「ＣＭ出演」も同じに扱う）
export function normalizeTitle(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .replace(/[\s　・･]/g, "")
    .toUpperCase();
}

// 題に当てはまる決まりの種類（kind）の一覧
export function matchCandidateKinds(title, memberIds = []) {
  const text = normalizeTitle(title);
  const has = (words) => words.some((word) => text.includes(normalizeTitle(word)));
  return CANDIDATE_RULES.filter((rule) => (!rule.needsMember || memberIds.length > 0) && has(rule.any) && (!rule.also || has(rule.also))).map((rule) => rule.kind);
}

// 公式 NEWS の URL から番号を取り出す（無ければ null）
export function newsDetailNumber(url) {
  const match = String(url ?? "").match(/equal-love\.jp\/news\/detail\/(\d+)/);
  return match ? match[1] : null;
}

// 図鑑のデータ（配列の配列）から、出典として使っている公式 NEWS の番号の集合を作る
export function collectRegisteredNewsNumbers(dataLists) {
  const numbers = new Set();
  const addUrl = (url) => {
    const number = newsDetailNumber(url);
    if (number) numbers.add(number);
  };
  for (const list of dataLists) {
    for (const entry of list ?? []) {
      addUrl(entry?.url);
      addUrl(entry?.newsUrl); // 【2026-12-04】グッズ図鑑（goods.js）の公式サイトのお知らせ
      (entry?.sourceUrls ?? []).forEach(addUrl);
      (entry?.links ?? []).forEach((link) => addUrl(link?.url));
    }
  }
  return numbers;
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
    const kinds = matchCandidateKinds(item.title, item.memberIds ?? []);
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
    });
  }
  candidates.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.id.localeCompare(b.id));
  return { schema: CANDIDATES_SCHEMA, note: CANDIDATES_NOTE, generatedOn: today, sourceFetchedAt: newsData?.fetchedAt ?? null, candidates };
}

// 毎日の Issue（＝LOVE 最新情報の知らせ）に足す文。新しい候補が無ければ空文字
export function describeCandidatesForIssue(result) {
  const fresh = (result?.candidates ?? []).filter((candidate) => candidate.isNew);
  if (fresh.length === 0) return "";
  const labelOf = (kind) => CANDIDATE_RULES.find((rule) => rule.kind === kind)?.label ?? kind;
  const lines = fresh.map((candidate) => `- ${candidate.publishedOn}［${candidate.kinds.map(labelOf).join("・")}］${candidate.title}\n  ${candidate.url}`);
  return `\n\n## 確認待ちの候補：新しい候補 ${fresh.length}件\n公式の最新情報の題から自動で見つけたものです。図鑑には入れていません。公式で確かめてから js/data に書いてください。\n\n${lines.join("\n")}\n`;
}
