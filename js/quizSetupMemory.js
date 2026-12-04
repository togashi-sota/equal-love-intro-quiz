// 各モードの設定画面の「前回の設定」を、この端末に覚えておくファイル（2026-12-04 v437 新設・操作の見直し）。
//
// 【なぜ必要か】ランダム再生・アウトロ・歌詞クイズ・一瞬チャレンジ・タイムアタックの設定画面は、
// アプリを開き直すたびに「5問・表題曲のみ・4択…」の初期値に戻っていた。いつも同じ設定で遊ぶ人は、
// 毎回同じラジオボタンを押し直す必要があった（例：歌詞クイズを 20問・全曲・全曲検索で遊ぶ人は毎回 3 回）。
// ホームのイントロクイズ（js/homeScreen.js の equalLoveIntroQuiz.homeQuickPlaySelection）・
// パーティー対戦（js/partyBattleStorage.js）・正解発表の音源（js/revealAudioPreference.js）は
// すでに前回の値を覚えているので、同じ考え方をほかの設定画面にも広げる。
//
// 【決まり】
// ・覚えるのはラジオボタンの値だけ（文字列）。読み込むときは、今の画面に実在する選択肢かを確かめ、
//   無い値（古い版の値・壊れた値）は使わずに初期値のままにする。
// ・初期値（おすすめの設定）は HTML の checked（defaultChecked）。［おすすめの設定に戻す］で戻せる。
// ・自己ベスト・ランキング・称号の判定には関係しない（開始するときに読むラジオの値が、前回の値になるだけ）。
// ・オンライン対戦のルームの設定（公平性に関わる・ルームに保存される）は対象にしない。
// ・正解発表の音源（歌詞クイズ・一瞬チャレンジ）は js/revealAudioPreference.js が覚えているので、
//   ここでは覚えず、［おすすめの設定に戻す］で初期値（再生する）へ戻すときだけ扱う。

export const QUIZ_SETUP_MEMORY_KEY = "equalLoveIntroQuiz.quizSetupMemory";

// モードごとの設定画面と、覚えるラジオの name。
//   fields：覚える設定（並びは画面の上からの順）
//   resetOnlyFields：覚えないが［おすすめの設定に戻す］で初期値へ戻す設定（別のファイルが覚えている）
export const QUIZ_SETUP_FORMS = Object.freeze({
  randomPlayback: Object.freeze({
    screenId: "random-playback-setup-screen",
    fields: Object.freeze(["random-playback-question-count", "random-playback-category-filter"]),
    resetOnlyFields: Object.freeze([]),
  }),
  outroQuiz: Object.freeze({
    screenId: "outro-quiz-setup-screen",
    fields: Object.freeze(["outro-quiz-question-count", "outro-quiz-category-filter"]),
    resetOnlyFields: Object.freeze([]),
  }),
  lyricsQuiz: Object.freeze({
    screenId: "lyrics-quiz-setup-screen",
    fields: Object.freeze(["lyrics-quiz-question-count", "lyrics-quiz-category-filter", "lyrics-quiz-answer-pool-size"]),
    resetOnlyFields: Object.freeze(["lyrics-quiz-reveal-audio"]),
  }),
  instantChallenge: Object.freeze({
    screenId: "instant-challenge-setup-screen",
    fields: Object.freeze([
      "instant-challenge-question-count",
      "instant-challenge-category-filter",
      "instant-challenge-play-duration",
      "instant-challenge-answer-pool-size",
    ]),
    resetOnlyFields: Object.freeze(["instant-challenge-reveal-audio"]),
  }),
  timeAttack: Object.freeze({
    screenId: "time-attack-setup-screen",
    fields: Object.freeze([
      "time-attack-variant",
      "time-attack-question-count",
      "time-attack-category-filter",
      "time-attack-rule",
    ]),
    resetOnlyFields: Object.freeze([]),
  }),
});

// ===== 純粋関数（DOM を使わない。テストしやすくするため） =====

// 保存されている文字列（または値）を、{ モードid: { name: 値 } } の形に整える。
// 知らないモード・知らない name・文字列でない値は捨てる（壊れた値で画面を壊さない）。
export function parseQuizSetupMemory(raw) {
  let value = raw;
  try {
    if (typeof raw === "string") value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [modeId, form] of Object.entries(QUIZ_SETUP_FORMS)) {
    const saved = value[modeId];
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) continue;
    const selection = {};
    for (const name of form.fields) {
      if (typeof saved[name] === "string" && saved[name] !== "") selection[name] = saved[name];
    }
    if (Object.keys(selection).length > 0) result[modeId] = selection;
  }
  return result;
}

