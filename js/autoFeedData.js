// 「自動取得の情報の索引」（data/auto-feed.json）の読み込み（2026-12-04 v437 新設・自動更新の担当）。DOM には触れない。
//
// 【しくみ】
// - data/auto-feed.json は、毎日の公開のたびに GitHub Actions（scripts/candidates/find-candidates.mjs）が作る（git に入れない）。
//   中身：公式サイト・公式 YouTube から自動で見つけた「アプリの図鑑にまだ無いもの」（作品・曲・ライブ・MV・公式のお知らせ・更新漏れの点検）と、
//   情報源ごとの状況（最後に取得できた日時・続けて失敗した回数）、人の判断で隠すものの印（hiddenKeys）
// - 利用者の端末から公式サイト・YouTube へは取りに行かない。Service Worker は network-first（sw.js）
// - 読めない・形が正しくないときは、何も出さない（ほかの画面は今までどおり動く）
//
// 【ほかの機能へ渡す形】（質問AI の担当・推しフォトスタジオの担当と約束した形。C:\EqualLove-ai-lab\v437\auto\NOTES.md）
//   getAutoFeedSnapshot() → { state, items, sources, generatedAt, ageDays, error }
//     items[]：{ key, kind, title, date, dates?, endDate?, state, review, memberIds, songIds, playable?, readiness?, detail, source:{label,url},
//                fetchedAt, firstSeenAt, expiresAt?, todo, links:[{ type:"open", screen, params, label }] }
//   getAutoFeedItems({ kind, memberId, songId, reviews })：絞り込み
//   listLiveChoices({ today })：推しフォトスタジオの「公演を選ぶ」の一覧（確かめ済みのライブ履歴＋自動取得のライブ）
//   getRecentAutoItems({ today, days, limit })：「アプリに最近追加された情報」の自動の欄
import { AUTO_FEED_DATA_PATH, AUTO_FEED_STALE_DAYS, REVIEW, interpretAutoFeed, japanDate, liveStateOf, ITEM_STATE } from "./autoFeedCore.js";
import { autoLiveKey, isAutoFeedKeyHidden, setAutoFeedHiddenKeys } from "./autoFeedKeys.js";
import { buildAutoLiveGroups, matchesSoloRecord } from "./autoLiveMv.js";
import { CALENDAR_STATE, getCalendarSnapshot } from "./calendarData.js";
import { LIVE_EVENTS, LIVE_STATUS } from "./data/liveHistory.js";

export const AUTO_FEED_STATE = Object.freeze({
  IDLE: "idle",
  LOADING: "loading",
  READY: "ready",
  STALE: "stale", // 読めたが、作られてから日が経っている（表示はする。止まっていることを出す）
  MISSING: "missing", // ファイルが無い（手元・まだ作っていない）
  INVALID: "invalid",
  ERROR: "error",
});

const EMPTY = Object.freeze({ items: [], sources: null, generatedAt: null, ageDays: null, error: null, rejectedKeys: [], health: null, run: null, resolved: [] });
let snapshot = { ...EMPTY, state: AUTO_FEED_STATE.IDLE };
let loading = null;
const listeners = new Set();

export function getAutoFeedSnapshot() {
  return snapshot;
}

export function onAutoFeedDataChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setSnapshot(next) {
  snapshot = next;
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (error) {
      console.error(error);
    }
  });
}

// 読み込んだ JSON から、画面に出してよい形を作る
export function snapshotFromAutoFeed(json, { now = new Date() } = {}) {
  const interpreted = interpretAutoFeed(json, { now });
  if (!interpreted.ok) return { ...EMPTY, state: AUTO_FEED_STATE.INVALID, error: interpreted.error };
  setAutoFeedHiddenKeys(interpreted.hiddenKeys);
  return {
    state: interpreted.ageDays >= AUTO_FEED_STALE_DAYS ? AUTO_FEED_STATE.STALE : AUTO_FEED_STATE.READY,
    items: interpreted.items,
    sources: interpreted.sources,
    generatedAt: interpreted.generatedAt,
    ageDays: interpreted.ageDays,
    error: null,
    // 【v438】管理者向けの表示（js/autoUpdateStatusPanel.js）が使う
    rejectedKeys: interpreted.rejectedKeys,
    health: interpreted.health,
    run: interpreted.run,
    resolved: interpreted.resolved,
  };
}

