// 【v445 ui】
// 1. 開いてすぐ［スタート］が見えるホーム（v443 REVIEW_STATUS の M2）
// ・［スタート］は出題数・カテゴリの上（イントロクイズの見出しと「5問・表題のみ　ベスト」の行のすぐ下）
// ・音源が1曲も無いときの黄色い案内（「まず音源・歌詞を取り込もう」）は上に出さない（［スタート］の所が［音源を取り込む］になる）。
//   バックアップの警告は今までどおり上に出す
// ・背の低い画面・横向きで、上の物を小さくする（押せる所の高さは 44px 以上のまま。入口は外さない）
import { assertEqual } from "./test-utils.js";
import { buildHomeDataAlert, describeIntroPool, isHomeDataAlertShownAtTop } from "../js/homeScreen.js";
import { openSeichi, phraseParts } from "../js/seichiScreen.js";
import { sortSeichiEntries, buildSeichiIndex } from "../js/seichiModel.js";
import { iconSvg } from "../js/seichiArt.js";
import { captureScrollAnchor } from "../js/scrollKeep.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";

function runAlertTests() {
  assertEqual(isHomeDataAlertShownAtTop(buildHomeDataAlert({ importedCount: 0, backupKind: "ok" })), false, "v445 ui：音源0曲の案内（start）は上に出さない");
  assertEqual(isHomeDataAlertShownAtTop(buildHomeDataAlert({ importedCount: 0, backupKind: "error" })), false, "v445 ui：音源0曲なら、まず取り込む（［スタート］の所が受け持つ）");
  assertEqual(isHomeDataAlertShownAtTop(buildHomeDataAlert({ importedCount: 30, backupKind: "error" })), true, "v445 ui：バックアップの警告は上に出す");
  assertEqual(isHomeDataAlertShownAtTop(null), false, "v445 ui：問題が無ければ何も出さない");
  // 上に出さない代わりに、［スタート］のすぐ下に同じ意味の説明が出る（describeIntroPool の notices）
  const pool = describeIntroPool({ questionCount: 5, category: "title-track", categoryCount: 23, playableCount: 0, importedCount: 0 });
  assertEqual([pool.state, pool.notices.length > 0 && pool.notices[0].includes("音源を取り込む")], ["noAudio", true], "v445 ui：音源0曲は［音源を取り込む］とその下の説明");
}

async function runHtmlTests() {
  const html = await (await fetch("./index.html", { cache: "no-store" })).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const panel = doc.getElementById("home-intro-panel");
  const order = [...panel.querySelectorAll(".home-intro-head, #home-intro-start-button, #home-intro-notices, #home-intro-count-label, #home-intro-category-label")].map((element) => element.id || "head");
  assertEqual(order, ["head", "home-intro-start-button", "home-intro-notices", "home-intro-count-label", "home-intro-category-label"], "v445 ui：［スタート］は見出し・ベストの行のすぐ下、出題数・カテゴリの上");
  // 入口は1つも外していない
  const ids = ["app-search-link", "qa-home-link", "official-news-home-link", "calendar-home-link", "seichi-quick-near-link", "fan-profiles-link", "home-leaderboard-link", "title-list-link", "app-updates-home-link", "home-data-alert", "home-category-nav"];
  assertEqual(ids.filter((id) => !doc.getElementById(id)), [], "v445 ui：ホームの上の入口はすべて残っている");

  const css = await (await fetch("./css/homeInfo.css", { cache: "no-store" })).text();
  const start = css.indexOf("【v445 ui】開いてすぐ［スタート］");
  const block = start >= 0 ? css.slice(start) : "";
  assertEqual(block.length > 0, true, "v445 ui：背の低い画面・横向きの決まりがある");
  const heights = [...block.matchAll(/min-height: (\d+)px/g)].map((match) => Number(match[1]));
  assertEqual([heights.length > 0, heights.every((value) => value >= 44)], [true, true], "v445 ui：押せる所の高さは 44px 以上のまま");
  assertEqual(/font-size/.test(block), false, "v445 ui：文字の大きさは変えない");
  assertEqual(/@media \(orientation: landscape\) and \(max-height: 500px\)/.test(block) && /@media \(max-height: 620px\)/.test(block), true, "v445 ui：横向き（高さ 500px 以下）と高さ 620px 以下の決まり");
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 4000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

// 2. 聖地の一覧：種類のチップの［すべて］は［すべての種類］（国内・海外の［すべて］と同じ字が並ばない）
async function runSeichiChipTests() {
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    await waitFor(() => main.querySelector("#seichi-show-all"));
    main.querySelector("#seichi-show-all").click();
    await waitFor(() => main.querySelector("#seichi-section-chips"));
    const allChip = main.querySelector('#seichi-section-chips [data-section="all"]');
    assertEqual([allChip?.textContent, allChip?.getAttribute("aria-pressed")], ["すべての種類", "true"], "v445 ui：種類のチップは［すべての種類］（初めはピンク）");
    const texts = [...main.querySelectorAll("#seichi-search-body .seichi-chip")].map((chip) => chip.textContent.trim());
    assertEqual(texts.filter((text) => text === "すべて").length <= 1, true, "v445 ui：一覧の上に［すべて］が2つ並ばない");
  } finally {
    screen.cleanup();
  }
}

