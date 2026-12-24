// 「自動更新の状況・確認待ちの一覧」（管理者向け。2026-12-05 v438 新設・自動更新の担当）。
//
// 【何のためか】
// 毎日の自動更新（GitHub Actions）が「最後にいつ成功したか」「どの情報源が止まっているか」「確認待ちが何件残っているか」を、
// 管理者（本人）が iPhone のアプリの中で、GitHub を開かずに確かめられるようにする。
// - 置き場所：バックアップ管理（管理者用）の画面の中の、閉じた欄（#admin-auto-update-section）。一般の利用者には出ない
// - 読むのは公開中の data/auto-feed.json だけ（js/autoFeedData.js が読んだもの）。Firebase・公式サイト・YouTube へは行かない
// - 確認待ちの判断は、今までどおり GitHub の data/review/decisions.json に書く。この画面は「判断の1行」をコピーできるだけ（書き込みはしない）
// - v437 の索引（queue・health の無い形）でも、判断（decision）と情報源の状況（sources）から同じ表示を作る
// - 【v463 queue11】確認待ちを「主要（ライブ・新曲・出演など）／その他／グッズ」に分け、主要を先に開いて並べ、グッズは畳んだ欄に入れる。
//   グッズも消さない・数をごまかさない（全体の6つの状態の数も今まで通り出す）。分け方は js/reviewCategory.js
import { AUTO_FEED_KINDS, QUEUE_LABELS, QUEUE_STATE, SOURCE_ALERT_DAYS, SOURCE_ALERT_FAILURES, deriveQueueState, issueTitleOf, japanDate, stateLabelOf } from "./autoFeedCore.js";
import { AUTO_FEED_STATE, getAutoFeedSnapshot, loadAutoFeedData } from "./autoFeedData.js";
// 【v463 queue11】確認待ちの分け方（主要／その他／グッズ）。Issue と同じ1つの決まり。今の索引の項目（種類・話題）から計算する
import { REVIEW_CATEGORY_LABELS, REVIEW_CATEGORY_ORDER, REVIEW_CATEGORY_SHORT, countByReviewCategory, splitByReviewCategory } from "./reviewCategory.js";

export const AUTO_STATUS_TITLE = "自動更新の状況・確認待ち";
export const DECISIONS_FILE_URL = "https://github.com/togashi-sota/equal-love-intro-quiz/blob/master/data/review/decisions.json";
// 自動更新が止まっているとみなす時間（毎日1回。GitHub の定期実行は数時間遅れることがあるので、2日あいたら）
export const AUTO_RUN_STALE_HOURS = 48;
// 一覧で並べる順（人がすることの多い順）
const QUEUE_ORDER = [QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.UNREVIEWED, QUEUE_STATE.ON_HOLD, QUEUE_STATE.VERIFIED, QUEUE_STATE.REGISTERED];
// 【v463 queue11】判断の要る状態（分け方ごとに並べる）。確認済み・登録済みは今まで通り下の閉じた欄（主要を先に並べる）
const ACTIVE_STATES = [QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.UNREVIEWED, QUEUE_STATE.ON_HOLD];
const DONE_STATES = [QUEUE_STATE.VERIFIED, QUEUE_STATE.REGISTERED];
// コピーする判断の行で選べる state（未確認は「行を書かない」ことなので入れない）
export const DECISION_CHOICES = Object.freeze([QUEUE_STATE.REGISTERED, QUEUE_STATE.VERIFIED, QUEUE_STATE.ON_HOLD, QUEUE_STATE.REJECTED, QUEUE_STATE.NEEDS_FIX]);
const HOUR_MS = 60 * 60 * 1000;
// 自動で片づいた理由（scripts/candidates/reviewQueueCore.mjs の resolved.how）
const RESOLVED_TEXT = { "registered-auto": "図鑑に登録された", fixed: "図鑑が直った", gone: "自動の一覧から消えた", decided: "判断が書かれた", expired: "判断の無いまま365日たった" };

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// 「12月5日 14:09」（日本時間）
export function formatJapanTime(iso) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "まだ無い";
  const japan = new Date(time + 9 * HOUR_MS).toISOString();
  return `${Number(japan.slice(5, 7))}月${Number(japan.slice(8, 10))}日 ${japan.slice(11, 16)}`;
}

