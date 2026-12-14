// 結果画面の「今回間違えた曲」から、その曲の復習へ進む小さな選択シート（2026-12-15 v451 review 新設・本人の指示 §6 案C）。
//
// 【なぜ要るか】今までは間違えた曲の名前が押せない札（span）で、曲の情報・歌詞・MV・コールへ行くには
//   ホームへ戻って楽曲一覧から探し直す必要があった。
// 【方針】
//   ・1曲ごとにボタンを並べない（結果画面を長くしない）。曲名の札を押したときだけ、この曲でできることを選ぶシートを出す。
//   ・行き先は今ある画面をそのまま使う（同じ機能を作り直さない）：
//       曲を聴く・楽曲の情報・歌詞を見る → 楽曲一覧のその曲の行（▶・歌詞を見る を押したのと同じ）
//       公式MV → 楽曲一覧と同じ YouTube の公式リンク
//       コールを覚える → 質問AI・全体検索と同じ「コールを覚える」のその曲
//       苦手曲を練習 → ホームの［苦手曲を練習］と同じ画面
//   ・画面の移り方は js/main.js の openSearchTarget（全体検索・質問AIの答えのボタンと同じ）に任せる。
//     そのため、行き先の［戻る］で結果画面へ戻り、結果画面の中身とスクロール位置もそのまま残る（main.js の searchReturn）。
//   ・音源・歌詞が無い曲は、行き先の画面の今の案内（「この端末に音源がありません。」「歌詞データがありません」）をそのまま使う。
// 【このファイルが持たないもの】クイズの結果・履歴のデータ（読むだけ・書き換えない）。

import { isLyricsQuizEligibleSong } from "./lyricsQuizQuestionBuilder.js";
import { songVideoButtonLabel } from "./songVideo.js";
import { hasAudioSource } from "./data/audioMetadata.js";
import { computeWeakSongsFromStats, getWeakSongStats } from "./weakSongStats.js";
import { getOutroWeakSongStats } from "./outroWeakSongStats.js";
import { getShuffleWeakSongStats } from "./shuffleWeakSongStats.js";

const OVERLAY_ID = "missed-song-review-sheet";

// 選べる操作の一覧（表示の順）。available(song) が false の操作は出さない。
// 歌詞の無い曲（Overture など）・動画の無い曲では、押しても何も無い操作を出さない（楽曲一覧と同じ考え方）。
export const MISSED_SONG_ACTIONS = Object.freeze([
  // 音源の収録が無い曲（楽曲一覧でも［▶］が出ない曲）では出さない
  { id: "listen", label: "曲を聴く", note: "楽曲一覧のこの曲を開いて再生します", available: (song) => hasAudioSource(song) },
  { id: "info", label: "楽曲の情報", note: "センター・参加メンバー・収録作品など", available: () => true },
  { id: "lyrics", label: "歌詞を見る", note: "歌詞が入っていれば、楽曲一覧で表示します", available: (song) => isLyricsQuizEligibleSong(song) },
  { id: "video", label: null, note: "YouTube の公式の動画を開きます", available: (song) => Boolean(song?.youtubeUrl) },
  { id: "call", label: "コールを覚える", note: "この曲のコール表を開きます", available: () => true },
  { id: "weak", label: "苦手曲を練習", note: "", available: () => true },
]);

// この曲で出す操作（id・表示名・説明）。DOM に触れない（テストで使う）
// weakStatus：その曲がいま苦手曲に入っているか（true／false／null＝分からない）
export function listMissedSongActions(song, { weakStatus = null } = {}) {
  if (!song) return [];
  return MISSED_SONG_ACTIONS.filter((action) => action.available(song)).map((action) => {
    if (action.id === "video") {
      return { id: "video", label: songVideoButtonLabel(song) ?? "MVを見る", note: action.note, href: song.youtubeUrl };
    }
    if (action.id === "weak") {
      return { id: "weak", label: action.label, note: describeWeakStatus(weakStatus) };
    }
    return { id: action.id, label: action.label, note: action.note };
  });
}

// 「苦手曲を練習」の説明。苦手曲は手で足すものではなく、答えた記録から自動で集まる（js/weakSongsScreen.js）ので、その決まりを書く
export function describeWeakStatus(weakStatus) {
  if (weakStatus === true) return "この曲は、いま苦手曲に入っています";
  return "3回以上答えて正答率が75%未満の曲が、自動で苦手曲に入ります";
}

// この結果画面（イントロ・アウトロ・ランダム再生のクイズ）の苦手曲の判定に、いまこの曲が入っているか。
// 判定は苦手曲を練習の画面と同じ関数（js/weakSongStats.js の computeWeakSongsFromStats）を使う。読むだけ
export function isSongCurrentlyWeak(songId) {
  return [getWeakSongStats, getOutroWeakSongStats, getShuffleWeakSongStats].some((getStats) =>
    computeWeakSongsFromStats(getStats()).some((stat) => stat.songId === songId)
  );
}

let callbacks = null;
let lastTrigger = null;

// callbacksArg：
//   openSongInList(songId, action)：楽曲一覧のその曲の行を開く。action は "listen"｜"lyrics"｜"info"（main.js）
//   openCall(songId)：コールを覚えるのその曲（main.js）
//   openWeakSongs()：苦手曲を練習の画面（main.js）
//   isWeakSong(songId)：いま苦手曲に入っているか（省略時は isSongCurrentlyWeak）
//   playClickSound()・playBackSound()：効果音（無くてもよい）
//   stopAudio()：結果画面で鳴っている音を止める（無くてもよい）
export function initMissedSongReview(callbacksArg) {
  callbacks = callbacksArg ?? {};
}

