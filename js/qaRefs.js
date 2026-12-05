// 質問AI：会話の参照の層（2026-12-02新設・R17 本人の依頼「前の回答文の文字列を再解析するのではなく、回答を作ったときの構造化データを引き継ぐ」）。DOM に触れない。
//
// 【しくみ】
//  1. 答えを作ったら、その答えに出てきたもの（メンバー・曲・CD・ライブ・CM・舞台・声優の作品・個人活動（ラジオなど）・音楽番組の出演）を、
//     データの id で「参照」として記録する（refsFromAnswer）。答えの文は読み直さない。
//     primary＝答えそのもの（答えの人・答えの一覧の項目など）、topic＝質問に出てきたもの（質問の名前）。
//  2. 次の質問の「その2人」「その子」「その曲」「そのCM」「その番組」や、名前の無い「何の役？」「何曜日？」「何時から？」を、
//     記録した参照の種類から探して決める（resolveRefFollowUp）。
//  3. 1つに決まらない（2人いるのに「その子」）ときは、勝手に選ばず確かめる（候補を出す）。
//     「2人のうち卒業してるのは？」のように選ぶ言葉があれば、その言葉で選ぶ。
// 【プライバシー】参照はこの画面のメモリーだけに置く（保存しない・外に送らない）。覚えるのは id と質問の文だけ。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { COMMERCIALS } from "./data/commercials.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { ANNIVERSARY_EVENTS } from "./data/anniversaryHistory.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";
import { liveShowByKey, liveShowOfPerformance, LIVE_SHOWS } from "./qaLiveShows.js";
import { splitAfterMaru } from "./qaText.js"; // 「。」で文に分ける（後読みを使わない・古い iPhone 対応）
// その日に公演があったライブ（曲順の記録の日・会場の日）
function showOfDate(date) {
  if (!date) return null;
  const hits = LIVE_SHOWS.filter((show) => show.perfs.some((perf) => perf.date === date) || show.venues.some((venue) => venue.date === date) || show.unverified.some((entry) => entry.date === date));
  return hits.length === 1 ? hits[0] : null;
}

export const REF_TYPE = Object.freeze({
  MEMBER: "member", SONG: "song", WORK: "work", LIVE: "live", PERFORMANCE: "performance",
  COMMERCIAL: "commercial", STAGE: "stage", VOICE: "voice", ACTIVITY: "activity", TV: "tv", EVENT: "event", VIDEO: "video", ANIME: "anime", DATE: "date",
});
const MAX_TURNS = 6;
const MAX_LIST = 300;

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
const COMMERCIAL_BY_ID = new Map(COMMERCIALS.map((cm) => [cm.id, cm]));
const STAGE_BY_ID = new Map(STAGE_PRODUCTIONS.map((work) => [work.id, work]));
const VOICE_BY_ID = new Map(VOICE_APPEARANCES.map((work) => [work.id, work]));
const ACTIVITY_BY_ID = new Map([...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES].map((activity) => [activity.id, activity]));
const TV_BY_ID = new Map(TV_APPEARANCES.map((row) => [`${row.date}|${row.program}`, row]));
const ANIME_BY_ID = new Map((GROUP_INFO.animeSongs ?? []).map((entry) => [entry.id, entry]));
const PERF_BY_ID = new Map(SETLIST_PERFORMANCES.map((perf) => [perf.id, perf]));
const nameOf = (id) => MEMBER_BY_ID.get(id)?.name ?? null;
const normalizeTermLocal = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　「」『』・]/g, "").toLowerCase();
const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : m ? `${y}年${m}月` : y ? `${y}年` : "";
};
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const source = (label) => ({ label, checkedAt: null, urls: [] });

// ---- 1. 答えから参照を集める（答えを作ったときの値。文は読まない） ----

// 一覧の項目の種類 → 参照の種類（舞台・声優の作品は一覧では「activity」の項目）
function refTypeOfItem(item) {
  if (item.type === "activity") return STAGE_BY_ID.has(item.id) ? REF_TYPE.STAGE : VOICE_BY_ID.has(item.id) ? REF_TYPE.VOICE : REF_TYPE.ACTIVITY;
  return item.type;
}

export function refsFromAnswer(answer, parsed, { whoAsked = false } = {}) {
  const primary = [];
  const add = (type, id, data = null) => {
    if (!type || !id || primary.length >= MAX_LIST) return;
    if (!primary.some((ref) => ref.type === type && ref.id === id)) primary.push(data ? { type, id, data } : { type, id });
  };
  // 答えが自分で書いた参照（いちばん確か）
  (answer?.refs ?? []).forEach((ref) => add(ref.type, ref.id, ref.data ?? null));
  (answer?.answerMemberIds ?? []).forEach((id) => add(REF_TYPE.MEMBER, id));
  add(REF_TYPE.MEMBER, answer?.answerMemberId);
  add(REF_TYPE.MEMBER, answer?.pickedMemberId);
  // 一覧から1つ選んだ答えは、選んだ項目が答え（一覧のほかの項目は答えではない）
  if (answer?.pickedItem) add(refTypeOfItem(answer.pickedItem), answer.pickedItem.id);
  else (answer?.resultSet?.items ?? []).forEach((item) => add(refTypeOfItem(item), item.id, item.type === "event" ? { date: item.date, title: item.label, memberIds: item.memberIds ?? [], category: item.category ?? null } : null));
  add(REF_TYPE.SONG, answer?.answerSongId);
  add(REF_TYPE.WORK, answer?.subjectWorkId);
  add(REF_TYPE.LIVE, answer?.selectedLiveId);
  add(REF_TYPE.PERFORMANCE, answer?.subjectPerfId);
  if (answer?.intent === "memberBirthday" && (parsed?.memberIds ?? []).length === 1) add(REF_TYPE.DATE, MEMBER_BY_ID.get(parsed.memberIds[0])?.birthday);
  if (answer?.status === "answer" && !primary.some((ref) => ref.type === REF_TYPE.MEMBER) && !(parsed?.memberIds ?? []).length) {
    const named = MEMBERS.filter((member) => String(answer.text ?? "").includes(member.name));
    if (whoAsked || (named.length >= 1 && named.length <= 3)) named.forEach((member) => add(REF_TYPE.MEMBER, member.id));
  }
  const topic = [
    ...(parsed?.memberIds ?? []).map((id) => ({ type: REF_TYPE.MEMBER, id })),
    ...(parsed?.songIds ?? []).map((id) => ({ type: REF_TYPE.SONG, id })),
    ...(parsed?.workIds ?? []).map((id) => ({ type: REF_TYPE.WORK, id })),
  ];
  return { primary, topic };
}

// 答えたあとに覚える（新しい順・最大6ターン）。答えられなかった質問は覚えない（前の参照を残して、言い直しに使えるように）
export function rememberRefTurn(conversation, refs, info = {}) {
  if (!conversation) return;
  conversation.refTurns = [{ ...refs, intent: info.intent ?? null, question: info.question ?? null }, ...(conversation.refTurns ?? [])].slice(0, MAX_TURNS);
}

// その種類の参照を、新しいターンから探す（答え→質問の名前の順）。見つかったターンの id だけを返す（古いターンと混ぜない）
function latestRefs(turns, types, { primaryOnly = false } = {}) {
  for (const turn of turns) {
    const hits = turn.primary.filter((ref) => types.includes(ref.type));
    if (hits.length) return { refs: hits, turn, from: "answer" };
    if (primaryOnly) continue;
    const topicHits = turn.topic.filter((ref) => types.includes(ref.type));
    if (topicHits.length) return { refs: topicHits, turn, from: "question" };
  }
  return null;
}

// ---- 2. 参照の言葉と、聞いていること ----

// 「その人気曲」の「その人」には当てない
const ANAPHORS = [
  { type: "member", number: "choice", re: /(その|この|あの)?(2|二|3|三|4|四|\d+)人の(うち|中で|なか)(で)?|(その|この)(中|うち)の(どっち|どちら|誰|だれ)|(どっち|どちら)(が|の方|のほう)|(その|この)(うち|中で)(?=.{0,4}(年上|年下|卒業|今も|現役|背が|背の))/ },
  { type: "member", number: "plural", re: /(その|この|あの)(2|二|3|三|4|四|\d+)人(?!の(うち|中))|^(2|二|3|三)人(の|って|は)(?!うち|中)|(2|二|3|三)人とも|その(人|子)たち|彼女たち|彼女ら|それぞれ(の)?(誕生日|出身|年齢|身長|血液型|メンバーカラー)|その(メンバー|人|子)(全員|みんな)/ },
  { type: "member", number: "singular", re: /その(子|人(?!気)|方(?!法|向|面)|メンバー)|この(子|人(?!気))|彼女(?!たち|ら)|あの子|そっち|そちら/ },
  { type: "song", re: /その曲|この曲|その歌(?!詞)|さっきの曲|今の曲|その楽曲/ },
  { type: "work", re: /その(シングル|CD|アルバム|円盤)|この(シングル|CD|アルバム)|同じ(シングル|CD|アルバム)/ },
  { type: "live", re: /そこ(で|の|って|では)|その(ライブ|公演|ツアー|コンサート|卒コン|卒業コンサート|ステージ)|あのライブ|その([12一二]日目|初日|最終日|DAY\s*[12])|その(2|二)日間/i },
  { type: "commercial", re: /その(CM|コマーシャル|広告)|このCM/i },
  { type: "program", re: /その(番組|ラジオ|テレビ|配信)|この(番組|ラジオ)/ },
  { type: "media", re: /その(アニメ|ゲーム|舞台|ミュージカル|ドラマ|映画|作品|朗読劇)/ },
  { type: "date", re: /その日|当日|その(とき|時)(に|って|は)?(ほか|他)|同じ日|その回/ },
  { type: "it", re: /^(それ|これ|あれ)(って|は|の|も|、)|^(それ|これ)[？?]?$/ },
];
const ANAPHOR_TYPES = {
  commercial: [REF_TYPE.COMMERCIAL],
  program: [REF_TYPE.ACTIVITY, REF_TYPE.TV],
  media: [REF_TYPE.STAGE, REF_TYPE.VOICE, REF_TYPE.ACTIVITY],
};

