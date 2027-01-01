// 称号への導線の画面の部品（v472 titles・本人の依頼 2026-12-28 §6〜§8。v473 §6 で結果画面の理由の1行を足した）。
//   ・各ゲームの設定画面の右上に［称号 n/m］：押すと、そのゲームの称号だけの一覧が開く（js/achievementList.js）
//   ・［この称号に挑戦する］：対応する設定を選んだ設定画面を開く（ゲームは始めない。［開始する］は利用者が押す）
//   ・挑戦中の帯：設定画面の上に1つだけ。条件・今の設定で取れるか（外れたら理由）・音源が足りないときの案内
// 判定や条件の中身は js/titleChallenge.js（DOM を使わない）。ここは画面に出すことだけ。
//
// 【ゲームを邪魔しない決まり】ボタンと帯は設定画面だけに置く。問題画面（プレイ中）には何も出さないので、
// 称号の画面を開いてゲームが止まったり、難しさが変わったりすることは無い。
// （【v475 titles・§3】例外は1つだけ：一瞬マスターに挑戦中の回で「もう一度聞く」を押したあと、一瞬チャレンジの問題画面の
//   上の行に小さく「この回は一瞬マスターの対象外」と出す。ダイアログは出さず、ボタンも動かさない。js/instantChallengeScreen.js）
// 【ホームの［スタート］の位置は変えない】イントロクイズはホームの板で遊ぶのがふだんの入口なので、
// ボタンはホームの［スタート］より下の小さな入口の並び（プレイ履歴・遊び方・機能ガイドの横）に置き、
// 挑戦中の帯も［スタート］より下（板の中のお知らせの下）に出す。［スタート］より上には何も足さない。
// ゲーム画面（ゲーム一覧）のイントロクイズの欄にも同じボタンを置く。
import { getAchievementListSnapshot } from "./achievementProgress.js";
import {
  MODE_TITLE_GROUPS,
  countModeTitles,
  resolveTimeAttackGroupKey,
  buildTitleChallengePreset,
  summarizeTitleChallenge,
  checkSettingsForTitle,
  setActiveTitleChallenge,
  getActiveTitleChallenge,
  clearActiveTitleChallenge,
  describeQuizTitleChallengeOutcome,
} from "./titleChallenge.js";
import { normalizeQuizClearResult } from "./achievementEvaluation.js";
import { resolveSongPool, QUESTION_SOURCE_TYPE } from "./questionSource.js";
import { filterSongsWithImportedAudio } from "./audioStorage.js";
import { SONGS } from "./data/songs.js";

// 設定画面（画面の名前）→ そのゲームの称号のまとまり。タイムアタックは出題タイプで変わる。
// placeButton：ボタンを置く場所（無ければ設定画面の見出しの右）。bannerAnchor：帯を入れる場所（この要素のすぐ後）
const SETUP_SCREENS = [
  {
    screenKey: "start",
    rootSelector: "#home-intro-panel",
    resolveGroup: () => "intro",
    placeButton: (button) => {
      const links = document.querySelector(".home-intro-links");
      if (!links) return false;
      button.className = "home-intro-link title-guide-home-link"; // ホームの入口と同じ見た目（設定画面の右上のボタンとは別）
      const otdLine = links.querySelector("#home-otd-line");
      links.insertBefore(button, otdLine);
      return true;
    },
    bannerAnchor: "#home-intro-notices",
  },
  { screenKey: "gameHub", rootSelector: "#game-hub-screen .game-hub-intro", resolveGroup: () => "intro" },
  { screenKey: "outroQuizSetup", rootSelector: "#outro-quiz-setup-screen", resolveGroup: () => "outroQuiz" },
  { screenKey: "randomPlaybackSetup", rootSelector: "#random-playback-setup-screen", resolveGroup: () => "randomPlayback" },
  { screenKey: "lyricsQuizSetup", rootSelector: "#lyrics-quiz-setup-screen", resolveGroup: () => "lyricsQuiz" },
  { screenKey: "instantChallengeSetup", rootSelector: "#instant-challenge-setup-screen", resolveGroup: () => "instantChallenge" },
  {
    screenKey: "timeAttackSetup",
    rootSelector: "#time-attack-setup-screen",
    resolveGroup: () => resolveTimeAttackGroupKey(document.querySelector('input[name="time-attack-variant"]:checked')?.value),
  },
];
const SETUP_SCREEN_KEYS = new Set(SETUP_SCREENS.map((entry) => entry.screenKey));

let callbacks = null; // { openModeTitleList(groupKey), openSetupScreen(screenKey), getCurrentScreen() }
// 挑戦中の帯を出す画面。ふつうは称号の設定画面。イントロクイズは、ゲーム画面以外から挑戦したらホーム（"start"）
let activeTargetScreen = null;
let bannerRenderToken = 0;

