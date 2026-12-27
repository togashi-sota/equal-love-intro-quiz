// 【2026-12-27 v469】質問AI：MV の再生回数 TOP30 の条件つきの質問（本人の依頼【4】）のテスト
// 記録：C:\EqualLove-ai-lab\v469\STATUS.md
// ・公開年（2025年・今年・去年）・表題曲・カップリング曲（組み合わせも）の中で一番：TOP30 と同じ並びのいちばん上の1曲だけ
//   （条件の中の順位表は作らない。31位より下なら全体の順位を言わない。公開日の無い MV は年に入れない）
// ・2〜5曲の再生回数：それぞれの今の数を並べるだけ（どちらが上か・差・合計・何倍は作らない）
// ・同意の前・期限切れ・古いときは答えない。数が取れていない MV があるときは「N本の取得データに基づく」
// ・表題曲・カップリング曲・公開年の分け方は、MV ギャラリーの絞り込み（js/mvGalleryModel.js）と同じ
// 再生回数はすべて架空の数（メモリの中だけ。js/data・data/ には書かない）
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { readTop30Question, top30SongRole, top30PublishedYear } from "../js/qaMvTop30.js";
import { mvViewTop30, listTop30Candidates, top30BasisText } from "../js/mvViewTop30.js";
import { listMvGalleryCards, filterMvGalleryCards, gallerySongRole, mvCardPublishedYear } from "../js/mvGalleryModel.js";
import { setOfficialVideoStats, resetOfficialVideoStats } from "../js/officialVideos.js";
import { SONGS } from "../js/data/songs.js";
import { resetYoutubeConsentMemoryForTest, saveYoutubeConsent, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-27";
const NOW = new Date("2026-12-27T03:00:00Z");
const FETCHED_AT = "2026-12-27T00:00:00Z";
const DAY = 864e5;
const TITLE = new Map(SONGS.map((song) => [song.id, song.title]));
const SONG = new Map(SONGS.map((song) => [song.id, song]));
const ask = (question, today = TODAY) => answerQuestion(question, { today, conversation: createQaConversation() });
const all = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
// 「0回とは数えていません」「0回では並べません」は、0回と言っていない文なので外して確かめる
const saysZero = (text) => /(^|[^\d,])0\s*回/.test(String(text).replace(/0回(とは数えていません|では並べません)/g, ""));
const top30Tab = (answer) => (answer.links ?? []).some((link) => link.target?.action?.tab === "gallery:top30");

const savedConsent = globalThis.localStorage ? globalThis.localStorage.getItem(YOUTUBE_CONSENT_KEY) : null;
function setConsentForTest(on) {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (storage) {
    if (on) storage.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
    else storage.removeItem(YOUTUBE_CONSENT_KEY);
  } else if (on) saveYoutubeConsent(null);
}
function restoreConsentForTest() {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (!storage) return;
  if (savedConsent === null) storage.removeItem(YOUTUBE_CONSENT_KEY);
  else storage.setItem(YOUTUBE_CONSENT_KEY, savedConsent);
}

const CANDIDATES = listTop30Candidates();
// 決まった式の架空の数（台帳の4本目は取れていない）。overrides：{ songId: 数 | null }
function makeStats({ fetchedAt = FETCHED_AT, overrides = {} } = {}) {
  const videos = {};
  CANDIDATES.forEach((candidate, index) => {
    let count = index === 3 ? null : 2_000_000 + ((index * 7919) % 97) * 300_000 + index;
    if (candidate.songId in overrides) count = overrides[candidate.songId];
    if (count != null) videos[candidate.videoId] = { viewCount: String(count), fetchedAt };
  });
  return { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(), videos, unavailable: [] };
}
function withStats(fn, { consent = true, fetchedAt = FETCHED_AT, overrides = {} } = {}) {
  resetOfficialVideoStats();
  setConsentForTest(consent);
  setOfficialVideoStats(makeStats({ fetchedAt, overrides }), { now: NOW });
  try {
    return fn();
  } finally {
    resetOfficialVideoStats();
    restoreConsentForTest();
  }
}
const whole = () => mvViewTop30({ now: NOW, limit: Number.MAX_SAFE_INTEGER });

// ---- 1. 分け方が MV ギャラリーの絞り込みと同じ ----
function runSameRuleTests() {
  withStats(() => {
    const cards = listMvGalleryCards({ now: NOW });
    const candidateSongs = new Set(CANDIDATES.map((candidate) => candidate.songId));
    const sameRole = cards.filter((card) => candidateSongs.has(card.songId)).every((card) => (top30SongRole(card.songId) ?? "other") === (["title", "coupling"].includes(gallerySongRole(SONG.get(card.songId))) ? gallerySongRole(SONG.get(card.songId)) : "other"));
    assertEqual(sameRole, true, "v469 質問AI：表題曲・カップリング曲の分け方は MV ギャラリーと同じ");
    const sameYear = cards.filter((card) => candidateSongs.has(card.songId)).every((card) => top30PublishedYear(card.videoId, { now: NOW }) === mvCardPublishedYear(card));
    assertEqual(sameYear, true, "v469 質問AI：公開年は MV ギャラリーのカードと同じ日付");
    const year2025 = filterMvGalleryCards(cards, { type: "year", year: 2025 }).cards.map((card) => card.songId);
    assertEqual(year2025.length > 0 && year2025.every((songId) => mvCardPublishedYear(cards.find((card) => card.songId === songId)) === 2025), true, "v469 ギャラリー：公開年の絞り込み（2025年）");
  });
}

// ---- 2. 本人の例の質問 ----
function expectedBest(match) {
  return whole().items.find((item) => match(item));
}
function runOwnerExampleTests() {
  withStats(() => {
    const top = mvViewTop30({ now: NOW });
    const cases = [
      ["2025年に公開されたMVで一番再生されているのは？", (item) => top30PublishedYear(item.videoId, { now: NOW }) === 2025, "2025年に公開された公式 MV "],
      ["表題曲の中で一番再生されているMVは？", (item) => top30SongRole(item.songId) === "title", "表題曲の公式 MV "],
      ["カップリング曲で一番再生されているMVは？", (item) => top30SongRole(item.songId) === "coupling", "カップリング曲の公式 MV "],
      ["2024年の表題曲で一番再生されているMVは？", (item) => top30SongRole(item.songId) === "title" && top30PublishedYear(item.videoId, { now: NOW }) === 2024, "2024年に公開された表題曲の公式 MV "],
      ["今年公開のMVで一番再生されてるのは？", (item) => top30PublishedYear(item.videoId, { now: NOW }) === 2026, "2026年に公開された公式 MV "],
      ["去年のカップリング曲で一番再生されているMVは？", (item) => top30SongRole(item.songId) === "coupling" && top30PublishedYear(item.videoId, { now: NOW }) === 2025, "2025年に公開されたカップリング曲の公式 MV "],
    ];
    cases.forEach(([question, match, label]) => {
      const best = expectedBest(match);
      const answer = ask(question);
      assertEqual([answer.status, answer.intent, answer.answerSongId], ["answer", "mvViewTop30Filtered", best.songId], `v469 質問AI：「${question}」は条件に合ういちばん上の曲`);
      assertEqual(answer.text.startsWith(`${label}で、いちばん再生されているのは「${TITLE.get(best.songId)}」`), true, `v469 質問AI：「${question}」の言い方`);
      assertEqual(answer.text.includes(`${best.viewCount.toLocaleString("ja-JP")}回`), true, `v469 質問AI：「${question}」は正確な数`);
      assertEqual(best.rank <= 30 ? answer.text.includes(`TOP30 の${best.rank}位`) : !/\d+位/.test(answer.text), true, `v469 質問AI：「${question}」は TOP30 の中なら順位・外なら順位を言わない`);
      assertEqual([/時点・YouTube/.test(answer.text), answer.text.includes(top30BasisText(top)), top30Tab(answer), saysZero(all(answer))], [true, true, true, false], `v469 質問AI：「${question}」は取得の日時・取得データの本数・TOP30 への行き先`);
    });
    // 衣織のセンター曲（v468 から答えている。変わらない）
    assertEqual(ask("衣織のセンター曲で一番再生されているMVは？").intent, "mvViewTop30Center", "v469 質問AI：衣織のセンター曲は今まで通り");
    // 2曲の数
    const pair = ask("とくべチュと絶対アイドル辞めないでの再生回数は？");
    const counts = ["tokubechu-shite", "zettai-idol-yamenaide"].map((songId) => whole().items.find((item) => item.songId === songId));
    assertEqual([pair.intent, counts.every((item) => pair.text.includes(`「${TITLE.get(item.songId)}」：${item.viewCount.toLocaleString("ja-JP")}回`))], ["mvViewCompare", true], "v469 質問AI：2曲の再生回数はそれぞれの今の数");
    assertEqual(/方が|より多い|より少ない|勝|差は|合計/.test(pair.text), false, "v469 質問AI：2曲の比べで、どちらが上か・差・合計は言わない");
    assertEqual(ask("とくべチュとしゅきぴどっちが再生されてる？").intent, "mvViewCompare", "v469 質問AI：「どっちが再生されてる？」もそれぞれの数");
    assertEqual(ask("とくべチュと絶アイの再生回数の順位は？").intent, "mvViewRankOfSong", "v469 質問AI：2曲の順位を聞く言い方は、今まで通り曲ごとの順位の答え（v468 と同じ）");
  });
}

// ---- 3. 31位より下・取れていない・記録に無い ----
function runEdgeTests() {
  // 表題曲をすべて小さくする → 表題曲のいちばん上は 31位より下（全体の順位を言わない）
  const titleIds = CANDIDATES.filter((candidate) => top30SongRole(candidate.songId) === "title").map((candidate) => candidate.songId);
  const small = Object.fromEntries(titleIds.map((songId, index) => [songId, 1_000 + index]));
  withStats(() => {
    const answer = ask("表題曲で一番再生されているMVは？");
    assertEqual([answer.intent, /\d+位/.test(answer.text), /TOP30 には入っていません/.test(all(answer))], ["mvViewTop30Filtered", false, true], "v469 質問AI：条件のいちばん上が 31位より下なら、全体の順位を言わない");
  }, { overrides: small });
  withStats(() => {
    const none = ask("2016年に公開されたMVで一番再生されているのは？");
    assertEqual([none.status, /アプリの記録にありません/.test(none.text), saysZero(all(none))], ["notFound", true, false], "v469 質問AI：その年の公式 MV が無いときは無いと言う");
    const pair = ask("とくべチュと絶アイの再生回数を合わせると？");
    assertEqual(pair.intent === "mvViewCompare", false, "v469 質問AI：合計は作らない");
    const popular = ask("とくべチュと絶アイのMVどっちが人気？");
    assertEqual(popular.intent === "mvViewCompare", false, "v469 質問AI：「どっちが人気」は再生回数の比べとして答えない");
  });
  // 2曲のうち1曲が取れていない
  withStats(() => {
    const answer = ask("とくべチュと絶アイの再生回数は？");
    assertEqual([answer.intent, /今は再生回数が取れていません/.test(answer.text), saysZero(answer.text)], ["mvViewCompare", true, false], "v469 質問AI：数が取れていない曲は 0回と言わない");
  }, { overrides: { "tokubechu-shite": null } });
  // 同意の前・古い・期限切れ
  [
    ["noConsent", { consent: false }],
    ["stale", { fetchedAt: new Date(NOW.getTime() - 4 * DAY).toISOString() }],
    ["expired", { fetchedAt: new Date(NOW.getTime() - 31 * DAY).toISOString() }],
  ].forEach(([label, options]) => {
    withStats(() => {
      ["2025年に公開されたMVで一番再生されているのは？", "カップリング曲で一番再生されているMVは？", "とくべチュと絶アイの再生回数は？"].forEach((question) => {
        const answer = ask(question);
        assertEqual([answer.status, /\d{1,3}(,\d{3})+回/.test(all(answer))], ["notFound", false], `v469 質問AI（${label}）：「${question}」は推測で答えない`);
      });
    }, options);
  });
}

// ---- 4. 読まない言い方（今まで通り答えない） ----
function runNotMineTests() {
  withStats(() => {
    ["ユニット曲で一番再生されているMVは？", "2025年に発売されたシングルで一番再生されているMVは？", "表題曲の再生回数トップ5は？", "夏の曲で一番再生されているMVは？", "表題曲とカップリング曲で一番再生されているMVは？"].forEach((question) => {
      assertEqual(/^mvView(Top30Filtered|Compare)$/.test(ask(question).intent ?? ""), false, `v469 質問AI：「${question}」は条件つきの答えにしない`);
    });
    assertEqual(readTop30Question("2025年に公開されたMVで一番再生されているのは？", { today: TODAY })?.kind, "filtered", "v469 質問AI：読み取り（公開年）");
  });
}

export async function runQaMvTop30V469Tests() {
  try {
    runSameRuleTests();
    runOwnerExampleTests();
    runEdgeTests();
    runNotMineTests();
  } finally {
    resetOfficialVideoStats();
    restoreConsentForTest();
  }
}
