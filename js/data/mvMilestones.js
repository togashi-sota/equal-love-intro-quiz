// 「MV メモリアル」のデータ（2026-12-23 v460 mv9 新設）。公式が発表した MV の再生回数の節目（お祝いの投稿・公式のお知らせ）だけを持つ。
//
// 【YouTube の再生回数（API の数字）とは別の記録】
//   - ここにあるのは「公式がいつ、どの節目を発表したか」という公式の発表の記録。YouTube API から取った数字ではない（だから git に入れてよい）。
//   - 今の再生回数は data/official-video-stats.json（自動の取得。Pages にだけ置き、30日で期限切れ）にあり、js/officialVideos.js が読む。
// 【日付】announcedOn は「公式が発表した日」（日本時間）。達成した日時ではない（達成の時刻は公式に出ていないことが多いので、推測しない）。
//   - 公式 X の投稿：投稿の ID に入っている投稿の時刻（X の ID は投稿の時刻を含む）を日本時間にした日。投稿は oEmbed（publish.twitter.com）で、
//     ＝LOVE_official（@Equal_LOVE_12）の投稿として本当にあることを 2026-12-23 に確かめた。
//   - ソニー・ミュージックレーベルズ（レーベル）のプレスリリース（PR TIMES）：そのリリースの公開の日。
// 【節目】MV_MILESTONE_STEPS（公式が発表した値）を、どの曲も同じ形で載せる。
//   【v461 mvdata10】本人の依頼（「100万回などの節目も含めて公平に」「過去に公式が発表したお祝いをもっと」）で、v460 の5つに
//   公式が実際に発表した 1,500万・4,500万・5,000万回を足した。公式の発表が見つからなかった節目は載せない（「まだ達成していない」という意味ではない）。
// 【達成の日（achievedOn）】公式の文に達成の日がはっきり書いてあるものだけ（例：「昨日11月12日(火)には…1,000万回を突破」）。無ければ項目を置かない
//   （画面は「達成の日時：公式の記載なし」）。achievedSource は、達成の日が別の公式の文に書いてあるときの出典。
// 【officialTiming】公式の文にある「公開から○日」などの言い方（短く写したもの。こちらで計算しない）。
// 【note】発表の文の種類の注意（例：別のお知らせの中の記載で、最初の発表の日ではないかもしれない）。
// 【しないこと】再生回数の順位・人気の比べ・点数・報酬は作らない。並びは曲の発売順（js/officialVideos.js）。
//   videoId：お祝いの対象の動画（ふつうは songs.js の公式 MV。ライブ映像のお祝いは kind: "live"）
export const MV_MILESTONE_STEPS = Object.freeze([1_000_000, 5_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 45_000_000, 50_000_000]);
export const MV_MILESTONES_CHECKED_ON = "2026-12-23"; // v461：14件を足し、v460 の13件の出典を読み直した日

const X = (statusId) => `https://x.com/Equal_LOVE_12/status/${statusId}`;
const PR = (id) => `https://prtimes.jp/main/html/rd/p/${id}.html`;

export const MV_MILESTONES = Object.freeze(
  [
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 1_000_000, announcedOn: "2022-05-04", officialTiming: "公開から3日と9時間", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003216.000013546") } },
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 5_000_000, announcedOn: "2022-05-11", achievedOn: "2022-05-10", achievedSource: PR("000003224.000013546"), officialTiming: "公開から10日", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003223.000013546") } },
    { songId: "be-selfish", videoId: "suf7S4AKdmY", kind: "mv", views: 5_000_000, announcedOn: "2022-09-29", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1575327003078639621") } },
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 10_000_000, announcedOn: "2023-08-29", officialTiming: "公開から約1年4か月", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003860.000013546") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 20_000_000, announcedOn: "2025-07-31", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1950855204368257195") } },
    { songId: "naisho-banashi", videoId: "1Cy9oaBAxns", kind: "mv", views: 5_000_000, announcedOn: "2025-09-05", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1963833859721871699") } },
    { songId: "chotokkyu-tousouchu", videoId: "d20dEAtbL08", kind: "mv", views: 5_000_000, announcedOn: "2025-09-29", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1972571759296876545") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 20_000_000, announcedOn: "2025-12-11", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1998972258833019170") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 30_000_000, announcedOn: "2026-01-07", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2008822526076739888") } },
    { songId: "tokubechu-shite", videoId: "70GLdTQk-HY", kind: "live", views: 10_000_000, announcedOn: "2026-03-12", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2031973462085157204") } },
    { songId: "shukipi", videoId: "hTu7a1kRXYQ", kind: "mv", views: 10_000_000, announcedOn: "2026-05-15", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2055238007922569430") } },
    { songId: "ohimesama-no-tsukurikata", videoId: "2udLA8-QuD8", kind: "mv", views: 5_000_000, announcedOn: "2026-06-26", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2070393975912169767") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 30_000_000, announcedOn: "2026-09-30", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2105250583305486749") } },
    // ---- 【v461 mvdata10 追加】2026-12-23 に本文を読んで確かめた公式の発表（X は publish.twitter.com の oEmbed、PR TIMES は本文） ----
    { songId: "ohimesama-ni-shiteyo", videoId: "oCb89c0MDVk", kind: "mv", views: 1_000_000, announcedOn: "2022-05-05", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003218.000013546") } },
    { songId: "shukipi", videoId: "hTu7a1kRXYQ", kind: "mv", views: 5_000_000, announcedOn: "2022-05-12", achievedOn: "2022-05-11", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003224.000013546") } },
    { songId: "kono-sora-ga-trigger", videoId: "20QJax8CwQo", kind: "mv", views: 5_000_000, announcedOn: "2023-04-06", achievedOn: "2023-04-06", officialTiming: "公開から66日目", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003674.000013546") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 1_000_000, announcedOn: "2024-07-31", officialTiming: "公開から24時間", note: "CD 発売のお知らせの中の記載です（最初の発表の日ではないかもしれません）", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000004286.000013546") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 10_000_000, announcedOn: "2024-11-13", achievedOn: "2024-11-12", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000004383.000013546") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 5_000_000, announcedOn: "2025-02-11", officialTiming: "公開から9日", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000004453.000013546") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 15_000_000, announcedOn: "2025-06-09", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1931943086675861773") } },
    { songId: "love-song-ni-osowareru", videoId: "_cf4UTe1qrY", kind: "mv", views: 15_000_000, announcedOn: "2026-02-02", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2018240473064727011") } },
    { songId: "zettai-idol-yamenaide", videoId: "0ZMkrQbkvK4", kind: "live", views: 5_000_000, announcedOn: "2026-02-10", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2021147130581352926") } },
    { songId: "gekiyaku-chudoku", videoId: "Bco8bY9r_H4", kind: "mv", views: 10_000_000, announcedOn: "2026-03-24", officialTiming: "公開から19日", note: "新曲の MV 公開のお知らせの中の記載です（最初の発表の日ではないかもしれません）", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000004816.000013546") } },
    { songId: "gekiyaku-chudoku", videoId: "Bco8bY9r_H4", kind: "mv", views: 15_000_000, announcedOn: "2026-05-15", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2055166285521301579") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 45_000_000, announcedOn: "2026-07-16", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2077736254733533228") } },
    { songId: "chotokkyu-tousouchu", videoId: "d20dEAtbL08", kind: "mv", views: 15_000_000, announcedOn: "2026-08-01", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2083396048718799257") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 50_000_000, announcedOn: "2026-10-01", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2105485350260842651") } },
  ].map((entry) => Object.freeze({ ...entry, source: Object.freeze(entry.source) }))
);
