// 聖地巡礼モード「この場面を再現する」の説明の部品（2026-12-03 v3）。場面のページ（js/seichiScreen.js）と
// 再現の流れ（js/seichiPhotoScreen.js）で同じものを使う。DOM を作るだけ（データの文字は textContent）。
//
// ・「この場面の撮り方（確かめた情報）」：出演記録の recreate（timeOfDay・standHint・frameHint・difficulty）がある場面だけ。
//   調べて確かめたことだけが入っている（推測は入れない決まり）。
// ・「撮り方のコツ（一般的な助言）」：どの場面にも共通の助言。上の「確かめた情報」とは、見出し・色ではっきり分ける。
// ・撮る前に何をするかの短い図：参考の場面（公式の動画のサムネイル。読めなければ種類の絵）→ 重ねて目印を合わせて撮る
import { SEICHI_RECREATE_TIME_LABELS, SEICHI_RECREATE_DIFFICULTY_LABELS, SEICHI_RECREATE_DIFFICULTY_MARKS } from "./seichiSchema.js";
import { SEICHI_RECREATE_TIPS } from "./seichiOverlayCamera.js";
import { youtubeVideoIdOf } from "./seichiModel.js";
import { videoThumbElement, artOfKind } from "./seichiArt.js";

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

// recreate の中身を、画面に出す行にする（無い項目は出さない）。DOM に触れない
export function recreateGuideLines(recreate) {
  if (!recreate || typeof recreate !== "object") return [];
  const lines = [];
  if (recreate.timeOfDay && SEICHI_RECREATE_TIME_LABELS[recreate.timeOfDay]) lines.push({ key: "time", label: "時間帯", text: SEICHI_RECREATE_TIME_LABELS[recreate.timeOfDay] });
  if (recreate.standHint) lines.push({ key: "stand", label: "立ち位置", text: recreate.standHint });
  if (recreate.frameHint) lines.push({ key: "frame", label: "画面に入れる物", text: recreate.frameHint });
  if (SEICHI_RECREATE_DIFFICULTY_LABELS[recreate.difficulty]) lines.push({ key: "difficulty", label: "行きやすさ", text: `${SEICHI_RECREATE_DIFFICULTY_MARKS[recreate.difficulty]} ${SEICHI_RECREATE_DIFFICULTY_LABELS[recreate.difficulty]}` });
  return lines;
}

// 「この場面の撮り方（確かめた情報）」。recreate が無い場面は null（出さない）
export function recreateGuideBox(recreate, { id = null } = {}) {
  const lines = recreateGuideLines(recreate);
  if (lines.length === 0) return null;
  const box = el("section", "seichi-recreate-guide");
  if (id) box.id = id;
  box.setAttribute("aria-label", "この場面の撮り方（確かめた情報）");
  box.append(el("p", "seichi-recreate-guide-title", "この場面の撮り方（確かめた情報）"));
  const list = el("dl", "seichi-recreate-guide-list");
  lines.forEach((line) => {
    const dt = el("dt", "", line.label);
    const dd = el("dd", `is-${line.key}`, line.text);
    list.append(dt, dd);
  });
  box.append(list);
  return box;
}

// 「撮り方のコツ（一般的な助言）」（押すと開く）
export function recreateTipsBox({ id = "seichi-recreate-tips" } = {}) {
  const details = el("details", "seichi-recreate-tips");
  details.id = id;
  details.append(el("summary", "", "撮り方のコツ（一般的な助言）"));
  const list = el("ul");
  SEICHI_RECREATE_TIPS.forEach((text) => list.append(el("li", "", text)));
  details.append(list);
  return details;
}

// 撮る前に何をするかの短い図：［参考の場面］→［重ねて、目印を合わせて撮る］
// work：{ videoUrl, kind, timeLabel }（js/seichiScreen.js の getSeichiSpotSummary の works の1件）
export function recreateHowtoFigure(work) {
  const figure = el("div", "seichi-howto");
  figure.setAttribute("aria-hidden", "true");
  const videoId = youtubeVideoIdOf(String(work?.videoUrl ?? "").replace(/&t=\d+s$/, ""));
  const fallback = artOfKind(work?.kind ?? "mv");
  const ref = el("span", "seichi-howto-cell");
  const refPic = videoThumbElement(videoId, { fallback, size: "card", badge: work?.timeLabel ? work.timeLabel : "参考" });
  ref.append(refPic, el("span", "seichi-howto-cap", "① 参考の場面"));
  const arrow = el("span", "seichi-howto-arrow", "→");
  const shoot = el("span", "seichi-howto-cell");
  const frame = el("span", "seichi-howto-frame");
  const ghost = videoThumbElement(videoId, { fallback, size: "card", badge: "" });
  ghost.classList.add("seichi-howto-ghost");
  frame.append(ghost, el("span", "seichi-howto-grid"), el("span", "seichi-howto-shoot", "撮る"));
  shoot.append(frame, el("span", "seichi-howto-cap", "② 重ねて目印を合わせる"));
  figure.append(ref, arrow, shoot);
  return figure;
}
