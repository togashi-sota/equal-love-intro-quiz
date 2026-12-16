// ＝LOVEカレンダー：長く残す記録（git の枝 calendar-data）を、予定に本当の変化があったときだけ書き直す（2026-11-25新設）。
// GitHub Actions の「calendar-archive」の仕事から呼ぶ。git の操作（コミット・push）は workflow 側。ここはファイルを書くかを決めるだけ。
//
// 使い方：node scripts/calendar/archive-calendar.mjs --current <今回のデータ> --archive <記録のファイル>
//   - 今回のデータ・今の記録を比べ、変化があって、記録の予定を1件も減らさないときだけ書く
//   - 【v453 ops2】予定が同じでも、記録の取得日時が 20 時間より古いときは取得日時だけ書き直す（下の ARCHIVE_FETCHED_REFRESH_MS）
//   - 結果は GITHUB_OUTPUT に changed=true/false
// 書くのは、事実だけの予定のデータ（日付・種類・タイトル・時間・出演など。scripts/calendar/README.md）。YouTube のデータは入れない。
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const core = await import(pathToFileURL(path.join(REPO, "js/calendarCore.js")).href);
const { isOlderThanArchive } = await import(pathToFileURL(path.join(REPO, "scripts/lib/calendarPrevious.mjs")).href);

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function readData(file) {
  if (!file || !existsSync(file)) return null;
  try {
    return core.fromStoredCalendarData(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    return { invalid: true };
  }
}

async function setOutput(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

// 【v453 ops2・穴②】予定が同じ日でも、記録の取得日時が 20 時間より古ければ取得日時だけ書き直す（ほぼ1日1回のコミット。中身は1行の違い）。
// 公開中のデータが壊れた日に記録から入れ直すと、公開の取得日時が記録の日時まで戻るため、戻る幅を約1日に抑える。
// 20 時間：毎日 03:23 の定期実行が数十分ずれても、毎日1回は書けるように 24 時間より短くした
const ARCHIVE_FETCHED_REFRESH_MS = 20 * 60 * 60 * 1000;

const currentFile = argValue("--current");
const archiveFile = argValue("--archive");
if (!currentFile || !archiveFile) throw new Error("--current と --archive を指定する");
const next = await readData(currentFile);
const archive = await readData(archiveFile);
// 【v451 ops】記録より古い実行のデータ（記録の仕事の順番が入れかわった）では書かない（古い題・時間に戻さない）
const decision = !archive?.invalid && isOlderThanArchive({ archive, next })
  ? { update: false, reason: `今回のデータ（${next.fetchedAt} に取得）が記録（${archive.fetchedAt}）より古い。順番が入れかわった実行なので書かない` }
  : core.decideArchiveUpdate({ archive: archive?.invalid ? { schema: 0, events: [] } : archive, next, refreshFetchedAfterMs: ARCHIVE_FETCHED_REFRESH_MS });
console.log(`記録：${decision.update ? "書く" : "書かない"}（${decision.reason}）`);
if (decision.update) {
  await mkdir(path.dirname(archiveFile), { recursive: true });
  // 差分が読みやすいように1件1行
  const stored = core.toStoredCalendarData(next);
  const { events, ...head } = stored;
  const text = `${JSON.stringify(head).slice(0, -1)},"events":[\n${events.map((event) => JSON.stringify(event)).join(",\n")}\n]}\n`;
  JSON.parse(text); // 壊れた JSON を書かない
  await writeFile(archiveFile, text, "utf8");
}
await setOutput({ changed: decision.update ? "true" : "false" });
