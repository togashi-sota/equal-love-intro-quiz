// 質問AI：会話の続き（2026-12-02新設・R14 本人の依頼）。DOM に触れない。
// 「野口衣織はどんな人？」→「誕生日は？」→「センター曲は？」、「東京ドームいつ？」→「その前にライブある？」、
// 「野口衣織の誕生日は？」→「じゃあ佐々木舞香は？」のように、前の質問の「話題」を引き継いで答える。
//
// 【プライバシー】会話は、この画面を開いている間だけ端末のメモリーに置く（保存しない・外に送らない・アプリを閉じると消える）。
//   覚えるのは「今の話題（メンバー・曲・作品・予定の名前と日付）」と「直前の質問の文」だけ。ユーザーの情報とは結び付けない。
//
// 【しくみ】質問を次の4つのどれかとして扱う（当たらなければ、ふつうの質問として答える＝引き継がない）
//   1. 予定の前後（「その前にライブある？」）… 前の答えの予定の日付を基準に、カレンダーをその期間で探す
//   2. 話題の入れ替え（「じゃあ佐々木舞香は？」）… 前の質問の文の、話題の名前だけを入れ替えて聞き直す
//   3. 話題の引き継ぎ（「誕生日は？」「それって何枚目？」）… 話題の名前を前に付けて聞き直す（話題に合う聞き方の言葉があるときだけ）
//   4. 話題の更新 … 答えたあと、その質問の話題（メンバー1人・曲1つ・作品・予定）を覚える
// 引き継いだときは、答えに「前の質問の続きとして答えた」ことを必ず書く（取り違えに気づけるように）。

const LEAD_WORDS = /^(じゃあ|じゃ|では|なら|それなら|それじゃ|それじゃあ|あと|あとは|ちなみに|ほかに|他に|それで|で、|ねえ|ねぇ|そういえば|そう言えば)[、,\s]*/;
// 【R23】「さっきの子は」「さっきの人の」も話題の人を指す（話題を切り替えたあとは、切り替える前の人に戻る）
const DEMONSTRATIVE_LEAD = /^(それって|それは|それの|その曲の|その曲って|その曲は|その人の|その人って|その人は|この人の|この人って|その子の|その子って|彼女の|さっきの子の|さっきの子って|さっきの子は|さっきの人の|さっきの人って|さっきの人は|その|それ|この曲の|この曲って)/;
const TRAILING_WORDS = /(について|の場合は|の場合|のほうは|の方は|はどう|はどうなの|はどうですか|だと|なら|は|って|も|はね)$/;
const ANCHOR_BEFORE = /その前|それより前|それまで|それの前|前に何|手前/;
const ANCHOR_AFTER = /その後|そのあと|それ以降|それより後|それより先|終わった後|終わったあと|そのつぎ|その次/;

export const QA_SUBJECT_KIND = Object.freeze({ MEMBER: "member", SONG: "song", WORK: "work", EVENT: "event" });

// 会話を作る（画面が1つ持つ。アプリを開き直すと新しくなる）
export function createQaConversation() {
  // 【R16】lastResultSet：前の答えの一覧（js/qaResultSet.js）／selectedLiveId：一覧から選んだライブ／lastAnswerSongId：前の答えに出た曲
  // selectedVenueTerms：一覧を会場の言葉で絞って選んだときの言葉（ツアーの中の公演を選ぶ）／lastSetlistItem：前の答えの曲順の行（「それ誰が歌ったの？」）
  // 【R17】refTurns：答えを作ったときの参照（データの id）を新しい順に6ターン分（js/qaRefs.js）
  return { refTurns: [], subject: null, lastQuestion: null, lastIntent: null, lastRange: null, lastPerfId: null, lastAnswerMemberId: null, lastAnswerMemberIds: [], lastResultSet: null, selectedLiveId: null, selectedVenueTerms: [], lastAnswerSongId: null, lastSetlistItem: null, turns: 0 };
}

