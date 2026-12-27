// 【2026-12-27 v468 q15】質問AI：MV の再生回数 TOP30（本人の追加の依頼【3】【6】）のテスト
// 記録：C:\EqualLove-ai-lab\v468\q15\NOTES.md
// ・順位は js/mvViewTop30.js の mvViewTop30() と同じ（画面と質問AI が同じ答え）。数は正確な数（12,345,678回）・取得の日時・「YouTube の再生回数の多い順」
// ・同意の前／期限切れ／古い（stale）／読めていない：推測で答えない。31位より下は順位を言わない。数が取れていない曲は 0回と言わない
// ・同じ数は台帳の順。センターの条件（js/qaCenterFacts.js の数え方）で絞って、TOP30 のいちばん上の曲
// ・ほかの順位（オリコン・作品の番号）・ほかの動画・比べ・少ない順・公開の順は読まない
// 再生回数はすべて架空の数（メモリの中だけ。js/data・data/ には書かない）
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { answerMvTop30Question, readTop30Question, needsTop30Stats } from "../js/qaMvTop30.js";
import { mvViewTop30, listTop30Candidates } from "../js/mvViewTop30.js";
import { centerSongsForQuestion } from "../js/qaCenterFacts.js";
import { setOfficialVideoStats, resetOfficialVideoStats, formatFetchedAtJst } from "../js/officialVideos.js";
import { SONGS } from "../js/data/songs.js";
import { resetYoutubeConsentMemoryForTest, saveYoutubeConsent, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-27";
const NOW = new Date("2026-12-27T03:00:00Z"); // 日本時間 12:00（質問AI の「今」と同じ）
const FETCHED_AT = "2026-12-27T00:00:00Z"; // 日本時間 09:00
const TITLE = new Map(SONGS.map((song) => [song.id, song.title]));
const quote = (title) => (/^「.*」$/.test(title) ? title : `「${title}」`);
const ask = (question, today = TODAY, conversation = createQaConversation()) => answerQuestion(question, { today, conversation });
const all = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const top30Tab = (answer) => (answer.links ?? []).some((link) => link.target?.action?.type === "officialVideos" && link.target.action.tab === "gallery:top30" && link.target.action.section === "top30");
const saysZero = (text) => /(^|[^\d,])0\s*回/.test(text);

// ---- 同意をテストの間だけ切り替える（tests/mvGallery.test.js と同じ形。終わったら元に戻す） ----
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

// ---- 架空の再生回数 ----
// 対象の公式 MV（台帳の順）に、決まった式の数を入れる。
//   - 台帳の2本目と3本目は同じ数（95,000,000）＝ 同じ数は台帳の順（2本目が1位・3本目が2位）
//   - 台帳の4本目は数を入れない（取れていない）
//   - 「とくべチュ、して」は小さい数（31位より下になる）
//   - overrides：{ songId: 数 | null（入れない） }
const CANDIDATES = listTop30Candidates();
const TOKUBECHU = "tokubechu-shite";
function makeStats({ fetchedAt = FETCHED_AT, overrides = {} } = {}) {
  const videos = {};
  CANDIDATES.forEach((candidate, index) => {
    let count = index === 1 || index === 2 ? 95_000_000 : index === 3 ? null : 2_000_000 + ((index * 7919) % 97) * 300_000 + index;
    if (candidate.songId === TOKUBECHU) count = 1_234_567;
    if (candidate.songId in overrides) count = overrides[candidate.songId];
    if (count != null) videos[candidate.videoId] = { viewCount: String(count), fetchedAt };
  });
  return { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * 864e5).toISOString(), videos, unavailable: [] };
}
function withStats(fn, { consent = true, fetchedAt = FETCHED_AT, now = NOW, overrides = {} } = {}) {
  resetOfficialVideoStats();
  setConsentForTest(consent);
  setOfficialVideoStats(makeStats({ fetchedAt, overrides }), { now });
  try {
    return fn();
  } finally {
    resetOfficialVideoStats();
    restoreConsentForTest();
  }
}
// 【v469】数が取れていない MV（この架空の数では台帳の4本目の1本）があるときは「N本の取得データに基づく」も添える
const STAMP = `${formatFetchedAtJst(FETCHED_AT)} 時点・YouTube の再生回数の多い順・${CANDIDATES.length - 1}本の取得データに基づく`;
const line = (item) => `${item.rank}位 ${quote(TITLE.get(item.songId))} ${item.viewCount.toLocaleString("ja-JP")}回`;

