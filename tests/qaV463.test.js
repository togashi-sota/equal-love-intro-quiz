// 【2026-12-24 v463 qa11】質問AI と MV ギャラリーのつながり（本人の依頼【8】）のテスト
// 記録：C:\EqualLove-ai-lab\v463\qa11\NOTES.md
// ・本人の8問（最近公開された MV・最近追加されたライブ映像・1,000万回以上・とくべチュの再生回数・しゅきぴの MV・最近の再生記念・
//   衣織の FAN CAM・はなちゃんのセンター曲の MV）と、その言い換え（略称・通称・自然な言い方）が答えになる
// ・再生回数は「約○万回（○月○日 ○時 時点・YouTube）」。取れていないときは数を出さず「今は再生回数を取得できていません」。0回と言わない
// ・順位・人気順・不人気順・比べは作らない（ギャラリーと各曲の数を見る入口を案内する）
// ・取れていない MV を「1,000万回以上」に入れない・未達成にしない（「含めていません」と添える）
// ・古い再生記念を「最近」と言わない（発表から60日：MV ギャラリーと同じ）
// ・公式 MV が無い曲で、音源（Topic）・ライブ映像を MV と言わない
// ・今までの答え（撮影地・聖地の行き方・YouTube 出演・ストリーミング・話の前置きの「この前」）を横取りしない
// 再生回数は合成のデータ（このファイルで作る。YouTube の本当の数ではない）
import { answerQuestion, createQaConversation, parseQuestion } from "../js/qaEngine.js";
import {
  answerV463Question,
  needsGalleryStats,
  galleryViewsLink,
  QA_GALLERY_RECENT_MILESTONE_DAYS,
  QA_GALLERY_RECENT_VIDEO_DAYS,
  QA_GALLERY_RECENT_PER_SERIES,
  QA_GALLERY_VIEW_STEPS,
} from "../js/qaV463.js";
import { approxViewCount, fetchedAtShort, viewCountPhrase } from "../js/qaV460.js";
import { nicknameReadNote } from "../js/qaV461.js";
import { setOfficialVideoStats, resetOfficialVideoStats, listAllOfficialVideos, officialVideoPublishedOn, mainMvVideoId, isMusicOfficialVideo, officialVideoIsTopicAudio, officialVideoSeriesKey } from "../js/officialVideos.js";
import { MV_MILESTONES } from "../js/data/mvMilestones.js";
import { SONGS } from "../js/data/songs.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-24";
const NOW = new Date("2026-12-24T03:00:00Z"); // 日本時間 12:00
const ask = (question, today = TODAY) => answerQuestion(question, { today, conversation: createQaConversation() });
const all = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const actionsOf = (answer) => (answer.links ?? []).map((link) => link.target?.action).filter(Boolean);
const tabsOf = (answer) => actionsOf(answer).filter((action) => action.type === "officialVideos").map((action) => action.tab);
const youtubeIds = (answer) => (answer.links ?? []).map((link) => /watch\?v=([A-Za-z0-9_-]{11})/.exec(link.url ?? "")?.[1]).filter(Boolean);
const TITLE = new Map(SONGS.map((song) => [song.id, song.title]));
// 0回と言っていないか（「10回」「1,000万回」は別。前が数字でない「0回」だけ）
const saysZero = (text) => /(^|[^\d,])0\s*回/.test(text);

// ---- 合成の再生回数（試験用） ----
// 公式 MV：とくべチュ 55,440,000（本人の例と同じ形）、絶アイ 9,990,000（1,000万回の手前）、そのほか決まった式の数。
// NO_COUNT の3曲はわざと入れない（「取得できていない」を確かめる）。公開日は MV は台帳の日、ほかの動画は決まった式の日（数本だけ最近）
const NO_COUNT = ["cinema", "ryuseigun", "moratorium"];
const RECENT_VIDEO_DATES = { XzpKlwETET4: "2026-12-20", "70GLdTQk-HY": "2026-12-18" }; // 衣織の FAN CAM・とくべチュのライブ映像
const hash = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function makeStats(fetchedAt = "2026-12-24T03:00:00.000Z") {
  const videos = {};
  listAllOfficialVideos().forEach((video) => {
    const songId = video.songIds[0];
    if (video.isMainMv && NO_COUNT.includes(songId)) return;
    const count = video.isMainMv ? (songId === "tokubechu-shite" ? 55_440_000 : songId === "zettai-idol-yamenaide" ? 9_990_000 : 300_000 + (hash(video.id) % 35_000_000)) : 20_000 + (hash(video.id) % 2_000_000);
    const ledger = video.isMainMv ? officialVideoPublishedOn(video)?.date : null; // 数の無い状態で読むと台帳の日
    const published = RECENT_VIDEO_DATES[video.id] ?? ledger ?? `20${20 + (hash(video.id) % 5)}-${String(1 + (hash(video.id) % 12)).padStart(2, "0")}-${String(1 + (hash(video.id) % 28)).padStart(2, "0")}`;
    videos[video.id] = { viewCount: String(count), fetchedAt, publishedOn: published };
  });
  return { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * 864e5).toISOString(), videos, unavailable: [] };
}
function withStats(fn, { fetchedAt, now = NOW } = {}) {
  resetOfficialVideoStats();
  setOfficialVideoStats(makeStats(fetchedAt), { now });
  try {
    return fn();
  } finally {
    resetOfficialVideoStats();
  }
}

