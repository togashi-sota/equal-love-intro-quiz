// 質問AI：答えが、質問の条件を全部使ったかの点検（2026-12-02新設・R16 本人の依頼「条件を落とさない」「誤回答を減らす」）。DOM に触れない。
// 質問に「以外」「初披露」「CM」「何歳になる」などの条件の言葉があるのに、その条件を扱えない答え方で答えたときは、
// 答えを確定せず「その条件を確かめる仕組みが無い」と言う（条件を無視した答えを、正しい答えのように見せない）。
//
// 【しくみ】条件の言葉（SIGNALS）ごとに、その条件を扱える答え方（intent）を決めておく。
//   答え方が扱えない条件が質問に残っていれば、確認できない（partialCondition）にする。
//   答え方の中で条件を使ったときは、答えに handled: ["negation"] のように書けば、扱えたとみなす。
import { MEMBERS as GUARD_MEMBERS } from "./data/members.js";
// 主題歌・タイアップの言葉。「エンディング曲・オープニング曲」は、ライブ・公演の話（「ツアーのオープニング曲」など）でないときだけ。
// 前は後読み /(?<!(コンサート|ライブ|公演|ツアー|周年)[^\s、。]{0,6})(エンディング曲|オープニング曲)/ だったが、後読みは古い iPhone
// （iOS 16.3 以前）の Safari で読み込めず、アプリが起動しなくなるため、同じことを「前の文字を確かめる」形で書いた（2026-12-03。.test() だけに使う）
export const THEME_SONG_PATTERN = {
  test(raw) {
    const text = String(raw);
    if (/主題歌|テーマソング|タイアップ/.test(text)) return true;
    const songWord = /エンディング曲|オープニング曲/g;
    for (let match = songWord.exec(text); match; match = songWord.exec(text)) {
      if (!/(コンサート|ライブ|公演|ツアー|周年)[^\s、。]{0,6}$/.test(text.slice(0, match.index))) return true;
    }
    return false;
  },
};