// ---- 1. 本人の例の5問と、画面と同じ順位 ----
function runOwnerExampleTests() {
  withStats(() => {
    const top = mvViewTop30({ now: NOW });
    assertEqual([top.status, top.items.length], ["ok", 30], "qaMvTop30: 架空の数で TOP30 が30本");
    // 同じ数は台帳の順。取れていない動画は外す（0回にしない）
    assertEqual([top.items[0].songId, top.items[1].songId], [CANDIDATES[1].songId, CANDIDATES[2].songId], "qaMvTop30: 同じ数は台帳の順（安定した並び）");
    assertEqual(top.items.some((item) => item.songId === CANDIDATES[3].songId), false, "qaMvTop30: 数が無い動画は順位に入れない");

    const first = ask("イコラブで一番再生されているMVは？");
    assertEqual([first.intent, first.status, first.answerSongId], ["mvViewTop30", "answer", top.items[0].songId], "qaMvTop30: 「イコラブで一番再生されているMVは？」→ 1位の曲");
    assertEqual(first.text, `いちばん再生されている公式 MV は${quote(TITLE.get(top.items[0].songId))}で、95,000,000回です（${STAMP}）。`, "qaMvTop30: 1位の文（正確な数・取得の日時・YouTube の再生回数の多い順）");
    assertEqual(top30Tab(first), true, "qaMvTop30: TOP30 の画面への行き先（tab gallery:top30・section top30）");
    assertEqual(first.links.some((link) => link.target?.action?.songId === top.items[0].songId), true, "qaMvTop30: 1位の曲の公式動画ページへの行き先");
    assertEqual(first.links.some((link) => /youtube\.com\/watch\?v=/.test(link.url ?? "")), true, "qaMvTop30: YouTube で直接見る行き先も残す");

    const top10 = ask("再生回数トップ10を教えて");
    assertEqual(top10.intent, "mvViewTop30", "qaMvTop30: 「再生回数トップ10を教えて」");
    assertEqual(top10.details.slice(0, 10), top.items.slice(0, 10).map(line), "qaMvTop30: トップ10 は mvViewTop30() と同じ10行（順位・曲名・正確な数）");
    assertEqual(top10.text.includes(STAMP), true, "qaMvTop30: トップ10 に取得の日時");

    const ranking = ask("MVの再生回数ランキングは？");
    assertEqual([ranking.intent, ranking.details.slice(0, 10)], ["mvViewTop30", top.items.slice(0, 10).map(line)], "qaMvTop30: 「MVの再生回数ランキングは？」は上位10曲");

    const rank = ask("とくべチュは何位？");
    assertEqual([rank.intent, rank.answerSongId], ["mvViewRankOfSong", TOKUBECHU], "qaMvTop30: 「とくべチュは何位？」→ その曲の順位の答え");
    assertEqual(rank.text, `「${TITLE.get(TOKUBECHU)}」の公式 MV は、再生回数 TOP30 には入っていません（1,234,567回・${STAMP}）。`, "qaMvTop30: 31位より下は「TOP30 には入っていません」（順位は言わない）");
    assertEqual(/(3[1-9]|[4-9]\d)\s*位/.test(all(rank)), false, "qaMvTop30: 31位より下の順位の数字を出さない");

    const center = ask("衣織のセンター曲で一番再生されているMVは？");
    const centerIds = new Set(centerSongsForQuestion("noguchi-iori", "衣織のセンター曲").songIds);
    const expected = top.items.find((item) => centerIds.has(item.songId));
    assertEqual([center.intent, center.answerSongId], ["mvViewTop30Center", expected?.songId], "qaMvTop30: 衣織のセンター曲 → TOP30 の中でいちばん上のセンター曲");
    assertEqual(center.text.includes(`TOP30 の${expected?.rank}位`), true, "qaMvTop30: 全体の TOP30 の順位を添える（メンバー別の順位は作らない）");
    assertEqual(/数え方：発売当時のセンター/.test(all(center)), true, "qaMvTop30: センターの数え方を添える（センターの答えと同じ）");
  });
}

