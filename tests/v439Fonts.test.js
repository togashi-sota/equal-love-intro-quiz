// 【2026-12-06 v439 フォントの軽量化】Google Fonts から読むのをやめ、アプリと同じ場所に置いた「字の分」（assets/fonts/*.woff2）を読む形が、
// あとで知らないうちに崩れないように確かめる。測った数と理由：C:\EqualLove-ai-lab\v439\fonts\NOTES.md
// - 字の形は公式の TTF（M PLUS Rounded 1c Version 1.060・SIL OFL 1.1）のまま。今まで Google Fonts で出ていた字を全部、どれかの分に入れる。
// - 曲名・メンバー名・ライブ・セットリストなどのデータの漢字・かな・英数字が、どれも分に入っている（欠けて端末のフォントに切り替わらない）。
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

// unicode-range の文字列（"U+3041-3096, U+30fc"）を、字の番号の集まりにする
export function parseUnicodeRange(text) {
  const set = new Set();
  for (const part of text.split(",")) {
    const match = /U\+([0-9a-f]+)(?:-([0-9a-f]+))?/i.exec(part.trim());
    if (!match) continue;
    const start = parseInt(match[1], 16);
    const end = match[2] ? parseInt(match[2], 16) : start;
    for (let cp = start; cp <= end; cp += 1) set.add(cp);
  }
  return set;
}

export function parseFontFaces(css) {
  const faces = [];
  for (const block of css.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
    faces.push({
      family: /font-family:\s*"([^"]+)"/.exec(block)?.[1],
      weight: Number(/font-weight:\s*(\d+)/.exec(block)?.[1]),
      display: /font-display:\s*([a-z]+)/.exec(block)?.[1],
      url: /url\("\.\.\/(assets\/fonts\/[^"]+)"\)/.exec(block)?.[1],
      range: parseUnicodeRange(/unicode-range:\s*([^;]+);/.exec(block)?.[1] ?? ""),
    });
  }
  return faces;
}