function readRadioValue(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
}

function unlockedIdSet() {
  return new Set(getAchievementListSnapshot().filter((entry) => entry.isUnlocked).map((entry) => entry.id));
}

// ===== ［称号 n/m］ =====

function buildTitleButton(setup) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "title-guide-button";
  button.dataset.titleGuideButton = setup.screenKey;
  button.addEventListener("click", () => callbacks?.openModeTitleList(setup.resolveGroup()));
  return button;
}

// ボタンを置く場所：設定画面は見出しの行の右（.list-header の3列目＝.list-header-actions）。
// ゲーム画面のイントロクイズは、欄の見出し（h3）の右。
function placeTitleButton(setup, root) {
  if (document.querySelector(`[data-title-guide-button="${setup.screenKey}"]`)) return;
  const button = buildTitleButton(setup);
  if (setup.placeButton) {
    setup.placeButton(button);
    return;
  }
  const header = root.querySelector(":scope > .list-header");
  if (header) {
    let actions = header.querySelector(".list-header-actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "list-header-actions";
      header.appendChild(actions);
    }
    actions.appendChild(button);
    return;
  }
  const heading = root.querySelector("h3");
  if (heading) {
    const row = document.createElement("div");
    row.className = "title-guide-heading-row";
    heading.replaceWith(row);
    row.append(heading, button);
  }
}

export function refreshTitleGuideButtons() {
  const unlocked = unlockedIdSet();
  SETUP_SCREENS.forEach((setup) => {
    const button = document.querySelector(`[data-title-guide-button="${setup.screenKey}"]`);
    if (!button) return;
    const groupKey = setup.resolveGroup();
    const { unlocked: got, total } = countModeTitles(groupKey, unlocked);
    button.textContent = `称号 ${got}/${total}`;
    button.setAttribute("aria-label", `${MODE_TITLE_GROUPS[groupKey].label}の称号（${total}個中${got}個獲得）を見る`);
    button.hidden = total === 0;
  });
}

// ===== ［この称号に挑戦する］ =====

// 設定のラジオに値を入れる。change を送るので、前回の設定の記憶・見出しの今の設定・自己ベストの表示も同じ仕組みで更新される。
// ［詳細設定］の中の設定を変えたときは、［詳細設定］を開いて見えるようにする。
export function applyTitleChallengePreset(preset) {
  const changed = [];
  Object.entries(preset.fields).forEach(([name, value]) => {
    const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (!radio) return;
    const details = radio.closest("details[data-setup-details]");
    if (details && !details.open) details.open = true;
    if (radio.checked) return;
    radio.checked = true;
    changed.push(radio);
  });
  changed.forEach((radio) => radio.dispatchEvent(new Event("change", { bubbles: true })));
  return changed.length;
}

export async function startTitleChallenge(achievementId, groupKey) {
  const preset = buildTitleChallengePreset(achievementId, groupKey);
  if (!preset) return false;
  setActiveTitleChallenge(achievementId, groupKey);
  activeTargetScreen = resolveTargetScreen(preset);
  applyTitleChallengePreset(preset);
  if (callbacks?.getCurrentScreen() !== activeTargetScreen) callbacks?.openSetupScreen(activeTargetScreen);
  await renderChallengeBanner();
  // 帯が見える所へ（設定画面の上の方。ゲーム画面はイントロクイズの欄。
  // ホームは帯が［スタート］の下にあるので、イントロクイズの板の上から見せる＝［スタート］と帯が両方見える）
  const banner = document.querySelector("[data-title-challenge-banner]:not([hidden])");
  const scrollTarget = activeTargetScreen === "start" ? document.querySelector("#home-intro-panel") : banner;
  if (banner && scrollTarget) {
    const top = scrollTarget.getBoundingClientRect().top + window.scrollY - 72;
    window.scrollTo(0, Math.max(0, top));
  }
  return true;
}

// イントロクイズ（設定はゲーム画面とホームで同じラジオ）は、ゲーム画面にいるときだけゲーム画面、ほかはホームの板で挑戦する
function resolveTargetScreen(preset) {
  if (preset.screenKey === "gameHub" && callbacks?.getCurrentScreen() !== "gameHub") return "start";
  return preset.screenKey;
}

// ===== 挑戦中の帯 =====

function findSetupByScreenKey(screenKey) {
  return SETUP_SCREENS.find((setup) => setup.screenKey === screenKey) ?? null;
}

