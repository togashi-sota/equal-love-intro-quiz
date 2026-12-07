// 【2026-12-05 v438 新設】試験版（プレビュー）の印（js/previewBuild.js・js/previewBuildUi.js）のテスト。
// いちばん大事なのは「本番では印が無く、今までと何も変わらない」こと：
//   ・リポジトリの index.html に印が無い（印は PC の試験用の配信が配るときにだけ書き足す）
//   ・印が無ければ、Firebase の設定は本番のものをそのまま使い、匿名ログインも今までどおり始める
//   ・試験版の札（js/previewBuildUi.js）は、印が無ければ画面を何も変えない
// 試験版のときは、本番の Firebase の値を1つも使わず・ログインせず・データベースにもつながないこと、札と説明が出ることを確かめる。
import { assertEqual } from "./test-utils.js";
import {
  PREVIEW_BUILD,
  PREVIEW_BUILD_META_NAME,
  PREVIEW_OFFLINE_FIREBASE_CONFIG,
  parsePreviewBuild,
  readPreviewBuild,
  chooseFirebaseConfig,
  shouldStartAnonymousSignIn,
} from "../js/previewBuild.js";
import {
  initPreviewBuildUi,
  buildPreviewHomeCardLines,
  PREVIEW_UNAVAILABLE_SCREEN_IDS,
  PREVIEW_UNAVAILABLE_SECTION_IDS,
  PREVIEW_UNAVAILABLE_TEXT,
} from "../js/previewBuildUi.js";

const SAMPLE_CONTENT = JSON.stringify({
  kind: "equal-love-preview",
  label: "v438 候補",
  version: "v438",
  commit: "abc1234",
  servedAt: "2026-12-05T20:05:00+09:00",
});

function docWithMeta(content) {
  const doc = document.implementation.createHTMLDocument("t");
  if (content !== undefined) {
    const meta = doc.createElement("meta");
    meta.setAttribute("name", PREVIEW_BUILD_META_NAME);
    meta.setAttribute("content", content);
    doc.head.append(meta);
  }
  return doc;
}

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : "";
}

function runParseTests() {
  const parsed = parsePreviewBuild(SAMPLE_CONTENT);
  assertEqual(
    parsed && [parsed.kind, parsed.label, parsed.version, parsed.commit, parsed.servedAt, Object.isFrozen(parsed)],
    ["equal-love-preview", "v438 候補", "v438", "abc1234", "2026-12-05T20:05:00+09:00", true],
    "試験版の印：正しい形の印を読める（変えられない形で返す）"
  );
  assertEqual(
    [
      parsePreviewBuild(""),
      parsePreviewBuild("{壊れた"),
      parsePreviewBuild("[]"),
      parsePreviewBuild("null"),
      parsePreviewBuild(JSON.stringify({ kind: "other", label: "x" })),
      parsePreviewBuild(undefined),
    ],
    [null, null, null, null, null, null],
    "試験版の印：空・壊れた JSON・配列・別の種類の印は、試験版と見なさない（null）"
  );
  const long = parsePreviewBuild(JSON.stringify({ kind: "equal-love-preview", label: "あ".repeat(200) }));
  assertEqual([long.label.length, long.version], [80, ""], "試験版の印：長すぎる文字は 80 文字で切る・無い項目は空");
  assertEqual(parsePreviewBuild(JSON.stringify({ kind: "equal-love-preview" })).label, "試験版", "試験版の印：名前が無ければ「試験版」");
  assertEqual(
    [readPreviewBuild(docWithMeta(SAMPLE_CONTENT))?.commit, readPreviewBuild(docWithMeta()), readPreviewBuild(docWithMeta("x")), readPreviewBuild(null)],
    ["abc1234", null, null, null],
    "試験版の印：ページの meta から読む（meta が無い・壊れている・document が無いときは null）"
  );
}

