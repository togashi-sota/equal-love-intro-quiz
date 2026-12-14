// ホームの「はじめての方へ」の小さな案内（2026-12-15 v451 guide 新設・本人の指示 §7）。
//
// 【なぜ】初めて開いた人に「このアプリで何ができるか／音源が無くても使える所／音源・歌詞を入れると遊べる所／
// 登録や設定は後からできること」を伝えたい。ただし初回登録を必須にする案は不採用（本人の判断）。
// そこで、ホームに閉じられる小さなカードを1枚だけ出す。大きなチュートリアルや登録の強制はしない。
//   ［あとで］   … 今は閉じる。次にアプリを開いたとき、もう一度出す（LATER_LIMIT 回まで。しつこくしない）
//   ［スキップ］ … 今後は出さない
//   あとから見直す … 遊び方・機能ガイドの「はじめての人へ」の［はじめての案内をホームに出す］（reopenFirstRunGuide）
//
// 【既存の人には出さない】次のどれかに当たれば出さない（何も書かない）。
//   ・前の初回登録の完了の印（equalLoveIntroQuiz.onboardingCompleted）がある … 2026-08-15 以降に一度でも開いた端末はすべて立っている
//   ・アプリの保存データがある（ただし起動しただけで自動で書かれる端末の記録は数えない：AUTO_WRITTEN_KEYS）
// 【前の初回登録の判定の件】js/onboardingScreen.js の needsOnboarding() は「equalLoveIntroQuiz. で始まるキーが1つでもあれば既存」
// と見るが、v428（da743ec）から読み込みの時点で音楽の診断の記録（musicPlaybackHistory.v1）が先に書かれるため、
// 新しい端末でも既存扱いになっていた（v450 ideas #1・polish2 の調べ）。ここでは自動で書かれるキーを除いて判定する。
// 判定は、ほかの初期化（players の自動作成など）より先に main.js から1回だけ呼ぶ。
import { GAME_GUIDE_MODES } from "./data/gameGuideContent.js";

export const FIRST_RUN_GUIDE_KEY = "equalLoveIntroQuiz.firstRunGuide.v1";
export const ONBOARDING_COMPLETE_KEY = "equalLoveIntroQuiz.onboardingCompleted";
const APP_DATA_KEY_PREFIX = "equalLoveIntroQuiz.";
// ［あとで］を押せる回数。この回数に達したら、それ以上は出さない（スキップと同じ扱い）
export const LATER_LIMIT = 3;

// 起動しただけで（利用者が何もしなくても）自動で書かれるキー。「既存の人か」の判定には数えない。
// 出所：js/audioDiagnosticLog.js（音楽の診断の記録・再生中の印）、js/calendarHome.js（カレンダーの控え）、
// この案内の印、お祝いの表示を止める印（?celebration=off）。
// （最初のプレイヤーの枠 players も自動で作られるが、判定より後なので、ここには入れない）
export const AUTO_WRITTEN_KEYS = new Set([
  "equalLoveIntroQuiz.musicPlaybackHistory.v1",
  "equalLoveIntroQuiz.audioDiagnosticLog.v1",
  "equalLoveIntroQuiz.musicPlaybackActiveMarker.v1",
  "equalLoveIntroQuiz.calendarHomeDigest.v1",
  "equalLoveIntroQuiz.celebrationPopupsSuppressed",
  ONBOARDING_COMPLETE_KEY,
  FIRST_RUN_GUIDE_KEY,
]);

// 利用者が使って残したデータがあるか（純粋関数）
export function hasRealAppDataKeys(keys) {
  return (keys ?? []).some((key) => typeof key === "string" && key.startsWith(APP_DATA_KEY_PREFIX) && !AUTO_WRITTEN_KEYS.has(key));
}

// 保存した状態を読む（壊れた値は「無い」と同じ）
export function parseFirstRunGuideState(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const value = JSON.parse(raw);
    if (value && (value.status === "pending" || value.status === "done")) {
      const later = Number.isInteger(value.later) && value.later >= 0 ? value.later : 0;
      return { status: value.status, later };
    }
  } catch {
    // 読めない値は無視する
  }
  return null;
}

