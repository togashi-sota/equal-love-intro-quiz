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
export function planSetlistSongs(items, hasSong) {
  const songIds = [];
  const seen = new Set();
  const repeatedTitles = [];
  const covers = [];
  const unlisted = [];
  let referenceCount = 0;
  (items ?? []).forEach((item) => {
    const kind = classifySetlistItem(item, hasSong);
    if (kind === SETLIST_ITEM_KIND.SONG) {
      if (seen.has(item.songId)) {
        if (!repeatedTitles.includes(item.title)) repeatedTitles.push(item.title);
        return;
      }
      seen.add(item.songId);
      songIds.push(item.songId);
    } else if (kind === SETLIST_ITEM_KIND.COVER) covers.push({ order: item.order, title: item.title });
    else if (kind === SETLIST_ITEM_KIND.UNLISTED) unlisted.push({ order: item.order, title: item.title });
    else if (kind === SETLIST_ITEM_KIND.REFERENCE) referenceCount += 1;
  });
  return { songIds, repeatedTitles, covers, unlisted, referenceCount };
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

// 問題をつくる（オリジナル問題）に入れておく名前・メモ。保存は、利用者が［セットを保存する］を押したときだけ
export function practiceSetName(performance) {
  const day = performance?.dayLabel ? ` ${performance.dayLabel}` : "";
  return `セトリ：${performance?.title ?? ""}${day}`.slice(0, 60);
}

export function practiceSetMemo(performance) {
  const date = japaneseDate(performance?.date);
  return `${date}${performance?.dayLabel ? ` ${performance.dayLabel}` : ""} の公演のセトリから選んだ曲（ライブ履歴・セトリから作成）`;
}

// 連続再生の再生元の名前（「セトリ：〜」）
export function practicePlaybackLabel(performance) {
  const day = performance?.dayLabel ? `（${performance.dayLabel}）` : "";
  return `${performance?.title ?? ""}${day}`;
}

// ボタンの横に出す「何曲で遊べるか」。0 曲なら理由（データが無い）を返し、ボタンは押せなくする
export function describeReadiness(kind, count) {
  const unit = { audio: "音源", lyrics: "歌詞", calls: "コール表" }[kind] ?? "";
  if (count > 0) return { ok: true, text: `${unit}あり ${count}曲` };
  return { ok: false, text: `${unit}なし（0曲）` };
}
