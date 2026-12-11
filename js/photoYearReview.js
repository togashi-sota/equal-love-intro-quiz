// 【v445 photo】1年のふり返り（年間のまとめ）の画面。写真のホームの「思い出」の列の［〇〇年のふり返り］から1回で開く。
// 数えるのは本人がこのアプリに入れた写真・動画と、本人がまとめた「ライブの思い出」だけ（写真の日付から「行った」とは決めない）。
// 写真は参照するだけ（複製しない）。外へ何も送らない。年の切り替えはこの画面の中で（保存しない）。
// ・写真が少ない年でも寂しく見えないように：0件の欄は出さない。少ないときは月の棒の代わりに、その年の写真を全部並べる。
// api：{ loadAllWorks, objectUrl, push, openPlayer, openViewer, pickInput, isCurrent, videoEnabled }
// args：{ year? }（無ければ、写真・動画のあるいちばん新しい年）
import { h, put, setChildren, lineIcon } from "./photoDom.js";
import { yearHighlights, yearsWithMemories, yearSummary } from "./photoMemories.js";

const PLAY_ICON = "M8 5.5v13l10.5-6.5Z";
// これより少ない年は、月の棒をやめて写真を全部並べる（棒がほとんど 0 で寂しく見えないように）
export const YEAR_FEW = 6;
const FAV_MAX = 9;

function dayText(day) {
  const [, m, d] = String(day ?? "").split("-").map(Number);
  return m ? `${m}月${d}日` : "";
}

function groupTitle(group) {
  return group?.live?.title || dayText(group?.day);
}

// 数の並び（0 の項目は出さない）
export function yearStatItems(summary, { videoEnabled = true } = {}) {
  return [
    { id: "photos", label: "写真", value: summary.photos },
    { id: "videos", label: "動画", value: videoEnabled ? summary.videos : 0 },
    { id: "days", label: "思い出の日", value: summary.days },
    { id: "lives", label: "ライブの思い出", value: summary.lives },
    { id: "seichi", label: "聖地の場所", value: summary.seichiSpots },
  ].filter((item) => item.value > 0);
}

export async function renderYearReview(content, api, args = {}) {
  let works = [];
  try {
    works = await api.loadAllWorks();
  } catch {
    works = [];
  }
  if (!api.isCurrent()) return;
  const years = yearsWithMemories(works);
  if (years.length === 0) {
    put(
      content,
      h(
        "div",
        { class: "ps-home-empty ps-year-empty", id: "ps-year-empty" },
        h("p", { class: "ps-home-empty-title", text: "1年のふり返り" }),
        h("p", { class: "ps-note", text: "写真・動画を入れると、月ごとの数・ライブの思い出・お気に入り・その年の最初と最後の思い出が、ここにまとまります。" }),
        api.pickInput("写真・動画を選んで追加", { id: "ps-year-add", className: "ps-hub-button ps-hub-button--primary", accept: api.videoEnabled ? "image/*,video/*" : "image/*", multiple: true, onFiles: (files) => api.push("album", { openAdd: true, files }) }),
      ),
    );
    return;
  }
  let year = years.includes(String(args.year ?? "")) ? String(args.year) : years[0];
  const body = h("div", { class: "ps-year-body", id: "ps-year-body" });
  const yearRow = h("div", { class: "ps-chips ps-year-years", id: "ps-year-years", role: "radiogroup", "aria-label": "ふり返る年" });
  let performances = [];
  let songTitles = new Map();
  const draw = () => {
    setChildren(yearRow, years.length > 1 ? years.map((item) => h("button", { type: "button", class: "ps-chip", role: "radio", "aria-checked": item === year ? "true" : "false", dataset: { year: item }, text: `${item}年`, onclick: () => { year = item; draw(); window.scrollTo?.(0, 0); } })) : null);
    yearRow.hidden = years.length <= 1;
    setChildren(body, yearSections(year, works, api, { performances, songTitles }));
  };
  put(content, yearRow, body);
  draw();
  // セトリ・曲名（ライブの思い出があるときだけ読む）
  if (works.some((work) => work.liveId || (work.eventName || "").trim())) {
    Promise.all([import("./data/setlists.js"), import("./data/songs.js")])
      .then(([setlists, songs]) => {
        if (!api.isCurrent()) return;
        performances = setlists.SETLIST_PERFORMANCES ?? [];
        songTitles = new Map((songs.SONGS ?? []).map((song) => [song.id, song.title]));
        draw();
      })
      .catch(() => {});
  }
}

