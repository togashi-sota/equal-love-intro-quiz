// 【v444 photo】思い出のページの上の部分（ライブの思い出・日ごとの思い出）。
// 思い出アルバムの「この公演」「この日」の一覧の上に出す。写真は写さない（同じ作品を参照するだけ）。
// ・ライブ：公演名・日付・会場・枚数／［▶ 再生］（はじめに公演名を大きく出すオープニング）／［♪ 曲を流して見る］／［記念カードを作る］／セトリ（アプリのデータにある日だけ）／感想（任意）
// ・日：日付・枚数／［▶ 再生］／その日に公演があれば「この公演の思い出にする？」
// どれも入力は任意。曲はこの端末に取り込んだ音源だけ・アプリの中で聴くだけ（曲付きの動画の書き出し・共有はしない）。
import { h, setChildren, lineIcon } from "./photoDom.js";
import { formatDayHeading } from "./photoStudioAlbum.js";
import { noteKey, readLiveNote, writeLiveNote, setlistFor, memoryDay, memoryGroups, firstLiveSuggestion, liveLinkTargets } from "./photoMemories.js";
import * as memoriesModule from "./photoMemories.js";

const PLAY_ICON = "M8 5.5v13l10.5-6.5Z";
const OPENING_MS = 2200;

// 公演名・日付を大きく出してから再生する（オープニング風）。画面を押すと飛ばす
export function showOpening({ title, sub }, then, doc = document) {
  const layer = h("div", { class: "ps-opening", id: "ps-opening", role: "dialog", "aria-label": `${title} の思い出を再生します` }, h("small", { text: "MEMORIES" }), h("b", { text: title }), sub ? h("span", { text: sub }) : null);
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    layer.remove();
    then();
  };
  layer.addEventListener("click", go);
  doc.body.append(layer);
  setTimeout(go, OPENING_MS);
  return go;
}