function ensureBanner(setup) {
  const root = document.querySelector(setup.rootSelector);
  if (!root) return null;
  let banner = root.querySelector("[data-title-challenge-banner]");
  if (banner) return banner;
  banner = document.createElement("div");
  banner.className = "title-challenge-banner";
  banner.dataset.titleChallengeBanner = setup.screenKey;
  banner.hidden = true;
  banner.setAttribute("role", "status");
  const anchor =
    (setup.bannerAnchor && root.querySelector(setup.bannerAnchor)) ??
    root.querySelector(":scope > .list-header") ??
    root.querySelector(".title-guide-heading-row") ??
    root.firstElementChild;
  anchor.after(banner);
  // 設定を変えたら、条件に合っているかを書き直す
  root.addEventListener("change", (event) => {
    if (event.target.matches?.('input[type="radio"]')) renderChallengeBanner();
  });
  return banner;
}

// except：隠さない帯（書き直している最中の帯。いったん隠すと、音源の数を数える間だけ画面が上下に動くため）
function hideAllBanners(except = null) {
  document.querySelectorAll("[data-title-challenge-banner]").forEach((banner) => {
    if (banner !== except) banner.hidden = true;
  });
}

// 一瞬チャレンジ：今のカテゴリで、端末に音源がある曲の数と、アプリとして出題できる曲の数
async function countInstantAudio(categoryFilterValue) {
  const catalog = resolveSongPool({ type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue })
    .map((songId) => SONGS.find((song) => song.id === songId))
    .filter(Boolean);
  const playable = await filterSongsWithImportedAudio(catalog);
  return { playableSongCount: playable.length, catalogSongCount: catalog.length };
}

function categoryLabel(value) {
  return { "title-track": "表題曲のみ", "title-and-group": "表題曲＋全員曲", all: "全曲" }[value] ?? "選んだカテゴリ";
}

export async function renderChallengeBanner() {
  const token = ++bannerRenderToken;
  const challenge = getActiveTitleChallenge();
  const preset = challenge ? buildTitleChallengePreset(challenge.achievementId, challenge.groupKey) : null;
  const setup = preset ? findSetupByScreenKey(activeTargetScreen ?? preset.screenKey) : null;
  const banner = setup ? ensureBanner(setup) : null;
  hideAllBanners(banner);
  if (!banner) return;

  const entry = getAchievementListSnapshot().find((item) => item.id === challenge.achievementId);
  const summary = summarizeTitleChallenge(challenge.achievementId, challenge.groupKey);
  // 一瞬チャレンジは音源の数を確かめる（全曲の音源がそろっているか・問題数ぶんの曲があるか）
  let audio = null;
  let audioLine = "";
  if (preset.needs.instant) {
    const category = readRadioValue("instant-challenge-category-filter");
    audio = await countInstantAudio(category);
    if (token !== bannerRenderToken) return; // 待っている間に設定が変わった
    if (audio.playableSongCount < preset.needs.instant.minQuestionCount) {
      audioLine = `音源が足りません：${categoryLabel(category)}の${audio.catalogSongCount}曲のうち、この端末にあるのは${audio.playableSongCount}曲です（${preset.needs.instant.minQuestionCount}曲以上が必要）。ホームの「データを追加・更新」から追加できます。`;
    } else if (preset.needs.instant.requiresFullCatalog && category === "all" && audio.playableSongCount < audio.catalogSongCount) {
      audioLine = `全曲の音源がそろっていません：${audio.catalogSongCount}曲のうち、この端末にあるのは${audio.playableSongCount}曲です。ホームの「データを追加・更新」から追加できます。`;
    }
  }
  const reasons = checkSettingsForTitle(challenge.achievementId, challenge.groupKey, readRadioValue, audio);

  banner.replaceChildren();
  const head = document.createElement("p");
  head.className = "title-challenge-banner-head";
  head.textContent = `🎯 挑戦中：${entry?.name ?? challenge.achievementId}`;
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "title-challenge-banner-close";
  closeButton.setAttribute("aria-label", "称号への挑戦をやめる（設定はそのまま）");
  closeButton.textContent = "×";
  closeButton.addEventListener("click", () => {
    clearActiveTitleChallenge();
    activeTargetScreen = null;
    hideAllBanners();
  });
  head.appendChild(closeButton);
  banner.appendChild(head);

  if (summary) {
    const conditions = document.createElement("p");
    conditions.className = "title-challenge-banner-conditions";
    conditions.textContent = `${summary.conditions}／${summary.note}`;
    banner.appendChild(conditions);
    // 【v474 titles・本人の依頼 2027-01-01 §5】聞き直し・やり直しの条件は設定では選べず、遊んでいる途中で押すと取れなくなる。
    // 始める前に見落とさないよう、別の1行で出す（一瞬エース・一瞬マスター・即聞即答だけ。獲得済みなら出さない）
    if (summary.playRules && !entry?.isUnlocked) {
      const playRules = document.createElement("p");
      playRules.className = "title-challenge-banner-play-rules";
      playRules.textContent = summary.playRules;
      banner.appendChild(playRules);
    }
  }
  // ホームの板：音源が無い・足りないなどで［スタート］が押せないとき（理由は板の上のお知らせに出ている）
  const homeStartState = activeTargetScreen === "start" ? document.querySelector("#home-intro-start-button")?.dataset.state : "ok";
  const status = document.createElement("p");
  if (entry?.isUnlocked) {
    status.className = "title-challenge-banner-status is-done";
    status.textContent = "🎉 この称号は獲得済みです";
  } else if (reasons.length === 0 && homeStartState && homeStartState !== "ok") {
    status.className = "title-challenge-banner-status is-off";
    status.textContent = "⚠ 今はまだ始められません：上のお知らせ（音源）を確かめてください";
  } else if (reasons.length === 0 && !audioLine) {
    status.className = "title-challenge-banner-status is-ok";
    // 押すボタンの名前は画面ごと（ホームの板は［この設定でスタート］、ゲーム画面は［スタート］、設定画面は［開始する］）
    const startLabel = { start: "［この設定でスタート］", gameHub: "［スタート］" }[activeTargetScreen] ?? "［開始する］";
    status.textContent = `✓ この設定で挑戦できます。準備ができたら${startLabel}を押してください`;
  } else if (reasons.length > 0) {
    status.className = "title-challenge-banner-status is-off";
    status.textContent = `⚠ 今の設定では取れません：${reasons.join("・")}`;
  } else {
    status.className = "title-challenge-banner-status is-off";
    status.textContent = "⚠ 音源がそろうまで、この称号は取れません";
  }
  banner.appendChild(status);
  if (audioLine && !entry?.isUnlocked) {
    const audioNote = document.createElement("p");
    audioNote.className = "title-challenge-banner-audio";
    audioNote.textContent = audioLine;
    banner.appendChild(audioNote);
  }
  banner.hidden = false;
}