function hoursAgoText(iso, now) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "";
  const hours = Math.max(0, Math.floor((now.getTime() - time) / HOUR_MS));
  return hours < 1 ? "1時間以内" : hours < 48 ? `${hours}時間前` : `${Math.floor(hours / 24)}日前`;
}

// 読み込んだ索引（getAutoFeedSnapshot の形）から、表示に使う要約を作る（DOM を使わない。テストしやすいように）
export function summarizeAutoUpdateStatus(snapshot, { now = new Date() } = {}) {
  const usable = snapshot?.state === AUTO_FEED_STATE.READY || snapshot?.state === AUTO_FEED_STATE.STALE;
  if (!usable) {
    return { available: false, state: snapshot?.state ?? AUTO_FEED_STATE.IDLE, error: snapshot?.error ?? null, generatedAt: null, sources: [], alerts: [], counts: {}, groups: {}, resolved: [] };
  }
  const sources = Object.entries(snapshot.sources ?? {}).map(([name, source]) => {
    const last = Date.parse(source?.lastSuccessAt ?? "");
    const days = Number.isFinite(last) ? Math.floor((now.getTime() - last) / (24 * HOUR_MS)) : null;
    const failures = Number(source?.consecutiveFailures) || 0;
    const limit = SOURCE_ALERT_DAYS[name] ?? 3;
    return {
      name,
      label: String(source?.label ?? name),
      ok: source?.ok === true,
      lastSuccessAt: source?.lastSuccessAt ?? null,
      failures,
      error: source?.error ? String(source.error).slice(0, 200) : null,
      stopped: days === null || days >= limit || failures >= SOURCE_ALERT_FAILURES,
    };
  });
  // 知らせ：毎日の手順が書いたもの（v438）＋この画面で分かること（索引が古い・情報源が止まっている）。同じ文は重ねない
  const alerts = [...(snapshot.health?.alerts ?? [])];
  const generated = Date.parse(snapshot.generatedAt ?? "");
  if (Number.isFinite(generated) && now.getTime() - generated >= AUTO_RUN_STALE_HOURS * HOUR_MS) {
    alerts.push(`自動更新が ${Math.floor((now.getTime() - generated) / HOUR_MS)} 時間止まっています（GitHub の［Actions］で確かめてください）`);
  }
  if (!snapshot.health) {
    sources.filter((source) => source.stopped).forEach((source) => alerts.push(`${source.label}：${source.failures ? `${source.failures}回続けて失敗` : "最後の成功から日が経っている"}${source.error ? `（${source.error}）` : ""}`));
  }
  const groups = Object.fromEntries(QUEUE_ORDER.map((state) => [state, []]));
  (snapshot.items ?? []).forEach((item) => groups[deriveQueueState(item)]?.push(item));
  QUEUE_ORDER.forEach((state) => groups[state].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || String(a.key).localeCompare(String(b.key))));
  const counts = Object.fromEntries(QUEUE_ORDER.map((state) => [state, groups[state].length]));
  counts[QUEUE_STATE.REJECTED] = snapshot.rejectedKeys?.length ?? 0;
  // 【v463 queue11】判断待ち（未確認・訂正が必要）の、分け方ごとの数（主要・その他・グッズ。合計は counts の2つの和と同じ）
  const pendingByCategory = countByReviewCategory([...groups[QUEUE_STATE.NEEDS_FIX], ...groups[QUEUE_STATE.UNREVIEWED]]);
  return {
    available: true,
    state: snapshot.state,
    error: null,
    generatedAt: snapshot.generatedAt,
    trigger: snapshot.run?.trigger ?? null,
    sources,
    alerts: [...new Set(alerts)],
    counts,
    pendingByCategory,
    groups,
    resolved: snapshot.resolved ?? [],
  };
}

// 【v463 queue11】札（欄を閉じているときに見える短い数）：主要を先に、全体の数も出す
export function badgeTextOf(summary) {
  if (!summary?.available) return "未取得";
  if (summary.alerts?.length) return `注意 ${summary.alerts.length}`;
  const total = (summary.counts?.unreviewed ?? 0) + (summary.counts?.["needs-fix"] ?? 0);
  return `未確認 主要 ${summary.pendingByCategory?.main ?? total}件／全 ${total}件`;
}

