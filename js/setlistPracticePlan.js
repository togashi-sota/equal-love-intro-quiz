// 「このセトリで予習・復習」（v451 live・本人の指示 §5 案A）の計算だけを置くファイル。
// DOM・IndexedDB・localStorage に触れない（tests.html と node から安全に import できるようにするため）。
// 画面は js/setlistPractice.js。セトリのデータは js/data/setlists.js（SETLIST_PERFORMANCES・MEMBER_SOLO_SETLISTS）。
//
// 【決まり】
// ・セトリの曲順・曲目は変えない。ここで作るのは「練習に使う曲の並び」だけ（元の items には書き込まない）。
// ・クイズ・再生に使うのは、アプリの曲の一覧（songs.js）にある曲だけ。カバー曲・アプリ未収録の曲・Overture は使わず、
//   画面に「入らない曲」として名前を出す（他グループの曲をクイズに出さない）。
// ・ファンの資料にしか無い行（referenceOnly）は、確かめられていないので練習にも使わない。
// ・同じ公演で同じ曲を2回歌ったときは、練習の並びでは最初の1回だけにする（連続再生も同じ曲を1回にまとめるため）。
// ・未来の公演のセトリは作らない。ここに来るのは、公式・報道で確かめた過去の公演のセトリだけ。

// 1行の種類
export const SETLIST_ITEM_KIND = Object.freeze({
  SONG: "song", // アプリの曲（練習に使う）
  OVERTURE: "overture", // Overture（曲順の番号に数えない。練習に使わない）
  COVER: "cover", // 他のアーティストの曲のカバー
  UNLISTED: "unlisted", // アプリの曲の一覧に無い曲（SE・ダンス・未収録の曲など）
  REFERENCE: "reference", // ファンの資料にしか無い行（練習に使わない）
});

// 画面に出す札の名前（カバー曲と未収録曲を区別して出す）
export const SETLIST_ITEM_KIND_LABELS = Object.freeze({
  [SETLIST_ITEM_KIND.COVER]: "カバー曲",
  [SETLIST_ITEM_KIND.UNLISTED]: "アプリ未収録",
});

// 「カバー」と書かれた行か（songId の無い行だけを見る）。データは「カバー」「（オリジナル：…）」のどちらかで書いてある
export function isCoverSetlistItem(item) {
  if (!item || item.songId) return false;
  return /カバー/.test(item.note ?? "") || /カバー|（オリジナル：/.test(item.title ?? "");
}

// 1行の種類を決める。hasSong(songId) は、その曲がアプリの曲の一覧にあるかを返す関数
export function classifySetlistItem(item, hasSong) {
  if (item?.songId === "overture" || item?.order === 0) return SETLIST_ITEM_KIND.OVERTURE;
  if (item?.referenceOnly) return SETLIST_ITEM_KIND.REFERENCE;
  if (item?.songId && hasSong(item.songId)) return SETLIST_ITEM_KIND.SONG;
  if (isCoverSetlistItem(item)) return SETLIST_ITEM_KIND.COVER;
  return SETLIST_ITEM_KIND.UNLISTED;
}

