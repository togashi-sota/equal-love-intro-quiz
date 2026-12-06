// 聖地巡礼モード「この場面を再現する」の、参考の場面を半透明で重ねたカメラ（2026-12-03 UX v2 第3段階）。
// 写真の画面（js/seichiPhotoScreen.js）を開いたときだけ読み込む。
//
// 【守ること】
// ・カメラの映像だけを使う（getUserMedia の video だけ。音声は使わない）。音楽のコード・navigator.audioSession には触らない
// ・撮るときに保存するのはカメラの写真だけ（重ねた参考の場面の画像は、撮った画像に入れない＝canvas にはカメラの映像だけを描く）
// ・画面を閉じる・撮った・画面が隠れた（別のアプリ・別の画面）ときは、必ずトラックを stop() する（カメラを使いっぱなしにしない）
// ・使えない環境（getUserMedia が無い）・許可されなかったときは onFallback で知らせる（呼び出し側は今の［カメラで撮る（標準のカメラ）］を使う）
// ・アプリ共通のモーダルの形（.modal-overlay・閉じるボタンの id は -close で終わる）：端末の「戻る」で閉じる・浮く［戻る］を出さない

import { permissionSettingsHint } from "./permissionMemory.js"; // 【v441】断られたときの、許可し直す方法（端末ごと）

// 撮り方のコツ（どの場面にも共通。場面ごとのヒントは出演記録の recreate に確かめたことだけを書く）
export const SEICHI_RECREATE_TIPS = [
  "目印（建物・山・手すり・看板など）の位置を、参考の場面と同じ所に合わせる",
  "ズームの倍率（0.5x・1x など）をそろえる。広く写っていれば 0.5x のことが多い",
  "カメラの高さ（しゃがむ・立つ）と向き（縦・横）を合わせる",
  "夜の場面は夜に、昼の場面は昼に撮ると近づく",
  "混んでいる所では短い時間で。ほかの人の顔が写らないようにする",
  "立入禁止の場所・私有地には入らない。お店では許可をもらってから",
];

export function canUseOverlayCamera(mediaDevices) {
  return typeof mediaDevices?.getUserMedia === "function";
}

export function cameraErrorText(error) {
  const name = error?.name ?? "";
  // 【v441】許可し直す方法を端末ごとに。標準のカメラ（<input capture>）は Web の許可が要らないので、いつでも代わりに使える
  if (name === "NotAllowedError" || name === "SecurityError") return `カメラの使用が許可されていません。［カメラで撮る（標準のカメラ）］で撮ってください（端末のカメラの画面で撮ります）。${permissionSettingsHint("camera")}`;
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") return "使えるカメラが見つかりませんでした（ほかのアプリが使っている場合もあります）。［カメラで撮る（標準のカメラ）］で撮ってください。";
  return "カメラを開けませんでした。［カメラで撮る（標準のカメラ）］で撮ってください。";
}

let current = null;

export function isOverlayCameraOpen() {
  return Boolean(current);
}

// 開いているカメラを閉じる（トラックを止める）
export function closeOverlayCamera(reason = "close") {
  if (!current) return;
  const { stream, overlay, video, cleanup, onClose } = current;
  current = null;
  stream?.getTracks?.().forEach((track) => {
    try {
      track.stop();
    } catch {
      // すでに止まっている
    }
  });
  try {
    video.srcObject = null;
  } catch {
    // 古いブラウザ
  }
  cleanup();
  overlay.remove();
  onClose?.(reason);
}

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

// options：{ refUrl（参考の場面の画像の URL。無ければ重ねない）, mediaDevices, onCapture(file), onFallback(message), onClose(reason), playClickSound }
// 戻り値：開けたら true。開けなければ false（onFallback が呼ばれる）
export async function openOverlayCamera({ refUrl = null, mediaDevices, onCapture, onFallback, onClose, playClickSound } = {}) {
  closeOverlayCamera("replace");
  if (!canUseOverlayCamera(mediaDevices)) {
    onFallback?.("この端末のブラウザでは、重ねて撮るカメラを使えません。［カメラで撮る（標準のカメラ）］で撮ってください。");
    return false;
  }
  let stream;
  try {
    stream = await mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  } catch (error) {
    onFallback?.(cameraErrorText(error));
    return false;
  }

  const overlay = el("div", "modal-overlay seichi-camera-overlay");
  overlay.id = "seichi-camera";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "参考の場面を重ねたカメラ");
  const stage = el("div", "seichi-camera-stage");
  const video = el("video", "seichi-camera-video");
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  const ref = refUrl ? el("img", "seichi-camera-ref") : null;
  if (ref) {
    ref.src = refUrl;
    ref.alt = "";
    ref.style.opacity = "0.45";
  }
  const grid = el("div", "seichi-camera-grid");
  grid.setAttribute("aria-hidden", "true");
  stage.append(video);
  if (ref) stage.append(ref);
  stage.append(grid);

  const bar = el("div", "seichi-camera-bar");
  const message = el("p", "seichi-camera-message");
  message.setAttribute("role", "status");
  message.hidden = true;
  if (ref) {
    const label = el("label", "seichi-camera-opacity", "重ねる濃さ");
    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "90";
    range.value = "45";
    range.id = "seichi-camera-opacity";
    range.addEventListener("input", () => {
      ref.style.opacity = String(Number(range.value) / 100);
    });
    label.append(range);
    bar.append(label);
  }
  const shoot = el("button", "seichi-camera-shoot", "撮る");
  shoot.type = "button";
  shoot.id = "seichi-camera-shoot";
  const close = el("button", "seichi-button seichi-button--ghost seichi-camera-close", "閉じる");
  close.type = "button";
  close.id = "seichi-camera-close";
  const buttons = el("div", "seichi-camera-buttons");
  buttons.append(close, shoot);
  bar.append(buttons);
  const note = el("p", "seichi-camera-note", ref ? "参考の場面を重ねています。保存するのはカメラの写真だけです（参考の場面は入りません）。" : "参考の場面を選ぶと、半透明で重ねて撮れます。");
  overlay.append(stage, bar, message, note);
  document.body.append(overlay);

  const onVisibility = () => {
    if (document.visibilityState === "hidden") closeOverlayCamera("hidden");
  };
  const onPageHide = () => closeOverlayCamera("hidden");
  const onKey = (event) => {
    if (event.key === "Escape") closeOverlayCamera("close");
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  overlay.addEventListener("keydown", onKey);
  current = {
    stream,
    overlay,
    video,
    onClose,
    cleanup: () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    },
  };

  try {
    video.srcObject = stream;
    await video.play?.();
  } catch {
    // 自動で再生できないブラウザ：映像は出ないことがあるが、閉じる・標準のカメラは使える
  }

  close.addEventListener("click", () => {
    playClickSound?.();
    closeOverlayCamera("close");
  });
  shoot.addEventListener("click", async () => {
    playClickSound?.();
    const file = await captureVideoFrame(video);
    if (!file) {
      message.hidden = false;
      message.textContent = "カメラの準備ができていません。少し待ってから、もう一度［撮る］を押してください。";
      return;
    }
    closeOverlayCamera("captured");
    onCapture?.(file);
  });
  shoot.focus({ preventScroll: true });
  return true;
}

// 映像の今の1コマを JPEG にする（カメラの映像だけを描く。参考の場面は描かない）。準備ができていなければ null
export async function captureVideoFrame(video, { waitMs = 2500 } = {}) {
  const start = Date.now();
  while ((!video.videoWidth || !video.videoHeight) && Date.now() - start < waitMs) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (!video.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) return null;
  return new File([blob], "camera.jpg", { type: "image/jpeg" });
}
