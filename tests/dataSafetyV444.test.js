// 【2026-12-08 v444 data-safety】データを守る直し：
//  1. カレンダーの鮮度（取得に失敗したとき「予定が無い」と読ませない・最後に取得できた日時・ホームの控えを古いデータで上書きしない）
//  2. 気になる予定（☆）をバックアップ・引き継ぎへ（足し合わせ・重複・日程変更・見当たらない予定・古い版との互換）
//  3. 週間予定の画像の高さ（縦長の1枚は件数に合わせる。スマホの画面の形は 1080×1920 のまま）
//  4. 保存の空き不足を1か所で捕まえて知らせる（js/storageSafety.js）
// 期待する値は、テストの中の小さなデータを人が読んで書いたもの。公式サイト・Firebase には繋がない。
// 本物の localStorage は、使うキーを前後で控えて元に戻す（利用者のデータに触れない＝テスト用のページだけ）。
import { assertEqual } from "./test-utils.js";
import {
  STORAGE_TOAST_INTERVAL_MS,
  classifyStorageKey,
  flushStorageToastForTest,
  getStorageFailures,
  installStorageSafety,
  isQuotaError,
  measureLocalStorage,
  recordStorageFailure,
  resetStorageSafetyForTest,
  safeSetItem,
  storageWarningText,
  uninstallStorageSafetyForTest,
  withStorageWarningsSuppressed,
} from "../js/storageSafety.js";
import {
  CALENDAR_FAVORITES_KEY,
  CALENDAR_FAVORITES_MAX,
  loadCalendarFavorites,
  mergeCalendarFavoriteTexts,
  resolveCalendarFavorites,
  setCalendarFavoritesStorageForTest,
  toggleCalendarFavorite,
  upcomingFavoriteItems,
} from "../js/calendarFavorites.js";
import { BACKUP_DEVICE_KEYS, collectLocalBackupEntries, writeRestoredEntries } from "../js/backupSync.js";
import { CALENDAR_LAST_GOOD_KEY, CALENDAR_STATE, getCalendarSnapshot, loadCalendarData, readCalendarLastGood, setCalendarLastGoodStorageForTest, setCalendarSnapshotForTest } from "../js/calendarData.js";
import { asOfDateOf, fetchFailedText } from "../js/calendarScreen.js";
import { HOME_DIGEST_KEY, describeHomeCalendar, updateHomeDigestFromSnapshot } from "../js/calendarHome.js";
import { buildHomeDigest } from "../js/calendarViews.js";
import { longImageHeight, PAGE_HEIGHT_FOR_TEST } from "../js/calendarImage.js";
import { describeLocalRecords } from "../js/storageUsagePanel.js";

// 日本時間 2026-12-08（火）12:00
const NOW = new Date("2026-12-08T03:00:00.000Z");
const TODAY = "2026-12-08";

function memoryStorage(initial = {}, { limitChars = Infinity } = {}) {
  const map = new Map(Object.entries(initial));
  const size = () => [...map.entries()].reduce((sum, [k, v]) => sum + k.length + v.length, 0);
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      const before = map.get(k);
      map.set(k, String(v));
      if (size() > limitChars) {
        if (before === undefined) map.delete(k);
        else map.set(k, before);
        const error = new Error("quota");
        error.name = "QuotaExceededError";
        throw error;
      }
    },
    removeItem: (k) => map.delete(k),
  };
}

const quota = () => Object.assign(new Error("full"), { name: "QuotaExceededError" });

function ev(id, dates, title, extra = {}) {
  return { id, sourceId: id, dates, title, category: "tv", siteCategory: "media", memberIds: [], scope: "group", otherGroups: [], time: null, detail: null, status: "scheduled", missing: false, history: [], url: null, ...extra };
}

