// 【v441】写真のホーム（推しフォトスタジオのいちばん上）を「イコラブとの思い出を、残して・飾って・楽しむ」で作り直した（2026-12-07）。
// 本人の iPhone のスクショ（v439）：大きなライブ記念カードの見本が上にあり、何をする場所か（保存？加工？アルバム？動画？）が初見で分からなかった。
// ・ホーム：写真・動画を「残す（思い出アルバム）」「飾る」「楽しむ（再生）」の3つを、初めの画面の中で見せる。
// ・大きな完成例の見本は「飾る」の画面（decorateHome）へ移した。再生の入口は「楽しむ」（play）にまとめた。
// ・ホームの構成は案 A・B・C を試作して比べた（C:\EqualLove-ai-lab\v441\photo-ux\NOTES.md）。採用しなかった案のコードは残さない（比べ用の写しは proto\）。
// 中身は開いたときだけ読む（js/photoStudioScreen.js の render から呼ぶ）。DOM の部品は js/photoDom.js。
import { h, put, setChildren, lineIcon, ICONS } from "./photoDom.js";

// 線の絵（ホームの3つの入口）。ICONS にない形だけここで持つ
const PLAY_ICON = "M8 5.5v13l10.5-6.5Z";
const SPARKLE_ICON = "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z";

// 再生の種類（memoryPlayer の mode）と、ボタンの名前
export const PLAY_MODES = Object.freeze([
  { mode: "slideshow", label: "スライドショー", unit: "写真", sub: "写真を順番に大きく" },
  { mode: "videos", label: "動画を続けて再生", unit: "動画", sub: "動画だけを1本ずつ続けて" },
  { mode: "mixed", label: "写真と動画をまぜて再生", unit: "写真・動画", sub: "撮った順に、写真も動画も" },
]);

// その一覧で使える再生の種類（写真が無ければスライドショーは出さない など）
export function playableModes(works, { videoEnabled = true } = {}) {
  const photos = works.filter((work) => work.kind !== "video").length;
  const videos = videoEnabled ? works.filter((work) => work.kind === "video").length : 0;
  return PLAY_MODES.filter((item) => (item.mode === "slideshow" ? photos > 0 : item.mode === "videos" ? videos > 0 : photos > 0 && videos > 0)).map((item) => ({
    ...item,
    count: item.mode === "slideshow" ? photos : item.mode === "videos" ? videos : photos + videos,
  }));
}

// その種類で再生する並び：写真だけ／動画だけ／両方（撮った順＝古い順。一覧は新しい順なので逆にする）
export function worksForMode(works, mode) {
  if (mode === "slideshow") return works.filter((work) => work.kind !== "video");
  if (mode === "videos") return works.filter((work) => work.kind === "video");
  return [...works].reverse();
}

function countText(works, videoEnabled) {
  const videos = works.filter((work) => work.kind === "video").length;
  return `写真 ${works.length - videos}${videoEnabled ? `・動画 ${videos}` : ""}`;
}

