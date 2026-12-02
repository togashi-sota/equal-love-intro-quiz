// 質問AI：答えが、質問の条件を全部使ったかの点検（2026-12-02新設・R16 本人の依頼「条件を落とさない」「誤回答を減らす」）。DOM に触れない。
// 質問に「以外」「初披露」「CM」「何歳になる」などの条件の言葉があるのに、その条件を扱えない答え方で答えたときは、
// 答えを確定せず「その条件を確かめる仕組みが無い」と言う（条件を無視した答えを、正しい答えのように見せない）。
//
// 【しくみ】条件の言葉（SIGNALS）ごとに、その条件を扱える答え方（intent）を決めておく。
//   答え方が扱えない条件が質問に残っていれば、確認できない（partialCondition）にする。
//   答え方の中で条件を使ったときは、答えに handled: ["negation"] のように書けば、扱えたとみなす。
const SIGNALS = [
  { key: "negation", label: "「以外」「じゃない」（除くこと）", pattern: /以外|(じゃ|では)ない(?![かの？?]|$|です|よね|っけ)|を除(いて|く)|抜きで|抜きの/, handledBy: [] },
  { key: "firstPerformance", label: "「初披露」", pattern: /初披露|初めて(歌|披露|やっ)|はじめて(歌|披露|やっ)/, handledBy: ["songPerformances", "firstPerformances", "setlistSongFilter"] },
  { key: "announced", label: "「発表された」", pattern: /発表(され|し|して)|告知(され|し)/, handledBy: ["news", "newsOfWork", "upcomingWork", "calendar", "memberGraduation", "announcedAtLive", "firstWorkAfter"] },
  { key: "otherGroup", label: "≠ME・≒JOY", pattern: /≠ME|≒JOY|ノイミー|ニアジョイ|ノットイコールミー/i, handledBy: ["calendar", "eventByName", "commercialCoStars", "setlist", "setlistSection", "setlistPosition", "groupIntroduction", "groupProducer", "youtube"] },
  { key: "endTime", label: "終わる時間", pattern: /何時に終わ|終演|終わる時間|何時まで(やる|ある)/, handledBy: [] },
  { key: "futureSongs", label: "これから歌う曲", pattern: /何(を)?歌う(の|か|[？?]|$)|歌う曲|何やる(の|[？?])|セトリ予想/, handledBy: [] },
  { key: "commercial", label: "CM", pattern: /CM|コマーシャル/i, handledBy: ["memberCommercials", "recentCommercials", "commercialCoStars", "commercialList", "memberTextSearch", "memberRecordSearch", "resultFilter", "resultPick", "resultCount"] },
  { key: "penlight", label: "ペンライトの色", pattern: /ペンライト|ペンラ/, handledBy: ["penlightFilter", "memberColor"] },
  { key: "ageAtDate", label: "その日の年齢", pattern: /(日|とき|時|当日|初日|までに|公演)(に|には|で)?.{0,8}何歳(になる|になって|だ)|次の誕生日で何歳|今度の誕生日で何歳/, handledBy: ["ageAtDate"] },
  { key: "ageDiff", label: "年齢の差", pattern: /何歳差|何歳離れ|年の差|歳の差|年齢差|いくつ離れ/, handledBy: ["ageGap", "ageCompare", "ageDiff"] },
  { key: "countdown", label: "あと何日", pattern: /あと何日|まで何日|何日後/, handledBy: ["eventCountdown", "showVideo", "countdown", "calendar", "birthdayList", "memberBirthday", "memberAge", "ageAtDate", "anniversaryCount"] },
  { key: "anniversaryCount", label: "何周年", pattern: /何周年/, handledBy: ["anniversaryCount", "calendar"] },
  { key: "birthdayOnDate", label: "その日が誕生日", pattern: /誕生日(の|な|だった)(メンバー|人|子)|が誕生日(の|な)?(メンバー|人|子)?(って|は|いる)/, handledBy: ["birthdayList", "birthdayOnDate", "calendar", "birthMonth"] },
  { key: "themeSong", label: "主題歌・タイアップ", pattern: /主題歌|エンディング曲|オープニング曲|テーマソング|タイアップ/, handledBy: ["animeSongs", "tieUp", "songSummary", "feature", "groupIntroduction"] },
  { key: "pairCenter", label: "2人のダブルセンター", pattern: /(ダブルセンター|Wセンター|2人(が|で)センター|二人(が|で)センター)/, handledBy: ["pairCenter", "centerOfSong", "songFilter", "centersOfSongs", "resultFilter", "resultPick", "resultCount", "songsCenteredBy", "setlist", "setlistPosition", "worksInYear"] },
];

// 【R16】2つ以上の条件（メンバー・曲・何枚目・ライブ）がある質問で、答えにその条件の名前が1つも出てこないもの（条件を落とした答え）
// conditions：[{ kind, label, names: [答えに出てくるはずの名前] }]（qaEngine.js が作る）
export function findUncoveredCondition(conditions, answer, normalize) {
  if (!answer || answer.status !== "answer" || conditions.length < 2 || answer.coversAllMembers) return null;
  if (/^result/.test(answer.intent ?? "")) return null;
  const hay = normalize([answer.text, ...(answer.details ?? []), answer.contextNote ?? "", ...(answer.checks ?? []), ...(answer.candidates ?? []).map((candidate) => candidate.label ?? "")].join("\n"));
  return conditions.find((condition) => !condition.names.some((name) => name && hay.includes(normalize(name)))) ?? null;
}

// 答えが扱えなかった条件（無ければ null）
export function findUnhandledCondition(rawText, answer) {
  if (!answer || answer.status !== "answer") return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const handled = new Set(answer.handled ?? []);
  return SIGNALS.find((signal) => signal.pattern.test(raw) && !signal.handledBy.includes(answer.intent) && !handled.has(signal.key)) ?? null;
}

export const QA_CONDITION_SIGNALS = SIGNALS.map(({ key, label }) => ({ key, label }));
