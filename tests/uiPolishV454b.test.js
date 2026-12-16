// 【2026-12-16 v454 ui3・本人の指示 §11】UI の最後の仕上げ（フォーク分）の回帰テスト。
// ・雑誌の絞り込み：件数の行・0件のときの理由と［条件をすべて解除］・全解除で全件に戻ること（件数の文は前と同じ）。
// ・エラー文：エラーコードや英語を画面に出さず、「何が起きたか＋次にどうするか」を出すこと（js/friendlyErrorText.js）。
// ・センター：「全員」の曲を、全員で歌う「全員曲」と読み違えないよう、表の中に小さな見出しが付くこと。
// ・楽曲一覧：作品の見出しを1行の「…」にせず2行まで見せること・試聴の失敗の文に次の一手があること。
// 画面の部品のテストは document がある所（tests.html）だけで流す。node では文字の関数だけを確かめる。
import { classifyConnectionError, describeConnectionError, hasJapaneseText } from "../js/friendlyErrorText.js";
import { assertEqual } from "./test-utils.js";

const hasDom = typeof document !== "undefined";
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

function runErrorTextTests() {
  assertEqual(classifyConnectionError({ code: "PERMISSION_DENIED" }, { online: true }), "permission", "エラー：権限");
  assertEqual(classifyConnectionError({ message: "Client is offline." }, { online: true }), "offline", "エラー：オフラインの英語の文");
  assertEqual(classifyConnectionError(new Error("x"), { online: false }), "offline", "エラー：端末がオフラインなら電波の案内");
  assertEqual(classifyConnectionError({ code: "TIMEOUT" }, { online: true }), "timeout", "エラー：時間切れ");
  assertEqual(classifyConnectionError(null, { online: true }), "other", "エラー：中身の無いエラーでも落ちない");

  const perm = describeConnectionError({ code: "PERMISSION_DENIED", message: "PERMISSION_DENIED: Permission denied" }, { action: "対戦を始められ", online: true });
  assertEqual(perm.startsWith("対戦を始められませんでした。"), true, "エラー文：何ができなかったかから始める");
  assertEqual(/PERMISSION|permission|ルール|Rules/.test(perm), false, "エラー文：コード・英語・「ルールの設定」を出さない");
  assertEqual(perm.includes("もう一度お試しください"), true, "エラー文：次にどうするか");
  const off = describeConnectionError({ code: "NETWORK_ERROR" }, { action: "比べられ", online: true });
  assertEqual(off, "比べられませんでした。電波の良い場所で、もう一度お試しください。", "エラー文：通信の失敗は電波の案内");
  assertEqual(describeConnectionError(undefined, { online: true }), "処理を完了できませんでした。少し待ってから、もう一度お試しください。", "エラー文：既定の言葉");
  assertEqual([hasJapaneseText("共通曲が0曲のため開始できません"), hasJapaneseText("Permission denied"), hasJapaneseText(undefined)], [true, false, false], "アプリの日本語の理由はそのまま出す（英語は出さない）");
}

async function runSourceTests() {
  // 画面に出していたエラーコード（error.code）を、文に直接入れていないこと
  const recovery = await fetchText("./js/accountRecoveryPanel.js");
  assertEqual(recovery.includes('比べられませんでした（${error?.code'), false, "以前のIDの比較：エラーコードを画面に出さない");
  assertEqual(recovery.includes('describeConnectionError(error, { action: "比べられ" })'), true, "以前のIDの比較：分かる言葉の文");
  const runner = await fetchText("./js/identityMergeRunner.js");
  assertEqual(runner.includes('バックアップを読めませんでした（${error?.code'), false, "バックアップの読み込み：エラーコードを理由の文に入れない");
  const online = await fetchText("./js/onlineBattleScreen.js");
  assertEqual(online.includes("ルールの設定をご確認ください"), false, "オンライン対戦の開始：「ルールの設定」を遊ぶ人に求めない");
  assertEqual(online.includes("hasJapaneseText(error?.message)"), true, "オンライン対戦の開始：アプリの日本語の理由（共通曲0曲など）は前と同じく出す");
  const songlist = await fetchText("./js/songlist.js");
  assertEqual(songlist.includes("音源データを確認してください"), false, "楽曲一覧：試聴の失敗に、何をすればよいか分からない文を出さない");
  assertEqual(songlist.includes("もう一度 ▶ を押してください"), true, "楽曲一覧：試聴の失敗に次の一手");
  const css = await fetchText("./css/style.css");
  const block = css.slice(css.indexOf("/* v454 ui3（§11 フォーク分）"));
  assertEqual(/\.single-group-name \{[^}]*-webkit-line-clamp: 2/.test(block), true, "楽曲一覧：作品の見出しは2行まで（1行の「…」にしない）");
}

