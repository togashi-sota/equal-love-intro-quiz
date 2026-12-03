// 音楽プレイヤー（連続再生）の「止まった原因を調べるための記録」をまとめるファイル
// （2026-12-03新設・音楽のバックグラウンド再生の改善）。
//
// 記録の置き場所は、既存の js/audioDiagnosticLog.js（クイズの音声の記録と同じ時系列）を使い、
// 重複した仕組みは作らない。このファイルは次の3つだけを担当する。
// ① 起動したときに「端末・ブラウザの種類」「使える機能」「曲の切り替え方」を1行記録する
// ② 「前回の起動では、再生中のまま記録が途切れたか」を調べる（OS による終了・強制終了などの手がかり）
// ③ 本人がコピーして渡せる、1つのまとまったテキストを作る
//
// 【記録しないもの】音源・写真・位置情報・アカウント情報・プレイヤー名・プレイリスト名など。
// 端末の中（localStorage）だけに残り、外部へは送らない。本人が画面から消せる。
// 【注意】OS が JavaScript を止めている間は何も記録できないので、「記録が無い＝正常」ではない。

import {
  recordMusicPlaybackDiagnostic,
  formatMusicPlaybackHistoryText,
  getMusicPlaybackHistoryCount,
  getMusicPlaybackHistoryEntries,
  clearMusicPlaybackHistory,
  MUSIC_HISTORY_MAX_ENTRIES,
} from "./audioDiagnosticLog.js";
import { describeAudioPlatform } from "./audioPlatform.js";
import { MUSIC_LOG_CODE } from "./continuousPlayEngine.js";
import { analyzeMusicStops, formatMusicStopSummary } from "./musicStopAnalysis.js";

export const MUSIC_ACTIVE_MARKER_STORAGE_KEY = "equalLoveIntroQuiz.musicPlaybackActiveMarker.v1";

function safeStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

// 「今、音楽が再生中」という印を付ける（再生中になったときだけ書く。毎秒は書かない）。
export function markMusicPlaybackActive(info, storage) {
  const target = safeStorage(storage);
  try {
    target?.setItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY, JSON.stringify({ at: new Date().toISOString(), ...info }));
  } catch {
    // 書けなくても再生には影響しない
  }
}

export function clearMusicPlaybackActiveMarker(storage) {
  const target = safeStorage(storage);
  try {
    target?.removeItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY);
  } catch {
    // 消せなくても再生には影響しない
  }
}

// ページを閉じる合図（pagehide）が来たことを印に書き足す（印があるときだけ）。
export function notePagehideOnActiveMarker(storage) {
  const target = safeStorage(storage);
  try {
    const raw = target?.getItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY);
    if (!raw) return;
    const marker = JSON.parse(raw);
    marker.pagehideAt = new Date().toISOString();
    target.setItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY, JSON.stringify(marker));
  } catch {
    // 書けなくても再生には影響しない
  }
}

// 起動時に1回だけ呼ぶ：前回の印が残っていれば、それを返して消す（無ければ null）。
export function takePreviousMusicSessionMarker(storage) {
  const target = safeStorage(storage);
  try {
    const raw = target?.getItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY);
    if (!raw) return null;
    target.removeItem(MUSIC_ACTIVE_MARKER_STORAGE_KEY);
    const marker = JSON.parse(raw);
    return marker && typeof marker === "object" ? marker : null;
  } catch {
    return null;
  }
}

// 前回の印から、記録に残す説明文を作る（原因は断定しない）。
export function describePreviousMusicSessionMarker(marker) {
  if (!marker) return null;
  const closing = marker.pagehideAt
    ? "ページを閉じる合図（pagehide）は記録されていました（本人がアプリやタブを閉じた・OS が裏で閉じた などが考えられます）"
    : "ページを閉じる合図（pagehide）は記録されていません（強制終了・OS によるアプリの終了・ブラウザの異常終了などが考えられます。断定はできません）";
  return `前回の起動は、音楽の再生中のまま記録が終わっています。${closing}`;
}

