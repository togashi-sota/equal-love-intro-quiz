// 「今週のイコラブ」を1枚（または数枚）の画像にして保存する（2026-12-07 v442 新設・home-calendar）。
// カレンダーの［この週の予定を画像で保存］を押したときだけ読み込む（js/calendarScreen.js の import()）。
//
// 【決まり】
// - 端末の中の Canvas だけで描く（外のサービス・AI・通信なし）。写真・公式の画像・他人の作品の絵は使わない（文字と色だけ）
// - 予定が多いときは文字を小さくしない：縦長の1枚／スマホの画面の形（1080×1920）の数枚を選べる
// - 画像には「公式サイトから取得した日時」と「最新は公式サイトで確かめて」を必ず入れる
// - 保存は推しフォトスタジオと同じ部品（js/photoExport.js の deliverImage：iPhone は共有シート→「画像を保存」、ほかはダウンロード）
import { kindLabel, memberChips, shortDateJa } from "./calendarViews.js";

const WIDTH = 1080;
const PAD = 56;
const PAGE_HEIGHT = 1920;
const MAX_PAGES = 8;
const KIND_COLORS = {
  tv: "#2a7fd4",
  radio: "#7a4fd0",
  stream: "#d13b3b",
  live: "#e0337c",
  event: "#d0651a",
  release: "#2e8b3a",
  media: "#1f8f84",
  birthday: "#a37a00",
  anniversary: "#b01a5a",
  other: "#857a83",
};

function fontFamily() {
  try {
    return getComputedStyle(document.body).fontFamily || "sans-serif";
  } catch {
    return "sans-serif";
  }
}