// 間違えた曲の札（押せるボタン）を container に並べ直す。結果画面・履歴の詳細の両方から使う
export function renderMissedSongChips(container, songs) {
  if (!container) return;
  container.replaceChildren(...(songs ?? []).filter(Boolean).map((song) => buildMissedSongChip(song, container.ownerDocument)));
}

export function buildMissedSongChip(song, doc = globalThis.document) {
  const chip = doc.createElement("button");
  chip.type = "button";
  chip.className = "missed-song-chip missed-song-chip--action";
  chip.dataset.songId = song.id;
  chip.setAttribute("aria-haspopup", "dialog");
  chip.setAttribute("aria-label", `${song.title}（この曲を復習する）`);
  chip.textContent = song.title;
  chip.addEventListener("click", () => openMissedSongSheet(song, chip));
  return chip;
}

function buildActionButton(action, doc) {
  // 公式の動画だけはリンク（楽曲一覧の［MVを見る］と同じく別のタブで開く）
  const element = doc.createElement(action.href ? "a" : "button");
  if (action.href) {
    element.href = action.href;
    element.target = "_blank";
    element.rel = "noopener noreferrer";
  } else {
    element.type = "button";
  }
  element.className = "missed-song-sheet-action";
  element.dataset.reviewAction = action.id;
  const label = doc.createElement("span");
  label.className = "missed-song-sheet-action-label";
  label.textContent = action.label;
  element.append(label);
  if (action.note) {
    const note = doc.createElement("span");
    note.className = "missed-song-sheet-action-note";
    note.textContent = action.note;
    element.append(note);
  }
  return element;
}

function safeIsWeak(songId) {
  try {
    const isWeak = typeof callbacks?.isWeakSong === "function" ? callbacks.isWeakSong : isSongCurrentlyWeak;
    return Boolean(isWeak(songId));
  } catch {
    return null;
  }
}

export function openMissedSongSheet(song, trigger = null) {
  const doc = trigger?.ownerDocument ?? globalThis.document;
  closeMissedSongSheet({ silent: true });
  callbacks?.playClickSound?.();
  lastTrigger = trigger;

  const overlay = doc.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.className = "modal-overlay missed-song-sheet-overlay";
  const card = doc.createElement("div");
  card.className = "modal-card missed-song-sheet";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", `${OVERLAY_ID}-title`);

  const closeButton = doc.createElement("button");
  closeButton.type = "button";
  closeButton.className = "modal-close-button";
  closeButton.setAttribute("aria-label", "閉じる");
  closeButton.textContent = "×";
  closeButton.addEventListener("click", () => closeMissedSongSheet());

  const eyebrow = doc.createElement("p");
  eyebrow.className = "missed-song-sheet-eyebrow";
  eyebrow.textContent = "間違えた曲を復習";
  const title = doc.createElement("h3");
  title.id = `${OVERLAY_ID}-title`;
  title.className = "missed-song-sheet-title";
  title.textContent = song.title;

  const list = doc.createElement("div");
  list.className = "missed-song-sheet-actions";
  listMissedSongActions(song, { weakStatus: safeIsWeak(song.id) }).forEach((action) => {
    const element = buildActionButton(action, doc);
    element.addEventListener("click", () => runAction(action, song));
    list.append(element);
  });

  const lead = doc.createElement("p");
  lead.className = "missed-song-sheet-lead";
  lead.textContent = "開いた先の［戻る］で、この結果に戻れます。";

  // 「戻れます」は操作の前に読む一言なので、見出しのすぐ下（SE でシートが下まで見えなくても読める）
  card.append(closeButton, eyebrow, title, lead, list);
  overlay.append(card);
  // 背景を押したら閉じる（ほかのモーダルと同じ）
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeMissedSongSheet();
  });
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMissedSongSheet();
  });
  doc.body.append(overlay);
  closeButton.focus({ preventScroll: true });
  return overlay;
}

export function closeMissedSongSheet({ silent = false, restoreFocus = true } = {}) {
  const overlay = globalThis.document?.getElementById(OVERLAY_ID);
  if (!overlay) return false;
  overlay.remove();
  if (!silent) callbacks?.playBackSound?.();
  if (restoreFocus && lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
  return true;
}

function runAction(action, song) {
  // 行き先へ移る前にシートを閉じる（戻ったときに開いたままにしない）
  closeMissedSongSheet({ silent: true, restoreFocus: false });
  if (action.id === "video") {
    // リンクは既定の動き（別のタブ）に任せる。結果画面の音だけ止める
    callbacks?.stopAudio?.();
    return;
  }
  // シートを開いている間は、背景のページが固定されている（js/scrollLock.js。body を position: fixed にして scrollY は 0）。
  // 閉じた直後の固定の解除（元の位置へ戻す）は MutationObserver の知らせ＝マイクロタスクで起きるので、その後に移る。
  // こうしないと、結果画面の位置が 0 として覚えられ、［戻る］で一番上に戻ってしまう（SE のエミュレーションで再現）。
  // マイクロタスクは同じ「押した」処理の中なので、［曲を聴く］の再生も押した操作として扱われる
  queueMicrotask(() => {
    if (action.id === "listen" || action.id === "info" || action.id === "lyrics") {
      callbacks?.openSongInList?.(song.id, action.id);
    } else if (action.id === "call") {
      callbacks?.openCall?.(song.id);
    } else if (action.id === "weak") {
      callbacks?.openWeakSongs?.();
    }
  });
}