// コピーする判断の1行（data/review/decisions.json の decisions に足す形）
export function decisionLineFor(key, state, now = new Date()) {
  return `{ "key": ${JSON.stringify(key)}, "state": ${JSON.stringify(state)}, "decidedOn": "${japanDate(now)}" },`;
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      // 許可の確認などで返事が来ない端末でも、1秒で「コピーできなかった（文字で見せる）」に切り替える
      return await Promise.race([navigator.clipboard.writeText(text).then(() => true), new Promise((resolve) => setTimeout(() => resolve(false), 1000))]);
    }
  } catch (error) {
    // コピーできない端末・設定（下で文字を見せる）
  }
  return false;
}

const KIND_SHORT = { release: "作品", song: "曲", live: "ライブ", mv: "MV", news: "お知らせ", check: "点検" };

function buildItemRow(item, { getChoice, onCopied, now }) {
  const row = el("li", "auto-status-item");
  row.dataset.feedKey = item.key;
  const date = item.dates?.length > 1 ? `${item.dates[0]}〜${item.dates[item.dates.length - 1]}` : item.date ?? "日付なし";
  row.append(el("p", "auto-status-item-meta", `${KIND_SHORT[item.kind] ?? AUTO_FEED_KINDS[item.kind] ?? item.kind}・${stateLabelOf(item) || "—"}・${date}`));
  // アプリの中では題をそのまま出す（MV の題も、索引の期限〈YouTube の30日〉の間だけアプリが持つ。Issue・記録には書かない）
  row.append(el("p", "auto-status-item-title", item.title || issueTitleOf(item)));
  const notes = [];
  if (item.changedAt) notes.push(`公式の内容が変わった（${formatJapanTime(item.changedAt)} に気づいた）`);
  if (item.retained?.reason === "aged-out") notes.push("公式の一覧からは外れた（古くなった）。判断まで残す");
  if (item.retained?.reason === "missing-from-source") notes.push("公式サイトで見当たらなくなった（判断まで残す）");
  if (item.detail?.suggestedFile) notes.push(`入れる先の目安：${item.detail.suggestedFile}`);
  if (notes.length) row.append(el("p", "auto-status-item-note", notes.join("／")));
  const actions = el("div", "auto-status-item-actions");
  const keyText = el("code", "auto-status-item-key", item.key);
  const copy = el("button", "auto-status-copy", "判断の行をコピー");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    const line = decisionLineFor(item.key, getChoice(), now());
    const ok = await copyText(line);
    onCopied?.(line, ok, row);
  });
  actions.append(keyText, copy);
  if (item.source?.url && /^https:\/\//.test(item.source.url)) {
    const open = el("a", "auto-status-source", "出典 ›");
    open.href = item.source.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    actions.append(open);
  }
  row.append(actions);
  return row;
}

// 1つの状態の欄（<details>）。中を種類（ライブ・点検・お知らせ（グッズ）など）でまとめる
function buildStateGroup(state, items, rowOptions, { category = null, open = false } = {}) {
  const section = el("details", "auto-status-group");
  section.dataset.queue = state;
  if (category) section.dataset.category = category;
  section.open = open;
  section.append(el("summary", "auto-status-group-summary", `${QUEUE_LABELS[state]}（${items.length}件）`));
  const byGroup = new Map();
  items.forEach((item) => {
    const label = item.kind === "news" ? `お知らせ（${item.detail?.topicLabels?.[0] ?? "その他"}）` : AUTO_FEED_KINDS[item.kind] ?? item.kind;
    if (!byGroup.has(label)) byGroup.set(label, []);
    byGroup.get(label).push(item);
  });
  for (const [label, entries] of byGroup) {
    section.append(el("p", "auto-status-subgroup", `${label}（${entries.length}件）`));
    const list = el("ol", "auto-status-items");
    entries.forEach((item) => list.append(buildItemRow(item, rowOptions)));
    section.append(list);
  }
  return section;
}