// 日本語は1文字ずつ折り返す（英単語の途中でも切れることがある。読めることを優先）
export function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const lines = [];
  let line = "";
  for (const char of String(text ?? "")) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = char;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && line && lines.join("").length < String(text).length) {
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function formatFetched(iso) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "不明";
  const d = new Date(time + 9 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()} ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function longDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

export function imageTitle({ view, from, to, today }) {
  if (view === "week") {
    const thisWeek = today >= from && today <= to;
    return thisWeek ? "今週のイコラブ" : "イコラブの1週間";
  }
  const [year, month] = from.split("-").map(Number);
  return `${year === Number(today.slice(0, 4)) ? "" : `${year}年`}${month}月のイコラブ`;
}

export function periodText({ view, from, to }) {
  if (view === "week") return `${longDate(from)}（${shortDateJa(from).replace(/^.*（|）$/g, "")}）〜${from.slice(0, 4) === to.slice(0, 4) ? "" : `${to.slice(0, 4)}年`}${Number(to.slice(5, 7))}月${Number(to.slice(8, 10))}日（${shortDateJa(to).replace(/^.*（|）$/g, "")}）`;
  return `${longDate(from)}〜${Number(to.slice(5, 7))}月${Number(to.slice(8, 10))}日`;
}

// 1件の予定の描き方を先に決める（高さを測るため）
function layoutItems(ctx, days, family) {
  const blocks = [];
  const titleWidth = WIDTH - PAD * 2 - 190 - 24;
  for (const day of days) {
    blocks.push({ type: "day", date: day.date, height: 70 });
    for (const item of day.items) {
      ctx.font = `800 34px ${family}`;
      const titleLines = wrapText(ctx, item.event.title, titleWidth, 3);
      const metaParts = [];
      if (item.time.lateNight) metaParts.push(item.time.lateNight);
      if (item.event.detail?.station) metaParts.push(item.event.detail.station);
      const members = memberChips(item.event);
      ctx.font = `700 24px ${family}`;
      const metaText = metaParts.join("　");
      const metaLines = metaText ? wrapText(ctx, metaText, titleWidth, 2) : [];
      const memberText = members.map((chip) => chip.name).join("・");
      const memberLines = memberText ? wrapText(ctx, memberText, titleWidth - 26, 2) : [];
      const height = 24 + 40 + titleLines.length * 46 + metaLines.length * 34 + memberLines.length * 34 + 20;
      blocks.push({ type: "item", item, titleLines, metaLines, memberLines, members, height: Math.max(height, 130) });
    }
  }
  return blocks;
}

function headerHeight(page) {
  return page === 0 ? 300 : 170;
}
const FOOTER_HEIGHT = 170;

// ページに分ける。mode："long"（縦長1枚）／"pages"（1080×1920 の数枚）
export function paginate(blocks, mode) {
  if (mode === "long") return [blocks];
  const pages = [];
  let current = [];
  let used = headerHeight(0);
  for (const block of blocks) {
    const limit = PAGE_HEIGHT - FOOTER_HEIGHT;
    // 日の見出しだけがページの最後に残らないように（見出し＋最初の1件が入らなければ次のページへ）
    if (current.length && used + block.height > limit) {
      if (current.at(-1)?.type === "day") {
        const orphan = current.pop();
        pages.push(current);
        current = [orphan];
        used = headerHeight(pages.length) + orphan.height;
      } else {
        pages.push(current);
        current = [];
        used = headerHeight(pages.length);
      }
      // ページの頭が予定から始まるときは、その日の見出しを繰り返す
      if (block.type === "item" && current[0]?.type !== "day") {
        const date = block.item.date;
        current.push({ type: "day", date, height: 70, continued: true });
        used += 70;
      }
    }
    current.push(block);
    used += block.height;
    if (pages.length >= MAX_PAGES) break;
  }
  if (current.length && pages.length < MAX_PAGES) pages.push(current);
  return pages;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPage(blocks, { pageIndex, pageCount, title, period, filterLabel, fetchedAt, stale, mode, family }) {
  const contentHeight = blocks.reduce((sum, block) => sum + block.height, 0);
  const height = mode === "pages" ? PAGE_HEIGHT : Math.max(1080, headerHeight(pageIndex) + contentHeight + FOOTER_HEIGHT + 20);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  // 地：アプリのテーマの淡いピンク〜水色
  const bg = ctx.createLinearGradient(0, 0, WIDTH, height);
  bg.addColorStop(0, "#fff0f6");
  bg.addColorStop(1, "#eef6ff");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, height);
  // 見出しの帯
  const head = headerHeight(pageIndex);
  const band = ctx.createLinearGradient(0, 0, WIDTH, 0);
  band.addColorStop(0, "#c81e63");
  band.addColorStop(0.6, "#ff6fa8");
  band.addColorStop(1, "#8fcaf5");
  ctx.fillStyle = band;
  roundRect(ctx, 24, 24, WIDTH - 48, head - 48, 36);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  if (pageIndex === 0) {
    ctx.font = `700 28px ${family}`;
    ctx.fillText("WEEKLY SCHEDULE".replace("WEEKLY", mode && title.includes("月の") ? "MONTHLY" : "WEEKLY"), PAD + 8, 92);
    ctx.font = `900 72px ${family}`;
    ctx.fillText(title, PAD + 4, 168);
    ctx.font = `800 32px ${family}`;
    ctx.fillText(period, PAD + 8, 218);
    if (filterLabel) {
      ctx.font = `800 26px ${family}`;
      ctx.fillText(`絞り込み：${filterLabel}`, PAD + 8, 256);
    }
  } else {
    ctx.font = `900 48px ${family}`;
    ctx.fillText(title, PAD + 4, 100);
    ctx.font = `800 28px ${family}`;
    ctx.fillText(period, PAD + 8, 138);
  }
  if (pageCount > 1) {
    ctx.font = `800 30px ${family}`;
    const label = `${pageIndex + 1} / ${pageCount}`;
    ctx.fillText(label, WIDTH - PAD - ctx.measureText(label).width - 8, pageIndex === 0 ? 92 : 100);
  }
  // 予定
  let y = head + 8;
  for (const block of blocks) {
    if (block.type === "day") {
      const weekday = new Date(`${block.date}T00:00:00Z`).getUTCDay();
      ctx.fillStyle = weekday === 0 ? "#c62f45" : weekday === 6 ? "#2a6fb8" : "#4a2e42";
      ctx.font = `900 38px ${family}`;
      ctx.fillText(`${shortDateJa(block.date)}${block.continued ? "（つづき）" : ""}`, PAD, y + 50);
      ctx.fillStyle = "#e9c6d7";
      ctx.fillRect(PAD, y + 62, WIDTH - PAD * 2, 3);
      y += block.height;
      continue;
    }
    const { item } = block;
    const x = PAD;
    const w = WIDTH - PAD * 2;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y + 8, w, block.height - 16, 22);
    ctx.fill();
    const color = KIND_COLORS[item.kind] ?? KIND_COLORS.other;
    ctx.fillStyle = color;
    roundRect(ctx, x, y + 8, 12, block.height - 16, 6);
    ctx.fill();
    // 時刻
    ctx.fillStyle = "#3a2433";
    if (item.time.start) {
      ctx.font = `900 40px ${family}`;
      ctx.fillText(item.time.start, x + 32, y + 60);
      ctx.font = `700 26px ${family}`;
      ctx.fillStyle = "#6b5a66";
      ctx.fillText(item.time.end ? `〜${item.time.end}` : "〜", x + 32, y + 96);
    } else {
      ctx.font = `700 26px ${family}`;
      ctx.fillStyle = "#6b5a66";
      ctx.fillText(item.kind === "birthday" || item.kind === "anniversary" || item.kind === "release" || item.kind === "media" ? "終日" : "時間未定", x + 32, y + 60);
    }
    // 種類の札
    const tx = x + 190;
    ctx.font = `800 24px ${family}`;
    const kindText = kindLabel(item.kind);
    const kw = ctx.measureText(kindText).width + 28;
    ctx.fillStyle = color;
    roundRect(ctx, tx, y + 26, kw, 38, 19);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(kindText, tx + 14, y + 54);
    let statusX = tx + kw + 10;
    const status = item.event.status === "cancelled" ? "中止" : item.event.status === "postponed" ? "延期" : item.event.status === "changed" ? "日時変更あり" : item.event.status === "pending" ? "確認待ち" : null;
    if (status) {
      ctx.font = `800 24px ${family}`;
      const sw = ctx.measureText(status).width + 24;
      ctx.fillStyle = "#fff4d6";
      roundRect(ctx, statusX, y + 26, sw, 38, 19);
      ctx.fill();
      ctx.fillStyle = "#6b4b00";
      ctx.fillText(status, statusX + 12, y + 54);
      statusX += sw + 10;
    }
    // 題名
    let ty = y + 64 + 40;
    ctx.fillStyle = "#2b1724";
    ctx.font = `800 34px ${family}`;
    block.titleLines.forEach((line) => {
      ctx.fillText(line, tx, ty);
      ty += 46;
    });
    ctx.font = `700 24px ${family}`;
    ctx.fillStyle = "#6b5a66";
    block.metaLines.forEach((line) => {
      ctx.fillText(line, tx, ty - 6);
      ty += 34;
    });
    if (block.memberLines.length) {
      // メンバーカラーの点（最初の数人）
      let dx = tx;
      block.members.slice(0, 6).forEach((chip) => {
        ctx.fillStyle = chip.color ?? "#ff8fb8";
        ctx.beginPath();
        ctx.arc(dx + 8, ty - 14, 8, 0, Math.PI * 2);
        ctx.fill();
        dx += 12;
      });
      ctx.fillStyle = "#4a2e42";
      block.memberLines.forEach((line) => {
        ctx.fillText(line, tx + 26 + Math.min(block.members.length, 6) * 12 - 12, ty - 6);
        ty += 34;
      });
    }
    y += block.height;
  }
  if (!blocks.some((block) => block.type === "item")) {
    ctx.fillStyle = "#6b5a66";
    ctx.font = `700 32px ${family}`;
    ctx.fillText("この期間に収録されている公式の予定はありません。", PAD, y + 60);
  }
  // 注記
  const fy = height - FOOTER_HEIGHT + 30;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  roundRect(ctx, 24, fy - 10, WIDTH - 48, FOOTER_HEIGHT - 40, 24);
  ctx.fill();
  ctx.fillStyle = "#4a2e42";
  ctx.font = `700 24px ${family}`;
  ctx.fillText(`＝LOVE 公式サイトの SCHEDULE から ${formatFetched(fetchedAt)} に取得した情報をもとに作成`, PAD, fy + 28);
  ctx.fillText(stale ? "自動の更新が止まっています。最新の予定・変更は必ず公式サイトで確かめてください。" : "時刻・出演は変わることがあります。最新の情報は公式サイトで確かめてください。", PAD, fy + 64);
  ctx.fillStyle = "#8a6d80";
  ctx.font = `700 22px ${family}`;
  ctx.fillText("＝LOVEクイズ（ファンが作った非公式アプリ）で作成", PAD, fy + 100);
  return canvas;
}

