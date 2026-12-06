// 【2026-12-06 v440 SNS】公式の最新情報（data/official-news.json の題・URL だけ）から、「聖地の候補になりそうな場所の出来事」を
// 確認待ちとして見つける手順（手元で試す段階。本番の自動更新〈GitHub Actions・Apps Script〉には、まだつないでいない）。
//
// 何をするか：
//   1. お知らせの題に、場所が決まった公開の出来事の言葉（リリースイベント・1日店長・コラボカフェ・ポップアップ・一日署長・公開収録・パネル展・観光大使 など）があるものを拾う
//   2. 聖地のデータ（seichiAppearances.js の url・sources）に同じお知らせ（news/detail/N）がつながっていれば外す（登録済み）
//   3. 人の判断（data/review/decisions.json の registered・rejected など）があるものも外す
//   4. 候補は review: "pending"（未確認）。聖地のデータ（js/data）には絶対に書かない。人が公式・施設・本人の投稿で場所を確かめ、
//      tools/seichi/apply-edits.mjs の判断の表で足す（候補の発見と公開の承認を分ける）
// しないこと：X・Instagram の投稿の自動取得（X の API は有料・無許可の取得は規約違反。Instagram も公式 API にはアプリの審査とトークンが要る）。
//   投稿は、お知らせ・施設の発表から人が1件ずつ開いて確かめる（C:\EqualLove-ai-lab\v440\sns\NOTES.md の「調べ方の比較」）
//
// 使い方（リポジトリの一番上で）：
//   node scripts/candidates/snsPlaceCandidates.mjs --news-file <official-news.json> [--decisions data/review/decisions.json] [--days 120] [--out <候補の JSON>]
// node の部品は手元で動かすときだけ読む（テストのページ〈ブラウザ〉からも同じ関数を使うため）

export const SNS_PLACE_CANDIDATES_SCHEMA = 1;
// 場所が決まった、だれでも行ける公開の出来事の言葉（題にあれば候補）
export const SNS_PLACE_WORDS = Object.freeze([
  "リリースイベント", "発売記念イベント", "握手会", "お見送り会", "ミニライブ",
  "1日店長", "一日店長", "1日駅長", "一日駅長", "一日署長", "1日署長", "警察署長", "観光大使", "アンバサダー",
  "コラボカフェ", "コラボメニュー", "コラボグッズ", "コラボ", "ポップアップ", "POP UP", "POP-UP", "POPUP",
  "公開収録", "パネル展", "展示", "写真展", "キャンペーン", "ラッピング", "スタンプラリー", "フェア",
]);
// 場所の話ではないもの（オンライン・通販・配信・抽選の受付など）
export const SNS_PLACE_EXCLUDE = Object.freeze(["オンライン", "通販", "配信", "応募", "抽選", "受付", "チケット", "当選", "FC限定", "グッズ販売のお知らせ", "延期", "中止"]);

const normalize = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").toUpperCase();
const NORMAL_WORDS = SNS_PLACE_WORDS.map(normalize);
const NORMAL_EXCLUDE = SNS_PLACE_EXCLUDE.map(normalize);

// お知らせの URL の番号（https://equal-love.jp/news/detail/12251 → "12251"）
export function newsNumberOf(url) {
  const match = /equal-love\.jp\/news\/detail\/(\d+)/.exec(String(url ?? ""));
  return match ? match[1] : null;
}

// 聖地のデータに、もうつながっているお知らせの番号
export function registeredSeichiNewsNumbers(appearances = []) {
  const numbers = new Set();
  appearances.forEach((item) => {
    [item?.url, ...(item?.sources ?? []).map((source) => source?.url)].forEach((url) => {
      const number = newsNumberOf(url);
      if (number) numbers.add(number);
    });
  });
  return numbers;
}

