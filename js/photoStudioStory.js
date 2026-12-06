// 推しフォトスタジオの「推し活ストーリー」（2026-12-03新設・第2段階）。開いたときだけ読み込む。
// 写真・コラージュ・動画の作品を好きな順に並べた「1日の思い出」（例：「＝LOVE のライブに行った日」）。
// 作品そのものは複製しない（作品の id の並びだけを保存）。見るときは、タップで次へ（写真は数秒・動画は再生）。
// 1本の動画への結合・書き出しはしない（未対応）。音の出る動画は、ほかの音（連続再生など）を止めてから鳴らし、閉じても音楽を再開しない。
import { h, put, lineIcon, ICONS } from "./photoDom.js";
import { renderFramePreview, renderCollagePreview, loadFrameFonts, renderFrameLayer, slotRadius } from "./photoFrameRender.js";
import { formatFrameDate, placePhoto } from "./photoFrameModel.js";
import { decodeImage } from "./seichiPhotoImage.js";
import { STORY_TITLE_MAX } from "./photoStudioStore.js";

export const STORY_DEFAULT_SECONDS = 4;

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// api：{ store（photoStudioStore）, push(mode, args), objectUrl(blob), isCurrent()（描いている途中で画面が変わっていないか）, videoEnabled, back() }
export async function renderStoryList(content, api) {
  // 【v439 試験中】ストーリーを1本の動画（MP4）にする欄（js/photoStudioLab.js で出した端末だけ）
  const movieSlot = h("div", { class: "ps-panel-slot", id: "ps-story-movie-slot" });
  const stories = await api.store.listStories();
  const works = new Map((await api.store.listWorks()).map((work) => [work.workId, work]));
  if (!api.isCurrent()) return;
  put(
    content,
    h("p", { class: "ps-lead", text: "写真と動画を好きな順に並べて、1日の思い出を作れます。タップで次へ進みます。" }),
    h("button", { type: "button", class: "ps-button", id: "ps-story-new", onclick: () => api.push("storyEdit", {}) }, lineIcon(ICONS.star), "新しいストーリーを作る"),
    stories.length === 0
      ? h("p", { class: "ps-empty", text: "まだストーリーがありません。先に［写真を飾る］などで作品をアルバムに保存してから作ってください。" })
      : h(
          "div",
          { class: "ps-story-list", id: "ps-story-list" },
          stories.map((story) => {
            const first = story.items.map((item) => works.get(item.workId)).find(Boolean);
            return h(
              "div",
              { class: "ps-story-card", dataset: { storyId: story.storyId } },
              first ? h("img", { src: api.objectUrl(first.thumb), alt: "", class: "ps-story-cover" }) : h("span", { class: "ps-story-cover ps-story-cover--empty" }),
              h("span", { class: "ps-story-texts" }, h("b", { text: story.title }), h("small", { text: `${story.date ? `${formatFrameDate(story.date)}・` : ""}${story.items.length}つ` })),
              h(
                "span",
                { class: "ps-story-buttons" },
                h("button", { type: "button", class: "ps-button ps-button--small", text: "見る", dataset: { play: story.storyId }, onclick: () => openStoryPlayer(story, api) }),
                h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", text: "編集", onclick: () => api.push("storyEdit", { storyId: story.storyId }) }),
                api.movieLab ? h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", text: "動画にする", dataset: { movie: story.storyId }, onclick: () => openStoryMovie(story, api, movieSlot) }) : null,
              ),
            );
          }),
        ),
    movieSlot,
  );
}

