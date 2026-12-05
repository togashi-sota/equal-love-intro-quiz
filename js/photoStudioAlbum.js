// 推しフォトスタジオの「思い出アルバム」（2026-12-04 v437 で js/photoStudioScreen.js から分けて作り直した）。開いたときだけ読み込む。
// ・写真そのものを大きく（元の縦横の比率のまま、2列の石垣のように並べる。正方形に切らない）。写真と動画を見分ける（▶ と長さ）
// ・押すと全画面で見る（左右にスワイプ・← → キー・‹ › で前後へ）。全画面の中でお気に入り
// ・振り返る：新しい順／月ごと／公演・イベントごと／聖地・場所ごと。公演名・日付・メモ・タグで探す
// ・［選ぶ］で複数を選んで、まとめてアルバムへ移す・お気に入り・ストーリーにする・消す（消すのは確かめてから）
// ・［＋追加］：写真・動画を選ぶだけで、そのまま保存（js/photoStudioImport.js）。情報は全部任意（最初は閉じる）
import { h, put, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate } from "./photoFrameModel.js";
import { studioStoreErrorText, WORK_EVENT_MAX } from "./photoStudioStore.js";

// 【v438】年ごと・推しメンごとを足した（既存のアルバムの中で振り返る。新しい画面は作らない）
export const ALBUM_GROUPS = Object.freeze([
  { id: "recent", label: "新しい順" },
  { id: "month", label: "月ごと" },
  { id: "year", label: "年ごと" },
  { id: "event", label: "公演ごと" },
  { id: "place", label: "場所ごと" },
  { id: "member", label: "推しメンごと" },
]);
// 聖地巡礼の「行った」の記録（js/seichiStore.js の SEICHI_STORAGE_KEY。読むだけ）
const SEICHI_STATE_KEY = "equalLoveSeichi.v1";

// 【v438】自分で残した記録の数（アルバムの上の「ふり返り」）。公演は、利用者が公演を選んだ・名前を入れた作品だけを数える
// （写真の日付から参戦を決めない＝確認していない公演を参戦済みにしない）。聖地は聖地巡礼で［行った］にした場所の数
export function summarizeMemories(works, { seichiVisits = [] } = {}) {
  const lives = new Set();
  works.forEach((work) => {
    const key = work.liveId ? `id:${work.liveId}` : (work.eventName || "").trim() ? `name:${work.eventName.trim()}` : "";
    if (key) lives.add(key);
  });
  const spots = new Set(seichiVisits.map((visit) => visit?.spotId).filter(Boolean));
  return {
    lives: lives.size,
    seichiSpots: spots.size,
    seichiWorks: works.filter((work) => work.albumId === "seichi" || work.seichiSpotId).length,
    oshiWorks: works.filter((work) => (work.memberIds ?? []).length > 0).length,
    goods: works.filter((work) => work.albumId === "goods" || work.settings?.frameId === "goods").length,
    years: new Set(works.map((work) => workDay(work).slice(0, 4))).size,
  };
}

function readSeichiVisits() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(SEICHI_STATE_KEY) ?? "null");
    return Array.isArray(raw?.visits) ? raw.visits.filter((visit) => typeof visit?.spotId === "string") : [];
  } catch {
    return [];
  }
}

