// 【R24】会話の中の一覧の操作（前の答えの一覧＝lastResultSet に、質問の条件を構造で当てる）。今までの一覧の操作（js/qaResultSet.js）に無いものだけ：
//  1. 曲の一覧を MV の公開日で選ぶ（「残った曲でMVの公開がいちばん早いのは？」）
//  2. 人の一覧を、ある曲の歌唱メンバーかどうかで絞る（「そのうちBPM170の君へには入っていない人は？」「その中で〇〇にも参加してる人」）
//  3. 曲の一覧の歌唱メンバーを合わせる（「その2曲のメンバーを合わせると何人？」）
// 答えるのは、前の答えが一覧で、質問がその一覧を指していて（その中で・そのうち・その2曲…）、条件を読めたときだけ。読めなければ null
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { mvPublishedAt } from "./qaMv.js";
import { makeResultSet, songItems, memberItems } from "./qaResultSet.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const MEMBER_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member]));
const POINTS_LIST = /(その|この|さっきの|前の)(中|うち|一覧|リスト|\d+曲|[二三四五六七八九]曲|\d+人|[二三四五六七八九]人|曲たち|人たち)|^(そこ|それら)(から|の中で)/;
const formatDate = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${y}年${m}月${d}日`;
};
const EVIDENCE_MV = { label: "MV の台帳（公式 YouTube の MV の公開日）", checkedAt: null, urls: [] };
const EVIDENCE_SONG = { label: "楽曲のデータ（歌唱メンバー）", checkedAt: null, urls: [] };

const idsOf = (set) => (set?.items ?? []).map((item) => item.songId ?? item.id);
const singersOf = (songId) => (SONG_BY_ID.get(songId)?.members ?? []).map((name) => MEMBER_BY_NAME.get(name)?.id).filter(Boolean);

export function answerListOperation(rawText, conversation, { songIdsIn = () => [] } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  // 前の答えが人を2人以上挙げた（一覧を持たない答え：「推しのいる世界を歌ってる6人は？」）ときも、その人たちを一覧として使う
  const answeredMembers = conversation?.lastAnswerMemberIds ?? [];
  const set = conversation?.lastResultSet?.items?.length ? conversation.lastResultSet : answeredMembers.length >= 2 ? { type: "member", label: "前の答えの人", items: answeredMembers.map((id) => ({ id, type: "member", label: MEMBER_BY_ID.get(id)?.name })) } : null;
  if (!set?.items?.length || !POINTS_LIST.test(raw)) return null;
  // 「その3曲」「その2人」の数が、前の答えの一覧の数と違えば、指している一覧が違う（前の答えが絞れていない）ので答えない
  const KANJI_NUMBERS = { 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const counted = /(その|この|さっきの|前の)(\d+|[二三四五六七八九])(曲|人)/.exec(raw);
  if (counted && (Number(counted[2]) || KANJI_NUMBERS[counted[2]]) !== set.items.length) return null;
  // 1. 曲の一覧を MV の公開日で選ぶ
  if (set.type === "song" && /(MV|ミュージックビデオ)(の)?(公開|が公開された|が出た)?(日)?(が|は)?(いちばん|一番|最も)?(早|遅|新しい|古い|先|最近|後)/.test(raw)) {
    const latest = /(遅|新しい|最近|後)/.test(raw.replace(/.*(MV|ミュージックビデオ)/, ""));
    const rows = idsOf(set).map((id) => ({ id, date: mvPublishedAt(id) }));
    const known = rows.filter((row) => row.date);
    if (!known.length) return { status: "notFound", intent: "listMvPick", reason: "noData", text: `前の答えの一覧（${set.label}）の曲には、MV の公開日が登録されていません。`, details: [], evidence: [EVIDENCE_MV] };
    known.sort((a, b) => (latest ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    const top = known.filter((row) => row.date === known[0].date);
    if (top.length !== 1) return null;
    const song = SONG_BY_ID.get(top[0].id);
    const missing = rows.filter((row) => !row.date).map((row) => SONG_BY_ID.get(row.id)?.title).filter(Boolean);
    return {
      status: "answer",
      intent: "listMvPick",
      text: `前の答えの一覧の中で、MV の公開が${latest ? "いちばん新しい" : "いちばん早い"}のは「${song.title}」です（${formatDate(top[0].date)}に MV 公開）。`,
      details: [...known.map((row) => `「${SONG_BY_ID.get(row.id)?.title}」：${formatDate(row.date)}`), missing.length ? `MV の公開日が無い曲：${missing.map((title) => `「${title}」`).join("・")}` : null].filter(Boolean),
      answerSongId: song.id,
      pickedItem: { type: "song", id: song.id, songId: song.id, label: song.title },
      evidence: [EVIDENCE_MV],
      handled: ["mv"],
      contextNote: `前の答えの一覧（${set.label}・${rows.length}曲）を、MV の公開日で比べました。`,
    };
  }
  // 2. 人の一覧を、ある曲の歌唱メンバーかどうかで絞る
  const songIds = songIdsIn();
  if (set.type === "member" && songIds.length === 1 && /(入って|参加して|参加し|歌って|歌っ|いる|いない|いて)/.test(raw)) {
    const singers = new Set(singersOf(songIds[0]));
    if (!singers.size) return null;
    const negative = /(入って|参加して|歌って)(い)?(ない|なかった|ません)|(には|に)(いない|入っていない)|以外/.test(raw);
    const positive = /(にも|でも)?(入って|参加して|参加し|歌って|歌っ)(い)?(る|た|て)/.test(raw);
    if (!negative && !positive) return null;
    const ids = idsOf(set).filter((id) => (negative ? !singers.has(id) : singers.has(id)));
    const title = SONG_BY_ID.get(songIds[0]).title;
    const label = `「${title}」に${negative ? "入っていない" : "も入っている"}`;
    if (!ids.length) return { status: "notFound", intent: "listMemberFilter", reason: "noData", text: `前の答えの一覧（${set.label}）の中に、${label}人はいません。`, details: [], evidence: [EVIDENCE_SONG], handled: negative ? ["negation"] : [] };
    return {
      status: "answer",
      intent: "listMemberFilter",
      text: `${ids.map((id) => MEMBER_BY_ID.get(id)?.name).join("・")}です（前の答えの${set.items.length}人のうち、${label}人）。`,
      details: [],
      answerMemberIds: ids,
      answerMemberId: ids.length === 1 ? ids[0] : null,
      resultSet: ids.length >= 2 ? makeResultSet("member", `${set.label}のうち、${label}人`, memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given") : null,
      evidence: [EVIDENCE_SONG],
      handled: negative ? ["negation"] : [],
      // 絞るのに使った歌唱メンバーは注に書く（答えの本文・詳しくに、答えではない人の名前を並べない）
      contextNote: `前の答えの一覧（${set.label}）を、「${title}」の歌唱メンバー（登録：${[...singers].map((id) => MEMBER_BY_ID.get(id)?.name).join("・")}）で絞りました。`,
    };
  }
  // 3. 曲の一覧の歌唱メンバーを合わせる（ユニット曲など、歌唱メンバーが登録された曲だけのとき）
  if (set.type === "song" && /(メンバー|人)を?(合わせる|合わせた|合計|全部合わせ|足す|足した)(と|ら)?.{0,6}何人/.test(raw)) {
    const songs = idsOf(set);
    if (songs.some((id) => !singersOf(id).length)) return null;
    const ids = [...new Set(songs.flatMap(singersOf))];
    return {
      status: "answer",
      intent: "listSingerUnion",
      text: `${songs.length}曲の歌唱メンバーを合わせると${ids.length}人です：${ids.map((id) => MEMBER_BY_ID.get(id)?.name).join("・")}。`,
      details: songs.map((id) => `「${SONG_BY_ID.get(id)?.title}」：${singersOf(id).map((memberId) => MEMBER_BY_ID.get(memberId)?.name).join("・")}`),
      answerMemberIds: ids,
      resultSet: makeResultSet("member", `${set.label}の歌唱メンバー`, memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given"),
      evidence: [EVIDENCE_SONG],
      contextNote: `前の答えの一覧（${set.label}）の曲の歌唱メンバーを合わせました（同じ人は1人と数えます）。`,
    };
  }
  return null;
}

export { songItems };
