// YouTube公式のサムネイル画像を使った「MVサムネイル」表示を、複数の画面（収録曲一覧・
// ＝LOVEについてページの合同楽曲カード等）で共通して使うためのファイル（2026-08-25新設）。
//
// 【設計方針】画像ファイル自体はアプリ側に一切保存せず、YouTube公式のサムネイルURL
// （img.youtube.com/vi/{videoId}/…）をそのまま参照するだけにする（著作権保護のための
// 既存方針、収録曲一覧のMVサムネイルと同じ考え方）。
// 「同じ構造の楽曲カードを追加するときにも使い回せる形にしたい」という本人指示のとおり、
// youtubeUrlを渡すだけでサムネイル付きリンク要素を組み立てられる関数として切り出した。

import { buildImageFallback, watchImageFailure } from "./imageFallback.js";
import { canLoadYoutubeMedia } from "./youtubeConsentState.js";

// youtubeUrl（例："https://www.youtube.com/watch?v=xxxx"）から動画IDだけを取り出す。
// 形式が想定と違う場合はnullを返し、呼び出し側でサムネイル表示自体をスキップする。
export function extractYoutubeVideoId(youtubeUrl) {
  try {
    return new URL(youtubeUrl).searchParams.get("v");
  } catch {
    return null;
  }
}

// MVサムネイル付きのリンク要素（<a class="track-mv-thumb">）を組み立てる。
// youtubeUrlの形式が不正、または動画IDが取り出せない場合はnullを返す（呼び出し側は
// appendChildしない、という判断をこの戻り値で行う）。
// 画像の読み込みに失敗した場合（オフライン等）は、リンク要素自体を自動的に非表示にする。
// 【2026-12-15 v451 review】隠すつもりの hidden が CSS の display: block に負けて隠れず、壊れた画像の印が出ていた。
//   今は、曲名（options.title）を渡す画面（曲名が近くに出ている所）では、種類の分かる小さな代わりの表示に替える（リンクはそのまま押せる）。
//   曲名が無ければ今までどおり隠す（css/reviewFlow.css で hidden を効かせた）。YouTube の「画像なし」の絵（動画が消えた）も同じ扱い。
//
// options.ariaLabel: リンクのaria-label（例：「◯◯のMVを見る」）
// options.title: 代わりの表示に出す曲名（省略可）／options.kindLabel: 種類（例：「MV」。省略時は「MV」）
// options.failMode: "hide" なら、読めないときに代わりの表示を出さず隠す（すぐ近くに同じ行き先のボタンがある画面用。v452 ux）
// options.onBeforeNavigate: サムネイルをタップした瞬間に呼ぶコールバック（省略可）。
//   収録曲一覧では、試聴中の音とMVの音が重ならないよう試聴を止める用途で使う。
// options.canLoadMedia: YouTube の画像を読んでよいか（省略時は同意の状態。テストで差し替える）
// 【v467 pp14】YouTube の機能に同意する前は、画像を作らない（null）。動画 ID は songs.js などに自分たちで登録したもの
//   （YouTube API のデータではない）だが、その ID から画像を読むのは YouTube（img.youtube.com）への通信なので、同意のあとだけにする。
//   呼び出し側（楽曲一覧・＝LOVEについて）は、すぐ下に同じ行き先の［MVを見る］があるので、画像が無くても使える。
export function buildMvThumbnailElement(youtubeUrl, options = {}) {
  const videoId = extractYoutubeVideoId(youtubeUrl);
  if (!videoId) return null;
  const canLoad = typeof options.canLoadMedia === "function" ? options.canLoadMedia : canLoadYoutubeMedia;
  if (!canLoad()) return null;

  const thumbLink = document.createElement("a");
  thumbLink.className = "track-mv-thumb";
  thumbLink.href = youtubeUrl;
  thumbLink.target = "_blank";
  thumbLink.rel = "noopener noreferrer";
  if (options.ariaLabel) {
    thumbLink.setAttribute("aria-label", options.ariaLabel);
  }
  if (typeof options.onBeforeNavigate === "function") {
    thumbLink.addEventListener("click", options.onBeforeNavigate);
  }

  const thumbImg = document.createElement("img");
  thumbImg.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  thumbImg.alt = "";
  thumbImg.loading = "lazy";
  watchImageFailure(thumbImg, () => {
    // 【v452 ux・本人の指示 §19】すぐ下に同じ行き先の［MVを見る］がある画面（楽曲一覧・＝LOVEについて）は、
    // 代わりの箱（SE で高さ 約87px）を出さずに隠す（failMode: "hide"）。箱は「画像を読み込めません」（v475a までは「画像を表示できません」）と言うだけで、
    // 押した先は下のボタンと同じだった。隠せば行が短くなり、曲名・ボタンが近づく（v452\ux の比較）
    if (!options.title || options.failMode === "hide") {
      thumbLink.hidden = true;
      return;
    }
    thumbLink.classList.add("is-fallback");
    // 曲名はすぐ上の行に大きく出ているので、箱の中は種類（MV など）と理由だけ（SE の狭い箱でも折れずに読める）。
    // 曲名は読み上げ（aria-label）に残る
    thumbLink.replaceChildren(
      // 【v475b seichi 本人の依頼 §5】「画像を表示できません」→「画像を読み込めません」（アプリの中の読み込みの失敗の言い方に揃えた。字数は同じ）
      buildImageFallback({ title: options.kindLabel ?? "MV", kind: "画像を読み込めません", doc: thumbLink.ownerDocument })
    );
  });
  thumbLink.appendChild(thumbImg);

  return thumbLink;
}
