// 「設定・データ管理」の［この端末の保存容量（写真・動画・音源）］の欄（2026-12-05 v438 新設）。
// 欄を開いたときだけ数える（js/storageUsage.js）。新しい入口は作らない（既存の設定・データ管理の画面の中）。
import { collectStorageUsage, describeStorageUsage, formatSize, persistenceText } from "./storageUsage.js";
import { getStorageFailures, measureLocalStorage } from "./storageSafety.js";

// 【2026-12-08 v444 data-safety】アプリの記録（localStorage：履歴・称号・設定など文字のデータ）の大きさと、この起動中に保存できなかったもの。
// 上限はブラウザ・端末で違うので「あと何MB」とは言わない（5MB と決めつけない）。DOM に触れない（テストから呼ぶ）
export function describeLocalRecords(measure, failures = []) {
  const lines = [];
  // 文字数 × 2 バイト（ブラウザは UTF-16 で数えることが多い。目安）
  const top = measure.keys.filter((item) => item.chars >= 1024).slice(0, 3).map((item) => `${item.category} ${formatSize(item.chars * 2)}`);
  lines.push(`アプリの記録（プレイ履歴・称号・設定など）：約${formatSize(measure.totalChars * 2)}${top.length ? `（大きいもの：${top.join("、")}）` : ""}`);
  const failed = failures.filter((item) => item.count > 0 && item.notify !== false); // 作り直せる控え（ホームの予定の控えなど）は並べない
  if (failed.length) lines.push(`この起動中に、空きが足りず保存できなかったもの：${failed.map((item) => `${item.label}（${item.count}回）`).join("、")}。今までのデータは消えていません。端末の空き容量が少ないときや、アプリの記録の入れ物（写真・動画とは別）がいっぱいのときに起きます。`);
  return lines;
}

export function initStorageUsagePanel({ section, body, openPhotoBackup = null, requestPersist = null } = {}) {
  if (!section || !body) return;
  let busy = false;
  const render = async () => {
    if (busy) return;
    busy = true;
    body.replaceChildren(textLine("数えています（何も変えません）…", "storage-usage-status"));
    try {
      const usage = await collectStorageUsage();
      const list = document.createElement("ul");
      list.className = "storage-usage-list";
      list.id = "storage-usage-list";
      // 共通の CSS は変えず、この欄の中だけ左寄せ・点なし
      list.style.cssText = "margin:0 0 8px;padding:0;list-style:none;text-align:left;display:grid;gap:4px;font-size:0.86rem;line-height:1.6;";
      describeStorageUsage(usage).forEach((line) => {
        const item = document.createElement("li");
        item.dataset.key = line.key;
        item.textContent = line.text;
        list.append(item);
      });
      const persist = textLine(persistenceText(usage), "storage-usage-persist");
      const records = describeLocalRecords(measureLocalStorage(), getStorageFailures()).map((text, index) => textLine(text, index === 0 ? "storage-usage-records" : "storage-usage-failures"));
      const children = [list, ...records, persist];
      if (usage.persistSupported && usage.persisted === false && requestPersist) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary-button";
        button.id = "storage-usage-persist-button";
        button.textContent = "データを消さないようにブラウザに頼む";
        button.addEventListener("click", async () => {
          button.disabled = true;
          const granted = await requestPersist();
          busy = false;
          await render();
          const note = textLine(granted ? "ブラウザが受け付けました。" : "ブラウザは今は受け付けませんでした（ホーム画面に追加したアプリで開くと、受け付けられやすい端末があります）。", "storage-usage-persist-result");
          body.append(note);
        });
        children.push(button);
      }
      children.push(textLine("保存できないとき：いらない作品・動画を消すか、端末の空き容量を増やしてください。写真・動画はこの端末の中だけにあり、どこにも送っていません（自動のクラウド保存はありません）。", "storage-usage-help"));
      if (openPhotoBackup) {
        const backup = document.createElement("button");
        backup.type = "button";
        backup.className = "secondary-button";
        backup.id = "storage-usage-backup-button";
        backup.textContent = "写真・動画のバックアップを作る";
        backup.addEventListener("click", () => openPhotoBackup());
        children.push(backup);
      }
      body.replaceChildren(...children);
    } catch {
      body.replaceChildren(textLine("数えられませんでした（データはそのままです）。", "storage-usage-status"));
    } finally {
      busy = false;
    }
  };
  section.addEventListener("toggle", () => {
    if (section.open) render();
  });
  return { render };
}

function textLine(text, id) {
  const p = document.createElement("p");
  p.className = "lyrics-import-caption";
  p.style.textAlign = "left";
  p.id = id;
  p.textContent = text;
  return p;
}