// 3. チップを続けて押したときの重さを減らした所：結果は前と同じ
function runPerfTests() {
  // 並べかえ：localeCompare(x, "ja") と同じ順（使い回す Intl.Collator）
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  const sorted = sortSeichiEntries(index.entries, "north").map((entry) => entry.spot.spotId);
  const names = sortSeichiEntries(index.entries, "north");
  const sameNameOrder = names.every((entry, i) => i === 0 || entry.spot.prefecture !== names[i - 1].spot.prefecture || isOverseas(entry) || names[i - 1].spot.name.localeCompare(entry.spot.name, "ja") <= 0);
  assertEqual([sorted.length, new Set(sorted).size, sameNameOrder], [index.entries.length, index.entries.length, true], "v445 ui：北から順の並び（同じ都道府県の中は名前の順）は前と同じ");
  // 区切りを覚えても、同じ答え・渡した配列を変えても次の答えは変わらない
  const first = phraseParts("マツダスタジアム（広島市）");
  if (first) {
    first.push("こわす");
    assertEqual(phraseParts("マツダスタジアム（広島市）").includes("こわす"), false, "v445 ui：覚えた区切りは、受け取った側が変えても壊れない");
  }
  assertEqual(phraseParts(""), null, "v445 ui：空の文字は null（前と同じ）");
  // アイコン：毎回別の要素（写し）
  const a = iconSvg("pin");
  const b = iconSvg("pin");
  assertEqual([a.querySelector("svg") !== b.querySelector("svg"), a.querySelector("svg path")?.getAttribute("d") === b.querySelector("svg path")?.getAttribute("d"), a.className, iconSvg("ない名前").className], [true, true, "seichi-icon seichi-icon--pin", "seichi-icon seichi-icon--pin"], "v445 ui：アイコンは写しで、同じ形・同じ名前");
  // 位置の記録：画面の下より下の要素で探すのをやめても、見えている要素を選ぶ
  const root = document.createElement("div");
  root.style.cssText = "position:absolute;left:0;top:0;width:200px";
  for (let i = 0; i < 400; i += 1) {
    const card = document.createElement("div");
    card.dataset.spotId = `s${i}`;
    card.style.height = "50px";
    root.append(card);
  }
  document.body.append(root);
  try {
    const fakeWin = { innerHeight: 300, scrollY: 0 };
    const snapshot = captureScrollAnchor(root, { win: fakeWin });
    assertEqual([snapshot.attr, snapshot.value], ["data-spot-id", "s1"], "v445 ui：位置の記録は、線（72px）にかかるカード");
  } finally {
    root.remove();
  }
}
function isOverseas(entry) {
  return Boolean(entry.overseas);
}

// 4. 作品の行（SE）：絵を小さくする決まり
async function runCssTests() {
  const css = await (await fetch("./css/seichi.css", { cache: "no-store" })).text();
  const style = await (await fetch("./css/style.css", { cache: "no-store" })).text();
  const blob = (/\n\.light-blob \{([^}]*)\}/.exec(style)?.[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  assertEqual([blob.length > 0, /filter:\s*blur/.test(blob), /padding: 64px/.test(blob) && /margin: -64px/.test(blob)], [true, false, true], "v445 ui：背景の光の玉は filter: blur を使わない（WebKit で一覧の作り直しのたびに重かった）・外へ 64px 広げた放射状のグラデーション");
  assertEqual(/【v445 ui】作品から探す[\s\S]*?@media \(max-width: 359px\)[\s\S]*?\.seichi-work-row \.seichi-work-visual \{\s*width: 64px;/.test(css), true, "v445 ui：幅 359px 以下で作品の行の絵を 64px に（題名を広く）");
}

export async function runUiV445Tests() {
  runAlertTests();
  await runHtmlTests();
  await runSeichiChipTests();
  runPerfTests();
  await runCssTests();
}
