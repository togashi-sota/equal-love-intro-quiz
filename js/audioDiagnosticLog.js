// 「新規プレイのたびに第1問だけ無音になる」バグの原因調査のための、
// 音源まわりの操作を1本のタイムラインとして記録する共通モジュール（2026-09-23新設、本人指示）。
//
// 【なぜ必要か】これまでのブラウザコンソールへのconsole.log出力だけでは、本人がiPhone
// 実機のSafari/PWAの開発者コンソールに簡単にアクセスできないため、実機で見つかった症状の
// 証拠を確認する手段が無かった。このファイルは、js/audio.js・js/soundManager.js等が
// 記録するイベントを、時系列の1本のログ（テキスト）としてメモリ上に保持し、
// js/debugAudioLogScreen.jsの隠し画面から「コピー」できるようにするための土台。
//
// 【設計方針】既存のconsole.log出力（診断用途、開発者向け）は一切変更せず、それに
// "併せて"このモジュールへも記録する（呼び出し側の変更を最小限にするため、
// js/audio.jsのdiag()関数の中からこのモジュールを呼ぶだけで、他のファイルは無改修で済む
// 箇所が大半）。ユーザー向けの表示・ゲーム進行には一切影響しない、完全に読み取り専用の
// 記録係。

const MAX_ENTRIES = 1000; // 長時間触っても際限なく増え続けないよう、古いものから捨てる
const entries = [];
const logStartTime = performance.now();

// 【2026-11-XX新設・本人指示：一瞬協力Q1のNotSupportedError再調査、次回への備え】
// 通常はページのリロードだけで記録が失われる（performance.now()由来のelapsedMsも
// メモリ上のentries配列もリセットされるため）。本人からの明示的な要望
// 「リロード程度では消えにくくする方法を検討してほしい。ただし古いログと混ざって
// 誤診する方が危険なら無理に行わなくて良い」を受け、sessionStorage（同じタブ・
// 同じ起動セッションの間だけ残る、アプリを完全に終了すれば消える）へも保存する。
// 【誤診対策】リロードをまたぐと、performance.now()基準のelapsedMsは前回の記録と
// 連続しない（新しいログはゼロから数え直す）ため、時系列を誤解しないよう、
// 各記録に絶対時刻（atIso）を必ず付け、復元時には目立つ区切り行を1本挿入する。
const SESSION_STORAGE_KEY = "equalLoveIntroQuiz.audioDiagnosticLog.v1";
// sessionStorageの容量を圧迫しない範囲で、直近の記録だけを保存する
// （本文の表示・コピー自体はメモリ上のMAX_ENTRIES件をそのまま使うため、ここを絞っても
// 「今のページ表示」には影響しない。あくまで次回リロード直後に復元する分の上限）。
const SESSION_STORAGE_MAX_ENTRIES = 300;

function loadPersistedEntriesOnce() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;
    const restored = JSON.parse(raw);
    if (!Array.isArray(restored) || restored.length === 0) return;
    entries.push(...restored);
    entries.push({
      elapsedMs: 0,
      label: "===== ここでページが再読み込みされました（この行より上は前回の読み込み時の記録・下の経過msは0からやり直し） =====",
      detail: { restoredAt: new Date().toISOString() },
    });
  } catch {
    // sessionStorageが使えない環境（プライベートブラウジング等）でも、通常のメモリ上の
    // ログ記録自体は問題なく続行できるため、ここでの失敗は無視してよい。
  }
}
loadPersistedEntriesOnce();

function persistEntries() {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(entries.slice(-SESSION_STORAGE_MAX_ENTRIES)));
  } catch {
    // 容量超過・プライベートブラウジング等での失敗は無視する（あくまで保険的な機能のため、
    // 失敗してもメモリ上の記録・アプリの動作自体には一切影響させない）。
  }
}

// tag: "[UNLOCK]" 等の分類タグ（無くても良い）。label: 内容の説明。detail: 任意の追加情報。
export function recordAudioDiagnostic(label, detail) {
  const elapsedMs = Math.round(performance.now() - logStartTime);
  entries.push({ elapsedMs, label, detail, atIso: new Date().toISOString() });
  if (entries.length > MAX_ENTRIES) {
    entries.shift();
  }
  persistEntries();
}

// 現在の記録全体を、コピー&ペーストしやすい1つのテキストへ整形する。
export function formatAudioDiagnosticLogText() {
  if (entries.length === 0) {
    return "（まだ記録がありません。クイズを1回プレイしてから、もう一度この画面を開いてください）";
  }
  const lines = entries.map((entry) => {
    const timeLabel = `+${String(entry.elapsedMs).padStart(7, " ")}ms`;
    const timeIso = entry.atIso ? ` (${entry.atIso})` : "";
    let line = `${timeLabel}${timeIso}  ${entry.label}`;
    if (entry.detail !== undefined) {
      try {
        line += `  ${JSON.stringify(entry.detail)}`;
      } catch {
        line += `  ${String(entry.detail)}`;
      }
    }
    return line;
  });
  return lines.join("\n");
}

// 記録をすべて消す（本人が「ここから新しく記録し直したい」ときに使う）。
export function clearAudioDiagnosticLog() {
  entries.length = 0;
  persistEntries();
}

// 今何件記録されているか（デバッグ画面の見出し表示用）。
export function getAudioDiagnosticLogCount() {
  return entries.length;
}