function runMagazineTests(mod) {
  const { getMemberMagazines, buildMemberMagazinesSection, isMagazineFilterActive } = mod;
  assertEqual([isMagazineFilterActive({}), isMagazineFilterActive({ kind: "cover" }), isMagazineFilterActive({ year: "2019" }), isMagazineFilterActive({ magazine: "bis" })], [false, true, true, true], "雑誌：条件を選んでいるかの判定");
  const otani = getMemberMagazines("otani-emiri");
  const host = document.createElement("div");
  host.appendChild(buildMemberMagazinesSection("otani-emiri", undefined, "2026-12-16"));
  const sec = host.querySelector('[data-section="magazine"]');
  sec.querySelector(".magazine-all-button").click();
  const panel = sec.querySelector(".magazine-all-panel");
  const clear = panel.querySelector(".magazine-filter-count-row .magazine-filter-clear");
  assertEqual(Boolean(clear), true, "雑誌：件数の行に［条件をすべて解除］");
  assertEqual(clear.hidden, true, "雑誌：条件を選ぶ前は全解除を出さない");
  assertEqual(panel.querySelector(".magazine-filter-count").textContent, `${otani.length}件を表示（全${otani.length}件）`, "雑誌：件数の文は前と同じ形");

  // 0件になる組み合わせを作る（出版社の告知に無い年の表紙）：年の選択肢の中で、表紙が0件の年を探す
  const yearSelect = panel.querySelector("select.magazine-filter-year");
  const kindSelect = panel.querySelector("select.magazine-filter-kind");
  const coverYears = new Set(otani.filter((r) => (r.coverMemberIds ?? []).includes("otani-emiri")).map((r) => r.date.slice(0, 4)));
  const emptyYear = [...yearSelect.options].map((o) => o.value).find((y) => y && !coverYears.has(y));
  const hasCoverKind = [...kindSelect.options].some((o) => o.value === "cover");
  if (emptyYear && hasCoverKind) {
    yearSelect.value = emptyYear;
    yearSelect.dispatchEvent(new Event("change"));
    kindSelect.value = "cover";
    kindSelect.dispatchEvent(new Event("change"));
    assertEqual(panel.querySelectorAll(".magazine-card").length, 0, "雑誌：0件の組み合わせ");
    assertEqual(panel.querySelector(".magazine-empty")?.textContent, "この条件の掲載はありません。", "雑誌：0件の一言は前と同じ");
    assertEqual(Boolean(panel.querySelector(".magazine-empty-hint")), true, "雑誌：0件のときは理由と次の一手");
    assertEqual(panel.querySelector(".magazine-filter-count").classList.contains("is-zero"), true, "雑誌：0件の件数の行に印");
    // 【v455】［条件をすべて解除］は件数の行の1つだけ（0件の所に2つ目を出さない）
    assertEqual(panel.querySelectorAll(".magazine-filter-clear").length, 1, "雑誌：［条件をすべて解除］は1つだけ");
    const topClear = panel.querySelector(".magazine-filter-clear");
    assertEqual(topClear.hidden, false, "雑誌：0件のときも件数の行の［条件をすべて解除］が見える");
    topClear.click();
  } else {
    // データが変わって 0件の組み合わせが無い場合も、全解除が働くことは確かめる
    yearSelect.value = yearSelect.options[1]?.value ?? "";
    yearSelect.dispatchEvent(new Event("change"));
    assertEqual(clear.hidden, false, "雑誌：条件を選ぶと全解除が出る");
    clear.click();
  }
  assertEqual([yearSelect.value, panel.querySelector("select.magazine-filter-magazine").value, kindSelect.value], ["", "", "all"], "雑誌：全解除で3つの条件が初めに戻る");
  assertEqual(panel.querySelectorAll(".magazine-card").length, otani.length, "雑誌：全解除で全件に戻る");
  assertEqual([clear.hidden, panel.querySelector(".magazine-filter-count").classList.contains("is-filtered")], [true, false], "雑誌：全解除のあとはボタンを隠す");
}

async function runCenterTableTests() {
  // centersScreen.js は読み込むと画面の要素を探すので、ここではソースの文で確かめる（数え方は centerChart の既存テスト）
  const source = await fetchText("./js/centersScreen.js");
  assertEqual(source.includes('"ct-singers-label ct-all-label", centerAllShortLabel(entry.song)'), true, "センター表：「全員」のマスに小さな見出し（固定センターなし／アプリの分類）");
  assertEqual(source.includes("全員で歌う「全員曲」とは別の分け方です"), true, "センター：「全員」のマスの説明（読み上げ・長押し）");
}

export async function runUiPolishV454bTests() {
  console.log("\n=== v454 ui3：UI の仕上げ（雑誌の絞り込み・エラー文・センターの全員・作品名の2行） ===");
  runErrorTextTests();
  if (!hasDom) {
    console.log("（node：画面の部品とソースを読むテストは tests.html で流す）");
    return;
  }
  await runSourceTests();
  runMagazineTests(await import("../js/magazinesSection.js"));
  await runCenterTableTests();
}

// node で直接動かしたとき（node tests/uiPolishV454b.test.js）
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("uiPolishV454b.test.js")) {
  runUiPolishV454bTests().then(async () => {
    const { printSummary } = await import("./test-utils.js");
    const { failCount } = printSummary();
    process.exitCode = failCount ? 1 : 0;
  });
}
