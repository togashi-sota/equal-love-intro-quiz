// 【2026-12-03新設】Service Worker の事前保存の一覧（sw.js の APP_SHELL_FILES）に、アプリが読み込むファイルが全部入っているか。
// 起動時に読むファイル（main.js から import でたどれるもの）が1つでも抜けていると、電波の無い所で開いたとき、
// ブラウザの普通のキャッシュが切れていればアプリ全体が起動しない（公開候補の確かめで js/officialNewsCore.js の抜けが見つかった）。
// 開いたときに読むファイル（import("./…")）も、オフラインで開けるように入っているかを見る。
import { assertEqual } from "./test-utils.js";

// ファイルの中の import の行き先（"./x.js" の形だけ。https:// の外のファイルは事前保存しない）
function importTargets(source) {
  const targets = [];
  for (const match of source.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*["'](\.{1,2}\/[^"']+)["']/g)) targets.push({ path: match[1], dynamic: false });
  for (const match of source.matchAll(/import\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)) targets.push({ path: match[1], dynamic: true });
  return targets;
}

function resolvePath(from, relative) {
  const parts = from.split("/").slice(0, -1);
  for (const piece of relative.split("/")) {
    if (piece === "..") parts.pop();
    else if (piece !== ".") parts.push(piece);
  }
  return parts.join("/");
}

export async function runSwShellTests() {
  console.log("--- Service Worker：事前保存の一覧に、アプリが読み込むファイルが全部ある ---");
  const sw = await (await fetch("sw.js")).text();
  const shellText = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  const shell = new Set([...shellText.matchAll(/"\.\/([^"]+)"/g)].map((match) => match[1]));
  const seen = new Map(); // ファイル → 起動時か（true）・開いたときだけか（false）
  const queue = [{ file: "js/main.js", startup: true }];
  while (queue.length > 0) {
    // 20 ファイルずつまとめて読む（headless のブラウザで 1 つずつ数百回読むと落ちることがあったため）
    const batch = queue.splice(0, 20).filter(({ file, startup }) => {
      if (!seen.has(file)) return true;
      if (startup && !seen.get(file)) {
        seen.set(file, true);
        return true;
      }
      return false;
    });
    batch.forEach(({ file, startup }) => seen.set(file, startup || seen.get(file) === true));
    const texts = await Promise.all(batch.map(({ file }) => fetch(file).then((response) => (response.ok ? response.text() : ""))));
    texts.forEach((text, index) => {
      const { file, startup } = batch[index];
      for (const target of importTargets(text)) queue.push({ file: resolvePath(file, target.path), startup: startup && !target.dynamic });
    });
  }
  const startupMissing = [...seen].filter(([file, startup]) => startup && !shell.has(file)).map(([file]) => file);
  const lazyMissing = [...seen].filter(([file, startup]) => !startup && !shell.has(file)).map(([file]) => file);
  assertEqual([seen.size > 300, startupMissing], [true, []], "起動時に読むファイル（main.js から import でたどれるもの）は全部、事前保存の一覧にある（電波が無くても起動できる）");
  assertEqual(lazyMissing, [], "開いたときに読むファイル（import(\"./…\")）も全部、事前保存の一覧にある（電波が無くても開ける）");
}
