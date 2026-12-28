// 【v471 resume 係 新設】巡礼中の進み具合（どこまで行ったか）を読む・書く・バックアップに入れる・再開のカードに出す。
//
// 本人の依頼（2026-12-28 §6）：
//   ・未完了の巡礼プランがあるときだけ、聖地巡礼の入口に小さなカード（プラン名・訪問済みの件数／全体の件数・［巡礼の続きを見る］）
//   ・巡礼中の進み具合をバックアップに入れる（今のバックアップとの互換を保つ）
//   ・現在地・自宅・移動の履歴は保存しない
//
// 進み具合の形（v470 から同じ。localStorage の "equalLoveSeichi.plannerRun.v1"。形は変えていない）：
//   { routeId, order: [spotId…], doneIds: [spotId…], skippedIds: [spotId…], startedAt: 始めた時刻（ミリ秒）, budgetMinutes: 予定の分 }
//   入るのは場所の id・始めた時刻・予定の長さだけ。緯度経度・住所・現在地は入れない（下の sanitizePlannerRun が、ほかの項目を捨てる）
//   v470 では js/seichiPlannerScreen.js の中にあった読み書きを、入口のカード・バックアップでも同じ決まりで使えるようここへ移した。

export const PLANNER_RUN_STORAGE_KEY = "equalLoveSeichi.plannerRun.v1";
// id の形（v470 の読み方と同じ：英小文字・数字・ハイフン）。ルートの id は js/seichiStore.js の makeRecordId で作られる
const SPOT_ID = /^[a-z0-9-]{1,120}$/;
const ROUTE_ID = /^[a-z0-9-]{1,64}$/;
// プランの場所の数の上限（seichiStore の巡礼ルートと同じ考え。おかしなデータで画面が重くならないように）
const MAX_RUN_SPOTS = 60;

function cleanIds(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((id) => typeof id === "string" && SPOT_ID.test(id)))].slice(0, MAX_RUN_SPOTS);
}

// 形を確かめて、決まった項目だけを残す（知らない項目＝位置などが紛れていても捨てる）。おかしければ null
// now：始めた時刻が無い古い形のときに使う時刻（v470 の loadRun と同じ動き）
export function sanitizePlannerRun(raw, { now = Date.now() } = {}) {
  if (!raw || typeof raw !== "object" || typeof raw.routeId !== "string" || !ROUTE_ID.test(raw.routeId) || !Array.isArray(raw.order)) return null;
  return {
    routeId: raw.routeId,
    order: cleanIds(raw.order),
    // 行った・飛ばした：［残りの時間で組み直す］で外した場所は order から消えて skippedIds にだけ残る（v470 の作り）ので、order で絞らない。
    //   数えるときは plannerRunProgress が order の中だけを数える
    doneIds: cleanIds(raw.doneIds),
    skippedIds: cleanIds(raw.skippedIds),
    startedAt: Number.isFinite(raw.startedAt) && raw.startedAt >= 0 ? raw.startedAt : now,
    budgetMinutes: Number.isFinite(raw.budgetMinutes) && raw.budgetMinutes > 0 ? Math.min(raw.budgetMinutes, 24 * 60) : 120,
  };
}

export function loadPlannerRun(storage, options = {}) {
  try {
    return sanitizePlannerRun(JSON.parse(storage?.getItem(PLANNER_RUN_STORAGE_KEY) ?? "null"), options);
  } catch {
    return null;
  }
}

// 戻り値：保存できたか
export function savePlannerRun(storage, run) {
  const clean = sanitizePlannerRun(run);
  if (!clean || !storage) return false;
  try {
    storage.setItem(PLANNER_RUN_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false; // 保存できなくても、この起動の間は続けられる（呼ぶ側はメモリーの進み具合を使う）
  }
}

export function clearPlannerRun(storage) {
  try {
    storage?.removeItem(PLANNER_RUN_STORAGE_KEY);
  } catch {
    // 消せなくても次に始めたときに上書きされる
  }
}

// 進み具合の数。isKnownSpot(id)：今の聖地のデータにある場所か（データから外れた場所は数えない＝巡礼中の画面と同じ数え方）
// 戻り値：{ total, done, skipped, left, unfinished }
export function plannerRunProgress(run, { isKnownSpot = () => true } = {}) {
  if (!run) return { total: 0, done: 0, skipped: 0, left: 0, unfinished: false };
  const known = run.order.filter((id) => isKnownSpot(id));
  const done = known.filter((id) => run.doneIds.includes(id)).length;
  const skipped = known.filter((id) => !run.doneIds.includes(id) && run.skippedIds.includes(id)).length;
  const left = known.length - done - skipped;
  return { total: known.length, done, skipped, left, unfinished: left > 0 };
}

// 聖地巡礼の入口の「巡礼の続き」カードに出すもの。出さないときは null：
//   進み具合が無い／そのプラン（巡礼ルート）が消された／残りの場所が無い（全部行った・飛ばした）
// getRoute(routeId)：js/seichiStore.js の store.getRoute
export function resumeCardInfo({ storage, getRoute, isKnownSpot = () => true }) {
  const run = loadPlannerRun(storage);
  if (!run) return null;
  const route = typeof getRoute === "function" ? getRoute(run.routeId) : null;
  if (!route) return null;
  const progress = plannerRunProgress(run, { isKnownSpot });
  if (!progress.unfinished) return null;
  return { routeId: run.routeId, name: typeof route.name === "string" && route.name.trim() ? route.name : "巡礼プラン", startedAt: run.startedAt, ...progress };
}

// ---- バックアップ（js/seichiPhotoBackup.js の先頭〈header〉の "plannerRun"） ----

// 書き出す形（決まった項目だけ。無ければ null＝項目ごと入れない）
export function plannerRunForBackup(run) {
  return sanitizePlannerRun(run);
}

// バックアップから戻す（足すだけの決まりに合わせる）：
//   ・この端末に進み具合が既にある → 今の端末の方を残す（skipped: "exists"）
//   ・そのプラン（巡礼ルート）がこの端末に無い（バックアップのルートを戻せなかったなど）→ 戻さない（skipped: "no-route"）
//   ・形が正しくない → 戻さない（skipped: "invalid"）
// 戻り値：{ restored: boolean, skipped: null | "none" | "exists" | "no-route" | "invalid" | "save-failed" }
export function restorePlannerRunFromBackup(incoming, { storage, getRoute }) {
  if (incoming === undefined || incoming === null) return { restored: false, skipped: "none" };
  const run = sanitizePlannerRun(incoming);
  if (!run) return { restored: false, skipped: "invalid" };
  if (loadPlannerRun(storage)) return { restored: false, skipped: "exists" };
  if (typeof getRoute !== "function" || !getRoute(run.routeId)) return { restored: false, skipped: "no-route" };
  return savePlannerRun(storage, run) ? { restored: true, skipped: null } : { restored: false, skipped: "save-failed" };
}