// セトリから練習に使う曲を決める（端末のデータは見ない）。
// 戻り値：
//   songIds        : 練習に使う曲の id（セトリの順。2回目以降の同じ曲は除く）
//   repeatedTitles : 2回歌ったのでまとめた曲の名前
//   covers         : カバー曲の { order, title }（クイズ・再生に入らない）
//   unlisted       : アプリ未収録の { order, title }（同上）
//   referenceCount : ファンの資料にしか無いので使わなかった行の数
//   【v452 ux 追加（前からの項目は同じ）】
//   performedCount : セトリの曲の行の数（＝披露の数。Overture を除く。一覧の「N曲」と同じ数え方）
//   repeatCount    : 同じ曲の2回目以降としてまとめた行の数（披露の数と、異なる曲の数の差）
//   repeatedSongIds: 2回歌った曲の id（画面ではアプリの曲名で出す。セトリの資料の表記「=LOVE」と楽曲一覧の「＝LOVE」がずれないように）
//   arrangedSongIds: アコースティックなど、CD と違う形で歌ったと書かれている曲の id（再生・出題はアプリの音源＝CD の形になると伝える）
//   必ず performedCount = songIds.length + repeatCount + covers.length + unlisted.length + referenceCount になる（tests/setlistPracticeV452Ux.test.js）
export const ARRANGED_VERSION_PATTERN = /アコースティック|アンプラグド|ver\.|バージョン|アレンジ|リミックス|remix/i;
export function planSetlistSongs(items, hasSong) {
  const songIds = [];
  const seen = new Set();
  const repeatedTitles = [];
  const repeatedSongIds = [];
  const arrangedSongIds = [];
  const covers = [];
  const unlisted = [];
  let referenceCount = 0;
  let performedCount = 0;
  let repeatCount = 0;
  (items ?? []).forEach((item) => {
    const kind = classifySetlistItem(item, hasSong);
    if (kind !== SETLIST_ITEM_KIND.OVERTURE) performedCount += 1;
    if (kind === SETLIST_ITEM_KIND.SONG) {
      if (ARRANGED_VERSION_PATTERN.test(item.note ?? "") && !arrangedSongIds.includes(item.songId)) arrangedSongIds.push(item.songId);
      if (seen.has(item.songId)) {
        repeatCount += 1;
        if (!repeatedTitles.includes(item.title)) repeatedTitles.push(item.title);
        if (!repeatedSongIds.includes(item.songId)) repeatedSongIds.push(item.songId);
        return;
      }
      seen.add(item.songId);
      songIds.push(item.songId);
    } else if (kind === SETLIST_ITEM_KIND.COVER) covers.push({ order: item.order, title: item.title });
    else if (kind === SETLIST_ITEM_KIND.UNLISTED) unlisted.push({ order: item.order, title: item.title });
    else if (kind === SETLIST_ITEM_KIND.REFERENCE) referenceCount += 1;
  });
  return { songIds, repeatedTitles, covers, unlisted, referenceCount, performedCount, repeatCount, repeatedSongIds, arrangedSongIds };
}

// 欄の「何曲で練習するか」の1行（v452 ux）。披露の数（セトリの N曲）と、練習に使う異なる曲の数を、同じ文の中で分けて書く。
// 例：「セトリ 22曲のうち、練習に使う曲：12曲（カバー曲 9曲・同じ曲の2回目 1曲は入りません）」
export function describePracticeCount(plan) {
  const parts = [];
  if (plan.covers.length > 0) parts.push(`カバー曲 ${plan.covers.length}曲`);
  if (plan.unlisted.length > 0) parts.push(`アプリ未収録 ${plan.unlisted.length}曲`);
  if (plan.repeatCount > 0) parts.push(`同じ曲の2回目 ${plan.repeatCount}曲`);
  if (plan.referenceCount > 0) parts.push(`ファン資料のみ ${plan.referenceCount}曲`);
  const head = plan.performedCount > plan.songIds.length ? `セトリ ${plan.performedCount}曲のうち、` : "";
  return `${head}練習に使う曲：${plan.songIds.length}曲${parts.length > 0 ? `（${parts.join("・")}は入りません）` : ""}`;
}

// 練習に使う曲と、この端末のデータ（音源・歌詞・コール表）・お気に入り・苦手曲を突き合わせる。
// device：{ audioIds, lyricsIds, callIds, favoriteIds, introWeakIds, lyricsWeakIds }（どれも Set か配列。無ければ空）
// 戻り値の各項目は、セトリの順の曲 id の配列
export function matchSetlistWithDevice(songIds, device = {}) {
  const asSet = (value) => (value instanceof Set ? value : new Set(value ?? []));
  const pick = (value) => {
    const set = asSet(value);
    return songIds.filter((id) => set.has(id));
  };
  return {
    audio: pick(device.audioIds),
    lyrics: pick(device.lyricsIds),
    calls: pick(device.callIds),
    favorites: pick(device.favoriteIds),
    introWeak: pick(device.introWeakIds),
    lyricsWeak: pick(device.lyricsWeakIds),
  };
}

// 「2019年2月16日」の形（日付が無い・読めないときは空文字）
function japaneseDate(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  return match ? `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日` : "";
}

// どの公演のセトリで練習するか（DAY1／DAY2・昼夜を名前に入れて、混ぜない）。
// today より後の日付の公演は来ない（未来のセトリは載せない決まり）が、来たら「過去の公演」とは書かない
export function describePracticeScope(performance, today = "") {
  const date = japaneseDate(performance?.date);
  const day = performance?.dayLabel ? `・${performance.dayLabel}` : "";
  const past = performance?.date && today && performance.date < today ? "（過去の公演）" : "";
  return `${date}${day}の公演のセトリ${past}`;
}

