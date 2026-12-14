// 【v450 decide 新設】本人の指示 6「v448 の判断待ちへの回答」を実装した所のテスト（2026-12-15）。
//   1 音源の無い端末で［▶］：「この端末に音源がありません」＋［データを追加・更新へ］（毎回の確認画面は出さない）
//   2 「全員」の曲：公式の「全員センター」とは書かない・数え方と根拠を出す・質問AIもそろえる
//   3 参加ユニット曲数にソロ曲を入れない（ソロ曲は別の欄）
//   5 フレンドの待ち時間：通信状況で決める・先に「時間がかかっています」
//   6 写真・動画の再生ボタンの言葉（すべて再生／選んだ分を再生）と、絞り込み時に2つ並ばないこと
//   7 ソロ公演のセトリ：確かめたデータがある日だけ。無ければ作らない
//   8 1枚表：［推定］が W センターの右の人の名前に重ならない（帯の幅を札の分だけ空ける）
//   9 モード名の統一（ホームの名前にそろえる。前の名前は検索の別名と履歴の読み替えに残す）
// Firebase には繋がない（どれも DOM に依存しない関数か、ファイルの文字を読むだけ）。
import { buildNoAudioNotice, NO_AUDIO_NOTICE_TEXT, mentionsDataImport, DATA_IMPORT_EVENT } from "../js/dataImportPrompt.js";
import {
  CENTER_ALL_SHORT_LABEL,
  CENTER_ALL_RULE_TEXT,
  centerAllBasisNote,
  formatCenterLine,
  describeCenterState,
  classifyCenter,
} from "../js/centerChart.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { getMemberUnitSongs, getMemberSoloSongs } from "../js/memberUtils.js";
import {
  NETWORK_TIMING_PRESETS,
  pickNetworkTiming,
  describeNetworkLoadSlow,
  loadWithDeadline,
  createListLoadController,
  NETWORK_LOAD_STATUS,
  NETWORK_LOAD_DEADLINE_MS,
  scheduleSlowNotice,
} from "../js/networkLoadState.js";
import { soloSetlistFor } from "../js/photoMemories.js";
import { MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { SPECIAL_MODES, GAME_HUB_GROUPS } from "../js/specialModesScreen.js";
import { displayHistoryModeLabel, HISTORY_MODE_DISPLAY } from "../js/playHistory.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { GUIDE_SECTIONS } from "../js/data/guideContent.js";
import { QA_APP_GUIDE } from "../js/data/qaAppGuide.js";
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-15";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const nameOf = (id) => MEMBERS.find((member) => member.id === id)?.name ?? "";

async function source(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

// HTML のコメントを除いた、画面に出る文字の部分
const withoutHtmlComments = (html) => html.replace(/<!--[\s\S]*?-->/g, "");

function runNoAudioTests() {
  console.log("--- v450 decide 1：音源の無い端末で［▶］ ---");
  const notice = buildNoAudioNotice({ className: "track-meta-line track-no-audio-note" });
  const button = notice.querySelector("button");
  assertEqual(
    [notice.getAttribute("role"), notice.textContent.startsWith(NO_AUDIO_NOTICE_TEXT), notice.classList.contains("track-no-audio-note"), Boolean(button), button?.classList.contains("no-audio-notice-button")],
    ["status", true, true, true, true],
    "1-1: 案内は role=status で「この端末に音源がありません。」と［データを追加・更新へ］のボタン",
  );
  assertEqual(mentionsDataImport(button?.textContent), true, "1-2: ボタンの名前に「データを追加・更新」（ホームのボタンと同じ名前）");
  let opened = 0;
  const listener = () => (opened += 1);
  window.addEventListener(DATA_IMPORT_EVENT, listener);
  button?.click();
  window.removeEventListener(DATA_IMPORT_EVENT, listener);
  assertEqual(opened, 1, "1-3: ボタンを押すと［データを追加・更新］の画面を開く知らせ（app-open-data-import）を1回出す");
}

async function runNoAudioSourceTests() {
  const songlist = await source("js/songlist.js");
  const custom = await source("js/customQuizScreen.js");
  const blobBranch = songlist.slice(songlist.indexOf("if (!blob) {"), songlist.indexOf("if (!blob) {") + 400);
  assertEqual(
    [blobBranch.includes("setNoAudioNoteVisible(rowElement, true)") || blobBranch.includes("setNoAudioNoteVisible(row, true)"), /confirm\(|showModal\(/.test(blobBranch)],
    [true, false],
    "1-4: 楽曲一覧（お気に入り・プレイリストも同じ行）：音源が無いときは行に案内を出す。毎回の確認画面は出さない",
  );
  assertEqual(
    [custom.includes("playAudioPreviewWithReason"), custom.includes('reason === "no-audio"')],
    [true, true],
    "1-5: 問題をつくるの試聴も、音源が無いとき（no-audio）だけ同じ案内を出す",
  );
  const preview = await source("js/audioPreview.js");
  assertEqual(/catch \(error\) \{[\s\S]{0,200}reason: "read-failed"/.test(preview), true, "1-6（レビュー L3）：保存場所の読み取りの失敗は no-audio にしない（楽曲一覧と同じく「音源がありません」を出さない）");
}

function runCenterAllTests() {
  console.log("--- v450 decide 2：「全員」の曲 ---");
  const allSongs = SONGS.filter((song) => song.centerType === "all");
  assertEqual(allSongs.map((song) => song.id).sort(), ["866", "doko-ga-suki-ka-itte", "koi-hajimemashita", "yume-no-tsuzuki"].sort(), "2-1: 「全員」の曲は4曲（人が数えた数）");
  assertEqual(formatCenterLine([], "all"), "センター：全員（固定センターなし）", "2-2: 曲の行は「全員（固定センターなし）」。「全員センター」とは書かない");
  // 【v451 report・本人の指示 §11】報道で確かめた曲（恋、はじめました。）だけ「固定センターなし」。アプリの分類だけの曲は「全員（アプリの分類）」
  assertEqual(
    [describeCenterState(classifyCenter(SONGS.find((song) => song.id === "koi-hajimemashita"))), describeCenterState(classifyCenter(SONGS.find((song) => song.id === "866")))],
    [CENTER_ALL_SHORT_LABEL, "全員（アプリの分類）"],
    "2-3: 見出しは、確かめた曲だけ「固定センターなし」（v451：根拠の無い曲は言い切らない）",
  );
  assertEqual([CENTER_ALL_RULE_TEXT.includes("公式の「全員センター」の発表ではありません"), CENTER_ALL_RULE_TEXT.includes("どのメンバーのセンター曲にも数えません")], [true, true], "2-4: 数え方の説明（アプリの分類であること・センター曲に数えないこと）");
  const koi = SONGS.find((song) => song.id === "koi-hajimemashita");
  const yume = SONGS.find((song) => song.id === "yume-no-tsuzuki");
  assertEqual(
    [centerAllBasisNote(koi).includes("確かめられた"), centerAllBasisNote(yume).includes("このアプリの数え方"), centerAllBasisNote(SONGS.find((song) => song.centerType === "single"))],
    [true, true, null],
    "2-5: 根拠：報道で確かめられた曲と、アプリの数え方だけの曲を分けて書く（ほかの曲は null）",
  );
  const listAnswer = ask("全員センターの曲は？");
  assertEqual([listAnswer.intent, listAnswer.text.includes("4曲"), listAnswer.text.includes("公式に「全員センター」と発表された曲は登録されていません")], ["noFixedCenterSongs", true, true], "2-6: 質問AI「全員センターの曲は？」→ 決まったセンターがいない4曲と、公式発表ではないこと");
  const one = ask("866のセンターは？");
  // 【v451 report】866 は「決まったセンターがいない」とも言い切らない（センターの公式発表が見つからず、アプリの分類で「全員」）
  assertEqual([one.intent, one.text.includes("センターの公式発表が見つかっていない曲"), /全員センター(です|の曲です)/.test(one.text)], ["centerOfSong", true, false], "2-7: 質問AI「866のセンターは？」→「全員センターです」と言い切らない");
}

function runUnitSoloTests() {
  console.log("--- v450 decide 3：参加ユニット曲数にソロ曲を入れない ---");
  const unit = getMemberUnitSongs(SONGS, MEMBERS, "noguchi-iori");
  const solo = getMemberSoloSongs(SONGS, MEMBERS, "noguchi-iori");
  assertEqual([unit.length, solo.length, unit.every((song) => (song.members ?? []).length >= 2), solo.every((song) => (song.members ?? []).length === 1)], [7, 1, true, true], "3-1: 野口衣織：ユニット曲7曲（2人以上）とソロ曲1曲を分ける（前は8曲）");
  const answer = ask("野口衣織のユニット曲は？");
  assertEqual([answer.intent, answer.text.includes("7曲"), answer.text.includes("ユニット曲に数えていません")], ["unitSongs", true, true], "3-2: 質問AIも7曲。ソロ曲は数えていないと書く");
  const count = ask("ユニット曲は何曲？");
  assertEqual([count.text.includes("12曲"), count.text.includes("ソロ曲が9曲")], [true, true], "3-3: 質問AI「ユニット曲は何曲？」→ 12曲（ソロ曲9曲は別に）");
}

async function runNetworkTimingTests() {
  console.log("--- v450 decide 5：フレンドの待ち時間 ---");
  assertEqual(
    [
      pickNetworkTiming({}).label,
      pickNetworkTiming({ connection: { effectiveType: "4g" } }).label,
      pickNetworkTiming({ connection: { effectiveType: "3g" } }).label,
      pickNetworkTiming({ connection: { effectiveType: "4g", saveData: true } }).label,
      pickNetworkTiming({ connection: { effectiveType: "4g", rtt: 700 } }).label,
      pickNetworkTiming({ connection: { effectiveType: "2g" } }).label,
      pickNetworkTiming({ connection: { effectiveType: "slow-2g" } }).label,
    ],
    ["default", "4g", "3g", "3g", "3g", "2g", "2g"],
    "5-1: navigator.connection が無ければ控えめな既定値。4G・3G（節約モード・遅い往復も）・2G で決める",
  );
  assertEqual(Object.values(NETWORK_TIMING_PRESETS).every((preset) => preset.slowNoticeMs < preset.deadlineMs && preset.slowNoticeMs <= 8000), true, "5-2: どの回線でも「時間がかかっています」は打ち切りより前（8秒以内）");
  assertEqual(describeNetworkLoadSlow({ subject: "フレンド" }).startsWith("フレンドの読み込みに時間がかかっています"), true, "5-3: 案内の文");

  // 偽のタイマーで、案内 → 打ち切りの順を確かめる（本物の時間は待たない）
  const queue = [];
  const timers = { setTimeout: (fn, ms) => (queue.push({ fn, ms, id: queue.length }), queue.length - 1), clearTimeout: (id) => queue[id] && (queue[id].cleared = true) };
  let slowCalls = 0;
  const pending = loadWithDeadline(() => new Promise(() => {}), { timeoutMs: 1000, slowNoticeMs: 300, onSlow: () => (slowCalls += 1), isOffline: () => false, timers });
  queue.filter((item) => item.ms === 300).forEach((item) => item.fn());
  assertEqual(slowCalls, 1, "5-4: 決めた時間で onSlow を1回呼ぶ（読み込みは止めない）");
  queue.filter((item) => item.ms === 1000).forEach((item) => item.fn());
  assertEqual((await pending).status, NETWORK_LOAD_STATUS.TIMEOUT, "5-5: 打ち切りの時間で TIMEOUT（［もう一度試す］へ）");

  const fastQueue = [];
  const fastTimers = { setTimeout: (fn, ms) => (fastQueue.push({ fn, ms }), fastQueue.length - 1), clearTimeout: (id) => fastQueue[id] && (fastQueue[id].cleared = true) };
  let lateSlow = 0;
  const ok = await loadWithDeadline(async () => ({ ok: true, list: [] }), { timeoutMs: 1000, slowNoticeMs: 300, onSlow: () => (lateSlow += 1), isOffline: () => false, timers: fastTimers });
  fastQueue.filter((item) => item.ms === 300 && !item.cleared).forEach((item) => item.fn());
  assertEqual([ok.status, lateSlow], [NETWORK_LOAD_STATUS.OK, 0], "5-6: 先に読み込めたら「時間がかかっています」は出さない");

  let offlineSlow = 0;
  const offline = await loadWithDeadline(() => new Promise(() => {}), { onSlow: () => (offlineSlow += 1), isOffline: () => true });
  assertEqual([offline.status, offlineSlow], [NETWORK_LOAD_STATUS.OFFLINE, 0], "5-7: オフラインは待たずにすぐ案内（OFFLINE）");

  const events = [];
  const controller = createListLoadController({
    load: () => new Promise(() => {}),
    hasPrevious: () => true,
    onLoading: () => events.push("loading"),
    onSlow: ({ hasPrevious }) => events.push(`slow:${hasPrevious}`),
    onSuccess: () => events.push("success"),
    onFailure: () => events.push("failure"),
    options: () => ({ timeoutMs: 400, slowNoticeMs: 20, isOffline: () => false }),
  });
  controller.reload();
  await new Promise((resolve) => setTimeout(resolve, 80));
  assertEqual(events.slice(0, 2), ["loading", "slow:true"], "5-8: 一覧の読み込み：前の一覧を残したまま「時間がかかっています」を出せる");
}

async function runPhotoPlayTests() {
  console.log("--- v450 decide 6：写真・動画の再生ボタン ---");
  const album = await source("js/photoStudioAlbum.js");
  const page = await source("js/photoMemoryPage.js");
  assertEqual(/const memoryPlayInCard = \(\) => memoryHeadShown && ui\.albumFilter === "focus";/.test(album), true, "6-1: 公演・日付で絞ったら上の帯の［再生］は出さない（カードの［すべて再生］1つだけ）");
  assertEqual([album.includes("選んだ分"), page.includes("すべて再生")], [true, true], "6-2: 選ぶ帯は［選んだ分を再生］、公演のカードは［すべて再生］（全部か選んだ分かが分かる言葉）");
}

function runSoloSetlistTests() {
  console.log("--- v450 decide 7：ソロ公演のセトリ ---");
  const nameOfMember = (id) => nameOf(id);
  const second = MEMBER_SOLO_SETLISTS.find((entry) => entry.date === "2026-11-14");
  assertEqual(soloSetlistFor({ date: "2026-11-14", title: second.title }, MEMBER_SOLO_SETLISTS, nameOfMember)?.activityId, second.activityId, "7-1: 同じ日・同じ公演名なら、確かめたソロ公演のセトリ");
  assertEqual(soloSetlistFor({ date: "2026-11-14", title: "諸橋沙夏 ソロコンサート" }, MEMBER_SOLO_SETLISTS, nameOfMember)?.activityId, second.activityId, "7-2: 公演名に名前と「ソロ」が入っていれば同じ日のソロ公演");
  assertEqual(
    [
      soloSetlistFor({ date: "2026-11-15", title: second.title }, MEMBER_SOLO_SETLISTS, nameOfMember),
      soloSetlistFor({ date: "2026-11-14", title: "ほかのライブ" }, MEMBER_SOLO_SETLISTS, nameOfMember),
      soloSetlistFor({ liveId: "some-live", date: "2026-11-14", title: second.title }, MEMBER_SOLO_SETLISTS, nameOfMember),
    ],
    [null, null, null],
    "7-3: 日付・名前が合わない・＝LOVE の公演（liveId あり）は出さない（推測で作らない）",
  );
  assertEqual(MEMBER_SOLO_SETLISTS.every((entry) => entry.verification === "official" && entry.completeness === "full"), true, "7-4: ソロ公演のセトリのデータは、公式で確かめた全曲の記録だけ");
}

async function runCenterSheetCssTests() {
  console.log("--- v450 decide 8：1枚表の［推定］ ---");
  const css = await source("css/style.css");
  assertEqual(/\.cs-center\.is-estimated \.cs-swatches \{\s*width: calc\(100% - 20px\);/.test(css), true, "8-1: 推定のマスは色の帯の右に札の幅を空ける（名前の上に札を重ねない）");
}

async function runNameTests() {
  console.log("--- v450 decide 9：モード名・機能名の統一 ---");
  const byId = Object.fromEntries(SPECIAL_MODES.map((mode) => [mode.id, mode.title]));
  assertEqual([byId.weakSongs, byId.originalQuiz, byId.partyBattle], ["苦手曲を練習", "問題をつくる", "1台で対戦"], "9-1: ゲームの名前はホームと同じ動詞の名前");
  assertEqual(GAME_HUB_GROUPS.map((group) => group.title), ["ひとりで挑戦", "友達と対戦", "つくる・覚える"], "9-2: ゲームの画面の3つのまとまりの名前");
  const html = withoutHtmlComments(await source("index.html"));
  const oldNames = ["苦手曲モード", "オリジナル問題作成モード", "パーティー対戦", "周年ヒストリー", "オフラインプレイヤー"];
  assertEqual(oldNames.filter((name) => html.includes(name)), [], "9-3: 画面（index.html のコメント以外）に前の名前が残っていない");
  assertEqual(["<h2>苦手曲を練習</h2>", "<h2>問題をつくる</h2>", "<h2>1台で対戦</h2>", "<h2>曲を聴く</h2>", "<h2>＝LOVEの歩み</h2>", "<h2>メンバー紹介</h2>"].filter((tag) => !html.includes(tag)), [], "9-4: 画面の題はホームのボタンと同じ名前");
  const guideText = JSON.stringify(GUIDE_SECTIONS) + JSON.stringify(QA_APP_GUIDE.map((item) => [item.name, item.can, item.notes]));
  assertEqual(oldNames.filter((name) => guideText.includes(name)), [], "9-5: 遊び方・機能ガイドと質問AIの案内にも前の名前が無い");
  // 【レビュー M1】ボタン・画面の名前として［…］で書いた所は、質問AIの画面の索引（手順・できること・設定）と答えの文も含めて、前の名前を使わない
  // （「メンバー一覧」などは検索の言いかえ aliases には残してよいので、［］で囲んだ書き方だけを見る）
  const bracketText = JSON.stringify([GUIDE_SECTIONS, QA_APP_GUIDE, QA_FEATURE_SCREENS, QA_FEATURE_FACTS]);
  assertEqual([...oldNames, "メンバー一覧"].filter((name) => bracketText.includes(`［${name}］`)), [], "9-5b: 質問AIの索引と答えの文で、前のボタン名（［メンバー一覧］など）を指さない");
  const entries = buildAppSearchEntries();
  const findTitle = (query) => searchAppEntries(entries, query).results.map((hit) => (hit.entry ?? hit).title);
  assertEqual(
    [findTitle("苦手曲モード").includes("苦手曲を練習"), findTitle("オリジナル問題作成モード").includes("問題をつくる"), findTitle("パーティー対戦").includes("1台で対戦"), findTitle("オフラインプレイヤー").includes("曲を聴く")],
    [true, true, true, true],
    "9-6: 前の名前でアプリ内検索しても、今の名前の機能が見つかる（別名として残す）",
  );
  assertEqual(
    [
      displayHistoryModeLabel({ modeLabel: "苦手曲モード（歌詞）" }),
      displayHistoryModeLabel({ modeLabel: "パーティー対戦" }),
      displayHistoryModeLabel({ modeLabel: "1台対戦" }),
      displayHistoryModeLabel({ modeLabel: "オリジナル問題（歌詞）" }),
      HISTORY_MODE_DISPLAY.weakSongs.label,
    ],
    ["苦手曲を練習（歌詞）", "1台で対戦", "1台対戦", "オリジナル問題（歌詞）", "苦手曲を練習"],
    "9-7: 保存済みのプレイ履歴は書き換えず、表示するときだけ前の名前を読み替える（旧1台対戦・オリジナル問題の記録はそのまま）",
  );
}

// 【統合の確かめで見つかった質問AIの回帰（v448 と比べた差分）】
function runQaRegressionTests() {
  console.log("--- v450 decide：質問AIの回帰の直し ---");
  const pair = ask("ちょうど2人だけで歌うユニット曲って、全部でどれがある？");
  assertEqual([pair.intent, pair.resultSet?.items?.length, pair.text.includes("12曲")], ["resultFilter", 4, false], "R-1: 人数の条件がある「ユニット曲」の質問を、数の答えにしない（2人で歌う4曲）");
  const stadium = ask("国立競技場ライブ1日目の本編で歌われたユニット曲は？");
  assertEqual(
    [stadium.intent, stadium.text.includes("「Queens」"), stadium.text.includes("ソロ曲の「真夜中マーメイド」は、ユニット曲に数えていません"), /\（ユニット曲（ソロ曲を除く）\）/.test(stadium.text)],
    ["setlistSongFilter", true, true, false],
    "R-2: ライブのセトリのユニット曲：曲名つきで答え、除いたソロ曲は注記（「答えの一覧（…）は1件」にしない）",
  );
  const first = ask("5周年の代々木で初披露されたユニット曲は？");
  assertEqual([first.intent, first.text.includes("「わたし、魔法使い」"), first.text.includes("ソロ曲の「真夜中マーメイド」")], ["setlistSongFilter", true, true], "R-2: 初披露のユニット曲も同じ");
  const never = ask("センター曲はあるのに、表題曲では一度もセンターになっていない現役メンバーは誰？（全員センターの曲は数えない）");
  assertEqual(never.intent === "noFixedCenterSongs" || /決まったセンターがいない曲|「全員」と表示している曲/.test(String(never.resultSet?.label ?? "")), false, "R-3: 「全員センターの曲は数えない」と書いた人の質問を、「全員」の曲の一覧にしない");
  const color = ask("13thシングルに入ってるユニット曲を歌ってる子の、メンバーカラーは何色？");
  assertEqual([color.status, color.intent], ["notFound", "droppedCondition"], "R-4: 曲が無いのに色を聞かれたら、答えを確定しない（v448 と同じ扱い）");
  assertEqual(ask("ユニット曲は何曲？").text.includes("ソロ曲が9曲"), true, "R-1: 条件の無い「ユニット曲は何曲？」は今までどおり数（12曲＋ソロ9曲）");
}

function runWriteNoticeTests() {
  // 【レビュー L1】書き込みの「時間がかかっています」は前の 12秒のまま（本人の指示はフレンドの読み込みだけ）
  let delay = null;
  const cancel = scheduleSlowNotice(() => {}, undefined, { setTimeout: (fn, ms) => ((delay = ms), 1), clearTimeout: () => {} });
  cancel();
  assertEqual([delay, NETWORK_LOAD_DEADLINE_MS], [12000, 12000], "L1: 書き込みの案内の既定は 12秒（読み込みの待ち時間だけを通信状況で決める）");
}

export async function runDecideV450Tests() {
  console.log("=== v450 decide：判断待ちへの回答の実装 ===");
  runNoAudioTests();
  await runNoAudioSourceTests();
  runCenterAllTests();
  runUnitSoloTests();
  await runNetworkTimingTests();
  await runPhotoPlayTests();
  runSoloSetlistTests();
  await runCenterSheetCssTests();
  await runNameTests();
  runQaRegressionTests();
  runWriteNoticeTests();
}