// 【v463 queue11】1つの分け方（主要・その他・グッズ）の欄。主要・その他は見出しつきで開いて並べ、グッズは閉じた欄（押すと開く）
function buildCategoryBlock(category, itemsByState, rowOptions) {
  const pending = (itemsByState[QUEUE_STATE.NEEDS_FIX]?.length ?? 0) + (itemsByState[QUEUE_STATE.UNREVIEWED]?.length ?? 0);
  const onHold = itemsByState[QUEUE_STATE.ON_HOLD]?.length ?? 0;
  const countText = `判断待ち ${pending}件${onHold ? `・保留 ${onHold}件` : ""}`;
  const folded = category === "goods";
  const block = el(folded ? "details" : "section", `auto-status-category${folded ? " is-folded" : ""}`);
  block.dataset.category = category;
  if (folded) {
    const head = el("summary", "auto-status-category-summary");
    head.append(el("span", "auto-status-category-name", REVIEW_CATEGORY_LABELS[category]), el("span", "auto-status-category-count", `${countText}（畳んでいます）`));
    block.append(head);
  } else {
    const head = el("p", "auto-status-category-title");
    head.append(el("span", "auto-status-category-name", REVIEW_CATEGORY_LABELS[category]), el("span", "auto-status-category-count", countText));
    block.append(head);
  }
  if (!pending && !onHold) block.append(el("p", "auto-status-category-empty", `${REVIEW_CATEGORY_SHORT[category]}の確認待ちはありません`));
  ACTIVE_STATES.forEach((state) => {
    const items = itemsByState[state] ?? [];
    if (items.length) block.append(buildStateGroup(state, items, rowOptions, { category, open: state !== QUEUE_STATE.ON_HOLD }));
  });
  return block;
}

// 欄の中身を作る。summary は summarizeAutoUpdateStatus の結果
export function buildAutoUpdateStatusContent(summary, { now = () => new Date() } = {}) {
  const box = el("div", "auto-status-body");
  if (!summary.available) {
    const reason = summary.state === AUTO_FEED_STATE.MISSING ? "公開中のサイトに自動取得の索引がまだありません" : summary.state === AUTO_FEED_STATE.LOADING || summary.state === AUTO_FEED_STATE.IDLE ? "読み込み中です" : `索引を読めませんでした${summary.error ? `（${summary.error}）` : ""}`;
    box.append(el("p", "auto-status-empty", reason));
    return box;
  }
  const current = now();
  // 1. 最後の自動更新
  const last = el("p", "auto-status-last");
  last.append(el("strong", null, "最後の自動更新："), `${formatJapanTime(summary.generatedAt)}（${hoursAgoText(summary.generatedAt, current)}）`);
  box.append(last);
  // 2. 知らせ（止まっている情報源など）。無ければ「問題なし」
  if (summary.alerts.length) {
    const list = el("ul", "auto-status-alerts");
    summary.alerts.forEach((alert) => list.append(el("li", null, alert)));
    box.append(list);
  } else box.append(el("p", "auto-status-ok", "止まっている情報源はありません"));
  // 3. 情報源ごと
  const table = el("ul", "auto-status-sources");
  summary.sources.forEach((source) => {
    const row = el("li", `auto-status-source-row${source.stopped ? " is-stopped" : ""}`);
    row.dataset.source = source.name;
    row.append(el("span", "auto-status-source-label", source.label), el("span", "auto-status-source-state", source.ok ? `取得できた・${formatJapanTime(source.lastSuccessAt)}` : `失敗${source.failures ? `（${source.failures}回続けて）` : ""}・最後の成功 ${formatJapanTime(source.lastSuccessAt)}`));
    table.append(row);
  });
  box.append(table);
  // 4. 確認待ちの数：【v463 queue11】判断待ちを分け方ごとに（主要が先）、その下に全体の6つの状態の数（今まで通り）
  const pendingByCategory = summary.pendingByCategory ?? { main: 0, other: 0, goods: 0 };
  const split = el("p", "auto-status-split");
  split.append(el("strong", null, "判断待ち："), REVIEW_CATEGORY_ORDER.map((category) => `${REVIEW_CATEGORY_SHORT[category]} ${pendingByCategory[category] ?? 0}件`).join("・"));
  box.append(split);
  const counts = el("p", "auto-status-counts");
  counts.textContent = `全体：${[QUEUE_STATE.UNREVIEWED, QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.ON_HOLD, QUEUE_STATE.VERIFIED, QUEUE_STATE.REGISTERED, QUEUE_STATE.REJECTED].map((state) => `${QUEUE_LABELS[state]} ${summary.counts[state] ?? 0}`).join("・")}`;
  box.append(counts);
  // 5. 一覧（人がすることのあるものだけ開いて並べる。確認済み・登録済みは閉じた欄）
  const choiceRow = el("label", "auto-status-choice");
  choiceRow.append("コピーする判断：");
  const select = el("select", "auto-status-choice-select");
  DECISION_CHOICES.forEach((state) => {
    const option = el("option", null, `${QUEUE_LABELS[state]}（${state}）`);
    option.value = state;
    select.append(option);
  });
  choiceRow.append(select);
  box.append(choiceRow);
  const copied = el("p", "auto-status-copied");
  copied.setAttribute("aria-live", "polite");
  copied.hidden = true;
  const onCopied = (line, ok) => {
    copied.hidden = false;
    copied.textContent = ok ? `コピーしました：${line}` : `コピーできませんでした。次の1行を選んでコピーしてください：${line}`;
  };
  const rowOptions = { getChoice: () => select.value, onCopied, now };
  // 5-1.【v463 queue11】判断の要るもの（訂正が必要・未確認・保留）を、主要 → その他 → グッズ の順に。
  //   主要はいつも出す（0件なら「ありません」）。その他・グッズはあるときだけ。グッズは閉じた欄
  const activeSplit = Object.fromEntries(ACTIVE_STATES.map((state) => [state, splitByReviewCategory(summary.groups[state] ?? [])]));
  REVIEW_CATEGORY_ORDER.forEach((category) => {
    const itemsByState = Object.fromEntries(ACTIVE_STATES.map((state) => [state, activeSplit[state][category]]));
    const hasItems = ACTIVE_STATES.some((state) => itemsByState[state].length);
    if (category === "main" || hasItems) box.append(buildCategoryBlock(category, itemsByState, rowOptions));
  });
  // 5-2. 確認済み・登録済み：今まで通り閉じた欄（中は主要を先に）
  DONE_STATES.forEach((state) => {
    const items = summary.groups[state] ?? [];
    if (!items.length) return;
    const parts = splitByReviewCategory(items);
    box.append(buildStateGroup(state, [...parts.main, ...parts.other, ...parts.goods], rowOptions));
  });
  // 【v438】自動で片づいたもの（図鑑に登録された・図鑑が直った など。毎日の手順が書いたときだけ）
  if (summary.resolved?.length) {
    const resolved = el("details", "auto-status-group");
    resolved.dataset.queue = "resolved";
    resolved.append(el("summary", "auto-status-group-summary", `自動で片づいたもの（最近30日・${summary.resolved.length}件）`));
    const list = el("ol", "auto-status-items");
    summary.resolved.slice(0, 60).forEach((entry) => {
      const row = el("li", "auto-status-item");
      row.append(el("code", "auto-status-item-key", entry.key), ` ${RESOLVED_TEXT[entry.how] ?? entry.how}（${formatJapanTime(entry.at)}）`);
      list.append(row);
    });
    resolved.append(list);
    box.append(resolved);
  }
  box.append(copied);
  const help = el("p", "auto-status-help", "判断は GitHub の data/review/decisions.json の decisions に1行ずつ足します（コピーした行をそのまま貼れます）。確かめ直したら decidedOn を今日の日付に書き換えます。");
  const link = el("a", "auto-status-decisions-link", "GitHub で判断のファイルを開く ›");
  link.href = DECISIONS_FILE_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  box.append(help, link);
  return box;
}