async function runProductionUnchangedTests() {
  // tests.html（本番と同じく印の無いページ）では、印は null
  assertEqual(PREVIEW_BUILD, null, "本番と同じ：印の無いページでは PREVIEW_BUILD は null");

  const indexHtml = await fetchText("index.html");
  assertEqual(
    [indexHtml.length > 10000, indexHtml.includes(PREVIEW_BUILD_META_NAME), indexHtml.includes("equal-love-preview")],
    [true, false, false],
    "本番と同じ：リポジトリの index.html には試験版の印が無い（印は試験用の配信が配るときだけ書き足す）"
  );

  const productionConfig = { apiKey: "prod", databaseURL: "https://prod.example" };
  assertEqual(chooseFirebaseConfig(productionConfig, null) === productionConfig, true, "本番と同じ：印が無ければ、Firebase の設定は本番のものをそのまま使う（同じもの）");
  assertEqual(
    [
      shouldStartAnonymousSignIn({ isTestRunner: false, previewBuild: null }),
      shouldStartAnonymousSignIn({ isTestRunner: true, previewBuild: null }),
      shouldStartAnonymousSignIn({ isTestRunner: false, previewBuild: parsePreviewBuild(SAMPLE_CONTENT) }),
    ],
    [true, false, false],
    "匿名ログイン：本番は今までどおり始める／自動テストと試験版では始めない"
  );

  const mainSource = await fetchText("js/main.js");
  assertEqual(
    [/import \{ initPreviewBuildUi \} from "\.\/previewBuildUi\.js";/.test(mainSource), (mainSource.match(/initPreviewBuildUi\(PREVIEW_BUILD\)/g) ?? []).length],
    [true, 1],
    "main.js：起動のときに1回だけ initPreviewBuildUi(PREVIEW_BUILD) を呼ぶ（本番では PREVIEW_BUILD が null なので何もしない）"
  );

  const clientSource = await fetchText("js/firebaseClient.js");
  assertEqual(
    [
      clientSource.includes("initializeApp(chooseFirebaseConfig(firebaseConfig, OFFLINE_MODE))"),
      clientSource.includes("OFFLINE_MODE ? initializeAuth(app, { persistence: inMemoryPersistence }) : getAuth(app)"),
      clientSource.includes("if (OFFLINE_MODE) goOffline(database);"),
      clientSource.includes("shouldStartAnonymousSignIn({ isTestRunner: IS_TEST_RUNNER, previewBuild: OFFLINE_MODE })"),
      // 【v442】OFFLINE_MODE は「試験版の印」か「PC の試験用の配信（js/firebaseConnectionGuard.js）」のどちらか
      clientSource.includes("const OFFLINE_MODE = PREVIEW_BUILD ?? (FIREBASE_CONNECTION.connect ? null : FIREBASE_CONNECTION);"),
    ],
    [true, true, true, true, true],
    "firebaseClient.js：印のあるときだけ、つながらない設定・保存しないログイン情報・データベースを切った状態にし、匿名ログインもしない"
  );

  // 試験版の設定に、本番の Firebase の値が1つも入っていない
  const productionValues = ["apiKey", "authDomain", "databaseURL", "projectId", "storageBucket", "messagingSenderId", "appId"]
    .map((key) => new RegExp(`${key}:\\s*"([^"]+)"`).exec(clientSource)?.[1])
    .filter(Boolean);
  const previewText = JSON.stringify(PREVIEW_OFFLINE_FIREBASE_CONFIG);
  assertEqual(
    [productionValues.length, productionValues.filter((value) => previewText.includes(value)), previewText.includes("equal-love-intro-quiz")],
    [7, [], false],
    "試験版の Firebase の設定には、本番の値（API キー・データベースの住所・プロジェクトなど）が1つも入っていない"
  );
  const hosts = [PREVIEW_OFFLINE_FIREBASE_CONFIG.authDomain, new URL(PREVIEW_OFFLINE_FIREBASE_CONFIG.databaseURL).hostname, PREVIEW_OFFLINE_FIREBASE_CONFIG.storageBucket];
  assertEqual(
    [hosts.every((host) => host.endsWith(".invalid")), Object.isFrozen(PREVIEW_OFFLINE_FIREBASE_CONFIG), chooseFirebaseConfig({ apiKey: "prod" }, parsePreviewBuild(SAMPLE_CONTENT)) === PREVIEW_OFFLINE_FIREBASE_CONFIG],
    [true, true, true],
    "試験版の Firebase の設定：住所はどれも名前の引けない .invalid・変えられない・印があればこちらを使う"
  );
}

