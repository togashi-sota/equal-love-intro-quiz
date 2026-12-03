// フレーム・テストに使う「短い見本の動画」をコードで作る（2026-12-03新設）。canvas に描いた図形を MediaRecorder で録るだけ。
// 実在の動画・公式の映像は使わない。音は入れない（音のある動画のテストは、音の有無の印を偽物で確かめる）。
import { makeLiveSampleCanvas } from "./sampleImage.js";

export async function makeSampleVideo({ seconds = 1.5, width = 640, height = 360, fps = 24 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const base = makeLiveSampleCanvas(width, height, { seed: 5 });
  const stream = canvas.captureStream(fps);
  const type = ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((item) => window.MediaRecorder?.isTypeSupported?.(item)) ?? "";
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : {});
  const chunks = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  const done = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start(100);
  const start = performance.now();
  await new Promise((resolve) => {
    const draw = () => {
      const t = (performance.now() - start) / 1000;
      ctx.drawImage(base, 0, 0);
      ctx.fillStyle = "rgba(255, 220, 240, 0.9)";
      ctx.beginPath();
      ctx.arc(((t * 0.6) % 1) * width, height * 0.3, height * 0.06, 0, Math.PI * 2);
      ctx.fill();
      if (t < seconds) requestAnimationFrame(draw);
      else resolve();
    };
    draw();
  });
  recorder.stop();
  await done;
  stream.getTracks().forEach((track) => track.stop());
  return new Blob(chunks, { type: (type || "video/webm").split(";")[0] });
}