// 聞いていること（属性）と、それを持つ参照の種類
const ATTRIBUTES = [
  // 【R18】CM で共演したキャラクター・人（「役」より先に見る：「共演したキャラクター」は役名ではない）
  { key: "cmCoStar", re: /共演(した|してる|している)?(キャラ|俳優|タレント|芸人|人)/, types: [REF_TYPE.COMMERCIAL] },
  { key: "role", re: /役名|何の役|なんの役|何役|どんな役|誰の役|役は|役って|役を|キャラ(クター)?(名|は|って)/, types: [REF_TYPE.VOICE, REF_TYPE.STAGE, REF_TYPE.ACTIVITY, REF_TYPE.ANIME] },
  { key: "weekday", re: /何曜|なん曜|曜日/, types: [REF_TYPE.ACTIVITY] },
  { key: "time", re: /何時|なんじ|時間帯|放送時間|時から|時スタート/, types: [REF_TYPE.ACTIVITY] },
  { key: "station", re: /どこの(局|放送局|番組|ラジオ)|何(の)?局|放送局|どこで(聴|聞|見|観)|どの局/, types: [REF_TYPE.ACTIVITY, REF_TYPE.TV] },
  { key: "collab", re: /コラボ|一緒に歌|共演した(アーティスト|歌手|人)/, types: [REF_TYPE.TV] },
  // 【R18】CM で共演したキャラクター（出演者の言葉より先に見る）
  { key: "cmCoStar", re: /共演(した|してる|している)?(キャラ|俳優|タレント|芸人)/, types: [REF_TYPE.COMMERCIAL] },
  { key: "cast", re: /誰が出|だれが出|出演者|出てる(人|メンバー|の)|出てた(人|メンバー|の)|ほかに誰|他に誰|共演|一緒に出|誰と(出|共演)|声優(で|として|を)|務めたのは誰|担当したのは誰|やったのは誰|したのは誰/, types: [REF_TYPE.COMMERCIAL, REF_TYPE.STAGE, REF_TYPE.VOICE, REF_TYPE.ACTIVITY, REF_TYPE.TV, REF_TYPE.ANIME] },
  { key: "songs", re: /何(を)?歌|なに(を)?歌|歌った曲|披露した曲|何の曲|どの曲/, types: [REF_TYPE.TV] },
  { key: "kind", re: /テレビCM|WebCM|ウェブCM|どんなCM|何のCM|種類/i, types: [REF_TYPE.COMMERCIAL] },
  // 【R18】CM で共演した人・キャラクター：共演者の登録、無ければ説明の「（名前）と共演」
  { key: "cmCoStar", re: /共演(した|してる|している)?(人|キャラ|俳優|タレント|芸人|の)|一緒に出(た|てる)(人|キャラ)/, types: [REF_TYPE.COMMERCIAL] },
  { key: "frequency", re: /月に何回|週に何回|何回放送|放送の(回数|頻度)|頻度/, types: [REF_TYPE.ACTIVITY] },
  { key: "date", re: /いつ|公開日|放送日|発表日|何日|何年|時期|頃|ころ|日付/, types: [REF_TYPE.COMMERCIAL, REF_TYPE.STAGE, REF_TYPE.VOICE, REF_TYPE.ACTIVITY, REF_TYPE.TV, REF_TYPE.ANIME] },
  { key: "venue", re: /どこで(やっ|上演|公演|開催)|会場|劇場|球場|スタジアム(は|って|どこ)|場所(は|って)|どこの(球場|会場)|どの大会|大会(は|って|名)/, types: [REF_TYPE.STAGE, REF_TYPE.ACTIVITY] },
  { key: "status", re: /今も(やって|続い)|終わった|終了|まだやって/, types: [REF_TYPE.ACTIVITY] },
];
// 前の答えの人たちから選ぶ言葉（answerMemberChoice と同じ言葉）
const CHOICE_WORDS = /卒業|現役|今も|今の|残って|在籍|年上|お姉さん|早く生まれ|年下|若い|遅く生まれ|背が高|背の高|大きい|低い|小さい/;
// 2人まとめての質問（「その2人だけで歌ってる曲」「2人で出た番組」）は、名前を並べて1つの質問にする
// 人についての聞き方（名前の無い続きの質問）
const MEMBER_ATTRIBUTE = /何歳|年齢|誕生日|出身|身長|血液型|メンバーカラー|メンカラ|星座|加入|ペンライト|趣味|特技|愛称|ニックネーム/;
const TOGETHER_WORDS = /だけで|2人で|二人で|ふたりで|一緒に|共演|同じ|ユニット|コンビ|ペア|何歳差|歳差|差は|違い|比べ|どっちが|どちらが|Wセンター|ダブルセンター|そろって|両方|どちらも|2人とも|二人とも/;
// 選ぶ言葉と、選んだ人（answerMemberChoice と同じ決まり）
const CHOICE_PHRASE = /(年上|年下|お姉さん|若い|背が高い|背の高い|背が低い|背の低い|大きい|小さい|卒業した|卒業してる|卒業している|今もいる|今もメンバー|現役|残ってる)(の方|のほう|ほう|方|人|子)?(の|は|って|が)?/;
export function pickMemberByWord(ids, text) {
  const members = ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
  const t = String(text ?? "");
  if (/卒業/.test(t)) return members.filter((m) => m.status === "graduated");
  if (/今も|現役|残って/.test(t)) return members.filter((m) => m.status === "active");
  const byBirth = members.filter((m) => m.birthday).sort((a, b) => a.birthday.localeCompare(b.birthday));
  if (/年上|お姉さん/.test(t) && byBirth.length >= 2) return [byBirth[0]];
  if (/年下|若い/.test(t) && byBirth.length >= 2) return [byBirth.at(-1)];
  const byHeight = members.filter((m) => Number.isFinite(m.heightCm)).sort((a, b) => a.heightCm - b.heightCm);
  if (/背が高|背の高|大きい/.test(t) && byHeight.length >= 2) return [byHeight.at(-1)];
  if (/背が低|背の低|小さい/.test(t) && byHeight.length >= 2) return [byHeight[0]];
  return null;
}

// 【R22】指す言葉を含む曲名（「あの子コンプレックス」「この空がトリガー」）は、指す言葉として読まない（同じ長さの記号で隠して探す）
const TITLES_WITH_POINTER = SONGS.map((song) => String(song.title).normalize("NFKC")).filter((title) => /その|この|あの|彼女|そっち|そちら/.test(title));
function maskPointerTitles(text) {
  return TITLES_WITH_POINTER.reduce((out, title) => out.split(title).join("＿".repeat(title.length)), text);
}
export function detectAnaphor(rawText) {
  const raw = maskPointerTitles(String(rawText ?? "").normalize("NFKC").trim());
  for (const entry of ANAPHORS) {
    const match = entry.re.exec(raw);
    if (match) return { type: entry.type, number: entry.number ?? null, phrase: match[0], index: match.index };
  }
  return null;
}

export function detectAttribute(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return ATTRIBUTES.find((entry) => entry.re.test(raw)) ?? null;
}

// 参照の言葉を名前に置きかえた質問の文
function substitute(raw, anaphor, name) {
  const before = raw.slice(0, anaphor.index).replace(/^(じゃあ|じゃ|では|なら|それなら|あと|ちなみに|で)[、,\s]*/, "");
  let after = raw.slice(anaphor.index + anaphor.phrase.length);
  // 「その子って」「その人は」→「（名前）って」「（名前）は」。「その人の」→「（名前）の」
  if (!/^(の|って|は|が|を|に|と|も|で)/.test(after) && after) after = `の${after}`;
  // 【R18】曲「＝LOVE」はグループ名と同じ。「」を付けて曲として読ませる
  const shown = /^[＝=]LOVE$/i.test(String(name ?? "").trim()) ? `「${name}」` : name;
  return `${before}${shown}${after}`;
}

const titleOfSong = (id) => SONG_BY_ID.get(id)?.title ?? null;
const titleOfWork = (id) => WORK_BY_ID.get(id)?.title ?? null;

// ---- 3. 参照を決める ----
// 戻り値：null（この層では扱わない）／{ kind: "rewrite", texts, note }／{ kind: "memberChoice", memberIds }／
//   { kind: "map", items: [{ id, name, text }], note }／{ kind: "answerText", answer }（候補・事実の答え）
export function resolvePendingChoice(parsed, conversation) {
  const pending = conversation?.pendingCandidates ?? null;
  if (!pending?.length) return null;
  const raw = parsed.raw.normalize("NFKC").trim().replace(/^(じゃあ|じゃ|えっと|うーん)[、,\s]*/, "").replace(/(のほう|の方|ほう|方|で|です|でお願い|をお願い|の|かな)?[。！!？?]*$/, "");
  if (!raw || raw.length > 20) return null;
  const key = (text) => String(text ?? "").normalize("NFKC").replace(/[「」『』（）()\s]/g, "");
  let hits = pending.filter((candidate) => candidate.question && (key(candidate.label).includes(key(raw)) || key(raw).includes(key(candidate.label))));
  if (!hits.length && CHOICE_PHRASE.test(raw)) {
    const ids = pending.map((candidate) => MEMBERS.find((member) => candidate.label.startsWith(member.name))?.id).filter(Boolean);
    const picked = ids.length === pending.length ? pickMemberByWord(ids, raw) : null;
    if (picked?.length === 1) hits = pending.filter((candidate) => candidate.label.startsWith(picked[0].name));
  }
  if (hits.length !== 1) return null;
  return { kind: "rewrite", texts: [hits[0].question], note: `前に確かめた候補から「${hits[0].label}」を選んだとして答えています。` };
}