// 【v439 試験中】ストーリーを動画にする：写真の作品は決めた秒数、動画の作品は動画の長さ（写真と動画を混ぜられる）
async function openStoryMovie(story, api, slot) {
  const movie = await import("./photoStudioMovieExport.js");
  const videoModule = api.videoEnabled ? await import("./photoStudioVideo.js") : null;
  const entries = [];
  for (const item of story.items) {
    const work = await api.store.getWork(item.workId);
    if (!work || (work.kind === "video" && !videoModule)) continue;
    entries.push({ work, seconds: item.seconds || STORY_DEFAULT_SECONDS });
  }
  await movie.openMovieExportPanel(slot, {
    kind: "story",
    title: `「${story.title}」を動画にする`,
    idPrefix: "ps-story-movie",
    size: movie.STORY_MOVIE_SIZE,
    hasVideo: entries.some(({ work }) => work.kind === "video"),
    loadVideo: (blob) => videoModule.loadVideoBlob(blob),
    getSources: async () => {
      const sources = movie.sourcesFromWorks(entries, api.store);
      for (const source of sources) {
        if (source.kind !== "video") continue;
        const record = await api.store.getVideo(source.videoId);
        source.blob = record?.blob ?? new Blob([]);
      }
      return sources;
    },
  });
  slot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

export async function renderStoryEdit(content, api, args = {}) {
  const [works, story] = await Promise.all([api.store.listWorks(), args.storyId ? api.store.getStory(args.storyId) : null]);
  if (!api.isCurrent()) return;
  const usable = works.filter((work) => api.videoEnabled || work.kind !== "video");
  const byId = new Map(usable.map((work) => [work.workId, work]));
  // 【v437】アルバムで選んだ作品から作るとき（args.workIds）は、その順で並べておく
  const preset = !story && Array.isArray(args.workIds) ? args.workIds.filter((workId) => byId.has(workId)).map((workId) => ({ workId, seconds: STORY_DEFAULT_SECONDS })) : null;
  const state = { items: preset ?? (story?.items ?? []).filter((item) => byId.has(item.workId)).map((item) => ({ ...item })) };
  const title = h("input", { type: "text", id: "ps-story-title", maxlength: STORY_TITLE_MAX, value: story?.title ?? "", placeholder: "例：＝LOVE のライブに行った日" });
  const date = h("input", { type: "date", id: "ps-story-date", value: story?.date ?? today() });
  const chosen = h("ol", { class: "ps-story-chosen", id: "ps-story-chosen" });
  const grid = h("div", { class: "ps-grid ps-story-pick", id: "ps-story-pick" });
  const message = h("div", { class: "ps-message-slot", role: "status", "aria-live": "polite", id: "ps-story-message" });
  const drawChosen = () => {
    chosen.replaceChildren(
      ...state.items.map((item, index) => {
        const work = byId.get(item.workId);
        return h(
          "li",
          { class: "ps-story-item" },
          h("img", { src: api.objectUrl(work.thumb), alt: "" }),
          h("span", { class: "ps-story-item-text", text: `${index + 1}. ${work.title || work.eventName || (work.kind === "video" ? "動画" : "写真")}${work.kind === "video" ? "（動画）" : ""}` }),
          h("button", { type: "button", class: "pfe-chip", "aria-label": "前へ", text: "↑", disabled: index === 0, onclick: () => move(index, -1) }),
          h("button", { type: "button", class: "pfe-chip", "aria-label": "後ろへ", text: "↓", disabled: index === state.items.length - 1, onclick: () => move(index, 1) }),
          h("button", { type: "button", class: "pfe-chip", "aria-label": "外す", text: "外す", onclick: () => toggle(item.workId) }),
        );
      }),
    );
    if (state.items.length === 0) chosen.append(h("li", { class: "ps-note", text: "下の作品を押して、見せたい順に選んでください。" }));
    grid.querySelectorAll(".ps-work-tile").forEach((tile) => {
      const index = state.items.findIndex((item) => item.workId === tile.dataset.workId);
      tile.setAttribute("aria-pressed", index >= 0 ? "true" : "false");
      tile.querySelector(".ps-pick-number").textContent = index >= 0 ? String(index + 1) : "";
    });
  };
  const move = (index, direction) => {
    const target = index + direction;
    [state.items[index], state.items[target]] = [state.items[target], state.items[index]];
    drawChosen();
  };
  const toggle = (workId) => {
    const index = state.items.findIndex((item) => item.workId === workId);
    if (index >= 0) state.items.splice(index, 1);
    else state.items.push({ workId, seconds: STORY_DEFAULT_SECONDS });
    drawChosen();
  };
  grid.replaceChildren(
    ...(usable.length === 0
      ? [h("p", { class: "ps-empty", text: "アルバムに作品がありません。先に作品を保存してください。" })]
      : usable.map((work) =>
          h(
            "button",
            { type: "button", class: "ps-work-tile", "aria-pressed": "false", dataset: { workId: work.workId }, onclick: () => toggle(work.workId) },
            h("img", { src: api.objectUrl(work.thumb), alt: work.title || "作品", loading: "lazy" }),
            work.kind === "video" ? h("span", { class: "ps-video-badge", text: "▶" }) : null,
            h("span", { class: "ps-pick-number" }),
            h("span", { class: "ps-work-caption" }, h("b", { text: work.title || work.eventName || "作品" })),
          ),
        )),
  );
  const save = h("button", {
    type: "button",
    class: "ps-button",
    id: "ps-story-save",
    text: "ストーリーを保存",
    onclick: async () => {
      if (state.items.length === 0) {
        message.replaceChildren(h("p", { class: "ps-status is-error", text: "作品を1つ以上選んでください。" }));
        return;
      }
      try {
        const saved = await api.store.saveStory({ storyId: story?.storyId, title: title.value, date: date.value, items: state.items });
        message.replaceChildren(
          h("p", { class: "ps-status is-ok", id: "ps-story-saved", text: "ストーリーを保存しました（この端末の中）。" }),
          h("button", { type: "button", class: "ps-button ps-button--ghost ps-button--small", text: "見る", onclick: () => openStoryPlayer(saved, api) }),
        );
      } catch (error) {
        message.replaceChildren(h("p", { class: "ps-status is-error", text: api.errorText(error) }));
      }
    },
  });
  const remove = story
    ? h("button", {
        type: "button",
        class: "ps-text-button ps-text-button--danger",
        id: "ps-story-delete",
        text: "このストーリーを消す（作品は消えません）",
        onclick: async () => {
          await api.store.removeStory(story.storyId);
          api.back();
        },
      })
    : null;
  put(
    content,
    h("label", { class: "pfe-field" }, h("span", { text: "タイトル" }), title),
    h("label", { class: "pfe-field" }, h("span", { text: "日付" }), date),
    h("p", { class: "pfe-step-label", text: "並べる順（↑↓で入れかえ）" }),
    chosen,
    save,
    message,
    h("p", { class: "pfe-step-label", text: "アルバムの作品から選ぶ" }),
    grid,
    remove,
  );
  drawChosen();
}

// ---- 見る（タップで次へ。写真は数秒・動画は再生） ----
export function openStoryPlayer(story, api) {
  document.getElementById("ps-story-player")?.remove();
  const bars = h("div", { class: "ps-story-bars" });
  const slide = h("div", { class: "ps-story-slide", id: "ps-story-slide" });
  const caption = h("p", { class: "ps-story-caption" });
  const close = h("button", { type: "button", class: "ps-story-close", id: "ps-story-close", "aria-label": "閉じる", text: "×" });
  const prevZone = h("button", { type: "button", class: "ps-story-zone ps-story-zone--prev", id: "ps-story-prev", "aria-label": "前へ" });
  const nextZone = h("button", { type: "button", class: "ps-story-zone ps-story-zone--next", id: "ps-story-next", "aria-label": "次へ" });
  const overlay = h(
    "div",
    { class: "ps-story-player", id: "ps-story-player", role: "dialog", "aria-modal": "true", "aria-label": story.title },
    bars,
    h("p", { class: "ps-story-title", text: story.title }),
    slide,
    caption,
    prevZone,
    nextZone,
    close,
  );
  document.body.append(overlay);
  const state = { index: -1, timer: 0, cleanup: [], closed: false, token: 0 };
  story.items.forEach(() => bars.append(h("span", { class: "ps-story-bar" }, h("i"))));
  const clear = () => {
    clearTimeout(state.timer);
    state.cleanup.splice(0).forEach((fn) => fn());
  };
  const finish = () => {
    if (state.closed) return;
    state.closed = true;
    clear();
    overlay.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (event) => {
    if (event.key === "Escape") finish();
    else if (event.key === "ArrowRight") show(state.index + 1);
    else if (event.key === "ArrowLeft") show(state.index - 1);
  };
  document.addEventListener("keydown", onKey);
  close.addEventListener("click", finish);
  prevZone.addEventListener("click", () => show(Math.max(0, state.index - 1)));
  nextZone.addEventListener("click", () => show(state.index + 1));

  const setBars = (index, running, seconds = 0) => {
    [...bars.children].forEach((bar, i) => {
      const fill = bar.firstChild;
      fill.style.transition = "none";
      fill.style.width = i < index ? "100%" : "0%";
      if (i === index && running) {
        void fill.offsetWidth;
        fill.style.transition = `width ${seconds}s linear`;
        fill.style.width = "100%";
      }
    });
  };

  async function show(index) {
    if (state.closed) return;
    if (index >= story.items.length) {
      finish();
      return;
    }
    clear();
    state.index = index;
    state.token += 1;
    const token = state.token;
    const item = story.items[index];
    const work = await api.store.getWork(item.workId);
    if (token !== state.token || state.closed) return;
    if (!work || (work.kind === "video" && !api.videoEnabled)) {
      show(index + 1);
      return;
    }
    caption.textContent = [work.title, work.eventName, work.date ? formatFrameDate(work.date) : ""].filter(Boolean).join("・");
    slide.replaceChildren(h("p", { class: "ps-story-loading", text: "読み込んでいます…" }));
    try {
      if (work.kind === "video") await showVideo(work, token);
      else await showPhoto(work, token, item.seconds || STORY_DEFAULT_SECONDS);
    } catch {
      if (token === state.token) slide.replaceChildren(h("p", { class: "ps-story-loading", text: "この作品を表示できませんでした。右を押すと次へ進みます。" }));
    }
  }

  async function showPhoto(work, token, seconds) {
    const photos = await Promise.all(work.photoIds.map((id) => api.store.getPhoto(id)));
    const decoded = await Promise.all(photos.map((photo) => decodeImage(new File([photo.blob], "photo.jpg", { type: "image/jpeg" }))));
    state.cleanup.push(() => decoded.forEach((item) => item.release?.()));
    if (token !== state.token) return;
    await loadFrameFonts();
    const canvas = h("canvas", { class: "ps-story-canvas" });
    if (work.kind === "collage") renderCollagePreview(canvas, work.settings, decoded, { maxLong: 1200 });
    else renderFramePreview(canvas, work.settings, decoded[0], { maxLong: 1200 });
    slide.replaceChildren(canvas);
    setBars(state.index, true, seconds);
    state.timer = setTimeout(() => show(state.index + 1), seconds * 1000);
  }

  async function showVideo(work, token) {
    const videoModule = await import("./photoStudioVideo.js");
    const record = await api.store.getVideo(work.videoId);
    if (!record) throw new Error("no video");
    const loaded = await videoModule.loadVideoBlob(record.blob);
    state.cleanup.push(() => loaded.release());
    if (token !== state.token) return;
    let poster = null;
    if (record.poster) {
      try {
        poster = await decodeImage(new File([record.poster], "poster.jpg", { type: "image/jpeg" }));
        state.cleanup.push(() => poster.release?.());
      } catch {
        poster = null;
      }
    }
    if (!poster) poster = { ...videoModule.placeholderPoster(loaded.width, loaded.height) };
    const holder = h("div", { class: "ps-story-video" });
    slide.replaceChildren(holder);
    videoModule.mountMovingCard(holder, { settings: work.settings, poster: { source: poster.source, width: loaded.width, height: loaded.height }, video: loaded.video, renderFrameLayer, placePhoto, slotRadius });
    setBars(state.index, false);
    loaded.video.addEventListener("ended", () => {
      if (token === state.token) show(state.index + 1);
    });
    try {
      await loaded.video.play();
    } catch {
      // 自動で再生できない端末：押して再生（コントロールを出しているので、そのまま押せる）
      holder.append(h("p", { class: "ps-story-loading", text: "▶ を押すと再生します" }));
    }
  }

  show(0);
  return { close: finish, element: overlay, next: () => show(state.index + 1) };
}