// container：<details id="admin-auto-update-section">。openButton：管理画面への入口（押されたら作り直す）
export function initAutoUpdateStatusPanel({ container, openButton = null, feed = { getSnapshot: getAutoFeedSnapshot, load: loadAutoFeedData }, now = () => new Date() } = {}) {
  if (!container) return null;
  const summaryLine = el("summary", "auto-status-summary");
  const heading = el("span", "auto-status-heading", AUTO_STATUS_TITLE);
  const badge = el("span", "auto-status-badge");
  summaryLine.append(heading, badge);
  const body = el("div", "auto-status-container");
  container.replaceChildren(summaryLine, body);
  const render = () => {
    const summary = summarizeAutoUpdateStatus(feed.getSnapshot(), { now: now() });
    badge.textContent = badgeTextOf(summary);
    badge.classList.toggle("is-alert", summary.available && summary.alerts.length > 0);
    body.replaceChildren(buildAutoUpdateStatusContent(summary, { now }));
    return summary;
  };
  const refresh = () => {
    render();
    const state = feed.getSnapshot().state;
    if (state === AUTO_FEED_STATE.IDLE || state === AUTO_FEED_STATE.ERROR) Promise.resolve(feed.load({ force: state === AUTO_FEED_STATE.ERROR })).then(render, () => {});
  };
  openButton?.addEventListener("click", refresh);
  container.addEventListener("toggle", () => {
    if (container.open) refresh();
  });
  render();
  return { render, refresh };
}