const SIGNALS = [
  { key: "negation", label: "「以外」「じゃない」（除くこと）", pattern: /以外|(じゃ|では)ない(?![かの？?]|$|です|よね|っけ)|を除(いて|く)|抜きで|抜きの/, handledBy: [] },
  { key: "firstPerformance", label: "「初披露」", pattern: /初披露|初めて(歌|披露|やっ)|はじめて(歌|披露|やっ)/, handledBy: ["songPerformances", "firstPerformances", "setlistSongFilter"] },
  { key: "announced", label: "「発表された」", pattern: /発表(され|し|して)|告知(され|し)/, handledBy: ["news", "newsOfWork", "upcomingWork", "calendar", "memberGraduation", "announcedAtLive", "firstWorkAfter"] },
  { key: "otherGroup", label: "≠ME・≒JOY", pattern: /≠ME|≒JOY|ノイミー|ニアジョイ|ノットイコールミー/i, handledBy: ["calendar", "eventByName", "commercialCoStars", "setlist", "setlistSection", "setlistPosition", "groupIntroduction", "groupProducer", "youtube"] },
  { key: "endTime", label: "終わる時間", pattern: /何時に終わ|終演|終わる時間|何時まで(やる|ある)/, handledBy: [] },
  // 【R18】「2人だけで歌う曲」「ソロで歌う曲」は、歌う人数の言い方（これからの予定ではない）
  { key: "futureSongs", label: "これから歌う曲", pattern: /何(を)?歌う(の|か|[？?]|$)|(^|[^で人]|[^人ロけり員な]で)歌う曲|何やる(の|[？?])|セトリ予想/, handledBy: [] },
  { key: "commercial", label: "CM", pattern: /CM|コマーシャル/, handledBy: ["memberCommercials", "recentCommercials", "commercialCoStars", "commercialList", "memberTextSearch", "memberRecordSearch", "resultFilter", "resultPick", "resultCount"] },
  { key: "penlight", label: "ペンライトの色", pattern: /ペンライト|ペンラ/, handledBy: ["penlightFilter", "memberColor", "memberPenlight"] },
  { key: "ageAtDate", label: "その日の年齢", pattern: /(日|とき|時|当日|初日|までに|公演)(に|には|で)?.{0,8}何歳(になる|になって|だ)|次の誕生日で何歳|今度の誕生日で何歳/, handledBy: ["ageAtDate"] },
  { key: "ageDiff", label: "年齢の差", pattern: /何歳差|何歳離れ|年の差|歳の差|年齢差|いくつ離れ/, handledBy: ["ageGap", "ageCompare", "ageDiff"] },
  { key: "countdown", label: "あと何日", pattern: /あと何日|まで何日|何日後/, handledBy: ["eventCountdown", "showVideo", "countdown", "calendar", "birthdayList", "memberBirthday", "memberAge", "ageAtDate", "anniversaryCount", "mvPublished"] },
  { key: "anniversaryCount", label: "何周年", pattern: /何周年/, handledBy: ["anniversaryCount", "calendar", "showList", "anniversaryLive"] },
  { key: "birthdayOnDate", label: "その日が誕生日", pattern: /誕生日(の|な|だった)(メンバー|人|子)|が誕生日(の|な)?(メンバー|人|子)?(って|は|いる)/, handledBy: ["birthdayList", "birthdayOnDate", "calendar", "birthMonth"] },
  { key: "themeSong", label: "主題歌・タイアップ", pattern: THEME_SONG_PATTERN, handledBy: ["animeSongs", "tieUp", "songSummary", "feature", "groupIntroduction", "workTheme"] },
  { key: "ageRange", label: "年代（20代など）", pattern: /\d0代|十代|二十代|三十代/, handledBy: ["ageRange"] },
  { key: "joinAge", label: "加入したときの年齢", pattern: /加入(した)?(とき|時)|入った(とき|時)/, handledBy: ["ageAtDate", "memberJoinDate", "memberJoinReason", "memberPreDebut"] },
  { key: "sameAge", label: "同い年", pattern: /同い年|同じ年(齢)?の(メンバー|人|子)|同学年|タメ(の|は)/, handledBy: ["sameAge"] },
  { key: "reason", label: "理由（なぜ）", pattern: /なんで(?!す|しょ)|なぜ|どうして|理由は|理由って|わけは/, handledBy: ["memberJoinReason", "groupNameOrigin", "memberPreDebut", "speculation"] },
  { key: "mvShooting", label: "MVの撮影・監督", pattern: /撮影(場所|地)|どこで撮|ロケ地|MV(の)?監督|監督(は|って)誰/, handledBy: ["mvPlace", "mvStaff"] },
  { key: "meaning", label: "意味・由来", pattern: /(なんの|何の)(数字|意味)|どういう意味|意味は|意味って|由来/, handledBy: ["groupNameOrigin", "memberNickname", "member_nicknames", "nickname"] },
  { key: "lyrics", label: "歌詞の本文", pattern: /歌詞(を|の)?(全部|ぜんぶ|書いて|教えて|見せて|載せて)|歌詞全文/, handledBy: [] },
  { key: "pairCenter", label: "2人のダブルセンター", pattern: /(ダブルセンター|Wセンター|2人(が|で)センター|二人(が|で)センター|(ペア|コンビ)(で|の)センター)(?!(の(曲)?)?(も|を)?(含|入れ|込み))/, handledBy: ["pairCenter", "centerOfSong", "songFilter", "centersOfSongs", "resultFilter", "resultPick", "resultCount", "songsCenteredBy", "setlist", "setlistPosition", "worksInYear"] },
];

