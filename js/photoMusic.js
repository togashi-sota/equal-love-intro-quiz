// 【v444 photo】写真と音楽：この端末に取り込んだ曲（音源）を流しながら、思い出のスライドショーを見る。
// ・アプリの中で見るだけ（自分だけの鑑賞）。曲を付けた動画の書き出し・SNS への公開はしない（作らない）。
// ・音源は端末の中の音源の箱（js/audioStorage.js）から読むだけ。変えない・写さない・外へ送らない。
// ・スライドショーを閉じたら曲も止める。曲が無い端末では、この機能のボタンを出さない。

// 端末に入っている曲（優先する曲＝その公演のセトリの順。無ければ曲の一覧の順）
// deps はテスト用：{ getImportedSongIds, songs }
export async function songsOnDevice(preferIds = [], deps = {}) {
  const getIds = deps.getImportedSongIds ?? (await import("./audioStorage.js")).getImportedSongIds;
  const songs = deps.songs ?? (await import("./data/songs.js")).SONGS;
  let ids;
  try {
    ids = new Set(await getIds());
  } catch {
    return [];
  }
  if (ids.size === 0) return [];
  const byId = new Map(songs.map((song) => [song.id, song]));
  const out = [];
  const seen = new Set();
  [...preferIds, ...songs.map((song) => song.id)].forEach((id) => {
    if (seen.has(id) || !ids.has(id) || !byId.has(id)) return;
    seen.add(id);
    out.push({ id, title: byId.get(id).title, inSetlist: preferIds.includes(id) });
  });
  return out;
}

// 曲の音源を先に読んでおく（iPhone は「押した瞬間」に play しないと音が出ないことがあるため、押す前に読む）
export async function loadSongBlob(songId, deps = {}) {
  const getBlob = deps.getAudioBlob ?? (await import("./audioStorage.js")).getAudioBlob;
  try {
    return (await getBlob(songId)) || null;
  } catch {
    return null;
  }
}

// 【v446 photo2】ほかの音と重ならないように（js/playbackCoordinator.js）：
// ・曲を流す直前に「ほかを止めて」と知らせる（クイズ・収録曲の試聴・連続再生・ライブコール・思い出の動画など）。
// ・ほかの音が始まったら、この曲を止める（あとで勝手に再開しない。再開は写真の［再生］を押したときだけ）。
// ・画面が隠れた（ほかのアプリ・画面を消した）ときも止める。戻っても勝手に再開しない。
// ・流せるのは1曲だけ（新しく流すと前の曲は終わる）。
export const PHOTO_MUSIC_PLAYBACK_KEY = "photoMusic";
let active = null; // 今流している曲（{ stop, pause, resume, audio }）
let coordinator = null; // js/playbackCoordinator.js（読み終わったら入る）
let coordinatorLoading = null;
// 曲を流す前に呼んでおく（押す前に調整役を読んでおく。押した処理の中で待たずに知らせるため）
export function preparePhotoMusic() {
  if (!coordinatorLoading) {
    coordinatorLoading = import("./playbackCoordinator.js")
      .then((module) => {
        coordinator = module;
        module.registerPlaybackStopper(PHOTO_MUSIC_PLAYBACK_KEY, () => active?.pause());
        return module;
      })
      .catch(() => {
        coordinatorLoading = null;
        return null;
      });
  }
  return coordinatorLoading;
}
// 今の曲を止める（画面を移るときなど）。流していなければ何もしない
export function stopPhotoMusic() {
  active?.stop();
}
export function photoMusicState() {
  return { playing: Boolean(active && !active.audio.paused), active: Boolean(active) };
}

// 読んでおいた曲を流す（押した処理の中で、待たずに呼ぶ）。戻り値：{ stop(), pause(), resume() }。流せなければ null（スライドショーはそのまま見られる）
export function playSongBlob(blob, deps = {}) {
  if (!blob) return null;
  active?.stop();
  const AudioCtor = deps.Audio ?? globalThis.Audio;
  if (!coordinator) preparePhotoMusic(); // 読んでいなければ今から（この1回目はほかの音を止められないことがある）
  const notify = (key) => coordinator?.notifyPlaybackStarting(key);
  const doc = deps.document ?? globalThis.document;
  const url = URL.createObjectURL(blob);
  const audio = new AudioCtor(url);
  audio.loop = true;
  audio.volume = 0.8;
  let stopped = false;
  const onHidden = () => {
    if (doc?.visibilityState === "hidden") handle.pause();
  };
  const handle = {
    audio,
    pause() {
      if (stopped) return;
      try {
        audio.pause();
      } catch {
        /* 止まっていればよい */
      }
    },
    // 利用者が［再生］を押したときだけ呼ぶ（勝手に再開しない）
    resume() {
      if (stopped || doc?.visibilityState === "hidden") return;
      notify(PHOTO_MUSIC_PLAYBACK_KEY);
      try {
        audio.play()?.catch?.(() => {});
      } catch {
        /* 流せなくても写真は見られる */
      }
    },
    stop() {
      if (stopped) return;
      handle.pause(); // 先に止める（stopped にすると pause が何もしなくなるため）
      stopped = true;
      doc?.removeEventListener?.("visibilitychange", onHidden);
      URL.revokeObjectURL(url);
      if (active === handle) active = null;
    },
  };
  // ほかの音（クイズ・試聴・連続再生・ライブコールなど）を止めてから流す
  notify(PHOTO_MUSIC_PLAYBACK_KEY);
  active = handle;
  doc?.addEventListener?.("visibilitychange", onHidden);
  try {
    const playing = audio.play();
    playing?.catch?.(() => handle.stop());
  } catch {
    handle.stop();
    return null;
  }
  return handle;
}