// ---- ホーム ----
// api：{ push(mode, args), pickInput(text, opts), startFromFiles(files, opts), objectUrl(blob), isCurrent(), loadAllWorks() → Promise<works（新しい順）>,
//        videoEnabled, storyEnabled, openPlayer(works, mode, title), openViewer(list, index), aboutStudio(), takePhotoInput() }
export function renderPhotoHome(content, api) {
  const accept = api.videoEnabled ? "image/*,video/*" : "image/*";
  // 残す：思い出アルバム（最近の写真・動画を小さく。押すとアルバム）
  const strip = h("div", { class: "ps-hub-strip", id: "ps-hub-strip", hidden: true });
  const keepCount = h("small", { class: "ps-hub-count", id: "ps-home-album-count", text: "写真・動画を、ひとつの場所に" });
  const keepEmpty = h("p", { class: "ps-hub-empty", id: "ps-hub-keep-empty", text: "ライブや聖地の写真・動画を、選ぶだけでまとめて保存できます。" });
  const keep = h(
    "section",
    { class: "ps-hub ps-hub--keep", id: "ps-hub-keep", "aria-labelledby": "ps-hub-keep-title" },
    h(
      "button",
      { type: "button", class: "ps-hub-head", id: "ps-home-album-open", onclick: () => api.push("album", {}) },
      h("span", { class: "ps-hub-icon" }, lineIcon(ICONS.book)),
      h("span", { class: "ps-hub-titles" }, h("b", { id: "ps-hub-keep-title", text: "思い出アルバム" }), keepCount),
      h("span", { class: "ps-hub-go", text: "見る ›" }),
    ),
    strip,
    keepEmpty,
    h(
      "div",
      { class: "ps-hub-actions" },
      api.pickInput("写真・動画を追加", { id: "ps-home-add-files", className: "ps-hub-button ps-hub-button--primary", accept, multiple: true, icon: h("span", { class: "ps-hub-plus", "aria-hidden": "true", text: "＋" }), onFiles: (files) => api.push("album", { openAdd: true, files }) }),
    ),
  );
  // 飾る：見本は「飾る」の画面で大きく。ここは1行で何ができるかだけ
  const decorate = h(
    "button",
    { type: "button", class: "ps-hub ps-hub--row ps-hub--decorate", id: "ps-hub-decorate", onclick: () => api.push("decorateHome", {}) },
    h("span", { class: "ps-hub-icon ps-hub-icon--decorate" }, lineIcon(ICONS.heart)),
    h("span", { class: "ps-hub-titles" }, h("b", { text: "写真をかわいく飾る" }), h("small", { text: "推しカラー・ライブ記念カード・聖地巡礼カード・まとめ" })),
    h("span", { class: "ps-hub-go", "aria-hidden": "true", text: "›" }),
  );
  // 楽しむ：再生（写真・動画があるときはすぐ再生できるボタン。無いときは「入れると再生できます」）
  const playButtons = h("div", { class: "ps-hub-actions ps-hub-actions--play", id: "ps-hub-play-buttons" });
  const playNote = h("small", { class: "ps-hub-count", id: "ps-hub-play-note", text: "スライドショー・動画の連続再生" });
  const play = h(
    "section",
    { class: "ps-hub ps-hub--play", id: "ps-hub-play", "aria-labelledby": "ps-hub-play-title" },
    h(
      "button",
      { type: "button", class: "ps-hub-head", id: "ps-hub-play-open", onclick: () => api.push("play", {}) },
      h("span", { class: "ps-hub-icon ps-hub-icon--play" }, lineIcon(PLAY_ICON)),
      h("span", { class: "ps-hub-titles" }, h("b", { id: "ps-hub-play-title", text: "思い出を再生する" }), playNote),
      h("span", { class: "ps-hub-go", text: "›" }),
    ),
    playButtons,
  );
  put(
    content,
    h("p", { class: "ps-lead ps-concept ps-home-lead", id: "ps-concept" }, "イコラブとの思い出を、", h("b", { text: "残して・飾って・楽しむ" })),
    keep,
    decorate,
    play,
    h(
      "div",
      { class: "ps-home-tools", id: "ps-top-more" },
      api.pickInput("写真を撮る", { id: "ps-take-photo", className: "ps-home-tool", capture: "environment", icon: lineIcon(ICONS.photo), onFiles: (files) => api.startFromFiles(files) }),
      api.storyEnabled ? h("button", { type: "button", class: "ps-home-tool", id: "ps-open-stories", onclick: () => api.push("stories", {}) }, lineIcon(ICONS.star), "ストーリー") : null,
      h("button", { type: "button", class: "ps-home-tool", id: "ps-open-backup", onclick: () => api.push("backup", {}) }, lineIcon(ICONS.download), "バックアップ"),
    ),
    api.aboutStudio(),
  );
  api
    .loadAllWorks()
    .then((works) => {
      if (!api.isCurrent()) return;
      if (works.length === 0) {
        setChildren(playButtons, h("p", { class: "ps-hub-empty", id: "ps-hub-play-empty", text: "写真・動画を入れると、ここからすぐ再生できます。" }));
        return;
      }
      keepEmpty.hidden = true;
      keepCount.textContent = countText(works, api.videoEnabled);
      strip.hidden = false;
      const shown = works.slice(0, 4);
      setChildren(
        strip,
        shown.map((work, index) =>
          h(
            "button",
            { type: "button", class: "ps-hub-thumb", dataset: { workId: work.workId }, "aria-label": `${work.kind === "video" ? "動画" : "写真"}を大きく見る`, onclick: () => api.openViewer(works, index) },
            h("img", { src: api.objectUrl(work.thumb), alt: "", decoding: "async" }),
            work.kind === "video" ? h("span", { class: "ps-hub-thumb-video", "aria-hidden": "true", text: "▶" }) : null,
          ),
        ),
        works.length > shown.length ? h("button", { type: "button", class: "ps-hub-thumb ps-hub-thumb--more", id: "ps-hub-more", onclick: () => api.push("album", {}) }, h("b", { text: `+${works.length - shown.length}` }), h("small", { text: "すべて" })) : null,
      );
      const modes = playableModes(works, { videoEnabled: api.videoEnabled });
      playNote.textContent = modes.map((item) => item.label).join("・");
      setChildren(
        playButtons,
        modes
          .filter((item) => item.mode !== "mixed")
          .map((item) =>
            h("button", { type: "button", class: "ps-hub-button ps-play-quick", id: `ps-hub-play-${item.mode}`, onclick: () => api.openPlayer(worksForMode(works, item.mode), item.mode, "思い出アルバム") }, lineIcon(PLAY_ICON), item.mode === "slideshow" ? "スライドショー" : "動画を続けて"),
          ),
        modes.some((item) => item.mode === "mixed") ? h("button", { type: "button", class: "ps-hub-button ps-hub-button--ghost", id: "ps-hub-play-more", onclick: () => api.push("play", {}) }, "まぜて再生・そのほか") : null,
      );
    })
    .catch(() => {});
}