// 題が聖地の候補になりそうか（当たった言葉を返す。空なら候補ではない）
export function snsPlaceWordsOf(title) {
  const text = normalize(title);
  if (NORMAL_EXCLUDE.some((word) => text.includes(word))) return [];
  return SNS_PLACE_WORDS.filter((word, i) => text.includes(NORMAL_WORDS[i]));
}

const daysBefore = (today, days) => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

// newsData：official-news.json の中身。appearances：聖地の登場。decisions：人の判断（{ decisions: [{ id, decision }] } か配列）
export function buildSnsPlaceCandidates({ newsData, appearances = [], decisions = null, today, days = 120 }) {
  const since = daysBefore(today, days);
  const registered = registeredSeichiNewsNumbers(appearances);
  const decided = new Map((Array.isArray(decisions) ? decisions : decisions?.decisions ?? []).filter((row) => row && row.id).map((row) => [row.id, row.decision ?? row.status ?? "decided"]));
  const candidates = [];
  const skipped = { registered: 0, decided: 0, old: 0 };
  for (const item of newsData?.items ?? []) {
    if (typeof item?.publishedOn !== "string" || typeof item?.title !== "string") continue;
    if (item.publishedOn < since) {
      skipped.old += 1;
      continue;
    }
    const words = snsPlaceWordsOf(item.title);
    if (words.length === 0) continue;
    const number = newsNumberOf(item.url);
    if (number && registered.has(number)) {
      skipped.registered += 1;
      continue;
    }
    const id = `seichi-place-${item.id}`;
    if (decided.has(id)) {
      skipped.decided += 1;
      continue;
    }
    candidates.push({
      id,
      newsId: item.id,
      title: item.title,
      publishedOn: item.publishedOn,
      url: item.url,
      memberIds: item.memberIds ?? [],
      words,
      review: "pending",
      // 人がすること（候補の画面・Issue に出す手順の文）
      todo: "お知らせ本文で会場名・日付を確かめる → 施設の公式・本人の投稿（X・Instagram の URL を1件ずつ）で照合 → 一般に行ける場所か・私的な場所でないかを確かめる → apply-edits の判断の表で足す",
    });
  }
  candidates.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || a.id.localeCompare(b.id));
  return { schema: SNS_PLACE_CANDIDATES_SCHEMA, generatedOn: today, note: "聖地の候補（公式の最新情報の題から。未確認・聖地のデータには入れていない）", skipped, candidates };
}

// 手元で動かすとき
const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
const isMain = isNode && (await import("node:url")).pathToFileURL(process.argv[1] ?? "").href === import.meta.url;
if (isMain) {
  const { readFile, writeFile } = await import("node:fs/promises");
  const { existsSync } = await import("node:fs");
  const arg = (name) => {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : null;
  };
  const newsFile = arg("--news-file") ?? "data/official-news.json";
  if (!existsSync(newsFile)) {
    console.log(`お知らせのファイルがありません：${newsFile}`);
    process.exit(0);
  }
  const newsData = JSON.parse(await readFile(newsFile, "utf8"));
  const decisionsFile = arg("--decisions");
  const decisions = decisionsFile && existsSync(decisionsFile) ? JSON.parse(await readFile(decisionsFile, "utf8")) : null;
  const { SEICHI_APPEARANCES } = await import(new URL("../../js/data/seichiAppearances.js", import.meta.url).href);
  const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const result = buildSnsPlaceCandidates({ newsData, appearances: SEICHI_APPEARANCES, decisions, today, days: Number(arg("--days") ?? 120) });
  console.log(`聖地の候補 ${result.candidates.length}件（登録済みで外した ${result.skipped.registered}・判断済み ${result.skipped.decided}）`);
  result.candidates.forEach((candidate) => console.log(`- ${candidate.publishedOn}［${candidate.words.join("・")}］${candidate.title}\n  ${candidate.url}`));
  const out = arg("--out");
  if (out) await writeFile(out, `${JSON.stringify(result, null, 2)}\n`, "utf8");
}
