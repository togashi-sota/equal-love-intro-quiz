// 【v445 ui】開いてすぐ［スタート］が見えるホーム（v443 REVIEW_STATUS の M2）
// ・［スタート］は出題数・カテゴリの上（イントロクイズの見出しと「5問・表題のみ　ベスト」の行のすぐ下）
// ・音源が1曲も無いときの黄色い案内（「まず音源・歌詞を取り込もう」）は上に出さない（［スタート］の所が［音源を取り込む］になる）。
//   バックアップの警告は今までどおり上に出す
// ・背の低い画面・横向きで、上の物を小さくする（押せる所の高さは 44px 以上のまま。入口は外さない）
import { assertEqual } from "./test-utils.js";
import { buildHomeDataAlert, describeIntroPool, isHomeDataAlertShownAtTop } from "../js/homeScreen.js";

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

export async function runHomeStartV445Tests() {
  runAlertTests();
  await runHtmlTests();
}
