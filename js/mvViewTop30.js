// 「MV 再生回数 TOP30」の順位を決める小さな部品（2026-12-27 v468・本人の追加の依頼【3】【5】）。
//
// 【何をするか】MV の台帳（js/data/seichiMvLedger.js）にある公式 MV（mv: "official"）を、
//   すでに自動で取っている再生回数（data/official-video-stats.json を js/officialVideos.js が読んだもの）の多い順に並べ、
//   1位〜30位だけを返す。DOM・通信なし（画面と質問AI の両方から呼ぶ）。
// 【決まり（本人の依頼）】
//   - 対象は公式 MV だけ（表題曲・カップリング・個人曲・ユニット曲を区別しない）。ライブ映像・ダンス・メイキング・トーク・
//     Shorts・Topic の音源は、台帳に無いので入らない。同じ動画 ID・同じ曲の2本目は1本にまとめる
//   - 新しい公式 MV が台帳に足されたら、自動で対象に入る（ここに一覧は書かない）
//   - 比べるのは取った数そのもの（「約〇万回」に丸めない）。同じ数のときは台帳の順（安定した並び）
//   - 数が取れていない動画は 0 回にしないで、順位から外す（外した本数を返す）
//   - 自動の取得が止まって古い（STALE_DAYS を過ぎた）・期限切れ・読めていない・同意の前は、順位を出さない
//   - 独自の点数は作らない。メンバー別の順位も作らない。31位より下は返さない
//   - 順位や数の履歴は残さない（数はメモリの中だけ。officialVideos.js の決まりのまま）
// 【YouTube の規約】79 本はすべて「＝LOVE 公式チャンネル」の動画（同じチャンネルの中で並べるだけ。III.E.2.a）。
//   数は YouTube が返した値をそのまま出し、新しい指標は作らない（III.E.4.h）。取得の日時をいつも添える（III.E.4.f）。

import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import {
  youtubeVideoIdFromUrl,
  videoViewCount,
  isVideoReportedUnavailable,
  isViewCountStale,
  getOfficialVideoStatsState,
} from "./officialVideos.js";
import { hasYoutubeConsent } from "./youtubeConsentState.js";

export const MV_VIEW_TOP_LIMIT = 30;

// 対象の公式 MV（台帳の順）。{ songId, videoId, order }
export function listTop30Candidates(ledger = SEICHI_MV_LEDGER) {
  const seenVideos = new Set();
  const seenSongs = new Set();
  const out = [];
  ledger.forEach((entry) => {
    if (entry?.mv !== "official") return;
    const videoId = youtubeVideoIdFromUrl(entry.videoUrl ?? "");
    if (!videoId || seenVideos.has(videoId) || seenSongs.has(entry.songId)) return;
    seenVideos.add(videoId);
    seenSongs.add(entry.songId);
    out.push({ songId: entry.songId, videoId, order: out.length });
  });
  return out;
}

// 今の TOP30。戻り値：
//   { status: "ok", fetchedAt（ファイルの最後の取得 ISO）, items: [{ rank, songId, videoId, viewCount, fetchedAt }], excluded（数が無く外した本数）, total（対象の本数） }
//   { status: "noConsent" | "loading" | "offline" | "error" | "expired" | "stale" | "pending" | "empty", items: [] }
export function mvViewTop30({ now = new Date(), limit = MV_VIEW_TOP_LIMIT, consent = hasYoutubeConsent, ledger = SEICHI_MV_LEDGER } = {}) {
  if (!consent()) return { status: "noConsent", items: [] };
  const state = getOfficialVideoStatsState();
  switch (state.state) {
    case "ready":
      break;
    case "loading":
      return { status: "loading", items: [] };
    case "offline":
      return { status: "offline", items: [] };
    case "error":
    case "invalid":
      return { status: "error", items: [] };
    case "expired":
      return { status: "expired", items: [] };
    default:
      return { status: "pending", items: [] };
  }
  const fileFetchedAt = state.data.fetchedAt;
  // 自動の取得が止まっている（最後の取得から STALE_DAYS を過ぎた）ときは、古い順位を今の順位として出さない
  if (isViewCountStale({ fetchedAt: fileFetchedAt }, { now })) return { status: "stale", items: [], fetchedAt: fileFetchedAt };
  const candidates = listTop30Candidates(ledger);
  const counted = [];
  let excluded = 0;
  candidates.forEach((candidate) => {
    const result = isVideoReportedUnavailable(candidate.videoId) ? null : videoViewCount(candidate.videoId, { now });
    // 1本だけ前の回の数が残って古いものも、今の数として比べない
    if (!result || isViewCountStale(result, { now })) {
      excluded += 1;
      return;
    }
    counted.push({ ...candidate, viewCount: result.count, fetchedAt: result.fetchedAt });
  });
  if (!counted.length) return { status: "empty", items: [], fetchedAt: fileFetchedAt, excluded, total: candidates.length };
  counted.sort((a, b) => b.viewCount - a.viewCount || a.order - b.order);
  const items = counted.slice(0, limit).map(({ order, ...rest }, index) => ({ rank: index + 1, ...rest }));
  return { status: "ok", fetchedAt: fileFetchedAt, items, excluded, total: candidates.length };
}

// 曲の今の順位（1〜30）か null（31位より下・数が無い・出せない状態）
export function mvViewRankOfSong(songId, options = {}) {
  const top = mvViewTop30(options);
  if (top.status !== "ok") return null;
  return top.items.find((item) => item.songId === songId)?.rank ?? null;
}

// 【v469】数が取れていない公式 MV があるときだけの短い注意（本人の依頼 2026-12-27【1】）。
//   例：79本中78本が取れたとき「78本の取得データに基づく」。全部取れているとき・順位を出さない状態は ""（何も出さない）。
//   取りこぼしがあるのに「全79本の中の確かな1位」と読まれないようにするため。入口と TOP30 の画面・質問AI で同じ言葉を使う。
export function top30BasisText(top) {
  if (top?.status !== "ok" || !(top.excluded > 0) || !(top.total > top.excluded)) return "";
  return `${top.total - top.excluded}本の取得データに基づく`;
}
