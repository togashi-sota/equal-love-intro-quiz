// 【2026-12-15 v450 polish2】初見の人の目線の直し（ideas 係の案 2・3・5、#5・#8）のテスト。
//   - 案2：データ画面の行き先の欄の頭が、上に貼り付いた帯に隠れない（scroll-margin-top）
//   - 案3：音源の要るモードの準備画面で、音源が0曲なら開始前に案内と［データを入れる画面へ］を出す
//   - 案5：結果画面のボタンを、1問ごとの内訳より上に置く
//   - #5：質問AI「一番最近のライブのセトリは？」「前回のライブのセトリは？」は、どの公演かを決めて答える
//   - #8：ライブ一覧の見出し（「過去のライブ」の下に開催予定が並んでいた）と、質問AIの案内の名前をそろえる
// （案4 言い直しの読み方は tests/qaR26.test.js。案1 初回登録の画面は本人の判断待ちで、v448 の動きのまま）
import { syncSetupDataPrompt } from "../js/dataImportPrompt.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { LIVE_SHOWS, readLatestLiveSetlist, describeMissingSetlist, isShowStarted } from "../js/qaLiveShows.js";
import { initLiveHubScreen, openLiveHubScreen } from "../js/liveHubScreen.js";
import { LIVE_EVENTS, LIVE_STATUS } from "../js/data/liveHistory.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// 結果画面（#result-screen）の HTML だけを取り出す
function sectionHtml(html, id) {
  const start = html.indexOf(`<section id="${id}"`);
  const end = html.indexOf("</section>", start);
  return start >= 0 && end > start ? html.slice(start, end) : "";
}

async function runSetupPromptTests() {
  console.log("--- v450 polish2：準備画面の「音源が入っていません」の案内 ---");
  const host = document.createElement("div");
  const anchor = document.createElement("fieldset");
  host.append(anchor);
  document.body.append(host);
  const text = "この端末には、まだ音源が入っていません（このゲームには音源が要ります）。";
  try {
    const shown = await syncSetupDataPrompt({ anchor, id: "polish2-test-prompt", text, getIds: async () => [] });
    await syncSetupDataPrompt({ anchor, id: "polish2-test-prompt", text, getIds: async () => [] });
    const boxes = host.querySelectorAll(".data-import-prompt");
    assertEqual([shown, boxes.length, boxes[0]?.nextElementSibling === anchor], [true, 1, true], "0曲なら設定の欄の上に案内を1つだけ出す（2回開いても重ならない）");
    assertEqual([boxes[0]?.querySelector(".data-import-prompt-text")?.textContent, boxes[0]?.querySelector("button")?.textContent], [text, "データを入れる画面へ"], "案内の文と［データを入れる画面へ］（歌詞クイズと同じ部品）");
    const failed = await syncSetupDataPrompt({ anchor, id: "polish2-test-prompt", text, getIds: async () => { throw new Error("db"); } });
    assertEqual([failed, host.querySelectorAll(".data-import-prompt").length], [false, 1], "調べられなかったときは何も変えない");
    const hidden = await syncSetupDataPrompt({ anchor, id: "polish2-test-prompt", text, getIds: async () => ["love"] });
    assertEqual([hidden, host.querySelectorAll(".data-import-prompt").length], [false, 0], "1曲以上あれば案内を消す");
  } finally {
    host.remove();
  }
  // main.js の対象の画面（音源の要る4つ＋歌詞クイズ）と、その画面に案内を置く設定の欄があること
  const [mainSource, html] = await Promise.all([fetchText("./js/main.js"), fetchText("./index.html")]);
  const table = mainSource.slice(mainSource.indexOf("const SETUP_DATA_PROMPTS = {"), mainSource.indexOf("};", mainSource.indexOf("const SETUP_DATA_PROMPTS = {")));
  const targets = [
    ["randomPlaybackSetup", "random-playback-setup-screen", "getImportedSongIds"],
    ["outroQuizSetup", "outro-quiz-setup-screen", "getImportedSongIds"],
    ["instantChallengeSetup", "instant-challenge-setup-screen", "getImportedSongIds"],
    ["timeAttackSetup", "time-attack-setup-screen", "getImportedSongIds"],
    ["lyricsQuizSetup", "lyrics-quiz-setup-screen", "getImportedLyricsSongIds"],
  ];
  assertEqual(
    targets.map(([screen, screenId, getter]) => new RegExp(`${screen}: \\{ screenId: "${screenId}", id: "[a-z-]+", getIds: ${getter}`).test(table) && sectionHtml(html, screenId).includes("<fieldset")),
    targets.map(() => true),
    "ランダム再生・アウトロ・一瞬チャレンジ・タイムアタック（音源）と歌詞クイズ（歌詞）の準備画面に、案内を置く欄がある"
  );
  assertEqual(/partyBattleSetup|battleSetup/.test(table), false, "パーティー対戦・対戦の準備画面は対象外（開始前チェックで確かめる）");
}

