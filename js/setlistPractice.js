// 「このセトリで予習・復習」の欄（v451 live・本人の指示 §5 案A）。
// ライブ履歴・セトリの「1公演のセットリスト」と、メンバーのソロ公演のセットリストの中に、閉じた欄を1つだけ置く。
// 欄を開くと、そのセトリの曲で次のことへ進める（どれも今ある画面・関数を開くだけ。同じ機能を別に作らない）：
//   ・セトリ順に聴く        → 連続再生（js/continuousPlay.js の startFromSetlist。音源のある曲だけ）
//   ・イントロクイズ        → 問題をつくる（オリジナル問題）の選曲画面に、セトリの曲を選んだ状態で開く（出題は音源のある曲だけ）
//   ・歌詞クイズ            → 同じ画面を歌詞クイズの種類で開く
//   ・コールを覚える        → コール表のある曲を並べ、押すとその曲のコール表（js/liveCallScreen.js）
//   ・お気に入り・苦手曲    → このセトリに入っている曲を名前で見せる（確認だけ。記録は変えない）
//   ・この公演のアルバム    → 思い出アルバム（呼び出し元が渡したときだけ。ライブ履歴の今のボタンと同じ処理）
//
// 【守ること】
// ・セトリの曲順・曲目は変えない。カバー曲・アプリ未収録の曲はクイズ・再生に入れず、名前を「入らない曲」に出す。
// ・端末に音源・歌詞・コール表が無い曲は数えず、開始の前に「何曲で遊べるか」を出す。0曲のボタンは押せなくして、
//   今ある「データを入れる画面へ」のボタン（js/dataImportPrompt.js）を出す。
// ・問題をつくるは「選んだ状態で開く」だけで、セットは保存しない（保存は利用者が［セットを保存する］を押したとき）。
//   ゲームの記録は、今の問題をつくると同じ扱い（プレイ履歴には残る・自己ベスト・称号・苦手曲の集計には入らない）。
// ・お気に入り・苦手曲・コールのデータには書き込まない（読むだけ）。
//
// 画面を開く処理（main.js の画面の切り替え）は initSetlistPractice() で受け取る。計算は js/setlistPracticePlan.js。
import { getSongById } from "./data/songs.js";
import { getImportedSongIds } from "./audioStorage.js";
import { getImportedLyricsSongIds } from "./lyricsStorage.js";
import { getAllReleasedCallRecords } from "./callStorage.js";
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { getWeakSongStats, computeWeakSongsFromStats } from "./weakSongStats.js";
import { computeLyricsQuizWeakSongs } from "./lyricsQuizWeakSongStats.js";
import { createDataImportButton } from "./dataImportPrompt.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { MIN_SONGS_REQUIRED } from "./quiz.js";
import {
  planSetlistSongs,
  matchSetlistWithDevice,
  describePracticeScope,
  describeReadiness,
  practiceSetName,
  practiceSetMemo,
  practicePlaybackLabel,
} from "./setlistPracticePlan.js";

// 問題をつくるの種類（js/customQuizPresets.js の CUSTOM_QUIZ_TYPE と同じ値）
const QUIZ_TYPE_INTRO = "intro";
const QUIZ_TYPE_LYRICS = "lyricsQuiz";
// 問題をつくるで、クイズを作れる最少の曲数（選曲画面と同じ値を使う）
const MIN_QUIZ_SONGS = MIN_SONGS_REQUIRED;

// main.js から受け取る「画面を開く」処理
//   playInOrder(songs, label)             : 連続再生をセトリ順で始めて、連続再生の画面へ
//   openCustomQuiz(quizType, prefill)     : 問題をつくるの選曲画面を、prefill（songIds・name・memo）で開く
//   openCall(songId)                      : その曲のコール表（使えなければ曲のページ）を開く
//   returnToSetlist(screen)               : 結果画面の［セトリに戻る］で、覚えていた画面へ戻る
let actions = {};

export function initSetlistPractice(newActions = {}) {
  actions = newActions;
}

// 問題をつくるの画面を「セトリから」開いたか（その画面の［戻る］・クイズの結果画面の［セトリに戻る］でセトリへ戻すため）。
// 値は戻る先の画面の名前（ライブ履歴・セトリなら "liveHub"、思い出アルバムなら "photoStudio"）。開いていなければ null。
// セット一覧・ホームを通ったら忘れる（main.js が clearCustomQuizSetlistReturn を呼ぶ）
let customQuizSetlistReturnScreen = null;
export function markCustomQuizOpenedFromSetlist(returnScreen = "liveHub") {
  customQuizSetlistReturnScreen = returnScreen || "liveHub";
}
export function clearCustomQuizSetlistReturn() {
  customQuizSetlistReturnScreen = null;
}
// 問題をつくるの［戻る］を押したとき：セトリから開いていれば戻る先の画面の名前を返して忘れる（それ以外は null）
export function takeCustomQuizSetlistReturn() {
  const value = customQuizSetlistReturnScreen;
  customQuizSetlistReturnScreen = null;
  return value;
}
// 今の回がセトリから始めたものか（忘れない。結果画面で［セトリに戻る］を出すかに使う）
export function peekCustomQuizSetlistReturn() {
  return customQuizSetlistReturnScreen;
}

