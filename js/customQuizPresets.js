// オリジナル問題作成モードのプリセット（名前付きの保存済み問題セット）を、
// ブラウザのlocalStorageに保存・読み込みするファイル。
// history.js・highscore.jsと同じく、localStorageへの読み書きは必ずこのファイルを経由し、
// 他のファイルが直接localStorageを触ることはない。
//
// 各プリセットは、共有（将来のURL/QR共有・クラウド同期を見据えて）しても意味のある
// 「中身」（name・memo・songIds・distractorMode）と、この端末だけで管理する
// 「管理情報」（id・createdAt・updatedAt）を分けて持たせている。将来、中身だけを
// 取り出して共有する機能を追加する際も、この構造のまま対応できる想定。
//
// 【2026-08-29修正：複数プレイヤー対応】以前はプレイヤーに関わらず端末で1つの
// プリセット一覧を共有していた（highscore.js等、他の全モジュールが
// getPlayerKeyPrefix()でプレイヤーごとに分けているのと不整合だった）。
// バックアップ機能（js/backupSync.js）を「プレイヤー単位」で設計するにあたり、
// この不整合を解消し、他のモジュールと同じ命名パターンへ揃えた。
// 最初のプレイヤー（デフォルトプレイヤー）はgetPlayerKeyPrefix()が空文字列を返すため、
// 保存キーは今までと完全に同じ（"equalLoveIntroQuiz.customQuizPresets"）のままとなり、
// 既存ユーザーのプリセットは一切失われない。2人目以降のプレイヤーだけが、
// 今後は自分専用のプリセット一覧を持つようになる（今までは全プレイヤー共通で
// 見えていたプリセットが、2人目以降からは見えなくなる。データが消えるわけではなく、
// デフォルトプレイヤーの一覧としてはそのまま残り続ける）。
import { getPlayerKeyPrefix } from "./playerProfile.js";
import { scheduleBackupSync } from "./backupSync.js";

function buildCustomQuizPresetsKey() {
  return `equalLoveIntroQuiz.${getPlayerKeyPrefix()}customQuizPresets`;
}

const CURRENT_SCHEMA_VERSION = 1;

// プレイ履歴と同じ生成方法。crypto.randomUUID()が使えない環境向けの代替も同様に用意する。
function generatePresetId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadPresetsData() {
  const empty = { schemaVersion: CURRENT_SCHEMA_VERSION, presets: [] };
  try {
    const stored = localStorage.getItem(buildCustomQuizPresetsKey());
    if (!stored) return empty;

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed.presets)) return empty;
    return parsed;
  } catch {
    return empty;
  }
}

// 【v446 verify】戻り値：保存できたら true、できなかったら false（容量がいっぱい・プライベートブラウズなど）。
// 前は失敗しても何も返さず、画面は「保存しました」と出していた（保存に失敗したのに成功と出さない：§9）
function savePresetsData(data) {
  try {
    localStorage.setItem(buildCustomQuizPresetsKey(), JSON.stringify(data));
    scheduleBackupSync(); // クラウドバックアップも更新する（2026-08-29追加、js/backupSync.js参照）
    return true;
  } catch {
    // プライベートブラウジング等でlocalStorageが使えない環境でも、アプリ自体は動き続けられるようにする
    return false;
  }
}

// 保存されているプリセットを、更新日時（updatedAt）が新しい順に返す。
// よく使う・最近編集したセットほど一覧の上に来るようにするため。
export function getPresets() {
  const data = loadPresetsData();
  return [...data.presets].map(normalizePreset).sort((a, b) => b.updatedAt - a.updatedAt);
}

// 【2026-08-29追加、本人指示（⑭）】プリセットの種類。「イントロクイズ」「ランダム再生クイズ」
// 「歌詞クイズ」の3種類から、新規作成時に選ぶ（js/customQuizTypeSelectScreen相当のUI、
// 実体はmain.js側のcustom-quiz-type-select-screen）。
// 【後方互換】この項目が追加される前に保存された既存プリセットにはquizType自体が存在しない。
// getPresets()側でquizTypeが無いプリセットは自動的に"intro"として扱う
// （normalizePreset参照）ため、既存ユーザーのプリセットは何も変更しなくても
// 今までどおり「イントロクイズ」のセットとして動き続ける。
export const CUSTOM_QUIZ_TYPE = {
  INTRO: "intro",
  RANDOM_PLAYBACK: "randomPlayback",
  LYRICS_QUIZ: "lyricsQuiz",
  // 2026-08-30追加、本人指示：アウトロクイズタイプ。出題の仕組み自体はイントロと共通
  // （ダミー選択肢を使う4択）で、既存のcustomQuizScreen.jsのisLyrics判定にも影響しない
  // （LYRICS_QUIZではない値のため、自動的にイントロと同じ扱いになる）。
  OUTRO_QUIZ: "outroQuiz",
  // 2026-08-30追加、本人指示（後半②）：一瞬チャレンジタイプ。再生時間（1.5/1/0.5秒）・
  // 回答方式（4/10/全曲検索）の2項目を、セット作成時に選んでおく。出題数は他タイプと同じく
  // 「選んだ曲すべて」（questionCountValue:"all"扱い）にするため、専用の出題数設定は持たない。
  INSTANT_CHALLENGE: "instantChallenge",
};

