// 【v471 news】新着聖地のテスト（2026-12-28 新設。本人の依頼 2026-12-28 の 1「新着聖地とSNSの調査」のアプリ側）
// 確かめること：
//   ・最初は 7日、7・30・90日に切り替えられる（画面・質問AI が同じ決まり js/seichiNews.js）
//   ・聖地巡礼の公開日（2026-12-03・v428／v429）からある場所・登場は新着に入らない。整理・移行の版の印で外せる
//   ・4種類の日付を分ける（聖地を登録／登場を追加／投稿・動画の公開／出来事の日）
//   ・今日 2026-12-28 の 7・30・90日の数が、聖地のデータから別に数えた数と同じ
//   ・同じ施設の新しい投稿は、場所を重ねずに登場として足す（候補の知らせ・報告用の文・前の形の候補が読める）
//   ・質問AI の「最近追加された聖地は？」も 7日（画面と同じ数）
import {
  SEICHI_NEWS_DAYS,
  SEICHI_NEWS_DEFAULT_DAYS,
  SEICHI_NEWS_BASELINE,
  SEICHI_NEWS_ARRANGED,
  SEICHI_NEWS_DATE_KINDS,
  seichiNewsDays,
  isSeichiNewsAddition,
  seichiNewsDatesOf,
  seichiNewsOfEntry,
} from "../js/seichiNews.js";
import { newSpotsFeed, filterPlannerEntries, DEFAULT_PLANNER_CONDITIONS, addDaysText, NEW_SPOTS_DATE_LABELS } from "../js/seichiPlannerFacets.js";
import { buildSeichiIndex } from "../js/seichiModel.js";
import { buildSeichiCandidate, sanitizeCandidate, buildCandidateReportText, candidateDuplicateAdvice, findCandidateDuplicates, SEICHI_SAME_FACILITY_RULE } from "../js/seichiCandidate.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { prepareSeichiPlannerForQa, resetSeichiPlannerDataForTest } from "../js/qaSeichiPlanner.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-28";
const versionNumber = (value) => Number(/^v(\d+)$/.exec(String(value ?? ""))?.[1] ?? 0);