// 【R16】2つ以上の条件（メンバー・曲・何枚目・ライブ）がある質問で、答えにその条件の名前が1つも出てこないもの（条件を落とした答え）
// conditions：[{ kind, label, names: [答えに出てくるはずの名前] }]（qaEngine.js が作る）
export function findUncoveredCondition(conditions, answer, normalize) {
  if (!answer || answer.status !== "answer" || conditions.length < 2 || answer.coversAllMembers) return null;
  if (/^result/.test(answer.intent ?? "")) return null;
  // 【R24】coverage：画面には出さないが、答えを作るときに見た記録（曲順の全体など）。条件の名前が答えの元にあるかを確かめるのに使う
  const hay = normalize([answer.text, ...(answer.details ?? []), ...(answer.coverage ?? []), answer.contextNote ?? "", ...(answer.checks ?? []), ...(answer.candidates ?? []).map((candidate) => candidate.label ?? "")].join("\n"));
  return conditions.find((condition) => !condition.names.some((name) => name && hay.includes(normalize(name)))) ?? null;
}

// 答えが扱えなかった条件（無ければ null）
export function findUnhandledCondition(rawText, answer) {
  if (!answer || answer.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const handled = new Set(answer.handled ?? []);
  return SIGNALS.find((signal) => signal.pattern.test(raw) && !signal.handledBy.includes(answer.intent) && !handled.has(signal.key)) ?? null;
}

// 【R16】聞いた形の答え（「何型？」→「○型」、「何万枚？」→「○枚」、「何センチ違う？」→「○cm の差」）が答えに無ければ、別のことを答えている
const MEMBER_NAMES = GUARD_MEMBERS.map((member) => member.name);
const ANSWER_TYPES = [
  { key: "bloodType", label: "血液型", ask: /何型|血液型/, has: /(AB|A|B|O)型/ },
  { key: "copies", label: "枚数", ask: /何万枚|何枚売れ|売上枚数|売り上げ枚数|何枚(くらい|ぐらい)?売/, has: /[\d,]+枚|万枚/ },
  { key: "heightGap", label: "身長の差", ask: /(何センチ|何cm|身長).*(違う|差|離れ)|差.{0,6}(何センチ|何cm)/, has: /差|違|ちがい|離れ|(cm|センチ)(高|低)/ },
  // 【R26】「本数で言うといくつ」「件数はいくつ」は年齢ではない。「何人かいた」は人数を聞いていない
  { key: "age", label: "年齢", ask: /何歳|^(?!.*(身長|背|何センチ|cm|本数|件数|回数|枚数|曲数|個数|人数|数で|数は|数って)).*いくつ(になる|だった|なの|\?|？|$)/, has: /\d+歳/ },
  { key: "count", label: "人数", ask: /何人(?!組|か)/, has: /\d+人|\d万(\d千)?人/ },
  { key: "songCount", label: "曲数", ask: /何曲/, has: /\d+曲/ },
  { key: "anniversary", label: "何周年", ask: /何周年/, has: /\d+周年/ },
  { key: "weekday", label: "曜日", ask: /何曜/, has: /[月火水木金土日]曜|[（(][月火水木金土日][）)]/ },
  // 【R17】順位・公演の数・メンバーカラー・発売日の形
  { key: "rank", label: "順位", ask: /何位|最高位|順位は/, has: /\d+位/ },
  { key: "showCount", label: "公演の数", ask: /何公演/, has: /\d+公演/ },
  { key: "memberColor", label: "メンバーカラー", ask: /メンバーカラー|メンカラ/, has: /カラー|色/ },
  { key: "height", label: "身長", ask: /身長(は|って|が)?(何|いくつ|どれ|[？?]|$)|何センチ|何cm/, has: /\d+(\.\d)?\s*cm|センチ/ },
  { key: "birthplace", label: "出身", ask: /出身(地)?(は|って|どこ)|どこ出身|何県|どこの生まれ|どこ生まれ|生まれた(所|ところ|場所)/, has: /[都道府県]|出身/ },
  // 【R21】「曲はいくつ？」「何回」の数（年齢の「いくつ」とは分ける）
  { key: "countIkutsu", label: "数", ask: /(曲|回|件|作品|公演|枚|本|個|人)(は|が|って|の数は)?いくつ|数(で言うと|でいうと|は|って)いくつ/, has: /\d+(曲|回|件|作|公演|枚|本|個|人|つ)/ },
  // 【R26】「野球場のマウンドで始球式を投げたメンバーは誰」は球場を聞いていない（球場を聞く言い方だけ）
  { key: "place", label: "球場", ask: /(どこの|どの|何という|なんて|何の)球場|球場(は|って|を|名|の名前)|球場(どこ|[？?]|$)/, has: /球場|スタジアム|ドーム|フィールド|パーク/ },
  { key: "since", label: "始まった日", ask: /いつ始まった|いつから(始ま|やって|務め)|開始日/, has: /\d{4}年|\d+月\d+日|〜/ },
  // 【R26】「〜になったのはいつから？」「いつ？」：日付・年の無い答え（人・曲の名前だけ）は、聞かれた「いつ」に答えていない
  { key: "when", label: "いつ", ask: /(のは|って|は)?いつ(から|まで|頃|ごろ)?(\?|？|$|なの|だっけ|だった|ですか|でしょう)/, has: /\d{4}年|\d{1,2}月\d{1,2}日|\d{1,2}月|\d{4}-\d{2}|毎年|毎週|毎月|曜日|〜|まだ|予定|未定|ありません|いません/ },
  { key: "days", label: "日数", ask: /何日(たった|経った|経過|目)|あと何日|まで(あと)?何日|から(今日で|今日まで)?何日|何日後|何日前/, has: /(あと|で|から|まで)\s*[\d,]+日|[\d,]+日(たち|経ち|経過|後|前|間|目|です)(?!（)/ },
  { key: "workCount", label: "作品の数", ask: /何作/, has: /\d+作|\d+件/ },
  { key: "singer", label: "歌った人", ask: /誰が歌|歌ってる(の)?(は|って)?誰|歌唱(メンバー)?(は|って)?誰|誰が歌唱/, has: /歌唱|歌って|ソロ|センター/ },
];
export function findAnswerTypeMismatch(rawText, answer) {
  if (!answer || answer.status !== "answer" || /^result/.test(answer.intent ?? "")) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const text = [answer.text, ...(answer.details ?? [])].join("\n");
  // 【R17】一番少ない（低い）を聞いたのに一番多い（高い）を答えた、またはその逆
  if (/(一番|いちばん|最も)(少な|低)|最少|最低/.test(raw) && /(いちばん|一番|最も)(多い|高い)/.test(answer.text) && !/(いちばん|一番|最も)(少な|低)/.test(answer.text)) return { key: "direction", label: "一番少ない（低い）もの" };
  if (/(一番|いちばん|最も)(多|高)|最多|最高(?!位)/.test(raw) && /(いちばん|一番|最も)(少な|低)/.test(answer.text) && !/(いちばん|一番|最も)(多|高)/.test(answer.text)) return { key: "direction", label: "一番多い（高い）もの" };
  // 【R17】人（メンバー）を聞いたのに、曲・CD の一覧で答えた
  // 【R17】「誰？」と聞いたのに、人の名前の無い答え（「〜で、表題曲のセンターをしたのは誰？」に売上だけを答えた）
  // メンバーを聞いている形（「〜したのは誰？」「メンバーは誰？」）だけ。作詞・プロデューサー・共演者・ほかのグループの人は対象外
  if (/(したのは|しているのは|してるのは|務めたのは|担当したのは|なのは|のは)(誰|だれ)|(メンバー|人|子)は(誰|だれ)/.test(raw) && !/作詞|作曲|編曲|振付|振り付け|プロデュー|共演|≠ME|≒JOY|ノイミー|ニアジョイ|監督|撮影した|撮った/.test(raw) && !MEMBER_NAMES.some((name) => text.includes(name)) && !/いません|登録されていません|ありません|グループ|＝LOVE（|全員/.test(text)) return { key: "who", label: "人（誰）" };
  if (/(メンバー|人|子)(は|って|を教えて|いる)?[？?]?$|誰[？?]?$/.test(raw) && ["song", "work"].includes(answer.resultSet?.type) && !(answer.answerMemberIds ?? []).length && !MEMBER_NAMES.some((name) => text.includes(name))) return { key: "who", label: "人（メンバー）" };
  return ANSWER_TYPES.find((type) => type.ask.test(raw) && !type.has.test(text)) ?? null;
}

// 【R27】メンバーの性質を聞く言葉（「センターの人の〜」「歌っている人の〜」の続きに使う。メンバーの紹介で答えられる項目）
export const MEMBER_ATTRIBUTE_WORDS = /誕生日|生年月日|生まれ|出身|地元|血液型|身長|背の高さ|星座|メンバーカラー|カラー|年齢|何歳|愛称|あだ名|ニックネーム|趣味|特技|事務所|所属|何県|どこの県|都道府県|卒業(した|日|は|って)|加入(した|日|は|って)/;

// 【R16】決まった答え方（一覧・紹介・数）で答えたのに、質問にほかの条件・聞きたいことが残っている（「同い年のメンバーって誰？」に全員の一覧）
const BROAD_INTENT_RULES = {
  // メンバーの一覧：「メンバー」「誰」「何人」「教えて」以外の聞きたいことがあれば、一覧で答えない
  memberList: { allowed: /見せて|みせて|見たい|今の|現在の|現役の|イコラブ|いこらぶ|＝LOVE|=LOVE|イコールラブ|メンバー|全員|みんな|一覧|リスト|人数|何人|誰|だれ|教えて|おしえて|知りたい|名前|って|は|の|が|を|と|も|？|\?|！|!|w|〜|ー|いる|います|ですか|なの|だっけ|ってる|なんて|何人いる|全部|ぜんぶ|グループ|今|いま|\s/g },
  // 何作：「何枚目」（何番目）は数ではない
  workCount: { forbidden: /何枚目|何番目|何作目/ },
  // 紹介：「何型」「いつ」など、決まったことを聞いているのに紹介で答えない
  memberProfile: { forbidden: /何型|何歳|何センチ|いつ|どこ|何色|いくつ|何年|何月/ },
  // 曲の紹介：「誰が歌ってる」「オリコン」「歌詞」「監督」など、紹介に無いことを聞いている
  songSummary: { forbidden: /誰が|だれが|オリコン|ビルボード|Billboard|売上|枚数|歌詞|監督|作詞|作曲|振付|振り付け|何万|ランキング|順位|再生回数/ },
  // 【R26】曲の条件の一覧：「（人）のソロ曲は誰が作曲したの？」のように、曲の作り手を聞いているときは、曲の一覧だけで答えない
  songConditions: { forbidden: /作詞|作曲|編曲|振付|振り付け|歌詞|作った人|書いた人/ },
  // 【R26】曲のセンター：「センターの子が〜したのはいつ」「センターの人の出身」のように、センターの人についてさらに聞いているときは、センターだけで答えない
  // 【R27】「その曲のセンターの誕生日は？」「Wセンター2人、それぞれどこの県出身？」：センターのあとにメンバーの性質（誕生日・出身…）を聞いている
  centerOfSong: { forbidden: new RegExp(`センター(を務めた|だった|に立った|の)?(子|人|メンバー|方)(が|の|は|って)[^？?]{3,}|センター(?!と)[^？?と]{0,12}?(${MEMBER_ATTRIBUTE_WORDS.source})`) },
  // プロデューサー：「ほかのグループ」は答えに無い
  groupProducer: { forbidden: /他のグループ|ほかのグループ|他にプロデュース|ほかにプロデュース/ },
};
export function findBroadIntentLeftover(rawText, answer) {
  if (!answer || answer.status !== "answer") return null;
  const rule = BROAD_INTENT_RULES[answer.intent];
  if (!rule) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  if (rule.forbidden) return rule.forbidden.test(raw) ? { key: "leftover", label: rule.forbidden.exec(raw)[0] } : null;
  const rest = raw.replace(rule.allowed, "");
  return rest.length >= 2 ? { key: "leftover", label: rest.slice(0, 12) } : null;
}

export const QA_CONDITION_SIGNALS = SIGNALS.map(({ key, label }) => ({ key, label }));
