// 【2026-12-03新設・R22】質問AI：曲の MV（公式 YouTube のミュージックビデオ）の公開日を答える部品。DOM に触れない。
//   「ナツマトペのMVが公開された日付」「とくべチュ、してのMVっていつ出た？」「〇〇のMVはある？」「MVと発売、どっちが先？」
//   「AとB、MVが先に公開されたのはどっち？」（2曲の比べは js/qaCompare.js の性質の表で。値はここの mvPublishedAt）
//
// 【データ】聖地巡礼モードの MV の台帳（js/data/seichiMvLedger.js）の publishedAt（公式 YouTube の公開日）だけを使う。
//   mv が "official" で公開日があるときだけ答える。"none"（MV が無い）は「ありません」、"unknown"（分からない）は断る。
//   発売日（曲のデータ）と取り違えないように、答えの本文に「MV の公開日」とはっきり書く。
// 【古い iPhone】後ろを見る正規表現は使わない。
import { SEICHI_MV_LEDGER, SEICHI_MV_LEDGER_CHECKED_AT } from "./data/seichiMvLedger.js";
// 【R23】MV の撮影地：全体検索の小さな聖地の索引（起動時にもう読んでいるファイル。聖地のデータ本体は読まない）
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SONGS } from "./data/songs.js";
// 【2026-12-15 v450 data】MV でない公式の動画（振り付け動画など）の名前
import { songVideoKind, songVideoLabel } from "./songVideo.js";

const LEDGER_BY_SONG = new Map(SEICHI_MV_LEDGER.map((entry) => [entry.songId, entry]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));

// MV を指す言葉（「PV」も同じ扱い）
export const MV_WORD = /MV|ミュージックビデオ|ミュージック・ビデオ|PV|ミュービ/i;

// MV の公開日（公式 YouTube に MV があるときだけ）。無ければ null
export function mvPublishedAt(songId) {
  const entry = LEDGER_BY_SONG.get(songId);
  return entry && entry.mv === "official" && entry.publishedAt ? entry.publishedAt : null;
}