function buildFakeAppDocument() {
  const doc = document.implementation.createHTMLDocument("＝LOVEイントロクイズ");
  const theme = doc.createElement("meta");
  theme.setAttribute("name", "theme-color");
  theme.setAttribute("content", "#ff6fa8");
  doc.head.append(theme);
  doc.body.innerHTML = `
    <section id="start-screen"><div class="home-topbar">プレイヤー</div><button id="app-search-link">さがす</button></section>
    <section id="online-battle-entry-screen"><div class="list-header"><h2>オンライン対戦</h2></div><p>本文</p></section>
    <section id="fan-profiles-screen"><p>見出しなし</p></section>
    <details id="device-transfer-section"><summary>機種変更</summary><div>中身</div></details>`;
  return doc;
}

async function runUiTests() {
  const plain = buildFakeAppDocument();
  const before = plain.documentElement.outerHTML;
  assertEqual(
    [initPreviewBuildUi(null, plain), plain.documentElement.outerHTML === before],
    [{ applied: false, notices: 0 }, true],
    "試験版の札：印が無ければ、画面を何も変えない"
  );

  const build = parsePreviewBuild(SAMPLE_CONTENT);
  const doc = buildFakeAppDocument();
  const first = initPreviewBuildUi(build, doc);
  const entry = doc.getElementById("online-battle-entry-screen");
  const fan = doc.getElementById("fan-profiles-screen");
  const transfer = doc.getElementById("device-transfer-section");
  assertEqual(
    [
      first,
      doc.documentElement.dataset.previewBuild,
      doc.title,
      doc.querySelector('meta[name="theme-color"]').getAttribute("content"),
      entry.children[1].className,
      entry.children[1].textContent === PREVIEW_UNAVAILABLE_TEXT,
      fan.firstElementChild.className,
      transfer.children[1].className,
      doc.getElementById("start-screen").children[1].id,
      Boolean(doc.getElementById("preview-build-badge")),
      Boolean(doc.getElementById("preview-build-stripe")),
      Boolean(doc.getElementById("preview-build-style")),
    ],
    [
      { applied: true, notices: 3 },
      "on",
      "［試験版］＝LOVEイントロクイズ",
      "#7d6cf2",
      "preview-build-notice",
      true,
      "preview-build-notice",
      "preview-build-notice",
      "preview-build-home-card",
      true,
      true,
      true,
    ],
    "試験版の札：見出しの下・折りたたみの見出しの下・ホームのプレイヤーの帯の下に説明が入り、右上の札と上の帯が出る"
  );
  const second = initPreviewBuildUi(build, doc);
  assertEqual(
    [second.notices, doc.querySelectorAll(".preview-build-notice").length, doc.querySelectorAll("#preview-build-home-card").length, doc.title],
    [0, 3, 1, "［試験版］＝LOVEイントロクイズ"],
    "試験版の札：2回呼んでも重ねて出さない"
  );
  const homeText = doc.getElementById("preview-build-home-card").textContent;
  assertEqual(
    [homeText.includes("試験版（v438 候補）"), homeText.includes("本番のアプリとは別の保存場所"), homeText.includes("本番の Firebase につながない"), homeText.includes("v438・abc1234")],
    [true, true, true, true],
    "試験版の札：ホームのカードに、名前・別の保存場所・使えない機能の理由・配った版が出る"
  );
  assertEqual(buildPreviewHomeCardLines(parsePreviewBuild(JSON.stringify({ kind: "equal-love-preview" }))).details, "", "試験版の札：版の情報が無ければ「配信：」の行を出さない");

  // 本物の index.html の画面に、説明を入れる場所が全部ある（画面の id が変わったら気づけるように）
  const realDoc = new DOMParser().parseFromString(await fetchText("index.html"), "text/html");
  const missing = [...PREVIEW_UNAVAILABLE_SCREEN_IDS, ...PREVIEW_UNAVAILABLE_SECTION_IDS, "start-screen"].filter((id) => !realDoc.getElementById(id));
  const applied = initPreviewBuildUi(build, realDoc);
  assertEqual(
    [missing, applied.notices, Boolean(realDoc.querySelector("#start-screen > .home-topbar + #preview-build-home-card"))],
    [[], PREVIEW_UNAVAILABLE_SCREEN_IDS.length + PREVIEW_UNAVAILABLE_SECTION_IDS.length, true],
    "試験版の札：本物の index.html の、オンライン対戦・フレンド・ランキングなどの画面とデータ管理の折りたたみに、説明が全部入る"
  );
}

export async function runPreviewBuildTests() {
  console.log("--- 試験版（プレビュー）の印：本番では何も変わらない・試験版では本番の Firebase につながない ---");
  runParseTests();
  await runProductionUnchangedTests();
  await runUiTests();
}
