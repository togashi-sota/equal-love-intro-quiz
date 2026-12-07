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

// 読んでおいた曲を流す（押した処理の中で、待たずに呼ぶ）。戻り値：{ stop() }。流せなければ null（スライドショーはそのまま見られる）
export function playSongBlob(blob, deps = {}) {
  if (!blob) return null;
  const AudioCtor = deps.Audio ?? globalThis.Audio;
  const url = URL.createObjectURL(blob);
  const audio = new AudioCtor(url);
  audio.loop = true;
  audio.volume = 0.8;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      audio.pause();
    } catch {
      /* 止まっていればよい */
    }
    URL.revokeObjectURL(url);
  };
  try {
    const playing = audio.play();
    playing?.catch?.(() => stop());
  } catch {
    stop();
    return null;
  }
  return { stop, audio };
}