function runRuleTests() {
  console.log("--- v471 news：新着の決まり ---");
  assertEqual([SEICHI_NEWS_DAYS, SEICHI_NEWS_DEFAULT_DAYS], [[7, 30, 90], 7], "期間：7・30・90日。最初は 7日");
  assertEqual([seichiNewsDays(30), seichiNewsDays(90), seichiNewsDays(undefined), seichiNewsDays(14), seichiNewsDays("abc")], [30, 90, 7, 7, 7], "期間：決まりの外の値は最初の 7日");
  assertEqual([SEICHI_NEWS_BASELINE.through, SEICHI_NEWS_BASELINE.throughVersion, SEICHI_NEWS_ARRANGED.length], ["2026-12-03", 429, 0], "最初の一式：聖地巡礼の公開日 2026-12-03（v429 まで）。整理の版の印は今は無い");
  assertEqual(Object.values(SEICHI_NEWS_DATE_KINDS).map((kind) => kind.label), ["聖地を登録", "登場を追加", "投稿の公開", "動画の公開", "出来事の日"], "4種類の日付の札（投稿・動画の公開は同じ種類）");
  assertEqual(/訪れた日そのものとは限りません/.test(SEICHI_NEWS_DATE_KINDS.happened.long), true, "出来事の日：撮影・訪問の日そのものとは言わない");

  // 1件ずつの判定
  const judge = (item, options) => isSeichiNewsAddition(item, options);
  assertEqual(
    [
      judge({ spotId: "a", addedOn: "2026-12-03", addedIn: "v428" }),
      judge({ spotId: "a", addedOn: "2026-12-03", addedIn: "v429" }),
      judge({ spotId: "a", addedOn: "2026-12-04", addedIn: "v429" }),
      judge({ spotId: "a", addedOn: "2026-12-04", addedIn: "v436" }),
      judge({ spotId: "a" }),
      judge({ spotId: "a", addedOn: "12/27", addedIn: "v470" }),
      judge(null),
    ],
    [false, false, false, true, false, false, false],
    "判定：公開日・v429 までは新着ではない。日付が無い・形の違う日付は数えない（日付を作らない）",
  );
  const arranged = [{ version: "v480", ids: ["moved-spot"], why: "テスト：別のファイルから移した" }, { version: "v481", why: "テスト：版ごと整理" }];
  assertEqual(
    [
      judge({ spotId: "moved-spot", addedOn: "2027-02-01", addedIn: "v480" }, { arranged }),
      judge({ spotId: "other-spot", addedOn: "2027-02-01", addedIn: "v480" }, { arranged }),
      judge({ appearanceId: "x--y", addedOn: "2027-02-02", addedIn: "v481" }, { arranged }),
    ],
    [false, true, false],
    "整理・移行の版の印：id を書けばその id だけ、書かなければその版の全部を新着から外す",
  );

  // 場所ごとの日付（聖地を登録／登場を追加）
  const newSpot = { spotId: "n", addedOn: "2026-12-27", addedIn: "v470" };
  const oldSpot = { spotId: "o", addedOn: "2026-12-03", addedIn: "v428" };
  const a = (id, addedOn, addedIn, extra = {}) => ({ appearanceId: id, addedOn, addedIn, title: id, ...extra });
  const n1 = seichiNewsDatesOf(newSpot, [a("n--1", "2026-12-27", "v470", { date: "2025-05-01" })]);
  assertEqual([n1.spotOn, n1.appearanceOn, n1.date, n1.what, n1.appearance?.appearanceId], ["2026-12-27", null, "2026-12-27", "spot", "n--1"], "新しい場所：いっしょに入った登場は「聖地を登録」に入れる（登場の追加と数えない）");
  const o1 = seichiNewsDatesOf(oldSpot, [a("o--1", "2026-12-03", "v428"), a("o--2", "2026-12-27", "v470")]);
  assertEqual([o1.spotOn, o1.appearanceOn, o1.what, o1.appearance?.appearanceId], [null, "2026-12-27", "appearance", "o--2"], "前からある場所：新しく足した登場は「登場を追加」（場所そのものは新着ではない）");
  const o2 = seichiNewsDatesOf(oldSpot, [a("o--1", "2026-12-03", "v428"), a("o--3", "2026-12-03", "v429")]);
  assertEqual([o2.date, o2.what], [null, null], "公開日からある場所と登場だけ：新着ではない");
  const n2 = seichiNewsDatesOf({ spotId: "m", addedOn: "2026-12-23", addedIn: "v461" }, [a("m--1", "2026-12-23", "v461"), a("m--2", "2026-12-27", "v470")]);
  assertEqual([n2.spotOn, n2.appearanceOn, n2.date, n2.what], ["2026-12-23", "2026-12-27", "2026-12-27", "appearance"], "新しい場所に、あとから登場を足した：2つの日付を両方持つ（新しい方は登場の追加）");
}

// 聖地のデータから、画面の計算とは別に数える（今日を含む days 日。公開日・v429 までは除く）
function expectedCounts(days) {
  const since = addDaysText(TODAY, -days);
  const inWindow = (item) => typeof item.addedOn === "string" && item.addedOn > since && item.addedOn <= TODAY && item.addedOn > "2026-12-03" && versionNumber(item.addedIn) > 429;
  const newSpots = new Map(SEICHI_SPOTS.filter((spot) => spot.addedOn > "2026-12-03" && versionNumber(spot.addedIn) > 429).map((spot) => [spot.spotId, spot]));
  const spotIds = new Set();
  SEICHI_SPOTS.forEach((spot) => {
    if (inWindow(spot)) spotIds.add(spot.spotId);
  });
  SEICHI_APPEARANCES.forEach((item) => {
    if (!inWindow(item)) return;
    const spot = newSpots.get(item.spotId);
    // 新しい場所といっしょに入った登場は、場所の登録の日で数える（場所の日が期間の外なら数えない）
    if (spot && spot.addedIn === item.addedIn) return;
    spotIds.add(item.spotId);
  });
  return spotIds;
}