// 【2026-12-04 v437 操作の見直し】セット名を空欄のまま保存したときに付ける名前（純粋関数）。
// 例：「イントロのセット（4曲・12/4）」。同じ名前のセットがすでにあれば、後ろに「 2」「 3」…を付けて区別する。
// quizType：CUSTOM_QUIZ_TYPE の値／songCount：選んだ曲の数／date：保存した日（Date）／existingNames：今あるセットの名前の並び
const DEFAULT_PRESET_TYPE_LABELS = {
  intro: "イントロ",
  randomPlayback: "ランダム再生",
  lyricsQuiz: "歌詞クイズ",
  outroQuiz: "アウトロ",
  instantChallenge: "一瞬チャレンジ",
};
export function buildDefaultPresetName(quizType, songCount, date = new Date(), existingNames = []) {
  const typeLabel = DEFAULT_PRESET_TYPE_LABELS[quizType] ?? DEFAULT_PRESET_TYPE_LABELS.intro;
  const day = date instanceof Date && !Number.isNaN(date.getTime()) ? `・${date.getMonth() + 1}/${date.getDate()}` : "";
  const base = `${typeLabel}のセット（${Number(songCount) || 0}曲${day}）`;
  const used = new Set(existingNames);
  if (!used.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base} ${n}`;
    if (!used.has(candidate)) return candidate;
  }
  return base;
}

// 保存済みデータ（古い形式を含む）を、常に完全な形へ正規化する。
// ・quizTypeが無ければ"intro"（既存プリセットの後方互換）
// ・answerPoolSizeValueが無ければ"4"（歌詞クイズ以外では使わない値だが、
//   常に何らかの値を持たせておくことで、呼び出し側がundefinedを気にせずに済む）
// ・playDurationValueが無ければ"1.5"（一瞬チャレンジタイプ以外では使わない値。2026-08-30追加）
function normalizePreset(preset) {
  return {
    ...preset,
    quizType: preset.quizType ?? CUSTOM_QUIZ_TYPE.INTRO,
    answerPoolSizeValue: preset.answerPoolSizeValue ?? "4",
    playDurationValue: preset.playDurationValue ?? "1.5",
  };
}

// 新しいプリセットを1件保存する。常に新規追加で、既存プリセットの上書きはこの関数では行わない。
export function saveNewPreset({ name, memo, songIds, distractorMode, quizType, answerPoolSizeValue, playDurationValue }) {
  const data = loadPresetsData();
  const now = Date.now();
  const preset = {
    id: generatePresetId(),
    name,
    memo,
    songIds,
    distractorMode,
    quizType: quizType ?? CUSTOM_QUIZ_TYPE.INTRO,
    answerPoolSizeValue: answerPoolSizeValue ?? "4",
    playDurationValue: playDurationValue ?? "1.5",
    createdAt: now,
    updatedAt: now,
  };

  data.presets.push(preset);
  data.schemaVersion = CURRENT_SCHEMA_VERSION;
  // 【v446 verify】保存できなかったら null（呼んだ側が「保存できませんでした」と出す。端末の中の前のセットはそのまま）
  return savePresetsData(data) ? preset : null;
}

// 既存のプリセットを1件、同じidのまま上書き保存する。createdAtは変えず、
// updatedAtだけ現在時刻に更新する（一覧の並び順にそのまま反映される）。
// 該当idが見つからない場合は何もしない（削除済みのプリセットを誤って復活させないため）。
// 【本人指示】quizType自体は編集画面で変更できない（作り直しが必要）ため、
// 呼び出し側から渡されなかった場合は既存の値（無ければ"intro"）を保ち続ける。
export function updatePreset(id, { name, memo, songIds, distractorMode, answerPoolSizeValue, playDurationValue }) {
  const data = loadPresetsData();
  const preset = data.presets.find((candidate) => candidate.id === id);
  if (!preset) return false;

  preset.name = name;
  preset.memo = memo;
  preset.songIds = songIds;
  preset.distractorMode = distractorMode;
  if (answerPoolSizeValue !== undefined) preset.answerPoolSizeValue = answerPoolSizeValue;
  if (playDurationValue !== undefined) preset.playDurationValue = playDurationValue;
  if (preset.quizType === undefined) preset.quizType = CUSTOM_QUIZ_TYPE.INTRO;
  preset.updatedAt = Date.now();

  // 【v446 verify】保存できたかを返す（false なら、端末の中のセットは前のまま）
  return savePresetsData(data);
}

// 既存のプリセットを基に、新しいプリセットを1件複製する。
// songIds・memo・distractorMode・quizType・answerPoolSizeValue・playDurationValueを引き継ぎ、
// 名前には「（コピー）」を付け、id・createdAt・updatedAtは新しく発行する
// （元のプリセットには一切手を加えない）。該当idが見つからない場合・保存できなかった場合はnullを返す。
export function duplicatePreset(id) {
  const data = loadPresetsData();
  const original = data.presets.find((preset) => preset.id === id);
  if (!original) return null;

  const normalizedOriginal = normalizePreset(original);
  const now = Date.now();
  const duplicate = {
    id: generatePresetId(),
    name: `${normalizedOriginal.name}（コピー）`,
    memo: normalizedOriginal.memo,
    songIds: [...normalizedOriginal.songIds],
    distractorMode: normalizedOriginal.distractorMode,
    quizType: normalizedOriginal.quizType,
    answerPoolSizeValue: normalizedOriginal.answerPoolSizeValue,
    playDurationValue: normalizedOriginal.playDurationValue,
    createdAt: now,
    updatedAt: now,
  };

  data.presets.push(duplicate);
  data.schemaVersion = CURRENT_SCHEMA_VERSION;
  // 【v446 verify】保存できなかったら null（保存されていない複製を編集画面で開かない）
  return savePresetsData(data) ? duplicate : null;
}

// プリセットを1件削除する。【v446 verify】保存できたかを返す（false なら端末の中はそのまま）
export function deletePreset(id) {
  const data = loadPresetsData();
  data.presets = data.presets.filter((preset) => preset.id !== id);
  return savePresetsData(data);
}
