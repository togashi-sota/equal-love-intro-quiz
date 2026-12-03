// 【2026-12-03新設・R22】質問AI：曲の MV（公式 YouTube のミュージックビデオ）の公開日を答える部品。DOM に触れない。
//   「ナツマトペのMVが公開された日付」「とくべチュ、してのMVっていつ出た？」「〇〇のMVはある？」「MVと発売、どっちが先？」
//   「AとB、MVが先に公開されたのはどっち？」（2曲の比べは js/qaCompare.js の性質の表で。値はここの mvPublishedAt）
//
// 【データ】聖地巡礼モードの MV の台帳（js/data/seichiMvLedger.js）の publishedAt（公式 YouTube の公開日）だけを使う。
//   mv が "official" で公開日があるときだけ答える。"none"（MV が無い）は「ありません」、"unknown"（分からない）は断る。
//   発売日（曲のデータ）と取り違えないように、答えの本文に「MV の公開日」とはっきり書く。
// 【古い iPhone】後ろを見る正規表現は使わない。
import { SEICHI_MV_LEDGER, SEICHI_MV_LEDGER_CHECKED_AT } from "./data/seichiMvLedger.js";
import { SONGS } from "./data/songs.js";

const LEDGER_BY_SONG = new Map(SEICHI_MV_LEDGER.map((entry) => [entry.songId, entry]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));

// MV を指す言葉（「PV」も同じ扱い）
export const MV_WORD = /MV|ミュージックビデオ|ミュージック・ビデオ|PV|ミュービ/i;

// MV の公開日（公式 YouTube に MV があるときだけ）。無ければ null
export function mvPublishedAt(songId) {
  const entry = LEDGER_BY_SONG.get(songId);
  return entry && entry.mv === "official" && entry.publishedAt ? entry.publishedAt : null;
}

const dateText = (iso) => {
  const [year, month, day] = String(iso).split("-").map(Number);
  return `${year}年${month}月${day}日`;
};
const dayCount = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const ledgerEvidence = (urls = []) => ({ label: `MV の台帳（公式 YouTube の MV の公開日。${SEICHI_MV_LEDGER_CHECKED_AT}調べ）`, checkedAt: SEICHI_MV_LEDGER_CHECKED_AT, urls: urls.filter(Boolean).slice(0, 2) });

// 聞いていること（台帳で答えられない「撮った人」「撮影地」「再生回数」は、ここで断るか、ほかの答え方に任せる）
const ASKS_DATE = /公開|いつ|日付|何日|何年|何月|アップ|解禁|出た|出たの|初出/;
const ASKS_EXISTS = /(MV|PV|ミュージックビデオ)(は|って|が|も)?(ある|あります|あんの|出てる|作られ|存在)/i;
const ASKS_STAFF = /撮った人|監督|撮影した人|誰が撮|だれが撮|ディレクター|制作した人|作った人/;
const ASKS_PLACE = /撮影地|ロケ地|どこで撮|撮影場所|聖地|ロケ/;
const ASKS_COUNT = /再生(回数|数)|何回再生|登録者/;
const ASKS_RELEASE_GAP = /発売|リリース|CD/;
const ORDER_WORDS = /どっち|どちら|先|前|後|あと|何日/;

// 曲1つの MV の質問に答える。当てはまらなければ null（今までの答え方に任せる）。
// compareTwo：js/qaCompare.js の compareTwo（2曲の比べ）
export function answerMvQuestion(parsed, today, compareTwo) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  if (!MV_WORD.test(raw) || ASKS_PLACE.test(raw) || ASKS_COUNT.test(raw)) return null;
  const songIds = [...new Set(parsed.songIds ?? [])];
  if (songIds.length === 2 && ORDER_WORDS.test(raw)) return compareTwo("song", songIds, raw, today);
  if (songIds.length !== 1 || (parsed.memberIds ?? []).length) return null;
  const songId = songIds[0];
  const song = SONG_BY_ID.get(songId);
  const entry = LEDGER_BY_SONG.get(songId);
  if (!song) return null;
  const title = `「${song.title}」`;
  if (ASKS_STAFF.test(raw)) {
    return make("notFound", "mvStaff", { reason: "noData", text: `${title}の MV の監督・撮影した人は、アプリに登録されていません。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  }
  const asksDate = ASKS_DATE.test(raw);
  const asksExists = ASKS_EXISTS.test(raw);
  const asksGap = ASKS_RELEASE_GAP.test(raw) && ORDER_WORDS.test(raw);
  if (!asksDate && !asksExists && !asksGap) return null;
  if (!entry || entry.mv === "unknown" || (entry.mv === "official" && !entry.publishedAt)) {
    return make("notFound", "mvPublished", { reason: "noData", text: `${title}の MV の公開日は、アプリに登録されていません（公式 YouTube で MV を確かめられていない曲です）。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  }
  if (entry.mv === "none") {
    return make("answer", "mvPublished", { text: `${title}には、公式の MV はありません（アプリの MV の台帳による）。`, answerSongId: songId, evidence: [ledgerEvidence()], details: [] });
  }
  const published = entry.publishedAt;
  const links = entry.videoUrl ? [{ label: `${title}の MV（YouTube）`, url: entry.videoUrl }] : [];
  // 「MV と発売、どっちが先？」「発売の何日前に MV が出た？」：MV の公開日と曲の発売日を並べる
  if (asksGap && song.releaseDate) {
    const gap = dayCount(published, song.releaseDate);
    const text = gap === 0
      ? `${title}は、MV の公開と発売が同じ日（${dateText(published)}）です。`
      : gap > 0
        ? `${title}は、MV の公開（${dateText(published)}）のほうが先で、発売（${dateText(song.releaseDate)}）の${gap}日前です。`
        : `${title}は、発売（${dateText(song.releaseDate)}）のほうが先で、MV の公開（${dateText(published)}）は発売の${-gap}日後です。`;
    return make("answer", "mvPublished", { text, answerSongId: songId, answerDate: published, evidence: [ledgerEvidence([entry.videoUrl]), { label: "曲のデータ（発売日）", checkedAt: null, urls: [] }], links, details: [`MV の公開日：${dateText(published)}`, `発売日：${dateText(song.releaseDate)}`] });
  }
  const text = asksDate
    ? `${title}の MV の公開日（公式 YouTube）は、${dateText(published)}です。`
    : `${title}の MV はあります（公式 YouTube・${dateText(published)}公開）。`;
  return make("answer", "mvPublished", { text, answerSongId: songId, answerDate: published, evidence: [ledgerEvidence([entry.videoUrl])], links, details: song.releaseDate ? [`参考：曲の発売日は${dateText(song.releaseDate)}です（MV の公開日とは別）。`] : [] });
}