function runDataTests(index) {
  console.log("--- v471 news：今のデータの新着（今日 2026-12-28） ---");
  // 最初の一式の根拠がデータと合っている（addedIn が v429 まで ⇔ addedOn が 2026-12-03 まで）
  const all = [...SEICHI_SPOTS, ...SEICHI_APPEARANCES];
  assertEqual(all.filter((item) => (versionNumber(item.addedIn) <= 429) !== (item.addedOn <= "2026-12-03")).length, 0, "データ：v429 までの版で入ったもの＝2026-12-03 までに入ったもの（どちらで決めても同じ）");
  const launch = SEICHI_SPOTS.filter((spot) => spot.addedOn <= "2026-12-03");
  assertEqual([launch.length > 200, launch.every((spot) => ["v428", "v429"].includes(spot.addedIn))], [true, true], "データ：公開日の一式（v428・v429）が 200か所より多くある");

  const feeds = Object.fromEntries([7, 30, 90].map((days) => [days, newSpotsFeed(index, { today: TODAY, basis: "added", days })]));
  [7, 30, 90].forEach((days) => {
    const expected = expectedCounts(days);
    const ids = new Set(feeds[days].map((item) => item.entry.id));
    assertEqual([ids.size, [...expected].filter((id) => !ids.has(id)), [...ids].filter((id) => !expected.has(id))], [expected.size, [], []], `${days}日以内：画面の計算の数（${ids.size}か所）が、データから別に数えた数と同じ`);
    assertEqual(feeds[days].every((item) => item.date > addDaysText(TODAY, -days) && item.date <= TODAY && item.date > "2026-12-03"), true, `${days}日以内：どれも期間の中で、公開日より後`);
    assertEqual(feeds[days].filter((item) => item.what === "spot" && item.entry.spot.addedOn <= "2026-12-03").length, 0, `${days}日以内：公開日からある場所を「聖地を登録」に入れない`);
    assertEqual(feeds[days].filter((item) => item.what === "appearance").every((item) => item.appearance && item.appearance.addedOn === item.date && item.appearance.spotId === item.entry.id), true, `${days}日以内：「登場を追加」は、その日に足した登場が分かる`);
  });
  assertEqual([feeds[7].length > 0, feeds[7].length < feeds[30].length, feeds[30].length < index.entries.length, feeds[90].length < index.entries.length], [true, true, true, true], "30日・90日でも全部の聖地にはならない（前は 30日で全 594か所だった）");
  assertEqual(newSpotsFeed(index, { today: TODAY, basis: "added" }).length, feeds[7].length, "期間を渡さないときは 7日");
  assertEqual([...new Set(feeds[30].map((item) => item.dateLabel))].sort(), ["登場を追加", "聖地を登録"], "札：「聖地を登録」と「登場を追加」を分ける");
  assertEqual([NEW_SPOTS_DATE_LABELS.spot, NEW_SPOTS_DATE_LABELS.appearance, NEW_SPOTS_DATE_LABELS.post, NEW_SPOTS_DATE_LABELS.video], ["聖地を登録", "登場を追加", "投稿の公開", "動画の公開"], "札の名前は決まりと同じ");
  // 投稿の公開の日は、公開日の決まりに関係なく本当の公開日で（古い投稿も長い期間なら出る）
  const posted = newSpotsFeed(index, { today: TODAY, basis: "posted", days: 3650 });
  assertEqual([posted.length > 0, posted.some((item) => item.entry.spot.addedOn <= "2026-12-03"), posted.every((item) => item.appearance && ["post", "video"].includes(item.what))], [true, true, true], "投稿の公開：公開日からある場所の投稿も、投稿の日で出る（登録の日とは別の日付）");
  // 例：前からある場所に 12/27 に登場を足した（Kアリーナ横浜。場所は公開日から）
  const kArena = feeds[7].find((item) => item.entry.id === "k-arena-yokohama");
  if (index.byId.get("k-arena-yokohama")?.spot.addedOn === "2026-12-03") assertEqual([kArena?.what, kArena?.date], ["appearance", "2026-12-27"], "例：Kアリーナ横浜は「登場を追加 12/27」（場所は公開日からある）");
  // 巡礼プランナーの［最近追加］の絞り込みも同じ決まり
  const recent30 = filterPlannerEntries(index, { ...DEFAULT_PLANNER_CONDITIONS, confirmedOnly: false, recentDays: 30 }, { today: TODAY });
  const feedIds30 = new Set(feeds[30].map((item) => item.entry.id));
  // 【v473 data 係】このテストの今日（12/28）より後に足した場所（v473 の 2027-01-01）は、新着の側では期間の外なので比べない
  //   （プランナーの絞り込みは「期間の始まりより後」だけを見る。本当の今日では足した日より前になることは無い）
  const upToToday30 = recent30.entries.filter((row) => (row.entry.latestAddedOn ?? "") <= TODAY);
  assertEqual([upToToday30.length > 0, upToToday30.every((row) => feedIds30.has(row.entry.id))], [true, true], "プランナーの［最近追加 30日］：新着と同じ決まり（公開日からある場所は入らない）");
  // 索引の1件から（覚えておいた値が同じ）
  const entry = index.entries[0];
  assertEqual(seichiNewsOfEntry(entry), seichiNewsOfEntry(entry), "索引の1件：同じ値を返す");

  // 新しく足した場所（data 係が addedOn・addedIn を書いた場合）は、その日に「聖地を登録」で出る
  const center = index.byId.get("tokyo-dome")?.spot ?? SEICHI_SPOTS[0];
  const added = { ...center, spotId: "v471-test-new-spot", name: "テストの新しい場所", addedOn: TODAY, addedIn: "v471" };
  const addedAppearance = { ...SEICHI_APPEARANCES.find((item) => item.spotId === "k-arena-yokohama"), appearanceId: "k-arena-yokohama--v471-test", addedOn: TODAY, addedIn: "v471", title: "テストの新しい登場" };
  const index2 = buildSeichiIndex({ spots: [...SEICHI_SPOTS, added], appearances: [...SEICHI_APPEARANCES, addedAppearance], today: TODAY });
  const feed2 = newSpotsFeed(index2, { today: TODAY, basis: "added", days: 7 });
  const row = (id) => feed2.find((item) => item.entry.id === id);
  assertEqual([row(added.spotId)?.what, row(added.spotId)?.date, row("k-arena-yokohama")?.what, row("k-arena-yokohama")?.date, row("k-arena-yokohama")?.appearance?.appearanceId], ["spot", TODAY, "appearance", TODAY, "k-arena-yokohama--v471-test"], "新しい場所は「聖地を登録」、前からある場所の新しい登場は「登場を追加」で今日の日付");
}