export function resolveRefFollowUp(parsed, conversation, today) {
  const turns = conversation?.refTurns ?? [];
  if (!turns.length) return null;
  const raw = parsed.raw.normalize("NFKC").trim();
  const anaphor = detectAnaphor(raw);
  const attribute = detectAttribute(raw);
  const ownMember = parsed.memberIds.length > 0 || (parsed.ambiguousMembers ?? []).length > 0;
  const ownSong = parsed.songIds.length > 0 || parsed.workIds.length > 0;

  // (A00) ツアーの初日・最後の会場の続き（「8周年ツアーはどこから始まった？」→「ファイナルの会場は？」）：前の質問のツアーの言葉で聞き直す
  if (turns[0]?.intent === "tourStartEnd" && /会場|どこ/.test(raw) && /ファイナル|最後|最終|初日|最初|千秋楽/.test(raw) && !ownSong) {
    const tour = String(turns[0].question ?? "").normalize("NFKC").replace(/(は|って|の)?(どこから始まった|初日の会場|最初の会場|最初の公演|ファイナルの会場|最終公演の会場|最後の会場|どこで終わった|千秋楽の会場).*$/, "");
    if (tour.length >= 3) return { kind: "rewrite", texts: [`${tour}の${raw.replace(/^(じゃあ|では)[、,\s]*/, "")}`], note: `前の質問の「${tour}」について答えています。` };
  }
  // (A0) 姉妹グループの名前だけの入れ替え（「≒JOYのリーダーは？」→「≠MEのほうは？」）：前の質問のグループの名前を入れ替える
  const groupSwap = swapGroupName(raw, turns[0]?.question ?? null);
  if (groupSwap) return groupSwap;

  // (A) 人を指す言葉（その子・その2人・2人のうち）
  if (anaphor?.type === "member" && !ownMember) {
    const wantsMany = anaphor.number === "choice" || anaphor.number === "plural";
    let found = wantsMany ? latestRefs(turns.filter((turn) => turn.primary.filter((ref) => ref.type === REF_TYPE.MEMBER).length >= 2 || turn.topic.filter((ref) => ref.type === REF_TYPE.MEMBER).length >= 2), [REF_TYPE.MEMBER]) ?? latestRefs(turns, [REF_TYPE.MEMBER]) : latestRefs(turns, [REF_TYPE.MEMBER]);
    const wantedCount = Number({ 二: 2, 三: 3 }[/(2|二|3|三)人/.exec(anaphor.phrase)?.[1]] ?? /(\d)人/.exec(anaphor.phrase)?.[1] ?? 0);
    if (wantsMany && wantedCount >= 2 && (found?.refs?.length ?? 0) < wantedCount) {
      // 直前の2つのターンの話題の人と答えの人（「山本杏奈と同じ星座は？」→「齋藤樹愛羅」→「2人は何歳差？」）
      const recent = [...new Set(turns.slice(0, 4).flatMap((turn) => [...turn.primary, ...turn.topic]).filter((ref) => ref.type === REF_TYPE.MEMBER).map((ref) => ref.id))];
      if (recent.length >= wantedCount) found = { refs: recent.slice(0, wantedCount).map((id) => ({ type: REF_TYPE.MEMBER, id })), turn: turns[0], from: "answer" };
    }
    if (!found) return null;
    const ids = found.refs.map((ref) => ref.id).filter((id) => MEMBER_BY_ID.has(id));
    if (!ids.length) return null;
    // 【R27】「その2人」と人数を言ったのに、指せる人の数が違う（前のターンの外れで一覧が残った）：別の人たちを指しているので、置きかえない
    // 少ないとき・2倍以上多いときだけ止める（少し多いときは、答えの人と話題の人がまざっているだけのことが多いので今までどおり）
    if (anaphor.number === "plural" && wantedCount >= 2 && (ids.length < wantedCount || ids.length >= wantedCount * 2)) return null;
    const names = ids.map(nameOf);
    const note = `前の答えの${names.length <= 4 ? names.join("・") : `${names.length}人`}について答えています。`;
    const rest = raw.slice(anaphor.index + anaphor.phrase.length);
    if (ids.length >= 2 && (anaphor.number === "choice" || (anaphor.number === "singular" && CHOICE_WORDS.test(rest)))) {
      // 選んだうえで、さらに聞いている（「そのうち年下の方の出身地は？」）：選んだ人の名前に置きかえる
      const choice = CHOICE_PHRASE.exec(rest);
      const after = choice ? rest.slice(choice.index + choice[0].length).replace(/^(なのは|のは|は|って)/, "") : "";
      const picked = choice ? pickMemberByWord(ids, choice[0]) : null;
      if (picked?.length === 1 && after.replace(/^(誰|だれ|どっち|どちら)?[？?！!。]*$/, "").length >= 2) {
        return { kind: "rewrite", texts: [`${picked[0].name}の${after}`], note: `前の答えの${names.join("・")}のうち、${choice[1]}のは${picked[0].name}なので、${picked[0].name}について答えています。`, memberIds: [picked[0].id] };
      }
      return { kind: "memberChoice", memberIds: ids };
    }
    if (ids.length === 1) return { kind: "rewrite", texts: [substitute(raw, anaphor, names[0])], note: `前の答えの「${names[0]}」について答えています。`, memberIds: ids };
    if (anaphor.number === "singular") {
      return {
        kind: "answerText",
        answer: make("candidates", "ambiguousReference", {
          text: `前の答えに${names.length}人います（${names.slice(0, 6).join("・")}）。どの人のことですか？`,
          candidates: ids.slice(0, 6).map((id) => ({ label: nameOf(id), question: substitute(raw, anaphor, nameOf(id)) })),
          evidence: [source("前の答えに出た人")],
        }),
      };
    }
    if (ids.length > 6) return null;
    if (TOGETHER_WORDS.test(rest)) return { kind: "rewrite", texts: [substitute(raw, anaphor, names.join("と"))], note, memberIds: ids };
    return { kind: "map", items: ids.map((id) => ({ id, name: nameOf(id), text: substitute(raw, anaphor, nameOf(id)) })), note, memberIds: ids };
  }

  // (A2) 名前の無い、人についての質問（「今週誕生日のメンバーは？」→「何歳になった？」）：直前の答えの人（1人なら置きかえ、2人以上ならそれぞれ）
  if (!anaphor && !ownMember && !ownSong && parsed.loose.length <= 14 && MEMBER_ATTRIBUTE.test(raw) && !conversation.subject) {
    const last = turns[0];
    const ids = (last?.primary ?? []).filter((ref) => ref.type === REF_TYPE.MEMBER).map((ref) => ref.id).filter((id) => MEMBER_BY_ID.has(id));
    const lead = raw.replace(/^(じゃあ|じゃ|では|あと|ちなみに)[、,\\s]*/, "");
    if (ids.length === 1) return { kind: "rewrite", texts: [`${nameOf(ids[0])}は${lead}`, `${nameOf(ids[0])}の${lead}`], note: `前の答えの「${nameOf(ids[0])}」について答えています。`, memberIds: ids };
    if (ids.length >= 2 && ids.length <= 4) return { kind: "map", items: ids.map((id) => ({ id, name: nameOf(id), text: `${nameOf(id)}の${lead}` })), note: `前の答えの${ids.map(nameOf).join("・")}について、それぞれ答えています。`, memberIds: ids };
  }

  // (A2b) 話題が人のときの、作品・活動の続き（「来年放送予定のアニメは？」「ほかの舞台は？」）
  if (!anaphor && !ownMember && !ownSong && conversation.subject?.kind === "member" && parsed.loose.length <= 18 && /アニメ|声優|舞台|ミュージカル|朗読劇|ドラマ|CM|ラジオ|番組|YouTube/i.test(raw) && !/グループ|＝LOVEの|=LOVEの|イコラブの|冠/.test(raw)) {
    const lead = raw.replace(/^(じゃあ|じゃ|では|あと|ちなみに)[、,\\s]*/, "");
    return { kind: "rewrite", texts: [`${conversation.subject.name}の${lead}`], note: `前の質問の「${conversation.subject.name}」について答えています。` };
  }

  // (A2c) 「同じ日に出たほかの番組は？」：前の答えの音楽番組の出演の日の、ほかの出演
  if (/同じ日/.test(raw) && /番組|出演|出た/.test(raw)) {
    const tvRefs = latestRefs(turns.slice(0, 2), [REF_TYPE.TV], { primaryOnly: true });
    const dates = [...new Set((tvRefs?.refs ?? []).map((ref) => TV_BY_ID.get(ref.id)?.date).filter(Boolean))];
    if (dates.length === 1) {
      const used = new Set(tvRefs.refs.map((ref) => ref.id));
      const others = TV_APPEARANCES.filter((row) => row.date === dates[0] && !used.has(`${row.date}|${row.program}`));
      const answer = others.length
        ? make("answer", "sameDayTv", { guarded: true, text: `${fmt(dates[0])}に出たほかの音楽番組は、${others.map((row) => `「${row.program}」`).join("・")}です（音楽番組の出演記録）。`, refs: others.map((row) => ({ type: REF_TYPE.TV, id: `${row.date}|${row.program}` })), contextNote: `前の答えの日（${fmt(dates[0])}）について答えています。`, evidence: [source("音楽番組の出演記録")] })
        : make("notFound", "sameDayTv", { guarded: true, reason: "noData", text: `${fmt(dates[0])}に出たほかの音楽番組は、記録にありません。` });
      return { kind: "answerText", answer };
    }
  }

  // (A3) 人の一覧のうち、CM に N 回以上出ている人（「ソフトバンクのCMに出たメンバーは？」→「その中で2回出ている人は？」）
  const timesAsked = /(\d+|二|三)回(以上)?(出て|出た|出演)/.exec(raw);
  if (timesAsked && turns[0]) {
    const cms = turns[0].primary.filter((ref) => ref.type === REF_TYPE.COMMERCIAL).map((ref) => COMMERCIAL_BY_ID.get(ref.id)).filter(Boolean);
    const people = turns[0].primary.filter((ref) => ref.type === REF_TYPE.MEMBER).map((ref) => ref.id);
    if (cms.length && people.length) {
      const n = Number({ 二: 2, 三: 3 }[timesAsked[1]] ?? timesAsked[1]);
      const counts = people.map((id) => ({ id, count: cms.filter((cm) => (cm.memberIds ?? []).includes(id)).length }));
      const hits = counts.filter((entry) => (timesAsked[2] ? entry.count >= n : entry.count === n));
      const text = hits.length ? `${hits.map((entry) => `${nameOf(entry.id)}（${entry.count}回）`).join("・")}です。` : `${n}回${timesAsked[2] ? "以上" : ""}出ている人はいません。`;
      return { kind: "answerText", answer: make(hits.length ? "answer" : "notFound", "refCount", { guarded: true, text, details: counts.map((entry) => `${nameOf(entry.id)}：${entry.count}回`), answerMemberIds: hits.map((entry) => entry.id), refs: cms.map((cm) => ({ type: REF_TYPE.COMMERCIAL, id: cm.id })), contextNote: "前の答えの CM の記録で数えました。", evidence: [source("CM・企業コラボの記録")] }) };
    }
  }

  // (A4) 名前の無い CD・曲の質問（「オリコンの初週売上は？」「何枚目？」「発売日は？」）：直前の答えの CD（1作）か曲（1曲）
  // 【R27】「じゃあMVが公開された日付だけ教えて」：名前の無い MV の公開日も、直前の答えの曲
  if (!anaphor && !ownMember && !ownSong && !/ほう|方/.test(raw) && (parsed.loose.length <= 16 || /^(じゃあ|では)?[、,\s]*(MV|ミュージックビデオ)(が|の)?(公開|出た|アップ)/i.test(raw)) && /初週|売上|売れ|オリコン|ビルボード|Billboard|何位|発売日|いつ出た|何枚目|収録曲|カップリング|(MV|ミュージックビデオ)(が|の)?(公開|出た|アップ)/i.test(raw)) {
    const workRef = latestRefs(turns.slice(0, 1), [REF_TYPE.WORK], { primaryOnly: true });
    const songRef = workRef ? null : latestRefs(turns.slice(0, 1), [REF_TYPE.SONG], { primaryOnly: true });
    if (workRef?.refs?.length === 1 && WORK_BY_ID.has(workRef.refs[0].id)) {
      const work = WORK_BY_ID.get(workRef.refs[0].id);
      return { kind: "rewrite", texts: [`${work.title}の${raw}`], note: `前の答えの${cdBonusWorkLabel(work)}「${work.title}」について答えています。` };
    }
    // 2作（「その2作の初週売上はどっちが多い？」は下の比べ方で）
    if (songRef?.refs?.length === 1 && SONG_BY_ID.has(songRef.refs[0].id)) return { kind: "rewrite", texts: [`${titleOfSong(songRef.refs[0].id)}の${raw}`], note: `前の答えの曲「${titleOfSong(songRef.refs[0].id)}」について答えています。` };
  }

  // (B) 曲を指す言葉（その曲・この曲）
  // 「さっきの曲と同じシングルに入ってる曲」は CD の質問（既存の決まりで、曲の入っている作品について答える）
  if (anaphor?.type === "song" && !ownSong && !/同じ(シングル|CD|アルバム|作品)|(シングル|CD|アルバム)に(入って|収録)/.test(raw)) {
    const found = latestRefs(turns, [REF_TYPE.SONG]);
    const ids = (found?.refs ?? []).map((ref) => ref.id).filter((id) => SONG_BY_ID.has(id));
    if (ids.length === 1) return { kind: "rewrite", texts: [substitute(raw, anaphor, titleOfSong(ids[0]))], note: `前の答えの曲「${titleOfSong(ids[0])}」について答えています。` };
    if (ids.length >= 2 && ids.length <= 6) {
      return {
        kind: "answerText",
        answer: make("candidates", "ambiguousReference", {
          text: `前の答えに曲が${ids.length}曲あります。どの曲のことですか？`,
          candidates: ids.map((id) => ({ label: `「${titleOfSong(id)}」`, question: substitute(raw, anaphor, titleOfSong(id)) })),
          evidence: [source("前の答えに出た曲")],
        }),
      };
    }
    return null;
  }

  // (C) CD を指す言葉（そのシングル・そのアルバム）：前の答えの作品、なければ前の答えの曲の入っている作品は既存の決まりで扱う
  if (anaphor?.type === "work" && !ownSong) {
    const found = latestRefs(turns, [REF_TYPE.WORK], { primaryOnly: false });
    const ids = (found?.refs ?? []).map((ref) => ref.id).filter((id) => WORK_BY_ID.has(id));
    if (ids.length === 1 && found.from === "answer") {
      const work = WORK_BY_ID.get(ids[0]);
      const note = `前の答えの${cdBonusWorkLabel(work)}「${work.title}」について答えています。`;
      // 作品の名前は表題曲と同じことが多いので、作品の質問の形にして聞き直す（「そのシングルの収録曲」「その発売日」）
      const titleSong = SONGS.find((song) => song.workId === work.workId && song.category === "表題曲");
      if (/表題曲/.test(raw) && titleSong) return { kind: "rewrite", texts: [/センター/.test(raw) ? `${titleSong.title}のセンター` : `${titleSong.title}の発売日`], note };
      if (/ユニット曲|全員曲|センター|ソロ|Type|タイプ|特典|もう1曲|もう一曲|ほかの曲/i.test(raw)) return { kind: "rewrite", texts: [substitute(raw, anaphor, `${cdBonusWorkLabel(work)}「${work.title}」`)], note };
      if (/入って|収録|曲は|曲って|曲ある|カップリング|何曲/.test(raw)) return { kind: "rewrite", texts: [`${work.title}の収録曲`], note };
      if (/発売|いつ|何枚目/.test(raw)) return { kind: "rewrite", texts: [`${work.title}の発売日`], note };
      return { kind: "rewrite", texts: [substitute(raw, anaphor, work.title)], note };
    }
    return null;
  }

  // (C1) TYPE の質問で CD の名前が無い（「Type-Cに入っているカップリング曲は？」）：前の答えの CD
  const typeLetter = /(Type|タイプ|TYPE)[-\\s]?([A-Za-z])/i.exec(raw)?.[2];
  if (typeLetter && !ownSong && !anaphor) {
    const workRef = latestRefs(turns.slice(0, 3), [REF_TYPE.WORK], { primaryOnly: false });
    const songRef = workRef ? null : latestRefs(turns.slice(0, 3), [REF_TYPE.SONG], { primaryOnly: false });
    const work = workRef?.refs?.length === 1 ? WORK_BY_ID.get(workRef.refs[0].id) : songRef?.refs?.length === 1 ? WORK_BY_ID.get(SONG_BY_ID.get(songRef.refs[0].id)?.workId) : null;
    if (work) return { kind: "rewrite", texts: [`${work.title}の${raw}`], note: `前の答えの${cdBonusWorkLabel(work)}「${work.title}」について答えています。` };
  }

  // (C2) ライブを指す言葉（そこで・そのライブ・その公演）：前の答えのライブ（選んだライブ・公演）について、ライブの続きの答え方で答える
  if (anaphor?.type === "live" && /^そこ/.test(anaphor.phrase) && !latestRefs(turns.slice(0, 2), [REF_TYPE.LIVE, REF_TYPE.PERFORMANCE, REF_TYPE.EVENT], { primaryOnly: true }) && latestRefs(turns.slice(0, 1), [...FACT_TYPES], { primaryOnly: true }) && attribute) {
    const found = latestRefs(turns.slice(0, 1), [...FACT_TYPES].filter((type) => attribute.types.includes(type)), { primaryOnly: true });
    const facts = found ? answerFacts(found.refs.slice(0, 8), attribute.key, { topicMemberId: found.turn.topic.find((ref) => ref.type === REF_TYPE.MEMBER)?.id ?? null, today, raw }) : null;
    if (facts) return { kind: "answerText", answer: { ...facts, contextNote: `前の答えの${facts.subjectLabel ?? "作品"}について答えています。` } };
  }
  // 「その公演の開演時間は？」：話題が予定（カレンダー）なら、予定の答え方（開場・開演の時間）に任せる（曲順の答え方にしない）
  if (anaphor?.type === "live" && /開演|開場|何時|時間|始まる/.test(raw) && conversation.subject?.kind === "event") return null;
  if (anaphor?.type === "live") {
    // ライブ・公演の参照。無ければ、予定（カレンダー）の日付が入っているライブ
    const found = latestRefs(turns, [REF_TYPE.LIVE, REF_TYPE.PERFORMANCE, REF_TYPE.EVENT], { primaryOnly: true });
    const keyOf = (ref) => (ref.type === REF_TYPE.LIVE ? liveShowByKey(ref.id)?.key : ref.type === REF_TYPE.PERFORMANCE ? liveShowOfPerformance(ref.id)?.key : showOfDate(ref.data?.date)?.key);
    let keys = [...new Set((found?.refs ?? []).map(keyOf).filter(Boolean))];
    // 【R18】直前の答えが1つの公演・ライブを選んでいれば（「初めて披露したのは〜の公演」）、「そのライブ」はそれ
    const lastFrame = conversation?.dialog?.turns?.[0]?.frame;
    const pickedKey = lastFrame?.byKind?.performances?.length === 1 ? liveShowOfPerformance(lastFrame.byKind.performances[0])?.key : lastFrame?.byKind?.lives?.length === 1 ? liveShowByKey(lastFrame.byKind.lives[0])?.key : null;
    if (pickedKey && keys.length >= 2 && keys.includes(pickedKey)) keys = [pickedKey];
    // 「その卒業コンサート」：ライブの参照が無く、前の答えが人（卒業したメンバー）なら、その人の卒業コンサートとして聞き直す
    if (!keys.length && /卒業コンサート|卒コン/.test(anaphor.phrase)) {
      const memberRef = latestRefs(turns.slice(0, 2), [REF_TYPE.MEMBER], { primaryOnly: false });
      if (memberRef?.refs?.length === 1) {
        const name = nameOf(memberRef.refs[0].id);
        return { kind: "rewrite", texts: [`${name}の卒業コンサート${raw.slice(anaphor.index + anaphor.phrase.length)}`], note: `前の答えの「${name}」の卒業コンサートについて答えています。` };
      }
    }
    // 2つ以上のライブ（「日本武道館でやった公演は？」→「そこで1曲目は？」）：勝手に選ばず確かめる
    if (keys.length >= 2 && keys.length <= 6 && anaphor.type === "live") {
      return { kind: "answerText", answer: make("candidates", "ambiguousReference", { text: `前の答えにライブが${keys.length}つあります。どのライブのことですか？`, candidates: keys.map((key) => { const show = liveShowByKey(key); return { label: `${show.title}（${fmt(show.startDate)}）`, question: `${raw.slice(0, anaphor.index)}${show.title}${/(で|では|の|って)$/.exec(anaphor.phrase)?.[1] ?? "の"}${raw.slice(anaphor.index + anaphor.phrase.length)}`.replace(/^その/, "") }; }), evidence: [source("前の答えに出たライブ")] }) };
    }
    if (keys.length !== 1) return null;
    // 曲・メンバーの名前もある（「そこでQueens歌ったのは誰？」）：ライブの名前に置きかえて、ふつうの質問として答える
    if (/^その([12一二]日目|初日|最終日|DAY)/i.test(anaphor.phrase)) return { kind: "show", key: keys[0], venueTerms: conversation.selectedVenueTerms ?? [] };
    // 【R27】「そのライブまで、今日からあと何日？」「その公演から何日たった？」：ライブの名前に置きかえて日数を聞き直す（曲順で答えない）
    if (/あと何日|まで(あと)?何日|何日後|何日前|何日(たった|経った|経過)|から(今日|今)(で|まで)?何日/.test(raw) && /^(まで|から)/.test(raw.slice(anaphor.index + anaphor.phrase.length).replace(/^(の日|の初日|の最終日)/, ""))) {
      const show = liveShowByKey(keys[0]);
      const rest = raw.slice(anaphor.index + anaphor.phrase.length).replace(/^(まで)[、,\s]*(今日から|今から)/, "$1").replace(/^から(今日|今)?(で|まで)?何日(たった|経った|経過した|経った|になる|たつ)?.*$/, "から今日まで何日？");
      // 前の答えがそのライブの1つの公演（「9周年の1曲目」）なら、その公演の日から数える
      const perf = conversation.lastPerfId && liveShowOfPerformance(conversation.lastPerfId)?.key === keys[0] ? PERF_BY_ID.get(conversation.lastPerfId) : null;
      const [y, m, d] = String(perf?.date ?? "").split("-").map(Number);
      const head = perf && /^から/.test(rest) && d ? `${y}年${m}月${d}日` : show.title;
      return { kind: "rewrite", texts: [`${head}${rest}`], note: `前の答えのライブ「${show.title}」${head !== show.title ? `（${head}の公演）` : ""}について答えています。` };
    }
    if (/発表|何人(くらい|ぐらい)?(来|入|集|動員)|動員|来場/.test(raw)) {
      const show = liveShowByKey(keys[0]);
      return { kind: "rewrite", texts: [`${show.title}で${raw.slice(anaphor.index + anaphor.phrase.length).replace(/^(で|では|の|に|には)/, "")}`], note: `前の答えのライブ「${show.title}」について答えています。` };
    }
    if (ownSong || ownMember) {
      const show = liveShowByKey(keys[0]);
      const particle = /(で|では|の|って)$/.exec(anaphor.phrase)?.[1] ?? "の";
      const before = raw.slice(0, anaphor.index);
      const rewritten = `${before}${show.title}${particle}${raw.slice(anaphor.index + anaphor.phrase.length)}`;
      // 【R18】直前の答えが、そのライブの1つの公演（初めて披露した日など）を選んでいれば、その公演に決めて答え直す
      if (conversation.lastPerfId && liveShowOfPerformance(conversation.lastPerfId)?.key === keys[0]) return { kind: "rerun", text: rewritten, bind: { type: "perf", id: conversation.lastPerfId }, note: `前の答えの公演（${show.title}）について答えています。` };
      return { kind: "rewrite", texts: [rewritten], note: `前の答えのライブ「${show.title}」について答えています。` };
    }
    return { kind: "show", key: keys[0], venueTerms: conversation.selectedVenueTerms ?? [] };
    return null;
  }

  // (C3) 予定（カレンダー）についての続き：「その日って他に何かある？」「何歳になるの？」「何歌ったの？」「何時から？」
  // 「その日は何人で出た？」：前の答えの公演の出演人数（曲順の記録の membersNote）
  if (/何人で(出|出演|ステージ|立|やっ|歌っ)|出演(した)?人数|何人出|メンバーは何人/.test(raw)) {
    const perfFound = latestRefs(turns.slice(0, 2), [REF_TYPE.PERFORMANCE], { primaryOnly: true });
    const perf = perfFound?.refs?.length === 1 ? PERF_BY_ID.get(perfFound.refs[0].id) : null;
    if (perf) {
      const label = `${fmt(perf.date)}の${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`;
      const count = /(\d+)人/.exec(perf.membersNote ?? "")?.[1];
      const answer = count
        ? make("answer", "perfMembers", { guarded: true, subjectPerfId: perf.id, text: `${label}は、${count}人で出演しました。`, details: [`記録：${perf.membersNote}`], refs: [{ type: REF_TYPE.PERFORMANCE, id: perf.id }], contextNote: `前の答えの公演について答えています。`, evidence: [source("ライブのセットリスト（曲順の記録）")] })
        : make("notFound", "perfMembers", { guarded: true, subjectPerfId: perf.id, reason: "noData", text: `${label}の出演人数は、曲順の記録に書かれていません。`, contextNote: `前の答えの公演について答えています。` });
      return { kind: "answerText", answer };
    }
  }
  // 「その日に卒業を発表したメンバーは？」「その日は何があった？」：前の答えの日の、年表の出来事
  if (anaphor?.type === "date" && /卒業|発表|何があ|なにがあ|出来事|起き|あった/.test(raw) && !/予定|ライブ|曲/.test(raw)) {
    const dates = datesOfRefs(turns.slice(0, 2));
    if (dates.length === 1) {
      const events = [...ANNIVERSARY_EVENTS.filter((entry) => entry.date === dates[0]).map((entry) => ({ title: entry.title, text: `${entry.title} ${entry.description ?? ""}` })), ...HISTORY_EVENTS.filter((entry) => entry.date === dates[0]).map((entry) => ({ title: entry.title, text: `${entry.title} ${entry.description ?? ""}` }))];
      const wanted = /卒業/.test(raw) ? events.filter((entry) => /卒業/.test(entry.text)) : events;
      if (!wanted.length) return { kind: "answerText", answer: make("notFound", "dateEvents", { guarded: true, reason: "noData", text: `${fmt(dates[0])}の${/卒業/.test(raw) ? "卒業の発表" : "出来事"}は、年表に登録されていません。`, contextNote: `前の答えの日（${fmt(dates[0])}）について答えています。` }) };
      // 年表の題に名前があるメンバー（データの名前と完全に同じとき）
      const memberIds = MEMBERS.filter((member) => wanted.some((entry) => entry.title.includes(member.name))).map((member) => member.id);
      return { kind: "answerText", answer: make("answer", "dateEvents", { guarded: true, text: `${fmt(dates[0])}の出来事（年表）は、${[...new Set(wanted.map((entry) => `「${entry.title}」`))].join("・")}です。`, answerMemberIds: memberIds, refs: [{ type: REF_TYPE.DATE, id: dates[0] }], contextNote: `前の答えの日（${fmt(dates[0])}）について答えています。`, evidence: [source("＝LOVE の年表（記念日の記録）")] }) };
    }
  }
  // 「その日は何曜日？」：前の答えの日付（発売日・誕生日・予定の日）
  if (anaphor?.type === "date" && /何曜|曜日/.test(raw)) {
    const dated = latestRefs(turns.slice(0, 2), [REF_TYPE.DATE, REF_TYPE.EVENT], { primaryOnly: true });
    const dates = [...new Set((dated?.refs ?? []).map((ref) => (ref.type === REF_TYPE.DATE ? ref.id : ref.data?.date)).filter(Boolean))];
    if (dates.length === 1) {
      // 「今年のその日」「来年のその日」：月日はそのままで、年を入れ替える
      const yearWord = /(20\d{2})年/.exec(raw)?.[1] ?? (/今年/.test(raw) ? today.slice(0, 4) : /来年/.test(raw) ? String(Number(today.slice(0, 4)) + 1) : /去年/.test(raw) ? String(Number(today.slice(0, 4)) - 1) : null);
      const date = yearWord ? `${yearWord}${dates[0].slice(4)}` : dates[0];
      const weekday = "日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()];
      return { kind: "answerText", answer: make("answer", "dateWeekday", { guarded: true, text: `${fmt(date)}は${weekday}曜日です。`, refs: [{ type: REF_TYPE.DATE, id: date }], contextNote: `前の答えの日（${fmt(dates[0])}）${yearWord ? `の${yearWord}年の同じ日` : ""}について答えています。`, evidence: [source("日付から計算")] }) };
    }
  }
  const eventFound = latestRefs(turns.slice(0, anaphor?.type === "date" ? 2 : 1), [REF_TYPE.EVENT], { primaryOnly: true });
  if (eventFound && !ownSong && (anaphor?.type === "date" || anaphor?.type === "it" || !anaphor || anaphor?.type === "program") && parsed.loose.length <= 20) {
    const handled = answerEventFollowUp(eventFound.refs, raw, anaphor, today);
    if (handled) return handled;
  }

  // (C4) 名前も、決まった聞き方の言葉も無い短い続き（「何月号から？」）：直前の答えの記録の説明の文から引く
  if (!anaphor && !attribute && !ownMember && !ownSong && parsed.loose.length <= 12 && /何|いつ|どこ|どの/.test(raw)) {
    const last = latestRefs(turns.slice(0, 1), [...FACT_TYPES], { primaryOnly: true });
    const quoted = last ? quoteFromRecords(last.refs.slice(0, 6), raw) : null;
    if (quoted?.status === "answer") return { kind: "answerText", answer: quoted };
  }

  // (D) CM・番組・舞台・声優の作品・個人活動：答えの事実（日付・役・曜日・時間・出演者）をデータから直接答える
  if (attribute?.key === "role" && parsed.memberIds.length === 1 && !ownSong) {
    const memberId = parsed.memberIds[0];
    for (const turn of turns.slice(0, 3)) {
      const refs = turn.primary.filter((ref) => ([REF_TYPE.VOICE, REF_TYPE.STAGE, REF_TYPE.ANIME].includes(ref.type) && (recordOf(ref)?.casts ?? []).some((cast) => cast.memberId === memberId)) || ([REF_TYPE.COMMERCIAL, REF_TYPE.ACTIVITY].includes(ref.type) && (recordOf(ref)?.memberIds ?? [recordOf(ref)?.memberId, ...(recordOf(ref)?.relatedMemberIds ?? [])]).includes(memberId) && /役/.test(recordOf(ref)?.description ?? "")));
      if (!refs.length) continue;
      const quotedRole = /[「『]([^」』]{2,30})[」』]/.exec(raw)?.[1];
      const namedRefs = quotedRole ? refs.filter((ref) => normalizeTermLocal(recordOf(ref)?.title ?? "").includes(normalizeTermLocal(quotedRole))) : refs;
      const facts = answerFacts((namedRefs.length ? namedRefs : refs).slice(0, 8), "role", { topicMemberId: memberId, today, raw });
      if (facts) return { kind: "answerText", answer: { ...facts, answerMemberId: memberId, contextNote: `前の答えの${facts.subjectLabel ?? "作品"}について、${nameOf(memberId)}の役を答えています。` } };
    }
  }
  const mediaTypes = anaphor && ANAPHOR_TYPES[anaphor.type] ? ANAPHOR_TYPES[anaphor.type] : null;
  const elliptical = !anaphor && attribute && !ownMember && !ownSong && (parsed.loose.length <= 16 || (["collab", "songs", "date"].includes(attribute.key) && parsed.loose.length <= 26 && /(20\\d{2})年|初めて|最初|一番最近|最後|回/.test(raw)));
  const pronoun = (anaphor?.type === "it" || anaphor?.type === "date") && attribute && !ownSong;
  if ((mediaTypes && !ownSong) || elliptical || pronoun) {
    const types = (attribute?.types ?? Object.values(REF_TYPE)).filter((type) => !mediaTypes || mediaTypes.includes(type));
    // 名前の無い質問・「それ」は、直前の答え（1ターン前）だけを見る（古い話題に飛ばない）
    const window = mediaTypes ? turns : turns.slice(0, 1);
    let found = latestRefs(window, types.filter((type) => FACT_TYPES.has(type)), { primaryOnly: true });
    // 年月の言葉（「2026年4月の回」）：その月の記録がある、少し前のターン（一覧の答え）から
    const monthWord = /(20\d{2})年(\d{1,2})月/.exec(raw);
    if (monthWord) {
      const prefix = `${monthWord[1]}-${String(monthWord[2]).padStart(2, "0")}`;
      for (const turn of turns.slice(0, 3)) {
        const hits = turn.primary.filter((ref) => types.includes(ref.type) && FACT_TYPES.has(ref.type) && String(dateOfRef(ref) ?? "").startsWith(prefix));
        if (hits.length) { found = { refs: hits, turn, from: "answer" }; break; }
      }
    }
    if (!found) return null;
    // 「その会場はどこ？」が2つ以上の記録を指すときは、勝手に選ばず確かめる（「それぞれ」「両方」と聞かれたときは全部答える）
    // 種類の言葉（「その映画」「そのドラマ」）があれば、その種類の記録に絞る
    const kindWord = /^(?:その|この)(映画|ドラマ|舞台|ミュージカル|アニメ|ラジオ|番組|CM|ゲーム|朗読劇)/.exec(raw)?.[1];
    if (kindWord && found.refs.length >= 2) {
      const narrowed = found.refs.filter((ref) => { const record = recordOf(ref); return record && `${record.title ?? ""} ${record.category ?? ""} ${record.description ?? ""} ${ref.type === REF_TYPE.COMMERCIAL ? "CM" : ""}`.includes(kindWord); });
      if (narrowed.length >= 1) found = { ...found, refs: narrowed };
    }
    if (found.refs.length >= 2 && found.refs.length <= 6 && /^(その|この)/.test(raw) && !/それぞれ|全部|両方|みんな|2つとも|二つとも/.test(raw)) {
      const rows = found.refs.map((ref) => ({ ref, record: recordOf(ref) })).filter((row) => row.record);
      if (rows.length >= 2) {
        return { kind: "answerText", answer: make("candidates", "ambiguousReference", { text: `前の答えに${rows.length}件あります。どれのことですか？`, candidates: rows.map(({ ref, record }) => ({ label: labelOf(ref, record), question: `${record.title ?? labelOf(ref, record)}の${raw.replace(/^(その|この)/, "")}` })), evidence: [source("前の答えに出た記録")] }) };
      }
    }
    if (!attribute) {
      const quoted = quoteFromRecords(found.refs.slice(0, 8), raw);
      if (quoted) return { kind: "answerText", answer: quoted };
      return null;
    }
    const key = attribute?.key ?? "summary";
    const topicMemberId = found.turn.topic.find((ref) => ref.type === REF_TYPE.MEMBER)?.id ?? null;
    // 初めての・一番最近の1件（日付の順）。年月の言葉（「2026年4月の回」）があれば、その月の記録だけ
    let refs = found.refs.slice();
    const month = /(20\\d{2})年(\\d{1,2})月/.exec(raw);
    if (month) {
      const prefix = `${month[1]}-${String(month[2]).padStart(2, "0")}`;
      const inMonth = refs.filter((ref) => String(dateOfRef(ref) ?? "").startsWith(prefix));
      if (inMonth.length) refs = inMonth;
    }
    if (refs.length >= 2 && /初めて|最初|一番古い/.test(raw)) refs = [refs.slice().sort((a, b) => String(dateOfRef(a)).localeCompare(String(dateOfRef(b))))[0]];
    else if (refs.length >= 2 && /一番最近|最後|最新|直近|新しい(ほう|方)/.test(raw)) refs = [refs.slice().sort((a, b) => String(dateOfRef(b)).localeCompare(String(dateOfRef(a))))[0]];
    else if (refs.length >= 2 && /古い(ほう|方)|先の(ほう|方)/.test(raw)) refs = [refs.slice().sort((a, b) => String(dateOfRef(a)).localeCompare(String(dateOfRef(b))))[0]];
    // 作品の名前がかぎかっこで書かれていれば（「舞台『仁義なきギャル組長』での役は？」）、その作品だけ
    const quotedTitle = /[「『]([^」』]{2,30})[」』]/.exec(raw)?.[1];
    if (quotedTitle && refs.length >= 2) {
      const named = refs.filter((ref) => normalizeTermLocal(recordOf(ref)?.title ?? "").includes(normalizeTermLocal(quotedTitle)));
      if (named.length) refs = named;
    }
    const facts = answerFacts(refs.slice(0, 8), key, { topicMemberId, today, raw });
    if (!facts) return null;
    return { kind: "answerText", answer: { ...facts, contextNote: facts.contextNote ?? `前の答えの${facts.subjectLabel ?? "項目"}について答えています。` } };
  }
  return null;
}