// ---- 飾る（完成例を大きく → 写真を選ぶ） ----
// api：{ push, pickInput, startFromFiles, makeShowcase(), objectUrl, loadStudioWorks() → Promise<作品（新しい順）>, hasSeichiPhotos, videoEnabled, isCurrent }
export function renderDecorateHome(content, api) {
  const recent = h("div", { class: "ps-recent", id: "ps-recent", hidden: true });
  put(
    content,
    h("p", { class: "ps-lead", id: "ps-decorate-lead", text: "写真を選ぶだけで、すぐにかわいく完成します。文字や色は、あとから自由に。" }),
    api.makeShowcase().element,
    h(
      "div",
      { class: "ps-main-actions", id: "ps-main-actions" },
      api.pickInput("写真・動画を選んで飾る", {
        id: "ps-pick-photo",
        className: "ps-main ps-main--primary",
        accept: api.videoEnabled ? "image/*,video/*" : "image/*",
        multiple: true,
        icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.images)),
        sub: "1枚でも、2〜4枚を並べても",
        onFiles: (files) => api.startFromFiles(files),
      }),
      h(
        "div",
        { class: "ps-main-row" },
        h("button", { type: "button", class: "ps-main ps-main--sub", id: "ps-decorate-from-album", onclick: () => api.push("album", { pickFor: "decorate" }) }, h("span", { class: "ps-main-icon" }, lineIcon(ICONS.book)), h("span", { text: "アルバムから選ぶ" })),
        api.pickInput("写真を撮る", { id: "ps-decorate-take-photo", className: "ps-main ps-main--sub", capture: "environment", icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.photo)), onFiles: (files) => api.startFromFiles(files) }),
      ),
      api.hasSeichiPhotos() ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-seichi-pick", onclick: () => api.push("seichiPick", {}) }, lineIcon(ICONS.photo), "聖地巡礼で撮った写真から飾る") : null,
    ),
    recent,
  );
  api
    .loadStudioWorks()
    .then((works) => {
      const decorated = works.filter((work) => work.kind !== "plain");
      if (!api.isCurrent() || decorated.length === 0) return;
      recent.hidden = false;
      setChildren(
        recent,
        h("p", { class: "pfe-step-label", text: "飾った作品" }),
        h(
          "div",
          { class: "ps-recent-strip", id: "ps-recent-strip" },
          decorated.slice(0, 8).map((work) =>
            h(
              "button",
              { type: "button", class: "ps-recent-item", dataset: { workId: work.workId }, "aria-label": work.title || work.eventName || "作品", onclick: () => api.push("work", { workId: work.workId }) },
              h("img", { src: api.objectUrl(work.thumb), alt: "", loading: "lazy" }),
              work.kind === "video" ? h("span", { class: "ps-video-badge", text: "▶" }) : null,
            ),
          ),
        ),
      );
    })
    .catch(() => {});
}