// ---------------------------------------------------------------- 4. 保存の空き不足
function testStorageSafety() {
  // 分類
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.unifiedPlayHistory").key, "history", "分類：その他のモードの履歴＝プレイ履歴");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.player.p_abc.playHistory").key, "history", "分類：ほかのプレイヤーの履歴もプレイ履歴（player.<id>. を外して見る）");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.achievements").label, "称号", "分類：称号");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.highScore.10.all").key, "best", "分類：ハイスコア＝自己ベスト");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.calendarFavorites.v1").key, "calendarFavorites", "分類：気になる予定（☆）");
  assertEqual(classifyStorageKey("equalLoveSeichi.v1").key, "seichi", "分類：聖地巡礼の記録");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.sfxVolume").key, "settings", "分類：効果音の音量＝設定");
  assertEqual(classifyStorageKey("equalLoveIntroQuiz.calendarHomeDigest.v1").notify, false, "分類：ホームの控え（作り直せる）は知らせない");
  assertEqual(classifyStorageKey("someOtherApp.key").notify, false, "分類：ほかのキーは知らせない");
  assertEqual(isQuotaError(quota()), true, "空き不足の判定：QuotaExceededError");
  assertEqual(isQuotaError(Object.assign(new Error("x"), { name: "NS_ERROR_DOM_QUOTA_REACHED" })), true, "空き不足の判定：Firefox の名前");
  assertEqual(isQuotaError(new TypeError("x")), false, "空き不足の判定：ほかの失敗は数えない");

  // 1か所で包む：偽物の Storage（prototype と入れ物）で確かめる
  class FakeStorage {
    constructor(limitChars) {
      this.inner = memoryStorage({}, { limitChars });
    }
    setItem(k, v) {
      this.inner.setItem(k, v);
    }
    getItem(k) {
      return this.inner.getItem(k);
    }
  }
  const shown = [];
  let clockMs = 1_000_000;
  resetStorageSafetyForTest({ now: () => clockMs, notify: (text) => shown.push(text) });
  const target = new FakeStorage(200);
  const other = new FakeStorage(10); // sessionStorage のかわり（数えない）
  assertEqual(installStorageSafety({ proto: FakeStorage.prototype, target }), true, "包む：入った");
  assertEqual(installStorageSafety({ proto: FakeStorage.prototype, target }), true, "包む：2回目は何もしない（二重に包まない）");
  target.setItem("equalLoveIntroQuiz.achievements", "{\"a\":1}");
  assertEqual(target.getItem("equalLoveIntroQuiz.achievements"), "{\"a\":1}", "成功した書き込みはそのまま");
  let thrown = null;
  try {
    target.setItem("equalLoveIntroQuiz.unifiedPlayHistory", "x".repeat(500));
  } catch (error) {
    thrown = error.name;
  }
  assertEqual(thrown, "QuotaExceededError", "失敗は呼んだ側へ投げ直す（各ファイルの try/catch・巻き戻しの動きを変えない）");
  assertEqual(target.getItem("equalLoveIntroQuiz.achievements"), "{\"a\":1}", "失敗しても前のデータは残る");
  assertEqual(target.getItem("equalLoveIntroQuiz.unifiedPlayHistory"), null, "失敗した書き込みは入っていない");
  assertEqual(shown.length, 1, "知らせ：1回出た");
  assertEqual(shown[0].includes("プレイ履歴を保存できませんでした") && shown[0].includes("今までのデータは消えていません"), true, "知らせ：何が保存できなかったか・前のデータは無事");
  // 同じ分類をもう一度 → 知らせない（数えるだけ）
  try {
    target.setItem("equalLoveIntroQuiz.unifiedPlayHistory", "y".repeat(500));
  } catch {
    // 投げ直し
  }
  assertEqual(shown.length, 1, "知らせ：同じ分類は1回の起動で1回だけ");
  assertEqual(getStorageFailures().find((item) => item.key === "history")?.count, 2, "記録：同じ分類の回数は数える（設定の欄で見られる）");
  // 別の分類がすぐ続く → 60秒たつまで待たせ、まとめて出す
  try {
    target.setItem("equalLoveIntroQuiz.achievements", "z".repeat(500));
  } catch {
    // 投げ直し
  }
  try {
    target.setItem("equalLoveSeichi.v1", "z".repeat(500));
  } catch {
    // 投げ直し
  }
  assertEqual(shown.length, 1, "知らせ：別の分類でも 60秒以内は出さない（大量に出さない）");
  clockMs += STORAGE_TOAST_INTERVAL_MS;
  flushStorageToastForTest();
  assertEqual(shown.length, 2, "知らせ：待たせた分は1回にまとめて出す");
  assertEqual(shown[1].includes("称号・聖地巡礼の記録"), true, "知らせ：まとめた分類を並べる");
  // 知らせないキー（ホームの控え）
  try {
    target.setItem("equalLoveIntroQuiz.calendarHomeDigest.v1", "z".repeat(500));
  } catch {
    // 投げ直し
  }
  flushStorageToastForTest();
  assertEqual(shown.length, 2, "知らせ：作り直せる控えの失敗は知らせない");
  // ほかの Storage（sessionStorage のかわり）は数えない
  const beforeCount = getStorageFailures().reduce((sum, item) => sum + item.count, 0);
  try {
    other.setItem("equalLoveIntroQuiz.playHistory", "z".repeat(50));
  } catch {
    // 投げ直し
  }
  assertEqual(getStorageFailures().reduce((sum, item) => sum + item.count, 0), beforeCount, "sessionStorage など、localStorage 以外は数えない");
  // 呼んだ側が自分で案内する場面（復元）では知らせない
  resetStorageSafetyForTest({ now: () => clockMs, notify: (text) => shown.push(text) });
  withStorageWarningsSuppressed(() => {
    try {
      target.setItem("equalLoveIntroQuiz.oshiMembers", "z".repeat(500));
    } catch {
      // 投げ直し
    }
  });
  flushStorageToastForTest();
  assertEqual(shown.length, 2, "知らせを止めている間（復元など）は出さない");
  assertEqual(getStorageFailures().find((item) => item.key === "oshi")?.count, 1, "止めている間も記録は残す");
  // 投げない書き込み
  assertEqual(safeSetItem("equalLoveIntroQuiz.favoriteSongs", "z".repeat(500), target), { ok: false, quota: true }, "safeSetItem：空き不足でも投げず { ok:false, quota:true }");
  assertEqual(safeSetItem("equalLoveIntroQuiz.favoriteSongs", "[]", target), { ok: true, quota: false }, "safeSetItem：入れば ok");
  assertEqual(getStorageFailures().find((item) => item.key === "favorites")?.count, 1, "safeSetItem の失敗も1回だけ数える（包んだ所と二重に数えない）");
  uninstallStorageSafetyForTest(FakeStorage.prototype);
  assertEqual(Boolean(FakeStorage.prototype.setItem[Symbol.for("equalLove.storageSafety.wrapped")]), false, "テストの後片付け：元の setItem に戻した");
  // 包んでいない入れ物で safeSetItem → ここで数える
  resetStorageSafetyForTest({ now: () => clockMs, notify: (text) => shown.push(text) });
  const plain = memoryStorage({}, { limitChars: 5 });
  assertEqual(safeSetItem("equalLoveIntroQuiz.playlists", "123456", plain).quota, true, "包んでいない入れ物でも空き不足を返す");
  flushStorageToastForTest();
  assertEqual(getStorageFailures().find((item) => item.key === "favorites")?.count, 1, "包んでいない入れ物の失敗はその場で数える");
  assertEqual(storageWarningText(["プレイ履歴", "プレイ履歴"]).includes("プレイ履歴を"), true, "知らせの文：同じ名前を重ねない");
  resetStorageSafetyForTest();

  // 大きさの測り方（大きい順）
  const sized = memoryStorage({ "equalLoveIntroQuiz.unifiedPlayHistory": "a".repeat(3000), "equalLoveIntroQuiz.sfxVolume": "50" });
  const measured = measureLocalStorage(sized);
  assertEqual(measured.totalChars, "equalLoveIntroQuiz.unifiedPlayHistory".length + 3000 + "equalLoveIntroQuiz.sfxVolume".length + 2, "測る：キーと値の文字数の合計");
  assertEqual(measured.keys[0].category, "プレイ履歴", "測る：いちばん大きいのはプレイ履歴");
  const lines = describeLocalRecords(measured, [{ key: "history", label: "プレイ履歴", count: 3 }]);
  assertEqual(lines[0].startsWith("アプリの記録（プレイ履歴・称号・設定など）：約"), true, "設定の欄：アプリの記録の大きさ");
  assertEqual(lines[0].includes("プレイ履歴 6KB"), true, "設定の欄：大きいもの（1KB 以上）の名前と大きさ（文字数×2）");
  assertEqual(lines[1].includes("プレイ履歴（3回）"), true, "設定の欄：この起動中に保存できなかったもの");
  assertEqual(describeLocalRecords(measured, []).length, 1, "設定の欄：失敗が無ければ1行だけ");
  assertEqual(/5\s?MB/.test(lines.join("")), false, "上限を 5MB と決めつける言葉を出さない");
}