export async function runV439FontsTests() {
  console.log("--- v439 フォントの軽量化 ---");
  const [html, guide, sw, fontsCss, hintedCss, license, perfTest] = await Promise.all(
    ["index.html", "guide-data-pack.html", "sw.js", "css/fonts.css", "css/fonts-hinted.css", "assets/fonts/OFL.txt", "tests/v438Perf.test.js"].map(fetchText)
  );

  // 1. 読み込み：Google Fonts へは行かない。アプリの CSS を、画面の表示を待たせない形（media=print → all）で読む
  assertEqual(/fonts\.(googleapis|gstatic)\.com/.test(html), false, "index.html：Google Fonts を読まない（preconnect も無い）");
  const chooser = String.raw`link.href = /Windows NT/.test(ua) && /Chrome\/|Firefox\//.test(ua) ? "css/fonts-hinted.css" : "css/fonts.css";`;
  assertEqual(html.includes(chooser) && html.includes('link.media = "print";') && html.includes('link.onload = function () { this.media = "all"; };'), true, "index.html：Windows のブラウザはヒントつき・ほかはヒントなし。表示を待たせない形（print → all）で読む");
  assertEqual(html.includes('<noscript><link rel="stylesheet" href="css/fonts.css"></noscript>'), true, "index.html：JS が無いときも同じフォント");
  assertEqual(html.indexOf(chooser) < html.indexOf('href="css/style.css"'), true, "index.html：フォントの CSS は style.css より前に読み始める");
  assertEqual(/fonts\.(googleapis|gstatic)\.com/.test(guide) === false && guide.includes(chooser), true, "手順のページも同じフォントの CSS を読む");
  // 選び方：Google Fonts が配っていたのと同じ（Windows の Chrome・Edge・Firefox だけヒントつき。iPhone・Android・Mac・Windows の WebKit はヒントなし）
  const pick = (ua) => (/Windows NT/.test(ua) && /Chrome\/|Firefox\//.test(ua) ? "hinted" : "plain");
  assertEqual([
    pick("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"),
    pick("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"),
    pick("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"),
    pick("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"),
  ].join("・"), "hinted・plain・plain・plain", "選び方：Windows の Edge だけヒントつき（iPhone・Android・Windows の WebKit はヒントなし）");

  // 2. フォントの分：3つの太さ（400・700・800）で同じ分け方。名前は "M PLUS Rounded 1c"（JS の canvas・CSS の指定はそのまま）
  const faces = parseFontFaces(fontsCss);
  const hintedFaces = parseFontFaces(hintedCss);
  assertEqual(hintedFaces.length === faces.length && hintedFaces.every((face, i) => face.weight === faces[i].weight && face.range.size === faces[i].range.size && [...face.range].every((cp) => faces[i].range.has(cp)) && /^assets\/fonts\/mplusrounded1c-hinted-/.test(face.url)), true, "ヒントつき（Windows 用）も同じ分け方・同じ字");
  const weights = [400, 700, 800];
  const perWeight = weights.map((weight) => faces.filter((face) => face.weight === weight));
  assertEqual(faces.length > 0 && faces.length === perWeight[0].length * 3, true, `フォントの分：3つの太さ × ${perWeight[0].length}`);
  assertEqual(faces.every((face) => face.family === "M PLUS Rounded 1c" && face.display === "swap" && /^assets\/fonts\/mplusrounded1c-(400|700|800)-\d{2}\.[0-9a-f]{10}\.woff2$/.test(face.url ?? "")), true, "フォントの分：名前・swap・ファイル名（中身の指紋つき）");
  assertEqual(faces.every((face) => face.url.includes(`-${face.weight}-`)), true, "フォントの分：太さとファイルが合っている");
  const coverage = perWeight.map((list) => {
    const all = new Set();
    let overlap = 0;
    for (const face of list) for (const cp of face.range) { if (all.has(cp)) overlap += 1; all.add(cp); }
    return { all, overlap };
  });
  assertEqual(coverage.every((c) => c.overlap === 0), true, "フォントの分：同じ字が2つの分に入っていない（1つの字で2つ読まない）");
  assertEqual(coverage.every((c) => c.all.size === coverage[0].all.size && c.all.size === 7795), true, `フォントの分：3つの太さとも 7,795字（今まで Google Fonts で出ていた字）（${coverage.map((c) => c.all.size).join("・")}）`);
  assertEqual([0x2714, 0x2715, 0x2302, 0x2160, 0x2252].every((cp) => !coverage[0].all.has(cp)), true, "Google Fonts に無かった ✔ ✕ ⌂ Ⅰ ≒ は入れない（今までどおり端末のフォント＝見た目を変えない）");
  const s0 = perWeight[0][0].range;
  const must = [];
  for (let cp = 0x21; cp <= 0x7e; cp += 1) must.push(cp);
  for (let cp = 0x3041; cp <= 0x3096; cp += 1) must.push(cp);
  for (let cp = 0x30a1; cp <= 0x30fa; cp += 1) must.push(cp);
  assertEqual(must.every((cp) => s0.has(cp)), true, "1つ目の分（ホーム）：英数字・ひらがな・カタカナが全部入っている");
  assertEqual([..."＝LOVEイコラブ曲名メンバー"].every((ch) => s0.has(ch.codePointAt(0))), true, "1つ目の分（ホーム）：ホームの見出しの字");

  // 3. ファイル：CSS にある分のファイルが全部ある（WOFF2 の印 wOF2）
  const urls = [...new Set([...faces, ...hintedFaces].map((face) => face.url))];
  const heads = await Promise.all(urls.map(async (url) => {
    const buffer = await (await fetch(url, { cache: "no-store" })).arrayBuffer();
    return new TextDecoder().decode(new Uint8Array(buffer.slice(0, 4))) === "wOF2" && buffer.byteLength > 1000 ? buffer.byteLength : 0;
  }));
  assertEqual(heads.every((size) => size > 0), true, `フォントの分：${urls.length} ファイルが全部 WOFF2 で届く`);
  const s0Sizes = [...perWeight.map((list) => list[0].url), ...weights.map((weight) => hintedFaces.find((face) => face.weight === weight).url)].map((url) => heads[urls.indexOf(url)]);
  assertEqual(s0Sizes.every((size) => size < 130 * 1024), true, `1つ目の分は 1 太さ 130KB 未満（${s0Sizes.map((size) => Math.round(size / 1024)).join("・")}KB）`);

  // 4. データの字が欠けない：曲名・メンバー・ライブ・セットリスト・聖地などのデータの「よく使う字」（英数字・かな・全角・和文の約物・JIS 第1水準の漢字）が、
  //    どれかの分に入っている。フォントにもともと無い字（簡体字・第2水準の一部・絵文字など）は、前（Google Fonts）も後も端末のフォントで出る（画素の比べで確かめた）
  const jisLevel1 = new Set();
  const sjis = new TextDecoder("shift_jis");
  for (let hi = 0x88; hi <= 0x98; hi += 1) {
    for (let lo = 0x40; lo <= 0xfc; lo += 1) {
      if (lo === 0x7f || (hi === 0x88 && lo < 0x9f) || (hi === 0x98 && lo > 0x72)) continue;
      const ch = sjis.decode(new Uint8Array([hi, lo]));
      const cp = ch.codePointAt(0);
      if (ch.length === 1 && cp >= 0x4e00 && cp <= 0x9fff) jisLevel1.add(cp);
    }
  }
  assertEqual(jisLevel1.size, 2965, `JIS 第1水準の漢字を数えられた（前提）（${jisLevel1.size}）`);
  assertEqual([...jisLevel1].filter((cp) => !coverage[0].all.has(cp)).length, 0, "JIS 第1水準の漢字（2,965字）は全部、フォントの分に入っている");
  const dataFiles = ["songs", "members", "memberProfiles", "discography", "setlists", "liveHistory", "seichiSpots", "cdSales", "goods", "anniversaryHistory", "qaPhrases"];
  const dataText = (await Promise.all(dataFiles.map((name) => fetchText(`js/data/${name}.js`)))).join("");
  const isTarget = (cp) => (cp >= 0x21 && cp <= 0x7e) || (cp >= 0x3041 && cp <= 0x3096) || (cp >= 0x30a1 && cp <= 0x30fa) || (cp >= 0xff01 && cp <= 0xff5e) || (cp >= 0x3001 && cp <= 0x3015) || jisLevel1.has(cp);
  const missing = [...new Set([...dataText].map((ch) => ch.codePointAt(0)))].filter((cp) => isTarget(cp) && !coverage[0].all.has(cp));
  assertEqual(missing.map((cp) => String.fromCodePoint(cp)).join(""), "", "データの字（英数字・かな・全角・和文の約物・第1水準の漢字）が全部、フォントの分に入っている");

  // 5. Service Worker：CSS と1つ目の分（3つの太さ）を事前保存。ほかの分は文字の形の箱に残す（版の更新で消さない）
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  const shell = sw.slice(shellStart, sw.indexOf("];", shellStart));
  assertEqual(shell.includes('"./css/fonts.css"') && shell.includes('"./css/fonts-hinted.css"') && perWeight.every((list) => shell.includes(`"./${list[0].url}"`)), true, "SW：フォントの CSS（2つ）と端末用の1つ目の分を事前保存する");
  assertEqual((shell.match(/\.woff2"/g) ?? []).length, 3, "SW：事前保存するフォントの分は3つだけ（全部だと 1 太さ 1.3MB）");
  assertEqual(/APP_FONT_URL_PATTERN = \/\\\/assets\\\/fonts\\\//.test(sw) && sw.includes("if (isAppFontRequest(event.request.url)) {\n    event.respondWith(appFontCacheFirst(event.request));"), true, "SW：アプリのフォントの分は、箱→ネットの順（読んだ分は文字の形の箱に残す）");
  assertEqual(/async function appFontCacheFirst[\s\S]*?caches\.open\(CACHE_NAME\)[\s\S]*?caches\.open\(FONT_CACHE_NAME\)/.test(sw), true, "SW：事前保存の箱 → 文字の形の箱 の順に探す");

  // 6. ライセンス：OFL 1.1 の本文と著作権の表示をリポジトリに入れている
  assertEqual(license.includes("Copyright 2016 The Rounded M+ Project Authors.") && license.includes("SIL OPEN FONT LICENSE Version 1.1"), true, "ライセンス：assets/fonts/OFL.txt");
  assertEqual([fontsCss, hintedCss].every((css) => css.includes("SIL Open Font License 1.1") && css.includes("assets/fonts/OFL.txt")), true, "ライセンス：フォントの CSS の先頭に書いてある");

  // 7. v438 の決まり（Google Fonts を crossorigin で読む）は、Google Fonts を読まなくなったので、この確かめに置き換えた
  assertEqual(perfTest.includes('id="google-font-stylesheet"'), false, "v438 のテストの Google Fonts の確かめは外した（ここで確かめる）");
}
