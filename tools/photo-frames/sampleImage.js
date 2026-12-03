// フレームの見本・テストに使う「ライブ風の見本画像」をコードで作る（2026-12-03新設）。
// 実在の写真・公式の画像は使わない。図形とグラデーションだけ（夜の会場・ステージの光・ピンクの箱のセット・ペンライトの点）。
export function makeLiveSampleCanvas(width = 1080, height = 1440, { seed = 7 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  let state = seed;
  const random = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#1a0b3a");
  sky.addColorStop(0.55, "#3b1460");
  sky.addColorStop(1, "#12061f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // ステージの光
  ctx.globalCompositeOperation = "lighter";
  [[0.2, "#ff5fa2"], [0.5, "#b26bff"], [0.8, "#ff5fa2"]].forEach(([fx, color]) => {
    const g = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    g.addColorStop(0, color + "aa");
    g.addColorStop(1, color + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(fx * width - 10, 0);
    ctx.lineTo(fx * width + 10, 0);
    ctx.lineTo(fx * width + width * 0.18, height * 0.7);
    ctx.lineTo(fx * width - width * 0.18, height * 0.7);
    ctx.fill();
  });
  ctx.globalCompositeOperation = "source-over";
  // ピンクの箱のセット
  const boxY = height * 0.52;
  ctx.fillStyle = "#ff8fbf";
  ctx.fillRect(width * 0.18, boxY, width * 0.64, height * 0.12);
  ctx.fillStyle = "#ffc2dc";
  ctx.fillRect(width * 0.18, boxY, width * 0.64, height * 0.02);
  // 人の形（丸と台形だけ）
  [0.32, 0.5, 0.68].forEach((fx) => {
    const x = fx * width;
    const top = boxY - height * 0.16;
    ctx.fillStyle = "#f6e9ff";
    ctx.beginPath();
    ctx.arc(x, top, width * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x - width * 0.03, top + width * 0.04);
    ctx.lineTo(x + width * 0.03, top + width * 0.04);
    ctx.lineTo(x + width * 0.055, boxY);
    ctx.lineTo(x - width * 0.055, boxY);
    ctx.fill();
  });
  // 客席のペンライト（赤・紫・ピンクの点）
  for (let i = 0; i < 260; i += 1) {
    const x = random() * width;
    const y = height * 0.72 + random() * height * 0.28;
    ctx.fillStyle = ["#ff4d6d", "#b26bff", "#ff8fd0", "#ffffff"][i % 4];
    ctx.globalAlpha = 0.6 + random() * 0.4;
    ctx.beginPath();
    ctx.arc(x, y, 2 + random() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}