async function runLayoutTests() {
  console.log("--- v450 polish2：データ画面の帯・結果画面のボタンの位置 ---");
  const [html, css] = await Promise.all([fetchText("./index.html"), fetchText("./css/style.css")]);
  const result = sectionHtml(html, "result-screen");
  assertEqual(/<ul id="answer-log-list" aria-label="1問ごとの結果">/.test(result), true, "結果画面：内訳のリストに読み上げ用の名前（ボタンの後ろで、何のリストか分かるように）");
  assertEqual(
    [result.indexOf('id="result-actions"') > 0, result.indexOf('id="answer-log-list"') > result.indexOf('id="back-to-title-link-from-special"')],
    [true, true],
    "結果画面：1問ごとの内訳は、ボタン（もう一度挑戦する・タイトルに戻る・控えめな戻る）より下"
  );
  const rule = /#device-transfer-section,\s*#backup-hub,[\s\S]*?#unified-pack-import-section,\s*#data-status-section,\s*#data-pack-import-section\s*\{\s*scroll-margin-top: calc\(72px/.test(css);
  assertEqual(rule, true, "データ画面：読み込み・データの状態・追加データパックの欄にも、上の帯のぶんの scroll-margin-top");
}

function runLatestLiveTests() {
  console.log("--- v450 polish2：質問AI「一番最近のライブのセトリ」 ---");
  const today = "2026-12-14";
  // 開催済みは日付で決める（初日が今日より前）。データの status は見ない
  const latestByDate = (day) => LIVE_SHOWS.filter((show) => show.startDate < day).at(-1);
  const expected = latestByDate(today);
  const read = readLatestLiveSetlist("一番最近のライブのセトリは？", today);
  assertEqual([read?.show.key, read?.text.includes("一番最近") ?? null], [expected.key, false], "「一番最近のライブ」は開催済みでいちばん新しいライブ（名前に置きかえて読む）");
  assertEqual(readLatestLiveSetlist("前回のライブのセトリは？", today)?.show.key, expected.key, "「前回のライブ」も同じ");
  assertEqual(
    ["前回のライブは？", "2025年の最近のライブのセトリ", "前回の横浜スタジアムのライブのセトリ"].map((question) => readLatestLiveSetlist(question, today)),
    [null, null, null],
    "曲順を聞いていない・年がある・ライブの名前があるときは使わない（今までの答え方）"
  );

  // 日付を変えて：status が「発表済み」のまま日程が過ぎた公演（ドーム）も選ぶ・開催の当日はまだ選ばない
  const later = "2027-03-01";
  const laterShow = readLatestLiveSetlist("前回のライブのセトリは？", later)?.show;
  assertEqual([laterShow?.key, laterShow?.startDate < later], [latestByDate(later).key, true], "日付を変えて（2027-03-01）：日程が過ぎた公演を、データの status に関係なく開催済みとして選ぶ");
  const sameDay = expected.startDate;
  assertEqual([readLatestLiveSetlist("前回のライブのセトリは？", sameDay)?.show.key === expected.key, isShowStarted(expected, sameDay), isShowStarted(expected, today)], [false, false, true], "開催の当日はまだ開催済みにしない（次の日から）");
  const dome = LIVE_SHOWS.find((show) => /TOKYO DOME/.test(show.title));
  if (dome) {
    const after = describeMissingSetlist(dome, { perfs: [], day: null }, "2099-01-01");
    const before = describeMissingSetlist(dome, { perfs: [], day: null }, dome.startDate);
    assertEqual([after.reason, /まだ開催されていない/.test(after.text), before.reason], ["noData", false, "notYet"], "曲順が無い理由も日付で決める（日程が過ぎたら「まだ開催されていない」と言わない・当日は開催前）");
  }
  const ask = (question, day) => answerQuestion(question, { today: day, conversation: createQaConversation() });
  const latest = ask("一番最近のライブのセトリは？", today);
  assertEqual(
    [latest.status, latest.intent, latest.text.includes(expected.title.replace(/[（(].*$/, "").trim().slice(0, 8)), (latest.contextNote ?? "").includes(expected.title)],
    ["answer", "setlist", true, true],
    "一番最近のライブのセトリ：どの公演かを書いて、曲順で答える"
  );
  assertEqual(
    [(latest.contextNote ?? "").length <= 80 + expected.title.length, /単独のライブ/.test(latest.contextNote ?? ""), expected.type === "festival" ? latest.details.some((line) => /単独のライブでいちばん新しい/.test(line)) : true],
    [true, false, true],
    "注記は短く、単独ライブの名前は details に回す"
  );
  const previous = ask("前回のライブのセトリは？", today);
  assertEqual([previous.status, previous.intent], ["answer", "setlist"], "「前回のライブのセトリは？」は予定ではなくセトリの質問として答える");
  assertEqual(ask("前回のライブは？", today).intent, "calendar", "セトリを聞いていない「前回のライブは？」は今までどおり予定の答え");
  // 何日もあるライブがいちばん新しいとき（9周年の2日間の直後）は、今までどおりどの日かを聞き返す
  const twoDays = ask("一番最近のライブのセトリは？", "2026-10-20");
  assertEqual([twoDays.status, twoDays.intent], ["candidates", "setlistDayClarify"], "2日間のライブは、どの日かを聞き返す（1日目を黙って答えない）");
}

async function runLiveListHeadingTests() {
  console.log("--- v450 polish2：ライブ一覧の見出し ---");
  const container = document.createElement("div");
  initLiveHubScreen({ container }, { onOpenSong: () => {}, onOpenAction: () => {}, onRevealTarget: () => {} });
  openLiveHubScreen({ view: "history" });
  const view = container.querySelector('[data-view="history"]');
  const headings = [...view.querySelectorAll(".live-hub-group-heading")].map((node) => node.textContent);
  const hasAnnounced = LIVE_EVENTS.some((event) => event.status === LIVE_STATUS.ANNOUNCED);
  assertEqual(view.querySelector(".live-hub-view-title")?.textContent, "ライブ一覧", "見出しは「ライブ一覧」（開催予定も並ぶので「過去のライブ」にしない）");
  assertEqual(
    [headings.includes("開催予定"), hasAnnounced ? headings[0] === "これからのライブ" : true],
    [false, true],
    "開催予定の欄の見出しは「これからのライブ」（質問AIの案内と同じ名前）・いちばん上"
  );
  const dome = answerQuestion("東京ドームのライブの記録を見たい", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual([dome.intent, /「ライブ一覧」の「これからのライブ」の欄/.test(dome.text)], ["appNavigation", true], "質問AIの案内：開催予定のライブは「ライブ一覧」の「これからのライブ」の欄");
  const held = answerQuestion("Kアリーナのライブの記録を開いて", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual([held.intent, /「ライブ一覧」の「20\d\d年」の欄/.test(held.text)], ["appNavigation", true], "質問AIの案内：開催済みのライブは、その年の欄");
}

export async function runPolish2V450Tests() {
  console.log("\n=== v450 polish2 ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  await runSetupPromptTests();
  await runLayoutTests();
  runLatestLiveTests();
  await runLiveListHeadingTests();
}
