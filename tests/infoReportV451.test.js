// 【v451 report 新設】本人の指示 §9・§11 のテスト（2026-12-15）。
//   §9  「この情報が違うかも」：選んだ項目だけが報告の文に入る／写真・歌詞の本文・ユーザー ID・位置情報・秘密の情報は入らない／送信しない（コピーだけ）
//   §11 曲名の表記3件（公式の CD 表記・前の表記でも見つかる・曲 ID はそのまま）／TYPE の補完（公式 DISCOGRAPHY の写し cdBonus.js と一致）／
//       「全員」の根拠（確かめた曲とアプリの分類だけの曲を分ける。質問AIもそろえる）／特別モードの入口（結果からの戻り先をゲームの画面に）
// Firebase には繋がない（DOM の部品は、この tests.html の中で作って押すだけ。クリップボードはにせもの）。
import {
  buildInfoReportText,
  songReportFields,
  memberReportFields,
  setlistReportFields,
  scrubPrivateText,
  cleanReportNote,
  normalizeReportFields,
  INFO_REPORT_ENTRY_LABEL,
  INFO_REPORT_EXCLUDED,
} from "../js/infoReport.js";
import { createInfoReportEntry } from "../js/infoReportPanel.js";
import { copyText } from "../js/clipboardCopy.js";
import { hasVisibleOverlay } from "../js/scrollLock.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { CD_BONUS_WORKS } from "../js/data/cdBonus.js";
import { normalizeForSearch, songMatchesSearch } from "../js/songSearch.js";
import { formatCenterLine, describeCenterState, classifyCenter, centerAllBasisNote, CENTER_ALL_RULE_TEXT, isCenterAllConfirmed } from "../js/centerChart.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-15";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const songById = (id) => SONGS.find((song) => song.id === id);
const FAKE_UID = "Xw9pK2mQ7rT4vN8bL1cD5fG3hJ6k"; // Firebase のユーザー ID と同じ 28 文字の形（本物ではない）