// ===== 結果画面：挑戦中の称号に届かなかった理由（一瞬チャレンジ以外） =====
// 【v473 titles・本人の依頼 2026-12-31 §6】［この称号に挑戦する］から遊んだ回で、その称号に届かなかったときだけ、
// 結果画面の称号の欄の下に1行だけ出す（一瞬チャレンジの結果画面と同じ見た目 .title-challenge-result-note）。
// ふだんのプレイ・届いたとき・別のゲームの称号に挑戦中のときは隠す（毎回未達成の称号を並べることはしない）。
//   noteElement：結果画面の <p class="title-challenge-result-note" hidden>（無い画面では何もしない）
//   rawResult：そのモードが称号の判定に渡したのと同じもの（evaluateAndSaveAchievements の引数）
//   audioErrorBlocked：音源を再生できずにとばした問題があり、記録・称号に入れない回
export function showTitleChallengeResultNote(noteElement, rawResult, { audioErrorBlocked = false } = {}) {
  if (!noteElement) return;
  let text = null;
  try {
    text = rawResult ? describeQuizTitleChallengeOutcome(normalizeQuizClearResult(rawResult), { audioErrorBlocked }) : null;
  } catch {
    text = null; // 理由の表示は飾り。失敗しても結果画面は今までどおり
  }
  noteElement.hidden = !text;
  noteElement.textContent = text ?? "";
}

// ===== 初期化 =====

// callbacksArg：
//   openModeTitleList(groupKey)：そのゲームの称号の一覧を開く（js/achievementList.js の open(groupKey)）
//   openSetupScreen(screenKey)：設定画面を開く（main.js の画面の切り替え。戻るの仕組みもそのまま通る）
//   getCurrentScreen()：今の画面の名前
//   onScreenChange(listener)：画面が変わったときの知らせ（js/screens.js）
export function initTitleGuide(callbacksArg) {
  callbacks = callbacksArg;
  SETUP_SCREENS.forEach((setup) => {
    const root = document.querySelector(setup.rootSelector);
    if (root) placeTitleButton(setup, root);
  });
  // タイムアタックは出題タイプで取れる称号が変わるので、変えたら数を書き直す
  document.querySelectorAll('input[name="time-attack-variant"]').forEach((radio) =>
    radio.addEventListener("change", refreshTitleGuideButtons)
  );
  refreshTitleGuideButtons();

  callbacksArg.onScreenChange((screenName) => {
    if (SETUP_SCREEN_KEYS.has(screenName)) refreshTitleGuideButtons();
    const challenge = getActiveTitleChallenge();
    if (!challenge) return;
    const target = activeTargetScreen;
    // 別のゲームの設定画面・ホームを開いた（ホームの板で挑戦中のときはホーム以外の設定画面）：挑戦は終わり
    // （新しく開いた画面は、今までどおりの最初の表示）
    if (SETUP_SCREEN_KEYS.has(screenName) && screenName !== target) {
      clearActiveTitleChallenge();
      activeTargetScreen = null;
      hideAllBanners();
      return;
    }
    if (screenName === target) renderChallengeBanner();
  });
}