// 起動時の判定（純粋関数）。
//   stored              … parseFirstRunGuideState の結果（無ければ null）
//   onboardingCompleted … 前の初回登録の完了の印が "true" か
//   keys                … localStorage のキーの一覧
// 返り値：{ show: 出すか, write: 保存する新しい状態（保存しないときは null）, reason }
export function decideFirstRunGuide({ stored = null, onboardingCompleted = false, keys = [] } = {}) {
  if (stored?.status === "pending") return { show: true, write: null, reason: "pending" };
  if (stored?.status === "done") return { show: false, write: null, reason: "done" };
  if (onboardingCompleted) return { show: false, write: null, reason: "existing-onboarded" };
  if (hasRealAppDataKeys(keys)) return { show: false, write: null, reason: "existing-data" };
  return { show: true, write: { status: "pending", later: 0 }, reason: "new" };
}

// ［あとで］を押した後の状態（純粋関数）
export function stateAfterLater(state) {
  const later = (state?.later ?? 0) + 1;
  return later >= LATER_LIMIT ? { status: "done", later } : { status: "pending", later };
}

// カードの中身（純粋関数）。ゲームの名前と要るデータは js/data/gameGuideContent.js（遊び方の説明と同じデータ）から数える。
export function buildFirstRunGuideContent(modes = GAME_GUIDE_MODES) {
  const audioModes = modes.filter((mode) => mode.needs?.includes("audio"));
  const lyricsOnlyModes = modes.filter((mode) => mode.needs?.length === 1 && mode.needs[0] === "lyrics");
  // 出題の種類で音源か歌詞かが変わるゲーム（苦手曲を練習・オンライン対戦の歌詞クイズ対戦・1台で対戦・問題をつくる）。コールが要るもの（コールを覚える）は除く
  const lyricsOptionModes = modes.filter((mode) => mode.needs?.includes("audio") && mode.needs.includes("lyrics") && !mode.needs.includes("calls"));
  return {
    title: "はじめての方へ",
    lead: "登録なしで、このまま使えます。名前・推しメン・データは、あとからでOK。",
    rows: [
      { kind: "free", label: "音源なしでも", text: "曲の情報・メンバー・ライブ・聖地・写真・質問AI" },
      { kind: "audio", label: "音源を入れると", text: `${audioModes.find((mode) => mode.id === "intro")?.title ?? "イントロクイズ"}など${audioModes.length}種類のゲーム` },
      {
        kind: "lyrics",
        label: "歌詞を入れると",
        // カードは短く数だけ（SE で長くなりすぎるため）。名前は質問AI の「音源がなくても何ができる？」と遊び方の説明にある
        text: `${[...lyricsOnlyModes.map((mode) => mode.title), "歌詞を読む", "カラオケ"].join("・")}・ほか${lyricsOptionModes.length}種類のゲームも、歌詞の問題で`,
      },
    ],
    note: "閉じても［遊び方・機能ガイド］から、もう一度出せます。",
  };
}

// ---- ここから下は画面（localStorage と DOM）----

function readStorage() {
  try {
    return {
      stored: parseFirstRunGuideState(localStorage.getItem(FIRST_RUN_GUIDE_KEY)),
      onboardingCompleted: localStorage.getItem(ONBOARDING_COMPLETE_KEY) === "true",
      keys: Object.keys(localStorage),
    };
  } catch {
    return null; // 読めない端末（プライベートブラウズの一部など）では出さない
  }
}

function writeState(state) {
  try {
    localStorage.setItem(FIRST_RUN_GUIDE_KEY, JSON.stringify(state));
  } catch {
    // 保存できなくても、この起動中の表示は続ける
  }
}

// 引き継ぎ（機種変更コード）・バックアップからの復元に成功したとき（main.js）。前の端末で使っていた人なので、
// 再読み込みのあとに初めての案内を出さない（レビューの指摘）。ガイドの［はじめての案内をホームに出す］からは出せる
export function markFirstRunGuideDone(storage = globalThis.localStorage) {
  try {
    const later = parseFirstRunGuideState(storage.getItem(FIRST_RUN_GUIDE_KEY))?.later ?? 0;
    storage.setItem(FIRST_RUN_GUIDE_KEY, JSON.stringify({ status: "done", later }));
    return true;
  } catch {
    return false;
  }
}

let shouldShowThisLaunch = false;
let currentState = null;
let container = null;
let callbacks = {};