// 【R27】MV があるか（台帳で公式の MV がある："official"／公式の MV が無いと確かめた："none"／台帳に無い：null）
export function mvStatusOf(songId) {
  const entry = LEDGER_BY_SONG.get(songId);
  if (!entry) return null;
  return entry.mv === "official" ? "official" : entry.mv === "none" ? "none" : null;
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
// 【R26】「撮った場所」「撮影したところ」「撮ったって言われてる場所」「どこの国で撮影された」「撮影されたのはどこ」も撮影地を聞く言い方
const ASKS_PLACE = /撮影地|ロケ地|どこで撮|撮影場所|聖地|ロケ|(撮|撮影)(っ|し|され|られ)?た(って)?(言われて(い)?る|いわれて(い)?る)?(場所|ところ|所)|どこ(の国|の県|の街|の町)?で(撮影|撮)|(どの|何)(都道府県|県|国)で(撮影|撮)|(撮影(され|し)|撮っ|撮られ)た(の)?(は|って)?(どこ|何県|どの県|どの国)|(場所|ところ|海|海岸|浜|海水浴場|学校|校舎|公園|駅|建物|お店|神社|寺|橋|山|川|湖|島|街|教会|ホテル|遊園地|牧場|森|滝)(って|は|が)?(どこ|何県|どの県|どこの県)|(どこの県|何県|どの県|どこの国)(なの|ですか|だっけ)?[？?]?$|(撮|撮影)(っ|し|され|られ)?た(学校|校舎|海|海岸|浜|海水浴場|公園|駅|建物|お店|神社|寺|橋|山|川|湖|島|街|教会|ホテル|遊園地|牧場|森|滝)|(場所|ところ)(は|って)?[？?]?$/;
const ASKS_COUNT = /再生(回数|数)|何回再生|登録者/;
// 【v450 data】MV のリンク・見る場所・MV そのもの（「〇〇のMVは？」「MVのリンク」「MVはどこで見られる？」）
const ASKS_LINK = /リンク|URL|ユーアールエル|どこで(見|観|視聴)|見られる|見れる|観られる|(MV|PV|ミュージックビデオ)(は|って)?(どれ|どこ|何)?[？?]?$/i;

// 質問から曲名を除いた文（曲名の中の「ロケ」（ラブロケ）などを、聞いていることの言葉と取り違えない）
function withoutSongTitles(raw, songIds) {
  let text = raw;
  for (const id of songIds) {
    const title = SONG_BY_ID.get(id)?.title;
    if (title) text = text.split(title.normalize("NFKC")).join(" ");
  }
  return text;
}
// 曲名の無い、MV を見たいだけの短い聞き方（文の終わりまで）
const BARE_MV_VIEW = /^(公式の?)?(MV|PV|ミュージックビデオ)(は|って|を|の)?\s*(どこで(見|観|視聴)(られる|れる|できる|たい)?|見たい|観たい|見れる|見られる|(の)?リンク(は)?)(の|ですか|ますか)?[？?]?$/i;
const ASKS_RELEASE_GAP = /発売|リリース|CD|配信/;
const ORDER_WORDS = /どっち|どちら|先|前|後|あと|何日|早|遅|離れ|ずれ/;

// 曲1つの MV の質問に答える。当てはまらなければ null（今までの答え方に任せる）。
// compareTwo：js/qaCompare.js の compareTwo（2曲の比べ）
export function answerMvQuestion(parsed, today, compareTwo) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  if (!MV_WORD.test(raw) || ASKS_COUNT.test(raw)) return null;
  const songIds = [...new Set(parsed.songIds ?? [])];
  const asked = withoutSongTitles(raw, songIds);
  // 【R23】MV の撮影地（「〇〇のMVってどこで撮った？」「海外で撮った？」「ほかに海外で撮影されたMVの曲は？」）
  if (ASKS_PLACE.test(asked) || /海外|外国/.test(asked)) {
    if (songIds.length === 1 && !(parsed.memberIds ?? []).length) return answerMvPlace(songIds[0], raw);
    if (!songIds.length && /海外|外国/.test(raw)) return answerOverseasMvs();
    return null;
  }
  // 【v450 data】曲名の無い「MVはどこで見られる？」「MVを見たい」：曲名を聞き直し、MV 図鑑と収録曲一覧へ案内する
  if (!songIds.length && !(parsed.memberIds ?? []).length && BARE_MV_VIEW.test(raw.trim())) {
    return make("answer", "mvGuide", { text: "公式 MV は、曲の名前を入れて聞くと、その曲の公式 YouTube のリンクを出します（例：「ズルいよ ズルいねのMVは？」）。MV 図鑑（聖地巡礼）と、収録曲一覧の［MVを見る］からも見られます。", evidence: [ledgerEvidence()], links: [{ label: "MV図鑑を見る", target: { kind: "mvBook", songId: null, workId: null } }], details: [] });
  }
  if (songIds.length === 2 && ORDER_WORDS.test(raw)) return compareTwo("song", songIds, raw, today);
  if (songIds.length !== 1 || (parsed.memberIds ?? []).length) return null;
  const songId = songIds[0];
  const song = SONG_BY_ID.get(songId);
  const entry = LEDGER_BY_SONG.get(songId);
  if (!song) return null;
  const title = `「${song.title}」`;
  if (ASKS_STAFF.test(raw)) {
    // 【v457 qa7】曲のデータのクレジット（specialCredits）に MV 監督の記載がある曲（「しゅきぴ」など）は、その記載で答える
    const directors = (song.specialCredits ?? []).filter((credit) => /MV監督/.test(credit.text ?? ""));
    if (directors.length) {
      return make("answer", "mvStaff", {
        text: `${title}の${directors.map((credit) => credit.text).join("／")}（曲のデータの記載${directors.some((credit) => credit.sourceType === "official") ? "・公式の記載あり" : ""}）。`,
        answerSongId: songId,
        evidence: [{ label: "楽曲のデータ（クレジット）", checkedAt: directors[0].lastVerifiedDate ?? null, urls: directors.flatMap((credit) => credit.sourceUrls ?? []).slice(0, 2) }],
        links: directors.filter((credit) => credit.url).map((credit) => ({ label: credit.linkLabel ?? "動画を見る", url: credit.url })).slice(0, 1),
      });
    }
    return make("notFound", "mvStaff", { reason: "noData", text: `${title}の MV の監督・撮影した人は、アプリに登録されていません。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  }
  const asksDate = ASKS_DATE.test(asked);
  const asksExists = ASKS_EXISTS.test(asked);
  const asksGap = ASKS_RELEASE_GAP.test(asked) && ORDER_WORDS.test(asked);
  const asksLink = !asksDate && !asksGap && ASKS_LINK.test(asked);
  if (!asksDate && !asksExists && !asksGap && !asksLink) return null;
  if (asksLink || ((asksExists && !asksDate) && entry && entry.mv !== "official")) return answerMvLink(song, entry);
  // 【v450 data】台帳で「公式 YouTube にはありません」と注記がある曲（866・スタート！など）は、「MVはある？」と同じ言い方で答える
  if (entry?.mv === "unknown" && ledgerNoteOf(entry)) {
    return make("notFound", "mvPublished", { reason: "noData", text: `${title}の MV は、公式 YouTube にはありません（${ledgerNoteOf(entry)}）。そのため、MV の公開日はアプリに登録されていません。`, answerSongId: songId, evidence: [ledgerEvidence()], details: song.releaseDate ? [`参考：曲の発売日は${dateText(song.releaseDate)}です（MV の公開日とは別）。`] : [] });
  }
  if (!entry || entry.mv === "unknown" || (entry.mv === "official" && !entry.publishedAt)) {
    return make("notFound", "mvPublished", { reason: "noData", text: `${title}の MV の公開日は、アプリに登録されていません（公式 YouTube で MV を確かめられていない曲です）。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  }
  // 【R23】公開日を聞かれて MV が無いときは、公開日は「無い」（答えられない）として返す。MV があるかだけを聞かれたときは「ありません」と答える
  if (entry.mv === "none" && asksDate) {
    return make("notFound", "mvPublished", { reason: "noData", text: `${title}には公式の MV が無いため、MV の公開日はありません（アプリの MV の台帳による）。`, answerSongId: songId, evidence: [ledgerEvidence()], details: song.releaseDate ? [`参考：曲の発売日は${dateText(song.releaseDate)}です（MV の公開日とは別）。`] : [] });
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

// 台帳の注記の1文目（「MV は DVD の特典だけに入っています」など）。撮影地の話は MV の有無の答えに混ぜない
function ledgerNoteOf(entry) {
  return String(entry?.note ?? "").split("。")[0].replace(/（公式 YouTube にはありません）/, "");
}

// 【2026-12-15 v450 data】「〇〇のMVは？」「MVのリンク」「MVはどこで見られる？」「（MV の無い曲の）MVはある？」：
//   MV の台帳（公式 MV の有無）と songs.js の動画（youtubeKind）で答える。収録曲一覧のボタンの名前（js/songVideo.js）と同じ言葉を使う。
function answerMvLink(song, entry) {
  const title = `「${song.title}」`;
  const videoLabel = songVideoLabel(song);
  const otherVideo = song.youtubeUrl && songVideoKind(song) !== "mv" ? [{ label: `${title}の${videoLabel}（YouTube）`, url: song.youtubeUrl }] : [];
  const songLink = { label: `楽曲一覧で${title}を見る`, target: { kind: "song", songId: song.id } };
  if (entry?.mv === "official" && entry.videoUrl) {
    const published = entry.publishedAt ? `・${dateText(entry.publishedAt)}公開` : "";
    return make("answer", "mvLink", { text: `${title}の MV は、公式 YouTube で見られます（${song.youtubeUrl === entry.videoUrl ? "収録曲一覧の［MVを見る］と同じ動画" : "公式 YouTube"}${published}）。`, answerSongId: song.id, evidence: [ledgerEvidence([entry.videoUrl])], links: [{ label: `${title}の MV（YouTube）`, url: entry.videoUrl }, songLink], details: [] });
  }
  const ledgerNote = ledgerNoteOf(entry);
  const note = entry?.mv === "none"
    ? `${title}には、公式 YouTube の MV はありません（アプリの MV の台帳による）。`
    : `${title}の MV は、公式 YouTube にはありません${ledgerNote && entry?.mv === "unknown" ? `（${ledgerNote}）` : ""}。`;
  const extra = otherVideo.length ? (songVideoKind(song) === "audio" ? `YouTube の${videoLabel}で聴けます。` : `公式の${videoLabel}は YouTube で見られます。`) : "";
  return make("answer", "mvLink", { text: `${note}${extra}`, answerSongId: song.id, evidence: [ledgerEvidence(otherVideo.map((link) => link.url))], links: [...otherVideo, songLink], details: [] });
}

// ---- 【R23】MV の公開日と発売日の関係で、曲の一覧を絞る（関係の表：曲 → MV の公開日・発売日） ----
//   「MVが発売日よりあとに公開された曲」「発売してからMVが出た曲」「発売日とMV公開日がまったく同じ日だった曲」
//   「MVが発売より前に公開された」「MVが出てから発売まで（の期間）が一番長かったのは」
// 戻り値：null／{ op: "after"|"before"|"same"|"maxGap"|"minGap", phrase（関係の言い方。条件の文から外す） }
const MV_RELATIONS = [
  ["same", /(発売|リリース|配信)(日)?と(MV|PV|ミュージックビデオ)(の)?(公開)?(日)?(が|は)?(まったく|全く|ちょうど)?同じ(日)?(だった|の|な)?|(MV|PV|ミュージックビデオ)(の)?(公開)?(日)?と(発売|リリース|配信)(日)?(が|は)?(まったく|全く|ちょうど)?同じ(日)?(だった|の|な)?/i],
  ["maxGap", /(MV|PV|ミュージックビデオ)(が|の公開)?(出て|公開されて|公開して)から(発売|リリース|配信)(される|された)?まで(の期間|の日数|の間)?(が|は)?(いちばん|一番|最も)長(い|かった)(の)?/i],
  ["minGap", /(MV|PV|ミュージックビデオ)(が|の公開)?(出て|公開されて|公開して)から(発売|リリース|配信)(される|された)?まで(の期間|の日数|の間)?(が|は)?(いちばん|一番|最も)短(い|かった)(の)?/i],
  ["after", /(MV|PV|ミュージックビデオ)(の公開|の公開日)?(が|は)?(発売|リリース|配信)(日)?より(も)?(あと|後)(に|で)?(なった|なって(い)?る|公開され(た|て(い)?る)|公開した|出た|アップされた|だった)?|(発売|リリース|配信)(して|されて|が始まって)(から|のあとに|の後に)(MV|PV|ミュージックビデオ)(が)?(出た|公開された|公開|アップされた)/i],
  ["before", /(MV|PV|ミュージックビデオ)(の公開|の公開日)?(が|は)?(発売|リリース|配信)(日)?より(も)?(前|先)(に|で)?(なった|なって(い)?る|公開され(た|て(い)?る|ていて)|公開した|出た|出ていて|アップされた|だった)?|(発売|リリース|配信)(日)?(の)?(前|より前)に(MV|PV|ミュージックビデオ)(が)?(出た|公開された|公開)/i],
];
export function readMvRelation(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!MV_WORD.test(raw)) return null;
  for (const [op, pattern] of MV_RELATIONS) {
    const match = pattern.exec(raw);
    if (match) return { op, phrase: match[0], index: match.index };
  }
  return null;
}

// 曲の一覧（id）を関係で絞る。MV の公開日・発売日の両方がそろう曲だけを比べる（そろわない曲は unknown に数える）
// 戻り値：{ items: [{ id, title, published, release, gap }], unknownCount }
export function filterSongsByMvRelation(songIds, relation) {
  const rows = [];
  let unknownCount = 0;
  [...new Set(songIds)].forEach((id) => {
    const song = SONG_BY_ID.get(id);
    const entry = LEDGER_BY_SONG.get(id);
    if (!song?.releaseDate || !entry) return void (unknownCount += 1);
    if (entry.mv === "none") return;
    const published = mvPublishedAt(id);
    if (!published) return void (unknownCount += 1);
    rows.push({ id, title: song.title, published, release: song.releaseDate, gap: dayCount(published, song.releaseDate) });
  });
  let items = rows;
  if (relation.op === "same") items = rows.filter((row) => row.gap === 0);
  else if (relation.op === "after") items = rows.filter((row) => row.gap < 0);
  else if (relation.op === "before") items = rows.filter((row) => row.gap > 0);
  else if (relation.op === "maxGap" || relation.op === "minGap") {
    const ahead = rows.filter((row) => row.gap > 0);
    const best = ahead.length ? (relation.op === "maxGap" ? Math.max(...ahead.map((row) => row.gap)) : Math.min(...ahead.map((row) => row.gap))) : null;
    items = best === null ? [] : ahead.filter((row) => row.gap === best);
  }
  return { items: items.slice().sort((a, b) => a.release.localeCompare(b.release)), unknownCount, checkedCount: rows.length };
}

// 1曲の行の説明（答えの本文・詳しく）
export function mvRelationLine(row) {
  return row.gap === 0 ? `「${row.title}」（発売・MV 公開とも${dateText(row.release)}）` : row.gap > 0 ? `「${row.title}」（MV ${dateText(row.published)}→発売 ${dateText(row.release)}・${row.gap}日前）` : `「${row.title}」（発売 ${dateText(row.release)}→MV ${dateText(row.published)}・${-row.gap}日後）`;
}
export const MV_RELATION_LABELS = { same: "発売日と MV の公開日が同じ", after: "MV の公開が発売日よりあと", before: "MV の公開が発売日より前", maxGap: "MV の公開から発売までが一番長い", minGap: "MV の公開から発売までが一番短い" };
export const MV_LEDGER_EVIDENCE = ledgerEvidence;

// ---- 【R23】MV の撮影地（聖地巡礼の記録と MV の台帳の注）。場所の名前・都道府県だけを答え、推定かどうかは台帳の注のとおりに書く ----
const OVERSEAS = /海外|外国/;
export function answerMvPlace(songId, rawText = "") {
  const song = SONG_BY_ID.get(songId);
  const entry = LEDGER_BY_SONG.get(songId);
  if (!song) return null;
  const title = `「${song.title}」`;
  if (!entry || entry.mv === "unknown") return make("notFound", "mvPlace", { reason: "noData", text: `${title}の MV の撮影地は、アプリに登録されていません（公式 YouTube で MV を確かめられていない曲です）。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  if (entry.mv === "none") return make("notFound", "mvPlace", { reason: "noData", text: `${title}には公式の MV が無いため、撮影地はありません（アプリの MV の台帳による）。`, answerSongId: songId, evidence: [ledgerEvidence()] });
  // 【R26】行ってみたい・行き方を聞かれたとき、訪問をおすすめしない撮影地（学校・大学など）は場所を案内しない（聖地の答え方 seichiNoVisit と同じ決まり）
  if (/行き方|アクセス|どうやって行|行きたい|行ける|行っていい|行ってみたい|訪ねたい|訪問|見学|巡礼したい|めぐりたい|巡りたい/.test(String(rawText ?? "")) && /訪問はおすすめしません|一般公開されていない/.test(entry.note ?? "")) {
    return make("notFound", "seichiNoVisit", { reason: "noData", text: `${title}の MV の撮影地は、訪問をおすすめしない場所のため、場所・行き方は案内していません（${entry.note}）。`, details: ["学校・大学などの敷地には、関係者の許可なく入らないでください。"], answerSongId: songId, evidence: [ledgerEvidence()], handled: ["seichi"] });
  }
  const note = String(entry.note ?? "");
  const spots = SEICHI_SEARCH_SPOTS.filter((row) => (row[5] ?? []).includes(songId) && row[4] !== "ライブ会場");
  const asksOverseas = OVERSEAS.test(rawText);
  if (OVERSEAS.test(note)) {
    const where = /（([^）]+)）/.exec(note.slice(note.indexOf("海外")))?.[1] ?? null;
    return make("answer", "mvPlace", { text: `${asksOverseas ? "はい、" : ""}${title}の MV は、海外${where ? `（${where}）` : ""}で撮影された MV です（アプリの MV の台帳による）。`, answerSongId: songId, evidence: [ledgerEvidence([entry.videoUrl])], details: [note] });
  }
  if (spots.length) {
    const names = spots.slice(0, 6).map((row) => `${row[1]}（${row[2]}${row[3] ? ` ${row[3]}` : ""}）`);
    return make("answer", "mvPlace", { text: `${asksOverseas ? "いいえ、国内です。" : ""}${title}の MV の撮影地（聖地巡礼の記録）は、${names.join("・")}${spots.length > 6 ? `ほか（全${spots.length}か所）` : ""}です。`, answerSongId: songId, evidence: [ledgerEvidence([entry.videoUrl])], details: [note, "くわしくは聖地巡礼モードで見られます。"].filter(Boolean) });
  }
  return make("notFound", "mvPlace", { reason: "noData", text: `${title}の MV の撮影地は、アプリに登録されていません${note ? `（${note}）` : ""}。`, answerSongId: songId, evidence: [ledgerEvidence()] });
}

// 海外で撮影された MV の曲（台帳の注に「海外」とある曲）
export function answerOverseasMvs() {
  const rows = SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official" && OVERSEAS.test(String(entry.note ?? ""))).map((entry) => ({ entry, song: SONG_BY_ID.get(entry.songId) })).filter((row) => row.song);
  if (!rows.length) return make("notFound", "mvPlace", { reason: "noData", text: "海外で撮影された MV は、アプリの MV の台帳に登録されていません。", evidence: [ledgerEvidence()] });
  return make("answer", "mvPlace", { text: `海外で撮影された MV の曲は、${rows.map((row) => `「${row.song.title}」`).join("・")}です（アプリの MV の台帳による）。`, details: rows.map((row) => `「${row.song.title}」：${row.entry.note}`), mvSongIds: rows.map((row) => row.song.id), evidence: [ledgerEvidence()] });
}