// 保存された値のうち、今の画面に実在する選択肢だけを返す。
//   saved：{ name: 値 }／optionsByName：{ name: [選べる値…] }
export function resolveRestoredSelection(saved, optionsByName) {
  const result = {};
  if (!saved || typeof saved !== "object") return result;
  for (const [name, options] of Object.entries(optionsByName ?? {})) {
    const value = saved[name];
    if (typeof value === "string" && Array.isArray(options) && options.includes(value)) result[name] = value;
  }
  return result;
}

// 2つの設定が同じか（初期値と同じなら［おすすめの設定に戻す］を出さない、の判定に使う）
export function isSameSelection(a, b) {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const key of keys) {
    if ((a ?? {})[key] !== (b ?? {})[key]) return false;
  }
  return true;
}

// ［詳細設定］の見出しに添える「今の設定」の短い文（例：「4択・曲を再生」）。labels：選ばれている選択肢の短い名前の並び
export function buildSetupSummaryText(labels) {
  return (labels ?? []).map((label) => String(label ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).join("・");
}

// ===== 保存・読み込み（localStorage。使えない環境では今回だけの設定として動く） =====

export function loadQuizSetupMemory() {
  try {
    return parseQuizSetupMemory(localStorage.getItem(QUIZ_SETUP_MEMORY_KEY));
  } catch {
    return {};
  }
}

function writeQuizSetupMemory(memory) {
  try {
    localStorage.setItem(QUIZ_SETUP_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // 保存できなくても（プライベートブラウズ等）、今回のプレイはそのまま続けられる
  }
}

// ===== 画面（DOM）との配線 =====

function radiosOf(name) {
  return [...document.querySelectorAll(`input[type="radio"][name="${name}"]`)];
}

function optionsOf(name) {
  return radiosOf(name).map((radio) => radio.value);
}

function currentValueOf(name) {
  return radiosOf(name).find((radio) => radio.checked)?.value ?? null;
}

// HTML に書いてある checked（＝おすすめの設定）の値
function defaultValueOf(name) {
  const radios = radiosOf(name);
  return (radios.find((radio) => radio.defaultChecked) ?? radios[0])?.value ?? null;
}

function selectionOf(names, read) {
  const selection = {};
  for (const name of names) {
    const value = read(name);
    if (value !== null) selection[name] = value;
  }
  return selection;
}

function setChecked(name, value) {
  const radio = radiosOf(name).find((input) => input.value === value);
  if (!radio || radio.checked) return false;
  radio.checked = true;
  return true;
}

// 今の画面の選択を、このモードの「前回の設定」として保存する
export function saveQuizSetupSelection(modeId) {
  const form = QUIZ_SETUP_FORMS[modeId];
  if (!form) return;
  const memory = loadQuizSetupMemory();
  memory[modeId] = selectionOf(form.fields, currentValueOf);
  writeQuizSetupMemory(memory);
}

// 保存してある「前回の設定」を画面のラジオへ入れる（change は起こさない＝操作音は鳴らない）。
// 戻り値：値を変えたかどうか
export function restoreQuizSetup(modeId) {
  const form = QUIZ_SETUP_FORMS[modeId];
  if (!form) return false;
  const saved = loadQuizSetupMemory()[modeId];
  const optionsByName = Object.fromEntries(form.fields.map((name) => [name, optionsOf(name)]));
  const restored = resolveRestoredSelection(saved, optionsByName);
  let changed = false;
  for (const [name, value] of Object.entries(restored)) {
    if (setChecked(name, value)) changed = true;
  }
  return changed;
}

// 今の設定が、おすすめの設定（HTML の初期値）と同じか
export function isQuizSetupAtDefault(modeId) {
  const form = QUIZ_SETUP_FORMS[modeId];
  if (!form) return true;
  const names = [...form.fields, ...form.resetOnlyFields];
  return isSameSelection(selectionOf(names, currentValueOf), selectionOf(names, defaultValueOf));
}

// おすすめの設定（HTML の初期値）へ戻す。覚えている「前回の設定」も消す。
// 正解発表の音源（resetOnlyFields）は、そのラジオの change を起こして、覚えているファイル側の値も初期値にする。
export function resetQuizSetup(modeId) {
  const form = QUIZ_SETUP_FORMS[modeId];
  if (!form) return;
  for (const name of form.fields) setChecked(name, defaultValueOf(name));
  for (const name of form.resetOnlyFields) {
    const value = defaultValueOf(name);
    if (setChecked(name, value)) {
      radiosOf(name).find((radio) => radio.value === value)?.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  const memory = loadQuizSetupMemory();
  delete memory[modeId];
  writeQuizSetupMemory(memory);
}

// ［詳細設定］（<details data-setup-summary-for>）の見出しの「今の設定」を書き直す。
// 中の見えている fieldset ごとに、選ばれているラジオの短い名前（data-summary、無ければ文字）を並べる。
export function refreshSetupDetailsSummary(details) {
  if (!details) return;
  const target = details.querySelector("[data-setup-summary]");
  if (!target) return;
  const labels = [...details.querySelectorAll("fieldset")]
    .filter((fieldset) => !fieldset.hidden)
    .map((fieldset) => {
      const checked = fieldset.querySelector('input[type="radio"]:checked');
      if (!checked) return "";
      return checked.dataset.summary ?? checked.closest("label")?.textContent ?? "";
    });
  target.textContent = buildSetupSummaryText(labels);
}

function refreshScreenExtras(modeId) {
  const form = QUIZ_SETUP_FORMS[modeId];
  const screen = form ? document.getElementById(form.screenId) : null;
  if (!screen) return;
  screen.querySelectorAll("details[data-setup-details]").forEach(refreshSetupDetailsSummary);
  const resetButton = screen.querySelector(`[data-quiz-setup-reset="${modeId}"]`);
  if (resetButton) resetButton.hidden = isQuizSetupAtDefault(modeId);
}

let initialized = false;

// アプリの起動時に1回だけ呼ぶ。
//   onRestored(modeId)：前回の設定を入れた／おすすめに戻したあとに呼ぶ（自己ベストの表示の更新などに使う）
export function initQuizSetupMemory({ onRestored } = {}) {
  if (initialized) return;
  initialized = true;
  for (const [modeId, form] of Object.entries(QUIZ_SETUP_FORMS)) {
    if (!document.getElementById(form.screenId)) continue;
    if (restoreQuizSetup(modeId)) onRestored?.(modeId);
    for (const name of form.fields) {
      radiosOf(name).forEach((radio) =>
        radio.addEventListener("change", () => {
          if (!radio.checked) return;
          saveQuizSetupSelection(modeId);
          refreshScreenExtras(modeId);
        })
      );
    }
    for (const name of form.resetOnlyFields) {
      radiosOf(name).forEach((radio) => radio.addEventListener("change", () => refreshScreenExtras(modeId)));
    }
    document.querySelectorAll(`[data-quiz-setup-reset="${modeId}"]`).forEach((button) =>
      button.addEventListener("click", () => {
        resetQuizSetup(modeId);
        refreshScreenExtras(modeId);
        onRestored?.(modeId);
      })
    );
    refreshScreenExtras(modeId);
  }
}

// 正解発表の音源のように、ほかのファイルが後からラジオを合わせ直したときに、見出しの文・［戻す］の表示を合わせ直す
export function refreshQuizSetupScreen(modeId) {
  refreshScreenExtras(modeId);
}

// ===== オンライン対戦の［ルームを作る］画面の入力の引き継ぎ =====
// ルームの対戦設定（公平性に関わる・ルームに保存される）には触らない。ルームを作る前の
// 「表示名」と「プレイヤー最大人数」だけを、この端末に覚えておく。
export const ONLINE_BATTLE_CREATE_MEMORY_KEY = "equalLoveIntroQuiz.onlineBattle.createMemory";

// profileName：プレイヤー設定の名前（あれば最優先）／saved：覚えている値／min・max：人数の範囲
export function resolveOnlineBattleCreateDefaults({ profileName, saved, minPlayers, maxPlayers, defaultPlayers = 2 }) {
  const savedName = typeof saved?.displayName === "string" ? saved.displayName.trim().slice(0, 40) : "";
  const name = String(profileName ?? "").trim() || savedName;
  const count = Number(saved?.maxPlayers);
  const players = Number.isInteger(count) && count >= minPlayers && count <= maxPlayers ? count : defaultPlayers;
  return { displayName: name, maxPlayers: players };
}

export function loadOnlineBattleCreateMemory() {
  try {
    const value = JSON.parse(localStorage.getItem(ONLINE_BATTLE_CREATE_MEMORY_KEY) ?? "null");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

// patch：{ displayName?, maxPlayers? }（どちらかだけでもよい）
export function saveOnlineBattleCreateMemory(patch) {
  try {
    const next = { ...loadOnlineBattleCreateMemory() };
    if (typeof patch?.displayName === "string" && patch.displayName.trim()) next.displayName = patch.displayName.trim().slice(0, 40);
    if (Number.isInteger(patch?.maxPlayers)) next.maxPlayers = patch.maxPlayers;
    localStorage.setItem(ONLINE_BATTLE_CREATE_MEMORY_KEY, JSON.stringify(next));
  } catch {
    // 保存できなくても、ルームはそのまま作れる
  }
}