// 起動時に1回（main.js で、ほかの初期化より先に）。出すかどうかを決めて覚える。
// 前の初回登録の完了の印もここで立てる（前の版に戻したときに、必須の登録画面が急に出ないように）。
export function initFirstRunGuideState() {
  const read = readStorage();
  if (!read) return false;
  const decision = decideFirstRunGuide(read);
  if (decision.write) writeState(decision.write);
  currentState = decision.write ?? read.stored;
  shouldShowThisLaunch = decision.show;
  try {
    if (!read.onboardingCompleted) localStorage.setItem(ONBOARDING_COMPLETE_KEY, "true");
  } catch {
    // 書けなくても判定には影響しない
  }
  return shouldShowThisLaunch;
}

// 日本語の文を、言葉の切れ目（「・」「、」「。」の後と「など」の前）だけで折り返せるようにして入れる
// （css は word-break: keep-all。「ラ／イブ」のような言葉の途中の折り返しを防ぐ）
function appendWithBreaks(element, text) {
  // 後読みの正規表現は古い iPhone で読み込めないので使わず、区切りの印（\u0000）を入れてから分ける
  text.replace(/([・、。])/g, "$1\u0000").replace(/など/g, "\u0000など").split("\u0000").filter(Boolean).forEach((part, index) => {
    if (index > 0) element.appendChild(document.createElement("wbr"));
    element.appendChild(document.createTextNode(part));
  });
}

function makeButton(className, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function hide() {
  shouldShowThisLaunch = false;
  if (container) container.hidden = true;
}

function render() {
  if (!container) return;
  container.replaceChildren();
  if (!shouldShowThisLaunch) {
    container.hidden = true;
    return;
  }
  const content = buildFirstRunGuideContent();
  const head = document.createElement("div");
  head.className = "home-first-guide-head";
  const title = document.createElement("h2");
  title.id = "home-first-guide-title";
  title.className = "home-first-guide-title";
  title.textContent = content.title;
  const dismiss = document.createElement("div");
  dismiss.className = "home-first-guide-dismiss";
  const later = makeButton("home-first-guide-later", "あとで", () => {
    callbacks.playClickSound?.();
    currentState = stateAfterLater(currentState);
    writeState(currentState);
    hide();
  });
  later.setAttribute("aria-label", "あとで（次に開いたとき、もう一度出します）");
  const skip = makeButton("home-first-guide-skip", "スキップ", () => {
    callbacks.playClickSound?.();
    currentState = { status: "done", later: currentState?.later ?? 0 };
    writeState(currentState);
    hide();
  });
  skip.setAttribute("aria-label", "スキップ（今後は出しません）");
  dismiss.append(later, skip);
  head.append(title, dismiss);

  const lead = document.createElement("p");
  lead.className = "home-first-guide-lead";
  appendWithBreaks(lead, content.lead);

  const list = document.createElement("dl");
  list.className = "home-first-guide-rows";
  content.rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = `home-first-guide-row home-first-guide-row--${row.kind}`;
    const dt = document.createElement("dt");
    dt.textContent = row.label;
    const dd = document.createElement("dd");
    appendWithBreaks(dd, row.text);
    item.append(dt, dd);
    list.appendChild(item);
  });

  const actions = document.createElement("div");
  actions.className = "home-first-guide-actions";
  actions.append(
    makeButton("home-first-guide-open", "データの入れ方", () => {
      callbacks.playClickSound?.();
      callbacks.openDataManagement?.();
    }),
    makeButton("home-first-guide-open", "遊び方・機能ガイド", () => {
      callbacks.playClickSound?.();
      callbacks.openAppGuide?.();
    }),
  );

  const note = document.createElement("p");
  note.className = "home-first-guide-note";
  appendWithBreaks(note, content.note);

  container.append(head, lead, list, actions, note);
  container.hidden = false;
}

// element：ホームの入れ物（#home-first-guide）
// options：{ playClickSound, openDataManagement, openAppGuide }
export function initFirstRunGuideCard(element, options = {}) {
  container = element;
  callbacks = options;
  render();
}

// ガイドの［はじめての案内をホームに出す］から：もう一度「出す」状態にして描き直す
export function reopenFirstRunGuide() {
  currentState = { status: "pending", later: 0 };
  writeState(currentState);
  shouldShowThisLaunch = true;
  render();
}

export function isFirstRunGuideShown() {
  return Boolean(container && !container.hidden);
}