// ---- 楽しむ（再生）：どれを・どう再生するか ----
// api：{ push, loadAllWorks, listAlbums() → Promise<albums>, workInAlbum(work, albumId), openPlayer, videoEnabled, storyEnabled, isCurrent }
// args：{ albumId? }（はじめに選んでおくアルバム）
export async function renderPlayHome(content, api, args = {}) {
  let works = [];
  let albums = [];
  try {
    [works, albums] = await Promise.all([api.loadAllWorks(), api.listAlbums()]);
  } catch {
    works = [];
  }
  if (!api.isCurrent()) return;
  let source = typeof args.albumId === "string" ? args.albumId : "all";
  const sourceRow = h("div", { class: "ps-chips ps-play-sources", role: "radiogroup", "aria-label": "どの写真・動画を再生するか", id: "ps-play-sources" });
  const list = h("div", { class: "ps-play-list", id: "ps-play-list" });
  const sources = () => [
    { id: "all", name: "すべて", works },
    ...(works.some((work) => work.favorite) ? [{ id: "fav", name: "お気に入り", works: works.filter((work) => work.favorite) }] : []),
    ...albums.map((album) => ({ id: album.albumId, name: album.name, works: works.filter((work) => api.workInAlbum(work, album.albumId)) })).filter((item) => item.works.length > 0),
  ];
  const draw = () => {
    const all = sources();
    if (!all.some((item) => item.id === source)) source = "all";
    const current = all.find((item) => item.id === source);
    setChildren(
      sourceRow,
      all.map((item) => h("button", { type: "button", class: "ps-chip", role: "radio", "aria-checked": item.id === source ? "true" : "false", dataset: { source: item.id }, text: `${item.name}（${item.works.length}）`, onclick: () => { source = item.id; draw(); } })),
    );
    const modes = playableModes(current.works, { videoEnabled: api.videoEnabled });
    setChildren(
      list,
      modes.length === 0
        ? h("p", { class: "ps-empty", id: "ps-play-empty" }, "まだ写真・動画がありません。", h("button", { type: "button", class: "ps-text-button", id: "ps-play-add", text: "思い出アルバムに追加する", onclick: () => api.push("album", {}) }))
        : modes.map((item) =>
            h(
              "button",
              { type: "button", class: "ps-play-card", id: `ps-play-${item.mode}`, onclick: () => api.openPlayer(worksForMode(current.works, item.mode), item.mode, current.id === "all" ? "思い出アルバム" : current.name) },
              h("span", { class: "ps-hub-icon ps-hub-icon--play" }, lineIcon(PLAY_ICON)),
              h("span", { class: "ps-hub-titles" }, h("b", { text: item.label }), h("small", { text: `${item.sub}（${item.unit} ${item.count}）` })),
            ),
          ),
    );
  };
  draw();
  put(
    content,
    h("p", { class: "ps-lead", text: "アルバムの写真・動画を、大きな画面で続けて見られます。" }),
    h("p", { class: "pfe-step-label", text: "どれを再生する？" }),
    sourceRow,
    list,
    h("p", { class: "ps-note", id: "ps-play-settings-note", text: "再生中に［設定］で、写真を見せる時間・ランダム・くり返し・順番を変えられます。選んだものだけ再生したいときは、思い出アルバムで［選ぶ］→［再生］。" }),
    api.storyEnabled
      ? h(
          "button",
          { type: "button", class: "ps-hub ps-hub--row", id: "ps-play-stories", onclick: () => api.push("stories", {}) },
          h("span", { class: "ps-hub-icon" }, lineIcon(SPARKLE_ICON)),
          h("span", { class: "ps-hub-titles" }, h("b", { text: "推し活ストーリー" }), h("small", { text: "写真を選んで並べ、1日の思い出を短い話にして見る" })),
          h("span", { class: "ps-hub-go", "aria-hidden": "true", text: "›" }),
        )
      : null,
  );
}

