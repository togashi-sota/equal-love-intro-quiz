// 【2026-12-05 v438 軽さ（4G・5G）と端末】の決まりが、あとで知らないうちに戻らないように確かめる。
// 測った数と理由：C:\EqualLove-ai-lab\v438\perf\NOTES.md
import { assertEqual } from "./test-utils.js";
import { mutationsAddOrRemoveOverlay } from "../js/scrollLock.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

export async function runV438PerfTests() {
  console.log("--- v438 軽さと端末 ---");
  const [sw, html, style, songlist, guide, main, homeCss] = await Promise.all(
    ["sw.js", "index.html", "css/style.css", "js/songlist.js", "guide-data-pack.html", "js/main.js", "css/homeRenewal.css"].map(fetchText)
  );

  // 1. 事前保存：取り直さず確かめる（no-cache）。全部そろわなければ入れない（addAll）のはそのまま
  assertEqual(sw.includes('new Request(url, { cache: "no-cache" })') && !sw.includes('cache: "reload"'), true, "SW：事前保存は no-cache（変わっていないファイルは 304 で済む・古い版は混ざらない）");
  assertEqual(/cache\.addAll\(APP_SHELL_FILES\.map/.test(sw), true, "SW：事前保存は今までどおり addAll（全部そろったときだけ）");

  // 2. 新しい箱：聖地の場所の写真・文字の形。版の更新で消さない
  assertEqual(sw.includes('const SEICHI_PHOTO_CACHE_NAME = "equal-love-seichi-photos"') && sw.includes('const FONT_CACHE_NAME = "equal-love-fonts"'), true, "SW：聖地の写真・文字の形の箱");
  assertEqual(/key !== SEICHI_PHOTO_CACHE_NAME && key !== FONT_CACHE_NAME( && key !== FIREBASE_SDK_CACHE_NAME)?[;)]/.test(sw), true, "SW：版の更新で、写真・文字の形の箱は消さない");
  assertEqual(/SEICHI_PHOTO_URL_PATTERN = \/\\\/assets\\\/seichi-photos\\\//.test(sw), true, "SW：写真の箱に入れるのは assets/seichi-photos/ だけ（利用者の写真は入れない）");
  assertEqual(/twitter|ytimg|openstreetmap/.test(sw.slice(sw.indexOf("function isFontRequest"), sw.indexOf("async function fontCacheFirst"))), false, "SW：文字の形の箱は Google Fonts だけ（YouTube・地図・X はためない約束のまま）");
  // 【2026-12-06 v439】Google Fonts は読まなくなった（アプリと同じ場所のフォントの分を読む）。詳しい確かめは tests/v439Fonts.test.js
  assertEqual(/fonts\.googleapis\.com/.test(html) === false && html.includes('href="css/fonts.css"'), true, "フォント：アプリと同じ場所の CSS を読む（Google Fonts へは行かない）");

  // 3. 画像：Android の手順の画像は WebP（1枚 1MB → 10KB 前後）
  assertEqual(["datapack-android-step-zip-preview.webp", "datapack-android-step-recent-files.webp"].every((name) => sw.includes(`"./assets/images/guide/${name}"`) && guide.includes(`assets/images/guide/${name}`)), true, "画像：Android の手順の画像は WebP（事前保存と手順のページ）");
  assertEqual(/datapack-android-step-[a-z-]+\.png/.test(sw + guide), false, "画像：大きい PNG はもう使わない");
  const sizes = await Promise.all(["datapack-android-step-zip-preview.webp", "datapack-android-step-recent-files.webp"].map(async (name) => (await (await fetch(`assets/images/guide/${name}`, { cache: "no-store" })).blob()).size));
  assertEqual(sizes.every((size) => size > 1000 && size < 80 * 1024), true, `画像：手順の画像は 80KB 未満（${sizes.join("・")} バイト）`);

  // 4. 起動時：質問AI は押したときに読む・収録曲一覧は手が空いたとき／開いたときに組み立てる
  assertEqual(/^import [^;]*from "\.\/qaScreen\.js";/m.test(main), false, "起動時：質問AI の画面を直接読まない");
  assertEqual(songlist.includes("requestIdleCallback") && songlist.includes('if (screenName === "songlist") ensureSongListRendered();'), true, "起動時：収録曲一覧は手が空いたとき・開いたときに組み立てる");
  assertEqual(["export function refreshAllFavoriteButtons() {\n  ensureSongListRendered();", "export function resetSongListToDefaultView(initialTab = \"all\") {\n  ensureSongListRendered();"].every((text) => songlist.includes(text)), true, "収録曲一覧：一覧を使う関数は、先に組み立てる");

  // 5. 指の端末では、ページ全体の枠のすりガラスをやめる（大きすぎる層で白くなる・重くなるのを防ぐ）
  assertEqual(/@media \(hover: none\) \{\s*\.game-frame \{\s*-webkit-backdrop-filter: none;\s*backdrop-filter: none;/.test(style), true, "端末：スマホ・タブレットでは枠の backdrop-filter を外す");

  // 6. 共通の部品：あとから足して取り除くモーダルでも、画面の固定を戻す
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  assertEqual(mutationsAddOrRemoveOverlay([{ addedNodes: [], removedNodes: [overlay] }]), true, "画面の固定：モーダルを取り除いたら見直す");

  // 7. 浮く［戻る］の見出しの帯
  assertEqual(homeCss.includes(".floating-back-bar {") && homeCss.includes(".floating-back-bar.is-shown {"), true, "浮く［戻る］：後ろに見出しの帯");

  // 8. 日本語の折り返し：見出し・ボタン・太字の題で、最後の行に1文字だけ残さない（text-wrap: pretty）
  assertEqual(/h1, h2, h3, h4, button, summary, b, strong, \.seichi-card-name \{\s*text-wrap: pretty;/.test(homeCss), true, "端末：見出し・ボタンは text-wrap: pretty");
}