export function renderMemoryHead(slot, { focus, works, api, openPlayer, playerItems, loadPlayer, suggestCard, showFavorites }) {
  const list = works();
  const photos = list.filter((work) => work.kind !== "video");
  const videos = list.length - photos.length;
  const days = [...new Set(list.map(memoryDay))].sort();
  const day = focus.type === "day" ? focus.id : /^\d{4}-\d{2}-\d{2}$/.test(focus.date || "") ? focus.date : days.length === 1 ? days[0] : "";
  const isLive = focus.type === "live";
  const sub = [day ? formatDayHeading(day) : "", isLive ? focus.venue : ""].filter(Boolean).join("・");
  const playList = photos.length > 0 ? photos : list;
  const playMode = photos.length > 0 ? "slideshow" : "videos";
  const status = h("p", { class: "ps-status", role: "status", "aria-live": "polite" });
  const play = () => {
    if (playList.length === 0) return;
    if (isLive) showOpening({ title: focus.title, sub }, () => openPlayer(playList, playMode));
    else openPlayer(playList, playMode);
  };
  const musicSlot = h("div", { class: "ps-memory-music", id: "ps-memory-music", hidden: true });
  const musicButton = h("button", { type: "button", class: "pfe-chip", id: "ps-memory-music-open", hidden: true, "aria-expanded": "false" }, "♪ 曲を流して見る");
  const favCount = list.filter((work) => work.favorite).length;
  // 【v446 photo2】公演を自分で選ぶ・変える・外す（［ちがう］を押したあとでも。撮影日から「行った」とは決めない）
  // 【v447 photo3】付ける・外すのは「その日」の作品だけ（ホームの「10/15（木）の50件」と同じ数）。別の日の写真・別の公演を付けた写真は変えない
  const linkedWork = list.find((work) => (!day || memoryDay(work) === day) && (work.liveId || (work.eventName || "").trim()));
  const currentLive = isLive ? { title: focus.title, liveId: focus.id || "", venue: focus.venue || "" } : linkedWork ? { title: (linkedWork.eventName || "").trim(), liveId: linkedWork.liveId || "", venue: linkedWork.placeName || "" } : null;
  // ライブ履歴の［この公演のアルバム］（strictDay: false）は、その公演の写真を日でしぼらずに全部（一覧と同じ数）
  const wholeLive = isLive && focus.strictDay === false;
  const targets = liveLinkTargets(list, { day: wholeLive ? "" : day, current: currentLive });
  const linkTargets = targets.ids;
  const goAfterLink = ({ choice }) => {
    const go = api.replace ?? api.push;
    if (choice) go("album", { live: { liveId: choice.liveId, title: choice.title, date: day || choice.date, venue: choice.venue }, memory: true });
    else if (day) go("album", { day, memory: true });
    else go("album", {});
  };
  const pickLive = () =>
    import("./photoLivePicker.js")
      .then((module) => module.openLivePicker({ workIds: linkTargets, works: list, kept: targets.kept, day: wholeLive ? "" : day, scope: wholeLive ? "この公演" : "", current: currentLive, updateWorks: (ids, fields) => api.store.updateWorks(ids, fields), onDone: goAfterLink }))
      .catch(() => {
        status.textContent = "公演を選ぶ画面を開けませんでした。";
      });
  const linkButton =
    linkTargets.length > 0 && api.store?.updateWorks
      ? h("button", { type: "button", class: "pfe-chip ps-memory-link", id: "ps-memory-link", onclick: pickLive }, currentLive ? "公演を変える・外す" : "公演を選ぶ")
      : null;
  const head = h(
    "section",
    { class: `ps-memory-head${isLive ? " is-live" : ""}`, id: "ps-memory-card", "aria-label": isLive ? "ライブの思い出" : "この日の思い出" },
    h("small", { class: "ps-memory-kicker", text: isLive ? "ライブの思い出" : "この日の思い出" }),
    h("b", { class: "ps-memory-title", id: "ps-memory-title", text: isLive ? focus.title : day ? formatDayHeading(day) : focus.title }),
    h("p", { class: "ps-memory-sub", id: "ps-memory-sub" }, isLive && sub ? h("span", { text: sub }) : null, h("span", { class: "ps-memory-count", text: `写真 ${photos.length}${videos ? `・動画 ${videos}` : ""}` })),
    h(
      "div",
      { class: "ps-memory-actions" },
      playList.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-memory-play", onclick: play }, lineIcon(PLAY_ICON), "再生") : null,
      musicButton,
      isLive ? h("button", { type: "button", class: "pfe-chip", id: "ps-memory-card-make", onclick: () => api.push("create", { source: "live", template: "live-card", fields: { liveId: focus.id || "", liveTitle: focus.title, venue: focus.venue || "", date: day }, photo: null }) }, "記念カードを作る") : null,
      favCount > 0 ? h("button", { type: "button", class: "pfe-chip", id: "ps-memory-fav", onclick: () => showFavorites?.() }, `♡ お気に入り ${favCount}`) : null,
      linkButton,
    ),
    musicSlot,
  );
  setChildren(slot, head);

  // 曲を流して見る：端末に曲があるときだけボタンを出す（その公演のセトリの曲を先に）
  let perf = null;
  const setlistReady = isLive
    ? import("./data/setlists.js")
        .then((module) => {
          perf = setlistFor({ liveId: focus.id, title: focus.title, date: day }, module.SETLIST_PERFORMANCES);
          return perf;
        })
        .catch(() => null)
    : Promise.resolve(null);
  setlistReady
    .then(async () => {
      if (photos.length === 0) return;
      const { songsOnDevice } = await import("./photoMusic.js");
      const songs = await songsOnDevice((perf?.items ?? []).map((item) => item.songId).filter(Boolean));
      if (songs.length === 0 || !slot.isConnected) return;
      musicButton.hidden = false;
      musicButton.addEventListener("click", () => openMusic(songs));
    })
    .catch(() => {});
  const openMusic = async (songs) => {
    const open = musicSlot.hidden;
    musicSlot.hidden = !open;
    musicButton.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open || musicSlot.childElementCount > 0) return;
    const music = await import("./photoMusic.js");
    music.preparePhotoMusic(); // 【v446 photo2】ほかの音を止める調整役を、押す前に読んでおく
    const select = h(
      "select",
      { class: "pfe-select ps-round-select", id: "ps-memory-song", "aria-label": "流す曲" },
      songs.some((song) => song.inSetlist) ? h("optgroup", { label: "この公演のセトリ" }, songs.filter((song) => song.inSetlist).map((song) => h("option", { value: song.id, text: song.title }))) : null,
      h("optgroup", { label: songs.some((song) => song.inSetlist) ? "ほかの曲" : "この端末の曲" }, songs.filter((song) => !song.inSetlist).map((song) => h("option", { value: song.id, text: song.title }))),
    );
    let blob = null;
    let loading = null;
    const prepare = () => {
      blob = null;
      const id = select.value;
      loading = music.loadSongBlob(id).then((value) => {
        if (select.value === id) blob = value;
        return value;
      });
    };
    select.addEventListener("change", prepare);
    prepare();
    let playerModule = null;
    loadPlayer()
      .then((module) => (playerModule = module))
      .catch(() => {});
    const go = h("button", {
      type: "button",
      class: "ps-button ps-button--small",
      id: "ps-memory-song-play",
      onclick: async () => {
        if (!blob) await loading; // 読み終わっていなければ待つ（iPhone では音が出ないことがある → 下の知らせ）
        if (!playerModule || !blob) {
          status.textContent = "曲を読み込めませんでした。もう一度押してください。";
          return;
        }
        // 押した処理の中で、待たずに曲を流す（iPhone の「押したときだけ音を出せる」決まりのため）
        const bgm = music.playSongBlob(blob);
        // 【v446 photo2】写真を一時停止したら曲も止める（画面が隠れたときも）。戻っても勝手に再開しない（［再生］を押したときだけ）
        playerModule.openMemoryPlayer({ items: playerItems(photos), mode: "slideshow", startIndex: 0, title: focus.title, onPlayingChange: (playing) => (playing ? bgm?.resume() : bgm?.pause()), onClose: () => bgm?.stop() });
        if (!bgm) status.textContent = "曲を流せませんでした（写真はそのまま見られます）。";
      },
    }, "この曲を流して再生");
    setChildren(musicSlot, h("label", { class: "ps-memory-song-row" }, h("span", { text: "流す曲" }), select), go, h("p", { class: "ps-note", text: "この端末に取り込んだ曲を、アプリの中で聴きながら見るだけです（曲を付けた動画の書き出し・共有はしません）。写真だけを流します。" }));
  };

  if (isLive) {
    // セトリ：アプリのデータに、その日の公演のセトリがあるときだけ（無い日は推測しない）
    const setlistBox = h("details", { class: "ps-about ps-memory-setlist", id: "ps-memory-setlist" });
    // 感想（任意・この端末だけ）
    const key = noteKey(focus.id, focus.title, day);
    const noteStatus = h("small", { class: "ps-memory-note-status", id: "ps-memory-note-status", "aria-live": "polite" });
    const note = h("textarea", { class: "ps-memory-note-input", id: "ps-memory-note", rows: 3, maxlength: 600, placeholder: "よかった曲・MC・一緒に行った人など（書かなくてもOK）" });
    note.value = readLiveNote(key);
    let timer = 0;
    note.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        noteStatus.textContent = writeLiveNote(key, note.value) ? "保存しました（この端末だけ）" : "保存できませんでした（端末の空きが足りない可能性があります）。書いた文はこの画面に残っています。";
      }, 500);
    });
    const noteBox = h("details", { class: "ps-about ps-memory-notebox", id: "ps-memory-notebox", open: note.value ? true : undefined }, h("summary", { text: note.value ? "感想・メモ" : "感想・メモを書く（任意）" }), note, noteStatus);
    head.append(setlistBox, noteBox, status);
    setlistReady.then(async (found) => {
      if (!found) {
        // 【v445】ライブ履歴の公演ではない（名前だけ・公式の予定のお話し会など）ときは、セトリの話をしない
        if (!focus.id) {
          setlistBox.remove();
          return;
        }
        setlistBox.replaceWith(h("p", { class: "ps-note ps-memory-nosetlist", id: "ps-memory-nosetlist", text: day ? "この日のセトリは、アプリのデータにまだありません。" : "日付が分からないため、セトリは出していません。" }));
        return;
      }
      const songs = await import("./data/songs.js").then((module) => new Map(module.SONGS.map((song) => [song.id, song.title]))).catch(() => new Map());
      const items = (found.items ?? []).filter((item) => !item.referenceOnly);
      setChildren(
        setlistBox,
        h("summary", { text: `セトリ（${items.length}曲${found.completeness === "full" ? "" : "・判明している曲だけ"}）` }),
        h("ol", { class: "ps-memory-setlist-items" }, items.map((item) => h("li", { text: item.songId === "overture" ? "Overture" : songs.get(item.songId) ?? item.title ?? "" }))),
      );
    });
    return;
  }
  head.append(status);
  // 日の思い出：公演が入っていなくて、同じ日に公演があれば、まとめるかを聞く
  if (day && !list.some((work) => work.liveId || (work.eventName || "").trim()) && suggestCard) {
    // 【v445】カレンダーの小さなイベント（公式の予定）も候補に
    firstLiveSuggestion(memoryGroups(list))
      .then((need) => {
        if (need && need.group.day === day && slot.isConnected) head.append(suggestCard(need, memoriesModule));
      })
      .catch(() => {});
  }
}
