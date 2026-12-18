// 引き継ぎコード・管理者経由の復旧で、「この端末の記録」と「引き継ぐデータ」を統合する純粋関数（2026-12-16 v453 transfer 係・本人の指示 §3）。
//
// 【なぜ要るか】引き継ぎ（js/backupSync.js の claimTransferCode → restoreFromBackup → writeRestoredEntries）は、
//   クラウドのバックアップの中身で、この端末の同じ種類の記録を「置き換える」作りだった（前の回の指摘 B-1）。
//   新しい端末で先に少し遊んでから引き継ぐと、その端末で取った称号・履歴・自己ベストが消えていた。
// 【決まり（データごと）】比べ方そのものは、「以前のあなた／現在のあなた」の整理（js/identityDataComparison.js の
//   planBackupMerge）と同じものを使う（同じ記録に2つの決まりを作らない）。そのとき
//     previous（以前）＝この端末の記録、current（今）＝引き継ぐデータ
//   として渡す。つまり「食い違ったら引き継ぐデータを優先し、この端末の値は控え（identityMergeHold）に残す」。
//   ・称号 … 両方の和集合（取得日は早い方）
//   ・プレイ履歴 … 両方の和集合（同じ記録は1件に）。保存できる件数を超えた古い分は入らない（画面に件数を出す）
//   ・自己ベスト得点 … 高い方／自己ベストタイム … 短い方（0以下の値は有効な記録として扱わない）
//     全問正解の記録（.clean／hardClean）と前の決まりの記録はキーが別なので、混ざらない（js/selfBestRules.js）
//   ・苦手曲の集計（累積の回数）… 足さない・多い方も選ばない。引き継ぐデータの値にし、この端末の値は控えに残す
//   ・推しメン・選んだ曲・オリジナル問題などの設定に近いもの … 引き継ぐデータを優先し、この端末の値は控えに残す
//   ・お気に入り曲 … 和集合（この関数だけの決まり）。どちらにも「外した」という記録が無いため、片方で外した曲が
//     もう片方に残っていれば戻る。消える方より戻る方が害が小さい（外し直せる）ので、和集合にする
//   ・「みんなのプロフィール」の公開設定 … 片方でも「公開しない」なら公開しない（勝手に公開を広げない）
//   ・どちらかにしか無いもの … そのまま残す
// このファイルは DOM・localStorage・Firebase に触れない（tests/transferMergeV453.test.js から直接確かめる）。

import { planBackupMerge, classifyBackupKey, HOLD_LOGICAL_KEY, HISTORY_LIMITS } from "./identityDataComparison.js";
import { FAVORITES_LOG_KEY, mergeFavoriteSongLists } from "./favoriteSongsLog.js";

export const TRANSFER_MODE_MERGE = "merge";
export const TRANSFER_MODE_REPLACE = "replace";

const FAVORITES_KEY = "favoriteSongs";
const PUBLIC_PROFILE_KEY = "publicProfile.enabled";
// 端末に1つだけのデータ（＝LOVEカレンダーの☆）は、前から writeRestoredEntries が足し合わせている（js/backupSync.js）。ここでは扱わない
const DEVICE_LEVEL_KEYS = ["calendarFavorites.v1"];

