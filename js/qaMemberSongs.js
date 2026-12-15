// 質問AI：メンバーの「歌った曲」と、メンバーのソロ公演のセトリ（2026-12-15 v452 data 新設）。
//
// 直す前の誤り（v452 の全データ監査で見つけた）：
//  1. 「野口衣織が歌った曲は？」「髙松瞳が歌った曲は？」が、セトリの質問として読まれ「その公演のセットリストは、アプリに登録されていません」
//     （公演の名前を言っていないのに「その公演」と答えていた）。「歌っている曲は？」は「歌いる曲は登録されていません」。
//     お知らせ（js/data/appNews.js）では「〇〇が歌った曲は？」と聞けると案内している。
//  2. 諸橋沙夏のソロコンサートのセトリは【ライブ】の画面に出ているのに、質問AIは「登録されていません」と答えていた
//     （質問AIのセトリは ＝LOVE の公演 SETLIST_PERFORMANCES だけを見ていて、MEMBER_SOLO_SETLISTS を見ていなかった）。
//
// 【決まり】
// ・曲の数え方は個人ページと同じ関数（js/memberUtils.js の getMemberUnitSongs・getMemberSoloSongs）を使う（画面と答えが食い違わないように）。
// ・表題曲・全員曲は「その時期のメンバー全員で歌う曲」として songs.js に歌唱メンバーを書いていない。名前を並べて推測で数えない。
// ・ライブ・テレビなどの言葉がある質問（「ライブで歌った曲」）は、今までどおりほかの答え方に任せる（null を返す）。
// ・DOM・端末の保存場所に触れない（node と tests.html から使う）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_SOLO_SETLISTS, SETLIST_SECTION_LABELS } from "./data/setlists.js";
import { getMemberUnitSongs, getMemberSoloSongs } from "./memberUtils.js";
import { getMemberHiatuses } from "./songParticipation.js";
import { makeResultSet, songItems } from "./qaResultSet.js";

const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const SONG_EVIDENCE = { label: "楽曲のデータ（歌唱メンバー）・個人ページと同じ数え方", checkedAt: null, urls: [] };
const formatDate = (dateText) => {
  const [year, month, day] = String(dateText).split("-").map(Number);
  return `${year}年${month}月${day}日`;
};

// 「〇〇が歌った曲」の言い方（曲の一覧を聞いている）
const SUNG_SONGS = /(が|の|って|は)?(歌った|歌ってる|歌っている|歌ってた|歌っていた|歌う|歌唱した|歌唱している)曲/;
// ほかの答え方に任せる言葉（ライブ・番組・曲の条件。条件つきの曲探しは js/qaSongFilter.js）
const OTHER_ROUTE_WORDS = /ライブ|公演|コンサート|卒コン|セトリ|セットリスト|ツアー|フェス|イベント|ステージ|ワンマン|アンコール|会場|曲目|周年|DAY|日目|テレビ|番組|TV|CM|YouTube|動画|センター|ユニット|ソロ|全員曲|表題曲|カップリング|何枚目|シングル|アルバム|発売|\d{4}年|年に|一緒|2人|二人|以外|除|抜|ない曲|何曲目|初めて|最後/i;
// メンバーのソロ公演を指す言葉
const SOLO_CONCERT_WORDS = /ソロコン|ソロ公演|ソロライブ|ソロ(の)?コンサート|solo\s*concert|serenade/i;
// セトリを聞く言葉
const SETLIST_ASK = /セトリ|セットリスト|曲順|歌った曲|何歌った|何を歌った|やった曲|披露した曲|何曲|(\d+)曲目|1曲目|一曲目|最初の曲|最後の曲|ラストの曲|アンコール/;

function memberOf(parsed) {
  const ids = parsed?.memberIds ?? [];
  if (ids.length !== 1) return null;
  return MEMBERS.find((member) => member.id === ids[0]) ?? null;
}

// 1. 「〇〇が歌った曲は？」：その人が歌唱メンバーに入っている曲（ユニット曲・ソロ曲）。個人ページの「参加ユニット曲」「ソロ曲」と同じ
export function answerMemberSungSongs(parsed) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  const member = memberOf(parsed);
  if (!member || (parsed.songIds ?? []).length || (parsed.workIds ?? []).length) return null;
  if (!SUNG_SONGS.test(raw) || OTHER_ROUTE_WORDS.test(raw)) return null;
  const units = getMemberUnitSongs(SONGS, MEMBERS, member.id);
  const solos = getMemberSoloSongs(SONGS, MEMBERS, member.id);
  const list = [...units, ...solos].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const period = member.status === "graduated" ? `在籍中（〜${formatDate(member.graduationDate)}）の` : "その時期の";
  const parts = [`ユニット曲${units.length}曲`];
  if (solos.length) parts.push(`ソロ曲${solos.length}曲（${solos.map((song) => `「${song.title}」`).join("・")}）`);
  const details = [
    ...list.map((song) => `${formatDate(song.releaseDate)}：「${song.title}」（${(song.members ?? []).length === 1 ? "ソロ曲" : `ユニット曲・${song.members.length}人`}）`),
    `表題曲・全員曲は、${period}メンバー全員で歌う曲として登録しています（1曲ずつの歌唱メンバーは書いていません）。`,
  ];
  if (getMemberHiatuses(member.id).length) details.push("活動休止の時期の作品には、参加していない曲があります（個人ページの「活動休止と復帰」）。");
  details.push("ライブで歌った曲は、「（公演の名前）のセトリは？」と聞くか、【ライブ】のセトリで見られます。");
  return make("answer", "memberSungSongs", {
    text: `${member.name}が歌唱メンバーに入っている曲（表題曲・全員曲を除く）は、${parts.join("・")}です。表題曲・全員曲は、${period}メンバー全員で歌っています。`,
    details,
    resultSet: makeResultSet("song", `${member.name}が歌唱メンバーの曲（ユニット曲・ソロ曲）`, songItems(list), "asc"),
    answerMemberIds: [member.id],
    evidence: [SONG_EVIDENCE],
    links: [{ label: `${member.name}の個人ページ（センター曲・ユニット曲・ソロ曲）`, target: { kind: "member", memberId: member.id, focusSelector: '[data-member-section="songs"]' } }],
  });
}

