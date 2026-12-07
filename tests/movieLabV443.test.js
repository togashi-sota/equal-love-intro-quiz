// 【2026-12-07 v443 movie】切り離した試験のページ（movie-lab.html）の安全の守りを足したことのテスト。
// 確かめること：
//   ・ページ自身が外への通信を断る（Content-Security-Policy）。許すのは同じ場所（'self'）と blob:・data: だけ
//   ・フォント選びの小さな script のハッシュが、CSP に書いたものと合っている（中身を変えて動かなくなるのを防ぐ）
//   ・実際にページを開いて、外のアドレスへの fetch がブラウザに止められる（.invalid のアドレスなので、守りが無くても外へは出ない）
//   ・ふつうの利用者の入口：アプリ（index.html）のリンクは初めは隠れている・manifest.json に載っていない・検索に出さない
import { assertEqual } from "./test-utils.js";

async function textOf(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

// CSP の文字列を { 指示: [値…] } にする
export function parseCsp(content) {
  const out = {};
  for (const part of String(content).split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) out[name] = values;
  }
  return out;
}

async function sha256Base64(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

async function runCspTests() {
  console.log("--- v443 movie-lab.html：ページ自身が外への通信を断る ---");
  const raw = await textOf("./movie-lab.html");
  const doc = new DOMParser().parseFromString(raw, "text/html");
  const meta = doc.querySelector('meta[http-equiv="Content-Security-Policy"]');
  assertEqual(Boolean(meta), true, "CSP の meta がある");
  const csp = parseCsp(meta?.getAttribute("content") ?? "");
  const allowed = new Set(["'self'", "blob:", "data:", "'none'", "'unsafe-inline'"]);
  const outside = Object.entries(csp).flatMap(([name, values]) => values.filter((v) => !allowed.has(v) && !v.startsWith("'sha256-")).map((v) => `${name} ${v}`));
  assertEqual(outside, [], "CSP にほかの場所（http・https・*）を許す値が無い");
  assertEqual(
    [csp["default-src"], csp["connect-src"], csp["object-src"], csp["base-uri"], csp["form-action"], csp["frame-src"]],
    [["'self'"], ["'self'", "blob:", "data:"], ["'none'"], ["'none'"], ["'none'"], ["'none'"]],
    "CSP：初期は同じ場所だけ・通信は同じ場所と作った動画（blob:）だけ・プラグイン／フォーム送信／埋め込みは無し",
  );
  const inline = [...doc.querySelectorAll("script:not([src])")].map((s) => s.textContent);
  const hashes = await Promise.all(inline.map(async (t) => `'sha256-${await sha256Base64(t)}'`));
  // 注意：DOMParser の textContent は元の文字と同じ（改行は LF のまま）。ファイルが CRLF になるとハッシュがずれて、この確かめで分かる
  assertEqual(
    [inline.length, hashes.every((h) => (csp["script-src"] ?? []).includes(h)), (csp["script-src"] ?? []).includes("'unsafe-inline'")],
    [1, true, false],
    "ページの中の script は1つだけで、CSP のハッシュと合っている（'unsafe-inline' で許していない）",
  );
  assertEqual(doc.querySelector('meta[name="referrer"]')?.getAttribute("content"), "no-referrer", "ほかへ移っても URL を伝えない");
  assertEqual(doc.querySelector('meta[name="robots"]')?.getAttribute("content"), "noindex, nofollow", "検索に出さない");
}

// 実際にページを開いて、外への fetch が CSP で止められることを見る（iframe の中。試験の自動実行はしない）
async function runLiveCspTests() {
  console.log("--- v443 movie-lab.html を開いて、外への通信が止められるか ---");
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-9999px;top:0;width:390px;height:600px;border:0";
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = "./movie-lab.html?csp-check";
  document.body.append(frame);
  await loaded;
  const win = frame.contentWindow;
  const violations = [];
  win.document.addEventListener("securitypolicyviolation", (e) => violations.push(`${e.violatedDirective || e.effectiveDirective}:${e.blockedURI}`));
  let fetchFailed = false;
  try {
    await win.fetch("https://movie-lab-csp-check.invalid/x.js");
  } catch {
    fetchFailed = true;
  }
  let evalBlocked = false;
  try {
    win.Function("return 1")(); // 'unsafe-eval' を許していないので、ここで止まる
  } catch {
    evalBlocked = true;
  }
  await new Promise((r) => setTimeout(r, 200));
  const blockedConnect = violations.some((v) => /^connect-src:https:\/\/movie-lab-csp-check\.invalid/.test(v));
  assertEqual([fetchFailed, blockedConnect], [true, true], `外のアドレスへの fetch はブラウザ（CSP）が止める（記録：${violations.join(" / ") || "なし"}）`);
  assertEqual(evalBlocked, true, "文字から作ったプログラム（eval・Function）も動かない");
  // ページはふつうに開けている（試験画面が出る）
  const root = win.document.getElementById("movie-lab-root");
  const started = await new Promise((resolve) => {
    const t0 = performance.now();
    (function wait() {
      if (root?.children.length) return resolve(true);
      if (performance.now() - t0 > 4000) return resolve(false);
      setTimeout(wait, 50);
    })();
  });
  assertEqual(started, true, "CSP を入れても試験のページは開ける（読み込みの部品が止められていない）");
  frame.remove();
}

async function runEntranceTests() {
  console.log("--- v443 ふつうの利用者の入口に出ていない ---");
  const index = new DOMParser().parseFromString(await textOf("./index.html"), "text/html");
  const links = [...index.querySelectorAll('a[href*="movie-lab"]')];
  assertEqual(
    [links.length, links.every((a) => a.hidden), index.getElementById("movie-lab-open")?.hidden],
    [1, true, true],
    "index.html の試験のページへのリンクは1つだけで、初めは隠れている（切り替えを入れたときだけ出る）",
  );
  const manifest = await textOf("./manifest.json");
  assertEqual(/movie-lab|movieLab/.test(manifest), false, "manifest.json（ホーム画面のアプリ・ショートカット）に試験のページが無い");
  // sw.js の事前保存に入れているのは、オフラインでも開いたときに古い JS と混ざらないため（ふつうの画面からはつながない）
  const sw = await textOf("./sw.js");
  assertEqual(["./movie-lab.html", "./js/movieLab.js", "./js/movieLabPage.js", "./css/movieLab.css"].every((f) => sw.includes(`"${f}"`)), true, "sw.js の一覧に試験のページの部品がある（版がそろう）");
}

export async function runMovieLabV443Tests() {
  console.log("=== v443 movie：試験のページの安全の守り ===");
  await runCspTests();
  await runLiveCspTests();
  await runEntranceTests();
}