async function source(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

// ---- §9 報告の文 ----
function runReportTextTests() {
  console.log("--- v451 report §9：報告の文 ---");
  const song = songById("oh-darling");
  const fields = songReportFields(song);
  assertEqual(
    ["title", "category", "releaseDate", "single", "center", "video"].every((key) => fields.some((item) => item.key === key)),
    true,
    "9-1: 曲の項目：曲名・種類・発売日・収録・センター・動画がある",
  );
  const text = buildInfoReportText({ screenName: "楽曲一覧", subjectLabel: `曲「${song.title}」`, subjectId: song.id, fields, selectedKeys: ["releaseDate"], appVersion: "v450", note: "公式サイトでは違う日付でした" });
  assertEqual(
    [
      text.startsWith("【＝LOVE アプリ 情報の報告（違うかも）】"),
      text.includes("画面：楽曲一覧"),
      text.includes("対象：曲「Oh！Darling」（ID：oh-darling）"),
      text.includes("・発売日（今の表示：2021年5月12日）"),
      text.includes("曲の種類"),
      text.includes("補足：公式サイトでは違う日付でした"),
      text.includes("アプリの版：v450"),
    ],
    [true, true, true, true, false, true, true],
    "9-2: 選んだ項目（発売日）だけが「今の表示」つきで入る。選ばない項目（曲の種類）は入らない",
  );
  const minimal = buildInfoReportText({ screenName: "楽曲一覧", subjectLabel: "曲「x」", fields, selectedKeys: [], include: { screen: false, subject: false, version: false } });
  assertEqual(
    [minimal.includes("画面："), minimal.includes("対象："), minimal.includes("アプリの版"), minimal.includes("（選んでいません）"), minimal.includes("補足")],
    [false, false, false, true, false],
    "9-3: 画面名・名前・アプリの版はチェックで外せる。補足は書いたときだけ。項目を選ばなければ「選んでいません」",
  );
  assertEqual(buildInfoReportText({ fields: [], selectedKeys: [] }).includes("アプリの版：確かめられませんでした"), true, "9-4: 版が分からないときは「確かめられませんでした」");
}

function runPrivacyTests() {
  console.log("--- v451 report §9：入れないもの ---");
  // 曲のデータに私的なものが混ざっていても、項目は決まった公開の項目からだけ作る
  const tainted = { ...songById("oh-darling"), lyrics: "ひみつのかしのほんぶん", lyricsText: "ひみつのかしのほんぶん", uid: FAKE_UID, photo: "data:image/jpeg;base64,AAAA", lat: 35.6812, lng: 139.7671, apiKey: "AIzaSyD-not-a-real-key-000000" };
  const fields = songReportFields(tainted);
  const all = buildInfoReportText({ screenName: "楽曲一覧", subjectLabel: "曲", subjectId: tainted.id, fields, selectedKeys: fields.map((item) => item.key) });
  assertEqual(
    [all.includes("ひみつのかし"), all.includes(FAKE_UID), all.includes("data:image"), all.includes("35.6812"), all.includes("139.7671"), all.includes("AIza")],
    [false, false, false, false, false, false],
    "9-5: 全部の項目を選んでも、歌詞の本文・ユーザー ID・写真・座標・鍵は入らない",
  );
  // 補足（利用者が書く文）に入れてしまっても省く
  const note = cleanReportNote(`ID は ${FAKE_UID}、場所は 35.68123, 139.76712、写真 data:image/png;base64,iVBORw0KGgo= 鍵 AIzaSyD-not-a-real-key-000000 blob:https://example.test/1234`);
  assertEqual(
    [note.removed, note.text.includes(FAKE_UID), note.text.includes("35.68123"), note.text.includes("base64"), note.text.includes("AIza"), note.text.includes("blob:"), note.text.includes("（省きました）")],
    [true, false, false, false, false, false, true],
    "9-6: 補足に ID・座標・写真のデータ・鍵・blob を書いても、報告の文では（省きました）",
  );
  assertEqual(
    [scrubPrivateText("https://www.youtube.com/watch?v=E-mJ15dJ3Fg").removed, scrubPrivateText("2021年5月12日 1stアルバム「全部、内緒。」").removed, scrubPrivateText("seishun-subliminal").removed],
    [false, false, false],
    "9-7: ふつうの値（公式の動画のリンク・日付・曲 ID）は省かない",
  );
  assertEqual(normalizeReportFields([{ key: "x", label: "ID", value: FAKE_UID }, { key: "y", label: "場所", value: "東京都" }]).map((item) => item.key), ["y"], "9-8: 画面から渡された項目も、ID らしい値の項目は出さない");
  assertEqual(cleanReportNote("あ".repeat(400)).text.length <= 301, true, "9-9: 補足は 300 字まで");
  assertEqual(["写真", "歌詞の本文", "ユーザーID", "位置情報"].every((word) => INFO_REPORT_EXCLUDED.includes(word)), true, "9-10: 画面に出す「入らないもの」に 写真・歌詞の本文・ユーザーID・位置情報");
}

function runOtherSubjectTests() {
  console.log("--- v451 report §9：メンバー・ライブ ---");
  const member = MEMBERS.find((item) => item.id === "otani-emiri");
  const profile = (Array.isArray(MEMBER_PROFILES) ? MEMBER_PROFILES : Object.values(MEMBER_PROFILES)).find((item) => item.memberId === member.id);
  const fields = memberReportFields({ ...member, oshi: true, friendUid: FAKE_UID }, profile);
  const text = buildInfoReportText({ screenName: "メンバー紹介（個人ページ）", subjectLabel: `メンバー「${member.name}」`, subjectId: member.id, fields, selectedKeys: fields.map((item) => item.key) });
  assertEqual(
    [fields.some((item) => item.key === "birthday"), fields.some((item) => item.key === "memberColor"), text.includes(FAKE_UID), text.includes("推し")],
    [true, true, false, false],
    "9-11: メンバー：誕生日・メンバーカラーなどの事実だけ（推し・フレンドの情報は入らない）",
  );
  const performance = SETLIST_PERFORMANCES.find((item) => item.completeness === "full" && item.items.length >= 5);
  const setFields = setlistReportFields(performance, { dateLabel: "2024年1月1日", verificationLabel: "公式で確認" });
  const order = setFields.find((item) => item.key === "order");
  assertEqual([Boolean(order), order?.label.startsWith("曲順（"), setFields.some((item) => item.key === "venue")], [true, true, Boolean(performance.venue)], "9-12: ライブ：公演名・会場・曲順（曲数つき）");
}

async function runPanelTests() {
  console.log("--- v451 report §9：入口と欄（DOM） ---");
  const copied = [];
  const nav = { clipboard: { writeText: async (text) => copied.push(text) } };
  assertEqual(await copyText("abc", { nav }), true, "9-13: コピーは navigator.clipboard を使う（送信はしない）");
  assertEqual(copied, ["abc"], "9-14: コピーした文はそのまま");

  const song = songById("seishun-subliminal");
  let asked = 0;
  const entry = createInfoReportEntry({ screenName: "楽曲一覧", subjectLabel: `曲「${song.title}」`, subjectId: song.id, getFields: () => ((asked += 1), songReportFields(song)) });
  document.body.appendChild(entry);
  const open = entry.querySelector(".info-report-open");
  assertEqual([open.textContent, open.getAttribute("aria-expanded"), entry.querySelector(".info-report-panel"), asked], [INFO_REPORT_ENTRY_LABEL, "false", null, 0], "9-15: はじめは小さなボタン1つだけ（欄は押すまで作らない）");
  open.click();
  // 欄は画面の下から出るシート（body の直下）。入口の aria-controls でつながる
  const panel = document.getElementById(open.getAttribute("aria-controls") ?? "");
  const preview = panel?.querySelector(".info-report-preview");
  assertEqual(
    [Boolean(panel), panel?.hidden, panel?.getAttribute("role"), open.getAttribute("aria-expanded"), asked, preview?.textContent.includes("（選んでいません）"), panel?.querySelector("fieldset")],
    [true, false, "dialog", "true", 1, true, null],
    "9-16: 押すとシートが開く（fieldset は使わない＝ゲーム設定の丸いチップにならない）。項目ははじめ選ばれていない",
  );
  const titleBox = [...panel.querySelectorAll(".info-report-fields:not(.info-report-extra) input")][0];
  titleBox.click();
  assertEqual(preview.textContent.includes("・曲名（今の表示：青春”サブリミナル”）"), true, "9-17: 項目を選ぶと見本の文に入る");
  const note = panel.querySelector(".info-report-note");
  note.value = `ID ${FAKE_UID}`;
  note.dispatchEvent(new Event("input"));
  assertEqual([preview.textContent.includes(FAKE_UID), panel.querySelector(".info-report-note-warn").hidden], [false, false], "9-18: 補足の ID らしい所は見本でも省き、そのことを知らせる");
  panel.querySelector(".info-report-close").click();
  assertEqual([panel.hidden, open.getAttribute("aria-expanded")], [true, "false"], "9-19: ［閉じる］で閉じる");
  open.click();
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  assertEqual([panel.hidden, asked], [true, 1], "9-19b: Esc でも閉じる。2回目に開いても項目を作り直さない（選んだ項目はそのまま）");
  document.querySelector(".info-report-backdrop")?.remove();
  panel.remove();
  entry.remove();
}

// ---- v451 レビュー：端末の［戻る］・フォーカス・後ろのスクロール ----
// 偽物の履歴（tests/homeRenewal.test.js と同じ形。go() の結果が後から popstate で届く）。本物のブラウザ履歴は汚さない
function createFakeHistoryForSheet() {
  const target = new EventTarget();
  const entries = [{ state: null }];
  let index = 0;
  const api = {
    scrollRestoration: "auto",
    get state() {
      return entries[index].state;
    },
    get length() {
      return entries.length;
    },
    pushState(state) {
      entries.splice(index + 1);
      entries.push({ state: JSON.parse(JSON.stringify(state)) });
      index = entries.length - 1;
    },
    replaceState(state) {
      entries[index] = { state: JSON.parse(JSON.stringify(state)) };
    },
    go(delta) {
      const next = index + delta;
      if (delta === 0 || next < 0 || next >= entries.length) return;
      setTimeout(() => {
        index = next;
        target.dispatchEvent(new PopStateEvent("popstate", { state: entries[index].state }));
      }, 5);
    },
    back() {
      api.go(-1);
    },
  };
  return { api, target, getIndex: () => index };
}

async function runSheetNavigationTests() {
  console.log("--- v451 レビュー：シートと端末の［戻る］・フォーカス・後ろのスクロール ---");
  const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;left:-3000px;top:0;width:390px;";
  root.innerHTML = `
    <section id="ir-s-start"><button id="ir-start-btn">ほかのボタン</button></section>
    <section id="ir-s-songlist" hidden><button class="back-link" id="ir-songlist-back">戻る</button><div id="ir-row"></div></section>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector(`#${id}`);
  const listeners = [];
  let current = "start";
  const show = (name) => {
    ["start", "songlist"].forEach((screen) => ($(`ir-s-${screen}`).hidden = screen !== name));
    current = name;
    listeners.forEach((listener) => listener(name));
  };
  $("ir-songlist-back").addEventListener("click", () => show("start"));
  const fake = createFakeHistoryForSheet();
  const appHistory = await import(`../js/appHistory.js?infoReport=${Date.now()}`);
  appHistory.initAppHistory({
    initialScreen: "start",
    onScreenChange: (listener) => listeners.push(listener),
    navigate: (screen) => show(screen),
    getScreenElement: (name) => $(`ir-s-${name}`),
    historyApi: fake.api,
    popStateTarget: fake.target,
    domRoot: root,
  });
  const song = songById("oh-darling");
  const entry = createInfoReportEntry({ screenName: "楽曲一覧", subjectLabel: `曲「${song.title}」`, subjectId: song.id, getFields: () => songReportFields(song), container: root });
  $("ir-row").appendChild(entry);
  show("songlist");
  await wait();
  const open = entry.querySelector(".info-report-open");
  open.click();
  await wait();
  const panel = root.querySelector(".info-report-panel");
  assertEqual([fake.api.state?.modal, fake.api.state?.screen], [true, "songlist"], "9-25: シートを開くと、ほかのモーダルと同じく履歴を1件積む");
  assertEqual(hasVisibleOverlay(root), true, "9-26: シートを開いている間は、後ろの画面のスクロールを止める対象になる（js/scrollLock.js）");

  // フォーカス：シートの外へ出ない（Tab・Shift+Tab で中を回る）
  const focusables = [...panel.querySelectorAll("button, input, textarea")];
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  last.focus();
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
  const afterTab = document.activeElement;
  first.focus();
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
  const afterShiftTab = document.activeElement;
  $("ir-start-btn").focus();
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
  assertEqual([afterTab === first, afterShiftTab === last, panel.contains(document.activeElement)], [true, true, true], "9-27: Tab・Shift+Tab はシートの中で回り、後ろの画面へ出ない");

  // 端末の［戻る］：シートだけ閉じる（画面は曲一覧のまま）
  fake.api.back();
  await wait(150);
  assertEqual([panel.hidden, current, fake.api.state?.screen, fake.api.state?.modal ?? false], [true, "songlist", "songlist", false], "9-28: 端末の［戻る］ではシートだけ閉じ、画面は戻らない");
  assertEqual(hasVisibleOverlay(root), false, "9-29: 閉じると後ろの画面のスクロールの止めも外れる");

  // ［閉じる］で閉じたときは、積んだ1件を戻す。そのあと端末の［戻る］で画面が1つ戻る
  open.click();
  await wait();
  const indexOpen = fake.getIndex();
  panel.querySelector(".info-report-close").click();
  await wait(150);
  assertEqual([fake.getIndex() === indexOpen - 1, fake.api.state?.modal ?? false], [true, false], "9-30: ［閉じる］で閉じると、積んだ履歴も戻す");
  fake.api.back();
  await wait(150);
  assertEqual(current, "start", "9-31: シートが閉じているときの端末の［戻る］は、ふだんどおり画面が1つ戻る");
  const source = await (await fetch("./js/infoReportPanel.js")).text();
  assertEqual(source.includes('addEventListener("popstate"'), false, "9-32: シートは自分で popstate を受けない（受けると履歴の数え方がずれて画面まで戻る）");
  root.remove();
}

// ---- v451 レビューの小さな直し（全員の答えの注意の欄・音楽番組の曲名・″） ----
async function runReviewSmallFixTests() {
  console.log("--- v451 レビュー：小さな直し ---");
  const all = answerQuestion("全員センターの曲は？");
  assertEqual(all.details, [CENTER_ALL_RULE_TEXT], "R-1: 「全員センターの曲は？」の注意の欄は数え方の説明だけ（曲ごとの根拠は一覧の行にあるので2回出さない）");
  const qa = await source("js/qaEngine.js");
  const body = qa.slice(qa.indexOf("function answerMusicTvQuery("), qa.indexOf("\n}", qa.indexOf("function answerMusicTvQuery(")));
  assertEqual([body.length > 1000, /「\$\{song\.title\}」/.test(body), (body.match(/tvSongTitle/g) ?? []).length >= 8], [true, false, true], "R-2: 音楽番組の答え（本文・詳しく）の曲名は、資料の書き方ではなく今の曲名（tvSongTitle）");
  assertEqual(normalizeForSearch("青春″サブリミナル″"), normalizeForSearch("青春”サブリミナル”"), "R-3: ″（U+2033）で書いても同じ曲名として探せる");
  const main = await source("js/main.js");
  const html = await source("index.html");
  assertEqual([main.includes("特別モード一覧に戻る"), html.includes("特別モード一覧に戻る")], [false, false], "R-4: 古い名前「特別モード一覧に戻る」はコメントにも残っていない");
}

async function runPlacementTests() {
  console.log("--- v451 report §9：置き場所（詳細欄の中だけ） ---");
  const files = { songlist: await source("js/songlist.js"), members: await source("js/membersScreen.js"), live: await source("js/liveHubScreen.js"), seichi: await source("js/seichiScreen.js"), main: await source("js/main.js"), html: await source("index.html"), sw: await source("sw.js"), qa: await source("js/qaScreen.js") };
  assertEqual(
    [files.songlist, files.members, files.live, files.seichi].map((text) => (text.match(/createInfoReportEntry\(\{/g) ?? []).length),
    [1, 1, 1, 1],
    "9-20: 入口は 曲の行・メンバーの個人ページ・セットリストの公演・聖地の根拠の欄 に1つずつ",
  );
  assertEqual([files.main.includes("createInfoReportEntry"), files.html.replace(/<!--[\s\S]*?-->/g, "").includes("この情報が違うかも")], [false, false], "9-21: ホームや全画面に大きなボタンは付けていない（入口は詳細欄の中だけ）");
  const seichiEntry = files.seichi.slice(files.seichi.indexOf("export function spotReportFields"), files.seichi.indexOf("function spotSummary("));
  assertEqual(/visits|memo|lat|lng|position|photo/i.test(seichiEntry.replace(/写真|現在地|記録/g, "")), false, "9-22: 聖地の項目に、行った記録・メモ・座標・写真は使っていない");
  assertEqual(
    ["./js/infoReport.js", "./js/infoReportPanel.js", "./js/clipboardCopy.js", "./css/infoReport.css"].every((path) => files.sw.includes(`"${path}"`)) && files.html.includes('href="css/infoReport.css"'),
    true,
    "9-23: 新しいファイルを sw.js の一覧と index.html に入れた（オフラインでも開ける）",
  );
  assertEqual([files.qa.includes('from "./clipboardCopy.js"'), /async function copyText/.test(files.qa)], [true, false], "9-24: 質問AIの［この回答を報告用にコピー］も同じコピーの部品を使う（同じ処理を2つ持たない）");
}

// ---- §11 曲名の表記3件 ----
function runTitleTests() {
  console.log("--- v451 report §11：曲名の表記 ---");
  const cases = [
    ["oh-darling", "Oh！Darling", "Oh!Darling"],
    ["genneki-idol-chu", "現役アイドルちゅ～", "現役アイドルちゅ〜"],
    ["seishun-subliminal", "青春”サブリミナル”", '青春"サブリミナル"'],
  ];
  cases.forEach(([id, official, old]) => {
    const song = songById(id);
    const aliasTexts = (song?.searchAliases ?? []).map((alias) => (typeof alias === "string" ? alias : alias.text));
    assertEqual(
      [song?.title, aliasTexts.includes(old), songMatchesSearch(song.title, song.searchReading, song.searchAliases, normalizeForSearch(old)), normalizeForSearch(official) === normalizeForSearch(old)],
      [official, true, true, true],
      `11-1: 「${id}」は公式の CD 表記「${official}」。前の表記「${old}」でも検索で見つかる（曲 ID はそのまま）`,
    );
  });
  // CD 図鑑（公式 DISCOGRAPHY の写し）の曲名と同じ
  const cdTitles = new Map(CD_BONUS_WORKS.flatMap((work) => work.types.flatMap((type) => (type.tracks ?? []).filter((track) => !track.instrumental).map((track) => [track.songId, track.title]))));
  assertEqual(cases.map(([id]) => cdTitles.get(id) === songById(id).title), [true, true, true], "11-2: CD 図鑑の曲名（公式 DISCOGRAPHY の写し）と同じ");
  const singles = SONGS.filter((song) => song.workId === "single-08").map((song) => song.single);
  assertEqual(singles.every((text) => text.includes("「青春”サブリミナル”」")), true, "11-3: 8th の作品名も公式の表記（「青春”サブリミナル”」）");
  // 質問AI：前の表記で聞いても答えられる
  const before = ask("Oh!Darlingの発売日は？");
  const after = ask("Oh！Darlingの発売日は？");
  const chu = ask("現役アイドルちゅ〜は誰が歌ってる？");
  assertEqual(
    [before.intent, before.text.startsWith("「Oh！Darling」は2021年5月12日"), after.text === before.text, chu.text.includes("「現役アイドルちゅ～」を歌っている人"), chu.text.includes("齊藤なぎさ")],
    ["releaseDate", true, true, true, true],
    "11-4: 質問AI：前の表記・新しい表記のどちらで聞いても同じ曲として、公式の表記で答える",
  );
}

// ---- §11 TYPE の補完 ----
function runTypeTests() {
  console.log("--- v451 report §11：TYPE の補完 ---");
  const CD_TYPE_ORDER = ["A", "B", "C", "D", "E", "F"];
  let filled = 0;
  const mismatch = [];
  SONGS.forEach((song) => {
    const match = /収録（Type-([A-F](?:\/[A-F])*)(?:〈[^〉]*〉)?）/.exec(song.single ?? "");
    if (!match) return;
    const work = CD_BONUS_WORKS.find((item) => item.workId === song.workId);
    if (!work) return;
    const inTypes = work.types.filter((type) => (type.tracks ?? []).some((track) => track.songId === song.id && !track.instrumental)).map((type) => type.id);
    const written = match[1].split("/");
    if (written.join("/") !== inTypes.filter((id) => CD_TYPE_ORDER.includes(id)).join("/")) mismatch.push(song.id);
    filled += 1;
  });
  assertEqual(mismatch, [], "11-5: 「収録（Type-〇）」と書いた曲は、どれも CD 図鑑（公式 DISCOGRAPHY の写し）の TYPE と同じ");
  const partial = SONGS.filter((song) => {
    const work = CD_BONUS_WORKS.find((item) => item.workId === song.workId);
    if (!work) return false;
    const count = work.types.filter((type) => (type.tracks ?? []).some((track) => track.songId === song.id && !track.instrumental)).length;
    return count > 0 && count < work.types.length;
  });
  assertEqual(partial.filter((song) => !/Type-/.test(song.single)).map((song) => song.id), [], "11-6: 一部の TYPE にだけ入っている曲は、すべて TYPE を書いた（今回 22曲を補完）");
  assertEqual(filled >= 22 + 10, true, "11-7: TYPE を書いた曲の数（前の 10曲台＋今回の 22曲）");
}

// ---- §11 「全員」の根拠 ----
function runCenterAllTests() {
  console.log("--- v451 report §11：「全員」の根拠 ---");
  const koi = songById("koi-hajimemashita");
  const appRuleSongs = ["866", "yume-no-tsuzuki", "doko-ga-suki-ka-itte"].map(songById);
  assertEqual([isCenterAllConfirmed(koi), ...appRuleSongs.map((song) => isCenterAllConfirmed(song))], [true, false, false, false], "11-8: 報道で確かめたのは 恋、はじめました。だけ");
  assertEqual(
    [formatCenterLine(koi.center, koi.centerType, koi), ...appRuleSongs.map((song) => formatCenterLine(song.center, song.centerType, song))],
    ["センター：全員（固定センターなし）", "センター：全員（アプリの分類）", "センター：全員（アプリの分類）", "センター：全員（アプリの分類）"],
    "11-9: 曲の行：確かめた曲だけ「固定センターなし」、ほかは「アプリの分類」（センターがいないと言い切らない）",
  );
  assertEqual([describeCenterState(classifyCenter(koi)), describeCenterState(classifyCenter(appRuleSongs[0]))], ["固定センターなし", "全員（アプリの分類）"], "11-10: 歴代センターの見出しも同じ書き分け");
  assertEqual(
    [centerAllBasisNote(appRuleSongs[0]).includes("固定センターがないと確かめられたわけではなく"), centerAllBasisNote(songById("doko-ga-suki-ka-itte")).includes("歌う4人全員"), CENTER_ALL_RULE_TEXT.includes("アプリの分類")],
    [true, true, true],
    "11-11: 根拠の文：アプリの分類だけの曲はそう書く。ユニット曲の「全員」は歌う人全員",
  );
  const a866 = ask("866のセンターは？");
  const aKoi = ask("恋、はじめました。のセンターは？");
  const list = ask("全員センターの曲は？");
  assertEqual(
    [a866.text.includes("固定センターがないと確かめられたわけではありません"), a866.text.includes("決まったセンターがいない曲"), aKoi.text.includes("報道で「特定のセンターを置かない構成」と確かめられた"), list.text.includes("報道で「特定のセンターを置かない構成」と確かめられたのは「恋、はじめました。」で、「866」・「どこが好きか言って」・「夢の続き」は、センターの公式発表が見つからず"), list.text.includes("公式に「全員センター」と発表された曲は登録されていません")],
    [true, false, true, true, true],
    "11-12: 質問AIも同じ書き分け（866 は断定しない・恋、はじめました。は報道で確認・一覧は2つに分けて答える）",
  );
}

// ---- §11 特別モードの入口 ----
async function runSpecialModeEntryTests() {
  console.log("--- v451 report §11：特別モードの入口 ---");
  const main = await source("js/main.js");
  const html = await source("index.html");
  const goTo = main.slice(main.indexOf("function goToSpecialModes()"), main.indexOf("function goToSpecialModes()") + 400);
  assertEqual([goTo.includes('showScreen("gameHub")'), goTo.includes('showScreen("specialModes")')], [true, false], "11-13: 特別モードの結果の［ゲーム一覧に戻る］はゲームの画面へ（古い「特別モード」一覧へは戻さない）");
  const visible = html.replace(/<!--[\s\S]*?-->/g, "");
  assertEqual([visible.includes("特別モード一覧に戻る"), (visible.match(/ゲーム一覧に戻る/g) ?? []).length], [false, 2], "11-14: ボタン名は「ゲーム一覧に戻る」（2か所）");
}

export async function runInfoReportV451Tests() {
  console.log("=== v451 report：情報の報告・曲名の表記・TYPE・「全員」の根拠・特別モードの入口 ===");
  runReportTextTests();
  runPrivacyTests();
  runOtherSubjectTests();
  await runPanelTests();
  await runSheetNavigationTests();
  await runPlacementTests();
  runTitleTests();
  runTypeTests();
  runCenterAllTests();
  await runSpecialModeEntryTests();
  await runReviewSmallFixTests();
}
