// 【v444 photo】思い出のページの上の部分（ライブの思い出・日ごとの思い出）。
// 思い出アルバムの「この公演」「この日」の一覧の上に出す。写真は写さない（同じ作品を参照するだけ）。
// ・ライブ：公演名・日付・会場・枚数／［▶ 再生］（はじめに公演名を大きく出すオープニング）／［♪ 曲を流して見る］／［記念カードを作る］／セトリ（アプリのデータにある日だけ）／感想（任意）
// ・日：日付・枚数／［▶ 再生］／その日に公演があれば「この公演の思い出にする？」
// どれも入力は任意。曲はこの端末に取り込んだ音源だけ・アプリの中で聴くだけ（曲付きの動画の書き出し・共有はしない）。
import { h, setChildren, lineIcon } from "./photoDom.js";
import { formatDayHeading } from "./photoStudioAlbum.js";
import { noteKey, readLiveNote, readLiveNoteHeld, writeLiveNote, setlistFor, memoryDay, memoryGroups, firstLiveSuggestion, liveLinkTargets } from "./photoMemories.js";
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

export function renderMemoryHead(slot, { focus, works, api, openPlayer, playerItems, loadPlayer, suggestCard, showFavorites, orderedWorks }) {
  const list = works();
  const photos = list.filter((work) => work.kind !== "video");
  const videos = list.length - photos.length;
  const days = [...new Set(list.map(memoryDay))].sort();
  const day = focus.type === "day" ? focus.id : /^\d{4}-\d{2}-\d{2}$/.test(focus.date || "") ? focus.date : days.length === 1 ? days[0] : "";
  const isLive = focus.type === "live";
  // 【v451 photo・レビュー#5】撮影日の分からない作品だけの日（追加した日でまとまっている）は、ホームの見出しと同じく「・追加した日」を付ける
  const savedDayOnly = focus.type === "day" && list.length > 0 && !list.some((work) => memoriesModule.isDatedWork(work));
  const sub = [day ? formatDayHeading(day) : "", isLive ? focus.venue : ""].filter(Boolean).join("・");
  const playList = photos.length > 0 ? photos : list;
  const playMode = photos.length > 0 ? "slideshow" : "videos";
  const status = h("p", { class: "ps-status", role: "status", "aria-live": "polite" });
  const start = (items, mode) => {
    if (items.length === 0) return;
    if (isLive) showOpening({ title: focus.title, sub }, () => openPlayer(items, mode));
    else openPlayer(items, mode);
  };
  // 【v449 photo5】再生の入口はこのカードの［▶ 再生］1つ（アルバムの帯の［再生］は、このページでは出さない＝photoStudioAlbum.js）。
  // 写真だけ・動画だけ：押すとすぐ再生（ライブはオープニング付き。前と同じ）。
  // 写真と動画の両方：押すと「スライドショー／動画を続けて／まぜて」を選ぶ（前は帯の［再生］にしか無かった。どれもライブはオープニング付き）
  const videoList = list.filter((work) => work.kind === "video");
  const mixed = photos.length > 0 && videoList.length > 0;
  const playMenu = mixed ? h("div", { class: "ps-album-playmenu ps-memory-playmenu", id: "ps-memory-playmenu", role: "menu", hidden: true }) : null;
  const closePlayMenu = () => {
    if (!playMenu) return;
    playMenu.hidden = true;
    playButton?.setAttribute("aria-expanded", "false");
  };
  const play = () => {
    if (playList.length === 0) return;
    if (!mixed) {
      start(playList, playMode);
      return;
    }
    if (!playMenu.hidden) {
      closePlayMenu();
      return;
    }
    const item = (id, text, sub, run) => h("button", { type: "button", class: "ps-playmenu-item", id, role: "menuitem", onclick: () => { closePlayMenu(); run(); } }, lineIcon(PLAY_ICON), h("span", {}, h("b", { text }), h("small", { text: sub })));
    const ordered = typeof orderedWorks === "function" ? orderedWorks() : list;
    setChildren(
      playMenu,
      item("ps-memory-play-slideshow", "スライドショー", `写真 ${photos.length}枚`, () => start(photos, "slideshow")),
      item("ps-memory-play-videos", "動画を続けて再生", `動画 ${videoList.length}本`, () => start(videoList, "videos")),
      item("ps-memory-play-mixed", "写真と動画をまぜて再生", `${list.length}件・撮った順`, () => start([...ordered].reverse(), "mixed")),
      h("p", { class: "ps-note", text: "選んだものだけなら、下の［選ぶ］→［選んだ分を再生］。" }),
    );
    playMenu.hidden = false;
    playButton?.setAttribute("aria-expanded", "true");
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
  const goAfterLink = ({ choice, late = false }) => {
    const go = api.replace ?? api.push;
    // 【v448 photo4】深夜の写真を前の日の公演に付けたときは、前の日のライブの思い出へ
    if (choice && late) go("album", { live: { liveId: choice.liveId, title: memoriesModule.workLiveTitle(choice), date: choice.date, venue: choice.venue }, memory: true });
    else if (choice) go("album", { live: { liveId: choice.liveId, title: memoriesModule.workLiveTitle(choice), date: day || choice.date, venue: choice.venue }, memory: true });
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
  const countText = `写真 ${photos.length}${videos ? `・動画 ${videos}` : ""}`;
  const playButton = playList.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-memory-play", "aria-label": isLive ? "この公演の写真・動画をすべて再生" : "この日の写真・動画をすべて再生", onclick: play, ...(mixed ? { "aria-haspopup": "true", "aria-expanded": "false", "aria-controls": "ps-memory-playmenu" } : {}) }, lineIcon(PLAY_ICON), "すべて再生") : null; // 【v450 decide】全部を流すことが分かる名前（選んだものだけは［選ぶ］→［選んだ分を再生］）
  const cardButton = isLive ? h("button", { type: "button", class: "pfe-chip", id: "ps-memory-card-make", onclick: () => api.push("create", { source: "live", template: "live-card", fields: { liveId: focus.id || "", liveTitle: focus.title, venue: focus.venue || "", date: day }, photo: null }) }, "記念カードを作る") : null;
  const favButton = favCount > 0 ? h("button", { type: "button", class: "pfe-chip", id: "ps-memory-fav", onclick: () => showFavorites?.() }, `♡ お気に入り ${favCount}`) : null;
  // 【v448 photo4】ライブの思い出は「写真が主役」：最初に 公演名・日付と枚数・［再生］、すぐ下に写真の一覧。
  // 記念カード・公演の変更・曲・お気に入り・セトリ・感想は［セトリ・感想など］を押したときだけ開く（機能は消さない。置き場所だけ）。
  // （前：カードの高さ 約 420px で、SE〈320×568〉では最初の画面に写真が1枚も見えなかった）
  const moreId = "ps-memory-more";
  const moreToggle = isLive ? h("button", { type: "button", class: "pfe-chip ps-memory-more-toggle", id: "ps-memory-more-toggle", "aria-expanded": "false", "aria-controls": moreId }, "セトリ・感想など", h("span", { class: "ps-memory-more-caret", "aria-hidden": "true", text: "▾" })) : null;
  const morePanel = isLive ? h("div", { class: "ps-memory-more", id: moreId, hidden: true }, h("div", { class: "ps-memory-actions ps-memory-more-actions" }, musicButton, cardButton, favButton, linkButton), focus.venue ? h("p", { class: "ps-note ps-memory-venue", id: "ps-memory-venue", text: `会場：${focus.venue}` }) : null, musicSlot) : null;
  moreToggle?.addEventListener("click", () => {
    const open = morePanel.hidden;
    morePanel.hidden = !open;
    moreToggle.setAttribute("aria-expanded", open ? "true" : "false");
    moreToggle.classList.toggle("is-open", open);
  });
  const head = isLive
    ? h(
        "section",
        { class: "ps-memory-head is-live is-compact", id: "ps-memory-card", "aria-label": "ライブの思い出" },
        h("small", { class: "ps-memory-kicker", text: "ライブの思い出" }),
        h("b", { class: "ps-memory-title", id: "ps-memory-title", text: focus.title }),
        // 日付と枚数を先に（会場は長いので後ろ。1行に入らなければ「…」。全部は［セトリ・感想など］の中）
        // 【v449 photo5】日付（と DAY1・DAY2）は省略しない：入らなければ枚数・会場が次の行へ折り返す（前：1行に詰めて「…」で、SE では枚数が「動…」と切れた）
        h("p", { class: "ps-memory-sub is-wrap", id: "ps-memory-sub", title: [sub, countText].filter(Boolean).join("・") }, day ? h("span", { class: "ps-memory-sub-date", id: "ps-memory-sub-date", text: formatDayHeading(day) }) : null, h("span", { class: "ps-memory-count", text: countText }), focus.venue ? h("span", { class: "ps-memory-sub-venue", text: focus.venue }) : null),
        h("div", { class: "ps-memory-actions" }, playButton, moreToggle),
        playMenu,
        morePanel,
      )
    : h(
        "section",
        { class: "ps-memory-head", id: "ps-memory-card", "aria-label": "この日の思い出" },
        h("small", { class: "ps-memory-kicker", text: "この日の思い出" }),
        h("b", { class: "ps-memory-title", id: "ps-memory-title", text: day ? `${formatDayHeading(day)}${savedDayOnly ? "・追加した日" : ""}` : focus.title }),
        h("p", { class: "ps-memory-sub", id: "ps-memory-sub" }, h("span", { class: "ps-memory-count", text: countText })),
        h("div", { class: "ps-memory-actions" }, playButton, musicButton, favButton, linkButton),
        playMenu,
        musicSlot,
      );
  setChildren(slot, head);

  // 曲を流して見る：端末に曲があるときだけボタンを出す（その公演のセトリの曲を先に）
  let perf = null;
  let partNote = "";
  const setlistReady = isLive
    ? Promise.all([import("./data/setlists.js"), import("./data/liveHistory.js"), import("./data/members.js").catch(() => ({ MEMBERS: [] }))])
        .then(([module, history, membersModule]) => {
          const soloMemberName = (memberId) => (membersModule.MEMBERS ?? []).find((member) => member.id === memberId)?.name ?? "";
          perf = setlistFor({ liveId: focus.id, title: focus.title, date: day }, module.SETLIST_PERFORMANCES);
          // 【v450 decide・本人の判断】ソロ公演（liveId なし）：確かめたソロ公演のセトリがあれば使う（無ければ推測で作らない）
          if (!perf && !focus.id) {
            perf = memoriesModule.soloSetlistFor({ liveId: focus.id, title: focus.title, date: day }, module.MEMBER_SOLO_SETLISTS ?? [], soloMemberName);
            if (perf) perf = { ...perf, isSolo: true };
          }
          // 【v449 photo5】複数日の公演は、日付の横に「DAY1」などを出す（公演名には入っていないため。データにある日だけ）
          const dayTag = memoriesModule.liveDayTag({ liveId: focus.id, date: day, title: focus.title }, [...module.SETLIST_PERFORMANCES, ...(module.UNVERIFIED_SETLIST_PERFORMANCES ?? [])]);
          const dateEl = slot.querySelector("#ps-memory-sub-date");
          if (dayTag && dateEl) dateEl.append(" ", h("b", { class: "ps-memory-daytag", id: "ps-memory-daytag", text: dayTag }));
          // 【v448 photo4】同じ日に部が2つ以上あり、公演名に部が入っていない（前の版で付けた）ときは、どの部のセトリかを見出しに出す
          // セトリの部の名前が「昼・夜・〇部」なら、ほかの部のデータが無くても出す（1stコンサート〈昼・夜2公演〉は第2部〈夜〉のセトリしか無い）
          if (perf?.dayLabel && !memoriesModule.splitLivePart(focus.title).part) {
            const parts = memoriesModule.livePartsOnDay({ liveId: focus.id, date: day }, { performances: module.SETLIST_PERFORMANCES, unverified: module.UNVERIFIED_SETLIST_PERFORMANCES ?? [], events: history.LIVE_EVENTS });
            if (parts.length > 1 || /昼|夜|[1-9１-９]部/.test(perf.dayLabel)) partNote = `${perf.dayLabel}のもの・`;
          }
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
    // 【v455 merge4】感想の控え（別の端末の文・バックアップで置き換わる前の文）。あるときだけ、閉じた折りたたみで出す。
    //   ［この文にする］で入れ替える（それまでの文は控えに残るので、もう一度入れ替えられる）
    const heldSlot = h("div", { class: "ps-memory-note-held-slot" });
    const renderHeld = () => {
      const held = readLiveNoteHeld(key);
      if (held.length === 0) return heldSlot.replaceChildren();
      const reasonText = { replaced: "バックアップのあとで直した文に置き換える前の文", other: "別の端末（バックアップ）の文", swapped: "入れ替える前の文", deleted: "消した文" };
      heldSlot.replaceChildren(
        h(
          "details",
          { class: "ps-memory-note-held", id: "ps-memory-note-held" },
          h("summary", { text: `前の文・別の端末の文（${held.length}件）` }),
          ...held.map((item) =>
            h(
              "div",
              { class: "ps-memory-note-held-item" },
              h("small", { text: `${reasonText[item.reason] ?? "控えの文"}${item.updatedAt ? `（${new Date(item.updatedAt).toLocaleDateString("ja-JP")} に書いた文）` : ""}` }),
              h("p", { class: "ps-memory-note-held-text", text: item.note }),
              h("button", {
                type: "button",
                class: "ps-button ps-button--ghost ps-button--small",
                text: "この文にする",
                onclick: () => {
                  clearTimeout(timer);
                  if (writeLiveNote(key, item.note, undefined, { keepPrevious: true })) {
                    note.value = item.note;
                    noteStatus.textContent = "入れ替えました（それまでの文は控えに残しています）";
                  } else noteStatus.textContent = "保存できませんでした（端末の空きが足りない可能性があります）。";
                  renderHeld();
                },
              }),
            ),
          ),
        ),
      );
    };
    renderHeld();
    const noteBox = h("details", { class: "ps-about ps-memory-notebox", id: "ps-memory-notebox", open: note.value ? true : undefined }, h("summary", { text: note.value ? "感想・メモ" : "感想・メモを書く（任意）" }), note, noteStatus, heldSlot);
    // 【v448 photo4】セトリ・感想は［セトリ・感想など］の中（感想があることは、ボタンの横の小さな印で分かるように）
    morePanel.append(setlistBox, noteBox);
    if (note.value) moreToggle.prepend(h("span", { class: "ps-memory-more-dot", "aria-label": "感想あり", title: "感想あり" }));
    head.append(status);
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
      // 【v450 decide】ソロ公演：カバー曲などの注（公式の発表に書かれていること）と、曲順の出典・数え方を添える
      const officialSource = found.isSolo ? (found.sources ?? []).find((source) => source.kind === "official") : null;
      setChildren(
        setlistBox,
        h("summary", { text: `${found.isSolo ? "ソロ公演の" : ""}セトリ（${partNote}${items.length}曲${found.completeness === "full" ? "" : "・判明している曲だけ"}）` }),
        h("ol", { class: "ps-memory-setlist-items" }, items.map((item) => h("li", { text: `${item.songId === "overture" ? "Overture" : songs.get(item.songId) ?? item.title ?? ""}${found.isSolo && item.note ? `（${item.note}）` : ""}` }))),
        found.isSolo ? h("p", { class: "ps-note ps-memory-solo-source", id: "ps-memory-solo-source" }, "曲順：公式の発表で確認。＝LOVE の公演の披露の記録には数えていません。", officialSource ? h("a", { href: officialSource.url, target: "_blank", rel: "noopener noreferrer", text: " 発表を見る ↗" }) : null) : null,
      );
      appendSetlistPractice(setlistBox, found); // 【v451 live】このセトリで予習・復習
    });
    return;
  }
  head.append(status);
  // 日の思い出：公演が入っていなくて、同じ日に公演があれば、まとめるかを聞く
  // 【v448 photo4】公演の付いた日の深夜の写真の候補（前の日の公演）は、このページでは出さない（カードの分だけ写真が下がり、SE で最初の画面の写真が 3 → 0 になった）。
  // ホームの候補と［公演を変える・外す］の「前の日の公演（深夜の写真だけ）」の段から付けられる
  if (day && !list.some((work) => work.liveId || (work.eventName || "").trim()) && suggestCard) {
    // 【v445】カレンダーの小さなイベント（公式の予定）も候補に
    firstLiveSuggestion(memoryGroups(list))
      .then((need) => {
        const card = need && need.group.day === day && slot.isConnected ? suggestCard(need, memoriesModule) : null;
        if (card) head.append(card); // 【v451 photo】付けられる作品が0件のときは null（出さない）
      })
      .catch(() => {});
  }
}

// 【v451 live】セトリの欄の下に「このセトリで予習・復習」（js/setlistPractice.js の欄をそのまま使う。聴く・クイズ・コール）。
// アルバムの中なので、欄の「この公演のアルバム」は出さない。読み込めない版では何もしない（セトリの表示はそのまま）。
// 欄から聴く・クイズ・コールへ行って戻ると、このページは描き直されて欄が閉じる。そのときは［セトリ・感想など］・セトリ・欄を開き直し、欄の位置まで動かす
function appendSetlistPractice(setlistBox, performance) {
  import("./setlistPractice.js")
    .then((module) => {
      const reopenKey = `album:${performance?.id ?? performance?.activityId ?? performance?.date ?? ""}`;
      const panel = module.buildSetlistPracticePanel(performance, { reopenKey });
      setlistBox.append(panel);
      if (!module.takePendingPracticeReopen(reopenKey)) return;
      const toggle = document.getElementById("ps-memory-more-toggle");
      if (toggle?.getAttribute("aria-expanded") === "false") toggle.click();
      setlistBox.open = true;
      panel.open = true;
      requestAnimationFrame(() => panel.scrollIntoView({ block: "start" }));
    })
    .catch(() => {});
}