export async function renderCalendarImages({ days, from, to, view, today, filterLabel = "", fetchedAt = null, stale = false, mode = "auto" }) {
  try {
    await document.fonts?.ready;
  } catch {
    // フォントを待てなくても描く（ふつうの字で描かれる）
  }
  const family = fontFamily();
  const probe = document.createElement("canvas").getContext("2d");
  const blocks = layoutItems(probe, days, family);
  const total = headerHeight(0) + blocks.reduce((sum, block) => sum + block.height, 0) + FOOTER_HEIGHT;
  const resolvedMode = mode === "auto" ? (total <= PAGE_HEIGHT ? "long" : "pages") : mode;
  const pages = paginate(blocks, resolvedMode);
  const title = imageTitle({ view, from, to, today });
  const period = periodText({ view, from, to });
  const truncated = resolvedMode === "pages" && pages.length >= MAX_PAGES && pages.flat().filter((block) => block.type === "item").length < blocks.filter((block) => block.type === "item").length;
  const canvases = pages.map((page, index) => drawPage(page, { pageIndex: index, pageCount: pages.length, title, period, filterLabel, fetchedAt, stale, mode: resolvedMode, family }));
  return { canvases, mode: resolvedMode, truncated, title, total };
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("画像を作れませんでした"))), "image/png"));
}