// 2. メンバーのソロ公演のセトリ（js/data/setlists.js の MEMBER_SOLO_SETLISTS。【ライブ】の画面と同じデータ）
export function findMemberSoloSetlists(parsed) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  const member = memberOf(parsed);
  // 公演の名前そのもの（候補を選んだときの聞き直し「（公演の名前）のセトリ」）・副題（Serenade For You）
  const compact = (text) => String(text).normalize("NFKC").replace(/[\s　]/g, "").toLowerCase();
  const exact = MEMBER_SOLO_SETLISTS.filter((setlist) => compact(raw).includes(compact(setlist.title)));
  if (exact.length) return exact;
  const byTitle = MEMBER_SOLO_SETLISTS.filter((setlist) => /serenade/i.test(raw) && /serenade/i.test(setlist.title));
  if (byTitle.length) return byTitle;
  if (!member || !SOLO_CONCERT_WORDS.test(raw)) return [];
  let list = MEMBER_SOLO_SETLISTS.filter((setlist) => setlist.memberId === member.id);
  const nth = /(1|2|3)(st|nd|rd|回目)/i.exec(raw)?.[1] ?? (/初めて|最初の|1回目/.test(raw) ? "1" : null);
  if (nth) list = list.filter((setlist) => new RegExp(`${nth}(st|nd|rd)`, "i").test(setlist.title) || (nth === "1" && !/\d(st|nd|rd|th)/i.test(setlist.title)));
  const year = /(20\d{2})/.exec(raw)?.[1];
  if (year) list = list.filter((setlist) => setlist.date.startsWith(year));
  return list;
}

export function answerMemberSoloSetlist(parsed) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  if (!SETLIST_ASK.test(raw)) return null;
  const list = findMemberSoloSetlists(parsed);
  if (!list.length) return null;
  const evidence = list.map((setlist) => ({ label: `メンバーのソロ公演のセトリ（${setlist.title}）`, checkedAt: null, urls: (setlist.sources ?? []).map((source) => source.url).slice(0, 3) }));
  const links = [{ label: "【ライブ】のライブ履歴（メンバーのソロ公演）", target: { kind: "liveHub", view: "history" } }];
  if (list.length > 1) {
    return make("candidates", "memberSoloSetlist", {
      text: `ソロ公演のセトリは${list.length}つ登録されています。どれのことですか？`,
      candidates: list.map((setlist) => ({ label: `${setlist.title}（${formatDate(setlist.date)}）`, question: `${setlist.title}のセトリ`, date: setlist.date })),
      evidence,
      links,
    });
  }
  const setlist = list[0];
  const items = setlist.items.filter((item) => item.order > 0);
  const position = /(\d+)曲目/.exec(raw)?.[1] ?? (/1曲目|一曲目|最初の曲/.test(raw) ? "1" : null);
  const head = `「${setlist.title}」（${formatDate(setlist.date)}・${setlist.venue}）`;
  if (position || /最後の曲|ラストの曲/.test(raw)) {
    const target = position ? items.find((item) => item.order === Number(position)) : items[items.length - 1];
    if (!target) return make("notFound", "memberSoloSetlist", { reason: "noData", text: `${head}のセトリは${items.length}曲で、${position}曲目はありません。`, evidence, links });
    return make("answer", "memberSoloSetlist", { text: `${head}の${position ? `${position}曲目` : "最後の曲"}は「${target.title}」です${target.note ? `（${target.note}）` : ""}。`, answerSongId: target.songId ?? null, evidence, links });
  }
  const details = [];
  ["opening", "main", "encore", "double-encore"].forEach((section) => {
    const rows = items.filter((item) => item.section === section);
    if (rows.length) details.push(`${SETLIST_SECTION_LABELS[section] ?? section}：${rows.map((item) => `${item.order}. ${item.title}${item.note ? `（${item.note}）` : ""}`).join("／")}`);
  });
  details.push("メンバーのソロ公演は、＝LOVE の公演とは分けて、個人の活動として登録しています。");
  return make("answer", "memberSoloSetlist", {
    text: `${head}のセットリストは${items.length}曲です。`,
    details,
    evidence,
    links,
  });
}
