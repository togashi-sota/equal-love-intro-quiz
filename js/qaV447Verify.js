// 【2026-12-14 v447 research 新設】質問AI：答えの検証（聞かれた項目と、答えの種類が合っているか）
//
// ねらい：曲の名前と「MV の撮影地」「センター」「歌っている人」などを一緒に聞いたのに、言い方がいつもと違うと
//         （「仲直りシュークリームのMVってどこの遊園地？」「Queensを歌ってるのはどのペア？」）、
//         曲のまとめ（何枚目のシングルの曲か＝songSummary）だけを答えてしまうことがあった（開発用の 27 集で誤答 101件の最多）。
// 作り：曲のまとめで答えたときだけ、質問の言葉から「聞かれた項目」を読み、その曲とその項目の決まった聞き方
//       （「「曲名」のMVの撮影地は？」など）で聞き直す。答えになったときだけ置きかえ、ならなければ今の答えのまま。
// 決まり：アプリの画面を開きたい質問（「〜のページを開いて」）は曲のまとめが正しいので触らない。
//         聞き直すのは1回だけ（聞き直した答えをもう一度確かめない）。
// 比べた結果（v447 research の lab、開発用の 27 集 10,688 ターン）：正解 +28・回帰 0・誤答 -28。
import { SONGS } from "./data/songs.js";

const SONG_TITLE = new Map(SONGS.map((song) => [song.id, song.title]));
const SONG_TITLES = new Set(SONGS.map((song) => song.title));

// [質問の言葉, 聞き直す形]。上から順に見て、最初に合ったものだけを使う（MV の公開日を撮影地より先に見る）
const ASKED_ATTRIBUTES = [
  [/(MV|ミュージックビデオ|PV).*(公開|解禁|出た|アップ)|(公開|解禁).*(MV|ミュージックビデオ)/, (title) => `${title}のMVの公開日は？`],
  [/(MV|ミュージックビデオ|PV|聖地|ロケ).*(どこ|撮|ロケ|場所|聖地|県|国|都道府県|遊園地|神社|お寺|お城|農園|海|資料館|施設|地図)|聖地|ロケ地/, (title) => `${title}のMVの撮影地は？`],
  [/センター|真ん中|まんなか|フロント/, (title) => `${title}のセンターは？`],
  [/誰が歌|歌ってる(の|人|メンバー|2人|子)|歌唱メンバー|ユニット.*(誰|2人|メンバー)|どの2人|何人で/, (title) => `${title}を歌っているのは誰？`],
  [/作詞|詞を書|作詩|作曲|編曲/, (title) => `${title}の作詞は？`],
];
// 画面を開きたい質問（曲のまとめと［曲のページを開く］が正しい答え）
const OPEN_SCREEN = /アプリ|開(い|き|け)|ページ|画面|図鑑/;

// 質問の言葉から、聞き直す1問を作る（聞かれた項目が無ければ null）
export function askedAttributeQuestion(question, title) {
  const text = String(question ?? "").normalize("NFKC");
  for (const [pattern, build] of ASKED_ATTRIBUTES) if (pattern.test(text)) return build(`「${title}」`);
  return null;
}

// 答えの曲（曲のまとめの答えは曲の id を持たないことがあるので、答えの文の最初の「」も見る）
function songTitleOf(answer) {
  const byId = SONG_TITLE.get(answer.answerSongId ?? answer.frame?.byKind?.songs?.[0] ?? answer.frame?.ids?.[0]);
  if (byId) return byId;
  if (SONG_TITLES.has(answer.subjectName)) return answer.subjectName;
  const head = String(answer.text ?? "").match(/^「([^」]+)」/)?.[1];
  return SONG_TITLES.has(head) ? head : null;
}

// 今の答えを確かめる。reask(question) は新しい会話でその1問に答える関数。置きかえないときは answer をそのまま返す
export function verifyAskedAttribute(question, answer, reask) {
  if (!answer || answer.intent !== "songSummary" || typeof question !== "string" || OPEN_SCREEN.test(question)) return answer;
  const title = songTitleOf(answer);
  if (!title) return answer;
  const again = askedAttributeQuestion(question, title);
  if (!again) return answer;
  const checked = reask(again);
  if (!checked || checked.status !== "answer" || checked.intent === "songSummary" || checked.intent === "unknown") return answer;
  return {
    ...checked,
    question: String(question),
    effectiveQuestion: again,
    contextNote: checked.contextNote ?? `「${again}」と読んで答えました。`,
    trace: { ...(checked.trace ?? {}), route: `v447Verify+${checked.trace?.route ?? "-"}`, replacedIntent: answer.intent },
  };
}