// ---------------------------------------------------------------- 2. ☆のバックアップ・引き継ぎ
function testFavoritesBackup() {
  const item = (id, d, t = `予定${id}`) => ({ id, d, t, at: "2026-12-01T00:00:00.000Z" });
  const text = (items) => JSON.stringify({ v: 1, items });
  // 足し合わせ
  const merged = mergeCalendarFavoriteTexts(text([item("1", "2026-12-10"), item("2", "2026-12-11")]), text([item("2", "2026-12-11", "別の題名"), item("3", "2026-12-12")]));
  const mergedItems = JSON.parse(merged.text).items;
  assertEqual(mergedItems.map((x) => `${x.id}|${x.d}`), ["1|2026-12-10", "2|2026-12-11", "3|2026-12-12"], "復元：今の☆に、バックアップにしか無い☆を足す（同じ予定＋日付は1件）");
  assertEqual(mergedItems[1].t, "予定2", "復元：重なった☆は今の端末の方を残す");
  assertEqual(merged.added, 1, "復元：足した件数");
  assertEqual(mergeCalendarFavoriteTexts(null, text([item("9", "2026-12-20")])).added, 1, "復元：今の☆が無い端末（新しい端末）はバックアップの☆がそのまま入る");
  const same = text([item("1", "2026-12-10")]);
  assertEqual(mergeCalendarFavoriteTexts(same, same).text, same, "復元：同じ中身なら書き換えない（文字列もそのまま）");
  assertEqual(mergeCalendarFavoriteTexts(same, "{壊れた").text, same, "復元：バックアップの☆が壊れていても、今の☆は壊さない");
  assertEqual(JSON.parse(mergeCalendarFavoriteTexts("{壊れた", same).text).items.length, 1, "復元：今の☆が壊れていたら、バックアップの☆で置き直す");
  assertEqual(mergeCalendarFavoriteTexts(same, JSON.stringify({ v: 2, items: [item("5", "2026-12-15")] })).added, 0, "復元：知らない形（v:2）は足さない（今の☆はそのまま）");
  // 上限
  const many = Array.from({ length: CALENDAR_FAVORITES_MAX }, (_, i) => item(String(1000 + i), i < 10 ? `2026-01-${String(i + 10).padStart(2, "0")}` : "2027-01-10"));
  const capped = JSON.parse(mergeCalendarFavoriteTexts(text(many), text([item("x", "2027-02-01")]), { today: TODAY }).text).items;
  assertEqual(capped.length, CALENDAR_FAVORITES_MAX, "復元：上限 500件を超えない");
  assertEqual(capped.some((x) => x.id === "x") && !capped.some((x) => x.id === "1000"), true, "復元：超えたら過ぎた古いもの（1/10）から外す");

  // 日程変更・見当たらない・中止
  const store = memoryStorage({ [CALENDAR_FAVORITES_KEY]: text([item("10", "2026-12-10", "動いた番組"), item("11", "2026-12-11", "消えた番組"), item("12", "2026-12-12", "中止の公演"), item("13", "2026-12-01", "過ぎて消えた")]) });
  setCalendarFavoritesStorageForTest(store);
  const events = [ev("10", ["2026-12-14"], "動いた番組"), ev("12", ["2026-12-12"], "【中止】中止の公演", { status: "cancelled" })];
  const resolved = resolveCalendarFavorites(events, { today: TODAY });
  assertEqual([...resolved.keys].sort(), ["10|2026-12-14", "12|2026-12-12"], "日程変更：同じ番号で日付が1つの予定は、新しい日付で★／中止は★のまま");
  assertEqual(resolved.moved, [{ id: "10", t: "動いた番組", from: "2026-12-10", to: "2026-12-14" }], "日程変更：前と後の日付を知らせる");
  assertEqual(resolved.missing, [{ id: "11", t: "消えた番組", d: "2026-12-11" }], "見当たらない：今日から後の☆だけを知らせる（過ぎたものは言わない）");
  assertEqual(loadCalendarFavorites().map((x) => x.d), ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-01"], "保存してある☆は書き換えない・消さない");
  const upcoming = upcomingFavoriteItems(events, { today: TODAY });
  assertEqual(upcoming.items.map((x) => `${x.event.id}|${x.date}`), ["12|2026-12-12", "10|2026-12-14"], "まとめて追加（.ics）の候補：日程が変わった☆は新しい日付で（中止は呼ぶ側で外す）");
  assertEqual(upcoming.missing, 1, "まとめて追加：見当たらない☆の数");
  // 新しい日付の★を押す → 同じ☆として外れる（足されない）
  const off = toggleCalendarFavorite(events[0], "2026-12-14", { now: NOW, today: TODAY });
  assertEqual(off, { ok: true, favorite: false }, "日程変更の★を押すと外れる");
  assertEqual(loadCalendarFavorites().some((x) => x.id === "10"), false, "外した☆は前の日付のものも残らない");
  // ツアーなど日付が複数の予定は、動いたと決めつけない
  const tour = resolveCalendarFavorites([ev("20", ["2026-12-20", "2026-12-21"], "ツアー")], { items: [item("20", "2026-12-19")], today: TODAY });
  assertEqual([tour.keys.size, tour.missing.length], [0, 1], "日付が複数の予定：どの日に動いたか分からないので「見当たらない」として知らせる");
  setCalendarFavoritesStorageForTest(null);

  // バックアップに入る・戻す（本物の localStorage。使うキーを控えて戻す）
  const keys = [CALENDAR_FAVORITES_KEY, "equalLoveIntroQuiz.favoriteSongs"];
  const saved = Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)]));
  try {
    localStorage.setItem(CALENDAR_FAVORITES_KEY, text([item("1", "2026-12-10")]));
    const entries = collectLocalBackupEntries();
    assertEqual(entries["calendarFavorites.v1"], text([item("1", "2026-12-10")]), "バックアップ：☆が入る（端末のキーから）");
    assertEqual(BACKUP_DEVICE_KEYS["calendarFavorites.v1"], CALENDAR_FAVORITES_KEY, "バックアップ：論理名 calendarFavorites.v1 → 端末のキー");
    localStorage.setItem(CALENDAR_FAVORITES_KEY, text([]));
    assertEqual("calendarFavorites.v1" in collectLocalBackupEntries(), false, "バックアップ：☆が0件なら入れない（前と同じ中身のまま）");
    localStorage.removeItem(CALENDAR_FAVORITES_KEY);
    assertEqual("calendarFavorites.v1" in collectLocalBackupEntries(), false, "バックアップ：☆を使っていない端末は入れない");
  } finally {
    keys.forEach((k) => (saved[k] === null ? localStorage.removeItem(k) : localStorage.setItem(k, saved[k])));
  }
  // 戻す（偽物の入れ物。今のプレイヤーの接頭辞は既定のプレイヤーでも、ほかのプレイヤーでも☆は端末のキーへ）
  const restoreStore = memoryStorage({ [CALENDAR_FAVORITES_KEY]: text([item("1", "2026-12-10")]) });
  writeRestoredEntries({ "calendarFavorites~v1": text([item("2", "2026-12-11")]), favoriteSongs: "[\"s1\"]" }, restoreStore);
  assertEqual(JSON.parse(restoreStore.getItem(CALENDAR_FAVORITES_KEY)).items.map((x) => x.id), ["1", "2"], "復元：☆は上書きせず足し合わせる");
  assertEqual([...restoreStore.map.keys()].some((k) => k.endsWith("calendarFavorites.v1") && k !== CALENDAR_FAVORITES_KEY), false, "復元：☆をプレイヤーの接頭辞つきのキーに書かない");
  const oldBackupStore = memoryStorage({ [CALENDAR_FAVORITES_KEY]: text([item("1", "2026-12-10")]) });
  writeRestoredEntries({ favoriteSongs: "[\"s1\"]" }, oldBackupStore);
  assertEqual(oldBackupStore.getItem(CALENDAR_FAVORITES_KEY), text([item("1", "2026-12-10")]), "古いバックアップ（☆なし）を戻しても、今の☆はそのまま");
  // 復元の途中で空き不足 → 全部戻す・知らせは重ねない
  const shown = [];
  resetStorageSafetyForTest({ notify: (t) => shown.push(t) });
  const tight = memoryStorage({ [CALENDAR_FAVORITES_KEY]: text([item("1", "2026-12-10")]) }, { limitChars: 200 });
  let failed = null;
  try {
    writeRestoredEntries({ "calendarFavorites~v1": text([item("2", "2026-12-11")]), playHistory: "x".repeat(500) }, tight);
  } catch (error) {
    failed = error.name;
  }
  assertEqual(failed, "QuotaExceededError", "復元の途中で空き不足：失敗を返す");
  assertEqual(tight.getItem(CALENDAR_FAVORITES_KEY), text([item("1", "2026-12-10")]), "復元の途中で空き不足：☆は復元の前のまま（足した分も戻す）");
  flushStorageToastForTest();
  assertEqual(shown.length, 0, "復元の空き不足は、復元の画面が詳しく案内する（上の知らせを重ねない）");
  resetStorageSafetyForTest();
}