// options.fetchImpl：テストで差し替える。options.force：読み直す
export function loadAutoFeedData({ fetchImpl = (url, init) => fetch(url, init), now = () => new Date(), force = false } = {}) {
  if (loading && !force) return loading;
  if (!force && snapshot.state !== AUTO_FEED_STATE.IDLE && snapshot.state !== AUTO_FEED_STATE.ERROR) return Promise.resolve(snapshot);
  setSnapshot({ ...snapshot, state: AUTO_FEED_STATE.LOADING });
  loading = (async () => {
    try {
      // 【v463 ytp11】索引には MV の項目（YouTube API の題・公開日。30日の決まり）が入るので、HTTP キャッシュに残さない（no-store）
      const response = await fetchImpl(AUTO_FEED_DATA_PATH, { cache: "no-store" });
      if (response.status === 404) setSnapshot({ ...EMPTY, state: AUTO_FEED_STATE.MISSING });
      else if (!response.ok) setSnapshot({ ...EMPTY, state: AUTO_FEED_STATE.ERROR, error: `HTTP ${response.status}` });
      else {
        let json;
        try {
          json = await response.json();
        } catch (error) {
          json = undefined;
        }
        setSnapshot(json === undefined ? { ...EMPTY, state: AUTO_FEED_STATE.INVALID, error: "JSON を読めない" } : snapshotFromAutoFeed(json, { now: now() }));
      }
    } catch (error) {
      setSnapshot({ ...EMPTY, state: AUTO_FEED_STATE.ERROR, error: String(error?.message ?? error) });
    } finally {
      loading = null;
    }
    return snapshot;
  })();
  return loading;
}

// テスト用：状態を直接入れる・初めに戻す
export function setAutoFeedSnapshotForTest(next) {
  loading = null;
  if (!next) setAutoFeedHiddenKeys([]);
  setSnapshot(next ?? { ...EMPTY, state: AUTO_FEED_STATE.IDLE });
}

function usable(current = snapshot) {
  return current.state === AUTO_FEED_STATE.READY || current.state === AUTO_FEED_STATE.STALE;
}

// 【v438】確認待ちとして残しているが、公式サイトで見当たらなくなったもの（retained.reason＝missing-from-source）。
// 管理者の一覧には出すが、利用者向けの欄（最近追加・公演の選択・質問AI）には「公式で発表」として出さない
export function isVanishedFromSource(item) {
  return item?.retained?.reason === "missing-from-source";
}

// 絞り込み。reviews を省くと「人の確認前（auto・pending・inferred）と確認済み（verified）・保留」を返す（図鑑に登録済みは返さない）
// 【v438】公式サイトで見当たらなくなった項目は、includeVanished: true のときだけ返す
export function getAutoFeedItems({ kind = null, memberId = null, songId = null, reviews = [REVIEW.AUTO, REVIEW.PENDING, REVIEW.INFERRED, REVIEW.VERIFIED, REVIEW.ON_HOLD], includeVanished = false } = {}, current = snapshot) {
  if (!usable(current)) return [];
  return current.items.filter((item) => (!kind || item.kind === kind) && (!memberId || item.memberIds.includes(memberId)) && (!songId || item.songIds.includes(songId)) && reviews.includes(item.review) && (includeVanished || !isVanishedFromSource(item)));
}

// 「アプリに最近追加された情報」の自動の欄：最近初めて見つけた作品・曲・ライブ・MV（人の判断が要るお知らせ・点検は出さない）
export const RECENT_AUTO_KINDS = Object.freeze(["release", "song", "live", "mv"]);
export function getRecentAutoItems({ now = new Date(), days = 30, limit = 6 } = {}, current = snapshot) {
  const since = now.getTime() - days * 24 * 60 * 60 * 1000;
  return getAutoFeedItems({ reviews: [REVIEW.AUTO, REVIEW.VERIFIED] }, current)
    // 【v438】判断まで残している項目（retained：公式の一覧から外れた・見当たらなくなった）は「最近見つけた」に入れない
    // 【v438】個人の活動に登録済みのソロ公演・開催日を過ぎた公演（記録の確認待ち）は「最近見つけた新しい情報」に入れない
    .filter((item) => RECENT_AUTO_KINDS.includes(item.kind) && Date.parse(item.firstSeenAt ?? "") >= since && !isAutoFeedKeyHidden(item.key) && !item.retained)
    .filter((item) => item.kind !== "live" || (item.state !== ITEM_STATE.PAST_UNCONFIRMED && !matchesSoloRecord(item.title, item.dates ?? [item.date])))
    .sort((a, b) => String(b.firstSeenAt).localeCompare(String(a.firstSeenAt)) || String(b.date ?? "").localeCompare(String(a.date ?? "")))
    .slice(0, limit);
}