// 作品の「日付」（振り返りに使う）：利用者の日付 → 撮影日 → 保存した日
export function workDay(work) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "")) return work.date;
  if (/^\d{4}-\d{2}-\d{2}/.test(work.takenAt ?? "")) return work.takenAt.slice(0, 10);
  const date = new Date(work.createdAt || 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function matchesQuery(work, query, albumName = "") {
  if (!query) return true;
  const haystack = [work.title, work.eventName, work.memo, work.date, formatFrameDate(work.date), work.placeName, ...(work.tags ?? []), work.settings?.text?.title, work.settings?.text?.sub, work.settings?.text?.place, work.settings?.text?.note, albumName]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/[\s　]+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word.replace(/^[#＃]/, "")));
}

// 振り返りの分け方。戻り値：[{ key, title, works }]（新しいものが上）
export function groupWorks(works, groupId, { memberName = (id) => id } = {}) {
  if (groupId === "recent") return [{ key: "all", title: "", works }];
  const groups = new Map();
  const add = (key, title, work) => {
    if (!groups.has(key)) groups.set(key, { key, title, works: [], latest: "" });
    const group = groups.get(key);
    group.works.push(work);
    const day = workDay(work);
    if (day > group.latest) group.latest = day;
  };
  works.forEach((work) => {
    if (groupId === "month") {
      const day = workDay(work);
      add(day.slice(0, 7), `${Number(day.slice(0, 4))}年${Number(day.slice(5, 7))}月`, work);
    } else if (groupId === "year") {
      const day = workDay(work);
      add(day.slice(0, 4), `${Number(day.slice(0, 4))}年`, work);
    } else if (groupId === "member") {
      // 1つの作品に複数の推しメン：それぞれの所に出す（同じ作品が2か所に出てもよい）
      const ids = work.memberIds ?? [];
      if (ids.length === 0) add("none", "推しメンの指定なし", work);
      else ids.forEach((id) => add(`m:${id}`, memberName(id), work));
    } else if (groupId === "event") {
      const name = (work.eventName || "").trim();
      add(name ? `e:${name}` : "none", name || "公演・イベントの名前なし", work);
    } else {
      const name = (work.placeName || (work.albumId === "seichi" ? work.title : "") || "").trim();
      add(name ? `p:${name}` : "none", name || "場所の名前なし", work);
    }
  });
  const list = [...groups.values()];
  list.forEach((group) => group.works.sort((a, b) => (workDay(a) < workDay(b) ? 1 : workDay(a) > workDay(b) ? -1 : b.updatedAt - a.updatedAt)));
  // 名前なしは最後。ほかは新しい順
  return list.sort((a, b) => (a.key === "none") - (b.key === "none") || (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0));
}

function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// api：{ store, push(mode, args), objectUrl(blob), releaseUrls(), isCurrent(), state（ui：albumFilter・albumQuery・albumGroup）,
//        videoEnabled, storyEnabled, renderAlbumManager(slot), renderWorkImage(work) → Promise<canvas ／ img ／ null> }
export async function renderAlbumView(content, api, args = {}) {
  const ui = api.state;
  let works = [];
  let albums = [];
  let memberNames = new Map();
  try {
    let members;
    [works, albums, members] = await Promise.all([api.store.listWorks(), api.store.listAlbums(), import("./data/members.js").then((m) => m.MEMBERS).catch(() => [])]);
    memberNames = new Map(members.map((member) => [member.id, member.name]));
  } catch (error) {
    if (api.isCurrent()) put(content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (!api.isCurrent()) return;
  if (!api.videoEnabled) works = works.filter((work) => work.kind !== "video");
  // 保存した作品から来たときは、その作品が必ず見えるように「すべて」から
  if (args.highlight && works.some((work) => work.workId === args.highlight)) {
    ui.albumFilter = "all";
    ui.albumQuery = "";
  }
  const albumName = new Map(albums.map((album) => [album.albumId, album.name]));
  const selection = new Set();
  let selecting = false;
  const search = h("input", { type: "search", class: "ps-search", id: "ps-album-search", placeholder: "公演名・日付・メモ・タグで探す", value: ui.albumQuery, "aria-label": "アルバムを探す" });
  const addInput = h("input", { type: "file", accept: api.videoEnabled ? "image/*,video/*" : "image/*", multiple: true, class: "ps-file-input", id: "ps-album-add-files", "aria-label": "写真・動画をそのまま保存する" });
  const addButton = h("label", { class: "ps-button ps-button--small ps-file-button ps-album-add", id: "ps-album-add" }, "＋ 追加", addInput);
  const chips = h("div", { class: "ps-chips", role: "radiogroup", "aria-label": "アルバムを選ぶ", id: "ps-album-chips" });
  const groupSeg = h("div", { class: "pfe-seg ps-album-groups", role: "radiogroup", "aria-label": "振り返り方", id: "ps-album-group" });
  const selectToggle = h("button", { type: "button", class: "pfe-chip", id: "ps-album-select-toggle", "aria-pressed": "false", text: "選ぶ" });
  const grid = h("div", { class: "ps-album-sections", id: "ps-album-grid" });
  const summary = h("p", { class: "ps-note", id: "ps-album-summary" });
  const importSlot = h("div", { class: "ps-panel-slot", id: "ps-album-import" });
  const selectBar = h("div", { class: "ps-select-bar", id: "ps-select-bar", hidden: true });
  // 【v438】今回まとめて追加した分だけを見る（追加が終わったらすぐ選ぶ。アプリを開き直すと消える＝この画面の中だけ）
  const justAdded = () => new Set(Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []);
  const filterList = () => [
    ...(justAdded().size > 0 ? [{ id: "just-added", name: `今回追加（${works.filter((work) => justAdded().has(work.workId)).length}）` }] : []),
    { id: "all", name: "すべて" },
    { id: "fav", name: "♡ お気に入り" },
    ...albums.map((album) => ({ id: album.albumId, name: album.name })),
  ];
  if (ui.albumFilter === "just-added" && justAdded().size === 0) ui.albumFilter = "all";

  const visibleWorks = () =>
    works
      .filter((work) => (ui.albumFilter === "all" ? true : ui.albumFilter === "fav" ? work.favorite : ui.albumFilter === "just-added" ? justAdded().has(work.workId) : work.albumId === ui.albumFilter))
      .filter((work) => matchesQuery(work, ui.albumQuery.trim(), albumName.get(work.albumId)));

  const drawChips = () => {
    chips.replaceChildren(
      ...filterList().map((filter) =>
        h("button", {
          type: "button",
          class: "ps-chip",
          role: "radio",
          "aria-checked": ui.albumFilter === filter.id ? "true" : "false",
          dataset: { album: filter.id },
          text: filter.name,
          onclick: () => {
            ui.albumFilter = filter.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
    );
    groupSeg.replaceChildren(
      ...ALBUM_GROUPS.map((group) =>
        h("button", {
          type: "button",
          class: "pfe-seg-button",
          role: "radio",
          "aria-checked": (ui.albumGroup ?? "recent") === group.id ? "true" : "false",
          dataset: { value: group.id },
          text: group.label,
          onclick: () => {
            ui.albumGroup = group.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
    );
  };

  const tile = (work, list, index) => {
    const caption = work.title || work.eventName || work.placeName || "";
    const day = work.date || work.takenAt?.slice(0, 10) || "";
    const button = h(
      "button",
      {
        type: "button",
        class: `ps-work-tile${work.kind === "plain" ? " is-plain" : ""}${args.highlight === work.workId ? " is-new" : ""}`,
        dataset: { workId: work.workId, kind: work.kind },
        "aria-pressed": selecting ? (selection.has(work.workId) ? "true" : "false") : null,
        "aria-label": `${caption || (work.kind === "video" ? "動画" : "写真")}${day ? `・${formatFrameDate(day)}` : ""}`,
        onclick: () => {
          if (selecting) {
            if (selection.has(work.workId)) selection.delete(work.workId);
            else selection.add(work.workId);
            button.setAttribute("aria-pressed", selection.has(work.workId) ? "true" : "false");
            drawSelectBar();
            return;
          }
          openViewer(list, index);
        },
      },
      h("img", { src: api.objectUrl(work.thumb), alt: "", loading: "lazy", decoding: "async", width: String(work.thumbWidth || 300), height: String(work.thumbHeight || 300) }),
      work.favorite ? h("span", { class: "ps-work-fav", "aria-label": "お気に入り" }, lineIcon(ICONS.heart)) : null,
      // 動画：再生マークと長さ（一覧では再生しない。押したときだけ）
      work.kind === "video" ? h("span", { class: "ps-video-badge", "aria-label": work.duration > 0 ? `動画 ${formatClock(work.duration)}` : "動画" }, "▶ ", work.duration > 0 ? formatClock(work.duration) : "動画") : null,
      work.kind === "collage" ? h("span", { class: "ps-kind-badge", text: `${work.photoIds.length}枚` }) : null,
      // 写真の上の文字は、名前（タイトル・公演名・場所）があるときだけ（日付だけを飾りの上に重ねない。日付は「月ごと」で見られる）
      caption ? h("span", { class: "ps-work-caption" }, h("b", { text: caption }), day ? h("small", { text: formatFrameDate(day) }) : null) : null,
      selecting ? h("span", { class: "ps-select-mark", "aria-hidden": "true" }) : null,
      args.highlight === work.workId ? h("span", { class: "ps-new-badge", text: "いま保存" }) : null,
    );
    return button;
  };

  const drawGrid = () => {
    api.releaseUrls();
    const shown = visibleWorks();
    summary.textContent = works.length === 0 ? "" : `${shown.length}件${shown.length !== works.length ? `（全部で ${works.length}件）` : ""}`;
    if (works.length === 0) {
      grid.replaceChildren(
        h(
          "div",
          { class: "ps-empty ps-album-empty" },
          h("p", { class: "ps-empty-title", text: "まだ何もありません" }),
          h("p", { text: "［＋ 追加］で写真・動画をそのまま残せます。トップの［写真・動画を選んで作る］で飾ってから保存もできます。" }),
        ),
      );
      return;
    }
    if (shown.length === 0) {
      grid.replaceChildren(h("p", { class: "ps-empty", text: "見つかりませんでした。言葉を変えるか、「すべて」を選んでください。" }));
      return;
    }
    const groups = groupWorks(shown, ui.albumGroup ?? "recent", { memberName: (id) => memberNames.get(id) ?? "メンバー" });
    const flat = groups.flatMap((group) => group.works);
    let index = 0;
    grid.replaceChildren(
      ...groups.map((group) =>
        h(
          "section",
          { class: "ps-album-section", dataset: { group: group.key } },
          group.title ? h("h3", { class: "ps-album-section-title" }, group.title, h("small", { text: `${group.works.length}件` })) : null,
          h("div", { class: "ps-grid ps-masonry" }, group.works.map((work) => tile(work, flat, index++))),
        ),
      ),
    );
  };

  // ---- 選ぶ（まとめて整理） ----
  const setSelecting = (on) => {
    selecting = on;
    selection.clear();
    selectToggle.setAttribute("aria-pressed", on ? "true" : "false");
    selectToggle.textContent = on ? "選ぶのをやめる" : "選ぶ";
    content.classList.toggle("is-selecting", on);
    drawGrid();
    drawSelectBar();
  };
  selectToggle.addEventListener("click", () => setSelecting(!selecting));
  const drawSelectBar = () => {
    selectBar.hidden = !selecting;
    if (!selecting) return;
    const count = selection.size;
    const moveSelect = h("select", { class: "pfe-select", id: "ps-select-album", "aria-label": "移すアルバム" }, albums.map((album) => h("option", { value: album.albumId, text: album.name })));
    selectBar.replaceChildren(
      h("p", { class: "ps-select-count", id: "ps-select-count", text: count > 0 ? `${count}件を選んでいます` : "写真を押して選んでください" }),
      h(
        "div",
        { class: "ps-select-actions" },
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-all", text: "全部を選ぶ", onclick: () => { visibleWorks().forEach((work) => selection.add(work.workId)); drawGrid(); drawSelectBar(); } }),
        h("span", { class: "ps-select-move" }, moveSelect, h("button", { type: "button", class: "pfe-chip", id: "ps-select-move", text: "へ移す", disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], { albumId: moveSelect.value }), `${count}件を「${albumName.get(moveSelect.value)}」へ移しました。`) })),
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-fav", text: "♡ お気に入り", disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], { favorite: true }), `${count}件をお気に入りにしました。`) }),
        api.storyEnabled ? h("button", { type: "button", class: "pfe-chip", id: "ps-select-story", text: "ストーリーにする", disabled: count === 0, onclick: () => api.push("storyEdit", { workIds: flatOrder().filter((id) => selection.has(id)) }) }) : null,
        // 【v438】選んだ 2〜4件の写真で「推し活まとめ」のカード（元の作品はそのまま。写真は二重に持たない）
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-matome", text: "まとめカード（2〜4件）", disabled: count < 2 || count > 4, onclick: () => makeMatome() }),
        h("button", { type: "button", class: "pfe-chip ps-chip-danger", id: "ps-select-delete", text: "消す", disabled: count === 0, onclick: () => confirmDelete() }),
      ),
    );
  };
  const flatOrder = () => [...new Set(groupWorks(visibleWorks(), ui.albumGroup ?? "recent").flatMap((group) => group.works.map((work) => work.workId)))];
  const makeMatome = async () => {
    const chosen = flatOrder().filter((id) => selection.has(id)).map((id) => works.find((work) => work.workId === id)).filter((work) => work && work.kind !== "video");
    const files = [];
    for (const work of chosen.slice(0, 4)) {
      const photo = await api.store.getPhoto(work.photoIds?.[0]);
      if (photo?.blob) files.push(new File([photo.blob], `${work.workId}.jpg`, { type: "image/jpeg" }));
    }
    if (files.length < 2) {
      showMessage("まとめカードには、写真の作品を2〜4件選んでください（動画は使えません）。", "error");
      return;
    }
    const day = chosen.map((work) => workDay(work)).sort().at(-1);
    setSelecting(false);
    api.push("decorate", { files, template: "matome", source: "album", fields: { date: day } });
  };
  const runBatch = async (work, okText) => {
    try {
      await work();
      works = await api.store.listWorks();
      if (!api.videoEnabled) works = works.filter((item) => item.kind !== "video");
      setSelecting(false);
      showMessage(okText, "ok");
    } catch (error) {
      showMessage(studioStoreErrorText(error), "error");
    }
  };
  const confirmDelete = () => {
    const count = selection.size;
    document.getElementById("ps-select-delete-confirm")?.remove();
    const layer = h(
      "div",
      { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", id: "ps-select-delete-confirm", "aria-labelledby": "ps-select-delete-title" },
      h(
        "div",
        { class: "ps-confirm" },
        h("p", { class: "ps-confirm-title", id: "ps-select-delete-title", text: `${count}件を消しますか？` }),
        h("p", { class: "ps-confirm-text", text: "アプリの中の作品（写真・動画のコピーと飾り）が消えます。元に戻せません。端末の写真アプリの元の写真・動画は消えません。" }),
        h(
          "div",
          { class: "ps-confirm-buttons" },
          h("button", {
            type: "button",
            class: "ps-button ps-button--danger",
            id: "ps-select-delete-yes",
            text: `${count}件を消す`,
            onclick: () => {
              layer.remove();
              runBatch(() => api.store.removeWorks([...selection]), `${count}件を消しました。`);
            },
          }),
          h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-select-delete-no", text: "やめる", onclick: () => layer.remove() }),
        ),
      ),
    );
    document.body.append(layer);
    layer.querySelector("#ps-select-delete-no")?.focus();
  };
  const message = h("div", { class: "ps-message-slot", id: "ps-album-message", role: "status", "aria-live": "polite" });
  // 【v438】ふり返りの帯（自分で残した記録の数。押すとその見方へ）。作品が無いときは出さない
  const memories = summarizeMemories(works, { seichiVisits: readSeichiVisits() });
  const recapItem = (id, text, onclick) => h("button", { type: "button", class: "ps-recap-item", dataset: { recap: id }, onclick }, text);
  const recap =
    works.length === 0
      ? null
      : h(
          "div",
          { class: "ps-recap", id: "ps-album-recap", role: "group", "aria-label": "ふり返り" },
          memories.lives > 0 ? recapItem("lives", `ライブ ${memories.lives}公演`, () => setView("all", "event")) : null,
          memories.seichiSpots > 0 || memories.seichiWorks > 0 ? recapItem("seichi", memories.seichiSpots > 0 ? `聖地 ${memories.seichiSpots}か所（行った）` : `聖地の写真 ${memories.seichiWorks}件`, () => setView("seichi", "place")) : null,
          memories.oshiWorks > 0 ? recapItem("oshi", `推しメン ${memories.oshiWorks}件`, () => setView("all", "member")) : null,
          memories.goods > 0 ? recapItem("goods", `グッズ ${memories.goods}件`, () => setView("goods", "recent")) : null,
          recapItem("years", memories.years > 1 ? `${memories.years}年分を年ごとに` : "月ごとに見る", () => setView("all", memories.years > 1 ? "year" : "month")),
        );
  const setView = (filter, group) => {
    ui.albumFilter = albums.some((album) => album.albumId === filter) || filter === "all" ? filter : "all";
    ui.albumGroup = group;
    drawChips();
    drawGrid();
  };
  const showMessage = (text, kind) => message.replaceChildren(h("p", { class: `ps-status ${kind === "ok" ? "is-ok" : "is-error"}`, text }));

  // ---- 全部を見る（全画面。左右にスワイプ） ----
  const openViewer = (list, start) => openWorkViewer(list, start, {
    ...api,
    onFavorite: (work) => {
      works = works.map((item) => (item.workId === work.workId ? work : item));
      drawGrid();
    },
  });

  // ---- ＋追加：そのまま保存（まとめて） ----
  addInput.addEventListener("change", () => {
    const files = [...(addInput.files ?? [])];
    addInput.value = "";
    if (files.length > 0) openImportPanel(files);
  });
  const openImportPanel = (files, { retry: retrying = false } = {}) => {
    const photos = files.filter((file) => !String(file.type).startsWith("video/")).length;
    const videos = files.length - photos;
    const albumSelect = h("select", { class: "pfe-select", id: "ps-import-album", "aria-label": "アルバム" }, albums.map((album) => h("option", { value: album.albumId, text: album.name, selected: album.albumId === (ui.albumFilter !== "all" && ui.albumFilter !== "fav" ? ui.albumFilter : "other") })));
    const eventName = h("input", { type: "text", id: "ps-import-event", maxlength: String(WORK_EVENT_MAX), placeholder: "例：ツアーファイナル（なくてもOK）" });
    const tags = h("input", { type: "text", id: "ps-import-tags", placeholder: "例：遠征 グッズ（空白で区切る・なくてもOK）" });
    const fav = h("input", { type: "checkbox", id: "ps-import-fav" });
    const go = h("button", { type: "button", class: "ps-button", id: "ps-import-go", text: `${files.length}件をそのまま保存する` });
    const progress = h("div", { class: "ps-progress", id: "ps-import-progress", hidden: true }, h("i"));
    const status = h("p", { class: "ps-status", id: "ps-import-status", role: "status", "aria-live": "polite" });
    let stop = false;
    const cancel = h("button", { type: "button", class: "ps-text-button", id: "ps-import-cancel", text: "やめる", onclick: () => { stop = true; if (!go.disabled) importSlot.replaceChildren(); } });
    const panel = h(
      "div",
      { class: "ps-save-panel ps-import-panel", id: "ps-import-panel" },
      h("p", { class: "px-title", text: `そのまま保存（${[photos ? `写真 ${photos}枚` : "", videos ? `動画 ${videos}本` : ""].filter(Boolean).join("・")}）` }),
      h("p", { class: "ps-note", text: "飾らずにアルバムに残します。撮影日は写真から読めたときだけ入ります（位置情報は読みません）。あとで1枚ずつ直せます。" }),
      h(
        "details",
        { class: "ps-import-details", id: "ps-import-details" },
        h("summary", { text: "まとめて入れる情報（なくてもOK）" }),
        h("label", { class: "pfe-field" }, h("span", { text: "アルバム" }), albumSelect),
        h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
        h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
        h("label", { class: "pfe-check" }, fav, h("span", { text: "お気に入りにする" })),
      ),
      h("div", { class: "px-buttons" }, go, cancel),
      progress,
      status,
    );
    go.addEventListener("click", async () => {
      go.disabled = true;
      progress.hidden = false;
      let importResultText = null;
      let result;
      try {
        const module = await import("./photoStudioImport.js");
        importResultText = module.importResultText;
        result = await module.importFilesToAlbum(files, api.store, { albumId: albumSelect.value, eventName: eventName.value, tags: tags.value, favorite: fav.checked }, {
          shouldStop: () => stop,
          onProgress: ({ done, total }) => {
            progress.firstChild.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            status.textContent = done < total ? `${done + 1}／${total}件目を保存しています…（1件ずつ順に保存します）` : "";
          },
        });
      } catch (error) {
        // 【v438 I-22】思いがけない失敗でも「保存しています…」のまま止めない：全部を失敗として結果を出す（もう一度試せる）
        console.warn("[フォトスタジオ] まとめて保存できませんでした", error);
        result = { total: files.length, saved: [], skipped: [], over: 0, stopped: false, unavailable: false, failed: files.map((file, index) => ({ index, name: String(file?.name || `${index + 1}件目`), reason: "保存できませんでした。もう一度試してください。", file })) };
        importResultText ??= (value) => `保存できた写真・動画はありません。${value.failed.length}件は保存できませんでした。`;
      }
      if (!api.isCurrent()) return;
      works = await api.store.listWorks().catch(() => works);
      if (!api.videoEnabled) works = works.filter((item) => item.kind !== "video");
      // 【v438】今回保存できた分だけをすぐ見られるように「今回追加」を選ぶ（前の追加分に足す＝続けて追加しても分かる）
      if (result.saved.length > 0) {
        ui.albumJustAdded = [...new Set([...(retrying && Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []), ...result.saved])];
        ui.albumFilter = "just-added";
        ui.albumQuery = "";
        search.value = "";
      }
      drawChips();
      drawGrid();
      // 終わったら、保存のボタンを片づけて結果だけを残す（もう一度押せないように）
      go.remove(); // .ps-button は display を持つので hidden では消えない
      progress.remove();
      panel.querySelector("#ps-import-details")?.remove();
      status.className = `ps-status ${result.failed.length > 0 ? "is-error" : "is-ok"}`;
      status.textContent = importResultText(result);
      if (result.unavailable) {
        // 【v438 I-22】この画面では保存できない：同じ失敗を並べない・もう一度のボタンを出さない（押しても同じため）
      } else if (result.failed.length > 0) {
        // 保存できなかったファイルの名前と理由。もう一度試すボタン（失敗した分だけ。保存できた分は二重に足さない）
        const retryFiles = result.failed.map((item) => item.file).filter(Boolean);
        status.after(
          h("ul", { class: "ps-import-failed", id: "ps-import-failed" }, result.failed.slice(0, 10).map((item) => h("li", { text: `${item.name}：${item.reason}` })), result.failed.length > 10 ? h("li", { text: `ほか ${result.failed.length - 10}件` }) : null),
          retryFiles.length > 0 ? h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-import-retry", text: `保存できなかった ${retryFiles.length}件をもう一度`, onclick: () => openImportPanel(retryFiles, { retry: true }) }) : null,
        );
      } else {
        // 全部うまくいったら欄を閉じて、1行で知らせる（写真がすぐ見えるように）
        importSlot.replaceChildren();
        showMessage(`${importResultText(result)}${result.saved.length > 0 ? "今回追加した分を表示しています。" : ""}`, "ok");
        message.querySelector(".ps-status").id = "ps-import-status";
        return;
      }
      cancel.textContent = "閉じる";
      cancel.onclick = () => importSlot.replaceChildren();
    });
    importSlot.replaceChildren(panel);
    panel.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  };

  search.addEventListener("input", () => {
    ui.albumQuery = search.value;
    drawGrid();
  });
  drawChips();
  drawGrid();
  const manageSlot = h("div", { class: "ps-panel-slot", id: "ps-album-manage" });
  const manageButton = h("button", { type: "button", class: "ps-text-button", id: "ps-album-manage-toggle", text: "アルバムを整理する", onclick: () => (manageSlot.childElementCount ? manageSlot.replaceChildren() : api.renderAlbumManager(manageSlot)) });
  put(
    content,
    h("div", { class: "ps-album-tools" }, h("div", { class: "ps-album-searchrow" }, search, addButton), recap, chips, h("div", { class: "ps-album-viewrow" }, groupSeg, selectToggle)),
    importSlot,
    message,
    summary,
    grid,
    selectBar,
    manageButton,
    manageSlot,
    api.store.persistent ? null : h("p", { class: "ps-notice ps-notice--warn", text: "この端末のブラウザでは、アプリを閉じると作品が消えます（プライベートブラウズなど）。" }),
    h("p", { class: "ps-note", text: "作品はこの端末の中だけにあります。機種変更・ブラウザのデータ削除で消えるので、残したい作品は書き出すか、トップの「バックアップ」でファイルにしてください。" }),
    recap ? h("p", { class: "ps-note", id: "ps-album-recap-note", text: "ふり返りの「ライブ」は、自分で公演を選んだ・公演名を入れた作品から数えています（写真の日付から参戦を決めることはしません）。「聖地」は聖地巡礼で［行った］にした場所の数です。" }) : null,
  );
  if (args.focusSearch) search.focus();
  // 【v438】保存した作品の画面から戻ってきたとき：その作品に印（「いま保存」）を付けて見える所へ
  if (args.highlight) grid.querySelector(`[data-work-id="${CSS.escape(args.highlight)}"]`)?.scrollIntoView?.({ block: "center" });
  if (args.openAdd && Array.isArray(args.files)) openImportPanel(args.files);
}

// ---- 全画面で見る ----
// list：作品の並び。start：最初に見る番号。api：{ store, push, renderWorkImage(work) → Promise<HTMLCanvasElement|HTMLImageElement>, onFavorite(work) }
export function openWorkViewer(list, start, api) {
  closeWorkViewer();
  let index = Math.max(0, Math.min(list.length - 1, start));
  let token = 0;
  const media = h("div", { class: "ps-viewer-media", id: "ps-viewer-media" });
  const counter = h("span", { class: "ps-viewer-count", id: "ps-viewer-count" });
  const fav = h("button", { type: "button", class: "ps-viewer-fav", id: "ps-viewer-fav", "aria-pressed": "false" });
  const info = h("div", { class: "ps-viewer-info", id: "ps-viewer-info" });
  const prev = h("button", { type: "button", class: "ps-viewer-nav ps-viewer-nav--prev", id: "ps-viewer-prev", "aria-label": "前へ", text: "‹" });
  const next = h("button", { type: "button", class: "ps-viewer-nav ps-viewer-nav--next", id: "ps-viewer-next", "aria-label": "次へ", text: "›" });
  const open = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-viewer-open", text: "くわしく・編集" });
  const overlay = h(
    "div",
    { class: "modal-overlay ps-viewer", id: "ps-viewer", role: "dialog", "aria-modal": "true", "aria-label": "写真を大きく見る" },
    h("div", { class: "ps-viewer-top" }, h("button", { type: "button", class: "ps-viewer-close", id: "ps-viewer-close", "aria-label": "閉じる", text: "×" }), counter, fav),
    media,
    prev,
    next,
    h("div", { class: "ps-viewer-bottom" }, info, open),
  );
  // 動画：全画面の中で再生できる（自動再生しない。音が出るとほかの音楽を止め、閉じても音楽は再開しない＝js/photoStudioVideo.js の仕組み）
  let releaseVideo = () => {};
  const showVideo = async (work, current) => {
    const record = await api.store.getVideo?.(work.videoId);
    if (current !== token || !record?.blob) return;
    const module = await import("./photoStudioVideo.js");
    if (current !== token) return;
    const url = URL.createObjectURL(record.blob);
    const video = module.createVideoElement(url, { controls: true });
    video.autoplay = false;
    video.classList.add("ps-viewer-image", "ps-viewer-video");
    video.poster = media.querySelector("img")?.src ?? "";
    releaseVideo = () => {
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        // そのまま
      }
      URL.revokeObjectURL(url);
    };
    media.replaceChildren(video);
    media.dataset.ready = "1";
  };
  const show = async () => {
    token += 1;
    const current = token;
    releaseVideo();
    releaseVideo = () => {};
    const work = list[index];
    counter.textContent = `${index + 1} / ${list.length}`;
    prev.disabled = index === 0;
    next.disabled = index === list.length - 1;
    fav.setAttribute("aria-pressed", work.favorite ? "true" : "false");
    fav.textContent = work.favorite ? "♥" : "♡";
    fav.setAttribute("aria-label", work.favorite ? "お気に入りから外す" : "お気に入りにする");
    const day = work.date || work.takenAt?.slice(0, 10) || "";
    info.replaceChildren(
      h("b", { text: work.title || work.eventName || work.placeName || (work.kind === "video" ? "動画" : work.kind === "plain" ? "写真" : "作品") }),
      h("small", { text: [day ? formatFrameDate(day) : "", work.eventName && work.title ? work.eventName : "", ...(work.tags ?? []).map((tag) => `#${tag}`)].filter(Boolean).join("　") }),
    );
    open.textContent = work.kind === "video" ? "くわしく・飾る" : "くわしく・編集";
    // まずは一覧の縮小画像（すぐ出る）→ 大きな画像に差しかえる
    const thumbUrl = URL.createObjectURL(work.thumb);
    media.replaceChildren(h("img", { src: thumbUrl, alt: "", class: "ps-viewer-image is-thumb" }));
    media.dataset.workId = work.workId;
    if (work.kind === "video") {
      showVideo(work, current).catch(() => {});
      setTimeout(() => URL.revokeObjectURL(thumbUrl), 3000);
      return;
    }
    try {
      const big = await api.renderWorkImage?.(work);
      if (current !== token || !big) return;
      big.classList.add("ps-viewer-image");
      media.replaceChildren(big);
      media.dataset.ready = "1";
    } catch {
      // 縮小画像のまま
    } finally {
      setTimeout(() => URL.revokeObjectURL(thumbUrl), 3000);
    }
  };
  const go = (step) => {
    const target = index + step;
    if (target < 0 || target >= list.length) return;
    index = target;
    media.dataset.ready = "";
    show();
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  overlay.querySelector("#ps-viewer-close").addEventListener("click", () => closeWorkViewer());
  open.addEventListener("click", () => {
    const work = list[index];
    closeWorkViewer();
    api.push("work", { workId: work.workId });
  });
  fav.addEventListener("click", async () => {
    try {
      const work = await api.store.updateWork(list[index].workId, { favorite: !list[index].favorite });
      list[index] = work;
      api.onFavorite?.(work);
      show();
    } catch {
      // 変えられなくても見るのは続ける
    }
  });
  // 左右にスワイプで前後へ（縦の動きが大きいときは何もしない）
  let startX = null;
  let startY = null;
  media.addEventListener("pointerdown", (event) => {
    startX = event.clientX;
    startY = event.clientY;
  });
  media.addEventListener("pointerup", (event) => {
    if (startX === null) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
  });
  const onKey = (event) => {
    if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "Escape") closeWorkViewer();
  };
  document.addEventListener("keydown", onKey);
  overlay.cleanup = () => {
    document.removeEventListener("keydown", onKey);
    releaseVideo();
  };
  document.body.append(overlay);
  document.body.classList.add("ps-viewer-open");
  overlay.querySelector("#ps-viewer-close").focus();
  show();
  return { go, close: closeWorkViewer, getIndex: () => index };
}

export function closeWorkViewer() {
  const overlay = document.getElementById("ps-viewer");
  if (!overlay) return false;
  overlay.cleanup?.();
  overlay.remove();
  document.body.classList.remove("ps-viewer-open");
  return true;
}