// ---- 1. 数の書き方（「約5,544万回」・取得の日時） ----
function runFormatTests() {
  assertEqual(approxViewCount(55_440_000), "約5,544万回", "qaV463: 約5,544万回");
  assertEqual(approxViewCount(55_449_999), "約5,544万回", "qaV463: 万の位で切り捨て（多めに言わない）");
  assertEqual(approxViewCount(123_456_789), "約1億2,345万回", "qaV463: 1億以上は「約1億2,345万回」");
  assertEqual(approxViewCount(100_000_000), "約1億回", "qaV463: ちょうど1億");
  assertEqual(approxViewCount(9_999), "9,999回", "qaV463: 1万未満はそのままの数");
  assertEqual([approxViewCount(0), approxViewCount(null), approxViewCount("abc")], [null, null, null], "qaV463: 0・読めない数は出さない（0回と言わない）");
  assertEqual(fetchedAtShort("2026-12-24T03:00:00Z", "2026-12-24"), "12月24日 12時", "qaV463: 取得の日時は日本時間の月日と時");
  assertEqual(fetchedAtShort("2026-12-31T15:30:00Z", "2026-12-31"), "2027年1月1日 0時", "qaV463: 年が違えば年も（日本時間で年をまたぐ）");
  assertEqual(viewCountPhrase({ count: 55_440_000, fetchedAt: "2026-12-24T03:00:00Z" }, "2026-12-24").full, "約5,544万回（12月24日 12時 時点・YouTube）", "qaV463: 「約○万回（○月○日 ○時 時点・YouTube）」の形");
  assertEqual([QA_GALLERY_RECENT_MILESTONE_DAYS, QA_GALLERY_RECENT_VIDEO_DAYS], [60, 365], "qaV463: 最近の期間（記念 60日・動画 365日。MV ギャラリーと同じ）");
}

// ---- 2. 本人の8問と言い換え（数があるとき） ----
const Q1 = ["最近公開されたMVは？", "新しいMVある？", "最新のMVは？", "最近出たMV教えて", "一番新しいMVはどれ？", "最近アップされたミュージックビデオは？"];
const Q2 = ["最近追加されたライブ映像は？", "新しいライブ映像ある？", "最近公開されたライブ動画は？", "最新のライブ映像見たい", "最近アップされたライブ映像"];
const Q3 = ["1,000万回以上再生されているMVは？", "1000万回超えてるMVある？", "再生回数が1千万回以上のMV", "一千万回再生されたMVは？", "1000万再生いってるMV教えて"];
const Q4 = ["とくべチュって何万回再生？", "とくべチュの再生回数は？", "とくべちゅのMV何回見られてる？", "「とくべチュ、して」のMVの再生数", "とくべチュ何再生？"];
const Q5 = ["しゅきぴのMVを見たい", "しゅきぴMV見せて", "しゅきぴのPV見たい", "しゅきぴのミュージックビデオ見たい", "しゅきぴのMV観たい"];
const Q6 = ["最近MVの再生記念あった？", "最近の再生記念は？", "MVの再生回数のお祝い最近あった？", "最近、再生回数の節目を突破したMVは？", "最新の再生突破のお知らせ"];
const Q7 = ["衣織のFAN CAMを見たい", "野口衣織のファンカム", "いおりのfancam見たい", "衣織ちゃんの推しカメラある？", "のぐちいおりのFAN CAM"];
const Q8 = ["はなちゃんのセンター曲のMVは？", "大場花菜のセンター曲のMV見たい", "はなちゃんがセンターの曲のMV", "花菜ちゃんセンターのMV", "おおばはなのセンター曲MV"];