function yearSections(year, works, api, { performances, songTitles }) {
  const info = yearHighlights(works, year);
  const summary = yearSummary(works, year, performances);
  const list = info.works;
  const photos = [...list].reverse().filter((work) => work.kind !== "video"); // 古い順
  const few = list.length < YEAR_FEW;
  const openGroup = (group) => api.push("album", group.live ? { live: { liveId: group.live.liveId, title: group.live.title, date: group.day, venue: group.live.venue }, memory: true } : { day: group.day, memory: true });
  const thumbButton = (work, all, extra = {}) =>
    h(
      "button",
      { type: "button", class: "ps-hub-thumb ps-year-thumb", dataset: { workId: work.workId }, "aria-label": `${work.kind === "video" ? "動画" : "写真"}を大きく見る`, onclick: () => api.openViewer(all, all.indexOf(work)), ...extra },
      h("img", { src: api.objectUrl(work.thumb), alt: "", decoding: "async", loading: "lazy" }),
      work.kind === "video" ? h("span", { class: "ps-hub-thumb-video", "aria-hidden": "true", text: "▶" }) : null,
    );
  const stats = yearStatItems(summary, { videoEnabled: api.videoEnabled });
  const head = h(
    "section",
    { class: "ps-year-head", id: "ps-year-head", "aria-label": `${year}年のふり返り` },
    h("b", { class: "ps-year-title", id: "ps-year-title", text: `${year}年の思い出` }),
    h("div", { class: "ps-year-stats", id: "ps-year-stats" }, stats.map((item) => h("span", { class: "ps-year-stat", dataset: { stat: item.id } }, h("b", { text: String(item.value) }), h("small", { text: item.label })))),
    list.length > 0
      ? h(
          "div",
          { class: "ps-memory-actions" },
          h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-year-play", onclick: () => api.openPlayer(photos.length > 0 ? photos : [...list].reverse(), photos.length > 0 ? "slideshow" : "videos", `${year}年の思い出`) }, lineIcon(PLAY_ICON), "この年を再生"),
          h("button", { type: "button", class: "pfe-chip", id: "ps-year-album", onclick: () => api.push("album", { year }) }, "アルバムで全部見る"),
        )
      : null,
  );
  const sections = [head];
  // 月ごとの数（少ない年は、写真を全部並べる）
  if (few) {
    const all = [...list];
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-few" },
        h("p", { class: "ps-home-section-title", text: `${year}年の写真・動画` }),
        h("div", { class: "ps-home-grid-row ps-year-grid" }, all.map((work) => thumbButton(work, all))),
        h("p", { class: "ps-note ps-year-hint", id: "ps-year-hint", text: "写真・動画が増えると、月ごとの数やライブの思い出がここに並びます。" }),
      ),
    );
  } else {
    const max = Math.max(1, ...info.months.map((month) => month.total));
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-months" },
        h("p", { class: "ps-home-section-title", text: info.busiestMonth ? `月ごと（いちばん多いのは ${info.busiestMonth}月）` : "月ごと" }),
        h(
          "div",
          { class: "ps-year-bars", role: "list", "aria-label": "月ごとの写真・動画の数" },
          info.months.map((month, index) =>
            h(
              "div",
              { class: `ps-year-bar${month.total === 0 ? " is-zero" : ""}`, role: "listitem", "aria-label": `${index + 1}月 ${month.total}件`, dataset: { month: String(index + 1) } },
              h("small", { class: "ps-year-bar-n", text: month.total > 0 ? String(month.total) : "" }),
              h("span", { class: "ps-year-bar-fill", style: `height:${month.total === 0 ? 2 : Math.max(8, Math.round((month.total / max) * 100))}%` }),
              h("small", { class: "ps-year-bar-m", text: String(index + 1) }),
            ),
          ),
        ),
      ),
    );
  }
  // 最初と最後の思い出
  if (info.first && info.last && !few) {
    const card = (group, label, id) => {
      const cover = group.works.find((work) => work.kind !== "video") ?? group.works[0];
      return h(
        "button",
        { type: "button", class: `ps-home-memory ps-year-edge${group.live ? " is-live" : ""}`, id, onclick: () => openGroup(group) },
        h("img", { src: api.objectUrl(cover.thumb), alt: "", decoding: "async", loading: "lazy" }),
        h("small", { text: label }),
        h("b", { text: groupTitle(group) }),
        h("small", { text: group.live ? `${dayText(group.day)}・${group.works.length}件` : `${group.works.length}件` }), // 日付だけの思い出は、名前が日付なので重ねない
      );
    };
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-edges" },
        h("p", { class: "ps-home-section-title", text: info.first === info.last ? "この年の思い出の日" : "この年の最初と最後" }),
        h("div", { class: "ps-year-edge-row" }, card(info.first, "最初", "ps-year-first"), info.first === info.last ? null : card(info.last, "最後", "ps-year-last")),
      ),
    );
  }
  // ライブの思い出（本人がまとめた公演だけ）
  if (info.lives.length > 0) {
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-lives" },
        h("p", { class: "ps-home-section-title", text: `ライブの思い出（${info.lives.length}）` }),
        h(
          "div",
          { class: "ps-home-memory-row" },
          info.lives.map((group) => {
            const cover = group.works.find((work) => work.kind !== "video") ?? group.works[0];
            return h("button", { type: "button", class: "ps-home-memory is-live", dataset: { day: group.day }, onclick: () => openGroup(group) }, h("img", { src: api.objectUrl(cover.thumb), alt: "", decoding: "async", loading: "lazy" }), h("b", { text: group.live.title }), h("small", { text: `${dayText(group.day)}・${group.works.length}件` }));
          }),
        ),
      ),
    );
  } else if (!few && list.length > 0) {
    sections.push(h("p", { class: "ps-note ps-year-hint", id: "ps-year-lives-hint", text: "ライブの日の写真は、その日の公演の「ライブの思い出」にまとめると、ここに並びます（まとめるかどうかは自由です）。" }));
  }
  // セトリで多かった曲（ライブの思い出が2つ以上・セトリのある公演だけ。2回以上の曲だけ）
  const songs = summary.livesWithSetlist >= 2 ? summary.songs.filter((item) => item.count >= 2 && songTitles.has(item.songId)).slice(0, 5) : [];
  if (songs.length > 0) {
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-songs" },
        h("p", { class: "ps-home-section-title", text: "まとめた公演のセトリで多かった曲" }),
        h("ol", { class: "ps-year-songs" }, songs.map((item) => h("li", { text: `${songTitles.get(item.songId)}（${item.count}公演）` }))),
      ),
    );
  }
  // お気に入り
  if (info.favorites.length > 0 && !few) {
    const favs = info.favorites.slice(0, FAV_MAX);
    sections.push(
      h(
        "section",
        { class: "ps-year-section", id: "ps-year-favs" },
        h("p", { class: "ps-home-section-title", text: `お気に入り（${info.favorites.length}）` }),
        h("div", { class: "ps-home-grid-row ps-year-grid" }, favs.map((work) => thumbButton(work, info.favorites))),
      ),
    );
  }
  return sections;
}