// ---- 2. 似た言い方・何曲まで・ある順位 ----
function runParaphraseTests() {
  withStats(() => {
    const top = mvViewTop30({ now: NOW });
    [["TOP3のMVは？", 3], ["再生数上位のMVは？", 10], ["上位5のMVを教えて", 5], ["ベスト3のMV", 3], ["MVの再生回数の順位は？", 10], ["再生数が多い順にMVを並べて", 10]].forEach(([question, count]) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.details.slice(0, count)], ["mvViewTop30", top.items.slice(0, count).map(line)], `qaMvTop30: 「${question}」→ 上位${count}曲`);
    });
    ["一番多いMVは？", "最も再生されてるMVは？", "いちばん見られているMVは？", "再生回数が一番多いMVは？"].forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.answerSongId], ["mvViewTop30", top.items[0].songId], `qaMvTop30: 「${question}」→ 1位`);
    });
    const fifty = ask("トップ50のMV");
    assertEqual([fifty.details.filter((row) => /^\d+位 /.test(row)).length, /30位までです（31位より下は出していません）/.test(all(fifty))], [30, true], "qaMvTop30: 30より多く聞かれても30位まで");
    const third = ask("3番目に再生されているMVは？");
    assertEqual([third.intent, third.answerSongId], ["mvViewTop30", top.items[2].songId], "qaMvTop30: 「3番目に再生されているMVは？」");
    const fortieth = ask("40位のMVは？");
    assertEqual([fortieth.status, /31位より下の順位は出していません/.test(fortieth.text)], ["notFound", true], "qaMvTop30: 40位は答えない");
    // 31位より下と、数が取れていない曲を分ける
    const noCount = ask(`${TITLE.get(CANDIDATES[3].songId)}のMVは何位？`);
    assertEqual([noCount.intent, /今は再生回数が取れていないので、順位に入れていません/.test(noCount.text), saysZero(noCount.text.replace("0回とは数えていません", ""))], ["mvViewRankOfSong", true, false], "qaMvTop30: 数が取れていない曲は「再生回数が取れていません」（0回と言わない）");
    const inTop = ask(`${TITLE.get(top.items[4].songId)}は何位？`);
    assertEqual(inTop.text.includes(`TOP30 の5位です（${top.items[4].viewCount.toLocaleString("ja-JP")}回・${STAMP}）`), true, "qaMvTop30: TOP30 に入っている曲の順位と正確な数");
    const inTop30 = ask("とくべチュはTOP30に入ってる？");
    assertEqual([inTop30.intent, /TOP30 には入っていません/.test(inTop30.text)], ["mvViewRankOfSong", true], "qaMvTop30: 「TOP30に入ってる？」");
    // 前の答えの曲（「このMVは何位？」）
    const conversation = createQaConversation();
    ask("とくべチュのMVって何回再生？", TODAY, conversation);
    assertEqual(ask("このMVは何位？", TODAY, conversation).answerSongId, TOKUBECHU, "qaMvTop30: 「このMVは何位？」は前の答えの曲");
    // 「人気のMV」：再生回数の言葉があるときだけ順位
    assertEqual(ask("再生回数で人気のMVは？").intent, "mvViewTop30", "qaMvTop30: 再生回数の言葉がある「人気」は順位");
    const popular = ask("人気のMVは？");
    assertEqual([popular.intent, top30Tab(popular), /\d{1,3}(,\d{3})+回/.test(all(popular))], ["mvViewPopularityDeclined", true, false], "qaMvTop30: 「人気のMVは？」は人気の比べはしないと答えて TOP30 を案内（数は言わない）");
  });
}

// ---- 3. 答えられないとき（同意の前・期限切れ・古い・読めていない・数が1本も無い） ----
function runUnavailableTests() {
  const questions = ["イコラブで一番再生されているMVは？", "再生回数トップ10を教えて", "とくべチュは何位？", "衣織のセンター曲で一番再生されているMVは？"];
  const noNumbers = (answer) => !/\d{1,3}(,\d{3})+回|\d+位/.test(all(answer));
  // 同意の前：数のデータが読めていても答えない
  withStats(() => {
    questions.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.status, /YouTube の機能に同意する前/.test(answer.text), /同意すると答えられます/.test(all(answer)), noNumbers(answer), top30Tab(answer)], ["notFound", true, true, true, true], `qaMvTop30: 同意の前は「${question}」に推測で答えない`);
    });
  }, { consent: false });
  // 期限切れ（取得から30日）
  withStats(() => {
    questions.forEach((question) => {
      const answer = ask(question, "2027-01-28");
      assertEqual([answer.status, /自動の取得が止まっているため/.test(answer.text), noNumbers(answer)], ["notFound", true, true], `qaMvTop30: 期限切れの数で「${question}」に答えない`);
    });
  }, { now: new Date("2027-01-28T03:00:00Z") });
  // 古い（最後の取得から3日を過ぎた）：古い順位を今の順位として言わない
  withStats(() => {
    const answer = ask("イコラブで一番再生されているMVは？", "2026-12-31");
    assertEqual([answer.status, /3日以上たっていて、自動の取得が止まっているため/.test(answer.text), answer.text.includes(formatFetchedAtJst(FETCHED_AT)), /\d{1,3}(,\d{3})+回/.test(all(answer))], ["notFound", true, true, false], "qaMvTop30: 古い（stale）ときは順位を言わず、最後の取得の日時を言う");
  }, { now: new Date("2026-12-31T03:00:00Z") });
  // 読めていない（まだ読み込んでいない・失敗）
  resetOfficialVideoStats();
  setConsentForTest(true);
  try {
    const idle = ask("再生回数トップ10を教えて");
    assertEqual([idle.status, noNumbers(idle)], ["notFound", true], "qaMvTop30: 読めていないときは答えない");
    setOfficialVideoStats(null);
    assertEqual(/準備ができていません/.test(ask("再生回数トップ10を教えて").text), true, "qaMvTop30: ファイルが無い（missing）ときは「準備ができていません」");
  } finally {
    resetOfficialVideoStats();
    restoreConsentForTest();
  }
  // 数が1本も無い
  const none = Object.fromEntries(CANDIDATES.map((candidate) => [candidate.songId, null]));
  withStats(() => {
    const answer = ask("イコラブで一番再生されているMVは？");
    assertEqual([answer.status, /1本も取れていない/.test(answer.text), saysZero(answer.text.replace("0回では並べません", ""))], ["notFound", true, false], "qaMvTop30: 数が1本も無いときは並べない（0回にしない）");
  }, { overrides: none });
}

