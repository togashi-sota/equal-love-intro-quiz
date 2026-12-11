// 質問AI R30：外側の層（js/qaEngine.js の answerQuestion）で答えを置きかえたとき、会話の状態も置きかえた答えに合わせる（2026-12-07 v442 qa-r30 新設）。DOM に触れない。
//
// 今までの答え方（中の層）は、答えを作ったときに会話の状態（話題・前の答えの人や曲・一覧・参照のターン）を自分の答えで覚える。
// 外側の層が答えを置きかえたのに状態が古い答えのままだと、次の「それ」「その中で」が置きかえる前の答えを指してしまう。
// ここでは、置きかえた答えの人・曲・一覧を、話題と参照のターン（js/qaRefs.js）に入れ直す。
import { refsFromAnswer, rememberRefTurn } from "./qaRefs.js";
import { QA_SUBJECT_KIND } from "./qaConversation.js";
import { buildAnswerFrame } from "./qaDialog.js";
import { normalizeTerm } from "./qaText.js";
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";

// 【v445 qa】答えが作品（CD）1つに決まれば、それを話題にする（「どっちが先に出た？」→「その表題曲のセンターは？」）
const WORK_BY_ID_R30 = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
function workSubject(answer) {
  const work = answer.subjectWorkId ? WORK_BY_ID_R30.get(answer.subjectWorkId) : null;
  return work ? { kind: QA_SUBJECT_KIND.WORK, ids: [work.workId], name: work.title, term: normalizeTerm(work.title), intent: answer.intent } : null;
}

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));

// 中の層を呼ぶ前の目印（中の層が参照のターンを足したかを、あとで見分けるため）
export function markConversation(conversation) {
  return { firstRef: conversation?.refTurns?.[0] ?? null, turnCount: conversation?.dialog?.turnCount ?? 0 };
}

// answer：置きかえた答え。mark：markConversation の戻り値。subject：{ kind, ids, name } を渡せば話題も変える
export function adoptAnswer(conversation, answer, mark, { question = null, subject = null } = {}) {
  if (!conversation || !answer) return;
  const refs = refsFromAnswer(answer, null);
  const pushed = (conversation.refTurns?.[0] ?? null) !== (mark?.firstRef ?? null);
  if (pushed) conversation.refTurns = conversation.refTurns.slice(1);
  if (answer.status === "answer") rememberRefTurn(conversation, refs, { intent: answer.intent, question });
  conversation.lastIntent = answer.intent ?? null;
  conversation.lastAnswerMemberIds = answer.answerMemberIds ?? (answer.answerMemberId ? [answer.answerMemberId] : []);
  conversation.lastAnswerMemberId = answer.answerMemberId ?? (conversation.lastAnswerMemberIds.length === 1 ? conversation.lastAnswerMemberIds[0] : null);
  conversation.lastAnswerSongId = answer.answerSongId ?? null;
  conversation.lastResultSet = answer.resultSet ?? null;
  conversation.pickedItem = null;
  // 会話の状態の1ターン（js/qaDialog.js）：中の層がこのターンを残していれば、置きかえた答えの形に直す
  const dialog = conversation.dialog;
  if (dialog?.turns?.length && dialog.turnCount > (mark?.turnCount ?? 0)) {
    const turn = dialog.turns[0];
    dialog.turns[0] = { ...turn, status: answer.status, intent: answer.intent, frame: buildAnswerFrame(answer, turn.frame?.asOf ?? null), resultSet: answer.resultSet ?? null, clarifyCandidates: null, answerText: String(answer.text ?? "").slice(0, 400) };
    if (dialog.clarify && dialog.clarify.askedAt === dialog.turnCount) dialog.clarify = null;
  }
  // 話題：答えの人・曲が1つに決まれば、それを今の話題にする（次の「誕生日は？」「センターは？」が置きかえた答えに続くように）
  const member = conversation.lastAnswerMemberIds.length === 1 ? MEMBER_BY_ID.get(conversation.lastAnswerMemberIds[0]) : null;
  const song = !member && answer.answerSongId ? SONG_BY_ID.get(answer.answerSongId) : null;
  const auto = member ? { kind: QA_SUBJECT_KIND.MEMBER, ids: [member.id], name: member.name, term: normalizeTerm(member.name) } : song ? { kind: QA_SUBJECT_KIND.SONG, ids: [song.id], name: song.title, term: normalizeTerm(song.title) } : workSubject(answer);
  if (subject || auto) conversation.subject = subject ? { ...subject, kind: subject.kind ?? QA_SUBJECT_KIND.MEMBER } : auto;
}
