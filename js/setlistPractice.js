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
import { isAwaitingAudioSource } from "./songReadiness.js";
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
  describePracticeCount,
  practiceSetName,
  practiceSetMemo,
  practicePlaybackLabel,
  keepsSetlistReturn,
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
// 問題をつくる・クイズ・結果・歌詞クイズ以外の画面（ゲーム一覧・特別モード一覧・セット一覧・ホームなど）に入ったら忘れる
// （main.js が画面が変わるたびに noteScreenForSetlistReturn を呼ぶ）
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
// 画面が変わったとき：印を持ち続けてよい画面（setlistPracticePlan.js の SETLIST_RETURN_KEEP_SCREENS）でなければ忘れる。
// 例：セトリから始めたクイズのあと［ゲーム一覧に戻る］→ 別のモードを遊んでも、その結果に［セトリに戻る］が出ないように
export function noteScreenForSetlistReturn(screenName) {
  if (!keepsSetlistReturn(screenName)) customQuizSetlistReturnScreen = null;
  if (!keepsSetlistReturn(screenName) && !PRACTICE_REOPEN_KEEP_SCREENS.includes(screenName)) pendingPracticeReopenKey = null;
}

// 【v451 live】思い出アルバムの中の欄から、聴く・クイズ・コールの画面へ行ったか（アルバムは戻ると描き直されて欄が閉じるので、
// 戻って描き直したときに［セトリ・感想など］と欄を開き直し、その位置まで動かすための印）。値は欄の reopenKey、無ければ null。
// 行き先（連続再生・コール表・問題をつくる・クイズ・結果）とアルバム以外の画面に入ったら忘れる
const PRACTICE_REOPEN_KEEP_SCREENS = Object.freeze(["continuousPlay", "liveCall", "photoStudio"]);
let pendingPracticeReopenKey = null;
// アルバムが欄を作り直すときに呼ぶ：その欄から出かけていたら true を返して忘れる
export function takePendingPracticeReopen(reopenKey) {
  if (!reopenKey || pendingPracticeReopenKey !== reopenKey) return false;
  pendingPracticeReopenKey = null;
  return true;
}
// 今の回がセトリから始めたものか（忘れない。結果画面で［セトリに戻る］を出すかに使う）
export function peekCustomQuizSetlistReturn() {
  return customQuizSetlistReturnScreen;
}