// 参照の日付（日付・予定・1日だけのライブ・公演）
function datesOfRefs(turns) {
  for (const turn of turns) {
    const dates = [...new Set(turn.primary.flatMap((ref) => {
      if (ref.type === REF_TYPE.DATE) return [ref.id];
      if (ref.type === REF_TYPE.EVENT) return [ref.data?.date];
      if (ref.type === REF_TYPE.PERFORMANCE) return [PERF_BY_ID.get(ref.id)?.date];
      if (ref.type === REF_TYPE.LIVE) {
        const show = liveShowByKey(ref.id);
        const days = show ? [...new Set([...show.perfs.map((perf) => perf.date), ...show.venues.map((venue) => venue.date)].filter(Boolean))] : [];
        return days.length === 1 ? days : [];
      }
      return [];
    }).filter(Boolean))];
    if (dates.length) return dates;
  }
  return [];
}

// 名前だけの質問（「≠MEのほうは？」）で、前の質問にほかのグループの名前があれば入れ替える
const GROUP_NAMES = [[/≠ME|ノイミー|ノットイコールミー/i, "≠ME"], [/≒JOY|ニアジョイ|ニアリーイコールジョイ/i, "≒JOY"], [/＝LOVE|=LOVE|イコラブ/i, "＝LOVE"]];
function swapGroupName(raw, previous) {
  if (!previous) return null;
  const bare = raw.replace(/^(じゃあ|じゃ|では|なら|あと)[、,\s]*/, "").replace(/(のほう|の方)?(は|って|も)?[？?。！!]*$/, "").trim();
  const now = GROUP_NAMES.find(([pattern]) => pattern.test(bare) && bare.replace(pattern, "").length === 0);
  if (!now) return null;
  const before = GROUP_NAMES.find(([pattern]) => pattern !== now[0] && pattern.test(previous));
  if (!before) return null;
  return { kind: "rewrite", texts: [previous.replace(before[0], now[1])], note: `前の質問（${previous}）の「${before[1]}」を「${now[1]}」にして答えています。` };
}