// 部の名前（DAY1・夜公演 など）から、公演名にもう入っている語を除く（「…追加公演」＋「追加公演 DAY2」→「DAY2」）
export function dayLabelWithoutTitleWords(performance) {
  const title = performance?.title ?? "";
  return (performance?.dayLabel ?? "")
    .split(/\s+/)
    .filter((word) => word && !title.includes(word))
    .join(" ");
}

// 問題をつくるのセット名の長さの目安（セット一覧の1行に収まる長さ）
export const PRACTICE_SET_NAME_MAX = 60;

// 問題をつくる（オリジナル問題）に入れておく名前。保存は、利用者が［セットを保存する］を押したときだけ。
// 日付と部（DAY1・夜公演 など）は必ず後ろに全部残す。公演名と部で同じ語（追加公演・愛知公演 など）は公演名のほうから外して1回にする。
// 長いときは公演名のほうを「…」で短くする（DAY・部が切れて別の日と見分けられなくならないように）
export function practiceSetName(performance) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(performance?.date ?? "");
  const date = match ? `${match[1]}/${Number(match[2])}/${Number(match[3])}` : "";
  const dayLabel = (performance?.dayLabel ?? "").trim();
  const suffix = [date, dayLabel].filter(Boolean).join(" ");
  const head = "セトリ：";
  let title = performance?.title ?? "";
  dayLabel
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word) => {
      title = title.split(word).join("");
    });
  title = title.replace(/（\s*）|\(\s*\)/g, "").replace(/\s+/g, " ").trim();
  const room = PRACTICE_SET_NAME_MAX - head.length - (suffix ? suffix.length + 1 : 0);
  const shortTitle = title.length > room ? `${title.slice(0, Math.max(1, room - 1))}…` : title;
  return `${head}${shortTitle}${suffix ? ` ${suffix}` : ""}`;
}

export function practiceSetMemo(performance) {
  const date = japaneseDate(performance?.date);
  return `${date}${performance?.dayLabel ? ` ${performance.dayLabel}` : ""} の公演のセトリから選んだ曲（ライブ履歴・セトリから作成）`;
}

// 連続再生の再生元の名前（「セトリ：〜」）。部は公演名と重ならない語だけ
export function practicePlaybackLabel(performance) {
  const day = dayLabelWithoutTitleWords(performance);
  return `${performance?.title ?? ""}${day ? `（${day}）` : ""}`;
}

// 「セトリから始めた問題をつくるの回」の印を持ち続けてよい画面（問題をつくる・クイズ・結果・歌詞クイズ）。
// これ以外の画面（ゲーム一覧・特別モード一覧・セット一覧・ホーム・苦手曲を練習 など）に入ったら印を忘れる
export const SETLIST_RETURN_KEEP_SCREENS = Object.freeze(["customQuiz", "quiz", "result", "lyricsQuizQuestion", "lyricsQuizResult"]);
export function keepsSetlistReturn(screenName) {
  return SETLIST_RETURN_KEEP_SCREENS.includes(screenName);
}

// 結果画面に［セトリに戻る］を出す回か：イントロ系は問題をつくるの3種類（イントロ・ランダム再生・アウトロ）とその復習の回、
// 歌詞は問題をつくるから始めた回だけ（苦手曲を練習・ふつうの歌詞クイズでは出さない）
export const CUSTOM_QUIZ_SPECIAL_MODE_IDS = Object.freeze(["customQuiz", "customQuizRandomPlayback", "customQuizOutro"]);
export function isCustomQuizSpecialMode(specialModeId) {
  return CUSTOM_QUIZ_SPECIAL_MODE_IDS.includes(specialModeId);
}

// ボタンの横に出す「何曲で遊べるか」。0 曲なら理由（データが無い）を返し、ボタンは押せなくする
export function describeReadiness(kind, count) {
  const unit = { audio: "音源", lyrics: "歌詞", calls: "コール表" }[kind] ?? "";
  if (count > 0) return { ok: true, text: `${unit}あり ${count}曲` };
  return { ok: false, text: `${unit}なし（0曲）` };
}