export function resetQaConversation(conversation) {
  if (!conversation) return;
  // 【R18】conversation.dialog（会話の状態・確かめた候補）は、話題を消しても残す（js/qaDialog.js が自分で古いものを消す）
  conversation.subject = null;
  conversation.lastQuestion = null;
  conversation.lastIntent = null;
  conversation.lastRange = null;
  conversation.lastPerfId = null;
  conversation.recentPerfId = null;
  conversation.lastAnswerMemberId = null;
  conversation.lastAnswerMemberIds = [];
  conversation.lastResultSet = null;
  conversation.selectedLiveId = null;
  conversation.selectedVenueTerms = [];
  conversation.lastAnswerSongId = null;
  conversation.lastSetlistItem = null;
  conversation.turns = 0;
}

// 質問の頭の「じゃあ」「それって」などを取る
export function stripFollowUpLead(rawText) {
  let text = String(rawText ?? "").normalize("NFKC").trim();
  text = text.replace(LEAD_WORDS, "");
  text = text.replace(DEMONSTRATIVE_LEAD, "");
  return text.trim();
}

// 「じゃあ佐々木舞香は？」→「佐々木舞香」（話題の名前だけの質問の、名前の部分）
export function bareSubjectText(rawText) {
  let text = String(rawText ?? "").normalize("NFKC").trim();
  text = text.replace(LEAD_WORDS, "").replace(/[？?！!。、,\s]+$/g, "");
  let previous = null;
  while (previous !== text) {
    previous = text;
    text = text.replace(TRAILING_WORDS, "").trim();
  }
  return text;
}

export function anchorDirection(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  if (ANCHOR_BEFORE.test(text)) return "before";
  if (ANCHOR_AFTER.test(text) && !/次のシングル|次の曲|次の作品/.test(text)) return "after";
  return null;
}

// 話題を覚える（答えたあと）。subject：{ kind, ids, name, term（正規化した名前。入れ替えに使う）, date? }。undefined なら今の話題のまま
// answerInfo：{ intent, answered（答えた・データに無いと言った）, range（期間の答えの期間）, perfId（セトリの公演）}
// 「いちばん新しいのは？」「その後は？」「アンコールは？」のために、直前の答えの型・期間・公演も覚える（答えたときだけ）
export function rememberQaTurn(conversation, effectiveQuestion, subject, answerInfo = {}) {
  if (!conversation) return;
  conversation.turns += 1;
  if (subject) conversation.subject = subject;
  if (subject || answerInfo.answered) {
    conversation.lastQuestion = effectiveQuestion;
    conversation.lastIntent = answerInfo.intent ?? null;
    conversation.lastRange = answerInfo.range ?? null;
    conversation.lastPerfId = answerInfo.perfId ?? null;
    // 【R23】最後に選んだ公演（曲・人の答えが続いても残す。「同じ公演で」「その公演の」で戻るため）
    if (answerInfo.perfId) conversation.recentPerfId = answerInfo.perfId;
    conversation.lastAnswerMemberId = answerInfo.answerMemberId ?? null;
    conversation.lastAnswerMemberIds = answerInfo.answerMemberIds ?? (answerInfo.answerMemberId ? [answerInfo.answerMemberId] : []);
    conversation.lastAnswerSongId = answerInfo.answerSongId ?? null;
    // 一覧は、新しい答えの一覧に置きかえる（一覧の無い答えのときは消す。古い一覧を「その中で」に使わない）
    conversation.lastResultSet = answerInfo.resultSet ?? null;
    // 選んだライブは、そのライブの公演（2日目など）を答えている間は残す
    if (answerInfo.selectedLiveId !== undefined) {
      if (answerInfo.selectedLiveId !== conversation.selectedLiveId) conversation.selectedVenueTerms = [];
      conversation.selectedLiveId = answerInfo.selectedLiveId;
    } else if (!answerInfo.perfId) {
      conversation.selectedLiveId = null;
      conversation.selectedVenueTerms = [];
    }
    if (answerInfo.venueTerms) conversation.selectedVenueTerms = answerInfo.venueTerms;
    conversation.lastSetlistItem = answerInfo.setlistItem ?? null;
    conversation.pickedItem = answerInfo.pickedItem ?? null;
  }
}