// ---- 3b. 予定についての続き ----
const dateLabel = (dateText) => fmt(dateText);
function answerEventFollowUp(refs, raw, anaphor, today) {
  const events = refs.filter((ref) => ref.data?.date);
  if (!events.length) return null;
  const first = events[0];
  // 「その日って他に何かある？」：その日の予定（カレンダーの日の質問に置きかえる）
  if (anaphor?.type === "date" && events.length === 1) {
    return { kind: "rewrite", texts: [`${dateLabel(first.data.date)}の予定`], note: `前の答えの日（${dateLabel(first.data.date)}）について答えています。` };
  }
  // 「何歳になるの？」：誕生日の予定（メンバーが1人）なら、その日の年齢
  if (/何歳|なんさい|いくつになる|年齢/.test(raw) && first.data.category === "birthday" && (first.data.memberIds ?? []).length === 1) {
    const member = MEMBER_BY_ID.get(first.data.memberIds[0]);
    if (!member?.birthday) return null;
    const age = Number(first.data.date.slice(0, 4)) - Number(member.birthday.slice(0, 4)) - (first.data.date.slice(5) < member.birthday.slice(5) ? 1 : 0);
    return { kind: "answerText", answer: make("answer", "eventAge", { text: `${member.name}は${dateLabel(first.data.date)}の誕生日で${age}歳になります。`, details: [`誕生日：${dateLabel(member.birthday)}`], answerMemberId: member.id, refs: [first], contextNote: `前の答えの「${member.name}の誕生日」（${dateLabel(first.data.date)}）について答えています。`, evidence: [source("メンバーのデータ（誕生日）")] }) };
  }
  // 「何歌ったの？」「誰とコラボしてた？」：テレビの予定なら、同じ日の音楽番組の出演の記録
  if (/何(を)?歌|なに(を)?歌|歌った曲|披露|何の曲|コラボ|共演|一緒に歌/.test(raw)) {
    const rows = events.flatMap((ref) => TV_APPEARANCES.filter((row) => row.date === ref.data.date && sameProgram(row.program, ref.data.title)));
    if (!rows.length) return null;
    const collab = /コラボ|共演|一緒に歌/.test(raw);
    const lines = rows.map((row) => {
      if (collab) {
        const list = (row.collabs ?? []).map(collabText).filter(Boolean);
        return `${dateLabel(row.date)}の「${row.program}」：${list.length ? list.join("・") : "コラボの記録なし"}`;
      }
      const songs = (row.songs ?? []).map((song) => `「${song.title}」`);
      return `${dateLabel(row.date)}の「${row.program}」：${songs.length ? songs.join("・") : "披露曲は確認できていません"}`;
    });
    const anyFact = rows.some((row) => (collab ? (row.collabs ?? []).length : (row.songs ?? []).length));
    const answer = make(anyFact ? "answer" : "notFound", "eventTv", {
      reason: anyFact ? undefined : "noData",
      text: `${collab ? "コラボ" : "歌った曲"}は、${lines.join("／")}です（音楽番組の出演記録）。`,
      refs: rows.map((row) => ({ type: REF_TYPE.TV, id: `${row.date}|${row.program}` })),
      contextNote: `前の答えの予定（${dateLabel(first.data.date)}の「${first.data.title}」）について答えています。`,
      evidence: [source("音楽番組の出演記録（披露曲が確認できたもの）")],
    });
    return { kind: "answerText", answer };
  }
  // 「それには誰が出る？」：予定の出演メンバー（予定の記録の memberIds）
  if (/誰が出|だれが出|出るのは誰|出演者|誰が出演/.test(raw) && events.length === 1) {
    const ids = (first.data.memberIds ?? []).filter((id) => MEMBER_BY_ID.has(id));
    const answer = ids.length
      ? make("answer", "eventMembers", { text: `${dateLabel(first.data.date)}の「${first.data.title}」に出るのは、${ids.map(nameOf).join("・")}です（公式の予定の記載）。`, answerMemberIds: ids, contextNote: "前の答えの予定について答えています。", evidence: [source("＝LOVE 公式サイトの予定")] })
      : make("notFound", "eventMembers", { reason: "noData", text: `${dateLabel(first.data.date)}の「${first.data.title}」の出演メンバーは、予定に書かれていません（＝LOVE としての出演の可能性があります）。`, contextNote: "前の答えの予定について答えています。" });
    return { kind: "answerText", answer };
  }
  // 「何時から？」：予定の時間（登録されているときだけ）
  if (/何時|時間|開演|開始/.test(raw) && events.length === 1) {
    if (!first.data.time) return { kind: "answerText", answer: make("notFound", "eventTime", { reason: "noData", text: `${dateLabel(first.data.date)}の「${first.data.title}」の時間は、アプリに登録されていません。`, contextNote: `前の答えの予定について答えています。`, evidence: [source("＝LOVE 公式サイトの予定")] }) };
    return { kind: "answerText", answer: make("answer", "eventTime", { text: `${dateLabel(first.data.date)}の「${first.data.title}」の時間は、${first.data.time}です（公式の予定の記載）。`, contextNote: `前の答えの予定について答えています。`, evidence: [source("＝LOVE 公式サイトの予定")] }) };
  }
  return null;
}
// 音楽番組のコラボの記録（{ title, with, kind }）
function collabText(entry) {
  if (typeof entry === "string") return entry;
  const title = entry.title ? `「${entry.title}」` : "";
  const partner = entry.with ? `${entry.with}` : "";
  const kind = entry.kind === "cover" ? "・カバー" : "";
  return `${title}${partner ? `（${partner}${kind}）` : ""}`;
}
// 予定の題名と音楽番組の名前が同じ番組か（「2025 FNS歌謡祭 第1夜」と「フジテレビ系列「2025 FNS歌謡祭 第1夜」」）
function sameProgram(program, title) {
  const a = String(program ?? "").normalize("NFKC").replace(/\s/g, "");
  const b = String(title ?? "").normalize("NFKC").replace(/\s/g, "");
  if (!a || !b) return false;
  if (b.includes(a) || a.includes(b)) return true;
  const core = a.replace(/^20\d{2}/, "").replace(/第\d夜|第[一二三]夜|\(.*?\)|（.*?）/g, "").slice(0, 6);
  return core.length >= 3 && b.includes(core);
}

