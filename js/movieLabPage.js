// 思い出ムービーの試験のページ（movie-lab.html）の入口（2026-12-07 v442 新設・試験中）。
// アプリ本体（js/main.js）を読まずに、試験画面（js/movieLab.js）だけを1枚のページとして開く。
// ここから読むのは movieLab.js とその部品（動画を作る・試験の絵）だけ：Firebase・アプリの保存データ（IndexedDB）には触れない。
// ［×］でアプリ（./）へ戻る。
import { openMovieLab } from "./movieLab.js";

export function startMovieLabPage(doc = document, { navigate = (url) => globalThis.location.assign(url) } = {}) {
  const root = doc.getElementById("movie-lab-root") ?? doc.body;
  return openMovieLab({ mode: "page", parent: root, onClose: () => navigate("./") });
}

if (document.getElementById("movie-lab-root")) startMovieLabPage();
