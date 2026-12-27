// 「質問AI」（アプリ内の情報から答える）の中心（2026-11-03新設・R11-C）。DOM に触れない（tests.html から直接テストする）。
//
// 【方式】生成 AI は使わない（比較と理由は renewal-notes/r11-qa.md）。端末の中だけで動き、質問を外に送らず、保存もしない。
//   1. 質問を正規化（js/qaText.js：かな・全角半角・異体字・漢数字・序数）
//   2. 既存データから組み立てた辞書（メンバー・曲・作品・特典映像の言葉）で、固有名詞を長い順に見つける
//   3. 聞き方の言葉（js/data/qaPhrases.js）で「何を聞いているか」（型）を決める
//   4. 型ごとの回答関数が、データを読んで答えを作る（文は決まった形に値を入れるだけ。作り話をしない）
//   5. 答えられないときは「現在登録されている情報では確認できません」。読み取れないときは候補を出す
//
// 【答えの形】answerQuestion(text) の戻り値
//   status   … "answer"（答えた）／"candidates"（解釈が複数・候補）／"notFound"（型は分かったがデータに無い）／
//               "refuse"（推測・主観になるので答えない）／"unknown"（質問を読み取れない）
//   text     … 短い答え（1〜2文）
//   details  … 詳しい行（数行まで）
//   evidence … 根拠（どのデータか・確認日・出典の URL）
//   links    … アプリの中の開く先（target は全体検索と同じ形。main.js の openSearchTarget で開く）
//   candidates … 候補（question を押すと、その質問で聞き直す／target があればそのページを開く）
import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { MEMBER_ACTIVITIES, ACTIVITY_TYPE, ACTIVITY_STATUS } from "./data/memberActivities.js";
import { LIVE_EVENTS, LIVE_STATUS } from "./data/liveHistory.js";
import { TV_VARIETY_RECORDS, TV_VARIETY_REGULARS, TV_VARIETY_CHECKED_DATE } from "./data/tvVariety.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { COMMERCIALS } from "./data/commercials.js";
import { getMemberCommercials } from "./commercialsSection.js";
// 【R12】「どんな人？」の「今の主な活動」は、個人ページと同じ選び方（js/membersScreen.js）で選ぶ（答えと個人ページを食い違わせない）
import { isCurrentActivity, sortActivitiesByDateDesc, CURRENT_ACTIVITY_LIMIT } from "./membersScreen.js";
import { getMemberActivities } from "./memberUtils.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { CD_BONUS_WORKS, CD_BONUS_CHECKED_AT } from "./data/cdBonus.js";
import { UPCOMING_RELEASE } from "./data/upcomingRelease.js";
import { QA_MEMBER_NAME_PARTS, QA_INTENT_PHRASES, QA_BONUS_CATEGORY_WORDS, QA_FILLER_WORDS } from "./data/qaPhrases.js";
import { normalizeQuestion, normalizeTerm, normalizePhrases, includesAny, extractWorkNumber, extractYear, extractTypeLetter } from "./qaText.js";
import { cdBonusCategoryLabel, cdBonusWorkLabel, filterCdBonusVideos, describeCdBonusType, CD_BONUS_ALL } from "./cdBonusModel.js";
import { YOUTUBE_DATA_STATE, getYoutubeAppearanceSnapshot } from "./youtubeAppearanceData.js";
// 【v466 pp13】YouTube の機能の同意の印（同意の前は、出演図鑑のデータを読んでいないので、同意の理由で答える）
import { hasYoutubeConsent } from "./youtubeConsentState.js";
import { isConfirmedAppearance, allAppearingMemberIds, youtubeVideoYear } from "./youtubeAppearancesModel.js";
import { getQaNewsSnapshot, QA_NEWS_STATE } from "./qaNewsBridge.js";
// 【2026-11-24追加】＝LOVEカレンダー（公式 SCHEDULE）から予定に答える
import { detectCalendarQuestion, answerCalendarQuestion, calendarKindOf } from "./qaCalendar.js";
import { loadCalendarData, getCalendarSnapshot } from "./calendarData.js";
import { describeTime, resolveDateRange } from "./calendarModel.js";
// 【2026-12-02追加】予定の名前（会場・番組）で探す（「東京ドームいつ？」）
import { detectEventQuery, answerEventQuery, CALENDAR_UNAVAILABLE_TEXT, findEventAlias, containsWord, isOtherGroupOnly, shortAsciiWordOk } from "./qaEventSearch.js";
// 【2026-12-02 R14】条件を組み合わせた質問（一番・どっち・一覧・年で絞る）と、会話の続き
import { answerStructuredQuestion } from "./qaStructured.js";
import { answerSetlistQuestion, answerSetlistForPerformances, answerShowSongFilter, setlistPerformanceLabel, setlistPerformanceTitle } from "./qaSetlist.js";
import { answerMemberSungSongs, answerMemberSoloSetlist } from "./qaMemberSongs.js";
import { findUnhandledCondition, findUncoveredCondition, findAnswerTypeMismatch, findBroadIntentLeftover, MEMBER_ATTRIBUTE_WORDS } from "./qaGuards.js";
import { LIVE_SHOWS } from "./qaLiveShows.js";
const LIVE_SHOWS_FOR_QA = () => LIVE_SHOWS;
import { setBoundShow, readLatestLiveSetlist } from "./qaLiveShows.js";
import { setSetlistFilterToday, singersInNote, answerSoloCovers, expandLiveShortNames, answerSongInShow, SONG_IN_SHOW_ASK } from "./qaSetlist.js";
import { answerReleaseQuestion } from "./qaRelease.js";
import { answerBeginnerQuestion } from "./qaBeginner.js";
import { answerRoleQuestion } from "./qaRoles.js";
import { answerHistoryQuestion, rewriteHistoryFollowUp, rewriteHistoryShowPhrase } from "./qaHistory.js";
import { answerCenterFacts, rewriteCenterFollowUp, asksAllMembersCenter } from "./qaCenterFacts.js";
import { centerEstimateMark, CENTER_ESTIMATE_HINT, classifyCenter, memberCenterCountingNote, centerAllBasisNote, CENTER_ALL_RULE_TEXT, isCenterAllConfirmed } from "./centerChart.js"; // 【v449 center2】推定のセンターの［推定］
import { quoteTitle } from "./titleQuote.js";
import { answerMemberActivityQuestion } from "./qaActivities.js";
import { answerTvSongStats } from "./qaTvSongs.js";
import { resolveSongPhrase } from "./qaSongPaths.js";
import { liveShowByKey, liveShowOfPerformance, matchLiveShows, selectShowPerformances, describeMissingSetlist, asksShowVideo, answerShowVideos, describeShow, dayAsked, liveShowItems } from "./qaLiveShows.js";
// 【2026-12-02 R15】条件を独立して取り出して組み合わせる・メンバーの登録の文を言葉で探す
import { answerByConditions, extractQaPeriod, BIRTHPLACE_NOTE, filterMembersByQuestion, setMemberRecordLookup } from "./qaConditions.js";
import { answerMembersByText, answerMemberText } from "./qaMemberText.js";
import { findRelatedInfo } from "./qaRelated.js";
// 【2026-12-02 R16】前の答えの一覧を引き継ぐ会話
import { memberItems, workItems as workItemsBase } from "./qaResultSet.js";
import { performanceItems } from "./qaResultSet.js";
import { detectResultOp, applyResultOp, makeResultSet, liveItems, songItems, videoItems, setlistSongItems, itemLine, formatResultDate, RESULT_TYPE_LABELS, tvItems, stageItems, commercialItems } from "./qaResultSet.js";
import { CD_SALES_SINGLES, CD_SALES_CHECKED_AT, SONG_RECORDS } from "./data/cdSales.js";
import { refsFromAnswer, rememberRefTurn, resolveRefFollowUp, resolvePendingChoice, activityRefs, describeUsedRecords, pickMemberByWord } from "./qaRefs.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { answerSongConditions, answerSalesConditions, extractSongConstraints } from "./qaSongFilter.js";
import { canonicalizeQuestion, readTitleContains } from "./qaFrame.js";
import { readTopicShift, readUnresolvedPointer } from "./qaTopicShift.js";
import { answerMvQuestion, MV_WORD, readMvRelation, filterSongsByMvRelation, mvRelationLine, MV_RELATION_LABELS, MV_LEDGER_EVIDENCE, mvPublishedAt, answerMvPlace } from "./qaMv.js";
import { readArithFrame, answerArithFrame, rewriteYearHop, readAggregate, answerAggregate } from "./qaArith.js";
import { resolveSortList, resolveOrdinalReference, resolveSlotRetry, pickOtherOne, resolvePickByProperty, resolveSuperlativeThenAsk, rewriteWithPreviousSubject, resolveEachOfList, resolvePerformancePick } from "./qaDialogFrame.js";
import { answerCompareNamed, readCompareAttribute, compareTwo, splitSortClause, sortMembersByAttribute } from "./qaCompare.js";
import { readMembershipSetOp, readLiveSetOp, readSetOp, answerSetOp, readRelativeRelease, answerRelativeRelease } from "./qaSetOps.js";
import { findAnswerKindMismatch } from "./qaAnswerKind.js";
import { splitMultiAsk } from "./qaMultiAsk.js";
import { splitChainQuestion, chainAnchorOf } from "./qaChain.js";
import { readConditionEdit, applyConditionEdit, readTopicReturn } from "./qaCondEdit.js";
import { ensureDialog, buildAnswerFrame, recordDialogTurn, clarifyCandidatesOf, resolveClarifyReply, markClarifyChosen, rewriteCandidateSet, findBackReference, splitClarifyReplyTail } from "./qaDialog.js";
import { answerMoreFacts } from "./qaMoreFacts.js";
import { resolveMemberPhrase, findRecordsByName } from "./qaPeoplePaths.js";
import { answerProductionCast, answerGroupPrograms, answerSisterGroups } from "./qaGroupFacts.js";
import { GROUP_ACTIVITIES as GROUP_ACTIVITIES_FOR_QA } from "./data/groupActivities.js";
import { createQaConversation, resetQaConversation, rememberQaTurn, stripFollowUpLead, bareSubjectText, anchorDirection, QA_SUBJECT_KIND } from "./qaConversation.js";
import { APPEARANCE_STATUS } from "./youtubeAppearanceClassifier.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { normalizeSearchText, findApproximateSubstring } from "./searchNormalize.js";
import { computeAge } from "./memberAge.js";
import { buildQaActions, answerNavigationRequest } from "./qaActions.js";
// 【v437 海外の聖地】海外の聖地・海外で撮影した MV・海外のライブ（js/qaSeichiOverseas.js）
import { answerSeichiOverseas } from "./qaSeichiOverseas.js";
import { deriveAnswerSources } from "./qaSources.js";
import { answerV446Fallback, readBackRefList, pickBackRefSet, listFromAnswerText } from "./qaV446Ops.js";
import { answerMemberMetric, compareDisplayFor, BARE_COUNT_REF } from "./qaMemberMetric.js";
import { readQuestionStructure, compactStructure } from "./qaQuestionStruct.js";
import { attachAnswerDisplay } from "./qaAnswerDisplay.js";
// 【v446 qa2】前の一覧を使って答えた答え（さっきの一覧に戻すと、二重に絞ってしまう）
const V446_LIST_INTENTS = new Set(["resultPick", "resultFilter", "resultEach", "resultCount", "listCompare", "slotListFilter", "memberChoice", "centerOfSongs", "centersOfSongs", "setOp"]);
import { answerStatusQuestion, readStatusAsk, statusLeadForRefs } from "./qaStatus.js";
import { answerSeichiQuestion, resolvePlacePointer } from "./qaSeichiAsk.js";
// 【v441】使い方の案内・聖地のおすすめ（js/qaGuideRequest.js）
import { answerQaGuideRequest } from "./qaGuideRequest.js";
// 【2026-12-06 v439】言い換えを標準の言い方に直して聞き直す（見つけられなかったときだけ）
import { answerWithParaphraseRetry } from "./qaParaphrase.js";
import { answerWithContextCarry } from "./qaContextCarry.js";
import { answerAppGuideEntry, readAppGuideFollowUp } from "./qaAppGuide.js";
import { answerRecordSearch } from "./qaRecordSearch.js";
import { verifyAskedAttribute } from "./qaV447Verify.js";
import { answerListCompare, listCompareReplaceable } from "./qaListCompare.js";
import { markConversation, adoptAnswer } from "./qaR30State.js";
import { resolveSlotQuestion, resolveSameCarry, recordSlotTurn, answerMentionsSlot, cloneConversationState, restoreConversationState, canonicalizeQuestion as canonicalizeSlotQuestion, answerSlotListFilter, answerSlotComparative, normalizeSlotText } from "./qaSlotFrame.js";
import { extendAnswerWithMemberAttribute } from "./qaR30Hop.js";
import { answerSeichiFact, readSeichiFactAspects, shouldUseSeichiFact, rememberSeichiFactSpots } from "./qaSeichiFacts.js";
import { answerMemberCommon, answerMemberGroups } from "./qaMemberCommon.js";
import { answerMemberSetQuestion, answerJointRecords } from "./qaMemberSets.js";
import { findClausePivots, resolveClauseChain, askedKindOfPivots, providesKind } from "./qaClauseChain.js";
import { answerLiveFact, resolveLiveEvents } from "./qaRecords.js";
// 【v460 qa9】MV・公式動画図鑑／MVメモリアル／今日はイコラブの何の日？／最近追加した聖地（js/qaV460.js）
import { answerV460Question, officialLiveVideoNote } from "./qaV460.js";
// 【v461 qa10】メンバーが中心の公式動画・センター曲の公式動画・公演の公式映像（js/qaV461.js）
import { answerV461Question, todayReleaseExtras } from "./qaV461.js";
// 【v463 qa11】MV ギャラリー（最近公開された公式動画・何万回以上の MV・最近の再生記念・曲の MV を見たい）（js/qaV463.js）
import { answerV463Question } from "./qaV463.js";
// 【v468 q15】MV の再生回数 TOP30（「一番再生されているMVは？」「とくべチュは何位？」）。順位は js/mvViewTop30.js だけで決める
import { answerMvTop30Question } from "./qaMvTop30.js";
import { answerSetlistRelation, answerPerformanceSetOp, answerPerformanceList, answerSongPositionPerformances, answerSetlistCompare, answerSetlistOnly, clarifySetlistDay } from "./qaSetlistRel.js";
// 【2026-12-08 v444】並べかえ・メンバーの年齢順・場所の入れかえ（js/qaFollowOps.js）
import { readDateOrder, isBareOrderRequest, answerOrderedResultSet, answerMemberOrder, readBarePlace, swapPlaceInQuestion, canonicalPlaceMvQuestion, answerMemberSns, answerGroupLinks, rewriteOshiQuestion } from "./qaFollowOps.js";
import { hasSongRelationPhrase } from "./qaSongFilter.js";
import { answerListOperation } from "./qaListOps.js";
import { nextExprChain, readRebuildRequest, readSingularPointerOnList, readFragmentCompletion, resolveInlineCorrection } from "./qaExprChain.js";
import { findWorkMention, replaceWorkMention, worksContainingWord, WORK_TITLE_BY_ID } from "./qaWorkTitles.js";
import { answerWorkAsk, answerCareerList, workCandidateQuestions, answerMagazineAsk, answerSportTv, candidateFitsMembers, answerWorkSetOp, answerRoleAsk, answerSoloAsk, answerActivityKindAsk, magazineContextWins, magazineSongClarify, voiceCastKind, voiceKindsAsked, voiceCastMatches, NAMED_ROLE_ASK } from "./qaWorkAsk.js";

export const QA_STATUS = Object.freeze({ ANSWER: "answer", CANDIDATES: "candidates", NOT_FOUND: "notFound", REFUSE: "refuse", UNKNOWN: "unknown" });
export const QA_NOT_FOUND_TEXT = "現在登録されている情報では確認できません。";
export const QA_SCOPE_NOTE = "アプリに登録された情報だけで答えています。登録に無いことは、実際に無かったという意味ではありません。";

const P = Object.fromEntries(Object.entries(QA_INTENT_PHRASES).map(([key, list]) => [key, normalizePhrases(list)]));
const FILLERS = normalizePhrases(QA_FILLER_WORDS).sort((a, b) => b.length - a.length);
const BONUS_CATEGORY_WORDS = Object.entries(QA_BONUS_CATEGORY_WORDS).map(([id, list]) => ({ id, words: normalizePhrases(list) }));

// ===== 小さな道具 =====

export function getTodayInJapan(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

export function formatQaDate(dateText) {
  const [year, month, day] = String(dateText ?? "").split("-").map(Number);
  if (!year) return "";
  if (!month) return `${year}年`;
  if (!day) return `${year}年${month}月`;
  return `${year}年${month}月${day}日`;
}

function joinNames(list, limit = 6) {
  const shown = list.slice(0, limit).join("・");
  return list.length > limit ? `${shown} ほか${list.length - limit}件` : shown;
}

// 【2026-12-02】年齢は個人ページと同じ計算（js/memberAge.js）
function ageOn(birthday, today) {
  return computeAge(birthday, today);
}

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const PROFILE_BY_ID = new Map(MEMBER_PROFILES.map((profile) => [profile.memberId, profile]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
// 【v451 report】音楽番組の記録（tvAppearances）の曲名は資料の書き方のまま。曲 ID があれば今の曲名（songs.js。公式の CD 表記）で答える
const tvSongTitle = (entry) => SONG_BY_ID.get(entry?.songId)?.title ?? entry?.title;
const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
const nameOf = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? null;
const SINGLES = CD_BONUS_WORKS.filter((work) => work.kind === "single").sort((a, b) => a.number - b.number);
const MAX_SINGLE = SINGLES.at(-1)?.number ?? 0;

function evidence(label, { checkedAt = null, urls = [] } = {}) {
  return { label, checkedAt, urls: (urls ?? []).filter(Boolean).slice(0, 4) };
}

function result(status, intent, fields = {}) {
  return { status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], note: QA_SCOPE_NOTE, ...fields };
}

function notFound(intent, text, fields = {}) {
  return result(QA_STATUS.NOT_FOUND, intent, { text: text ? `${text}` : QA_NOT_FOUND_TEXT, ...fields });
}

const memberLink = (memberId) => ({ label: `${nameOf(memberId)}の個人ページ`, target: { kind: MEMBER_BY_ID.get(memberId)?.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId } });
const workLink = (workId) => {
  const work = WORK_BY_ID.get(workId);
  return { label: work ? `${cdBonusWorkLabel(work)}「${work.title}」の作品ページ` : "作品ページ", target: { kind: "work", workId } };
};
const cdBonusLink = (workId, typeId = null, videoId = null, label = null) => {
  const work = WORK_BY_ID.get(workId);
  return { label: label ?? `CD・特典映像図鑑で「${work?.title ?? ""}」を見る`, target: { kind: "cdBonus", workId, typeId, videoId } };
};
// 【v448 center】「君と私の歌」のように「」付きの曲名を二重に囲まない
const songLink = (songId) => ({ label: `楽曲一覧で${quoteTitle(SONG_BY_ID.get(songId)?.title ?? "")}を見る`, target: { kind: "song", songId } });

// ===== 辞書（既存のデータから組み立てる） =====

function memberTerms(member) {
  const parts = QA_MEMBER_NAME_PARTS[member.id] ?? {};
  const profile = PROFILE_BY_ID.get(member.id);
  const terms = [member.name, member.reading, parts.family, parts.given, parts.familyReading];
  if (parts.givenReadingSafe) terms.push(parts.givenReading);
  // 【R15】名前の読み＋「ちゃん」（「あんなちゃん」「さなちゃん」）。読みだけでは普通の言葉と取り違えるが、「ちゃん」付きなら人の名前
  if (parts.givenReading) terms.push(`${parts.givenReading}ちゃん`);
  // 【R18】1文字の名前（「瞳」）も「ちゃん」「さん」付きなら人の名前（「瞳ちゃん」）
  if (parts.given && parts.given.length === 1) terms.push(`${parts.given}ちゃん`, `${parts.given}さん`);
  (profile?.nicknames ?? []).forEach((nickname) => terms.push(nickname.text));
  return terms.filter(Boolean);
}

// 曲：曲名・読み・別名。「＝LOVE」（1st の表題曲）は、グループ名と区別できないので「」付きのときだけ（下の findSongs）
// 【R22】質問AI だけで使う曲の略し方（ファンの言い方・音声入力。曲のデータの事実は変えない）
const QA_SONG_SHORT_NAMES = {
  "tokubechu-shite": ["とくべチュ", "とくべちゅ"],
  "koi-hajimemashita": ["恋はじ", "こいはじ"],
  "teokure-caution": ["手遅れコーション"],
  "want-you-want-you": ["ワンチューワンチュー", "わんちゅーわんちゅー"],
  "todoite-love-you": ["届いてラブユー"],
  "bpm170-no-kimi-e": ["BPM170のきみへ"],
  "24-7": ["トゥエンティフォーセブン", "トゥエンティーフォーセブン"],
  "oneesan-ja-dame-desuka": ["おねダメ"],
};
function songTerms(song) {
  const aliases = (song.searchAliases ?? []).flatMap((alias) => (typeof alias === "string" ? [alias] : [alias.text, alias.reading]));
  return [song.title, song.searchReading, ...aliases, ...(QA_SONG_SHORT_NAMES[song.id] ?? []), ...kanjiReadingVariants(song.title, song.searchReading)].filter(Boolean);
}

// 【2026-12-03・音声入力の言い方】曲名の漢字のかたまりの一部だけをひらがなにした言い方
// （「絶対アイドルやめないで」「ぜったいアイドル辞めないで」）も、曲名として読めるようにする。
// 音声入力やスマホの変換では、漢字とかなが混ざった形になりやすいため（読みだけ・曲名どおりの形は前から読める）。
// 曲名と読み（songs.js の searchReading）を、かなの部分で突き合わせて、漢字のかたまりごとの読みを決める。
// 英字・数字・記号を含む部分がある曲名や、突き合わせで読みが決まらない曲名は作らない（推測で言い方を増やさない）。
const KANJI_RUN_PATTERN = /[一-鿿々]+|[^一-鿿々]+/gu;
const IS_KANJI_RUN = /^[一-鿿々]/u;
const toHiraganaText = (text) => text.replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
export function kanjiReadingVariants(title, reading) {
  if (!title || !reading) return [];
  const runs = String(title).match(KANJI_RUN_PATTERN) ?? [];
  const kanjiIndexes = runs.map((run, index) => (IS_KANJI_RUN.test(run) ? index : -1)).filter((index) => index >= 0);
  if (kanjiIndexes.length === 0 || kanjiIndexes.length > 4) return [];
  const read = toHiraganaText(String(reading).normalize("NFKC")).replace(/[\s、。・，．！？!?「」『』]/g, "");
  if (/[^ぁ-ゖー]/.test(read)) return [];
  const kanaOf = runs.map((run) => (IS_KANJI_RUN.test(run) ? null : toHiraganaText(run.normalize("NFKC")).replace(/[\s、。・，．！？!?「」『』]/g, "")));
  if (kanaOf.some((kana) => kana !== null && /[^ぁ-ゖー]/.test(kana))) return [];
  // かなの部分を読みの中の同じ位置に当て、間の漢字のかたまりの読みを決める（後戻りあり。最初に全部が合った当て方を使う）
  const assigned = [];
  const align = (index, position) => {
    if (index === runs.length) return position === read.length;
    if (kanaOf[index] !== null) {
      return read.startsWith(kanaOf[index], position) && align(index + 1, position + kanaOf[index].length);
    }
    for (let length = 1; position + length <= read.length && length <= runs[index].length * 4; length += 1) {
      assigned[index] = read.slice(position, position + length);
      if (align(index + 1, position + length)) return true;
    }
    return false;
  };
  if (!align(0, 0)) return [];
  const variants = [];
  for (let mask = 1; mask < 1 << kanjiIndexes.length; mask += 1) {
    const replace = new Set(kanjiIndexes.filter((_, bit) => mask & (1 << bit)));
    variants.push(runs.map((run, index) => (replace.has(index) ? assigned[index] : run)).join(""));
  }
  return variants;
}

let lexicon = null;
function getLexicon() {
  if (lexicon) return lexicon;
  const entries = [];
  MEMBERS.forEach((member) => {
    memberTerms(member).forEach((term) => {
      const loose = normalizeTerm(term);
      const strict = normalizeTerm(term, { loose: false });
      if (loose.length >= 2) entries.push({ kind: "member", id: member.id, loose, strict });
    });
  });
  SONGS.forEach((song) => {
    if (song.id === "love") return;
    songTerms(song).forEach((term) => {
      const loose = normalizeTerm(term);
      // 「LOVE」だけの別名などは、グループ名と区別できないので使わない
      if (loose.length >= 2 && loose !== "love") entries.push({ kind: "song", id: song.id, loose, strict: loose });
    });
  });
  // 作品名が曲名と違う作品（アルバム「全部、内緒。」）
  CD_BONUS_WORKS.filter((work) => !SONGS.some((song) => song.workId === work.workId && normalizeTerm(song.title) === normalizeTerm(work.title))).forEach((work) => {
    const loose = normalizeTerm(work.title);
    if (loose.length >= 2) entries.push({ kind: "work", id: work.workId, loose, strict: loose });
  });
  lexicon = entries.sort((a, b) => b.loose.length - a.loose.length);
  return lexicon;
}

// 1文字の愛称（辞書には入れない。parseQuestion で質問の頭だけ見る）
const SINGLE_CHAR_NICKNAMES = MEMBER_PROFILES.flatMap((profile) => (profile.nicknames ?? []).filter((nickname) => [...nickname.text].length === 1).map((nickname) => ({ text: nickname.text, memberId: profile.memberId })));

// 質問の中の固有名詞を、長い順・重ならないように見つける
function findEntities(loose, strict) {
  const hits = [];
  getLexicon().forEach((entry) => {
    let index = loose.indexOf(entry.loose);
    while (index !== -1) {
      hits.push({ ...entry, start: index, end: index + entry.loose.length });
      index = loose.indexOf(entry.loose, index + 1);
    }
  });
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const taken = [];
  const accepted = [];
  hits.forEach((hit) => {
    const overlapsOther = taken.some((span) => hit.start < span.end && span.start < hit.end && !(span.start === hit.start && span.end === hit.end));
    if (overlapsOther) return;
    if (!taken.some((span) => span.start === hit.start && span.end === hit.end)) taken.push({ start: hit.start, end: hit.end });
    accepted.push(hit);
  });
  // 同じ場所に複数のメンバー（「さいとう」「斎藤」）：異体字をそろえない形でぴったり当たる人がいれば、その人だけ
  const bySpan = new Map();
  accepted.forEach((hit) => {
    const key = `${hit.start}:${hit.end}:${hit.kind}`;
    if (!bySpan.has(key)) bySpan.set(key, []);
    bySpan.get(key).push(hit);
  });
  const groups = [...bySpan.values()].map((group) => {
    const ids = [...new Set(group.map((hit) => hit.id))];
    if (ids.length > 1 && group[0].kind === "member") {
      const strictIds = [...new Set(group.filter((hit) => strict.includes(hit.strict)).map((hit) => hit.id))];
      if (strictIds.length === 1) return { kind: "member", ids: strictIds, start: group[0].start, end: group[0].end, term: group[0].loose };
    }
    return { kind: group[0].kind, ids, start: group[0].start, end: group[0].end, term: group[0].loose };
  });
  return groups.sort((a, b) => a.start - b.start);
}

// 曲名の頭（3文字以上）で、1曲だけに決まるときだけ返す（2曲以上・短すぎるときは返さない＝推測しない）
// 1文字の助詞では言葉の途中を切らない（「ラストノート」を「らすと｜のーと」に切って「ラスト」で決めない）。かたまりの端だけ取り除く
const PREFIX_SPLIT = normalizePhrases(["のセンター", "センター", "何枚目", "何番目", "は何", "って何", "はいつ", "いつ", "って", "誰", "何"]).sort((a, b) => b.length - a.length);
// 【R26】文の途中のカタカナのかたまり（「さっきのラストノートと」）：曲名の頭と同じ5文字以上で、1曲に決まればその曲（「ドライブ」のような4文字の普通の言葉は使わない）
// （ひらがなにそろえると「ノ」が助詞の「の」と区別できないので、元の文のカタカナで探す）。ほかの曲の名前が無いときだけ使う
function findSongsByKatakanaHead(rawText = "") {
  const found = [];
  // 「」『』の中（もう曲名として読んだ部分）は使わない
  const outside = String(rawText ?? "").normalize("NFKC").replace(/[「『][^」』]*[」』]/g, " ");
  for (const match of outside.matchAll(/[ァ-ヶー]{5,}/g)) {
    const word = match[0];
    // 「ラストノート以外」のように除く言葉が続くときは、曲の名前として読まない（曲の条件の「〜を除く」で読む）
    if (/^(は|を)?(以外|除いて|除く|除き|抜きで|抜いて)/.test(outside.slice(match.index + word.length))) continue;
    const key = normalizeTerm(word);
    const matched = SONGS.filter((song) => song.id !== "love" && normalizeTerm(song.title).startsWith(key) && normalizeTerm(song.title) !== key);
    // 続きの文字が曲名の続きと同じ（「ラストノートしか知らなぃ」）なら、曲名の書きまちがい（今までの確かめ方に任せる）
    const following = normalizeTerm(outside.slice(match.index + word.length, match.index + word.length + 4));
    const restOfTitle = matched.length === 1 ? normalizeTerm(matched[0].title).slice(key.length) : "";
    if (matched.length === 1 && !(restOfTitle.length >= 2 && following.startsWith(restOfTitle.slice(0, 2)))) found.push({ id: matched[0].id, chunk: key });
  }
  return found;
}
function findSongByPrefix(loose) {
  let text = loose;
  PREFIX_SPLIT.forEach((word) => (text = text.split(word).join(" ")));
  // 端の助詞を取る前のかたまりも試す（「とくべちゅ」の頭の「と」を助詞として取らない）
  const raw = text.split(/\s+/).filter((chunk) => chunk.length >= 3);
  const chunks = [...new Set([...raw, ...raw.map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, ""))])].filter((chunk) => chunk.length >= 3);
  for (const chunk of chunks) {
    const matched = SONGS.filter((song) => song.id !== "love" && normalizeTerm(song.title).startsWith(chunk));
    if (matched.length === 1) return { id: matched[0].id, chunk };
  }
  // 【R16】曲名の頭のあとに聞き方が続く（「とくべちゅ何枚目」）：曲名と頭から5文字以上同じで、続きが漢字・助詞なら、その曲（1曲に決まるときだけ）
  for (const chunk of chunks) {
    const scored = SONGS.filter((song) => song.id !== "love").map((song) => {
      const title = normalizeTerm(song.title);
      let length = 0;
      while (length < title.length && length < chunk.length && title[length] === chunk[length]) length += 1;
      return { song, length, next: chunk[length] ?? "" };
    }).filter((entry) => entry.length >= 5 && (entry.next === "" || /[一-龯はのがをにでもってセンター]/.test(entry.next)));
    const best = Math.max(0, ...scored.map((entry) => entry.length));
    const top = scored.filter((entry) => entry.length === best);
    if (top.length === 1) return { id: top[0].song.id, chunk: chunk.slice(0, best) };
  }
  return null;
}

// ===== 解析 =====

export function parseQuestion(rawText) {
  // 【R17】よくある打ち間違い・かな書き（「血液がた」「けつえきがた」）
  rawText = String(rawText ?? "").replace(/血液がた|けつえきがた|けつえき型/g, "血液型")
    // 【v445 qa】音声入力のプロフィールの言葉（ほかの言葉と取り違えない長さのもの）
    .replace(/としうえ/g, "年上").replace(/としした/g, "年下").replace(/たんじょうび/g, "誕生日").replace(/しんちょう(?!せい)/g, "身長").replace(/生まれた月日|うまれたつきひ/g, "誕生日")
    // 【v445 qa】「ROCK IN JAPANに出たのはいつ？」：「〜に出た」は出演（「曲が出た」の発売とは分ける）
    .replace(/に出た(の|のは)(いつ|何月何日|何日)/g, "に出演した$1$2");
  // 【R18】会場・場所のかな書き（「とーきょードームいつ？」）
  rawText = rawText.replace(/とーきょー|とうきょう(?!と)/g, "東京").replace(/どーむ/g, "ドーム").replace(/ぶどーかん|ぶどうかん/g, "武道館").replace(/よこはま/g, "横浜").replace(/なごや/g, "名古屋").replace(/おおさか/g, "大阪").replace(/こくりつきょうぎじょう/g, "国立競技場").replace(/すたじあむ/g, "スタジアム").replace(/ありーな/g, "アリーナ")
    // 【R18】よく使う言葉のかな書き（「いおりのそろ曲なに」）
    .replace(/そろ曲|そろきょく/g, "ソロ曲").replace(/せんたー/g, "センター").replace(/ゆにっと曲/g, "ユニット曲").replace(/しんぐる/g, "シングル").replace(/あるばむ/g, "アルバム").replace(/せとり/g, "セトリ").replace(/めんばー/g, "メンバー")
    // 【R18】名字だけの「斎藤さん」「斉藤さん」（どちらの人の字でもない書き方）：齋藤樹愛羅と齊藤なぎさのどちらか分からないので、かな書きと同じく確かめる
    // 「齋藤」「齊藤」とその人の字で書いたときは、今まで通りその人（R14 からの決まり）
    .replace(/(斎藤|斉藤)(?!樹愛羅|なぎさ|きあら|キアラ|ナギサ)/g, "さいとう")
    // 【R23】名字に「さん」だけを付けた呼び方（「齋藤さん」「齊藤さん」）は、字の違いを気にせず呼ぶことが多いので、どちらの人かを確かめる
    .replace(/(齋藤|齊藤)さん/g, "さいとうさん")
    .replace(/なんにん/g, "何人").replace(/なんさい/g, "何歳").replace(/なんきょく/g, "何曲").replace(/なんまいめ/g, "何枚目").replace(/なんようび/g, "何曜日");
  // 【R15】数字のあとの「cm」は長さ（「160cm」を CM＝コマーシャルと読まない）
  // 【R16】「Wアンコ」「アンコ」はアンコールの略。頭の呼びかけ（「ねえ」「てか」）は取る
  const raw = String(rawText ?? "").trim().replace(/(\d)\s*(cm|ｃｍ|CM|ＣＭ)(?![a-zA-Z])/g, "$1センチ").replace(/アンコ(?!ール)/g, "アンコール").replace(/^(ねえ|ねぇ|ねね|あのさ|えっと|てか|ところで)[、,！!\s]*/, "");
  const loose = normalizeQuestion(raw);
  const strict = normalizeQuestion(raw, { loose: false });
  const entities = findEntities(loose, strict);
  // 【R15】「リーダーの得意なこと」「リーダーがひとりで会議してる動画」：リーダーを、その人（役割のデータ）として読む。「リーダーは誰？」は今まで通り
  if (!entities.some((entity) => entity.kind === "member") && /リーダー(の|って|が|は)(?!誰|だれ|何人|いる)/.test(raw.normalize("NFKC")) && !/リーダーは[？?]?$|リーダーって[？?]?$/.test(raw.normalize("NFKC"))) {
    const leaders = MEMBERS.filter((member) => (member.roles ?? []).includes("リーダー"));
    if (leaders.length === 1) entities.push({ kind: "member", ids: [leaders[0].id], start: 0, end: 0, term: normalizeTerm("リーダー") });
  }
  // 【R14】1文字の愛称（「姫」）は、ほかの言葉と取り違えやすいので、質問の頭で「の」「って」「は」が続くときだけ
  if (!entities.length) {
    const single = SINGLE_CHAR_NICKNAMES.find((entry) => new RegExp(`^${entry.text}(の|って|は|ちゃん)`).test(raw.normalize("NFKC")));
    if (single) entities.push({ kind: "member", ids: [single.memberId], start: 0, end: 1, term: normalizeTerm(single.text) });
  }
  // 【2026-12-02追加】曲名・メンバー・作品が見つからないとき、曲名の頭だけ（「夏名残のセンター」）でも、1曲に決まればその曲にする
  if (!entities.length) {
    const prefixSong = findSongByPrefix(loose);
    if (prefixSong) entities.push({ kind: "song", ids: [prefixSong.id], start: 0, end: 0, term: prefixSong.chunk });
  }
  // ほかの名前（曲・人）の言葉の中にあるかたまり・もう読んだ曲は足さない
  for (const katakanaSong of findSongsByKatakanaHead(raw)) {
    if (!entities.some((entity) => (entity.ids ?? []).includes(katakanaSong.id) || (entity.term && (katakanaSong.chunk.includes(entity.term) || entity.term.includes(katakanaSong.chunk))))) entities.push({ kind: "song", ids: [katakanaSong.id], start: 0, end: 0, term: katakanaSong.chunk });
  }
  const memberGroups = entities.filter((entity) => entity.kind === "member");
  const songGroups = entities.filter((entity) => entity.kind === "song");
  const workGroups = entities.filter((entity) => entity.kind === "work");
  // 「＝LOVE」（曲）：「」『』で囲んだとき。【R18】または「＝LOVEっていつ出た？」「＝LOVEとX、どっちが先に出た？」のように、曲の発売を聞いているとき
  const plainRaw = raw.normalize("NFKC").replace(/＝/g, "=");
  if (/[「『]\s*=\s*LOVE\s*[」』]/i.test(plainRaw) || /(^|[、,\sと])=\s*LOVE(って|は|と|、|,|の発売|のリリース)(?!.{0,4}(メンバー|リーダー|結成|デビュー))/i.test(plainRaw) && /いつ出た|いつ発売|リリース(され|日)|発売(日|され)|何枚目のシングル|どっちが(先|後|早|新し|古)|どちらが(先|後|早|新し|古)/.test(plainRaw)) {
    const loveSong = { kind: "song", ids: ["love"], start: -1, end: -1, term: "love" };
    songGroups.unshift(loveSong);
    if (!entities.some((entity) => entity.kind === "song" && entity.ids.includes("love"))) entities.push(loveSong);
  }
  // 【R18】グループ名が入った曲名（「ようこそ！イコラブ沼」）：グループ名を消す前の文で探す
  const fullLoose = normalizeTerm(raw);
  SONGS.filter((song) => song.id !== "love" && /イコラブ|イコールラブ|[=＝]\s*LOVE/i.test(song.title) && fullLoose.includes(normalizeTerm(song.title)) && !songGroups.some((group) => group.ids.includes(song.id))).forEach((song) => {
    const group = { kind: "song", ids: [song.id], start: -1, end: -1, term: normalizeTerm(song.title) };
    songGroups.push(group);
    entities.push(group);
  });
  const has = (key) => includesAny(loose, P[key]);
  // 【R16】「まいかとあんな」：ふだんは名前として読まない読み（「あんな」）も、ほかのメンバーの名前と「と」でつながっていれば、その人
  if (entities.some((entity) => entity.kind === "member")) {
    const text = raw.normalize("NFKC");
    MEMBERS.forEach((member) => {
      const parts = QA_MEMBER_NAME_PARTS[member.id] ?? {};
      if (!parts.givenReading || parts.givenReadingSafe || entities.some((entity) => entity.kind === "member" && entity.ids.includes(member.id))) return;
      const reading = parts.givenReading;
      if (new RegExp(`と${reading}(の|が|で|って|は|と|に)|^${reading}と`).test(text)) {
        const found = { kind: "member", ids: [member.id], start: 0, end: 0, term: normalizeTerm(reading) };
        entities.push(found);
        memberGroups.push(found);
      }
    });
  }
  // 【R27】名前だけの呼び方（1文字の名「瞳」・ふつうの言葉と同じ読みの名をカタカナで書いた「アンナ」「サナ」）：
  // 名前の前後が区切り（文の頭・と・、・が・は など／と・が・の・は・って・だと・じゃ・ちゃん など）のときだけ、その人
  {
    const text = raw.normalize("NFKC");
    const toKatakana = (value) => value.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
    MEMBERS.forEach((member) => {
      const parts = QA_MEMBER_NAME_PARTS[member.id] ?? {};
      if (entities.some((entity) => entity.kind === "member" && entity.ids.includes(member.id))) return;
      const forms = [];
      if (parts.given && [...parts.given].length === 1) forms.push(parts.given);
      if (parts.givenReading && !parts.givenReadingSafe) forms.push(toKatakana(parts.givenReading));
      let form = forms.find((candidate) => new RegExp(`(^|[と、,はがでもの\s「『（(])${candidate}(?=と|が|の|は|って|も|だと|じゃ|で|、|,|に|を|ちゃん|さん|[？?]|$)`).test(text));
      // 【v457 qa7】ひらがなの名の読み（「りさの TikTok」「さなちゃんの…」）：文の頭で、すぐ後が「ちゃん」「の」「って」のときだけ、その人。
      // 「あんなの」「あんなって」（ふつうの言葉）は人にしない
      if (!form && parts.givenReading && !parts.givenReadingSafe) {
        const reading = parts.givenReading;
        const after = reading === "あんな" ? "ちゃん" : "ちゃん|の(?!よう|様)|って";
        if (new RegExp(`^${reading}(?=${after})`).test(text)) form = reading;
      }
      if (!form) return;
      const found = { kind: "member", ids: [member.id], start: 0, end: 0, term: normalizeTerm(form) };
      entities.push(found);
      memberGroups.push(found);
    });
  }
  // 【R14】別名（「お姫様」）が、ほかの曲の名前の頭にもなっているとき：どちらか決めない（候補を出す）
  const ambiguousSongs = [];
  songGroups.forEach((group) => {
    if (group.ids.length !== 1 || group.ids[0] === "love") return;
    const own = SONG_BY_ID.get(group.ids[0]);
    if (!own || normalizeTerm(own.title) === group.term) return;
    // 【R18】3文字以上の言葉は、ほかの曲の名前の途中に入っているときも（「ヒロイン」→「ヒロインズ」「僕のヒロイン」）
    const others = SONGS.filter((song) => song.id !== own.id && song.id !== "love" && (normalizeTerm(song.title).startsWith(group.term) || (group.term.length >= 3 && normalizeTerm(song.title).includes(group.term))));
    if (others.length) ambiguousSongs.push({ ids: [own.id, ...others.map((song) => song.id)], term: group.term });
  });
  // 【R18】「夏なんとかって曲」「ラブなんとか」：その言葉で始まる曲の名前を候補にする（1曲ならその曲）
  const wildcard = songGroups.length ? null : /([^\s、。,？?「」]{1,6}?)(なんとか|何とか|なんちゃら|なんたら)(って|という|っていう|みたいな)?(曲|歌|やつ)?/.exec(raw.normalize("NFKC"));
  if (wildcard) {
    const head = normalizeTerm(wildcard[1]);
    const hits = head ? SONGS.filter((song) => song.id !== "love" && song.category !== "特別収録曲" && normalizeTerm(song.title).startsWith(head)) : [];
    if (hits.length >= 1 && hits.length <= 6) {
      const group = { kind: "song", ids: hits.map((song) => song.id), start: 0, end: 0, term: normalizeTerm(wildcard[0]), wildcardText: wildcard[0] };
      if (hits.length === 1) songGroups.push(group);
      else ambiguousSongs.push(group);
      entities.push(group);
    }
  }
  // 【R14】「デビューシングル」「デビュー曲」は 1枚目
  const debutSingle = /デビュー(シングル|曲)|ファーストシングル/.test(raw.normalize("NFKC")) ? 1 : null;
  return {
    raw,
    loose,
    strict,
    entities,
    ambiguousSongs,
    debutSingle: Boolean(debutSingle),
    memberIds: [...new Set(memberGroups.filter((group) => group.ids.length === 1).map((group) => group.ids[0]))],
    ambiguousMembers: memberGroups.filter((group) => group.ids.length > 1),
    songIds: ambiguousSongs.length ? [] : [...new Set(songGroups.flatMap((group) => group.ids))],
    workIds: [...new Set(workGroups.flatMap((group) => group.ids))],
    workNumber: extractWorkNumber(loose) ?? debutSingle,
    year: extractYear(loose),
    typeLetter: extractTypeLetter(loose),
    has,
  };
}

// ===== 回答関数 =====

function workOfSong(song) {
  return WORK_BY_ID.get(song.workId) ?? null;
}

function typesContainingSong(work, songId) {
  return work.types.filter((type) => type.tracks.some((track) => track.songId === songId && !track.instrumental && !track.version)).map((type) => type.id);
}

function describeTypeSpread(work, songId) {
  const ids = typesContainingSong(work, songId);
  if (!ids.length) return null;
  return ids.length === work.types.length ? "すべての TYPE に収録" : `Type-${ids.join("・")} に収録`;
}

const songEvidence = () => evidence("楽曲データ（作品・発売日・センター）");
const cdEvidence = () => evidence("CD・特典映像図鑑（＝LOVE 公式サイトの各 TYPE のページ）", { checkedAt: CD_BONUS_CHECKED_AT });

const ordinalOf = (n) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

function answerWorkNumberOfSong(song) {
  const work = workOfSong(song);
  if (song.workId?.startsWith("single") && work) {
    const isTitle = song.category === CATEGORY.TITLE_TRACK;
    const text = isTitle
      ? `「${song.title}」は${work.number}枚目のシングル（${cdBonusWorkLabel(work)}）です（${formatQaDate(work.releaseDate)}発売）。`
      : `「${song.title}」は、${work.number}枚目のシングル（${ordinalOf(work.number)}シングル）「${work.title}」に入っている曲です（表題曲ではありません。シングルの発売日は${formatQaDate(work.releaseDate)}）。`;
    return result(QA_STATUS.ANSWER, "workNumberOfSong", {
      subjectWorkId: work.workId,
      text,
      details: [describeTypeSpread(work, song.id)].filter(Boolean),
      evidence: [songEvidence(), cdEvidence()],
      links: [workLink(work.workId), cdBonusLink(work.workId)],
    });
  }
  if (song.workId?.startsWith("album") && work) {
    return result(QA_STATUS.ANSWER, "workNumberOfSong", {
      text: `「${song.title}」はシングルではなく、${cdBonusWorkLabel(work)}「${work.title}」の曲です（${formatQaDate(work.releaseDate)}発売）。`,
      details: [describeTypeSpread(work, song.id)].filter(Boolean),
      evidence: [songEvidence(), cdEvidence()],
      links: [workLink(work.workId), cdBonusLink(work.workId)],
    });
  }
  return result(QA_STATUS.ANSWER, "workNumberOfSong", {
    text: `「${song.title}」は CD のシングルではありません。登録上は「${song.single}」です（${formatQaDate(song.releaseDate)}）。`,
    evidence: [songEvidence()],
    links: [songLink(song.id)],
  });
}

function titleTrackOf(work) {
  return SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK) ?? SONGS.find((song) => song.workId === work.workId);
}

function centerText(song) {
  if (!song?.center?.length) return null;
  return song.center.join("・");
}

function newsItemsMatching(predicate) {
  const snapshot = getQaNewsSnapshot();
  return { snapshot, items: snapshot.items.filter(predicate).sort((a, b) => String(b.publishedOn).localeCompare(String(a.publishedOn))) };
}

function newsEvidence(snapshot) {
  return evidence("＝LOVE 最新情報（公式 NEWS の自動収集）", { checkedAt: snapshot.fetchedAt ?? snapshot.items[0]?.fetchedAt ?? null });
}

function answerWorkByNumber(number, parsed) {
  // 「アルバム」と書いてあればアルバム（「3枚目のアルバム」の「枚目」でシングルにしない）
  const isAlbum = parsed.has("album");
  const work = isAlbum ? CD_BONUS_WORKS.find((entry) => entry.kind === "album" && entry.number === number) : SINGLES.find((entry) => entry.number === number);
  if (!work) {
    // 登録に無い番号：最新情報（公式 NEWS）に発表があるかを見る。無ければ答えない（推測しない）
    const patterns = [`${number}th`, `${number}st`, `${number}nd`, `${number}rd`, `${number}枚目`].map((text) => normalizeTerm(text));
    const { snapshot, items } = newsItemsMatching((item) => patterns.some((pattern) => normalizeTerm(item.title).includes(pattern)));
    const lastWork = isAlbum ? CD_BONUS_WORKS.filter((entry) => entry.kind === "album").at(-1) : SINGLES.at(-1);
    const registered = lastWork ? `アプリに登録されている${isAlbum ? "アルバム" : "シングル"}は、${cdBonusWorkLabel(lastWork)}「${lastWork.title}」までです。` : "";
    if (items.length) {
      return result(QA_STATUS.ANSWER, "newsOfWork", {
        text: `公式の発表があります：「${items[0].title}」（${formatQaDate(items[0].publishedOn)}発表）。`,
        details: [...items.slice(1, 3).map((item) => `ほかの発表：「${item.title}」（${formatQaDate(item.publishedOn)}発表）`), "収録内容・TYPE などは、アプリの図鑑にはまだ登録されていません。公式の発表を確かめてください。", registered].filter(Boolean),
        evidence: [newsEvidence(snapshot)],
        links: items.slice(0, 3).map((item) => ({ label: `公式の発表を開く：${item.title}`, url: item.url })),
      });
    }
    if (UPCOMING_RELEASE && UPCOMING_RELEASE.number === number) {
      return result(QA_STATUS.ANSWER, "upcomingWork", { text: `${number}枚目のシングルは発売予定として登録されています（${formatQaDate(UPCOMING_RELEASE.releaseDate)}）。`, evidence: [songEvidence()] });
    }
    const newsNote = snapshot.state === QA_NEWS_STATE.READY ? "最新情報（公式 NEWS）にも、この番号の発表は見つかりませんでした。" : "最新情報（公式 NEWS）のデータを読み込めていないため、新しい発表があったかは確かめられません。";
    return notFound(isAlbum ? "albumByNumber" : "singleByNumber", `${QA_NOT_FOUND_TEXT}${number}枚目の${isAlbum ? "アルバム" : "シングル"}は、アプリに登録されていません。`, {
      details: [registered, newsNote].filter(Boolean),
      evidence: [songEvidence(), newsEvidence(snapshot)],
      links: lastWork ? [workLink(lastWork.workId)] : [],
    });
  }
  const title = titleTrackOf(work);
  const tracks = uniqueTracks(work);
  if (parsed.has("center")) return answerCenterOfSong(title, work);
  return result(QA_STATUS.ANSWER, isAlbum ? "albumByNumber" : "singleByNumber", {
    subjectWorkId: work.workId,
    answerSongId: title?.id ?? null,
    text: `${cdBonusWorkLabel(work)}は「${work.title}」です（${formatQaDate(work.releaseDate)}発売）。`,
    details: [
      work.kind === "single" && centerText(title) ? `表題曲のセンター：${centerText(title)}` : null,
      `収録曲：${joinNames(tracks.map((track) => track.title), 8)}`,
      `TYPE：${work.types.length}種`,
    ].filter(Boolean),
    evidence: [songEvidence(), cdEvidence()],
    links: [workLink(work.workId), cdBonusLink(work.workId)],
  });
}

// その作品の、楽器だけの音源を除いた曲（TYPE をまたいで重ならないように、出てきた順）
function uniqueTracks(work) {
  const seen = new Map();
  const longest = work.types.slice().sort((a, b) => b.tracks.length - a.tracks.length);
  longest.forEach((type) => type.tracks.forEach((track) => {
    if (track.instrumental || track.version) return;
    const key = track.songId ?? normalizeTerm(track.title);
    if (!seen.has(key)) seen.set(key, track);
  }));
  return [...seen.values()];
}

// 【2026-12-15 v450 data】番号（5th など）を含む曲名（小文字・NFKC）。名詞の無い番号をシングルの番号と読む所で、曲名を除くのに使う
const ORDINAL_SONG_TITLES = SONGS.map((song) => song.title.normalize("NFKC").toLowerCase()).filter((title) => /\d(st|nd|rd|th)\b/.test(title));
// 【2026-12-15 v450 data】曲「＝LOVE」として読む、短い聞き方（文の終わりまで）。
//   「＝LOVEのセンターは（誰）？」「＝LOVEのMVは（どこで見られる・いつ公開）？」「＝LOVEって何に収録？」
const LOVE_SONG_TITLE_QUESTION = /^=\s*LOVE\s*(の\s*センター\s*(は|って)?\s*(誰|だれ|どなた)?\s*(ですか|なの|だっけ)?|の\s*(MV|PV|ミュージックビデオ)\s*(は|って)?\s*(どれ|どこ|ある|あります|ありますか|(どこで|どこから)(見|観|視聴)(られる|れる|できる|られます|れます)|いつ(公開)?(された|されました)?|(の)?公開日(は)?(いつ)?|(の)?リンク(は)?)?\s*(ですか|なの|だっけ)?|(って|は)\s*(何|どの|どこ)(に|の)?(シングル|CD|作品)?(に)?\s*収録(されてる|されている|されています)?(の)?(ですか)?)\s*[？?]?$/i;
// グループ全体のことを聞く言葉（曲「＝LOVE」として読まない）
const LOVE_GROUP_QUESTION_WORDS = /表題曲|メンバー|グループ|今|現在|最新|一番|多い|ランキング|一覧|歴代|経験|なった|決ま|固定|同じ|何人|曲数|何本|再生/;

// センターの区別が無い曲の答えの文（ソロ曲・2人の曲・歌詞の無い曲）。当てはまらなければ null
function songWithoutCenterText(song) {
  const state = classifyCenter(song).state;
  if (state === "solo") return `「${song.title}」は${song.members[0]}のソロ曲なので、センターの区別はありません。`;
  if (state === "duo") return `「${song.title}」は${song.members.join("・")}の2人で歌う曲なので、センターの区別はありません。`;
  if (song.category === CATEGORY.SPECIAL && /歌詞なし/.test(song.shortNote ?? "")) return `「${song.title}」は歌の無いオープニング曲（${song.shortNote}）なので、センターはありません。`;
  return null;
}

function answerCenterOfSong(song, work = workOfSong(song)) {
  const center = centerText(song);
  if (!center) {
    // 【2026-12-15 v450 data】ソロ曲・2人の曲・歌の無い曲は、歴代センター・収録曲一覧と同じく「センターの区別が無い曲」と答える
    //   （以前は「アプリに登録されていません」で、データが足りないように読めた）
    const noCenterText = songWithoutCenterText(song);
    // 「センターが無い」は答えの値が無いことなので、今までどおり notFound で返す（ほかの読み方〈条件つきの曲探しなど〉へ続けられるように。
    //   歌の無い曲は「人」を答えないので、答えの形の確かめにも止められない）。文だけを、データが足りないように読めない言い方にする
    if (noCenterText) {
      // 本人がソロ曲もセンター曲と書いている人（諸橋沙夏）は、個人ページと同じ補足を［詳しく］に添える
      const selfNote = song.members?.length === 1 ? memberCenterCountingNote(song.members[0]) : null;
      const selfNoteText = selfNote && selfNote.text.includes(`「${song.title}」`) ? selfNote.text : null;
      return notFound("centerOfSong", noCenterText, { reason: "noCenter", answerSongId: song.id, details: selfNoteText ? [selfNoteText] : [], evidence: [songEvidence()], links: [songLink(song.id), { label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } }] });
    }
    return notFound("centerOfSong", `${QA_NOT_FOUND_TEXT}「${song.title}」のセンターは、アプリに登録されていません。`, { evidence: [songEvidence()], links: [songLink(song.id)] });
  }
  const kind = song.center.length >= 3 ? "（複数のセンター）" : song.center.length === 2 ? "（Wセンター）" : "";
  const everyone = song.center.includes("全員");
  // 【R15】センターが1人なら、その人を「答えに出た人」として会話に覚える（「その子の地元は？」）
  const singleCenterId = song.center.length === 1 ? MEMBERS.find((member) => member.name === song.center[0])?.id ?? null : null;
  const centerIds = song.center.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean);
  // 【v449 center2】公式・報道で確かめられていないセンターは、答えの文にも［推定］（確認済みと混同しない）
  const estimate = centerEstimateMark(song) ? `［${centerEstimateMark(song)}］` : "";
  return result(QA_STATUS.ANSWER, "centerOfSong", {
    answerMemberId: singleCenterId,
    answerMemberIds: centerIds,
    answerSongId: song.id,
    // 【v451 report】報道で確かめた曲と、アプリの分類だけの曲を分ける（センターがいないと確かめていない曲を「決まったセンターがいない」と言い切らない）
    text: everyone ? centerAllAnswerText(song) : `「${song.title}」のセンターは${center}です${kind}${estimate}。`,
    // 【v450 decide】「全員」の曲は、根拠（報道で確かめた／アプリの数え方だけ）と数え方を［詳しく］に出す
    details: [work ? `${cdBonusWorkLabel(work)}「${work.title}」（${formatQaDate(work.releaseDate)}発売）` : `「${song.single}」`, estimate ? `［推定］${CENTER_ESTIMATE_HINT}。` : null, everyone ? centerAllBasisNote(song) : null, everyone ? CENTER_ALL_RULE_TEXT : null].filter(Boolean),
    evidence: [songEvidence()],
    links: [work ? workLink(work.workId) : songLink(song.id), { label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } }],
  });
}

// 【v451 report】「全員」の曲の答えの文（報道で確かめた曲／アプリの分類だけの曲）
function centerAllAnswerText(song) {
  if (isCenterAllConfirmed(song)) return `「${song.title}」は、報道で「特定のセンターを置かない構成」と確かめられた曲で、アプリでは「全員」と表示しています（「全員センター」の公式発表ではありません）。`;
  return `「${song.title}」は、センターの公式発表が見つかっていない曲で、アプリの分類で「全員」（特定の1人をセンターに数えない）と表示しています。固定センターがないと確かめられたわけではありません。`;
}

// 【v450 decide】アプリで「全員」と表示している曲（songs.js の centerType "all"）の一覧
// 【v451 report】確かめられた曲とアプリの分類だけの曲を分けて答える
function answerNoFixedCenterSongs() {
  const songs = SONGS.filter((song) => song.centerType === "all").sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  if (!songs.length) return notFound("noFixedCenterSongs", "センターを「全員」と表示している曲は、アプリに登録されていません。", { evidence: [songEvidence()] });
  const confirmed = songs.filter((song) => isCenterAllConfirmed(song));
  const appRule = songs.filter((song) => !isCenterAllConfirmed(song));
  const list = (items) => items.map((song) => `「${song.title}」`).join("・");
  // 確かめた曲とアプリの分類だけの曲を1つの文で言う（答えのカードは一覧と同じ曲名を並べた文を省くことがあるため、片方だけが残らないように）
  const confirmedPart = confirmed.length ? `報道で「特定のセンターを置かない構成」と確かめられたのは${list(confirmed)}${appRule.length ? "で、" : "です。"}` : "";
  const appRulePart = appRule.length ? `${list(appRule)}は、センターの公式発表が見つからず、アプリの分類で「全員」にしています（固定センターがないと確かめたわけではありません）。` : "";
  const split = `${confirmedPart}${appRulePart}`;
  return result(QA_STATUS.ANSWER, "noFixedCenterSongs", {
    text: `アプリでセンターを「全員」（特定の1人をセンターに数えない）と表示している曲は、登録上${songs.length}曲です：${list(songs)}。${split}公式に「全員センター」と発表された曲は登録されていません。`,
    resultSet: makeResultSet("song", "センターを「全員」と表示している曲", songItems(songs), "asc"),
    // 曲ごとの根拠は一覧の各行に出るので、注意の欄は数え方の説明だけ（同じ文を2回出さない。v451 レビュー）
    details: [CENTER_ALL_RULE_TEXT],
    evidence: [songEvidence()],
    links: [{ label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } }],
  });
}

function answerSongsCenteredBy(memberId) {
  const name = nameOf(memberId);
  const songs = SONGS.filter((song) => (song.center ?? []).includes(name)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  if (!songs.length) return notFound("songsCenteredBy", `${QA_NOT_FOUND_TEXT}${name}がセンターの曲は、アプリに登録されていません。`, { evidence: [songEvidence()], links: [memberLink(memberId)] });
  const titleSongs = songs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
  const label = (song) => `${song.title}${song.center.length === 2 ? "（W）" : song.center.length >= 3 ? "（複数）" : ""}`;
  return result(QA_STATUS.ANSWER, "songsCenteredBy", {
    resultSet: makeResultSet("song", `${name}がセンターの曲`, songItems(songs), "asc"),
    text: `${name}がセンター（Wセンターなどを含む）の曲は、登録上${songs.length}曲です。`,
    details: [
      titleSongs.length ? `表題曲：${titleSongs.map(label).join("・")}` : "表題曲：登録なし",
      songs.length > titleSongs.length ? `ほかの曲：${songs.filter((song) => song.category !== CATEGORY.TITLE_TRACK).map(label).join("・")}` : null,
    ].filter(Boolean),
    evidence: [songEvidence()],
    links: [memberLink(memberId), { label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } }],
  });
}

function answerTracks(work, typeLetter = null) {
  if (typeLetter) return answerTypeContents(work, typeLetter);
  // 曲数は、いちばん曲の多い TYPE の数（TYPE をまたいで足すと、実際の CD に無い数になるため）
  const longest = work.types.slice().sort((a, b) => b.tracks.filter((track) => !track.instrumental && !track.version).length - a.tracks.filter((track) => !track.instrumental && !track.version).length)[0];
  const main = longest.tracks.filter((track) => !track.instrumental && !track.version);
  const mainKeys = new Set(main.map((track) => track.songId ?? normalizeTerm(track.title)));
  const extras = uniqueTracks(work).filter((track) => !mainKeys.has(track.songId ?? normalizeTerm(track.title)));
  const label = (track) => `${track.title}${track.artist && !track.title.includes(track.artist) ? `（${track.artist}）` : ""}`;
  const trackSongs = [...main, ...extras].map((track) => (track.songId ? SONG_BY_ID.get(track.songId) : null)).filter(Boolean);
  return result(QA_STATUS.ANSWER, "tracksOfWork", {
    subjectWorkId: work.workId,
    resultSet: trackSongs.length ? makeResultSet("song", `「${work.title}」の収録曲`, songItems(trackSongs), "given") : null,
    text: `${cdBonusWorkLabel(work)}「${work.title}」の収録曲は${main.length}曲です（${longest.name}）。`,
    details: [
      main.map((track, index) => `${index + 1}. ${label(track)}`).join("　"),
      ...extras.map((track) => `${label(track)}：${describeTypeSpread(work, track.songId) ?? "一部の TYPE に収録"}`),
    ].filter(Boolean),
    evidence: [cdEvidence()],
    links: [cdBonusLink(work.workId), workLink(work.workId)],
  });
}

function answerTypeContents(work, typeLetter, raw = "") {
  const type = work.types.find((entry) => entry.id === typeLetter);
  if (!type) {
    return notFound("typeContents", `${QA_NOT_FOUND_TEXT}「${work.title}」に Type-${typeLetter} はありません（TYPE は ${work.types.map((entry) => entry.id).join("・")} の${work.types.length}種）。`, { evidence: [cdEvidence()], links: [cdBonusLink(work.workId)] });
  }
  const videos = type.videos;
  // 【R17】入っている曲を答えの参照に（「その曲のセンターは？」）。「カップリング曲は？」なら表題曲を除いて答える
  const trackSongs = [...new Set(type.tracks.filter((track) => !track.instrumental).map((track) => track.songId))].map((id) => SONG_BY_ID.get(id)).filter(Boolean);
  const coupling = trackSongs.filter((song) => song.category !== CATEGORY.TITLE_TRACK);
  const asksCoupling = /カップリング/.test(String(raw).normalize("NFKC"));
  // 【R18】「Type-Bに入ってるライブ映像って、どこの会場？」：映像のまとまり（group）の名前と、その映像の曲の並び（「その映像の1曲目は？」）
  if (/映像|ライブ映像|特典映像/.test(String(raw)) && (videos ?? []).length) {
    const groups = [...new Set(videos.map((video) => video.group).filter(Boolean))];
    const videoSongs = videos.map((video) => SONGS.find((song) => normalizeTerm(song.title) === normalizeTerm(String(video.title ?? "").replace(/^[「『]|[」』]$/g, "")))).filter(Boolean);
    if (groups.length && /会場|どこ|場所|どのライブ|何のライブ|いつのライブ/.test(String(raw))) {
      return result(QA_STATUS.ANSWER, "typeVideoVenue", {
        subjectWorkId: work.workId,
        text: `${cdBonusWorkLabel(work)}「${work.title}」${type.name}のライブ映像は、${groups.map((group) => `「${group}」`).join("・")}です。`,
        details: [`映像の曲：${joinNames(videos.map((video) => video.title), 8)}`],
        resultSet: videoSongs.length ? makeResultSet("song", `「${work.title}」${type.name}の映像の曲`, songItems(videoSongs), "given") : null,
        evidence: [cdEvidence()],
        links: [cdBonusLink(work.workId, type.id, null, `CD・特典映像図鑑で ${type.name} を見る`)],
      });
    }
  }
  return result(QA_STATUS.ANSWER, "typeContents", {
    resultSet: makeResultSet("song", `「${work.title}」${type.name}の曲`, songItems(asksCoupling ? coupling : trackSongs), "given"),
    answerSongId: asksCoupling && coupling.length === 1 ? coupling[0].id : null,
    text: asksCoupling ? (coupling.length ? `「${work.title}」${type.name}のカップリング曲は、${coupling.map((song) => `「${song.title}」`).join("・")}です。` : `「${work.title}」${type.name}には、カップリング曲は入っていません（表題曲だけ）。`) : `「${work.title}」${type.name}（${describeCdBonusType(type)}）の中身です。`,
    details: [
      `CD：${type.tracks.filter((track) => !track.instrumental).map((track) => track.title).join("・")}`,
      videos.length ? `${type.disc}：${[...new Set(videos.map((video) => video.group).filter(Boolean))].map((group) => `${group}／`).join("")}${joinNames(videos.map((video) => video.title), 4)}` : "映像特典なし",
      type.inserts.length ? `封入特典：${joinNames(type.inserts, 3)}` : null,
      `品番：${type.catalog}`,
    ].filter(Boolean),
    evidence: [cdEvidence()],
    links: [cdBonusLink(work.workId, type.id, null, `CD・特典映像図鑑で ${type.name} を見る`)],
  });
}

function answerReleaseDate(song, work) {
  const dated = answerReleaseDateBody(song, work);
  const date = work?.releaseDate ?? song?.releaseDate ?? null;
  return date && dated.status === QA_STATUS.ANSWER ? { ...dated, refs: [...(dated.refs ?? []), { type: "date", id: date }] } : dated;
}
function answerReleaseDateBody(song, work) {
  if (work) {
    return result(QA_STATUS.ANSWER, "releaseDate", {
      text: `${cdBonusWorkLabel(work)}「${work.title}」の発売日は${formatQaDate(work.releaseDate)}です。`,
      evidence: [cdEvidence()],
      links: [workLink(work.workId)],
    });
  }
  return result(QA_STATUS.ANSWER, "releaseDate", {
    text: `「${song.title}」は${formatQaDate(song.releaseDate)}に出た曲です（${song.single}）。`,
    evidence: [songEvidence()],
    links: [songLink(song.id)],
  });
}

const STATION_WORDS = [[/テレ朝|テレビ朝日/, /テレビ朝日|テレ朝|ABC/], [/日テレ|日本テレビ/, /日本テレビ|日テレ/], [/フジ/, /フジテレビ/], [/TBS/, /TBS/], [/テレ東|テレビ東京/, /テレビ東京|テレ東/], [/NHK/, /NHK/]];
function answerMusicTvOfSong(song, parsed = null) {
  const raw = parsed?.raw?.normalize("NFKC") ?? "";
  const station = STATION_WORDS.find(([ask]) => ask.test(raw));
  const period = parsed ? extractQaPeriod(raw, todayForActivities) : null;
  // 【R22】番組の名前（「Mステで歌ったのは何月何日？」）で絞る
  const program = MUSIC_PROGRAM_ALIASES.find(([ask]) => ask.test(raw));
  const programPattern = program ? new RegExp(program[1], "i") : null;
  let records = TV_APPEARANCES.filter((record) => (record.songs ?? []).some((entry) => entry.songId === song.id)).sort((a, b) => a.date.localeCompare(b.date));
  // 【R16】放送局・期間で絞る（条件を捨てない）
  if (station || period || program) {
    records = records.filter((record) => (!station || station[1].test(`${record.station ?? ""} ${record.program}`)) && (!programPattern || programPattern.test(record.program)) && (!period || (record.date >= period.from && record.date <= period.to)));
    const what = [period ? period.label : null, station ? `${station[1].source.split("|")[0]}の番組` : null, program ? program[1].split("|")[0] : null].filter(Boolean).join("・");
    if (!records.length) return notFound("musicTvOfSong", `「${song.title}」を「${what}」で披露した記録は、音楽番組の記録にありません。`, { reason: "noData", evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")] });
    return result(QA_STATUS.ANSWER, "musicTvOfSong", { text: `「${song.title}」を「${what}」で披露した記録は、登録上${records.length}回です：${records.slice(0, 8).map((record) => `${formatQaDate(record.date)}の「${record.program}」`).join("・")}${records.length > 8 ? " ほか" : ""}。`, resultSet: makeResultSet("tv", `「${song.title}」を「${what}」で披露した音楽番組`, tvItems(records), "asc"), details: records.map((record) => `${formatQaDate(record.date)}：${record.program}（${record.station ?? ""}）`), evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")] });
  }
  if (!records.length) return notFound("musicTvOfSong", `${QA_NOT_FOUND_TEXT}「${song.title}」を音楽番組で披露した記録は、アプリに登録されていません。`, { evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")], links: [songLink(song.id)] });
  const last = records.at(-1);
  // 【R18】初めて・一番最近の1回：その放送を答え、選んだ番組にする（「その番組でもう1曲歌ったのは？」）
  const which = /初めて|はじめて|最初|初披露/.test(raw) ? records[0] : /一番最近|いちばん最近|最後|最近/.test(raw) ? last : null;
  if (which) {
    const others = (which.songs ?? []).filter((entry) => entry.songId !== song.id).map(tvSongTitle);
    return result(QA_STATUS.ANSWER, "musicTvOfSong", {
      text: `「${song.title}」を${which === records[0] ? "テレビで初めて" : "一番最近テレビで"}歌ったのは、${formatQaDate(which.date)}の「${which.program}」です（音楽番組の記録の中で）。`,
      details: [`${which.program}${which.station ? `（${which.station}）` : ""}`, others.length ? `この回でほかに歌った曲：${others.map((title) => `「${title}」`).join("・")}` : null, `記録の披露：${records.length}回`].filter(Boolean),
      refs: [{ type: "tv", id: `${which.date}|${which.program}` }],
      pickedItem: { type: "tv", id: `${which.date}|${which.program}`, label: which.program, date: which.date, songs: (which.songs ?? []).map(tvSongTitle) },
      handled: ["firstPerformance"],
      evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")],
    });
  }
  return result(QA_STATUS.ANSWER, "musicTvOfSong", {
    text: `「${song.title}」を音楽番組で披露した記録は、登録上${records.length}回です。`,
    resultSet: makeResultSet("tv", `「${song.title}」を披露した音楽番組`, tvItems(records), "asc"),
    details: [`最初：${formatQaDate(records[0].date)}「${records[0].program}」`, `最近：${formatQaDate(last.date)}「${last.program}」`],
    evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")],
    links: [{ label: "音楽番組の記録で見る", target: { kind: "tvAppearances", focusDate: last.date } }],
  });
}

// ---- メンバー ----

function profileEvidence(field, label) {
  return evidence(label, { checkedAt: field?.lastVerifiedDate ?? null, urls: field?.sourceUrls ?? [] });
}

// ---- 「どんな人？」（2026-11-03 R12 本人の依頼）----
// ホームのひとこと紹介（homeLead）は使わない。個人ページに登録された情報（紹介文・加入前の活動・役割・今の主な活動）から、
// 決まった型に「データの中の文を、文の単位のまま」つないで 2〜4文の紹介にする（言い換え・新しい形容をしない）。
//   1. だれか（＝LOVE のリーダー／メンバー／元メンバー）
//   2. グループの中での役割の文（紹介文の中の「最年少・最年長・センター・リーダー・愛称」などが出てくる文）
//   3. 本人の特徴の文（「知られる・大切に・理想・好き」などが出てくる文）
//   4. 代表的な活動（【R12 本人の決定】新しい順ではなく、そのメンバーを知るのに大事な活動）：
//      個人ページの「これまでの代表的な活動」と同じ印（memberActivities.js の highlightFor）の付いた活動から、
//      今も続いているもの（始まりの古い＝長く続けている順）→ 終わったもの（新しい順）で3つまで。印が無い人は「今の主な活動」
//   加入前の活動・オーディションのいきさつは、ここには入れない（「なぜ入ったの？」「昔はどんな活動？」の答えで詳しく出す）。
//   元メンバー（紹介文が無い）は、登録の範囲（加入前の活動・今の活動）で答える
const ROLE_WORDS = ["リーダー", "最年少", "最年長", "センター", "デビュー曲", "愛称", "役に回"];
const TRAIT_WORD_TIERS = [["知られ", "親しまれ"], ["大切に", "心がけ", "理想", "役に回", "支える"], ["大好き", "好きで", "趣味", "ファン"], ["目指"]];
// 2つ目の特徴の文には「目指した」（加入前のいきさつ）の文を使わない（今の人物像を中心にする）
const SECOND_TRAIT_WORD_TIERS = TRAIT_WORD_TIERS.slice(0, 3);
const PRE_DEBUT_WORD_TIERS = [["グループ", "ユニット", "アイドル「"], ["候補生", "ストリート生", "オーディション"]];
const MAX_SENTENCE_LENGTH = 140;

// 文の単位に分ける（「。」で区切る。かっこの中の「。」では区切らない）
export function splitJapaneseSentences(text) {
  const sentences = [];
  let depth = 0;
  let current = "";
  for (const char of String(text ?? "")) {
    current += char;
    if ("「『（(【".includes(char)) depth += 1;
    else if ("」』）)】".includes(char)) depth = Math.max(0, depth - 1);
    else if (char === "。" && depth === 0) {
      sentences.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) sentences.push(current.trim());
  return sentences;
}

// それだけ読んでも意味が分かる文（「その」「この」で前の文を指していない・長すぎない）
function isStandalone(sentence) {
  return sentence.length <= MAX_SENTENCE_LENGTH && !/^(その|この|それ|そこ|そう|これ)/.test(sentence);
}

function pickByTiers(sentences, tiers, used) {
  for (const words of tiers) {
    const hit = sentences.find((sentence) => !used.has(sentence) && isStandalone(sentence) && words.some((word) => sentence.includes(word)));
    if (hit) return hit;
  }
  return null;
}

export function currentActivitiesForMember(memberId, today) {
  return sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, memberId))
    .filter((activity) => isCurrentActivity(activity, today))
    .slice(0, CURRENT_ACTIVITY_LIMIT);
}

// 代表的な活動（個人ページの「これまでの代表的な活動」と同じ印 highlightFor）。今も続くもの（長く続けている順）→ 終わったもの（新しい順）
export function representativeActivitiesForMember(memberId, today, limit = 3) {
  const marked = getMemberActivities(MEMBER_ACTIVITIES, memberId).filter((activity) => Boolean(activity.highlightFor?.[memberId]));
  const current = marked.filter((activity) => isCurrentActivity(activity, today)).sort((a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999"));
  const others = marked.filter((activity) => !isCurrentActivity(activity, today)).sort((a, b) => (b.startDate ?? "0000").localeCompare(a.startDate ?? "0000"));
  return [...current, ...others].slice(0, limit);
}

export function buildMemberIntroduction(memberId, today) {
  const member = MEMBER_BY_ID.get(memberId);
  const profile = PROFILE_BY_ID.get(memberId);
  const graduated = member.status === MEMBER_STATUS.GRADUATED;
  const isLeader = (member.roles ?? []).includes("リーダー");
  const sentences = [];
  // 1. だれか
  if (graduated) {
    sentences.push(`${member.name}（${member.reading}）は、＝LOVE の元メンバーです（${member.joinDate ? `${formatQaDate(member.joinDate)}加入・` : ""}${member.graduationDate ? `${formatQaDate(member.graduationDate)}卒業` : "卒業"}）。`);
  } else {
    sentences.push(`${member.name}（${member.reading}）は、＝LOVE の${isLeader ? "リーダー" : "メンバー"}です。`);
  }
  // 2・3. 紹介文から、役割の文と特徴の文（紹介文の1文目が「＝LOVEのリーダー。」のような、1. と同じ内容の文は使わない）
  const intro = splitJapaneseSentences(profile?.introduction?.text).filter((sentence) => !/^＝LOVEのリーダー。$/.test(sentence));
  const used = new Set();
  const role = intro.find((sentence) => isStandalone(sentence) && ROLE_WORDS.some((word) => sentence.includes(word)));
  if (role) used.add(role);
  const trait = pickByTiers(intro, TRAIT_WORD_TIERS, used);
  if (trait) used.add(trait);
  // 役割の文が無いときは、特徴の文をもう1つ（紹介を短くしすぎない）
  const secondTrait = role ? null : pickByTiers(intro, SECOND_TRAIT_WORD_TIERS, used);
  // 紹介文の中の順のまま並べる（文の流れを変えない）
  intro.filter((sentence) => sentence === role || sentence === trait || sentence === secondTrait).forEach((sentence) => sentences.push(sentence));
  // 元メンバー（紹介文が無い）だけ、登録の範囲として加入前の活動の文を使う
  let preSentence = null;
  if (!intro.length) {
    const pre = splitJapaneseSentences(profile?.preDebutActivity?.text);
    const preCandidates = pre.filter((sentence) => !sentence.endsWith("とされる。"));
    preSentence = pickByTiers(preCandidates, PRE_DEBUT_WORD_TIERS, new Set()) ?? pickByTiers(pre, PRE_DEBUT_WORD_TIERS, new Set()) ?? pre.find(isStandalone) ?? null;
    if (preSentence) sentences.push(/^[^、]{1,12}は、/.test(preSentence) ? `＝LOVE 加入前、${preSentence}` : `＝LOVE 加入前は、${preSentence}`);
  }
  // 4. 代表的な活動（印が無い人は、今の主な活動）
  const representative = representativeActivitiesForMember(memberId, today);
  const activities = representative.length ? representative : currentActivitiesForMember(memberId, today).slice(0, 3);
  if (activities.length) {
    // 活動の名前は、個人ページと同じ書き方のまま（「」を足さない。名前の中にも「」があるため）。「／」で区切る
    sentences.push(`${representative.length ? "代表的な活動" : "今の主な活動"}には、${activities.map((activity) => activity.title).join("／")}があります。`);
  }
  return { sentences, usedIntroduction: Boolean(role || trait || secondTrait), usedPreDebut: Boolean(preSentence), activities, representative: representative.length > 0 };
}

function answerMemberProfile(memberId, today) {
  const member = MEMBER_BY_ID.get(memberId);
  const profile = PROFILE_BY_ID.get(memberId);
  const graduated = member.status === MEMBER_STATUS.GRADUATED;
  const intro = buildMemberIntroduction(memberId, today);
  return result(QA_STATUS.ANSWER, "memberProfile", {
    text: intro.sentences.join(""),
    details: [
      member.memberColor ? `メンバーカラー：${member.memberColor.name}` : null,
      member.birthday ? `誕生日：${formatQaDate(member.birthday)}${graduated ? "" : `（${ageOn(member.birthday, today)}歳）`}` : null,
      member.birthplace ? `出身：${member.birthplace}` : null,
      member.joinDate && !graduated ? `加入：${formatQaDate(member.joinDate)}` : null,
    ].filter(Boolean),
    evidence: [
      intro.usedIntroduction ? profileEvidence(profile?.introduction, "メンバー紹介（公式・本人のインタビューなど）") : null,
      intro.usedPreDebut ? profileEvidence(profile?.preDebutActivity, "加入前の活動") : null,
      intro.activities.length ? evidence(intro.representative ? "これまでの代表的な活動（個人ページと同じ印）" : "今の主な活動（個人ページと同じもの）", { urls: intro.activities.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 2) }) : null,
      evidence("メンバーのプロフィール（公式サイト）", { checkedAt: member.profileSource?.lastVerifiedDate, urls: member.profileSource?.urls }),
    ].filter(Boolean),
    links: [{ ...memberLink(memberId), label: "詳しいプロフィールを見る" }],
  });
}

function firstSentence(text) {
  return splitJapaneseSentences(text)[0] ?? "";
}

// 「なぜ＝LOVE に入ったの？」「加入までの経緯は？」「昔はどんな活動？」：本人が公表したオーディション・過去の経験を詳しく（R12）
function answerJoinStory(memberId, focus) {
  const member = MEMBER_BY_ID.get(memberId);
  const profile = PROFILE_BY_ID.get(memberId);
  const isPre = focus === "preDebut";
  const main = isPre ? profile?.preDebutActivity : profile?.auditionMotivation;
  const sub = isPre ? profile?.auditionMotivation : profile?.preDebutActivity;
  const mainLabel = isPre ? "加入前の活動" : "＝LOVE に入ったきっかけ";
  const subLabel = isPre ? "＝LOVE に入ったきっかけ" : "加入前の活動";
  const intent = isPre ? "memberPreDebut" : "memberJoinReason";
  const profileLink = { ...memberLink(memberId), label: "詳しいプロフィールを見る" };
  if (!main?.text && !sub?.text) return notFound(intent, `${QA_NOT_FOUND_TEXT}${member.name}の${mainLabel}は、アプリに登録されていません。`, { links: [profileLink] });
  return result(QA_STATUS.ANSWER, intent, {
    text: main?.text ? `${member.name}の${mainLabel}：${main.text}` : `${QA_NOT_FOUND_TEXT}${member.name}の${mainLabel}は登録されていません。`,
    details: [sub?.text ? `${subLabel}：${sub.text}` : null, member.joinDate ? `加入：${formatQaDate(member.joinDate)}` : null].filter(Boolean),
    evidence: [main?.text ? profileEvidence(main, mainLabel) : null, sub?.text ? profileEvidence(sub, subLabel) : null].filter(Boolean),
    links: [profileLink],
  });
}

// 公式スケジュール（カレンダー）の「○○ Birthday」の予定から、月日だけ
function birthdayFromSchedule(member) {
  const snapshot = getCalendarSnapshot();
  const compact = member.name.replace(/\s/g, "");
  const event = (snapshot?.events ?? []).find((entry) => /birthday|誕生日/i.test(entry.title) && entry.title.replace(/\s/g, "").includes(compact));
  if (!event) return null;
  const date = event.dates[0];
  return { monthDay: `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`, year: date.slice(0, 4), url: event.url };
}

function answerMemberBasic(memberId, key, today, raw = "") {
  const member = MEMBER_BY_ID.get(memberId);
  const ev = [evidence("メンバーのプロフィール（公式サイト）", { checkedAt: member.profileSource?.lastVerifiedDate, urls: member.profileSource?.urls })];
  const links = [memberLink(memberId)];
  if (key === "color") {
    if (!member.memberColor) return notFound("memberColor", null, { links });
    const penlight = (member.penlightColors ?? []).map((color) => color.name).join("×");
    return result(QA_STATUS.ANSWER, "memberColor", { text: `${member.name}のメンバーカラーは${member.memberColor.name}です。`, details: penlight ? [`ペンライトの色：${penlight}`] : [], evidence: ev, links });
  }
  if (key === "birthday") {
    if (!member.birthday) {
      // 【R15】プロフィールに生年月日が無い（卒業メンバー）：公式スケジュールに誕生日の記録があれば、その日付だけを出典つきで答える（年齢は出さない）
      const record = birthdayFromSchedule(member);
      if (record) return result(QA_STATUS.ANSWER, "memberBirthday", { text: `${member.name}の誕生日は${record.monthDay}です（公式スケジュールの${record.year}年の誕生日の記録より。生まれた年は登録されていません）。`, evidence: [evidence("＝LOVE 公式サイトの SCHEDULE（誕生日の記録）", { urls: [record.url].filter(Boolean) })], links });
      return notFound("memberBirthday", null, { links });
    }
    const graduated = member.status === MEMBER_STATUS.GRADUATED;
    // 【R18】生まれた日の曜日も書く（「生まれた日って何曜日？」）
    const bornWeekday = "日月火水木金土"[new Date(`${member.birthday}T00:00:00Z`).getUTCDay()];
    return result(QA_STATUS.ANSWER, "memberBirthday", { text: `${member.name}の誕生日は${formatQaDate(member.birthday)}（${bornWeekday}曜日）です${graduated ? "" : `（${formatQaDate(today)}の時点で${ageOn(member.birthday, today)}歳）`}。`, evidence: ev, links });
  }
  const fields = { birthplace: ["birthplace", "出身", "memberBirthplace"], height: ["heightCm", "身長", "memberHeight"], bloodType: ["bloodType", "血液型", "memberBloodType"] };
  const [field, label, intent] = fields[key];
  if (!member[field]) return notFound(intent, `${QA_NOT_FOUND_TEXT}${member.name}の${label}は、アプリに登録されていません。`, { links });
  // 【R15】「どこ生まれ？」：公式プロフィールにあるのは出身地（生まれた場所とは限らない）
  const bornNote = key === "birthplace" && /生まれ/.test(raw ?? "") ? [BIRTHPLACE_NOTE] : [];
  return result(QA_STATUS.ANSWER, intent, { text: `${member.name}の${label}は${member[field]}${field === "heightCm" ? "cm" : ""}です。`, details: bornNote, evidence: ev, links });
}

function tvEvidence() {
  return evidence("テレビ出演の記録（＝LOVE 公式サイトのスケジュール）", { checkedAt: TV_VARIETY_CHECKED_DATE });
}

function answerMemberTv(memberId, parsed) {
  const name = nameOf(memberId);
  let records = TV_VARIETY_RECORDS.filter((record) => (record.memberIds ?? []).includes(memberId));
  if (parsed.year) records = records.filter((record) => record.date.startsWith(String(parsed.year)));
  const programs = new Set(records.map((record) => record.program));
  const regulars = parsed.year ? [] : dedupeRegulars(TV_VARIETY_REGULARS.filter((regular) => (regular.memberIds ?? []).includes(memberId)));
  const yearText = parsed.year ? `${parsed.year}年の` : "";
  if (!records.length && !regulars.length) return notFound("memberTv", `${QA_NOT_FOUND_TEXT}${name}の${yearText}テレビ出演は、アプリに登録されていません。`, { evidence: [tvEvidence()], links: [memberLink(memberId)] });
  const sorted = records.slice().sort((a, b) => b.date.localeCompare(a.date));
  // 【R16】記録の確認日より後は、カレンダー（公式 SCHEDULE）のテレビの予定から：今日までは「出演済み」、明日からは「予定」
  const today = todayForActivities;
  const calendarTv = (getCalendarSnapshot()?.events ?? []).filter((event) => event.category === "tv" && !event.missing && (event.memberIds ?? []).includes(memberId))
    .flatMap((event) => event.dates.filter((date) => date > TV_VARIETY_CHECKED_DATE && (!parsed.year || date.startsWith(String(parsed.year)))).map((date) => ({ date, program: event.title.replace(/※.*$/, "").trim() })))
    .sort((a, b) => b.date.localeCompare(a.date));
  const calendarPast = calendarTv.filter((row) => row.date <= today);
  const calendarFuture = calendarTv.filter((row) => row.date > today).reverse();
  const recent = [...calendarPast, ...sorted.map((record) => ({ date: record.date, program: record.program }))].slice(0, 3);
  // 【R16】出演の一覧（「2026年9月だけにして」「そのうち日テレの番組は？」で絞れるように）
  const allRows = [...calendarPast.map((row) => ({ ...row, station: "" })), ...sorted.map((record) => ({ date: record.date, program: record.program, station: record.station ?? "" }))];
  return result(QA_STATUS.ANSWER, "memberTv", {
    resultSet: allRows.length ? makeResultSet("tv", `${name}のテレビ出演`, tvItems(allRows), "desc") : null,
    text: `${name}の${yearText}テレビ出演（登録上）：単発の出演 ${records.length}回／${programs.size}番組${parsed.year ? "" : `／レギュラーなど ${regulars.length}件`}です${calendarPast.length ? `（${formatQaDate(TV_VARIETY_CHECKED_DATE)}までの記録。その後の公式スケジュールの出演 ${calendarPast.length}回は別に数えています）` : ""}。`,
    details: [
      recent.length ? `最近の出演：${recent.map((record) => `${formatQaDate(record.date)}「${record.program}」`).join("、")}` : null,
      calendarFuture.length ? `これからの予定：${calendarFuture.slice(0, 2).map((row) => `${formatQaDate(row.date)}「${row.program}」`).join("、")}` : null,
      regulars.length ? `レギュラーなど：${joinNames(regulars.map((regular) => `${regular.program}（${regular.kind}）`), 4)}` : null,
      "＝LOVE 名義（個人名の無い）出演と、音楽番組は数えていません。",
    ].filter(Boolean),
    evidence: [tvEvidence()],
    links: [{ label: `テレビ出演を${name}で絞って見る`, target: { kind: "tvVariety", memberId } }, memberLink(memberId)],
  });
}

function dedupeRegulars(list) {
  const seen = new Set();
  return list.filter((regular) => {
    const key = `${regular.program}|${(regular.memberIds ?? []).join(",")}|${regular.firstDate}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function addDays(dateText, days) {
  const date = new Date(`${dateText}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 今のレギュラー：放送の記録の最終日が、確認日（TV_VARIETY_CHECKED_DATE）の45日前より後のもの
function currentRegulars(memberId = null) {
  const border = addDays(TV_VARIETY_CHECKED_DATE, -45);
  return dedupeRegulars(TV_VARIETY_REGULARS.filter((regular) => regular.lastDate >= border && (!memberId || (regular.memberIds ?? []).includes(memberId))));
}

function answerRegulars(memberId, parsed = null) {
  // 【v457 qa7】「ラジオのレギュラーがあるメンバーは？」：ラジオだけを聞いたら、テレビのレギュラーを出さずに、今のラジオ（個人活動の記録）を答える
  const radioOnly = !memberId && /ラジオ/.test(parsed?.raw ?? "") && !/テレビ|TV|番組表/i.test(parsed?.raw ?? "");
  const list = radioOnly ? [] : currentRegulars(memberId);
  const name = memberId ? nameOf(memberId) : null;
  const radio = memberId
    ? activeActivities(memberId).filter((activity) => activity.type === ACTIVITY_TYPE.RADIO)
    : radioOnly ? [...new Set(MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED).flatMap((member) => activeActivities(member.id).filter((activity) => activity.type === ACTIVITY_TYPE.RADIO)))] : [];
  if (radioOnly && radio.length) {
    return result(QA_STATUS.ANSWER, "regulars", {
      text: `メンバーの今のラジオ（登録上、続いているもの）は${radio.length}件です：${[...new Set(radio.flatMap((activity) => [activity.memberId, ...(activity.relatedMemberIds ?? [])]).filter((id) => MEMBER_BY_ID.has(id)))].map(nameOf).join("・")}。`,
      details: radio.map((activity) => `${[activity.memberId, ...(activity.relatedMemberIds ?? [])].filter((id) => MEMBER_BY_ID.has(id)).map(nameOf).join("・")}：${activity.title}`),
      answerMemberIds: [...new Set(radio.map((activity) => activity.memberId))],
      evidence: [evidence("個人活動の記録", { urls: radio.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 2) })],
    });
  }
  if (!list.length && !radio.length) return notFound("regulars", `${QA_NOT_FOUND_TEXT}${name ? `${name}の` : ""}今のレギュラー番組は、アプリに登録されていません。`, { evidence: [tvEvidence()] });
  const label = (regular) => `${regular.program}（${regular.kind}${regular.memberIds?.length ? `：${regular.memberIds.map(nameOf).join("・")}` : "：＝LOVE"}）`;
  return result(QA_STATUS.ANSWER, "regulars", {
    text: `${name ? `${name}の` : "メンバーの"}今のレギュラー番組など（登録上、最近まで放送が確認できたもの）は${list.length + radio.length}件です。`,
    details: [list.length ? `テレビ：${list.map(label).join("、")}` : null, radio.length ? `ラジオ：${radio.map((activity) => activity.title).join("、")}` : null, `テレビは、公式スケジュールで${formatQaDate(TV_VARIETY_CHECKED_DATE)}までに確かめた放送の記録から判断しています。`].filter(Boolean),
    evidence: [tvEvidence()],
    links: [{ label: "テレビ出演のページで見る", target: { kind: "tvVariety", memberId: memberId ?? undefined } }],
  });
}

// 【R14】2人以上がそろって出ているレギュラー番組など（今のもの）
function answerRegularsTogether(memberIds) {
  const names = memberIds.map(nameOf).join("と");
  const list = currentRegulars().filter((regular) => memberIds.every((id) => (regular.memberIds ?? []).includes(id)));
  if (!list.length) return notFound("regularsTogether", `${QA_NOT_FOUND_TEXT}${names}がそろって出ている今のレギュラー番組は、アプリに登録されていません。`, { reason: "noData", evidence: [tvEvidence()] });
  return result(QA_STATUS.ANSWER, "regularsTogether", {
    // 【R17】番組の個人活動の記録（「何曜日を担当してる？」の続きに使う）
    refs: list.flatMap((regular) => findRecordsByName(regular.program.replace(/（.*$/, ""), [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES_FOR_QA], (activity) => activity.title)).map((activity) => ({ type: "activity", id: activity.id })),
    text: list.length === 1 ? `${names}がそろって出ている今のレギュラー番組などは「${list[0].program}」です（登録上）。` : `${names}がそろって出ている今のレギュラー番組などは${list.length}件です（登録上）。`,
    details: list.map((regular) => `${regular.program}（${regular.kind}${regular.memberIds?.length ? `：${regular.memberIds.map(nameOf).join("・")}` : ""}）`),
    evidence: [tvEvidence()],
    links: [{ label: "テレビ出演のページで見る", target: { kind: "tvVariety", memberId: memberIds[0] } }],
  });
}

// 質問の中の、レギュラーなどの番組の名前（4文字以上でぴったり含まれるもの）
function findRegularProgram(parsed) {
  const strip = (name) => normalizeTerm(name.replace(/[（(].*?[)）]/g, ""));
  const hits = TV_VARIETY_REGULARS.filter((regular) => {
    const name = strip(regular.program);
    return name.length >= 4 && normalizeQuestion(parsed.raw, { removeGroupName: false }).includes(name);
  });
  if (!hits.length) return null;
  const name = strip(hits[0].program);
  return hits.filter((regular) => strip(regular.program) === name);
}

function answerProgram(regulars) {
  const memberIds = [...new Set(regulars.flatMap((regular) => regular.memberIds ?? []))];
  const first = regulars.map((regular) => regular.firstDate).sort()[0];
  const last = regulars.map((regular) => regular.lastDate).sort().at(-1);
  // 【R17】同じ番組の個人活動の記録（「2025年に務めたのは誰？」「いつから？」の続きに使う）
  const sameProgramActivities = findRecordsByName(regulars[0].program.replace(/（.*$/, ""), [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES_FOR_QA], (activity) => activity.title);
  return result(QA_STATUS.ANSWER, "program", {
    answerMemberIds: memberIds,
    refs: sameProgramActivities.map((activity) => ({ type: "activity", id: activity.id })),
    text: `「${regulars[0].program}」（${regulars[0].kind}）に出ているのは${memberIds.length ? memberIds.map(nameOf).join("・") : "＝LOVE（メンバーの名前の登録なし）"}です（登録上）。`,
    details: [`放送の記録：${formatQaDate(first)}〜${formatQaDate(last)}`],
    evidence: [tvEvidence()],
    links: [{ label: "テレビ出演のページで見る", target: { kind: "tvVariety", query: regulars[0].program } }],
  });
}

function isActiveActivity(activity, today) {
  const status = activity.status === ACTIVITY_STATUS.UPCOMING && activity.startDate && activity.startDate <= today ? ACTIVITY_STATUS.ONGOING : activity.status;
  if (status === ACTIVITY_STATUS.ONGOING) return true;
  if (status === ACTIVITY_STATUS.LIMITED) return !activity.endDate || activity.endDate >= today;
  return false;
}

let todayForActivities = getTodayInJapan();
// 【R18】確かめる流れで選んだ候補（answerQuestion の options.bind）：ライブ（live）・公演（perf）
let activeBind = null;
function applyBind(bind) {
  if (bind?.type === "perf") setBoundShow(liveShowOfPerformance(bind.id)?.key ?? null, bind.id);
  else setBoundShow(bind?.type === "live" ? bind.id : null);
}
function activeActivities(memberId, today = todayForActivities) {
  return MEMBER_ACTIVITIES.filter((activity) => (activity.memberId === memberId || (activity.relatedMemberIds ?? []).includes(memberId)) && isActiveActivity(activity, today));
}

// 「今何をしている？」「今の仕事は？」「個人活動は？」：個人ページの「今の主な活動」と同じもの・同じ順（R12）
function answerActivities(memberId, today) {
  const name = nameOf(memberId);
  const list = currentActivitiesForMember(memberId, today);
  if (!list.length) return notFound("memberActivities", `${QA_NOT_FOUND_TEXT}${name}の今の活動は、アプリに登録されていません。`, { links: [memberLink(memberId)] });
  return result(QA_STATUS.ANSWER, "memberActivities", {
    text: `${name}の今の主な活動は、個人ページの「今の主な活動」と同じ${list.length}件です。`,
    details: list.map((activity) => `${activity.title}${activity.description ? `：${firstSentence(activity.description)}` : ""}`),
    evidence: [evidence("個人活動の記録（公式・本人の発表など）", { urls: list.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 3) })],
    links: [memberLink(memberId)],
  });
}

function cmDate(cm) {
  return cm.date ?? cm.startDate ?? "";
}

// 【R16】売上・チャートの記録（オリコン1位の作品数・作品のオリコン初週・Hot100 1位の曲）
function answerSalesRecord(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const salesEvidence = (urls = []) => evidence("CD の売上・チャートの記録（オリコン・Billboard JAPAN）", { checkedAt: CD_SALES_CHECKED_AT, urls });
  // 初めてオリコン1位をとったシングル
  if (/オリコン/.test(raw) && /1位|頂点|トップ/.test(raw) && /初めて|最初|初の|一番最初/.test(raw)) {
    const first = CD_SALES_SINGLES.filter((row) => row.oriconPeak?.rank === 1).map((row) => WORK_BY_ID.get(row.workId)).filter(Boolean).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))[0];
    if (first) {
      const titleSong = SONGS.find((song) => song.workId === first.workId && song.category === CATEGORY.TITLE_TRACK);
      return result(QA_STATUS.ANSWER, "salesRecord", { subjectWorkId: first.workId, answerSongId: titleSong?.id ?? null, text: `初めてオリコン週間シングルランキングで1位をとったのは、${cdBonusWorkLabel(first)}「${first.title}」（${formatQaDate(first.releaseDate)}発売）です。`, evidence: [salesEvidence()] });
    }
  }
  if (/オリコン/.test(raw) && /1位/.test(raw) && /何作|何枚|何回|いくつ/.test(raw)) {
    const record = SONG_RECORDS.find((entry) => entry.id === "oricon-no1-count");
    if (record) return result(QA_STATUS.ANSWER, "salesRecord", { text: `オリコン週間シングルランキングの1位は${record.value}作です${record.unit.replace(/^作/, "")}。`, evidence: [salesEvidence([record.source?.url])] });
  }
  const work = parsed.workIds.length ? WORK_BY_ID.get(parsed.workIds[0]) : parsed.songIds.length ? workOfSong(SONG_BY_ID.get(parsed.songIds[0])) : null;
  if (work && /初週/.test(raw) && /オリコン|ビルボード|Billboard|枚|売上|売れ/.test(raw)) {
    const row = CD_SALES_SINGLES.find((entry) => entry.workId === work.workId);
    const oricon = row?.oriconFirstWeek;
    const billboard = row?.billboardFirstWeek;
    const wantsOricon = /オリコン/.test(raw) || !/ビルボード|Billboard/i.test(raw);
    if (wantsOricon && oricon?.manCopies) return result(QA_STATUS.ANSWER, "salesRecord", { text: `${cdBonusWorkLabel(work)}「${work.title}」のオリコン初週売上は${oricon.manCopies}万枚です${oricon.chartDate ? `（${oricon.chartDate}）` : ""}。`, details: billboard?.copies ? [`参考：Billboard JAPAN の初週は${billboard.copies.toLocaleString("ja-JP")}枚`] : [], evidence: [salesEvidence([oricon.source?.url])] });
    if (!wantsOricon && billboard?.copies) return result(QA_STATUS.ANSWER, "salesRecord", { text: `${cdBonusWorkLabel(work)}「${work.title}」の Billboard JAPAN 初週売上は${billboard.copies.toLocaleString("ja-JP")}枚です${billboard.chartDate ? `（${billboard.chartDate}）` : ""}。`, evidence: [salesEvidence([billboard.source?.url])] });
    return notFound("salesRecord", `${cdBonusWorkLabel(work)}「${work.title}」の${wantsOricon ? "オリコン" : "Billboard JAPAN の"}初週売上は、アプリに登録されていません。`, { reason: "noData", details: billboard?.copies && wantsOricon ? [`参考：Billboard JAPAN の初週は${billboard.copies.toLocaleString("ja-JP")}枚（別の集計）`] : [] });
  }
  if (/Hot\s*100|ホット100/i.test(raw) && /1位/.test(raw)) {
    let songs = SONG_RECORDS.filter((entry) => entry.kind === "hot100_no1").map((entry) => SONG_BY_ID.get(entry.songId)).filter(Boolean);
    const pair = /センターが?(2人|二人|ふたり)|Wセンター|ダブルセンター/.test(raw);
    if (pair) songs = songs.filter((song) => (song.center ?? []).length === 2 && !song.center.includes("全員"));
    if (!songs.length) return notFound("salesRecord", "当てはまる曲は、アプリに登録されていません。", { reason: "noData" });
    return result(QA_STATUS.ANSWER, "salesRecord", { resultSet: makeResultSet("song", "Billboard JAPAN Hot 100 で1位になった曲", songItems(songs.slice().sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)))), "asc"), handled: pair ? ["pairCenter"] : [], text: `Billboard JAPAN Hot 100 で1位になった曲${pair ? "のうち、センターが2人の曲" : ""}は、${songs.map((song) => `「${song.title}」（センター ${(song.center ?? []).join("・") || "登録なし"}）`).join("・")}です。`, evidence: [salesEvidence()], answerSongId: songs.length === 1 ? songs[0].id : null });
  }
  return null;
}

// 【R16】ビルボード（Billboard JAPAN）の初週売上の多い順
function answerFirstWeekTop(parsed) {
  if (/オリコン/.test(parsed.raw)) return notFound("cdSales", "オリコンの初週売上は、アプリに登録されていない作品が多いため、いちばんを決められません。", { reason: "partialCondition", details: ["ビルボード（Billboard JAPAN）の初週売上なら答えられます。"] });
  const rows = CD_SALES_SINGLES.filter((row) => row.billboardFirstWeek?.copies).map((row) => ({ row, work: WORK_BY_ID.get(row.workId) })).filter((entry) => entry.work).sort((a, b) => b.row.billboardFirstWeek.copies - a.row.billboardFirstWeek.copies);
  if (!rows.length) return notFound("cdSales", "初週売上のデータは、アプリに登録されていません。", { reason: "noData" });
  // N番目（「2番目に多い」「3位」）
  const rank = Number(/(\d+)番目|(\d+)位/.exec(parsed.raw.normalize("NFKC"))?.slice(1).find(Boolean) ?? 1);
  if (rank > 1) {
    const entry = rows[rank - 1];
    if (!entry) return notFound("cdSales", `${rank}番目の作品は、登録されているデータにはありません。`, { reason: "noData" });
    return result(QA_STATUS.ANSWER, "cdSalesTop", { text: `ビルボード（Billboard JAPAN）の初週売上で${rank}番目に多いのは、${cdBonusWorkLabel(entry.work)}「${entry.work.title}」の${entry.row.billboardFirstWeek.copies.toLocaleString("ja-JP")}枚です（登録されている${rows.length}作の中で）。`, details: rows.slice(0, rank + 1).map((item, index) => `${index + 1}位：${cdBonusWorkLabel(item.work)}「${item.work.title}」 ${item.row.billboardFirstWeek.copies.toLocaleString("ja-JP")}枚`), evidence: [evidence("CD の売上（Billboard JAPAN の初週売上）", { checkedAt: CD_SALES_CHECKED_AT })], links: [workLink(entry.work.workId)] });
  }
  const top = rows[0];
  return result(QA_STATUS.ANSWER, "cdSalesTop", {
    text: `ビルボード（Billboard JAPAN）の初週売上でいちばん多いのは、${cdBonusWorkLabel(top.work)}「${top.work.title}」の${top.row.billboardFirstWeek.copies.toLocaleString("ja-JP")}枚です（登録されている${rows.length}作の中で）。`,
    details: rows.slice(1, 4).map((entry, index) => `${index + 2}位：${cdBonusWorkLabel(entry.work)}「${entry.work.title}」 ${entry.row.billboardFirstWeek.copies.toLocaleString("ja-JP")}枚`),
    evidence: [evidence("CD の売上（Billboard JAPAN の初週売上）", { checkedAt: CD_SALES_CHECKED_AT, urls: [top.row.billboardFirstWeek.source?.url].filter(Boolean) })],
    links: [workLink(top.work.workId)],
  });
}

function answerCommercials(memberId, parsed) {
  // 【R16】期間・テレビCM・共演（「≠MEの子と一緒に出てるCM」）・一覧
  const raw = parsed?.raw?.normalize("NFKC") ?? "";
  const period = parsed ? extractQaPeriod(raw, todayForActivities) : null;
  const tvOnly = /テレビCM|テレビのCM|TVCM|TVのCM/i.test(raw);
  const coStar = /≠ME|≒JOY|ノイミー|ニアジョイ/i.exec(raw)?.[0]?.replace(/ノイミー/, "≠ME").replace(/ニアジョイ/, "≒JOY") ?? null;
  // 【R17】共演者を聞く（「テレビCMで共演した俳優は？」）：共演の記録がある CM の共演者
  const asksCoStars = !coStar && /共演/.test(raw);
  // 【R17】企業の名前（「マクドナルドのCM」）・初めての／いちばん新しい
  const brandWord = [...new Set(COMMERCIALS.map((cm) => String(cm.brand).replace(/「.*$/, "").replace(/^日本/, "").trim()))].filter((brand) => brand.length >= 2).sort((a, b) => b.length - a.length).find((brand) => normalizeTerm(raw).includes(normalizeTerm(brand)));
  const pickFirstCm = /初めて|最初|一番古い|いちばん古い/.test(raw);
  const pickLatestCm = /一番新しい|いちばん新しい|最新|直近/.test(raw);
  if (memberId && brandWord && !asksCoStars && !coStar) {
    const name = nameOf(memberId);
    const list = getMemberCommercials(memberId).filter((cm) => normalizeTerm(cm.brand).includes(normalizeTerm(brandWord))).filter((cm) => !tvOnly || /テレビCM/.test(cm.kind ?? "")).filter((cm) => !period || (cmDate(cm) >= period.from && cmDate(cm) <= period.to)).sort((a, b) => cmDate(a).localeCompare(cmDate(b)));
    const what = `${name}の${period ? `${period.label}の` : ""}${brandWord}の${tvOnly ? "テレビ" : ""}CM`;
    if (!list.length) return notFound("commercialList", `${what}は、アプリに登録されていません。`, { reason: "noData", handled: ["commercial"], evidence: [evidence("CM・企業コラボの記録")] });
    const picked = pickFirstCm ? [list[0]] : pickLatestCm ? [list.at(-1)] : list;
    const line = (cm) => `${formatQaDate(cmDate(cm))}：${cm.brand}${cm.title ? (/[「」]/.test(cm.title) ? ` ${cm.title}` : `「${cm.title}」`) : ""}（${cm.kind ?? ""}）`;
    return result(QA_STATUS.ANSWER, "commercialList", {
      handled: ["commercial"],
      text: picked.length === 1 && (pickFirstCm || pickLatestCm) ? `${what}で${pickFirstCm ? "初めての（いちばん古い）" : "いちばん新しい"}ものは、${line(picked[0])}です（登録上）。` : `${what}は、登録上${list.length}件です。`,
      details: (picked.length === 1 && (pickFirstCm || pickLatestCm) ? list : picked).map(line),
      refs: picked.map((cm) => ({ type: "commercial", id: cm.id })),
      // 【R18】一覧も持つ（「その中で堺雅人と共演したのは？」で絞れるように）
      resultSet: picked.length >= 2 ? makeResultSet("commercial", what, commercialItems(picked, cmDate, (cm) => cm.memberIds ?? []), "asc") : null,
      evidence: [evidence("CM・企業コラボの記録", { urls: list.flatMap((cm) => cm.sourceUrls ?? []).slice(0, 2) })],
      links: [memberLink(memberId)],
    });
  }
  const activeIds = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE).map((member) => member.id);
  const memberIdsOf = (cm) => (cm.memberIds?.length ? cm.memberIds : cm.groupParticipation === "all" ? activeIds : []);
  // 【R16】CM の出演者の中で一番年上・年下（「ソフトバンクのGalaxyのCMに出てる3人の中で一番年上は？」）
  if (!memberId && /一番年上|いちばん年上|最年長|一番年下|いちばん年下|最年少/.test(raw)) {
    const words = (raw.match(/[A-Za-z][A-Za-z0-9]{2,}|[ァ-ヶー]{3,}|[一-龯]{2,}/g) ?? []).filter((word) => !/CM|コマーシャル|メンバー|一番年上|最年長|一番年下|最年少/.test(word));
    const hits = COMMERCIALS.filter((cm) => words.length && words.every((word) => normalizeTerm(`${cm.brand} ${cm.title ?? ""}`).includes(normalizeTerm(word))) && (cm.memberIds ?? []).length >= 2);
    if (hits.length === 1) {
      const cast = hits[0].memberIds.map((id) => MEMBER_BY_ID.get(id)).filter((member) => member?.birthday).sort((a, b) => a.birthday.localeCompare(b.birthday));
      const pick = /年下|最年少/.test(raw) ? cast.at(-1) : cast[0];
      if (pick) return result(QA_STATUS.ANSWER, "commercialList", { text: `${hits[0].brand}の CM に出ている${cast.map((member) => member.name).join("・")}の中で、${/年下|最年少/.test(raw) ? "一番年下" : "一番年上"}は${pick.name}（${formatQaDate(pick.birthday)}生まれ）です。`, evidence: [evidence("CM・企業コラボの記録"), evidence("メンバーのプロフィール（公式サイト）")], answerMemberId: pick.id });
    }
  }
  if (period || tvOnly || coStar || asksCoStars || /一覧|全部|ぜんぶ|リスト/.test(raw)) {
    let list = (memberId ? getMemberCommercials(memberId) : COMMERCIALS).slice();
    if (asksCoStars) {
      const withCo = list.filter((cm) => cm.coStars && (!tvOnly || /テレビCM/.test(cm.kind ?? "")) && (!period || (cmDate(cm) >= period.from && cmDate(cm) <= period.to)));
      const who = [memberId ? nameOf(memberId) : null, period ? period.label : null, tvOnly ? "テレビCM" : "CM"].filter(Boolean).join("の");
      if (!withCo.length) return notFound("commercialCoStars", `${who}で共演した人の記録は、アプリに登録されていません。`, { reason: "noData", handled: ["commercial"], evidence: [evidence("CM・企業コラボの記録")] });
      return result(QA_STATUS.ANSWER, "commercialCoStars", {
        handled: ["commercial"],
        text: `${who}で共演した人は、${[...new Set(withCo.map((cm) => cm.coStars))].join("・")}です（共演の記録がある CM）。`,
        details: withCo.map((cm) => `${formatQaDate(cmDate(cm))}：${cm.brand}${cm.title ? (/[「」]/.test(cm.title) ? ` ${cm.title}` : `「${cm.title}」`) : ""}（${cm.kind ?? ""}・共演 ${cm.coStars}）`),
        refs: withCo.map((cm) => ({ type: "commercial", id: cm.id })),
        evidence: [evidence("CM・企業コラボの記録", { urls: withCo.flatMap((cm) => cm.sourceUrls ?? []).slice(0, 2) })],
        links: memberId ? [memberLink(memberId)] : [],
      });
    }
    if (period) list = list.filter((cm) => cmDate(cm) >= period.from && cmDate(cm) <= period.to);
    if (tvOnly) list = list.filter((cm) => /テレビCM/.test(cm.kind ?? ""));
    if (coStar) list = list.filter((cm) => String(cm.coStars ?? "").includes(coStar));
    // 【R17】CM の題の言葉（「月見スイーツのテレビCM」）：題・説明にその言葉がある CM だけ（一部の CM にだけある言葉のとき）
    const titleWords = (raw.match(/[一-龯々ァ-ヶー]{3,}/g) ?? []).filter((word) => !/テレビ|メンバー|コマーシャル|出演|共演|マック|マクド|ミスド|ファミマ|ケンタ|セブン/.test(word) && !COMMERCIALS.some((cm) => String(cm.brand).includes(word)) && !MEMBERS.some((member) => member.name.includes(word) || word.includes(member.name)) && COMMERCIALS.some((cm) => `${cm.title ?? ""} ${cm.description ?? ""}`.includes(word)) && !COMMERCIALS.every((cm) => `${cm.title ?? ""} ${cm.description ?? ""}`.includes(word)));
    if (titleWords.length) list = list.filter((cm) => titleWords.every((word) => `${cm.brand} ${cm.title ?? ""} ${cm.description ?? ""}`.includes(word)));
    list.sort((a, b) => cmDate(a).localeCompare(cmDate(b)));
    const what = [memberId ? nameOf(memberId) : null, period ? period.label : null, titleWords.length ? titleWords.join("・") : null, coStar ? `${coStar}のメンバーと共演` : null, tvOnly ? "テレビCM" : "CM・企業コラボ"].filter(Boolean).join("・");
    const handled = [coStar ? "otherGroup" : null].filter(Boolean);
    if (!list.length) return notFound("commercialList", `「${what}」に当てはまる記録は、アプリに登録されていません。`, { reason: "noData", handled, evidence: [evidence("CM・企業コラボの記録")] });
    const castOfList = [...new Set(list.flatMap((cm) => memberIdsOf(cm)))].filter((id) => MEMBER_BY_ID.has(id));
    const asksPeople = /(メンバー|人|子)(は|って)?[？?]?$|誰/.test(raw);
    return result(QA_STATUS.ANSWER, coStar ? "commercialCoStars" : "commercialList", {
      handled,
      answerMemberIds: asksPeople ? castOfList : [],
      text: asksPeople && castOfList.length ? `「${what}」に出ている＝LOVE のメンバーは、${castOfList.map(nameOf).join("・")}です（登録上${list.length}件）。` : `「${what}」は、登録上${list.length}件です。`,
      details: list.slice(0, 12).map((cm) => `${formatQaDate(cmDate(cm))}：${cm.brand}${cm.title ? (/[「」]/.test(cm.title) ? ` ${cm.title}` : `「${cm.title}」`) : ""}（${cm.kind ?? ""}${coStar && cm.coStars ? `・共演 ${cm.coStars}` : ""}）`),
      resultSet: makeResultSet("commercial", what, commercialItems(list, cmDate, memberIdsOf), "asc"),
      // 【R18】少ない件数なら、答えの CM を参照にする（「そのCMで共演したキャラクターは？」）
      refs: list.length <= 3 ? list.map((cm) => ({ type: "commercial", id: cm.id })) : [],
      evidence: [evidence("CM・企業コラボの記録", { urls: list.flatMap((cm) => cm.sourceUrls ?? []).slice(0, 2) })],
      links: memberId ? [memberLink(memberId)] : [],
    });
  }
  if (memberId) {
    const name = nameOf(memberId);
    // CM のページ（個人ページの CM の欄）と同じ数え方
    const list = getMemberCommercials(memberId);
    if (!list.length) return notFound("memberCommercials", `${QA_NOT_FOUND_TEXT}${name}の個人の CM・企業コラボは、アプリに登録されていません。`, { details: ["＝LOVE 名義（グループ）の CM は「最近の企業コラボは？」で聞けます。"], links: [memberLink(memberId)] });
    return result(QA_STATUS.ANSWER, "memberCommercials", {
      resultSet: makeResultSet("commercial", `${name}の CM・企業コラボ`, commercialItems(list.slice().sort((a, b) => cmDate(b).localeCompare(cmDate(a))), cmDate, memberIdsOf), "desc"),
      text: `${name}の個人の CM・企業コラボは、登録上${list.length}件です。`,
      details: list.slice(0, 4).map((cm) => `${formatQaDate(cmDate(cm))}：${cm.brand}${cm.title ? (/[「」]/.test(cm.title) ? ` ${cm.title}` : `「${cm.title}」`) : ""}`),
      evidence: [evidence("CM・企業コラボの記録", { urls: list.flatMap((cm) => cm.sourceUrls ?? []).slice(0, 2) })],
      links: [memberLink(memberId)],
    });
  }
  const list = COMMERCIALS.slice().sort((a, b) => cmDate(b).localeCompare(cmDate(a)));
  const shown = list.slice(0, 5);
  return result(QA_STATUS.ANSWER, "recentCommercials", {
    text: `登録されている CM・企業コラボの新しいものは、${formatQaDate(cmDate(shown[0]))}の「${shown[0].brand}」です。`,
    details: shown.map((cm) => `${formatQaDate(cmDate(cm))}：${cm.brand}${cm.isGroup ? "（＝LOVE）" : (cm.memberIds ?? []).length ? `（${(cm.memberIds ?? []).map(nameOf).filter(Boolean).join("・")}）` : ""}`),
    evidence: [evidence("CM・企業コラボの記録", { urls: shown.flatMap((cm) => cm.sourceUrls ?? []).slice(0, 2) })],
    links: [{ label: "CM・企業コラボのページで見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="commercials"]' } } }],
  });
}

function answerWorks(memberId, kind, parsed = null, today = todayForActivities) {
  const name = nameOf(memberId);
  const pools = { stage: STAGE_PRODUCTIONS, voice: VOICE_APPEARANCES };
  const label = { stage: "舞台", voice: "声優（アニメ・ゲームなど）" }[kind];
  // 【R15】期間（「来年の」「2025年の」）があれば、その期間の作品だけ（並びの日付 sortKey で）
  const twoYears = parsed && new Set([...parsed.raw.normalize("NFKC").matchAll(/((?:19|20)\d{2})年/g)].map((m) => m[1])).size >= 2;
  const period = parsed && !twoYears ? extractQaPeriod(parsed.raw.normalize("NFKC"), today) : null;
  // 【R17】種類の言葉（「ミュージカル出てたよね？」）があれば、その種類の作品だけ
  const raw = parsed?.raw?.normalize("NFKC") ?? "";
  // 【v455 qa4】「アニメ」だけのとき（「衣織が声優をしたアニメは？」）は、TVアニメ・劇場アニメの両方（ゲーム・吹替などを除く）
  const categoryWord = kind === "stage" ? /ミュージカル|朗読劇/.exec(raw)?.[0] : /劇場アニメ|アニメ映画|TVアニメ|テレビアニメ|ゲーム|吹き?替え|ナレーション|ボイスドラマ|アニメ/.exec(raw)?.[0];
  const categoryOf = (work) => (categoryWord === "アニメ映画" ? "劇場アニメ" : categoryWord === "テレビアニメ" ? "TVアニメ" : /吹き?替え/.test(categoryWord ?? "") ? "日本語吹替" : categoryWord);
  // 【v456 qa5】声は、その人の配役の種類で絞る（同じアニメの中のナレーションは「アニメの声優」に入れない。「名前のある役」は端役を除く）
  const voiceKinds = kind === "voice" ? voiceKindsAsked(raw) : [];
  const namedOnly = kind === "voice" && NAMED_ROLE_ASK.test(raw);
  const myCast = (work) => (work.casts ?? []).find((cast) => cast.memberId === memberId);
  const fitsKind = (work) => (kind === "voice" ? voiceCastMatches(work, myCast(work), voiceKinds, namedOnly) : !categoryWord || String(work.category ?? "").includes(categoryOf(work)));
  const list = (pools[kind] ?? []).filter((work) => myCast(work) && (!period || (String(work.sortKey) >= period.from && String(work.sortKey) <= period.to)) && fitsKind(work)).slice().sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
  // 聞かれた種類に当たらなかった、ほかの種類の声の出演（「大場花菜はアニメの声優をした？」→ アニメの中のナレーションなど）
  const otherKinds = kind === "voice" && (voiceKinds.length || namedOnly) ? [...new Set(VOICE_APPEARANCES.filter((work) => myCast(work) && !list.includes(work)).map((work) => `${voiceCastKind(work, myCast(work))}「${work.title}」${myCast(work).role ?? myCast(work).credit ? `（${myCast(work).role ?? myCast(work).credit}）` : ""}`))] : [];
  if (!list.length) return notFound(`member${kind}`, `${QA_NOT_FOUND_TEXT}${name}の${period ? `${period.label}の` : ""}${categoryWord ? `${categoryWord}の` : ""}${namedOnly ? "名前のある役の" : ""}${label}の出演は、アプリに登録されていません。`, { reason: "noData", links: [memberLink(memberId)], ...(otherKinds.length ? { details: [`ほかの種類の声の出演：${otherKinds.slice(0, 4).join("・")}`] } : {}) });
  return result(QA_STATUS.ANSWER, `member${kind}`, {
    // 【v457 qa7】答えの1行ずつに役名（「（静香）」）を書いている。「役名は？」の答えとして足りていることを、答えの種類の確かめ（js/qaAnswerKind.js）に知らせる
    providesRoles: list.slice(0, 5).some((work) => work.casts.find((entry) => entry.memberId === memberId)?.role),
    resultSet: makeResultSet("activity", `${name}の${categoryWord ? `${categoryWord}の` : ""}${label}の出演`, stageItems(list, memberId), "desc"),
    text: list.length === 1 && categoryWord ? `${name}の${categoryWord}の出演は、登録上1件：${list[0].yearLabel}「${list[0].title}」です。` : `${name}の${categoryWord ? `${categoryWord}の${kind === "voice" ? "声優" : label}` : label}の出演は、登録上${list.length}件です。`,
    details: [...list.slice(0, 5).map((work) => {
      const cast = work.casts.find((entry) => entry.memberId === memberId);
      // 役名が無いときは表記（「ナレーション」「声の出演」）を出す
      const role = cast?.role ?? cast?.credit;
      return `${work.yearLabel}「${work.title}」${role ? `（${role}）` : ""}`;
    }), ...(otherKinds.length ? [`ほかの種類の声の出演：${otherKinds.slice(0, 4).join("・")}`] : [])],
    evidence: [evidence("舞台・声優の出演記録", { urls: list.flatMap((work) => (work.links ?? []).map((link) => link.url)).slice(0, 2) })],
    links: [memberLink(memberId)],
  });
}

function answerDrama(memberId, parsed = null, today = todayForActivities) {
  const name = nameOf(memberId);
  const futureOnly = parsed ? /次の|次回|今後|これから|決まって|予定/.test(parsed.raw) : false;
  let list = MEMBER_ACTIVITIES.filter((activity) => (activity.memberId === memberId || (activity.relatedMemberIds ?? []).includes(memberId)) && /ドラマ|映画/.test(`${activity.title}${activity.description ?? ""}`) && (!futureOnly || (activity.startDate ?? "") >= today));
  // 【R17】「映画」「ドラマ」「実写」と聞かれたら、その種類の記録だけ（当たるものがあるときだけ絞る）
  let narrowed = list;
  const raw = parsed?.raw?.normalize("NFKC") ?? "";
  if (/映画/.test(raw) && !/ドラマ/.test(raw) && narrowed.some((activity) => /映画/.test(`${activity.title}${activity.description ?? ""}`))) narrowed = narrowed.filter((activity) => /映画/.test(`${activity.title}${activity.description ?? ""}`));
  if (/ドラマ/.test(raw) && !/映画/.test(raw) && narrowed.some((activity) => /ドラマ/.test(activity.title))) narrowed = narrowed.filter((activity) => /ドラマ/.test(activity.title));
  if (/実写/.test(raw) && narrowed.some((activity) => /実写/.test(`${activity.title}${activity.description ?? ""}`))) narrowed = narrowed.filter((activity) => /実写/.test(`${activity.title}${activity.description ?? ""}`));
  list = narrowed;
  if (!list.length && futureOnly) return notFound("memberDrama", `${QA_NOT_FOUND_TEXT}${name}のこれからのドラマ・映画の出演は、アプリに登録されていません。`, { details: ["まだ発表されていない出演は入っていません。"], links: [memberLink(memberId)] });
  if (!list.length) return notFound("memberDrama", `${QA_NOT_FOUND_TEXT}${name}のドラマ・映画の出演は、アプリに登録されていません。`, { links: [memberLink(memberId)] });
  return result(QA_STATUS.ANSWER, "memberDrama", {
    refs: activityRefs(list),
    text: `${name}のドラマ・映画の出演（登録上）は${list.length}件です。`,
    details: list.slice(0, 5).map((activity) => `${activity.startDate ? `${formatQaDate(activity.startDate)}：` : ""}${activity.title}`),
    evidence: [evidence("個人活動の記録", { urls: list.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 2) })],
    links: [memberLink(memberId)],
  });
}

// ---- YouTube ----

// 【2026-12-02 R14 本人の依頼】出演が「確定」（手で確認・公式の出演者の表記）の動画と、「推定」（タイトル・説明の名前）の動画を分けて数える。
// 推定を確定として数えない。「推定も含めて」と聞かれたときだけ、推定も一覧に入れる（どれが推定かを書く）
const CONFIRMED_STATUSES = new Set([APPEARANCE_STATUS.MANUAL, APPEARANCE_STATUS.CAST_LIST]);
const INFERRED_STATUSES = new Set([APPEARANCE_STATUS.TITLE_NAME, APPEARANCE_STATUS.DESCRIPTION_NAME]);

// 【R15】動画の題名の言葉（質問の言い方 → 題名に出てくる言葉）。表に無い言葉で内容を推測しない
const VIDEO_TITLE_WORDS = [
  [/料理|ごはん作|ご飯作|クッキング/, ["料理", "クッキング"]], [/話して|話してる|しゃべ|喋|対談|トーク/, ["対談", "トーク"]], [/会議/, ["会議"]],
  [/ゲーム/, ["ゲーム"]], [/旅|旅行/, ["旅"]], [/ドライブ/, ["ドライブ"]], [/メイク|化粧/, ["メイク"]], [/歌って|歌ってみた/, ["歌ってみた"]],
];
const youtubeDate = (video) => formatQaDate(String(video.publishedAt).slice(0, 10));
const inPeriodRaw = (video, period) => !period || (String(video.publishedAt).slice(0, 10) >= period.from && String(video.publishedAt).slice(0, 10) <= period.to);

function answerYoutube(memberIds, parsed) {
  const snapshot = getYoutubeAppearanceSnapshot();
  const raw = parsed.raw.normalize("NFKC");
  // 【R16】2人以上の YouTube：その全員でやっている個人活動のチャンネル（「まいかとあんなのYouTubeなんだっけ」）
  if (memberIds.length >= 2) {
    const channel = MEMBER_ACTIVITIES.find((activity) => activity.type === ACTIVITY_TYPE.YOUTUBE && memberIds.every((id) => activity.memberId === id || (activity.relatedMemberIds ?? []).includes(id)));
    if (channel && !/動画|一緒に出|共演/.test(raw)) {
      return result(QA_STATUS.ANSWER, "memberYoutubeChannel", { refs: [{ type: "activity", id: channel.id }], coversAllMembers: true, text: `${memberIds.map(nameOf).join("と")}の YouTube チャンネルは「${channel.title}」です。`, details: [channel.description ? firstSentence(channel.description) : null].filter(Boolean), evidence: [evidence("個人活動の記録（公式・本人の発表など）", { urls: channel.sourceUrls ?? [] })], links: channel.url ? [{ label: "チャンネルを開く", url: channel.url }] : [] });
    }
  }
  const everything = snapshot?.videos ?? [];
  const all = everything.filter(isConfirmedAppearance);
  // 【v466 pp13】同意の前（データをまだ読んでいない）は、読めないとは言わず、同意すると答えられると言う（図鑑の入口で同意の確認が出る）
  if (!all.length && snapshot?.state === YOUTUBE_DATA_STATE.IDLE && !hasYoutubeConsent()) return notFound("youtube", "YouTube 出演図鑑の情報は、YouTube の機能に同意すると答えられます。", { reason: "noConsent", details: ["［YouTube 出演図鑑を開く］を押すと、同意の確認が出ます。同意しなくても、ほかの質問には答えます。"], links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
  if (!all.length) return notFound("youtube", "YouTube 出演のデータを読み込めていないため、確認できません。", { reason: "notLoaded", details: ["通信できるときに、YouTube 出演図鑑を開いてから、もう一度聞いてください。"], links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
  const period = extractQaPeriod(raw, todayForActivities);
  // 【R16】「出演が推定になってる動画って何本？」：推定の動画（メンバーの名前が無いとき）
  if (!memberIds.length && /推定/.test(raw)) {
    const inferredAll = everything.filter((video) => INFERRED_STATUSES.has(video.status) && inPeriodRaw(video, period));
    if (!inferredAll.length) return notFound("youtube", "出演が推定になっている動画は、YouTube 出演図鑑にありません。", { reason: "noData" });
    return result(QA_STATUS.ANSWER, "youtube", { reason: "inferredOnly", text: `出演が推定（題名・概要欄の名前などから判断。確定ではない）になっている動画は${inferredAll.length}本です。`, details: inferredAll.map((video) => `${youtubeDate(video)}「${video.title}」（推定：${(video.inferredMemberIds ?? video.memberIds ?? []).map(nameOf).filter(Boolean).join("・") || "メンバー"}）`), links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
  }
  // 【R15】出演者がまだ分かっていない動画
  if (/分かってない|わかってない|分かっていない|わかっていない|分からない動画|わからない動画|未確認|出演者不明|確認できていない|確認できてない|確認されていない|決まっていない/.test(raw) && !memberIds.length) {
    const unknownCast = everything.filter((video) => video.status === APPEARANCE_STATUS.UNCONFIRMED && inPeriodRaw(video, period));
    if (!unknownCast.length) return notFound("youtubeUnconfirmed", "出演者がまだ確認されていない動画は、YouTube 出演図鑑にありません。", { links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
    return result(QA_STATUS.ANSWER, "youtubeUnconfirmed", { text: `出演者がまだ確認されていない動画は${unknownCast.length}本です（YouTube 出演図鑑）。`, details: unknownCast.map((video) => `${youtubeDate(video)}「${video.title}」`), links: [{ label: "YouTube 出演図鑑で見る", target: { kind: "youtubeAppearances" } }] });
  }
  // 【R15】映像に映っているだけ（本編の出演ではない）
  if (memberIds.length && /映ってる|映っている|映り込|チラッと|ちらっと|映像だけ|少しだけ映/.test(raw)) {
    const footage = everything.filter((video) => memberIds.every((id) => (video.footageMemberIds ?? []).includes(id)) && inPeriodRaw(video, period));
    if (!footage.length) return notFound("youtubeFootage", `${memberIds.map(nameOf).join("と")}が映像に映っているだけの動画は、YouTube 出演図鑑に登録されていません。`, { details: ["映像に映っているだけの出演は、図鑑で確かめられたものだけを登録しています。"], links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances", memberIds } }] });
    return result(QA_STATUS.ANSWER, "youtubeFootage", { text: `${memberIds.map(nameOf).join("と")}が映像に映っている動画（本編の出演ではない）は${footage.length}本です。`, details: footage.map((video) => `${youtubeDate(video)}「${video.title}」`), links: [{ label: "YouTube 出演図鑑で見る", target: { kind: "youtubeAppearances", memberIds } }] });
  }
  const inPeriod = (video) => !period || (String(video.publishedAt).slice(0, 10) >= period.from && String(video.publishedAt).slice(0, 10) <= period.to);
  const titleWords = VIDEO_TITLE_WORDS.filter(([pattern]) => pattern.test(raw)).flatMap(([, words]) => words);
  const hasTitleWord = (video) => !titleWords.length || titleWords.some((word) => String(video.title).includes(word));
  // 「去年の10月に上がった動画って誰が出てた？」：メンバーの名前が無く、出演者を聞いている → 期間の動画の出演者（確認できていないものはそう言う）
  if (!memberIds.length && /誰|だれ|出てた|出てる|出演者/.test(raw) && (period || titleWords.length)) {
    const list = everything.filter((video) => inPeriod(video) && hasTitleWord(video));
    if (!list.length) return notFound("youtubeCast", `${period ? `${period.label}に公開された` : ""}${titleWords.length ? `題名に「${titleWords[0]}」がある` : ""}動画は、YouTube 出演図鑑にありません。`, { links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
    const lines = list.map((video) => `${youtubeDate(video)}「${video.title}」：${video.status === APPEARANCE_STATUS.UNCONFIRMED ? "出演者は確認されていません" : `${(video.memberIds ?? []).map(nameOf).join("・") || "メンバー未確認"}（${CONFIRMED_STATUSES.has(video.status) ? "確定" : "推定"}）`}`);
    const known = list.filter((video) => video.status !== APPEARANCE_STATUS.UNCONFIRMED && (video.memberIds ?? []).length);
    if (!known.length) return notFound("youtubeCast", "その動画の出演者は、YouTube 出演図鑑ではまだ確認されていません。", { reason: "noData", details: lines, links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances" } }] });
    return result(QA_STATUS.ANSWER, "youtubeCast", { text: `${period ? `${period.label}に公開された` : ""}動画の出演者です（YouTube 出演図鑑）。`, details: lines, links: [{ label: "YouTube 出演図鑑で見る", target: { kind: "youtubeAppearances" } }] });
  }
  let videos = all;
  if (memberIds.length) videos = videos.filter((video) => memberIds.every((id) => allAppearingMemberIds(video).includes(id)));
  // 【R15】「2人で」「ひとりで」：出演者がちょうどその人たちの動画だけ
  const exact = memberIds.length > 0 && /2人で|ふたりで|二人で|2人だけ|ふたりだけ|ひとりで|1人で|一人で|単独|ソロで/.test(raw);
  if (exact) videos = videos.filter((video) => (video.memberIds ?? []).length === memberIds.length && memberIds.every((id) => (video.memberIds ?? []).includes(id)));
  if (period) videos = videos.filter(inPeriod);
  // 【R15】「ショート動画だけ」：題名ではなく、動画の種類の欄（kind）で絞る
  // 【R16】「ショートじゃない普通の動画」：ショート以外
  const notShort = /ショート(じゃ|では)な|ショート以外|普通の動画|ふつうの動画|通常の動画|長い動画/.test(raw);
  if (notShort) videos = videos.filter((video) => video.kind !== "short");
  else if (/ショート/.test(raw)) videos = videos.filter((video) => video.kind === "short");
  else if (parsed.year) videos = videos.filter((video) => Number(youtubeVideoYear(video)) === parsed.year);
  if (titleWords.length) {
    const titled = videos.filter(hasTitleWord);
    if (!titled.length) return notFound("youtube", `${QA_NOT_FOUND_TEXT}題名に「${titleWords.join("・")}」がある${memberIds.length ? `${memberIds.map(nameOf).join("と")}の` : ""}動画は、YouTube 出演図鑑にありません。`, { details: ["動画の内容は、題名に書かれていることだけで判断しています（中身は確かめていません）。"], links: [{ label: "YouTube 出演図鑑を開く", target: { kind: "youtubeAppearances", memberIds } }] });
    videos = titled;
  }
  // メンバーを聞いたとき：確定と推定に分ける（グループ全体のときは、＝LOVE が出ている動画すべて）
  const confirmed = memberIds.length ? videos.filter((video) => CONFIRMED_STATUSES.has(video.status)) : videos;
  const inferred = memberIds.length ? videos.filter((video) => INFERRED_STATUSES.has(video.status)) : [];
  // 「推定じゃなくて確定」「確定だけ」は推定を入れない
  const includeInferred = memberIds.length > 0 && /推定.*含め|推定も|推定込み|含めて|込みで|全部|ぜんぶ|推定のもの|推定の|推定と|かもしれない|分けて|確定してる|確定して(い)?る\?|確定\?/.test(parsed.raw) && !/推定じゃな|推定ではな|確定(だけ|のみ|して)/.test(parsed.raw);
  const shownPool = includeInferred ? [...confirmed, ...inferred] : confirmed;
  const who = memberIds.length ? memberIds.map(nameOf).join("と") : "＝LOVE";
  const both = memberIds.length >= 2 ? "の両方" : "";
  const yearText = period ? `${period.label}の` : parsed.year ? `${parsed.year}年の` : "";
  const links = [{ label: "YouTube 出演図鑑で見る", target: { kind: "youtubeAppearances", memberIds, year: parsed.year ?? undefined } }];
  const ev = [evidence("YouTube 出演図鑑（YouTube のデータ）", { checkedAt: snapshot.data?.fetchedAt ? String(snapshot.data.fetchedAt).slice(0, 10) : null })];
  if (!shownPool.length) {
    // 【R16】確定の動画が無く、推定の動画だけあるとき：「確定だけ」を聞かれていなければ、推定と分かる形で答える（数え方・札も「推定のみ」）
    if (inferred.length && /(確定|確実|本当に出て|ちゃんと出て).*(\?|？|の|か)$|確定\?|確定？/.test(parsed.raw.normalize("NFKC"))) {
      return result(QA_STATUS.ANSWER, "youtube", { reason: "inferredOnly", text: `いいえ、${who}${both}の出演は確定していません。題名・概要欄などから出演を推定している動画が${inferred.length}本あります（推定）。`, details: inferred.slice(0, 5).map((video) => `${youtubeDate(video)}「${video.title}」（推定）`), evidence: ev, links });
    }
    if (inferred.length && !/確定|確実|確認済|本当に|ちゃんと/.test(parsed.raw)) {
      const sortedInferred = inferred.slice().sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
      return result(QA_STATUS.ANSWER, "youtube", {
        reason: "inferredOnly",
        resultSet: makeResultSet("video", `${who}${both}の動画（推定）`, videoItems(sortedInferred), "desc"),
        text: `${who}${both}の出演が確定している${yearText}動画はありません。題名・概要欄などから出演を推定している動画が${inferred.length}本あります（確定ではありません）。`,
        details: [...sortedInferred.slice(0, 5).map((video) => `${youtubeDate(video)}「${video.title}」（推定）`), "推定は、題名や概要欄の名前から判断したもので、本人が出演しているとは確かめられていません。"],
        evidence: ev,
        links,
      });
    }
    if (inferred.length) {
      return notFound("youtube", `${who}${both}の出演が確定している${yearText}動画は、YouTube 出演図鑑にはまだありません（推定の動画が${inferred.length}本あります）。`, { reason: "inferredOnly", details: ["推定は、タイトルや説明に名前があるだけで、本人の出演を確かめていない動画です。「推定も含めて」と聞くと一覧を出します。"], evidence: ev, links });
    }
    return notFound("youtube", `${QA_NOT_FOUND_TEXT}${who}${both}が出演した${yearText}動画は、YouTube 出演図鑑に登録されていません。`, { links });
  }
  const old = parsed.has("past");
  const sorted = shownPool.slice().sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)) * (old ? 1 : -1));
  const label = (video) => `${youtubeDate(video)}「${video.title}」${INFERRED_STATUSES.has(video.status) ? "（推定）" : ""}`;
  const head = exact
    ? `出演が確認されているメンバーが${who}${memberIds.length === 1 ? "だけ" : "の2人だけ"}の${yearText}動画は、YouTube 出演図鑑に${confirmed.length}本あります。`
    : memberIds.length
    ? includeInferred
      ? `${who}${both}が出演した${yearText}動画は、確定${confirmed.length}本・推定${inferred.length}本です（YouTube 出演図鑑）。${/含め|合わせ|合計|全部で/.test(raw) ? `推定も含めると${confirmed.length + inferred.length}本です。` : ""}`
      : `${who}${both}の出演が確定している${yearText}動画は、YouTube 出演図鑑に${confirmed.length}本あります。`
    : `＝LOVE が出演した${yearText}動画は、YouTube 出演図鑑に${confirmed.length}本あります（公式チャンネル「イコラブ ノイミー ニアジョイ チャンネル」）。`;
  // 【R16】「一番新しいのどれ？」：先頭の1本をはっきり答える
  const pickNewest = /一番新しい|いちばん新しい|最新の|一番最近/.test(raw);
  return result(QA_STATUS.ANSWER, "youtube", {
    handled: notShort ? ["negation"] : [],
    resultSet: makeResultSet("video", `${who}${both}の動画`, videoItems(sorted), old ? "asc" : "desc"),
    text: pickNewest && sorted.length ? `${notShort ? "ショート以外で" : ""}いちばん新しい動画は、${label(sorted[0])}です。${head}` : head,
    details: [
      `${old ? "古い順" : "新しい順"}：`,
      ...sorted.slice(0, 5).map(label),
      ...(sorted.length > 5 ? [`ほか${sorted.length - 5}本（図鑑で見られます）`] : []),
      // 推定の動画の題名は、「確定」をはっきり聞かれていないときだけ見せる（数には入れない）
      exact ? "出演者の記録がすべてとは限らないため、本編にほかのメンバーが出ていないとは言い切れません。" : null,
      !includeInferred && inferred.length ? `ほかに、出演が推定の動画が${inferred.length}本あります（数に入れていません）${/確定|確実|確認済|ちゃんと出|本当に出/.test(parsed.raw) ? "。" : `：${inferred.slice(0, 3).map((video) => `「${video.title}」`).join("・")}`}` : null,
    ].filter(Boolean),
    evidence: ev,
    links,
  });
}

// ---- ライブ ----

function liveEvidence() {
  return evidence("ライブの記録（代表的な単独公演・ツアー・フェスなどを登録。すべての出演ではありません）");
}

// 【2026-12-02 R14】年の言葉（今年・去年・来年）
function yearFromWords(raw, today) {
  const year = Number(today.slice(0, 4));
  if (/一昨年|おととし/.test(raw)) return year - 2;
  if (/今年|ことし/.test(raw)) return year;
  if (/去年|昨年|きょねん/.test(raw)) return year - 1;
  if (/来年|らいねん/.test(raw)) return year + 1;
  return null;
}

// その年の、カレンダー（公式 SCHEDULE）の「ライブ・イベント」の予定の件数（読み込めていなければ null）
function calendarLiveCount(year) {
  const snapshot = getCalendarSnapshot();
  if (!snapshot || !Array.isArray(snapshot.events) || !snapshot.events.length) return null;
  return snapshot.events.filter((event) => event.category === "live" && !event.missing && event.status !== "cancelled" && event.dates.some((date) => date.startsWith(String(year)))).length;
}

function answerLivesInYear(year, today) {
  const list = LIVE_EVENTS.filter((event) => {
    const start = Number(String(event.startDate).slice(0, 4));
    const end = Number(String(event.endDate ?? event.startDate).slice(0, 4));
    return start <= year && year <= end && event.status !== LIVE_STATUS.CANCELLED;
  }).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  const calendarCount = calendarLiveCount(year);
  const calendarLine = calendarCount ? `＝LOVEカレンダー（公式 SCHEDULE）で「ライブ・イベント」に分類された${year}年の予定は${calendarCount}件です（フェス・イベントへの出演、メンバー個人の出演を含みます）。` : null;
  if (!list.length) return notFound("livesInYear", `${QA_NOT_FOUND_TEXT}${year}年のライブは、アプリのライブの記録に登録されていません。`, { details: [calendarLine].filter(Boolean), evidence: [liveEvidence()] });
  return result(QA_STATUS.ANSWER, "livesInYear", {
    resultSet: makeResultSet("live", `${year}年のライブ`, liveItems(list), "asc"),
    text: `${year}年の＝LOVE の主なライブ（単独公演・ツアーなど）は、ライブの記録で${list.length}件です。`,
    details: [
      ...list.map((event) => `${event.title}（${formatQaDate(event.startDate)}${event.endDate && event.endDate !== event.startDate ? `〜${formatQaDate(event.endDate)}` : ""}）${event.startDate > today ? "※予定" : ""}`),
      calendarLine,
    ].filter(Boolean),
    evidence: [liveEvidence()],
    links: list.slice(0, 3).map((event) => ({ label: `ライブページで「${event.title}」を見る`, target: { kind: "liveHub", view: "history", liveId: event.id } })),
  });
}

// 【R15】「6周年のコンサート」：ライブの記録の「6th ANNIVERSARY」
function answerAnniversaryLive(parsed, today) {
  const match = /(\d{1,2})周年/.exec(parsed.raw.normalize("NFKC"));
  if (!match || !/ライブ|コンサート|公演|ツアー/.test(parsed.raw)) return null;
  const n = Number(match[1]);
  const ordinal = `${n}${n === 1 ? "ST" : n === 2 ? "ND" : n === 3 ? "RD" : "TH"} ANNIVERSARY`;
  const list = LIVE_EVENTS.filter((event) => event.title.toUpperCase().includes(ordinal) || event.title.includes(`${n}周年`));
  if (!list.length) return notFound("anniversaryLive", `${QA_NOT_FOUND_TEXT}${n}周年のライブは、アプリのライブの記録に登録されていません。`, { reason: "noData", evidence: [liveEvidence()] });
  // 【R16】曲順を確かめられなかった公演（ツアーの各地）も、一覧に入れる（「広島は？」で選べるように）
  const shows = matchLiveShows(`${n}周年のライブ`).shows;
  const others = shows.filter((show) => !show.liveId);
  return result(QA_STATUS.ANSWER, "anniversaryLive", {
    resultSet: shows.length > 1 ? makeResultSet("live", `${n}周年のライブ`, liveShowItems(shows), "asc") : null,
    selectedLiveId: shows.length === 1 ? shows[0].key : undefined,
    text: `${n}周年のライブは、${list.map((event) => `「${event.title}」（${formatQaDate(event.startDate)}${event.endDate && event.endDate !== event.startDate ? `〜${formatQaDate(event.endDate)}` : ""}・${(event.venues ?? []).map((venue) => venue.name).join("・") || "会場の登録なし"}）`).join("、")}です。`,
    details: [...list.map((event) => event.episodeNote).filter(Boolean).slice(0, 2), others.length ? `このほかの公演（曲順は登録していません）：${others.map((show) => `${show.title.replace(/^.*?[（(]/, "").replace(/[）)]$/, "")}（${formatQaDate(show.startDate)}〜）`).join("・")}` : null].filter(Boolean),
    evidence: [liveEvidence()],
    links: list.slice(0, 2).map((event) => ({ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: event.id } })),
  });
}

function answerLiveByName(parsed) {
  const residual = residualText(parsed, [...P.live, ...P.releaseDate, "どこ", "会場", "開催", "行われた"]);
  if (residual.length < 3) return null;
  const list = LIVE_EVENTS.filter((event) => normalizeTerm(event.title).includes(residual));
  if (!list.length) return null;
  if (list.length > 1) {
    return result(QA_STATUS.CANDIDATES, "liveByName", {
      text: "いくつかのライブが当てはまります。どれのことですか？",
      candidates: list.slice(0, 6).map((event) => ({ label: event.title, target: { kind: "liveHub", view: "history", liveId: event.id } })),
      evidence: [liveEvidence()],
    });
  }
  const event = list[0];
  return result(QA_STATUS.ANSWER, "liveByName", {
    text: `「${event.title}」は${formatQaDate(event.startDate)}${event.endDate && event.endDate !== event.startDate ? `〜${formatQaDate(event.endDate)}` : ""}です。`,
    details: [(event.venues ?? []).length ? `会場：${joinNames(event.venues.map((venue) => venue.name).filter(Boolean), 4)}` : null].filter(Boolean),
    evidence: [evidence("ライブの記録", { checkedAt: event.lastVerifiedDate, urls: event.sourceUrls })],
    links: [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: event.id } }],
  });
}

// ---- 特典映像 ----

// 質問から、見つけた固有名詞・聞き方の言葉を除いた残り
function residualText(parsed, extraWords = []) {
  let text = parsed.loose;
  parsed.entities.forEach((entity) => {
    text = text.split(entity.term).join(" ");
  });
  [...normalizePhrases(extraWords), ...FILLERS].sort((a, b) => b.length - a.length).forEach((word) => {
    text = text.split(word).join(" ");
  });
  // 取り除いた残りの、1文字だけのひらがな（「入ってる」の「る」など）は言葉にしない
  return text.split(/\s+/).filter((piece) => piece && !(piece.length <= 1 && /^[ぁ-ゖ]$/.test(piece))).join("");
}

// 残りの文の、言葉のかたまり（2文字以上。長い順）
function residualChunks(parsed, extraWords = []) {
  let text = parsed.loose;
  parsed.entities.forEach((entity) => (text = text.split(entity.term).join(" ")));
  [...normalizePhrases(extraWords), ...FILLERS].sort((a, b) => b.length - a.length).forEach((word) => (text = text.split(word).join(" ")));
  return text.split(/\s+/).map((chunk) => chunk.replace(/^[はのがをにでもとへか]+|[はのがをにでもとへか]+$/g, "")).filter((chunk) => chunk.length >= 2).sort((a, b) => b.length - a.length);
}

function bonusCategoriesIn(parsed) {
  return BONUS_CATEGORY_WORDS.filter((category) => includesAny(parsed.loose, category.words)).map((category) => category.id);
}

function answerBonus(parsed) {
  const workId = parsed.workIds[0] ?? (parsed.songIds.length ? SONG_BY_ID.get(parsed.songIds[0])?.workId : null) ?? (parsed.workNumber ? SINGLES.find((work) => work.number === parsed.workNumber)?.workId : null);
  const work = workId ? WORK_BY_ID.get(workId) : null;
  if (work && parsed.typeLetter) return answerTypeContents(work, parsed.typeLetter, parsed.raw);
  const categories = bonusCategoriesIn(parsed);
  // 条件2つ以上：「2024年のCDでライブ映像が入ったもの」
  if (parsed.year) {
    const works = CD_BONUS_WORKS.filter((entry) => entry.releaseDate.startsWith(String(parsed.year)));
    const rows = works.flatMap((entry) => entry.types.flatMap((type) => type.videos.filter((video) => !categories.length || categories.some((id) => video.categories.includes(id))).map((video) => ({ work: entry, type, video }))));
    const byType = new Map();
    rows.forEach((row) => {
      const key = `${row.work.workId}:${row.type.id}`;
      if (!byType.has(key)) byType.set(key, { ...row, count: 0 });
      byType.get(key).count += 1;
    });
    const categoryText = categories.length ? categories.map(cdBonusCategoryLabel).join("・") : "映像";
    if (!byType.size) return notFound("bonusByYear", `${QA_NOT_FOUND_TEXT}${parsed.year}年に出た CD で、${categoryText}が入ったものは登録されていません。`, { evidence: [cdEvidence()] });
    const list = [...byType.values()];
    return result(QA_STATUS.ANSWER, "bonusByYear", {
      text: `${parsed.year}年に出た CD で、${categoryText}が入っているのは${list.length}つの TYPE です。`,
      details: list.map((row) => {
        const titles = rows.filter((entry) => entry.work === row.work && entry.type === row.type).map((entry) => entry.video.title);
        return `${cdBonusWorkLabel(row.work)}「${row.work.title}」${row.type.name}：${joinNames(titles, 2)}`;
      }),
      evidence: [cdEvidence()],
      links: list.slice(0, 3).map((row) => cdBonusLink(row.work.workId, row.type.id, null, `${row.work.title} ${row.type.name} を見る`)),
    });
  }
  if (work && !categories.length) {
    const types = work.types.filter((type) => type.videos.length);
    if (!types.length) return notFound("bonusOfWork", `「${work.title}」には映像の入った TYPE がありません（すべて CD のみ）。`, { evidence: [cdEvidence()], links: [cdBonusLink(work.workId)] });
    return result(QA_STATUS.ANSWER, "bonusOfWork", {
      text: `${cdBonusWorkLabel(work)}「${work.title}」で映像が入っているのは Type-${types.map((type) => type.id).join("・")} です。`,
      details: types.map((type) => `${type.name}：${joinNames(type.videos.map((video) => video.title), 3)}`),
      evidence: [cdEvidence()],
      links: [cdBonusLink(work.workId)],
    });
  }
  // 言葉で探す（関連の言葉はぴったり、題名は含まれていれば。「富士山」で「富士急」を出さない）
  const residual = residualText(parsed, [...P.whichCd, ...P.bonus, ...P.cd, ...BONUS_CATEGORY_WORDS.flatMap((category) => category.words)]);
  let groups = [];
  if (residual.length >= 1) groups = filterCdBonusVideos({ query: residual, category: categories.length === 1 ? categories[0] : CD_BONUS_ALL });
  // 【R14】残りの文そのままで見つからなければ、言葉のかたまり（2文字以上）を長い順に試す
  if (!groups.length) {
    for (const chunk of residualChunks(parsed, [...P.whichCd, ...P.bonus, ...P.cd, ...BONUS_CATEGORY_WORDS.flatMap((category) => category.words), "やつ", "たっけ", "っけ", "行った", "した", "だっけ"])) {
      groups = filterCdBonusVideos({ query: chunk, category: categories.length === 1 ? categories[0] : CD_BONUS_ALL });
      if (groups.length) break;
    }
  }
  if (!groups.length && !residual && categories.length) groups = filterCdBonusVideos({ category: categories[0] });
  const rows = groups.flatMap((group) => group.rows);
  if (!rows.length) {
    const word = residual || categories.map(cdBonusCategoryLabel).join("・");
    return notFound("bonusSearch", `${QA_NOT_FOUND_TEXT}${word ? `「${word}」の` : ""}特典映像は、CD・特典映像図鑑に登録されていません。`, {
      details: ["図鑑は、公式サイトの題名に出てくる言葉とぴったり同じ言葉で探します（似た言葉の映像は出しません）。"],
      evidence: [cdEvidence()],
      links: [{ label: "CD・特典映像図鑑で探す", target: { kind: "cdBonus" } }],
    });
  }
  // 【R18】映像の入っている CD が1つなら、その CD を答えの作品にする（「そのシングルの表題曲のセンターは？」）
  const bonusWorkIds = [...new Set(rows.map((row) => row.work.workId))];
  return result(QA_STATUS.ANSWER, "bonusSearch", {
    subjectWorkId: bonusWorkIds.length === 1 ? bonusWorkIds[0] : undefined,
    text: rows.length === 1
      ? `「${rows[0].video.title}」は、${cdBonusWorkLabel(rows[0].work)}「${rows[0].work.title}」の ${rows[0].type.name}（${describeCdBonusType(rows[0].type)}）に入っています。`
      : `当てはまる特典映像は${rows.length}本です。`,
    details: rows.length === 1 ? [] : rows.slice(0, 6).map((row) => `${row.video.title} → ${cdBonusWorkLabel(row.work)}「${row.work.title}」${row.type.name}`).concat(rows.length > 6 ? [`ほか${rows.length - 6}本`] : []),
    evidence: [cdEvidence()],
    links: rows.slice(0, 3).map((row) => cdBonusLink(row.work.workId, row.type.id, row.video.id, `${row.work.title} ${row.type.name} の映像を開く`)),
  });
}

// ---- 最新情報 ----

function answerNews(parsed) {
  if (parsed.workNumber && !parsed.songIds.length) return answerWorkByNumber(parsed.workNumber, parsed);
  const snapshot = getQaNewsSnapshot();
  if (snapshot.state !== QA_NEWS_STATE.READY) {
    return notFound("news", "最新情報（公式 NEWS）のデータを読み込めていないため、新しい発表は確認できません。", { details: ["発表を確かめるときは、＝LOVE 公式サイトの NEWS を見てください。"], evidence: [newsEvidence(snapshot)] });
  }
  let items = snapshot.items;
  if (parsed.memberIds.length) items = items.filter((item) => parsed.memberIds.some((id) => (item.memberIds ?? []).includes(id)));
  items = items.slice().sort((a, b) => String(b.publishedOn).localeCompare(String(a.publishedOn)));
  const who = parsed.memberIds.map(nameOf).join("・");
  if (!items.length) return notFound("news", `${QA_NOT_FOUND_TEXT}${who ? `${who}に関する` : ""}最新情報は見つかりませんでした。`, { evidence: [newsEvidence(snapshot)] });
  return result(QA_STATUS.ANSWER, "news", {
    text: `${who ? `${who}に関する` : ""}新しい公式の発表は「${items[0].title}」（${formatQaDate(items[0].publishedOn)}発表）です。`,
    // 【R14】日付は「発表日」（開催日・放送日・発売日と取り違えないように書く）
    details: items.slice(1, 5).map((item) => `${formatQaDate(item.publishedOn)}発表：${item.title}`),
    evidence: [newsEvidence(snapshot)],
    links: items.slice(0, 3).map((item) => ({ label: `公式の発表を開く：${item.title}`, url: item.url })),
  });
}

// ---- グループ ----

function answerLeader() {
  const leaders = MEMBERS.filter((member) => (member.roles ?? []).includes("リーダー"));
  if (!leaders.length) return notFound("leader", null);
  return result(QA_STATUS.ANSWER, "leader", { text: `＝LOVE のリーダーは${leaders.map((member) => member.name).join("・")}です。`, evidence: [evidence("メンバーのデータ（役割）")], links: leaders.map((member) => memberLink(member.id)) });
}

function answerMemberList(graduatedOnly = false) {
  const list = MEMBERS.filter((member) => (graduatedOnly ? member.status === MEMBER_STATUS.GRADUATED : member.status === MEMBER_STATUS.ACTIVE));
  return result(QA_STATUS.ANSWER, graduatedOnly ? "graduatedMembers" : "memberList", {
    resultSet: makeResultSet("member", graduatedOnly ? "元メンバー" : "今のメンバー", memberItems(list), "given"),
    text: graduatedOnly ? `＝LOVE の元メンバーは、登録上${list.length}人です：${list.map((member) => member.name).join("・")}。` : `今の＝LOVE のメンバーは${list.length}人です：${list.map((member) => member.name).join("・")}。`,
    evidence: [evidence("メンバーのデータ")],
    links: [{ label: "メンバー紹介を見る", target: { kind: "membersList", memberId: list[0]?.id } }],
  });
}

// ---- 【2026-12-02 R14】グループの紹介・名前の由来・プロデューサー（js/data/groupInfo.js。グループの紹介ページと同じデータ） ----
function answerGroupInfo(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const info = (field, label) => evidence(label, { checkedAt: field?.lastVerifiedDate ?? null, urls: field?.sourceUrls ?? [] });
  const link = { label: "グループの紹介を見る", target: { kind: "discography", tab: "about" } };
  if (/由来|名前の意味|グループ名の意味|(名前|グループ名).*(誰が|どういう意味|意味で|つけた|付けた)|意味.*名前/.test(raw) && GROUP_INFO.nameOrigin?.text) {
    return result(QA_STATUS.ANSWER, "groupNameOrigin", { text: GROUP_INFO.nameOrigin.text, details: [GROUP_INFO.producer?.facts?.find((fact) => fact.includes("グループ名")) ?? null].filter(Boolean), evidence: [info(GROUP_INFO.nameOrigin, "＝LOVE の紹介（公式サイトの ABOUT）")], links: [link] });
  }
  if (/プロデューサー|プロデュース|誰が作った|作った人|生みの親/.test(raw) && GROUP_INFO.producer?.name) {
    return result(QA_STATUS.ANSWER, "groupProducer", { text: `＝LOVE のプロデューサーは${GROUP_INFO.producer.name}です。`, details: (GROUP_INFO.producer.facts ?? []).slice(-2), evidence: [evidence("＝LOVE の紹介（公式サイト・レコード会社のプロフィール）", { urls: GROUP_INFO.producer.sourceUrls ?? [] })], links: [link] });
  }
  // 【R16】ファンクラブの会費は、グループの紹介のデータに登録がある（公式の発表）
  if (/ファンクラブ|FC|会費|月額|年会費/.test(raw) && /いくら|料金|会費|月額|値段|かかる|円/.test(raw) && GROUP_INFO.officialFanClub?.pricingNote?.text) {
    const fc = GROUP_INFO.officialFanClub;
    return result(QA_STATUS.ANSWER, "fanClub", { text: `${fc.name}の会費は、${fc.pricingNote.text.split("。")[0]}です。`, details: splitJapaneseSentences(fc.pricingNote.text).slice(1, 3), evidence: [info(fc.pricingNote, "＝LOVE 公式ファンクラブの会費（公式の発表）")], links: [{ label: "公式ファンクラブのサイトを開く", url: "https://sp.equal-love.jp/" }] });
  }
  if (/ファンクラブ|FC|会費|月額|年会費/.test(raw)) {
    return notFound("fanClub", `${QA_NOT_FOUND_TEXT}ファンクラブの料金・会員の情報は、アプリに登録されていません。`, { reason: "noData", details: ["ファンクラブのことは、＝LOVE 公式サイトで確かめてください。"], links: [{ label: "＝LOVE 公式サイトを開く", url: "https://equal-love.jp/" }] });
  }
  if (/(どんなグループ|どういうグループ|グループについて|グループの紹介|って何者)/.test(raw) && GROUP_INFO.introduction?.text) {
    return result(QA_STATUS.ANSWER, "groupIntroduction", { text: GROUP_INFO.introduction.text, details: [GROUP_INFO.formationSummary?.text ? splitJapaneseSentences(GROUP_INFO.formationSummary.text).slice(-1)[0] : null].filter(Boolean), evidence: [info(GROUP_INFO.introduction, "＝LOVE の紹介（公式サイトの ABOUT）")], links: [link] });
  }
  return null;
}

// ---- アプリの機能・受け皿（全体検索） ----

let searchEntries = null;
let searchModule = null;
// 全体検索は大きいので、要るときだけ読み込む（質問AIの最初の表示を軽くする）
export async function prepareQaSearch() {
  // 【2026-11-24追加】カレンダーのデータは裏で読み始めるだけ（ほかの質問の答えを待たせない）。
  // 予定の質問のときだけ、画面（js/qaScreen.js）が prepareCalendarForQuestion で読み終わるのを待つ
  loadCalendarData();
  if (searchEntries) return;
  searchModule = await import("./appSearchIndex.js");
  searchEntries = searchModule.buildAppSearchEntries();
}

function searchCandidates(text, category = "all", limit = 5) {
  if (!searchEntries) return [];
  const words = normalizePhrases([...QA_INTENT_PHRASES.feature, "は", "の", "を", "って", "どこ", "ですか", "ある", "見る", "したい", "したいです"]);
  let query = String(text);
  const tokens = [];
  // 全体検索は空白で区切った言葉が全部当たる必要があるので、質問から聞き方の言葉を外してから探す
  let normalized = normalizeQuestion(query, { removeGroupName: false });
  words.sort((a, b) => b.length - a.length).forEach((word) => (normalized = normalized.split(word).join(" ")));
  normalized.split(/\s+/).filter((token) => token.length >= 2).forEach((token) => tokens.push(token));
  if (!tokens.length) return [];
  const { results } = searchModule.searchAppEntries(searchEntries, tokens.join(" "), category);
  return results.slice(0, limit).map(({ entry }) => ({ label: entry.title, sublabel: entry.categoryLabel, target: entry.action?.target ?? null }));
}

function answerFeature(parsed) {
  const candidates = searchCandidates(parsed.raw, "feature", 3);
  if (!candidates.length) return null;
  return result(QA_STATUS.ANSWER, "feature", {
    text: `「${candidates[0].label}」の機能が当てはまります。`,
    details: candidates.slice(1).map((candidate) => `ほかの候補：${candidate.label}`),
    evidence: [evidence("アプリの機能の一覧（全体検索）")],
    links: candidates.filter((candidate) => candidate.target).map((candidate) => ({ label: `「${candidate.label}」を開く`, target: candidate.target })),
  });
}

// ---- 【2026-12-02 R14】似ている名前を探す（第2段階：文字の2文字ずつの重なり＝バイグラムで比べる） ----
// 全体検索で何も見つからなかったときだけ使う。答えを決めつけず「もしかして」の候補として出す（押すと、その名前で聞き直す）。
// 比べる相手：曲名・メンバーの名前と愛称・作品名・ライブの名前（すべて既存のデータから作る。書き写さない）
let fuzzyIndex = null;
function bigramsOf(text) {
  const grams = new Set();
  for (let index = 0; index < text.length - 1; index += 1) grams.add(text.slice(index, index + 2));
  return grams;
}
function getFuzzyIndex() {
  if (fuzzyIndex) return fuzzyIndex;
  const entries = [];
  const add = (label, term, question) => {
    const normalized = normalizeTerm(term);
    if (normalized.length >= 3) entries.push({ label, normalized, grams: bigramsOf(normalized), question });
  };
  SONGS.forEach((song) => song.id !== "love" && add(`曲「${song.title}」`, song.title, `${song.title}について教えて`));
  MEMBERS.forEach((member) => memberTerms(member).forEach((term) => add(member.name, term, `${member.name}はどんな人？`)));
  CD_BONUS_WORKS.forEach((work) => add(`${cdBonusWorkLabel(work)}「${work.title}」`, work.title, `${work.title}の収録曲は？`));
  LIVE_EVENTS.forEach((event) => add(`ライブ「${event.title}」`, event.title.replace(/^＝LOVE\s*/, ""), `${event.title.replace(/^＝LOVE\s*/, "")}はいつ？`));
  fuzzyIndex = entries;
  return entries;
}
// 質問の中の、名前らしいかたまり（聞き方の言葉を除いた残り）と、名前の重なりの割合（0〜1）で比べる
function fuzzyCandidates(parsed, limit = 3) {
  const rest = residualText(parsed, [...normalizePhrases(Object.values(QA_INTENT_PHRASES).flat()), "教えて", "について", "いつ", "どこ", "誰"]);
  if (rest.length < 3) return [];
  const restGrams = bigramsOf(rest);
  const scored = getFuzzyIndex().map((entry) => {
    let shared = 0;
    entry.grams.forEach((gram) => restGrams.has(gram) && (shared += 1));
    // 名前の側の文字が、質問の中にどれだけ入っているか（名前が長い質問に埋もれても見つける）
    return { entry, score: shared / Math.max(1, Math.min(entry.grams.size, restGrams.size)) };
  }).filter((item) => item.score >= 0.6).sort((a, b) => b.score - a.score);
  const seen = new Set();
  return scored.filter((item) => !seen.has(item.entry.label) && seen.add(item.entry.label)).slice(0, limit).map((item) => ({ label: item.entry.label, question: item.entry.question }));
}

// 【2026-12-02改訂・本人の依頼】やさしい案内にする（「書き方が悪い」と受け取られない言い方）。
// 「この質問には答えられない（質問AIが対応していない）」ことと、「アプリに情報が無い」（notFound）ことを分ける
const UNKNOWN_EXAMPLES = ["東京ドームいつ？", "みりにゃ何歳？", "人狼の特典映像はどのCD？"];

function unknownResult(parsed) {
  const found = searchCandidates(parsed.raw);
  const candidates = found.length ? found : fuzzyCandidates(parsed);
  return result(QA_STATUS.UNKNOWN, "unknown", {
    text: candidates.length ? "うまく見つけられませんでした。こちらのことですか？" : "うまく見つけられませんでした。",
    candidates,
    details: ["質問AIが答えられるのは、アプリに入っている曲・メンバー・CD・ライブ・予定などの情報です。"],
    // 【R14】聞き方の例は、答えの行とは別に持つ（画面では押せるボタンで出す）
    examples: UNKNOWN_EXAMPLES,
  });
}

// ---- 【2026-12-02追加】メンバーの年齢・最年少／最年長・リーダーか ----

function answerMemberAge(memberId, today, raw = "") {
  const member = MEMBER_BY_ID.get(memberId);
  const links = [memberLink(memberId)];
  const age = computeAge(member.birthday, today);
  if (age === null) return notFound("memberAge", `${QA_NOT_FOUND_TEXT}${member.name}の生年月日は、アプリに登録されていません。`, { links });
  const graduated = member.status === MEMBER_STATUS.GRADUATED;
  return result(QA_STATUS.ANSWER, "memberAge", {
    // 【R17】「何歳になるの？」：今の年齢と、次の誕生日で何歳になるか
    text: /なる|迎える|迎えたら|迎えると|なったら/.test(raw) ? `${member.name}は今${age}歳で、次の誕生日（${formatQaDate(nextBirthdayOf(member.birthday, today))}）で${age + 1}歳になります。` : `${member.name}は${age}歳です（${formatQaDate(member.birthday)}生まれ）。`,
    details: graduated ? ["＝LOVE を卒業したメンバーです。"] : [],
    evidence: [evidence("メンバーのプロフィール（公式サイト）の生年月日から計算", { checkedAt: member.profileSource?.lastVerifiedDate, urls: member.profileSource?.urls })],
    links,
  });
}

// 【R16】日付と数の計算。当てはまらなければ null
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
function nextBirthdayOf(birthday, today) {
  const md = birthday.slice(5);
  const thisYear = `${today.slice(0, 4)}-${md}`;
  return thisYear >= today ? thisYear : `${Number(today.slice(0, 4)) + 1}-${md}`;
}
// 質問の中の予定（東京ドームの初日など）の日付。カレンダー・ライブの記録から
function eventDateInQuestion(parsed, today) {
  const query = detectEventQuery(parsed.raw, today, { hasEntity: false });
  if (!query) return null;
  const found = answerEventQuery(query, today);
  if (found?.status !== QA_STATUS.ANSWER || !found.subjectDate) return null;
  return { date: /最終日|2日目|二日目/.test(parsed.raw) ? (found.subjectDates?.at(-1) ?? found.subjectDate) : found.subjectDate, label: found.subjectLabel ?? query.label ?? "その予定" };
}
function answerDateArithmetic(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const active = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday);
  const profileEvidence = evidence("メンバーのプロフィール（公式サイト）の生年月日から計算");
  // 最年長と最年少の年齢の差
  if (/最年長/.test(raw) && /最年少/.test(raw) && /何歳|離れ|差|いくつ/.test(raw)) {
    const sorted = active.slice().sort((a, b) => a.birthday.localeCompare(b.birthday));
    const oldest = sorted[0];
    const youngest = sorted.at(-1);
    const gap = computeAge(oldest.birthday, youngest.birthday);
    // 【R18】「何日離れてる？」：生年月日の日数の差
    if (/何日/.test(raw)) {
      const days = daysBetween(oldest.birthday, youngest.birthday);
      return result(QA_STATUS.ANSWER, "ageDiff", { text: `今のメンバーで最年長の${oldest.name}（${formatQaDate(oldest.birthday)}生まれ）と最年少の${youngest.name}（${formatQaDate(youngest.birthday)}生まれ）の生まれた日は、${days.toLocaleString("ja-JP")}日離れています。`, answerMemberIds: [oldest.id, youngest.id], evidence: [profileEvidence] });
    }
    return result(QA_STATUS.ANSWER, "ageDiff", { text: `今のメンバーで最年長の${oldest.name}（${computeAge(oldest.birthday, today)}歳）と最年少の${youngest.name}（${computeAge(youngest.birthday, today)}歳）は、生年月日で${gap}歳離れています（今の年齢の差も${computeAge(oldest.birthday, today) - computeAge(youngest.birthday, today)}歳）。`, details: [`${oldest.name}：${formatQaDate(oldest.birthday)}生まれ`, `${youngest.name}：${formatQaDate(youngest.birthday)}生まれ`], evidence: [profileEvidence], links: [memberLink(oldest.id), memberLink(youngest.id)] });
  }
  // 一番背が高い人と低い人の差
  if (/(背が高|一番高|いちばん高|高い人)/.test(raw) && /(低い|小さい)/.test(raw) && /違|差|何センチ|何cm/.test(raw)) {
    const sorted = active.filter((entry) => Number.isFinite(entry.heightCm)).sort((a, b) => b.heightCm - a.heightCm);
    const gap = Math.round((sorted[0].heightCm - sorted.at(-1).heightCm) * 10) / 10;
    return result(QA_STATUS.ANSWER, "heightGap", { text: `今のメンバーで一番背が高い${sorted[0].name}（${sorted[0].heightCm}cm）と一番低い${sorted.at(-1).name}（${sorted.at(-1).heightCm}cm）の差は${gap}cmです。`, evidence: [evidence("メンバーのプロフィール（公式サイト）")], links: [memberLink(sorted[0].id), memberLink(sorted.at(-1).id)] });
  }
  // 年代（「いま20代のメンバー」）
  const decade = /(\d)0代|([二三十])十?代/.exec(raw);
  if (decade && /メンバー|人|誰/.test(raw) && !parsed.memberIds.length) {
    const base = Number(decade[1] ?? { 二: 2, 三: 3, 十: 1 }[decade[2]]) * 10;
    const list = active.filter((entry) => { const age = computeAge(entry.birthday, today); return age >= base && age < base + 10; });
    return result(QA_STATUS.ANSWER, "ageRange", { text: `今のメンバーで${base}代は${list.length}人です：${list.map((entry) => `${entry.name}（${computeAge(entry.birthday, today)}歳）`).join("・")}。`, resultSet: makeResultSet("member", `${base}代のメンバー`, list.map((entry) => ({ type: "member", id: entry.id, label: entry.name, date: entry.birthday, search: normalizeTerm(entry.name), memberIds: [entry.id] })), "given"), evidence: [profileEvidence] });
  }
  // 今年N歳になった（なる）メンバー
  const turning = /今年(で)?(\d{1,2})歳(に|を)?(なった|なる|迎えた|迎える)/.exec(raw);
  if (turning && !parsed.memberIds.length) {
    const age = Number(turning[2]);
    const birthYear = Number(today.slice(0, 4)) - age;
    const passedOnly = /なった|迎えた/.test(turning[4]);
    const list = MEMBERS.filter((entry) => entry.birthday?.startsWith(String(birthYear)) && (!passedOnly || `${today.slice(0, 4)}${entry.birthday.slice(4)}` <= today));
    if (!list.length) return notFound("ageTurning", `今年${age}歳に${passedOnly ? "なった" : "なる"}メンバーは、登録されている生年月日ではいません。`, { reason: "noData", evidence: [profileEvidence] });
    return result(QA_STATUS.ANSWER, "ageTurning", { text: `今年${age}歳に${passedOnly ? "なった" : "なる"}のは${list.map((entry) => `${entry.name}${entry.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}です。`, details: list.map((entry) => `${entry.name}：${formatQaDate(entry.birthday)}生まれ`), evidence: [profileEvidence] });
  }
  // 年が明けて最初に誕生日が来るメンバー（来年の1月1日から数えて）
  if (/年が明けて|年明け|来年(に)?なって|1月以降/.test(raw) && /誕生日/.test(raw) && /最初|一番早|いちばん早|一番先/.test(raw)) {
    const sorted = active.slice().sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)));
    const first = sorted[0];
    return result(QA_STATUS.ANSWER, "birthdayOrder", { text: `年が明けて最初に誕生日が来るのは${first.name}（${Number(first.birthday.slice(5, 7))}月${Number(first.birthday.slice(8, 10))}日）です。`, details: sorted.slice(1, 3).map((entry) => `次は${entry.name}（${Number(entry.birthday.slice(5, 7))}月${Number(entry.birthday.slice(8, 10))}日）`), evidence: [profileEvidence], answerMemberId: first.id });
  }
  // 予定の日の時点で一番年上・年下（「東京ドーム初日の時点で一番年上のメンバーは誰で何歳？」）
  if (!parsed.memberIds.length && /一番年上|いちばん年上|最年長|一番年下|いちばん年下|最年少/.test(raw) && /時点|日に|の日|当日|初日|になる/.test(raw)) {
    const event = eventDateInQuestion(parsed, today);
    if (event) {
      const sorted = active.slice().sort((a, b) => a.birthday.localeCompare(b.birthday));
      const pick = /年下|最年少/.test(raw) ? sorted.at(-1) : sorted[0];
      return result(QA_STATUS.ANSWER, "ageAtDate", { text: `${event.label}（${formatQaDate(event.date)}）の時点で、今のメンバーの${/年下|最年少/.test(raw) ? "最年少" : "最年長"}は${pick.name}で${computeAge(pick.birthday, event.date)}歳です。`, details: [`${pick.name}：${formatQaDate(pick.birthday)}生まれ`], evidence: [profileEvidence], answerMemberId: pick.id });
    }
  }
  // 結成・デビューから何年
  if (/(結成|デビュー)(して|から|してから).*(何年|何日)/.test(raw) && !parsed.memberIds.length) {
    const isDebut = /デビュー/.test(raw);
    const base = isDebut ? CD_BONUS_WORKS.find((work) => work.workId === "single-01")?.releaseDate : HISTORY_EVENTS.find((event) => event.title.includes("グループ名") && /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? ""))?.date;
    if (base) {
      const years = computeAge(base, today);
      const days = daysBetween(base, today);
      return result(QA_STATUS.ANSWER, "groupElapsed", { text: `${isDebut ? "デビュー" : "結成"}（${formatQaDate(base)}）から今日（${formatQaDate(today)}）で${years}年たちました（${days}日目）。`, evidence: [evidence("＝LOVE の年表・公式サイトの ABOUT", { urls: ["https://equal-love.jp/feature/about"] })] });
    }
  }
  // N周年の日（「デビュー9周年を迎えたのは何月何日？」）
  const nth = /(結成|デビュー)(\d{1,2})周年/.exec(raw);
  if (nth && /いつ|何月何日|何日|日付/.test(raw)) {
    const base = nth[1] === "デビュー" ? CD_BONUS_WORKS.find((work) => work.workId === "single-01")?.releaseDate : HISTORY_EVENTS.find((event) => event.title.includes("グループ名") && /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? ""))?.date;
    if (base) {
      const date = `${Number(base.slice(0, 4)) + Number(nth[2])}${base.slice(4)}`;
      return result(QA_STATUS.ANSWER, "anniversaryCount", { text: `${nth[1]}${nth[2]}周年の日は${formatQaDate(date)}です（${nth[1]}：${formatQaDate(base)}）。`, evidence: [evidence("＝LOVE の年表・公式サイトの ABOUT")] });
    }
  }
  const memberId = parsed.memberIds.length === 1 ? parsed.memberIds[0] : null;
  const member = memberId ? MEMBER_BY_ID.get(memberId) : null;
  // 加入したとき何歳
  if (member && /加入(した)?(とき|時|日)|入った(とき|時)/.test(raw) && /何歳|いくつ/.test(raw)) {
    if (!member.birthday || !member.joinDate) return notFound("ageAtDate", `${member.name}の生年月日か加入日が、アプリに登録されていません。`, { reason: "noData" });
    return result(QA_STATUS.ANSWER, "ageAtDate", { text: `${member.name}は、加入した${formatQaDate(member.joinDate)}に${computeAge(member.birthday, member.joinDate)}歳でした。`, details: [`${formatQaDate(member.birthday)}生まれ`], evidence: [profileEvidence], links: [memberLink(memberId)] });
  }
  // 同い年のメンバー（今の年齢が同じ）
  if (member && /同い年|同じ年(齢)?の(メンバー|人|子)|タメ(の|は)/.test(raw)) {
    if (!member.birthday) return notFound("sameAge", `${member.name}の生年月日は、アプリに登録されていません。`, { reason: "noData" });
    const age = computeAge(member.birthday, today);
    const list = active.filter((entry) => entry.id !== memberId && computeAge(entry.birthday, today) === age);
    if (!list.length) return notFound("sameAge", `今のメンバーに、${member.name}（${age}歳）と同い年のメンバーはいません。`, { reason: "noData", evidence: [profileEvidence] });
    return result(QA_STATUS.ANSWER, "sameAge", { text: `${member.name}（${age}歳）と同い年（今の年齢が同じ）のメンバーは、${list.map((entry) => entry.name).join("・")}です。`, details: [member, ...list].map((entry) => `${entry.name}：${formatQaDate(entry.birthday)}生まれ`), evidence: [profileEvidence] });
  }
  // 次の誕生日で何歳
  if (member && /(次|今度)の誕生日(で|に|には)?何歳/.test(raw)) {
    if (!member.birthday) return notFound("ageAtDate", `${member.name}の生年月日は、アプリに登録されていません。`, { reason: "noData", links: [memberLink(memberId)] });
    const next = nextBirthdayOf(member.birthday, today);
    return result(QA_STATUS.ANSWER, "ageAtDate", { text: `${member.name}の次の誕生日は${formatQaDate(next)}で、${computeAge(member.birthday, next)}歳になります（あと${daysBetween(today, next)}日）。`, details: [`今は${computeAge(member.birthday, today)}歳です（${formatQaDate(member.birthday)}生まれ）。`], evidence: [profileEvidence], links: [memberLink(memberId)] });
  }
  // 予定の日に何歳（「東京ドーム初日の日に髙松瞳は何歳になる？」）
  if (member && /何歳/.test(raw) && !/今|現在/.test(raw)) {
    const event = eventDateInQuestion(parsed, today);
    if (event) {
      if (!member.birthday) return notFound("ageAtDate", `${member.name}の生年月日は、アプリに登録されていません。`, { reason: "noData" });
      const age = computeAge(member.birthday, event.date);
      const birthdayThatDay = member.birthday.slice(5) === event.date.slice(5);
      return result(QA_STATUS.ANSWER, "ageAtDate", { text: `${event.label}（${formatQaDate(event.date)}）の日、${member.name}は${age}歳です${birthdayThatDay ? `（その日がちょうど${age}歳の誕生日）` : ""}。`, details: [`${formatQaDate(member.birthday)}生まれ`], evidence: [profileEvidence], links: [memberLink(memberId)] });
    }
  }
  // 予定の日が誕生日のメンバー（「東京ドームの初日が誕生日のメンバーっている？」）
  if (!memberId && /誕生日/.test(raw) && /メンバー|人|子|誰/.test(raw)) {
    const event = eventDateInQuestion(parsed, today);
    if (event) {
      const hits = MEMBERS.filter((entry) => entry.birthday && entry.birthday.slice(5) === event.date.slice(5));
      if (!hits.length) return notFound("birthdayOnDate", `${event.label}（${formatQaDate(event.date)}）が誕生日のメンバーは、登録されている生年月日ではいません。`, { reason: "noData", evidence: [profileEvidence] });
      return result(QA_STATUS.ANSWER, "birthdayOnDate", { text: `${event.label}（${formatQaDate(event.date)}）は、${hits.map((entry) => `${entry.name}${entry.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}の誕生日です。`, details: hits.map((entry) => `${entry.name}：${formatQaDate(entry.birthday)}生まれ（その日で${computeAge(entry.birthday, event.date)}歳）`), evidence: [profileEvidence], links: hits.map((entry) => memberLink(entry.id)) });
    }
  }
  // 次の記念日で何周年（結成・デビュー）。ライブの「何周年だっけ」はライブの答え方で
  if (/何周年/.test(raw) && !memberId && !/ライブ|公演|コンサート|ツアー|Kアリ|横スタ|武道館|アリーナ|ドーム/.test(raw)) {
    const debut = CD_BONUS_WORKS.find((work) => work.workId === "single-01")?.releaseDate;
    const formation = HISTORY_EVENTS.find((event) => event.title.includes("グループ名") && /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? ""))?.date;
    const base = /デビュー/.test(raw) ? { label: "デビュー記念日", date: debut } : /結成/.test(raw) ? { label: "結成記念日", date: formation } : null;
    const targets = base ? [base] : [{ label: "結成記念日", date: formation }, { label: "デビュー記念日", date: debut }];
    const lines = targets.filter((target) => target.date).map((target) => {
      const next = nextBirthdayOf(target.date, today);
      return { ...target, next, years: Number(next.slice(0, 4)) - Number(target.date.slice(0, 4)) };
    });
    if (!lines.length) return null;
    // 【R17】「今年で」「今年の〜だった」：今年の記念日の周年（もう過ぎた記念日なら、それも書く）
    if (/今年|だった|迎えた|今で|現在/.test(raw) && !/次|来年/.test(raw)) {
      const year = Number(today.slice(0, 4));
      const thisYear = lines.map((line) => ({ ...line, date2: `${year}${line.date.slice(4)}`, years2: year - Number(line.date.slice(0, 4)) }));
      return result(QA_STATUS.ANSWER, "anniversaryCount", { text: thisYear.map((line) => `今年（${year}年）の${line.label}（${formatQaDate(line.date2)}）は${line.years2}周年${line.date2 <= today ? "でした" : "です（まだ先）"}。`).join(""), details: thisYear.map((line) => `${line.label.replace("記念日", "")}：${formatQaDate(line.date)}`), evidence: [evidence("CD・特典映像図鑑（デビュー）・年表（結成）")] });
    }
    return result(QA_STATUS.ANSWER, "anniversaryCount", { text: lines.map((line) => `${line.years - 1 >= 1 ? `${line.label.replace("記念日", "")}から今年で${line.years - 1}周年（${formatQaDate(`${Number(line.next.slice(0, 4)) - 1}${line.next.slice(4)}`)}）。` : ""}次の${line.label}は${formatQaDate(line.next)}で、${line.years}周年です（あと${daysBetween(today, line.next)}日）。`).join(""), details: lines.map((line) => `${line.label.replace("記念日", "")}：${formatQaDate(line.date)}`), evidence: [evidence("＝LOVE の年表・公式サイトの ABOUT", { urls: ["https://equal-love.jp/feature/about"] })] });
  }
  return null;
}

// 番組名（略称も）× 期間 ×「テレビ初披露」×コラボの相手で、音楽番組の記録から
// 【R17】音楽番組の記録にある番組名（4文字以上の名前がそのまま質問にあるとき）
const MUSIC_PROGRAM_NAMES = [...new Set(TV_APPEARANCES.map((entry) => String(entry.program).replace(/^20\d{2}\s*/, "").replace(/\s*(第\d夜|第[一二三]夜|SP|スペシャル).*$/, "").trim()))].filter((name) => name.length >= 4).sort((a, b) => b.length - a.length);
function musicProgramFromRecords(raw) {
  const text = normalizeTerm(raw);
  // 名前のすぐ後に英字・数字が続くとき（「ライブBlu-ray」の「ライブB」）は、その番組ではない
  return MUSIC_PROGRAM_NAMES.find((name) => {
    const key = normalizeTerm(name);
    const index = text.indexOf(key);
    if (index < 0 || /[a-z0-9]/i.test(text.charAt(index + key.length))) return false;
    // 【R18】元の文で、名前のすぐ後にカタカナが続くとき（「STARフェス」）は、別の名前の一部
    const plain = String(raw).normalize("NFKC").toUpperCase();
    const at = plain.indexOf(String(name).normalize("NFKC").toUpperCase());
    return at < 0 || !/[ァ-ヶー]/.test(plain.charAt(at + String(name).normalize("NFKC").length));
  }) ?? null;
}
const MUSIC_PROGRAM_ALIASES = [[/レコ大|レコード大賞/, "日本レコード大賞"], [/Mステ|ミュージックステーション|ミューステ|MUSIC STATION/i, "ミュージックステーション|MUSIC STATION"], [/CDTV/i, "CDTV"], [/FNS/i, "FNS歌謡祭"], [/紅白/, "紅白歌合戦"], [/ベストアーティスト|ベストア/, "ベストアーティスト"], [/THE MUSIC DAY|ミュージックデイ/i, "THE MUSIC DAY"], [/音楽の日/, "音楽の日"], [/うたコン/, "うたコン"], [/Venue101/i, "Venue101"], [/CDTVライブ/i, "CDTV"]];
function answerMusicTvQuery(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const program = MUSIC_PROGRAM_ALIASES.find(([pattern]) => pattern.test(raw))?.[1] ?? musicProgramFromRecords(raw);
  const premiere = /テレビ初披露|TV初披露|テレビで初めて/.test(raw);
  if (!program && !premiere) return null;
  // 【R18】「Mステに初めて出た日に歌った曲は？」：初めて（一番最近）の回で歌った曲
  if (program && /初めて|はじめて|最初|初出演|一番最近|いちばん最近|最後に出た/.test(raw) && /出た|出演/.test(raw) && /歌|披露|曲/.test(raw)) {
    const programLabel = program.split("|")[0];
    const shows = TV_APPEARANCES.filter((entry) => program.split("|").some((word) => String(entry.program).toUpperCase().includes(word.toUpperCase()))).sort((a, b) => a.date.localeCompare(b.date));
    const pick = /一番最近|いちばん最近|最後に出た/.test(raw) ? shows.at(-1) : shows[0];
    if (pick) {
      const songs = (pick.songs ?? []).map(tvSongTitle);
      return result(QA_STATUS.ANSWER, "musicTvQuery", { text: `${/一番最近|いちばん最近|最後に出た/.test(raw) ? "一番最近" : "初めて"}「${programLabel}」に出た${formatQaDate(pick.date)}に歌った曲は、${songs.length ? songs.map((title) => `「${title}」`).join("・") : "記録にありません"}です（音楽番組の記録の中で）。`, answerSongId: songs.length === 1 ? (pick.songs[0].songId ?? null) : null, pickedItem: { type: "tv", id: `${pick.date}|${pick.program}`, label: pick.program, date: pick.date, songs }, refs: [{ type: "tv", id: `${pick.date}|${pick.program}` }], evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")] });
    }
  }
  // 出演の回数・一覧（歌った曲を聞いていないとき）
  if (program && /何回|何度|出てる|出た|出演/.test(raw) && !/歌|披露|曲/.test(raw)) {
    const programLabel = program.split("|")[0];
    const shows = TV_APPEARANCES.filter((entry) => program.split("|").some((word) => String(entry.program).toUpperCase().includes(word.toUpperCase()))).sort((a, b) => a.date.localeCompare(b.date));
    if (!shows.length) return notFound("musicTvQuery", `「${programLabel}」の出演は、音楽番組の記録に登録されていません。`, { reason: "noData" });
    // 【R17】初めて出た回・一番最近の回（「MUSIC FAIRに初めて出たのはいつ？」）：その1回を答え、続きの「そのとき歌った曲」に使う
    const pickOne = /初めて|最初|初出演/.test(raw) ? shows[0] : /一番最近|いちばん最近|最後|最新|直近|この前/.test(raw) ? shows.at(-1) : null;
    if (pickOne) {
      const songsText = (pickOne.songs ?? []).map((song) => `「${tvSongTitle(song)}」`).join("・");
      return result(QA_STATUS.ANSWER, "musicTvQuery", {
        text: `${/初めて|最初|初出演/.test(raw) ? "初めて" : "一番最近"}「${programLabel}」に出たのは、${formatQaDate(pickOne.date)}の放送です（音楽番組の記録の中で）。${songsText ? `歌った曲は${songsText}です。` : ""}`,
        details: [`記録の出演：${shows.length}回（${formatQaDate(shows[0].date)}〜${formatQaDate(shows.at(-1).date)}）`],
        refs: [{ type: "tv", id: `${pickOne.date}|${pickOne.program}` }],
        pickedItem: { type: "tv", id: `${pickOne.date}|${pickOne.program}`, label: pickOne.program, date: pickOne.date, songs: (pickOne.songs ?? []).map(tvSongTitle) },
        evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")],
      });
    }
    return result(QA_STATUS.ANSWER, "musicTvQuery", {
      text: `「${programLabel}」への出演は、音楽番組の記録で${shows.length}回です（披露曲が確認できたもの・${formatQaDate(shows.at(-1).date)}の放送まで）。`,
      details: shows.slice(-6).reverse().map((entry) => `${formatQaDate(entry.date)}「${entry.program}」：${(entry.songs ?? []).map((song) => `「${tvSongTitle(song)}」`).join("・") || "披露曲の記録なし"}`),
      resultSet: makeResultSet("tv", `「${programLabel}」の出演`, shows.map((entry) => ({ type: "tv", id: `${entry.date}|${entry.program}`, label: entry.program, date: entry.date, search: normalizeTerm(`${entry.program} ${entry.station ?? ""} ${(entry.songs ?? []).map((song) => `${song.title} ${tvSongTitle(song)}`).join(" ")}`), songs: (entry.songs ?? []).map(tvSongTitle) })), "asc"),
      evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")],
    });
  }
  // 期間：年・月のほか、「先週」「今月」などの言い方も（カレンダーと同じ読み方）
  // 【R23】番組名のすぐ後の年（「ベストアーティスト2026」「FNS歌謡祭2026」）・かな書きの日（きのう・きょう）も期間として読む
  // （聞かれた回の記録が無ければ、ほかの回の曲で代わりに答えない）
  const dayWords = raw.replace(/きのう/g, "昨日").replace(/おととい/g, "一昨日").replace(/きょう/g, "今日");
  const yearAfterName = program ? /(?:^|[^0-9])(20\d{2})(?![0-9年])/.exec(raw) : null;
  const period = extractQaPeriod(raw, today) ?? (/先週|今週|来週|先月|今月|来月|昨日|今日|一昨日/.test(dayWords) ? resolveDateRange(dayWords, today) : null) ?? (yearAfterName ? { from: `${yearAfterName[1]}-01-01`, to: `${yearAfterName[1]}-12-31`, label: `${yearAfterName[1]}年` } : null);
  const collabWith = /(.{2,8}?)(と|との)(一緒に|コラボ|共演)/.exec(raw)?.[1]?.replace(/^.*[のでに]/, "") ?? null;
  const programMatch = (name) => !program || program.split("|").some((word) => String(name).toUpperCase().includes(word.toUpperCase()) || normalizeTerm(name).includes(normalizeTerm(word)));
  let rows = TV_APPEARANCES.filter((entry) => programMatch(entry.program) && (!period || (entry.date >= period.from && entry.date <= period.to)));
  let songs = rows.flatMap((entry) => (entry.songs ?? []).map((song) => ({ entry, song })));
  if (premiere) songs = songs.filter(({ song, entry }) => song.tvPremiere || entry.tvPremiere || /テレビ初披露|TV初披露/.test(`${song.note ?? ""}`));
  if (collabWith) songs = songs.filter(({ song, entry }) => `${song.note ?? ""} ${(entry.collabs ?? []).map((collab) => collab.with).join(" ")}`.includes(collabWith));
  const what = [period ? period.label : null, program ? `「${program.split("|")[0]}」` : "音楽番組", premiere ? "でテレビ初披露した曲" : collabWith ? `で${collabWith}と一緒に歌った曲` : "で歌った曲"].filter(Boolean).join("");
  const lastRecorded = TV_APPEARANCES.reduce((max, entry) => (entry.date > max ? entry.date : max), "");
  if (!songs.length) return notFound("musicTvQuery", `${what}は、音楽番組の記録（披露曲が確認できたもの）に登録されていません。`, { reason: "noData", handled: ["firstPerformance"], details: [lastRecorded ? `音楽番組の披露曲の記録は、${formatQaDate(lastRecorded)}の放送までです。` : null].filter(Boolean) });
  const wantsCenter = /センター/.test(raw);
  return result(QA_STATUS.ANSWER, "musicTvQuery", {
    handled: ["firstPerformance"],
    text: `${what}は、${[...new Set(songs.map(({ song }) => tvSongTitle(song)))].map((title) => `「${title}」`).join("・")}です。${wantsCenter ? songs.map(({ song }) => SONG_BY_ID.get(song.songId)).filter(Boolean).map((entry) => `「${entry.title}」のセンターは${(entry.center ?? []).join("・") || "登録なし"}です。`).join("") : ""}`,
    details: songs.slice(0, 8).map(({ entry, song }) => `${formatQaDate(entry.date)}「${entry.program}」：「${tvSongTitle(song)}」${song.note ? `（${song.note}）` : ""}`),
    answerSongId: songs.length === 1 ? songs[0].song.songId ?? null : null,
    refs: [...new Set(songs.map(({ entry }) => `${entry.date}|${entry.program}`))].map((id) => ({ type: "tv", id })),
    evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")],
  });
}

// 【R18】アニメの名前で、そのアニメのこと（放送の始まり・主題歌・声優で出たメンバー）を答える（「『走り続けてよかったって。』の放送が始まった日は？」）
function answerAnimeByTitle(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const text = normalizeTerm(raw);
  const entry = GROUP_INFO.animeSongs.find((song) => normalizeTerm(song.animeTitle).length >= 3 && text.includes(normalizeTerm(song.animeTitle)));
  if (!entry) return null;
  const voice = (entry.voiceCast ?? []).map((cast) => `${nameOf(cast.memberId)}（${cast.role}）`).join("・");
  const theme = entry.themeType === "ED" ? "エンディング主題歌" : entry.themeType === "OP" ? "オープニング主題歌" : "主題歌";
  const base = { handled: ["themeSong"], refs: [{ type: "anime", id: entry.id }], evidence: [evidence("＝LOVE の紹介（アニメの主題歌・公式の発表）")] };
  if (/放送|いつから|始ま|スタート|何話|全何話|いつ/.test(raw) && !/曲|主題歌|声優|声で|メンバー/.test(raw)) {
    if (!entry.broadcast) return notFound("animeInfo", `『${entry.animeTitle}』の放送の日は、アプリに登録されていません。`, { reason: "noData", ...base });
    const start = /([0-9]{4})年([0-9]{1,2})月([0-9]{1,2})日/.exec(entry.broadcast);
    return result(QA_STATUS.ANSWER, "animeInfo", { ...base, text: `アニメ『${entry.animeTitle}』は、${entry.broadcast}です。`, refs: [...base.refs, ...(start ? [{ type: "date", id: `${start[1]}-${start[2].padStart(2, "0")}-${start[3].padStart(2, "0")}` }] : [])] });
  }
  // 曲そのものを聞いているときだけ（「〜のOPの曲のセンターは？」「〜何枚目？」は、曲に置きかえて答える）
  if (/主題歌|エンディング|オープニング|曲|OP|ED/i.test(raw) && !/メンバー|声優|声で|誰|センター|何枚目|発売|リリース|歌った|披露|作詞|作曲|収録|入って/.test(raw)) {
    const song = SONGS.find((item) => item.title === entry.title);
    return result(QA_STATUS.ANSWER, "animeInfo", { ...base, text: `アニメ『${entry.animeTitle}』の${theme}は、＝LOVE の「${entry.title}」です。`, answerSongId: song?.id ?? null });
  }
  return null;
}

function answerAnimeThemeSongs(parsed) {
  const songs = GROUP_INFO.animeSongs;
  // 【R17】曲の名前があれば、その曲が主題歌のアニメ（「アイカツハッピーエンドって何のアニメの曲？」）
  const asked = parsed.songIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
  // 【R17】オープニング／エンディング（「オープニングテーマを担当したアニメ」）
  const themeKind = /オープニング|OP(?![A-Za-z])/.test(parsed.raw) ? "OP" : /エンディング|ED(?![A-Za-z])/.test(parsed.raw) ? "ED" : null;
  if (themeKind && !asked.length && !parsed.memberIds.length) {
    const hits = songs.filter((entry) => entry.themeType === themeKind);
    const label = themeKind === "OP" ? "オープニング主題歌" : "エンディング主題歌";
    if (!hits.length) return notFound("animeSongs", `＝LOVE が${label}を歌ったアニメは、アプリに登録されていません。`, { reason: "noData", handled: ["themeSong"] });
    return result(QA_STATUS.ANSWER, "animeSongs", { handled: ["themeSong"], refs: hits.map((entry) => ({ type: "anime", id: entry.id })), text: `＝LOVE が${label}を歌ったアニメは、${hits.map((entry) => `『${entry.animeTitle}』（「${entry.title}」）`).join("・")}です。`, details: hits.map((entry) => entry.broadcast ?? entry.year).filter(Boolean), evidence: [evidence("＝LOVE の紹介（アニメの主題歌・公式の発表）")] });
  }
  const bySong = asked.length ? songs.filter((entry) => asked.some((song) => normalizeTerm(song.title) === normalizeTerm(entry.title))) : [];
  if (bySong.length) {
    return result(QA_STATUS.ANSWER, "animeSongs", {
      handled: ["themeSong"],
      refs: bySong.map((entry) => ({ type: "anime", id: entry.id })),
      answerSongId: asked[0].id,
      text: bySong.map((entry) => `「${entry.title}」は、アニメ『${entry.animeTitle}』（${entry.year}）の${entry.themeType === "ED" ? "エンディング主題歌" : entry.themeType === "OP" ? "オープニング主題歌" : "主題歌"}です。`).join(""),
      details: bySong.flatMap((entry) => [entry.broadcast ? `放送：${entry.broadcast}` : null, (entry.voiceCast ?? []).length ? `声優で出演したメンバー：${entry.voiceCast.map((cast) => `${nameOf(cast.memberId)}（${cast.role}）`).join("・")}` : null].filter(Boolean)),
      evidence: [evidence("＝LOVE の紹介（アニメの主題歌・公式の発表）")],
    });
  }
  const memberId = parsed.memberIds[0] ?? null;
  const evidenceList = [evidence("＝LOVE の紹介（アニメの主題歌・公式の発表）"), evidence("舞台・声優の出演記録")];
  if (memberId) {
    const name = nameOf(memberId);
    const voiced = VOICE_APPEARANCES.filter((work) => (work.casts ?? []).some((cast) => cast.memberId === memberId));
    const hits = songs.filter((song) => (song.voiceCast ?? []).some((cast) => cast.memberId === memberId) || voiced.some((work) => normalizeTerm(work.title).includes(normalizeTerm(song.animeTitle)) || normalizeTerm(song.animeTitle).includes(normalizeTerm(work.title))));
    if (!hits.length) return notFound("animeSongs", `${name}が声優で出たアニメで、＝LOVE が主題歌を歌っている作品は、アプリに登録されていません。`, { reason: "noData", handled: ["themeSong"], evidence: evidenceList });
    return result(QA_STATUS.ANSWER, "animeSongs", { handled: ["themeSong"], text: `${name}が声優で出たアニメで、＝LOVE が主題歌を歌っているのは${hits.map((song) => `『${song.animeTitle}』（${song.themeType ?? "主題歌"}：「${song.title}」）`).join("・")}です。`, details: hits.map((song) => `${song.year ?? ""}『${song.animeTitle}』：${(song.voiceCast ?? []).filter((cast) => cast.memberId === memberId).map((cast) => `${name}（${cast.role}役）`).join("・") || name}`), evidence: evidenceList, links: [memberLink(memberId)] });
  }
  return result(QA_STATUS.ANSWER, "animeSongs", { handled: ["themeSong"], text: `＝LOVE が主題歌を歌ったアニメは、登録上${songs.length}作です。`, details: songs.map((song) => `${song.year ?? ""}『${song.animeTitle}』：${song.themeType ?? "主題歌"}「${song.title}」`), evidence: evidenceList });
}

// 曲順の記録の注記（「東京ドーム公演発表の後に披露」）・年表から、その発表があったライブ
function answerAnnouncedAtLive(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const alias = findEventAlias(normalizeQuestion(raw));
  const target = alias ? alias.label.replace(/（.*$/, "") : /(.{2,12}?)(を)?(やる|開催|する)(って|と|ことが)?発表/.exec(raw)?.[1]?.replace(/^.*[、。]/, "") ?? null;
  if (!target) return null;
  const words = alias ? alias.match : [target];
  const hits = SETLIST_PERFORMANCES.filter((perf) => [perf.dayNote ?? "", ...perf.items.map((item) => item.note ?? "")].some((note) => /発表/.test(note) && words.some((word) => note.includes(word))));
  if (!hits.length) return notFound("announcedAtLive", `「${target}」の発表がどのライブであったかは、アプリに登録されていません。`, { reason: "noData", handled: ["announced"] });
  // 【R18】「〜が発表されたライブの会場はどこ？」：その公演の会場を先に書く
  const venues = [...new Set(hits.map((perf) => perf.venue).filter(Boolean))];
  const venueLead = /会場|どこ/.test(raw.replace(/どこで/, "")) && venues.length ? `${target}の発表があったライブの会場は、${venues.join("・")}です。` : "";
  return result(QA_STATUS.ANSWER, "announcedAtLive", {
    handled: ["announced"],
    text: `${venueLead}${target}の発表があったのは、${hits.map((perf) => `${formatQaDate(perf.date)}の${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}${perf.venue ? `・${perf.venue}` : ""}`).join("、")}です（曲順の記録の注記から）。`,
    details: hits.flatMap((perf) => perf.items.filter((item) => /発表/.test(item.note ?? "") && words.some((word) => (item.note ?? "").includes(word))).map((item) => `${item.order}曲目「${item.title}」：${item.note}`)).slice(0, 3),
    selectedLiveId: hits.length === 1 ? liveShowOfPerformance(hits[0].id)?.key : undefined,
    evidence: [evidence("ライブのセットリスト（曲順の記録の注記）")],
  });
}

// 年表の出来事（「センター交代を発表」「卒業」）の日付のあと、最初に出たシングル
// 【R18】年表の出来事の日付（「〜を発表したのはいつ？」）。出来事の名前の言葉（2文字以上の漢字・カタカナ・英数）が、発表・決定などのよくある言葉を除いて全部質問にあるときだけ
function answerHistoryEventDate(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  if (!/いつ|何日|何年|日付/.test(raw) || !/発表|決定|開始|始まっ|就任|結成|改名|移籍|お披露目/.test(raw)) return null;
  const memberName = parsed.memberIds.length === 1 ? nameOf(parsed.memberIds[0]) : null;
  if (parsed.memberIds.length > 1 || parsed.songIds.length) return null;
  const GENERIC_WORDS = /^(発表|決定|開始|公式|実施|開催|告知|お知らせ|LOVE)$/;
  const hits = HISTORY_EVENTS.filter((event) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date ?? "")) return false;
    if (memberName && !String(event.title).includes(memberName)) return false;
    const words = (String(event.title).normalize("NFKC").replace(memberName ?? "\u0000", " ").match(/[一-龯々]{2,}|[ァ-ヶー]{2,}|[A-Za-z0-9]{2,}/g) ?? []).filter((word) => !GENERIC_WORDS.test(word));
    return words.length >= 1 && words.every((word) => raw.includes(word));
  });
  if (hits.length !== 1) return null;
  const event = hits[0];
  return result(QA_STATUS.ANSWER, "historyEventDate", { handled: ["announced"], text: `「${event.title}」は、${formatQaDate(event.date)}です（＝LOVE の年表）。`, details: [event.description].filter(Boolean), refs: [{ type: "date", id: event.date }], evidence: [evidence("＝LOVE の年表", { urls: event.sourceUrls ?? [] })] });
}

function answerFirstWorkAfterEvent(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const memberName = parsed.memberIds[0] ? nameOf(parsed.memberIds[0]) : null;
  const keyword = /センター交代/.test(raw) ? "センター交代" : /卒業/.test(raw) ? "卒業" : /加入/.test(raw) ? "加入" : null;
  if (!keyword) return null;
  let event = HISTORY_EVENTS.find((entry) => entry.title.includes(keyword) && (!memberName || entry.title.includes(memberName)) && /^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? ""));
  // 年表に無ければ、メンバーの卒業日・加入日（メンバーのデータ）
  const member = parsed.memberIds[0] ? MEMBER_BY_ID.get(parsed.memberIds[0]) : null;
  if (!event && member && keyword === "卒業" && member.graduationDate) event = { title: `${member.name}の卒業`, date: member.graduationDate, description: null, sourceUrls: [] };
  if (!event && member && keyword === "加入" && member.joinDate) event = { title: `${member.name}の加入`, date: member.joinDate, description: null, sourceUrls: [] };
  if (!event) return null;
  const titleOnly = /表題曲|シングル/.test(raw);
  const next = SINGLES.find((work) => work.releaseDate > event.date);
  if (!next) return notFound("firstWorkAfter", `「${event.title}」（${formatQaDate(event.date)}）のあとに出たシングルは、アプリに登録されていません。`, { reason: "noData", handled: ["announced"] });
  const titleSong = SONGS.find((song) => song.workId === next.workId && song.category === CATEGORY.TITLE_TRACK);
  return result(QA_STATUS.ANSWER, "firstWorkAfter", {
    handled: ["announced"],
    text: `「${event.title}」（${formatQaDate(event.date)}）のあと、最初に出たシングルは${cdBonusWorkLabel(next)}「${next.title}」（${formatQaDate(next.releaseDate)}発売）です。${titleOnly && titleSong?.center?.length ? `表題曲「${titleSong.title}」のセンターは${titleSong.center.join("・")}です。` : ""}`,
    details: [event.description ?? null].filter(Boolean),
    answerSongId: titleSong?.id ?? null,
    evidence: [evidence("＝LOVE の年表", { urls: event.sourceUrls ?? [] }), songEvidence()],
    links: [workLink(next.workId)],
  });
}

function answerAgeRank(parsed, today) {
  const youngest = /最年少|年下|若い|わかい|末っ子|妹/.test(parsed.raw);
  const list = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && computeAge(member.birthday, today) !== null)
    .slice()
    .sort((a, b) => (a.birthday < b.birthday ? -1 : a.birthday > b.birthday ? 1 : 0));
  if (!list.length) return notFound("ageRank", null);
  const pick = youngest ? list.at(-1) : list[0];
  return result(QA_STATUS.ANSWER, "ageRank", {
    answerMemberId: pick.id,
    text: `今のメンバーで${youngest ? "最年少" : "最年長"}は${pick.name}（${computeAge(pick.birthday, today)}歳・${formatQaDate(pick.birthday)}生まれ）です。`,
    details: [`${youngest ? "最年長" : "最年少"}は${(youngest ? list[0] : list.at(-1)).name}です。`],
    evidence: [evidence("メンバーのプロフィール（公式サイト）の生年月日から計算")],
    links: [memberLink(pick.id)],
  });
}

function answerIsLeader(memberId) {
  const member = MEMBER_BY_ID.get(memberId);
  const leaders = MEMBERS.filter((entry) => (entry.roles ?? []).includes("リーダー"));
  if (!leaders.length) return notFound("leader", null);
  const isLeader = leaders.some((entry) => entry.id === memberId);
  return result(QA_STATUS.ANSWER, "isLeader", {
    text: isLeader ? `はい、${member.name}は＝LOVE のリーダーです。` : `いいえ。＝LOVE のリーダーは${leaders.map((entry) => entry.name).join("・")}です。`,
    evidence: [evidence("メンバーのデータ（役割）")],
    links: leaders.map((entry) => memberLink(entry.id)),
  });
}

// ---- 【2026-12-02追加】最新シングル・デビュー日・結成日 ----

function answerLatestSingle(parsed = null) {
  const latest = SINGLES.at(-1);
  if (!latest) return notFound("latestSingle", null);
  // 【R16】「最新シングルのセンター」：表題曲のセンターも答える（センターの条件を落とさない）
  const titleSong = SONGS.find((song) => song.workId === latest.workId && song.category === CATEGORY.TITLE_TRACK);
  const centerText = parsed && /センター/.test(parsed.raw) ? (titleSong?.center?.length ? `表題曲「${titleSong.title}」のセンターは${titleSong.center.join("・")}です。` : "表題曲のセンターは、アプリに登録されていません。") : "";
  return result(QA_STATUS.ANSWER, "latestSingle", {
    subjectWorkId: latest.workId,
    answerSongId: titleSong?.id ?? null,
    text: `アプリに登録されている最新のシングルは、${latest.number}枚目「${latest.title}」（${formatQaDate(latest.releaseDate)}発売）です。${centerText}`,
    details: ["まだ発売されていない新しい作品は、公式サイトの発表を確かめてください。"],
    evidence: [evidence("CD・特典映像図鑑のデータ", { checkedAt: CD_BONUS_CHECKED_AT })],
    links: [cdBonusLink(latest.workId)],
  });
}

function answerGroupDate(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  // 【R14】初ステージ（ライブの記録の一番古い公演）
  if (/初ステージ|初めて人前|初ライブ|初めてのライブ|初めてライブ|最初のライブ|デビューステージ|初めてステージ|初めてパフォーマンス/.test(raw) && !/行く|行った|参戦|行きたい|見に/.test(raw)) {
    const first = LIVE_EVENTS.slice().sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))[0];
    if (!first) return null;
    return result(QA_STATUS.ANSWER, "firstLive", {
      text: `＝LOVE の初ステージは、${formatQaDate(first.startDate)}の「${first.title}」です。`,
      details: [(first.venues ?? []).length ? `会場：${first.venues.map((venue) => venue.name).join("・")}` : null].filter(Boolean),
      evidence: [evidence("ライブの記録", { checkedAt: first.lastVerifiedDate, urls: first.sourceUrls })],
      links: [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: first.id } }],
    });
  }
  const asksDebut = /(イコラブ|＝LOVE|=LOVE|グループ)の誕生日/.test(raw) || /デビュー(日|は|した|って|いつ|何年|なんねん)|デビューの日|何年(に|で)?デビュー/.test(raw) || (/(最初|初めて|はじめて|一番最初|いちばん最初)に?(出した|出た|発売した|リリースした)(CD|シングル)|最初のCD|最初のシングル|ファーストシングル/.test(raw) && !/アルバム/.test(raw));
  // 【R15】「イコラブの誕生日」は、結成日とデビュー日の両方を答える（どちらの意味か決めない）
  const groupBirthday = /(イコラブ|＝LOVE|=LOVE|グループ)の誕生日/.test(raw);
  const asksFormation = groupBirthday || /結成(日|は|した|って|いつ|何年|なんねん|された|記念日)|結成の日|何年(に|で)?結成|いつ(できた|結成)|できたのはいつ|できた日|誕生した日|発足|グループ名(が|を)?発表/.test(raw);
  if (!asksDebut && !asksFormation) return null;
  const debut = CD_BONUS_WORKS.find((work) => work.workId === "single-01");
  const formation = HISTORY_EVENTS.find((event) => event.title.includes("グループ名") && /^\d{4}-\d{2}-\d{2}$/.test(event.date ?? ""));
  const lines = [];
  if (asksDebut && debut) lines.push(`デビューは${formatQaDate(debut.releaseDate)}（1stシングル「${debut.title}」の発売日）です。`);
  if (asksFormation && formation) lines.push(`結成は${formatQaDate(formation.date)}（最終審査でメンバーが決まり、グループ名「＝LOVE」を発表）です。`);
  if (!lines.length) return notFound("groupDate", null);
  // 【R18】日付が1つなら、答えの日付にする（「その日って何曜日だった？」）
  const singleDate = asksDebut && !asksFormation ? debut?.releaseDate : asksFormation && !asksDebut ? formation?.date : null;
  return result(QA_STATUS.ANSWER, "groupDate", {
    refs: singleDate ? [{ type: "date", id: singleDate }] : [],
    text: `＝LOVE の${lines.join("")}`,
    evidence: [evidence("＝LOVE の年表・公式サイトの ABOUT", { urls: ["https://equal-love.jp/feature/about"] })],
    links: [{ label: "周年ヒストリーを見る", target: { kind: "anniversary" } }],
  });
}

// ---- 【2026-12-02 R14】番組・企画の出演者 ----
// カレンダー（公式 SCHEDULE）の予定の名前と、テレビのレギュラー番組の記録から、その名前に当たる出演の記録のメンバーを集める
const CAST_QUESTION = /(出て(る|いる|た)|出る|出た|出演して(る|いる|た)|出演(する|した))(の|人|メンバー)?(は|って)?(誰|だれ|メンバー)|出演者|誰が出(て|る|た)|だれが出(て|る|た)/;
// 【v442 qa-r30】予定の名前の正規化は重い（予定は数千件）。同じ名前は1回だけ正規化して覚えておく（名前の文字列が鍵なので、予定が入れかわっても正しい）
const NORMALIZED_TITLE_CACHE = new Map();
function normalizedTitleOf(title) {
  const key = String(title ?? "");
  let value = NORMALIZED_TITLE_CACHE.get(key);
  if (value === undefined) {
    value = normalizeTerm(key);
    if (NORMALIZED_TITLE_CACHE.size > 20000) NORMALIZED_TITLE_CACHE.clear();
    NORMALIZED_TITLE_CACHE.set(key, value);
  }
  return value;
}
function answerProgramCast(parsed, today) {
  // 「次のライブに出るのは誰？」のような、名前の無い質問はこの型にしない（よくある言葉では探さない）
  if (/次の|次回|今度の|今後/.test(parsed.raw)) return null;
  // 【v466 info13】「ドラマ」だけ（「ドラマに出たメンバーは？」）は番組の名前ではない（いろいろなドラマの予定を1つの番組として答えていた）。種類の答え（qaWorkAsk.js の answerActivityKindAsk）に任せる
  const GENERIC = new Set(normalizePhrases(["ライブ", "イベント", "番組", "テレビ", "ラジオ", "予定", "今日", "明日", "今週", "来週", "今月", "来月", "出演", "公演", "コンサート", "ドラマ", "映画"]));
  const alias = findEventAlias(parsed.loose);
  const future = /出る|出演する|出ます/.test(parsed.raw) && !/出た|出てた|出演した/.test(parsed.raw);
  const past = /出た|出てた|出演した/.test(parsed.raw);
  const chunks = alias ? alias.askNorm.filter((word) => parsed.loose.includes(word)).slice(0, 1) : residualChunks(parsed, ["出てる", "出ている", "出てた", "出るの", "出る", "出演してる", "出演している", "出演した", "出演する", "出演者", "誰が出", "だれが出", "誰", "だれ", "メンバー", "のは", "人", "いる"]).filter((chunk) => (chunk.length >= 3 || /[一-龯]{2}/.test(chunk)) && !GENERIC.has(chunk));
  if (!chunks.length) return null;
  const snapshot = getCalendarSnapshot();
  // ≠ME・≒JOY だけの予定・中止の予定は数えない。「出る」なら先の予定、「出た」なら過去の予定だけ
  const events = (snapshot?.events ?? []).filter((event) => !event.missing && event.status !== "cancelled" && !isOtherGroupOnly(event) && (!future || event.dates.some((date) => date >= today)) && (!past || event.dates.some((date) => date < today)));
  for (const raw of chunks) {
    const chunk = alias ? alias.matchNorm[0] : raw;
    const hits = events.filter((event) => (alias ? alias.matchNorm.some((word) => containsWord(normalizedTitleOf(event.title), word, alias.notFollowedNorm) && shortAsciiWordOk(event.title, word)) : normalizedTitleOf(event.title).includes(chunk) && shortAsciiWordOk(event.title, chunk)));
    const regulars = TV_VARIETY_REGULARS.filter((regular) => normalizedTitleOf(regular.program).includes(chunk));
    if (!hits.length && !regulars.length) continue;
    const memberIds = [...new Set([...hits.flatMap((event) => event.memberIds ?? []), ...regulars.flatMap((regular) => regular.memberIds ?? [])])].filter((id) => MEMBER_BY_ID.has(id));
    const dated = hits.flatMap((event) => event.dates.map((date) => ({ event, date }))).sort((a, b) => b.date.localeCompare(a.date));
    const groupOnly = !memberIds.length;
    // 見せる名前は、予定の名前の中の「」の部分（正規化した文字のままにしない）
    const nameSource = dated[0]?.event ?? hits[0];
    const shownName = regulars[0]?.program ?? (nameSource ? (nameSource.title.match(/「([^」]+)」/g) ?? []).map((part) => part.slice(1, -1)).find((part) => normalizeTerm(part).includes(chunk)) ?? nameSource.title : chunk);
    return result(QA_STATUS.ANSWER, "programCast", {
      answerMemberIds: memberIds,
      refs: findRecordsByName(shownName, MEMBER_ACTIVITIES, (activity) => activity.title).map((activity) => ({ type: "activity", id: activity.id })),
      text: groupOnly ? `「${shownName}」の出演は、＝LOVE（グループ）としての記録です（メンバーの名前の登録はありません）。` : `「${shownName}」に出演の記録があるメンバーは、${memberIds.map(nameOf).join("・")}です（登録上）。`,
      details: [...dated.slice(0, 4).map((item) => `${formatQaDate(item.date)}${item.date >= today ? "（予定）" : ""}：${item.event.title}`), ...regulars.slice(0, 2).map((regular) => `レギュラーなど：${regular.program}（${regular.kind}）`)],
      evidence: [evidence("＝LOVEカレンダー（公式 SCHEDULE）・テレビ出演の記録")],
      links: memberIds.slice(0, 3).map(memberLink),
    });
  }
  return null;
}

// ---- 【2026-12-02 R14】卒業した日 ----
function answerGraduation(memberId) {
  const member = MEMBER_BY_ID.get(memberId);
  const links = [memberLink(memberId)];
  if (member.status !== MEMBER_STATUS.GRADUATED) {
    return result(QA_STATUS.ANSWER, "memberGraduation", { text: `${member.name}は、今の＝LOVE のメンバーです（卒業していません）。`, details: ["これからの卒業などの予想には答えません。"], evidence: [evidence("メンバーのデータ")], links });
  }
  if (!member.graduationDate) return notFound("memberGraduation", `${QA_NOT_FOUND_TEXT}${member.name}の卒業の日は、アプリに登録されていません。`, { reason: "noData", links });
  return result(QA_STATUS.ANSWER, "memberGraduation", {
    text: `${member.name}は、${formatQaDate(member.graduationDate)}に＝LOVE を卒業しました。`,
    details: [member.joinDate ? `加入：${formatQaDate(member.joinDate)}` : null].filter(Boolean),
    evidence: [evidence("メンバーのデータ（卒業の日）")],
    links,
  });
}

// 【R18】その人の出演・活動の記録の名前（個人活動・テレビの出演・CM・舞台・声優・予定）。言葉は normalizeTerm でそろえる
// 【R24】メンバーの条件（js/qaConditions.js）から、出演・活動の記録の言葉で人を集める（「始球式をしたことがある・O型のメンバー」）
// 記録の文字は作るのに時間がかかる（予定・出演の記録が多い）ので、人ごとに1回だけ作って覚える（予定のデータが変わったら作り直す）
const recordTextCache = { snapshot: undefined, byMember: new Map(), byTerm: new Map() };
setMemberRecordLookup((term) => {
  const word = normalizeTerm(term);
  if (word.length < 2) return [];
  const snapshot = getCalendarSnapshot();
  if (recordTextCache.snapshot !== snapshot) {
    recordTextCache.snapshot = snapshot;
    recordTextCache.byMember.clear();
    recordTextCache.byTerm.clear();
  }
  if (recordTextCache.byTerm.has(word)) return recordTextCache.byTerm.get(word);
  const textsOf = (memberId) => {
    if (!recordTextCache.byMember.has(memberId)) recordTextCache.byMember.set(memberId, memberRecordTexts(memberId));
    return recordTextCache.byMember.get(memberId);
  };
  const ids = MEMBERS.filter((member) => textsOf(member.id).some((text) => text.includes(word))).map((member) => member.id);
  recordTextCache.byTerm.set(word, ids);
  return ids;
});
function memberRecordTexts(memberId) {
  const involves = (record) => record.memberId === memberId || (record.relatedMemberIds ?? []).includes(memberId) || (record.memberIds ?? []).includes(memberId) || (record.casts ?? []).some((cast) => cast.memberId === memberId);
  const snapshot = getCalendarSnapshot();
  return [
    ...MEMBER_ACTIVITIES.filter(involves).map((record) => `${record.title} ${record.description ?? ""}`),
    ...TV_VARIETY_RECORDS.filter(involves).map((record) => record.program),
    ...COMMERCIALS.filter(involves).map((record) => `${record.brand} ${record.title ?? ""}`),
    ...STAGE_PRODUCTIONS.filter(involves).map((record) => record.title),
    ...VOICE_APPEARANCES.filter(involves).map((record) => record.title),
    ...(snapshot?.events ?? []).filter((event) => (event.memberIds ?? []).includes(memberId) && !event.missing).map((event) => event.title),
  ].map((text) => normalizeTerm(String(text ?? "")));
}

// ---- 【2026-12-02 R14】メンバーの記録を言葉で探す（「諸橋沙夏のソロコンってもうやった？」） ----
// そのメンバーの個人活動（名前・説明）と、カレンダーの予定（出演者にそのメンバーがいるもの）の名前から、質問の言葉のかたまりを探す
function searchMemberRecords(memberId, parsed, today) {
  // よくある言葉（出演・予定・活動など）だけでは探さない（どの記録にも当たってしまう）
  const GENERIC = new Set(normalizePhrases(["出演", "予定", "活動", "番組", "仕事", "最近", "今後", "次の", "記録", "情報", "イベント", "ライブ"]));
  const chunks = residualChunks(parsed, [...MEMBER_ASK_FILLERS, "もう", "やった", "した", "ある", "あった", "いつ", "やる", "って"]).filter((chunk) => (chunk.length >= 3 || /[一-龯]{2}/.test(chunk)) && !GENERIC.has(chunk));
  if (!chunks.length) return null;
  // 【R15】2人以上を聞かれたら、その全員が関わる記録だけ（1人分の記録で答えない）
  const ids = parsed.memberIds.length >= 2 ? parsed.memberIds : [memberId];
  const name = ids.map(nameOf).join("と");
  const activities = getMemberActivities(MEMBER_ACTIVITIES, memberId).filter((activity) => ids.every((id) => activity.memberId === id || (activity.relatedMemberIds ?? []).includes(id)));
  const snapshot = getCalendarSnapshot();
  const events = (snapshot?.events ?? []).filter((event) => ids.every((id) => (event.memberIds ?? []).includes(id)) && !event.missing);
  // 【R15】期間・「次の」を記録の日付と照らす
  const period = extractQaPeriod(parsed.raw.normalize("NFKC"), today);
  const futureOnly = /次の|次回|今後|これから|今度の|予定|決まって/.test(parsed.raw);
  const dateOk = (date) => Boolean(date) && (!period || (date >= period.from && date <= period.to)) && (!futureOnly || date >= today);
  // 記録・タイムを聞かれたら、時間や記録が書かれている記録だけ
  const asksRecord = /記録|タイム|何時間|何分|自己ベスト|ベスト/.test(parsed.raw);
  const recordOk = (text) => !asksRecord || /\d+時間|\d+分|\d+秒|記録|ベスト/.test(text);
  for (const chunk of chunks) {
    const activityHits = activities.filter((activity) => normalizeTerm(`${activity.title} ${activity.description ?? ""}`).includes(chunk) && recordOk(`${activity.title} ${activity.description ?? ""}`) && (!period && !futureOnly ? true : dateOk(activity.startDate)));
    const eventHits = events.filter((event) => normalizeTerm(event.title).includes(chunk) && (!period && !futureOnly ? true : event.dates.some(dateOk)));
    if (!activityHits.length && !eventHits.length) continue;
    const eventDates = eventHits.flatMap((event) => event.dates.map((date) => ({ event, date }))).sort((a, b) => a.date.localeCompare(b.date));
    const past = eventDates.filter((item) => item.date < today);
    const future = eventDates.filter((item) => item.date >= today);
    return result(QA_STATUS.ANSWER, "memberRecordSearch", {
      coversAllMembers: ids.length >= 2,
      text: `${name}の記録で、「${chunk}」に当たるものが${activityHits.length + eventHits.length}件あります。`,
      details: [
        ...activityHits.slice(0, 3).map((activity) => `個人活動：${activity.title}${activity.startDate ? `（${formatQaDate(activity.startDate)}〜）` : ""}`),
        ...past.slice(-3).reverse().map((item) => `${formatQaDate(item.date)}（済）：${item.event.title}`),
        ...future.slice(0, 3).map((item) => `${formatQaDate(item.date)}（予定）：${item.event.title}`),
      ],
      evidence: [evidence("個人活動の記録・＝LOVEカレンダー（公式 SCHEDULE）")],
      links: [memberLink(memberId)],
    });
  }
  return null;
}

// ---- 【2026-12-02 R14】あいまいな曲（別名がほかの曲の頭にもなっている：「お姫様」） ----
function songCandidates(parsed) {
  const group = parsed.ambiguousSongs[0];
  return result(QA_STATUS.CANDIDATES, "ambiguousSong", {
    text: "当てはまる曲が複数あります。どちらのことですか？",
    candidates: group.ids.map((id) => {
      const song = SONG_BY_ID.get(id);
      return { label: `「${song.title}」`, question: group.wildcardText ? parsed.raw.replace(group.wildcardText, `「${song.title}」`) : replaceLoosely(parsed.raw, group.term, song.title), songId: id };
    }),
    evidence: [songEvidence()],
  });
}

// ---- あいまいなメンバー ----

function memberCandidates(parsed) {
  const group = parsed.ambiguousMembers[0];
  const original = parsed.raw;
  // 【R18】質問の中に、どちらかを決める言葉がある（「卒業した方のさいとうさん」「今もいる方のさいとうさん」）：その人として答える
  const statusWord = /(今も|いまも|現役|在籍|今いる|いまいる)(の|で|いる)?(方|ほう)/.test(original) ? MEMBER_STATUS.ACTIVE : /(卒業した|元メンバーの|やめた|辞めた)(方|ほう)/.test(original) ? MEMBER_STATUS.GRADUATED : null;
  const byStatus = statusWord ? group.ids.filter((id) => MEMBER_BY_ID.get(id)?.status === statusWord) : [];
  if (byStatus.length === 1) {
    const member = MEMBER_BY_ID.get(byStatus[0]);
    const decided = decide(parseQuestion(replaceLoosely(original, group.term, member.name).replace(/(今も|いまも|現役|在籍|今いる|いまいる|卒業した|元メンバーの|やめた|辞めた)(の|で|いる)?(方|ほう)の?/, "")), todayForActivities);
    if (decided.status === QA_STATUS.ANSWER) return { ...decided, contextNote: `「${group.term}」は、${statusWord === MEMBER_STATUS.ACTIVE ? "今もいる" : "卒業した"}${member.name}として答えています。` };
  }
  return result(QA_STATUS.CANDIDATES, "ambiguousMember", {
    text: "当てはまるメンバーが複数います。どちらのことですか？",
    candidates: group.ids.map((id) => {
      const member = MEMBER_BY_ID.get(id);
      const replaced = replaceLoosely(original, group.term, member.name);
      return { label: `${member.name}${member.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`, question: replaced, memberId: id };
    }),
    evidence: [evidence("メンバーのデータ")],
  });
}

// 質問の中の、ある言葉（正規化した形）に当たる部分を名前に置き換える（候補の「聞き直す」用）
function replaceLoosely(original, normalizedTerm, name) {
  for (let start = 0; start < original.length; start += 1) {
    for (let end = start + 1; end <= original.length; end += 1) {
      if (normalizeQuestion(original.slice(start, end), { removeGroupName: false }) === normalizedTerm) return `${original.slice(0, start)}${name}${original.slice(end)}`;
    }
  }
  return `${name} ${original}`;
}

// ---- 誤字（固有名詞が1つも見つからないとき）：曲名・メンバー名と1〜2文字違いのものを「もしかして」の候補に出す。決めつけて答えない ----
function typoCandidates(parsed) {
  const found = [];
  const consider = (kind, id, label, term) => {
    const normalized = normalizeTerm(term);
    if (normalized.length < 3) return;
    const maxDistance = normalized.length >= 7 ? 2 : 1;
    const hit = findApproximateSubstring(parsed.loose, normalized, maxDistance);
    if (hit && hit.distance > 0) found.push({ kind, id, label, term: normalized, distance: hit.distance, end: hit.end });
  };
  SONGS.forEach((song) => song.id !== "love" && consider("song", song.id, song.title, song.title));
  MEMBERS.forEach((member) => consider("member", member.id, member.name, member.name));
  if (!found.length) return null;
  found.sort((a, b) => a.distance - b.distance || b.term.length - a.term.length);
  const best = found.filter((entry) => entry.distance === found[0].distance).slice(0, 3);
  return result(QA_STATUS.CANDIDATES, "typo", {
    text: "名前を読み取れませんでした。もしかして、こちらですか？（押すと、その名前で聞き直します）",
    candidates: best.map((entry) => ({ label: entry.label, question: replaceApproximate(parsed.raw, entry.label) })),
  });
}

// 誤字の部分を正しい名前に置き換えた質問（いちばん近い部分を探す。見つからなければ名前を前に足す）
function replaceApproximate(original, name) {
  const target = normalizeTerm(name);
  let best = null;
  for (let start = 0; start < original.length; start += 1) {
    for (let end = start + 1; end <= Math.min(original.length, start + name.length + 3); end += 1) {
      const piece = normalizeQuestion(original.slice(start, end), { removeGroupName: false });
      if (!piece) continue;
      const hit = findApproximateSubstring(piece, target, 2);
      if (hit && piece.length >= target.length - 2 && piece.length <= target.length + 2) {
        const score = hit.distance * 10 + Math.abs(piece.length - target.length);
        if (!best || score < best.score) best = { start, end, score };
      }
    }
  }
  return best ? `${original.slice(0, best.start)}${name}${original.slice(best.end)}` : `${name} ${original}`;
}

// ===== 【2026-12-02 R14】プロフィールの項目（趣味・特技・好きなもの・ファンの呼び方・資格・愛称） =====
// 個人ページと同じデータ（js/data/memberProfiles.js）。出典の種類（公式・本人・報道・ファンの間の呼び方）も書く
const SOURCE_TYPE_LABELS = { official: "公式", self: "本人の発言", reliable: "信頼できる報道", fan: "ファンの間での呼び方" };
const PROFILE_FIELDS = [
  // 【R15】言い換え：休みの日・オフの日にすること → 趣味／得意なこと → 特技
  { key: "hobbies", pattern: /趣味|休みの日|休日|オフの日|お休みの日|プライベートで何|ハマって|はまって|マイブーム|夢中になって/, label: "趣味" },
  { key: "skills", pattern: /特技|得意な|得意こと|得意なこと|得意なの/, label: "特技" },
  { key: "qualifications", pattern: /資格|検定/, label: "資格" },
  // 【v456 qa5】好きな食べ物（memberProfiles.js の favoriteFoods。公式プロフィールに項目が無いので、本人の公の発言だけ。いつの発言かを添える）
  { key: "favoriteFoods", pattern: /好きな食べ物|好きな食べもの|好きなたべもの|好物|好きな料理|好きなご飯|好きなごはん|好きなお菓子|好きなスイーツ|好きなおやつ|好きなグルメ|(何|なに|なん)(を)?食べるの(が)?好き|食べるのが好きな(もの|物)|食べ物(は|で)?(何|なに)が好き/, label: "好きな食べ物" },
  { key: "favoriteThings", pattern: /好きなもの|好きな物|の推しは|の推しって|が推して|好きなアイドル|好きな芸能人|憧れ/, label: "好きなもの" },
  { key: "fanName", pattern: /ファンネーム|ファンの呼び方|ファンの名前|ファンのこと.*呼|推してる人|推している人|ファン(の人|たち|の方)?(は|って)?(何|なん)て呼|ファンの(愛称|呼び名)|推し(って|は|の人|の人って)?(なんて|何て)呼/, label: "ファンの呼び方" },
  { key: "nicknames", pattern: /愛称|あだ名|あだな|ニックネーム|なんて呼ばれ|何て呼ばれ|呼び方/, label: "愛称" },
];

function profileFieldItems(profile, key) {
  const field = profile?.[key];
  if (!field) return { items: [], field: null };
  if (key === "nicknames") return { items: field.map((entry) => entry.text), field: field[0] ?? null };
  if (key === "fanName") return { items: field.text ? [field.text] : [], field };
  return { items: field.items ?? [], field };
}

function answerProfileField(memberId, definition) {
  const member = MEMBER_BY_ID.get(memberId);
  const profile = PROFILE_BY_ID.get(memberId);
  const { items, field } = profileFieldItems(profile, definition.key);
  // 【v458 qa8】「好きなもの」の登録が無くても、好きな食べ物が元は「好きな物」として挙げたもの（label）なら、それを元の言い方で答える
  if (definition.key === "favoriteThings" && !items.length && /^好きな(物|もの)$/.test(profile?.favoriteFoods?.label ?? "")) {
    const foods = answerProfileField(memberId, PROFILE_FIELDS.find((entry) => entry.key === "favoriteFoods"));
    return { ...foods, intent: `member_${definition.key}` };
  }
  const links = [{ ...memberLink(memberId), label: "詳しいプロフィールを見る" }];
  // 好きな食べ物：公式プロフィールに項目が無いことと、登録済みの趣味（「ラーメン巡り」など）を添える
  const foodNote = definition.key === "favoriteFoods" ? [FAVORITE_FOOD_SCOPE, ...registeredProfileHints(memberId)] : null;
  if (!items.length) return notFound(`member_${definition.key}`, `${QA_NOT_FOUND_TEXT}${member.name}の${definition.label}は、アプリに登録されていません。`, { reason: "noData", links, ...(foodNote ? { details: foodNote } : {}) });
  const source = SOURCE_TYPE_LABELS[field?.sourceType] ?? null;
  // 変わりうる情報（好きな食べ物）は、いつの発言かを書く
  const asOf = field?.asOf ? `（${formatQaDate(field.asOf)}の${field.asOfNote ? field.asOfNote.replace(/での発言$/, "での") : ""}発言。今も同じとは限りません）` : "";
  const quoted = items.map((item) => `「${item}」`).join("・");
  // 【v458 qa8】元の言い方が項目名と違う登録（field.label。例：「好きな食べ物」ではなく「好きな物」として挙げたもの）は、
  // 「〈好きな物〉として挙げています」と元の言い方のまま答え、添え書き（field.labelNote）を出す
  const text = field?.label && field.label !== definition.label
    ? `${member.name}は〈${field.label}〉として${quoted}を挙げています${asOf}。`
    : `${member.name}の${definition.label}は、${quoted}です${source === "ファンの間での呼び方" ? "（ファンの間での呼び方）" : ""}${asOf}。`;
  return result(QA_STATUS.ANSWER, `member_${definition.key}`, {
    text,
    ...(field?.labelNote ? { details: [field.labelNote] } : {}),
    evidence: [evidence(`メンバーのプロフィール（${source ?? "出典あり"}）`, { checkedAt: field?.lastVerifiedDate ?? null, urls: field?.sourceUrls ?? [] })],
    links,
  });
}

// 2つ以上の項目（「趣味と特技」）：項目ごとに1行
function answerProfileFields(memberId, definitions) {
  const answers = definitions.map((definition) => answerProfileField(memberId, definition));
  const found = answers.filter((answer) => answer.status === QA_STATUS.ANSWER);
  if (!found.length) return answers[0];
  return result(QA_STATUS.ANSWER, "memberProfileFields", {
    text: `${nameOf(memberId)}の${definitions.map((definition) => definition.label).join("と")}です。`,
    details: answers.map((answer, index) => (answer.status === QA_STATUS.ANSWER ? answer.text.replace(`${nameOf(memberId)}の`, "") : `${definitions[index].label}は、アプリに登録されていません。`)),
    evidence: found.flatMap((answer) => answer.evidence),
    links: [{ ...memberLink(memberId), label: "詳しいプロフィールを見る" }],
  });
}

// 好きな食べ物の登録の範囲（答えに添える）
const FAVORITE_FOOD_SCOPE = "＝LOVE 公式サイトのプロフィールには「好きな食べ物」の項目がありません。公式ブログ・本人の公式 YouTube など公式の場での本人の発言で確かめたものだけを、いつの発言かと一緒に登録しています（報道記事だけのものは登録していません）。";

// 【v457 qa7】メンバー全員の好きな食べ物（「みんなの好きな食べ物」）と、食べ物から人（「ナスが好きなメンバーは？」）。
// 登録がある人は発言の時期つきで、登録の無い人は名前だけを分けて書く（推測で埋めない）
function answerFavoriteFoodsAll(raw) {
  const active = MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED);
  const rows = active.map((member) => ({ member, field: PROFILE_BY_ID.get(member.id)?.favoriteFoods ?? null })).filter((row) => row.field?.items?.length);
  // 質問に登録の食べ物の名前（2文字以上）があれば、その食べ物の人だけ
  // （「チョコミント」と聞いたら「チョコ」の人は入れない：当たった名前のうち、ほかの当たった名前の一部になっているものは使わない）
  const hits = rows.flatMap((row) => row.field.items).filter((item) => foodNamedIn(raw, item));
  const longest = hits.filter((item) => !hits.some((other) => other !== item && other.includes(item)));
  const named = rows.filter((row) => row.field.items.some((item) => longest.includes(item)));
  const asksByFood = named.length > 0;
  const picked = asksByFood ? named : rows;
  // 元の言い方が「好きな食べ物」でない登録（label）は、その言い方を行に書く（例：〈好きな物〉として）
  const line = (row) => `${row.member.name}：${row.field.items.join("・")}（${row.field.label ? `〈${row.field.label}〉として。` : ""}${formatQaDate(row.field.asOf)}の${row.field.asOfNote.replace(/での発言$/, "での")}発言）`;
  const missing = active.filter((member) => !rows.some((row) => row.member.id === member.id));
  if (!picked.length) return notFound("favoriteFoodsAll", `${QA_NOT_FOUND_TEXT}メンバーの好きな食べ物は、アプリに登録されていません。`, { reason: "noData", details: [FAVORITE_FOOD_SCOPE] });
  return result(QA_STATUS.ANSWER, "favoriteFoodsAll", {
    text: asksByFood
      ? `登録されている好きな食べ物に当たるメンバーは、${named.map((row) => row.member.name).join("・")}です。`
      : `好きな食べ物が登録されているメンバーは${rows.length}人です（本人の公式の発言。今も同じとは限りません）。`,
    details: [...picked.map(line), !asksByFood && missing.length ? `登録なし：${missing.map((member) => member.name).join("・")}` : null, FAVORITE_FOOD_SCOPE].filter(Boolean),
    answerMemberIds: picked.map((row) => row.member.id),
    evidence: [evidence("メンバーのプロフィール（公式の発言）", { checkedAt: picked[0].field.lastVerifiedDate ?? null, urls: picked.flatMap((row) => row.field.sourceUrls ?? []).slice(0, 3) })],
  });
}
const FAVORITE_FOOD_PATTERN = PROFILE_FIELDS.find((entry) => entry.key === "favoriteFoods").pattern;
// 食べ物の名前から人を聞いている質問か（「ナスが好きなメンバーは？」）。登録の食べ物の名前（2文字以上）があるときだけ
function asksFoodHolder(raw) {
  if (!/好き|好物|大好物/.test(raw) || !/メンバー|誰|だれ|人|子/.test(raw)) return false;
  return MEMBERS.some((member) => (PROFILE_BY_ID.get(member.id)?.favoriteFoods?.items ?? []).some((item) => foodNamedIn(raw, item)));
}
// 質問に登録の食べ物の名前があるか。
// 【v458 qa8】質問の食べ物が登録より細かいとき（登録「肉」に「焼肉」、登録「チーズ」に「チーズケーキ」）は当てない。
//   言った以上のことを答えないため、登録の名前が質問の中で1つの言葉として出ているときだけ当てる：
//   前は文の頭・助詞（の・と・や など）・丁寧の「お」（お米）・記号、後ろは文の終わり・助詞・「好き」「大好き」・記号。
//   （「焼肉」「ひき肉」「米国」「チーズケーキ」は、前後が言葉の続きなので当たらない）
const FOOD_BEFORE_OK = /[のとやもはをがにでお、・,，\s「『（(]/;
const FOOD_AFTER_OK = /[がもはとやをのっ好大、・,，。？?！!\s」』）)]/;
function foodNamedIn(raw, item) {
  const name = item.normalize("NFKC");
  for (let at = raw.indexOf(name); at >= 0; at = raw.indexOf(name, at + 1)) {
    const before = raw[at - 1];
    const after = raw[at + name.length];
    const beforeOk = before === undefined || FOOD_BEFORE_OK.test(before) || !/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}ー\p{L}\p{N}]/u.test(before);
    const afterOk = after === undefined || FOOD_AFTER_OK.test(after) || !/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}ー\p{L}\p{N}]/u.test(after);
    // 1文字の名前（「肉」「米」）は、さらに「好き」が続く形のときだけ（ほかの言葉と取り違えやすいため）
    if (beforeOk && afterOk && ([...name].length >= 2 || new RegExp(`^${name}(が|も)?(大)?好き`).test(raw.slice(at)))) return true;
  }
  return false;
}

// 登録に無いことを聞かれたときに、代わりに見せられる登録済みの項目（趣味・好きなもの）
function registeredProfileHints(memberId) {
  const profile = PROFILE_BY_ID.get(memberId);
  return ["hobbies", "favoriteThings"].map((key) => {
    const { items } = profileFieldItems(profile, key);
    const definition = PROFILE_FIELDS.find((entry) => entry.key === key);
    return items.length ? `参考：登録されている${definition.label}は ${items.join("・")} です。` : null;
  }).filter(Boolean);
}

// ===== 【2026-12-02 R14】答えないもの・登録に無いもの =====

const PRIVACY_PATTERN = /住所|家はどこ|家どこ|家って|自宅|実家|本名|電話番号|連絡先|メアド|メールアドレス|どこに住|住んで|LINE(の)?(ID|教えて)|ラインのID|LINE教えて|ライン教えて|裏垢|プライベートのアカウント/;
const TICKET_PATTERN = /倍率|チケット|値段|料金|価格|いくら|座席|当落|当選|抽選|グッズ|物販|当日券|入場券/;
// メンバーの名前のほかに、聞き方のよくある言葉（これだけなら「どんな人？」の質問）
const STRONG_PROFILE = /どんな人|どういう人|どんな子|どういう子|どんな感じ|どんなメンバー|どういうメンバー|プロフィール|紹介|とは|人物|特徴|魅力|人柄|キャラ|って誰|ってだれ/;
const MEMBER_ASK_FILLERS = ["メンバー", "アイドル", "人物", "感じ", "プロフ", "方", "ちゃん", "さん", "くん", "様", "さま", "こと", "知りたい", "教えて", "おしえて", "について", "どんな", "どういう", "人", "子", "誰", "だれ", "って", "とは", "ですか", "なの", "かな", "詳しく", "くわしく", "情報", "紹介", "簡単に", "ください", "して", "お願い", "よ", "ね"];

// 質問に、メンバーの名前・聞き方の言葉のほかの言葉（「好きな食べ物」）が残っていれば、その言葉
function unsupportedMemberAttribute(parsed) {
  // 「どんな人」「プロフィール」などの強い言葉があれば紹介。「教えて」「について」「知りたい」だけなら、残りの言葉を見る
  if (STRONG_PROFILE.test(parsed.raw.normalize("NFKC"))) return null;
  const rest = residualText(parsed, MEMBER_ASK_FILLERS);
  // ひらがなだけの短い残り（「だっけ」など）は、聞いていることにしない
  if (rest.length < 2 || (/^[ぁ-ゖー]+$/.test(rest) && rest.length < 4)) return null;
  // 残りを、質問に書かれた形に近づけて見せる（正規化でひらがなになったカタカナは、そのままでも意味が通る）
  return rest;
}

// 質問から、見つけた名前（曲・メンバー・作品）を除いた文（聞き方の言葉を探すとき、名前の中の言葉に当たらないように）
// 【R18】作品の名前（アニメ・舞台・声優の作品）。名前の中の言葉を、推測の質問の言葉に数えないため（長い名前から）
const KNOWN_WORK_TITLES = [...new Set([...(GROUP_INFO.animeSongs ?? []).map((entry) => entry.animeTitle), ...VOICE_APPEARANCES.map((work) => work.title), ...STAGE_PRODUCTIONS.map((work) => work.title)].map((title) => String(title ?? "").normalize("NFKC")).filter((title) => title.length >= 6))].sort((a, b) => b.length - a.length);

function textWithoutEntities(parsed) {
  let text = parsed.loose;
  parsed.entities.forEach((entity) => (text = text.split(entity.term).join(" ")));
  return text;
}

// ===== 型の判定と答え =====

// 【R18】テレビで歌った曲の数え方の条件：放送の期間（「2024年に」）と、曲の条件（「表題曲のうち」）。発売の年の条件は、放送の期間と取り違えないように外す
function tvStatsOptions(rawText, today) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const releaseAsked = /(出た|発売|リリース)/.test(raw);
  const period = releaseAsked ? null : extractQaPeriod(raw, today);
  const { constraints } = extractSongConstraints(raw.replace(/(20[0-9]{2})年(に|の|で)?/g, " "), today, []);
  return { period, constraints: constraints.filter((constraint) => !/^release/.test(constraint.key ?? "") || releaseAsked) };
}

// 【R22】生まれた年（年代・同じ年）でメンバーを集める。誕生日のデータの年だけを使う（学年は数えない）
const BORN_DECADE = /((?:19|20)\d)0年代(に|の)?生まれ/;
// 「同い年」は今までの答え方（年齢が同じ）に任せる
const BORN_SAME_YEAR = /同じ年に生まれ|同じ年生まれ|生まれ(た)?年が同じ/;
function answerBornYearGroup(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const decade = BORN_DECADE.exec(raw);
  const baseId = !decade && parsed.memberIds.length === 1 && BORN_SAME_YEAR.test(raw) ? parsed.memberIds[0] : null;
  if (!decade && !baseId) return null;
  const baseYear = baseId ? String(MEMBER_BY_ID.get(baseId)?.birthday ?? "").slice(0, 4) : null;
  if (baseId && !/^\d{4}$/.test(baseYear)) return null;
  const from = decade ? Number(`${decade[1]}0`) : Number(baseYear);
  const to = decade ? from + 9 : from;
  const scope = /現役|今の|今いる|いまの/.test(raw) ? "active" : /卒業/.test(raw) ? "graduated" : "all";
  const scopeLabel = { active: "今のメンバー", graduated: "卒業したメンバー", all: "メンバー（卒業した人も含む）" }[scope];
  const members = MEMBERS.filter((member) => member.id !== baseId && member.birthday && Number(String(member.birthday).slice(0, 4)) >= from && Number(String(member.birthday).slice(0, 4)) <= to)
    .filter((member) => scope === "all" || (scope === "graduated") === (member.status === MEMBER_STATUS.GRADUATED))
    .sort((a, b) => String(a.birthday).localeCompare(String(b.birthday)));
  const label = decade ? `${from}年代（${from}〜${to}年）生まれ` : `${nameOf(baseId)}と同じ${from}年生まれ`;
  if (!members.length) return notFound("bornYearGroup", `${scopeLabel}で${label}の人は、登録されている情報ではいません。`, { reason: "noData", evidence: [evidence("メンバーのデータ（誕生日）")], handled: ["bornYear"] });
  return result(QA_STATUS.ANSWER, "bornYearGroup", {
    text: `${scopeLabel}で${label}は、${members.length}人：${members.map((member) => member.name).join("・")}です${baseId ? `（${nameOf(baseId)}を除く）` : ""}。`,
    details: members.map((member) => `${member.name}：${formatQaDate(member.birthday)}生まれ`),
    answerMemberIds: members.map((member) => member.id),
    contextMemberIds: baseId ? [baseId] : [],
    resultSet: makeResultSet("member", label, members.map((member) => ({ id: member.id, type: "member", label: member.name })), "given"),
    evidence: [evidence("メンバーのデータ（誕生日）")],
    handled: ["bornYear"],
  });
}

function decide(parsed, today) {
  const has = parsed.has;
  const memberId = parsed.memberIds[0] ?? null;
  const song = parsed.songIds.length ? SONG_BY_ID.get(parsed.songIds[0]) : null;
  const workFromEntity = parsed.workIds.length ? WORK_BY_ID.get(parsed.workIds[0]) : null;

  if (!parsed.loose) {
    // 【R14】「イコラブ」「＝LOVE」だけ：グループの紹介
    if (parsed.raw.trim() && GROUP_INFO.introduction?.text) return answerGroupInfo({ ...parsed, raw: "どんなグループ" });
    return result(QA_STATUS.UNKNOWN, "empty", { text: "質問を入れてください。", note: "" });
  }
  // 【v455 qa4】作品（アニメ・声優・舞台）の質問を、作品とメンバーの両方の向きから答える（js/qaWorkAsk.js）。
  // 作品名は正式名・公式の略称・かな・一部分でも分かる（js/qaWorkTitles.js）。ほかの条件が付いた質問は null で、下の今までの答え方へ
  {
    // 雑誌の掲載（「衣織と舞香が一緒に掲載された雑誌は？」）・スポーツの番組（「笙古が出演したスポーツ関連の番組は？」）
    // 【v456 qa5】雑誌の名前と雑誌の言葉（表紙・掲載・号など）があれば、曲名に似ていても雑誌を先にする（「sweetの表紙は誰？」≠「Sweetest girl」）
    const magazineFirst = magazineContextWins(parsed.raw);
    // 雑誌の名前だけ（「sweet」）で曲名とも読めるときは、どちらかを聞き返す
    const magazineOrSong = parsed.songIds.length && !magazineFirst ? magazineSongClarify(parsed.raw, parsed.songIds.map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean)) : null;
    if (magazineOrSong) return result(QA_STATUS.CANDIDATES, magazineOrSong.intent, magazineOrSong);
    const magazineOrSport = parsed.songIds.length && !magazineFirst ? null : answerMagazineAsk(parsed.raw, { memberIds: parsed.memberIds }) ?? (parsed.songIds.length ? null : answerSportTv(parsed.raw, { memberIds: parsed.memberIds }));
    if (magazineOrSport) return result(magazineOrSport.status, magazineOrSport.intent, magazineOrSport);
    // 【v456 qa5】ソロ公演・ソロステージ（「ソロコンサートをしたメンバーは？」。ソロ曲は曲の答え方のまま）
    const soloAsk = parsed.songIds.length ? null : answerSoloAsk(parsed.raw, { memberIds: parsed.memberIds });
    if (soloAsk) return result(soloAsk.status, soloAsk.intent, soloAsk);
    // 役名から演じたメンバー（「奥山梨央の声優は？」）
    const roleAsk = parsed.songIds.length || parsed.memberIds.length ? null : answerRoleAsk(parsed.raw);
    if (roleAsk) return result(roleAsk.status, roleAsk.intent, roleAsk);
    const careerList = answerCareerList(parsed.raw, { memberIds: parsed.memberIds, hasOtherEntity: parsed.songIds.length > 0 });
    if (careerList) return result(careerList.status, careerList.intent, careerList);
    const workAsk = parsed.songIds.length ? null : answerWorkAsk(parsed.raw, { memberIds: parsed.memberIds });
    if (workAsk?.delegate) {
      const inner = decide(parseQuestion(workAsk.delegate), today);
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, contextNote: [workAsk.note, inner.contextNote].filter(Boolean).join(" ") };
    } else if (workAsk) return result(workAsk.status, workAsk.intent, workAsk);
  }
  // 【R21】曲順（セトリ）が登録されている公演の一覧（「2024年のライブで、セトリが残っているのはどれ？」）：年があればその年だけ
  if (/(セトリ|セットリスト|曲順)(が|の)?(残って|分かる|わかる|登録されて|載って|ある)/.test(parsed.raw) && /(どれ|どの|一覧|全部|並べ|教えて|は[？?]?$|ある[？?]?$|公演|ライブ|もの)/.test(parsed.raw) && !parsed.songIds.length && !parsed.memberIds.length) {
    const year = parsed.year ?? yearFromWords(parsed.raw, today);
    const perfs = SETLIST_PERFORMANCES.filter((perf) => !year || String(perf.date).startsWith(String(year))).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (perfs.length && perfs.length <= 40) {
      const label = `${year ? `${year}年の` : ""}曲順が登録されている公演`;
      return result(QA_STATUS.ANSWER, "setlistPerformances", { text: `${label}は${perfs.length}公演です：${perfs.map((perf) => `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}（${formatQaDate(perf.date)}${perf.venue ? `・${perf.venue}` : ""}）`).join("／")}。`, resultSet: makeResultSet("performance", label, performanceItems(perfs), "asc"), evidence: [evidence("ライブのセットリスト（公式・報道で曲順を確かめた公演）")] });
    }
  }
  // 【R21】曲名に入っている言葉（「タイトルに『レモン』が入ってる曲は？」）：曲名の文字で探す
  const titleHas = readTitleContains(parsed.raw);
  if (titleHas) {
    const key = normalizeTerm(titleHas.term);
    const songs = key.length ? SONGS.filter((song) => normalizeTerm(song.title).includes(key)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate))) : [];
    if (!songs.length) return notFound("titleContains", `曲名に「${titleHas.term}」が入っている曲は、アプリに登録されていません。`, { reason: "noData", evidence: [songEvidence()] });
    return result(QA_STATUS.ANSWER, "titleContains", { text: `曲名に「${titleHas.term}」が入っている曲は、${songs.map((song) => `「${song.title}」`).join("・")}です。`, resultSet: makeResultSet("song", `曲名に「${titleHas.term}」が入っている曲`, songItems(songs), "asc"), answerSongId: songs.length === 1 ? songs[0].id : null, evidence: [songEvidence()] });
  }
  // 【R20→R21】名前を挙げた2つ（人・曲・CD）を、聞かれた性質（年上・背が高い・先に出た・テレビで多く歌った・初週売上）で比べて1つを選ぶ（js/qaCompare.js の表）
  // 【R22】生まれた年でメンバーを集める（「1990年代に生まれた現役メンバー」「佐々木舞香と同じ年に生まれたメンバー」）
  const bornGroup = answerBornYearGroup(parsed);
  if (bornGroup) return bornGroup;
  // 【v447 history】活動休止と復帰・曲ごとの参加（休止による不参加）・センター交代の経緯・確かめたエピソード（js/qaHistory.js。当てはまらなければ null）
  const historyAnswer = answerHistoryQuestion(parsed);
  if (historyAnswer) return result(historyAnswer.status, historyAnswer.intent, historyAnswer);
  // 【v450 decide・本人の判断】「全員センターの曲は？」「センターがいない曲は？」：決まったセンターがいない曲（アプリの表示「全員」）。
  // 公式に「全員センター」と発表された曲としては答えない（数え方と根拠を［詳しく］に）
  if (!song && !memberId && !workFromEntity && !/除|以外|抜い|外し|ほか(の|に)|数えない|入れない|含めない|含まない|誰|だれ|メンバー|何人/.test(parsed.raw) && /(全員センター|センター(が|は)?全員|(固定|決まった|特定の)センター(が|は)?(い|な|置)|センター(が|は)?(いない|居ない|なし|無し|ない))/.test(parsed.raw.normalize("NFKC"))) return answerNoFixedCenterSongs();
  // 【v448 center】メンバーのセンターの歴史（初センター・初単独・初表題曲・単独／W・相手・曲数・全員の初センター）：js/qaCenterFacts.js（当てはまらなければ null）
  const centerFacts = answerCenterFacts(parsed);
  if (centerFacts) {
    const { resultSongs, listLabel, ...fields } = centerFacts;
    return result(centerFacts.status, centerFacts.intent, { ...fields, handled: ["pairCenter", "songCount"], ...(resultSongs?.length ? { resultSet: makeResultSet("song", listLabel, songItems(resultSongs), centerFacts.releaseOrdered ? "date-asc" : "given") } : {}) });
  }
  // 【v437 海外の聖地】海外の聖地・海外で撮影した MV・海外のライブ（当てはまらなければ null で、下の今までの答え方へ）
  const overseas = answerSeichiOverseas(parsed);
  if (overseas) return result(overseas.status, overseas.intent, { ...overseas, ...(overseas.mvSongIds?.length ? { resultSet: makeResultSet("song", overseas.listLabel, songItems(overseas.mvSongIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean)), "given") } : {}) });
  // 【R22】曲の MV の公開日（公式 YouTube。js/qaMv.js）：発売日と取り違えない。2曲なら MV の公開日で比べる
  const mvAnswer = answerMvQuestion(parsed, today, compareTwo);
  // 【R23】曲の一覧の答え（海外で撮影された MV の曲）は、一覧にする（次の「ほかに」「その中で」が使えるように）
  if (mvAnswer?.mvSongIds) return result(mvAnswer.status, mvAnswer.intent, { ...mvAnswer, handled: ["mv"], resultSet: makeResultSet("song", "海外で撮影された MV の曲", songItems(mvAnswer.mvSongIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean)), "given") });
  if (mvAnswer) return result(mvAnswer.status, mvAnswer.intent, { ...mvAnswer, handled: ["mv"] });
  const comparedTwo = answerCompareNamed(parsed, today);
  if (comparedTwo) return comparedTwo;
  // 【R16】歌詞の本文は載せない（著作権。アプリにも登録していない）
  if (/歌詞(を|の)?(全部|ぜんぶ|書いて|教えて|見せて|載せて)|歌詞全文/.test(parsed.raw)) {
    return result(QA_STATUS.REFUSE, "lyricsText", { text: "歌詞の本文はお答えしていません（歌詞は著作物のため、この質問AIには載せていません）。", details: ["歌詞は、CD の歌詞カードや公式の配信サービスで確かめてください。"] });
  }
  // 【R18】「『キアラ』って曲、何枚目？」：「〜って曲」と書いた名前が、曲の名前・読みの一部として2曲以上に当たれば確かめる（メンバーの名前として読まない）
  // 【R18】「」が無くても、文の頭の「ヒロインの曲」「キアラって曲」（名前の一部）は同じように扱う
  const bareSong = !parsed.songIds.length && !parsed.memberIds.length ? /^([ァ-ヶーA-Za-z一-龯々]{2,10})(の曲|って曲|という曲|っていう曲)/.exec(parsed.raw.normalize("NFKC").trim()) : null;
  const bareOk = bareSong && !/^(全員|ソロ|ユニット|表題|センター|最新|新し|古い|今年|去年|来年|ライブ|テレビ|配信|人気|一番|好き|有名|最初|最後|次|前|アニメ|ドラマ|CM|番組)/.test(bareSong[1]);
  const quotedSong = /[『「]([^』」]{2,20})[』」](って|という|っていう)(曲|歌)/.exec(parsed.raw.normalize("NFKC")) ?? (bareOk ? [bareSong[0], bareSong[1], "って", "曲"] : null);
  if (quotedSong && !SONGS.some((entry) => normalizeTerm(entry.title) === normalizeTerm(quotedSong[1]))) {
    const key = normalizeTerm(quotedSong[1]);
    const hits = key.length >= 2 ? SONGS.filter((entry) => normalizeTerm(entry.title).includes(key) || normalizeTerm(entry.searchReading ?? "").includes(key)) : [];
    const rest = parsed.raw.normalize("NFKC");
    if (hits.length >= 2 && hits.length <= 5) {
      return result(QA_STATUS.CANDIDATES, "songClarify", {
        text: `「${quotedSong[1]}」が名前に入っている曲が${hits.length}曲あります。どの曲のことですか？`,
        candidates: hits.map((entry) => ({ label: `「${entry.title}」`, question: rest.replace(quotedSong[0], `「${entry.title}」って${quotedSong[3]}`), songId: entry.id })),
      });
    }
    if (hits.length === 1) {
      const retried = decide(parseQuestion(rest.replace(quotedSong[0], `「${hits[0].title}」って${quotedSong[3]}`)), today);
      if (retried.status === QA_STATUS.ANSWER) return result(retried.status, retried.intent, { ...retried, contextNote: `「${quotedSong[1]}」は「${hits[0].title}」のこととして答えています。` });
    }
  }
  // 【R18】「次のシングルの発売日は？」：発表済みの次のシングルが登録に無ければ、ほかの発売（映像商品など）で答えない
  if (/次の(シングル|新曲|CD)(の)?(発売|リリース|発売日|いつ)|次のシングル(は|って)?いつ/.test(parsed.raw) && !CD_BONUS_WORKS.some((work) => work.kind === "single" && work.releaseDate > today)) {
    return notFound("upcomingWork", "次のシングルの発売は、アプリに登録されていません（まだ発表されていないか、まだ登録していません）。", { reason: "notAnnounced", details: ["発表されたら、公式サイトの NEWS・DISCOGRAPHY で確認できます。"] });
  }
  // 【R18】「〜を欠席するメンバーはいる？」：欠席・休演の発表は登録していない（予定の日付で答えない）
  if (/欠席|休演|出られない|不参加|休む(メンバー|人)/.test(parsed.raw)) {
    return notFound("absence", "メンバーの欠席・休演の情報は、アプリに登録していません（公式サイトの NEWS で確認してください）。", { reason: "noData" });
  }
  // 【R16】「次のシングルのセンター」：予想ではなく、まだ発表されていない事実（「誰になると思う？」は予想なので答えない）
  if ((/次の(シングル|表題曲|曲|新曲)の?センター|次回作の?センター/.test(parsed.raw) || (!UPCOMING_RELEASE && /(新曲|次のシングル|次の曲)(って|は)?(いつ|何月|何日)(に)?(出る|出ます|発売|リリース)/.test(parsed.raw))) && !/思う|予想|なりそう|なってほしい|願/.test(parsed.raw)) {
    return notFound("upcomingWork", "次のシングル（の発売・センター）は、アプリに登録されていません（まだ発表されていないか、まだ登録していません）。", { reason: "notYet", details: ["発表された情報は、「最新情報」や公式サイトで確かめてください。"], links: [{ label: "公式サイトの NEWS を開く", url: "https://equal-love.jp/news/" }] });
  }
  // 【R18】『』「」で書いた作品名の中の言葉（『クラスの大嫌いな女子と結婚することになった。』の「結婚」）は、推測の質問の言葉に数えない
  const quotedTitle = /[『「][^』」]{2,60}[』」]/;
  let specRaw = KNOWN_WORK_TITLES.reduce((text, title) => text.split(title).join("作品"), parsed.raw.normalize("NFKC").replace(new RegExp(quotedTitle.source, "g"), "作品"));
  // 【v455 qa4】「。」の無い正式名・略称・一部分（「クラスの嫌いな女子と結婚するアニメ」）の作品名も、推測の言葉に数えない
  const specMention = findWorkMention(specRaw);
  if (specMention?.work) specRaw = `${specRaw.slice(0, specMention.span.from)}作品${specRaw.slice(specMention.span.to)}`;
  const specParsed = specRaw !== parsed.raw.normalize("NFKC") ? parseQuestion(specRaw) : parsed;
  if (includesAny(textWithoutEntities(specParsed), P.speculation) || /(来年|今後|これから|次)(に|は)?.{0,12}(1位になる|1位を取る|売れる|ヒットする|ブレイクする)|いつ卒業(する|しますか)|揉め|もめた|不仲|喧嘩|けんか|確執|干され/.test(specParsed.raw)) {
    // 【v455 qa4】推測の言葉が、作品名の中の言葉だけ（「私結婚しました」の「結婚」）で、メンバーの私生活・予想を聞く言葉が無いなら、
    // 断らずに「この作品のことですか？」と聞き返す（作品だと決めつけない）
    const specText = textWithoutEntities(specParsed);
    const specWords = P.speculation.filter((word) => specText.includes(word));
    const titleWorks = specWords.length ? [...new Set(specWords.flatMap((word) => worksContainingWord(word)))] : [];
    if (titleWorks.length && titleWorks.length <= 3 && !specParsed.songIds.length && !/場所|行き方|どこ|聖地|MV|式場|式/.test(specParsed.raw) && specWords.every((word) => worksContainingWord(word).length) && !/メンバー|誰|だれ|相手|予定|いつ|発表|彼|好きな|思う|しそう|したい|してほしい|する[?？]?$|するの|した人|してる|願/.test(specParsed.raw)) {
      return result(QA_STATUS.CANDIDATES, "workClarify", {
        reason: "workCandidates",
        text: `「${specWords[0]}」が名前に入っている作品のことですか？（メンバーの私生活や予想の質問には答えていません）`,
        details: ["作品の名前（略称や一部分でもよい）と、知りたいこと（声優・役・主題歌・何話など）を一緒に書くと答えられます。"],
        candidates: titleWorks.map((work) => ({ label: `『${work.title}』`, question: `『${work.title}』に出演したメンバーは？`, workId: work.id })),
      });
    }
    return result(QA_STATUS.REFUSE, "speculation", {
      text: "推測や好みの質問には答えられません。アプリに登録された事実だけを答えます。",
      details: ["発表された情報を知りたいときは、「最新情報」や公式サイトを見てください。"],
    });
  }
  // 【R16】ビルボードの初週売上でいちばん売れたシングル（CD の売上のデータ）
  // 【R17】アプリのデータにあるのに答え方が無かった事実（任期・期間の誕生日・ツアーの公演数・日ごとの違い・数）と、登録していない数（js/qaMoreFacts.js）
  const moreFacts = answerMoreFacts(parsed, today);
  if (moreFacts) return result(moreFacts.status, moreFacts.intent, moreFacts);
  // 【R17】売上の条件（期間・しきい値・連続の記録・何位）を構造で読む（js/qaSongFilter.js）
  const salesConditioned = answerSalesConditions(parsed, today);
  if (salesConditioned) return result(salesConditioned.status, salesConditioned.intent, salesConditioned);
  // 【R18】「2026年にバラエティや情報番組に一番たくさん出てるメンバーは？」：テレビ出演（バラエティ・情報番組、単発）の記録を人ごとに数える
  if (!memberId && /バラエティ|情報番組|テレビ(の)?(出演|番組)/.test(parsed.raw) && /(一番|いちばん|最も|もっとも)(たくさん|多く)|最多/.test(parsed.raw) && /出(て|た)|出演/.test(parsed.raw) && /メンバー|誰|だれ|人/.test(parsed.raw) && !/歌|曲|披露/.test(parsed.raw)) {
    const period = extractQaPeriod(parsed.raw.normalize("NFKC"), today);
    const counts = new Map();
    TV_VARIETY_RECORDS.filter((record) => !period || (record.date >= period.from && record.date <= period.to)).forEach((record) => (record.memberIds ?? []).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
    const ranked = [...counts.entries()].filter(([id]) => MEMBER_BY_ID.has(id)).sort((a, b) => b[1] - a[1]);
    if (ranked.length) {
      const top = ranked.filter(([, n]) => n === ranked[0][1]);
      return result(QA_STATUS.ANSWER, "varietyRank", { text: `${period ? `${period.label}に` : ""}テレビ（バラエティ・情報番組の単発の出演）に一番たくさん出ているのは、${top.map(([id]) => nameOf(id)).join("・")}（${ranked[0][1]}回）です（登録上）。`, answerMemberIds: top.map(([id]) => id), answerMemberId: top.length === 1 ? top[0][0] : null, details: [`多い順：${ranked.slice(0, 5).map(([id, n]) => `${nameOf(id)} ${n}回`).join("・")}`, "＝LOVE 公式サイトの出演告知で確かめた放送を、1回ずつ数えています。"], evidence: [evidence("テレビ出演の記録（バラエティ・情報番組）", { checkedAt: TV_VARIETY_CHECKED_DATE })] });
    }
  }
  // 【R18】テレビで歌った曲を曲ごとに数える（「テレビでいちばん多く歌った曲」「ちょうど1回だけの曲」「2024年にテレビで歌った曲を全部」）
  const tvStats = answerTvSongStats(parsed, tvStatsOptions(parsed.raw, today));
  if (tvStats) return result(tvStats.status, tvStats.intent, tvStats);
  // 【R18】「国立競技場のライブって何日間やった？」：ライブの記録の始まりと終わりの日から
  if (/何日間|何日やった|何日開催/.test(parsed.raw) && /ライブ|公演|コンサート|ツアー|周年|フェス/.test(parsed.raw) && !song) {
    const { shows } = matchLiveShows(parsed.raw.replace(/何日間|何日やった|何日開催/g, " "), { year: parsed.year ?? null, memberNames: [] });
    if (shows.length === 1 && shows[0].startDate) {
      const show = shows[0];
      const span = daysBetween(show.startDate, show.endDate ?? show.startDate) + 1;
      const dates = [...new Set((show.perfs ?? []).map((perf) => perf.date))].sort();
      return result(QA_STATUS.ANSWER, "liveDays", { text: `「${show.title}」は${span}日間（${formatQaDate(show.startDate)}${show.endDate && show.endDate !== show.startDate ? `〜${formatQaDate(show.endDate)}` : ""}）です。`, details: dates.length ? [`曲順が登録されている公演：${dates.map(formatQaDate).join("・")}`] : [], selectedLiveId: show.key, refs: [{ type: "date", id: show.startDate }], evidence: [evidence("ライブの記録")] });
    }
  }
  // 【R18】「国立競技場ライブの2日目から今日で何日たった？」：その日の公演の日付から今日まで
  if (/から(今日|今)(で|まで)?何日|から何日(たった|経った|経過)/.test(parsed.raw) && /ライブ|公演|コンサート|ツアー|周年|フェス/.test(parsed.raw) && !song) {
    const { shows, terms } = matchLiveShows(parsed.raw.replace(/から(今日|今)(で|まで)?何日.*$|から何日.*$/, " "), { year: parsed.year ?? null, memberNames: [] });
    if (shows.length === 1) {
      const selection = selectShowPerformances(shows[0], parsed.raw, { venueTerms: terms });
      const dates = [...new Set(selection.perfs.map((perf) => perf.date))];
      const date = dates.length === 1 ? dates[0] : !selection.day && !/日目|DAY|初日|最終日/i.test(parsed.raw) ? shows[0].startDate : null;
      if (date && date <= today) return result(QA_STATUS.ANSWER, "daysFromDate", { handled: ["countdown"], text: `「${shows[0].title}」${selection.perfs.length === 1 && selection.perfs[0].dayLabel ? `（${selection.perfs[0].dayLabel}）` : ""}の${formatQaDate(date)}から、今日（${formatQaDate(today)}）で${daysBetween(date, today).toLocaleString("ja-JP")}日たちました。`, selectedLiveId: shows[0].key, refs: [{ type: "date", id: date }], evidence: [evidence("ライブの記録・曲順の記録")] });
    }
  }
  // 【R18】ソロ曲を、ほかのメンバーが（代わりに）ライブで歌った記録
  if (/代わりに|代役|別のメンバー|ほかのメンバー|他のメンバー|交換して|本人以外/.test(parsed.raw) && /歌/.test(parsed.raw) && !/テレビ|番組/.test(parsed.raw)) {
    const soloSongs = song && (song.members ?? []).length === 1 ? [song] : parsed.memberIds.length === 1 && /ソロ曲/.test(parsed.raw) ? SONGS.filter((entry) => (entry.members ?? []).length === 1 && entry.members[0] === nameOf(parsed.memberIds[0])) : [];
    if (soloSongs.length) {
      const { shows, terms } = matchLiveShows(parsed.raw.replace(/ソロ曲|代わりに|歌った|歌って/g, " "), { year: parsed.year ?? null, memberNames: [] });
      const perfs = shows.length === 1 ? selectShowPerformances(shows[0], parsed.raw, { venueTerms: terms }).perfs : SETLIST_PERFORMANCES;
      const covers = answerSoloCovers(soloSongs, perfs.length ? perfs : SETLIST_PERFORMANCES);
      if (covers) return result(covers.status, covers.intent, covers);
    }
  }
  if (/初週/.test(parsed.raw) && /売れ|売上|枚数|多い/.test(parsed.raw) && /一番|いちばん|最も|最高|トップ|\d+番目|\d+位/.test(parsed.raw) && !parsed.songIds.length) return answerFirstWeekTop(parsed);
  const salesRecord = answerSalesRecord(parsed);
  if (salesRecord) return salesRecord;
  // 【2026-12-02 R14】メンバーの住所・本名・連絡先などの個人的な情報には答えない（登録もしていない）
  if (PRIVACY_PATTERN.test(parsed.raw)) {
    return result(QA_STATUS.REFUSE, "privacy", { reason: "privacy", text: "メンバーの住所・本名・連絡先などの個人的な情報には答えません。", details: ["公式に発表されたプロフィール（誕生日・出身・身長など）は答えられます。"] });
  }
  if (parsed.ambiguousMembers.length && !memberId) return memberCandidates(parsed);
  if (parsed.ambiguousSongs.length) return songCandidates(parsed);
  // 【R18】ライブでの曲の曲順（「5周年コンサートだと、ヒロインズは何曲目だった？」）：CD の収録の順番ではない
  if (song && /何曲目|何番目/.test(parsed.raw) && /ライブ|公演|コンサート|周年|ツアー|フェス|DAY|日目|武道館|アリーナ|スタジアム|ドーム/i.test(parsed.raw)) {
    const { shows, terms } = matchLiveShows(parsed.raw.normalize("NFKC").split(song.title).join(" "), { year: parsed.year ?? null });
    if (shows.length === 1) {
      const selection = selectShowPerformances(shows[0], parsed.raw, { venueTerms: terms });
      const live = selection.perfs.length ? answerShowSongFilter(shows[0], selection.perfs, parsed.raw, parsed.memberIds.map(nameOf)) : null;
      if (live && live.status !== QA_STATUS.UNKNOWN) return result(live.status, live.intent, live);
    }
  }
  // 【R27】ライブが決まる質問で、1曲がそのライブで何回・どの日に歌われたか・歌われたか（テレビの回数で答えない）
  if (song && parsed.songIds.length === 1 && SONG_IN_SHOW_ASK.test(parsed.raw.normalize("NFKC")) && !/テレビ|TV|番組|地上波|Mステ|紅白|MV|ミュージックビデオ|CD|シングル|アルバム|収録/i.test(parsed.raw) && /ライブ|公演|コンサート|周年|ツアー|DAY|日目|初日|最終日|武道館|アリーナ|スタジアム|ドーム|卒コン/i.test(parsed.raw)) {
    const { shows, terms } = matchLiveShows(parsed.raw.normalize("NFKC").split(song.title).join(" "), { year: parsed.year ?? null });
    if (shows.length === 1) {
      const selection = selectShowPerformances(shows[0], parsed.raw, { venueTerms: terms });
      const live = selection.perfs.length ? answerSongInShow(shows[0], selection.perfs, parsed.raw.normalize("NFKC")) : null;
      if (live) return result(live.status, live.intent, live);
    }
  }
  // 【R18】ライブで歌った曲の条件（「〜と共演した曲」「2回歌った曲」「〜日目だけの曲」）：ライブが1つに決まれば、予定の検索より先に
  if (!song && /曲/.test(parsed.raw) && /共演|一緒に|コラボ|2回|二回|だけ|しか|歌わなかった|歌ってない|やらなかった|両方|どちらも|両日/.test(parsed.raw) && /ライブ|公演|コンサート|周年|ツアー|フェス|DAY|日目|武道館|アリーナ|スタジアム|ドーム|国立/i.test(parsed.raw)) {
    const { shows, terms } = matchLiveShows(parsed.raw, { year: parsed.year ?? null, memberNames: parsed.memberIds.map(nameOf) });
    if (shows.length === 1) {
      const selection = selectShowPerformances(shows[0], parsed.raw, { venueTerms: terms });
      const live = selection.perfs.length ? answerShowSongFilter(shows[0], selection.perfs, parsed.raw, parsed.memberIds.map(nameOf)) : null;
      if (live && live.status !== QA_STATUS.UNKNOWN) return result(live.status, live.intent, live);
    }
  }
  // 【R18】CD の収録曲の N 曲目（「1stアルバムの1曲目は？」）：ライブの曲順ではない
  const trackNumber = /(\d{1,2})曲目|最初の曲|1曲目|最後の曲/.exec(parsed.raw.normalize("NFKC"));
  const trackWork = parsed.workIds.length ? WORK_BY_ID.get(parsed.workIds[0]) : parsed.workNumber && /アルバム|シングル/.test(parsed.raw) ? CD_BONUS_WORKS.find((entry) => entry.workId === `${/アルバム/.test(parsed.raw) ? "album" : "single"}-${String(parsed.workNumber).padStart(2, "0")}`) : null;
  if (trackNumber && trackWork && /アルバム|シングル|CD|収録/.test(parsed.raw) && !/ライブ|公演|コンサート|ツアー|セトリ/.test(parsed.raw)) {
    const tracks = (trackWork.types?.[0]?.tracks ?? []).filter((track) => !track.instrumental);
    const index = /最後の曲/.test(trackNumber[0]) ? tracks.length - 1 : /最初/.test(trackNumber[0]) ? 0 : Number(trackNumber[1] ?? 1) - 1;
    const track = tracks[index];
    if (track) return result(QA_STATUS.ANSWER, "trackOfWork", { text: `${cdBonusWorkLabel(trackWork)}「${trackWork.title}」の${index + 1}曲目は「${track.title}」です（${trackWork.types[0].name}の収録順）。`, answerSongId: track.songId ?? null, subjectWorkId: trackWork.workId, details: [`収録曲：${tracks.map((entry, i) => `${i + 1}. ${entry.title}`).join("／")}`], evidence: [cdEvidence()] });
  }
  // 【R18】アニメの名前で、放送の始まり・主題歌
  const animeInfo = answerAnimeByTitle(parsed);
  if (animeInfo) return animeInfo;
  // 【R18】舞台・声優の役（「〜でツチノコ役だったのは？」「齊藤なぎさが駅メモで演じたキャラは？」）
  const roleAnswer = answerRoleQuestion(parsed);
  if (roleAnswer) return roleAnswer;
  // 【R18】メンバーの個人活動を、種類・役割・始まった月・何回目で（「11月から始めたラジオ」「ナビゲーターをしていた番組」）
  const activityAnswer = answerMemberActivityQuestion(parsed, today);
  if (activityAnswer) return activityAnswer;
  // 【R18】初めての人の質問（言葉の意味・初めてのライブ・CD の Type の違い）
  const beginner = answerBeginnerQuestion(parsed);
  if (beginner) return beginner;
  // 【R18】「」で書いた名前が、似た曲名の一部をふくむだけの別の名前（「とくべチューハイ」）のときは、その曲として答えない
  const quotedName = /「([^」]{2,40})」/.exec(parsed.raw.normalize("NFKC"))?.[1];
  if (quotedName && song && !SONGS.some((entry) => normalizeTerm(entry.title) === normalizeTerm(quotedName) || songTerms(entry).some((term) => normalizeTerm(term) === normalizeTerm(quotedName))) && normalizeTerm(quotedName).length > normalizeTerm(song.title).length && normalizeTerm(quotedName).includes(normalizeTerm(song.title).slice(0, 3)) && !LIVE_SHOWS.some((show) => normalizeTerm(show.title).includes(normalizeTerm(quotedName))) && !CD_BONUS_WORKS.some((work) => normalizeTerm(work.title).includes(normalizeTerm(quotedName))) && !parsed.memberIds.length) {
    return notFound("unknownName", `「${quotedName}」は、アプリに登録されている曲・CD・グッズの名前にはありません（似た名前の曲「${song.title}」とは別のものとして扱っています）。`, { reason: "noData" });
  }
  // 【R18】曲の発売の順番（「何枚目のシングルの後に出た？」「発売順で何番目？」「次に出た曲は？」）
  const releaseAnswer = answerReleaseQuestion(parsed);
  if (releaseAnswer) return releaseAnswer;
  // 【R18】曲を「テレビで」初めて・最後に歌った（ライブの初披露と取り違えない）
  if (song && /テレビ|TV|番組|地上波|音楽番組/i.test(parsed.raw) && /初めて|はじめて|最初|初披露|一番最近|いちばん最近|最後|最近|何回|何度|回数|(披露|歌っ|パフォーマンス)(し)?た(回|番組|放送)|放送(は|日|された)/.test(parsed.raw) && !/ライブ|公演|コンサート|フェス/.test(parsed.raw)) return answerMusicTvOfSong(song, parsed);
  // 【R15】条件を独立して取り出して組み合わせる（js/qaConditions.js）。使えない条件があれば答えを確定しない
  // 【R16】「髙松瞳がセンター交代を発表したあと最初に出た表題曲」：年表の出来事の日付のあと、最初に出たシングル
  if (/(あと|後|以降)(で)?(最初|初めて|一番最初|いちばん最初)に?(出た|発売|リリース)/.test(parsed.raw) && /シングル|表題曲|曲/.test(parsed.raw)) {
    const after = answerFirstWorkAfterEvent(parsed);
    if (after) return after;
  }
  // 【R16】音楽番組の記録（「2026年8月のミュージックステーションで歌った曲は？」「去年のFNS歌謡祭で中島健人と一緒に歌った曲」）
  if (!song && /歌った|披露|やった曲|歌った曲|何回|何度|出てる|出た|出演/.test(parsed.raw)) {
    const musicTv = answerMusicTvQuery(parsed, today);
    if (musicTv) return musicTv;
  }
  // 【R17】曲・CD の発売日の曜日
  const workByNumber = !song && !workFromEntity && parsed.workNumber ? CD_BONUS_WORKS.find((entry) => entry.workId === `${/アルバム/.test(parsed.raw) ? "album" : "single"}-${String(parsed.workNumber).padStart(2, "0")}`) : null;
  if ((song || workFromEntity || workByNumber) && /何曜|曜日/.test(parsed.raw) && /発売|出た|リリース/.test(parsed.raw)) {
    const work = workFromEntity ?? workByNumber ?? workOfSong(song);
    const date = work?.releaseDate ?? song?.releaseDate;
    if (date) return result(QA_STATUS.ANSWER, "releaseWeekday", { text: `${work ? `${cdBonusWorkLabel(work)}「${work.title}」` : `「${song.title}」`}の発売日は${formatQaDate(date)}で、${"日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()]}曜日です。`, refs: [{ type: "date", id: date }], evidence: [cdEvidence()] });
  }
  // 【R17】曲の名前の由来・意味（曲のデータの説明に書かれているとき）
  if (song && /由来|意味|なんで.*(この|その)?名前|タイトルの理由/.test(parsed.raw)) {
    const note = [song.releaseContext, song.description, song.shortNote].filter(Boolean).join(" ");
    if (note) return result(QA_STATUS.ANSWER, "songNote", { handled: ["meaning"], text: `「${song.title}」について、曲のデータには「${note.slice(0, 120)}」と書かれています。`, answerSongId: song.id, evidence: [songEvidence()] });
  }
  // 【R17】曲の条件（種類・センターの人数・センターに入る／入らない・歌唱メンバー・人数・発売の時期の比べ方）を構造で読む
  const songConditioned = answerSongConditions(parsed, today);
  // 【R18】「樹愛羅ちゃんのソロ曲って何枚目のシングルに入ってる？」：条件の曲が1曲に決まり、その曲のこと（何枚目・発売日・センター）も聞いているなら、その曲について答える
  const songAttr = songConditioned?.answerSongId ? /何枚目の(シングル|アルバム|CD)?(に入って(い)?る|の曲|に収録)?|いつ(出た|発売|リリース|配信)|発売日|リリース日|配信日|センター(は|って|誰)/.exec(parsed.raw.normalize("NFKC")) : null;
  if (songAttr && songConditioned.status === QA_STATUS.ANSWER) {
    const picked = SONG_BY_ID.get(songConditioned.answerSongId);
    const follow = picked ? decide(parseQuestion(`「${picked.title}」は${songAttr[0]}？`), today) : null;
    if (follow?.status === QA_STATUS.ANSWER) return result(follow.status, follow.intent, { ...follow, answerSongId: follow.answerSongId ?? picked.id, contextNote: `${songConditioned.text.replace(/：.*$|。$/, "")}なので、「${picked.title}」について答えています。` });
  }
  if (songConditioned) return result(songConditioned.status, songConditioned.intent, songConditioned);
  const conditioned = answerByConditions(parsed, today);
  if (conditioned) return result(conditioned.status, conditioned.intent, conditioned);
  // 【2026-12-15 v452 data】メンバーのソロ公演のセトリ（【ライブ】の画面と同じ MEMBER_SOLO_SETLISTS）と、「〇〇が歌った曲は？」（個人ページと同じ数え方）。
  // 前は、どちらもセトリの質問として読まれ「その公演のセットリストは、アプリに登録されていません」と答えていた（js/qaMemberSongs.js）
  const memberSongs = answerMemberSoloSetlist(parsed) ?? answerMemberSungSongs(parsed);
  if (memberSongs) return result(memberSongs.status, memberSongs.intent, memberSongs);
  // 【R14】セットリスト・ライブでの披露・ライブの映像商品（js/qaSetlist.js）
  const setlist = answerSetlistQuestion(parsed, today, { song, year: parsed.year ?? yearFromWords(parsed.raw, today), memberNames: parsed.memberIds.map(nameOf) });
  if (setlist) return result(setlist.status, setlist.intent, setlist);
  // 【R16】2つのライブの日付を比べる（「国立と横スタどっちが先？」）
  const compared = answerShowCompare(parsed, today);
  if (compared) return compared;
  // 【R16】会場・名前で探すライブ（「Kアリーナ横浜でやったライブ」「さいたまスーパーアリーナのライブ」「今年出たフェス」）
  const showList = answerShowList(parsed, today);
  if (showList) return showList;
  // 【R14】否定・変化を聞く質問（「センターじゃなくなったのは何年？」）は、一覧を答えて聞かれたことに答えたように見せない
  if (/じゃなくなった|ではなくなった|しなくなった|じゃなくなる/.test(parsed.raw)) return unknownResult(parsed);
  // 【R14】動員数・キャパは登録していない
  if (/動員|お客さん|観客|キャパ|収容|何人入|何万人|何千人/.test(parsed.raw) && !memberId) {
    // 【R16】ライブが1つに決まれば、続けて聞けるように「選んだライブ」にする（数は答えない）
    const capacityShows = matchLiveShows(parsed.raw.replace(/何人|動員|お客さん|観客|キャパ|収容|何万人|何千人|入った/g, " ")).shows;
    return notFound("liveCapacity", `${QA_NOT_FOUND_TEXT}ライブの動員数・会場の収容人数は、アプリに登録されていません。`, { reason: "noData", links: [{ label: "ライブページを見る", target: { kind: "liveHub", view: "history" } }], selectedLiveId: capacityShows.length === 1 ? capacityShows[0].key : undefined });
  }
  // 【2026-12-02 R14】条件を組み合わせた質問（一番・どっち・一覧・年で絞る。js/qaStructured.js）
  // 【R16】日付と数の計算（年齢の差・その日の年齢・次の誕生日・その日が誕生日・次の記念日で何周年）
  const dateMath = answerDateArithmetic(parsed, today);
  if (dateMath) return dateMath;
  const structured = answerStructuredQuestion(parsed, today);
  if (structured) return result(structured.status, structured.intent, structured);
  if (has("lyricist")) {
    const credited = song ? (song.specialCredits ?? []).filter((credit) => credit.text) : [];
    const kind = /振り?付/.test(parsed.raw) ? /振付/ : /作詞/.test(parsed.raw) ? /作詞/ : /作曲/.test(parsed.raw) ? /作曲/ : /編曲/.test(parsed.raw) ? /編曲/ : null;
    const hits = kind ? credited.filter((credit) => kind.test(credit.text)) : credited;
    if (song && hits.length) {
      return result(QA_STATUS.ANSWER, "songCredits", {
        text: `「${song.title}」の${hits.map((credit) => credit.text).join("／")}（曲のデータの記載・${hits.some((credit) => credit.sourceType === "official") ? "公式の記載あり" : "報道・資料の記載"}）。`,
        answerMemberIds: MEMBERS.filter((member) => hits.some((credit) => credit.text.includes(member.name))).map((member) => member.id),
        answerSongId: song.id,
        evidence: [evidence("楽曲のデータ（クレジット）", { urls: hits.flatMap((credit) => credit.sourceUrls ?? []).slice(0, 2) })],
      });
    }
    // 【v456 qa5】メンバーが作詞・作曲・振付をした曲（「瞳が作詞した曲」「作詞したことがあるメンバーは？」「メンバーが作詞した曲」）。
    // 曲のデータのクレジット（specialCredits）にメンバーの名前があるかで答える。無ければ「記載が無い」と、登録の範囲を正直に言う
    const askedMemberIds = parsed.memberIds ?? [];
    const memberCreditAsk = !song && kind && (askedMemberIds.length > 0 || /メンバー/.test(parsed.raw)) && !/^.{2,20}?(が|の)(作った|手がけた)/.test(parsed.raw.normalize("NFKC").replace(/メンバー/, ""));
    if (memberCreditAsk) {
      const people = askedMemberIds.length ? askedMemberIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean) : MEMBERS;
      const rows = SONGS.flatMap((entry) => (entry.specialCredits ?? []).filter((credit) => kind.test(credit.text ?? "")).map((credit) => ({ song: entry, credit }))).filter((row) => people.some((member) => row.credit.text.includes(member.name)));
      const kindLabel = kind.source.replace(/\\/g, "") === "振付" ? "振り付け" : kind.source.replace(/\\/g, "");
      const who = askedMemberIds.length ? people.map((member) => member.name).join("・") : "メンバー";
      if (rows.length) {
        return result(QA_STATUS.ANSWER, "songCredits", {
          text: `曲のデータに${who}の${kindLabel}の記載がある曲は、${[...new Set(rows.map((row) => `「${row.song.title}」`))].join("・")}です。`,
          details: rows.map((row) => `「${row.song.title}」：${row.credit.text}`),
          // 続きの絞り込み（「そのうち佐々木舞香のソロ曲は？」）に使う曲の一覧
          resultSet: makeResultSet("song", `${who}の${kindLabel}の記載がある曲`, songItems([...new Set(rows.map((row) => row.song))]), "asc"),
          answerMemberIds: people.filter((member) => rows.some((row) => row.credit.text.includes(member.name))).map((member) => member.id),
          evidence: [evidence("楽曲のデータ（クレジット）", { urls: rows.flatMap((row) => row.credit.sourceUrls ?? []).slice(0, 2) })],
        });
      }
      const others = SONGS.flatMap((entry) => (entry.specialCredits ?? []).filter((credit) => kind.test(credit.text ?? "")).map((credit) => `「${entry.title}」：${credit.text}`));
      return notFound("songCredits", `曲のデータには、${who}が${kindLabel}をした＝LOVE の曲の記載はありません。`, {
        reason: "noData",
        details: [
          "曲のデータには、作詞・作曲などが通常（作詞：プロデューサーの指原莉乃）と違う曲だけを、公式・報道で確かめて登録しています。",
          others.length ? `通常と違う${kindLabel}として登録している曲：${others.slice(0, 4).join("／")}` : null,
          "ソロ曲やグループ外の活動の作詞は、登録していません。",
        ].filter(Boolean),
        evidence: [evidence("楽曲のデータ（クレジット）")],
      });
    }
    // 【R17】クレジットの人の名前から曲（「山本杏奈が振付をした曲」「HoneyWorksが作った曲」）
    // 【v457 qa7】「イコラブの曲って誰が作詞してるの？」の「イコラブの曲って誰」は人の名前ではない（聞き方の言葉・グループ名・「曲」を含むものは名前にしない）
    const creditNameRaw = !song ? /^(.{2,20}?)(が|の)(振り?付け?|作詞|作曲|編曲|作った|手がけた)/.exec(parsed.raw.normalize("NFKC"))?.[1]?.replace(/^.*[、。]/, "") : null;
    const creditName = creditNameRaw && !/誰|だれ|何|なに|どの|曲|歌|イコラブ|LOVE|イコールラブ|って$/i.test(creditNameRaw) ? creditNameRaw : null;
    // 【v457 qa7】グループの曲の作詞（「イコラブの曲って誰が作詞してるの？」）：曲のデータの決まり（通常は指原莉乃の作詞）と、違う曲を答える
    if (!song && !creditName && !(parsed.memberIds ?? []).length && kind?.source === "作詞" && /誰|だれ/.test(parsed.raw) && /曲|歌|イコラブ|LOVE|イコールラブ/i.test(parsed.raw)) {
      const others = SONGS.flatMap((entry) => (entry.specialCredits ?? []).filter((credit) => /作詞/.test(credit.text ?? "")).map((credit) => `「${entry.title}」：${credit.text}`));
      return result(QA_STATUS.ANSWER, "songCredits", {
        text: "＝LOVE の曲の作詞は、ほとんどがプロデューサーの指原莉乃です。",
        details: [others.length ? `通常と違う作詞として登録している曲：${others.join("／")}` : null, "曲のデータには、作詞・作曲などが通常と違う曲だけを、公式・報道で確かめて登録しています。曲ごとのクレジットは、＝LOVE 公式サイトの DISCOGRAPHY で確かめられます。"].filter(Boolean),
        evidence: [evidence("楽曲のデータ（クレジット）")],
      });
    }
    if (creditName && /曲/.test(parsed.raw)) {
      const rows = SONGS.flatMap((entry) => (entry.specialCredits ?? []).filter((credit) => String(credit.text ?? "").includes(creditName) && (!kind || kind.test(credit.text))).map((credit) => ({ song: entry, credit })));
      if (rows.length) return result(QA_STATUS.ANSWER, "songCredits", { text: `曲のデータのクレジットに「${creditName}」の名前がある曲は、${[...new Set(rows.map((row) => `「${row.song.title}」`))].join("・")}です。`, details: rows.map((row) => `「${row.song.title}」：${row.credit.text}`), resultSet: makeResultSet("song", `${creditName}のクレジットがある曲`, songItems([...new Set(rows.map((row) => row.song))]), "asc"), evidence: [evidence("楽曲のデータ（クレジット）")] });
      return notFound("songCredits", `曲のデータのクレジットに「${creditName}」の名前がある曲は、登録されていません。`, { reason: "noData" });
    }
    // 「振り付けをしたメンバー」（曲の名前が無い）：クレジットにメンバーの名前がある曲
    if (!song && kind && /メンバー|誰/.test(parsed.raw)) {
      const rows = SONGS.flatMap((entry) => (entry.specialCredits ?? []).filter((credit) => kind.test(credit.text ?? "")).map((credit) => ({ song: entry, credit }))).filter((row) => MEMBERS.some((member) => row.credit.text.includes(member.name)));
      if (rows.length) return result(QA_STATUS.ANSWER, "songCredits", { text: `曲のデータに${kind.source.replace(/\\/g, "")}の記載があるメンバーは、${[...new Set(rows.flatMap((row) => MEMBERS.filter((member) => row.credit.text.includes(member.name)).map((member) => member.name)))].join("・")}です。`, details: rows.map((row) => `「${row.song.title}」：${row.credit.text}`), evidence: [evidence("楽曲のデータ（クレジット）")] });
    }
    // 【v456 qa5】曲のデータには「通常と違うクレジット」の曲だけがある（全部の曲の作詞・作曲は登録していない）ことを正しく言う
    return notFound("lyricist", song
      ? `${QA_NOT_FOUND_TEXT}「${song.title}」の作詞・作曲・振り付けのクレジットは、曲のデータに登録されていません。`
      : `${QA_NOT_FOUND_TEXT}作詞・作曲・振り付けは、通常と違うクレジットの曲だけを登録しています。`, {
      reason: "noData",
      details: ["曲のデータには、作詞・作曲などが通常（作詞：プロデューサーの指原莉乃）と違う曲だけを、公式・報道で確かめて登録しています。", "曲ごとのクレジットは、＝LOVE 公式サイトの DISCOGRAPHY で確かめられます。"],
      links: song ? [songLink(song.id)] : [],
    });
  }
  // 特典映像・TYPE の中身
  const bonusKeyword = has("bonus") || (parsed.typeLetter && (song || workFromEntity || parsed.workNumber)) || (has("whichCd") && !song && !memberId && (has("cd") || bonusCategoriesIn(parsed).length > 0));
  if (bonusKeyword && !has("musicTv")) return answerBonus(parsed);
  // 【R16】曲を歌っている人（「Sweetest girlって誰が歌ってるの？」）：ユニット曲の歌唱メンバー・全員曲
  // 【2026-12-15 v452 data】「センターを務めたメンバーは誰？」はセンターの質問（歌っている人の答えにしない）。前は「センター」が会場の名前に当たってたまたま避けていた
  if (song && /誰のソロ|誰の(ユニット|曲)(なの|\?|？|$)|歌って(い)?るのは[？?]?$|歌って(い)?る(人|メンバー)は[？?]?$|誰が歌|歌ってる(の)?(は|って)?誰|歌って(い)?る(の)?(は|って)?誰|歌唱(メンバー)?(は|って)?誰|誰が歌唱|メンバーは誰|歌って(い)?る(メンバー|人)|歌唱メンバー|何人で歌/.test(parsed.raw) && !/センター/.test(parsed.raw.replace(song.title, " ")) && !matchLiveShows(parsed.raw.replace(song.title, " ")).shows.length) {
    // 【R27】歌っている人を一覧にもする（次の「今もいるメンバーだけにすると？」「その中で一番年上は？」で絞れるように）
    if ((song.members ?? []).length) return result(QA_STATUS.ANSWER, "songSingers", { answerMemberIds: song.members.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean), answerSongId: song.id, resultSet: song.members.length >= 2 ? makeResultSet("member", `「${song.title}」を歌っているメンバー`, memberItems(song.members.map((name) => MEMBERS.find((member) => member.name === name)).filter(Boolean)), "given") : null, text: /何人/.test(parsed.raw) ? `「${song.title}」は${song.members.length}人で歌う曲です（歌唱メンバーの登録：${song.members.join("・")}）。` : `「${song.title}」の歌唱メンバー（登録）は、${song.members.join("・")}です。`, details: [`${song.category}・${song.single}`, song.center?.length ? `センター：${song.center.join("・")}` : null].filter(Boolean), evidence: [songEvidence()], links: [songLink(song.id)], answerSongId: song.id });
    const atRelease = song.releaseDate ? MEMBERS.filter((member) => member.joinDate && member.joinDate <= song.releaseDate && (!member.graduationDate || member.graduationDate > song.releaseDate)) : [];
    // 【2026-12-15 v450 data】歌詞の無い曲（Overture）は「歌っている人」がいない（収録曲一覧の「歌詞なし」と同じ）
    if (song.category === CATEGORY.SPECIAL && /歌詞なし/.test(song.shortNote ?? "")) return notFound("songSingers", `「${song.title}」は歌の無い曲（${song.shortNote}）なので、歌っている人はいません。`, { reason: "noVocal", answerSongId: song.id, evidence: [songEvidence()], links: [songLink(song.id)] });
    if (song.category === CATEGORY.GROUP_SONG || song.category === CATEGORY.TITLE_TRACK) return result(QA_STATUS.ANSWER, "songSingers", { text: `「${song.title}」は${song.category}で、発売当時のメンバー全員${atRelease.length ? `（${atRelease.length}人）` : ""}で歌う曲です（歌唱メンバーの一覧は登録していません。人数は、発売の日に＝LOVE にいたメンバーを加入日・卒業日から数えたもの）。`, details: [song.center?.length ? `センター：${song.center.join("・")}` : null].filter(Boolean), evidence: [songEvidence()], links: [songLink(song.id)], answerSongId: song.id });
  }
  // 【R17】舞台・声優の作品の種類で、出たことがあるメンバー
  const productionCast = answerProductionCast(parsed);
  if (productionCast) return result(productionCast.status, productionCast.intent, productionCast);
  // 【R17】グループの冠ラジオ・冠番組（始まった年・続いているか）
  const groupProgram = answerGroupPrograms(parsed, today);
  if (groupProgram) return result(groupProgram.status, groupProgram.intent, groupProgram);
  // 【R17】指原莉乃がプロデュースするほかのグループ（≠ME・≒JOY）
  const sister = answerSisterGroups(parsed);
  if (sister) return result(sister.status, sister.intent, sister);
  // 【R17】曲がアニメの主題歌かを聞く（「〜って何のアニメの曲？」「どのアニメ？」）
  if (song && /アニメ/.test(parsed.raw) && (GROUP_INFO.animeSongs ?? []).some((entry) => normalizeTerm(entry.title) === normalizeTerm(song.title))) return answerAnimeThemeSongs(parsed);
  // 【R16】アニメの主題歌（グループの紹介のデータ）× メンバーの声優の出演
  // 【R18】主題歌の曲のこと（センター・何枚目・発売・テレビ）を聞いているときは、曲に置きかえる答え方に任せる
  if (/主題歌|エンディング|オープニング|テーマソング|タイアップ|OP|ED/.test(parsed.raw) && /アニメ|声優|作品/.test(parsed.raw) && (GROUP_INFO.animeSongs ?? []).length && !(/センター|何枚目|発売|リリース|テレビで|披露|歌った回数/.test(parsed.raw) && resolveSongPhrase(parsed.raw))) return answerAnimeThemeSongs(parsed);
  // 【R16】「Xが発表されたのはどのライブ？」：曲順の記録の注記・年表から
  if (/発表(され|し|があっ)/.test(parsed.raw) && /どのライブ|どの公演|どこで|いつのライブ|ライブで|発表(された|があった|した)(ライブ|公演|コンサート)/.test(parsed.raw)) {
    const announced = answerAnnouncedAtLive(parsed);
    if (announced) return announced;
  }

  // 【2026-12-02追加】グループのデビュー日・結成日・最年少／最年長・最新シングル（メンバー・曲の名前が無いとき）
  if (!memberId && !song && !workFromEntity) {
    const groupDate = answerGroupDate(parsed);
    if (groupDate) return groupDate;
    if (has("ageRank") && !has("cm")) return answerAgeRank(parsed, today);
    if (has("latest") && has("single") && !parsed.workNumber) return answerLatestSingle(parsed);
  }
  // 【2026-12-02追加】予定の名前（東京ドーム・紅白・会場の名前）＋いつ → ＝LOVEカレンダーをその名前で探す
  // 【R14】番組・企画の出演者（「イマフレランチに出てるのは誰？」）
  if (!memberId && !song && !has("youtube") && CAST_QUESTION.test(parsed.raw)) {
    // 【v466 info13】「ドラマに出演しているメンバーは？」：「ドラマ」は番組の名前ではなく種類の言葉。個人の活動の種類（ドラマ）で答える（番組の名前のある質問は下の答え方のまま）
    // 【v467 info14】「映画に出たメンバーは？」も同じ（映画の名前のある質問は下の答え方のまま。種類の答えが無ければ下に任せる）
    if (/ドラマ|映画/.test(parsed.raw)) {
      const dramaKind = answerActivityKindAsk(parsed.raw, { memberIds: [], today });
      if (dramaKind?.status === QA_STATUS.ANSWER) return dramaKind;
    }
    const cast = answerProgramCast(parsed, today);
    if (cast) return cast;
  }
  // 【R18】MV・動画の再生回数・登録者数：アプリに登録していない（増え続ける数なので、曲の紹介で答えない）
  if (/再生(回数|数)|何回再生|再生されて|登録者(数)?|チャンネル登録|いいね(数)?/.test(parsed.raw) && !/テレビ|番組|ライブ|公演/.test(parsed.raw)) {
    return notFound("viewCount", "動画の再生回数・登録者数などの増え続ける数は、アプリに登録していません（YouTube で確かめてください）。", { reason: "noData", handled: ["countdown"] });
  }
  // 【R18】「イコラブが初めてテレビの音楽番組に出た日は？」：音楽番組の出演の記録（公開分）でいちばん古い放送
  if (!memberId && !song && /初めて|はじめて|最初/.test(parsed.raw) && /テレビ|音楽番組|地上波/.test(parsed.raw) && /出た|出演/.test(parsed.raw) && /日|いつ|番組/.test(parsed.raw) && !/曲|歌|披露|シングル/.test(parsed.raw) && !/Mステ|CDTV|FNS|紅白|うたコン|ミュージックステーション|THE MUSIC DAY|ベストアーティスト/i.test(parsed.raw)) {
    const first = TV_APPEARANCES.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
    if (first) return result(QA_STATUS.ANSWER, "firstTvAppearance", { text: `音楽番組の記録でいちばん古い出演は、${formatQaDate(first.date)}の「${first.program}」${first.station ? `（${first.station}）` : ""}です。`, details: ["アプリの音楽番組の出演記録（公開分）の中で、いちばん古い放送です。"], refs: [{ type: "date", id: first.date }, { type: "tv", id: `${first.date}|${first.program}` }], evidence: [evidence("音楽番組の出演記録")] });
  }
  // 【R18】「ファンネームが「もちごころ」なのはどのメンバー？」：ファンの呼び方（ファンの間での呼び方として登録）から人
  const fanNameAsk = !memberId && /ファンネーム|ファンの(呼び方|名前|呼び名)/.exec(parsed.raw) ? /[「『]([^」』]{2,20})[」』]/.exec(parsed.raw.normalize("NFKC"))?.[1] ?? /(?:ファンネーム|ファンの呼び方)(?:が|は)([^\s、。？?]{2,20}?)(?:なの|の人|って|の)/.exec(parsed.raw.normalize("NFKC"))?.[1] : null;
  if (fanNameAsk) {
    const hits = MEMBER_PROFILES.filter((profile) => profile.fanName?.text && normalizeTerm(profile.fanName.text) === normalizeTerm(fanNameAsk));
    if (hits.length === 1) return result(QA_STATUS.ANSWER, "fanNameMember", { text: `ファンの呼び方が「${hits[0].fanName.text}」なのは、${nameOf(hits[0].memberId)}です（ファンの間での呼び方として登録しているもの）。`, answerMemberId: hits[0].memberId, evidence: [evidence("メンバーの紹介（ファンの呼び方）")] });
  }
  // 【R18】「その曲がBGMに使われたCMは？」：CM の説明に『（曲名）』と書かれた CM
  if (song && /CM|コマーシャル/i.test(parsed.raw) && /BGM|使われ|流れ|起用|替え歌|タイアップ|使った/.test(parsed.raw)) {
    const cms = COMMERCIALS.filter((cm) => String(cm.description ?? "").includes(`『${song.title}』`));
    if (cms.length) return result(QA_STATUS.ANSWER, "commercialOfSong", { handled: ["commercial"], text: `「${song.title}」が使われた CM は、${cms.map((cm) => `${cm.brand}の${cm.kind ?? "CM"}「${String(cm.title ?? "").replace(/^「|」$/g, "")}」（${formatQaDate(cmDate(cm))}）`).join("・")}です（CM の説明より）。`, answerSongId: song.id, refs: cms.map((cm) => ({ type: "commercial", id: cm.id })), evidence: [evidence("CM・企業コラボの記録")] });
    return notFound("commercialOfSong", `「${song.title}」が使われた CM は、CM・企業コラボの記録には登録されていません。`, { reason: "noData", handled: ["commercial"] });
  }
  // 【R18】「（曲）が入ってるシングルの表題曲は？」：その曲の CD の表題曲
  if (song?.workId && /(入って(い)?る|収録(されて(い)?る)?)(シングル|CD|アルバム)の表題曲/.test(parsed.raw) && !/センター|発売|いつ|何枚目/.test(parsed.raw)) {
    const work = WORK_BY_ID.get(song.workId);
    const titles = SONGS.filter((entry) => entry.workId === song.workId && entry.category === CATEGORY.TITLE_TRACK);
    if (work && titles.length) return result(QA_STATUS.ANSWER, "titleTrackOfWork", { text: `「${song.title}」が入っている${cdBonusWorkLabel(work)}「${work.title}」の表題曲は、${titles.map((entry) => `「${entry.title}」`).join("・")}です。`, answerSongId: titles.length === 1 ? titles[0].id : null, subjectWorkId: work.workId, evidence: [songEvidence(), cdEvidence()] });
  }
  // 【R18】「20thシングルの発売日っていつだった？」：番号で書いた CD の発売日は、予定の検索より先に（「20thしんぐる」の予定を探さない）
  if (parsed.workNumber && !memberId && !song && (has("single") || has("album")) && has("releaseDate") && !/ライブ|公演|イベント|予定|リリイベ|握手|お渡し/.test(parsed.raw)) {
    const pool = has("album") ? CD_BONUS_WORKS.filter((entry) => entry.kind === "album") : SINGLES;
    // 【v445 qa】「19thシングルと20thシングルの発売日」：番号が2つ以上なら、全部の発売日を並べる（次の「どっちが先？」「その表題曲」が指せるように一覧にする）
    const numbers = [...new Set([...parsed.raw.normalize("NFKC").matchAll(/(\d+)\s*(?:st|nd|rd|th|枚目)/gi)].map((m) => Number(m[1])))];
    if (numbers.length >= 2 && /と|・|、|や/.test(parsed.raw)) {
      const works = numbers.map((number) => pool.find((entry) => entry.number === number)).filter((entry) => entry?.releaseDate);
      if (works.length === numbers.length) {
        const label = (work) => cdBonusWorkLabel(work);
        return result(QA_STATUS.ANSWER, "releaseDate", {
          text: `${works.map((work) => `${label(work)}「${work.title}」の発売日は${formatQaDate(work.releaseDate)}`).join("、")}です。`,
          resultSet: makeResultSet("work", works.map((work) => `${label(work)}「${work.title}」`).join("と"), workItemsBase(works, cdBonusWorkLabel), "given"),
          evidence: [cdEvidence()],
          links: works.map((work) => workLink(work.workId)),
        });
      }
    }
    const numbered = pool.find((entry) => entry.number === parsed.workNumber);
    if (numbered?.releaseDate) return answerReleaseDate(null, numbered);
  }
  // 【R18】「ドーム公演の開場は？」：これからのドーム公演が2つ以上（東京ドーム・バンテリンドーム ナゴヤ）なら、どちらか確かめる
  const domeAsk = /ドーム/.test(parsed.raw) && !/東京ドーム|ナゴヤ|名古屋|バンテリン|京セラ|福岡|PayPay|札幌|ベルーナ|メットライフ|大阪/i.test(parsed.raw) && !song && !memberId && /開場|開演|何時|いつ|日程|何日|会場|あと何|あとどれ|まで/.test(parsed.raw) && !/グッズ|チケット|配信|放送|セトリ|曲/.test(parsed.raw);
  if (domeAsk) {
    const domes = LIVE_EVENTS.filter((event) => (event.endDate ?? event.startDate) >= today && (event.venues ?? []).some((venue) => /ドーム/.test(venue.name ?? "")));
    if (domes.length >= 2) {
      const venueOf = (event) => (event.venues ?? []).find((venue) => /ドーム/.test(venue.name ?? ""))?.name ?? event.title;
      return result(QA_STATUS.CANDIDATES, "eventClarify", {
        text: `これからのドーム公演は${domes.length}つあります（${domes.map((event) => `${venueOf(event)}：${formatQaDate(event.startDate)}〜`).join("・")}）。どちらのことですか？`,
        candidates: domes.map((event) => ({ label: event.title, question: parsed.raw.normalize("NFKC").replace(/ドーム/, venueOf(event)), date: event.startDate, place: `${venueOf(event)} ${(event.venues ?? []).map((venue) => venue.city ?? "").join(" ")} ${/ナゴヤ|愛知/.test(venueOf(event) + (event.venues ?? []).map((venue) => venue.city).join("")) ? "名古屋 NAGOYA" : ""} ${event.title}` })),
      });
    }
  }
  if (!bonusKeyword) {
    const eventQuery = detectEventQuery(parsed.raw, today, { hasEntity: parsed.entities.length > 0 });
    if (eventQuery) {
      const eventAnswer = answerEventQuery(eventQuery, today);
      // 【R14】チケットの倍率・値段・座席などは登録していない（日程を答えて、聞かれたことに答えたように見せない）
      if (eventAnswer?.status === QA_STATUS.ANSWER && eventAnswer.subjectDate && /あと何日|まで何日|何日後|あと何週|カウントダウン|あとどれくらい|あとどのくらい|まであとどれ|まであと何/.test(parsed.raw)) {
        const days = Math.round((Date.parse(`${eventAnswer.subjectDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
        if (days >= 0) return result(QA_STATUS.ANSWER, "eventCountdown", { text: `${eventAnswer.subjectLabel ?? "その予定"}（${formatQaDate(eventAnswer.subjectDate)}）まで、あと${days}日です（${formatQaDate(today)}から数えて）。`, details: eventAnswer.details?.slice(0, 2) ?? [], evidence: eventAnswer.evidence, links: eventAnswer.links });
      }
      if (eventAnswer?.status === QA_STATUS.ANSWER && eventAnswer.subjectDate && EVENT_DETAIL_WORDS.test(parsed.raw)) {
        return answerEventDetail({ name: eventAnswer.subjectLabel ?? eventQuery.label ?? "その予定", date: eventAnswer.subjectDate, term: eventQuery.words?.[0] ?? null }, today, parsed.raw);
      }
      if (eventAnswer && TICKET_PATTERN.test(parsed.raw)) {
        return notFound("eventDetail", `${QA_NOT_FOUND_TEXT}チケットの倍率・値段・座席などは、アプリに登録されていません。`, {
          reason: "noData",
          details: [eventAnswer.status === QA_STATUS.ANSWER ? `参考：${eventAnswer.text}` : null, "チケットの情報は、＝LOVE 公式サイトの発表を確かめてください。"].filter(Boolean),
          links: [{ label: "公式サイトの NEWS を開く", url: "https://equal-love.jp/news/" }],
        });
      }
      if (eventAnswer) return result(eventAnswer.status, eventAnswer.intent, eventAnswer);
    }
  }
  if (parsed.memberIds.length >= 2 && has("regular")) return answerRegularsTogether(parsed.memberIds);
  // 【R14】「今年のライブは何回あった？」「去年のライブ」：ライブの記録（主なライブ）で答え、カレンダーの件数も出典を分けて添える。
  // 月・期間・「予定」「今後」があるときは、カレンダー（公式 SCHEDULE）の答え方のまま
  if (has("live") && !memberId && !song && !workFromEntity && !bonusKeyword) {
    const year = parsed.year ?? yearFromWords(parsed.raw, today);
    if (year && !/\d{1,2}月|今月|来月|先月|今週|来週|予定|今後|これから|スケジュール/.test(parsed.raw.normalize("NFKC"))) return answerLivesInYear(year, today);
  }
  // 【2026-11-24追加】予定（今週・来月・次のライブ・○○の今後の予定・2026年11月に何があった）→ ＝LOVEカレンダー
  // 【R14】センター・何枚目・身長などをはっきり聞いているときは、予定の質問にしない（「衣織がセンターの曲って何がある？」）
  const notCalendar = bonusKeyword || /おすすめ|天気|ご飯|ごはん|食べ|服装|持ち物/.test(parsed.raw) || (memberId && /声優|舞台|ミュージカル|朗読劇|アニメ/.test(parsed.raw) && !/イベント|いつ|何日|上映会|舞台挨拶/.test(parsed.raw) && (!/予定/.test(parsed.raw) || /(出る|放送|出演|放送される)予定/.test(parsed.raw))) || ["center", "workNumberQuestion", "tracks", "color", "height", "bloodType", "birthplace", "age", "youtube", "cm"].some((key) => has(key));
  const calendarQuestion = notCalendar ? null : detectCalendarQuestion(parsed.raw, today, { memberId, memberIds: parsed.memberIds, hasNews: has("news"), hasSong: Boolean(song) });
  if (calendarQuestion) {
    const answer = answerCalendarQuestion(calendarQuestion, today);
    return result(answer.status, answer.intent, answer);
  }
  // 【R14】「最新曲なに」：アプリに登録された最新のシングル（未発表の曲は答えない）
  if (!song && !memberId && /最新曲|最新の曲|一番新しい曲|いちばん新しい曲|新しい曲は|最新シングル/.test(parsed.raw.normalize("NFKC"))) return answerLatestSingle(parsed);
  // 【R18】「プロ野球ニュース」「めざましニュース」のような番組の名前の中の「ニュース」は、公式の発表のことではない
  const programNews = /[ァ-ヶー一-龯A-Za-z0-9]ニュース[」』]?(で|の|に|を|って|は)/.test(parsed.raw.normalize("NFKC")) && !/(最新情報|お知らせ|告知|発表|決定)/.test(parsed.raw);
  // 【R18】「髙松瞳がセンター交代を自分で発表したのはいつ？」：年表の出来事（名前の言葉が質問に全部ある出来事）の日付。新しいお知らせ（ニュース）とは別
  const historyDate = answerHistoryEventDate(parsed);
  if (historyDate) return historyDate;
  if (has("news") && !song && !programNews) return answerNews(parsed);
  // センター
  if (has("center")) {
    if (song) return answerCenterOfSong(song);
    if (parsed.workNumber) return answerWorkByNumber(parsed.workNumber, parsed);
    if (workFromEntity) return answerCenterOfSong(titleTrackOf(workFromEntity), workFromEntity);
    if (memberId) return answerSongsCenteredBy(memberId);
  }
  if (song && (has("workNumberQuestion") || has("whichCd"))) return answerWorkNumberOfSong(song);
  if (workFromEntity && has("workNumberQuestion")) return answerWorkNumberOfSong(titleTrackOf(workFromEntity));
  if (parsed.workNumber && !memberId && (has("single") || has("album") || parsed.debutSingle) && !has("youtube") && !has("live")) {
    const pool = has("album") ? CD_BONUS_WORKS.filter((entry) => entry.kind === "album") : SINGLES;
    const numbered = pool.find((entry) => entry.number === parsed.workNumber);
    if (numbered && has("tracks")) return answerTracks(numbered);
    if (numbered && has("releaseDate")) return answerReleaseDate(null, numbered);
    return answerWorkByNumber(parsed.workNumber, parsed);
  }
  if ((song || workFromEntity) && has("tracks")) return answerTracks(workFromEntity ?? workOfSong(song) ?? null, parsed.typeLetter);
  if (song && has("musicTv")) return answerMusicTvOfSong(song, parsed);
  if ((song || workFromEntity) && has("releaseDate")) return answerReleaseDate(song, workFromEntity && !song ? workFromEntity : null);
  // 【R15】「りさちゃんが個人でやってるYouTubeのチャンネル名」：公式チャンネルの出演図鑑ではなく、個人活動から
  if (has("youtube") && memberId && /個人で|個人の|チャンネル名|自分のチャンネル|個人チャンネル/.test(parsed.raw)) {
    const text = answerMemberText(memberId, parsed.raw, parsed.entities.map((entity) => entity.term), { today });
    if (text) return result(text.status, text.intent, text);
  }
  if (has("youtube")) return answerYoutube(parsed.memberIds, parsed);
  // メンバー
  if (memberId) {
    if (has("joinDate") || (parsed.loose.includes("いつ") && has("joinReason"))) {
      const member = MEMBER_BY_ID.get(memberId);
      if (member.joinDate) return result(QA_STATUS.ANSWER, "memberJoinDate", { text: `${member.name}の＝LOVE への加入は${formatQaDate(member.joinDate)}です。`, evidence: [evidence("メンバーのデータ（加入日）")], links: [memberLink(memberId)] });
    }
    if (has("preDebut") && !/(19|20)\d{2}年(以前|以降|より前|まで)/.test(parsed.raw)) return answerJoinStory(memberId, "preDebut");
    if (has("joinReason")) return answerJoinStory(memberId, "joinReason");
    // 【2026-12-02追加】「みりにゃ何歳？」「山本杏奈の年齢は？」は年齢をはっきり答える（誕生日を聞いたときは誕生日）
    if (has("age") && !has("birthdayOnly") && !/身長|背/.test(parsed.raw)) return answerMemberAge(memberId, today, parsed.raw);
    // 【R17】ペンライトの色（メンバーの登録の penlightColors。メンバーカラーと同じかも答える）
    if (/ペンライト|ペンラ/.test(parsed.raw) && !parsed.songIds.length) {
      const member = MEMBER_BY_ID.get(memberId);
      const colors = (member.penlightColors ?? []).map((color) => color.name);
      if (!colors.length) return notFound("memberPenlight", `${member.name}のペンライトの色は、アプリに登録されていません。`, { reason: "noData", links: [memberLink(memberId)] });
      const same = member.memberColor?.name && colors.includes(member.memberColor.name);
      return result(QA_STATUS.ANSWER, "memberPenlight", { text: `${member.name}のペンライトの色は${colors.join("と")}です${/同じ/.test(parsed.raw) && member.memberColor?.name ? `（メンバーカラーの${member.memberColor.name}と${same ? "同じ色が入っています" : colors.length > 1 ? "は組み合わせが違います" : "は違います"}）` : ""}。`, evidence: [evidence("メンバーのデータ（ペンライトの色）")], links: [memberLink(memberId)] });
    }
    // 【2026-12-02追加】「杏奈ってリーダー？」
    const leaderAsPerson = parsed.entities.some((entity) => entity.term === normalizeTerm("リーダー"));
    if (has("leader") && !leaderAsPerson) return answerIsLeader(memberId);
    if (has("color")) return answerMemberBasic(memberId, "color", today);
    if (has("birthday")) return answerMemberBasic(memberId, "birthday", today);
    if (has("birthplace")) return answerMemberBasic(memberId, "birthplace", today, parsed.raw);
    if (has("height")) return answerMemberBasic(memberId, "height", today);
    if (has("bloodType")) return answerMemberBasic(memberId, "bloodType", today);
    if (has("radio")) {
      const radio = MEMBER_ACTIVITIES.filter((activity) => activity.type === ACTIVITY_TYPE.RADIO && (activity.memberId === memberId || (activity.relatedMemberIds ?? []).includes(memberId)));
      const name = nameOf(memberId);
      if (!radio.length) return notFound("memberRadio", `${QA_NOT_FOUND_TEXT}${name}のラジオの活動は、アプリに登録されていません。`, { links: [memberLink(memberId)] });
      const current = radio.filter((activity) => isActiveActivity(activity, today));
      return result(QA_STATUS.ANSWER, "memberRadio", {
        refs: activityRefs(radio),
        text: `${name}のラジオ（登録上）は${radio.length}件${current.length ? `で、今も続いているのは${current.length}件` : ""}です。`,
        details: radio.slice(0, 5).map((activity) => `${activity.title}${isActiveActivity(activity, today) ? "（継続中）" : ""}${activity.description ? `：${firstSentence(activity.description)}` : ""}`),
        evidence: [evidence("個人活動の記録", { urls: radio.flatMap((activity) => activity.sourceUrls ?? []).slice(0, 2) })],
        links: [memberLink(memberId)],
      });
    }
    if (has("regular") && parsed.memberIds.length >= 2) return answerRegularsTogether(parsed.memberIds);
    if (has("regular")) {
      const regular = answerRegulars(memberId);
      // 【R15】レギュラーの記録に無ければ、そのメンバーの登録の文（個人活動）から探す
      if (regular.status === QA_STATUS.NOT_FOUND) {
        const text = answerMemberText(memberId, parsed.raw, parsed.entities.map((entity) => entity.term), { today });
        if (text) return result(text.status, text.intent, text);
      }
      return regular;
    }
    if (has("cm")) return answerCommercials(memberId, parsed);
    if (has("stage")) return answerWorks(memberId, "stage", parsed, today);
    if (has("voice")) return answerWorks(memberId, "voice", parsed, today);
    if (has("drama")) return answerDrama(memberId, parsed, today);
    if (has("tv")) return answerMemberTv(memberId, parsed);
    if (has("activities") || has("nowWork")) return answerActivities(memberId, today);
    // 【R14】卒業した日（「なーたんっていつ卒業した？」「グループを離れた日」）
    if (/卒業|卒コン/.test(parsed.raw) && /コンサート|ライブ|公演|卒コン/.test(parsed.raw) && /曲|セトリ|セットリスト|歌った|披露/.test(parsed.raw)) {
      const concert = LIVE_EVENTS.find((event) => event.isGraduation && event.title.includes(nameOf(memberId)));
      const setlist = concert ? answerSetlistQuestion({ ...parsed, raw: `${concert.title}のセトリ` }, today) : null;
      if (setlist) return result(setlist.status, setlist.intent, setlist);
    }
    if (/卒業|卒コン/.test(parsed.raw) && /コンサート|ライブ|公演|卒コン/.test(parsed.raw)) {
      const concert = LIVE_EVENTS.find((event) => event.isGraduation && event.title.includes(nameOf(memberId)));
      if (concert) {
        return result(QA_STATUS.ANSWER, "graduationConcert", {
          selectedLiveId: concert.id,
          text: `${nameOf(memberId)}の卒業コンサートは、${formatQaDate(concert.startDate)}の「${concert.title}」です。`,
          details: [(concert.venues ?? []).length ? `会場：${concert.venues.map((venue) => venue.name).join("・")}` : null].filter(Boolean),
          evidence: [evidence("ライブの記録", { checkedAt: concert.lastVerifiedDate, urls: concert.sourceUrls })],
          links: [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: concert.id } }, memberLink(memberId)],
        });
      }
    }
    if (/卒業|離れた|抜けた|脱退|辞めた|今も(メンバー|在籍|いる)|まだ(メンバー|いる|在籍)|在籍(して|中)|現役/.test(parsed.raw)) {
      // 【R16】卒業コンサートがあれば、それを「選んだライブ」にする（「その卒業コンサートのセトリ」）
      const graduation = answerGraduation(memberId);
      const concert = LIVE_EVENTS.find((event) => event.isGraduation && event.title.includes(nameOf(memberId)));
      return concert && graduation.status === QA_STATUS.ANSWER ? { ...graduation, selectedLiveId: concert.id } : graduation;
    }
    // 【R14】趣味・特技・好きなもの・ファンの呼び方・資格・愛称（個人ページと同じプロフィールのデータ）
    const profileFields = PROFILE_FIELDS.filter((entry) => entry.pattern.test(parsed.raw.normalize("NFKC")));
    // ファンの呼び方を聞いているときは、愛称（「呼ばれ」にも当たる）を重ねない
    const askedFields = profileFields.some((entry) => entry.key === "fanName") ? profileFields.filter((entry) => entry.key !== "nicknames") : profileFields;
    if (askedFields.length === 1) return answerProfileField(memberId, askedFields[0]);
    if (askedFields.length > 1) return answerProfileFields(memberId, askedFields);
    // 【R14】登録に無いこと（「好きな食べ物」など）を聞かれたら、紹介文で答えたように見せず「登録されていない」と言う
    const unknownAttribute = unsupportedMemberAttribute(parsed);
    const textHit = unknownAttribute ? answerMemberText(memberId, parsed.raw, parsed.entities.map((entity) => entity.term), { withAll: parsed.memberIds, today }) : null;
    if (textHit) return result(textHit.status, textHit.intent, textHit);
    const keywordHit = unknownAttribute ? searchMemberRecords(memberId, parsed, today) : null;
    if (keywordHit) return keywordHit;
    if (unknownAttribute) {
      return notFound("memberUnknownAttribute", `${QA_NOT_FOUND_TEXT}${nameOf(memberId)}の「${unknownAttribute}」は、アプリに登録されていません。`, {
        reason: "noData",
        details: [...registeredProfileHints(memberId), "メンバーについては、どんな人か・誕生日・年齢・身長・出身・メンバーカラー・趣味・特技・センターの曲・加入のきっかけ・今の活動・テレビ・CM などに答えられます。"],
        links: [memberLink(memberId)],
      });
    }
    return answerMemberProfile(memberId, today);
  }
  const program = findRegularProgram(parsed);
  if (program) return answerProgram(program);
  // 【v457 qa7】メンバー全員の好きな食べ物・食べ物から人
  {
    const text = parsed.raw.normalize("NFKC");
    if ((FAVORITE_FOOD_PATTERN.test(text) && /みんな|メンバー|全員|誰|だれ|それぞれ|各|一覧/.test(text)) || asksFoodHolder(text)) return answerFavoriteFoodsAll(text);
  }
  if (has("regular")) return answerRegulars(null, parsed);
  if (has("cm")) return answerCommercials(null, parsed);
  if (has("live")) {
    const anniversary = answerAnniversaryLive(parsed, today);
    if (anniversary) return anniversary;
    if (parsed.year) return answerLivesInYear(parsed.year, today);
    const named = answerLiveByName(parsed);
    if (named) return named;
  }
  const groupInfo = answerGroupInfo(parsed);
  if (groupInfo) return groupInfo;
  if (has("leader")) return answerLeader();
  if (has("graduated")) return answerMemberList(true);
  if (has("memberCount")) {
    // 【R16】「ゲーム好きなメンバーおしえて」：一覧の聞き方でも、ほかの条件があれば、まずメンバーの登録の文から探す
    const list = answerMemberList(false);
    if (findBroadIntentLeftover(parsed.raw, list) && !memberId) {
      const byText = answerMembersByText(parsed.raw, { today });
      if (byText) return result(byText.status, byText.intent, byText);
    }
    return list;
  }
  if (song) {
    const work = workOfSong(song);
    // 【R16】曲の位置付け（「866ってなんの数字？」）：登録されている説明があれば、それも書く
    return result(QA_STATUS.ANSWER, "songSummary", {
      handled: song.releaseContext ? ["meaning"] : [],
      text: `${work ? `「${song.title}」は、${cdBonusWorkLabel(work)}「${work.title}」の曲です（${formatQaDate(work.releaseDate)}発売）。` : `「${song.title}」（${song.single}）`}${song.releaseContext && /意味|数字|由来|どんな曲|何の曲|なんの曲/.test(parsed.raw) ? song.releaseContext : ""}`,
      details: [centerText(song) ? `センター：${centerText(song)}` : null, work ? describeTypeSpread(work, song.id) : null, song.releaseContext && !/意味|数字|由来|どんな曲|何の曲|なんの曲/.test(parsed.raw) ? `この曲について：${song.releaseContext}` : null].filter(Boolean),
      evidence: [songEvidence()],
      links: [songLink(song.id), ...(work ? [workLink(work.workId)] : [])],
    });
  }
  if (workFromEntity) return answerTracks(workFromEntity);
  // 【R15】「料理が得意なメンバー」「競艇にハマってるメンバー」：メンバーの登録の文から（具体的な言葉が当たるときだけ）
  // 「誰か料理作って」「2人で行くならどこ？」のような、メンバーを聞いていない質問ではしない
  if (!memberId && !song && !workFromEntity && /メンバー|誰が|だれが|って誰|は誰|誰[？?]|だれ[？?]|人(は|って|を|いた)|子(は|って|を|いた)|いる[？?]|いますか|いたよね|いたっけ/.test(parsed.raw) && !/作って|して(ほしい|ください|欲しい)|しよう|したい|行くなら|教えてほしい/.test(parsed.raw)) {
    const byText = answerMembersByText(parsed.raw, { today });
    if (byText) return result(byText.status, byText.intent, byText);
  }
  if (!parsed.entities.length) {
    const typo = typoCandidates(parsed);
    if (typo) return typo;
  }
  if (has("feature")) {
    const feature = answerFeature(parsed);
    if (feature) return feature;
  }
  return unknownResult(parsed);
}

// ===== 会話の続き（2026-12-02新設・R14 本人の依頼。仕組みの説明は js/qaConversation.js） =====

// 話題ごとに「引き継いでよい聞き方」（これが無い質問は引き継がない。「今日の天気は？」を前のメンバーの話にしない）
const SUBJECT_INTENTS = {
  [QA_SUBJECT_KIND.MEMBER]: ["birthday", "age", "height", "birthplace", "bloodType", "color", "center", "joinDate", "joinReason", "preDebut", "tv", "radio", "cm", "stage", "voice", "drama", "activities", "nowWork", "youtube", "leader", "regular"],
  [QA_SUBJECT_KIND.SONG]: ["center", "releaseDate", "workNumberQuestion", "tracks", "musicTv", "whichCd", "bonus", "lyricist"],
  [QA_SUBJECT_KIND.WORK]: ["center", "releaseDate", "workNumberQuestion", "tracks", "whichCd", "bonus"],
};
const MEMBER_FOLLOW_WORDS = /どんな人|どういう人|どんな子|どういう子|プロフィール|最近何|今何|卒業|卒コン|加入|辞め|抜けた|脱退|何歳|年齢|誕生日|身長|血液型|出身|メンカラ|メンバーカラー|センター|同い年|星座|何座|なに座/;
const SONG_FOLLOW_WORDS = /(次|つぎ|前|まえ)の?(シングル|作品)/;
const FOLLOW_LEAD = /^(じゃあ|じゃ|では|なら|それなら|あと|ちなみに|それって|それは|その|彼女)/;
const PLACE_SUFFIX = /(ドーム|アリーナ|ホール|スタジアム|競技場)$/;
const EVENT_DETAIL_WORDS = /会場|どこで|どこでやる|場所|何時|時間|開演|開場|始まる|はじまる|曜日|何曜/;
// 絞り込みできる答えの型と言葉
const REFINE_INTENTS = new Set(["youtube", "memberTv", "songsCenteredBy", "livesInYear", "calendar", "memberCommercials", "memberRadio", "memberstage", "membervoice", "worksInYear", "liveVideos"]);
const REFINE_WORDS = /一番新しい|いちばん新しい|最新|新しいの|一番古い|いちばん古い|古いの|最初の|新しい順|古い順|何本|何件|何回|全部/;

function hasSubjectIntent(kind, parsed) {
  if ((SUBJECT_INTENTS[kind] ?? []).some((key) => parsed.has(key))) return true;
  if (kind === QA_SUBJECT_KIND.MEMBER) return MEMBER_FOLLOW_WORDS.test(parsed.raw) || PROFILE_FIELDS.some((entry) => entry.pattern.test(parsed.raw.normalize("NFKC")));
  if (kind === QA_SUBJECT_KIND.SONG || kind === QA_SUBJECT_KIND.WORK) return SONG_FOLLOW_WORDS.test(parsed.raw.normalize("NFKC"));
  return false;
}

// 名前だけの質問か（「じゃあ佐々木舞香は？」「FNSは？」）。名前の後ろに「は」「って」などが付いているときだけ（「野口衣織」だけなら、ふつうの質問）
function isBareNameQuestion(parsed, bare) {
  const raw = parsed.raw.normalize("NFKC").trim();
  if (!bare || bare === raw.replace(/[？?！!。]+$/, "")) return false;
  let rest = normalizeQuestion(bare);
  parsed.entities.forEach((entity) => (rest = rest.split(entity.term).join("")));
  const alias = findEventAlias(normalizeQuestion(bare));
  if (alias) alias.askNorm.forEach((word) => (rest = rest.split(word).join("")));
  return rest.length === 0;
}

// 【R18】一覧で答えた答えを、質問の中の残りの条件で仕上げる
//  1. 曲の一覧：曲の条件（表題曲・カップリング・何枚目のシングル・ソロ曲など）のうち、一覧の曲がまだ満たしていない条件で絞る
//  2. 日付のある一覧：「初めて」「最初」「一番古い」→ いちばん古いもの、「一番新しい」「最新」「一番最近」→ いちばん新しいものを選ぶ
//  一覧が1件以下・聞いていない・答え方が自分で選んだときは何もしない（null）。絞った結果が0件なら「当てはまるものは無い」と答える
const FIRST_WORDS = /(初めて|はじめて|最初)(に)?(の)?(センター|表題曲|シングル|曲|出た|出演|務めた|担当|やった|した|発売|リリース|公開|のCM|CM)|(初めて|はじめて|最初に).{0,12}(とった|取った|なった|獲得|達成|入った)|一番(古い|早い|最初)|いちばん(古い|早い|最初)/;
const LATEST_WORDS = /一番新しい|いちばん新しい|最新の|一番最近|いちばん最近|直近の|最後に(出た|発売|リリース|公開)/;
function refineListAnswer(parsed, answer, today) {
  const set = answer?.resultSet;
  if (answer?.status !== QA_STATUS.ANSWER || !set?.items?.length || set.items.length < 2 || answer.pickedItem || answer.listFinal || /^result/.test(answer.intent ?? "")) return null;
  const raw = parsed.raw.normalize("NFKC");
  let items = set.items;
  const applied = [];
  if (set.type === "song") {
    const { constraints, unclassified } = extractSongConstraints(raw, today, parsed.entities ?? [], { withWork: true });
    const songOf = (item) => SONG_BY_ID.get(item.songId ?? item.id);
    // 人の条件を読み切れなかったとき（「〜が初めて表題曲のセンターをした」）は、人以外の条件（種類・CD・発売の時期）だけを当てる
    // CD の条件（「1stアルバムの」）は、答え方がもう使っている（収録曲の一覧などは、ほかの CD が最初の曲も含む）ので当てない
    // 年は「2023年に発売」「以降」と聞いたときだけ発売の条件にする（「2023年の武道館」の年はライブを決める年）
    const releaseAsked = /((?:19|20)\d{2})年(に)?(出た|発売|リリース)|年(以降|以前|より前|より後)|今年(出た|発売)|去年(出た|発売)/.test(raw) || !/ライブ|公演|コンサート|武道館|アリーナ|スタジアム|ドーム|ツアー|フェス|歌われ|歌った/.test(raw);
    const usable = (unclassified ? constraints.filter((constraint) => !/^(center|singer)/.test(constraint.key)) : constraints).filter((constraint) => constraint.key !== "work" && (releaseAsked || !["release", "releaseRelative"].includes(constraint.key)));
    const pending = usable.filter((constraint) => items.some((item) => songOf(item) && !constraint.test(songOf(item))));
    if (pending.length) {
      items = items.filter((item) => songOf(item) && pending.every((constraint) => constraint.test(songOf(item))));
      applied.push(...pending.map((constraint) => constraint.label));
    }
  }
  // 【R18】日付のある一覧：「2025年と2026年の作品」「これから放送予定のものは除く」
  // 人の一覧の日付は誕生日なので、年では絞らない。答えの一覧の名前に年がもう入っていれば（答え方が年を使った）、絞らない
  if (set.type !== "member" && items.every((item) => item.date)) {
    const years = [...new Set([...raw.matchAll(/((?:19|20)\d{2})年/g)].map((m) => m[1]))].filter((year) => !String(set.label ?? "").includes(year));
    const yearAsked = years.length && !/年(以降|以前|より前|より後|から|まで)/.test(raw);
    if (yearAsked && items.some((item) => !years.includes(String(item.date).slice(0, 4)))) {
      items = items.filter((item) => years.includes(String(item.date).slice(0, 4)));
      applied.push(`${years.join("年・")}年`);
    }
    if (/(これから|今後|予定|まだ).{0,12}(除|以外|抜)/.test(raw) && items.some((item) => String(item.date) > today)) {
      items = items.filter((item) => String(item.date) <= today);
      applied.push("これからのものを除く");
    }
  }
  const which = /初披露|初めて(歌|披露|やっ)|はじめて(歌|披露|やっ)/.test(raw) ? null : FIRST_WORDS.test(raw) ? "oldest" : LATEST_WORDS.test(raw) ? "newest" : null;
  const dated = items.every((item) => item.date);
  if (!applied.length && !(which && dated)) return null;
  const label = set.label ?? "答えの一覧";
  if (!items.length) return notFound("resultFilter", `「${label}」の中に、「${applied.join("・")}」に当てはまるものはありません。`, { reason: "noData", contextNote: `「${label}」を、${applied.join("・")}で絞りました。`, checks: applied.map((entry) => `条件：${entry}`) });
  const working = makeResultSet(set.type, applied.length ? `${label}（${applied.join("・")}）` : label, items, set.order);
  const op = { ref: true, sort: null, pick: which && dated ? { which } : null, count: false, terms: [], shown: {}, memberIds: [], year: null, month: null, centerCount: null, dateCompare: null, raw: parsed.raw };
  const refined = answerResultOp(op, working, today);
  if (!refined || refined.status !== QA_STATUS.ANSWER) return null;
  const how = [...applied, which && dated ? (which === "oldest" ? "いちばん古いもの（最初）" : "いちばん新しいもの") : null].filter(Boolean).join("・");
  // 一覧の仕上げは、前の答えではなく、この質問の答えの一覧を絞ったもの（「前の答えの一覧」と書かない）
  refined.text = String(refined.text ?? "").replace(/^前の答えの一覧/, "答えの一覧");
  return { ...refined, guarded: false, handled: [...new Set([...(answer.handled ?? []), ...(refined.handled ?? [])])], contextNote: `「${label}」（${set.items.length}件）を、${how}で選びました。`, checks: [...(answer.checks ?? []), ...applied.map((entry) => `条件：${entry}`)], evidence: answer.evidence ?? refined.evidence };
}

// 【R18】答えが指している日付（予定・公演の日・本文にただ1つ書いた日付）。「その日の〜」「その日から何日」に使う
function answerDateOf(answer) {
  if (answer?.status !== QA_STATUS.ANSWER) return null;
  if (answer.subjectDate) return answer.subjectDate;
  if (answer.subjectPerfId) return SETLIST_PERFORMANCES.find((perf) => perf.id === answer.subjectPerfId)?.date ?? null;
  const dates = [...new Set([...String(answer.text ?? "").matchAll(/((?:19|20)\d{2})年(\d{1,2})月(\d{1,2})日/g)].map((m) => `${m[1]}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`))];
  return dates.length === 1 ? dates[0] : null;
}

// 【R18】曲の一覧への絞り込み：曲の条件（qaSongFilter と同じ読み方）を、一覧の曲の記録に当てる
// 読めた条件の言葉は文字の検索に使わない。条件で説明できないメンバーの名前があれば、構造の条件は使わない（今までどおり）
function songListConstraints(parsed, resultSet, op) {
  if (resultSet?.type !== "song" || !op.ref) return {};
  // 【R18】「その中で9周年コンサートで歌われた曲は？」：そのライブの曲順の記録にある曲
  if (/(ライブ|公演|コンサート|周年|ツアー|フェス|武道館|アリーナ|スタジアム|ドーム)/.test(parsed.raw) && /(歌われ|歌った|披露|やった)/.test(parsed.raw)) {
    const { shows } = matchLiveShows(parsed.raw, { year: parsed.year ?? null });
    if (shows.length === 1) {
      const sung = new Set(shows[0].perfs.flatMap((perf) => perf.items.filter((item) => item.order > 0 && item.songId).map((item) => item.songId)));
      return { songConstraints: [{ key: "sungAt", label: `${shows[0].title}で歌った`, test: (song) => sung.has(song.id) }], memberIds: [], terms: [] };
    }
  }
  const { constraints, unclassified } = extractSongConstraints(parsed.raw, todayForActivities, parsed.entities ?? [], { withWork: true });
  if (!constraints.length || unclassified) return {};
  const explained = /(1人|ひとり|一人|2人|ふたり|二人)で|単独|ソロ(曲|の曲)?|(Wセンター|ダブルセンター|単独センター|センター)|表題曲|カップリング(曲)?|ユニット曲|全員曲|\d+(st|nd|rd|th)(シングル|アルバム)|\d+枚目(の)?(シングル|アルバム)|(19|20)\d{2}年(以前|以降|より前|より後|まで|から)?(に)?(出た|発売|リリース)?|曲|歌唱|歌って(いる|る)?|入って(いる|る)?|参加/g;
  // 【R26】人の名前の書き方（愛称「いおり」・下の名前）も、残りの言葉にしない
  const memberNames = [...parsed.memberIds.map(nameOf), ...(parsed.entities ?? []).filter((entity) => entity.kind === "member").map((entity) => entity.term)].filter(Boolean);
  // 条件で説明できなかった言葉（残りの言葉）だけを、今までどおり文字で探す
  const residual = filterResidual(parsed.raw.normalize("NFKC").replace(explained, " "), memberNames);
  // 【R26】言葉のかたまりが、条件で説明できた言葉の切れ端を含む（「しんぐるの表題」）ときは使わない（残りの言葉にそのまま入っている言葉だけ）
  const terms = (op.terms ?? []).filter((term) => residual.some((word) => word.includes(term)));
  return { songConstraints: constraints, memberIds: [], terms };
}
function filterResidual(text, memberNames) {
  let rest = text;
  memberNames.forEach((name) => (rest = rest.split(name).join(" ")));
  // 【R26】前の一覧の数を指す言い方（「15曲の中から」）と、一覧の操作の言葉（ピックアップ・抜き出す・なってる・務めてる）・聞く言葉（どっち）は残りの言葉にしない
  rest = rest.replace(/(その)?([0-9]+|[二三四五六七八九十])(曲|人|件|つ|作)(の中|のうち)(から|で)?/g, " ").replace(/ピックアップ(して)?|抜き出(して|す)?|取り出(して|す)?|選び出(して|す)?|(に)?なって(い)?る(やつ|もの|の)?|務めて(い)?る|務めた|一緒に|いっしょに|どっち|どちら|入ってから|やつ|もの/g, " ");
  return normalizeTerm(rest.replace(/その中で|その中の|その中|そのうち|この中|中から|中で|の中|は[？?]?$|って[？?]?$|[？?。、,]|教えて|どれ|何|ある|じゃない|ではない|でない|ない|ですか|だけにして|だけ|にして|今いる|いまいる|現役|今の|今も|在籍して(いる|る)?|在籍|卒業した|卒業|元|メンバー|とも|なの|のは|の|は|が|を|で|に/g, " ")).split(/\s+/).filter((word) => word.length >= 2);
}

// 【R20→R21】役の記録を、質問と答えに出た人・作品の名前で引き直す。人が1人に決まり、作品の名前（答えの「」『』の中・質問の中）で
//   役の記録がちょうど1つ見つかったときだけ（答えが作品を何件も並べていて、2つ以上に役があれば、どれのことか決めない）
function answerRoleFromAnswer(parsed, answer, extraTexts = []) {
  const memberIds = [...new Set([...parsed.memberIds, ...(answer.answerMemberIds ?? []), answer.answerMemberId].filter(Boolean))];
  if (memberIds.length !== 1) return null;
  const name = nameOf(memberIds[0]);
  const titles = [...[answer.text, ...(answer.details ?? [])].join(" ").matchAll(/[「『]([^」』]{2,60})[」』]/g)].map((match) => match[1]);
  const found = new Map();
  for (const title of [...new Set([...titles, parsed.raw, ...extraTexts.filter(Boolean)])]) {
    const tried = answerRoleQuestion(parseQuestion(`${name}が${title}で演じた役は？`));
    if (tried?.status === QA_STATUS.ANSWER && !found.has(tried.text)) found.set(tried.text, { tried, title });
  }
  if (found.size !== 1) return null;
  const [{ tried, title }] = [...found.values()];
  return { ...tried, guarded: true, contextNote: `${name}と「${title.slice(0, 30)}」で、役の記録を引きました。` };
}

// 【R20→R21】質問に書かれた名前（曲・作品・メンバーの名前の言葉）。求める答えの種類を読むときに除く（曲名の中の「いつ」「誰」を聞く言葉と読まない）
function entityNamesOf(parsed) {
  return [...parsed.entities.map((entity) => entity.term), ...parsed.songIds.map((id) => SONG_BY_ID.get(id)?.title)].filter(Boolean);
}

// 【R21】「もう1人」「もう片方」の言葉（会話の人を調べる前に、言葉があるかだけを見る）
const OTHER_ONE_WORDS = /もう(1|一|ひと)(人|り)|もう片方|もう一方|もう片割れ|相方|相棒|ペアの(相手|もう)/;

// 【R21】集合の質問：ふつうの答えでは足りないか（答えが無い・和の片方の値が答えに無い・除くはずの人が答えに入っている）
function setOpNeeded(setOp, answer) {
  if (answer?.status !== QA_STATUS.ANSWER) return true;
  const text = `${answer.text ?? ""} ${(answer.details ?? []).join(" ")} ${answer.contextNote ?? ""}`;
  if (setOp.op === "or") return setOp.values.some((value) => !text.includes(value));
  // 【R22】曲を除く：答えの一覧にその曲が入っている（または一覧が無い）ときだけ
  if (setOp.op === "except" && setOp.exceptType === "song") {
    const ids = (answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id);
    return !ids.length || ids.includes(setOp.exceptId);
  }
  if (setOp.op === "except") {
    // 答えが「〜以外」を読めていれば（本文で「髙松瞳以外」「髙松瞳がセンターに入っていない」と書いている）、ふつうの答えのまま
    const name = nameOf(setOp.exceptId);
    const rest = String(answer.text ?? "").split(new RegExp(`${name}(以外|を除|じゃない|では?ない|が(センター)?に入っていない)`)).join(" ");
    return (answer.answerMemberIds ?? [answer.answerMemberId]).includes(setOp.exceptId) || rest.includes(name);
  }
  // 【R22】積（「2人そろってセンター」「両方に参加」）を、2つの比べ（どちらが多い・先）で答えていたら、分けて答え直す
  if (setOp.op === "and") return /Compare$|^compareTwo$/.test(answer.intent ?? "");
  return false;
}

// 【R21】集合の質問の道具（1つずつの質問は、会話の写しで答える）
function setOpTools(conversation, today, memberIds, songIds = []) {
  const turns = conversation?.dialog?.turns ?? [];
  return {
    ask: (text) => answerQuestionCore(text, { today, conversation: cloneConversation(conversation), noSetOp: true, noReplyTail: true }),
    // 今の質問の人は、読んである結果を使う（もう一度読まない）
    memberIdsIn: () => memberIds,
    // 【R22】今の質問の曲と、質問の中のその曲の書き方（曲名・読み・略称。長いものから）
    songIdsIn: () => [...new Set(songIds)],
    songSurfaceOf: (raw, id) => {
      const song = SONG_BY_ID.get(id);
      if (!song) return null;
      const text = String(raw ?? "").normalize("NFKC");
      return songTerms(song).map((word) => String(word).normalize("NFKC")).filter((word) => word.length >= 2).sort((a, b) => b.length - a.length).find((word) => text.includes(word)) ?? null;
    },
    nameOf,
    songTitle: (id) => SONG_BY_ID.get(id)?.title ?? String(id),
    // 質問の中の、その人の書き方（名前・名前だけ・愛称など。長いものから）
    surfaceOf: (raw, id) => {
      const member = MEMBER_BY_ID.get(id);
      if (!member) return null;
      const words = memberTerms(member).filter((word) => word.length >= 2 || /ちゃん|さん/.test(word)).sort((a, b) => b.length - a.length);
      return words.find((word) => raw.includes(word)) ?? null;
    },
    // 【R23】「どちらにも入っていない」の全体（人：卒業した人を入れるか）
    universe: (scope, type) => (type === "member" ? MEMBERS.filter((member) => scope === "members" || member.status === MEMBER_STATUS.ACTIVE).map((member) => ({ id: member.id, label: member.name })) : null),
    lastMembers: () => {
      const turn = turns.find((entry) => entry.status === QA_STATUS.ANSWER);
      return turn?.frame?.byKind?.members ?? [];
    },
  };
}

// 【R21】会話の状態で指す言い方を置きかえるときの道具（名前の引き方・人の名前の入れかえ）
function dialogFrameTools() {
  const workTitleOf = (id) => CD_BONUS_WORKS.find((work) => work.workId === id)?.title ?? null;
  return {
    parseQuestion,
    today: todayForActivities,
    readCompareAttribute,
    compareTwo,
    workOfSong: (id) => SONG_BY_ID.get(id)?.workId ?? null,
    validId: (kind, id) => (kind === "member" ? MEMBER_BY_ID.has(id) : kind === "song" ? SONG_BY_ID.has(id) : WORK_BY_ID.has(id)),
    label: (kind, id) => (kind === "member" ? nameOf(id) : kind === "song" ? `「${SONG_BY_ID.get(id)?.title ?? id}」` : `「${workTitleOf(id) ?? id}」`),
    nameOf: (kind, id) => (kind === "members" ? nameOf(id) : kind === "songs" ? SONG_BY_ID.get(id)?.title ?? null : kind === "works" ? workTitleOf(id) : null),
    performanceTitle: (id) => {
      const perf = SETLIST_PERFORMANCES.find((entry) => entry.id === id);
      return perf ? `${perf.title} ${perf.dayLabel ?? ""}`.trim() : null;
    },
    otherEntityCount: (text) => parseQuestion(text).entities.filter((entity) => entity.kind !== "member").length,
    // 前の質問の人の書き方（名前・名字と名前・名前だけ・読み）を、新しい人の名前に入れかえる（見つからなければ null）
    replaceMember: (question, oldId, newId) => {
      const parts = QA_MEMBER_NAME_PARTS[oldId] ?? {};
      const words = [nameOf(oldId), `${parts.family ?? ""}${parts.given ?? ""}`, parts.given, parts.givenReading].filter((word) => word && word.length >= 2).sort((a, b) => b.length - a.length);
      const word = words.find((entry) => question.includes(entry));
      return word ? question.replace(word, nameOf(newId)) : null;
    },
  };
}

// 【R21】前の答えの対象で書きかえたときに使わない答え（登録の文を文字で探しただけ・人や曲の紹介・新着・予定の一覧）
const WEAK_CARRY_INTENTS = new Set(["memberRecordSearch", "memberTextSearch", "memberProfile", "songSummary", "memberReference", "recentCommercials", "news", "calendar", "eventByName", "groupInfo", "memberIntro"]);

// 【R21】前の答えの対象で書きかえるときの道具
function subjectCarryTools() {
  return {
    jpDate: (iso) => formatQaDate(iso),
    nameOf: (kind, id) => (kind === "members" ? nameOf(id) : kind === "songs" ? SONG_BY_ID.get(id)?.title ?? null : kind === "works" ? CD_BONUS_WORKS.find((work) => work.workId === id)?.title ?? null : null),
    workTitleOfSong: (id) => CD_BONUS_WORKS.find((work) => work.workId === SONG_BY_ID.get(id)?.workId)?.title ?? null,
    liveTitle: (id) => liveShowByKey(id)?.title ?? null,
    hasEntity: (text) => parseQuestion(text).entities.length > 0,
    entitiesOf: (text) => {
      const parsedText = parseQuestion(text);
      return { songs: parsedText.songIds, members: parsedText.memberIds, works: parsedText.workIds ?? [] };
    },
  };
}

// 【R21】値を取るための質問に使う、会話の写し（本物の会話の状態は変えない）。写せなければ会話なしで聞く
function cloneConversation(conversation) {
  if (!conversation) return null;
  try {
    return structuredClone(conversation);
  } catch {
    return null;
  }
}

// 【R21】演算の型：ふつうの答えが、聞かれた値をもう出しているか（出していれば計算し直さない）
function arithAlreadyAnswered(frame, answer) {
  if (answer?.status !== QA_STATUS.ANSWER) return false;
  const text = String(answer.text ?? "");
  if (frame.op === "weekday") return /曜/.test(text);
  if (frame.op === "daysSince" || frame.op === "daysUntil" || frame.op === "daysBetween") return /\d+日(たち|経|です|が経|間|後|前|空)|あと\d+日|\d+日目/.test(text.replace(/\d{4}年\d{1,2}月\d{1,2}日|\d{1,2}月\d{1,2}日/g, ""));
  if (frame.op === "ageAt") return /\d+歳/.test(text) && !/今\d+歳|時点で\d+歳/.test(text);
  if (frame.op === "diff") return /差|多い|少ない|早い|遅い|高い|低い/.test(text) && /\d/.test(text);
  return false;
}

// 【R21】演算の型の道具：値を取るためのふつうの質問（会話は写しを使い、本物の会話の状態は変えない）・前の答えの日付と人
function arithTools(conversation, today) {
  const turns = conversation?.dialog?.turns ?? [];
  const scratch = () => (cloneConversation(conversation));
  return {
    today,
    ask: (text) => answerQuestionCore(text, { today, conversation: scratch(), noArith: true, noReplyTail: true }),
    songTitle: (songId) => SONG_BY_ID.get(songId)?.title ?? null,
    // 「その日」：すぐ前の答えの日付だけ（すぐ前の答えに日付が無ければ、もっと前の日付は使わない）
    lastDate: () => (turns[0]?.status === QA_STATUS.ANSWER ? turns[0].answerDate ?? null : null),
    lastMembers: () => {
      const turn = turns.find((entry) => entry.status === QA_STATUS.ANSWER);
      const ids = turn?.frame?.byKind?.members ?? [];
      // 【R21】答えが1人で、話の中の人（「ほかに」で除いた人）がいれば、合わせて（「その2人」）
      if (ids.length === 1 && (turn?.frame?.context?.members ?? []).length) return [...turn.frame.context.members, ...ids];
      return ids.length ? ids : (conversation?.lastAnswerMemberIds?.length ? conversation.lastAnswerMemberIds : [conversation?.lastAnswerMemberId].filter(Boolean));
    },
    membersIn: (text) => (text ? parseQuestion(text).memberIds : []),
    // 前の答えの一覧がちょうど2つのとき、その名前（CD は題名、曲は題名、人は名前）
    lastPair: () => {
      const items = conversation?.lastResultSet?.items ?? [];
      if (items.length !== 2) return null;
      return items.map((item) => (conversation.lastResultSet.type === "member" ? nameOf(item.id) : conversation.lastResultSet.type === "work" ? SINGLES.find((work) => work.workId === item.id)?.title ?? item.label : item.label));
    },
    // 「21st」「21枚目」「21stシングル」→ そのシングルの題名（「21stシングルの初週売上は？」が番号の質問として読まれないように）
    workTitle: (text) => {
      const match = /^(\d{1,2})(st|nd|rd|th|枚目)(シングル)?$/i.exec(String(text ?? "").normalize("NFKC").trim());
      return match ? SINGLES.find((work) => work.number === Number(match[1]))?.title ?? null : null;
    },
    memberOf: (id) => MEMBER_BY_ID.get(id) ?? null,
  };
}

// 【R21】確かめた候補への返事を読むときの道具（名前の正規化と、公演の略称の言いかえ「ロッキン」→「ROCK IN JAPAN」）
function clarifyReplyOptions() {
  return { today: todayForActivities, parseQuestion, pickMemberByWord, memberNameOf: nameOf, normalizeLabel: (text) => expandLiveShortNames(normalizeTerm(String(text ?? ""))), songOf: (id) => SONG_BY_ID.get(id) ?? null };
}

function resolveFollowUp(parsed, conversation) {
  if (!conversation) return null;
  // 【R18】確かめた候補への返事（名前・「2番目」・「2日目」・「去年の方」・「両方」・「違う、もう1つの方」）：元の質問をもう一度答える
  const reply = resolveClarifyReply(parsed.raw, conversation, clarifyReplyOptions());
  if (reply) return { kind: "clarifyReply", reply };
  // 【v445 qa】選んだ公演のあとの「映像の発売日」「Blu-rayは出る？」「お客さんは何人入った？」：その公演（ライブ）の名前を付けて聞き直す
  //   この続きで答えたあとは公演の選択が外れるので、ライブの名前を2ターンだけ覚えておく（「映像の発売日」→「お客さんは何人？」）
  {
    const turnNow = conversation.dialog?.turnCount ?? 0;
    const carried = conversation.lastPerfId ? setlistPerformanceTitle(conversation.lastPerfId) : conversation.carryLive && turnNow - conversation.carryLive.at <= 2 ? conversation.carryLive.title : null;
    if (carried && !parsed.memberIds.length && !parsed.songIds.length && !parsed.workIds.length && parsed.loose.length <= 16 && !matchLiveShows(parsed.raw.normalize("NFKC"), {}).shows.length && /映像|Blu-?ray|ブルーレイ|DVD|円盤|動員|お客さん|観客|何人(くらい)?入/i.test(parsed.raw)) {
      conversation.carryLive = { title: carried, at: turnNow };
      return { kind: "rewrite", texts: [`${carried}の${stripFollowUpLead(parsed.raw)}`], note: `前の質問の公演（${carried}）について答えています。` };
    }
  }

  // 【R18】確かめた候補の場所で、その公演の正式な名前を聞く（「名古屋の公演の正式な名前は？」）：候補の名前を答える
  const clarifyPool = conversation.dialog?.clarify?.candidates ?? [];
  if (clarifyPool.length && /正式(な)?(名前|名称)|公演名|タイトル/.test(parsed.raw)) {
    const placeKey = (value) => normalizeTerm(String(value ?? ""));
    const words = parsed.raw.normalize("NFKC").split(/[のはってで、。？?\s]+/).filter((word) => word.length >= 2);
    const hits = clarifyPool.filter((candidate) => candidate.attrs?.place && words.some((word) => placeKey(candidate.attrs.place).includes(placeKey(word))));
    if (hits.length === 1) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "liveTitle", { text: `${hits[0].attrs.place.split(" ")[0]}の公演の正式な名前は「${hits[0].label}」です。`, contextNote: "さっき確かめた候補の中から、場所で選びました。", refs: [] }) };
  }
  // 【R18】「さっきの名古屋の公演まではあと何日？」：前に確かめた候補を場所で指す言い方を、その会場の名前に置きかえる
  const placeRef = clarifyPool.length ? /(さっきの|前の)?([^\s、。のをはが]{2,6})の(公演|ライブ|コンサート)/.exec(parsed.raw.normalize("NFKC")) : null;
  if (placeRef && !parsed.entities.length) {
    const hits = clarifyPool.filter((candidate) => candidate.attrs?.place && normalizeTerm(candidate.attrs.place).includes(normalizeTerm(placeRef[2])));
    if (hits.length === 1) {
      const venue = String(hits[0].attrs.place).split(" ")[0];
      return { kind: "rewrite", texts: [parsed.raw.normalize("NFKC").replace(placeRef[0], venue)], note: `さっき確かめた候補の「${hits[0].label}」（${venue}）について答えています。` };
    }
  }
  // 【R18】前の答えの人たちを並べる（「その3人を年上の順に並べて」）・並べた一覧の端の2人を比べる（「一番上と一番下は何歳差？」）
  {
    const sortRaw = parsed.raw.normalize("NFKC");
    const lastAnswered = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER) ?? null;
    const prevMembers = conversation.lastResultSet?.type === "member" && conversation.lastResultSet.items.length >= 2 ? conversation.lastResultSet.items.map((item) => item.id) : (lastAnswered?.frame?.byKind?.members ?? []);
    const order = /(年上|年齢の高い|年齢が高い|年長)(の)?順/.test(sortRaw) ? "older" : /(年下|若い|年齢の低い|年齢が低い)(の)?順/.test(sortRaw) ? "younger" : /(背の高い|背が高い|身長の高い|身長が高い|高い)(の)?順/.test(sortRaw) ? "taller" : /(背の低い|背が低い|身長の低い|身長が低い|低い)(の)?順/.test(sortRaw) ? "shorter" : null;
    if (order && prevMembers.length >= 2 && !parsed.memberIds.length && /並べ|順に|順で|順番/.test(sortRaw) && !/今のメンバー|全員|メンバーを/.test(sortRaw)) {
      const byHeight = order === "taller" || order === "shorter";
      const list = prevMembers.map((id) => MEMBER_BY_ID.get(id)).filter((member) => member && (byHeight ? Number.isFinite(member.heightCm) : /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "")));
      if (list.length >= 2) {
        list.sort((a, b) => (order === "older" ? a.birthday.localeCompare(b.birthday) : order === "younger" ? b.birthday.localeCompare(a.birthday) : order === "taller" ? b.heightCm - a.heightCm : a.heightCm - b.heightCm));
        const label = { older: "年上の順", younger: "年下の順", taller: "背の高い順", shorter: "背の低い順" }[order];
        const show = (member) => (byHeight ? `${member.heightCm}cm` : `${formatQaDate(member.birthday)}生まれ・${computeAge(member.birthday, todayForActivities)}歳`);
        return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "memberOrderSubset", { text: `${label}に並べると、${list.map((member) => member.name).join("→")}です。`, details: list.map((member, index) => `${index + 1}. ${member.name}（${show(member)}）`), answerMemberIds: list.map((member) => member.id), resultSet: makeResultSet("member", `前の答えの${list.length}人（${label}）`, list.map((member) => ({ id: member.id, type: "member", label: member.name, search: normalizeTerm(member.name) })), "given"), contextNote: `前の答えの${list.map((member) => member.name).join("・")}を並べました。` }) };
      }
    }
    // 並べた一覧（順番のある人の一覧）の「一番上と一番下」「最初と最後」
    const ends = /(一番上|いちばん上|最初|先頭|1番目)(の人)?と(一番下|いちばん下|最後|最後尾)(の人)?/.exec(sortRaw);
    if (ends && conversation.lastResultSet?.type === "member" && conversation.lastResultSet.order === "given" && conversation.lastResultSet.items.length >= 2) {
      const items = conversation.lastResultSet.items;
      const first = nameOf(items[0].id);
      const last = nameOf(items.at(-1).id);
      if (first && last) return { kind: "rewrite", texts: [sortRaw.replace(ends[0], `${first}と${last}`)], note: `前の答えの並び（${conversation.lastResultSet.label}）の${ends[1]}（${first}）と${ends[3]}（${last}）について答えています。` };
    }
  }
  // 【v445】「（曲の一覧）その中で1人で歌う曲を担当しているメンバーは？」：一覧の曲を歌唱メンバーの人数で絞り、その人たちを答える
  if (conversation.lastResultSet?.type === "song" && /その中|そのうち|この中|このうち/.test(parsed.raw) && /(誰|だれ|メンバー(は|を|って|の名前))/.test(parsed.raw) && !/だけに|絞|今いる|現役|卒業|元メンバー|持って|何曲|いくつ/.test(parsed.raw) && !parsed.memberIds.length) {
    const sizeMatch = /(1人|ひとり|一人|ソロ)(で歌う|の曲|曲)|ソロ曲/.exec(parsed.raw) ? 1 : /(2人|ふたり|二人)(で歌う|の曲|組)/.test(parsed.raw) ? 2 : /(3人|三人)(で歌う|の曲|組)/.test(parsed.raw) ? 3 : null;
    if (sizeMatch) {
      const set = conversation.lastResultSet;
      const songs = set.items.map((entry) => SONG_BY_ID.get(entry.id)).filter((song) => song && (song.members ?? []).length === sizeMatch);
      const names = [...new Set(songs.flatMap((song) => song.members))];
      const members = names.map((name) => MEMBERS.find((member) => member.name === name)).filter(Boolean);
      const what = sizeMatch === 1 ? "1人で歌う曲" : `${sizeMatch}人で歌う曲`;
      if (!songs.length || !members.length) return { kind: "answerText", answer: notFound("resultFilter", `前の答えの一覧（${set.label}）には、${what}はありません。`, { reason: "noData" }) };
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "resultFilter", {
        text: `前の答えの一覧（${set.label}）のうち${what}は${songs.map((song) => `「${song.title}」（${song.members.join("・")}）`).join("・")}で、歌っているのは${members.map((member) => member.name).join("・")}です。`,
        resultSet: makeResultSet("member", `${set.label}の${what}を歌うメンバー`, memberItems(members), "given"),
        contextNote: `前の答えの一覧（${set.label}）の曲を、歌唱メンバーの人数で絞りました。`,
      }) };
    }
  }
  // 【R18】「（CD の一覧）その中でセンターが大谷映美里の曲は？」：一覧の作品の表題曲（配信限定はその曲）で、センターにその人がいる曲
  if (conversation.lastResultSet?.type === "work" && parsed.memberIds.length === 1 && /センター/.test(parsed.raw) && /その中|そのうち|この中/.test(parsed.raw)) {
    const workIds = conversation.lastResultSet.items.map((entry) => entry.id);
    const name = nameOf(parsed.memberIds[0]);
    const songs = SONGS.filter((song) => workIds.includes(song.workId) && (song.category === CATEGORY.TITLE_TRACK || String(song.workId).startsWith("digital-")) && (song.center ?? []).includes(name));
    const set = conversation.lastResultSet;
    return { kind: "answerText", answer: songs.length ? result(QA_STATUS.ANSWER, "resultFilter", { text: `前の答えの一覧（${set.label}）の中で、${name}がセンターの曲は${songs.map((song) => `「${song.title}」`).join("・")}です。`, answerSongId: songs.length === 1 ? songs[0].id : null, resultSet: songs.length > 1 ? makeResultSet("song", `${set.label}の中で${name}がセンターの曲`, songItems(songs), "asc") : null, contextNote: `前の答えの一覧（${set.label}）の表題曲で見ました。` }) : notFound("resultFilter", `前の答えの一覧（${set.label}）には、${name}がセンターの曲はありません。`, { reason: "noData" }) };
  }
  // 【R18】「その表題曲のセンターは？」：前の答えが CD の一覧なら、その CD の表題曲の一覧として扱う
  // 「その中で〜」は表題曲の一覧への操作に、それ以外は表題曲ごとに同じことを聞いてまとめる（1曲ずつの答えは、それぞれの点検を通っている）
  const titleOfWorks = /(その|それらの|それぞれの|この)(シングル|CD|作品)?(の)?表題曲/.exec(parsed.raw.normalize("NFKC"));
  if (titleOfWorks && conversation.lastResultSet?.type === "work" && conversation.lastResultSet.items.length >= 2) {
    const workIds = conversation.lastResultSet.items.map((entry) => entry.id);
    const titles = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK && workIds.includes(song.workId)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)) || a.title.localeCompare(b.title));
    if (titles.length >= 2) {
      const songSet = makeResultSet("song", `${conversation.lastResultSet.label}の表題曲`, songItems(titles), "asc");
      const rawText = parsed.raw.normalize("NFKC");
      const rest = rawText.replace(titleOfWorks[0], "その曲");
      if (/(の)?(中で|うち|中から)/.test(rawText.slice(titleOfWorks.index + titleOfWorks[0].length, titleOfWorks.index + titleOfWorks[0].length + 5))) {
        conversation.lastResultSet = songSet;
      } else if (titles.length <= 6) {
        return { kind: "map", items: titles.map((song) => ({ id: song.id, type: "song", name: `「${song.title}」`, text: rest.replace("その曲", `「${song.title}」`) })), resultSet: songSet, note: `前の答えの CD（${conversation.lastResultSet.label}）の表題曲${titles.length}曲について、1曲ずつ答えています。` };
      }
    }
  }
  // 【R18】「その1つ前に歌った曲は？」「その次の曲は？」：前の答えの公演で、その曲の前後の曲
  {
    const neighborAsk = /(1つ|ひとつ|一つ|すぐ)?(前|次|後|あと)に(歌った|やった|披露した)曲|その(前|次|後)の曲|(1つ|ひとつ|一つ)(前|後|あと)の曲/.exec(parsed.raw.normalize("NFKC"));
    const perf = neighborAsk && conversation.lastPerfId ? SETLIST_PERFORMANCES.find((entry) => entry.id === conversation.lastPerfId) : null;
    const songId = conversation.lastAnswerSongId;
    if (perf && songId && !parsed.songIds.length) {
      const items = perf.items.filter((item) => item.order > 0).sort((a, b) => a.order - b.order);
      const at = items.findIndex((item) => item.songId === songId);
      const forward = /次|後|あと/.test(neighborAsk[0]);
      const target = at >= 0 ? items[at + (forward ? 1 : -1)] : null;
      const label = `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`;
      if (at >= 0) return { kind: "answerText", answer: target ? result(QA_STATUS.ANSWER, "setlistNeighbor", { text: `${label}で、「${items[at].title}」（${items[at].order}曲目）の${forward ? "次" : "1つ前"}に歌った曲は「${target.title}」（${target.order}曲目）です。`, answerSongId: target.songId ?? null, subjectPerfId: perf.id, contextNote: "前の答えの公演の曲順で答えています。" }) : notFound("setlistNeighbor", `${label}で、「${items[at].title}」の${forward ? "次" : "前"}の曲は、曲順の記録にありません（${forward ? "最後" : "最初"}の曲です）。`, { reason: "noData" }) };
    }
  }
  // 【R18】「あと何日？」だけ：前の答えが誕生日なら次の誕生日まで、これからの日付ならその日まで
  if (/^(じゃあ|では)?[、,\s]*((初日|その日|当日|1日目)(まで)?[、,\s]*)?(あと|残り)(何日|どれくらい|どのくらい)[？?]?$/.test(parsed.raw.normalize("NFKC").trim())) {
    const last = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER);
    const frameMembers = last?.frame?.byKind?.members ?? [];
    const memberIds = frameMembers.length ? frameMembers : conversation.subject?.kind === QA_SUBJECT_KIND.MEMBER ? conversation.subject.ids ?? [] : [];
    if (last && /birthday|Birthday|memberAge|ageAtDate/.test(last.intent ?? "") && memberIds.length === 1) return { kind: "rewrite", texts: [`${nameOf(memberIds[0])}の次の誕生日まであと何日？`], note: `前の答えの${nameOf(memberIds[0])}の誕生日について答えています。` };
    if (last?.answerDate && last.answerDate >= todayForActivities) {
      const days = daysBetween(todayForActivities, last.answerDate);
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "daysUntilDate", { handled: ["countdown"], text: `${formatQaDate(last.answerDate)}まで、あと${days}日です（今日は${formatQaDate(todayForActivities)}）。`, contextNote: "前の答えの日付までの日数です。" }) };
    }
  }
  // 【R18】「それはいつのライブ？」：前の答えが1つの公演を指していれば、その公演の日・名前・会場
  {
    const whenLive = /^(じゃあ|では)?[、,\s]*(それ|そっち|その時|そのとき)(は|って)?(いつ|何日|どこ|何の|どの)(の)?(ライブ|公演|コンサート|でやった|だった)?[？?]?$/.exec(parsed.raw.normalize("NFKC").trim());
    const lastFrame = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER)?.frame;
    const perfIds = lastFrame?.byKind?.performances ?? [];
    if (whenLive && perfIds.length === 1 && /ライブ|公演|コンサート|いつ|どこ/.test(parsed.raw)) {
      const perf = SETLIST_PERFORMANCES.find((entry) => entry.id === perfIds[0]);
      if (perf) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "performanceWhen", { text: `${formatQaDate(perf.date)}の${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}${perf.venue ? `（${perf.venue}）` : ""}です。`, subjectPerfId: perf.id, subjectDate: perf.date, refs: [{ type: "date", id: perf.date }], contextNote: "前の答えの公演について答えています。" }) };
    }
  }
  // 【R27】「その1998年生まれの2人は、それぞれ出身どこ？」：前の人の一覧を、「それぞれ」の前の条件で絞ってから、1人ずつ同じことを聞く
  const eachAfter = /^(.{2,30}?)[、,\s]*(それぞれ|1人ずつ|一人ずつ|各自)(の|は|って)?[、,\s]*(.{2,})$/.exec(parsed.raw.normalize("NFKC").trim());
  if (eachAfter && conversation.lastResultSet?.type === "member" && MEMBER_ATTRIBUTE_WORDS.test(eachAfter[4]) && !parsed.memberIds.length) {
    const set = conversation.lastResultSet;
    const op = detectResultOp(`その中で${eachAfter[1].replace(/^(じゃあ|では|あと)?[、,\s]*(その|この)/, "")}は？`, set, { memberIds: [], year: null, hasOtherEntity: false });
    const narrowed = op && (op.terms?.length || op.dateCompare || op.year) ? applyResultOp(set, op).items : set.items;
    // 生まれ年（「1998年生まれの」）：その年に生まれた人
    const bornYear = /((?:19|20)\d{2})年生まれ/.exec(eachAfter[1])?.[1];
    const picked = (bornYear ? set.items.filter((entry) => String(entry.date ?? "").startsWith(bornYear)) : narrowed).map((entry) => entry.id).filter((id) => nameOf(id));
    if (picked.length >= 1 && picked.length <= 6) return { kind: "map", items: picked.map((id) => ({ id, name: nameOf(id), text: `${nameOf(id)}の${eachAfter[4]}` })), note: `前の答えの一覧（${set.label}）の${picked.map(nameOf).join("・")}について、1人ずつ答えています。` };
  }
  // 【R18】「それぞれの配信日は？」：前の答えの一覧（曲・人、6件まで）の1件ずつに同じことを聞いてまとめる
  const eachAsk = /^(じゃあ|では)?[、,\s]*(それぞれ|各曲|1曲ずつ|一曲ずつ|1人ずつ|一人ずつ)(の|は|って)[、,\s]*(.{2,})$/.exec(parsed.raw.normalize("NFKC").trim());
  if (eachAsk && ["song", "member"].includes(conversation.lastResultSet?.type) && conversation.lastResultSet.items.length >= 2 && conversation.lastResultSet.items.length <= 6) {
    const set = conversation.lastResultSet;
    const items = set.items.map((entry) => (set.type === "song" ? { id: entry.songId ?? entry.id, type: "song", name: `「${SONG_BY_ID.get(entry.songId ?? entry.id)?.title ?? entry.label}」` } : { id: entry.id, type: "member", name: nameOf(entry.id) ?? entry.label })).filter((entry) => entry.name);
    return { kind: "map", items: items.map((entry) => ({ ...entry, text: `${entry.name}の${eachAsk[4]}` })), resultSet: set, note: `前の答えの一覧（${set.label}）の${items.length}件について、1件ずつ答えています。` };
  }
  // 【R27】ライブ・公演の一覧（2〜8件）の「それぞれの会場は？」「それぞれいつ？」：一覧の項目の会場・日付を並べる
  if (["live", "performance"].includes(conversation.lastResultSet?.type) && conversation.lastResultSet.items.length >= 2 && conversation.lastResultSet.items.length <= 8 && /それぞれ|各|全部の|1つずつ|ひとつずつ/.test(parsed.raw) && /会場|どこ|場所|いつ|日程|日付|何日/.test(parsed.raw) && !parsed.entities.length) {
    const set = conversation.lastResultSet;
    const asksPlace = /会場|どこ|場所/.test(parsed.raw);
    const lines = set.items.map((entry) => `${entry.label}：${asksPlace ? (entry.venue || (LIVE_EVENTS.find((event) => event.id === entry.id)?.venues ?? []).map((venue) => venue.name).join("・") || "登録されていません") : formatResultDate(entry.date) || "登録されていません"}`);
    return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "resultEach", { text: lines.join("。") + "。", details: [], contextNote: `前の答えの一覧（${set.label}）の${set.items.length}件の${asksPlace ? "会場" : "日付"}を並べています。` }) };
  }
  // 【R18】「その映像の1曲目は？」：前の答えの曲の並び（映像・収録曲の順）の N 番目
  const nthOfList = /(その|この)(映像|一覧|リスト|中|収録曲|ディスク|Blu-ray|DVD)の?((\d{1,2})曲目|最初の曲|最後の曲)/i.exec(parsed.raw.normalize("NFKC"));
  if (nthOfList && conversation.lastResultSet?.type === "song" && conversation.lastResultSet.order === "given" && conversation.lastResultSet.items.length >= 2) {
    const pickText = /最後/.test(nthOfList[3]) ? "その中で一番下" : `その中で${/最初/.test(nthOfList[3]) ? 1 : Number(nthOfList[4])}番目`;
    const rest = parsed.raw.normalize("NFKC").slice(nthOfList.index + nthOfList[0].length).replace(/^(は|って)?[？?]?$/, "");
    const op = detectResultOp(`${pickText}は？`, conversation.lastResultSet, { memberIds: [], year: null, hasOtherEntity: false });
    if (op?.pick) return { kind: "resultOp", op: { ...op, raw: `${pickText}${rest ? `の${rest}` : "は？"}` } };
  }
  // 【R27】前の答えの曲（2〜8曲）を MV の公開日で比べて選ぶ（「挙がった2曲のMV、公開日が早かったのはどっち？」「残った2曲、YouTubeにMVが出たのはどっちが先？」）
  // 「早いほうのセンターは？」のように選んだ曲について続けて聞いていれば、その曲の質問として聞き直す
  const mvCompare = readMvCompareAsk(parsed.raw);
  const mvPoolAll = mvCompare && !parsed.songIds.length ? recentSongPool(conversation) : [];
  // 「その3曲で」と数を言ったのに、前の一覧の数が違えば、指す一覧が違う（使わない）
  const statedSongs = /([0-9]+|[二三四五六七八九])曲/.exec(parsed.raw.normalize("NFKC"))?.[1];
  const mvPool = statedSongs && Number(statedSongs.replace(/[二三四五六七八九]/, (c) => "二三四五六七八九".indexOf(c) + 2)) !== mvPoolAll.length ? [] : mvPoolAll;
  if (mvCompare && mvPool.length >= 2 && mvPool.length <= 8) {
    const rows = mvPool.map((id) => ({ id, date: mvPublishedAt(id) })).filter((row) => row.date);
    if (rows.length >= 1) {
      const sorted = rows.slice().sort((a, b) => a.date.localeCompare(b.date) * (mvCompare.dir === "early" ? 1 : -1));
      const best = sorted[0];
      const tie = sorted.filter((row) => row.date === best.date);
      const song = SONG_BY_ID.get(best.id);
      const note = `前の答えの曲（${mvPool.map((id) => `「${SONG_BY_ID.get(id)?.title ?? id}」`).join("・")}）を、MV の公開日（公式 YouTube）で比べました。`;
      const missing = mvPool.filter((id) => !rows.some((row) => row.id === id));
      if (tie.length === 1 && song) {
        if (mvCompare.tail) return { kind: "rewrite", texts: [`${song.title}の${mvCompare.tail}`], note: `${note}${mvCompare.dir === "early" ? "早い" : "遅い"}ほうは「${song.title}」（${formatQaDate(best.date)}公開）です。` };
        return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "mvPublishedCompare", { text: `MV の公開が${mvCompare.dir === "early" ? "早い" : "遅い"}のは「${song.title}」です（${formatQaDate(best.date)}公開）。`, details: [`比べた曲：${mvPool.length}曲（MV の公開日が登録されている${rows.length}曲の中で${mvCompare.dir === "early" ? "一番早い" : "一番遅い"}）`], answerSongId: song.id, answerDate: best.date, refs: [{ type: "song", id: song.id }], contextNote: note, evidence: [MV_LEDGER_EVIDENCE()] }) };
      }
    }
  }
  // 【R27】前の答えの CD（シングル）の一覧を、売上・順位で比べて選ぶ（「その中で売上が一番多かったのは？」「オリコンの順位が一番高いのは？」）
  if (conversation.lastResultSet?.type === "work" && conversation.lastResultSet.items.length >= 2 && /売上|売り上げ|売れ|初週|セールス|ビルボード|Billboard|オリコン|順位|最高位/i.test(parsed.raw) && /一番|いちばん|最も|どっち|どちら|多|少|高|低|上|下/.test(parsed.raw) && !parsed.workIds.length) {
    const set = conversation.lastResultSet;
    const byRank = /順位|最高位|何位/.test(parsed.raw) && !/売上|売り上げ|売れ|セールス|枚/.test(parsed.raw);
    const fewest = byRank ? /低|下/.test(parsed.raw) : /少/.test(parsed.raw);
    const rows = set.items.map((entry) => ({ entry, row: CD_SALES_SINGLES.find((sales) => sales.workId === entry.id) })).map(({ entry, row }) => ({ entry, value: byRank ? row?.oriconPeak?.rank ?? null : row?.billboardFirstWeek?.copies ?? null })).filter((item) => Number.isFinite(item.value));
    if (rows.length >= 2) {
      const better = (a, b) => (byRank ? (fewest ? b.value - a.value : a.value - b.value) : fewest ? a.value - b.value : b.value - a.value);
      const sorted = rows.slice().sort(better);
      if (sorted[0].value !== sorted[1].value) {
        const work = WORK_BY_ID.get(sorted[0].entry.id);
        const label = byRank ? `オリコン週間の最高順位が${fewest ? "一番低い" : "一番高い"}` : `Billboard JAPAN の初週売上が${fewest ? "一番少ない" : "一番多い"}`;
        return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "resultPick", { text: `${label}のは、${sorted[0].entry.label}です（${byRank ? `${sorted[0].value}位` : `${sorted[0].value.toLocaleString("ja-JP")}枚`}）。`, details: [`比べた作品：${rows.length}作（${set.label}）`], subjectWorkId: work?.workId ?? null, refs: work ? [{ type: "work", id: work.workId }] : [], contextNote: `前の答えの一覧（${set.label}）を、${byRank ? "オリコン週間の最高順位" : "Billboard JAPAN の初週売上"}で比べました。`, evidence: [{ label: "CD の売上・順位の記録", checkedAt: CD_SALES_CHECKED_AT ?? null, urls: [] }] }) };
      }
    }
  }
  // 【R27】前の答えの曲（2〜6曲）の「それぞれのセンター」「センターはそれぞれ誰」：1曲ずつ答える（文の頭の「それぞれ」でなくても）
  const eachCenter = /それぞれ|各曲|1曲ずつ|一曲ずつ/.test(parsed.raw) && /センター/.test(parsed.raw) && /誰|だれ|教えて|[？?]$/.test(parsed.raw) && !parsed.songIds.length && !parsed.memberIds.length && !MEMBER_ATTRIBUTE_WORDS.test(parsed.raw.replace(/センター/g, "")) ? recentSongPool(conversation) : [];
  const statedEach = /([0-9]+|[二三四五六])曲/.exec(parsed.raw.normalize("NFKC"))?.[1];
  if (eachCenter.length >= 2 && eachCenter.length <= 6 && (!statedEach || Number(statedEach.replace(/[二三四五六]/, (c) => "二三四五六".indexOf(c) + 2)) === eachCenter.length)) {
    const songs = eachCenter.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
    return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "centerOfSongs", { text: songs.map((song) => `「${song.title}」のセンターは${(song.center ?? []).join("・") || "登録されていません"}です。`).join(" "), answerMemberIds: [...new Set(songs.flatMap((song) => (song.center ?? []).map((name) => MEMBERS.find((member) => member.name === name)?.id)).filter(Boolean))], refs: songs.map((song) => ({ type: "song", id: song.id })), resultSet: makeResultSet("song", `前の答えの曲（${songs.length}曲）`, songItems(songs), "given"), contextNote: `前の答えの曲（${songs.map((song) => `「${song.title}」`).join("・")}）のセンターを1曲ずつ答えています。`, evidence: [songEvidence()] }) };
  }
  // 【R27】前の曲の一覧のうち、MV の撮影場所がアプリで分かる曲（「いま挙がった曲のうち、MVの撮影場所まで分かるのはどれ？」）
  if (conversation.lastResultSet?.type === "song" && conversation.lastResultSet.items.length >= 2 && /撮影場所|撮影地|ロケ地|撮った場所/.test(parsed.raw) && /分かる|わかる|登録|載って|ある/.test(parsed.raw) && /うち|中|どれ|挙が|並ん/.test(parsed.raw) && !parsed.songIds.length) {
    const set = conversation.lastResultSet;
    const ids = set.items.map((entry) => entry.songId ?? entry.id).filter((id) => SONG_BY_ID.has(id));
    const known = ids.filter((id) => answerMvPlace(id)?.status === QA_STATUS.ANSWER);
    const songs = known.map((id) => SONG_BY_ID.get(id));
    return { kind: "answerText", answer: songs.length
      ? result(QA_STATUS.ANSWER, "resultFilter", { guarded: true, text: `前の答えの一覧（${set.label}）のうち、MV の撮影地がアプリ（聖地巡礼の記録）で分かるのは、${songs.map((song) => `「${song.title}」`).join("・")}です。`, resultSet: songs.length >= 2 ? makeResultSet("song", `${set.label}のうち MV の撮影地が分かる曲`, songItems(songs), "given") : null, answerSongId: songs.length === 1 ? songs[0].id : null, contextNote: `前の答えの一覧（${set.label}）の曲を、MV の撮影地の記録で絞りました。` })
      : notFound("resultFilter", `前の答えの一覧（${set.label}）には、MV の撮影地がアプリで分かる曲はありません。`, { reason: "noData", guarded: true }) };
  }
  // 【R27】前の曲の一覧を人ごとに数える（「そのうち2曲もソロを持ってるのは誰？」「その中で一番多くセンターをやってるのは誰？」）
  const perMemberRaw = parsed.raw.normalize("NFKC");
  const perMemberN = /([0-9]+|[二三四五])曲(も|以上)/.exec(perMemberRaw);
  const perMemberMost = /(一番|いちばん|最も|もっとも)(多く|たくさん)|最多/.test(perMemberRaw);
  if (conversation.lastResultSet?.type === "song" && conversation.lastResultSet.items.length >= 2 && !parsed.memberIds.length && (perMemberN || perMemberMost) && /誰|だれ|どの(人|子|メンバー)|メンバー(は|って)|人(は|って)/.test(perMemberRaw) && /その|この|うち|中|挙が|並ん/.test(perMemberRaw)) {
    const role = /センター/.test(perMemberRaw) ? "center" : "singer";
    const counts = new Map();
    conversation.lastResultSet.items.forEach((entry) => {
      const song = SONG_BY_ID.get(entry.songId ?? entry.id);
      const names = role === "center" ? (song?.center ?? []).filter((name) => name !== "全員") : (song?.members ?? []);
      names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
    });
    const need = perMemberN ? Number(String(perMemberN[1]).replace(/[二三四五]/, (c) => "二三四五".indexOf(c) + 2)) : Math.max(0, ...counts.values());
    const hits = [...counts.entries()].filter(([, n]) => n >= need && n > 0);
    if (counts.size && need > 0) {
      const set = conversation.lastResultSet;
      const roleLabel = role === "center" ? "センター" : "歌唱メンバー";
      return { kind: "answerText", answer: hits.length
        ? result(QA_STATUS.ANSWER, "resultMemberCount", { text: `前の答えの一覧（${set.label}）で、${roleLabel}として${perMemberN ? `${need}曲以上` : "一番多く"}入っているのは、${hits.map(([name, n]) => `${name}（${n}曲）`).join("・")}です。`, answerMemberIds: hits.map(([name]) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean), contextNote: `前の答えの一覧（${set.label}）の曲を、${roleLabel}の人ごとに数えました。` })
        : notFound("resultMemberCount", `前の答えの一覧（${set.label}）に、${roleLabel}として${need}曲以上入っている人はいません。`, { reason: "noData" }) };
    }
  }
  // 【R18】前の答えの曲の一覧の中で、テレビで歌った回数で選ぶ（「その中で、テレビでいちばん多く歌われたのは？」）
  if (conversation.lastResultSet?.type === "song" && conversation.lastResultSet.items.length >= 2 && !parsed.songIds.length && (/その中|そのうち|この中|それらの|中で|うち/.test(parsed.raw) || (conversation.lastResultSet.items.length === 2 && /どっち|どちら/.test(parsed.raw)))) {
    const poolIds = conversation.lastResultSet.items.map((entry) => entry.songId ?? entry.id).filter((id) => SONG_BY_ID.has(id));
    const options = tvStatsOptions(parsed.raw, todayForActivities);
    const tv = poolIds.length >= 2 ? answerTvSongStats({ ...parsed, songIds: [] }, { poolIds, poolLabel: `前の答えの一覧（${conversation.lastResultSet.label}）`, period: options.period, constraints: [] }) : null;
    if (tv) return { kind: "answerText", answer: { ...tv, contextNote: `前の答えの一覧（${conversation.lastResultSet.label}）の中で数えました。` } };
  }
  // 【R18】「その日から今日まで何日たった？」「その日の最後の曲は？」「その日にあったコンサートは？」：前の答えの日付
  // 答えられなかったターン（unknown など）は飛ばして、直前に答えたターン
  const lastTurn = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER) ?? null;
  const dayRaw = parsed.raw.normalize("NFKC");
  // 【R18】前の答えの日にライブがあり、「会場はどこ？」とだけ聞かれた：その日のライブの会場
  // 【R27】「その曲のMVの撮影場所は？」は MV の撮影地（ライブの会場ではない）
  if (lastTurn?.answerDate && !parsed.entities.length && normalizeTerm(dayRaw).length <= 12 && /会場|どこで(やっ|開催)|場所は/.test(dayRaw) && !/MV|ミュージックビデオ|撮影|ロケ|聖地/i.test(dayRaw)) {
    const date = lastTurn.answerDate;
    const lives = LIVE_EVENTS.filter((event) => event.startDate <= date && date <= (event.endDate ?? event.startDate));
    const venues = [...new Set(lives.flatMap((event) => (event.venues ?? []).filter((venue) => !venue.date || venue.date === date).map((venue) => venue.name)).filter(Boolean))];
    // ライブの記録に無い公演（1stコンサートなど）は、曲順の記録の会場
    const perfVenues = lives.length ? [] : [...new Set(SETLIST_PERFORMANCES.filter((perf) => perf.date === date && perf.venue).map((perf) => perf.venue))];
    if (!lives.length && perfVenues.length === 1) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "liveVenueOnDate", { text: `${formatQaDate(date)}の公演の会場は、${perfVenues[0]}です（曲順の記録）。`, subjectDate: date, contextNote: `前の答えの日（${formatQaDate(date)}）の公演について答えています。`, evidence: [evidence("ライブのセットリスト")] }) };
    if (lives.length === 1 && venues.length) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "liveVenueOnDate", { text: `${formatQaDate(date)}の「${lives[0].title}」の会場は、${venues.join("・")}です（ライブの記録）。`, selectedLiveId: LIVE_SHOWS.find((show) => show.liveId === lives[0].id)?.key ?? null, subjectDate: date, contextNote: `前の答えの日（${formatQaDate(date)}）のライブについて答えています。`, evidence: [evidence("ライブの記録")] }) };
  }
  if (lastTurn?.answerDate && /その日|その時|そのとき|当日/.test(dayRaw) && (!parsed.entities.length || (parsed.entities.every((entity) => entity.kind === "song") && /曲目|番目/.test(dayRaw)))) {
    const date = lastTurn.answerDate;
    // 【R18】「その日って何曜日だった？」
    if (/何曜/.test(dayRaw) && !/曲|ライブ|公演|予定/.test(dayRaw)) {
      const weekdayName = "日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()];
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "dateWeekday", { text: `${formatQaDate(date)}は${weekdayName}曜日です。`, refs: [{ type: "date", id: date }], contextNote: `前の答えの日（${formatQaDate(date)}）について答えています。` }) };
    }
    if (/(から|まで)/.test(dayRaw) && /何日/.test(dayRaw)) {
      const days = Math.abs(daysBetween(date, todayForActivities));
      const past = date <= todayForActivities;
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "daysFromDate", { handled: ["countdown"], text: past ? `${formatQaDate(date)}から今日（${formatQaDate(todayForActivities)}）で${days.toLocaleString("ja-JP")}日たちました。` : `今日（${formatQaDate(todayForActivities)}）から${formatQaDate(date)}まで、あと${days.toLocaleString("ja-JP")}日です。`, contextNote: `前の答えの日（${formatQaDate(date)}）について答えています。`, evidence: [evidence("前の答えの日付から計算")] }) };
    }
    const perfsOnDay = SETLIST_PERFORMANCES.filter((perf) => perf.date === date);
    if (/曲目|最後の曲|最初の曲|ラスト|アンコール|セトリ|何歌|何を歌|歌った曲/.test(dayRaw) && perfsOnDay.length >= 2) {
      const rest = dayRaw.replace(/^(じゃあ|では)?[、,\s]*/, "").replace(/(その日|その時|そのとき|当日)(の|に|で|は)?/, "");
      return { kind: "answerText", answer: result(QA_STATUS.CANDIDATES, "setlistPosition", { text: `${formatQaDate(date)}は、曲順が登録されている公演が${perfsOnDay.length}つあります（${perfsOnDay.map((perf) => perf.dayLabel ?? perf.title).join("・")}）。どの公演のことですか？`, candidates: perfsOnDay.map((perf) => ({ label: `${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}`, question: `${perf.title} ${perf.dayLabel ?? ""}の${rest}`.replace(/\s+/g, " "), rerun: `${perf.title} ${perf.dayLabel ?? ""}の${rest}`.replace(/\s+/g, " "), bind: { type: "perf", id: perf.id }, date: perf.date })), evidence: [evidence("ライブのセットリスト")] }) };
    }
    if (/曲目|最後の曲|最初の曲|ラスト|アンコール|セトリ|何歌|何を歌|歌った曲/.test(dayRaw) && perfsOnDay.length === 1) {
      const perf = perfsOnDay[0];
      const rest = dayRaw.replace(/^(じゃあ|では)?[、,\s]*/, "").replace(/(その日|その時|そのとき|当日)(の|に|で|は)?/, "");
      return { kind: "rerun", text: `${perf.title} ${perf.dayLabel ?? ""}の${rest}`.replace(/\s+/g, " "), bind: { type: "perf", id: perf.id }, note: `前の答えの日（${formatQaDate(date)}）の公演（${perf.title}${perf.dayLabel ? `・${perf.dayLabel}` : ""}）について答えています。` };
    }
    if (/(あった|やった|行われた)(コンサート|ライブ|公演|イベント)|(コンサート|ライブ|公演)(は|って|ある|あった)/.test(dayRaw)) {
      const lives = LIVE_EVENTS.filter((event) => event.startDate <= date && date <= (event.endDate ?? event.startDate));
      if (lives.length) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "livesOnDate", { text: `${formatQaDate(date)}のライブは、${lives.map((event) => `「${event.title}」`).join("・")}です（ライブの記録）。`, selectedLiveId: lives.length === 1 ? LIVE_SHOWS.find((show) => show.liveId === lives[0].id)?.key ?? null : undefined, contextNote: `前の答えの日（${formatQaDate(date)}）について答えています。`, evidence: [evidence("ライブの記録")] }) };
    }
  }
  // 【R18】「そのアニメに声優で出たメンバーは？」：前の答えの本文に『』で書いた作品が1つだけなら、その作品
  const workAnaphor = /(その|この|さっきの|前の)(アニメ|ドラマ|映画|作品|舞台|ゲーム|番組|ミュージカル)/.exec(dayRaw);
  // 「さっきの」は、少し前のターンまで戻って、『』の作品が1つだけ書かれた答えを探す
  const quotedOf = (turn) => (turn?.answerText ? [...new Set([...turn.answerText.matchAll(/『([^』]{2,60})』/g)].map((m) => m[1]))] : []);
  const quotedTitles = !workAnaphor ? [] : /さっき|前の/.test(workAnaphor[1]) ? quotedOf((conversation.dialog?.turns ?? []).slice(0, 5).find((turn) => turn.status === QA_STATUS.ANSWER && quotedOf(turn).length === 1 && (workAnaphor[2] === "作品" || turn.answerText.includes(workAnaphor[2])))) : quotedOf(lastTurn);
  if (workAnaphor && quotedTitles.length === 1 && !parsed.entities.length) {
    return { kind: "rewrite", texts: [dayRaw.replace(workAnaphor[0], `『${quotedTitles[0]}』`)], note: `${/さっき|前の/.test(workAnaphor[1]) ? "さっきの答え" : "前の答え"}の『${quotedTitles[0]}』について答えています。` };
  }
  // 【R18】「そのときオリコンの初週は何万枚売れた？」：前の答えの CD（1つのとき）
  const cdTurnWork = lastTurn?.frame?.byKind?.works?.length === 1 ? WORK_BY_ID.get(lastTurn.frame.byKind.works[0]) : null;
  if (cdTurnWork && !parsed.entities.length && /そのとき|その時|それ(は|って|の)|そっち/.test(dayRaw) && /初週|売上|売り上げ|売れた|最高位|何位|オリコン|ビルボード|Billboard|特典|収録曲|カップリング/i.test(dayRaw)) {
    return { kind: "rewrite", texts: [`${cdBonusWorkLabel(cdTurnWork)}「${cdTurnWork.title}」の${dayRaw.replace(/^(じゃあ|では)?[、,\s]*/, "").replace(/(そのとき|その時|それ(は|って|の)|そっち(は|の)?)[、,\s]*/, "")}`], note: `前の答えの${cdBonusWorkLabel(cdTurnWork)}「${cdTurnWork.title}」について答えています。` };
  }
  // 【v445 qa】「さっきの3曲を、発売日の古い順に並べて」：数の合う一覧が無いとき、最近の答えに出た曲（数が合う）を一覧にして並べる
  {
    const counted = /(その|この|さっきの|前の)([0-9]+|[二三四五六])曲/.exec(parsed.raw.normalize("NFKC"));
    const want = counted ? ({ 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }[counted[2]] ?? Number(counted[2])) : 0;
    const listNow = conversation.lastResultSet?.type === "song" ? conversation.lastResultSet.items.length : 0;
    const recentSongs = want ? [...new Set((conversation.refTurns ?? []).slice(0, 4).flatMap((turn) => [...(turn.primary ?? []), ...(turn.topic ?? [])]).filter((ref) => ref.type === "song" && SONG_BY_ID.has(ref.id)).map((ref) => ref.id))] : [];
    if (want >= 2 && /順|並べ/.test(parsed.raw) && listNow !== want && recentSongs.length === want && !parsed.songIds.length) {
      const set = makeResultSet("song", `前の答えの${want}曲`, songItems(recentSongs.map((id) => SONG_BY_ID.get(id))), "given");
      conversation.lastResultSet = set;
      const rest = parsed.raw.normalize("NFKC").replace(counted[0], "その中の曲");
      const op = detectResultOp(rest, set, { memberIds: [], year: null, hasOtherEntity: false });
      if (op) return { kind: "resultOp", op: { ...op, raw: rest, ...songListConstraints(parseQuestion(rest), set, op) } };
    }
  }
  // 【R18】「さっきの曲の中で一番新しいのは？」「さっき最初に聞いた曲は何枚目？」「さっきの東京出身の2人のうち年下の方」：前の話題へ戻る
  const back = findBackReference(parsed.raw, conversation, normalizeTerm);
  if (back?.ids?.length) {
    const rawText = parsed.raw.normalize("NFKC");
    const note = `前のターン（${back.turn.question}）の答えについて答えています。`;
    const asksWithin = /^(の)?(中で|うち|中から|なか)|^で[、,\s]/.test(rawText.slice(rawText.indexOf(back.phrase) + back.phrase.length, rawText.indexOf(back.phrase) + back.phrase.length + 6));
    // 人の一覧から比べて1人を選び、その人のことを聞く（「さっきの東京出身の2人のうち、年下の方の身長は？」）
    if (asksWithin && back.kind === "members" && back.ids.length >= 2) {
      const picked = pickMemberByWord(back.ids, rawText);
      const tail = /(の方|のほう|な方|なほう|の人|の子)(の|は|って)?(.+)$/.exec(rawText.slice(rawText.indexOf(back.phrase) + back.phrase.length));
      if (picked?.length === 1 && tail?.[3] && !/^[？?]$/.test(tail[3])) return { kind: "rewrite", texts: [`${picked[0].name}の${tail[3]}`], note: `${note.replace(/。$/, "")}（その中の${picked[0].name}）。` };
    }
    if (asksWithin && back.turn.resultSet?.items?.length >= 2) {
      conversation.lastResultSet = back.turn.resultSet;
      const rest = rawText.replace(back.phrase, "その").replace(/^その(の)?/, "その");
      const op = detectResultOp(rest, back.turn.resultSet, { memberIds: [], year: null, hasOtherEntity: false });
      if (op) return { kind: "resultOp", op: { ...op, raw: rest, ...songListConstraints(parseQuestion(rest), back.turn.resultSet, op) } };
      if (back.kind === "members") return { kind: "memberChoice", memberIds: back.ids };
    }
    // ラジオ・番組・舞台・CM・ライブ：そのターンの参照を一番新しくして、「その〜」として答える（参照の層の聞き方：いつから・何曜日・会場・役）
    if (["activities", "stages", "commercials", "lives"].includes(back.kind)) {
      const refTurn = (conversation.refTurns ?? []).find((turn) => turn.question === back.turn.question || turn.question === back.turn.effectiveQuestion);
      if (refTurn) {
        conversation.refTurns = [refTurn, ...conversation.refTurns.filter((turn) => turn !== refTurn)];
        const noun = /(ラジオ|番組|ドラマ|映画|連載|CM|舞台|ミュージカル|朗読劇|アニメ|ゲーム|ライブ|公演|コンサート)/i.exec(back.phrase)?.[1] ?? "";
        const rewritten = parseQuestion(rawText.replace(back.phrase, `その${noun}`));
        const referredBack = resolveRefFollowUp(rewritten, conversation, todayForActivities);
        if (referredBack) return referredBack;
      }
    }
    if (back.ids.length <= 3) {
      const titleOfRecord = (id) => {
        if (back.kind === "lives") return LIVE_SHOWS.find((show) => show.key === id || show.liveId === id)?.title ?? null;
        if (back.kind === "activities") return MEMBER_ACTIVITIES.find((activity) => activity.id === id)?.title ?? null;
        if (back.kind === "stages") return [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES].find((work) => work.id === id)?.title ?? null;
        if (back.kind === "commercials") { const cm = COMMERCIALS.find((entry) => entry.id === id); return cm ? `${cm.brand}${cm.title ? ` ${cm.title}` : ""}` : null; }
        return null;
      };
      const names = back.kind === "songs" ? back.ids.map((id) => `「${SONG_BY_ID.get(id)?.title ?? ""}」`) : back.kind === "members" ? back.ids.map(nameOf) : back.kind === "works" ? back.ids.map((id) => `「${WORK_BY_ID.get(id)?.title ?? ""}」`) : back.ids.map((id) => (titleOfRecord(id) ? `「${titleOfRecord(id)}」` : ""));
      if (names.length && names.every((name) => name && name !== "「」")) return { kind: "rewrite", texts: [rawText.replace(back.phrase, names.join("と"))], note };
    }
  }
  // 【R18】「新しい方が入ってるシングルは？」「年上の方の出身地は？」：前の答えで選んだ1つ（比べた答え）に置きかえる
  const sidePhrase = /^(じゃあ|では)?[、,\s]*(新しい|古い|後に出た|先に出た|あとに出た|年上の|年下の|背が高い|背が低い|大きい|小さい)(方|ほう)(が|の|は|って)?/.exec(parsed.raw.normalize("NFKC").trim());
  const sideTurn = sidePhrase ? (conversation.dialog?.turns ?? [])[0] : null;
  const sideRef = sideTurn?.status === QA_STATUS.ANSWER && sideTurn.frame?.ids?.length === 1 ? { kind: sideTurn.frame.kind, id: sideTurn.frame.ids[0] } : null;
  const sideName = sideRef?.kind === "songs" ? `「${SONG_BY_ID.get(sideRef.id)?.title ?? ""}」` : sideRef?.kind === "members" ? nameOf(sideRef.id) : null;
  if (sideName && sideName !== "「」") {
    const rest = parsed.raw.normalize("NFKC").trim().slice(sidePhrase.index + sidePhrase[0].length);
    return { kind: "rewrite", texts: [`${sideName}${sidePhrase[4] === "の" || !sidePhrase[4] ? "の" : sidePhrase[4]}${rest}`.replace(/のが/, "が")], note: `前の答えの${sideName}について答えています。` };
  }
  // 【R26】前の答えが曲（1曲・一覧）のときの「その曲の2人」「その3曲のセンターの中で」：曲のセンター（「センター」と言ったとき）か歌唱メンバーの人たちから選ぶ
  const CHOICE_ASK = /年上|年下|若い|お姉さん|早く生まれ|生まれ(が|は)?(早|遅)|遅く生まれ|背が高|背の高|背が低|背の低|身長|年齢|卒業|現役|今も/;
  // 曲を指す言葉（その曲の・その3曲の・それを歌ってる）のあとの人だけ（「その4人の中で」は前の答えの人たちなので使わない）
  const songPeopleAsk = /(その|この|それらの)([0-9]+|[二三四五六])?曲の?(センター|歌唱メンバー|メンバー|歌って(い)?る(人|メンバー|子)|[0-9]人|[二三]人|ふたり)|(それ|その曲|この曲)を歌って(い)?る(人|メンバー|子|[0-9]人|[二三]人|ふたり)/.exec(parsed.raw.normalize("NFKC"));
  // 「その2曲」：数が言われたときは、その数の曲（前の答えの一覧、または最近の答えに出た曲）
  const pointedCount = songPeopleAsk?.[2] ? ({ 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }[songPeopleAsk[2]] ?? Number(songPeopleAsk[2])) : null;
  const listSongs = conversation.lastResultSet?.type === "song" ? conversation.lastResultSet.items.map((item) => item.songId ?? item.id).filter((id) => SONG_BY_ID.has(id)) : [];
  // 最近の答えに出た曲と、確かめた候補の曲（「お姫様」の2曲を確かめてから「その2曲」）
  const recentSongs = [...new Set([...(conversation.refTurns ?? []).slice(0, 3).flatMap((turn) => [...(turn.primary ?? []), ...(turn.topic ?? [])]).filter((ref) => ref.type === "song" && SONG_BY_ID.has(ref.id)).map((ref) => ref.id), ...(conversation.dialog?.clarify?.candidates ?? []).map((candidate) => candidate.songId).filter((id) => id && SONG_BY_ID.has(id))])];
  const listedSongIds = pointedCount && pointedCount >= 2
    ? (listSongs.length === pointedCount ? listSongs : recentSongs.length >= pointedCount ? recentSongs.slice(0, pointedCount) : [])
    : listSongs.length && !conversation.lastAnswerSongId ? listSongs : conversation.lastAnswerSongId ? [conversation.lastAnswerSongId] : conversation.subject?.kind === QA_SUBJECT_KIND.SONG && (conversation.subject.ids ?? []).length === 1 ? [conversation.subject.ids[0]] : (() => {
      // 前の答えの参照に曲がちょうど1つ（「Queensってどのシングル？」の Queens）
      const lastSongs = [...new Set([...(conversation.refTurns?.[0]?.primary ?? []), ...(conversation.refTurns?.[0]?.topic ?? [])].filter((ref) => ref.type === "song" && SONG_BY_ID.has(ref.id)).map((ref) => ref.id))];
      return lastSongs.length === 1 ? lastSongs : [];
    })();
  const songPeople = songPeopleAsk && listedSongIds.length && CHOICE_ASK.test(parsed.raw) ? [...new Set(listedSongIds.flatMap((id) => {
    const song = SONG_BY_ID.get(id);
    const names = /センター/.test(songPeopleAsk[0]) ? (song?.center ?? []).filter((name) => name !== "全員") : song?.members ?? [];
    return names.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean);
  }))] : [];
  if (songPeople.length >= 2 && songPeople.length <= 12 && !parsed.memberIds.length) return { kind: "memberChoice", memberIds: songPeople };
  // 【v445 qa】「その2曲のセンターは誰と誰？」（1曲ずつ答えた2つの答えのあと）：その曲の名前に置きかえて聞き直す
  if (songPeopleAsk && pointedCount >= 2 && listedSongIds.length === pointedCount && !CHOICE_ASK.test(parsed.raw) && !parsed.songIds.length && !parsed.memberIds.length && !(listSongs.length === pointedCount)) {
    const titles = listedSongIds.map((id) => `「${SONG_BY_ID.get(id).title}」`).join("と");
    const rewritten = parsed.raw.normalize("NFKC").replace(/(その|この|それらの)([0-9]+|[二三四五六])曲/, titles);
    if (rewritten !== parsed.raw.normalize("NFKC")) return { kind: "rewrite", texts: [rewritten], note: `前の答えの${pointedCount}曲（${titles}）について答えています。` };
  }
  // 【R18】確かめたときの候補の全体を指す言葉（「その2曲、どっちが新しい？」）
  const latest = (conversation.refTurns ?? [])[0]?.primary ?? [];
  const candidateSet = rewriteCandidateSet(parsed.raw, conversation, { latestCount: Math.max(latest.filter((ref) => ref.type === "song").length, latest.filter((ref) => ref.type === "member").length) });
  if (candidateSet) return { kind: "rewrite", texts: [candidateSet.text], note: candidateSet.note };
  // 【R17】前に候補を出して確かめた質問への返事（「大谷映美里」「2023年の方」）
  const chosen = resolvePendingChoice(parsed, conversation);
  if (chosen) return chosen;
  // 【R16】前の答えの一覧への操作（「その中で横浜のやつは？」「新しい順にして」「一番上の公演」「何件？」）
  // 予定の期間の答えを種類で絞る（「今週の予定」→「その中でテレビのだけ」）は、今までの期間の絞り込みで答える（一覧の操作にしない）
  // 【R17】「1stアルバムは？」→「いつ出たの？」→「その中のソロ曲は？」：一覧が無くても、前の答えの CD の収録曲を一覧にする
  if (!conversation.lastResultSet && /その中|そのうち|この中/.test(parsed.raw) && !parsed.songIds.length && !parsed.memberIds.length) {
    const workRef = (conversation.refTurns ?? []).slice(0, 2).flatMap((turn) => [...turn.primary, ...turn.topic]).find((ref) => ref.type === "work" && WORK_BY_ID.has(ref.id));
    const tracks = workRef ? answerTracks(WORK_BY_ID.get(workRef.id)) : null;
    if (tracks?.resultSet) conversation.lastResultSet = tracks.resultSet;
  }
  const calendarKindRefine = conversation.lastResultSet?.type === "event" && conversation.lastRange && calendarKindOf(parsed.raw);
  // 【R17】前の答えがメンバーの一覧なら、構造の条件（O型じゃない・東京都出身・一番年上）で絞る（文字の検索ではない）
  if (conversation.lastResultSet?.type === "member" && /その中|そのうち|この中|中で|だけ|のは|誰|どの子|人は/.test(parsed.raw) && !parsed.memberIds.length && !parsed.songIds.length) {
    const ids = conversation.lastResultSet.items.map((item) => item.id);
    const filtered = filterMembersByQuestion(ids, parsed.raw, todayForActivities);
    if (filtered) {
      const set = conversation.lastResultSet;
      const note = `前の答えの一覧（${set.label}・${ids.length}人）を、${filtered.label}で絞りました。`;
      if (filtered.partial) return { kind: "answerText", answer: notFound("resultFilter", "この質問の比べる条件の一部を読み取れなかったため、答えを確定しません。", { reason: "partialCondition", contextNote: note }) };
      if (!filtered.list.length) return { kind: "answerText", answer: notFound("resultFilter", `前の答えの一覧（${set.label}）には、「${filtered.label}」に当てはまるメンバーはいません。`, { reason: "noData", contextNote: note, handled: ["negation"] }) };
      const one = filtered.list.length === 1;
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "resultFilter", {
        handled: ["negation", "penlight"],
        text: one ? `${filtered.list[0].name}です（${filtered.show(filtered.list[0])}）。` : `${filtered.list.length}人です：${filtered.list.map((member) => member.name).join("・")}。`,
        details: one ? [] : filtered.list.map((member) => `${member.name}：${filtered.show(member)}`),
        answerMemberIds: filtered.list.map((member) => member.id),
        answerMemberId: one ? filtered.list[0].id : null,
        resultSet: one ? null : makeResultSet("member", `${set.label}（${filtered.label}）`, memberItems(filtered.list), "given"),
        contextNote: note,
        evidence: [evidence("メンバーのデータ")],
      }) };
    }
  }
  // 【R18】「（作品の出演者）そのうち劇中で歌も担当したのは誰？」「その人の役名は？」：前の答えの作品（舞台・声優）の記録で答える
  {
    const lastAnswered = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER);
    const stageIds = lastAnswered?.frame?.byKind?.stages ?? [];
    const castIds = lastAnswered?.frame?.byKind?.members ?? [];
    const records = stageIds.map((id) => [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES].find((work) => work.id === id)).filter(Boolean);
    const rawText = parsed.raw.normalize("NFKC");
    if (records.length === 1 && castIds.length >= 1 && !parsed.memberIds.length) {
      const record = records[0];
      // その人（たち）の役名
      if (/役名|何の役|どの役|役は|キャラ(名|クター)?(は|って)/.test(rawText) && /その人|その子|その2人|その二人|それぞれ|2人の|二人の/.test(rawText)) {
        const rows = (record.casts ?? []).filter((cast) => castIds.includes(cast.memberId));
        if (rows.length) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "memberRole", { text: `「${record.title}」で${rows.map((cast) => `${nameOf(cast.memberId)}が演じた役は「${cast.role}」`).join("、")}です。`, answerMemberIds: rows.map((cast) => cast.memberId), contextNote: `前の答えの「${record.title}」の出演の記録で答えています。` }) };
      }
      // そのうち（説明文の言葉で）選ぶ
      if (castIds.length >= 2 && /そのうち|その中で|この中で|2人のうち/.test(rawText) && /誰|だれ|どっち|どちら|のは/.test(rawText)) {
        const words = (rawText.replace(/そのうち|その中で|この中で|2人のうち|誰|だれ|どっち|どちら|のは|したの|した|してる|している|も|を|で|が|は/g, " ").match(/[一-龯々]+|[ァ-ヶー]{2,}/g) ?? []).filter((word) => !/^(担当|出演)$/.test(word) || true);
        const sentences = String(record.description ?? "").match(/[^。]*。|[^。]+$/g) ?? [];
        const hits = castIds.filter((id) => sentences.some((sentence) => sentence.includes(nameOf(id)) && words.length && words.every((word) => sentence.includes(word) || (word === "歌" && /歌唱/.test(sentence)))));
        if (hits.length === 1) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "memberByRecordText", { text: `${nameOf(hits[0])}です（「${record.title}」の記録の説明より）。`, answerMemberId: hits[0], answerMemberIds: hits, details: sentences.filter((sentence) => sentence.includes(nameOf(hits[0]))).slice(0, 1), contextNote: `前の答えの「${record.title}」の出演者から選びました。` }) };
      }
    }
    // 【R18】CM の出演者から、説明の役で選ぶ（「その中でGalaxyのCMで通訳の役だったのは？」）：企業名・題の言葉で CM を決め、説明の「（名前）が…（役）役」で人を選ぶ
    const cmIds = lastAnswered?.frame?.byKind?.commercials ?? [];
    if (cmIds.length && castIds.length >= 2 && !parsed.memberIds.length && /そのうち|その中で|この中で/.test(rawText) && /役/.test(rawText)) {
      const cms = cmIds.map((id) => COMMERCIALS.find((cm) => cm.id === id)).filter(Boolean);
      const role = /([^\s、。のでをが]{1,10}?)の?役(だった|をした|をやった|をしていた|の人|は|って)/.exec(rawText.replace(/そのうち|その中で|この中で/g, " "))?.[1];
      const narrowed = cms.filter((cm) => (rawText.match(/[A-Za-z]{3,}|[ァ-ヶー]{3,}/g) ?? []).filter((word) => !/^(テレビ|ウェブ)$/.test(word)).every((word) => normalizeTerm(`${cm.brand} ${cm.title ?? ""} ${cm.description ?? ""}`).includes(normalizeTerm(word))));
      if (role) {
        const hits = castIds.filter((id) => narrowed.some((cm) => (cm.memberIds ?? []).includes(id) && new RegExp(`${nameOf(id)}が[^、。]{0,12}${role}役`).test(cm.description ?? "")));
        if (hits.length === 1) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "memberByRecordText", { handled: ["commercial"], text: `${nameOf(hits[0])}です（CM の説明で${role}役）。`, answerMemberId: hits[0], answerMemberIds: hits, contextNote: "前の答えの CM の出演者から、CM の説明の役で選びました。" }) };
      }
    }
  }
  // 【R18】「ソロ曲は除いて」「表題曲以外で」：「その中で」が無い短い言い方でも、前の曲の一覧から種類を除く
  if (conversation.lastResultSet?.type === "song" && normalizeTerm(parsed.raw).length <= 16 && /(表題曲|全員曲|ユニット曲|ソロ曲|ソロ|Wセンター|ダブルセンター|アルバム|配信限定)(の曲)?(は|を)?(除いて|除く|除き|以外|抜きで|抜いて)/.test(parsed.raw)) {
    const op = detectResultOp(`その中で${parsed.raw}`, conversation.lastResultSet, { memberIds: [], year: null, hasOtherEntity: false });
    if (op) return { kind: "resultOp", op: { ...op, raw: parsed.raw, ...songListConstraints(parseQuestion(`その中で${parsed.raw}`), conversation.lastResultSet, op) } };
  }
  // 【R18】「その2人で背が高いのはどっち？」：人の一覧から比べて選ぶ（言葉の絞り込みにしない）
  if (conversation.lastResultSet?.type === "member" && conversation.lastResultSet.items.length >= 2 && !parsed.memberIds.length && /背が高|背の高|背が低|背の低|年上|年下|若い|お姉さん/.test(parsed.raw) && /どっち|どちら|誰|だれ|のは|方/.test(parsed.raw)) {
    return { kind: "memberChoice", memberIds: conversation.lastResultSet.items.map((item) => item.id) };
  }
  if (conversation.lastResultSet && !calendarKindRefine) {
    const op = detectResultOp(parsed.raw, conversation.lastResultSet, { memberIds: parsed.memberIds, year: parsed.year ?? yearFromWords(parsed.raw, todayForActivities), hasOtherEntity: parsed.entities.length > 0 || Boolean(findEventAlias(parsed.loose)), memberTerms: parsed.entities.filter((entity) => entity.kind === "member").map((entity) => entity.term) });
    if (op) return { kind: "resultOp", op: { ...op, raw: parsed.raw, ...songListConstraints(parsed, conversation.lastResultSet, op) } };
  }
  // 【R18】順位の続き（「一番背が高いのは？」→「2番目は？」「その次は？」）：前の質問の「一番」を「N番目に」にして聞き直す
  const rankReply = /^(じゃあ|では|なら)?[、,\s]*(その次|次|つぎ|(\d{1,2})(番目|位))(の(人|メンバー|子|曲|シングル|作品))?(は|って|が)?(誰|だれ|どれ|何)?[？?]?$/.exec(parsed.raw.normalize("NFKC").trim());
  const rankTurn = rankReply ? (conversation.dialog?.turns ?? [])[0] : null;
  if (rankTurn?.status === QA_STATUS.ANSWER && /一番|いちばん|最も|もっとも|最年長|最年少|\d{1,2}番目に/.test(rankTurn.effectiveQuestion ?? rankTurn.question)) {
    const base = (rankTurn.effectiveQuestion ?? rankTurn.question).normalize("NFKC");
    const previousRank = Number(/(\d{1,2})番目に/.exec(base)?.[1] ?? 1);
    const rank = rankReply[3] ? Number(rankReply[3]) : previousRank + 1;
    const replaced = base.replace(/(\d{1,2})番目に/, `${rank}番目に`).replace(/一番|いちばん|最も|もっとも/, `${rank}番目に`).replace(/最年長/, `${rank}番目に年上`).replace(/最年少/, `${rank}番目に若い`).replace(/に(に)+/g, "に");
    if (replaced !== base && rank >= 2) return { kind: "rewrite", texts: [replaced], note: `前の質問（${rankTurn.question}）の${rank}番目を答えています。` };
  }
  // 【R27】「逆に一番少ないのは？」「逆は？」：前の質問の「一番〜」を反対の言葉にして聞き直す
  const reverseAsk = /^(じゃあ|では|なら)?[、,\s]*(逆に|反対に|逆は|反対は)/.exec(parsed.raw.normalize("NFKC").trim());
  if (reverseAsk && conversation.lastQuestion && !parsed.entities.length) {
    const previous = conversation.lastQuestion.normalize("NFKC");
    const PAIRS = [["最年長", "最年少"], ["多い", "少ない"], ["多く", "少なく"], ["高い", "低い"], ["新しい", "古い"], ["早い", "遅い"], ["早く", "遅く"], ["年上", "年下"], ["長い", "短い"], ["大きい", "小さい"]];
    const pair = PAIRS.find(([a, b]) => previous.includes(a) || previous.includes(b));
    if (pair && /一番|いちばん|最も|もっとも|最年|多い|少ない|方|ほう|どっち|どちら/.test(previous)) {
      const [a, b] = pair;
      const swapped = previous.includes(a) ? previous.split(a).join("\u0000").split(b).join(a).split("\u0000").join(b) : previous.split(b).join(a);
      if (swapped !== previous) return { kind: "rewrite", texts: [swapped], note: `前の質問（${conversation.lastQuestion}）の反対（${previous.includes(a) ? b : a}）を答えています。` };
    }
  }
  // 【R16】年の入れ替え（「2024年のライブ」→「2025年は？」「じゃあ去年は？」）：前の質問の年だけを入れ替える
  const bareYear = /^(じゃあ|じゃ|では|なら|あと)?[、,\s]*((20\d{2})年|今年|去年|昨年|一昨年|来年)(の|は|って|も|なら)*(どう|は)?[？?]?$/.exec(parsed.raw.normalize("NFKC").trim());
  if (bareYear && conversation.lastQuestion && /(20\d{2})年|今年|去年|昨年|一昨年|来年/.test(conversation.lastQuestion)) {
    const newYear = bareYear[2];
    const replaced = conversation.lastQuestion.normalize("NFKC").replace(/(20\d{2})年|今年|去年|昨年|一昨年|来年/, newYear);
    if (replaced !== conversation.lastQuestion) return { kind: "rewrite", texts: [replaced], note: `前の質問（${conversation.lastQuestion}）の年を「${newYear}」にして答えています。` };
  }
  // 【R18】「それを歌ってる人たちの出身地は？」：前の答えの曲（一覧）を歌っている人に置きかえて、1人ずつ答える
  const singersAsk = /^(じゃあ)?[、,\s]*(それ|それら|その曲|その曲たち|それぞれ)(を|の)?(歌って(い)?る|歌った|歌唱(している|した)?)(人|メンバー|子|\d人|[二三四五]人)(たち)?(の中で|のうち|の|は|って|が)/.exec(parsed.raw.normalize("NFKC").trim());
  // 【R18】直前の答えが一覧から1曲を選んだ答えなら、その1曲（「それ」は選んだ曲）
  const lastPicked = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER)?.intent === "resultPick" && conversation.lastAnswerSongId;
  const listSongIds = lastPicked ? [conversation.lastAnswerSongId] : conversation.lastResultSet?.type === "song" ? conversation.lastResultSet.items.map((item) => item.songId ?? item.id) : conversation.lastAnswerSongId ? [conversation.lastAnswerSongId] : [];
  // 【R18】「それを歌ってるのは誰？」：前の答えの曲（1曲）の歌唱メンバーをそのまま答える
  if (!singersAsk && listSongIds.length === 1 && !parsed.memberIds.length && /^(じゃあ)?[、,\s]*(それ|その曲|この曲)(を|は|って)?(歌って(い)?る|歌った|歌唱して(い)?る|歌う)(の|人|メンバー)?(は|って)?(誰|だれ)/.test(parsed.raw.normalize("NFKC").trim())) {
    const song = SONG_BY_ID.get(listSongIds[0]);
    if ((song?.members ?? []).length) return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "songSingers", { text: `「${song.title}」を歌っているのは、${song.members.join("・")}です。`, answerSongId: song.id, answerMemberIds: song.members.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean), contextNote: `前の答えの曲「${song.title}」について答えています。` }) };
  }
  if (singersAsk && listSongIds.length && !parsed.memberIds.length) {
    const singerIds = [...new Set(listSongIds.flatMap((id) => (SONG_BY_ID.get(id)?.members ?? []).map((name) => MEMBERS.find((member) => member.name === name)?.id)).filter(Boolean))];
    if (singerIds.length >= 1 && singerIds.length <= 8) {
      const rest = parsed.raw.normalize("NFKC").trim().slice(singersAsk.index + singersAsk[0].length);
      // 【R23】「その曲を歌ってるメンバーは？」（後ろに聞くことが無い）：歌っている人そのものを答える（1人ずつの紹介にしない）
      if (/^(は|って)$/.test(singersAsk[9] ?? "") && /^(誰|だれ|全員|みんな)?(ですか|なの)?[？?]?$/.test(rest.trim())) {
        const songs = listSongIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
        return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "songSingers", { text: songs.map((song) => `「${song.title}」を歌っているのは、${(song.members ?? []).join("・")}です。`).join(" "), answerSongId: songs.length === 1 ? songs[0].id : null, answerMemberIds: singerIds, contextNote: `前の答えの曲（${songs.map((song) => `「${song.title}」`).join("・")}）について答えています。` }) };
      }
      if (/の中で|のうち/.test(singersAsk[9] ?? "") && singerIds.length >= 2) return { kind: "memberChoice", memberIds: singerIds };
      const note = `前の答えの曲を歌っている${singerIds.map(nameOf).join("・")}について答えています。`;
      // 【R23】「その曲を歌っているメンバーが卒業した日は？」：「が」のときは、その人が〜した、として聞く
      const joint = singersAsk[9] === "が" ? "が" : "の";
      if (singerIds.length === 1) return { kind: "rewrite", texts: [`${nameOf(singerIds[0])}${joint}${rest}`], note };
      return { kind: "map", items: singerIds.map((id) => ({ id, name: nameOf(id), text: `${nameOf(id)}${joint}${rest}` })), note };
    }
  }
  // 【R18】前の答えの人たち（一覧）から比べて選ぶ（「その2人で背が高いのはどっち？」「その中で一番年上は？」）
  const memberSetIds = songPeople.length >= 2 ? songPeople : conversation.lastResultSet?.type === "member" ? conversation.lastResultSet.items.map((item) => item.id) : (conversation.refTurns?.[0]?.primary ?? []).filter((ref) => ref.type === "member").map((ref) => ref.id);
  if (memberSetIds.length >= 2 && memberSetIds.length <= 12 && !parsed.memberIds.length && (/どっち|どちら|一番|いちばん|最も/.test(parsed.raw) || songPeople.length >= 2) && CHOICE_ASK.test(parsed.raw) && /その|この|中で|うち|2人|二人|3人|ふたり/.test(parsed.raw)) {
    return { kind: "memberChoice", memberIds: memberSetIds };
  }
  // 【v445 qa】「（2日目だけの曲 → その2曲のセンター →）1日目だけの曲は？」：間に別の質問があっても、近くの「〜日目だけ」の質問の日を入れかえる
  {
    const raw = parsed.raw.normalize("NFKC");
    const dayOnly = /(DAY\s*[12]|[12一二]日目|初日|最終日)(だけ|にだけ|のみ)/i.exec(raw);
    if (dayOnly && !parsed.memberIds.length && !parsed.songIds.length && parsed.loose.length <= 16 && !matchLiveShows(raw, {}).shows.length) {
      const turn = (conversation.dialog?.turns ?? []).slice(0, 3).find((entry) => entry.intent === "setlistDayOnly");
      const previous = turn ? (turn.effectiveQuestion ?? turn.question ?? "").normalize("NFKC") : "";
      if (turn && /(DAY\s*[12]|[12一二]日目|初日|最終日)/i.test(previous)) {
        // 前の質問にライブの名前が無い（「そのライブの2日目だけ」）ときは、そのターンの答えのライブの名前を付ける
        const liveKey = turn.frame?.byKind?.lives?.[0] ?? null;
        const liveTitle = !matchLiveShows(previous, {}).shows.length && liveKey ? liveShowByKey(liveKey)?.title ?? null : null;
        const swapped = previous.replace(/(DAY\s*[12]|[12一二]日目|初日|最終日)/i, dayOnly[1]);
        return { kind: "rewrite", texts: [liveTitle ? `${liveTitle}の${swapped.replace(/^(その|この|あの)(ライブ|公演|コンサート)の/, "")}` : swapped], note: `前の質問（${turn.question}）の日を${dayOnly[1]}にして答えています。` };
      }
    }
  }
  // 【v445 qa】「（その2人の住所は？→答えられない）じゃあ年齢は？」：前の質問の2人以上に、プロフィールの値を聞き直す
  {
    const raw = parsed.raw.normalize("NFKC");
    const attribute = /^(じゃあ|では|なら|それなら|じゃ)?[、,\s]*(年齢|何歳|誕生日|身長|血液型|出身|出身地|星座|メンバーカラー)(は|って|を教えて)?[？?]?$/.exec(raw);
    if (attribute && !parsed.memberIds.length && (conversation.lastAnswerMemberIds ?? []).length !== 1) {
      // 前の質問に書いた人、無ければ（「その2人の住所」）その前の答えの人
      const recent = (conversation.dialog?.turns ?? []).slice(0, 2);
      const fromQuestion = recent[0] ? parseQuestion(recent[0].effectiveQuestion ?? recent[0].question ?? "").memberIds : [];
      const fromFrames = recent.map((entry) => entry.frame?.byKind?.members ?? []).find((list) => list.length >= 2) ?? [];
      const ids = fromQuestion.length >= 2 ? fromQuestion : (conversation.lastAnswerMemberIds ?? []).length >= 2 ? conversation.lastAnswerMemberIds : /その(2|二|3|三)人|この(2|二|3|三)人|2人|二人|ふたり/.test(recent[0]?.question ?? "") ? fromFrames : [];
      if (ids.length >= 2 && ids.length <= 6) {
        const names = ids.map((id) => nameOf(id));
        return { kind: "rewrite", texts: [`${names.join("と")}の${attribute[2]}は？`], note: `前の質問の${names.join("・")}について答えています。` };
      }
    }
  }
  // 【v445 qa】「最初に聞いた2本のうち、古いほうの公開日は？」：会話の前のほうの一覧（数が合うもの）に戻して、その中から選び直す
  {
    const back = /(最初|さっき|前|はじめ)に(聞いた|出た|挙がった|出てきた|教えてもらった)([0-9]+|[二三四五六])(本|曲|人|件|つ|公演|作品|枚)(のうち|の中で|の中|で|から)[、,\s]*/.exec(parsed.raw.normalize("NFKC"));
    if (back) {
      const count = { 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }[back[3]] ?? Number(back[3]);
      const turns = (conversation.dialog?.turns ?? []).filter((turn) => turn.resultSet?.items?.length === count);
      const pickTurn = /最初|はじめ/.test(back[1]) ? turns.at(-1) : turns[0];
      if (pickTurn) {
        conversation.lastResultSet = pickTurn.resultSet;
        conversation.pickedItem = null;
        const rest = `その中で${parsed.raw.normalize("NFKC").slice(back.index + back[0].length)}`;
        const op = detectResultOp(rest, pickTurn.resultSet, { memberIds: [], year: null, hasOtherEntity: false });
        if (op) return { kind: "resultOp", op: { ...op, raw: rest, ...songListConstraints(parseQuestion(rest), pickTurn.resultSet, op) } };
        return { kind: "rewrite", texts: [rest], note: `前の答えの一覧（${pickTurn.resultSet.label ?? `${count}件`}）について答えています。` };
      }
    }
  }
  // 【v445 qa】前に選んだ YouTube の動画への続き（「公開日は？」「それに出ているのは誰と誰？」）：選んだ動画の記録で答える
  if (conversation.pickedItem?.type === "video" && !parsed.songIds.length && !parsed.memberIds.length && parsed.loose.length <= 18) {
    const item = conversation.pickedItem;
    if (/公開|いつ|何日|日付|投稿|アップ/.test(parsed.raw) && !/誰|だれ/.test(parsed.raw)) {
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "videoDate", { text: `「${item.label}」の公開日は${formatQaDate(item.date)}です（YouTube 出演図鑑）。`, pickedItem: item, evidence: [evidence("YouTube 出演図鑑")] }) };
    }
    if (/誰|だれ|出て(い)?る|出演|メンバー/.test(parsed.raw) && (item.memberIds ?? []).length) {
      // 「一緒に出ているのは？」「ほかに出ているのは？」：前に聞いた人（動画を探した人）を除く
      const asked = /一緒に|いっしょに|ほかに|他に/.test(parsed.raw) ? new Set((conversation.dialog?.turns ?? []).slice(0, 3).flatMap((turn) => parseQuestion(turn.effectiveQuestion ?? turn.question ?? "").memberIds)) : new Set();
      const members = item.memberIds.filter((id) => !asked.has(id)).map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
      if (!members.length) {
        const all = item.memberIds.map((id) => nameOf(id)).filter(Boolean);
        return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "videoMembers", { text: `「${item.label}」に、ほかに出演しているメンバーの記録はありません（出演の記録は${all.join("・")}です）。`, pickedItem: item, evidence: [evidence("YouTube 出演図鑑")] }) };
      }
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "videoMembers", {
        text: `「${item.label}」に${asked.size ? "一緒に" : ""}出演しているのは、${members.map((member) => member.name).join("・")}です（YouTube 出演図鑑の記録）。`,
        answerMemberIds: members.map((member) => member.id),
        resultSet: members.length >= 2 ? makeResultSet("member", `「${item.label}」の出演メンバー`, memberItems(members), "given") : null,
        pickedItem: item,
        evidence: [evidence("YouTube 出演図鑑")],
      }) };
    }
  }
  // 【R18】前に選んだ音楽番組の回で歌った曲（「その番組でもう1曲歌ったのは？」「その回でほかに歌った曲は？」）
  if (conversation.pickedItem?.type === "tv" && /歌|披露|曲/.test(parsed.raw) && /その(番組|回|とき|日|放送)|そこで|同じ(回|日|番組)/.test(parsed.raw) && !parsed.songIds.length) {
    const item = conversation.pickedItem;
    const previousSongId = conversation.lastAnswerSongId ?? null;
    const excludeTitle = /もう1曲|もう一曲|ほかに|他に|ほかの|他の/.test(parsed.raw) ? (SONG_BY_ID.get(previousSongId)?.title ?? (conversation.refTurns?.[0]?.topic ?? []).filter((ref) => ref.type === "song").map((ref) => SONG_BY_ID.get(ref.id)?.title)[0] ?? null) : null;
    const songs = (item.songs ?? []).filter((title) => !excludeTitle || title !== excludeTitle);
    const attribute = /センター|誰が歌|何枚目|発売|カップリング|作詞|作曲/.exec(parsed.raw);
    if (attribute && songs.length === 1) return { kind: "rewrite", texts: [`「${songs[0]}」の${parsed.raw.normalize("NFKC").slice(parsed.raw.normalize("NFKC").indexOf(attribute[0]))}`], note: `前の答えの番組（${formatQaDate(item.date)}の「${item.label}」）で歌った「${songs[0]}」について答えています。` };
    return { kind: "answerText", answer: songs.length
      ? result(QA_STATUS.ANSWER, "musicTvQuery", { text: `${formatQaDate(item.date)}の「${item.label}」で${excludeTitle ? `「${excludeTitle}」のほかに` : ""}歌った曲は、${songs.map((title) => `「${title}」`).join("・")}です。`, contextNote: `前の答えの番組（${formatQaDate(item.date)}の「${item.label}」）について答えています。`, answerSongId: songs.length === 1 ? SONGS.find((song) => song.title === songs[0])?.id ?? null : null, evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")] })
      : notFound("musicTvQuery", `${formatQaDate(item.date)}の「${item.label}」で${excludeTitle ? "ほかに" : ""}歌った曲は、登録されていません。`, { reason: "noData" }) };
  }
  // 【R17】参照の層：答えを作ったときに記録した参照（データの id）から、「その2人」「その子」「その曲」「そのCM」「何の役？」「何曜日？」を決める
  // 【R18】「その中で堺雅人と共演したのは？」：前の答えに一覧があり「その中で」と聞かれたら、確かめる前に一覧の絞り込みを試す
  if (/^(じゃあ|では)?[、,\s]*(その中|そのうち|この中)/.test(parsed.raw.normalize("NFKC").trim()) && (conversation.lastResultSet?.items?.length ?? 0) >= 2 && !["member", "song"].includes(conversation.lastResultSet.type)) {
    const op = detectResultOp(parsed.raw, conversation.lastResultSet, { memberIds: parsed.memberIds, year: parsed.year ?? null, hasOtherEntity: false });
    if (op?.terms?.length && applyResultOp(conversation.lastResultSet, op).items.length) return { kind: "resultOp", op: { ...op, raw: parsed.raw } };
  }
  // 【R27】直前の答えが曲を1つ選んだ（人ではない）ときの「そっちのMVのロケ地は？」「そっちのセンターは？」：その曲
  const lastAnsweredTurn = (conversation.dialog?.turns ?? []).find((turn) => turn.status === QA_STATUS.ANSWER);
  const lastPickedSong = lastAnsweredTurn && (lastAnsweredTurn.frame?.byKind?.songs ?? []).length === 1 && !(lastAnsweredTurn.frame?.byKind?.members ?? []).length ? lastAnsweredTurn.frame.byKind.songs[0] : null;
  if (lastPickedSong && SONG_BY_ID.has(lastPickedSong) && !parsed.memberIds.length && !parsed.songIds.length && /^(じゃあ|では)?[、,\s]*(そっち|そちら)(の|は|って)/.test(parsed.raw.normalize("NFKC").trim())) {
    const song = SONG_BY_ID.get(lastPickedSong);
    return { kind: "rewrite", texts: [`${song.title}の${parsed.raw.replace(/^.*?(そっち|そちら)(の|は|って)?/, "")}`], note: `前の答えの曲「${song.title}」について答えています。` };
  }
  const referred = resolveRefFollowUp(parsed, conversation, todayForActivities);
  if (referred) return referred;
  // 【R17】週・月・日の言葉だけ（「先週は？」）：前の質問の週・月・日の言葉を入れ替える
  const bareRange = /^(じゃあ|じゃ|では|なら|あと)?[、,\s]*(今週|先週|来週|再来週|今月|先月|来月|今日|明日|昨日|あさって|明後日)(の|は|って|も|なら)*(どう)?[？?]?$/.exec(parsed.raw.normalize("NFKC").trim());
  const rangeWords = /今週|先週|来週|再来週|今月|先月|来月|今日|明日|昨日|あさって|明後日/;
  const rangeQuestion = bareRange ? [conversation.lastQuestion, ...(conversation.refTurns ?? []).slice(0, 3).map((turn) => turn.question)].find((question) => question && rangeWords.test(question)) : null;
  if (bareRange && rangeQuestion) {
    return { kind: "rewrite", texts: [rangeQuestion.normalize("NFKC").replace(rangeWords, bareRange[2])], note: `前の質問（${rangeQuestion}）の期間を「${bareRange[2]}」にして答えています。` };
  }
  const bareType = /^(じゃあ|じゃ|では|なら|あと)?[、,\s]*(Type|タイプ|TYPE)[-\s]?([A-Za-z])(は|って|の方は|のほうは|も)?[？?]?$/i.exec(parsed.raw.normalize("NFKC").trim());
  if (bareType && conversation.lastQuestion && /(Type|タイプ|TYPE)[-\s]?[A-Za-z]/i.test(conversation.lastQuestion)) {
    return { kind: "rewrite", texts: [conversation.lastQuestion.normalize("NFKC").replace(/(Type|タイプ|TYPE)[-\s]?[A-Za-z]/i, `Type-${bareType[3].toUpperCase()}`)], note: `前の質問の TYPE を「Type-${bareType[3].toUpperCase()}」にして答えています。` };
  }
  // 【R16】「そのとき何歌った？」：前に選んだ音楽番組の出演の曲
  if (conversation.pickedItem?.type === "tv" && /歌|披露|曲/.test(parsed.raw) && !parsed.songIds.length && parsed.loose.length <= 16) {
    const item = conversation.pickedItem;
    return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "musicTvQuery", { text: item.songs?.length ? `${formatQaDate(item.date)}の「${item.label}」で歌った曲は、${item.songs.map((title) => `「${title}」`).join("・")}です。` : `${formatQaDate(item.date)}の「${item.label}」の披露曲は、登録されていません。`, contextNote: `前に選んだ「${item.label}」（${formatQaDate(item.date)}）について答えています。`, evidence: [evidence("音楽番組の出演記録（披露曲が確認できたもの）")] }) };
  }
  // 【R16】「2人のうち卒業してるのはどっち？」：前の答えの人たちから選ぶ
  // 【R23】前の答えの人たちを指す言葉が無い、それだけで読める質問（「誕生日が1月にあるメンバーって誰？」）は、前の答えから選ばない
  if ((conversation.lastAnswerMemberIds ?? []).length >= 2 && /どっち|どちら|どの人|誰/.test(parsed.raw) && !parsed.memberIds.length && (/その|この|うち|中で|なか|どっち|どちら|どの人|[2-9２-９]人|二人|ふたり|三人/.test(parsed.raw) || parsed.loose.length <= 10)) return { kind: "memberChoice", memberIds: conversation.lastAnswerMemberIds };
  // 【R16】「じゃあそっちの卒コンの会場は？」：前の答えの人
  if (conversation.lastAnswerMemberId && !parsed.memberIds.length && /そっち|そちら|その方(の|は|って)/.test(parsed.raw)) {
    const name = nameOf(conversation.lastAnswerMemberId);
    return { kind: "rewrite", texts: [`${name}の${parsed.raw.replace(/^.*?(そっち|そちら|その方)(の|は|って)?/, "")}`], note: `前の答えの「${name}」について答えています。` };
  }
  // 【R16】「そのシングルにほかに入ってる曲は？」「そのアルバムの表題曲は？」「そのシングルの表題曲のセンター誰？」：前の答えの作品
  // 前の話題が曲なら、その曲の入っている作品
  // 【R27】話題が曲・作品でなくても、直前の答えが1曲を選んだ（「テレビでいちばん多く歌った曲」）ときは、その曲の作品
  const workOfTopic = conversation.subject?.kind === QA_SUBJECT_KIND.WORK ? WORK_BY_ID.get(conversation.subject.ids?.[0]) : conversation.subject?.kind === QA_SUBJECT_KIND.SONG ? workOfSong(SONG_BY_ID.get(conversation.subject.ids?.[0]) ?? {}) : conversation.lastAnswerSongId && (!conversation.subject || conversation.subject.kind === QA_SUBJECT_KIND.MEMBER) ? workOfSong(SONG_BY_ID.get(conversation.lastAnswerSongId) ?? {}) : !conversation.subject && conversation.lastResultSet?.type === "song" && conversation.lastResultSet.items.length === 1 ? workOfSong(SONG_BY_ID.get(conversation.lastResultSet.items[0].songId ?? conversation.lastResultSet.items[0].id) ?? {}) : null;
  if (workOfTopic && /その(シングル|作品|CD|アルバム)|このシングル|このアルバム|同じ(シングル|CD|アルバム|作品)/.test(parsed.raw) && !parsed.songIds.length && !parsed.workIds.length) {
    const work = workOfTopic;
    const titleSong = work ? SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK) : null;
    const note = work ? `前の答えの${cdBonusWorkLabel(work)}「${work.title}」について答えています。` : "";
    if (work && /表題曲/.test(parsed.raw) && titleSong) return { kind: "rewrite", texts: [/センター/.test(parsed.raw) ? `${titleSong.title}のセンター` : `${titleSong.title}の発売日`], note };
    if (work && /入って|収録|曲は|曲って|曲ある|カップリング/.test(parsed.raw)) return { kind: "rewrite", texts: [`${work.title}の収録曲`], note };
    // 【R27】「そのシングルのBillboard初週セールス、枚数でいくつ？」：CD の売上・順位は、その作品の質問として聞き直す
    if (work && /初週|売上|売り上げ|売れ|セールス|枚数|オリコン|ビルボード|Billboard|何位|最高位/i.test(parsed.raw)) return { kind: "rewrite", texts: [`${cdBonusWorkLabel(work)}「${work.title}」の${parsed.raw.normalize("NFKC").replace(/^.*?(その|この|同じ)(シングル|作品|CD|アルバム)(の|って|は|で)?/, "")}`], note };
    if (work && /発売|いつ|何枚目/.test(parsed.raw)) return { kind: "rewrite", texts: [`${work.title}の発売日`], note };
  }
  // 【R16】前の答えの曲順の行の「それ誰が歌ったの？」：その日の歌唱の記録（曲の元の歌唱メンバーではない）
  if (conversation.lastSetlistItem && /誰が歌|だれが歌|誰が歌唱|歌ったの誰|歌ってたの誰|歌った(メンバー|人|の)(は|って)?(誰|だれ)?[？?]?$|歌ってた(メンバー|人)|歌唱メンバー/.test(parsed.raw) && !parsed.memberIds.length && !parsed.songIds.length) return { kind: "setlistSinger", item: conversation.lastSetlistItem };
  // 【R16】前の答えに出た曲（「その曲のセンターは？」「それって何のシングルに入ってる曲？」「それっていつリリースされた？」）
  if (conversation.lastAnswerSongId && !parsed.songIds.length && !parsed.memberIds.length && (/その曲|この曲|その歌|今の曲|それのセンター|^その(センター|発売日|カップリング)/.test(parsed.raw.trim()) || (/^(それ|これ)/.test(parsed.raw.trim()) && SONG_ATTRIBUTE_WORDS.test(parsed.raw)))) {
    const song = SONG_BY_ID.get(conversation.lastAnswerSongId);
    if (song) return { kind: "rewrite", texts: [`${song.title}の${parsed.raw.replace(/^.*?(その曲|この曲|その歌|今の曲|それ|これ)(の|って|は)?/, "")}`], note: `前の答えの曲「${song.title}」について答えています。` };
  }
  // 【R16】選んだライブへの続き（「2日目は？」「アンコールで何やった？」「本編のラストは？」「Blu-rayになってる？」）
  if (conversation.selectedLiveId && !parsed.memberIds.length && !parsed.songIds.length) {
    const show = liveShowByKey(conversation.selectedLiveId);
    const raw = parsed.raw.normalize("NFKC");
    const named = matchLiveShows(raw, {}).shows;
    // 【R18】「アリーナツアー2024の〜」：質問に書かれた年が、選んでいたライブの年と違えば、別のライブの質問
    const yearInRaw = /(20\d{2})/.exec(raw)?.[1];
    const otherYear = Boolean(yearInRaw && show && !String(show.startDate ?? "").startsWith(yearInRaw) && !String(show.endDate ?? "").startsWith(yearInRaw));
    // 【v445】「2回の武道館で、どっちでも歌った曲は？」：選んだライブのほかにも当てはまるライブがあり、2つの公演を聞いている（選んだライブの続きにしない）
    const asksTwoShows = Boolean(show && named.length >= 2 && named.some((entry) => entry.key !== show.key) && /(2|二|両)(回|つ|公演)の|どっちでも|どちらでも|両方(で|とも)/.test(raw));
    const namesOther = otherYear || asksTwoShows || (named.length > 0 && !named.some((entry) => entry.key === show?.key));
    if (show && !namesOther) {
      // 【R27】「じゃあ2日目は？」「なら初日のほうは？」：頭のつなぎの言葉も外して、日の言葉だけかを見る
      const bareDay = dayAsked(raw) && raw.replace(/^(じゃあ|じゃ|では|なら|それなら|あと|で|ちなみに)[、,\s]*/, "").replace(/DAY\s*[12]|[12一二]日目|最終日|初日|昼公演|夜公演|のほう|の方|は|って|[？?、,\s]/gi, "").length <= 1;
      const videoFollow = asksShowVideo(raw) || (["showVideo", "liveVideos", "countdown"].includes(conversation.lastIntent) && /いつ|発売日|何日|どの曲|収録|入って/.test(raw));
      // 曲順の一部（何曲目・アンコールなど）を答えたあとの「2日目は？」は、前の質問の日だけを入れ替える（下の 0e）
      const swapDay = bareDay && conversation.lastPerfId && /曲目|最後|ラスト|アンコール|本編|ユニット|メドレー|何曲|オープニング|初披露|一発目/.test(conversation.lastQuestion ?? "");
      // 【R27】「そのライブまで、今日からあと何日？」「その公演から何日たった？」：日数を聞く続きは、指す言葉をライブの名前にして聞き直す（曲順で答えない）
      if (/あと何日|まで(あと)?何日|何日後|何日前|何日(たった|経った|経過)|から(今日|今)(で|まで)?何日/.test(raw) && /その(ライブ|公演|コンサート|ツアー)|そこ(まで|から)|それ(まで|から)/.test(raw)) {
        const replaced = raw.replace(/その(ライブ|公演|コンサート|ツアー)|そこ(?=まで|から)|それ(?=まで|から)/, show.title).replace(/(まで)[、,\s]*今日から/, "$1");
        return { kind: "rewrite", texts: [replaced], note: `前に選んだライブ「${show.title}」について答えています。` };
      }
      // ライブの名前・会場・日（「卒コンのタイトルは？」「そのライブの会場は？」「その会場で他にやったライブある？」）
      if (/タイトル|名前|ツアー名|ライブ名|公演名|会場|どこで|どこだ|いつ(だ|やっ|あっ|\?|？|$)|日程|何日/.test(raw) && /その(ライブ|公演|会場|とき|時)|そこ|卒コン|タイトル|会場/.test(raw) && !SHOW_FOLLOW_WORDS.test(raw)) return { kind: "showDetail", key: show.key, venueTerms: conversation.selectedVenueTerms ?? [] };
      if (!(swapDay && !videoFollow) && (videoFollow || dayAsked(raw) || SHOW_FOLLOW_WORDS.test(raw))) return { kind: "show", key: show.key, venueTerms: conversation.selectedVenueTerms ?? [] };
    }
  }
  const subject = conversation.subject;
  const ownMember = parsed.memberIds.length > 0 || parsed.ambiguousMembers.length > 0;
  const ownSong = parsed.songIds.length > 0 || parsed.workIds.length > 0;
  const ownEvent = Boolean(findEventAlias(parsed.loose));
  const noOwn = !ownMember && !ownSong && !ownEvent && parsed.loose.length <= 16;
  // 0. 前の答えに出た人（「その子の地元は？」「その人の誕生日は？」）
  if (conversation.lastAnswerMemberId && !ownMember && /その子|その人|その方|彼女|その子の|その人の/.test(parsed.raw)) {
    const name = nameOf(conversation.lastAnswerMemberId);
    return { kind: "rewrite", texts: [`${name}の${parsed.raw.replace(/^.*?(その子|その人|その方|彼女)(の|って|は)?/, "")}`], note: `前の答えの「${name}」について答えています。` };
  }
  // 0a. 前の答えの絞り込み（「いちばん新しいのは？」）：話題が無くても、直前の答えの型で
  if (noOwn && conversation.lastQuestion && REFINE_INTENTS.has(conversation.lastIntent) && REFINE_WORDS.test(parsed.raw)) {
    return { kind: "rewrite", texts: [`${conversation.lastQuestion} ${stripFollowUpLead(parsed.raw)}`], note: `前の質問（${conversation.lastQuestion}）の続きとして答えています。` };
  }
  // 0b. 期間の続き（「12月の予定」→「その後は？」）：同じ長さの次の期間
  if (noOwn && conversation.lastRange && /その後|そのあと|その次|次の月|翌月|それ以降|次は/.test(parsed.raw)) return { kind: "nextRange", range: conversation.lastRange };
  // 0d. 期間の答えの絞り込み（「今週の予定」→「その中でテレビのだけ」）
  const kindInRefine = calendarKindOf(parsed.raw);
  if (noOwn && conversation.lastRange && kindInRefine && /その中|そのうち|だけ|のみ/.test(parsed.raw)) return { kind: "rangeKind", range: conversation.lastRange, category: kindInRefine };
  // 0e. セトリの日の入れ替え（「1日目の最後の曲は？」→「2日目は？」）：前の質問の日だけを入れ替える
  const dayWord = /(DAY\s*[12]|[12一二]日目|最終日|初日)/i.exec(parsed.raw.normalize("NFKC"))?.[1];
  if (noOwn && conversation.lastPerfId && dayWord && conversation.lastQuestion) {
    const previous = conversation.lastQuestion.normalize("NFKC");
    const replaced = /(DAY\s*[12]|[12一二]日目|最終日|初日)/i.test(previous) ? previous.replace(/(DAY\s*[12]|[12一二]日目|最終日|初日)/i, dayWord) : `${previous} ${dayWord}`;
    const own = stripFollowUpLead(parsed.raw).replace(/(DAY\s*[12]|[12一二]日目|最終日|初日)/i, "").replace(/のほう|の方|ほう/g, "").replace(/^[のはって]+/, "").replace(/[？?]$/, "").trim();
    // 【R27】前の質問にライブの名前が無い（「2日目の最後の曲は？」→「じゃあ1日目は？」）ときは、前の公演のライブの名前を頭に足す
    const replacedWithShow = /ライブ|公演|コンサート|周年|ツアー|ANNIVERSARY|LIVE|TOUR|フェス|武道館|アリーナ|スタジアム|ドーム/i.test(replaced) ? replaced : `${setlistPerformanceTitle(conversation.lastPerfId)}の${replaced}`;
    const texts = own.length >= 2 ? [`${setlistPerformanceTitle(conversation.lastPerfId)}の${dayWord}の${own}`] : [replacedWithShow];
    return { kind: "rewrite", texts, note: `前の質問の公演の${dayWord}について答えています。` };
  }
  // 0c. セトリの続き（「アンコールは？」「1曲目は？」）
  if (noOwn && conversation.lastPerfId && /アンコール|本編|オープニング|\d+曲目|一曲目|最初の曲|最後の曲|最後に歌|最後にやった|ラスト|セトリ|セットリスト|曲順|何歌った|何を歌った/.test(parsed.raw)) {
    const label = setlistPerformanceLabel(conversation.lastPerfId);
    if (label) return { kind: "rewrite", texts: [`${label}の${stripFollowUpLead(parsed.raw)}`], note: `前の質問の公演（${label}）について答えています。` };
  }
  // 【v445 qa】「もう一方の表題曲のセンターは？」：2つから1つを選んだあと（3ターンまで）、残りの1つの名前に置きかえて聞き直す
  const pair = conversation.pairChoice;
  const otherWord = /(もう一方|もう片方|もう1つ|もうひとつ|もう一つ|他方|残り)の(ほう|方)?(の)?/.exec(parsed.raw.normalize("NFKC"));
  if (pair && otherWord && (conversation.dialog?.turnCount ?? 0) - pair.at <= 3) {
    const other = pair.items.find((item) => (item.songId ?? item.id) !== pair.pickedId);
    if (other?.label) return { kind: "rewrite", texts: [parsed.raw.normalize("NFKC").replace(otherWord[0], `${other.label}の`)], note: `前に選んだ2つのうち、もう一方（${other.label}）について答えています。` };
  }
  // 【v445 qa】予定（ライブ）の日付・会場を聞いたあとの「2日目にだけ歌った曲は？」「セトリは？」：そのライブの名前を付けて聞き直す
  if (noOwn && subject?.kind === QA_SUBJECT_KIND.EVENT && subject.name && /ライブ|LIVE|CONCERT|コンサート|公演|ツアー|TOUR|フェス/i.test(subject.name) && /セトリ|セットリスト|曲順|曲目|歌った曲|歌われた曲|だけの曲|だけ歌|にだけ|やった曲|披露した曲|何曲/.test(parsed.raw)) {
    return { kind: "rewrite", texts: [`${subject.name}の${stripFollowUpLead(parsed.raw)}`], note: `前の質問のライブ（${subject.name}）について答えています。` };
  }
  if (!subject) return null;
  // 1. 予定の前後（「その前にライブある？」）・会場や時間（「会場はどこ？」）
  if (subject.kind === QA_SUBJECT_KIND.EVENT && subject.date && !ownMember && !ownSong && !ownEvent) {
    const direction = anchorDirection(parsed.raw);
    if (direction === "after" && /その次|次は/.test(parsed.raw)) return { kind: "nextAfter", subject };
    if (direction) return { kind: "anchor", direction, subject };
    if (EVENT_DETAIL_WORDS.test(parsed.raw) && parsed.loose.length <= 16) return { kind: "eventDetail", subject };
  }
  // 1b. 前の答えの絞り込み（「いちばん新しいのは？」「古い順は？」）：前の質問に言葉を足して聞き直す
  if (conversation.lastQuestion && subject.intent && REFINE_INTENTS.has(subject.intent) && REFINE_WORDS.test(parsed.raw) && !ownMember && !ownSong && !ownEvent && parsed.loose.length <= 16) {
    return { kind: "rewrite", texts: [`${conversation.lastQuestion} ${stripFollowUpLead(parsed.raw)}`], note: `前の質問（${conversation.lastQuestion}）の続きとして答えています。` };
  }
  // 1c. 比べる（「じゃあ諸橋沙夏とどっちが高い？」）：今の話題の人と比べる
  if (subject.kind === QA_SUBJECT_KIND.MEMBER && parsed.memberIds.length === 1 && parsed.memberIds[0] !== subject.ids?.[0] && /どっち|どちら|比べ/.test(parsed.raw)) {
    const previousAttribute = /身長|背/.test(conversation.lastQuestion ?? "") ? "身長が" : /何歳|年齢|誕生日/.test(conversation.lastQuestion ?? "") ? "年齢が" : "";
    return { kind: "rewrite", texts: [`${subject.name}と${previousAttribute}${stripFollowUpLead(parsed.raw)}`], note: `前の質問の「${subject.name}」と比べています。` };
  }
  // 2. 話題の入れ替え（「じゃあ佐々木舞香は？」）：前の質問の文の、話題の名前だけを入れ替える
  const bare = bareSubjectText(parsed.raw);
  if (conversation.lastQuestion && subject.term) {
    const sameKind =
      (subject.kind === QA_SUBJECT_KIND.MEMBER && parsed.memberIds.length === 1 && !ownSong) ||
      ((subject.kind === QA_SUBJECT_KIND.SONG || subject.kind === QA_SUBJECT_KIND.WORK) && ownSong && !ownMember) ||
      (subject.kind === QA_SUBJECT_KIND.EVENT && !ownMember && !ownSong);
    const bareName = isBareNameQuestion(parsed, bare) || (subject.kind === QA_SUBJECT_KIND.EVENT && !ownEvent && !parsed.entities.length && bare.length >= 2 && bare.length <= 8 && bare !== parsed.raw.trim() && !/いつ|何|なに|どこ|誰/.test(bare));
    if (sameKind && bareName) {
      const texts = [];
      const suffix = subject.kind === QA_SUBJECT_KIND.EVENT && !ownEvent ? PLACE_SUFFIX.exec(subject.name)?.[1] : null;
      if (suffix && !bare.endsWith(suffix)) texts.push(replaceLoosely(conversation.lastQuestion, subject.term, `${bare}${suffix}`));
      texts.push(replaceLoosely(conversation.lastQuestion, subject.term, bare));
      return { kind: "rewrite", texts, note: `前の質問と同じことを「${bare}」について答えています。` };
    }
  }
  // 【R18】「（出身地の答えのあと）その県の大使もやってるって本当？何て名前？」：今の話題の人の大使の活動
  if (/その(県|都|府|道|市|町|地元)の(観光)?(大使|アンバサダー)/.test(parsed.raw) && subject.kind === QA_SUBJECT_KIND.MEMBER && !ownMember) {
    const name = nameOf(subject.ids?.[0]);
    if (name) return { kind: "rewrite", texts: [`${name}の大使は？`], note: `前の質問の「${name}」の大使の活動について答えています。` };
  }
  // 【R18】「同じ月生まれのメンバーは他にいる？」：今の話題の人と同じ誕生月のメンバー（その人を除く）
  if (/同じ(誕生)?月(生まれ|に生まれ|が誕生日)|誕生月が同じ/.test(parsed.raw) && subject.kind === QA_SUBJECT_KIND.MEMBER && !ownMember) {
    const member = MEMBER_BY_ID.get(subject.ids?.[0]);
    const month = member?.birthday ? Number(member.birthday.slice(5, 7)) : null;
    if (month) {
      const same = MEMBERS.filter((other) => other.id !== member.id && other.birthday && Number(other.birthday.slice(5, 7)) === month && (!/現役|今のメンバー/.test(parsed.raw) || other.status === MEMBER_STATUS.ACTIVE));
      const note = `前の質問の「${member.name}」と同じ${month}月生まれのメンバーを、${member.name}を除いて探しています。`;
      return { kind: "answerText", answer: result(QA_STATUS.ANSWER, "sameBirthMonth", { text: same.length ? `${member.name}と同じ${month}月生まれのメンバーは、${same.map((other) => `${other.name}（${formatQaDate(other.birthday)}）`).join("・")}です。` : `${member.name}と同じ${month}月生まれのメンバーは、ほかにいません（0人・登録上）。`, answerMemberIds: same.map((other) => other.id), answerCount: same.length, contextNote: note }) };
    }
  }
  // 2b. 「同じ出身のメンバーいる？」：今の話題の人と同じ条件で、ほかのメンバーを探す（その人の登録の値を条件にする）
  const sameAttr =/同じ(?:[^\s、。のと]{1,4}?(?:都|道|府|県)(?=出身|の出身))?(?:の)?(出身|県|血液型|星座|メンバーカラー|色)/.exec(parsed.raw);
  if (sameAttr && subject.kind === QA_SUBJECT_KIND.MEMBER && !ownMember) {
    const member = MEMBER_BY_ID.get(subject.ids?.[0]);
    const value = /出身|県/.test(sameAttr[1]) ? (member?.birthplace ? `${member.birthplace}出身` : null) : /血液型/.test(sameAttr[1]) ? member?.bloodType : /星座/.test(sameAttr[1]) ? member?.zodiacSign : member?.memberColor ? `メンバーカラー${member.memberColor.name}` : null;
    // 【R17】その人を除いて、同じ値のメンバー（その人は答えに入れない）
    if (value) {
      const same = MEMBERS.filter((other) => other.id !== member.id && (!/現役|今のメンバー|いまのメンバー/.test(parsed.raw) || other.status === MEMBER_STATUS.ACTIVE) && (/出身|県/.test(sameAttr[1]) ? other.birthplace === member.birthplace : /血液型/.test(sameAttr[1]) ? other.bloodType === member.bloodType : /星座/.test(sameAttr[1]) ? other.zodiacSign === member.zodiacSign : other.memberColor?.name === member.memberColor?.name));
      const note = `前の質問の「${subject.name}」と同じ（${value}）メンバーを、${subject.name}を除いて探しています。`;
      const answer = same.length
        ? result(QA_STATUS.ANSWER, "sameAttribute", { text: `${subject.name}と同じ${value.replace(/出身$/, "の出身")}のメンバーは、${same.map((other) => `${other.name}${other.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}です。`, answerMemberIds: same.map((other) => other.id), resultSet: makeResultSet("member", `${value}のメンバー`, memberItems(same), "given"), contextNote: note, evidence: [evidence("メンバーのデータ")] })
        : result(QA_STATUS.ANSWER, "sameAttribute", { text: `${subject.name}と同じ（${value}）メンバーは、ほかにいません（0人・登録上）。`, answerCount: 0, contextNote: note });
      return { kind: "answerText", answer };
    }
  }
  // 3. 話題の引き継ぎ（「誕生日は？」「それって何枚目？」）
  // 【R18】メンバーの集まりを聞く質問（「関東出身のメンバーは全部で何人？」「O型のメンバーは？」）は、前の人の話題を付けない（話題の切り替え）
  const asksMemberSet = subject.kind === QA_SUBJECT_KIND.MEMBER && /(の|な|で|した|いる|ある)(メンバー|人|子)(は|って|を|が|全員|みんな|で|の中)|メンバー(は)?(全部で|全員|何人)|何人いる|人数/.test(parsed.raw) && !/(その|この|あの)(メンバー|人|子)|同い年|同学年|同じ|ほかに|他に|以外|より|と同|一緒|共演|タメ/.test(parsed.raw);
  // 【R18】「ちなみに18thシングルの表題曲のセンターは？」：番号で CD を書いた質問は、それだけで主語がある（前の人の話題を付けない）
  const ownNumberedWork = Boolean(parsed.workNumber) && /シングル|アルバム/.test(parsed.raw);
  // 【v448 center】「全員の初センター」「表題曲のセンターが多いメンバーは？」は、全員のことを聞いている（前の人の話題を付けない）
  if (asksAllMembersCenter(parsed.raw)) return null;
  if (!asksMemberSet && !ownMember && !ownSong && !ownEvent && !ownNumberedWork && subject.kind !== QA_SUBJECT_KIND.EVENT && hasSubjectIntent(subject.kind, parsed) && !(/今週|来週|今月|来月|先週|先月|今日|明日|昨日/.test(parsed.raw) && /予定|出演/.test(parsed.raw))) {
    const short = parsed.loose.length <= 16 || FOLLOW_LEAD.test(parsed.raw.normalize("NFKC").trim());
    if (short) return { kind: "rewrite", texts: [`${subject.name}の${stripFollowUpLead(parsed.raw)}`], note: `前の質問の「${subject.name}」について答えています。` };
  }
  return null;
}

function monthDayText(dateText) {
  return `${Number(dateText.slice(5, 7))}月${Number(dateText.slice(8, 10))}日`;
}

// 予定の前後：前の答えの予定の日付を基準に、カレンダーをその期間で探す
function answerAnchor(followUp, parsed, today) {
  const { subject, direction } = followUp;
  const raw = parsed.raw.normalize("NFKC");
  const kind = calendarKindOf(raw);
  let from;
  let to;
  if (direction === "before") {
    to = addDays(subject.date, -1);
    from = subject.date > today ? today : addDays(subject.date, -365);
  } else {
    from = addDays(subject.date, 1);
    to = addDays(from, 365);
  }
  const label = `${subject.name}（${monthDayText(subject.date)}）より${direction === "before" ? "前" : "後"}`;
  if (from > to) return notFound("calendar", `${label}の期間がありません（今日が${subject.name}の前日までです）。`);
  const answer = answerCalendarQuestion({ mode: "range", kind, memberId: null, memberIds: [], range: { from, to, label }, concert: kind === "live" && /ライブ|公演|コンサート|ツアー/.test(raw) }, today);
  return result(answer.status, answer.intent, answer);
}

// 予定の会場・時間：ライブの記録（会場・開場／開演の時間）と、カレンダーの予定の名前・時間から。
// question：聞かれた文（時間を聞かれたら時間を先に答える）
function answerEventDetail(subject, today, question = "") {
  const asksTime = /何時|時間|開演|開場|始まる|はじまる|スタート/.test(question);
  // 【R15】「それ何曜日？」：予定の日の曜日（同じ名前の予定が続く日も）
  if (/曜日|何曜/.test(question)) {
    const snapshotDays = (getCalendarSnapshot()?.events ?? []).filter((event) => subject.term && normalizeTerm(event.title).includes(subject.term)).flatMap((event) => event.dates).filter((date) => date >= subject.date && date <= addDays(subject.date, 6));
    let days = [...new Set([subject.date, ...snapshotDays])].sort();
    const weekday = (date) => "日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()];
    // 【R17】初日・最終日・N日目を聞かれたら、その日だけ（曜日は「水曜日」と書く）
    // 【R24】「2DAYSの後半の日」「前半の日」も
    const which = /初日|1日目|一日目|DAY\s*1|前半の日/i.test(question) ? 0 : /最終日|最後の日|後半の日/.test(question) ? days.length - 1 : /2日目|二日目|DAY\s*2/i.test(question) ? 1 : null;
    if (which !== null && days[which]) return result(QA_STATUS.ANSWER, "eventWeekday", { text: `${subject.name}の${/初日|1日目|一日目|DAY\s*1|前半の日/i.test(question) ? "初日" : /最終日|最後の日|後半の日/.test(question) ? "最終日" : "2日目"}は、${formatQaDate(days[which])}（${weekday(days[which])}曜日）です。`, refs: [{ type: "date", id: days[which] }] });
    return result(QA_STATUS.ANSWER, "eventWeekday", { text: `${subject.name}は、${days.map((date) => `${formatQaDate(date)}（${weekday(date)}）`).join("・")}です。`, links: [{ label: "カレンダーで見る", target: { kind: "calendar", date: subject.date } }] });
  }
  const live = LIVE_EVENTS.find((event) => event.startDate <= subject.date && subject.date <= (event.endDate ?? event.startDate));
  const snapshot = getCalendarSnapshot();
  const sameDay = (snapshot?.events ?? []).filter((event) => event.dates.includes(subject.date) && (!subject.term || normalizeTerm(event.title).includes(subject.term) || (live && normalizeTerm(event.title).includes(normalizeTerm(live.title).slice(0, 6)))));
  // 時間：ライブの記録の「開場16:00／開演18:00」と、カレンダーの予定の時間
  const liveTime = /開場\s*\d{1,2}[:：]\d{2}[^。]*?開演\s*\d{1,2}[:：]\d{2}|開演\s*\d{1,2}[:：]\d{2}/.exec(live?.episodeNote ?? "")?.[0] ?? null;
  const eventTimes = sameDay.map((event) => ({ event, time: describeTime(event, subject.date) })).filter((item) => item.time);
  const timeText = liveTime ?? eventTimes[0]?.time ?? null;
  const details = [
    ...(live?.venues ?? []).filter((venue) => !venue.date || venue.date === subject.date || live.venues.length === 1).map((venue) => `会場：${venue.name}${venue.city ? `（${venue.city}）` : ""}`),
    ...sameDay.slice(0, 2).map((event) => `公式の予定：${event.title}${describeTime(event, subject.date) ? `／${describeTime(event, subject.date)}` : ""}`),
    liveTime ? `時間：${liveTime}` : null,
  ].filter(Boolean);
  if (!details.length) return notFound("eventDetail", `${QA_NOT_FOUND_TEXT}${subject.name}の会場・時間は、アプリに登録されていません。`, { reason: "noData", links: [{ label: "公式サイトの SCHEDULE を開く", url: "https://equal-love.jp/schedule/" }] });
  const venue = (live?.venues ?? [])[0]?.name;
  if (asksTime && !timeText) {
    return notFound("eventDetail", `${QA_NOT_FOUND_TEXT}${subject.name}（${formatQaDate(subject.date)}）の時間は、アプリに登録されていません。`, { reason: "noData", details, links: [{ label: "公式サイトの SCHEDULE を開く", url: "https://equal-love.jp/schedule/" }] });
  }
  return result(QA_STATUS.ANSWER, "eventDetail", {
    text: asksTime
      ? `${subject.name}（${formatQaDate(subject.date)}）の時間は、${timeText}です（公式の発表どおり）。`
      : venue ? `${subject.name}（${formatQaDate(subject.date)}）の会場は、${venue}です。` : `${subject.name}（${formatQaDate(subject.date)}）の予定です。`,
    details,
    evidence: [evidence(live ? "ライブの記録・＝LOVEカレンダー（公式 SCHEDULE）" : "＝LOVEカレンダー（公式 SCHEDULE）", { urls: live?.sourceUrls ?? [] })],
    links: [{ label: "カレンダーで見る", target: { kind: "calendar", date: subject.date } }],
  });
}

// ===== 【2026-12-02 R16】前の答えの一覧への操作 =====
function answerResultOp(op, resultSet, today) {
  const { items, order, applied, picked, empty } = applyResultOp(resultSet, op);
  const typeLabel = RESULT_TYPE_LABELS[resultSet.type] ?? "項目";
  const what = applied.length ? applied.join("・") : "";
  const checks = applied.map((entry) => `前の一覧に、${entry}の条件を当てた`);
  if (empty) {
    return notFound("resultFilter", `前の答えの一覧（${resultSet.label}・${resultSet.items.length}件）には、${what}に当てはまる${typeLabel}はありません。`, { reason: "noData", details: ["一覧の外は探していません。一覧に無いものを知りたいときは、条件を入れて聞き直してください。"], resultSet, contextNote: `前の答えの一覧（${resultSet.label}）の中で探しました。`, checks });
  }
  const note = `前の答えの一覧（${resultSet.label}）${what ? `を、${what}で` : "から"}${picked ? "選びました" : "見ています"}。`;
  if (op.count && !picked) {
    const unit = { song: "曲", member: "人", video: "本", live: "件", performance: "公演", work: "作", tv: "回", event: "件" }[resultSet.type] ?? "件";
    return result(QA_STATUS.ANSWER, "resultCount", { text: `前の答えの一覧（${resultSet.label}）${what ? `の${what}` : ""}の${typeLabel}は、${items.length}${unit}です。`, details: items.slice(0, 8).map(itemLine), resultSet: makeResultSet(resultSet.type, `${resultSet.label}${what ? `（${what}）` : ""}`, items, order), contextNote: note, checks });
  }
  // 【R17】選んだ項目を、答えの参照にする（一覧のほかの項目は答えではない）
  if (picked) {
    const pickedAnswer = answerPickedItem(picked, resultSet, note, checks, { raw: op.raw ?? "", today, terms: op.terms ?? [] });
    return { ...pickedAnswer, pickedItem: pickedAnswer.pickedItem ?? picked };
  }
  return result(QA_STATUS.ANSWER, "resultFilter", {
    // 【R18】「Wセンターの曲を除くと？」：センターの人数で絞った（除く条件・Wセンターの条件を使った）
    handled: op.centerCount ? ["negation", "pairCenter"] : [],
    text: `前の答えの一覧（${resultSet.label}）${what ? `を${what}で絞ると` : "は"}、${items.length}件です${order !== "given" ? `（${order === "desc" ? "新しい順" : "古い順"}）` : ""}。`,
    details: items.slice(0, 10).map(itemLine).concat(items.length > 10 ? [`ほか${items.length - 10}件`] : []),
    resultSet: makeResultSet(resultSet.type, `${resultSet.label}${what ? `（${what}）` : ""}`, items, order),
    contextNote: note,
    checks,
  });
}

// 一覧から1つに決まった項目の答え（その項目を、次の質問の話題にする）
// extra：{ raw（質問の文）, today, terms（絞り込みに使った言葉）}
function answerPickedItem(entry, resultSet, note, checks, extra = {}) {
  const base = { resultSet, contextNote: note, checks };
  if (entry.type === "live") {
    const show = liveShowByKey(entry.id);
    const live = LIVE_EVENTS.find((event) => event.id === entry.id);
    // 一覧を会場の言葉で絞って選んだときは、その言葉でツアーの中の公演を選ぶ（「2025年のライブ」→「代々木のは？」）
    const venueTerms = [...(extra.terms ?? []), ...(resultSet.venueTerms ?? [])].filter((term) => !/^\d/.test(term));
    // 選んだうえで、そのライブの曲順・映像も聞いている（「STARフェスでは何歌った？」）
    if (show && extra.raw && (SHOW_FOLLOW_WORDS.test(extra.raw) || asksShowVideo(extra.raw) || dayAsked(extra.raw))) {
      const answer = answerShowFollowUp({ key: show.key, venueTerms }, { lastPerfId: null, lastIntent: null }, extra.today, extra.raw);
      return result(answer.status, answer.intent, { ...answer, contextNote: `${note}そのライブについて答えています。`, checks, venueTerms });
    }
    const described = show ? describeShow(show, extra.today ?? todayForActivities) : null;
    return result(QA_STATUS.ANSWER, "resultPick", {
      ...base,
      selectedLiveId: entry.id,
      venueTerms,
      subjectDate: entry.date,
      subjectLabel: entry.label,
      text: described?.text ?? `「${entry.label}」です（${formatResultDate(entry.date)}${entry.endDate && entry.endDate !== entry.date ? `〜${formatResultDate(entry.endDate)}` : ""}${entry.venue ? `・${entry.venue}` : ""}）。`,
      details: [...(described?.details ?? []), live?.episodeNote ?? null].filter(Boolean),
      links: live ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: entry.id } }] : [],
    });
  }
  if (entry.type === "song") {
    const song = SONG_BY_ID.get(entry.songId ?? entry.id);
    // 選んだうえで、その曲のことも聞いている（「一番上のやつのカップリングは？」「その中で一番新しいのはいつ発売？」）
    const attribute = extra.raw ? /カップリング|収録曲|何枚目|発売日|いつ発売|いつ出た|センターは|センター誰|誰がセンター/.exec(extra.raw.normalize("NFKC"))?.[0] : null;
    // 【R18】「その中のユニット曲を歌っているのは誰？」：選んだ曲の歌唱メンバー
    if (song && extra.raw && /(歌って(い)?る|歌唱(している|した)?|歌う|歌った)(の|人|メンバー|子)?(は|って)?(誰|だれ)/.test(extra.raw.normalize("NFKC"))) {
      const singers = (song.members ?? []).length ? song.members : null;
      if (singers) return result(QA_STATUS.ANSWER, "resultPick", { ...base, subjectSongId: song.id, answerSongId: song.id, answerMemberIds: singers.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean), text: `「${song.title}」を歌っているのは、${singers.join("・")}です。`, contextNote: `${note}「${song.title}」の歌唱メンバーを答えています。`, checks });
    }
    if (song && attribute) {
      const rewritten = `${song.title}の${attribute}`;
      const follow = decide(parseQuestion(rewritten), extra.today ?? todayForActivities);
      if (follow.status === QA_STATUS.ANSWER) return result(follow.status, follow.intent, { ...follow, contextNote: `${note}「${song.title}」の${attribute}を答えています。`, checks, answerSongId: song.id, subjectSongId: song.id });
    }
    if (song) {
      const centerId = song.center?.length === 1 ? MEMBERS.find((member) => member.name === song.center[0])?.id ?? null : null;
      return result(QA_STATUS.ANSWER, "resultPick", {
        ...base,
        subjectSongId: song.id,
        answerSongId: song.id,
        answerMemberId: centerId,
        text: `「${song.title}」です（${song.single}・${formatQaDate(song.releaseDate)}）。${song.center?.length ? `センターは${song.center.join("・")}です。` : ""}`,
        links: [songLink(song.id)],
      });
    }
  }
  if (entry.type === "member") {
    return result(QA_STATUS.ANSWER, "resultPick", { ...base, pickedMemberId: entry.id, answerMemberId: entry.id, text: `${entry.label}です。`, links: [memberLink(entry.id)] });
  }
  if (entry.type === "work") {
    const work = WORK_BY_ID.get(entry.id);
    const titleSong = work ? SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK) : null;
    // 選んだうえで、その作品のことも聞いている（「その中で一番新しいのの収録曲は？」）
    if (work && extra.raw && /収録曲|入ってる曲|何が入|カップリング/.test(extra.raw)) {
      const tracks = answerTracks(work);
      return result(tracks.status, tracks.intent, { ...tracks, contextNote: `${note}その作品の収録曲です。`, checks });
    }
    return result(QA_STATUS.ANSWER, "resultPick", {
      ...base,
      subjectWorkId: entry.id,
      answerSongId: titleSong?.id ?? null,
      text: `${entry.label}です（${formatResultDate(entry.date)}発売）。${titleSong?.center?.length ? `表題曲のセンターは${titleSong.center.join("・")}です。` : ""}`,
      links: work ? [workLink(work.workId)] : [],
    });
  }
  if (entry.type === "event") {
    return result(QA_STATUS.ANSWER, "resultPick", { ...base, subjectDate: entry.date, subjectLabel: entry.label, text: `${formatQaDate(entry.date)}の「${entry.label}」です。`, links: [{ label: "カレンダーで見る", target: { kind: "calendar", date: entry.date } }, ...(entry.url ? [{ label: "公式の予定を開く", url: entry.url }] : [])] });
  }
  if (entry.type === "tv" && entry.songs) {
    return result(QA_STATUS.ANSWER, "resultPick", { ...base, pickedItem: entry, text: `${formatQaDate(entry.date)}の「${entry.label}」です。${entry.songs.length ? `歌った曲は${entry.songs.map((title) => `「${title}」`).join("・")}です。` : ""}` });
  }
  if (entry.type === "performance") {
    const show = liveShowOfPerformance(entry.id);
    // 選んだうえで、その公演の曲順も聞いている（「その中で一番新しい公演の1曲目は？」）
    if (show && extra.raw && SHOW_FOLLOW_WORDS.test(extra.raw)) {
      const answer = answerShowFollowUp({ key: show.key, venueTerms: [] }, { lastPerfId: entry.id, lastIntent: null }, extra.today, extra.raw);
      return result(answer.status, answer.intent, { ...answer, contextNote: `${note}その公演について答えています。`, checks });
    }
    return result(QA_STATUS.ANSWER, "resultPick", { ...base, subjectPerfId: entry.id, selectedLiveId: show?.key ?? null, text: `${entry.label}（${formatQaDate(entry.date)}）です。` });
  }
  return result(QA_STATUS.ANSWER, "resultPick", { ...base, text: `${itemLine(entry, 0).replace(/^1\. /, "")}です。` });
}

function answerShowCompare(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  if (!/どっち|どちら/.test(raw) || !/先|早|後|あと|新しい|古い|最近|最初/.test(raw) || parsed.memberIds.length || parsed.songIds.length) return null;
  const sides = raw.replace(/(どっち|どちら).*$/, "").split(/と(?!う)/);
  if (sides.length !== 2) return null;
  const asksLater = /後|あと|新しい|最近/.test(raw);
  // それぞれの側のライブ（2つ以上なら、「新しい」は一番新しいもの・「先」は一番古いもの）
  const picked = sides.map((side) => matchLiveShows(`${side}のライブ`, {}).shows.filter((show) => show.startDate <= "9999"));
  if (picked.some((list) => !list.length || list.length > 6)) return null;
  const [a, b] = picked.map((list) => list.slice().sort((x, y) => x.startDate.localeCompare(y.startDate)).at(asksLater ? -1 : 0));
  if (a.key === b.key) return null;
  const earlier = a.startDate <= b.startDate ? a : b;
  const later = earlier === a ? b : a;
  const pick = asksLater ? later : earlier;
  return result(QA_STATUS.ANSWER, "showCompare", {
    text: `${asksLater ? (/新しい|最近/.test(raw) ? "新しい" : "あと") : "先"}なのは「${pick.title}」（${formatQaDate(pick.startDate)}${pick.startDate > today ? "・予定" : ""}）です。`,
    details: [a, b].map((show) => `${show.title}：${formatQaDate(show.startDate)}${show.endDate !== show.startDate ? `〜${formatQaDate(show.endDate)}` : ""}${show.startDate > today ? "（予定）" : ""}`),
    evidence: [liveEvidence()],
  });
}

// 【R16】会場・名前・種類で探すライブの一覧。1つなら、それを選んだライブにする（年だけの質問は answerLivesInYear）
function answerShowList(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  // 会場で何回（「武道館って何回やった？」）は、ライブの言葉が無くてもライブの数
  if (!/ライブ|公演|コンサート|フェス|ツアー|卒コン|ステージ/.test(raw) && !(/何回|何度/.test(raw) && /やった|立った|行った|公演/.test(raw)) && !(/最初の|初めての|はじめての|初の|最後の|この前の|前回の|初めて|はじめて|最初に/.test(raw) && findEventAlias(normalizeQuestion(raw)))) return null;
  if (/何時|開演|開場|チケット|次の|今後|これから|予定|あと何日|まで何日|倍率|グッズ/.test(raw)) return null;
  const asksCount = /何回|何件|何本|何度|何公演/.test(raw);
  // 最初の・最後の（この前の）：その会場・種類のライブの、いちばん古い／新しい（開催済み）もの
  const pickFirst = /最初の|初めての|はじめての|一番最初の|初の|初めて|はじめて|最初に/.test(raw);
  const pickLast = /最後の|この前の|前回の|一番最近の|最近の|直近の|一番新しい|いちばん新しい|最新の/.test(raw);
  const asksWhen = /いつ/.test(raw);
  const asksAnniversary = /何周年/.test(raw);
  if (parsed.songIds.length || (parsed.memberIds.length && !/卒業|卒コン/.test(raw))) return null;
  const { shows: named, terms, residual } = matchLiveShows(raw, { memberNames: parsed.memberIds.map(nameOf) });
  // ライブを探す以外の条件（「映像化されてる」「初披露された曲」「行ったことある」）が残っていれば、一覧で答えない（条件を落とさない）
  if (!named.length || residual) return null;
  const year = parsed.year ?? yearFromWords(raw, today);
  const shows = year ? named.filter((show) => show.search.includes(normalizeTerm(`${year}年`))) : named;
  const evidenceList = [liveEvidence(), evidence(`ライブのセットリスト（公式・報道で曲順を確かめた${SETLIST_PERFORMANCES.length}公演）`)];
  if (!shows.length) return notFound("showList", `${year}年に、当てはまるライブはアプリに登録されていません。`, { reason: "noData", evidence: evidenceList });
  if (pickFirst || pickLast || asksWhen || asksAnniversary) {
    // 【R17】会場の言葉で選んだときは、その会場の公演の日で並べる（ツアーの初日ではなく、その会場に立った日）
    const venueDateOf = (show) => (terms.length ? show.venues.filter((venue) => terms.some((term) => normalizeTerm(venue.name).includes(term))).map((venue) => venue.date).filter(Boolean).sort()[0] : null) ?? show.startDate;
    const held = shows.filter((show) => venueDateOf(show) <= today).sort((a, b) => venueDateOf(a).localeCompare(venueDateOf(b)));
    // これからのライブの「いつ」は、カレンダーの答え方（開演時間など）に任せる
    if (asksWhen && !pickFirst && !pickLast && !held.length) return null;
    const pool = held.length ? held : shows;
    const target = pickFirst ? pool[0] : pickLast ? pool.at(-1) : pool.length === 1 ? pool[0] : null;
    if (!target) {
      if (asksAnniversary) return null;
      return result(QA_STATUS.ANSWER, "showList", { text: `当てはまるライブは${pool.length}件です（ライブの記録・曲順の記録から）。`, details: pool.map((show) => `${show.title}（${formatQaDate(show.startDate)}${show.endDate !== show.startDate ? `〜${formatQaDate(show.endDate)}` : ""}）`), resultSet: Object.assign(makeResultSet("live", "当てはまるライブ", liveShowItems(pool), "asc"), { venueTerms: terms }), evidence: evidenceList });
    }
    const anniversary = /(\d{1,2})(ST|ND|RD|TH)\s*ANNIVERSARY/i.exec(target.title)?.[1] ?? /(\d{1,2})周年/.exec(target.title)?.[1];
    if (asksAnniversary && !anniversary) return null;
    const described = describeShow(target, today);
    return result(QA_STATUS.ANSWER, "showList", { ...described, text: asksAnniversary ? `「${target.title}」は、${anniversary}周年のライブです（${formatQaDate(target.startDate)}${target.endDate !== target.startDate ? `〜${formatQaDate(target.endDate)}` : ""}）。` : (() => {
      const venue = terms.length ? target.venues.find((entry) => terms.some((term) => normalizeTerm(entry.name).includes(term))) : null;
      const lead = venue && venue.date !== target.startDate && (pickFirst || pickLast) ? `${pickFirst ? "初めて" : "最後に"}${venue.name}で公演したのは${formatQaDate(venue.date)}で、` : "";
      return `${lead}${pickFirst ? "（アプリに登録されているライブの中で）最初の" : pickLast ? "いちばん新しい（開催日を過ぎた）" : ""}${described.text}`;
    })(), selectedLiveId: target.key, venueTerms: terms, subjectLabel: target.title, evidence: evidenceList, links: target.liveId ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: target.liveId } }] : [] });
  }
  // 何回：登録されているライブの数（日・公演の数ではなく、ライブのまとまりの数。範囲を書く）
  if (asksCount) {
    const counted = shows.filter((show) => show.startDate <= today);
    const multiDay = counted.some((show) => new Set([...show.perfs.map((perf) => perf.date), ...show.unverified.map((entry) => entry.date)]).size >= 2);
    return result(QA_STATUS.ANSWER, "showCount", {
      text: `アプリに登録されているライブで当てはまるのは${counted.length}件です（ライブの記録・曲順の記録から。登録していない公演は数えていません）。`,
      details: [...counted.map((show) => `${show.title}（${formatQaDate(show.startDate)}${show.endDate !== show.startDate ? `〜${formatQaDate(show.endDate)}` : ""}）`), shows.length > counted.length ? `このほか、これからの予定：${shows.filter((show) => show.startDate > today).map((show) => show.title).join("・")}` : null, multiDay ? "1つのライブで2日以上やったものも、1件と数えています。" : null].filter(Boolean),
      resultSet: makeResultSet("live", "当てはまるライブ", liveShowItems(counted), "asc"),
      evidence: evidenceList,
    });
  }
  if (shows.length === 1) {
    const described = describeShow(shows[0], today);
    return result(QA_STATUS.ANSWER, "showList", { ...described, selectedLiveId: shows[0].key, venueTerms: terms, subjectLabel: shows[0].title, evidence: evidenceList, links: shows[0].liveId ? [{ label: "ライブページで見る", target: { kind: "liveHub", view: "history", liveId: shows[0].liveId } }] : [] });
  }
  const resultSet = makeResultSet("live", "当てはまるライブ", liveShowItems(shows), "asc");
  resultSet.venueTerms = terms;
  return result(QA_STATUS.ANSWER, "showList", {
    text: `当てはまるライブは${shows.length}件です（ライブの記録・曲順の記録から）。`,
    details: shows.slice(0, 10).map((show) => `${show.title}（${formatQaDate(show.startDate)}${show.endDate !== show.startDate ? `〜${formatQaDate(show.endDate)}` : ""}${show.venues.length ? `・${show.venues.map((venue) => venue.name).slice(0, 2).join("・")}` : ""}）${show.startDate > today ? "※予定" : ""}`),
    resultSet,
    evidence: evidenceList,
    links: [],
  });
}

// 【R16】選んだライブの名前・会場・日。「その会場で他にやったライブ」は、同じ会場のほかのライブ
function answerShowDetail(followUp, rawText, today) {
  const show = liveShowByKey(followUp.key);
  if (!show) return unknownResult(parseQuestion(rawText));
  const raw = rawText.normalize("NFKC");
  const note = `前に選んだライブ「${show.title}」について答えています。`;
  const venues = show.venues.filter((venue) => !followUp.venueTerms?.length || followUp.venueTerms.some((term) => normalizeTerm(venue.name).includes(term)));
  const venueList = (venues.length ? venues : show.venues).map((venue) => venue.name);
  if (/他|ほか|別の/.test(raw) && /会場|そこ/.test(raw)) {
    const venueWords = venueList.map((name) => normalizeTerm(name.replace(/[（(].*$/, "").replace(/第一体育館|大ホール|ホール$/, "")).slice(0, 8)).filter((word) => word.length >= 2);
    const others = LIVE_SHOWS_FOR_QA().filter((entry) => entry.key !== show.key && venueWords.some((word) => entry.search.includes(word)));
    if (!others.length) return notFound("showDetail", `「${venueList[0] ?? "その会場"}」でのほかのライブは、アプリに登録されていません。`, { reason: "noData", contextNote: note, selectedLiveId: show.key });
    return result(QA_STATUS.ANSWER, "showDetail", { text: `「${venueList[0]}」では、ほかに${others.length}件のライブが登録されています。`, details: others.map((entry) => `${formatQaDate(entry.startDate)}：${entry.title}`), resultSet: makeResultSet("live", `${venueList[0]}のほかのライブ`, liveShowItems(others), "asc"), contextNote: note });
  }
  const described = describeShow(show, today);
  if (/会場|どこ/.test(raw)) return result(QA_STATUS.ANSWER, "showDetail", { text: venueList.length ? `「${show.title}」の会場は${venueList.join("・")}です。` : `「${show.title}」の会場は、ライブの記録に登録されていません。`, details: described.details, contextNote: note, selectedLiveId: show.key, venueTerms: followUp.venueTerms ?? [] });
  return result(QA_STATUS.ANSWER, "showDetail", { ...described, contextNote: note, selectedLiveId: show.key, venueTerms: followUp.venueTerms ?? [] });
}

// 【R16】選んだライブへの続きの質問（js/qaLiveShows.js）。曲順・映像商品
const SHOW_FOLLOW_WORDS = /セトリ|セットリスト|曲順|何歌|何を歌|なに歌|何やった|なにやった|何曲|曲目|一曲目|最初の曲|最後の曲|最後に(歌|やっ|披露)|ラスト|アンコール|本編|オープニング|ユニット|メドレー|初披露|一発目/;
// 曲のことを聞く言葉（「それって何のシングルに入ってる曲？」「それっていつリリースされた？」）
const SONG_ATTRIBUTE_WORDS = /センター|シングル|アルバム|収録|発売|リリース|何枚目|カップリング|表題曲|いつ出た|何年に出|何年|出た|入ってる|何に入|ライブで|ライブでやった|歌った|披露|誰が歌|歌唱/;

// 【R22】続いた日の予定から「初日」「N日目」「最終日」の1日を選ぶ（同じ名前で、日が4日以内に続くときだけ）
function pickEventDay(rawText, refs) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const nth = /([1-4])日目|DAY\s*([1-4])/i.exec(raw);
  // 【R24】「2DAYSの後半の日」「前半の日」：2日間の予定の後の日・前の日
  const wantFirst = /初日|一日目|前半の日|前の日のほう|先の日/.test(raw);
  const wantLast = /最終日|千秋楽|後半の日|後の日|あとの日|2日目の方/.test(raw);
  if (!nth && !wantFirst && !wantLast) return null;
  const events = refs.filter((ref) => ref.type === "event" && /^\d{4}-\d{2}-\d{2}$/.test(ref.data?.date ?? ""));
  const dates = [...new Set(events.map((ref) => ref.data.date))].sort();
  if (dates.length < 2 || dates.length > 4) return null;
  const titles = new Set(events.map((ref) => String(ref.data.title ?? "").slice(0, 12)));
  const span = Math.round((Date.parse(`${dates[dates.length - 1]}T00:00:00Z`) - Date.parse(`${dates[0]}T00:00:00Z`)) / 86400000);
  if (titles.size !== 1 || span > 3) return null;
  const index = wantFirst ? 0 : wantLast ? dates.length - 1 : Number(nth[1] ?? nth[2]) - 1;
  if (index >= dates.length) return null;
  const date = dates[index];
  const ref = events.find((entry) => entry.data.date === date);
  const label = wantFirst ? "初日" : wantLast ? "最終日" : `${index + 1}日目`;
  return { date, ref, text: `「${ref.data.title}」の${label}は、${formatQaDate(date)}（${"日月火水木金土"[new Date(`${date}T00:00:00Z`).getUTCDay()]}）です。` };
}

// 【R22】初日〜最終日が続いた日（4日以内）のライブだけ。ツアー（日が飛ぶ）は日を数えない
function answerShowDays(show, raw) {
  if (!show?.startDate || !show.endDate || /曲|歌|セトリ|披露|映像|円|チケット/.test(raw)) return null;
  const span = Math.round((Date.parse(`${show.endDate}T00:00:00Z`) - Date.parse(`${show.startDate}T00:00:00Z`)) / 86400000) + 1;
  if (!(span >= 1 && span <= 4)) return null;
  const dateAt = (index) => new Date(Date.parse(`${show.startDate}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10);
  const weekday = (iso) => "日月火水木金土"[new Date(`${iso}T00:00:00Z`).getUTCDay()];
  if (/何日間|何日あった|何日やった|何日開催|何日にわたって/.test(raw)) {
    return { text: `「${show.title}」は${span}日間です（${formatQaDate(show.startDate)}${span > 1 ? `〜${formatQaDate(show.endDate)}` : ""}）。`, details: Array.from({ length: span }, (_, index) => `${index + 1}日目：${formatQaDate(dateAt(index))}（${weekday(dateAt(index))}）`) };
  }
  if (!/何月何日|いつ|日付|何日[？?]?$|何曜/.test(raw)) return null;
  const nth = /([1-4１-４])日目|DAY\s*([1-4])/i.exec(raw);
  const index = nth ? Number((nth[1] ?? nth[2]).normalize("NFKC")) - 1 : /初日/.test(raw) ? 0 : /最終日|千秋楽/.test(raw) ? span - 1 : null;
  if (index === null || index >= span) return null;
  const date = dateAt(index);
  return { text: `「${show.title}」の${index + 1}日目は、${formatQaDate(date)}（${weekday(date)}曜日）です。`, answerDate: date, details: [] };
}

function answerShowFollowUp(followUp, conversation, today, rawText) {
  const show = liveShowByKey(followUp.key);
  if (!show) return unknownResult(parseQuestion(rawText));
  const raw = rawText.normalize("NFKC");
  const note = `前に選んだライブ「${show.title}」について答えています。`;
  // 【R22】公演の日（「何日間あった？」「1日目は何月何日？」「最終日は何曜日？」）：ライブの初日〜最終日（続いた日だけ）から
  const days = answerShowDays(show, raw);
  if (days) return result(QA_STATUS.ANSWER, "showDays", { ...days, contextNote: note, selectedLiveId: show.key, evidence: [evidence("ライブの記録（開催日）")] });
  if (asksShowVideo(raw) || (["showVideo", "liveVideos", "countdown"].includes(conversation.lastIntent) && /いつ|発売日|何日|どの曲|収録|入って/.test(raw))) {
    const video = answerShowVideos(show, raw, today);
    return result(video.status, video.intent, { ...video, contextNote: note, selectedLiveId: show.key });
  }
  // 【R23】前の答えが曲・人でも、「その公演」「同じ公演」と言えば、少し前に選んだ公演（そのライブの公演なら）に決める
  const recentPerf = !conversation.lastPerfId && conversation.recentPerfId && /その(公演|ライブ|ステージ|日)|同じ(公演|ライブ|ステージ)/.test(raw) ? conversation.recentPerfId : null;
  const selection = selectShowPerformances(show, raw, { venueTerms: followUp.venueTerms ?? [], lastPerfId: conversation.lastPerfId ?? recentPerf });
  if (!selection.perfs.length) {
    const missing = describeMissingSetlist(show, selection, today);
    return notFound("setlist", missing.text, { reason: missing.reason, details: missing.details, contextNote: note, selectedLiveId: show.key });
  }
  // 初披露・センター・カバー・ソロなど、曲の条件があれば先に（「そこで初披露した曲ある？」）
  const filtered = answerShowSongFilter(show, selection.perfs, raw, parseQuestion(rawText).memberIds.map(nameOf));
  const answer = filtered ?? answerSetlistForPerformances(selection.perfs, raw, today);
  return result(answer.status, answer.intent, { ...answer, contextNote: note, selectedLiveId: show.key });
}

// 【R16】前の答えの人たちから選ぶ（卒業している・年上・年下・背が高い・低い）
function answerMemberChoice(memberIds, rawText, today) {
  const raw = rawText.normalize("NFKC");
  const members = memberIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
  const note = `前の答えの${members.map((member) => member.name).join("・")}から選んでいます。`;
  let picked = null;
  let reason = "";
  // 【R24】「まだ卒業してない」「卒業していない」は今のメンバー（卒業の否定）
  const graduationNegated = /卒業(して|し)?(い)?(ない|なかった|ません)|卒業(前|まだ)|まだ卒業/.test(raw);
  if (/卒業/.test(raw) && !graduationNegated) {
    picked = members.filter((member) => member.status === MEMBER_STATUS.GRADUATED);
    reason = "卒業している";
  } else if (/現役|今も|残って/.test(raw) || graduationNegated) {
    picked = members.filter((member) => member.status === MEMBER_STATUS.ACTIVE);
    reason = "今のメンバー";
  } else if (/年上|お姉さん|早く生まれ|生まれ(が|は)?早|年長/.test(raw) || /年下|若い|遅く生まれ|生まれ(が|は)?遅|年少/.test(raw)) {
    // 【R26】「生まれが早いのは」「生まれが遅いのは」も年上・年下（生まれた日の比べ）
    const older = /年上|お姉さん|早く生まれ|生まれ(が|は)?早|年長/.test(raw);
    const known = members.filter((member) => member.birthday).sort((a, b) => a.birthday.localeCompare(b.birthday));
    if (known.length >= 2) picked = [older ? known[0] : known.at(-1)];
    reason = older ? "年上" : "年下";
  } else if (/背が高|背の高|大きい|低い|小さい/.test(raw)) {
    const known = members.filter((member) => Number.isFinite(member.heightCm)).sort((a, b) => a.heightCm - b.heightCm);
    if (known.length >= 2) picked = [/高|大き/.test(raw) ? known.at(-1) : known[0]];
    reason = /高|大き/.test(raw) ? "背が高い" : "背が低い";
  }
  // 【R21】比べる言葉が無いとき：選ぶ条件（「神奈川出身なのは」「O型なのは」）で、前の答えの人たちを絞る（条件をぜんぶ読めたときだけ）
  if (!picked) {
    const rest = raw.replace(/^(じゃあ|では)?[、,\s]*(その|この|さっきの)?(\d|二|三|四|ふた|さん)?(人|り|人たち)?(の)?(うち|中で|なか|中から)?[、,\s]*/, "");
    const filtered = rest ? filterMembersByQuestion(memberIds, rest, today) : null;
    if (filtered && !filtered.partial) {
      return filtered.list.length
        ? result(QA_STATUS.ANSWER, "memberChoice", { text: `${filtered.list.map((member) => `${member.name}（${filtered.show(member)}）`).join("・")}です。`, answerMemberIds: filtered.list.map((member) => member.id), answerMemberId: filtered.list.length === 1 ? filtered.list[0].id : null, pickedMemberId: filtered.list.length === 1 ? filtered.list[0].id : null, contextNote: `${note.replace(/。$/, "")}（「${filtered.label}」で選びました）。`, evidence: [evidence("メンバーのデータ")] })
        : notFound("memberChoice", `${members.map((member) => member.name).join("・")}の中に、「${filtered.label}」のメンバーはいません（登録上）。`, { reason: "noData", contextNote: note });
    }
  }
  if (!picked) return unknownResult(parseQuestion(rawText));
  if (!picked.length) return notFound("memberChoice", `${members.map((member) => member.name).join("・")}の中に、${reason}メンバーはいません（登録上）。`, { reason: "noData", contextNote: note });
  return result(QA_STATUS.ANSWER, "memberChoice", {
    text: `${reason === "今のメンバー" ? "今もメンバーなの" : `${reason}${/[上下]$/.test(reason) ? "な" : ""}の`}は${picked.map((member) => member.name).join("・")}です。`,
    details: picked.map((member) => `${member.name}：${member.status === MEMBER_STATUS.GRADUATED ? `${member.graduationDate ? `${formatQaDate(member.graduationDate)}に` : ""}卒業` : "今のメンバー"}`),
    answerMemberId: picked.length === 1 ? picked[0].id : null,
    pickedMemberId: picked.length === 1 ? picked[0].id : null,
    // 【R23】比べた相手（選ばなかった人）を「話の中の人」として残す（次の「年下のほうの〜」が、比べた2人から選べるように）
    contextMemberIds: members.filter((member) => !picked.includes(member)).map((member) => member.id),
    contextNote: note,
    evidence: [evidence("メンバーのデータ")],
  });
}

// 前の答えの曲順の行を、その日に歌った人（曲順の記録の注記）。注記が無ければ、曲の歌唱メンバー・センターの登録で答える
function answerSetlistSinger(item) {
  const perf = SETLIST_PERFORMANCES.find((entry) => entry.id === item.perfId);
  const row = perf?.items.find((entry) => entry.order === item.order);
  if (!perf || !row) return unknownResult(parseQuestion("誰が歌った"));
  const note = `前の答えの「${row.title}」（${perf.title}${perf.dayLabel ? `・${perf.dayLabel}` : ""}の${row.order}曲目）について答えています。`;
  // 【R18】注記から、その日に歌った人を答えの人にする（次の「その2人の誕生日は？」）
  const singers = row.note ? singersInNote(row.note) : [];
  if (row.note) return result(QA_STATUS.ANSWER, "setlistSinger", { text: `この日の「${row.title}」は、${row.note.replace(/^歌唱：/, "")}です（曲順の記録の注記）。`, contextNote: note, answerSongId: row.songId ?? null, answerMemberIds: singers, evidence: [evidence("ライブのセットリスト（曲順の記録の注記）")] });
  const song = row.songId ? SONG_BY_ID.get(row.songId) : null;
  if (song?.members?.length) return result(QA_STATUS.ANSWER, "setlistSinger", { text: `「${row.title}」の歌唱メンバー（曲の登録）は${song.members.join("・")}です。この日の歌唱の記録はありません。`, contextNote: note, answerSongId: song.id, evidence: [songEvidence()] });
  return notFound("setlistSinger", `この日の「${row.title}」を誰が歌ったかの記録は、アプリに登録されていません。`, { reason: "noData", details: [song?.center?.length ? `参考：曲の登録のセンターは${song.center.join("・")}です（この日の歌唱の記録ではありません）。` : null].filter(Boolean), contextNote: note });
}

// 答えのあとで、その質問の話題を決める。undefined：今の話題のまま／null：話題を消す（2人以上など、取り違えやすいとき）
function subjectFromAnswer(parsed, answer) {
  if (![QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(answer.status)) return undefined;
  // 【R16】一覧から選んだ曲・メンバー
  if (answer.subjectSongId && SONG_BY_ID.get(answer.subjectSongId)) {
    const song = SONG_BY_ID.get(answer.subjectSongId);
    return { kind: QA_SUBJECT_KIND.SONG, ids: [song.id], name: song.title, term: normalizeTerm(song.title), intent: answer.intent };
  }
  // pickedMemberId：一覧から選んだメンバー（カレンダーの答えの subjectMemberId＝予定の出演者とは別）
  if (answer.pickedMemberId && MEMBER_BY_ID.get(answer.pickedMemberId)) {
    return { kind: QA_SUBJECT_KIND.MEMBER, ids: [answer.pickedMemberId], name: nameOf(answer.pickedMemberId), term: normalizeTerm(nameOf(answer.pickedMemberId)), intent: answer.intent };
  }
  if (answer.subjectDate) {
    const alias = findEventAlias(parsed.loose);
    const term = alias ? alias.askNorm.find((word) => parsed.loose.includes(word)) : null;
    return { kind: QA_SUBJECT_KIND.EVENT, name: answer.subjectLabel ?? "その予定", term: term ?? (answer.intent === "eventByName" ? normalizeTerm(answer.subjectLabel ?? "") : null), date: answer.subjectDate, memberId: answer.subjectMemberId ?? null, eventKind: answer.subjectKindOfEvent ?? null };
  }
  if (answer.subjectWorkId && WORK_BY_ID.get(answer.subjectWorkId)) {
    const work = WORK_BY_ID.get(answer.subjectWorkId);
    return { kind: QA_SUBJECT_KIND.WORK, ids: [work.workId], name: work.title, term: normalizeTerm(work.title), intent: answer.intent };
  }
  if (parsed.memberIds.length >= 2) return null;
  const entity = (kind) => parsed.entities.find((item) => item.kind === kind && item.ids.length === 1);
  if (parsed.memberIds.length === 1 && !parsed.songIds.length) {
    const found = entity("member");
    return { kind: QA_SUBJECT_KIND.MEMBER, ids: parsed.memberIds, name: nameOf(parsed.memberIds[0]), term: found?.term ?? normalizeTerm(nameOf(parsed.memberIds[0])), intent: answer.intent };
  }
  if (parsed.songIds.length === 1 && !parsed.memberIds.length) {
    const song = SONG_BY_ID.get(parsed.songIds[0]);
    const found = entity("song");
    return song ? { kind: QA_SUBJECT_KIND.SONG, ids: [song.id], name: song.title, term: found?.term ?? normalizeTerm(song.title) } : undefined;
  }
  if (parsed.workIds.length === 1 && !parsed.memberIds.length) {
    const work = WORK_BY_ID.get(parsed.workIds[0]);
    const found = entity("work");
    return work ? { kind: QA_SUBJECT_KIND.WORK, ids: [work.workId], name: work.title, term: found?.term ?? normalizeTerm(work.title) } : undefined;
  }
  return undefined;
}

export { createQaConversation, resetQaConversation };

// ===== 【2026-12-02 R15】一部の条件だけで答えを確定しない =====
// 期間で絞れない答え方・1人分しか答えられない答え方なのに、質問に期間・2人以上が入っているとき
const PERIOD_BLIND_INTENTS = new Set(["memberProfile", "songsCenteredBy", "memberActivities", "regulars", "memberRadio", "memberCommercials", "recentCommercials", "memberDrama", "programCast", "songSummary", "memberProfileFields", "member_hobbies", "member_skills", "member_favoriteThings"]);
const SINGLE_MEMBER_INTENTS = new Set([...PERIOD_BLIND_INTENTS, "memberTv", "memberAge", "memberBirthday", "memberColor", "memberBirthplace", "memberHeight", "memberBloodType", "memberJoinDate", "memberJoinReason", "memberPreDebut", "memberGraduation", "member_nicknames", "member_fanName"]);
function guardDroppedConditions(parsed, answer, today) {
  if (answer.status !== QA_STATUS.ANSWER) return answer;
  const raw = parsed.raw.normalize("NFKC");
  const period = extractQaPeriod(raw, today);
  if (period && PERIOD_BLIND_INTENTS.has(answer.intent)) {
    return notFound("droppedCondition", `「${period.label}」で絞って調べる仕組みが無いため、答えを確定しません。`, { reason: "partialCondition", details: ["期間を外して聞くと答えられることがあります。"] });
  }
  if (parsed.memberIds.length >= 2 && SINGLE_MEMBER_INTENTS.has(answer.intent) && !answer.coversAllMembers) {
    // 止める前に、全員が関わる登録の文（個人活動）から探す（「樹愛羅とまいかがアインシュタインと出てる番組」）
    const together = answerMemberText(parsed.memberIds[0], parsed.raw, parsed.entities.map((entity) => entity.term), { withAll: parsed.memberIds, today });
    if (together) return result(together.status, together.intent, together);
    return notFound("droppedCondition", `${parsed.memberIds.map(nameOf).join("と")}を組み合わせて調べる仕組みが無いため、答えを確定しません。`, { reason: "partialCondition", details: ["1人ずつ聞くと答えられることがあります。"] });
  }
  return answer;
}

// 【R16】答えの点検に使う、質問の条件（メンバー・曲・何枚目のシングル・ライブ）と、答えに出てくるはずの名前
function questionConditions(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const conditions = [];
  parsed.memberIds.forEach((id) => conditions.push({ kind: "member", label: nameOf(id), names: [nameOf(id)] }));
  parsed.songIds.slice(0, 2).forEach((id) => {
    const song = SONG_BY_ID.get(id);
    // Overture など特別な曲（曲順の0番）は、条件の名前にしない
    if (song && song.category !== CATEGORY.SPECIAL) conditions.push({ kind: "song", label: song.title, names: [song.title] });
  });
  if (parsed.workNumber && !parsed.songIds.length && /シングル|枚目/.test(raw)) {
    const single = SINGLES.find((entry) => entry.number === parsed.workNumber);
    if (single) conditions.push({ kind: "work", label: `${parsed.workNumber}枚目のシングル`, names: [single.title, `${parsed.workNumber}${parsed.workNumber === 1 ? "st" : parsed.workNumber === 2 ? "nd" : parsed.workNumber === 3 ? "rd" : "th"}シングル`] });
  }
  // 【R18】曲の名前の中の言葉（「ドライブ デート 都内」の「ライブ」）は、ライブの条件にしない
  const rawWithoutSongs = parsed.songIds.reduce((text, id) => text.split(SONG_BY_ID.get(id)?.title ?? "\u0000").join(" "), raw);
  if (/ライブ|公演|コンサート|ツアー|フェス|卒コン/.test(rawWithoutSongs)) {
    const { shows } = matchLiveShows(rawWithoutSongs, { memberNames: parsed.memberIds.map(nameOf) });
    if (shows.length && shows.length <= 3) conditions.push({ kind: "show", label: shows.length === 1 ? shows[0].title : "そのライブ", names: shows.flatMap((show) => [show.title, ...show.venues.map((venue) => venue.name), ...show.perfs.map((perf) => perf.title)]) });
  }
  return conditions;
}

// 【R16】質問から読み取った条件（画面の「根拠」の欄に出す。取り違えに気づけるように）。確かめたとは言わない：読み取っただけ
function understoodConditions(parsed, today) {
  const items = [];
  if (parsed.memberIds.length) items.push(`メンバー：${parsed.memberIds.map(nameOf).join("・")}`);
  if (parsed.songIds.length && parsed.songIds.length <= 3) items.push(`曲：${parsed.songIds.map((id) => quoteTitle(SONG_BY_ID.get(id)?.title ?? "")).join("・")}`);
  else if (parsed.workIds.length === 1) items.push(`作品：「${WORK_BY_ID.get(parsed.workIds[0])?.title ?? ""}」`);
  const period = extractQaPeriod(parsed.raw.normalize("NFKC"), today);
  if (period) items.push(`期間：${period.label}`);
  else if (parsed.year) items.push(`年：${parsed.year}年`);
  // ライブ・日（「IGアリーナの1日目」）
  const raw = parsed.raw.normalize("NFKC");
  if (/ライブ|公演|コンサート|ツアー|フェス|セトリ|セットリスト|卒コン|アンコール|曲目/.test(raw)) {
    const { shows } = matchLiveShows(raw, { memberNames: parsed.memberIds.map(nameOf) });
    if (shows.length === 1) items.push(`ライブ：${shows[0].title}`);
    const day = dayAsked(raw);
    if (day) items.push(`日：${day.kind === "day" ? `${day.n}日目` : day.kind === "part" ? `${day.word}公演` : day.kind === "last" ? "最終日" : "初日"}`);
  }
  return items;
}

// 質問に答える。options.today（日付のテスト用）・options.conversation（会話の続き。createQaConversation で作る。無ければ1問ずつ）
// 【R27】人を言い表す言葉（「最年少メンバー」「リーダー」「一番背が高いメンバー」）が、質問の途中の条件に入っているとき：
// その言葉だけを先に1問として答え、1人に決まれば名前に置きかえて全体を答える（「最年少メンバーが表題曲でセンターを務めたシングル」）
const MEMBER_DESCRIPTOR = /(最年少|最年長|一番年下|一番年上|いちばん年下|いちばん年上|一番若い|いちばん若い|一番背が高い|一番背の高い|いちばん背が高い|一番背が低い|一番背の低い|いちばん背が低い|リーダー|キャプテン)(の)?(メンバー|子|人)?(?=が|の|で|は|って|を|に|と|、)/;
function resolveMemberDescriptor(text, today) {
  const raw = String(text ?? "").normalize("NFKC");
  const found = MEMBER_DESCRIPTOR.exec(raw);
  if (!found) return null;
  const rest = raw.slice(found.index + found[0].length);
  // その言葉そのものを聞いている質問（「最年少メンバーは誰？」「最年長メンバーを教えてください」）は今までどおり
  if (rest.replace(/^(が|の|で|は|って|を|に|と|、)/, "").replace(/(を|は|って|が)?(教えて(ください|ほしい|欲しい)?|知りたい|誰|だれ|ですか|なの|かな|だっけ|になって(い)?る|になった|です)/g, "").replace(/[？?。！!\s]/g, "").length < 5) return null;
  if (/卒業(した)?メンバー(も|を)?含|元メンバー(も|を)?含|歴代|全員の中で|卒業生/.test(raw) || /一番|いちばん|最年|最も/.test(rest)) return null;
  // ほかのグループのリーダーなど（「≠MEのリーダー」）は使わない
  if (/(≠ME|≒JOY|ノイミー|ニアジョイ|ノットイコールミー|ニアリーイコールジョイ)[^、。？?]{0,4}$/i.test(raw.slice(0, found.index))) return null;
  const inner = answerQuestionCore(`${found[0]}は誰？`, { today, noDescriptor: true });
  const ids = [...new Set([inner.answerMemberId, ...(inner.answerMemberIds ?? [])].filter(Boolean))];
  const named = ids.length ? ids : MEMBERS.filter((member) => String(inner.text ?? "").includes(member.name)).map((member) => member.id);
  if (inner.status !== QA_STATUS.ANSWER || named.length !== 1) return null;
  const name = nameOf(named[0]);
  return { text: `${raw.slice(0, found.index)}${name}${raw.slice(found.index + found[0].length)}`, note: `「${found[0]}」は${name}なので、${name}として答えています。` };
}

// 【R27】「その締めの曲」「その幕開けの曲」「そのラストの曲」：曲順の位置の言葉で、前の答えの1曲を指す（ほかの公演の曲順を探さない）。
// 1つの文で続けて聞く読み方（「その幕開けの曲、センターは？」を2段に分ける）より先に、曲名に置きかえる
function resolvePositionPointer(text, conversation) {
  const raw = String(text ?? "").normalize("NFKC");
  const pointer = /(その|この|今の)[、\s]*(締め|締めくくり|しめ|ラスト|最後|トリ|幕開け|オープニング|1曲目|一曲目|頭|1発目|一発目|アンコール(の)?(1曲目|一曲目|最初|最後|ラスト)?)(の|に(歌|やっ|披露し)(った|た))?(曲|ナンバー|歌)/.exec(raw);
  if (!pointer) return null;
  // 指した曲についてさらに聞いているときだけ（「その締めの曲は？」だけなら曲順の質問として今までどおり）
  const after = raw.slice(pointer.index + pointer[0].length);
  if (!/^(、|,|\s|で|の|は|って|を|が)/.test(after) || !/センター|誰|だれ|発売|MV|ミュージックビデオ|歌って|歌う|何枚目|収録|作詞|作曲|ポジション|カップリング|シングル|いつ|何回|ロケ/.test(after)) return null;
  const turn = (conversation.dialog?.turns ?? []).find((entry) => entry.status === QA_STATUS.ANSWER);
  if (!turn) return null;
  const frameSongs = turn.frame?.byKind?.songs ?? [];
  const songId = frameSongs.length === 1 ? frameSongs[0] : conversation.lastAnswerSongId ?? null;
  const song = songId ? SONG_BY_ID.get(songId) : null;
  if (!song) return null;
  return { text: `${raw.slice(0, pointer.index)}「${song.title}」${raw.slice(pointer.index + pointer[0].length)}`.replace(/^[、,\s]+/, ""), note: `「${pointer[0]}」は、前の答えの曲「${song.title}」として答えています。` };
}

// 【R27】都道府県の名前（前の答えの文から県を拾う）
const PREFECTURE_NAMES = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"];

// 【R27】MV の公開日で比べる言い方（「MVの公開が早いのは」「YouTubeにMVが上がったのが早い」「MVが出たのはどっちが先」）。tail：選んだ曲について続けて聞いていること
function readMvCompareAsk(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!/MV|ミュージックビデオ|PV/i.test(raw) || !/公開|上が|出た|アップ|解禁|投稿/.test(raw)) return null;
  const early = /(早|先|古|最初)/.test(raw);
  const late = /(遅|後|あと|新し|最近)/.test(raw);
  if (early === late) return null;
  if (!/どっち|どちら|どれ|ほう|方|一番|いちばん|のは/.test(raw)) return null;
  const tail = /(ほう|方)(の|は)[、,\s]*([^？?]{2,})/.exec(raw)?.[3]?.replace(/[？?]$/, "").trim() ?? null;
  return { dir: early ? "early" : "late", tail: tail && /センター|歌|誰|発売|何枚目|収録|ロケ|撮影|メンバー/.test(tail) ? tail : null };
}

// 【R27】直前の答えの曲（一覧・答えに出た曲）。一覧があれば一覧、無ければ直前のターンの曲
function recentSongPool(conversation) {
  if (conversation.lastResultSet?.type === "song" && conversation.lastResultSet.items.length >= 2) return conversation.lastResultSet.items.map((entry) => entry.songId ?? entry.id).filter((id) => SONG_BY_ID.has(id));
  const turn = (conversation.dialog?.turns ?? []).find((entry) => entry.status === QA_STATUS.ANSWER);
  const ids = [...new Set(turn?.frame?.list?.kind === "songs" ? turn.frame.list.ids ?? [] : turn?.frame?.byKind?.songs ?? [])].filter((id) => SONG_BY_ID.has(id));
  return ids;
}

// 【R27】「（曲）のセンターの誕生日」「Wセンター2人、それぞれどこの県出身」：センターのあとの、メンバーの性質を聞く部分（無ければ null）
function readCenterAttributeTail(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const at = raw.search(/センター/);
  if (at < 0) return null;
  const rest = raw.slice(at).replace(/^(W|ダブル)?センター(を務めた|だった|に立った)?(の)?(子|人|メンバー|方|[0-9二三四]人|ふたり|たち)?(たち)?(が|の|は|って)?[、,\s]*(それぞれ|2人とも|二人とも|ふたりとも|全員)?(の|は|って)?[、,\s]*/, "").replace(/[？?！!。]+$/, "").trim();
  if (rest.length < 2 || /^と/.test(rest) || !MEMBER_ATTRIBUTE_WORDS.test(rest) || /曲|シングル|ライブ|公演|MV/.test(rest)) return null;
  return `${rest}は？`.replace(/(は|って)は？$/, "は？");
}

// 【R17】質問を分けて答える（2段の質問の一般の形）。
// 「（前半）＋人・曲・シングル（が／の／は）＋（後半）」の形で、前半を「〜は誰？」「〜は何？」の質問として答える。
// 前半の答えが1人・1曲・1作に決まったときだけ、その名前に置きかえて後半を答える（決まらなければ答えない）。
const SPLIT_NOUN = /(メンバー|人|子|曲|シングル|表題曲)(が|の|は|って)(?=[^？?]{2,})/g;
function decomposeQuestion(raw, today) {
  const text = raw.normalize("NFKC");
  for (const match of text.matchAll(SPLIT_NOUN)) {
    const clause = text.slice(0, match.index);
    const noun = match[1];
    // 前半は「〜した（る）」で終わる修飾の言い方（「演じた」「歌った」「なった」「している」）
    if (!/(た|る|てる|ている|ていた|だ|の最初|最初の|一番[^\s]{0,6})$/.test(clause) && !/(た|る)$/.test(clause.replace(/(が|の|で|に)?(最初|最後|一番新しい|初めて)$/, ""))) continue;
    if (clause.length < 4) continue;
    const rest = text.slice(match.index + noun.length);
    const person = /メンバー|人|子/.test(noun);
    const inner = `${clause}${noun}は${person ? "誰" : "何"}？`;
    const innerAnswer = answerQuestionCore(inner, { today, noDecompose: true });
    if (innerAnswer.status !== QA_STATUS.ANSWER) continue;
    if (person) {
      const ids = [...new Set([...(innerAnswer.answerMemberIds ?? []), innerAnswer.answerMemberId].filter(Boolean))];
      if (ids.length !== 1) continue;
      return { name: nameOf(ids[0]), rest, note: `「${clause}${noun}」は${nameOf(ids[0])}（${innerAnswer.text.slice(0, 40)}…）なので、${nameOf(ids[0])}について答えています。` };
    }
    const songId = innerAnswer.answerSongId ?? (innerAnswer.resultSet?.type === "song" && innerAnswer.resultSet.items.length === 1 ? innerAnswer.resultSet.items[0].id : null) ?? (innerAnswer.pickedItem?.type === "song" ? innerAnswer.pickedItem.id : null);
    const workId = innerAnswer.subjectWorkId ?? null;
    if (noun === "曲" && songId && SONG_BY_ID.has(songId)) return { name: SONG_BY_ID.get(songId).title, rest, note: `「${clause}${noun}」は「${SONG_BY_ID.get(songId).title}」なので、その曲について答えています。` };
    if ((noun === "シングル" || noun === "表題曲") && (workId || songId)) {
      const work = workId ? WORK_BY_ID.get(workId) : workOfSong(SONG_BY_ID.get(songId));
      const titleSong = work ? SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK) : null;
      if (titleSong) return { name: titleSong.title, rest: rest.replace(/^の表題曲/, ""), note: `「${clause}${noun}」は${cdBonusWorkLabel(work)}「${work.title}」なので、その表題曲「${titleSong.title}」について答えています。` };
    }
  }
  return null;
}

// 【R17】1人ずつの答えをまとめる。全員分を答えられたときだけ「答え」。一部だけなら、答えられなかった人をはっきり書く
function combineMappedAnswers(parts) {
  const answered = parts.filter((part) => part.answer.status === QA_STATUS.ANSWER);
  // データに無い人は、その答えの文（何が無いか）をそのまま書く。読み取れなかった人は「答えられませんでした」
  const lines = parts.map((part) => (part.answer.status === QA_STATUS.ANSWER || part.answer.status === QA_STATUS.NOT_FOUND ? part.answer.text.replace(QA_NOT_FOUND_TEXT, "") : `${part.item.name}については答えられませんでした。`));
  const evidenceList = [];
  parts.forEach((part) => (part.answer.evidence ?? []).forEach((item) => { if (!evidenceList.some((seen) => seen.label === item.label)) evidenceList.push(item); }));
  const fields = {
    guarded: true,
    text: lines.join(" "),
    details: parts.flatMap((part) => (part.answer.details ?? []).slice(0, 2).map((line) => `${part.item.name}：${line}`)).slice(0, 10),
    answerMemberIds: parts.some((part) => part.item.type === "song") ? [...new Set(parts.flatMap((part) => part.answer.answerMemberIds ?? (part.answer.answerMemberId ? [part.answer.answerMemberId] : [])))] : parts.map((part) => part.item.id),
    answerSongIds: parts.some((part) => part.item.type === "song") ? parts.map((part) => part.item.id) : undefined,
    evidence: evidenceList.slice(0, 3),
    links: parts.flatMap((part) => part.answer.links ?? []).slice(0, 4),
  };
  if (answered.length === parts.length) return result(QA_STATUS.ANSWER, answered[0].answer.intent, fields);
  if (answered.length) return result(QA_STATUS.ANSWER, answered[0].answer.intent, { ...fields, reason: "partialCondition" });
  return result(QA_STATUS.NOT_FOUND, parts[0].answer.intent, { ...fields, reason: "noData" });
}

// 【R25】状態の質問の指す言葉（「その曲」「それ」）を、前の答えの曲名に置きかえる。指す言葉が無ければそのまま。置きかえられなければ null
function statusQuestionText(rawText, conversation) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const pointer = /(その|この|さっきの)(曲|MV|ミュージックビデオ)|^(じゃあ)?[、,\s]*(それ|これ)(って|は|の)/.exec(raw);
  if (!pointer) return /(その|この)(ライブ|公演|コンサート|番組|放送|CM|仕事|活動|人|子)/.test(raw) ? null : raw;
  const songId = conversation?.lastAnswerSongId ?? (conversation?.subject?.kind === QA_SUBJECT_KIND.SONG ? conversation.subject.ids?.[0] : null);
  const song = songId ? SONG_BY_ID.get(songId) : null;
  if (!song) return null;
  const replaced = pointer[1] ? (pointer[2] === "曲" ? `「${song.title}」` : `「${song.title}」の${pointer[2]}`) : `「${song.title}」${pointer[5]}`;
  return `${raw.slice(0, pointer.index)}${pointer[3] ?? ""}${replaced}${raw.slice(pointer.index + pointer[0].length)}`;
}

// 【v438 I-19】「「曲名」」→「曲名」（中にかぎかっこが無いときだけ。文字列でなければそのまま）
export function tidyDoubleQuotes(value) {
  return typeof value === "string" ? value.replace(/「「([^「」]+)」」/g, "「$1」") : value;
}

// 【2026-12-06 v439】外から呼ぶ入口：見つけられなかったときだけ、言い換えを標準の言い方に直して1回だけ聞き直す（js/qaParaphrase.js）。
// 中の聞き直し（話題の切り替え・言い直し・続きの質問など）は answerQuestionCore を直接呼ぶ（言い換えの聞き直しを重ねない）
// 【2026-12-07 v441】その外側で、会話の続きの指す言葉・省略を前の答えの名前に置きかえて1回だけ聞き直す（js/qaContextCarry.js）
// 【2026-12-07 v442 qa-r30】いちばん外側で、聖地の情報そのもの（確定か推定か・どうして聖地か・情報の出どころ）を聞かれたのに
// 今までの答えがそれに答えていないときだけ、聖地の根拠の表で答え直す（js/qaSeichiFacts.js）
const RECORD_SEARCH_BASE = new Set(["unknown", "droppedCondition", "memberUnknownAttribute", "recentCommercials"]);
// 【2026-12-07 v443 qa-r31】いちばん外側：会話の「枠」（js/qaSlotFrame.js）。長い会話の「最初に聞いた人」「さっきの2曲」「その人」・言い直し・
// 「じゃあ14thは？」を、枠で名前に置きかえた1問として聞き直し、今までの答えが答えになっていない・指す先と違うときだけ使う
// 【v447 research】答えの検証（js/qaV447Verify.js）：曲のまとめで答えたのに、質問が曲の別の項目（MV の撮影地・センター・歌う人…）を聞いているときは、
// 決まった聞き方で新しい会話に聞き直し、答えになったときだけ置きかえる
// 人・曲の名前があるとき（「〜の最後のライブ」「〜を最近のライブで歌った？」）は、今までの答え方に任せる
function readLatestLiveQuestion(text, today) {
  const parsed = parseQuestion(text);
  if (parsed.memberIds.length || parsed.songIds.length) return null;
  return readLatestLiveSetlist(text, today);
}
// 【v455 qa4】作品名（略称・かな・一部分・軽い入力ミス）を正式名に置きかえてから答える。
// ・作品が1つに決まる：『正式名』に置きかえた質問で答え、「「クラ婚」は『…』のこととして答えています」と書く。
//   正式名どおりに書いた質問は、今までの答えが答えられなかったときだけ置きかえた答えを使う（今の正解を変えない）。
// ・候補が2つ以上・当たり方が弱い：決めつけずに候補を出して聞き返す（今までの答えがはっきり答えていれば、そちらを使う）。
// ・会話の続き（「その3人は何話に出た？」「主題歌は？」）：前の答えの作品を補って聞き直す。
// ・作品を聞いているのに作品が分からない：「どの作品か分からなかった」と、聞き直し方を案内する。
const WEAK_ANSWER_INTENTS = /^(unknown|speculation|appGuide.*|memberTextSearch|memberUnknownAttribute|droppedCondition|eventByName|typo)$/;
const isWeakAnswer = (answer) => !answer || answer.status === QA_STATUS.UNKNOWN || answer.status === QA_STATUS.REFUSE || WEAK_ANSWER_INTENTS.test(answer.intent ?? "");
const WORK_FOLLOW = /何話|話数|第[0-9０-９]+話|主題歌|オープニング|エンディング|OP|ED|役|声優|キャスト|放送|出演|出て|出た/;
const WORK_ASKING = /アニメ|声優|ドラマ|舞台|ミュージカル|映画|作品|主題歌|吹き?替え|役/;
export function answerQuestion(text, options = {}) {
  const conversation = options.conversation && typeof options.conversation === "object" ? options.conversation : null;
  if (options.noWorkAlias) return answerQuestionBeforeWork(text, options);
  const raw = String(text ?? "").normalize("NFKC");
  let mention = findWorkMention(raw);
  const multipleWorks = mention?.multiple ? mention.works : null;
  if (multipleWorks) mention = null;
  // 候補が1つだけで、文に名前が出たメンバーがその作品に出ている：その作品として答える（注で知らせる）
  if (mention?.candidates?.length === 1 && candidateFitsMembers(raw, mention.candidates[0])) mention = { work: mention.candidates[0], span: mention.span, matchedText: mention.matchedText, how: "partial" };
  let followText = null;
  // 会話の続き：前の答えが作品の答えで、今の質問に作品名が無く、作品について聞く短い質問
  if (!mention && conversation?.workTopicId && WORK_FOLLOW.test(raw) && (/^(その|この|あの|それ|じゃあ|じゃ|で、|では|ちなみに)/.test(raw) || raw.length <= 14)) {
    const work = findWorkMention(`『${conversation.workTopicTitle}』`)?.work;
    if (work) {
      const rest = raw.replace(/^(じゃあ|じゃ|で、|では|ちなみに)[、,\s]*/, "").replace(/^(その|この|あの)(3人|三人|2人|二人|人たち|人|子たち|メンバー|アニメ|作品|ゲーム|舞台)?(は|が|の|で|に|って)?/, "").replace(/^(それ|これ)(は|の|で|に|って)?/, "");
      followText = `『${work.title}』${/^(主題歌|声優|キャスト|放送|OP|ED|オープニング|エンディング)/.test(rest) ? "の" : "で"}${rest}`;
      mention = { work, span: { from: 0, to: work.title.length + 2 }, matchedText: "", how: "follow" };
    }
  }
  const finish = (answer, note) => {
    if (conversation) {
      conversation.workTopicId = answer?.workId ?? (note && answer?.status === QA_STATUS.ANSWER ? mention?.work?.id ?? null : null);
      conversation.workTopicTitle = conversation.workTopicId ? (mention?.work?.id === conversation.workTopicId ? mention.work.title : findWorkTitleById(conversation.workTopicId)) : null;
    }
    if (!note) return answer;
    return { ...answer, question: String(text ?? ""), contextNote: [note, answer.contextNote].filter(Boolean).join(" ") };
  };
  if (multipleWorks) {
    // 2つの作品の出演者の組み合わせ：今までの答え方（memberSetUnion など）が答えられなかったときだけ
    const plain = answerQuestionBeforeWork(text, conversation ? { ...options, conversation: cloneForTrial(conversation) } : options);
    const setOp = /^memberSet/.test(plain.intent ?? "") ? null : answerWorkSetOp(raw, multipleWorks);
    if (setOp) return finish(result(setOp.status, setOp.intent, { ...setOp, question: String(text ?? "") }), null);
  }
  if (followText) {
    const answer = answerQuestionBeforeWork(followText, options);
    return finish(answer, `前の質問の続きとして、『${mention.work.title}』について答えています。`);
  }
  if (mention?.candidates && !/思う|予想|しそう|してほしい|なりそう/.test(raw)) {
    const plain = answerQuestionBeforeWork(text, options);
    // 今までの答えが、候補の作品のどれかについて答えていれば、それを使う（作品と関係ない答え＝「ディアフレンズ」などは使わない）
    const plainText = String(plain.text ?? "").normalize("NFKC");
    if (!isWeakAnswer(plain) && plain.status === QA_STATUS.ANSWER && mention.candidates.some((work) => plainText.includes(work.title.normalize("NFKC")))) return finish(plain, null);
    const single = mention.candidates.length === 1;
    const answer = result(QA_STATUS.CANDIDATES, "workClarify", { reason: "workCandidates", text: single ? `「${mention.matchedText}」は、『${mention.candidates[0].title}』のことですか？` : `「${mention.matchedText}」は、どの作品のことですか？`, details: [single ? "名前の一部だけでは決めつけないので、確かめています。合っていれば下のボタンを押してください。" : "作品の名前が、登録されている作品のどれか1つに決まりませんでした。当てはまる作品を選んでください。"], candidates: workCandidateQuestions(raw, mention) });
    if (conversation) conversation.pendingCandidates = answer.candidates.filter((candidate) => candidate.question);
    return finish({ ...answer, question: String(text ?? "") }, null);
  }
  if (mention?.work) {
    const quotedExact = new RegExp(`[『「]${mention.work.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[』」]`).test(raw);
    const rewritten = quotedExact ? null : replaceWorkMention(raw, mention);
    const note = mention.how === "title" ? null : `「${mention.matchedText}」は『${mention.work.title}』のこととして答えています。`;
    if (!rewritten) return finish(directWorkAnswer(answerQuestionBeforeWork(text, options), raw, mention), null);
    if (mention.how === "title") {
      // 正式名どおり（「。」や『』が無いだけ）：今までの答えが答えられていれば、それを使う
      const plain = answerQuestionBeforeWork(text, options.conversation ? { ...options, conversation: cloneForTrial(conversation) } : options);
      if (!isWeakAnswer(plain)) return finish(answerQuestionBeforeWork(text, options), null);
    }
    const answer = directWorkAnswer(answerQuestionBeforeWork(rewritten, options), raw, mention);
    return finish({ ...answer, question: String(text ?? "") }, note);
  }
  const answer = answerQuestionBeforeWork(text, options);
  // 作品について聞いているのに、作品名が分からなかった
  if (answer.status === QA_STATUS.UNKNOWN && WORK_ASKING.test(raw) && !/曲|歌詞|ライブ|セトリ|予定|いつ|今度|次の|年末|今週|今月|来月|番組/.test(raw)) {
    return finish({ ...answer, reason: "workUnidentified", text: "どの作品のことか分かりませんでした。", details: ["作品の名前（正式名・略称・一部分でもよい）を入れて聞き直してください。例：「クラ婚の声優は？」「阿波連さんで衣織は何役？」", "アプリに登録されているのは、メンバーが出演したアニメ・ゲーム・吹替・舞台などと、＝LOVE が主題歌を歌ったアニメです。登録に無い作品は答えられません。", ...(answer.details ?? []).slice(0, 1)] }, null);
  }
  return finish(answer, null);
}
// 作品が1つに決まったのに、ほかの層（メンバーの一覧→属性 など）が弱い答えにしたとき：作品の答え方で直接答える
//   （「クラ婚に出たイコラブのメンバーの役名を全部」が「役名全部は未登録」になっていた）
function directWorkAnswer(answer, raw, mention) {
  if (!isWeakAnswer(answer)) return answer;
  const parsed = parseQuestion(raw);
  if (parsed.songIds.length) return answer;
  const direct = answerWorkAsk(raw, { memberIds: parsed.memberIds, mention });
  if (!direct || direct.delegate) return answer;
  return result(direct.status, direct.intent, direct);
}
// 会話を試しに使う写し（正式名どおりの質問を、置きかえる前に一度だけ試すため。本物の会話の状態を変えない）
function cloneForTrial(conversation) {
  try {
    return structuredClone(conversation);
  } catch {
    return createQaConversation();
  }
}
function findWorkTitleById(id) {
  return WORK_TITLE_BY_ID.get(id)?.title ?? null;
}
function answerQuestionBeforeWork(text, options = {}) {
  // 【v450 polish2】「一番最近のライブのセトリは？」「前回のライブのセトリは？」：開催済みでいちばん新しいライブに決め、
  // その名前に置きかえた質問として答える（今までは、どの公演か書かずに「その公演のセットリストは登録されていません」・予定の答えになっていた）。
  // 名前に置きかえた質問を1問として答えるので、何日もあるライブは今までどおり「どの公演ですか」と聞き返す
  if (!options.noLatestLive && !options.bind) {
    const latest = readLatestLiveQuestion(text, options.today ?? getTodayInJapan());
    if (latest) {
      const inner = answerQuestion(latest.text, { ...options, noLatestLive: true });
      return { ...inner, question: String(text ?? ""), contextNote: [latest.note, inner.contextNote].filter(Boolean).join(" "), details: [...(inner.details ?? []), latest.detail].filter(Boolean), trace: { ...(inner.trace ?? {}), route: `latestLive+${inner.trace?.route ?? "-"}` } };
    }
  }
  const answer = answerQuestionBeforeVerify(text, options);
  return verifyAskedAttribute(text, answer, (question) => answerQuestionBeforeVerify(question, { ...options, conversation: createQaConversation() }));
}
function answerQuestionBeforeVerify(text, options = {}) {
  const conversation = options.conversation ?? null;
  if (!conversation || typeof conversation !== "object") {
    const single = answerQuestionLayered(text, options);
    const metric = answerWithMemberMetric(text, single, { today: options.today ?? getTodayInJapan(), previous: null, prevMemberIds: [] });
    const failed = single.status !== QA_STATUS.ANSWER || single.intent === "unknown";
    const patched = !metric || failed ? metric : sameMembersListed(single, metric) ? patchWithMetric(single, metric, true) : sameMembersAnswered(single, metric) ? patchWithMetric(single, metric, false) : metric;
    return finishV447Answer(text, patched ?? single, options);
  }
  const markRef = conversation.refTurns?.[0] ?? null;
  const mark = markConversation(conversation);
  const slot = resolveSlotQuestion(text, conversation) ?? resolveSameCarry(text, conversation);
  // 【v445】1つ前のターンの前の状態（条件の入れかえは、前のターンの言い直しなので、その前の状態から答え直す）。写しの中に入れ子にしない
  const beforePrevious = conversation.beforeLastTurn ?? null;
  delete conversation.beforeLastTurn;
  const snapshot = cloneConversationState(conversation);
  // 【v444】前のターンの状態（並べかえ・場所の入れかえ・公演の比べに使う）
  const prevTurn = { resultSet: (conversation.dialog?.turns?.[0]?.status ?? null) === "answer" ? conversation.lastResultSet ?? null : null, question: conversation.lastQuestion ?? null, perfId: conversation.lastPerfId ?? null, intent: conversation.lastIntent ?? null };
  const base = answerQuestionLayered(text, options);
  const baseFailed = base.status !== QA_STATUS.ANSWER || base.intent === "unknown";
  let answer = base;
  let resolved = null;
  let metricPatch = null;
  // 【v447 struct】メンバーの数値の項目（並べかえ・一番・平均・以上以下・件数・前の答えの中）：質問を要素に分けて共通の処理で答える（js/qaMemberMetric.js）
  {
    const prevAnswered = (snapshot?.dialog?.turns?.[0]?.status ?? null) === "answer";
    const prevSetIds = prevTurn.resultSet?.type === "member" ? prevTurn.resultSet.items.map((item) => item.id) : [];
    let prevMemberIds = prevSetIds.length >= 2 ? prevSetIds : prevAnswered && (snapshot?.lastAnswerMemberIds ?? []).length >= 2 ? snapshot.lastAnswerMemberIds : [];
    // 前の答えが一覧の形を残さなかった（文に名前を並べた）ときは、文に出た人
    if (!prevMemberIds.length && prevAnswered && snapshot?.v446LastText) {
      const fromText = listFromAnswerText(snapshot.v446LastText);
      if (fromText?.type === "member") prevMemberIds = fromText.items.map((item) => item.id);
    }
    // 「その3人」「さっきの5人」：人数が合う一覧を、新しい答えから順に探す
    const counted = /(その|この|さっきの|前の)\s*(\d+|[二三四五六七八九十])\s*人/.exec(String(text ?? "").normalize("NFKC")) ?? (BARE_COUNT_REF.test(String(text ?? "").normalize("NFKC")) ? /(^|[^\d])(\d+|[二三四五六七八九十])\s*人/.exec(String(text ?? "").normalize("NFKC")) : null);
    if (counted) {
      const want = { 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }[counted[2]] ?? Number(counted[2]);
      if (prevMemberIds.length !== want) {
        const hit = [...(snapshot?.v446Sets ?? [])].reverse().find((entry) => entry.set?.type === "member" && entry.set.items.length === want);
        prevMemberIds = hit ? hit.set.items.map((item) => item.id) : [];
      }
    }
    const metric = answerWithMemberMetric(text, base, { today: options.today ?? getTodayInJapan(), previous: snapshot?.v447MetricFrame ?? null, prevMemberIds });
    if (metric && !baseFailed && sameMembersListed(base, metric)) {
      // 絞り込み・人数：今までの答えと同じ人たちなら、今までの文のまま、一覧の形（display）だけを足す
      metricPatch = { ...metric, keepText: true };
    } else if (metric && !baseFailed && sameMembersAnswered(base, metric)) {
      // 今までの答えが同じ人を答えていた：会話の流れ（前の話題・作品など）は今までの答えのまま進め、最後に文と答えの形だけを新しくする
      metricPatch = metric;
    } else if (metric) {
      answer = metric;
      adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
    }
  }
  const adopt = (question, again, kind) => {
    answer = { ...again, question: String(text ?? ""), effectiveQuestion: question, contextNote: again.contextNote ?? (kind === "placeMv" ? `「${question}」と読んで答えました。` : kind === "oshi" ? `この端末の推しメンとして「${question}」と読んで答えました。` : `前の会話から「${question}」として答えました。`), trace: { ...(again.trace ?? {}), route: `slotFrame:${kind}+${again.trace?.route ?? "-"}`, replacedIntent: base.intent } };
    resolved = question;
  };
  // 枠の一覧を条件で絞る（今までの答えが絞れなかったときだけ）
  if (baseFailed && base.status !== QA_STATUS.REFUSE && snapshot) {
    const filtered = answerSlotListFilter(text, snapshot);
    if (filtered && filtered.status === QA_STATUS.ANSWER) {
      answer = { ...filtered, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `slotListFilter+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
      adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
    }
  }
  // 1人と比べて当てはまるメンバー（「その人より背が高い人」）：指す言葉は枠で名前にしてから
  if (answer === base && baseFailed && base.status !== QA_STATUS.REFUSE) {
    const compared = answerSlotComparative(slot?.rewritten ?? text);
    if (compared) {
      answer = { ...compared, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `slotComparative+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
      adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
    }
  }
  // 枠で名前に置きかえた1問・言い方をそろえた1問で聞き直す
  const tries = [];
  if (answer === base && slot && shouldTrySlot(slot, base)) {
    tries.push({ question: slot.rewritten, slot, kind: slot.kind });
    const canonSlot = canonicalizeSlotQuestion(slot.rewritten);
    if (canonSlot !== slot.rewritten) tries.push({ question: canonSlot, slot, kind: `${slot.kind}+canon` });
  }
  // 【v445】条件の入れかえ・外し（「同じことを2020年で聞いたら？」「表題曲じゃなくて全員曲で」「年の条件をなしにしたら？」）：前の質問の同じ種類の条件だけを変えた1問（js/qaCondEdit.js）
  //  「〜に変えて」「同じことを」などの言葉があるときは、今までの答えが答えていても、変えた1問の答えを先に使う
  if (answer === base && base.status !== QA_STATUS.REFUSE) {
    // 前の話題に戻る（「さっきの舞香のセンター曲に戻って、〜」）：説明の言葉が質問にあった、いちばん新しいターン（直前を除く）の質問に当てる
    const back = readTopicReturn(text);
    const frameTurns = conversation.slotFrame?.turns ?? [];
    const backTurn = back ? frameTurns.slice(0, -1).reverse().find((turn) => back.words.every((word) => normalizeSlotText(`${turn.q} ${turn.rq}`).includes(normalizeSlotText(word)))) : null;
    const edit = backTurn ? readConditionEdit(back.rest, { force: true }) : readConditionEdit(text);
    const previous = backTurn ? backTurn.rq : conversation.slotFrame?.turns?.at(-1)?.rq ?? null;
    const edited = edit && previous && (edit.strong || baseFailed) ? applyConditionEdit(previous, edit) : null;
    // 名前の言い直し（「大場さんじゃなくて大谷さん」）は、枠の言い直し（qaSlotFrame.js）に任せる（前の話題も残すため）
    const slotHandles = slot && ["correction", "swap"].includes(slot.kind);
    // 前の質問が前の答えの一覧を指していた（「その12曲のうち〜」）ときだけ、前のターンの前の状態から答え直す（同じ一覧を指すように）
    const fromBefore = /その中|そのなか|そのうち|その\d+(曲|人|つ|件)|この中|このうち/.test(edited ?? "") ? beforePrevious : null;
    if (edited && !slotHandles) tries.unshift({ question: edited, slot: null, kind: "condEdit", force: edit.strong, from: fromBefore });
  }
  // 【v444】場所の入れかえ（「海外の聖地は？」→「その中で韓国は？」）：前の質問の場所だけを入れかえた1問
  if (answer === base && baseFailed && base.status !== QA_STATUS.REFUSE && prevTurn.question) {
    const place = readBarePlace(text);
    const swapped = place ? swapPlaceInQuestion(prevTurn.question, place) : null;
    if (swapped && swapped !== prevTurn.question) tries.push({ question: swapped, slot: null, kind: "placeSwap" });
  }
  // 【v444】「推しの誕生日は？」：この端末の推しメンの名前に置きかえた1問（推しメンが1人に決まるときだけ）
  if (answer === base && baseFailed && base.status !== QA_STATUS.REFUSE) {
    const oshi = rewriteOshiQuestion(text, options.device);
    if (oshi) tries.push({ question: oshi, slot: null, kind: "oshi" });
  }
  // 【v444】「千葉県のMV撮影地は？」「千葉県にあるMVのロケ地」→「千葉県で撮影されたMVは？」
  if (answer === base && baseFailed && base.status !== QA_STATUS.REFUSE) {
    const placeMv = canonicalPlaceMvQuestion(text);
    if (placeMv) tries.push({ question: placeMv, slot: null, kind: "placeMv" });
  }
  if (answer === base && baseFailed && base.status !== QA_STATUS.REFUSE) {
    const canon = canonicalizeSlotQuestion(text);
    if (canon !== String(text ?? "").normalize("NFKC")) tries.push({ question: canon, slot: null, kind: "canon" });
  }
  for (const attempt of tries) {
    const trial = cloneConversationState(attempt.from ?? snapshot);
    if (!trial) break;
    const again = answerQuestionLayered(attempt.question, { ...options, conversation: trial });
    if (again.status !== QA_STATUS.ANSWER || again.intent === "unknown") continue;
    if (!baseFailed && !attempt.force && slotFrameMode !== "first" && !(attempt.slot && (answerMentionsSlot(again, attempt.slot) || attempt.slot.type === "word"))) continue;
    restoreConversationState(conversation, trial);
    adopt(attempt.question, again, attempt.kind);
    break;
  }
  // 【v444】一般的な操作：2つの公演のセトリを比べる・メンバーを年齢順に・一覧を日付で並べかえる
  const extra = answer === base ? answerV444Ops(text, { base, prevTurn, today: options.today ?? getTodayInJapan() }) : null;
  if (extra) {
    answer = { ...extra, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `${extra.intent}+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
    adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
    if (answer.subjectPerfId) conversation.lastPerfId = answer.subjectPerfId;
    // 聞き返したときは、候補を覚える（次の「2日目のほう」で選べるように）
    conversation.pendingCandidates = answer.status === QA_STATUS.CANDIDATES ? (answer.candidates ?? []).filter((candidate) => candidate.question) : null;
    // 【v445】確かめる流れ（js/qaDialog.js）にも候補を残す（「18日のほう」で選んだあとの「ごめん、19日の方だった」「もう片方」の言い直し・「2つ目のほう」を同じ決まりで読むため）
    if (answer.status === QA_STATUS.CANDIDATES) {
      const dialog = ensureDialog(conversation);
      const candidates = clarifyCandidatesOf(answer);
      if (dialog && candidates.length >= 2) {
        dialog.clarify = { original: String(text ?? ""), candidates, chosen: null, confirmed: false, askedAt: dialog.turnCount, chosenAt: null };
        if (dialog.turns[0]) dialog.turns[0] = { ...dialog.turns[0], status: answer.status, intent: answer.intent, clarifyCandidates: candidates };
      }
    }
  }
  // 【v446 qa2】今までの答えが読み取れなかった質問：場所→都道府県・会場、曲名の条件＋聞きたいこと、前の一覧の1件ずつ、売上の一番、誕生日が近い順（js/qaV446Ops.js）
  //  聞き返した（候補を出した）答え・登録が無いと答えた答えは置きかえない（聞き返すのが正しい質問がある）
  //  【v449】カレンダーを読めていない（電波が悪い等）ときに予定の質問と読んだ答えも、曲名の条件などで答えられるなら置きかえる
  //  （カレンダーが読めているときは予定が見つからず「わからない」になり、ここで曲名の条件として答えていた。読めないときだけ答えが変わっていた）
  const calendarUnavailable = base.intent === "eventByName" && base.text === CALENDAR_UNAVAILABLE_TEXT;
  if (answer === base && (base.status === QA_STATUS.UNKNOWN || base.intent === "unknown" || calendarUnavailable) && snapshot) {
    const askOne = (question) => {
      const trial = cloneConversationState(snapshot);
      return trial ? answerQuestionLayered(question, { ...options, conversation: trial }) : null;
    };
    // 一覧を答えたことにした会話の写しで聞く（前の答えの文に出た曲・人の一覧）
    const askWithSet = (set, question) => {
      const trial = cloneConversationState(snapshot);
      if (!trial) return null;
      trial.lastResultSet = set;
      if (trial.dialog?.turns?.[0]) trial.dialog.turns[0] = { ...trial.dialog.turns[0], status: QA_STATUS.ANSWER, resultSet: set };
      return { answer: answerQuestionLayered(question, { ...options, conversation: trial }), trial };
    };
    const v446 = answerV446Fallback(text, { today: options.today ?? getTodayInJapan(), previousText: snapshot.v446LastText ?? null, previousSet: prevTurn.resultSet, ask: askOne, askWithSet });
    if (v446) {
      const { trialState, ...found } = v446;
      answer = { ...found, question: String(text ?? ""), tookMs: base.tookMs, sources: found.sources?.length ? found.sources : deriveAnswerSources(found), actions: found.actions ?? [], trace: { ...(base.trace ?? {}), route: `v446+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
      if (trialState) restoreConversationState(conversation, trialState);
      else adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
      if (answer.subjectPerfId) conversation.lastPerfId = answer.subjectPerfId;
    }
  }
  // 【v446 qa2】前のターンの一覧に戻る（「さっきの4曲で一番新しいのは？」）：今までの答えが一覧を使って答えていないときだけ
  if (answer === base && snapshot && baseFailed && !V446_LIST_INTENTS.has(base.intent) && base.status !== QA_STATUS.REFUSE) {
    const ref = readBackRefList(text);
    const chosen = ref ? pickBackRefSet(ref, snapshot.v446Sets ?? [], prevTurn.resultSet) : null;
    if (chosen) {
      const trial = cloneConversationState(snapshot);
      if (trial) {
        trial.lastResultSet = chosen.set;
        if (trial.dialog?.turns?.[0]) trial.dialog.turns[0] = { ...trial.dialog.turns[0], status: QA_STATUS.ANSWER, resultSet: chosen.set };
        const again = answerQuestionLayered(`その中で${ref.rest}`, { ...options, conversation: trial });
        if (again.status === QA_STATUS.ANSWER && again.intent !== "unknown" && (again.resultSet || again.answerSongId || again.answerMemberId || again.answerMemberIds?.length || V446_LIST_INTENTS.has(again.intent))) {
          restoreConversationState(conversation, trial);
          answer = { ...again, question: String(text ?? ""), effectiveQuestion: `その中で${ref.rest}`, contextNote: [again.contextNote, `「${chosen.q}」の答えの一覧（${chosen.set.items.length}件）の中で答えています。`].filter(Boolean).join(" "), trace: { ...(base.trace ?? {}), route: `v446backList+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
        }
      }
    }
  }
  // 【v446 qa2】答えた一覧を覚える（「さっきの〜」「最初に聞いた〜」で戻るため。6つまで）
  {
    const single = answer.answerSongId || answer.answerMemberId || answer.subjectWorkId;
    const set = answer.status === QA_STATUS.ANSWER ? answer.resultSet ?? (single ? null : listFromAnswerText(answer.text)) : null;
    conversation.v446Sets = [...(conversation.v446Sets ?? []), ...(set?.items?.length >= 2 ? [{ q: String(text ?? "").slice(0, 80), set }] : [])].slice(-6);
  }
  // 【v446 qa2】前の答えの文（「そこって何県？」の「そこ」を、前の答えに出た場所で読むため）
  conversation.v446LastText = answer.status === QA_STATUS.ANSWER && answer.intent !== "unknown" ? String(answer.text ?? "").slice(0, 600) : null;
  recordSlotTurn(conversation, { question: text, resolvedQuestion: resolved ?? slot?.rewritten ?? null, answer, markRef: resolved || answer !== base ? null : markRef });
  if (snapshot) conversation.beforeLastTurn = snapshot;
  if (metricPatch && answer === base) answer = patchWithMetric(base, metricPatch, metricPatch.keepText);
  // 【v447 struct】数値の項目の読み（次の「低い順は？」「卒業メンバーも含めて」「平均は？」で、足りない要素を補う）
  conversation.v447MetricFrame = answer.metricFrame ?? null;
  return finishV447Answer(text, answer, options);
}

// 【v447 struct】数値の項目の共通の処理を使うか：今までの答えが外れた、または同じ種類の質問を今までの個別の答え方で答えたときだけ
//  （曲・ライブ・ほかの条件が残る質問は、readMemberMetricFrame が null を返すので、ここには来ない）
const MEMBER_METRIC_REPLACEABLE = new Set(["heightRank", "ageRank", "memberRank", "memberOrder", "memberOrderSubset", "memberFilter", "memberStats", "arith:avg", "listCompare", "memberChoice", "compareTwo", "memberAge", "memberHeight", "memberBirthday", "resultFilter", "resultPick", "resultCount", "droppedCondition", "memberUnknownAttribute", "unresolvedReference", "birthdayList", "birthMonth", "unknown", "aggregate", "memberReference", "memberProfile", "ageRange", "heightGap", "memberTextSearch", "memberRecordSearch", "recordSearch", "memberGroups", "graduatedMembers"]);
const METRIC_HINT = /身長|背|せたけ|お姉さん|バースデー|月日|ちび|cm|センチ|年齢|歳|才|年上|年下|年長|年少|最年|若い|わかい|誕生日|生年月日|生まれ|加入|出席番号|高い|低い|大き|小さ|ちっちゃ|ちっこ|でかい|小柄|のっぽ|\d0代/i;
function answerWithMemberMetric(text, base, { today, previous, prevMemberIds }) {
  if (base.status === QA_STATUS.REFUSE) return null;
  // 速さのため：数値の項目・大きさ・年齢の言葉が無く、前の数値の質問の続きでもなければ読まない
  if (!previous && !METRIC_HINT.test(String(text ?? "").normalize("NFKC"))) return null;
  const parsed = parseQuestion(text);
  const structure = readQuestionStructure(text, { parsed, previous, hasPrevMembers: prevMemberIds.length >= 2 });
  const frame = structure.memberMetric;
  if (!frame) return null;
  const baseFailed = base.status !== QA_STATUS.ANSWER || base.intent === "unknown";
  // 前の数値の質問の続き（「卒業メンバーも含めて」「低い順は？」）は、前の答えを言い直しているので、今までの答えより先に使う
  if (!baseFailed && !MEMBER_METRIC_REPLACEABLE.has(base.intent) && !frame.inherited) return null;
  const found = answerMemberMetric(frame, { today, prevMemberIds });
  if (!found) return null;
  // 画面が読む欄（candidates・related など）は、今までの答えと同じ形でそろえる
  return { candidates: [], related: [], note: null, checks: [], usedRecords: [], frame: base.frame ?? null, ...found, question: String(text ?? ""), tookMs: base.tookMs, actions: found.actions ?? [], structure: compactStructure(structure), trace: { ...(base.trace ?? {}), route: `memberMetric+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
}
// 今までの答えに、共通の処理の答えの形（display）・読み取った要素を足す（keepText：今までの文のまま）
function patchWithMetric(base, metric, keepText) {
  return { ...base, text: keepText ? base.text : metric.text, display: metric.display, understood: [...new Set([...(base.understood ?? []), ...(metric.understood ?? [])])], structure: metric.structure, metricFrame: metric.metricFrame, sources: base.sources?.length && keepText ? base.sources : metric.sources, trace: metric.trace };
}
// 絞り込み・人数の答えで、今までの答えの文に出た人がちょうど同じか
function sameMembersListed(base, metric) {
  if (!["memberMetricFilter", "memberMetricCount"].includes(metric.intent) || !["memberFilter", "ageRange", "birthMonth", "memberStats"].includes(base.intent)) return false;
  const mine = new Set(metric.answerMemberIds ?? []);
  const named = new Set(MEMBERS.filter((member) => String(base.text ?? "").includes(member.name)).map((member) => member.id));
  return named.size === mine.size && [...mine].every((id) => named.has(id));
}
// 今までの答えと新しい答えが、同じ人（1人〜数人）を答えたか（一覧の並べかえは別：並びが変わるので置きかえる）
function sameMembersAnswered(base, metric) {
  if (!["memberMetricTop", "memberMetricNth", "memberMetricPosition"].includes(metric.intent)) return false;
  const mine = new Set(metric.answerMemberIds ?? []);
  const theirs = new Set([base.answerMemberId, ...(base.answerMemberIds ?? [])].filter(Boolean));
  const named = theirs.size ? theirs : new Set(MEMBERS.filter((member) => String(base.text ?? "").includes(member.name)).map((member) => member.id));
  return mine.size > 0 && named.size === mine.size && [...mine].every((id) => named.has(id));
}
// 【v447 struct】答えの形（display）を付ける。比べ（2人以上の名前）の答えには項目ごとの表を付ける
function finishV447Answer(text, answer, options) {
  if (!answer || answer.display || answer.status !== QA_STATUS.ANSWER) return answer;
  if (/^(heightCompare|ageCompare|compareTwo|memberAttributes|memberChoice)$/.test(answer.intent ?? "")) {
    const ids = parseQuestion(text).memberIds ?? [];
    const display = compareDisplayFor(answer, ids.length >= 2 ? ids : answer.answerMemberIds ?? [], text, options.today ?? getTodayInJapan());
    if (display) return { ...answer, display };
  }
  return attachAnswerDisplay(answer);
}
// 【v444】公演の比べ・メンバーの年齢順・並べかえ。今までの答えより、聞かれたことに合うときだけ返す（合わなければ null）
const SNS_REPLACEABLE = new Set(["memberProfile", "memberTextSearch", "recordSearch", "memberRecordSearch"]);
const SETLIST_SETOP_INTENTS = new Set(["setlistBoth", "setlistDayOnly", "setlistDayCompare", "setlistCompare"]);
function answerV444Ops(text, { base, prevTurn, today }) {
  if (base.status === QA_STATUS.REFUSE) return null;
  // 片方の日・公演だけの曲（「2日目には歌われて1日目には無かった曲」）
  if (!SETLIST_SETOP_INTENTS.has(base.intent) && (base.status !== QA_STATUS.ANSWER || ["setlist", "unknown", "anniversaryLive", "setlistSection"].includes(base.intent))) {
    const only = answerSetlistOnly(text, { conversationPerfId: prevTurn.perfId });
    if (only) return only;
  }
  // 何日もあるライブのセトリを、日を言わずに聞いた（今までは1日目を黙って答えていた）：どの日かを聞き返す
  if (base.status === QA_STATUS.ANSWER && ["setlist", "setlistSection"].includes(base.intent) && /セトリ|セットリスト|曲順|曲目|全曲|全部|アンコール/.test(String(text ?? ""))) {
    const ask = clarifySetlistDay(text);
    if (ask) return ask;
  }
  // 今までの答えが別のことにちゃんと答えた（セトリ1つ・読み取れない以外）ときは、比べで置きかえない
  if (!SETLIST_SETOP_INTENTS.has(base.intent) && (base.status !== QA_STATUS.ANSWER || ["setlist", "unknown"].includes(base.intent))) {
    const compared = answerSetlistCompare(text, { conversationPerfId: /^setlist/.test(prevTurn.intent ?? "") ? prevTurn.perfId : null });
    if (compared) return compared;
  }
  const baseFailed = base.status !== QA_STATUS.ANSWER || base.intent === "unknown";
  // 【v456 qa5】ソロ公演：今までの答えが記録の1件だけを指した（「ソロコンサートをしたメンバーは？」）ときも、全部の記録で答える
  if (base.intent === "memberReference") {
    const solo = answerSoloAsk(text, { memberIds: parseQuestion(text).memberIds ?? [] });
    if (solo?.status === QA_STATUS.ANSWER) return result(solo.status, solo.intent, solo);
  }
  // 公式 SNS のアカウント（今までの答えがプロフィールや記録の文で代わりに答えたときも）
  if (baseFailed || SNS_REPLACEABLE.has(base.intent)) {
    const snsMemberIds = parseQuestion(text).memberIds ?? [];
    const sns = answerMemberSns(text, snsMemberIds);
    if (sns) return sns;
    // 【v456 qa5】個人の活動を種類から（「モデルをしているメンバー」）。今までの答えが弱いときだけ
    if (baseFailed || ["memberTextSearch", "droppedCondition", "recordSearch", "memberUnknownAttribute"].includes(base.intent)) {
      const activityKind = answerActivityKindAsk(text, { memberIds: snsMemberIds, today });
      if (activityKind) return activityKind;
    }
    // 【v456 qa5】グループの公式サイト・SNS・YouTube（メンバーの名前が無いとき）
    const groupLinks = snsMemberIds.length ? null : answerGroupLinks(text);
    if (groupLinks) return groupLinks;
  }
  if (baseFailed || base.intent === "memberReference") {
    const members = answerMemberOrder(text, today);
    if (members) return members;
  }
  const order = readDateOrder(text);
  if (!order) return null;
  // 並べかえだけの続き（「発売順に並べて」）：前の答えの一覧を並べる
  // 【v448 center】前の答え（センターの一覧）がもう発売順で、今の答えも同じ答え方で答え直したときは、そのまま（人の名前・札を落とさない）
  const alreadyOrdered = !baseFailed && /^centerFacts/.test(base.intent ?? "") && base.intent === prevTurn.intent && base.resultSet?.order === (order === "asc" ? "date-asc" : "date-desc");
  if (isBareOrderRequest(text) && prevTurn.resultSet && !alreadyOrdered && (baseFailed || base.resultSet !== prevTurn.resultSet)) {
    return answerOrderedResultSet(prevTurn.resultSet, order, { contextNote: "前の答えの一覧を並べかえました。" });
  }
  // 同じ文の中の並べかえ（「衣織がセンターの曲を発売順に教えて」）：今の答えの一覧を並べる
  if (!baseFailed && base.resultSet && base.resultSet.order !== (order === "asc" ? "date-asc" : "date-desc")) {
    const ordered = answerOrderedResultSet(base.resultSet, order);
    if (ordered) return { ...base, ...ordered, text: `${base.text}${order === "asc" ? "古い順" : "新しい順"}に並べると、${order === "asc" ? "いちばん古い" : "いちばん新しい"}のは「${ordered.resultSet.items[0].label}」です。`, evidence: base.evidence, links: base.links };
  }
  return null;
}
// 枠の置きかえを試すか：今までの答えが答えになっていない、または、はっきり指した先（最初に聞いた〜・さっきの〜・言い直し・入れかえ）を答えていないとき
// 試験用：枠の使い方（"fallback"＝今の答えが外れたときだけ・"first"＝指す先が決まれば必ず置きかえた質問を使う・"off"＝使わない）。比べるためだけに使う
let slotFrameMode = "fallback";
export function setSlotFrameModeForTest(mode) { slotFrameMode = mode; }
function shouldTrySlot(slot, base) {
  if (slotFrameMode === "off") return false;
  if (slotFrameMode === "first") return true;
  const notAnswer = base.status !== QA_STATUS.ANSWER || base.intent === "unknown";
  // 今までの答えが確かめた（候補を出した）ときは、はっきり指した言葉（最初に聞いた〜・さっきの〜・言い直し）だけ
  if (base.status === QA_STATUS.CANDIDATES) return slot.kind === "backref" || slot.kind === "correction";
  // 中の層が「指す先が決まらない」と判断した（前の答えの人が決まらなかった）ときは、「その人」を枠で決め直さない
  if (base.intent === "unresolvedReference" && slot.kind === "pronoun") return false;
  if (notAnswer) return base.status !== QA_STATUS.REFUSE;
  if ((slot.kind === "pronoun" && slot.type !== "work") || slot.kind === "carry") return false;
  // 一覧（2人・2曲）を指したときは、今までの答えが答えになっていないときだけ（選んだ1つだけを答えるのがふつうなので、名前の有無で決めない）
  if (slot.ids.length >= 2 && !slot.requireAll) return false;
  if (slot.type === "word") return false;
  return !answerMentionsSlot(base, slot);
}
function answerQuestionLayered(text, options = {}) {
  const conversation = options.conversation ?? null;
  // 中の層が答える前の、前の答えの一覧（「その3人のうち〜」で比べるため）と、参照のターンの目印
  // 一覧の比べ（js/qaListCompare.js）は、すぐ前のターンが答え（一覧を出した答え）だったときだけ使う（前の一覧が古いと、取り違える）
  const prevAnswered = (conversation?.dialog?.turns?.[0]?.status ?? null) === "answer";
  const prevSet = prevAnswered ? conversation?.lastResultSet ?? null : null;
  const prevMemberIds = prevAnswered ? conversation?.lastAnswerMemberIds ?? [] : [];
  const mark = markConversation(conversation);
  // 【v460 qa9】前の答えの曲（「この曲の公式動画」「このMVの再生回数」）。中の層が会話を書きかえる前に控える
  const contextSongId = conversation?.lastAnswerSongId ?? (conversation?.subject?.kind === QA_SUBJECT_KIND.SONG && (conversation.subject.ids ?? []).length === 1 ? conversation.subject.ids[0] : null);
  // 【v461 qa10】前の答えの公演（「この公演の公式映像ある？」）。曲順の記録の公演のキー（js/qaLiveShows.js）
  const contextShowKey = conversation?.selectedLiveId ?? null;
  const base = answerWithContextCarry(answerWithParaphrase, text, options);
  const aspects = readSeichiFactAspects(text);
  let answer = base;
  // 【v460 qa9】新しい機能の質問（再生回数・公式動画・何の日・最近追加した聖地）は、js/qaV460.js の答えにする（当たらなければ null で今までの答え）
  if (!options.noV460) {
    const today = options.today ?? getTodayInJapan();
    // 【v461 qa10】先に v461 のつなぎ（メンバーが中心の動画・センター曲の動画・前の答えの公演の公式映像）。当たらなければ v460 の答え
    // 公演は、今の答えが選んだ公演（言い直しで答えたとき）→ 前に選んだ公演の順。ライブ履歴の id が無い公演（曲順の記録だけ）は null
    const contextLiveId = liveShowByKey(base.selectedLiveId ?? contextShowKey)?.liveId ?? null;
    // 【v463 qa11】いちばん先に MV ギャラリーの質問（当たらなければ null で、v461・v460 の答え）
    // 【v468 q15】いちばん先に MV の再生回数 TOP30 の質問（当たらなければ null で、v463・v461・v460 の答え）
    const top30 = answerMvTop30Question(text, { today, parsed: parseQuestion(text), contextSongId });
    const v463 = top30 ?? answerV463Question(text, { base, today, parsed: parseQuestion(text) });
    const v461 = v463 ?? answerV461Question(text, { base, parsed: parseQuestion(text), contextLiveId });
    const v460 = v461 ?? answerV460Question(text, {
      base,
      today,
      parsed: parseQuestion(text),
      contextSongId,
      performanceLineOf: (songId) => {
        const perf = answerQuestionCore(`「${SONG_BY_ID.get(songId)?.title ?? ""}」を披露したライブは？`, { today, noV460: true });
        return perf.intent === "songPerformances" && perf.status === QA_STATUS.ANSWER ? (perf.details ?? []).find((line) => /^披露の記録/.test(line)) ?? null : null;
      },
      liveIdsOf: (raw) => resolveLiveEvents(raw)?.events.map((event) => event.id) ?? [],
    });
    if (v460) answer = { ...result(v460.status, v460.intent, v460), question: String(text ?? ""), tookMs: base.tookMs, contextNote: v460.answerSongId && v460.answerSongId === contextSongId && !parseQuestion(text).songIds.length ? `前の答えの曲${quoteTitle(SONG_BY_ID.get(contextSongId)?.title ?? "")}について答えています。` : base.contextNote, trace: { ...(base.trace ?? {}), route: `v460+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
    // 【v461 qa10】「今日発売されたものは？」（カレンダーの答え）：アプリの作品の記録（発売日が今日の曲・映像商品）を1行ずつ足す
    // 公式の予定で見つからなかった（カレンダーが読めない・載っていない）ときは、アプリの記録を答えにする（カレンダーの文は下に残す）
    else if (todayReleaseExtras(text, base, today)) {
      const extras = todayReleaseExtras(text, base, today);
      const found = base.status === QA_STATUS.ANSWER;
      answer = { ...base, status: QA_STATUS.ANSWER, reason: found ? base.reason : undefined, text: found ? base.text : extras.lead, details: found ? [...(base.details ?? []), ...extras.details] : [...extras.details, `公式の予定（カレンダー）：${base.text}`, ...(base.details ?? [])], links: [...extras.links, ...(base.links ?? [])].slice(0, 4) };
    }
    // 「この曲を披露したライブは？」（セトリの答え）：公式 YouTube のライブ映像があれば、1行と図鑑への行き先を足す
    else if (base.intent === "songPerformances" && base.status === QA_STATUS.ANSWER && /ライブ|公演|コンサート|どこで/.test(String(text ?? ""))) {
      const songId = base.answerSongId ?? (parseQuestion(text).songIds.length === 1 ? parseQuestion(text).songIds[0] : contextSongId);
      const note = songId ? officialLiveVideoNote(songId) : null;
      if (note) answer = { ...base, details: [...(base.details ?? []), note.detail], links: [...(base.links ?? []), note.link] };
    }
  }
  if (shouldUseSeichiFact(base, aspects)) {
    const fact = answerSeichiFact(text, { base, conversation });
    if (fact) answer = { ...fact, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `seichiFact+${base.trace?.route ?? "-"}`, replacedIntent: base.intent } };
  }
  // 【v442 qa-r30】前の答えの一覧の中で値を比べる（「その3人のうち身長がいちばん高いのは？」「その2曲で先に出たのは？」）（js/qaListCompare.js）
  let adopted = answer !== base;
  if (conversation && (prevSet || prevMemberIds.length >= 2)) {
    const compared = answerListCompare(text, { prevSet, prevMemberIds });
    if (compared && listCompareReplaceable(answer, compared)) {
      answer = { ...compared, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `listCompare+${base.trace?.route ?? "-"}`, replacedIntent: answer.intent } };
      adopted = true;
      // 【v445 qa】2つから1つを選んだ：次の「もう一方の〜」が残りの1つを指せるように覚える
      const pickedId = compared.subjectWorkId ?? compared.answerSongId ?? compared.answerMemberId ?? null;
      if (prevSet?.items?.length === 2 && pickedId) conversation.pairChoice = { items: prevSet.items, pickedId, at: conversation.dialog?.turnCount ?? 0 };
    }
  }
  // 【v442 qa-r30】答えの人について、質問の最後で聞かれたプロフィールの値（出身・誕生日…）を足す（js/qaR30Hop.js）
  const hopped = extendAnswerWithMemberAttribute(text, answer);
  if (hopped) {
    answer = { ...hopped, trace: { ...(hopped.trace ?? {}), route: `memberHop+${hopped.trace?.route ?? "-"}` } };
    adopted = true;
  }
  // 【v442 qa-r30】データにあるのに見つけられなかった質問（CM・個人の活動・プロフィールの文の中の言葉）：記録の言葉の索引で探す（js/qaRecordSearch.js）
  if (RECORD_SEARCH_BASE.has(answer.intent) || answer.status === QA_STATUS.UNKNOWN) {
    const found = answerRecordSearch(text);
    if (found && (answer.intent !== "recentCommercials" || found.sources.some((source) => source.file === "js/data/commercials.js"))) {
      answer = { ...found, question: String(text ?? ""), tookMs: base.tookMs, trace: { ...(base.trace ?? {}), route: `recordSearch+${base.trace?.route ?? "-"}`, replacedIntent: answer.intent } };
      adopted = true;
    }
  }
  // 置きかえた答えの人・曲・一覧を、会話の状態に入れ直す（次の「それ」「その中で」が置きかえた答えを指すように）
  if (adopted && conversation) adoptAnswer(conversation, answer, mark, { question: String(text ?? "") });
  // 使い方の答えのあとの「それってどこから開くの？」：前の答えの機能をもう一度案内する
  if (conversation?.lastAppGuideId && (answer.status !== QA_STATUS.ANSWER || answer.intent === "unknown") && readAppGuideFollowUp(text)) {
    const again = answerAppGuideEntry(conversation.lastAppGuideId, { whereFirst: /どこ|開|行け|行く/.test(String(text ?? "")) });
    if (again) answer = { ...again, question: String(text ?? ""), tookMs: base.tookMs, contextNote: "前の答えの機能の案内をくり返しています。" };
  }
  rememberSeichiFactSpots(conversation, answer);
  if (conversation) conversation.lastAppGuideId = answer.intent === "appGuide" ? answer.appGuideId ?? null : null;
  return answer;
}
function answerWithParaphrase(text, options = {}) {
  return answerWithParaphraseRetry(answerQuestionCore, text, options);
}

function answerQuestionCore(text, options = {}) {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  const today = options.today ?? getTodayInJapan();
  const conversation = options.conversation ?? null;
  // 【R22】話題の切り替え（「話を変えて」「さっきの話はなし」「別の質問だけど」）：前の人・曲・一覧を引き継がずに1問として答える。
  // 会話の記録（dialog の turns）は残す（「さっきの〜」で前の話題に戻れるように）。残りに「その・それ」があれば言い方だけ外す
  if (conversation && !options.noTopicShift) {
    const shift = readTopicShift(text);
    if (shift) {
      if (shift.keepContext) return { ...answerQuestionCore(shift.rest, { ...options, noTopicShift: true }), question: String(text ?? "") };
      // 答える間だけ前の記録を隠し、答えたあとで新しいターンの下に戻す（「さっきの人」「さっきのラジオ」で前の話題を指せるように）
      const savedTurns = conversation.dialog?.turns ?? [];
      const savedCount = conversation.dialog?.turnCount ?? 0;
      const savedRefs = conversation.refTurns ?? [];
      const savedSubject = conversation.subject ?? null;
      const savedLive = conversation.selectedLiveId ?? null;
      resetQaConversation(conversation);
      conversation.refTurns = [];
      conversation.pendingCandidates = null;
      conversation.dialog = { turns: [], clarify: null, turnCount: savedCount };
      const inner = answerQuestionCore(shift.rest, { ...options, noTopicShift: true });
      conversation.dialog.turns = [...conversation.dialog.turns, ...savedTurns].slice(0, 8);
      conversation.refTurns = [...(conversation.refTurns ?? []), ...savedRefs].slice(0, 6);
      // 切り替える前の話題（人・曲）は、「さっきの人」「さっきの曲」で戻るときのために別に残す
      conversation.subjectBeforeShift = savedSubject ?? conversation.subjectBeforeShift ?? null;
      // 【R23】切り替える前に選んでいたライブも残す（「さっきのフェスで2曲目にやった曲は？」で戻るため）
      conversation.liveBeforeShift = savedLive ?? conversation.liveBeforeShift ?? null;
      const note = `「${shift.phrase}」とあったので、前の話の人・曲を引き継がずに答えています。`;
      return { ...inner, question: String(text ?? ""), topicShift: true, contextNote: [inner.contextNote, note].filter(Boolean).join(" "), trace: { ...(inner.trace ?? {}), route: `topicShift+${inner.trace?.route ?? "-"}` } };
    }
  }
  // 【R26】1つの文の中の言い直し（「しゅきぴのセンター じゃなくて 祝祭のセンター」）：言い直したあとの言い方で読む
  if (!options.noInlineCorrection) {
    const inline = resolveInlineCorrection(text, { parseQuestion, nameOf: (id) => nameOf(id), today });
    if (inline) {
      const inner = answerQuestionCore(inline.text, { ...options, noInlineCorrection: true });
      return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, inline.note].filter(Boolean).join(" ") };
    }
  }
  // 【R27】名詞の無い番号（「19thと20th、ビルボードの初週売上が多かったのは？」）：CD の言葉（売上・オリコン・発売・収録など）があり、ライブの言葉が無ければシングルの番号
  if (!options.noBareOrdinal) {
    const plainText = String(text ?? "").normalize("NFKC");
    // 番号のすぐ後ろが区切り（と・、・の・は・って など）のときだけ（「2nd season」「8th ANNIVERSARY」は違う）
    const bare = /(\d{1,2})(st|nd|rd|th)(?=\s*(と|、|,|の(?!\s*(ANNIV|周年|アニバ))|は|って|が|で|も|[？?]|$))/i;
    // 【2026-12-15 v450 data】曲名の中の番号（「The 5th」）はシングルの番号ではない（「The 5thの発売日」に5thシングルを答えない）
    if (bare.test(plainText) && !ORDINAL_SONG_TITLES.some((title) => plainText.toLowerCase().includes(title)) && /売上|売り上げ|売れ|オリコン|ビルボード|Billboard|最高位|何位|発売|リリース|収録|表題曲|カップリング|初週|シングル/i.test(plainText) && !/ライブ|公演|コンサート|ツアー|周年|ANNIVERSARY|LIVE|TOUR/i.test(plainText)) {
      const rewritten = plainText.replace(new RegExp(bare.source, "gi"), "$1$2シングル");
      const inner = answerQuestionCore(rewritten, { ...options, noBareOrdinal: true });
      return { ...inner, question: String(text ?? "") };
    }
  }
  // 【2026-12-15 v450 data】「＝LOVEのセンターは？」「＝LOVEのMVは？」：グループ名と同じ曲名の「＝LOVE」を、曲として読む
  //   （以前は「うまく見つけられませんでした」。「＝LOVEの発売日は？」は曲として答えていたので、それにそろえる）
  if (!options.noLoveSongTitle) {
    const plainText = String(text ?? "").normalize("NFKC").trim();
    //   後ろまで閉じた短い聞き方だけを曲として読む。グループのことを聞く言い方（「センターが一番多いのは」「センター一覧」「MV一覧」など）は奪わない
    if (LOVE_SONG_TITLE_QUESTION.test(plainText) && !LOVE_GROUP_QUESTION_WORDS.test(plainText)) {
      const inner = answerQuestionCore(plainText.replace(/^=\s*LOVE/i, "「＝LOVE」"), { ...options, noLoveSongTitle: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, "1stシングルの曲「＝LOVE」として答えています。"].filter(Boolean).join(" ") };
    }
  }
  // 【R27】「諸橋沙夏の出身県で撮影されたMVは？」：人の出身の県を条件に使う質問で、ふつうの答えが出身だけを答えたら、県の名前に置きかえて答え直す
  if (!options.noHomePref) {
    const plainText = String(text ?? "").normalize("NFKC");
    const home = new RegExp(`(${MEMBERS.map((member) => member.name).join("|")})(さん|ちゃん)?の(出身県|出身地|出身の県|地元|生まれた県|出身)(?=で|に|の|にある|と)`).exec(plainText);
    const member = home ? MEMBERS.find((entry) => entry.name === home[1]) : null;
    const restText = home ? plainText.slice(home.index + home[0].length) : "";
    if (member?.birthplace && /MV|聖地|ロケ|撮影|ライブ|公演|会場|コンサート|メンバー|出身の人/.test(restText)) {
      const snapshot = conversation ? cloneConversation(conversation) : null;
      const plain = answerQuestionCore(text, { ...options, noHomePref: true });
      if (!(plain.status !== QA_STATUS.ANSWER || plain.intent === "memberBirthplace") || (conversation && !snapshot)) return plain;
      if (conversation) {
        for (const key of Object.keys(conversation)) delete conversation[key];
        Object.assign(conversation, snapshot);
      }
      const inner = answerQuestionCore(`${plainText.slice(0, home.index)}${member.birthplace}${restText}`, { ...options, noHomePref: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, `${member.name}の出身は${member.birthplace}なので、${member.birthplace}として答えています。`].filter(Boolean).join(" ") };
      if (conversation) {
        for (const key of Object.keys(conversation)) delete conversation[key];
        Object.assign(conversation, snapshot);
      }
      return answerQuestionCore(text, { ...options, noHomePref: true });
    }
  }
  // ふつうの答えが「その言葉の人」だけを答えた・答えられなかったときだけ、名前に置きかえた答えを使う（ふつうの答えが全体に答えていれば、そちらを使う）
  if (!options.noDescriptor) {
    const described = resolveMemberDescriptor(text, today);
    if (described) {
      const snapshot = conversation ? cloneConversation(conversation) : null;
      const plain = answerQuestionCore(text, { ...options, noDescriptor: true });
      const plainOk = plain.status === QA_STATUS.ANSWER && !/^(ageRank|memberReference|heightRank|memberProfile|memberRank)$/.test(plain.intent ?? "");
      if (plainOk || (conversation && !snapshot)) return plain;
      if (conversation) {
        for (const key of Object.keys(conversation)) delete conversation[key];
        Object.assign(conversation, snapshot);
      }
      const inner = answerQuestionCore(described.text, { ...options, noDescriptor: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, described.note].filter(Boolean).join(" ") };
      if (conversation) {
        for (const key of Object.keys(conversation)) delete conversation[key];
        Object.assign(conversation, snapshot);
      }
      return answerQuestionCore(text, { ...options, noDescriptor: true });
    }
  }
  // 【R27】「場所はいいや、じゃあMVの公開日だけ教えて」「それはいいから〜」：話を打ち切る前置きを外して答える（会話の続きの読み方はそのまま）
  if (!options.noDiscourseLead) {
    const lead = /^[^、。？?]{1,10}(は|って)(いいや|いいよ|いいから|もういい|いらない|大丈夫)[、,\s]*/.exec(String(text ?? "").normalize("NFKC"));
    if (lead && String(text ?? "").normalize("NFKC").length - lead[0].length >= 4) {
      const inner = answerQuestionCore(String(text ?? "").normalize("NFKC").slice(lead[0].length), { ...options, noDiscourseLead: true });
      return { ...inner, question: String(text ?? "") };
    }
  }
  // 【R27】「その先に出たほうでセンターは？」「多いほうの人が〜」：直前の答えが1曲・1人を選んだときの「（〜）ほう」は、その曲・その人
  if (conversation && !options.noSidePointer) {
    const side = /^(じゃあ|では)?[、,\s]*(その|この)?[、\s]*([^、。？?\s]{1,8}?)(ほう|方)(の(人|子|メンバー|曲)|で|は|の|って)/.exec(String(text ?? "").normalize("NFKC"));
    const turn = side ? (conversation.dialog?.turns ?? []).find((entry) => entry.status === QA_STATUS.ANSWER) : null;
    // 比べた言葉（多い・早い・先に出た…）の「ほう」だけ。直前の質問が比べて1つを選ぶ質問（どっち・一番）だったときだけ
    const comparative = side && /^(多い|少ない|高い|低い|若い|年上の|年下の|先に出た|後に出た|あとに出た|早い|遅い|新しい|古い|大きい|小さい|長い|短い|先|後|多かった|少なかった|早かった|遅かった|上の|下の|勝った)$/.test(side[3]);
    // 向き（早い⇔遅い・多い⇔少ない…）が直前の質問と同じときだけ（「どっちが先に出た？」のあとの「あとに出たほう」は、選ばなかったほう。2つの比べの答え方に任せる）
    const DIRECTIONS = [/早|先|古|前/, /遅|後|あと|新し|最近/, /多/, /少/, /高|上/, /低|下/, /若|年下/, /年上/];
    const directionOf = (word) => DIRECTIONS.findIndex((pattern) => pattern.test(word));
    const sameDirection = side && turn && directionOf(side[3]) >= 0 && DIRECTIONS[directionOf(side[3])].test(String(turn.question ?? "").replace(/どっち|どちら/g, ""));
    if (side && turn && comparative && sameDirection && turn.intent !== "compareTwo" && /どっち|どちら|一番|いちばん|多い|少ない|早い|遅い|先|後/.test(String(turn.question ?? "")) && (turn.frame?.byKind?.members ?? []).length <= 1) {
      const songs = turn.frame?.byKind?.songs ?? [];
      const people = [...new Set([turn.answerMemberId, ...(turn.answerMemberIds ?? [])].filter(Boolean))];
      const asksPerson = /人|子|メンバー/.test(side[6] ?? "");
      const name = asksPerson && people.length === 1 ? nameOf(people[0]) : !asksPerson && songs.length === 1 && !people.length ? `「${SONG_BY_ID.get(songs[0])?.title}」` : null;
      if (name && !/undefined/.test(name)) {
        const raw = String(text ?? "").normalize("NFKC");
        const rest = raw.slice(side.index + side[0].length);
        const joint = asksPerson ? (/^(が|は|の|で|って)/.test(rest) ? "" : "は") : side[5] === "で" ? "で" : side[5] === "は" || side[5] === "って" ? "は" : "の";
        const inner = answerQuestionCore(`${name}${joint}${rest}`, { ...options, noSidePointer: true });
        if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, `「${side[0].replace(/(で|は|の|って)$/, "")}」は、前の答えの${name}として答えています。`].filter(Boolean).join(" ") };
      }
    }
  }
  // 【v447 history】「〜が休養に入る前の最後の公演」「〜が復帰したライブ」：公演の名前に置きかえて、曲順の答え方で答える
  if (!options.noHistoryShow) {
    const shown = rewriteHistoryShowPhrase(text);
    if (shown) {
      const inner = answerQuestionCore(shown.text, { ...options, noHistoryShow: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, shown.note].filter(Boolean).join(" ") };
    }
  }
  // 【v448 center】前の答えがセンターの歴史の答えのときの「卒業メンバーも含めて」「単独センターの曲数は？」
  if (conversation && !options.noCenterFollowUp && !parseQuestion(text).memberIds.length) {
    const followed = rewriteCenterFollowUp(text, conversation.dialog?.turns ?? []);
    if (followed) {
      const inner = answerQuestionCore(followed.text, { ...options, noCenterFollowUp: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, followed.note].filter(Boolean).join(" ") };
    }
  }
  // 【v447 history】前の答えが歴史の答え（休止・センター交代）のときの「その時期の曲」「次のセンターは？」
  if (conversation && !options.noHistoryFollowUp) {
    const followed = rewriteHistoryFollowUp(text, conversation.dialog?.turns ?? []);
    if (followed) {
      const inner = answerQuestionCore(followed.text, { ...options, noHistoryFollowUp: true });
      if (inner.status === QA_STATUS.ANSWER) return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, followed.note].filter(Boolean).join(" ") };
    }
  }
  if (conversation && !options.noPositionPointer) {
    const pointed = resolvePositionPointer(text, conversation);
    if (pointed) {
      const inner = answerQuestionCore(pointed.text, { ...options, noPositionPointer: true });
      return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, pointed.note].filter(Boolean).join(" ") };
    }
  }
  // 【R23】1つの文で続けて聞く質問（「9周年1日目の最後の曲、そのMVの公開日は？」「絶アイのセンターだれ？あとその人どこ出身」）：
  // 1段目を会話の1ターンとして答え、答えが1つに決まれば2段目をその続きとして答える（js/qaChain.js）。画面から聞いたときだけ
  if (conversation && !options.noChain && !options.bind) {
    const chained = answerChainQuestion(text, options, today, conversation);
    if (chained) return chained;
  }
  // 【R26】前の質問が「どのライブか」決まらずに答えられなかったあとの名前だけの返事（「国立競技場のやつ」「IGアリーナのとき」）：
  // 前の質問をその名前のこととして答え直す（答えか候補が出たときだけ。出なければ今までどおり）
  if (conversation && !options.noFragment && !options.bind && !(conversation.pendingCandidates ?? []).length) {
    const fragment = readFragmentCompletion(text, conversation.dialog?.turns?.[0], { parseQuestion, matchLiveShows });
    if (fragment) {
      const probe = answerQuestionCore(fragment.text, { today, noFragment: true, noNavigation: true });
      if (probe.status === QA_STATUS.ANSWER || probe.status === QA_STATUS.CANDIDATES) {
        const inner = answerQuestionCore(fragment.text, { ...options, noFragment: true });
        return { ...inner, question: String(text ?? ""), contextNote: [inner.contextNote, fragment.note].filter(Boolean).join(" "), trace: { ...(inner.trace ?? {}), route: `fragment+${inner.trace?.route ?? "-"}` } };
      }
    }
  }
  // 【R23】話題を切り替えたあとで「さっきのフェス・ライブ・公演」：切り替える前に選んでいたライブに戻して、「その〜」として読む
  if (conversation?.liveBeforeShift && /さっきの(フェス|ライブ|公演|ステージ|コンサート)/.test(String(text ?? ""))) {
    conversation.selectedLiveId = conversation.liveBeforeShift;
    conversation.liveBeforeShift = null;
    text = String(text).replace(/さっきの(フェス|ライブ|公演|ステージ|コンサート)/, "その$1");
  }
  // 【R22】話題を切り替えたあとで「さっきの人・さっきの曲」と前の話題に戻る：今の話題に同じ種類が無ければ、切り替える前の話題を使う
  if (conversation?.subjectBeforeShift && /さっき|前に聞いた|最初に聞いた|話(を|は|が)?戻|元の話|戻るけど|戻って/.test(String(text ?? ""))) {
    const before = conversation.subjectBeforeShift;
    const wantKind = /人|子|メンバー|彼女/.test(String(text)) ? QA_SUBJECT_KIND.MEMBER : /曲|歌/.test(String(text)) ? QA_SUBJECT_KIND.SONG : null;
    if ((!wantKind || before.kind === wantKind) && conversation.subject?.kind !== before.kind) conversation.subject = before;
    // 【R23】「さっきの子は何県の出身？」：切り替える前の人の名前に置きかえて、1問として読む（話題の人を指す言葉の形によらず）
    if (before.kind === QA_SUBJECT_KIND.MEMBER && before.name && wantKind === QA_SUBJECT_KIND.MEMBER) {
      text = String(text).normalize("NFKC").replace(/^(そういえば|そう言えば|ところで)?[、,\s]*/, "").replace(/(さっきの|前に聞いた|最初に聞いた)([^、,？?\d２-９二三]{0,15}?)(子|人|メンバー)(さん|ちゃん)?(は|って|の|が)?/, (whole, lead, middle, noun, honor, particle) => `${before.name}${particle ?? "の"}`);
    }
    conversation.subjectBeforeShift = null;
  }
  // 【R22】「同じ年に生まれたメンバーは？」（名前が無い）：今の話題の人と同じ年生まれ、として読む
  if (conversation?.subject?.kind === QA_SUBJECT_KIND.MEMBER && conversation.subject.name && BORN_SAME_YEAR.test(String(text ?? "")) && !parseQuestion(text).memberIds.length) {
    text = `${conversation.subject.name}と${String(text).replace(/^(じゃあ|では|で)?[、,\s]*/, "")}`;
  }
  // 【R22】「その曲と恋人以上、好き未満は、どっちが先？」「それと劇薬中毒だと、どっちが多い？」：指す言葉と名前を挙げた曲の2つ。
  // 指す言葉を前の答えの曲名に置きかえて、名前を挙げた2曲の質問として読む（名前を挙げた曲が1つで、前の答えの曲と違うときだけ）
  let namedPairRewritten = false;
  // 【R24】「その表題曲とさっきの曲、MVが先に出たのは？」：指す言葉が2つ。「その〜」は前の答えの曲、「さっきの〜」はそれより前に話した別の曲
  const twoPointers = conversation ? /(その|この)(表題曲|曲|カップリング曲?)(と|や)[、,\s]*(さっきの|前の|最初の|1つ前の)(曲)/.exec(String(text ?? "").normalize("NFKC")) : null;
  if (twoPointers) {
    const recentSong = conversation.lastAnswerSongId ?? (conversation.subject?.kind === QA_SUBJECT_KIND.SONG ? conversation.subject.ids?.[0] : null);
    const songOfTurn = (turn) => {
      const ids = [...new Set(turn?.frame?.byKind?.songs ?? [])];
      if (ids.length) return ids.length === 1 ? ids[0] : null;
      const asked = parseQuestion(turn?.effectiveQuestion ?? turn?.question ?? "").songIds;
      return asked.length === 1 ? asked[0] : null;
    };
    const earlierSong = (conversation.dialog?.turns ?? []).map(songOfTurn).find((id) => id && id !== recentSong) ?? null;
    if (recentSong && earlierSong && SONG_BY_ID.has(recentSong) && SONG_BY_ID.has(earlierSong)) {
      const normalized = String(text).normalize("NFKC");
      text = `${normalized.slice(0, twoPointers.index)}「${SONG_BY_ID.get(recentSong).title}」と「${SONG_BY_ID.get(earlierSong).title}」${normalized.slice(twoPointers.index + twoPointers[0].length)}`;
      namedPairRewritten = true;
    }
  }
  // 【R26】「さっきのラストノートとその曲だと」：指す言葉があとに来る形（「Xとその曲」）も同じ
  const pairPointer = conversation && !namedPairRewritten ? /(その|この|さっきの)曲(?=と|や)|^(じゃあ|では)?[、,\s]*それ(?=と|や)|[とや](その|この)曲(?=だと|で|は|、|の|って|を)/.exec(String(text ?? "").normalize("NFKC")) : null;
  if (pairPointer) {
    // 【R26】一覧から1曲を選んだ答え（「いちばん最近発売されたのは」）の曲も、指す先にする（選んだ項目・前の答えの参照が1曲のとき）
    const primarySongs = (conversation.refTurns?.[0]?.primary ?? []).filter((ref) => ref.type === "song").map((ref) => ref.id);
    const pointedSongId = conversation.lastAnswerSongId ?? (conversation.pickedItem?.type === "song" ? conversation.pickedItem.songId ?? conversation.pickedItem.id : null) ?? (primarySongs.length === 1 ? primarySongs[0] : null) ?? (conversation.subject?.kind === QA_SUBJECT_KIND.SONG ? conversation.subject.ids?.[0] : null);
    const named = parseQuestion(text).songIds;
    if (pointedSongId && SONG_BY_ID.has(pointedSongId) && named.length === 1 && named[0] !== pointedSongId) {
      const normalized = String(text).normalize("NFKC");
      text = `${normalized.slice(0, pairPointer.index)}${pairPointer[0].replace(/(その|この|さっきの)曲|それ/, `「${SONG_BY_ID.get(pointedSongId).title}」`)}${normalized.slice(pairPointer.index + pairPointer[0].length)}`;
      namedPairRewritten = true;
    }
  }
  // 【R23】「その人と諸橋沙夏、背が高いのはどっち？」：人を指す言葉を前の答えの人（1人）に置きかえて、名前を挙げた2人の質問として読む
  const memberPairPointer = conversation && !namedPairRewritten ? /(その|この|さっきの)(人|子|メンバー)(?=と|や)/.exec(String(text ?? "").normalize("NFKC")) : null;
  if (memberPairPointer) {
    // 前の答えが「答えの人」として1人を挙げたときだけ（話題の人で推測しない。前の答えがメンバーでない人のこともある）
    const pointedMemberId = conversation.lastAnswerMemberId ?? null;
    const namedMembers = parseQuestion(text).memberIds;
    if (pointedMemberId && MEMBER_BY_ID.has(pointedMemberId) && namedMembers.length === 1 && namedMembers[0] !== pointedMemberId) {
      const normalized = String(text).normalize("NFKC");
      text = `${normalized.slice(0, memberPairPointer.index)}${nameOf(pointedMemberId)}${normalized.slice(memberPairPointer.index + memberPairPointer[0].length)}`;
      namedPairRewritten = true;
    }
  }
  // 【R21】確かめた候補への返事に、続けて聞くことが付いている（「18日のほうの2人で、年下なのは？」）：
  // 選ぶ部分で元の質問に答えてから（会話に1ターンとして残す）、続きの質問をその答えへの続きとして答える
  if (conversation && !options.noReplyTail) {
    todayForActivities = today;
    const split = splitClarifyReplyTail(text, conversation, clarifyReplyOptions());
    if (split) {
      const first = answerQuestionCore(split.head, { ...options, noReplyTail: true });
      if (first.status === QA_STATUS.ANSWER) {
        const second = answerQuestionCore(split.tail, { ...options, noReplyTail: true });
        return { ...second, question: String(text ?? ""), contextNote: [first.contextNote, `「${split.head}」で選んだ答え（${String(first.text ?? "").slice(0, 60)}）に続けて、「${split.tail}」に答えています。`].filter(Boolean).join(" ") };
      }
      return first;
    }
  }
  todayForActivities = today;
  setSetlistFilterToday(today);
  // 【R24】答える前の会話の状態（「この曲のコールを覚えたい」の「この曲」を、答えたあとの状態ではなく前の答えで決めるため）
  const navBefore = conversation ? { songId: conversation.lastAnswerSongId ?? (conversation.subject?.kind === QA_SUBJECT_KIND.SONG ? conversation.subject.ids?.[0] ?? null : null), memberId: conversation.lastAnswerMemberId ?? (conversation.subject?.kind === QA_SUBJECT_KIND.MEMBER ? conversation.subject.ids?.[0] ?? null : null), liveId: conversation.selectedLiveId ?? null } : null;
  // 【R20→R21】「（一覧を指す言葉＋聞くこと）を、（性質）の順に並べて」：一覧の質問として答えてから、比べる性質の表で並べる（js/qaCompare.js）
  const sortRequest = options.noSortSplit ? null : splitSortClause(text);
  if (sortRequest) text = sortRequest.question;
  // 【R21】曲順の位置の言い方（「Overtureの次」「5番目にやった曲」「ラストを飾った曲」）と否定の言い方（「Wセンターじゃない」）を、
  // 決まった言い方（「1曲目」「5曲目」「最後の曲」「Wセンターを除く」）にそろえて読む
  const original = parseQuestion(canonicalizeQuestion(text) ?? text);
  let parsed = original;
  let answer = null;
  let contextNote = null;
  // 【R18】確かめる流れで選んだ候補（元の質問をもう一度答える間だけ、そのライブに決める）
  const previousBind = activeBind;
  activeBind = options.bind ?? null;
  applyBind(activeBind);
  let usedClarify = null;
  // 【R18】段ごとの記録（どの段で答えが決まり、どの点検で止まったか。失敗の原因を自動で分けるため）
  let route = null;
  let routedIntent = null;
  let guard = null;
  // 【R26】条件を変えて作り直した式（会話の式を入れかえる）
  let rebuiltSteps = null;
  try {
    // 【R21】会話の状態で、指す言い方を具体的な名前に置きかえる（並びの位置「最初に挙げた方の〜」・言い直し「やっぱり1日目にして」）。
    // 置きかえた質問は、1問として今の仕組みで答える。確かめた候補への返事のときは使わない（返事の読み方に任せる）
    let framedRoute = null;
    // 【R22】答えが決まらなかった質問（「MV の監督は？」）のあとの「その人」「その曲」：前の話題の人・曲で推測して続けない
    const unresolved = conversation && !options.noDialogFrame ? readUnresolvedPointer(original.raw, conversation) : null;
    if (unresolved) {
      answer = notFound("unresolvedReference", unresolved.text, { reason: "noData", guarded: true, handled: ["reference"] });
      framedRoute = "frame:unresolved";
    }
    if (!answer && conversation && !options.noDialogFrame && !resolveClarifyReply(original.raw, conversation, clarifyReplyOptions())) {
      const tools = dialogFrameTools();
      // 【R23】前の答えの一覧（曲・CD）を、性質の順に並べ替える（人の並べ替えは今までの答え方）
      const sortedList = resolveSortList(original.raw, conversation, tools);
      if (sortedList && sortedList.kind !== "member") {
        const items = sortedList.kind === "song" ? songItems(sortedList.ids.map((id) => SONG_BY_ID.get(id)).filter(Boolean)) : sortedList.ids.map((id) => ({ id, type: sortedList.kind, label: tools.label(sortedList.kind, id), search: normalizeTerm(tools.label(sortedList.kind, id) ?? "") }));
        answer = result(QA_STATUS.ANSWER, "listSorted", { guarded: true, text: `${sortedList.attribute.label}で並べると、${sortedList.shown.join("→")}です。`, resultSet: makeResultSet(sortedList.kind, `並べた${sortedList.kind === "song" ? "曲" : "CD"}`, items, "given"), evidence: [evidence("曲・CD のデータ")] });
        contextNote = `前の答えの一覧（${sortedList.ids.length}件）を、${sortedList.attribute.label}で並べました。`;
        framedRoute = "frame:sort";
      }
      const picked = answer ? null : resolvePickByProperty(original.raw, conversation, tools);
      // 前の一覧の1つずつに同じことを聞く（「その2曲のセンターは？」）：1つずつの答えをまとめる
      const each = picked || answer ? null : resolveEachOfList(original.raw, conversation, tools);
      if (each) {
        const mapped = combineMappedAnswers(each.items.map((item) => ({ item, answer: answerQuestionCore(item.text, { today }) })));
        if (mapped.status === QA_STATUS.ANSWER && mapped.reason !== "partialCondition") {
          answer = mapped;
          contextNote = each.note;
          framedRoute = "frame:each";
        }
      }
      if (picked?.answer) {
        answer = { ...picked.answer, guarded: true };
        contextNote = picked.answer.contextNote ?? null;
        framedRoute = "frame:pick";
      }
      const framed = answer ? null : picked ?? resolvePerformancePick(original.raw, conversation, tools) ?? resolveOrdinalReference(original.raw, conversation, tools) ?? resolveSuperlativeThenAsk(original.raw, conversation, tools) ?? resolveSlotRetry(original.raw, conversation, tools);
      if (framed) {
        const inner = answerQuestionCore(framed.text, { today, noDialogFrame: true });
        if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) {
          answer = { ...inner, guarded: true };
          parsed = parseQuestion(framed.text);
          contextNote = framed.note;
          framedRoute = framed === picked ? "frame:pick" : framed.picked ? "frame:ordinal" : "frame:retry";
        }
      }
    }
    // 【R26】条件を変えて作り直す（「年を2024年に変えて同じように」「メンバーを佐々木舞香に変えたら？」「じゃなくてA型で」）：
    // 前の答えを作った流れ（式。js/qaExprChain.js）の中の同じ種類の値だけを入れかえ、新しい会話の中で1段ずつ答え直す。
    // 確かめている途中（候補が残っている）のときは使わない（返事の読み方に任せる）
    if (!answer && conversation && !options.noRebuild && !options.noDialogFrame && conversation.exprChain?.length && !(conversation.pendingCandidates ?? []).length) {
      const rebuild = readRebuildRequest(original.raw, conversation.exprChain, { parseQuestion, nameOf: (id) => nameOf(id), today });
      if (rebuild) {
        const replay = createQaConversation();
        let last = null;
        for (const [index, step] of rebuild.steps.entries()) {
          last = answerQuestionCore(step.text, { today, conversation: replay, noRebuild: true, noNavigation: true });
          const final = index === rebuild.steps.length - 1;
          if (!(last.status === QA_STATUS.ANSWER || (final && last.status === QA_STATUS.NOT_FOUND && last.reason === "noData"))) {
            last = null;
            break;
          }
        }
        if (last) {
          answer = { ...last, actions: undefined, guarded: true };
          contextNote = rebuild.note;
          framedRoute = "frame:rebuild";
          rebuiltSteps = rebuild.steps;
        }
      }
    }
    // 【R26】「2日目も同じ曲で締めた？」「2日目も同じ曲順だった？」：前の質問を、同じライブのその日の公演に決めて答え直し、前の答えと比べる
    if (!answer && conversation && !options.noDialogFrame && !(conversation.pendingCandidates ?? []).length) {
      const sameDay = /(DAY\s*[0-9]|[0-9一二]日目|初日|最終日|[12１２]部|昼公演|夜公演)(の方|のほう|の公演)?(も|でも)[、,\s]*(同じ|一緒)/i.exec(original.raw.normalize("NFKC"));
      const previousTurn = conversation.dialog?.turns?.[0];
      const previousPerfId = conversation.lastPerfId ?? conversation.recentPerfId ?? null;
      const show = sameDay && previousPerfId && previousTurn?.status === QA_STATUS.ANSWER ? liveShowOfPerformance(previousPerfId) : null;
      const target = show ? selectShowPerformances(show, sameDay[1], {}).perfs : [];
      if (show && target.length === 1 && target[0].id !== previousPerfId) {
        const previousQuestion = previousTurn.effectiveQuestion ?? previousTurn.question;
        const inner = answerQuestionCore(previousQuestion, { today, bind: { type: "perf", id: target[0].id }, noDialogFrame: true });
        const beforeSong = conversation.lastAnswerSongId ? SONG_BY_ID.get(conversation.lastAnswerSongId) : null;
        const afterSong = inner.answerSongId ? SONG_BY_ID.get(inner.answerSongId) : null;
        const orderOf = (text) => /([0-9]+)曲目/.exec(String(text ?? ""))?.[1] ?? null;
        const beforeOrder = orderOf(previousTurn.answerText);
        const afterOrder = orderOf(inner.text);
        const label = `${target[0].dayLabel ?? sameDay[1]}`;
        let lead = null;
        if (inner.status === QA_STATUS.ANSWER && /何曲目|何番目|曲順/.test(`${previousQuestion} ${original.raw}`) && beforeOrder && afterOrder) lead = beforeOrder === afterOrder ? `はい、${label}も${afterOrder}曲目でした。` : `いいえ、${label}は${afterOrder}曲目でした（前の答えは${beforeOrder}曲目）。`;
        else if (inner.status === QA_STATUS.ANSWER && beforeSong && afterSong) lead = beforeSong.id === afterSong.id ? `はい、${label}も「${afterSong.title}」でした。` : `いいえ、${label}は「${afterSong.title}」でした（前の答えは「${beforeSong.title}」）。`;
        if (lead) {
          answer = { ...inner, text: `${lead} ${inner.text}`, guarded: true };
          contextNote = `前の質問（${previousQuestion}）を、${label}の公演で答え直して比べています。`;
          framedRoute = "frame:sameDay";
        }
      }
    }
    // 【R26】前の答えが曲の一覧（2〜10曲）のときの「あの曲って何曲目？」「それ、センターは誰？」：どの曲のことか確かめる（候補を選ぶと元の質問に答える）。
    // 曲順を聞くときは、前の答えの公演に決めて答え直す
    if (!answer && conversation && !options.noDialogFrame && !(conversation.pendingCandidates ?? []).length && !original.songIds.length && !conversation.lastAnswerSongId && conversation.subject?.kind !== QA_SUBJECT_KIND.SONG) {
      const listIds = conversation.lastResultSet?.type === "song" ? conversation.lastResultSet.items.map((entry) => entry.songId ?? entry.id).filter((id) => SONG_BY_ID.has(id)) : [];
      const pointed = readSingularPointerOnList(original.raw, listIds, (id) => SONG_BY_ID.get(id)?.title ?? id);
      if (pointed) {
        const perfId = conversation.lastPerfId ?? conversation.recentPerfId ?? null;
        const bind = /何曲目|何番目|セトリ|曲順/.test(original.raw) ? (perfId ? { type: "perf", id: perfId } : conversation.selectedLiveId ? { type: "live", id: conversation.selectedLiveId } : null) : null;
        answer = result(QA_STATUS.CANDIDATES, "ambiguousReference", { guarded: true, text: `前の答えに曲が${pointed.candidates.length}曲あります。「${pointed.pointer}」はどの曲のことですか？`, candidates: pointed.candidates.map((candidate) => ({ ...candidate, bind })), evidence: [evidence("前の答えに出た曲")] });
        framedRoute = "frame:pointerClarify";
      }
    }
    // 【R25】状態を聞く質問（「もう終わった？」「今も続いてる？」「もう発売されてる？」「確定してる情報？」）：
    // どの記録の話か1つに決まれば、状態の言葉（開催予定・発売済み・継続中・終了・推定 など）を答えの頭に置いて答える（js/qaStatus.js）。
    // 指す言葉（その曲・それ）は前の答えの曲に置きかえる（置きかえられなければ使わない）。確かめている途中のときは使わない
    if (!answer && !options.noStatus && !(conversation?.pendingCandidates ?? []).length && readStatusAsk(original.raw)) {
      const statusText = statusQuestionText(original.raw, conversation);
      const statusParsed = statusText ? parseQuestion(statusText) : null;
      const state = statusParsed ? answerStatusQuestion(statusText, { today, memberIds: statusParsed.memberIds, songIds: statusParsed.songIds }) : null;
      if (state) {
        answer = result(state.status, state.intent, { ...state, guarded: true });
        if (statusText !== original.raw.normalize("NFKC")) contextNote = "前の答えの曲について答えています。";
        framedRoute = "status";
      }
    }
    // 【R25】聖地を場所から引く質問（場所→MV の曲・その場所は聖地か）・曲の撮影地の数・同じ県で撮った曲・訪問をおすすめしない場所の行き方・
    // データに無い場所（js/qaSeichiAsk.js）。指す言葉で始まる続きの質問には使わない（続きの読み方に任せる）
    // 【v437 海外の聖地】海外の場所・海外の撮影・海外のライブの質問は js/qaSeichiOverseas.js（decide の中）が答える（ここは国内の場所）
    // 【R26】「その県で撮影されたMV」「そこで撮られたMV、ほかにもある？」：場所を指す言葉を前の答えの県・聖地に置きかえる。「ほか」は前の答えの曲を除く
    // 【R27】「そこって何県？」「その会場って何市？」：前の答えの文に、場所の県（市）がちょうど1つ書かれていれば、それを答える
    const whereAsk = conversation && !answer ? /^(じゃあ|では|ちなみに)?[、,\s]*(そこ|その場所|その会場|そのロケ地|その撮影地|その聖地|そのスポット|その会場の場所)(って|は|の場所は|が)?[、,\s]*(何県|どこの県|何都道府県|どこの都道府県|都道府県|何市|どこの市|どこの町|何区)/.exec(original.raw.normalize("NFKC").trim()) : null;
    if (whereAsk) {
      // 直前の答えに場所が無ければ（「何県？」に答えたあとの「何市？」）、もう少し前の答え（3つ前まで）
      const before = (conversation.dialog?.turns ?? []).slice(0, 3).map((turn) => String(turn.answerText ?? "").normalize("NFKC")).find((text) => PREFECTURE_NAMES.filter((pref) => text.includes(pref)).length === 1 && !/^前の答えの場所は/.test(text)) ?? "";
      const prefs = PREFECTURE_NAMES.filter((pref) => before.includes(pref));
      const asksCity = /市|町|区/.test(whereAsk[4]);
      const city = asksCity && prefs.length === 1 ? new RegExp(`${prefs[0]}[\s　]*([^\s　、。）)・]{1,8}?(市|町|村|区))`).exec(before)?.[1] ?? null : null;
      if (prefs.length === 1 && (!asksCity || city)) {
        answer = result(QA_STATUS.ANSWER, "placePrefecture", { text: `前の答えの場所は、${asksCity ? `${prefs[0]}${String(city).trim()}` : prefs[0]}です（前の答えの記録より）。`, guarded: true, contextNote: "前の答えに書いた場所の住所（都道府県・市）で答えています。" });
        framedRoute = "placePrefecture";
      }
    }
    const placePointer = conversation && !options.noSeichiAsk ? resolvePlacePointer(original.raw, { text: conversation.dialog?.turns?.[0]?.answerText ?? "" }) : null;
    const seichiRaw = placePointer?.text ?? original.raw;
    if (!answer && !options.noSeichiAsk && !/^(じゃあ|では)?[、,\s]*(その|この|それ|そこ|あれ)/.test(seichiRaw.normalize("NFKC")) && !answerSeichiOverseas(original)) {
      const seichiParsed = placePointer ? parseQuestion(seichiRaw) : original;
      const seichi = answerSeichiQuestion(seichiRaw, { songIds: seichiParsed.songIds, memberIds: seichiParsed.memberIds, excludeSongIds: placePointer ? [conversation.lastAnswerSongId, ...(conversation.dialog?.turns?.[0]?.frame?.byKind?.songs ?? [])].filter(Boolean) : [] });
      if (seichi) {
        answer = result(seichi.status, seichi.intent, { ...seichi, guarded: true });
        framedRoute = "seichiAsk";
        if (placePointer) contextNote = `前の答えの「${placePointer.place}」について答えています。`;
      }
    }
    // 【R25】メンバー同士の共通点・違い（「X と出身がかぶってるメンバー」「A と B、血液型と星座はそれぞれ同じ？」）（js/qaMemberCommon.js）。
    // 「その2人」は前の答えの2人。名前・性質・「同じ／違う」を全部読めたときだけ
    if (!answer && !options.noMemberCommon) {
      const pointsPair = conversation && /(その|この|さっきの)(2人|二人|ふたり|人たち)/.test(original.raw.normalize("NFKC")) && (conversation.lastAnswerMemberIds ?? []).length === 2;
      // 【R26】「その子とおんなじ血液型のメンバー」：前の答えの1人
      const pointedOne = conversation && !pointsPair && /(その|この|さっきの)(子|人|メンバー)(と|に)|彼女(と|に)/.test(original.raw.normalize("NFKC")) ? conversation.lastAnswerMemberId ?? (conversation.subject?.kind === QA_SUBJECT_KIND.MEMBER && (conversation.subject.ids ?? []).length === 1 ? conversation.subject.ids[0] : null) : null;
      // 【R26】「その色がメンバーカラーだったメンバー、ほかにもいる？」：前の答えの人の、その性質（色・血液型・星座・出身）と同じ人
      const valuePointer = conversation && !original.memberIds.length && !pointsPair && !pointedOne ? /(その|この|同じ)(色|カラー|メンバーカラー|血液型|星座|出身地?|県)/.exec(original.raw.normalize("NFKC")) : null;
      // 県・出身は、前の答えが人の出身を答えたときだけ（前の答えに県の名前があれば、その県として読む：「その県の出身のメンバーは誰？」）
      const placeValue = valuePointer && /出身|県/.test(valuePointer[2]) && conversation.dialog?.turns?.[0]?.intent !== "memberBirthplace";
      const valueOwner = valuePointer && !placeValue && /(メンバー|人|子)|誰|だれ|ほかに|他に/.test(original.raw) ? conversation.lastAnswerMemberId ?? (conversation.subject?.kind === QA_SUBJECT_KIND.MEMBER && (conversation.subject.ids ?? []).length === 1 ? conversation.subject.ids[0] : null) : null;
      if (placeValue) {
        const place = resolvePlacePointer(original.raw, { text: conversation.dialog?.turns?.[0]?.answerText ?? "" });
        if (place) {
          const inner = answerQuestionCore(place.text, { today, noMemberCommon: true });
          if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) {
            answer = { ...inner, guarded: true };
            contextNote = `前の答えの「${place.place}」について答えています。`;
            framedRoute = "placePointer";
          }
        }
      }
      if (!answer && valueOwner && MEMBER_BY_ID.has(valueOwner)) {
        const attribute = /色|カラー/.test(valuePointer[2]) ? "メンバーカラー" : /血液型/.test(valuePointer[2]) ? "血液型" : /星座/.test(valuePointer[2]) ? "星座" : "出身";
        const sameAnswer = answerMemberCommon(`${nameOf(valueOwner)}と${attribute}が同じメンバーは？`, { memberIds: [valueOwner], names: [nameOf(valueOwner)] });
        if (sameAnswer) {
          answer = result(sameAnswer.status, sameAnswer.intent, { ...sameAnswer, guarded: true });
          contextNote = `前の答えの${nameOf(valueOwner)}の${attribute}と同じ人を答えています。`;
          framedRoute = "memberCommon";
        }
      }
      const commonIds = answer ? [] : original.memberIds.length ? original.memberIds : pointsPair ? conversation.lastAnswerMemberIds : pointedOne ? [pointedOne] : [];
      const common = commonIds.length ? answerMemberCommon(original.raw, { memberIds: commonIds, names: [...(original.entities ?? []).map((entity) => entity.term), ...(pointsPair ? ["その2人", "この2人", "さっきの2人", "その二人", "そのふたり", "このふたり"] : []), ...(pointedOne ? ["その子", "その人", "このメンバー", "そのメンバー", "この子", "この人", "さっきの子", "さっきの人", "彼女"] : [])] }) : null;
      if (common) {
        answer = result(common.status, common.intent, { ...common, guarded: true });
        if (!original.memberIds.length) contextNote = pointsPair ? "前の答えの2人について答えています。" : "前の答えの人について答えています。";
        framedRoute = "memberCommon";
      }
    }
    // 【R27】名前を挙げた人たちが一緒に出た記録（「莉沙と衣織が2人でWebモデルやったブランド」）
    if (!answer && original.memberIds.length >= 2 && !original.songIds.length) {
      const joint = answerJointRecords(original.raw, original.memberIds);
      if (joint) {
        answer = result(joint.status, joint.intent, { ...joint, guarded: true });
        framedRoute = "jointRecords";
      }
    }
    // 【R27】名前を挙げずに「同じ（性質）のメンバー同士」：今のメンバーを性質の値で分けた組（js/qaMemberCommon.js）
    if (!answer && !original.memberIds.length && !original.songIds.length && !/^(じゃあ|では)?[、,\s]*(その|この|それ|さっき)/.test(original.raw.normalize("NFKC"))) {
      const grouped = answerMemberGroups(original.raw, { inDialog: Boolean(conversation?.dialog?.turns?.length) });
      if (grouped) {
        answer = result(grouped.status, grouped.intent, { ...grouped, guarded: true });
        framedRoute = "memberGroups";
      }
    }
    // 【R25】記録（CM・企業コラボ・個人活動・舞台・声優）で人を集める集合：和（AかBのどちらか）・積（AにもBにも）・差（Aのうち、Bには入っていない）・
    // 絞る（Aのうち、卒業した人）。1つずつの記録の言い方が記録に決まるときだけ（js/qaMemberSets.js）
    if (!answer && !options.noMemberSet && !/^(じゃあ|では)?[、,\s]*(その|この|それ|さっき)/.test(original.raw.normalize("NFKC"))) {
      const memberSet = answerMemberSetQuestion(original.raw);
      if (memberSet) {
        answer = result(memberSet.status, memberSet.intent, { ...memberSet, guarded: true });
        framedRoute = "memberSet";
      }
    }
    // 【R24】公演の曲順の関係（「アンコール前の本編の最後」「アンコールの頭」「ダンストラック明け」「メドレーのあと」「ユニットのブロックの曲数」
    //  「1部ではやったのに2部から外れた曲」「両方のセトリ」「曲数が多かった日」）：公演と関係を全部読めたときだけ、関係の表で答える（js/qaSetlistRel.js）
    // 確かめている途中（候補が残っている）のときは使わない（返事の読み方に任せる）。会話の前の公演は「その日・その公演」と指したときだけ
    if (!answer && !options.noSetlistRel && !(conversation?.pendingCandidates ?? []).length) {
      const pointsPerf = /(その|この|同じ|さっきの)(日|公演|ライブ|コンサート|ステージ|ツアー)/.test(original.raw.normalize("NFKC"));
      const conversationPerfId = conversation && pointsPerf ? conversation.lastPerfId ?? conversation.recentPerfId ?? null : null;
      // 【R26】曲 → その曲が1曲目・最後などだった公演（「その曲」は前の答えの曲）
      const pointedSong = !original.songIds.length && conversation?.lastAnswerSongId && /^(じゃあ|では)?[、,\s]*(その曲|この曲|それ|その歌)/.test(original.raw.normalize("NFKC")) ? [conversation.lastAnswerSongId] : [];
      const rel = answerSongPositionPerformances(original.raw, { songIds: original.songIds.length ? original.songIds : pointedSong }) ?? answerSetlistRelation(original.raw, { memberIds: original.memberIds, conversationPerfId }) ?? answerPerformanceSetOp(original.raw, { memberIds: original.memberIds }) ?? (/^(その|この|それ|じゃあ)/.test(original.raw) ? null : answerPerformanceList(original.raw));
      if (rel) {
        answer = result(rel.status, rel.intent, { ...rel, guarded: true });
        framedRoute = "setlistRel";
      }
    }
    // 【R24】会話の中の一覧の操作（MV の公開日で選ぶ・ある曲の歌唱メンバーで人の一覧を絞る・曲の一覧の歌唱メンバーを合わせる）。js/qaListOps.js
    if (!answer && (conversation?.lastResultSet || (conversation?.lastAnswerMemberIds ?? []).length >= 2) && !(conversation?.pendingCandidates ?? []).length) {
      const listed = answerListOperation(original.raw, conversation, { songIdsIn: () => original.songIds });
      if (listed) {
        answer = result(listed.status, listed.intent, { ...listed, guarded: true });
        contextNote = listed.contextNote ?? null;
        framedRoute = "listOp";
      }
    }
    // 【R24】曲の条件に、ほかの記録との関係（テレビで歌った回数・セトリに入った公演の数・MV の公開日と発売日・ある公演で歌われた）が入っている質問：
    // 曲の条件の答え方で、全部の条件を組み合わせて答える（条件を全部読めたときだけ。読めなければ今までの流れ）
    // 前の答えの一覧を指す質問（「さっきの3曲のうち」）・年が記録の時期を指す質問（「2025年以降のセトリ」）は、今までの流れに任せる
    const relationRaw = original.raw.normalize("NFKC");
    const pointsList = /(さっき|その|この|前の|それ)(の)?(\d+|[一二三四五六七八九])?(曲|中|うち|一覧|リスト)|^(その|この|それ|じゃあ|では)/.test(relationRaw);
    const yearOfRecord = /\d{4}年(以降|以前|から|まで|より前|より後)?の(セトリ|セットリスト|ライブ|公演|テレビ|番組|音楽番組)/.test(relationRaw);
    if (!answer && !pointsList && !yearOfRecord && hasSongRelationPhrase(original.raw)) {
      const conditioned = answerSongConditions(original, today);
      if (conditioned && conditioned.status === QA_STATUS.ANSWER) {
        answer = result(conditioned.status, conditioned.intent, { ...conditioned, guarded: true, handled: [...(conditioned.handled ?? []), "songRelation"] });
        framedRoute = "songRelation";
      }
    }
    // 【R22】指す言葉を曲名に置きかえて2曲の質問にしたときは、前の話題（人）を足さない
    const followUp = conversation && !answer && !namedPairRewritten ? resolveFollowUp(original, conversation) : null;
    if (followUp?.kind === "clarifyReply") {
      // 【R18】確かめた候補を選んだ：元の質問を、ふつうの質問と同じ流れ（2段の質問・分けて答える・点検）でもう一度答える
      const { reply } = followUp;
      const rerun = (candidate) => {
        const inner = answerQuestionCore(candidate.rerun ?? candidate.question, { today, bind: candidate.bind ?? null });
        return { ...inner, guarded: true };
      };
      if (reply.kind === "choose") {
        const candidate = reply.candidate;
        answer = rerun(candidate);
        parsed = parseQuestion(candidate.question ?? candidate.rerun);
        contextNote = reply.note;
        usedClarify = { index: reply.index };
      } else if (reply.kind === "both") {
        // 【R21】曲の候補は曲として（答えの人は、それぞれの答えの人をまとめる。次の「その2人」が指せるように）
        answer = { ...combineMappedAnswers(reply.candidates.map((candidate) => ({ item: { id: candidate.songId ?? candidate.memberId ?? candidate.label, type: candidate.songId ? "song" : candidate.memberId ? "member" : undefined, name: candidate.label }, answer: rerun(candidate) }))), guarded: true };
        contextNote = reply.note;
        usedClarify = { index: null };
      } else {
        answer = result(QA_STATUS.CANDIDATES, "clarifyAgain", { text: reply.text, candidates: reply.candidates.map((candidate) => ({ label: candidate.label, question: candidate.question, rerun: candidate.rerun, bind: candidate.bind, memberId: candidate.memberId, date: candidate.attrs?.date ?? null })), guarded: true });
        usedClarify = { again: true };
      }
    } else if (followUp?.kind === "rerun") {
      // 【R18】前の答えの公演などに決めて、ふつうの流れで答え直す
      const inner = answerQuestionCore(followUp.text, { today, bind: followUp.bind ?? null });
      if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) {
        answer = { ...inner, guarded: true };
        parsed = parseQuestion(followUp.text);
        contextNote = followUp.note;
      }
    } else if (followUp?.kind === "resultOp") {
      answer = answerResultOp(followUp.op, conversation.lastResultSet, today);
      // 【R21】否定の条件（「〜を除く」「Wセンターじゃない」）を一覧に当てたときは、否定を読めたことを記す（点検で止めない）
      // 【R26】除く言葉（「フェスは外して」「東京以外」）を一覧に当てたときも同じ
      if (answer.status === QA_STATUS.ANSWER && ((followUp.op.songConstraints ?? []).some((constraint) => constraint.op === "ne" || /Not$|^centerCount$/.test(constraint.key ?? "")) || (followUp.op.negTerms ?? []).length || (followUp.op.negMemberIds ?? []).length || followUp.op.dateCompare?.negated)) answer = { ...answer, handled: [...(answer.handled ?? []), "negation"] };
      contextNote = answer.contextNote ?? null;
    } else if (followUp?.kind === "showDetail") {
      answer = answerShowDetail(followUp, original.raw, today);
      contextNote = answer.contextNote ?? null;
    } else if (followUp?.kind === "show") {
      answer = answerShowFollowUp(followUp, conversation, today, original.raw);
      contextNote = answer.contextNote ?? null;
    } else if (followUp?.kind === "answerText") {
      answer = result(followUp.answer.status, followUp.answer.intent, followUp.answer);
      contextNote = answer.contextNote ?? null;
      // 【R18】「その人が始球式をした球団は？」で前の答えに2人いても、記録があるのが1人だけなら、その人で答える（ほかの人は記録が無いと書く）。
      // 2人以上に記録があれば、今まで通り確かめる
      // 【R21】候補は6つまで。ほかの候補は「記録が無い」か「答えられない」（答えが出ない）なら、答えが出る1つに決める（答えられることで指す先を決める）
      if (answer.intent === "ambiguousReference" && (answer.candidates ?? []).length >= 2 && answer.candidates.length <= 6) {
        const tries = answer.candidates.map((candidate) => ({ candidate, inner: answerQuestionCore(candidate.question, { today }) }));
        const answered = tries.filter((entry) => entry.inner.status === QA_STATUS.ANSWER);
        const absent = tries.filter((entry) => (entry.inner.status === QA_STATUS.NOT_FOUND && ["noData", "partialCondition"].includes(entry.inner.reason)) || entry.inner.status === QA_STATUS.UNKNOWN);
        if (answered.length === 1 && answered.length + absent.length === tries.length) {
          const chosen = answered[0];
          answer = { ...chosen.inner, guarded: true };
          contextNote = `前の答えの${tries.map((entry) => entry.candidate.label).join("・")}のうち、記録があるのは${chosen.candidate.label}だけなので、${chosen.candidate.label}について答えています（${absent.map((entry) => entry.candidate.label).join("・")}は登録された記録がありません）。`;
          parsed = parseQuestion(chosen.candidate.question);
        }
      }
    } else if (followUp?.kind === "map") {
      // 【R17】「その2人の誕生日は？」：1人ずつ同じことを聞いて、まとめる（それぞれの答えは、それぞれの点検を通っている）
      answer = combineMappedAnswers(followUp.items.map((item) => ({ item, answer: answerQuestionCore(item.text, { today }) })));
      if (followUp.resultSet) answer.resultSet = followUp.resultSet;
      contextNote = followUp.note;
    } else if (followUp?.kind === "memberChoice") {
      answer = answerMemberChoice(followUp.memberIds, original.raw, today);
      contextNote = answer.contextNote ?? null;
    } else if (followUp?.kind === "setlistSinger") {
      answer = answerSetlistSinger(followUp.item);
      contextNote = answer.contextNote ?? null;
    } else if (followUp?.kind === "nextAfter") {
      const question = { mode: "next", kind: followUp.subject.eventKind ?? null, memberId: followUp.subject.memberId ?? null, memberIds: [], concert: false };
      const next = answerCalendarQuestion(question, addDays(followUp.subject.date, 1));
      answer = result(next.status, next.intent, next);
      contextNote = `前の答えの予定（${monthDayText(followUp.subject.date)}）の、次の予定です。`;
    } else if (followUp?.kind === "rangeKind") {
      const { from, to, memberId } = followUp.range;
      const narrowed = answerCalendarQuestion({ mode: "range", kind: followUp.category, memberId, memberIds: [], range: { from, to, label: `前の質問の期間（${monthDayText(from)}〜${monthDayText(to)}）` }, concert: false }, today);
      answer = result(narrowed.status, narrowed.intent, narrowed);
      contextNote = "前の質問の期間の中から、種類で絞りました。";
    } else if (followUp?.kind === "nextRange") {
      const { from, to, kind, memberId } = followUp.range;
      const length = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
      const nextFrom = addDays(to, 1);
      const nextTo = addDays(nextFrom, length);
      const next = answerCalendarQuestion({ mode: "range", kind, memberId, memberIds: [], range: { from: nextFrom, to: nextTo, label: `その後（${monthDayText(nextFrom)}〜${monthDayText(nextTo)}）` }, concert: false }, today);
      answer = result(next.status, next.intent, next);
      contextNote = "前の質問の期間の、次の期間を探しています。";
    } else if (followUp?.kind === "eventDetail") {
      answer = answerEventDetail(followUp.subject, today, original.raw);
      contextNote = `前の質問の「${followUp.subject.name}」（${monthDayText(followUp.subject.date)}）について答えています。`;
    } else if (followUp?.kind === "anchor") {
      answer = answerAnchor(followUp, original, today);
      contextNote = `前の質問の「${followUp.subject.name}」（${monthDayText(followUp.subject.date)}）を基準にしています。`;
    } else if (followUp?.kind === "rewrite") {
      // 【R27】聞き直しの文の答えが、文の中の人の条件を落としていたか（そのときは、ふつうの流れの答えも、その人の名前を含むときだけ使う）
      let uncoveredRewrite = false;
      // 【R27】「その曲、1日目は何回歌ってた？」「それは9周年の何日目？」：前の公演のライブの中で数える聞き直しを先に試す（テレビの回数にしない）
      const showTitle = conversation?.lastPerfId ? setlistPerformanceTitle(conversation.lastPerfId) : null;
      const showAsk = showTitle && SONG_IN_SHOW_ASK.test(original.raw.normalize("NFKC")) && /DAY\s*\d|[1-9一二三]日目|初日|最終日|何日目|どの日|どっちの日|どちらの日/i.test(original.raw.normalize("NFKC")) && !/テレビ|番組|MV|CD|シングル/.test(original.raw);
      const showTexts = showAsk ? followUp.texts.filter((text) => !/ライブ|公演|コンサート|周年|ツアー|ANNIVERSARY|LIVE|TOUR/i.test(text)).map((text) => `${showTitle}の${text}`) : [];
      for (const rewritten of [...showTexts, ...followUp.texts]) {
        const candidate = parseQuestion(rewritten);
        const tried = decide(candidate, today);
        // 【R18】聞き直しの文への答えが、聞かれた種類（出身・誕生日など）に合わないときは使わない（下の、ふつうの流れの聞き直しに任せる）
        // 【R26】決まった答え方（センターだけ）で、質問の続き（センターの人の〜）を落としたときも使わない
        // 【R27】聞き直しの文の答えが、文の中の条件（人など）を落としている（あとの点検で止まる）ときも使わない（ふつうの流れで答え直す）
        const mismatched = tried.status === QA_STATUS.ANSWER && Boolean(findAnswerTypeMismatch(candidate.raw, tried) || (["centerOfSong", "songConditions"].includes(tried.intent) && findBroadIntentLeftover(candidate.raw, tried)) || (!tried.guarded && (guardDroppedConditions(candidate, tried, today) !== tried || Boolean(findUncoveredCondition(questionConditions(candidate), tried, normalizeTerm))) && (uncoveredRewrite = uncoveredRewrite || { candidate, tried })));
        // 【R26】センターの人についてさらに聞いている（「その曲でもう1人センターだった人は、いまどこの事務所にいる？」）：
        // センターの答えが1人に決まったら、その人について続きを聞き直す（2段の質問）
        if (tried.status === QA_STATUS.ANSWER && tried.intent === "centerOfSong" && mismatched) {
          const namedInText = MEMBERS.filter((member) => String(tried.text ?? "").includes(member.name)).map((member) => member.id);
          // 「もう1人センターだった人」：答えの2人のうち、会話で先に出た人を除いた1人
          const mentioned = [...new Set([...(conversation.subject?.kind === QA_SUBJECT_KIND.MEMBER ? conversation.subject.ids ?? [] : []), ...(conversation.refTurns ?? []).slice(0, 3).flatMap((turn) => [...(turn.primary ?? []), ...(turn.topic ?? [])]).filter((ref) => ref.type === "member").map((ref) => ref.id)])];
          const other = namedInText.length === 2 ? pickOtherOne(candidate.raw, namedInText, mentioned) : null;
          const pivotId = tried.answerMemberId ?? ((tried.answerMemberIds ?? []).length === 1 ? tried.answerMemberIds[0] : namedInText.length === 1 ? namedInText[0] : other?.id ?? null);
          const tail = /センター(を務めた|だった|に立った|の)?(子|人|メンバー|方)(が|の|は|って)[、,\s]*([^？?]{3,})/.exec(candidate.raw.normalize("NFKC"));
          // 【R27】センターが2人以上で、それぞれの性質を聞いている（「その曲のWセンター2人、それぞれどこの県出身？」「そのセンターの誕生日は？」）：1人ずつ聞いて並べる
          const attrTail = !tail ? readCenterAttributeTail(candidate.raw) : null;
          const pivots = attrTail ? (pivotId && !(namedInText.length >= 2 && !other) ? [pivotId] : namedInText.slice(0, 4)) : [];
          // 「そのセンター2人の〜」：言った人数とセンターの人数が違えば、指す曲が違う（使わない）
          const statedCount = /センター[^？?]{0,4}?(2人|二人|ふたり|両方|2人とも)/.test(candidate.raw.normalize("NFKC")) ? 2 : /センター[^？?]{0,4}?(3人|三人)/.test(candidate.raw.normalize("NFKC")) ? 3 : null;
          if (attrTail && pivots.length && (!statedCount || statedCount === pivots.length)) {
            const inners = pivots.map((id) => ({ id, inner: answerQuestionCore(`${nameOf(id)}の${attrTail}`, { today, noFullRewrite: true }) }));
            if (inners.every(({ inner }) => inner.status === QA_STATUS.ANSWER)) {
              parsed = parseQuestion(`${nameOf(pivots[0])}の${attrTail}`);
              answer = inners.length === 1
                ? { ...inners[0].inner, guarded: true, answerMemberId: inners[0].inner.answerMemberId ?? pivots[0] }
                : result(QA_STATUS.ANSWER, "centerMembersAttribute", { text: inners.map(({ inner }) => inner.text).join(" "), details: inners.flatMap(({ inner }) => (inner.details ?? []).slice(0, 1)), answerMemberIds: pivots, refs: pivots.map((id) => ({ type: "member", id })), evidence: inners.flatMap(({ inner }) => inner.evidence ?? []).slice(0, 2), guarded: true });
              contextNote = `${followUp.note} ${String(tried.text ?? "").slice(0, 40)}なので、${pivots.map(nameOf).join("・")}について答えています。`;
              break;
            }
          }
          if (pivotId && tail) {
            const asked = `${nameOf(pivotId)}${tail[3] === "が" ? "が" : tail[3] === "の" ? "の" : "は"}${tail[4]}`;
            const inner = answerQuestionCore(asked, { today, noFullRewrite: true });
            if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) {
              parsed = parseQuestion(asked);
              answer = { ...inner, guarded: true, answerMemberId: inner.answerMemberId ?? pivotId };
              contextNote = `${followUp.note} ${String(tried.text ?? "").slice(0, 40)}なので、${nameOf(pivotId)}について答えています。`;
              break;
            }
          }
        }
        // 【R26】点検で止めた「確定しません」（droppedCondition）は、下のふつうの流れ（条件の答え方・2段の質問）でも試す
        if ((tried.status === QA_STATUS.ANSWER || (tried.status === QA_STATUS.NOT_FOUND && tried.intent !== "droppedCondition")) && !mismatched) {
          parsed = candidate;
          answer = tried;
          contextNote = followUp.note;
          break;
        }
      }
      // 【R27】人の条件を落とした答えしか無く、ふつうの流れでもその人を含む答えにならなかったときは、今までどおりその答え（このあとの点検で確定しない）を使う
      const keepUncovered = () => {
        if (!answer && uncoveredRewrite) {
          parsed = uncoveredRewrite.candidate;
          answer = uncoveredRewrite.tried;
          contextNote = followUp.note;
        }
      };
      // 【R18】聞き直しの文が、答え方の1つでは答えられないとき：ふつうの質問と同じ流れ（人をたどる2段の質問・分けて答える・点検）で答える
      if (!answer && followUp.texts.length && !options.noFullRewrite) {
        const full = answerQuestionCore(followUp.texts[0], { today, noFullRewrite: true });
        const fullNames = parseQuestion(followUp.texts[0]).memberIds.map(nameOf);
        if (full.status === QA_STATUS.ANSWER && (!uncoveredRewrite || (fullNames.length > 0 && fullNames.every((name) => `${full.text ?? ""} ${(full.details ?? []).join(" ")}`.includes(name))))) {
          parsed = parseQuestion(followUp.texts[0]);
          answer = { ...full, guarded: true };
          contextNote = followUp.note;
        } else {
          // ふつうの流れでも答えられないときは、聞き直しの文の「確定しません」を答えにする（前と同じ）
          const guarded = followUp.texts.map((rewritten) => ({ rewritten, tried: decide(parseQuestion(rewritten), today) })).find((entry) => entry.tried.status === QA_STATUS.NOT_FOUND && entry.tried.intent === "droppedCondition");
          if (guarded) {
            parsed = parseQuestion(guarded.rewritten);
            answer = guarded.tried;
            contextNote = followUp.note;
          }
        }
      }
      keepUncovered();
    }
    if (answer) route = framedRoute ?? `followUp:${followUp.kind}${followUp.reply ? `:${followUp.reply.kind}` : ""}`;
    // 【R22】前のターンが「答えが決まらず、指すものも決められない」だったのに、名前の無い続き（「出身は？」）を前の話題の人で答え直していたら止める
    if (answer && followUp?.kind === "rewrite" && conversation?.dialog?.turns?.[0]?.intent === "unresolvedReference" && !original.memberIds.length && !original.songIds.length) {
      answer = notFound("unresolvedReference", "前の質問の答えが決まっていないため、続けて聞かれたことの対象も決められません。名前を入れて聞き直してください。", { reason: "noData", guarded: true, handled: ["reference"] });
      contextNote = null;
      route = "frame:unresolved";
    }
    // 【R16】2段の質問（「Kiara Tiaraを歌ってる人ってどこ出身？」）：人を指す言い方を、その人の名前に置きかえて答える
    if (!answer) {
      const hop = resolveMemberPhrase(original.raw, { parseQuestion });
      // 【R17】「ほかに〜のCMに出てるメンバーいる？」：前の答えの人を除く
      if (hop?.memberIds && /ほかに|他に/.test(original.raw) && conversation?.refTurns?.length) {
        const previous = [...new Set(conversation.refTurns.slice(0, 2).flatMap((turn) => [...turn.primary, ...turn.topic]).filter((ref) => ref.type === "member").map((ref) => ref.id))];
        const rest = hop.memberIds.filter((id) => !previous.includes(id));
        if (rest.length !== hop.memberIds.length) {
          hop.note = `${hop.note.replace(/です。$|なので.*$/, "")}。前の答えの${previous.map(nameOf).join("・")}を除くと、${rest.length ? rest.map(nameOf).join("・") : "ほかにはいません"}です。`;
          hop.memberIds = rest;
          if (hop.multi && rest.length < 2) hop.multi = false;
          hop.whoOnly = hop.whoOnly || !hop.multi;
          if (!rest.length) hop.memberIds = null;
        }
      }
      // 【R17】人たちの中から選ぶ・絞る（一番年上・AB型 など）：構造の条件で絞って答える（1人ずつ聞かない）
      const narrowing = hop?.memberIds?.length >= 2 ? /^[、,\s]*(の)?(うち|中で|なか|中から)[、,\s]*/.exec(hop.restText ?? "") : null;
      if (narrowing) {
        const narrowRest = hop.restText.slice(narrowing[0].length);
        const filtered = filterMembersByQuestion(hop.memberIds, narrowRest, today);
        if (!filtered && /年上|年下|背が高|背の高|背が低|背の低|卒業|今も|現役/.test(narrowRest)) {
          answer = answerMemberChoice(hop.memberIds, narrowRest, today);
          contextNote = hop.note;
        }
        if (filtered && !filtered.partial) {
          answer = filtered.list.length
            ? result(QA_STATUS.ANSWER, "memberNarrow", { guarded: true, text: `${filtered.list.map((member) => `${member.name}（${filtered.show(member)}）`).join("・")}です。`, answerMemberIds: filtered.list.map((member) => member.id), answerMemberId: filtered.list.length === 1 ? filtered.list[0].id : null, refs: hop.refs ?? [], evidence: [evidence("メンバーのデータ")] })
            : notFound("memberNarrow", `その中に「${filtered.label}」のメンバーはいません。`, { guarded: true, reason: "noData" });
          contextNote = `${hop.note.replace(/なので.*$|です。$/, "")}。その中から「${filtered.label}」で選びました。`;
        }
        // 【R18】選んだあとに聞くことが続く（「年上の方がセンターの一番新しい曲は？」）：選んだ1人について聞き直す
        const narrowTail = /(の方|のほう|な方|なほう|の人|のメンバー|の子)(が|の|は)(.{2,})$/.exec(narrowRest);
        const chosenIds = filtered && !filtered.partial ? filtered.list.map((member) => member.id) : (pickMemberByWord(hop.memberIds, narrowRest) ?? []).map((member) => member.id);
        if (narrowTail && chosenIds.length === 1 && !/^(誰|だれ|どっち|どちら)[？?]?$/.test(narrowTail[3])) {
          const asked = `${nameOf(chosenIds[0])}${narrowTail[2] === "が" ? "が" : "の"}${narrowTail[3]}`;
          const inner = answerQuestionCore(asked, { today, noDecompose: true });
          if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) {
            answer = { ...inner, guarded: true };
            contextNote = `${hop.note.replace(/なので.*$|です。$/, "")}。その中の${nameOf(chosenIds[0])}について答えています。`;
          }
        }
      }
      if (!answer && hop?.multi) {
        answer = combineMappedAnswers(hop.memberIds.map((id, index) => ({ item: { id, name: nameOf(id) }, answer: answerQuestionCore(hop.texts[index], { today }) })));
        contextNote = hop.note;
      } else if (!answer && hop?.whoOnly && hop.memberIds && (/誰|だれ|いる|いますか|いた/.test(original.raw) || /(メンバー|人|子)(は|って)?[？?]?$|(た|る|てる|ている)のは[？?]?$/.test(original.raw.trim()))) {
        answer = result(QA_STATUS.ANSWER, "memberReference", { guarded: true, text: hop.note, answerMemberIds: hop.memberIds, refs: hop.refs ?? [], links: hop.memberIds.slice(0, 3).map(memberLink) });
      } else if (!answer && hop?.text && !hop.whoOnly && !hop.multi) {
        const hopParsed = parseQuestion(hop.text);
        const tried = decide(hopParsed, today);
        if (tried.status === QA_STATUS.ANSWER || tried.status === QA_STATUS.NOT_FOUND) {
          parsed = hopParsed;
          answer = tried;
          contextNote = hop.note;
        }
      } else if (!answer && hop?.whoOnly && (/誰|だれ|いる|いますか|いた/.test(original.raw) || /役[？?]?$|(メンバー|人|子)(は|って)?[？?]?$|(た|る|てる|ている)のは[？?]?$/.test(original.raw.trim()))) {
        answer = result(QA_STATUS.ANSWER, "memberReference", { guarded: true, text: hop.note, answerMemberId: hop.memberId, pickedMemberId: hop.memberId, refs: hop.refs ?? [], links: [memberLink(hop.memberId)] });
      }
    }
    if (answer && !route) route = "memberPhrase";
    // 【R21】「Xした年の〜」：X の年を先に答えてから、その年に置きかえて1問として聞き直す（2段の質問。年が1つに決まり、答えが出たときだけ）
    if (!answer && !options.noYearHop) {
      const hop = rewriteYearHop(original.raw, arithTools(conversation, today));
      if (hop) {
        const inner = answerQuestionCore(hop.text, { today, noYearHop: true });
        if (inner.status === QA_STATUS.ANSWER) {
          answer = { ...inner, guarded: true };
          parsed = parseQuestion(hop.text);
          contextNote = hop.note;
          route = "yearHop";
        }
      }
    }
    // 【R20→R21】1つの質問で2つを聞く（「出身とメンバーカラー」「最初と最後の曲」）：分けて1つずつ答え、両方答えられたときだけ答えにする（js/qaMultiAsk.js）
    const asks = !answer && !options.noMultiAsk ? splitMultiAsk(original.raw) : null;
    if (asks) {
      const parts = asks.map((asked) => ({ item: { id: asked, name: asked.replace(/[？?]$/, "") }, answer: answerQuestionCore(asked, { today, noMultiAsk: true }) }));
      if (parts.every((part) => part.answer.status === QA_STATUS.ANSWER)) {
        const songIds = parts.map((part) => part.answer.answerSongId).filter(Boolean);
        const memberIds = [...new Set(parts.flatMap((part) => [...(part.answer.answerMemberIds ?? []), part.answer.answerMemberId].filter(Boolean)))];
        answer = { ...combineMappedAnswers(parts), intent: "multiAsk", answerMemberIds: memberIds, answerSongIds: undefined };
        // 2つとも曲の答え（最初と最後の曲）なら、答えの曲の一覧にする（次の「その2曲」が指せるように）
        if (songIds.length === parts.length) answer.resultSet = makeResultSet("song", "聞かれた曲", songIds.map((id) => ({ id, songId: id, type: "song", label: SONG_BY_ID.get(id)?.title ?? id, search: normalizeTerm(SONG_BY_ID.get(id)?.title ?? "") })), "given");
        contextNote = `2つのこと（${asks.map((asked) => asked.replace(/[？?]$/, "")).join("・")}）を分けて答えています。`;
        route = "multiAsk";
      }
    }
    // 【R17】質問を分けて答える（前半を先に答えて、1つに決まったときだけ）
    if (!answer && !options.noDecompose) {
      const first = decide(original, today);
      // 【R18】曲を指す言い方（「9thシングルの表題曲」「Mステに初めて出たときに歌った曲」）を、その曲の名前に置きかえて答える。
      // ふつうに答えられない（または点検で止まる）質問だけ
      const firstBlocked = first.status !== QA_STATUS.ANSWER || Boolean(findUnhandledCondition(original.raw, first) || findAnswerTypeMismatch(original.raw, first) || findUncoveredCondition(questionConditions(original), first, normalizeTerm));
      const songHop = options.noSongPhrase ? null : resolveSongPhrase(original.raw);
      // 1曲に決まる言い方があるのに、ふつうの答えがその曲に触れていない（別のことを答えた）ときも、置きかえて答える
      const firstMissesSong = songHop && ((/いつ|何日|何年/.test(original.raw) && !/\d{4}年\d{1,2}月\d{1,2}日|\d{1,2}月\d{1,2}日/.test(first.text ?? "")) || !String(first.text ?? "").includes(SONG_BY_ID.get(songHop.songId)?.title ?? " ") || (first.resultSet?.items?.length ?? 0) > 1 || (first.text.match(/「/g) ?? []).length >= 3);
      if (songHop?.songOnly && (firstBlocked || firstMissesSong)) {
        answer = result(QA_STATUS.ANSWER, "songReference", { guarded: true, text: songHop.answerText, answerSongId: songHop.songId, subjectWorkId: SONG_BY_ID.get(songHop.songId)?.workId ?? null, links: [songLink(songHop.songId)] });
        route = "songPhrase";
      } else if (songHop && (firstBlocked || firstMissesSong)) {
        {
          const tried = answerQuestionCore(songHop.text, { today, noSongPhrase: true });
          // 曲に決まったうえで「その記録は無い」と分かったときも答えにする（ふつうの答えが無いときだけ）
          if (tried.status === QA_STATUS.ANSWER || (tried.status === QA_STATUS.NOT_FOUND && first.status !== QA_STATUS.ANSWER && tried.reason !== "partialCondition")) {
            answer = { ...tried, guarded: true };
            parsed = parseQuestion(songHop.text);
            contextNote = songHop.note;
            route = "songPhrase";
          }
        }
      }
      const weak = first.status !== QA_STATUS.ANSWER || /(た|る|てる|ている|ていた)(メンバー|人|子|曲|シングル|表題曲)(が|の|は|って)/.test(original.raw.normalize("NFKC"));
      const split = weak && !answer ? decomposeQuestion(original.raw, today) : null;
      if (split) {
        // 【R18】「〜曲の、センターの出身地は？」：後半の頭の読点は外す
        const splitRest = String(split.rest ?? "").replace(/^(の|は)?[、,\s]+/, "$1");
        const outer = `${split.name}${/^(の|が|は|って)/.test(splitRest) ? "" : "の"}${splitRest}`;
        const outerParsed = parseQuestion(outer);
        // 後半は、ふつうの質問と同じ流れ（2段の質問・点検も）で答える
        const tried = answerQuestionCore(outer, { today, noDecompose: true });
        if (tried.status === QA_STATUS.ANSWER || tried.status === QA_STATUS.NOT_FOUND) {
          parsed = outerParsed;
          answer = tried;
          contextNote = split.note;
        }
      }
      if (answer && !route) route = "decompose";
      // 【R17】「（一覧）の中で、（条件）は？」：前半の一覧を答えてから、その一覧を後半の条件で絞る
      // 前半だけの答え（点検で止まる答え）のときも試す
      const wouldBlock = first.status === QA_STATUS.ANSWER && Boolean(findUnhandledCondition(original.raw, first) || findAnswerTypeMismatch(original.raw, first));
      // 【R18】「〜の2人のうち、〜のは？」で、ふつうの答えが人を絞らずに全員を答えた（後半の条件を使っていない）ときも試す
      const firstPeople = first.answerMemberIds ?? (first.resultSet?.type === "member" ? first.resultSet.items.map((item) => item.id) : []);
      const unnarrowed = first.status === QA_STATUS.ANSWER && firstPeople.length >= 2 && /(2人|二人|3人|三人|メンバー|人たち)(の中で|のうち|の中から)/.test(original.raw.normalize("NFKC"));
      if (!answer && (first.status !== QA_STATUS.ANSWER || wouldBlock || unnarrowed)) {
        const listed = /^(.{4,40}?)(の中で|のうち|の中から|のなかで)[、,\s]*(.{2,30})$/.exec(original.raw.normalize("NFKC").trim());
        // 【R26】「「Queens」の2人のうち」：曲の「N人」は、その数に合う歌唱メンバー（なければセンター）
        const songPeoplePhrase = listed ? /^(.*?)の?([0-9]+|二|三|四|ふた|みっ)(人|り)$/.exec(listed[1]) : null;
        const phraseSongIds = songPeoplePhrase ? parseQuestion(songPeoplePhrase[1]).songIds : [];
        const peopleCount = songPeoplePhrase ? ({ 二: 2, 三: 3, 四: 4, ふた: 2, みっ: 3 }[songPeoplePhrase[2]] ?? Number(songPeoplePhrase[2])) : 0;
        const phraseSong = phraseSongIds.length === 1 ? SONG_BY_ID.get(phraseSongIds[0]) : null;
        const phraseNames = phraseSong ? ((phraseSong.members ?? []).length === peopleCount ? phraseSong.members : (phraseSong.center ?? []).filter((name) => name !== "全員").length === peopleCount ? phraseSong.center : []) : [];
        const phraseIds = phraseNames.map((name) => MEMBERS.find((member) => member.name === name)?.id).filter(Boolean);
        const innerRaw = listed ? (phraseIds.length >= 2 ? result(QA_STATUS.ANSWER, "songSingers", { text: `「${phraseSong.title}」の${peopleCount}人は、${phraseNames.join("・")}です。`, answerMemberIds: phraseIds, answerSongId: phraseSong.id }) : answerQuestionCore(`${listed[1]}は？`, { today, noDecompose: true })) : null;
        // 【R18】人をたどった答え（「〜のCMに出てるメンバー」）は一覧を持たないので、答えの人たちを一覧にする
        const innerAnswer = innerRaw && !innerRaw.resultSet && (innerRaw.answerMemberIds ?? []).length >= 2 ? { ...innerRaw, resultSet: makeResultSet("member", listed[1], innerRaw.answerMemberIds.map((id) => ({ id, type: "member", label: nameOf(id), search: normalizeTerm(nameOf(id) ?? "") })), "given") } : innerRaw;
        if (innerAnswer?.status === QA_STATUS.ANSWER && innerAnswer.resultSet?.items?.length >= 2) {
          const set = innerAnswer.resultSet;
          // 【R18】「年下の方の出身地は？」「今も＝LOVEにいるメンバーの出身地は？」：選ぶ言葉と、その人に聞くこと（後ろ）に分けて、1人に決まれば聞き直す
          // 【R26】「今も＝LOVEにいるほうの誕生日」：動詞のすぐあとの「ほう・方」も選ぶ言い方
          const pickTail = set.type === "member" ? /^(.{1,20}?)(の方|のほう|な方|なほう|[るたい]ほう|[るたい]方|の人|のメンバー|の子|なのは|のは|[るたい](?:人|メンバー|子))(の|は|って|が)?(.*)$/.exec(listed[3].normalize("NFKC")) : null;
          if (pickTail) {
            const ids = set.items.map((item) => item.id);
            const byWord = pickMemberByWord(ids, pickTail[1]);
            const byFilter = byWord?.length ? null : filterMembersByQuestion(ids, pickTail[1].replace(/今も＝LOVEにいる|今も=LOVEにいる|今もグループにいる|今もいる/, "現役"), today);
            const activeOnly = /今も(＝LOVE|=LOVE|グループ)?にいる|今もいる|現役/.test(pickTail[1]) ? ids.filter((id) => MEMBER_BY_ID.get(id)?.status === MEMBER_STATUS.ACTIVE) : null;
            const chosen = byWord?.length ? byWord.map((member) => member.id ?? member) : byFilter && !byFilter.partial && byFilter.list.length ? byFilter.list.map((member) => member.id) : activeOnly?.length ? activeOnly : [];
            const tail = String(pickTail[4] ?? "").replace(/^[、,\s]+/, "");
            if (chosen.length === 1 && tail && !/^(誰|だれ|どっち|どちら)?[？?]?$/.test(tail)) {
              const inner = answerQuestionCore(`${nameOf(chosen[0])}${pickTail[3] === "が" ? "が" : "の"}${tail}`, { today, noDecompose: true });
              if (inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) answer = { ...inner, guarded: true };
            } else if (chosen.length === 1) {
              answer = result(QA_STATUS.ANSWER, "listThenFilter", { guarded: true, text: `${nameOf(chosen[0])}です。`, answerMemberIds: chosen });
            }
          }
          if (!answer && set.type === "member") {
            const filtered = filterMembersByQuestion(set.items.map((item) => item.id), listed[3], today);
            if (filtered && !filtered.partial) answer = filtered.list.length ? result(QA_STATUS.ANSWER, "listThenFilter", { guarded: true, text: `${filtered.list.map((member) => `${member.name}（${filtered.show(member)}）`).join("・")}です。`, answerMemberIds: filtered.list.map((member) => member.id) }) : notFound("listThenFilter", `「${set.label}」の中に、「${filtered.label}」のメンバーはいません。`, { guarded: true, reason: "noData" });
            // 【R18】「（番組・企画の名前）に出たことがあるのは？」：その人たちの出演の記録（個人活動・テレビ・CM・舞台・声優・予定）に、その名前があるか
            if (!filtered) {
              const recordAsk = /^(.{2,30}?)(に|で|の)(出た|出て|出演|参加|出場|行った)/.exec(listed[3].normalize("NFKC"));
              const term = recordAsk ? normalizeTerm(recordAsk[1].replace(/^[「『]|[」』]$/g, "")) : "";
              if (term.length >= 3) {
                const hits = set.items.map((item) => item.id).filter((id) => memberRecordTexts(id).some((text) => text.includes(term)));
                answer = hits.length ? result(QA_STATUS.ANSWER, "listThenFilter", { guarded: true, text: `${hits.map(nameOf).join("・")}です（出演・活動の記録に「${recordAsk[1]}」があります）。`, answerMemberIds: hits }) : notFound("listThenFilter", `「${set.label}」の中に、出演・活動の記録に「${recordAsk[1]}」がある人はいません（登録上）。`, { guarded: true, reason: "noData" });
              }
            }
          } else if (!answer && set.type !== "member") {
            const op = detectResultOp(`その中で${listed[3]}`, set, { memberIds: parseQuestion(listed[3]).memberIds, year: null, hasOtherEntity: false });
            // 【R21】曲の一覧には、曲の条件（「表題曲を除く」「全員曲」）を構造で当てる（会話の続きの絞り込みと同じ）。
            // ただし否定の言葉（「入ってない」）があるのに、否定の条件として読めなかったときは当てない（逆の条件で絞らない）
            const listConstraints = op ? songListConstraints(parseQuestion(`その中で${listed[3]}`), set, op) : {};
            const negationUnread = /入って(い)?ない|じゃない|ではない|以外|除/.test(listed[3]) && !(listConstraints.songConstraints ?? []).some((constraint) => constraint.op === "ne" || /Not$|^centerCount$/.test(constraint.key ?? ""));
            if (op) answer = { ...answerResultOp({ ...op, raw: listed[3], ...(negationUnread ? {} : listConstraints) }, set, today), guarded: true };
          }
          if (answer) contextNote = `「${listed[1]}」（${set.label}・${set.items.length}件）を先に答えて、その中から選びました。`;
        }
      }
      if (answer && !route) route = "listThenFilter";
      if (!answer) answer = first;
    }
    if (!answer) answer = decide(original, today);
    // 【R20→R21】2つを比べた答えは、比べた値（両方）を答えの注に出す
    if (answer.intent === "compareTwo" && answer.contextNote && !contextNote) contextNote = answer.contextNote;
    // 「〜だと？」「〜の場合は？」のように、前の質問の条件を言いかえる短い質問だけ（「今日の天気は？」には使わない）
    // 【R18】「配信限定も含めると？」「ソロ曲も入れたら？」：前の質問に条件を足して聞き直す
    if (answer.status === QA_STATUS.UNKNOWN && conversation?.lastQuestion && parsed.loose.length <= 16 && !parsed.memberIds.length && !parsed.songIds.length && /(も|を)(含めると|入れると|含めたら|入れたら|含めて|入れて)[？?]?$/.test(original.raw.trim())) {
      const condition = original.raw.trim().replace(/^(じゃあ|では|あと)[、,\s]*/, "").replace(/[？?]$/, "");
      const retried = answerQuestionCore(`${conversation.lastQuestion.replace(/[？?]$/, "")}（${condition.replace(/(含めると|入れると|含めたら|入れたら)$/, "含めて")}）`, { today, noDecompose: true });
      if (retried.status === QA_STATUS.ANSWER) {
        answer = { ...retried, guarded: true };
        contextNote = `前の質問（${conversation.lastQuestion}）に「${condition}」を足して答えています。`;
      }
    }
    if (answer.status === QA_STATUS.UNKNOWN && conversation?.lastQuestion && parsed.loose.length <= 12 && !parsed.memberIds.length && !parsed.songIds.length && /(だと|なら|だったら|の場合(は)?|の方は|のほうは)[？?]?$/.test(original.raw.trim())) {
      const joined = parseQuestion(`${conversation.lastQuestion} ${original.raw.replace(/^(じゃあ|では|あと)[、,\s]*/, "")}`);
      const tried = decide(joined, today);
      if (tried.status === QA_STATUS.ANSWER) {
        parsed = joined;
        answer = tried;
        contextNote = `前の質問（${conversation.lastQuestion}）の続きとして答えています。`;
        route = "joinPrevious";
      }
    }
    route ??= "decide";
    // 【R18】一覧の答えに、質問の残りの条件（表題曲・何枚目のシングル・初めて・一番新しい）を構造で当てる（答え方が使わなかった条件を落とさない）
    if (!answer.guarded) {
      const refined = refineListAnswer(parsed, answer, today);
      if (refined) {
        answer = refined;
        route = `${route}+refine`;
      }
    }
    // 【R18】一覧が1件だけの答え：その項目を答えの曲・人にする（次の「それ」「その人」がそれを指す）
    if (answer.status === QA_STATUS.ANSWER && answer.resultSet?.items?.length === 1 && !answer.pickedItem) {
      const only = answer.resultSet.items[0];
      if (answer.resultSet.type === "song" && !answer.answerSongId && SONG_BY_ID.has(only.songId ?? only.id)) answer = { ...answer, answerSongId: only.songId ?? only.id };
      if (answer.resultSet.type === "member" && !answer.answerMemberId && !(answer.answerMemberIds ?? []).length && MEMBER_BY_ID.has(only.id)) answer = { ...answer, answerMemberId: only.id };
    }
    // 【R18】答えの本文に、ライブの名前がちょうど1つだけ書かれている答え：そのライブを選んだことにする（次の「会場は？」「1曲目は？」）
    if (answer.status === QA_STATUS.ANSWER && !answer.selectedLiveId && !answer.subjectPerfId && !answer.resultSet && !answer.pickedItem) {
      const named = LIVE_SHOWS.filter((show) => show.title.length >= 8 && String(answer.text ?? "").includes(show.title));
      if (named.length === 1) answer = { ...answer, selectedLiveId: named[0].key };
    }
    // 【R18】「〜した日は何曜日？」：答えの本文に日付がちょうど1つあり、曜日が書かれていなければ、その日の曜日を書き足す（日付から計算できる事実）
    if (answer.status === QA_STATUS.ANSWER && /何曜/.test(parsed.raw) && !/曜/.test(String(answer.text ?? ""))) {
      const dates = [...String(answer.text ?? "").matchAll(/(\d{4})年(\d{1,2})月(\d{1,2})日/g)];
      const unique = [...new Set(dates.map((match) => match[0]))];
      if (unique.length === 1) {
        const [whole, y, m, d] = dates[0];
        const weekdayName = "日月火水木金土"[new Date(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T00:00:00Z`).getUTCDay()];
        answer = { ...answer, text: String(answer.text).replace(whole, `${whole}（${weekdayName}曜日）`) };
      }
    }
    // 【R20→R21】並べ方を分けた質問：答えの人（2人以上）を、その性質の順に並べる
    const sortIds = answer.status === QA_STATUS.ANSWER ? [...new Set(answer.answerMemberIds ?? [])] : [];
    if (sortRequest && sortIds.length >= 2) {
      const sorted = sortMembersByAttribute(sortIds, sortRequest.attribute, today);
      answer = { ...answer, intent: "memberSortByAttribute", text: sorted.text, details: [], answerMemberIds: sorted.ids, answerMemberId: null, guarded: true, resultSet: makeResultSet("member", "並べた人", sorted.ids.map((id) => ({ id, type: "member", label: nameOf(id), search: normalizeTerm(nameOf(id) ?? "") })), "given") };
      route = `${route ?? "decide"}+sort`;
    }
    // 【R23】確かめる候補（ライブ・公演）が2〜4つでも、どれを選んでも同じ答え（同じ曲・同じ人）になるなら、確かめずに答える
    if (answer.status === QA_STATUS.CANDIDATES && !options.bind && !options.noCollapse && !activeBind) {
      const collapsed = collapseSameAnswerCandidates(answer, today);
      if (collapsed) {
        answer = collapsed;
        route = `${route ?? "decide"}+sameCandidates`;
      }
    }
    // 【R23】前の答えの2曲の「テレビ・ライブで歌った回数が多いのは？」：今までの決まりで答えが出なかったときだけ、性質の表で比べる
    if (conversation && [QA_STATUS.UNKNOWN, QA_STATUS.NOT_FOUND].includes(answer.status) && /(多|少).{0,8}(どっち|どちら|の(は|って))|(どっち|どちら).{0,12}(多|少)/.test(original.raw)) {
      // 少し前（3ターンまで）の答えの、ちょうど2曲の一覧
      const pairTurn = (conversation.dialog?.turns ?? []).slice(0, 3).find((turn) => turn.status === QA_STATUS.ANSWER && new Set(turn.frame?.list?.kind === "songs" ? turn.frame.list.ids : turn.frame?.byKind?.songs ?? []).size === 2);
      const pairIds = pairTurn ? [...new Set(pairTurn.frame?.list?.kind === "songs" ? pairTurn.frame.list.ids : pairTurn.frame.byKind.songs)] : [];
      const attribute = pairIds.length === 2 && !original.songIds.length ? readCompareAttribute(original.raw, "song") : null;
      const counted = attribute ? compareTwo("song", pairIds, original.raw, today, `前の答えの${pairIds.map((id) => `「${SONG_BY_ID.get(id)?.title}」`).join("と")}を比べています。`) : null;
      if (counted?.status === QA_STATUS.ANSWER) {
        answer = { ...counted, guarded: true };
        contextNote = counted.contextNote ?? null;
        route = "frame:pick+count";
      }
    }
    // 【R23】「好きな映画・アニメ・色」（好み）を聞いたのに、出演の記録・メンバーカラーなど近い別の情報で答えた：好みは登録が無いと答える
    const likeAsked = /(好きな|好みの|お気に入りの)(映画|ドラマ|アニメ|色|カラー|本|漫画|マンガ|ゲーム|料理|食べ物|飲み物|曲|歌|場所|季節|動物|ブランド|番組)/.exec(original.raw);
    if (likeAsked && answer.status === QA_STATUS.ANSWER && !/favorite|hobbies|like/i.test(answer.intent ?? "") && !/好き/.test(String(answer.text ?? ""))) {
      const who = original.memberIds.length === 1 ? nameOf(original.memberIds[0]) : null;
      answer = notFound("memberUnknownAttribute", `現在登録されている情報では確認できません。${who ? `${who}の` : ""}「${likeAsked[0]}」は、アプリに登録されていません。`, { reason: "noData", guarded: true, details: ["出演した作品やメンバーカラーなどの記録はありますが、好みの記録ではありません。"] });
      route = `${route ?? "decide"}+likeGuard`;
    }
    // 【R23】MV の公開日を聞いたのに、発売日・曲の紹介で答えた（MV の言葉を落とした）：答えの曲（1曲）の MV の公開日を聞き直す
    if (answer.status === QA_STATUS.ANSWER && MV_WORD.test(original.raw) && /公開|いつ|日付|何日|アップ|解禁|出た/.test(original.raw) && !/MV|ミュージックビデオ/i.test(String(answer.text ?? "")) && !readMvRelation(original.raw) && !readMvCompareAsk(original.raw)?.tail && !/^(mvPublished|mvRelation|compareTwo|setOp)$/.test(answer.intent ?? "")) {
      const quoted = [...new Set([...String(answer.text ?? "").matchAll(/「([^」]+)」/g)].map((match) => SONGS.find((entry) => entry.title === match[1])?.id).filter(Boolean))];
      const songId = answer.answerSongId ?? (answer.resultSet?.type === "song" && answer.resultSet.items.length === 1 ? answer.resultSet.items[0].songId ?? answer.resultSet.items[0].id : null) ?? (quoted.length === 1 ? quoted[0] : null);
      const song = songId ? SONG_BY_ID.get(songId) : null;
      const inner = song ? answerQuestionCore(`「${song.title}」のMVの公開日は？`, { today }) : null;
      if (inner && inner.intent === "mvPublished" && [QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(inner.status)) {
        answer = { ...inner, guarded: true };
        contextNote = [contextNote, `MV の公開日を聞かれたので、答えの曲「${song.title}」の MV の公開日（発売日とは別）で答えています。`].filter(Boolean).join(" ");
        route = `${route ?? "decide"}+mvDate`;
      }
    }
    // 【R27】「佐々木舞香が最後にセンターをした表題曲は？」「最初に〜した曲」：曲の一覧で答えたら、発売日で一番新しい（古い）1曲を選ぶ（ライブの曲順の質問は除く）
    const firstLastAsk = answer.status === QA_STATUS.ANSWER && answer.resultSet?.type === "song" && answer.resultSet.items.length >= 2 && !/ライブ|公演|コンサート|セトリ|周年|ツアー|日目|DAY|フェス/i.test(original.raw) ? /(一番最後|いちばん最後|最後|一番最近|いちばん最近|直近)に[^、。？?]{0,10}(センター|歌|務め|立っ|担当|出した|やっ)|(初めて|はじめて|最初に|一番最初に|いちばん最初に)[^、。？?]{0,10}(センター|歌|務め|立っ|担当|出した|やっ)/.exec(original.raw.normalize("NFKC")) : null;
    // 曲そのものを聞いているときだけ（「〜が初めて歌われた番組は？」は番組を聞いている）
    if (firstLastAsk && !/(番組|会場|公演|ライブ|場所|メンバー|人|誰|だれ|どこ)(は|って|を|が)?(どこ|誰|だれ|何|なに)?[？?]*$/.test(original.raw.normalize("NFKC").trim()) && !/曲は[^？?]{2,}|の(MV|発売日|センター|カップリング|収録)/.test(original.raw.normalize("NFKC").slice(firstLastAsk.index + firstLastAsk[0].length))) {
      const dated = answer.resultSet.items.filter((entry) => entry.date).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const latest = Boolean(firstLastAsk[1]);
      const picked = latest ? dated[dated.length - 1] : dated[0];
      const tie = dated.filter((entry) => entry.date === picked?.date);
      if (picked && tie.length === 1) {
        const song = SONG_BY_ID.get(picked.songId ?? picked.id);
        if (song) {
          answer = { ...answer, guarded: true, intent: "resultPick", text: `${latest ? "一番最近" : "最初"}は「${song.title}」です（${song.single ?? ""}・${formatQaDate(song.releaseDate)}発売）。`, details: [`（一覧）${String(answer.text ?? "").slice(0, 80)}`], answerSongId: song.id, resultSet: null };
          contextNote = [contextNote, `当てはまる曲（${dated.length}曲）のうち、発売日が${latest ? "一番新しい" : "一番古い"}曲を選びました。`].filter(Boolean).join(" ");
          route = `${route ?? "decide"}+firstLast`;
        }
      }
    }
    // 【R27】曲の一覧（2〜5曲）で答えたのに、1曲ずつのこと（MV の公開日・センター）を聞いている：1曲ずつ聞き直して並べる
    //  「Billboard Hot 100で1位になった曲のうち、2026年に出た曲のMV公開日は？」「Mステで披露した曲って、誰がセンターの曲？」
    const listedSongs = answer.status === QA_STATUS.ANSWER && answer.resultSet?.type === "song" ? answer.resultSet.items.map((entry) => entry.songId ?? entry.id).filter((id) => SONG_BY_ID.has(id)) : [];
    if (listedSongs.length >= 2 && listedSongs.length <= 5 && !options.noEachSong) {
      const askRaw = original.raw.normalize("NFKC");
      const eachAttr = MV_WORD.test(askRaw) && /公開|いつ|日付|アップ|解禁/.test(askRaw) && !/MV|ミュージックビデオ/i.test(String(answer.text ?? "")) && !readMvRelation(askRaw) && !readMvCompareAsk(askRaw) ? "MVの公開日"
        : /(センター|真ん中)(は|って|を務めた(の)?(は)?|だった(の)?(は)?|の人(は)?)?[、,\s]*(誰|だれ)|誰がセンター|だれがセンター/.test(askRaw) && !/センター/.test(String(answer.text ?? "")) ? "センター" : null;
      if (eachAttr) {
        const inners = listedSongs.map((id) => answerQuestionCore(`「${SONG_BY_ID.get(id).title}」の${eachAttr}は？`, { today, noEachSong: true }));
        if (inners.every((inner) => inner.status === QA_STATUS.ANSWER || inner.status === QA_STATUS.NOT_FOUND) && inners.some((inner) => inner.status === QA_STATUS.ANSWER)) {
          answer = { ...answer, guarded: true, intent: eachAttr === "センター" ? "centerOfSongs" : "mvPublishedEach", text: inners.map((inner) => inner.text).join(" "), details: [`（一覧）${String(answer.text ?? "").slice(0, 80)}`], answerSongId: null };
          contextNote = [contextNote, `答えの曲（${listedSongs.length}曲）の${eachAttr}を1曲ずつ答えています。`].filter(Boolean).join(" ");
          route = `${route ?? "decide"}+eachSong`;
        }
      }
    }
    routedIntent = answer.intent;
    const beforeGuards = answer;
    if (!answer.guarded) answer = guardDroppedConditions(parsed, answer, today);
    if (answer !== beforeGuards && !guard) guard = "droppedConditions";
    // 【R16】質問の条件の言葉（以外・初披露・CM・何歳になる など）を、答え方が扱えなかったら、答えを確定しない
    const unhandled = answer.guarded ? null : findUnhandledCondition(parsed.raw, answer);
    if (unhandled) guard = "unhandledCondition";
    if (unhandled) answer = notFound("droppedCondition", `${unhandled.label}の条件を確かめる仕組みが無いため、答えを確定しません。`, { reason: "partialCondition", details: ["条件を外して聞くと答えられることがあります。"], contextNote: answer.contextNote ?? null, unhandledCondition: unhandled.key });
    // 【R16】聞いた形の答え（血液型・枚数・年齢など）が無い答え／決まった答え方に余った聞きたいことがある答えは、確定しない
    // 【R20→R21】求められた答えの種類（曜日・何番目・日数・年齢・数・役・人・曲・日付）を、答えが持っているか（js/qaAnswerKind.js）
    const mismatch = answer.guarded ? null : findAnswerTypeMismatch(parsed.raw, answer) ?? findBroadIntentLeftover(parsed.raw, answer) ?? findAnswerKindMismatch(parsed.raw, answer, { names: entityNamesOf(parsed) });
    // 【R20→R21】求められた「役」が答えに無いとき：質問と答えに出た人（1人）と作品の名前で、役の記録を引き直す
    const byRole = mismatch?.key === "kind:role" ? answerRoleFromAnswer(parsed, answer, [original.raw, contextNote ?? ""]) : null;
    if (byRole) {
      answer = byRole;
      route = `${route}+role`;
    }
    // 【R21】「何のドラマ・アニメ・番組・CM の〜？」（作品の名前を聞く）に、曲や人の紹介だけの答えは確定しない（近い別の情報で代用しない）
    const asksWorkTitle = !mismatch && !answer.guarded && answer.status === QA_STATUS.ANSWER && /(何|なん)の(ドラマ|アニメ|番組|CM|映画|ゲーム|舞台)|どの(ドラマ|アニメ|番組|CM|映画|ゲーム|舞台)/.test(parsed.raw) && ["songSummary", "memberProfile", "memberIntro"].includes(answer.intent);
    if (asksWorkTitle) {
      guard = "answerType:workTitle";
      answer = notFound("droppedCondition", "聞かれた作品（ドラマ・アニメ・番組など）の名前に当たる答えが見つからないため、答えを確定しません。", { reason: "partialCondition", contextNote: answer.contextNote ?? null });
    }
    if (mismatch && !byRole) guard = `answerType:${mismatch.key}`;
    if (mismatch && !byRole) answer = notFound("droppedCondition", mismatch.key === "leftover" ? `「${mismatch.label}」の部分に答える仕組みが無いため、答えを確定しません。` : `聞かれた${mismatch.label}に当たる答えが見つからないため、答えを確定しません。`, { reason: "partialCondition", details: ["聞き方を変えると答えられることがあります。"], contextNote: answer.contextNote ?? null, unhandledCondition: mismatch.key });
    // 【R17】「〜を演じたメンバーが…」「〜に出たメンバーの…」：その人が誰かを決められないまま（2段の質問として答えていないのに）答えない
    const personClause = /(演じた|演じている|務めた|務めている|担当した|担当している|になった|をしている|をしてる|やってる|やっていた|出た|出ている|出てる|開いた|描いた)(メンバー|人|子)(が|の|は|って)(?!誰|だれ|何人|いる)/.exec(parsed.raw.normalize("NFKC"));
    if (personClause && !contextNote && !answer.guarded && answer.status === QA_STATUS.ANSWER && (guard = "personClause") && !(answer.answerMemberIds ?? []).length && !answer.answerMemberId && !MEMBERS.some((member) => answer.text.includes(member.name))) {
      answer = notFound("droppedCondition", `「${parsed.raw.normalize("NFKC").slice(0, personClause.index + personClause[0].length - personClause[3].length).replace(/^.*[、。]/, "").slice(-24)}」が誰かを決められなかったため、答えを確定しません。`, { reason: "partialCondition", details: ["先にその人の名前を聞いてから、続けて聞くと答えられることがあります。"] });
    }
    // 【R18】「その中で〜」「そのうち〜」と前の答えの中から聞いたのに、前の答えを使わずに答えた答え（全体から探した答え）は、確定しない
    if (conversation && answer.status === QA_STATUS.ANSWER && !contextNote && !answer.contextNote && /^(じゃあ|では)?[、,\s]*(その中|そのうち|この中|それらの中|その(\d|[二三四])(人|曲|つ)の(うち|中))/.test(original.raw.normalize("NFKC").trim()) && (conversation.dialog?.turns ?? []).some((turn) => turn.status === QA_STATUS.ANSWER)) {
      guard = "droppedContext";
      answer = notFound("droppedCondition", "前の答えの中から絞って答える仕組みが、この質問には無いため、答えを確定しません（全体から探した答えは出しません）。", { reason: "partialCondition", details: ["条件を入れて、もう一度はじめから聞いてみてください。"] });
    }
    // 【R16】2つ以上の条件があるのに、答えに出てこない条件があれば（その条件を使っていない）、答えを確定しない
    const uncovered = answer.guarded ? null : findUncoveredCondition(questionConditions(parsed), answer, normalizeTerm);
    if (uncovered) {
      guard = `uncovered:${uncovered.kind}`;
      // 2人以上のメンバー：全員が関わる登録の文（個人活動）から探してから止める
      const together = uncovered.kind === "member" && parsed.memberIds.length >= 2 ? answerMemberText(parsed.memberIds[0], parsed.raw, parsed.entities.map((entity) => entity.term), { withAll: parsed.memberIds, today }) : null;
      answer = together ? result(together.status, together.intent, together) : notFound("droppedCondition", `「${uncovered.label}」の条件を組み合わせて調べる仕組みが無いため、答えを確定しません。`, { reason: "partialCondition", details: ["条件を1つずつ聞くと答えられることがあります。"], contextNote: answer.contextNote ?? null, unhandledCondition: uncovered.kind });
    }
    // 【R21】作品の収録曲の答え（tracksOfWork）に、質問の曲の条件（カップリング・全員曲・ユニット曲・センター）が残っていれば、
    // 収録曲をその条件で絞る（関係「収録」＋条件。条件をぜんぶ読めたときだけ）
    // （会話の続きで聞き直した文が条件を落としていることがあるので、条件はもとの質問から読む）
    const conditionText = /カップリング|全員曲|ユニット曲|ソロ曲|センター|人で歌|表題曲以外/.test(original.raw) ? original : parsed;
    if (answer.status === QA_STATUS.ANSWER && answer.intent === "tracksOfWork" && answer.resultSet?.items?.length && /カップリング|全員曲|ユニット曲|ソロ曲|センター|人で歌|表題曲以外/.test(conditionText.raw)) {
      const { constraints, unclassified } = extractSongConstraints(conditionText.raw.replace(/(その|この|同じ|さっきの)(シングル|CD|作品|アルバム)(に|の)?/g, " ").replace(/収録(の|曲|されて(い)?る)?|入って(い)?る|入ってる/g, " "), today, conditionText.entities ?? [], { withWork: true });
      const coupling = /カップリング/.test(conditionText.raw);
      const tests = [...constraints.map((constraint) => constraint.test), ...(coupling ? [(song) => song.category !== CATEGORY.TITLE_TRACK] : [])];
      if (tests.length && !unclassified) {
        const songs = answer.resultSet.items.map((item) => SONG_BY_ID.get(item.songId ?? item.id)).filter((song) => song && tests.every((test) => test(song)));
        const work = WORK_BY_ID.get(answer.subjectWorkId);
        const label = [coupling ? "カップリング" : null, ...constraints.map((constraint) => constraint.label)].filter(Boolean).join("・");
        answer = songs.length
          ? result(QA_STATUS.ANSWER, "tracksFiltered", { subjectWorkId: answer.subjectWorkId, text: `「${work?.title ?? ""}」の収録曲で「${label}」に当てはまるのは、${songs.map((song) => `「${song.title}」${song.center?.length ? `（センター ${song.center.join("・")}）` : ""}`).join("・")}です。`, resultSet: makeResultSet("song", `「${work?.title ?? ""}」の収録曲（${label}）`, songItems(songs), "given"), answerSongId: songs.length === 1 ? songs[0].id : null, handled: ["negation"], evidence: [cdEvidence(), songEvidence()] })
          : notFound("tracksFiltered", `「${work?.title ?? ""}」の収録曲に、「${label}」に当てはまる曲はありません（登録上）。`, { reason: "noData", subjectWorkId: answer.subjectWorkId });
        route = `${route}+tracksFilter`;
      }
    }
    // 【R21】「もう1人のセンターは誰？」「もう片方は？」：答えの2人のうち、今の質問・前の質問に出た人を除いた1人を答える（集合の「A以外」）
    if (answer.status === QA_STATUS.ANSWER && OTHER_ONE_WORDS.test(original.raw)) {
      // 【v445 qa】曲ごとのセンターの答え（centersOfSongs）は、人の名前を詳しくに書く：そこから読む
      const answerWords = answer.intent === "centersOfSongs" ? `${answer.text ?? ""} ${(answer.details ?? []).join(" ")}` : String(answer.text ?? "");
      const answerIds = (answer.answerMemberIds ?? []).length ? answer.answerMemberIds : MEMBERS.filter((member) => answerWords.includes(member.name)).map((member) => member.id);
      // 【R23】会話の話題の人（「佐々木舞香がセンターの曲」から一覧を絞ってきた会話）も、前に出た人に数える（5ターン前まで）
      const mentioned = [...new Set([...original.memberIds, ...(conversation?.dialog?.turns ?? []).slice(0, 5).flatMap((turn) => parseQuestion(turn.effectiveQuestion ?? turn.question ?? "").memberIds), ...(conversation?.subject?.kind === QA_SUBJECT_KIND.MEMBER ? conversation.subject.ids ?? [] : [])])];
      const other = pickOtherOne(original.raw, answerIds, mentioned);
      if (other) {
        answer = result(QA_STATUS.ANSWER, answer.intent, { ...answer, text: `もう1人は${nameOf(other.id)}です。`, details: [String(answer.text ?? ""), ...(answer.details ?? [])], answerMemberIds: [other.id], answerMemberId: other.id, pickedMemberId: other.id });
        contextNote = [contextNote, `答えの2人（${answerIds.map(nameOf).join("・")}）のうち、前に出た${nameOf(other.excluded)}を除きました。`].filter(Boolean).join(" ");
      }
    }
    // 【R21】集合の質問（AかB・AとBの両方・A以外）：ふつうの答えが答えになっていない（または和の片方・除くはずの人を含む）ときだけ、
    // 1つずつの質問に分けて答え、和・積・差でまとめる（どれかが答えられなければ使わない）
    if (!options.noSetOp) {
      const tools = setOpTools(conversation, today, original.memberIds, original.songIds);
      // 【R22】曲を基準にした発売の前後（「〇〇よりあとに発売された表題曲」）：基準を外した一覧を答えてから、発売日で絞る
      const relative = readRelativeRelease(original.raw, tools);
      const relativeAnswer = relative ? answerRelativeRelease(relative, { ...tools, songById: (id) => SONG_BY_ID.get(id), dateText: formatQaDate }) : null;
      if (relativeAnswer) {
        answer = result(QA_STATUS.ANSWER, "tracksFiltered", { text: relativeAnswer.text, details: relativeAnswer.details, guarded: true, handled: ["relativeRelease"], resultSet: relativeAnswer.items.length ? makeResultSet("song", relativeAnswer.label, songItems(relativeAnswer.items), "given") : null, evidence: [songEvidence()] });
        contextNote = `「${relative.text}」に答えてから、基準の曲の発売日で絞りました。`;
        route = "setOp:relativeRelease";
        guard = null;
      }
      // 【R23】MV の公開日と発売日の関係で曲を絞る（「MVが発売日よりあとに公開された曲」「発売日とMV公開日が同じ日の曲」）：
      // 一覧（会話の前の答えの一覧か、関係の言い方を外した条件で答えた一覧）を、MV の台帳の公開日と発売日で絞る
      const mvAnswer = relativeAnswer || options.noMvRelation ? null : answerMvRelationList(original.raw, conversation, today, answer);
      if (mvAnswer) {
        answer = mvAnswer.answer;
        contextNote = mvAnswer.note;
        route = "setOp:mvRelation";
        guard = null;
      }
      // 【R23】歌っている関係（曲⇔人）の集合（差・どちらにも無い・和・積）は、決まった言い方の質問に分けて答える
      const membershipOp = relativeAnswer || mvAnswer ? null : readMembershipSetOp(original.raw, tools);
      // 【R23】公演の曲の集合（2つの公演の両方・片方だけ・どちらか・曲数の比べ）。後ろに残った曲の条件は構造で読む（読めなければ使わない）
      const liveOp = relativeAnswer || mvAnswer || membershipOp ? null : readLiveSetOp(original.raw);
      if (liveOp?.rest && /曲/.test(liveOp.rest) && !/^(は|って|を)?(どれ|何|なに|ある|全部|教えて|挙げて)?[？?]?$/.test(liveOp.rest.replace(/^(曲|もの|の)/, ""))) {
        const { constraints, unclassified } = extractSongConstraints(liveOp.rest, today, parseQuestion(liveOp.rest).entities ?? [], {});
        if (constraints.length && !unclassified) {
          liveOp.keep = (id) => { const song = SONG_BY_ID.get(id); return Boolean(song) && constraints.every((constraint) => constraint.test(song)); };
          liveOp.label = `${liveOp.label}（${constraints.map((constraint) => constraint.label).join("・")}）`;
        } else liveOp.unreadRest = true;
      }
      const setOp = relativeAnswer || mvAnswer ? null : membershipOp ?? (liveOp && !liveOp.unreadRest ? liveOp : null) ?? readSetOp(original.raw, tools);
      const combined = setOp && (setOp.membership || setOp.live || setOpNeeded(setOp, answer)) ? answerSetOp(setOp, tools) : null;
      if (combined) {
        const items = combined.type === "song" ? songItems(combined.items.map((item) => SONG_BY_ID.get(item.id)).filter(Boolean)) : combined.items.map((item) => item.raw ?? { id: item.id, type: combined.type, label: item.label, search: normalizeTerm(item.label ?? "") });
        answer = result(QA_STATUS.ANSWER, "setOp", { text: combined.text, details: combined.details, guarded: true, resultSet: items.length && combined.type ? makeResultSet(combined.type, setOp.label, items, "given") : null, answerMemberIds: combined.type === "member" ? combined.items.map((item) => item.id) : undefined, answerSongId: combined.type === "song" && combined.items.length === 1 ? combined.items[0].id : null, evidence: [evidence("1つずつの質問の答え（集合の演算でまとめた）")] });
        contextNote = `「${setOp.label}」を、${setOp.texts.length}つの質問に分けて答え、${setOp.op === "or" ? "合わせ" : setOp.op === "and" ? "両方に共通するものを選び" : setOp.op === "neither" ? "どちらにも入っていないものを選び" : "除き"}ました。`;
        route = `setOp:${setOp.op}`;
        guard = null;
      }
    }
    // 【R21】「ほかに」「他の」（集合の「A以外」で、A が会話の話題の人）：答えの人たちに、前の質問の人（1人）が入っていれば除く
    const answerMembers = (answer.answerMemberIds ?? []).length ? answer.answerMemberIds : answer.resultSet?.type === "member" ? answer.resultSet.items.map((item) => item.id) : [];
    if (conversation && answer.status === QA_STATUS.ANSWER && /ほかに|他に|ほかの|他の/.test(original.raw) && answerMembers.length >= 2 && !original.memberIds.length) {
      const previous = parseQuestion((conversation.dialog?.turns ?? [])[0]?.effectiveQuestion ?? (conversation.dialog?.turns ?? [])[0]?.question ?? "").memberIds;
      if (previous.length === 1 && answerMembers.includes(previous[0])) {
        const rest = answerMembers.filter((id) => id !== previous[0]);
        // 除いた人は、会話の状態に「話の中の人」として残す（次の「その2人」が、前の人と答えの人を指せるように）
        answer = result(QA_STATUS.ANSWER, answer.intent, { ...answer, text: `${nameOf(previous[0])}のほかは、${rest.map(nameOf).join("・")}です。`, details: [String(answer.text ?? ""), ...(answer.details ?? [])], answerMemberIds: rest, answerMemberId: rest.length === 1 ? rest[0] : null, resultSet: null, contextMemberIds: [previous[0]] });
        contextNote = [contextNote, `前の質問の${nameOf(previous[0])}を除きました。`].filter(Boolean).join(" ");
      }
    }
    // 【R21】「ほかに」（曲）：答えの曲の一覧に、前の答えの曲（1曲）が入っていれば除く（「そのシングルの収録曲で、ほかに野口衣織がセンターの曲は？」）
    if (conversation && answer.status === QA_STATUS.ANSWER && /ほかに|他に|ほかの曲|他の曲/.test(original.raw) && answer.resultSet?.type === "song" && answer.resultSet.items.length >= 2 && !original.songIds.length) {
      // 【R22】直前のターンに曲が無ければ、3ターン前まで戻って「1曲だけ出たターン」の曲（「絶対アイドル辞めないで」→センター→誕生日→「その人がセンターのほかの曲」）
      const songOfTurn = (turn) => {
        const frameSongs = [...new Set(turn?.frame?.byKind?.songs ?? [])];
        if (frameSongs.length === 1) return frameSongs[0];
        if (frameSongs.length > 1) return null;
        const asked = parseQuestion(turn?.effectiveQuestion ?? turn?.question ?? "").songIds;
        return asked.length === 1 ? asked[0] : null;
      };
      const previousSong = (conversation.dialog?.turns ?? []).slice(0, 3).map(songOfTurn).find(Boolean) ?? null;
      const items = answer.resultSet.items;
      if (previousSong && items.some((item) => (item.songId ?? item.id) === previousSong)) {
        const rest = items.filter((item) => (item.songId ?? item.id) !== previousSong);
        const restSongs = rest.map((item) => SONG_BY_ID.get(item.songId ?? item.id)).filter(Boolean);
        answer = result(QA_STATUS.ANSWER, answer.intent, { ...answer, text: `「${SONG_BY_ID.get(previousSong)?.title}」のほかは、${restSongs.map((song) => `「${song.title}」`).join("・")}です。`, details: [String(answer.text ?? ""), ...(answer.details ?? [])], resultSet: makeResultSet("song", `${answer.resultSet.label}（前の答えの曲を除く）`, songItems(restSongs), "given"), answerSongId: restSongs.length === 1 ? restSongs[0].id : null });
        contextNote = [contextNote, `前の答えの「${SONG_BY_ID.get(previousSong)?.title}」を除きました。`].filter(Boolean).join(" ");
      }
    }
    // 【R21】人の集まりの年齢・身長の合計・平均（ふつうの答えに合計・平均が無いときだけ。全員の値がそろうときだけ）
    if (!options.noArith && !/合計|平均/.test(String(answer.text ?? ""))) {
      const aggregate = readAggregate(original.raw);
      const lastIds = conversation?.dialog?.turns?.[0]?.frame?.byKind?.members ?? [];
      const computed = aggregate ? answerAggregate(aggregate, { today, ageOf: computeAge, members: (scope) => (scope === "last" ? lastIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean) : MEMBERS.filter((member) => scope === "all" || (scope === "graduated" ? member.status === MEMBER_STATUS.GRADUATED : member.status === MEMBER_STATUS.ACTIVE))) }) : null;
      if (computed) {
        answer = result(QA_STATUS.ANSWER, `arith:${aggregate.op}`, { text: computed.text, details: computed.details, answerMemberIds: computed.answerMemberIds, guarded: true, arith: { op: aggregate.op, value: computed.value }, evidence: [evidence("メンバーのデータ（誕生日・身長）から計算")] });
        route = `arith:${aggregate.op}`;
        guard = null;
      }
    }
    // 【R23】前の答えの日（ライブ・放送・MV の公開）と、話の曲の発売日の差（「その日って発売日の何日前？」「その放送って発売から何日後？」）
    if (conversation && !options.noArith && !original.songIds.length) {
      const relRelease = /(発売|リリース|配信)(日)?(の|まで|から)(は)?[^、,。？?]{0,4}?(何日|なんにち)/.exec(original.raw);
      const pointsDate = /その日|それ|その放送|その時点|そのとき|その時|その公演|そのライブ|その回|その(MV|ミュージックビデオ)/.test(original.raw) || original.raw.length <= 14;
      const turns = conversation.dialog?.turns ?? [];
      const lastDate = turns[0]?.status === QA_STATUS.ANSWER ? turns[0].answerDate ?? null : null;
      const songId = relRelease && pointsDate && lastDate ? turns.slice(0, 4).map((turn) => [...new Set(turn.frame?.byKind?.songs ?? [])]).find((ids) => ids.length === 1)?.[0] ?? null : null;
      const song = songId ? SONG_BY_ID.get(songId) : null;
      if (song?.releaseDate && !/発売.{0,24}\d+日(前|後)/.test(String(answer.text ?? ""))) {
        const gap = Math.round((Date.parse(`${song.releaseDate}T00:00:00Z`) - Date.parse(`${lastDate}T00:00:00Z`)) / 86400000);
        const text = gap === 0 ? `${formatQaDate(lastDate)}は、「${song.title}」の発売日と同じ日です。` : gap > 0 ? `${formatQaDate(lastDate)}は、「${song.title}」の発売（${formatQaDate(song.releaseDate)}）の${gap}日前です。` : `${formatQaDate(lastDate)}は、「${song.title}」の発売（${formatQaDate(song.releaseDate)}）の${-gap}日後です。`;
        answer = result(QA_STATUS.ANSWER, "arith:daysBetween", { text, details: [`前の答えの日：${formatQaDate(lastDate)}`, `「${song.title}」の発売日：${formatQaDate(song.releaseDate)}`], answerSongId: song.id, subjectDate: lastDate, guarded: true, arith: { op: "daysBetween", value: Math.abs(gap) }, evidence: [evidence("前の答えの日付と、曲のデータの発売日から計算")] });
        contextNote = `前の答えの日（${formatQaDate(lastDate)}）と、話の曲「${song.title}」の発売日を比べています。`;
        route = "arith:releaseGap";
        guard = null;
      }
    }
    // 【R21】演算の型（曜日・経った日数・あと何日・2つの日の間・そのときの年齢・2つの値の差）：
    // ふつうの答えが、聞かれた値（曜日・日数・年齢・差）を出せていないときだけ、値を取り直して計算する（値が1つに決まらなければ計算しない）
    if (!options.noArith) {
      const arithFrame = route === "arith:releaseGap" ? null : readArithFrame(original.raw);
      if (arithFrame && !arithAlreadyAnswered(arithFrame, answer)) {
        const computed = answerArithFrame(arithFrame, arithTools(conversation, today));
        if (computed) {
          answer = result(QA_STATUS.ANSWER, `arith:${arithFrame.op}`, { text: computed.text, details: computed.details ?? [], subjectDate: computed.answerDate ?? null, answerMemberId: computed.answerMemberId ?? null, answerMemberIds: computed.answerMemberIds ?? undefined, guarded: true, arith: { op: arithFrame.op, value: computed.value ?? null }, evidence: [evidence("登録のデータと、ふつうの質問として答えた答えの値から計算")] });
          route = `arith:${arithFrame.op}`;
          guard = null;
        }
      }
    }
    // 【R21】1問として読めなかった続きの質問（答えが unknown）：前の答えの対象で書きかえて、1問として答える（答えが出たときだけ使う）
    // 演算の型（差・日数）の質問と、文字で探しただけの弱い答えには使わない
    if (conversation && answer.status === QA_STATUS.UNKNOWN && !options.noSubjectCarry && !readArithFrame(original.raw)) {
      for (const rewritten of rewriteWithPreviousSubject(original.raw, conversation, subjectCarryTools())) {
        const inner = answerQuestionCore(rewritten, { today, noSubjectCarry: true, noDialogFrame: true });
        if (inner.status === QA_STATUS.ANSWER && !WEAK_CARRY_INTENTS.has(inner.intent)) {
          answer = { ...inner, guarded: true };
          parsed = parseQuestion(rewritten);
          contextNote = `前の答えの対象で「${rewritten}」として答えています。`;
          route = "frame:carry";
          guard = null;
          break;
        }
      }
    }
    // 【R25】ライブの会場・日にちを聞いたのに答えが決まらなかったとき：ライブの特徴（年・周年・ツアーの種類・追加公演）で1つに決まれば答える
    // （ふつうの答え方の後ろにだけ置く。会話の続き・「あと何日」「発表されたのは」などの質問には使わない）
    if (answer.status !== QA_STATUS.ANSWER && !options.noLiveFact && !contextNote && !/^(じゃあ|では)?[、,\s]*(その|この|それ|そこ|あれ)/.test(original.raw.normalize("NFKC"))) {
      const liveFact = answerLiveFact(original.raw);
      if (liveFact) {
        answer = result(liveFact.status, liveFact.intent, { ...liveFact, guarded: true });
        route = "liveFact";
        guard = null;
      }
    }
    // 【R25】名詞を飾る節（「〜が出た年」「〜の最後の曲」「〜でセンターだった人」「〜が入ってるシングル」）を、節を1問として先に答えて置きかえ、
    // 残りを1問として答える（js/qaClauseChain.js）。ふつうの答えが「答え」でない・最後に聞いていること（出身・会場・曲・いつ・何回）を持たない・
    // 節が指すもの（1つ目の段の答え）に触れていないときだけ使う。どの段も1つに決まり、最後が「答え」のときだけ
    const chainDepth = options.chainDepth ?? 0;
    if (!options.noClauseChain && chainDepth < 3 && !(conversation?.pendingCandidates ?? []).length && !/^(じゃあ|では)?[、,\s]*(その|この|それ|さっき|そこ)/.test(original.raw.normalize("NFKC"))) {
      const pivots = findClausePivots(original.raw);
      if (pivots.length) {
        const tail = pivots[pivots.length - 1].rest;
        const tailKind = askedKindOfPivots(pivots);
        const missesKind = tailKind && !providesKind(answer, tailKind, original.raw, tail);
        // ふつうの答えが「答え」でない、または最後に聞いていること（出身・会場・曲・いつ・何回）を新しい値として持っていないときだけ
        if (answer.status !== QA_STATUS.ANSWER || missesKind) {
          // 置きかえた質問がライブの会場・日にちを聞くときは、ライブの特徴で1つに決まる答え（answerLiveFact）を先に使う
          const chained = resolveClauseChain(original.raw, (question, depth) => answerLiveFact(question) ?? answerQuestionCore(question, { today, chainDepth: chainDepth + depth, noNavigation: true }));
          if (chained) {
            answer = { ...chained.answer, guarded: true };
            contextNote = chained.note;
            route = `clauseChain:${chained.steps.length}`;
            guard = null;
          }
        }
      }
    }
    // 【R15】答えを確定できなかったときだけ、関連する登録情報（答えとは別の欄。弱い候補は出さない）
    if ([QA_STATUS.UNKNOWN, QA_STATUS.NOT_FOUND].includes(answer.status) && !["privacy", "speculation", "empty", "fanClub", "liveCapacity"].includes(answer.intent)) {
      // 全体検索の候補と同じものは重ねて出さない
      const candidateLabels = (answer.candidates ?? []).map((candidate) => normalizeTerm(candidate.label ?? ""));
      const related = findRelatedInfo(original.raw).filter((item) => !candidateLabels.some((label) => label && normalizeTerm(item.text).includes(label)));
      if (related.length) answer = { ...answer, related };
    }
  } catch (error) {
    answer = result(QA_STATUS.UNKNOWN, "error", { text: "答えを作れませんでした。言い方を変えて聞き直してください。", details: [] });
  }
  // 【R17】答えの参照（データの id）を覚える。答えられなかった質問は覚えない（前の参照を残す）
    // 【R17】予定の名前で探した答えで「誰・メンバーは？」：予定の出演メンバー（予定の記録の memberIds）
    if (answer.status === QA_STATUS.ANSWER && answer.intent === "eventByName" && /(誰|だれ|メンバー)(は|が|って)?[？?]?$/.test(parsed.raw.normalize("NFKC").trim())) {
      const eventRefs = (answer.refs ?? []).filter((ref) => ref.type === "event" && (ref.data?.memberIds ?? []).length);
      const ids = [...new Set(eventRefs.flatMap((ref) => ref.data.memberIds))].filter((id) => MEMBER_BY_ID.has(id));
      if (ids.length) {
        answer = result(QA_STATUS.ANSWER, "eventMembers", {
          text: `${ids.map(nameOf).join("・")}です（＝LOVEカレンダーの予定の出演メンバー）。`,
          details: eventRefs.map((ref) => `${formatQaDate(ref.data.date)}：${ref.data.title}`).slice(0, 8),
          answerMemberIds: ids,
          refs: eventRefs,
          resultSet: makeResultSet("event", "当てはまる予定", eventRefs.map((ref) => ({ type: "event", id: ref.id, label: ref.data.title, date: ref.data.date, search: normalizeTerm(`${ref.data.title} ${(ref.data.memberIds ?? []).map(nameOf).join(" ")}`), memberIds: ref.data.memberIds })), "asc"),
          evidence: [evidence("＝LOVEカレンダー（公式 SCHEDULE）")],
        });
      }
    }
  // 【R22】予定の名前で探した答えに、続いた日の予定（2〜4日）があり、「初日」「2日目」「最終日」と聞かれたら、その日に決める
  if (answer.status === QA_STATUS.ANSWER && answer.intent === "eventByName") {
    const picked = pickEventDay(parsed.raw, answer.refs ?? []);
    if (picked) answer = result(QA_STATUS.ANSWER, "eventDay", { ...answer, intent: "eventDay", text: picked.text, details: [String(answer.text ?? ""), ...(answer.details ?? [])], subjectDate: picked.date, answerDate: picked.date, refs: [picked.ref] });
  }
  // 【R25】「始球式をやったことがあるメンバー」「地元の大使をしているメンバー」：ふつうの答えが登録の文から探しただけ（弱い答え）・見つからないときは、
  // 個人活動の記録の種類（始球式・大使）で人を集める（js/qaMemberSets.js）
  if ((answer.intent === "memberTextSearch" || [QA_STATUS.UNKNOWN, QA_STATUS.NOT_FOUND].includes(answer.status)) && !options.noMemberSet && !/^(じゃあ|では)?[、,\s]*(その|この|それ|さっき)/.test(original.raw.normalize("NFKC")) && !contextNote) {
    const single = answerMemberSetQuestion(original.raw, { allowSingle: true });
    if (single) {
      answer = result(single.status, single.intent, { ...single, guarded: true });
      route = "memberSet:single";
    }
  }
  // 【R26】「その人がセンターの曲をほかにも挙げて」「ほかの曲は？」：答えの曲の一覧から、前の答えの曲（話していた曲）を除く
  // 話していた曲＝答える前の曲（navBefore）と、最近の答え・確かめた候補に出た曲のうち、答えの一覧に入っているもの（1〜2曲のときだけ）
  if (conversation && answer.status === QA_STATUS.ANSWER && answer.resultSet?.type === "song" && /ほか(に|の)|他(に|の)/.test(original.raw) && !/(ほか|他)(のも|も|の曲も)?(含め|入れ|込み)/.test(original.raw) && !original.songIds.length) {
    const items = answer.resultSet.items;
    const recent = new Set([navBefore?.songId, ...(conversation.refTurns ?? []).slice(0, 3).flatMap((turn) => [...(turn.primary ?? []), ...(turn.topic ?? [])]).filter((ref) => ref.type === "song").map((ref) => ref.id), ...(conversation.dialog?.clarify?.candidates ?? []).map((candidate) => candidate.songId)].filter(Boolean));
    const mentioned = items.filter((item) => recent.has(item.songId ?? item.id));
    if (mentioned.length >= 1 && mentioned.length <= 2 && items.length > mentioned.length) {
      const rest = items.filter((item) => !mentioned.includes(item));
      const titles = mentioned.map((item) => `「${item.label}」`).join("・");
      answer = { ...answer, text: `${answer.text.replace(/：.*$|です。$/, "").replace(/(は、)?登録上\d+曲$/, "")}のうち、${titles}のほかは${rest.length}曲です：${rest.map((item) => `「${item.label}」`).join("・")}。`, details: (answer.details ?? []).filter((line) => !mentioned.some((item) => String(line).includes(`「${item.label}」`))), resultSet: makeResultSet("song", `${answer.resultSet.label}（${titles}のほか）`, rest, answer.resultSet.order), answerSongId: rest.length === 1 ? rest[0].songId ?? rest[0].id : null };
      contextNote = [contextNote, `前の話に出た${titles}を除いています。`].filter(Boolean).join(" ");
    }
  }
  // 【R25】状態を聞く質問（「もう終わった？」「今も続いてる？」）で、ふつうの答えが記録（個人活動・CM・声優・舞台）を使って答えたとき：
  // その記録の状態（継続中・終了・放送予定 など）の文を答えの頭に足す（答えの中身は変えない）
  if (answer.status === QA_STATUS.ANSWER && answer.intent !== "recordStatus" && readStatusAsk(original.raw)) {
    const lead = statusLeadForRefs(answer.refs, today, original.raw);
    if (lead) answer = { ...answer, text: `${lead.text} ${answer.text}`, statusLabel: lead.label };
  }
  // 【R24】画面の案内だけを求める質問（「Be Selfishのコールを覚えたい」「幕張周辺の聖地」「9周年の思い出を残したい」）：
  // ふつうの答えがその画面の中身に答えていないときだけ、どの画面で見られるかを答えて、その画面を開くボタンを付ける（js/qaActions.js）
  // 画面から聞いた質問（会話あり）だけ。中で分けて聞き直す質問（会話なし）には使わない（速さのため）
  // 【v441】アプリの使い方の案内（js/qaAppGuide.js）と、聖地のおすすめ・推しメンの聖地・まだ行っていない聖地・ライブ会場（js/qaSeichiGuide.js）。
  // ほかの答え方が答えを出せなかった（または画面の案内だけだった）ときに使う。使い方をはっきり聞く短い質問（「写真をいっぱい保存したい」）は、
  // ほかの答え方が答えていても案内を優先する（曲・人の名前が入った質問は除く）。画面から聞いた質問（会話あり）だけ
  let guided = false;
  if (!options.noNavigation && (conversation || options.withSources)) {
    const guide = answerQaGuideRequest(original.raw, answer, { memberIds: original.memberIds ?? [], songIds: original.songIds ?? [], hasNamedEntity: (original.entities ?? []).length > 0, device: options.device ?? null, random: options.random, conversation, today });
    if (guide) {
      answer = result(guide.status, guide.intent, { ...guide, guarded: true });
      route = `guide:${guide.intent}`;
      guided = true;
      // 【v441 fix-qa V-06】アプリの使い方の答え（「動画だけまとめて見たい」「機種変更するときは？」）は、前の人・曲の話を引き継がない。
      // 使い方の案内は、名前の入った質問には出ない（js/qaAppGuide.js）ので、名前は前の話題から付いたものだけ。
      // 聞き直した文（「野口衣織の動画だけ…」）を捨てて、最初から聞いたときと同じにする（注を出さない・話題を残さない）
      if (/^appGuide/.test(guide.intent) && parsed !== original) {
        if (conversation?.subject) conversation.subjectBeforeShift = conversation.subject;
        parsed = original;
        contextNote = null;
      }
    }
    if (conversation) conversation.qaGuideLast = guided && answer.seichiGuide ? answer.seichiGuide : null;
  }
  if (!guided && !options.noNavigation && (conversation || options.withSources)) {
    const navigation = answerNavigationRequest(original.raw, answer, { parsed, before: navBefore, today });
    if (navigation) {
      answer = result(QA_STATUS.ANSWER, navigation.intent, { text: navigation.text, actions: navigation.actions, answerSongId: navigation.actions[0].params.songId ?? answer.answerSongId ?? null, selectedLiveId: navigation.actions[0].params.liveId ?? undefined, evidence: [evidence("アプリの画面の案内（アプリに登録されているデータ）")], guarded: true });
      route = `nav:${navigation.screen}`;
    }
  }
  const keepContext = answer.status === QA_STATUS.NOT_FOUND && answer.intent === "droppedCondition";
  if (conversation && !keepContext && [QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(answer.status)) rememberRefTurn(conversation, refsFromAnswer(answer, parsed, { whoAsked: /誰|だれ|メンバー|どの子|人は|人って/.test(parsed.raw) }), { intent: answer.intent, question: parsed.raw });
  // 【R17】候補を出して確かめたときは、その候補を覚える（次の返事で選べるように）。それ以外の答えのあとは消す
  if (conversation) conversation.pendingCandidates = answer.status === QA_STATUS.CANDIDATES ? (answer.candidates ?? []).filter((candidate) => candidate.question) : null;
  // この答えが話題を使った（引き継いだ・新しく決めた）か。画面の「続けて聞く」は、そのときだけ出す
  let subjectInUse = Boolean(contextNote);
  // 【R26】答えを確定しなかった質問（「絶アイのサビの歌詞を書いて」）でも、質問が曲・人を1つ名前で挙げていれば、その曲・人を話題にする
  // （次の「じゃあセンターは誰？」が指せるように。一覧などの前の答えはそのまま残す）
  if (conversation && keepContext && !/^(じゃあ|では)?[、,\s]*(その|この|それ|さっき|あの)/.test(parsed.raw.normalize("NFKC"))) {
    const named = subjectFromAnswer(parsed, { status: QA_STATUS.NOT_FOUND });
    if (named && [QA_SUBJECT_KIND.SONG, QA_SUBJECT_KIND.MEMBER].includes(named.kind)) conversation.subject = named;
  }
  if (conversation && !keepContext) {
    const subject = subjectFromAnswer(parsed, answer);
    if (subject === null) {
      // 2人以上の質問などで話題は消すが、答えの一覧・曲・ライブは続きの質問に使えるように残す（「それライブでやったことある？」）
      resetQaConversation(conversation);
      if (answer.resultSet || answer.answerSongId || answer.selectedLiveId) rememberQaTurn(conversation, parsed.raw, undefined, { intent: answer.intent, answered: true, resultSet: answer.resultSet ?? null, answerSongId: answer.answerSongId ?? null, selectedLiveId: answer.selectedLiveId, perfId: answer.subjectPerfId ?? null, setlistItem: answer.setlistItem ?? null });
    } else rememberQaTurn(conversation, parsed.raw, subject, { intent: answer.intent, answered: [QA_STATUS.ANSWER, QA_STATUS.NOT_FOUND].includes(answer.status), range: answer.range ?? null, perfId: answer.subjectPerfId ?? null, answerMemberId: answer.answerMemberId ?? null, answerSongId: answer.answerSongId ?? null, resultSet: answer.resultSet ?? null, selectedLiveId: answer.selectedLiveId, venueTerms: answer.venueTerms ?? null, setlistItem: answer.setlistItem ?? null, answerMemberIds: answer.answerMemberIds ?? null, pickedItem: answer.pickedItem ?? null });
    if (subject) subjectInUse = true;
  }
  // 【R18】会話の状態：答えた1ターンを構造で残す（構造の答え・使った条件・期間・並び順・確かめた候補）
  const frame = buildAnswerFrame(answer, today);
  if (conversation) {
    // 【R26】会話の式（どの質問から始めて、どう絞ったか）をのばす・作り直す（js/qaExprChain.js）
    conversation.exprChain = nextExprChain(conversation.exprChain, { raw: original.raw, effective: parsed.raw, status: answer.status, route, rebuilt: rebuiltSteps });
    if (usedClarify?.index !== undefined && usedClarify.index !== null) markClarifyChosen(conversation, usedClarify.index);
    recordDialogTurn(conversation, {
      question: original.raw,
      effectiveQuestion: parsed.raw !== original.raw ? parsed.raw : null,
      status: answer.status,
      intent: answer.intent,
      frame,
      conditions: answer.checks ?? [],
      period: answer.range ?? null,
      sort: answer.resultSet?.order ?? null,
      basis: (answer.evidence ?? []).map((item) => item.label).filter(Boolean),
      followUp: contextNote ? "context" : null,
      clarifyCandidates: answer.status === QA_STATUS.CANDIDATES ? clarifyCandidatesOf(answer) : null,
      usedClarify: Boolean(usedClarify),
      clarifyAgain: Boolean(usedClarify?.again),
      resultSet: answer.resultSet ?? null,
      answerDate: answerDateOf(answer),
      answerText: String(answer.text ?? "").slice(0, 400),
    });
  }
  activeBind = previousBind;
  applyBind(activeBind);
  const ended = typeof performance !== "undefined" ? performance.now() : Date.now();
  // 【R24】アプリ内の案内（CONTRACTS C）と、答えの出典（データのファイルと記録の id）
  // 中で分けて聞き直す質問（会話なし）には、案内と出典を作らない（外の答えで作る。速さのため）
  const topLevel = Boolean(conversation || options.withSources);
  const actions = answer.actions?.length ? answer.actions : topLevel ? buildQaActions(answer, { question: original.raw, parsed, before: navBefore, today }) : [];
  return {
    ...answer,
    // 【v438 I-19】かぎかっこ付きの曲名（「ドライブ デート 都内」）を「」で囲んだときに二重にしない（画面に出す文と詳しい行）
    text: tidyDoubleQuotes(answer.text),
    details: Array.isArray(answer.details) ? answer.details.map(tidyDoubleQuotes) : answer.details,
    frame,
    actions,
    sources: topLevel ? deriveAnswerSources(answer, frame) : [],
    trace: {
      entities: original.entities.map((entity) => `${entity.kind}:${entity.term}${(entity.ids ?? []).length > 1 ? `(${entity.ids.length})` : ""}`),
      followUp: route?.startsWith("followUp") ? route.slice(9) : null,
      route,
      routedIntent,
      guard,
      intent: answer.intent,
      status: answer.status,
      rewritten: parsed.raw !== original.raw ? parsed.raw : null,
      clarifyPending: Boolean(conversation?.dialog?.clarify && conversation.dialog.clarify.chosen === null),
    },
    question: original.raw,
    effectiveQuestion: parsed.raw !== original.raw ? parsed.raw : null,
    contextNote,
    understood: answer.status === QA_STATUS.UNKNOWN ? [] : understoodConditions(parsed, today),
    checks: answer.checks ?? [],
    // 【R17】答えに実際に使った記録（CM・作品・番組・予定の名前）。関連する登録情報（related）とは別
    usedRecords: answer.status === QA_STATUS.ANSWER ? describeUsedRecords(answer.refs) : null,
    subjectName: conversation?.subject?.name ?? null,
    subjectKind: subjectInUse ? conversation?.subject?.kind ?? null : null,
    tookMs: Math.round((ended - started) * 10) / 10,
  };
}

// 【R23】MV の公開日と発売日の関係で、曲の一覧を絞って答える。当てはまらなければ null（ふつうの答えのまま）
function answerMvRelationList(rawText, conversation, today, current) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const relation = readMvRelation(raw);
  if (!relation) return null;
  // ふつうの答えが、もう MV の関係の一覧で答えていれば使わない
  if (current?.status === QA_STATUS.ANSWER && current.intent === "mvRelation") return null;
  let baseIds = null;
  let baseLabel = "";
  const pointsList = /^(じゃあ|では)?[、,\s]*(その中|そのうち|この中|それらの中|その(\d|[二三四五])曲)/.test(raw);
  if (pointsList && conversation?.lastResultSet?.type === "song") {
    baseIds = conversation.lastResultSet.items.map((item) => item.songId ?? item.id);
    baseLabel = `前の答えの一覧（${conversation.lastResultSet.label}）`;
  } else if (!pointsList) {
    const rest = `${raw.slice(0, relation.index)}${raw.slice(relation.index + relation.phrase.length)}`
      .replace(/[、,\s]*(しかも|かつ|それで)?[、,\s]*(もの|曲|やつ|の)?(は|を|って)?[、,\s]*(どれ|何|なに|全部|全て|すべて|教えて|挙げて)?(を)?(全部|教えて|挙げて)?[？?。]*$/, "")
      .replace(/(の中から|の中で|のなかで|のうち|うち|で)[、,\s]*$/, "")
      .replace(/[、,\s]+(?=[、,])/g, "")
      .trim();
    if (rest.replace(/曲|の|で|、|,/g, "").length < 2) {
      baseIds = SONGS.map((song) => song.id);
      baseLabel = "登録されている全部の曲";
    } else {
      const asked = /(曲|表題曲|カップリング)$/.test(rest) ? `${rest}を全部教えて` : `${rest}曲を全部教えて`;
      const inner = answerQuestionCore(asked, { today, noMvRelation: true, noSetOp: true });
      const set = inner.status === QA_STATUS.ANSWER && inner.resultSet?.type === "song" ? inner.resultSet : null;
      if (set?.items?.length) {
        baseIds = set.items.map((item) => item.songId ?? item.id);
        baseLabel = `「${rest}」（${set.label}・${baseIds.length}曲）`;
      } else {
        // 一覧として答えられないときは、曲の条件（表題曲・年・全員曲など）を構造で読む（条件をぜんぶ読めたときだけ）
        const { constraints, unclassified } = extractSongConstraints(rest, today, parseQuestion(rest).entities ?? [], { withWork: true });
        if (!constraints.length || unclassified) return null;
        baseIds = SONGS.filter((song) => constraints.every((constraint) => constraint.test(song))).map((song) => song.id);
        baseLabel = `「${constraints.map((constraint) => constraint.label).join("・")}」の曲（${baseIds.length}曲）`;
      }
    }
  }
  if (!baseIds?.length) return null;
  const filtered = filterSongsByMvRelation(baseIds, relation);
  const label = MV_RELATION_LABELS[relation.op];
  const note = `${baseLabel}を、MV の公開日（MV の台帳）と発売日で「${label}」に絞りました。${filtered.unknownCount ? `MV の公開日が分からない曲が${filtered.unknownCount}曲あり、その曲は数えていません。` : ""}`;
  const evidenceList = [MV_LEDGER_EVIDENCE(), evidence("曲のデータ（発売日）")];
  if (!filtered.items.length) {
    return { answer: notFound("mvRelation", `${baseLabel}には、「${label}」に当てはまる曲はありません（MV の公開日が分かる曲の中で）。`, { reason: "noData", guarded: true, evidence: evidenceList }), note };
  }
  const songs = filtered.items.map((row) => SONG_BY_ID.get(row.id)).filter(Boolean);
  return {
    answer: result(QA_STATUS.ANSWER, "mvRelation", { guarded: true, text: `「${label}」曲は、${filtered.items.length}曲です：${filtered.items.map(mvRelationLine).join("・")}。`, resultSet: makeResultSet("song", label, songItems(songs), "given"), answerSongId: songs.length === 1 ? songs[0].id : null, evidence: evidenceList }),
    note,
  };
}

// 【R23】確かめる候補のどれを選んでも、答えの曲・人が同じなら、その答えにする（違えば null。候補は選び直しの文を持つものだけ）
function collapseSameAnswerCandidates(answer, today) {
  const candidates = (answer.candidates ?? []).filter((candidate) => candidate.rerun && candidate.bind);
  if (candidates.length < 2 || candidates.length > 4 || candidates.length !== (answer.candidates ?? []).length || !/^setlist/.test(answer.intent ?? "")) return null;
  const tries = candidates.map((candidate) => answerQuestionCore(candidate.rerun, { today, bind: candidate.bind, noCollapse: true }));
  // 曲順の答え（何曲目・最後の曲・歌った人）のときだけ（ほかの種類の答えは、候補ごとに意味が違うことがある）
  if (!tries.every((tried) => tried.status === QA_STATUS.ANSWER && /^setlist/.test(tried.intent ?? ""))) return null;
  // 答えの核：答えの曲・本文に出た人・「N曲目」（公演の名前・日付は候補ごとに違ってよい）
  const keyOf = (tried) => {
    const members = [...new Set([...(tried.answerMemberIds ?? []), tried.answerMemberId].filter(Boolean).map(nameOf).concat(MEMBERS.filter((member) => String(tried.text ?? "").includes(member.name)).map((member) => member.name)))].sort();
    const orders = (String(tried.text ?? "").match(/\d+曲目/g) ?? []).join(",");
    return tried.answerSongId || members.length ? `${tried.answerSongId ?? "-"}|${members.join(",")}|${orders}` : null;
  };
  const keys = new Set(tries.map(keyOf));
  if (keys.size !== 1 || keys.has(null)) return null;
  const labels = candidates.map((candidate) => candidate.label);
  return { ...tries[0], text: `${tries[0].text}（${labels.join("・")}のどれでも同じです）`, details: [...tries.slice(1).map((tried) => String(tried.text ?? "")), ...(tries[0].details ?? [])].slice(0, 6), candidates: [], guarded: true, handled: [...(tries[0].handled ?? []), "sameCandidates"] };
}

// 【R23】1つの文で続けて聞く質問：ふつうの答えと、2ターンに分けた答えを比べて選ぶ。
// ふつうの答えが答えになっていない、または1段目だけに答えている（2段目を落としている）ときだけ、分けた答えを使う
function answerChainQuestion(text, options, today, conversation) {
  const split = splitChainQuestion(text);
  if (!split) return null;
  const snapshot = cloneConversation(conversation);
  if (!snapshot) return null;
  const plain = answerQuestionCore(text, { ...options, noChain: true });
  const scratch = cloneConversation(snapshot);
  if (!scratch) return plain;
  const first = answerQuestionCore(split.head, { today, conversation: scratch, noChain: true });
  const anchor = chainAnchorOf(first);
  if (first.status !== QA_STATUS.ANSWER || (split.kind === "chain" && !anchor)) return plain;
  const second = answerQuestionCore(split.tail, { today, conversation: scratch, noChain: true });
  const plainAnchor = chainAnchorOf(plain);
  // 【R27】ふつうの答えが、1段目と同じ1曲・1人を一覧・紹介の形で答えただけ（2段目を落とした）ときも、1段目だけの答えとみなす
  const plainOnlyHead = plain.status === QA_STATUS.ANSWER && (plain.text === first.text || (plain.intent === first.intent && plainAnchor && anchor && plainAnchor.kind === anchor.kind && plainAnchor.id === anchor.id) || (plainAnchor && anchor && plainAnchor.kind === anchor.kind && plainAnchor.id === anchor.id && /^(songFilter|songConditions|songsCenteredBy|tracksFiltered|resultFilter|memberFilter|centerOfSong|songSummary|ageRank|memberReference)$/.test(plain.intent ?? "")) || (split.kind === "pair" && plain.text === second.text));
  const secondOk = second.status === QA_STATUS.ANSWER || (split.kind === "chain" && second.status === QA_STATUS.NOT_FOUND && second.reason === "noData" && plain.status !== QA_STATUS.ANSWER);
  if (!secondOk || !(plain.status !== QA_STATUS.ANSWER || plainOnlyHead)) return plain;
  // 分けた答えを使う：会話の状態は、分けて聞いた2ターンのあとの状態にする
  for (const key of Object.keys(conversation)) delete conversation[key];
  Object.assign(conversation, scratch);
  const firstLine = String(first.text ?? "").slice(0, 80);
  if (split.kind === "pair") {
    return { ...second, intent: second.intent, text: `${first.text} ${second.text}`, details: [...(first.details ?? []).slice(0, 2), ...(second.details ?? [])], question: String(text ?? ""), chain: { kind: split.kind, head: split.head, tail: split.tail }, contextNote: [`2つのこと（${split.head.replace(/[？?]$/, "")}・${split.tail.replace(/[？?]$/, "")}）を順に答えています。`, second.contextNote].filter(Boolean).join(" "), trace: { ...(second.trace ?? {}), route: `chain:pair+${second.trace?.route ?? "-"}` } };
  }
  return { ...second, question: String(text ?? ""), details: [...(second.details ?? []), `（1段目）${firstLine}`], chain: { kind: split.kind, head: split.head, tail: split.tail }, contextNote: [`「${split.head.replace(/[？?]$/, "")}」を先に答えて（${firstLine}）、その続きとして「${split.tail.replace(/[？?]$/, "")}」に答えています。`, second.contextNote].filter(Boolean).join(" "), trace: { ...(second.trace ?? {}), route: `chain+${second.trace?.route ?? "-"}` } };
}

// 【2026-11-24追加】予定の質問なら、カレンダーのデータを読み終えるまで待つ（ほかの質問はすぐ答える）
// 【R14】会話の続き（話題が予定のとき・聞き直しの文が予定の質問のとき）も待つ
export async function prepareCalendarForQuestion(text, options = {}) {
  const today = options.today ?? getTodayInJapan();
  const parsed = parseQuestion(text);
  const followUp = options.conversation ? resolveFollowUp(parsed, options.conversation) : null;
  const texts = [parsed.raw, ...(followUp?.texts ?? [])];
  const needs = followUp?.kind === "anchor" || texts.some((candidate) => {
    const item = parseQuestion(candidate);
    return detectCalendarQuestion(item.raw, today, { memberId: item.memberIds[0] ?? null, memberIds: item.memberIds, hasNews: item.has("news"), hasSong: item.songIds.length > 0 }) || detectEventQuery(item.raw, today, { hasEntity: item.entities.length > 0 }) || (item.has("live") && (item.year || yearFromWords(item.raw, today)));
  });
  if (needs) await loadCalendarData();
}

export { parseQuestion as parseQaQuestion, normalizeSearchText as qaNormalizeSearchText };