// 放送局の名前（説明の文から探す）
const STATION_NAMES = /フジテレビ(TWO|ONE)?|日本テレビ|BS日テレ|テレビ朝日|TBS(テレビ)?|テレビ東京|BSフジ|BS11|NHK( WORLD-JAPAN)?|ニッポン放送|文化放送|TOKYO FM|FM NACK5|MBSラジオ|MBS|ABCテレビ|AT-X|Lemino|ABEMA|Artistspoken/;

// 記録の説明の文から、質問の言葉（漢字・カタカナ2文字以上）がすべて入っている文を引く（言いかえない）
function quoteFromRecords(refs, raw) {
  const words = (String(raw).normalize("NFKC").replace(/^(その|この)(CM|番組|ラジオ|作品|舞台|アニメ)の?/, "").match(/[一-龯々ァ-ヶー]{2,}/g) ?? []).map((word) => word.replace(/^(何|なん)/, "")).filter((word) => word.length >= 2 && !/^(誰|いつ|どこ|メンバー|ところ|こと|もの)$/.test(word));
  if (!words.length) return null;
  const rows = refs.map((ref) => ({ ref, record: recordOf(ref) })).filter((row) => row.record);
  for (const { ref, record } of rows) {
    const sentence = splitAfterMaru(String(record.description ?? "")).find((part) => words.every((word) => part.includes(word)));
    if (sentence) return make("answer", "refQuote", { guarded: true, text: `${labelOf(ref, record)}の記録には「${sentence.trim()}」と書かれています。`, refs: [ref], contextNote: `前の答えの${labelOf(ref, record)}について答えています。`, evidence: [source("記録の説明の文（そのまま引用）")] });
  }
  return make("notFound", "refQuote", { guarded: true, reason: "noData", text: `前の答えの記録（${rows.slice(0, 2).map(({ ref, record }) => labelOf(ref, record)).join("・")}）には、「${words.join("・")}」についての記載がありません。`, contextNote: "前の答えの記録について答えています。" });
}