// 【v451 live 追加】セトリから始めたクイズの結果画面に［セトリに戻る］を出す（今の［オリジナル問題一覧に戻る］などはそのまま）。
// anchor の直後に1つだけ置く。セトリ以外から始めた回では置かない（前に置いたものは消す）。
// 押すと、覚えていた画面（セトリ・アルバム）へ actions.returnToSetlist(screen) で戻る（開いていた欄・スクロール位置はそのまま）
export const SETLIST_RETURN_BUTTON_CLASS = "setlist-return-button";
export function syncSetlistReturnButton(anchor, { id } = {}) {
  if (!anchor || !id) return null;
  const doc = anchor.ownerDocument ?? document;
  // 前に置いたものを消す（画面の中にあれば id で、まだ画面に入っていない部品なら同じ親の中から）
  doc.getElementById(id)?.remove();
  anchor.parentNode?.querySelector?.(`[id="${id}"]`)?.remove();
  const screen = customQuizSetlistReturnScreen;
  if (!screen) return null;
  const button = doc.createElement("button");
  button.type = "button";
  button.id = id;
  button.className = `secondary-button ${SETLIST_RETURN_BUTTON_CLASS}`;
  button.textContent = "セトリに戻る";
  button.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_BACK);
    customQuizSetlistReturnScreen = null;
    button.remove();
    actions.returnToSetlist?.(screen);
  });
  anchor.after(button);
  return button;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function todayInJapan() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function titlesOf(songIds) {
  return songIds.map((id) => getSongById(id)?.title).filter(Boolean);
}

// この端末のデータ（読むだけ）。読めなかったものは空として扱う（欄に「確かめられませんでした」と出す）
async function readDeviceData() {
  let failed = false;
  const safe = (promise, fallback) =>
    Promise.resolve()
      .then(() => promise())
      .catch(() => {
        failed = true;
        return fallback;
      });
  const [audioIds, lyricsIds, callRecords] = await Promise.all([
    safe(getImportedSongIds, []),
    safe(getImportedLyricsSongIds, []),
    safe(getAllReleasedCallRecords, new Map()),
  ]);
  const callIds = [...(callRecords?.values?.() ?? [])].filter((record) => record?.current).map((record) => record.songId);
  const readLocal = (fn) => {
    try {
      return fn();
    } catch {
      return [];
    }
  };
  return {
    failed,
    audioIds,
    lyricsIds,
    callIds,
    favoriteIds: readLocal(getFavoriteSongIds),
    introWeakIds: readLocal(() => computeWeakSongsFromStats(getWeakSongStats()).map((stat) => stat.songId)),
    lyricsWeakIds: readLocal(() => computeLyricsQuizWeakSongs().map((stat) => stat.songId)),
  };
}

// 押す場所（大きい字の名前＋小さい字の曲数）
function actionButton(name, label, onClick) {
  const button = el("button", "setlist-practice-action");
  button.type = "button";
  button.dataset.practiceAction = name;
  button.appendChild(el("span", "setlist-practice-action-label", label));
  const sub = el("span", "setlist-practice-action-sub", "確かめています…");
  button.appendChild(sub);
  button.disabled = true;
  button.addEventListener("click", () => {
    if (button.disabled) return;
    playSfx(SFX_EVENTS.UI_CLICK);
    onClick();
  });
  return { button, sub };
}

function setReadiness(control, readiness) {
  control.sub.textContent = readiness.text;
  control.button.disabled = !readiness.ok;
  control.button.classList.toggle("is-unavailable", !readiness.ok);
}