function runCandidateTests(index) {
  console.log("--- v471 news：同じ施設の新しい投稿（候補） ---");
  assertEqual(/新しい場所にはせず、今の場所に新しい登場として足します/.test(SEICHI_SAME_FACILITY_RULE), true, "決まりの文：同じ施設は登場として足す");
  const spot = index.byId.get("suntory-hall")?.spot ?? index.entries[0].spot;
  const byName = findCandidateDuplicates({ sourceUrl: "https://x.com/example/status/1234567890", placeName: spot.name }, index.entries);
  assertEqual([byName[0]?.spotId, candidateDuplicateAdvice(byName)?.action, /登場として足します/.test(candidateDuplicateAdvice(byName)?.text ?? "")], [spot.spotId, "appearance", true], "同じ名前の場所：新しい投稿なら「登場として足す」と知らせる");
  const postUrl = SEICHI_APPEARANCES.find((item) => item.post?.url)?.post.url;
  const byUrl = findCandidateDuplicates({ sourceUrl: postUrl, placeName: "まったく別の名前のテスト" }, index.entries);
  assertEqual([byUrl[0]?.reason, candidateDuplicateAdvice(byUrl)?.action], ["url", "already"], "同じ投稿の URL：「もう載っています」と知らせる");
  assertEqual(candidateDuplicateAdvice([]), null, "重なりが無いときは知らせない");
  const built = buildSeichiCandidate({ sourceUrl: "https://www.instagram.com/p/TEST123/", placeName: spot.name, sameSpotIds: [spot.spotId, spot.spotId, "Bad Id!", "a", "x-1", "y-2", "z-3"] }, { now: Date.UTC(2026, 11, 28), random: () => 0.5 });
  assertEqual(built.candidate.sameSpotIds, [spot.spotId, "x-1", "y-2"], "候補：もう載っているかもしれない場所は、正しい形の id を3つまで（重ねない）");
  const text = buildCandidateReportText(built.candidate, { spotNames: { [spot.spotId]: spot.name } });
  assertEqual([text.includes(`もう載っているかもしれない場所：${spot.name}`), text.includes("登場として足す")], [true, true], "報告用の文：もう載っているかもしれない場所と、登場として足すこと");
  const old = { candidateId: "c-20261201-abcd", createdAt: "2026-12-01", sourceUrl: "https://x.com/a/status/1", placeName: "前の形の候補", prefecture: null, address: null, kind: null, memberIds: [], memo: "", status: "unverified" };
  const cleaned = sanitizeCandidate(old);
  assertEqual([cleaned?.placeName, "sameSpotIds" in (cleaned ?? {})], ["前の形の候補", false], "前の形の候補（sameSpotIds の無いもの）も、そのまま読める（欄を作らない）");
  assertEqual(sanitizeCandidate({ ...old, sameSpotIds: ["ok-id", 3, "<script>"] }).sameSpotIds, ["ok-id"], "読み込み：変な値は捨てる");
  const plain = buildSeichiCandidate({ sourceUrl: "https://x.com/a/status/2", placeName: "重ならない場所" });
  assertEqual("sameSpotIds" in plain.candidate, false, "重なりが無い候補は、今までの形のまま");
}