// 参照の日付（並べる・月で絞るのに使う）
function dateOfRef(ref) {
  const record = recordOf(ref);
  return record?.date ?? record?.startDate ?? record?.sortKey ?? null;
}

// ---- 4. 事実を答える（CM・舞台・声優・個人活動・音楽番組の出演） ----
const FACT_TYPES = new Set([REF_TYPE.COMMERCIAL, REF_TYPE.STAGE, REF_TYPE.VOICE, REF_TYPE.ACTIVITY, REF_TYPE.TV, REF_TYPE.ANIME]);

function recordOf(ref) {
  if (ref.type === REF_TYPE.COMMERCIAL) return COMMERCIAL_BY_ID.get(ref.id);
  if (ref.type === REF_TYPE.STAGE) return STAGE_BY_ID.get(ref.id);
  if (ref.type === REF_TYPE.VOICE) return VOICE_BY_ID.get(ref.id);
  if (ref.type === REF_TYPE.ACTIVITY) return ACTIVITY_BY_ID.get(ref.id);
  if (ref.type === REF_TYPE.TV) return TV_BY_ID.get(ref.id);
  // アニメ（主題歌の記録）：声優の出演は voiceCast（casts と同じ形にして使う）
  if (ref.type === REF_TYPE.ANIME) {
    const entry = ANIME_BY_ID.get(ref.id);
    return entry ? { ...entry, title: entry.animeTitle, casts: entry.voiceCast ?? [] } : null;
  }
  return null;
}

function labelOf(ref, record) {
  if (ref.type === REF_TYPE.COMMERCIAL) return `${record.brand}の CM${record.title ? `「${record.title.replace(/^「|」$/g, "")}」` : ""}`;
  if (ref.type === REF_TYPE.TV) return `${fmt(record.date)}の「${record.program}」`;
  if (ref.type === REF_TYPE.ANIME) return `アニメ『${record.animeTitle}』`;
  return `「${record.title}」`;
}

// 放送の曜日・時間（説明文の「毎週日曜25:00〜25:30」などの部分をそのまま使う。言いかえない）
export function scheduleOf(activity) {
  // （js/qaMoreFacts.js の「イコラフ 放送 何曜」でも使う）
  const text = `${activity?.description ?? ""}`;
  const match = /(毎週|毎月|隔週)[^、。（）()]*?(\d{1,2}[:：]\d{2})(\s*[〜~～\-－]\s*(\d{1,2}[:：]\d{2}))?/.exec(text) ?? /(毎週|毎月|隔週)[^、。（）()]{0,8}?(月|火|水|木|金|土|日)曜(日)?/.exec(text);
  if (!match) {
    const sentence = splitAfterMaru(text).find((part) => /[月火水木金土日]曜/.test(part));
    return sentence ? { phrase: `「${sentence.trim()}」（説明文より）`, late: "" } : null;
  }
  const phrase = match[0].replace(/[：]/g, ":");
  const hour = Number(/(\d{1,2}):\d{2}/.exec(phrase)?.[1]);
  const late = Number.isFinite(hour) && hour >= 24 ? `（${hour}時は翌日の午前${hour - 24}時）` : "";
  return { phrase, late };
}

function castNames(record) {
  if (record.memberIds?.length) return record.memberIds.map(nameOf).filter(Boolean);
  if (record.casts?.length) return record.casts.map((cast) => nameOf(cast.memberId)).filter(Boolean);
  const ids = [record.memberId, ...(record.relatedMemberIds ?? [])].filter(Boolean);
  if (ids.length) return ids.map(nameOf).filter(Boolean);
  return [];
}