// ---------------------------------------------------------------- 1. カレンダーの鮮度
function scheduleJson(fetchedAt, events) {
  const months = { "2026-11": fetchedAt, "2026-12": fetchedAt, "2027-01": fetchedAt };
  return { schema: 1, source: "equal-love.jp SCHEDULE", fetchedAt, lastAttempt: { at: fetchedAt, ok: true, error: null }, coverage: { from: "2026-11", to: "2027-01" }, months, events };
}

async function testFreshness() {
  const seedAt = "2026-11-24T08:10:00.000Z";
  const pubAt = "2026-12-07T16:07:14.871Z"; // 日本時間 12/8 1:07
  const rawEvent = (id, date, title) => ({ id: `els-${id}`, sourceId: id, dates: [date], title, category: "media", siteCategory: "media", memberIds: [], scope: "group", otherGroups: [], time: null, detail: null, status: "scheduled", missing: false, history: [], url: `https://equal-love.jp/schedule/detail/${id}` });
  const seed = scheduleJson(seedAt, [rawEvent(1, "2026-12-19", "土台の予定")]);
  const pub = scheduleJson(pubAt, [rawEvent(2, "2026-12-10", "今週の予定"), rawEvent(1, "2026-12-19", "土台の予定")]);
  const fetchWith = (status) => async (url) => {
    if (url.includes("seed")) return new Response(JSON.stringify(seed), { status: 200 });
    if (status !== 200) return new Response("x", { status });
    return new Response(JSON.stringify(pub), { status: 200 });
  };
  const lastGood = memoryStorage();
  setCalendarLastGoodStorageForTest(lastGood);
  try {
    await loadCalendarData({ fetchImpl: fetchWith(200), now: () => NOW, force: true });
    let snap = getCalendarSnapshot();
    assertEqual([snap.state, snap.source, snap.fallback], [CALENDAR_STATE.READY, "published", null], "読めた：毎日のデータ・fallback なし");
    assertEqual(readCalendarLastGood(lastGood), pubAt, "読めた：最後に取得できた日時を端末に覚える");
    await loadCalendarData({ fetchImpl: fetchWith(503), now: () => NOW, force: true });
    snap = getCalendarSnapshot();
    assertEqual([snap.source, snap.fallback?.reason, snap.lastGoodFetchedAt], ["seed", "error", pubAt], "503：土台に戻り、読めなかった理由と最後に取得できた日時を持つ");
    assertEqual(fetchFailedText(snap), "最新の予定を取得できませんでした（通信できない・オフラインなど）。予定が無いという意味ではありません。最後に取得できたのは 2026年12月8日 1:07 です。", "503：カレンダーの上の一言（予定が無い意味ではない・最後に取得できた日時）");
    assertEqual(asOfDateOf(snap), "2026-11-24", "503：土台の取得日より後は「入っていないことがある」と言う日付");
    assertEqual(readCalendarLastGood(lastGood), pubAt, "503：最後に取得できた日時は古い日時で上書きしない");
    await loadCalendarData({ fetchImpl: fetchWith(404), now: () => NOW, force: true });
    assertEqual(getCalendarSnapshot().fallback?.reason, "missing", "404：理由は missing");
    await loadCalendarData({ fetchImpl: async () => { throw new TypeError("offline"); }, now: () => NOW, force: true });
    snap = getCalendarSnapshot();
    assertEqual([snap.state, snap.fallback?.reason, snap.lastGoodFetchedAt], [CALENDAR_STATE.ERROR, "error", pubAt], "オフライン（土台も読めない）：ERROR でも最後に取得できた日時を持つ");
    assertEqual(fetchFailedText({ lastGoodFetchedAt: null }).includes("最後に取得できた"), false, "一度も取得できていない端末では日時を言わない");
  } finally {
    setCalendarLastGoodStorageForTest(null);
    setCalendarSnapshotForTest(null);
  }
  assertEqual(asOfDateOf({ state: CALENDAR_STATE.READY, source: "published", fallback: null, fetchedAt: pubAt }), null, "新しいデータでは「入っていないことがある」を出さない");

  // ホームの控え：新しい控えを、古いデータ（土台）で上書きしない
  const home = memoryStorage();
  const fresh = { state: CALENDAR_STATE.READY, source: "published", fetchedAt: pubAt, events: [ev("2", ["2026-12-10"], "今週の予定")] };
  const stale = { state: CALENDAR_STATE.STALE, source: "seed", fetchedAt: seedAt, events: [ev("1", ["2026-12-19"], "土台の予定")], fallback: { reason: "error" } };
  assertEqual(Boolean(updateHomeDigestFromSnapshot(fresh, { now: NOW, store: home })), true, "ホームの控え：新しいデータで作る");
  assertEqual(updateHomeDigestFromSnapshot(stale, { now: NOW, store: home }), null, "ホームの控え：古いデータ（土台）では上書きしない");
  assertEqual(JSON.parse(home.getItem(HOME_DIGEST_KEY)).fetchedAt, pubAt, "ホームの控え：12/8 のまま");
  // ホームの1行：古いデータでは「次 ○/○」「今日の予定はありません」と言い切らない
  const oldDigest = buildHomeDigest([ev("1", ["2026-12-19"], "土台の予定")], { today: TODAY, fetchedAt: seedAt, state: CALENDAR_STATE.STALE, savedAt: NOW.toISOString() });
  const oldView = describeHomeCalendar(oldDigest, NOW);
  assertEqual([oldView.visible, oldView.sub], [false, "11/24時点"], "ホーム：古いデータで今日の予定が無い → 1行を出さず「11/24時点」だけ");
  const todayDigest = buildHomeDigest([ev("3", [TODAY], "今日の番組")], { today: TODAY, fetchedAt: seedAt, state: CALENDAR_STATE.STALE, savedAt: NOW.toISOString() });
  assertEqual([describeHomeCalendar(todayDigest, NOW).visible, describeHomeCalendar(todayDigest, NOW).mode], [true, "today"], "ホーム：古いデータでも今日の予定はそのまま出す（カードは「11/24時点」）");
  // 控えを作った時は新しくても、その後に読めない日が8日以上続いたら古いとして扱う
  const agedDigest = buildHomeDigest([ev("4", ["2026-12-17"], "来週の予定")], { today: TODAY, fetchedAt: "2026-11-29T16:00:00.000Z", state: CALENDAR_STATE.READY, savedAt: NOW.toISOString() });
  assertEqual(describeHomeCalendar(agedDigest, NOW).sub, "11/30時点", "ホーム：取得から8日以上たった控えは「11/30時点」（作った時は新しくても）");
  const newDigest = buildHomeDigest([ev("4", ["2026-12-10"], "今週の予定")], { today: TODAY, fetchedAt: pubAt, state: CALENDAR_STATE.READY, savedAt: NOW.toISOString() });
  assertEqual([describeHomeCalendar(newDigest, NOW).mode, describeHomeCalendar(newDigest, NOW).sub], ["next", "今週1件"], "ホーム：新しいデータは今までどおり（次の予定・今週の件数）");
}

