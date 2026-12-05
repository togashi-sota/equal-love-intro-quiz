// v438 UX（その他）のテスト（2026-12-06）：写真を保存できない画面の見分け（I-22）・まとめて保存の時間切れ・
// 質問AI の近くの聖地（I-07）・二重かぎかっこ（I-19）・データを入れる画面へのボタン（I-11）・色の読み上げ名（I-20）
import { assertEqual } from "./test-utils.js";
import { probeBlobStorage, isStorageUnavailable, PROBE_DB_NAME } from "../js/storageProbe.js";
import { createPhotoStudioStore, createMemoryStudioBackend, studioStoreErrorText } from "../js/photoStudioStore.js";
import { importFilesToAlbum, importResultText } from "../js/photoStudioImport.js";
import { photoStoreErrorText, createSeichiPhotoStore, createMemoryPhotoBackend } from "../js/seichiPhotoStore.js";
import { attachPhoneSaveFallback, phoneResultText } from "../js/photoExport.js";
import { isValidQaAction, qaActionToTarget, buildQaActions } from "../js/qaActions.js";
import { answerQuestion, tidyDoubleQuotes, prepareQaSearch } from "../js/qaEngine.js";
import { quoteTitle } from "../js/qaSeichiAsk.js";
import { showDataImportPrompt, watchDataImportMessages, mentionsDataImport, DATA_IMPORT_EVENT } from "../js/dataImportPrompt.js";
import { swatchColorName, COLOR_SWATCHES, BG_SWATCHES } from "../js/photoFrameEditor.js";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function runStorageProbeTests() {
  console.log("--- v438 I-22 写真を保存できない画面の見分け ---");
  assertEqual(await probeBlobStorage({ indexedDB: null, fresh: true }), "no-idb", "IndexedDB が無い → no-idb");
  if (globalThis.indexedDB) {
    const result = await probeBlobStorage({ fresh: true });
    assertEqual(result, "ok", "ふつうのブラウザでは写真（Blob）を入れられる");
    if (indexedDB.databases) assertEqual((await indexedDB.databases()).some((db) => db.name === PROBE_DB_NAME), false, "調べたデータベースは残さない");
  }
  assertEqual([isStorageUnavailable("no-blob"), isStorageUnavailable("no-idb"), isStorageUnavailable("unknown"), isStorageUnavailable("ok")], [true, true, false, false], "分からないときは環境のせいにしない");

  // 書き込みに失敗 → 調べて「この画面では保存できない」なら unavailable（もう一度を勧めない・スマホへの保存へ案内）
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
  const images = { blob, thumb: blob, width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 };
  const failing = { ...createMemoryStudioBackend(), persistent: true, write: async () => { throw new Error("error"); } };
  const unavailableStore = createPhotoStudioStore(failing, { probeStorage: async () => "no-blob" });
  let code = "";
  try {
    await unavailableStore.addWork({ kind: "frame", settings: {}, albumId: "other" }, [images], { thumb: blob, thumbWidth: 10, thumbHeight: 10 });
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "unavailable", "環境のために入らない → unavailable");
  const text = studioStoreErrorText({ code: "unavailable" });
  assertEqual([text.includes("プライベートブラウズ"), text.includes("スマホに保存"), text.includes("消えていません"), /もう一度(試|お試)/.test(text)], [true, true, true, false], "unavailable の文：理由・スマホへの保存・作品は残る・もう一度を勧めない");
  const flaky = createPhotoStudioStore(failing, { probeStorage: async () => "ok" });
  code = "";
  try {
    await flaky.addWork({ kind: "frame", settings: {}, albumId: "other" }, [images], { thumb: blob, thumbWidth: 10, thumbHeight: 10 });
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "write", "たまたまの失敗はいままでどおり write（もう一度で入ることがある）");
  assertEqual(photoStoreErrorText({ code: "unavailable" }).includes("プライベートブラウズ"), true, "聖地巡礼の写真も同じ言い方");
  const seichiStore = createSeichiPhotoStore({ ...createMemoryPhotoBackend(), persistent: true, put: async () => { throw new Error("error"); }, write: async () => { throw new Error("error"); } }, { probeStorage: async () => "no-blob" });
  code = "";
  try {
    await seichiStore.add({ spotId: "yokohama-arena", date: "2026-12-06", memo: "" }, images);
  } catch (error) {
    code = error.code;
  }
  assertEqual(code, "unavailable", "聖地巡礼の写真：環境のために書けないときは unavailable");

  // まとめて保存：unavailable は1件目で止めて、同じ失敗を並べない。時間切れの1件は飛ばして最後の結果まで進む
  const files = [1, 2, 3].map((n) => new File([new Uint8Array([n])], `${n}.jpg`, { type: "image/jpeg" }));
  const opts = { processPhoto: async () => images, readDate: async () => null, hash: async (file) => `s-${(await file.arrayBuffer()).byteLength}-${file.name.replace(/\D/g, "")}0000` };
  const stopped = await importFilesToAlbum(files, unavailableStore, {}, opts);
  assertEqual([stopped.unavailable, stopped.failed.length, stopped.saved.length], [true, 1, 0], "この画面では保存できない：1件目で止める");
  const resultText = importResultText(stopped);
  assertEqual([resultText.includes("3件は保存していません"), resultText.includes("そのまま残っています"), resultText.includes("保存しました")], [true, true, false], "結果の文：保存していない数・元の写真は残る・成功と言わない");
  const goodStore = createPhotoStudioStore(createMemoryStudioBackend());
  let calls = 0;
  const slow = await importFilesToAlbum(files, goodStore, {}, { ...opts, fileTimeoutMs: 50, processPhoto: async () => ((calls += 1) === 2 ? new Promise(() => {}) : images) });
  assertEqual([slow.saved.length, slow.failed.length, slow.failed[0]?.reason.includes("時間がかかりすぎた")], [2, 1, true], "返ってこない1件は時間切れで飛ばし、残りは保存して結果へ");

  // スマホへ渡すボタン（共通の部品）：1つだけ置く
  const anchor = document.createElement("p");
  document.body.append(anchor);
  attachPhoneSaveFallback(anchor, blob, "uxo-test-fallback");
  attachPhoneSaveFallback(anchor, blob, "uxo-test-fallback");
  assertEqual([document.querySelectorAll("#uxo-test-fallback").length, Boolean(document.getElementById("uxo-test-fallback-button"))], [1, true], "スマホへ渡すボタンは1つだけ");
  document.getElementById("uxo-test-fallback")?.remove();
  anchor.remove();
  assertEqual(phoneResultText({ method: "shared" }).includes("確かめてください"), true, "共有シートのあとは成功と断定しない");
}