// ---- 【試作・案B】アルバムが主役（最近の写真・動画を大きく並べ、飾る・再生はその下）。比べるための案（?photoHome=B） ----
export function renderPhotoHomeB(content, api) {
  const accept = api.videoEnabled ? "image/*,video/*" : "image/*";
  const grid = h("div", { class: "ps-homeb-grid", id: "ps-homeb-grid" });
  const count = h("small", { class: "ps-hub-count", id: "ps-home-album-count", text: "写真・動画を、ひとつの場所に" });
  const playRow = h("div", { class: "ps-hub-actions ps-hub-actions--play", id: "ps-hub-play-buttons" });
  put(
    content,
    h("p", { class: "ps-lead ps-concept ps-home-lead", id: "ps-concept" }, "イコラブとの思い出を、", h("b", { text: "残して・飾って・楽しむ" })),
    h(
      "section",
      { class: "ps-homeb-album", id: "ps-hub-keep" },
      h(
        "div",
        { class: "ps-homeb-head" },
        h("button", { type: "button", class: "ps-homeb-title", id: "ps-home-album-open", onclick: () => api.push("album", {}) }, h("b", { text: "思い出アルバム" }), count, h("span", { class: "ps-hub-go", text: "すべて ›" })),
        api.pickInput("追加", { id: "ps-home-add-files", className: "ps-hub-button ps-hub-button--primary ps-homeb-add", accept, multiple: true, icon: h("span", { class: "ps-hub-plus", "aria-hidden": "true", text: "＋" }), onFiles: (files) => api.push("album", { openAdd: true, files }) }),
      ),
      grid,
      playRow,
    ),
    h(
      "button",
      { type: "button", class: "ps-hub ps-hub--row ps-hub--decorate", id: "ps-hub-decorate", onclick: () => api.push("decorateHome", {}) },
      h("span", { class: "ps-hub-icon ps-hub-icon--decorate" }, lineIcon(ICONS.heart)),
      h("span", { class: "ps-hub-titles" }, h("b", { text: "写真をかわいく飾る" }), h("small", { text: "推しカラー・ライブ記念カード・聖地巡礼カード・まとめ" })),
      h("span", { class: "ps-hub-go", "aria-hidden": "true", text: "›" }),
    ),
    h(
      "div",
      { class: "ps-home-tools", id: "ps-top-more" },
      api.pickInput("写真を撮る", { id: "ps-take-photo", className: "ps-home-tool", capture: "environment", icon: lineIcon(ICONS.photo), onFiles: (files) => api.startFromFiles(files) }),
      api.storyEnabled ? h("button", { type: "button", class: "ps-home-tool", id: "ps-open-stories", onclick: () => api.push("stories", {}) }, lineIcon(ICONS.star), "ストーリー") : null,
      h("button", { type: "button", class: "ps-home-tool", id: "ps-open-backup", onclick: () => api.push("backup", {}) }, lineIcon(ICONS.download), "バックアップ"),
    ),
    api.aboutStudio(),
  );
  api
    .loadAllWorks()
    .then((works) => {
      if (!api.isCurrent()) return;
      if (works.length === 0) {
        setChildren(grid, h("div", { class: "ps-homeb-empty", id: "ps-hub-keep-empty" }, h("b", { text: "まだ写真・動画がありません" }), h("span", { text: "右上の［＋ 追加］で、ライブや聖地の写真・動画を選ぶだけでまとめて保存できます。" })));
        return;
      }
      count.textContent = countText(works, api.videoEnabled);
      const shown = works.slice(0, 9);
      setChildren(
        grid,
        shown.map((work, index) =>
          h(
            "button",
            { type: "button", class: "ps-hub-thumb", dataset: { workId: work.workId }, "aria-label": `${work.kind === "video" ? "動画" : "写真"}を大きく見る`, onclick: () => (index === shown.length - 1 && works.length > shown.length ? api.push("album", {}) : api.openViewer(works, index)) },
            h("img", { src: api.objectUrl(work.thumb), alt: "", decoding: "async" }),
            work.kind === "video" ? h("span", { class: "ps-hub-thumb-video", "aria-hidden": "true", text: "▶" }) : null,
            index === shown.length - 1 && works.length > shown.length ? h("span", { class: "ps-homeb-more", text: `+${works.length - shown.length + 1}` }) : null,
          ),
        ),
      );
      const modes = playableModes(works, { videoEnabled: api.videoEnabled });
      setChildren(
        playRow,
        modes.map((item) => h("button", { type: "button", class: "ps-hub-button ps-play-quick", id: `ps-hub-play-${item.mode}`, onclick: () => api.openPlayer(worksForMode(works, item.mode), item.mode, "思い出アルバム") }, lineIcon(PLAY_ICON), item.mode === "slideshow" ? "スライドショー" : item.mode === "videos" ? "動画を続けて" : "まぜて再生")),
      );
    })
    .catch(() => {});
}