// ---------------------------------------------------------------- 3. 週間予定の画像の高さ・Service Worker
async function testImageAndSw() {
  assertEqual(longImageHeight(300, 230), 740, "縦長の1枚：予定1件（見出し300＋中身230＋下190＋余白20）＝740（前は 1080 の正方形にして中央が空いた）");
  assertEqual(longImageHeight(300, 0) >= 640, true, "縦長の1枚：予定が0件でも 640 より低くしない（横長の帯にしない）");
  assertEqual(longImageHeight(300, 1500), 2010, "縦長の1枚：予定が多いときは今までどおり中身の高さ");
  assertEqual(PAGE_HEIGHT_FOR_TEST, 1920, "スマホの画面の形（数枚）は 1080×1920 のまま（形の選択を壊さない）");
  const sw = await (await fetch("./sw.js", { cache: "no-store" })).text();
  assertEqual((sw.match(/公開側の一時的な失敗（503 など）のときは、箱に前に読めたものがあればそれを返す/g) ?? []).length, 2, "Service Worker：公開データが 503 のとき、前に読めた写しを返す（YouTube・公式NEWS/カレンダー/自動取得の2か所）");
}

export async function runDataSafetyV444Tests() {
  console.log("\n===== v444 data-safety（カレンダーの鮮度・☆のバックアップ・画像の高さ・保存の空き不足）=====");
  testStorageSafety();
  testFavoritesBackup();
  await testFreshness();
  await testImageAndSw();
}