// 【v451 live 追加】セトリから始めたクイズの結果画面に［セトリに戻る］を出す（今の［オリジナル問題一覧に戻る］などはそのまま）。
// anchor の直後に1つだけ置く。セトリ以外から始めた回では置かない（前に置いたものは消す）。
// 押すと、覚えていた画面（セトリ・アルバム）へ actions.returnToSetlist(screen) で戻る
// （ライブ履歴・セトリは開いていた欄・スクロール位置がそのまま。アルバムは描き直されるので、欄を開き直してその位置へ動かす）
// isCustomQuizRun：今の回が「問題をつくる」の回か（main.js が渡す）。印が残っていても、別のモードの回なら出さない
export const SETLIST_RETURN_BUTTON_CLASS = "setlist-return-button";
export function syncSetlistReturnButton(anchor, { id, isCustomQuizRun = true } = {}) {
  if (!anchor || !id) return null;
  const doc = anchor.ownerDocument ?? document;
  // 前に置いたものを消す（画面の中にあれば id で、まだ画面に入っていない部品なら同じ親の中から）
  doc.getElementById(id)?.remove();
  anchor.parentNode?.querySelector?.(`[id="${id}"]`)?.remove();
  const screen = customQuizSetlistReturnScreen;
  if (!screen || !isCustomQuizRun) return null;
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

// 小さい字を、句のまとまり（「（」の前・「）」「。」「、」・空白のあと で区切る）ごとに折り返さない部品にして入れる。
// 狭い画面（SE）で「コール表な／し」のように語の途中で折れないように（文字そのものは textContent と同じ）
export function splitPracticePhrases(text) {
  const phrases = [];
  let current = "";
  for (const char of String(text ?? "")) {
    if (char === "（" && current) {
      phrases.push(current);
      current = "";
    }
    current += char;
    if (char === "）" || char === "。" || char === "、" || char === " ") {
      phrases.push(current);
      current = "";
    }
  }
  if (current) phrases.push(current);
  return phrases;
}
function setPhraseText(node, text) {
  node.replaceChildren(...splitPracticePhrases(text).map((phrase) => el("span", "setlist-practice-phrase", phrase)));
}

// 問題をつくるで実際にチェックが入る曲の数（音源の準備がない曲は選べない。js/customQuizScreen.js の applyCheckedState と同じ）
export function countSelectableSetlistSongs(songIds) {
  return (songIds ?? []).filter((songId) => {
    const song = getSongById(songId);
    return Boolean(song) && !isAwaitingAudioSource(song);
  }).length;
}

function setReadiness(control, readiness) {
  setPhraseText(control.sub, readiness.text);
  control.button.disabled = !readiness.ok;
  control.button.classList.toggle("is-unavailable", !readiness.ok);
}

// セトリの欄を作る。
// performance : { title, date, dayLabel, completeness, items }（SETLIST_PERFORMANCES・MEMBER_SOLO_SETLISTS の1件）
// options     : { onOpenAlbum?: () => void, isSolo?: boolean, reopenKey?: string }
//   reopenKey : 描き直しで欄が閉じる画面（思い出アルバム）用。ほかの画面へ出かけるときに覚え、takePendingPracticeReopen で使う
export function buildSetlistPracticePanel(performance, options = {}) {
  const plan = planSetlistSongs(performance?.items, (songId) => Boolean(getSongById(songId)));
  const box = el("details", "setlist-practice");
  box.dataset.setlistPractice = performance?.id ?? performance?.activityId ?? "";
  const summary = el("summary", "setlist-practice-summary");
  summary.appendChild(el("span", "setlist-practice-summary-title", "このセトリで予習・復習"));
  // 見出しの説明は、この欄に出すボタンに合わせる（アルバムの中ではアルバムのボタンを出さない）
  const hasAlbumButton = typeof options.onOpenAlbum === "function";
  summary.appendChild(el("span", "setlist-practice-summary-sub", hasAlbumButton ? "聴く・クイズ・コール・アルバム" : "聴く・クイズ・コール"));
  box.appendChild(summary);

  const body = el("div", "setlist-practice-body");
  box.appendChild(body);
  body.appendChild(el("p", "setlist-practice-scope", `${describePracticeScope(performance, todayInJapan())}の曲で練習します。セトリの曲順・曲目は変えません。`));

  const excludedCount = plan.covers.length + plan.unlisted.length;
  // 【v452 ux】披露の数（セトリの N曲）と、練習に使う異なる曲の数を1つの文で分けて書く（一覧の「22曲」と欄の「12曲」の差が分かるように）
  body.appendChild(el("p", "setlist-practice-count", describePracticeCount(plan)));
  const notes = [];
  if (performance?.completeness === "partial") notes.push("曲順の一部だけが分かっている公演です。分かっている曲だけで練習します。");
  // 曲名はアプリの曲名で出す（セトリの資料の表記「=LOVE」ではなく、楽曲一覧・セトリの行と同じ「＝LOVE」）
  if (plan.repeatedSongIds.length > 0) notes.push(`2回歌った曲（${titlesOf(plan.repeatedSongIds).join("・")}）は1回にまとめます。セトリ順に聴くときは、最初に歌った位置で流します。`);
  if (plan.arrangedSongIds.length > 0) notes.push(`アコースティックなど別の形で歌った曲（${titlesOf(plan.arrangedSongIds).join("・")}）も、アプリの音源で流し・出題します。`);
  if (plan.referenceCount > 0) notes.push("ファンの資料にしか無い行は、確かめられていないので使いません。");
  notes.forEach((text) => body.appendChild(el("p", "setlist-practice-note", text)));

  const status = el("p", "setlist-practice-device", "この端末の音源・歌詞・コール表を確かめています…");
  status.setAttribute("aria-live", "polite");
  body.appendChild(status);

  const grid = el("div", "setlist-practice-actions");
  body.appendChild(grid);
  const label = practicePlaybackLabel(performance);
  // ほかの画面へ出かける（アルバムの中なら、戻ったときに欄を開き直す印を付ける）
  const leave = (go) => {
    if (options.reopenKey) pendingPracticeReopenKey = options.reopenKey;
    go();
  };
  let matched = matchSetlistWithDevice(plan.songIds, {});
  const listen = actionButton("listen", "セトリ順に聴く", () => leave(() => actions.playInOrder?.(matched.audio.map(getSongById).filter(Boolean), label)));
  const intro = actionButton("intro", "イントロクイズ", () =>
    leave(() => actions.openCustomQuiz?.(QUIZ_TYPE_INTRO, { songIds: plan.songIds, name: practiceSetName(performance), memo: practiceSetMemo(performance) })),
  );
  const lyrics = actionButton("lyrics", "歌詞クイズ", () =>
    leave(() => actions.openCustomQuiz?.(QUIZ_TYPE_LYRICS, { songIds: plan.songIds, name: practiceSetName(performance), memo: practiceSetMemo(performance) })),
  );
  const calls = actionButton("calls", "コールを覚える", () => {
    callList.hidden = !callList.hidden;
    calls.button.setAttribute("aria-expanded", String(!callList.hidden));
  });
  calls.button.setAttribute("aria-expanded", "false");
  [listen, intro, lyrics, calls].forEach((control) => grid.appendChild(control.button));
  if (hasAlbumButton) {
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
    // 数えるのは、問題をつくるで実際にチェックが入る曲（音源の準備がない曲は選べないので除く。js/customQuizScreen.js の applyCheckedState と同じ）
    const selectableCount = countSelectableSetlistSongs(plan.songIds);
    const quizSub = (count) => (selectableCount >= MIN_QUIZ_SONGS ? `${count}曲から出題` : `${count}曲から出題（${MIN_QUIZ_SONGS}曲以上で作れます。曲を足せます）`);
    if (matched.audio.length > 0) setPhraseText(intro.sub, quizSub(matched.audio.length));
    if (matched.lyrics.length > 0) setPhraseText(lyrics.sub, quizSub(matched.lyrics.length));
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
          leave(() => actions.openCall?.(songId));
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