async function runQaNearTests() {
  console.log("--- v438 I-07 質問AI の近くの聖地 ---");
  const near = { type: "open", screen: "seichiSearch", params: { near: true }, label: "近くの聖地の一覧を開く" };
  assertEqual([isValidQaAction(near), JSON.stringify(qaActionToTarget(near))], [true, JSON.stringify({ kind: "seichiSearch", near: true })], "近くの一覧の案内は正しい形");
  assertEqual(isValidQaAction({ ...near, params: { near: true, query: "東京" } }), false, "near と言葉を混ぜない");
  assertEqual(isValidQaAction({ ...near, params: { near: "yes" } }), false, "near は true だけ");
  await prepareQaSearch().catch(() => {});
  const ask = (q) => answerQuestion(q, { today: "2026-12-06", withSources: true });
  ["近くの聖地は？", "この近くの聖地", "近くにある聖地", "近所にロケ地ある？"].forEach((q) => {
    const a = ask(q);
    assertEqual([a.status, a.actions?.[0]?.params?.near, /現在地を使いません/.test(a.text)], ["answer", true, true], `「${q}」→ 近くの聖地の一覧へ（質問AI は現在地を使わない）`);
  });
  const tokyo = ask("東京の近くの聖地は？");
  assertEqual([tokyo.text.includes("東京ディズニーリゾート"), tokyo.text.includes("東京都の聖地"), tokyo.actions?.[0]?.params?.area], [false, true, "東京都"], "「東京の近く」は東京都で探す（千葉県の東京ディズニーリゾートを出さない）");
  const makuhari = ask("幕張周辺の聖地");
  assertEqual(makuhari.actions?.[0]?.params?.query, "幕張", "都道府県でない地名は今までどおり名前で探す");
  assertEqual(buildQaActions({ status: "answer", intent: "x" }, { question: "近くのカフェは？" }).length, 0, "聖地の質問でなければ案内しない");

  console.log("--- v438 I-19 二重かぎかっこ ---");
  assertEqual([tidyDoubleQuotes("MV：「「ドライブ デート 都内」」"), tidyDoubleQuotes("「A」「B」"), tidyDoubleQuotes(null)], ["MV：「ドライブ デート 都内」", "「A」「B」", null], "「「…」」だけを直す");
  assertEqual([quoteTitle("「君と私の歌」"), quoteTitle("夢の続き")], ["「君と私の歌」", "「夢の続き」"], "曲名のかぎかっこ");
  assertEqual(/「「/.test(ask("東京の近くの聖地は？").text), false, "聖地の答えに二重のかぎかっこが無い");
}