// 保存前のプレビュー（<dialog>）。縦長1枚／数枚を選べる。各ページに［画像を保存］
export async function openCalendarImagePreview(input) {
  let dialog = document.querySelector(".cal-image-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.className = "cal-image-dialog";
    dialog.setAttribute("aria-label", "予定の画像（保存する前の確認）");
    document.body.appendChild(dialog);
  }
  const draw = async (mode) => {
    dialog.textContent = "";
    const head = document.createElement("div");
    head.className = "cal-image-head";
    const heading = document.createElement("h2");
    heading.textContent = "画像で保存（この端末の中で作りました）";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "cal-image-close";
    close.textContent = "閉じる";
    close.addEventListener("click", () => dialog.close());
    head.append(heading, close);
    dialog.appendChild(head);
    const result = await renderCalendarImages({ ...input, mode });
    const modes = document.createElement("div");
    modes.className = "cal-image-modes";
    modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", "画像の形");
    [
      ["long", "縦長の1枚"],
      ["pages", "スマホの画面の形（数枚）"],
    ].forEach(([key, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cal-image-mode";
      b.textContent = label;
      b.setAttribute("aria-pressed", String(result.mode === key));
      b.addEventListener("click", () => draw(key));
      modes.appendChild(b);
    });
    dialog.appendChild(modes);
    if (result.truncated) {
      const note = document.createElement("p");
      note.className = "cal-image-note";
      note.textContent = `予定が多いため、最初の${result.canvases.length}枚までです。種類やメンバーで絞り込むか「縦長の1枚」にしてください。`;
      dialog.appendChild(note);
    }
    const list = document.createElement("div");
    list.className = "cal-image-list";
    const { deliverImage, phoneResultText } = await import("./photoExport.js");
    // iPhone の共有シートは「押してすぐ」でないと開かないため、画像のファイルは先に作っておく（js/photoExport.js と同じ考え方）
    const blobs = await Promise.all(result.canvases.map((canvas) => canvasToBlob(canvas).catch(() => null)));
    result.canvases.forEach((canvas, index) => {
      const figure = document.createElement("figure");
      figure.className = "cal-image-page";
      const img = document.createElement("img");
      img.src = canvas.toDataURL("image/png");
      img.alt = `${result.title}（${index + 1}/${result.canvases.length}枚目）`;
      const save = document.createElement("button");
      save.type = "button";
      save.className = "cal-image-save";
      save.textContent = result.canvases.length > 1 ? `${index + 1}枚目を保存` : "画像を保存";
      const status = document.createElement("p");
      status.className = "cal-image-status";
      status.setAttribute("aria-live", "polite");
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          const blob = blobs[index] ?? (await canvasToBlob(canvas));
          const outcome = await deliverImage(blob, { fileName: `equal-love-schedule-${input.from}${result.canvases.length > 1 ? `-${index + 1}` : ""}.png` });
          status.textContent = phoneResultText(outcome);
        } catch (error) {
          status.textContent = "保存できませんでした。画像を長押しして保存することもできます。";
        } finally {
          save.disabled = false;
        }
      });
      figure.append(img, save, status);
      list.appendChild(figure);
    });
    dialog.appendChild(list);
    const foot = document.createElement("p");
    foot.className = "cal-image-note";
    foot.textContent = "画像は送信されません。保存した画像の予定は、その時点のものです。最新の情報は公式サイトで確かめてください。";
    dialog.appendChild(foot);
  };
  await draw("auto");
  if (!dialog.open) dialog.showModal();
}
