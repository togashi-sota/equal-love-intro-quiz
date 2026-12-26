// 公式動画のお気に入り（動画ごと）を、プレイヤーごとに端末へ保存する（2026-12-27 v467 mvx14 新設。本人の依頼 2026-12-27【2】優先度 A）。
//
// 【なぜ作ったか】今までのお気に入りは「曲」ごと（js/favoriteSongs.js）だけで、特定のライブ映像・FAN CAM・Dance Focus などを
//   動画ごとに覚えておけなかった（調べた結果は C:\EqualLove-ai-lab\v467\mvx14\NOTES.md §4）。曲のお気に入りはそのまま（形も意味も変えない）。
// 【保存】localStorage の equalLoveIntroQuiz.{プレイヤーの接頭語}favoriteVideos に、動画 ID の配列（登録した順）だけ。
//   動画 ID はアプリのデータ（js/data/songs.js・js/data/officialVideos.js）に自分たちで登録したもの。
//   題・再生回数・サムネイルの画像など YouTube API から取ったものは保存しない（表示のたびにアプリのデータから作る）。
//   端末の中だけ：クラウドのバックアップ（js/backupSync.js の許可リスト）には入れていない（入れるかは本人の判断。NOTES §4）。
// 【決まり】上限 300本（それより多くは足さない）。動画 ID の形（英数字・-・_ の 11字）でないものは読み捨てる。
//   図鑑のデータから消えた動画の ID は消さずに残す（データに戻れば、また出る。画面には出さない）。
import { getPlayerKeyPrefix } from "./playerProfile.js";

export const FAVORITE_VIDEOS_LIMIT = 300;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function buildKey() {
  return `equalLoveIntroQuiz.${getPlayerKeyPrefix()}favoriteVideos`;
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function load(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(buildKey()) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const ids = [];
    parsed.forEach((id) => {
      if (typeof id === "string" && VIDEO_ID_PATTERN.test(id) && !ids.includes(id)) ids.push(id);
    });
    return ids;
  } catch {
    return [];
  }
}

function save(ids, storage) {
  try {
    storage?.setItem(buildKey(), JSON.stringify(ids));
    return true;
  } catch {
    return false; // 保存できない設定のブラウザでも、アプリは動き続ける
  }
}

// お気に入りの動画 ID（登録した順）
export function getFavoriteVideoIds(storage = defaultStorage()) {
  return load(storage);
}

export function isFavoriteVideo(videoId, storage = defaultStorage()) {
  return load(storage).includes(videoId);
}

// 登録・解除を切り替える。戻り値：切り替えたあと登録されているか（上限・形の違いで足せないときは false）
export function toggleFavoriteVideo(videoId, storage = defaultStorage()) {
  if (!VIDEO_ID_PATTERN.test(String(videoId ?? ""))) return false;
  const current = load(storage);
  if (current.includes(videoId)) {
    save(current.filter((id) => id !== videoId), storage);
    return false;
  }
  if (current.length >= FAVORITE_VIDEOS_LIMIT) return false;
  save([...current, videoId], storage);
  return true;
}
