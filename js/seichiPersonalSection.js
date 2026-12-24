// 聖地巡礼モードの「マイ巡礼」の中の、自分だけの記録の表示と、入口の部品（2026-12-05 v438 新設）。js/seichiScreen.js が使う。
//
// ・buildMemoryEntryCard：「思い出を残す」の入口（写真だけ残す／参考写真と比べる／自分だけの聖地を登録）。
//   聖地巡礼のホームの構成は別の担当が作り直しているので、ホームのどこに置くかは取りまとめのときに決める（この部品を1つ置くだけ）。
//   variant："card"（画面の案と同じ。3つの行が入った1つの箱）／"tile"（1つのボタン。押すと3つの入口の画面）
// ・buildPersonalSection：マイ巡礼の「思い出の記録」（入口・今日の写真・自分だけの記録の一覧〈種類で切り替え〉）
// ・drawDayTimeline：マイ巡礼の「巡礼のふり返り → 日付・写真」。公開の聖地の訪問・写真と、自分だけの記録を、日ごとにまとめる
//   （［すべて］［公開の聖地］［自分だけの記録］で切り替え）。公開の聖地の「行った場所 N / 全体」の数には、自分だけの記録を足さない。
//
// 写真の仕組み（IndexedDB）は、写真を保存したことがある端末でだけ読む（js/seichiPhotoEntry.js の listRecentPhotos）。
// データの文字は textContent で入れる（innerHTML にデータを入れない）。
import { keepScrollAnchor } from "./scrollKeep.js";
import { iconSvg } from "./seichiArt.js";
import { memoryDisplayName, memoryDay, MEMORY_KIND_LABELS as KIND_LABELS } from "./seichiPersonalStore.js";
import { todayInJapan } from "./seichiStore.js";
import { moreLabel } from "./moreLabel.js"; // 【v440 R-16】［もっと見る］の文をそろえる

const LIST_PAGE = 5;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === false) return;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else if (key === "hidden") element.hidden = true;
    else if (value === true) element.setAttribute(key, "");
    else element.setAttribute(key, String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return element;
}

function put(parent, ...children) {
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child);
  });
}