function answerFacts(refs, key, { topicMemberId, today, raw }) {
  let rows = refs.map((ref) => ({ ref, record: recordOf(ref) })).filter((row) => row.record);
  // 年の言葉（「2025年に務めたのは」）があれば、その年の記録だけ（日付・題・説明・期間に、その年があるもの）
  const year = /(20\d{2})年/.exec(String(raw ?? "").normalize("NFKC"))?.[1];
  if (year && rows.length >= 2) {
    const inYear = rows.filter(({ record }) => `${record.date ?? ""} ${record.startDate ?? ""} ${record.sortKey ?? ""} ${record.title ?? ""} ${record.description ?? ""} ${record.period ?? ""} ${record.yearLabel ?? ""}`.includes(year));
    if (inYear.length) rows = inYear;
  }
  if (!rows.length) return null;
  const subjectLabel = rows.length === 1 ? labelOf(rows[0].ref, rows[0].record) : `${rows.length}件`;
  const lines = [];
  let found = 0;
  for (const { ref, record } of rows) {
    const label = labelOf(ref, record);
    if (key === "role") {
      const casts = record.casts ?? [];
      const mine = topicMemberId ? casts.filter((cast) => cast.memberId === topicMemberId) : casts;
      const roleText = mine.filter((cast) => cast.role).map((cast) => `${casts.length > 1 || !topicMemberId ? `${nameOf(cast.memberId)}は` : ""}${cast.role}`).join("、");
      const activityRole = ref.type === REF_TYPE.ACTIVITY || ref.type === REF_TYPE.COMMERCIAL ? /([^、。「」（）\s]{1,16})役/.exec(record.description ?? "")?.[1] : null;
      if (roleText) { lines.push(`${label}：${roleText}`); found += 1; }
      else if (activityRole) { lines.push(`${label}：${activityRole}役（説明文より）`); found += 1; }
      else lines.push(`${label}：役名は登録されていません`);
    } else if (key === "weekday" || key === "time") {
      const schedule = ref.type === REF_TYPE.ACTIVITY ? scheduleOf(record) : null;
      if (schedule) { lines.push(`${label}：${schedule.phrase}${schedule.late}`); found += 1; }
      else lines.push(`${label}：放送の曜日・時間は登録されていません`);
    } else if (key === "station") {
      const station = ref.type === REF_TYPE.TV ? record.station : STATION_NAMES.exec(`${record.description ?? ""}`)?.[0] ?? null;
      if (station) { lines.push(`${label}：${station}`); found += 1; }
      else lines.push(`${label}：放送局は登録されていません`);
    } else if (key === "cast") {
      const names = castNames(record);
      const group = ref.type === REF_TYPE.COMMERCIAL && record.isGroup ? "＝LOVE（グループ）" : null;
      const coStars = record.coStars ? `・共演：${record.coStars}` : "";
      if (names.length || group) { lines.push(`${label}：${group ?? names.join("・")}${coStars}`); found += 1; }
      else lines.push(`${label}：出演者は登録されていません`);
    } else if (key === "collab" && ref.type === REF_TYPE.TV) {
      const list = (record.collabs ?? []).map(collabText).filter(Boolean);
      if (list.length) { lines.push(`${label}：${list.join("・")}`); found += 1; }
      else lines.push(`${label}：コラボの記録はありません`);
    } else if (key === "songs" && ref.type === REF_TYPE.TV) {
      const songs = (record.songs ?? []).map((song) => `「${song.title}」`);
      if (songs.length) { lines.push(`${label}：${songs.join("・")}`); found += 1; }
      else lines.push(`${label}：披露曲は確認できていません`);
    } else if (key === "cmCoStar" && ref.type === REF_TYPE.COMMERCIAL) {
      const described = [...String(record.description ?? "").matchAll(/(?:キャラクター)?[「『]([^」』]+)[」』]と共演/g)].map((match) => match[1]);
      const coStars = [record.coStars, ...described].filter(Boolean);
      if (coStars.length) { lines.push(`${label}：${coStars.join("・")}`); found += 1; }
      else lines.push(`${label}：共演の記録はありません`);
    } else if (key === "kind" && ref.type === REF_TYPE.COMMERCIAL) {
      lines.push(`${label}：${record.kind ?? "種類の登録なし"}`);
      if (record.kind) found += 1;
    } else if (key === "venue" && ref.type === REF_TYPE.STAGE) {
      if (record.period) { lines.push(`${label}：${record.period}`); found += 1; }
      else lines.push(`${label}：会場は登録されていません`);
    } else if (key === "venue" && ref.type === REF_TYPE.ACTIVITY) {
      // 【R18】個人活動（ソロコンサートなど）の会場：説明文の、会場を書いた文
      const sentence = (String(record.description ?? "").match(/[^。]*。|[^。]+$/g) ?? []).find((part) => /で開催|会場|ホール|劇場|アリーナ|スタジアム|センター|ボール|ドーム|球場|フィールド|マラソン|大会/.test(part));
      if (sentence) { lines.push(`${label}：「${sentence.trim()}」（説明文より）`); found += 1; }
      else lines.push(`${label}：会場は登録されていません`);
    } else if (key === "frequency" && ref.type === REF_TYPE.ACTIVITY) {
      const sentence = splitAfterMaru(String(record.description ?? "")).find((part) => /月\d回|月[一二]回|毎週|隔週|毎月|月1|月2/.test(part));
      if (sentence) { lines.push(`${label}：「${sentence.trim()}」（説明文より）`); found += 1; }
      else lines.push(`${label}：放送の回数は登録されていません`);
    } else if (key === "status" && ref.type === REF_TYPE.ACTIVITY) {
      const ended = /ended|past/.test(record.status ?? "");
      lines.push(`${label}：${ended ? `終了${record.endDate ? `（${fmt(record.endDate)}）` : ""}` : record.status === "ongoing" ? "続いています（登録上）" : record.status === "upcoming" ? "これから始まります（登録上）" : "今の状況は登録上はっきりしません"}`);
      found += 1;
    } else {
      // いつ・そのほか：日付
      const date = ref.type === REF_TYPE.COMMERCIAL ? record.date ?? record.startDate : ref.type === REF_TYPE.TV ? record.date : ref.type === REF_TYPE.ACTIVITY ? record.startDate : null;
      const when = ref.type === REF_TYPE.STAGE ? record.period ?? record.yearLabel : ref.type === REF_TYPE.VOICE ? record.yearLabel : ref.type === REF_TYPE.ANIME ? record.broadcast ?? record.year : date ? fmt(date) : null;
      const range = ref.type === REF_TYPE.ACTIVITY && record.endDate && record.endDate !== date ? `〜${fmt(record.endDate)}` : ref.type === REF_TYPE.ACTIVITY && date && !record.endDate ? "〜" : "";
      if (when) { lines.push(`${label}：${when}${range}${ref.type === REF_TYPE.COMMERCIAL ? "（公開・発表の日）" : ""}`); found += 1; }
      else lines.push(`${label}：日付は登録されていません`);
    }
  }
  const keyLabel = { frequency: "放送の回数", cmCoStar: "共演", collab: "コラボ", role: "役名", weekday: "放送の曜日", time: "放送の時間", station: "放送局", cast: "出演者", songs: "披露した曲", kind: "CMの種類", venue: "期間・会場", status: "今の状況", date: "時期" }[key] ?? "時期";
  const evidenceLabel = { anime: "＝LOVE の紹介（アニメの主題歌）", commercial: "CM・企業コラボの記録", stage: "舞台の出演記録", voice: "声優の出演記録", activity: "個人活動の記録", tv: "音楽番組の出演記録" }[rows[0].ref.type];
  if (!found) {
    return make("notFound", "refFacts", { reason: "noData", subjectLabel, text: `${subjectLabel}の${keyLabel}は、アプリに登録されていません。`, details: lines.slice(0, 8), evidence: [source(evidenceLabel)] });
  }
  // 3件までは答えの文に書く（それより多いときは件数と詳しい一覧）
  const text = rows.length === 1 ? `${lines[0].replace(/^(.*?)：/, "$1の" + keyLabel + "は、")}です。`.replace(/。です。$/, "です。") : rows.length <= 3 ? `${keyLabel}は、${lines.join("／")}です。` : `${subjectLabel}の${keyLabel}です。`;
  const handled = [...new Set(rows.map((row) => (row.ref.type === REF_TYPE.COMMERCIAL ? "commercial" : row.ref.type === REF_TYPE.ANIME ? "themeSong" : null)).filter(Boolean))];
  // 出演者を答えたときは、その人たちを答えの人として覚える（「その中で年上は？」）
  const castIds = key === "cast" ? [...new Set(rows.flatMap(({ record }) => (record.memberIds?.length ? record.memberIds : record.casts?.length ? record.casts.map((cast) => cast.memberId) : [record.memberId, ...(record.relatedMemberIds ?? [])]).filter((id) => MEMBER_BY_ID.has(id))))] : [];
  return make("answer", "refFacts", { handled, subjectLabel, answerMemberIds: castIds, text, details: rows.length <= 3 ? [] : lines.slice(0, 8), refs: rows.map((row) => row.ref), evidence: [source(evidenceLabel)] });
}

// 【R17】答えに実際に使った記録の名前（根拠の欄の「使った記録」。関連するだけの情報とは分けて見せる）
export function describeUsedRecords(refs) {
  const labels = [];
  for (const ref of refs ?? []) {
    if (labels.length >= 4) break;
    const record = recordOf(ref);
    if (record) {
      const label = labelOf(ref, record);
      labels.push(/^「[^「」]*」$/.test(label) ? label.slice(1, -1) : label);
    }
    else if (ref.type === REF_TYPE.EVENT && ref.data?.title) labels.push(`${fmt(ref.data.date)}「${ref.data.title}」`);
  }
  const more = (refs ?? []).length > labels.length && labels.length ? ` ほか${(refs ?? []).length - labels.length}件` : "";
  return labels.length ? [...new Set(labels)].join("／") + more : null;
}

// 人の答えの参照（答えの関数が自分で書く。id は members.js の id）
export const memberRefs = (ids) => (ids ?? []).filter(Boolean).map((id) => ({ type: REF_TYPE.MEMBER, id }));
export const activityRefs = (list) => (list ?? []).map((activity) => ({ type: REF_TYPE.ACTIVITY, id: activity.id }));
