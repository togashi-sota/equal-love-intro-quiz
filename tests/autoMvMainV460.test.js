// 【2026-12-23 v460 auto9】自動の索引の「新しい MV」を、MV の本編だけにする（seichi9 の指摘）。
// v459 の判定（「MV」「Music Video」の文字があれば MV）では、公式チャンネルのショート動画の告知（題に #ハッシュタグ）・
// メンバー紹介・「MV白ドレスver.」が MV に数えられ、2026-12-23 の公開データの「新しい MV」21件がすべてこの種類だった。
// 本物の題（tests/fixtures/autoMvTitlesV460.js）で、①台帳の公式 MV を1本も落とさない ②告知・別の版を入れない を確かめる。
import { isMvTitle, findNewMvVideos, knownMvVideoIds } from "../js/autoLiveMv.js";
import { buildMvItems } from "../js/autoFeedCore.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { MV_TITLE_FIXTURE } from "./fixtures/autoMvTitlesV460.js";
import { assertEqual } from "./test-utils.js";

export async function runAutoMvMainV460Tests() {
  console.log("===== 【v460 auto9】新しい MV は本編だけ =====");
  const { officialMv, nonMvSongVideos, indexedPromos, otherChannelVideos } = MV_TITLE_FIXTURE;
  // ① 台帳の公式 MV（79本）を全部 MV と判定する（見落としなし）
  assertEqual(officialMv.length, SEICHI_MV_LEDGER.filter((row) => row.mv === "official").length, "A: 見本は台帳の公式 MV の全曲分");
  assertEqual(officialMv.filter((video) => !isMvTitle(video.title)).map((video) => video.songId), [], "A: 台帳の公式 MV は1本も落とさない（【MV full】・』MV【YouTube ver.】 も本編）");
  // ② 2026-12-23 に索引に入っていた21件は、どれも MV と判定しない
  assertEqual([indexedPromos.length, indexedPromos.filter((video) => isMvTitle(video.title)).length], [21, 0], "B: 索引の「新しい MV」だった告知21件（#ハッシュタグ・メンバー紹介・白ドレスver.・Music Videoが公開！）は MV ではない");
  // ③ 曲の動画のうち MV でないもの（振り付け など）・同じ日の公式チャンネルのほかの動画
  assertEqual(nonMvSongVideos.filter((video) => isMvTitle(video.title)).map((video) => video.title), [], "C: 曲の動画でも、振り付けなどは MV ではない");
  const channelMv = otherChannelVideos.filter((video) => isMvTitle(video.title)).map((video) => video.title);
  assertEqual([channelMv.length, channelMv.every((title) => title.normalize("NFKC").includes("【MV full】"))], [2, true], "C: 公式チャンネルの最新50本で MV と判定するのは本編の2本（夢の続き・夏名残サマーチューン）だけ（Dance／360°／Position Shuffle／Korean／One-Take／LIVE full は除く）");
  // 書き方のちがい
  assertEqual(
    ["＝LOVE（イコールラブ）/ 22nd Single『新しい曲』【MV】", "＝LOVE「新しい曲」MV", "新しい曲 Music Video", "＝LOVE /『新しい曲』MV【YouTube ver.】", "新しい曲 MV #shorts", "【MV】新しい曲 白ドレスver.", "新しい曲 MV Teaser", "【＝LOVEメンバー紹介】「新しい曲」MV公開中", "新しい曲 Music Videoが公開！"].map(isMvTitle),
    [true, true, true, true, false, false, false, false, false],
    "D: 本編の印（【MV】・」MV・Music Video・YouTube ver.）と、本編ではないもの（#shorts・別の版・ティザー・メンバー紹介・公開の告知）"
  );
  // ④ 索引を作る所（autoFeedCore）でも、告知は入らず本編は入る
  const now = new Date("2026-12-23T00:00:00Z");
  const youtubeData = {
    schema: 1,
    fetchedAt: "2026-12-22T18:07:53.582Z",
    expiresAt: "2027-01-21T18:07:53.582Z",
    videos: [...indexedPromos, { id: "newMainMv01", title: "＝LOVE（イコールラブ）/ 22nd Single『見本の曲』【MV full】" }].map((video, index) => ({ ...video, publishedAt: `2026-12-${String(1 + (index % 20)).padStart(2, "0")}`, kind: "video" })),
  };
  const items = buildMvItems({ youtubeData, songs: SONGS, mvLedger: SEICHI_MV_LEDGER, now });
  assertEqual(items.map((item) => item.key), ["mv:newMainMv01"], "E: 索引の「新しい MV」は本編だけ（告知21件は入らない）");
  assertEqual(findNewMvVideos({ videos: officialMv.map((video) => ({ ...video, kind: "video" })), knownIds: knownMvVideoIds(SONGS, SEICHI_MV_LEDGER) }), [], "E: 台帳にある MV は「新しい MV」に出さない（前からの決まり）");
}