export function recordMusicEnvironmentOnStartup({ platform, apiSupport, strategy, strategyOverride }) {
  recordMusicPlaybackDiagnostic("アプリ起動：音楽プレイヤーの準備", {
    env: describeAudioPlatform(platform),
    os: platform.os,
    osVersion: platform.osVersion,
    browser: platform.browser,
    engine: platform.engine,
    standalone: platform.isStandalone,
    inAppBrowser: platform.isInAppBrowser,
    api: apiSupport,
    trackSwitch: strategy,
    trackSwitchSetting: strategyOverride,
  }, MUSIC_LOG_CODE.BOOT);
}

// アプリ内ブラウザ（LINE など）で開いているときの、利用者向けの短い注意。それ以外は null。
export function inAppBrowserAdvice(platform) {
  if (!platform?.isInAppBrowser) return null;
  return "LINE などのアプリの中で開いたページでは、画面を消すと音楽が止まることがあります（アプリ側の決まりのため）。Safari や Chrome で開くか、ホーム画面に追加して使ってください。";
}

const API_LABELS = [
  ["mediaSession", "Media Session（ロック画面・通知欄の表示と操作）"],
  ["setPositionState", "再生位置の表示（setPositionState）"],
  ["audioSession", "Audio Session（音の種類の設定）"],
];

// 「止まった場面の候補」の要約だけ（記録をまだ全部は見ない人向け。entries を渡さなければ端末の記録を使う）。
export function buildMusicStopSummaryText(entries = getMusicPlaybackHistoryEntries(), options) {
  return formatMusicStopSummary(analyzeMusicStops(entries), options);
}

// 本人がコピーして渡すためのテキスト（環境の要約 → 今の状態 → 止まった場面の候補 → 端末に残っている記録）。
export function buildMusicDiagnosticsReport({ platform, apiSupport, strategy, strategyOverride, state, engineDiagnostics, entries }) {
  const lines = [];
  lines.push("===== ＝LOVE アプリ 音楽プレイヤーの記録 =====");
  lines.push(`作成：${new Date().toISOString()}`);
  lines.push(`端末：${describeAudioPlatform(platform)}`);
  lines.push(
    `使える機能：${API_LABELS.map(([key, label]) => `${label}=${apiSupport?.[key] ? "あり" : "なし"}`).join(" ／ ")}` +
      (apiSupport?.audioSessionType ? `（Audio Session の種類：${apiSupport.audioSessionType}）` : ""),
  );
  lines.push(
    `曲の切り替え方：${strategy === "loop-wrap" ? "実験的なループ検出（loop-wrap）" : "標準（曲の終わりで先読みした次の曲へ・ended）"}（設定：${strategyOverride}）`,
  );
  if (state) {
    lines.push(
      `今の状態：${state.status}${state.pauseReason ? `（理由：${state.pauseReason}）` : ""} ／ ` +
        `曲：${state.currentSong?.title ?? "なし"} ／ ${state.currentIndex + 1}/${state.queueLength}曲 ／ リピート：${state.repeatMode} ／ シャッフル：${state.shuffle ? "あり" : "なし"}`,
    );
  }
  if (engineDiagnostics) {
    lines.push(`内部の様子：${JSON.stringify(engineDiagnostics)}`);
  }
  lines.push("※ OS が JavaScript を止めている間は記録できないため、「記録が無い＝正常」ではありません。");
  lines.push(buildMusicStopSummaryText(entries ?? getMusicPlaybackHistoryEntries()));
  lines.push(`----- 端末に残っている記録（古い順・最大${MUSIC_HISTORY_MAX_ENTRIES}件・${getMusicPlaybackHistoryCount()}件） -----`);
  lines.push(formatMusicPlaybackHistoryText());
  return lines.join("\n");
}

export { recordMusicPlaybackDiagnostic, getMusicPlaybackHistoryCount, clearMusicPlaybackHistory };
