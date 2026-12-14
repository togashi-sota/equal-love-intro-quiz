// ＝LOVEカレンダーの自動更新：「前のデータ」の読み方と、今回の取得の区別（2026-12-14 v449 ops3・N1・本番には未適用の候補）
//
// なぜ要るか：
// - カレンダーの前のデータは3つ（git の土台・公開中のデータ〈Pages〉・長く残す記録〈calendar-data の枝〉）。
// - これまでは、公開中と記録の枝を読むときに「無い（404）」と「読めない（通信の失敗・5xx・壊れた JSON）」を分けず、
//   さらに形の検査に1件でも合わないと、そのデータ全体を捨てていた（例：メンバーの ID を変えた日）。
// - 公開中も記録の枝も使えないと、土台（2026-11-24 の 5,787件）だけから作り、そのあとに増えた予定が公開から消える
//   （記録の枝は減らさないので次の日に戻るが、メンバーの ID の変更のように原因が続くと、毎日消えたままになる）。
// - 3つとも使えないと、今回読んだ数か月分だけで作り、件数の急減の検査も効かない（前が無い扱い）。
//
// ここでは：
// - 公開中・記録の枝を、共通の読み方（scripts/lib/previousData.mjs）で読み、ok／absent／fetch-failed／empty／corrupt／partial に分ける
// - 形の合わない予定だけを外す（9割以上残れば partial として使う）
// - 公開中が使えず、記録の枝も使えないときは「blocked」（土台だけになる）。hold を付けたときは作り直さない
//
// ブラウザ（tests.html）でも Node でも動く（Node の部品は使わない）。
import { validateCalendarData, fromStoredCalendarData, CALENDAR_SCHEMA } from "../../js/calendarCore.js";
import { PREVIOUS_KIND } from "./previousData.mjs";

// 形の合わない予定を外しても、この割合以上が残れば使う（最新情報と同じ 9割）
export const CALENDAR_SALVAGE_RATIO = 0.9;

// 1つの情報源（公開中・記録の枝・土台）を読んだ結果を、使える前のデータに直す
// read：readPreviousJson / readPreviousText の結果。戻り値：{ kind, data, detail, total, kept }
export function assessCalendarSource(read, { label = "前のデータ" } = {}) {
  const detail = String(read?.detail ?? "");
  if (read?.state === "absent") return { kind: PREVIOUS_KIND.ABSENT, data: null, detail: `${label}：無い（${detail}）`, total: 0, kept: 0 };
  if (read?.state !== "ok") {
    const kind = read?.kind === PREVIOUS_KIND.EMPTY || read?.kind === PREVIOUS_KIND.CORRUPT ? read.kind : PREVIOUS_KIND.FETCH_FAILED;
    return { kind, data: null, detail: `${label}：読めない（${detail || kind}）`, total: 0, kept: 0 };
  }
  let data;
  try {
    data = fromStoredCalendarData(read.data);
  } catch (error) {
    return { kind: PREVIOUS_KIND.CORRUPT, data: null, detail: `${label}：形が読めない（${error?.name ?? "エラー"}）`, total: 0, kept: 0 };
  }
  if (!data || typeof data !== "object" || !Array.isArray(data.events)) return { kind: PREVIOUS_KIND.CORRUPT, data: null, detail: `${label}：予定の一覧が無い`, total: 0, kept: 0 };
  const total = data.events.length;
  // 公開する側は予定が0件のデータを公開しない（土台だけで 5,787件ある）。0件が来たら空データ
  if (total === 0) return { kind: PREVIOUS_KIND.EMPTY, data: null, detail: `${label}：予定が0件（空データ）`, total: 0, kept: 0 };
  const shape = validateCalendarData(data);
  if (shape.ok) return { kind: PREVIOUS_KIND.OK, data, detail: `${label}：${total} 件`, total, kept: total };
  // 形の合わない予定だけを外す（1件ずつ確かめる。id の重なりは最初の1件を残す）
  const seen = new Set();
  const events = data.events.filter((event) => {
    if (!event || seen.has(event.id)) return false;
    if (!validateCalendarData({ schema: CALENDAR_SCHEMA, events: [event] }).ok) return false;
    seen.add(event.id);
    return true;
  });
  const salvaged = { ...data, schema: CALENDAR_SCHEMA, events };
  if (events.length >= total * CALENDAR_SALVAGE_RATIO && validateCalendarData(salvaged).ok) {
    return { kind: PREVIOUS_KIND.PARTIAL, data: salvaged, detail: `${label}：形の合わない ${total - events.length} 件を外して ${events.length} 件を使う（${shape.errors.slice(0, 2).join("／")}）`, total, kept: events.length };
  }
  return { kind: PREVIOUS_KIND.CORRUPT, data: null, detail: `${label}：形が合わない（${shape.errors.slice(0, 2).join("／")}）。外すと ${total} 件のうち ${events.length} 件しか残らない`, total, kept: events.length };
}

const usable = (source) => source && (source.kind === PREVIOUS_KIND.OK || source.kind === PREVIOUS_KIND.PARTIAL) && source.data;

