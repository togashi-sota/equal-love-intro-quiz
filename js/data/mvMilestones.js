// 「MV メモリアル」のデータ（2026-12-23 v460 mv9 新設）。公式が発表した MV の再生回数の節目（お祝いの投稿・公式のお知らせ）だけを持つ。
//
// 【YouTube の再生回数（API の数字）とは別の記録】
//   - ここにあるのは「公式がいつ、どの節目を発表したか」という公式の発表の記録。YouTube API から取った数字ではない（だから git に入れてよい）。
//   - 今の再生回数は data/official-video-stats.json（自動の取得。Pages にだけ置き、30日で期限切れ）にあり、js/officialVideos.js が読む。
// 【日付】announcedOn は「公式が発表した日」（日本時間）。達成した日時ではない（達成の時刻は公式に出ていないことが多いので、推測しない）。
//   - 公式 X の投稿：投稿の ID に入っている投稿の時刻（X の ID は投稿の時刻を含む）を日本時間にした日。投稿は oEmbed（publish.twitter.com）で、
//     ＝LOVE_official（@Equal_LOVE_12）の投稿として本当にあることを 2026-12-23 に確かめた。
//   - ソニー・ミュージックレーベルズ（レーベル）のプレスリリース（PR TIMES）：そのリリースの公開の日。
// 【節目】MV_MILESTONE_STEPS の5つ（100万・500万・1,000万・2,000万・3,000万回）だけを、どの曲も同じ形で載せる。
//   公式の発表が見つからなかった節目は載せない（「まだ達成していない」という意味ではない）。ほかの値（1,500万・4,000万など）の発表は NOTES に控えた。
// 【しないこと】再生回数の順位・人気の比べ・点数・報酬は作らない。並びは曲の発売順（js/officialVideos.js）。
//   videoId：お祝いの対象の動画（ふつうは songs.js の公式 MV。ライブ映像のお祝いは kind: "live"）
export const MV_MILESTONE_STEPS = Object.freeze([1_000_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000]);
export const MV_MILESTONES_CHECKED_ON = "2026-12-23";

const X = (statusId) => `https://x.com/Equal_LOVE_12/status/${statusId}`;
const PR = (id) => `https://prtimes.jp/main/html/rd/p/${id}.html`;

export const MV_MILESTONES = Object.freeze(
  [
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 1_000_000, announcedOn: "2022-05-04", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003216.000013546") } },
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 5_000_000, announcedOn: "2022-05-11", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003223.000013546") } },
    { songId: "be-selfish", videoId: "suf7S4AKdmY", kind: "mv", views: 5_000_000, announcedOn: "2022-09-29", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1575327003078639621") } },
    { songId: "ano-ko-complex", videoId: "ShbfYtAPXuI", kind: "mv", views: 10_000_000, announcedOn: "2023-08-29", source: { type: "label-press", label: "ソニー・ミュージックレーベルズのプレスリリース", url: PR("000003860.000013546") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 20_000_000, announcedOn: "2025-07-31", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1950855204368257195") } },
    { songId: "naisho-banashi", videoId: "1Cy9oaBAxns", kind: "mv", views: 5_000_000, announcedOn: "2025-09-05", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1963833859721871699") } },
    { songId: "chotokkyu-tousouchu", videoId: "d20dEAtbL08", kind: "mv", views: 5_000_000, announcedOn: "2025-09-29", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1972571759296876545") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 20_000_000, announcedOn: "2025-12-11", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("1998972258833019170") } },
    { songId: "tokubechu-shite", videoId: "F3P8vcZkIh4", kind: "mv", views: 30_000_000, announcedOn: "2026-01-07", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2008822526076739888") } },
    { songId: "tokubechu-shite", videoId: "70GLdTQk-HY", kind: "live", views: 10_000_000, announcedOn: "2026-03-12", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2031973462085157204") } },
    { songId: "shukipi", videoId: "hTu7a1kRXYQ", kind: "mv", views: 10_000_000, announcedOn: "2026-05-15", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2055238007922569430") } },
    { songId: "ohimesama-no-tsukurikata", videoId: "2udLA8-QuD8", kind: "mv", views: 5_000_000, announcedOn: "2026-06-26", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2070393975912169767") } },
    { songId: "zettai-idol-yamenaide", videoId: "17NBPoc78oM", kind: "mv", views: 30_000_000, announcedOn: "2026-09-30", source: { type: "official-x", label: "＝LOVE 公式 X", url: X("2105250583305486749") } },
  ].map((entry) => Object.freeze({ ...entry, source: Object.freeze(entry.source) }))
);