// セトリの欄を作る。
// performance : { title, date, dayLabel, completeness, items }（SETLIST_PERFORMANCES・MEMBER_SOLO_SETLISTS の1件）
// options     : { onOpenAlbum?: () => void, isSolo?: boolean }
export function buildSetlistPracticePanel(performance, options = {}) {
  const plan = planSetlistSongs(performance?.items, (songId) => Boolean(getSongById(songId)));
  const box = el("details", "setlist-practice");
  box.dataset.setlistPractice = performance?.id ?? performance?.activityId ?? "";
  const summary = el("summary", "setlist-practice-summary");
  summary.appendChild(el("span", "setlist-practice-summary-title", "このセトリで予習・復習"));
  summary.appendChild(el("span", "setlist-practice-summary-sub", "聴く・クイズ・コール・アルバム"));
  box.appendChild(summary);

  const body = el("div", "setlist-practice-body");
  box.appendChild(body);
  body.appendChild(el("p", "setlist-practice-scope", `${describePracticeScope(performance, todayInJapan())}の曲で練習します。セトリの曲順・曲目は変えません。`));

  const excludedCount = plan.covers.length + plan.unlisted.length;
  const countParts = [];
  if (plan.covers.length > 0) countParts.push(`カバー曲 ${plan.covers.length}曲`);
  if (plan.unlisted.length > 0) countParts.push(`アプリ未収録 ${plan.unlisted.length}曲`);
  body.appendChild(
    el(
      "p",
      "setlist-practice-count",
      `練習に使う曲：${plan.songIds.length}曲${countParts.length > 0 ? `（${countParts.join("・")}は入りません）` : ""}`,
    ),
  );
  const notes = [];
  if (performance?.completeness === "partial") notes.push("曲順の一部だけが分かっている公演です。分かっている曲だけで練習します。");
  if (plan.repeatedTitles.length > 0) notes.push(`2回歌った曲（${plan.repeatedTitles.join("・")}）は1回にまとめます。`);
  if (plan.referenceCount > 0) notes.push(`ファンの資料にしか無い ${plan.referenceCount}行は使いません。`);
  notes.forEach((text) => body.appendChild(el("p", "setlist-practice-note", text)));

  const status = el("p", "setlist-practice-device", "この端末の音源・歌詞・コール表を確かめています…");
  status.setAttribute("aria-live", "polite");
  body.appendChild(status);

  const grid = el("div", "setlist-practice-actions");
  body.appendChild(grid);
  const label = practicePlaybackLabel(performance);
  let matched = matchSetlistWithDevice(plan.songIds, {});
  const listen = actionButton("listen", "セトリ順に聴く", () => actions.playInOrder?.(matched.audio.map(getSongById).filter(Boolean), label));
  const intro = actionButton("intro", "イントロクイズ", () =>
    actions.openCustomQuiz?.(QUIZ_TYPE_INTRO, { songIds: plan.songIds, name: practiceSetName(performance), memo: practiceSetMemo(performance) }),
  );
  const lyrics = actionButton("lyrics", "歌詞クイズ", () =>
    actions.openCustomQuiz?.(QUIZ_TYPE_LYRICS, { songIds: plan.songIds, name: practiceSetName(performance), memo: practiceSetMemo(performance) }),
  );
  const calls = actionButton("calls", "コールを覚える", () => {
    callList.hidden = !callList.hidden;
    calls.button.setAttribute("aria-expanded", String(!callList.hidden));
  });
  calls.button.setAttribute("aria-expanded", "false");
  [listen, intro, lyrics, calls].forEach((control) => grid.appendChild(control.button));
  if (typeof options.onOpenAlbum === "function") {
    const album = el("button", "setlist-practice-action");
    album.type = "button";
    album.dataset.practiceAction = "album";
    album.appendChild(el("span", "setlist-practice-action-label", "この公演のアルバム"));
    album.appendChild(el("span", "setlist-practice-action-sub", "写真・動画の思い出"));
    album.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      options.onOpenAlbum();
    });
    grid.appendChild(album);
  }

  // コール表のある曲（押すとその曲のコール表）
  const callList = el("div", "setlist-practice-calls");
  callList.hidden = true;
  body.appendChild(callList);

  const marks = el("div", "setlist-practice-marks");
  body.appendChild(marks);
  const importBox = el("div", "setlist-practice-import");
  body.appendChild(importBox);

  // 入らない曲（カバー曲・アプリ未収録）。名前を出して、クイズに出ない理由が分かるように
  if (excludedCount > 0) {
    const excluded = el("details", "setlist-practice-excluded");
    excluded.appendChild(el("summary", "setlist-practice-excluded-summary", `クイズ・再生に入らない曲（${excludedCount}曲）`));
    const list = el("ul", "setlist-practice-excluded-list");
    [...plan.covers.map((item) => ({ ...item, tag: "カバー曲" })), ...plan.unlisted.map((item) => ({ ...item, tag: "アプリ未収録" }))]
      .sort((a, b) => a.order - b.order)
      .forEach((item) => list.appendChild(el("li", null, `${item.order}. ${item.title}（${item.tag}）`)));
    excluded.appendChild(list);
    body.appendChild(excluded);
  }

  let loading = null;
  const refresh = () => {
    if (loading) return loading;
    loading = readDeviceData()
      .then((device) => {
        matched = matchSetlistWithDevice(plan.songIds, device);
        renderDeviceState(device);
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  };

  function renderDeviceState(device) {
    const total = plan.songIds.length;
    status.textContent = device.failed
      ? "この端末のデータの一部を確かめられませんでした。分かった分だけで数えています。"
      : `この端末で：音源 ${matched.audio.length}曲／歌詞 ${matched.lyrics.length}曲／コール表 ${matched.calls.length}曲（${total}曲中）`;
    setReadiness(listen, describeReadiness("audio", matched.audio.length));
    setReadiness(intro, describeReadiness("audio", matched.audio.length));
    setReadiness(lyrics, describeReadiness("lyrics", matched.lyrics.length));
    setReadiness(calls, describeReadiness("calls", matched.calls.length));
    // 問題をつくるには、セトリの曲（練習に使う曲）を全部選んだ状態で開く（セットを保存すれば、あとで音源・歌詞を足したときも同じセトリで遊べる）。
    // 出題は、そのうち音源（歌詞）のある曲だけ（問題をつくるの今の決まり）。その数を先に見せる。
    // 選んだ曲が4曲未満だと問題をつくるで作れない（js/customQuizScreen.js の MIN_SONGS_REQUIRED）ので、先に伝える
    const quizSub = (count) => (plan.songIds.length >= MIN_QUIZ_SONGS ? `${count}曲から出題` : `${count}曲から出題（${MIN_QUIZ_SONGS}曲以上で作れます。曲を足せます）`);
    if (matched.audio.length > 0) intro.sub.textContent = quizSub(matched.audio.length);
    if (matched.lyrics.length > 0) lyrics.sub.textContent = quizSub(matched.lyrics.length);
    if (matched.calls.length === 0) callList.hidden = true;

    callList.replaceChildren();
    if (matched.calls.length > 0) {
      callList.appendChild(el("p", "setlist-practice-calls-lead", `コール表がある曲（${matched.calls.length}曲）。押すとその曲のコール表を開きます。`));
      const row = el("div", "setlist-practice-call-row");
      matched.calls.forEach((songId) => {
        const chip = el("button", "setlist-practice-call-chip", getSongById(songId)?.title ?? songId);
        chip.type = "button";
        chip.dataset.songId = songId;
        chip.addEventListener("click", () => {
          playSfx(SFX_EVENTS.UI_CLICK);
          actions.openCall?.(songId);
        });
        row.appendChild(chip);
      });
      callList.appendChild(row);
    }

    // お気に入り・苦手曲（このセトリに入っている曲だけ。確認するだけ）
    marks.replaceChildren();
    const lines = [
      ["お気に入り", matched.favorites],
      ["苦手曲（イントロ）", matched.introWeak],
      ["苦手曲（歌詞）", matched.lyricsWeak],
    ].filter(([, ids]) => ids.length > 0);
    if (lines.length === 0) {
      marks.appendChild(el("p", "setlist-practice-mark is-empty", "このセトリに、お気に入り・苦手曲はありません。"));
    } else {
      lines.forEach(([name, ids]) => {
        const line = el("p", "setlist-practice-mark");
        line.appendChild(el("span", "setlist-practice-mark-name", `${name} ${ids.length}曲`));
        line.appendChild(document.createTextNode(titlesOf(ids).join("・")));
        marks.appendChild(line);
      });
      if (matched.introWeak.length > 0 || matched.lyricsWeak.length > 0) {
        marks.appendChild(el("p", "setlist-practice-mark-note", "苦手曲は、ホームの［苦手曲を練習］でまとめて練習できます。"));
      }
    }

    // 音源・歌詞が足りないときは、今ある「データを入れる画面へ」を出す
    importBox.replaceChildren();
    const missing = [];
    const unlocks = [];
    if (matched.audio.length === 0) {
      missing.push("音源");
      unlocks.push("セトリ順に聴く・イントロクイズ");
    }
    if (matched.lyrics.length === 0) {
      missing.push("歌詞");
      unlocks.push("歌詞クイズ");
    }
    if (missing.length > 0 && total > 0) {
      importBox.appendChild(
        el("p", "setlist-practice-import-text", `この端末には、このセトリの曲の${missing.join("・")}がまだありません。データを入れると、${unlocks.join("・")}が使えます。`),
      );
      importBox.appendChild(createDataImportButton({ label: "データを追加・更新へ" }));
    }
  }

  // 開いたときに端末のデータを読む（データを入れたあと開き直せば数え直す）
  box.addEventListener("toggle", () => {
    if (box.open) refresh();
  });
  box.refreshSetlistPractice = refresh; // テスト・画面の確かめ用
  return box;
}