// 3つの情報源から、前のデータの全体の状態を決める
// - "ok"：公開中が使えた（記録の枝は無くてもよい）／公開中が使えなくても、記録の枝が使えた（記録の枝は予定を1件も減らさないので、公開中より多いか同じ）
// - "partial"：上のどれかが、形の合わない予定を外して使った
// - "absent"：公開中も記録の枝も「本当に無い（404）」＝初めて（土台から作ってよい）
// - "blocked"：公開中・記録の枝が「あるはずなのに使えない」（取得失敗・空・破損）→ 土台だけになる。作り直すと、土台のあとの予定が公開から消える
export function decideCalendarPrevious({ seed = null, live = null, archive = null } = {}) {
  const parts = [live, archive, seed].filter(Boolean).map((source) => source.detail);
  const detail = parts.join("／");
  if (usable(live) || usable(archive)) {
    const partial = [live, archive].some((source) => source?.kind === PREVIOUS_KIND.PARTIAL);
    return { state: partial ? "partial" : "ok", hold: false, detail };
  }
  const bothAbsent = (!live || live.kind === PREVIOUS_KIND.ABSENT) && (!archive || archive.kind === PREVIOUS_KIND.ABSENT);
  if (bothAbsent) return { state: "absent", hold: false, detail };
  return { state: "blocked", hold: true, detail };
}

// 【v449 ops3・N1】空データの守り：読めた月（2か月以上）が全部0件なのに、前のデータではその月に予定があった → 取得の失敗として扱う。
// これまでは、1か月に前は5件以上あった月だけを「急に0件」として前のままにしていたので、前が4件以下の月の予定には
// 「公式の予定表に見当たらない」の印が付き、画面から隠れていた（公式の予定表が空で返った日に起きうる）。
// 1か月だけ0件になるのは本当の中止・移動のこともあるので、今までどおり（5件の決まり）にする
export function calendarEmptyFetchError({ fetchedMonths = [], previous = null } = {}) {
  const okMonths = fetchedMonths.filter((month) => month.ok);
  if (okMonths.length < 2 || okMonths.some((month) => month.items?.length)) return null;
  const keys = new Set(okMonths.map((month) => month.monthKey));
  const before = (previous?.events ?? []).filter((event) => !event.missing && event.dates?.some((date) => keys.has(String(date).slice(0, 7)))).length;
  if (before === 0) return null;
  return `読んだ月（${okMonths.length} か月）が全部0件（前は ${before} 件あった）。公式の予定表が空で返った可能性`;
}

// 今回の取得の区別（Issue・GITHUB_OUTPUT の fetch に出す。公開の判断は今までの検査のまま）
// fetch-failed：今月の予定表に繋がらない／empty：今月が0件（前は予定があった）／drop：予定の数が前より減った／
// corrupt：そのほかの検査に通らない（形が合わない）／partial：今月は読めたが、ほかの月・詳細の一部が読めない・0件になった月を前のままにした／ok
export function classifyCalendarFetch({ error = null, check = null, fetchedMonths = [], report = null, detailWarnings = 0 } = {}) {
  if (error) return "fetch-failed";
  if (check && !check.ok) {
    const errors = check.errors.map(String);
    if (errors.some((item) => item.includes("予定表が読めない"))) return "fetch-failed";
    if (errors.some((item) => item.includes("全部0件"))) return "empty";
    if (errors.some((item) => item.includes("予定の数が減った"))) return "drop";
    return "corrupt";
  }
  const okMonths = fetchedMonths.filter((month) => month.ok);
  // 読めた月が全部0件（公式の予定表が空で返った）。0件になった月は前のままにしている（buildCalendarData の suspiciousMonths）
  if (okMonths.length && okMonths.every((month) => !month.items?.length)) return "empty";
  const monthFailed = fetchedMonths.some((month) => !month.ok);
  const suspicious = (report?.suspiciousMonths ?? []).length > 0;
  if (monthFailed || suspicious || detailWarnings > 0) return "partial";
  return "ok";
}

// 【2026-12-15 v451 ops・N1 の手元の検証で見つけた穴の直し】記録の枝（calendar-data）を、記録より古い実行のデータで書きかえない。
// なぜ要るか：記録のワークフロー（calendar-archive.yml）は公開の実行が終わるたびに動き、待ちの順番は「保証されない」（GitHub Docs）。
// 2回目の実行の成果物を記録したあとに1回目の成果物が来ると、予定は減らない（decideArchiveUpdate の決まり）が、
// 題・時間などが1回目の古い中身に戻る。公開中のデータが読めない日は、その古い中身で公開される（手元の再現 C06）。
// 決まり：今回のデータの取得日時（fetchedAt）が、記録の取得日時より前なら書かない。どちらかが読めないときは今までどおり（止めない）。
export function isOlderThanArchive({ archive = null, next = null } = {}) {
  const archiveAt = Date.parse(archive?.fetchedAt ?? "");
  const nextAt = Date.parse(next?.fetchedAt ?? "");
  if (Number.isNaN(archiveAt) || Number.isNaN(nextAt)) return false;
  return nextAt < archiveAt;
}
