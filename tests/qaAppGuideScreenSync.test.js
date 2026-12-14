// 【v449 qa2 新設】使い方の答えの索引を、画面と一緒に保つ仕組み（2026-12-14 本人の指示 4）。
// 質問AIが使い方の答えに出すボタン名・画面名（［〜］で囲んだ名前）が、実際の画面のファイルにあるかを全部確かめる。
//   ・確かめる文：使い方の案内（js/data/qaAppGuide.js の can・notes・open.label）、画面の索引（js/data/qaFeatureIndex.js の
//     QA_FEATURE_SCREENS の steps・can・settings・needs、QA_FEATURE_FACTS の a・where）、遊び方・機能ガイドの where（js/data/guideContent.js）
//   ・画面のファイル：index.html と、sw.js の一覧にある js（データ js/data/ と質問AIのエンジン js/qa*.js は除く。質問AIの画面 js/qaScreen.js は含める）
//   → 画面のボタンや画面の名前を変えたら、このテストが落ちる。案内（上のデータ）も同じ名前に直すこと。
//   ・画面の外の名前（スマホ・ブラウザの設定の名前など）は OUTSIDE_APP_LABELS に理由つきで足す（勝手に増やさない）。
// v448 appguide の照合（work\labels.py：213項目・全部あり）をテストとして残したもの。
import { QA_APP_GUIDE } from "../js/data/qaAppGuide.js";
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { GUIDE_SECTIONS } from "../js/data/guideContent.js";
import { assertEqual } from "./test-utils.js";

// アプリの画面には無いが、案内に出してよい名前（理由）
export const OUTSIDE_APP_LABELS = new Map([
  ["履歴とWebサイトデータを消去", "iPhone の Safari の設定の名前（アプリの画面ではない）"],
]);

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : null;
}

// 画面のファイル（sw.js の一覧から。データと質問AIのエンジンは除く）
export function screenFilesFromServiceWorker(swText) {
  const files = [...new Set([...String(swText ?? "").matchAll(/"\.\/(js\/[^"]+\.js)"/g)].map((match) => match[1]))];
  return files.filter((path) => !path.startsWith("js/data/") && (!/^js\/qa/.test(path) || path === "js/qaScreen.js"));
}

// 案内の文から［〜］の名前を取り出す：[{ label, from }]
export function guideLabels() {
  const texts = [];
  for (const entry of QA_APP_GUIDE) texts.push([`使い方の案内 ${entry.id}`, [entry.can, ...(entry.notes ?? []), entry.open?.label ?? ""].join(" ")]);
  for (const screen of QA_FEATURE_SCREENS) texts.push([`画面の索引 ${screen.id}`, [...(screen.steps ?? []), screen.can ?? "", ...(screen.settings ?? []), screen.needs ?? ""].join(" ")]);
  for (const fact of QA_FEATURE_FACTS) texts.push([`事実 ${fact.id}`, [fact.a ?? "", fact.where ?? ""].join(" ")]);
  for (const section of GUIDE_SECTIONS) texts.push([`ガイド ${section.id}`, String(section.where ?? "")]);
  return texts.flatMap(([from, text]) => [...String(text).matchAll(/［([^］]+)］/g)].map((match) => ({ label: match[1], from })));
}

// 名前が画面のどこかにあるか（空白の有無・「（〜）」の補足の有無は同じとみる）
export function labelOnScreen(label, screenSource) {
  const candidates = [label, label.replace(/\s/g, ""), label.replace(/（.*?）/g, "").trim()].filter(Boolean);
  return candidates.some((candidate) => screenSource.includes(candidate)) || OUTSIDE_APP_LABELS.has(label);
}

export async function runQaAppGuideScreenSyncTests() {
  const sw = await fetchText("./sw.js");
  const html = await fetchText("./index.html");
  const files = screenFilesFromServiceWorker(sw);
  assertEqual([Boolean(sw), Boolean(html), files.length > 100, files.includes("js/qaScreen.js"), files.includes("js/qaEngine.js")], [true, true, true, true, false], "v449 索引と画面：画面のファイルの一覧（sw.js から）を読める");
  const sources = await Promise.all(files.map((path) => fetchText(`./${path}`)));
  assertEqual(sources.filter((text) => text === null).length, 0, "v449 索引と画面：画面のファイルを全部読める");
  const screenSource = [html, ...sources].join("\n");
  const labels = guideLabels();
  assertEqual(labels.length >= 200, true, `v449 索引と画面：確かめる名前が十分ある（${labels.length}件）`);
  const missing = labels.filter((entry) => !labelOnScreen(entry.label, screenSource));
  assertEqual(missing.map((entry) => `［${entry.label}］（${entry.from}）`), [], "v449 索引と画面：案内に出すボタン名・画面名が、全部画面のファイルにある（落ちたら案内か画面の名前を直す）");
  // 仕組みが働くこと：画面から名前が消えたら見つけられる（案内にある名前を1つ選び、画面から消した写しで確かめる）
  //  （v449 統合：前は［今週の予定］で確かめていたが、polish でホームの名前が［カレンダー］に変わったので、決まった名前に頼らない形に）
  const probe = labels.find((entry) => !OUTSIDE_APP_LABELS.has(entry.label) && entry.label.length >= 4 && labelOnScreen(entry.label, screenSource))?.label ?? "";
  const renamed = screenSource.split(probe).join("（名前を変えた）");
  assertEqual([probe.length > 0, labels.filter((entry) => !labelOnScreen(entry.label, renamed)).some((entry) => entry.label === probe)], [true, true], `v449 索引と画面：画面の名前を変えると、このテストが落ちる（［${probe}］で確かめた）`);
  // 画面の外の名前は、本当に画面に無いものだけ（画面にできたら一覧から外す）
  for (const label of OUTSIDE_APP_LABELS.keys()) assertEqual(screenSource.includes(label), false, `v449 索引と画面：［${label}］は画面の外の名前のまま`);
}