// ---- 4. センターの条件 ----
function runCenterTests() {
  const centerIds = centerSongsForQuestion("noguchi-iori", "衣織のセンター曲").songIds;
  // 衣織のセンター曲の数をすべて小さくする → TOP30 に1曲も無い
  const small = Object.fromEntries(centerIds.map((songId) => [songId, 1_000 + centerIds.indexOf(songId)]));
  withStats(() => {
    const answer = ask("衣織のセンター曲で一番再生されているMVは？");
    assertEqual([answer.intent, /今の再生回数 TOP30 には入っていません/.test(answer.text), answer.answerSongId ?? null], ["mvViewTop30Center", true, null], "qaMvTop30: センター曲が TOP30 に1曲も無いときはそう言う");
  }, { overrides: small });
  // 単独センター（数え方の言葉はセンターの答えと同じ）
  withStats(() => {
    const top = mvViewTop30({ now: NOW });
    const single = new Set(centerSongsForQuestion("noguchi-iori", "衣織の単独センター曲").songIds);
    const expected = top.items.find((item) => single.has(item.songId));
    const answer = ask("衣織の単独センター曲で一番再生されているMVは？");
    assertEqual([answer.intent, answer.answerSongId, /単独センター曲/.test(answer.text)], ["mvViewTop30Center", expected?.songId, true], "qaMvTop30: 単独センター曲で絞る");
    const maika = ask("まいかのセンター曲で一番再生されたMV");
    assertEqual(maika.intent, "mvViewTop30Center", "qaMvTop30: 呼び名（まいか）でもセンターの条件を読む");
  });
}

// ---- 5. 読まない質問（今までの答えのまま） ----
function runNotMineTests() {
  withStats(() => {
    [
      ["とくべチュはオリコン何位？", "salesConditions"],
      ["一番新しいMVは？", null],
      ["とくべちゅしてが入ってるシングル 何番目のやつ", "workNumberOfSong"],
      ["一番再生されてるライブ映像は？", null],
      // 【v469】「とくべチュと絶アイどっちが再生されてる？」「表題曲で一番…」「2024年のMVで一番…」は、本人の依頼で答えるようになった
      //   （それぞれの数・条件の中で一番。tests/qaMvTop30V469.test.js）
      ["再生回数が少ないMVは？", null],
    ].forEach(([question, intent]) => {
      const answer = ask(question);
      assertEqual(/^mvView(Top30|RankOfSong|Top30Center)$/.test(answer.intent), false, `qaMvTop30: 「${question}」は TOP30 の答えにしない`);
      if (intent) assertEqual(answer.intent, intent, `qaMvTop30: 「${question}」は今までの答え（${intent}）`);
    });
  });
  assertEqual([needsTop30Stats("とくべチュは何位？"), needsTop30Stats("再生回数トップ10を教えて"), needsTop30Stats("一番新しいMVは？"), needsTop30Stats("とくべチュはオリコン何位？")], [true, true, false, false], "qaMvTop30: 答える前に再生回数を読む質問か");
  assertEqual(readTop30Question("今日の天気は？"), null, "qaMvTop30: 関係ない質問は読まない");
  assertEqual(answerMvTop30Question("再生回数トップ10を教えて", {}), null, "qaMvTop30: 日付が無いときは答えない");
}

export async function runQaMvTop30V468Tests() {
  try {
    runOwnerExampleTests();
    runParaphraseTests();
    runUnavailableTests();
    runCenterTests();
    runNotMineTests();
  } finally {
    resetOfficialVideoStats();
    restoreConsentForTest();
  }
}