function parseJson(raw) {
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function onlyStrings(entries) {
  const out = {};
  if (!entries || typeof entries !== "object") return out;
  Object.entries(entries).forEach(([key, value]) => {
    if (typeof value === "string" && !DEVICE_LEVEL_KEYS.includes(key)) out[key] = value;
  });
  return out;
}

// ---------------------------------------------------------------------------
// 中身の数を数える（画面に「この端末にあるもの」「引き継ぐデータにあるもの」を出すため）
// ---------------------------------------------------------------------------
// 戻り値：{ achievements, history, bests, favorites, playlists, presets, oshi, counters, other }
export function summarizeEntries(entries) {
  const e = onlyStrings(entries);
  const summary = { achievements: 0, history: 0, bests: 0, favorites: 0, playlists: 0, presets: 0, oshi: false, counters: 0, clears: 0, other: 0 };
  Object.entries(e).forEach(([key, raw]) => {
    const category = classifyBackupKey(key);
    const value = parseJson(raw);
    if (category === "achievements") {
      summary.achievements = Array.isArray(value?.unlockedAchievementIds) ? value.unlockedAchievementIds.length : 0;
    } else if (category === "history") {
      summary.history += Array.isArray(value?.entries) ? value.entries.length : 0;
    } else if (category.startsWith("best-")) {
      summary.bests += 1;
    } else if (category === "ranking-candidates") {
      summary.bests += value?.bestsByCombo && typeof value.bestsByCombo === "object" ? Object.keys(value.bestsByCombo).length : 0;
    } else if (key === FAVORITES_KEY) {
      summary.favorites = Array.isArray(value) ? value.length : 0;
    } else if (key === "playlists") {
      summary.playlists = Array.isArray(value) ? value.length : 0;
    } else if (key === "customQuizPresets") {
      summary.presets = Array.isArray(value?.presets) ? value.presets.length : Array.isArray(value) ? value.length : 0;
    } else if (category === "oshi") {
      // 【v453 レビュー R1-2】本物の形は { favoriteMemberIds, mostOshiMemberId }（js/oshiMembers.js）。古い名前 oshiMemberIds も見る
      summary.oshi = !!(
        value &&
        (value.mostOshiMemberId ||
          (Array.isArray(value.favoriteMemberIds) && value.favoriteMemberIds.length) ||
          (Array.isArray(value.oshiMemberIds) && value.oshiMemberIds.length))
      );
    } else if (key === "instantChallengeClears") {
      // 【v453 レビュー R1-3】一瞬チャレンジのクリア記録も「失うと困る記録」に数える
      summary.clears = value?.clearedCombos && typeof value.clearedCombos === "object" ? Object.keys(value.clearedCombos).length : 0;
    } else if (category === "counters") {
      summary.counters += value?.songs && typeof value.songs === "object" ? Object.keys(value.songs).length : 0;
    } else if (key !== HOLD_LOGICAL_KEY && key !== FAVORITES_LOG_KEY) {
      summary.other += 1;
    }
  });
  return summary;
}

// この端末に「失うと困る記録」があるか（無ければ、今までどおり確認なしで引き継いでよい）。
// 称号・履歴・自己ベスト・お気に入り・プレイリスト・問題セット・推しメンのどれか1つでもあれば true。
// 苦手曲の集計だけ・公開設定だけ、のように遊んだ記録が残らないものだけなら false（初めて開いて設定を触っただけの端末）。
export function hasMeaningfulLocalData(entries) {
  const s = summarizeEntries(entries);
  return s.achievements > 0 || s.history > 0 || s.bests > 0 || s.favorites > 0 || s.playlists > 0 || s.presets > 0 || s.oshi || s.clears > 0;
}

// 置き換えを選んだときに失われるものの1行（称号は置き換えでも残るので、称号を除いた要約を受け取る）
function replaceLostText(summaryWithoutAchievements) {
  if (summaryWithoutAchievements === "記録はありません") return "失われるもの：ありません（称号は両方を残します）";
  return `失われる：この端末の ${summaryWithoutAchievements} は、引き継ぐデータで置き換わります（元に戻せません）`;
}

// 画面の1行（「称号 3個・プレイ履歴 12件・自己ベスト 4区分・お気に入り 2曲」）。何も無ければ「記録はありません」
export function describeSummary(summary) {
  if (!summary) return "記録はありません";
  const parts = [];
  if (summary.achievements) parts.push(`称号 ${summary.achievements}個`);
  if (summary.history) parts.push(`プレイ履歴 ${summary.history}件`);
  if (summary.bests) parts.push(`自己ベスト ${summary.bests}区分`);
  if (summary.favorites) parts.push(`お気に入り ${summary.favorites}曲`);
  if (summary.playlists) parts.push(`プレイリスト ${summary.playlists}件`);
  if (summary.presets) parts.push(`オリジナル問題 ${summary.presets}件`);
  if (summary.oshi) parts.push("推しメンの設定");
  if (summary.counters) parts.push(`苦手曲の集計 ${summary.counters}曲分`);
  if (summary.clears) parts.push(`一瞬チャレンジのクリア ${summary.clears}件`);
  return parts.length ? parts.join("・") : "記録はありません";
}

// ---------------------------------------------------------------------------
// 統合の計画
// ---------------------------------------------------------------------------
function mergePublicProfileFlag(deviceRaw, incomingRaw) {
  if (incomingRaw === undefined) return deviceRaw;
  if (deviceRaw === undefined) return incomingRaw;
  // 片方でも "true" でなければ、公開しない値（"true" 以外）を選ぶ
  return deviceRaw === "true" && incomingRaw === "true" ? incomingRaw : deviceRaw !== "true" ? deviceRaw : incomingRaw;
}

// deviceEntries：この端末の { 論理キー: 生の文字列 }（collectLocalBackupEntries と同じ形）
// incomingEntries：引き継ぐデータ（バックアップの payload を論理キーへ戻したもの）
// options.now：控えに書く時刻（ミリ秒）／options.compareLyricsQuizResults：歌詞クイズの比較関数（任意）
// 戻り値：
//   { entries: { 論理キー: 書く値 }（引き継ぐデータの全キー＋この端末だけのキー）,
//     report: { added: {...}, keptFromDevice: {...}, betterFromDevice, heldKeys: [...], droppedHistory, unreadableKeys },
//     hold: 控えに足した1件（無ければ null） }
export function planTransferMerge(deviceEntries, incomingEntries, options = {}) {
  const device = onlyStrings(deviceEntries);
  const incoming = onlyStrings(incomingEntries);
  const plan = planBackupMerge(device, incoming, { compareLyricsQuizResults: options.compareLyricsQuizResults });
  const entries = { ...incoming, ...plan.writes };
  // 引き継ぐデータの値が壊れていて読めない項目：この端末に値があれば、この端末の値を残す（壊れた値で上書きしない）
  plan.summary.unreadableKeys.forEach((key) => {
    if (typeof device[key] === "string") entries[key] = device[key];
  });

  const report = {
    achievementsFromDevice: 0,
    historyFromDevice: 0,
    bestsFromDevice: 0,
    favoritesFromDevice: 0,
    favoritesKeptRemoved: 0,
    otherFromDevice: 0,
    droppedHistory: 0,
    heldKeys: [],
    unreadableKeys: plan.summary.unreadableKeys.slice(),
  };

  plan.keys.forEach((row) => {
    if (row.category === "achievements") report.achievementsFromDevice += row.onlyPrevious;
    else if (row.category === "history") {
      report.historyFromDevice += row.onlyPrevious;
      // 保存できる件数を超えて入らない分（mergeHistory の notes と同じ計算）
      const incomingList = parseJson(incoming[row.key])?.entries;
      const limit = HISTORY_LIMITS[row.key] ?? 100;
      const total = (Array.isArray(incomingList) ? incomingList.length : 0) + row.onlyPrevious;
      if (row.onlyPrevious > 0 && total > limit) report.droppedHistory += total - limit;
    } else if (row.category.startsWith("best-") || row.category === "ranking-candidates") {
      // この端末の方が良かった（または、この端末にしか無かった）区分
      if (row.willChange) report.bestsFromDevice += row.category === "ranking-candidates" ? row.onlyPrevious + row.conflicts.filter((c) => c.chosen === c.previous).length : 1;
    } else if (row.willChange && row.key !== HOLD_LOGICAL_KEY && row.key !== FAVORITES_LOG_KEY) {
      report.otherFromDevice += 1;
    }
  });

  // お気に入り曲：和集合（planBackupMerge では「今（引き継ぐデータ）を優先」になるので、ここで上書きする）。
  // 【v455 merge4】ただし片方で外した曲（外した記録がある曲）は戻さない。戻さなかった曲を含む和集合は、下で控えに残す
  let favoritesHoldItem = null;
  if (device[FAVORITES_KEY] !== undefined || incoming[FAVORITES_KEY] !== undefined) {
    const fav = mergeFavoriteSongLists(
      { listRaw: incoming[FAVORITES_KEY], logRaw: incoming[FAVORITES_LOG_KEY] },
      { listRaw: device[FAVORITES_KEY], logRaw: device[FAVORITES_LOG_KEY] },
      { now: typeof options.now === "number" ? options.now : Date.now() },
    );
    if (fav.listRaw !== undefined) entries[FAVORITES_KEY] = fav.listRaw;
    if (fav.logRaw !== undefined) entries[FAVORITES_LOG_KEY] = fav.logRaw;
    report.favoritesFromDevice = fav.addedFromOther;
    report.favoritesKeptRemoved = fav.keptRemoved.length;
    if (fav.keptRemoved.length && typeof fav.listRaw === "string") {
      // previous＝前の決まりなら入っていた一覧（和集合）、current＝今回の一覧。控えの画面で入れ替えれば、外した曲も戻る
      favoritesHoldItem = { key: FAVORITES_KEY, category: "setting", label: "お気に入り曲", reason: "removed-elsewhere", previous: fav.unionRaw, current: fav.listRaw };
    }
  } else if (incoming[FAVORITES_LOG_KEY] === undefined && device[FAVORITES_LOG_KEY] !== undefined) {
    entries[FAVORITES_LOG_KEY] = device[FAVORITES_LOG_KEY];
  }
  // 公開設定：勝手に公開を広げない
  const flag = mergePublicProfileFlag(device[PUBLIC_PROFILE_KEY], incoming[PUBLIC_PROFILE_KEY]);
  if (flag !== undefined) entries[PUBLIC_PROFILE_KEY] = flag;

  // 控え：引き継ぐデータの値を選んだため、この端末の値が表に出なくなる項目（お気に入り・公開設定は上で両方を生かしたので除く）
  const heldItems = (plan.held ?? [])
    // 【v453 レビュー R1-4】引き継ぐデータに無い項目（current が無い）は、この端末の値がそのまま残るので控えにしない
    .filter((h) => h.key !== FAVORITES_KEY && h.key !== FAVORITES_LOG_KEY && h.key !== PUBLIC_PROFILE_KEY && typeof h.previous === "string" && typeof h.current === "string")
    .map((h) => ({ key: h.key, category: h.category, label: h.label, reason: h.reason, previous: h.previous, current: h.current }));
  if (favoritesHoldItem) heldItems.push(favoritesHoldItem);
  report.heldKeys = heldItems.map((h) => h.key);

  let hold = null;
  if (heldItems.length) {
    const now = typeof options.now === "number" ? options.now : Date.now();
    // id に UID は入れない（前の回の C-1：控えに UID を増やさない）
    hold = { id: `transfer.${now}`, savedAt: now, kind: "transfer-merge", label: "引き継ぎのときにこの端末にあった値", items: heldItems, overwritten: [], confirmedAt: null };
    const holdValue = parseJson(entries[HOLD_LOGICAL_KEY]);
    const holds = Array.isArray(holdValue?.holds) ? holdValue.holds.filter((h) => h && typeof h.id === "string" && h.id !== hold.id) : [];
    // 【v457 merge7】同じ古いデータを何度も引き継いだとき、同じ中身の控えを重ねない（控えの画面に同じ行が並ばないように）。
    //   今回の控えの項目が全部、前の引き継ぎの控えに「同じ値の組」で残っていれば、新しく足さずに、その控えを今回の控えとして返す。
    //   1つでも値が違えば、今までどおり足す（戻せる値は必ずどこかの控えに残る）
    const kept = new Set(holds.filter((h) => h.kind === hold.kind).flatMap((h) => (Array.isArray(h.items) ? h.items : []).map(holdItemSignature)));
    const same = heldItems.every((item) => kept.has(holdItemSignature(item))) ? holds.find((h) => h.kind === hold.kind && (h.items ?? []).some((item) => holdItemSignature(item) === holdItemSignature(heldItems[0]))) : null;
    if (same) hold = same;
    else entries[HOLD_LOGICAL_KEY] = JSON.stringify({ ...(holdValue && typeof holdValue === "object" ? holdValue : { schemaVersion: 1 }), holds: [...holds, hold] });
  }

  return { entries, report, hold };
}

// 控えの1項目を比べるための文字列（キー・前の値・今の値の組）
function holdItemSignature(item) {
  return JSON.stringify([item?.key ?? "", item?.previous ?? null, item?.current ?? null]);
}

// 引き継いだあとに画面へ出す日本語（純粋関数）。mode が replace のときは report を null で渡す。
export function describeTransferResult({ mode, report, deviceHadData = false, incomingSummary }) {
  const lines = [];
  lines.push(`引き継いだデータ：${describeSummary(incomingSummary)}`);
  if (mode !== TRANSFER_MODE_MERGE || !report) {
    if (deviceHadData) lines.push("この端末にあった記録は、引き継いだデータで置き換えました（称号は両方を残しています）");
    return lines;
  }
  const kept = [];
  if (report.achievementsFromDevice) kept.push(`称号 ${report.achievementsFromDevice}個`);
  if (report.historyFromDevice) kept.push(`プレイ履歴 ${report.historyFromDevice}件`);
  if (report.bestsFromDevice) kept.push(`自己ベスト ${report.bestsFromDevice}区分（この端末の方が良い記録）`);
  if (report.favoritesFromDevice) kept.push(`お気に入り ${report.favoritesFromDevice}曲`);
  if (report.otherFromDevice) kept.push(`そのほか ${report.otherFromDevice}種類`);
  lines.push(kept.length ? `この端末の記録から足したもの：${kept.join("・")}` : "この端末の記録は、すべて引き継いだデータに含まれていました");
  if (report.favoritesKeptRemoved) lines.push(`お気に入り：どちらかの端末で外した ${report.favoritesKeptRemoved}曲は、外したままにしました（「保留の控え」から戻せます）`);
  const heldOthers = report.heldKeys.filter((key) => key !== FAVORITES_KEY).length;
  if (heldOthers) lines.push(`引き継いだデータの値を使い、この端末の値は控えに残した項目：${heldOthers}種類（推しメン・苦手曲の集計など。データ管理の「機種変更・データ引き継ぎ」の下の「保留の控え」で見る・戻すことができます）`);
  if (report.droppedHistory) lines.push(`プレイ履歴は保存できる件数を超えたため、古い ${report.droppedHistory}件は入りませんでした`);
  if (report.unreadableKeys.length) lines.push(`引き継ぐデータの値が読めなかったため、この端末の値のままにした項目：${report.unreadableKeys.length}種類`);
  return lines;
}

// ---------------------------------------------------------------------------
// コードを送る前の確認（この端末の中身だけで作る。Firebase には何も書かない・読まない）
// ---------------------------------------------------------------------------
// 【なぜ「引き継ぐデータの中身」をここで出せないか】クラウドのバックアップは、Firebase の決まり（Rules）で「持ち主（currentUid）」
//   しか読めない。この端末が持ち主になるのは、コードを送って所有権を移したあと（＝前の端末はもうこのバックアップへ書けない）。
//   中身を先に見るには Rules の変更が要る（本人の許可が要るので、提案だけ。NOTES の提案 B）。
//   そのため、コードを送る前は「この端末にあるもの」と「どう扱うか」を出し、引き継ぐデータの中身と、実際に足した・残した数は
//   引き継いだ直後に出す（describeTransferResult）。
// 戻り値：{ device: [行], merge: [行], replace: [行], unchanged: [行] }
export function describeTransferConfirmation(deviceSummary) {
  const deviceLine = `この端末にあるもの：${describeSummary(deviceSummary)}`;
  return {
    device: [deviceLine, "引き継ぐデータの中身は、コードを確かめた直後に読み込みます（今の仕組みでは、コードを使う前に中身を見ることができません）"],
    merge: [
      "追加：引き継ぐデータの称号・プレイ履歴・自己ベスト・お気に入りなど",
      "残る：この端末の称号・プレイ履歴（同じ記録は1件にまとめます）・お気に入り・この端末にしか無い記録",
      "変わる：自己ベストは区分ごとに良い方（得点は高い方、タイムは短い方）。推しメンや苦手曲の集計など1つしか持てない値は、引き継ぐデータの値になります",
      "失われうる：1つしか持てない値のこの端末の分は「保留の控え」に残します（消しません）。プレイ履歴が保存できる件数を超えると、いちばん古い分は入りません",
    ],
    // 称号だけは、置き換えを選んでも足し合わせる（backup2 係の writeRestoredEntries の決まり・v453）
    replace: [
      // 【v453 レビュー R1-5】称号しか無い端末では「記録はありません は…」という文にしない
      replaceLostText(describeSummary({ ...(deviceSummary ?? {}), achievements: 0 })),
      "残る：称号は、置き換えを選んでも両方を残します",
    ],
    unchanged: ["変わらないもの：思い出の写真・動画、聖地巡礼の記録、音源・歌詞・コール、音量などこの端末の設定、ほかのプレイヤーの記録"],
  };
}

// ---------------------------------------------------------------------------
// 【2026-12-16 v454 ui3・本人の指示 §7】短い確認画面の文（純粋関数）
// ---------------------------------------------------------------------------
// v453 の確認は「追加・残る・変わる・失われうる」を全部並べていて、初めての人には長かった。
// v454 では、見えている所には「この端末の記録の数」「3つの選び方」「大事な注意（失うもの・履歴の上限・引き継がないもの）」だけを置き、
// 細かい統合の決まり（describeTransferConfirmation の merge／replace の行）は折りたたみへ入れる。
// 戻り値：{ headline, chips: [{ label, count }], merge: { title, note }, replace: { title, note, lost },
//          cancel: { title }, notices: [行], replaceConfirm: { title, lines }, detail: describeTransferConfirmation の戻り値 }
export function describeTransferChoicesShort(deviceSummary) {
  const s = deviceSummary ?? {};
  const chips = [];
  if (s.achievements) chips.push({ label: "称号", count: `${s.achievements}個` });
  if (s.history) chips.push({ label: "プレイ履歴", count: `${s.history}件` });
  if (s.bests) chips.push({ label: "自己ベスト", count: `${s.bests}区分` });
  if (s.favorites) chips.push({ label: "お気に入り", count: `${s.favorites}曲` });
  if (s.playlists) chips.push({ label: "プレイリスト", count: `${s.playlists}件` });
  if (s.presets) chips.push({ label: "オリジナル問題", count: `${s.presets}件` });
  if (s.clears) chips.push({ label: "一瞬チャレンジのクリア", count: `${s.clears}件` });
  if (s.counters) chips.push({ label: "苦手曲の集計", count: `${s.counters}曲分` });
  if (s.oshi) chips.push({ label: "推しメン", count: "設定あり" });

  const lostSummary = describeSummary({ ...s, achievements: 0 });
  const lost = lostSummary === "記録はありません" ? "" : lostSummary;
  const maxHistory = Math.max(...Object.values(HISTORY_LIMITS));
  return {
    headline: "この端末にも、遊んだ記録があります",
    chips,
    merge: { title: "両方の記録を残す（おすすめ）", note: "称号・履歴・お気に入りは足し合わせ、自己ベストは良い方を残します" },
    replace: {
      title: "引き継ぐデータに置き換える",
      note: lost ? "この端末の記録は消えます（称号だけは残ります）" : "この端末で消えるものはありません（称号は残ります）",
      lost,
    },
    cancel: { title: "キャンセル（何も変えない）" },
    notices: [
      `プレイ履歴は種類ごとに保存できる件数（最大${maxHistory.toLocaleString("ja-JP")}件）があり、超えた分は古い順に入りません`,
      "推しメン・苦手曲の集計など1つしか持てない値は引き継ぐデータの値になり、この端末の値は「保留の控え」に残します",
      "写真・動画、聖地巡礼の記録、音源・歌詞・コール、音量などの設定は引き継ぎません（この端末の分はそのまま残ります）",
    ],
    replaceConfirm: {
      title: "本当に置き換えますか？",
      lines: [
        lost ? `この端末の ${lost} が消え、引き継ぐデータに置き換わります。元に戻せません。` : "この端末で消えるものはありません。",
        "称号は、置き換えても両方を残します。",
      ],
    },
    detail: describeTransferConfirmation(deviceSummary),
  };
}