// 情報源ごとの「最後に確かめた日」（日本時間の日付）と、止まっているか
export function getSourceFreshness({ now = new Date() } = {}, current = snapshot) {
  if (!usable(current) || !current.sources) return [];
  return Object.entries(current.sources).map(([name, source]) => {
    const last = Date.parse(source?.lastSuccessAt ?? "");
    const days = Number.isFinite(last) ? Math.floor((now.getTime() - last) / (24 * 60 * 60 * 1000)) : null;
    return { name, label: source.label, lastSuccessOn: Number.isFinite(last) ? japanDate(new Date(last)) : null, days, stale: days === null || days >= 3 };
  });
}

// ---------------- 推しフォトスタジオの「公演を選ぶ」 ----------------
// 戻り値の1件：{ liveId, title, dates, date, venues, venue, review: "verified"|"auto", state, source:{label,url}, label }
//   - verified：ライブ履歴（liveHistory.js。人が公式で確かめた）。liveId はライブ履歴の id
//   - auto：公式 SCHEDULE から自動で見つけた、ライブ履歴にまだ無い公演。liveId は "auto-" ＋自動の印（日がたっても変わらない）
//   新しい順。中止の公演は出さない（延期は出す。札で分かるように state を見る）
export function listLiveChoices({ now = new Date(), liveEvents = LIVE_EVENTS, calendarSnapshot = getCalendarSnapshot(), feedSnapshot = snapshot, limit = 80 } = {}) {
  const today = japanDate(now);
  const verified = liveEvents.map((event) => {
    const venues = (event.venues ?? []).map((venue) => venue?.venue ?? venue?.name).filter((name) => typeof name === "string" && name.trim());
    const dates = [...new Set([event.startDate, ...(event.venues ?? []).map((venue) => venue?.date), event.endDate].filter((date) => typeof date === "string"))].sort();
    return {
      liveId: event.id,
      title: event.title,
      dates,
      date: dates[0] ?? null,
      venues: [...new Set(venues)],
      venue: venues.length === 1 ? venues[0] : null,
      review: REVIEW.VERIFIED,
      state: event.status === LIVE_STATUS.HELD ? "held" : event.status === LIVE_STATUS.ANNOUNCED ? ITEM_STATE.UPCOMING : event.status ?? null,
      source: { label: "アプリのライブ履歴", url: null },
      label: event.title,
    };
  });
  // 自動取得：索引があればそれを、無ければカレンダーのデータから同じ決まりで作る（手元・索引がまだ無い日でも選べるように）
  let autoLives;
  if (usable(feedSnapshot)) {
    // 【v438】公式の予定表から消えた公演（確認待ちには残る）は選べるようにしない
    autoLives = feedSnapshot.items.filter((item) => item.kind === "live" && item.review !== REVIEW.REGISTERED && !isAutoFeedKeyHidden(item.key) && !isVanishedFromSource(item) && !matchesSoloRecord(item.title, item.dates ?? [item.date])).map((item) => ({ key: item.key, title: item.title, dates: item.dates ?? [item.date], venues: item.detail?.venues ?? [], state: item.state, url: item.source?.url ?? null }));
  } else if (calendarSnapshot?.state === CALENDAR_STATE.READY || calendarSnapshot?.state === CALENDAR_STATE.STALE) {
    autoLives = buildAutoLiveGroups({ events: calendarSnapshot.events ?? [], liveEvents, today })
      .map((group) => ({ key: autoLiveKey(group.key), title: group.title, dates: group.dates, venues: group.venues, state: liveStateOf({ notice: group.notice, lastDate: group.dates[group.dates.length - 1] }, today), url: group.url }))
      .filter((live) => !isAutoFeedKeyHidden(live.key) && !matchesSoloRecord(live.title, live.dates));
  } else autoLives = [];
  const auto = autoLives
    .filter((live) => live.state !== ITEM_STATE.CANCELLED)
    .map((live) => ({
      liveId: `auto-${live.key.replace(/^live:/, "")}`,
      title: live.title,
      dates: live.dates,
      date: live.dates[0] ?? null,
      venues: live.venues,
      venue: live.venues.length === 1 ? live.venues[0] : null,
      review: REVIEW.AUTO,
      state: live.state,
      source: { label: "＝LOVE 公式サイト SCHEDULE（自動取得）", url: live.url },
      label: `${live.title}（公式の予定から）`,
    }));
  return [...verified, ...auto].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""))).slice(0, limit);
}
