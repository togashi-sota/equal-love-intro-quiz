// 【v442】バックアップを「書き出した（ファイルを保存した）日時」をこの端末に覚える小さなファイル（2026-12-07 新設）。
// 本人の依頼：バックアップの入口を1つにまとめ、種類ごとに「いつ書き出したか」が分かるように。
// ・覚えるのは日時だけ（ファイルの中身・名前・写真は覚えない）。どこにも送らない。
// ・形：localStorage「equalLoveBackup.lastExport.v1」＝{ photos?: ISO文字列, seichi?: ISO文字列, calls?: ISO文字列 }
//   photos＝思い出の写真・動画（.zip）、seichi＝聖地巡礼の記録と写真（.json）、calls＝コールの書き出し（.json）
// ・称号・プレイ履歴の自動のクラウド保存は、前からある「equalLoveIntroQuiz.backupLastSuccessAt」（js/backupSync.js）をそのまま使う（ここでは書かない）。

export const BACKUP_EXPORT_KEY = "equalLoveBackup.lastExport.v1";
export const BACKUP_EXPORT_KINDS = Object.freeze(["photos", "seichi", "calls"]);

export function readBackupExports(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(BACKUP_EXPORT_KEY) ?? "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const kind of BACKUP_EXPORT_KINDS) {
      if (typeof raw[kind] === "string" && !Number.isNaN(Date.parse(raw[kind]))) out[kind] = raw[kind];
    }
    return out;
  } catch {
    return {};
  }
}

// 書き出した（保存の画面を開いた・ダウンロードした）ときに呼ぶ。覚えられなくても何もしない
export function recordBackupExport(kind, { now = new Date(), storage = globalThis.localStorage } = {}) {
  if (!BACKUP_EXPORT_KINDS.includes(kind)) return false;
  try {
    const current = readBackupExports(storage);
    current[kind] = now.toISOString();
    storage?.setItem(BACKUP_EXPORT_KEY, JSON.stringify(current));
    return true;
  } catch {
    return false;
  }
}

// 「12月7日 14:05」（今年）／「2025年12月7日 14:05」（去年より前）。無ければ「まだ書き出していません」
export function formatBackupTime(iso, { now = new Date(), never = "まだ書き出していません" } = {}) {
  const time = typeof iso === "string" ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return never;
  const date = new Date(time);
  const pad = (value) => String(value).padStart(2, "0");
  const day = `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${pad(date.getMinutes())}`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}年${day}`;
}

// 設定の「バックアップ・機種変更」の欄の「前回：…」を埋める（index.html の data-backup-last="photos" などの要素）。
// cloudIso：称号・プレイ履歴の自動のクラウド保存の最後の時刻（無ければ null）
export function fillBackupTimes(root = globalThis.document, { cloudIso = null, now = new Date(), storage = globalThis.localStorage } = {}) {
  if (!root?.querySelectorAll) return 0;
  const times = readBackupExports(storage);
  let filled = 0;
  root.querySelectorAll("[data-backup-last]").forEach((element) => {
    const kind = element.getAttribute("data-backup-last");
    if (kind === "cloud") {
      element.textContent = cloudIso ? `前回の自動保存：${formatBackupTime(cloudIso, { now })}` : "自動保存：まだ確認できていません（通信できるときに自動で保存します）";
    } else {
      element.textContent = `前回の書き出し：${formatBackupTime(times[kind], { now })}`;
    }
    element.dataset.state = kind === "cloud" ? (cloudIso ? "done" : "none") : times[kind] ? "done" : "none";
    filled += 1;
  });
  return filled;
}