function runEightQuestionTests() {
  withStats(() => {
    // Q1：最近公開された MV（公式 MV 本編だけ・公開日の新しい順・この1年）
    const mvs = listAllOfficialVideos().filter((video) => video.isMainMv).map((video) => ({ video, date: officialVideoPublishedOn(video, { now: NOW })?.date })).filter((row) => row.date).sort((a, b) => b.date.localeCompare(a.date));
    const newest = TITLE.get(mvs[0].video.songIds[0]);
    Q1.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status], ["mvRecentVideos", "answer"], `qaV463: 「${question}」→ 最近公開された MV`);
      assertEqual(answer.text.indexOf(`「${newest}」`) > 0 && /公開日の新しい順/.test(answer.text), true, `qaV463: 「${question}」いちばん新しい MV から、公開日の新しい順`);
      assertEqual(tabsOf(answer).includes("gallery:recent"), true, `qaV463: 「${question}」MV ギャラリーの「最近公開された公式動画」へ`);
      assertEqual(youtubeIds(answer)[0], mvs[0].video.id, `qaV463: 「${question}」その MV を YouTube で`);
    });
    const listed = ask("最近公開されたMVは？").details.filter((line) => /公開/.test(line) && /^「/.test(line));
    assertEqual(listed.every((line) => !/［/.test(line)), true, "qaV463: MV の一覧に MV でない動画（札つき）を入れない");
    // Q2：最近追加されたライブ映像（YouTube の公式のライブ映像。追加の日は無いので公開の日と添える）
    Q2.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status], ["mvRecentVideos", "answer"], `qaV463: 「${question}」→ 最近公開されたライブ映像`);
      assertEqual(/「とくべチュ、して」（ライブ映像・2026年12月18日）/.test(answer.text), true, `qaV463: 「${question}」いちばん新しいライブ映像が先`);
      assertEqual(answer.details.filter((line) => /公開/.test(line) && /［/.test(line)).every((line) => /［(ライブ映像|公演のダイジェスト|公演の映像)/.test(line)), true, `qaV463: 「${question}」ライブ映像・公演の映像だけ`);
    });
    assertEqual(/アプリに動画を追加した日は記録していない/.test(all(ask("最近追加されたライブ映像は？"))), true, "qaV463: 「追加された」は公開の日で答えると添える");
    assertEqual(/Blu-ray・DVD の映像商品は/.test(all(ask("新しいライブ映像ある？"))), true, "qaV463: 映像商品（Blu-ray）の聞き方も添える");
    // Q3：1,000万回以上（取れている数で・公開日の新しい順・取れていない3本は含めない）
    const counts = listAllOfficialVideos().filter((video) => video.isMainMv && !NO_COUNT.includes(video.songIds[0]));
    const expectedHits = counts.filter((video) => Number(makeStats().videos[video.id].viewCount) >= 10_000_000).length;
    Q3.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status], ["mvViewsAtLeast", "answer"], `qaV463: 「${question}」→ 1,000万回以上の MV（今の数）`);
      assertEqual(answer.text.includes(`1,000万回以上の公式 MV は${expectedHits}本です（12月24日 12時 時点・YouTube。公開日の新しい順）`), true, `qaV463: 「${question}」本数と取得の日時`);
      assertEqual(answer.text.includes("再生回数を取得できていない3本は含めていません"), true, `qaV463: 「${question}」取れていない本数を添える`);
      assertEqual(tabsOf(answer)[0], "gallery:views-10000000", `qaV463: 「${question}」ギャラリーの1,000万回以上の絞り込みへ`);
      assertEqual(saysZero(all(answer)), false, `qaV463: 「${question}」0回と言わない`);
    });
    const q3 = ask("1,000万回以上再生されているMVは？");
    const rows = q3.details.filter((line) => /^「.*」：約/.test(line));
    assertEqual(rows.every((line) => !/「絶対アイドル辞めないで」/.test(line)), true, "qaV463: 1,000万回の手前（9,990,000回）の MV は入れない");
    assertEqual(NO_COUNT.every((songId) => !all(q3).includes(`「${TITLE.get(songId)}」：`)), true, "qaV463: 取れていない MV を一覧に入れない");
    const dates = rows.map((line) => /（(\d{4})年(\d+)月(\d+)日公開）/.exec(line)).filter(Boolean).map((m) => `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
    assertEqual(dates.slice().sort().reverse().join(), dates.join(), "qaV463: 並びは公開日の新しい順（再生回数の順ではない）");
    const views = rows.map((line) => Number((/約([\d,]+)万回/.exec(line)?.[1] ?? "0").replace(/,/g, "")));
    assertEqual(views.slice().sort((a, b) => b - a).join() === views.join(), false, "qaV463: 再生回数の多い順に並べていない");
    // Q4：とくべチュの再生回数
    Q4.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.answerSongId], ["mvViewCount", "tokubechu-shite"], `qaV463: 「${question}」→ とくべチュの再生回数`);
      assertEqual(answer.text, "「とくべチュ、して」の公式 MV の再生回数は、約5,544万回（12月24日 12時 時点・YouTube）です。", `qaV463: 「${question}」約○万回（取得の日時）`);
      assertEqual(all(answer).includes("正確な数：55,440,000回（2026年12月24日 12:00 時点）"), true, `qaV463: 「${question}」正確な数も添える`);
      assertEqual([tabsOf(answer).includes(null) || actionsOf(answer).some((action) => action.songId === "tokubechu-shite"), youtubeIds(answer).includes(mainMvVideoId("tokubechu-shite"))], [true, true], `qaV463: 「${question}」曲のページ・YouTube へ`);
    });
    // Q5：しゅきぴの MV を見たい
    Q5.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status, answer.answerSongId], ["mvWatchSong", "answer", "shukipi"], `qaV463: 「${question}」→ しゅきぴの MV`);
      assertEqual(youtubeIds(answer)[0], mainMvVideoId("shukipi"), `qaV463: 「${question}」公式 MV を YouTube で`);
      assertEqual(actionsOf(answer).some((action) => action.type === "officialVideos" && action.songId === "shukipi"), true, `qaV463: 「${question}」図鑑の曲のページ（詳しい画面）へ`);
      assertEqual(/再生回数：約[\d,]+万回（12月24日 12時 時点・YouTube）/.test(all(answer)), true, `qaV463: 「${question}」再生回数を取得の日時つきで`);
    });
    // Q6：最近の再生記念（2026-12-24 は、いちばん新しい発表 2026-10-01 から84日 → 最近の発表は無い）
    Q6.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status], ["mvRecentMilestones", "answer"], `qaV463: 「${question}」→ 最近の再生記念`);
      assertEqual(answer.text, "最近60日の公式の再生記念の発表はありません。", `qaV463: 「${question}」古い発表を最近と言わない`);
      assertEqual(/過去の再生記念は27件/.test(all(answer)) && tabsOf(answer).includes("gallery:milestones"), true, `qaV463: 「${question}」過去の記念の入口`);
    });
    // Q7：衣織の FAN CAM
    Q7.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.answerMemberId], ["memberOfficialVideos", "noguchi-iori"], `qaV463: 「${question}」→ 野口衣織の FAN CAM`);
      assertEqual(actionsOf(answer).some((action) => action.focusVideoId === "XzpKlwETET4"), true, `qaV463: 「${question}」図鑑のその動画へ`);
      assertEqual(youtubeIds(answer).includes("XzpKlwETET4"), true, `qaV463: 「${question}」YouTube でその動画`);
    });
    // Q8：はなちゃんのセンター曲の MV（愛称の辞書で大場花菜。推測で決めない）
    Q8.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.answerMemberId, parseQuestion(question).memberIds.join()], ["centerSongOfficialVideos", "oba-hana", "oba-hana"], `qaV463: 「${question}」→ 大場花菜のセンター曲の MV`);
      assertEqual(/「祝祭」・「ラブロケ」・「海とレモンティー」・「夏名残サマーチューン」/.test(answer.text), true, `qaV463: 「${question}」センター曲の MV（発売の順）`);
    });
  });
}

// ---- 3. 愛称の注記（推測で決めない） ----
function runNicknameTests() {
  assertEqual(nicknameReadNote("はなちゃんのセンター曲のMVは？", "oba-hana"), "質問の「はなちゃん」は、大場花菜として読みました（アプリの愛称・名前の読みの辞書）。", "qaV463: はなちゃん → 大場花菜（愛称の辞書）");
  assertEqual(nicknameReadNote("大場花菜のセンター曲のMV", "oba-hana"), null, "qaV463: 名前のままなら注記しない");
  assertEqual(nicknameReadNote("花菜ちゃんセンターのMV", "oba-hana"), null, "qaV463: 下の名前（漢字）なら注記しない");
  assertEqual(nicknameReadNote("ぽんちゃんのセンター曲のMV", "oba-hana"), null, "qaV463: 辞書に無い呼び方は、注記を作らない");
  assertEqual(/大場花菜として読みました/.test(all(ask("はなちゃんのセンター曲のMVは？"))), true, "qaV463: 答えにどの人として読んだかを書く");
  // 辞書に無い呼び方は、誰かに決めない（センター曲の MV の答えにしない）
  const unknown = ask("ぽんちゃんのセンター曲のMVは？");
  assertEqual(unknown.intent === "centerSongOfficialVideos", false, "qaV463: 辞書に無い呼び方を推測でメンバーにしない");
}

// ---- 4. 数が無いとき・古いとき（取れていない数・期限） ----
function runNoStatsTests() {
  resetOfficialVideoStats();
  const views = ask("とくべチュって何万回再生？");
  assertEqual([/今は再生回数を取得できていません/.test(views.text), /\d回/.test(views.text), saysZero(all(views))], [true, false, false], "qaV463: 数が無いときは数を出さず「今は再生回数を取得できていません」");
  const atLeast = ask("1,000万回以上再生されているMVは？");
  assertEqual([atLeast.intent, /^今は再生回数を取得できていないため/.test(atLeast.text), /公式の再生記念の記録で答えます/.test(atLeast.text)], ["mvViewsAtLeast", true, true], "qaV463: 数が無いときの1,000万回以上は、公式の発表で答えると言う");
  assertEqual(/約[\d,]+万回/.test(all(atLeast)), false, "qaV463: 数が無いときに今の数（約○万回）を作らない");
  const live = ask("最近追加されたライブ映像は？");
  assertEqual([live.intent, live.status, /今は取得できていないため、新しい順を答えられません/.test(live.text)], ["mvRecentVideos", "notFound", true], "qaV463: ライブ映像の公開日が無いときは、新しい順を作らない");
  const mv = ask("最近公開されたMVは？");
  assertEqual([mv.status, /アプリの MV の台帳の日/.test(all(mv))], ["answer", true], "qaV463: MV の公開日は台帳の日で答え、そう添える");
  const watch = ask("しゅきぴのMVを見たい");
  assertEqual([watch.status, /今は再生回数を取得できていません/.test(all(watch))], ["answer", true], "qaV463: MV は見られる（数だけ「取得できていません」）");
  // 3日を過ぎた数：最新の数ではない
  withStats(() => {
    const stale = ask("1,000万回以上再生されているMVは？");
    assertEqual(/自動の取得が止まっているため、最新の数ではありません/.test(all(stale)), true, "qaV463: 3日を過ぎた数は「最新の数ではありません」");
    assertEqual(/12月19日 12時 時点・YouTube/.test(stale.text), true, "qaV463: 古い数も取得の日時つき");
  }, { fetchedAt: "2026-12-19T03:00:00.000Z" });
  // 30日を過ぎた数：出さない
  withStats(() => {
    const expired = ask("1,000万回以上再生されているMVは？", "2027-01-30");
    assertEqual([/^今は再生回数を取得できていないため/.test(expired.text), /約[\d,]+万回/.test(all(expired))], [true, false], "qaV463: 30日を過ぎた数で答えない");
  }, { fetchedAt: "2026-12-24T03:00:00.000Z", now: new Date("2026-12-25T03:00:00Z") });
}

// ---- 5. 順位を作らない・少ない方を選ばない ----
function runRankingTests() {
  withStats(() => {
    // 【v468 q15】「いちばん再生されてるMVは？」「再生回数ランキング」「一番多いMVは？」「再生数が多い順にMVを並べて」は、本人の依頼（2026-12-27【3】【6】）で
    //   MV の再生回数 TOP30 の答えになった（tests/qaMvTop30V468.test.js）。ここでは TOP30 の答えになることだけを確かめ、比べの質問は今までどおり確かめる
    ["いちばん再生されてるMVは？", "再生回数ランキング", "一番多いMVは？", "再生数が多い順にMVを並べて"].forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, tabsOf(answer).includes("gallery:top30")], ["mvViewTop30", true], `qaV463: 「${question}」は TOP30 の答え（v468）`);
    });
    // 【v469】「とくべチュと絶アイどっちが再生されてる？」はそれぞれの今の数を答えるようになった（tests/qaMvTop30V469.test.js）。合計・何倍は今までどおり作らない
    ["MVの再生回数を比べて", "とくべチュと絶アイの再生回数を足すと？", "とくべチュは絶アイの何倍再生されてる？"].forEach((question) => {
      const answer = ask(question);
      assertEqual(/^mvView(Ranking|Compare)Declined$/.test(answer.intent), true, `qaV463: 「${question}」は順位・比べを作らない`);
      assertEqual(/約[\d,]+万回|[\d,]{5,}回/.test(answer.text), false, `qaV463: 「${question}」数を並べない`);
      assertEqual(tabsOf(answer).includes("gallery:all") || actionsOf(answer).some((action) => action.type === "officialVideos"), true, `qaV463: 「${question}」ギャラリーの入口を案内する`);
    });
    ["1000万回いってないMVは？", "1000万回未満のMVは？", "100万回にいってないMVある？"].forEach((question) => {
      const answer = ask(question);
      assertEqual(answer.intent, "mvViewsBelowDeclined", `qaV463: 「${question}」少ない MV を選ぶ答えは作らない`);
      assertEqual(/「[^」]+」/.test(answer.text), false, `qaV463: 「${question}」曲の名前を挙げない`);
    });
  });
}

// ---- 6. 最近の再生記念の期間（60日。古い発表を最近と言わない） ----
function runRecentMilestoneTests() {
  const recentOn = (today) => {
    const answer = answerV463Question("最近MVの再生記念あった？", { today, parsed: { songIds: [], memberIds: [] } });
    return { answer, text: all(answer) };
  };
  // 2026-11-29：10/1（59日）・9/30（60日）は最近。8/1（120日）は最近ではない
  const nov29 = recentOn("2026-11-29");
  assertEqual(/最近60日の公式の再生記念は2件です/.test(nov29.answer.text), true, "qaV463: 60日以内の発表は2件（10/1・9/30）");
  assertEqual([/2026年10月1日に公式が発表/.test(nov29.answer.text), /2026年9月30日に公式が発表/.test(nov29.answer.text), /2026年8月1日/.test(nov29.answer.text)], [true, true, false], "qaV463: 発表の日を添え、古い発表は入れない");
  assertEqual(nov29.answer.links.some((link) => /x\.com\/Equal_LOVE_12\/status\//.test(link.url ?? "")), true, "qaV463: 公式の発表へのリンク");
  // 2026-11-30：9/30 は61日 → 最近ではない
  assertEqual(/最近60日の公式の再生記念は1件です/.test(recentOn("2026-11-30").answer.text), true, "qaV463: 61日前の発表は最近に入れない");
  // 発表の前の日は、その発表を出さない（未来の記録を最近と言わない）
  assertEqual(/2026年10月1日/.test(recentOn("2026-09-30").text), false, "qaV463: まだ発表されていない日の記録は出さない");
  // 27件は消えない（最近＋過去＝全部）
  const dec24 = recentOn(TODAY);
  assertEqual(new RegExp(`過去の再生記念は${MV_MILESTONES.length}件`).test(dec24.text), true, "qaV463: 過去の記念（27件）を引き継いで案内する");
  // 曲の再生記念（「とくべチュの再生記念は？」）
  const song = ask("とくべチュの再生記念は？");
  assertEqual([song.intent, song.answerSongId, /7件です（発表の新しい順）：5,000万回再生（2026年10月1日に発表）/.test(song.text)], ["mvSongMilestones", "tokubechu-shite", true], "qaV463: 曲の再生記念は発表の新しい順");
}

// ---- 7. 公式 MV が無い曲（音源・ライブ映像を MV と言わない） ----
function runNoMvTests() {
  [["君だけの花道のMV見たい", "kimi-dake-no-hanamichi", "公式の音源"], ["866のMV見たい", "866", "ライブ映像"], ["オーバーチュアのMV見たい", "overture", "公式の音源"], ["スタートのMV見たい", "start", "振り付け"], ["記憶のどこかでのMV見せて", "kioku-no-dokoka-de", "振り付け"]].forEach(([question, songId, kindWord]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.status, answer.answerSongId], ["mvWatchSong", "notFound", songId], `qaV463: 「${question}」公式 MV は無いと答える`);
    assertEqual(/公式 MV は、アプリに登録されていません/.test(answer.text) && new RegExp(`${kindWord}.*MV ではありません`).test(all(answer)), true, `qaV463: 「${question}」${kindWord}を MV と言わない`);
    assertEqual((answer.links ?? []).every((link) => !/の MV$/.test(link.label)), true, `qaV463: 「${question}」行き先の札にも MV と書かない`);
  });
  withStats(() => {
    // 1,000万回以上・最近公開の MV に、MV の無い曲（音源・ライブ映像）を入れない
    const text = all(ask("100万回以上再生されたMVは？")) + all(ask("最近公開されたMVは？"));
    assertEqual(["君だけの花道", "866", "Overture"].every((title) => !text.includes(`「${title}」`)), true, "qaV463: MV の無い曲の動画を MV の一覧に入れない");
  });
}

// ---- 8. 今までの答えを横取りしない ----
function runKeepTests() {
  [
    "この前TIF2024の映像見てたんだけど、あのとき最後に歌ってた曲ってなに",
    "この前横浜スタジアムの映像見返してたんだけど2日目のアンコール1曲目ってなんだっけ",
    "QueensのMVの結婚式場に行ってみたいんだけど、場所と行き方教えて",
    "君の第3ボタンのMVを撮った学校に行ってみたい。どこにあるか教えて",
    "ぼくくりのMVってどこで撮ったの 行ってみたい",
    "最新シングルのMVの撮影地は？",
    "いちばん最近公開されたYouTube動画は？",
    "とくべチュ、してってストリーミングで何回くらい再生されてる？",
    "しゅきぴのMVの監督って誰だっけ",
    "しゅきぴのMV",
    "「しゅきぴ」のミュージックビデオある？",
    "げきやく中毒のMV いつ公開",
    "2025年に公開されたMVの中で一番早く出たのは？",
    "MUFGスタジアムの2日間のライブ映像、発売済みかどうかと発売日を知りたい",
  ].forEach((question) => {
    const answer = ask(question);
    assertEqual(/^mv(RecentVideos|RecentMilestones|ViewsAtLeast|ViewsBelowDeclined|WatchSong|SongMilestones)$/.test(answer.intent), false, `qaV463: 「${question}」は今までの答えのまま（${answer.intent}）`);
  });
}

// ---- 9. 行き先の形（v463\mvg11\INTERFACE.md §1-2）と、数を読む準備 ----
function runLinkTests() {
  withStats(() => {
    // 【v468 q15】MV の再生回数 TOP30 の行き先 "gallery:top30"（同じ tab の形に section の印。TOP30 の画面は g15 の係）を足した
    const ok = new Set(["gallery", "gallery:recent", "gallery:milestones", "gallery:all", "gallery:top30", "shows", null, ...QA_GALLERY_VIEW_STEPS.map((step) => `gallery:views-${step}`)]);
    const questions = [...Q1, ...Q2, ...Q3, ...Q5, ...Q6, "とくべチュの再生記念は？", "いちばん再生されてるMVは？", "1000万回いってないMVは？", "とくべチュって何万回再生？", "3億回再生されたMVある？"];
    const bad = questions.flatMap((question) => tabsOf(ask(question)).filter((tab) => !ok.has(tab)).map((tab) => `${question}→${tab}`));
    assertEqual(bad, [], "qaV463: 図鑑・ギャラリーの行き先は INTERFACE.md の tab の形だけ");
    assertEqual(tabsOf(ask("とくべチュって何万回再生？")).includes("memorial"), false, "qaV463: 古い「MVメモリアル」の tab を新しく作らない");
  });
  assertEqual(galleryViewsLink(10_000_000).target.action.tab, "gallery:views-10000000", "qaV463: 節目の数はその絞り込みへ");
  assertEqual(galleryViewsLink(300_000_000).target.action.tab, "gallery:all", "qaV463: 節目に無い数は、別の数の絞り込みを開かない（すべての MV）");
  assertEqual(galleryViewsLink(20_000_000).target.action.tab, "gallery:views-20000000", "qaV463: 2,000万はギャラリーの節目（mvg11 の MV_GALLERY_VIEW_STEPS）");
  assertEqual(galleryViewsLink(50_000_000).target.action.tab, "gallery:all", "qaV463: 5,000万は節目に無い（1本だけになるため）：3,000万の絞り込みで代えずに、すべての MV へ");
  assertEqual(tabsOf(ask("5000万回以上再生されてるMVは？")).includes("gallery:views-30000000"), false, "qaV463: 「5,000万回以上」の答えから、3,000万回以上の絞り込みを開かない");
  assertEqual([...Q1, ...Q2, ...Q3, ...Q5].every(needsGalleryStats), true, "qaV463: 最近公開・何万回以上・MV を見たいは、答える前に数を読む");
  assertEqual(["今日の予定は？", "衣織の誕生日は？", "とくべチュのセンターは？"].some(needsGalleryStats), false, "qaV463: 関係ない質問では数を読まない");
}

// ---- 9b.【v465 gal12】種類を言わない「最近公開された公式動画は？」：音楽の動画を先に・同じ企画は2本まで・トークと音源の本数を添える ----
// 合成の公開日：「それでは聴いてください」（トーク）6本と Topic の音源をいちばん新しくする（前はこれが答えの全部になっていた）
const ALL_KINDS_Q = ["最近公開された公式動画は？", "最近公開された動画は？", "新しい公式動画ある？", "最近アップされた公式の映像は？"];
function makeAllKindsStats() {
  const stats = makeStats();
  listAllOfficialVideos().forEach((video) => {
    if (video.variant === "soredewa" || video.kind === "talk") stats.videos[video.id].publishedOn = "2026-12-23"; // トーク（info12 の種類 talk でも）
    if (officialVideoIsTopicAudio(video)) stats.videos[video.id].publishedOn = "2026-12-22";
  });
  return stats;
}
const TALK_COUNT = listAllOfficialVideos().filter((video) => video.variant === "soredewa" || video.kind === "talk").length;
const TOPIC_COUNT = listAllOfficialVideos().filter(officialVideoIsTopicAudio).length;
function runRecentAllKindsTests() {
  resetOfficialVideoStats();
  setOfficialVideoStats(makeAllKindsStats(), { now: NOW });
  try {
    const byId = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
    ALL_KINDS_Q.forEach((question) => {
      const answer = ask(question);
      assertEqual([answer.intent, answer.status], ["mvRecentVideos", "answer"], `qaV463 v465: 「${question}」→ 最近公開された公式動画`);
      assertEqual(/音楽の公式動画（MV・ライブ・ダンスなど）は\d+本です（公開日の新しい順）/.test(answer.text), true, `qaV463 v465: 「${question}」音楽の動画を先に答える`);
      const rows = answer.details.filter((line) => /公開/.test(line) && /^「.*［/.test(line));
      assertEqual(rows.length > 0 && rows.every((line) => !/［そのほか|［音源/.test(line)), true, `qaV463 v465: 「${question}」紹介する動画にトーク・Topic の音源を入れない（いちばん新しくても）`);
      assertEqual(/それでは聴いてください/.test(answer.text), false, `qaV463 v465: 「${question}」答えの1文目にトークを出さない`);
      assertEqual(answer.details.some((line) => line.includes(`「そのほか」の動画が${TALK_COUNT}本`) && line.includes(`Topic の音源が${TOPIC_COUNT}本`) && line.includes("「すべての種類」")), true, `qaV463 v465: 「${question}」トーク・音源もあると、本数と見る場所を添える`);
      assertEqual(tabsOf(answer)[0], "gallery:recent", `qaV463 v465: 「${question}」ギャラリーへのボタンの行き先は今まで通り（gallery:recent）`);
      const first = byId.get(youtubeIds(answer)[0]);
      assertEqual(Boolean(first) && isMusicOfficialVideo(first), true, `qaV463 v465: 「${question}」YouTube のボタンも音楽の動画`);
      assertEqual(saysZero(all(answer)), false, `qaV463 v465: 「${question}」0回と言わない`);
    });
    // 種類を言う聞き方（MV・ライブ映像）は今まで通り（音楽の動画の決まりを足さない）
    assertEqual(/音楽の公式動画/.test(ask("最近公開されたMVは？").text), false, "qaV463 v465: 「最近公開されたMVは？」は今まで通り（公式 MV だけ）");
    assertEqual(/音楽の公式動画/.test(ask("最近追加されたライブ映像は？").text), false, "qaV463 v465: 「最近追加されたライブ映像は？」は今まで通り");
  } finally {
    resetOfficialVideoStats();
  }
  // 公開日が読めないとき：MV の本編（台帳の日）だけで答え、トークの本数は添えない（日が分からないものを数えない）
  const noStats = ask("最近公開された公式動画は？");
  assertEqual([noStats.status, noStats.details.some((line) => /「そのほか」の動画が/.test(line))], ["answer", false], "qaV463 v465: 公開日が読めないときは、日の分からない種類（トーク・音源）を数えない");
  assertEqual(noStats.details.some((line) => /公式 MV だけを、アプリの MV の台帳の日で答えています/.test(line)), true, "qaV463 v465: 公開日が読めないときは、MV だけ（台帳の日）で答えていると添える（ギャラリーの注記と同じ）");
  const noStatsRows = noStats.details.filter((line) => /^「.*］：/.test(line));
  assertEqual(noStatsRows.length > 0 && noStatsRows.every((line) => /［MV］/.test(line)), true, "qaV463 v465: 公開日が読めないときに紹介するのは MV の本編だけ");
}

// ---- 10. MV ギャラリーのデータの関数（js/mvGalleryModel.js・mvg11）と同じ決まりか（統合後に比べる） ----
async function runGalleryModelAgreementTests() {
  let model = null;
  try {
    model = await import("../js/mvGalleryModel.js");
  } catch {
    model = null;
  }
  if (!model) {
    // このブランチには mvGalleryModel.js が無い（mvg11 の係のファイル）。統合した後に下の比べが動く
    assertEqual(true, true, "qaV463: mvGalleryModel.js が無い（統合前）ため、同じ値かの比べは統合後に行う");
    return;
  }
  assertEqual(model.MV_GALLERY_RECENT_MILESTONE_DAYS, QA_GALLERY_RECENT_MILESTONE_DAYS, "qaV463: 最近の再生記念の日数がギャラリーと同じ");
  // 【v465 gal12】最初の列と質問AI の「最近公開された公式動画は？」は同じ決まり（期間・同じ企画の本数・並び）
  if (model.listRecentMusicStrip) {
    assertEqual([model.MV_GALLERY_RECENT_VIDEO_DAYS, model.MV_GALLERY_RECENT_PER_SERIES], [QA_GALLERY_RECENT_VIDEO_DAYS, QA_GALLERY_RECENT_PER_SERIES], "qaV463 v465: 最近の期間（365日）と同じ企画の本数（2本）がギャラリーの最初の列と同じ");
    resetOfficialVideoStats();
    setOfficialVideoStats(makeAllKindsStats(), { now: NOW });
    try {
      const strip = model.listRecentMusicStrip({ now: NOW, limit: 5 });
      const answer = ask("最近公開された公式動画は？");
      assertEqual(answer.text.includes(`は${strip.inWindow}本です`), true, "qaV463 v465: 質問AI の本数＝ギャラリーの期間内の音楽の動画の数");
      assertEqual(youtubeIds(answer)[0], strip.videos[0].videoId, "qaV463 v465: 質問AI のいちばん上＝ギャラリーの最初の列のいちばん左");
      const rows = answer.details.filter((line) => /^「.*［.*］：\d{4}年/.test(line));
      assertEqual(rows.length, strip.videos.length, "qaV463 v465: 質問AI が紹介する本数（5本）＝ギャラリーの列の先頭5本");
      const series = new Set(strip.videos.map((video) => video.seriesKey));
      assertEqual(series.size <= strip.videos.length && strip.videos.every((video) => officialVideoSeriesKey(listAllOfficialVideos().find((v) => v.id === video.videoId)) === video.seriesKey), true, "qaV463 v465: 同じ企画のまとまりは js/officialVideos.js の1か所で決める");
    } finally {
      resetOfficialVideoStats();
    }
  }
  if (model.MV_GALLERY_VIEW_STEPS) assertEqual([...model.MV_GALLERY_VIEW_STEPS].join(), QA_GALLERY_VIEW_STEPS.join(), "qaV463: 再生回数の絞り込みの節目がギャラリーと同じ（違えば js/qaV463.js の QA_GALLERY_VIEW_STEPS を合わせる）");
  if (model.formatApproxViewCount) [9_999, 55_440_000, 55_449_999, 123_456_789].forEach((count) => assertEqual(model.formatApproxViewCount(count), approxViewCount(count), `qaV463: 「約○万回」の書き方がギャラリーと同じ（${count}）`));
  if (model.parseMvGalleryTab) {
    assertEqual(["gallery:recent", "gallery:milestones", "gallery:all"].map((tab) => model.parseMvGalleryTab(tab).section), ["recent", "milestones", "all"], "qaV463: 質問AI の tab をギャラリーが読める");
    assertEqual(model.parseMvGalleryTab("gallery:views-10000000").minViews, 10_000_000, "qaV463: 1,000万回以上の tab をギャラリーが読める");
  }
  if (model.listRecentMvMilestones) {
    const now = new Date("2026-11-29T03:00:00Z");
    const theirs = model.listRecentMvMilestones({ now }).map((entry) => `${entry.songId}@${entry.announcedOn}`).join();
    const ours = MV_MILESTONES.filter((entry) => entry.announcedOn <= "2026-11-29" && (Date.parse("2026-11-29") - Date.parse(entry.announcedOn)) / 864e5 <= QA_GALLERY_RECENT_MILESTONE_DAYS).sort((a, b) => b.announcedOn.localeCompare(a.announcedOn)).map((entry) => `${entry.songId}@${entry.announcedOn}`).join();
    assertEqual(theirs, ours, "qaV463: 最近の再生記念に入るものがギャラリーと同じ（境目の日も）");
  }
}

export async function runQaV463Tests() {
  runFormatTests();
  runEightQuestionTests();
  runNicknameTests();
  runNoStatsTests();
  runRankingTests();
  runRecentMilestoneTests();
  runNoMvTests();
  runKeepTests();
  runLinkTests();
  runRecentAllKindsTests();
  await runGalleryModelAgreementTests();
  resetOfficialVideoStats();
}