// ===== 音楽プレイヤーの再生記録（2026-12-03新設・音楽のバックグラウンド再生の改善） =====
//
// 【なぜ別に持つか】上の記録（sessionStorage）は「同じ起動の間だけ」残る。ところが、画面ロック中に
// 音楽が止まる不具合では、OS がアプリごと終了させる（メモリー不足・強制終了など）ことがあり、
// その場合は次に開いたときに記録が消えてしまい、何が起きたのか確かめられない。
// そこで、連続再生（音楽プレイヤー）の出来事だけを、件数と容量に上限を付けて
// localStorage（この端末の中だけ。外部へは送らない）にも残す。
// - 上の共有タイムラインにも同じ内容を書く（recordAudioDiagnostic）ので、クイズの記録と時系列で並べて見られる。
// - 記録するのは、曲名・時刻・再生状態・画面の表示状態・OS とブラウザの種類だけ。
//   音源・写真・位置情報・アカウント情報・名前（プレイヤー名・プレイリスト名など）は記録しない（呼び出し側の約束）。
// - 「記録が無い＝正常」ではない：OS が JavaScript を止めている間は、何も記録できない。
const MUSIC_HISTORY_STORAGE_KEY = "equalLoveIntroQuiz.musicPlaybackHistory.v1";
export const MUSIC_HISTORY_MAX_ENTRIES = 600;
// 保存する文字数の上限（およそ 250KB。localStorage 全体〈多くの端末で約5MB〉を圧迫しないため）。
export const MUSIC_HISTORY_MAX_CHARS = 250000;
// 1件あたりの詳細の文字数の上限（大きすぎる情報が紛れ込んでも、記録全体が膨らまないように）。
const MUSIC_HISTORY_DETAIL_MAX_CHARS = 600;

let musicHistory = null; // 初めて使うときに localStorage から読み込む

function loadMusicHistory() {
  if (musicHistory !== null) return musicHistory;
  musicHistory = [];
  try {
    const raw = localStorage.getItem(MUSIC_HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) musicHistory = parsed.filter((entry) => entry && typeof entry.l === "string");
    }
  } catch {
    musicHistory = [];
  }
  return musicHistory;
}

function shortenDetail(detail) {
  if (detail === undefined) return undefined;
  try {
    const text = JSON.stringify(detail);
    if (text.length <= MUSIC_HISTORY_DETAIL_MAX_CHARS) return detail;
    return `${text.slice(0, MUSIC_HISTORY_DETAIL_MAX_CHARS)}…（省略）`;
  } catch {
    return String(detail).slice(0, MUSIC_HISTORY_DETAIL_MAX_CHARS);
  }
}

// 件数・文字数の上限を超えないよう、古いものから捨てて保存する。保存できない（容量不足・
// プライベートブラウズ等）ときは、さらに半分に減らして1回だけ試し、それでもだめなら諦める
// （記録のために再生を止めることは絶対にしない）。
function persistMusicHistory() {
  const history = loadMusicHistory();
  while (history.length > MUSIC_HISTORY_MAX_ENTRIES) history.shift();
  let text = JSON.stringify(history);
  while (text.length > MUSIC_HISTORY_MAX_CHARS && history.length > 1) {
    history.splice(0, Math.ceil(history.length / 4));
    text = JSON.stringify(history);
  }
  try {
    localStorage.setItem(MUSIC_HISTORY_STORAGE_KEY, text);
  } catch {
    try {
      history.splice(0, Math.ceil(history.length / 2));
      localStorage.setItem(MUSIC_HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // 保存できなくても、メモリー上の記録と再生はそのまま続ける
    }
  }
}

// 音楽プレイヤーの出来事を1件記録する（共有タイムライン＋端末に残る記録の両方）。
// code：記録の種類（短い英字。js/continuousPlayEngine.js の MUSIC_LOG_CODE）。「止まった場面の候補」を
// 機械的に作るために使う（js/musicStopAnalysis.js）。無くてもよい（2026-12-03 夕方に追加）。
export function recordMusicPlaybackDiagnostic(label, detail, code) {
  recordAudioDiagnostic(`[MUSIC] ${label}`, detail);
  const history = loadMusicHistory();
  const entry = { t: new Date().toISOString(), l: String(label) };
  if (typeof code === "string" && code !== "") entry.c = code;
  const shortDetail = shortenDetail(detail);
  if (shortDetail !== undefined) entry.d = shortDetail;
  history.push(entry);
  persistMusicHistory();
}

// 端末に残っている音楽プレイヤーの記録そのもの（古い順の写し）。「止まった場面の候補」を作るのに使う。
export function getMusicPlaybackHistoryEntries() {
  return loadMusicHistory().map((entry) => ({ ...entry }));
}

// 端末に残っている音楽プレイヤーの記録を、コピーしやすいテキストにする（古い順）。
export function formatMusicPlaybackHistoryText() {
  const history = loadMusicHistory();
  if (history.length === 0) return "（音楽プレイヤーの記録はまだありません）";
  return history
    .map((entry) => {
      let line = `${entry.t}  ${entry.l}`;
      if (entry.d !== undefined) {
        try {
          line += `  ${typeof entry.d === "string" ? entry.d : JSON.stringify(entry.d)}`;
        } catch {
          line += `  ${String(entry.d)}`;
        }
      }
      return line;
    })
    .join("\n");
}

export function getMusicPlaybackHistoryCount() {
  return loadMusicHistory().length;
}

// 本人が「消す」を選んだときだけ呼ぶ。
export function clearMusicPlaybackHistory() {
  musicHistory = [];
  try {
    localStorage.removeItem(MUSIC_HISTORY_STORAGE_KEY);
  } catch {
    // 消せない環境でも、メモリー上は空にする
  }
}

// テスト用：localStorage から読み直させる（本番の呼び出し元は使わない）。
export function reloadMusicPlaybackHistoryForTests() {
  musicHistory = null;
}