async function runQaTests(index) {
  console.log("--- v471 news：質問AI も 7日 ---");
  const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation(), random: () => 0.5 });
  try {
    const feed7 = newSpotsFeed(index, { today: TODAY, basis: "added", days: 7 });
    for (const question of ["最近追加された聖地は？", "新しく追加された聖地教えて", "最近の新着聖地は？"]) {
      await prepareSeichiPlannerForQa(question, { today: TODAY });
      const answer = ask(question);
      const spots = feed7.filter((item) => item.what === "spot").length;
      assertEqual(
        [answer.intent, answer.text.includes("最近7日（12月22日〜12月28日）"), answer.text.includes(`${feed7.length}か所`), answer.text.includes(`新しい聖地 ${spots}か所`), answer.text.includes(`登場を追加 ${feed7.length - spots}か所`), (answer.actions ?? []).map((action) => action.params?.feedDays)],
        ["seichiPlannerFeed", true, true, true, true, [7]],
        `質問AI「${question}」：7日（画面と同じ数）・新しい聖地と登場の追加を分ける・新着聖地（7日）を開くボタン`,
      );
      assertEqual([(answer.notes ?? []).some((note) => /公開日（12月3日）からある場所は入れていません/.test(note)), (answer.notes ?? []).some((note) => /訪問の日ではありません/.test(note))], [true, true], `質問AI「${question}」：公開日からの場所を入れないこと・登録の日を訪問の日と言わないこと`);
    }
    await prepareSeichiPlannerForQa("最近30日に追加された聖地は？", { today: TODAY });
    const longer = ask("最近30日に追加された聖地は？");
    assertEqual([longer.intent, longer.text.includes(`${newSpotsFeed(index, { today: TODAY, basis: "added", days: 30 }).length}か所`), longer.actions?.[0]?.params?.feedDays], ["seichiPlannerFeed", true, 30], "質問AI「最近30日」：30日の数");
    await prepareSeichiPlannerForQa("聖地を登録するには？", { today: TODAY });
    assertEqual(ask("聖地を登録するには？").intent === "seichiPlannerFeed", false, "使い方の質問（聖地を登録するには？）は、新着の答えにしない");
  } finally {
    resetSeichiPlannerDataForTest();
  }
}

async function runWiringTests() {
  console.log("--- v471 news：配線 ---");
  if (typeof fetch !== "function" || typeof location === "undefined") return;
  const sw = await (await fetch("./sw.js")).text();
  const page = await (await fetch("./tests.html")).text();
  assertEqual([sw.includes('"./js/seichiNews.js"'), page.includes("./tests/seichiNewsV471.test.js")], [true, true], "sw.js に js/seichiNews.js、tests.html にこのテスト");
  const screen = await (await fetch("./js/seichiPlannerScreen.js")).text();
  assertEqual([/days: SEICHI_NEWS_DEFAULT_DAYS/.test(screen), /days: 30\b/.test(screen)], [true, false], "新着聖地の画面：最初の期間は 7日（30日の決め打ちが残っていない）");
}

export async function runSeichiNewsV471Tests() {
  console.log("=== v471 news：新着聖地（7日・最初の一式・4種類の日付・同じ施設） ===");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS, today: TODAY });
  runRuleTests();
  runDataTests(index);
  runCandidateTests(index);
  await runQaTests(index);
  await runWiringTests();
}