async function runDataImportPromptTests() {
  console.log("--- v438 I-11 データを入れる画面へのボタン ---");
  assertEqual([mentionsDataImport("ホームの「データを追加・更新」から追加してください"), mentionsDataImport("曲が足りません")], [true, false], "案内の文の見分け");
  const message = document.createElement("p");
  message.id = "uxo-test-message";
  message.hidden = true;
  document.body.append(message);
  const stop = watchDataImportMessages([message]);
  message.textContent = "音源がありません。ホームの「データを追加・更新」から追加してください。";
  message.hidden = false;
  await tick(10);
  const button = document.getElementById("uxo-test-message-data-prompt-button");
  let opened = 0;
  const onOpen = () => (opened += 1);
  window.addEventListener(DATA_IMPORT_EVENT, onOpen);
  button?.dispatchEvent(new Event("click"));
  window.removeEventListener(DATA_IMPORT_EVENT, onOpen);
  assertEqual([Boolean(button), opened], [true, 1], "案内が出たらボタン・押すとデータの画面を開く出来事");
  message.hidden = true;
  await tick(10);
  assertEqual(Boolean(document.getElementById("uxo-test-message-data-prompt")), false, "案内が消えたらボタンも消える");
  stop();
  message.remove();
  const anchor = document.createElement("div");
  document.body.append(anchor);
  showDataImportPrompt(anchor, { id: "uxo-test-prompt", text: "歌詞が入っていません" });
  showDataImportPrompt(anchor, { id: "uxo-test-prompt", text: "歌詞が入っていません" });
  assertEqual(document.querySelectorAll("#uxo-test-prompt").length, 1, "同じ所に2つ出さない");
  document.getElementById("uxo-test-prompt")?.remove();
  anchor.remove();
}

function runSwatchNameTests() {
  console.log("--- v438 I-20 色の読み上げ名 ---");
  const names = [...COLOR_SWATCHES, ...BG_SWATCHES.filter(Boolean)].map(swatchColorName);
  assertEqual([names.every((name) => !/#/.test(name)), names.includes("そのほかの色"), swatchColorName("#FF6FA3")], [true, false, "ピンク"], "決まった色はすべて日本語の名前");
}

export async function runUxOtherV438Tests() {
  await runStorageProbeTests();
  await runQaNearTests();
  await runDataImportPromptTests();
  runSwatchNameTests();
}