// 12月5日（金）
export function dayLabel(date) {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}月${d}日（${weekday}）`;
}

// ======================================================================
// 入口の部品（ホーム・マイ巡礼）
// ======================================================================
// feature：js/seichiPhotoHooks.js の getSeichiPhotoFeature()（openMemory が無ければ「準備中」で押せない）
export function buildMemoryEntryCard({ feature, playClickSound = () => {}, variant = "card", idPrefix = "seichi-memory-entry", compact = false } = {}) {
  const ready = typeof feature?.openMemory === "function";
  const open = (mode, args = {}) => {
    if (!ready) return;
    playClickSound();
    feature.openMemory(mode, args);
  };
  if (variant === "tile") {
    return h(
      "button",
      { class: "seichi-memory-entry-tile", type: "button", id: `${idPrefix}-tile`, disabled: !ready, onclick: () => open("memory-start") },
      h("span", { class: "seichi-memory-entry-icon" }, iconSvg("camera", "seichi-button-icon")),
      h("span", { class: "seichi-pick-text" }, h("b", { text: "思い出を残す" }), h("small", { text: ready ? "アプリに載っていない場所でも大丈夫" : "準備中" })),
      iconSvg("chevron", "seichi-chevron-icon"),
    );
  }
  // 写真だけ残す：押すとすぐ端末の「写真を撮る／選ぶ」（画面を1つ減らす）。選んだらそのまま保存して結果へ
  const photoInput = h("input", { type: "file", accept: "image/*", multiple: true, class: "seichi-file-input", id: `${idPrefix}-photo-input`, disabled: !ready, "aria-label": "写真だけ残す（撮る・選ぶ）" });
  photoInput.addEventListener("change", () => {
    const files = [...(photoInput.files ?? [])];
    photoInput.value = "";
    if (files.length > 0) open("memory-photo", { files });
  });
  // compact（マイ巡礼の中で3つを横に並べる）は、折り返す所を決めておく（「比べ／る」のように言葉の途中で折れないように。​ は見えない区切り）
  const row = (id, icon, title, sub, extra = {}) => {
    const shown = compact ? extra.compactTitle ?? title : title;
    const inner = [h("span", { class: "seichi-memory-entry-icon" }, iconSvg(icon, "seichi-button-icon")), h("span", { class: "seichi-pick-text" }, h("b", { text: shown }), compact ? null : h("small", { text: sub }))];
    if (extra.input) return h("label", { class: `seichi-memory-entry-row${ready ? "" : " is-disabled"}`, id: `${idPrefix}-${id}` }, ...inner, extra.input);
    return h("button", { class: "seichi-memory-entry-row", type: "button", id: `${idPrefix}-${id}`, disabled: !ready, onclick: extra.onclick }, ...inner);
  };
  return h(
    "section",
    { class: `seichi-memory-entry${compact ? " is-compact" : ""}`, id: idPrefix, "aria-labelledby": `${idPrefix}-title` },
    h("p", { class: "seichi-memory-entry-title", id: `${idPrefix}-title`, text: "思い出を残す" }),
    compact ? null : h("p", { class: "seichi-memory-entry-sub", text: ready ? "アプリに載っていない場所でも大丈夫" : "写真の機能を準備しています" }),
    h(
      "div",
      { class: "seichi-memory-entry-rows" },
      row("photo", "camera", "写真だけ残す", "撮った写真をそのままマイ巡礼へ", { input: photoInput }),
      row("compare", "compare", "参考写真と比べる", "好きな2枚を左右に並べて比較", { onclick: () => open("compare", {}), compactTitle: "参考写真と​比べる" }),
      row("place", "pinPlus", "自分だけの聖地を登録", "未登録の場所を自分の記録に追加", { onclick: () => open("memory-new", {}), compactTitle: "自分だけの聖地​を登録" }),
    ),
  );
}

// ======================================================================
// 日ごとのまとめ（計算だけ。テストしやすいように画面と分ける）
// ======================================================================
// visits：store.allVisits()、entriesById：ui.index.byId（公開の聖地）、memories：personalStore.list()、photos：listRecentPhotos の結果
// 戻り値：[{ date, items: [{ key, type: "spot" | "memory", spotId?, memoryId?, name, kind?, memo, visited, linkedSpotId?, photos: [] }] }]（新しい日から）
// 自分だけの記録の日：訪問日 → 無ければ写真の撮影日のいちばん古い日（写真の撮影日時・本人が直した日のときだけ）→ 無ければ登録した日
// 【v463 seichi11】heldById：一覧から外した場所（ui.index.heldById）。その場所の行った記録も、名前つきで日ごとのまとめに出す（記録を見えなくしない）
export function buildDayRecords({ visits = [], entriesById = new Map(), memories = [], photos = [], heldById = new Map() } = {}) {
  const days = new Map();
  const itemOf = (date, key, make) => {
    if (!days.has(date)) days.set(date, new Map());
    const day = days.get(date);
    if (!day.has(key)) day.set(key, make());
    return day.get(key);
  };
  const spotName = (spotId) => entriesById.get(spotId)?.spot?.name ?? heldById?.get?.(spotId)?.name ?? "このアプリの版に無い場所";
  visits.forEach((visit) => {
    if (!(entriesById.has(visit.spotId) || heldById?.has?.(visit.spotId)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(visit.date))) return;
    const item = itemOf(visit.date, `spot:${visit.spotId}`, () => ({ key: `spot:${visit.spotId}`, type: "spot", spotId: visit.spotId, name: spotName(visit.spotId), memo: "", visited: true, photos: [] }));
    item.visited = true;
    if (visit.memo && !item.memo) item.memo = visit.memo;
  });
  const memoryIds = new Set(memories.map((memory) => memory.memoryId));
  const photosByMemory = new Map();
  photos.forEach((photo) => {
    if (photo.memoryId) {
      if (!photosByMemory.has(photo.memoryId)) photosByMemory.set(photo.memoryId, []);
      photosByMemory.get(photo.memoryId).push(photo);
      if (memoryIds.has(photo.memoryId)) return;
    }
    if (!photo.spotId) return; // 記録の無い自分だけの写真は、下の「名前未設定」で拾う
    const item = itemOf(photo.date, `spot:${photo.spotId}`, () => ({ key: `spot:${photo.spotId}`, type: "spot", spotId: photo.spotId, name: spotName(photo.spotId), memo: "", visited: false, photos: [] }));
    item.photos.push(photo);
  });
  memories.forEach((memory) => {
    const own = photosByMemory.get(memory.memoryId) ?? [];
    const known = own.filter((photo) => photo.dateFrom === "photo" || photo.dateFrom === "user").map((photo) => photo.date).sort();
    const date = memory.visitDate ?? known[0] ?? memoryDay(memory);
    const item = itemOf(date, `memory:${memory.memoryId}`, () => ({ key: `memory:${memory.memoryId}`, type: "memory", memoryId: memory.memoryId, kind: memory.kind, name: memoryDisplayName(memory), memo: memory.memo, favorite: memory.favorite, linkedSpotId: memory.linkedSpotId, visited: false, photos: [] }));
    item.photos.push(...own);
  });
  // 記録（名前など）が見つからない自分だけの写真（バックアップの途中で止まった など）：消さずに、名前未設定の思い出として出す
  photosByMemory.forEach((own, memoryId) => {
    if (memoryIds.has(memoryId) || own.some((photo) => photo.spotId)) return;
    const date = own.map((photo) => photo.date).sort()[0];
    itemOf(date, `memory:${memoryId}`, () => ({ key: `memory:${memoryId}`, type: "memory", memoryId, kind: "photo", name: memoryDisplayName(null), memo: "", visited: false, photos: own }));
  });
  return [...days.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items: [...items.values()].sort((a, b) => (a.type === b.type ? 0 : a.type === "spot" ? -1 : 1)) }));
}

// 【v442】年ごと・月ごとのまとめ（本人の依頼 6章「聖地巡礼の思い出：月別・年別に振り返る」）。days は buildDayRecords の結果（絞り込んだあと）。
//   places：行った・写真を残した公開の聖地の数（同じ場所に何回行っても1）／memories：自分だけの記録の数／photos：写真の枚数／months：記録のある月（新しい順）
export function summarizeDayRecords(days) {
  const years = new Map();
  const months = new Map();
  const bucket = (map, key) => {
    if (!map.has(key)) map.set(key, { key, places: new Set(), memories: new Set(), photos: 0, days: 0 });
    return map.get(key);
  };
  (days ?? []).forEach((day) => {
    const date = String(day.date ?? "");
    if (!/^\d{4}-\d{2}/.test(date)) return;
    [bucket(years, date.slice(0, 4)), bucket(months, date.slice(0, 7))].forEach((item) => {
      item.days += 1;
      day.items.forEach((entry) => {
        if (entry.type === "spot") item.places.add(entry.spotId);
        else item.memories.add(entry.memoryId);
        item.photos += entry.photos?.length ?? 0;
      });
    });
  });
  const shape = (item) => ({ key: item.key, places: item.places.size, memories: item.memories.size, photos: item.photos, days: item.days });
  return {
    years: [...years.values()].sort((a, b) => b.key.localeCompare(a.key)).map((item) => ({ ...shape(item), months: [...months.keys()].filter((key) => key.startsWith(item.key)).sort().reverse() })),
    months: new Map([...months.entries()].map(([key, item]) => [key, shape(item)])),
  };
}
// 「3か所・自分だけの記録 1件・写真 5枚」（0 のものは書かない）
export function summaryCountText(item) {
  const parts = [];
  if (item.places) parts.push(`${item.places}か所`);
  if (item.memories) parts.push(`自分だけの記録 ${item.memories}件`);
  if (item.photos) parts.push(`写真 ${item.photos}枚`);
  return parts.join("・");
}

// ======================================================================
// ふり返り → 日付・写真（公開の聖地と自分だけの記録を、日ごとに）
// ======================================================================
// deps：{ index, store, personalStore, feature, openSpot(spotId), trackUrl(url), isCurrent(), view: { filter }, playClickSound }
export function drawDayTimeline(body, deps) {
  const state = deps.view ?? { filter: "all" };
  const memories = deps.personalStore?.list() ?? [];
  const visits = deps.store.allVisits();
  const box = h("div", { class: "seichi-review-timeline", id: "seichi-review-timeline" });
  const chips = h("div", { class: "seichi-chips seichi-day-filter", role: "group", "aria-label": "表示する記録", id: "seichi-day-filter" });
  const drawChips = () =>
    chips.replaceChildren(
      ...[
        ["all", "すべて"],
        ["public", "公開の聖地"],
        ["personal", "自分だけの記録"],
      ].map(([id, label]) =>
        h("button", {
          class: "seichi-chip",
          type: "button",
          dataset: { dayFilter: id },
          "aria-pressed": String(state.filter === id),
          text: label,
          onclick: () => {
            deps.playClickSound?.();
            state.filter = id;
            drawChips();
            draw(lastPhotos);
          },
        }),
      ),
    );
  let lastPhotos = [];
  const draw = (photos) => {
    box.replaceChildren();
    const days = buildDayRecords({ visits, entriesById: deps.index.byId, memories, photos, heldById: deps.index.heldById })
      .map((day) => ({ ...day, items: day.items.filter((item) => state.filter === "all" || (state.filter === "public" ? item.type === "spot" : item.type === "memory")) }))
      .filter((day) => day.items.length > 0);
    if (days.length === 0) {
      put(
        box,
        h("p", {
          class: "seichi-my-empty-line",
          id: "seichi-review-timeline-empty",
          text: state.filter === "personal" ? "自分だけの記録は、まだありません。マイ巡礼の「思い出を残す」から残せます。" : "まだ行った記録がありません。場所のページの［✓ 行った］を押すと、ここに日付の順に並びます。",
        }),
      );
      return;
    }
    // 【v442】年ごとのまとめ（押すとその年のいちばん新しい月へ）。年が1つだけでも、その年の数が分かるように出す
    const summary = summarizeDayRecords(days);
    put(
      box,
      h(
        "div",
        { class: "seichi-review-years", id: "seichi-review-years", role: "group", "aria-label": "年ごとのまとめ" },
        summary.years.map((year) =>
          h(
            "button",
            {
              class: "seichi-review-year",
              type: "button",
              dataset: { year: year.key },
              "aria-label": `${Number(year.key)}年：${summaryCountText(year)}。その年の記録へ移る`,
              onclick: () => {
                deps.playClickSound?.();
                box.querySelector(`[data-month="${year.months[0]}"]`)?.scrollIntoView?.({ block: "start", behavior: "smooth" });
              },
            },
            h("b", { text: `${Number(year.key)}年` }),
            h("small", { text: summaryCountText(year) }),
          ),
        ),
      ),
    );
    let month = "";
    days.forEach((day) => {
      const monthKey = day.date.slice(0, 7);
      if (monthKey !== month) {
        month = monthKey;
        const counts = summaryCountText(summary.months.get(monthKey) ?? {});
        // 見出しの字（「2026年11月」）は今までどおり。数は横に別の要素で
        put(box, h("div", { class: "seichi-review-month-row", dataset: { month: monthKey } }, h("p", { class: "seichi-review-month", text: `${Number(monthKey.slice(0, 4))}年${Number(monthKey.slice(5, 7))}月` }), counts ? h("small", { class: "seichi-review-month-count", text: counts }) : null));
      }
      const photoCount = day.items.reduce((sum, item) => sum + item.photos.length, 0);
      const block = h(
        "div",
        { class: "seichi-review-day", dataset: { date: day.date } },
        h(
          "div",
          { class: "seichi-review-day-head" },
          h("span", { class: "seichi-review-visit-date", text: `${dayLabel(day.date)}${day.date === todayInJapan() ? "・今日" : ""}` }),
          photoCount > 0 && typeof deps.feature?.openMemory === "function"
            ? h("button", { class: "seichi-text-button seichi-review-day-photos", type: "button", dataset: { dayPhotos: day.date }, text: `この日の写真 ${photoCount}枚`, onclick: () => deps.feature.openMemory("album", { date: day.date }) })
            : null,
        ),
      );
      day.items.forEach((item) => put(block, dayItemRow(item, day.date, deps)));
      put(box, block);
    });
  };
  drawChips();
  put(body, chips, box);
  draw([]);
  // 写真（あれば）。画像の URL は呼ぶ所（マイ巡礼）が描き直すとき・モードを出るときに手放す
  if (typeof deps.feature?.listRecentPhotos !== "function") return;
  Promise.resolve(deps.feature.listRecentPhotos(3000))
    .then((photos) => {
      if (!deps.isCurrent() || !Array.isArray(photos) || photos.length === 0 || !box.isConnected) return;
      lastPhotos = photos;
      draw(photos);
    })
    .catch(() => {});
}

function dayItemRow(item, date, deps) {
  const personal = item.type === "memory";
  const open = personal ? () => deps.feature?.openMemory?.("memory", { memoryId: item.memoryId }) : () => deps.openSpot(item.spotId);
  const thumbs = h("span", { class: "seichi-review-visit-photos", hidden: item.photos.length === 0 });
  item.photos.slice(0, 3).forEach((photo) => {
    if (!(photo.thumb instanceof Blob)) return;
    const url = URL.createObjectURL(photo.thumb);
    deps.trackUrl(url);
    put(thumbs, h("button", { class: "seichi-my-recent-thumb seichi-review-thumb", type: "button", "aria-label": `${item.name}の写真を見る`, onclick: () => (personal ? open() : deps.feature?.openAlbum?.({ spotId: item.spotId })) }, h("img", { src: url, alt: "" })));
  });
  if (item.photos.length > 3) put(thumbs, h("span", { class: "seichi-review-more", text: `+${item.photos.length - 3}` }));
  const badge = personal
    ? h("span", { class: `seichi-badge seichi-memory-kind seichi-memory-kind--${item.kind}`, text: KIND_LABELS[item.kind] ?? KIND_LABELS.photo })
    : h("span", { class: "seichi-badge seichi-day-public", text: item.visited ? "公開の聖地・行った" : "公開の聖地・写真" });
  return h(
    "div",
    { class: `seichi-review-visit${personal ? " is-personal" : ""}`, dataset: personal ? { memoryId: item.memoryId, date } : { spotId: item.spotId, date } },
    h(
      "button",
      { class: "seichi-review-visit-open", type: "button", onclick: () => { deps.playClickSound?.(); open(); } },
      h("span", { class: "seichi-review-visit-name", text: `${item.name}${item.favorite ? " ★" : ""}` }),
      badge,
      item.memo ? h("span", { class: "seichi-review-visit-memo", text: item.memo }) : null,
    ),
    thumbs,
  );
}

// ======================================================================
// マイ巡礼の「思い出の記録」
// ======================================================================
// deps：{ personalStore, feature, trackUrl, isCurrent, playClickSound, view: { kind, shown }, openDayReview() }
export function buildPersonalSection(deps) {
  const view = deps.view ?? { kind: "all", shown: LIST_PAGE };
  const all = deps.personalStore?.list() ?? [];
  const box = h(
    "section",
    { class: "seichi-my-section seichi-my-section--memories", id: "seichi-my-memories", "aria-labelledby": "seichi-my-memories-title" },
    h(
      "div",
      { class: "seichi-my-head" },
      h("span", { class: "seichi-my-badge seichi-my-badge--memories" }, iconSvg("camera", "seichi-my-icon")),
      h(
        "div",
        { class: "seichi-my-head-text" },
        h("h3", { class: "seichi-my-title", id: "seichi-my-memories-title" }, "思い出の記録", h("small", { class: "seichi-my-count", text: String(all.length) })),
        h("p", { class: "seichi-my-role", text: "アプリに載っていない場所の写真・自分だけの聖地（この端末の中だけ・公開されません）" }),
      ),
    ),
  );
  put(box, buildMemoryEntryCard({ feature: deps.feature, playClickSound: deps.playClickSound, idPrefix: "seichi-my-memory-entry", compact: true }));

  // 今日撮った写真（公開の聖地・自分だけの記録の両方）をまとめて見る
  const today = todayInJapan();
  const todayStrip = h("button", { class: "seichi-my-today", type: "button", id: "seichi-my-today", hidden: true, onclick: () => { deps.playClickSound?.(); deps.feature?.openMemory?.("album", { date: today }); } });
  put(box, todayStrip);

  // 自分だけの記録の一覧（種類で切り替え）
  const listBox = h("div", { class: "seichi-memory-list", id: "seichi-my-memory-list" });
  const chips = h("div", { class: "seichi-chips seichi-memory-kind-filter", role: "group", "aria-label": "記録の種類", id: "seichi-my-memory-filter" });
  const counts = { all: all.length, place: all.filter((memory) => memory.kind === "place").length, photo: all.filter((memory) => memory.kind === "photo").length, favorite: all.filter((memory) => memory.favorite).length };
  let photosByMemory = new Map();
  const drawList = () => {
    chips.replaceChildren(
      ...[
        ["all", "すべて"],
        ["place", "自分だけの聖地"],
        ["photo", "写真だけ"],
        ["favorite", "★"],
      ]
        .filter(([id]) => id !== "favorite" || counts.favorite > 0)
        .map(([id, label]) =>
          h("button", {
            class: "seichi-chip",
            type: "button",
            dataset: { memoryKind: id },
            "aria-pressed": String(view.kind === id),
            "aria-label": id === "favorite" ? `お気に入り（${counts.favorite}件）` : null,
            text: `${label} ${counts[id]}`,
            onclick: () => {
              deps.playClickSound?.();
              view.kind = id;
              view.shown = LIST_PAGE;
              drawList();
            },
          }),
        ),
    );
    listBox.replaceChildren();
    const items = all.filter((memory) => view.kind === "all" || (view.kind === "favorite" ? memory.favorite : memory.kind === view.kind));
    if (items.length === 0) {
      put(listBox, h("p", { class: "seichi-my-empty-line", text: view.kind === "all" ? "まだありません。上の「思い出を残す」から、写真だけでも残せます。" : "この種類の記録はありません。" }));
      return;
    }
    items.slice(0, view.shown).forEach((memory) => put(listBox, memoryRow(memory, photosByMemory.get(memory.memoryId) ?? [], deps)));
    if (items.length > view.shown) {
      // 【v440】［もっと見る］は今の一覧の後ろに足す（マイ巡礼を作り直さない。iPhone の WebKit で上へ飛ばないように）
      const more = h("button", { class: "seichi-text-button", type: "button", id: "seichi-my-memory-more", text: moreLabel(items.length - view.shown) });
      more.addEventListener("click", () => {
        const next = Math.min(items.length, view.shown + LIST_PAGE * 2);
        items.slice(view.shown, next).forEach((memory) => more.before(memoryRow(memory, photosByMemory.get(memory.memoryId) ?? [], deps)));
        view.shown = next;
        if (next >= items.length) more.remove();
        else more.textContent = moreLabel(items.length - next);
      });
      put(listBox, more);
    }
  };
  if (all.length > 0) put(box, chips);
  put(box, listBox);
  drawList();
  if (all.length > 0 && typeof deps.openDayReview === "function") {
    put(box, h("button", { class: "seichi-text-button", type: "button", id: "seichi-my-day-review", text: "日ごとにふり返る（公開の聖地の記録と一緒に）", onclick: () => { deps.playClickSound?.(); deps.openDayReview(); } }));
  }

  // 写真を読み込めたら：一覧に小さな画像・今日の写真の数
  if (typeof deps.feature?.listRecentPhotos === "function") {
    Promise.resolve(deps.feature.listRecentPhotos(3000))
      .then((photos) => {
        if (!deps.isCurrent() || !Array.isArray(photos) || !box.isConnected) return;
        photosByMemory = new Map();
        photos.forEach((photo) => {
          if (!photo.memoryId) return;
          if (!photosByMemory.has(photo.memoryId)) photosByMemory.set(photo.memoryId, []);
          photosByMemory.get(photo.memoryId).push(photo);
        });
        const todayCount = photos.filter((photo) => photo.date === today).length;
        if (todayCount > 0) {
          todayStrip.replaceChildren(iconSvg("photo", "seichi-button-icon"), h("span", { text: `今日撮った写真 ${todayCount}枚` }), h("b", { text: "まとめて見る" }), iconSvg("chevron", "seichi-chevron-icon"));
          todayStrip.hidden = false;
        }
        // 【v440】写真が読めてから一覧を描き直すときも、見ていた所を同じ位置に保つ（js/scrollKeep.js）
        if (all.length > 0) keepScrollAnchor(listBox, drawList);
      })
      .catch(() => {});
  }
  put(box, h("p", { class: "seichi-note", text: "自分だけの記録は、公開の聖地の数・地図・質問AI には入りません。サーバーにも送りません。" }));
  return box;
}

function memoryRow(memory, photos, deps) {
  const thumb = photos.find((photo) => photo.thumb instanceof Blob);
  let art;
  if (thumb) {
    const url = URL.createObjectURL(thumb.thumb);
    deps.trackUrl(url);
    art = h("span", { class: "seichi-memory-row-art" }, h("img", { src: url, alt: "" }));
  } else art = h("span", { class: "seichi-memory-row-art is-empty" }, iconSvg(memory.kind === "place" ? "pinPlus" : "photo", "seichi-button-icon"));
  const known = photos.filter((photo) => photo.dateFrom === "photo" || photo.dateFrom === "user").map((photo) => photo.date).sort();
  const date = memory.visitDate ?? known[0] ?? memoryDay(memory);
  return h(
    "button",
    { class: "seichi-my-row seichi-memory-row", type: "button", dataset: { memoryId: memory.memoryId }, onclick: () => { deps.playClickSound?.(); deps.feature?.openMemory?.("memory", { memoryId: memory.memoryId }); } },
    art,
    h(
      "span",
      { class: "seichi-my-row-text" },
      h("b", { class: memory.name ? null : "is-unnamed", text: `${memoryDisplayName(memory)}${memory.favorite ? " ★" : ""}` }),
      h("small", {}, h("span", { class: `seichi-badge seichi-memory-kind seichi-memory-kind--${memory.kind}`, text: KIND_LABELS[memory.kind] }), ` ${dayLabel(date)}${photos.length > 0 ? `・写真 ${photos.length}枚` : ""}${memory.linkedSpotId ? "・公開の聖地に関連付け" : ""}`),
    ),
    iconSvg("chevron", "seichi-chevron-icon"),
  );
}

