// 【v442 tiktok-sns】TikTok を聖地の SNS の絞り込みに足した・公式の投稿のリンク・Instagram の投稿のリンクの登録漏れの直し（C:\EqualLove-ai-lab\v442\tiktok-sns\NOTES.md）
// ・TikTok の投稿は、公式サイトからリンクされた公式アカウント（＝LOVE 公式・メンバー本人）の公開の動画だけ。URL の形・投稿日（動画 ID の時刻）を確かめる
// ・本文・サムネイル・動画を持たない。画面は直接リンクだけ（埋め込み・tiktok.com の script を読み込まない）
// ・「本人SNS・訪問地」の中の［すべての SNS］［Instagram］［X］［TikTok］で絞り込める。検索「TikTok」「ティックトック」でも出る
// ・Instagram：sources に個別の投稿の URL があるのに投稿のリンクになっていなかったもの（登録の漏れ）を直した
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { GROUP_INFO } from "../js/data/groupInfo.js";
import { postsOfAppearance, SEICHI_SNS_PLATFORM_FILTERS, SEICHI_SNS_PLATFORM_FILTER_LABELS, validateSeichiData } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, snsPlatformCounts, entryHasSnsPlatform, describeSeichiFilters, sanitizeSeichiFilters, buildSceneList, recreatePostUrlOf } from "../js/seichiModel.js";
import { openSeichi, openSpot } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const TIKTOK_VIDEO_URL = /^https:\/\/www\.tiktok\.com\/@([A-Za-z0-9_.]+)\/video\/(\d{15,20})$/;
// 公式サイト（equal-love.jp のグループ・メンバーのページ）からリンクされた TikTok のアカウント（groupInfo.js・members.js の officialLinks）
const OFFICIAL_TIKTOK_ACCOUNTS = new Set(
  [GROUP_INFO.officialLinks?.tiktok, ...MEMBERS.map((member) => member.officialLinks?.tiktok)]
    .filter(Boolean)
    .map((url) => url.replace(/^https:\/\/www\.tiktok\.com\/@/, "").replace(/\/$/, "")),
);
// 動画 ID の上位 32 ビットは投稿の時刻（UNIX 秒）。日本時間の日付
const jstDateOfVideoId = (id) => new Date(Number(BigInt(id) >> 32n) * 1000 + 9 * 3600 * 1000).toISOString().slice(0, 10);
const tiktokPosts = () => SEICHI_APPEARANCES.flatMap((item) => postsOfAppearance(item).filter((post) => post.platform === "tiktok").map((post) => ({ item, post })));
// v442 で公式の TikTok の投稿を足した登場（代表）
const V442_TIKTOK_APPEARANCES = [
  "fujiq-highland-conifer-forest--8th-tour",
  "okinawa-convention-center--8th-tour",
  "ig-arena--8th-tour",
  "osaka-jo-hall--8th-tour",
  "ariake-arena--timeless-tales-extra",
  "saitama-city-hall--oba-ambassador-2026",
  "soga-sports-park--rijf-2026",
];

function runDataTests() {
  console.log("--- v442 TikTok：投稿のデータ（公式アカウント・URL・日付・本文なし） ---");
  assertEqual(
    [...OFFICIAL_TIKTOK_ACCOUNTS].sort(),
    ["equal_love_12", "equal_love_anna", "equal_love_emiri", "equal_love_hana_", "equal_love_kiara", "equal_love_nagisa", "equal_love_risa_"],
    "公式サイトからリンクされた TikTok（＝LOVE 公式・現役5人・卒業1人）",
  );
  const list = tiktokPosts();
  assertEqual(list.length >= 14, true, `TikTok の投稿のリンク（${list.length}件）`);
  const bad = list
    .filter(({ post }) => {
      const match = TIKTOK_VIDEO_URL.exec(post.url ?? "");
      return !match || !OFFICIAL_TIKTOK_ACCOUNTS.has(match[1]) || post.postedAt !== jstDateOfVideoId(match[2]) || post.accessible !== true || !/公式TikTok$/.test(post.author);
    })
    .map(({ item }) => item.appearanceId);
  assertEqual(bad, [], "TikTok の投稿は公式アカウントの動画の URL・投稿日は動画 ID の日付（日本時間）・投稿者は「… 公式TikTok」");
  const forbiddenKeys = ["text", "body", "image", "images", "thumbnail", "thumbnailUrl", "embed", "html"];
  assertEqual(list.filter(({ post }) => forbiddenKeys.some((key) => key in post)).length, 0, "TikTok の投稿に本文・サムネイル・埋め込みの HTML を持たない");
  assertEqual(list.filter(({ item }) => item.kind === "sns").length, 0, "TikTok だけを根拠にした「SNS の投稿」の登場は無い（公演・出演のお礼の投稿を、公式に確かめた既存の登場に付けただけ）");
  const missing = V442_TIKTOK_APPEARANCES.filter((id) => !postsOfAppearance(SEICHI_APPEARANCES.find((item) => item.appearanceId === id)).some((post) => post.platform === "tiktok"));
  assertEqual(missing, [], "公演・出演のお礼の公式 TikTok を付けた登場");
  const urls = list.map(({ post }) => post.url);
  assertEqual(urls.length, new Set(urls).size, "同じ TikTok の投稿を2つの登場に重ねて付けていない");
  const noSource = list.filter(({ item, post }) => !(item.sources ?? []).some((source) => source.url === post.url && ["official", "member"].includes(source.kind))).map(({ item }) => item.appearanceId);
  assertEqual(noSource, [], "TikTok の投稿は根拠（sources）にも入れた（種類：公式／本人）");
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, { songIds: SONGS.map((s) => s.id), memberIds: MEMBERS.map((m) => m.id), liveIds: LIVE_EVENTS.map((l) => l.id) });
  assertEqual(result.errors, [], "聖地のデータ全体の検証が通る");
}

function runInstagramTests() {
  console.log("--- v442：Instagram の投稿のリンクの登録漏れ ---");
  // sources に Instagram の個別の投稿があるのに、投稿のリンク（post・posts）になっていない登場。
  // 例外：大谷映美里の連休の近況投稿（昭和記念公園）＝私的な外出として v441 で SNS の登場を外したもの。根拠としてだけ残し、ボタンにしない
  // 　　　ホテル（西長門リゾートホテル）＝本人の方針（宿泊先は載せない）に近い場所なので、投稿のボタンは増やさない（場所の扱いは別の担当の判断）
  const PRIVATE_SOURCE_ONLY = new Set(["showa-kinen-park--mirinya-picnic-2026", "hotel-nishinagato-resort--seishun-subliminal"]);
  const leaks = SEICHI_APPEARANCES.filter((item) => !PRIVATE_SOURCE_ONLY.has(item.appearanceId))
    .filter((item) => (item.sources ?? []).some((source) => /^https:\/\/www\.instagram\.com\/(p|reel)\//.test(source.url ?? "") && !postsOfAppearance(item).some((post) => post.url === source.url)))
    .map((item) => item.appearanceId);
  assertEqual(leaks, [], "Instagram の個別の投稿が根拠にあれば、詳細に［Instagram の投稿を見る］が出る");
  // 【v447 seichi】SNS の投稿は区分とは別の条件。観光協会の公式の投稿（角島大橋＝MV の撮影地）は区分なしの Instagram で出て、本人SNS・訪問地には入らない
  const insta = filterSeichiEntries(INDEX, { snsPlatforms: ["instagram"] }).map((entry) => entry.id);
  assertEqual(["space-center-houston", "tsunoshima-ohashi"].every((id) => insta.includes(id)), true, "Instagram で絞るとヒューストンの宇宙センター（瀧脇・諸橋）・角島大橋（観光協会の公式）も出る");
  assertEqual(filterSeichiEntries(INDEX, { sections: ["sns"], snsPlatforms: ["instagram"] }).some((entry) => entry.id === "tsunoshima-ohashi"), false, "角島大橋（観光協会の公式の投稿・MV の撮影地）は本人SNS・訪問地に入らない");
  assertEqual(insta.includes("showa-kinen-park"), false, "私的な外出の近況投稿の場所は Instagram の絞り込みに出さない");
}

function runFilterTests() {
  console.log("--- v442 TikTok：絞り込み・検索 ---");
  assertEqual(SEICHI_SNS_PLATFORM_FILTERS, ["all", "instagram", "x", "tiktok"], "［すべての SNS］［Instagram］［X］［TikTok］の順");
  assertEqual(SEICHI_SNS_PLATFORM_FILTER_LABELS.tiktok, "TikTok", "名前");
  const counts = snsPlatformCounts(INDEX, {});
  // 【v447 seichi】TikTok の投稿（公演のお礼など公式の投稿）は区分を選ばずに絞る。本人SNS・訪問地には入らない
  const tiktok = filterSeichiEntries(INDEX, { snsPlatforms: ["tiktok"] });
  assertEqual(filterSeichiEntries(INDEX, { sections: ["sns"], snsPlatforms: ["tiktok"] }).length, 0, "本人SNS・訪問地 かつ TikTok は 0 か所（今の TikTok の投稿は公式の公演・委嘱式の告知だけ）");
  assertEqual([counts.tiktok, tiktok.length > 0, tiktok.every((entry) => entryHasSnsPlatform(entry, "tiktok"))], [tiktok.length, true, true], `TikTok を選ぶと TikTok の投稿のリンクがある場所だけ（${counts.tiktok}か所）`);
  assertEqual(tiktok.some((entry) => entry.id === "fujiq-highland-conifer-forest"), true, "公演のお礼の投稿の会場（富士急ハイランド・コニファーフォレスト）も入る");
  const oba = filterSeichiEntries(INDEX, { snsPlatforms: ["tiktok"], memberId: "oba-hana" }).map((entry) => entry.id);
  assertEqual(oba.includes("saitama-city-hall"), true, "メンバー（大場花菜）＋TikTok で観光大使の委嘱式の場所");
  assertEqual(describeSeichiFilters({ section: "sns", snsPlatform: "tiktok" }), ["本人SNS・訪問地", "TikTok の投稿"], "絞り込みの帯の言葉");
  assertEqual(sanitizeSeichiFilters({ section: "sns", snsPlatform: "tiktok" }).snsPlatform, "all", "保存された値からは戻さない（開き直したら、すべての SNS）");
  // 「場面を再現する」：TikTok の投稿（公演・出演のお礼）だけの登場は、場面の一覧・［この場面を再現する］の根拠にしない
  const tiktokOnly = SEICHI_APPEARANCES.filter((item) => item.post?.platform === "tiktok");
  assertEqual([tiktokOnly.length > 0, tiktokOnly.every((item) => recreatePostUrlOf(item) === null)], [true, true], "TikTok の投稿は再現の参考の URL にしない");
  const sceneKeys = new Set(buildSceneList(INDEX).map((scene) => scene.appearance.appearanceId));
  assertEqual(tiktokOnly.filter((item) => sceneKeys.has(item.appearanceId) && !/youtube\.com|youtu\.be/.test(item.url ?? "")).map((item) => item.appearanceId), [], "TikTok の投稿を付けた公演は「場面を再現する」の一覧に増えない");
  assertEqual(recreatePostUrlOf(SEICHI_APPEARANCES.find((item) => item.appearanceId === "space-center-houston--oba-x-2024")), "https://x.com/hana_oba/status/1824065716905271417", "X・Instagram の投稿は今までどおり再現の参考になる");
  for (const word of ["TikTok", "ティックトック"]) {
    const found = filterSeichiEntries(INDEX, { query: word });
    assertEqual([found.length > 0, found.every((entry) => entry.platforms.has("tiktok"))], [true, true], `聖地の検索「${word}」で TikTok の投稿の場所`);
  }
}

async function runScreenTests() {
  console.log("--- v442 TikTok：画面（チップ・［TikTok の投稿を見る］・埋め込みなし） ---");
  const screen = setupSeichiScreenForTest();
  const { main, spotBox } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    await waitFor(() => main.querySelector("#seichi-show-all"));
    main.querySelector("#seichi-show-all")?.click();
    await waitFor(() => main.querySelector("#seichi-section-chips"));
    // 【v447 seichi】区分を選ばずに「さらに絞り込む」の中の［TikTok］で絞る
    await waitFor(() => main.querySelector("#seichi-sns-platform-chips"));
    const chips = [...main.querySelectorAll("#seichi-sns-platform-chips [data-sns-platform]")];
    assertEqual(chips.map((chip) => chip.dataset.snsPlatform), ["instagram", "x", "tiktok"], "［Instagram］［X］［TikTok］（【v444】［すべての SNS］は無くした）");
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]')?.click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"][aria-pressed="true"]'));
    const counts = snsPlatformCounts(INDEX, {});
    assertEqual(main.querySelector("#seichi-more-filters")?.open, true, "【v447 seichi】SNS で絞っているあいだは「さらに絞り込む」を開いたまま（条件が見える）");
    assertEqual(main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]')?.textContent, `TikTok（${counts.tiktok}）`, "チップに件数");

    openSpot("fujiq-highland-conifer-forest");
    await waitFor(() => spotBox.querySelector('.seichi-post-link[data-post-platform="tiktok"]'));
    const links = [...spotBox.querySelectorAll('.seichi-post-link[data-post-platform="tiktok"]')];
    assertEqual(
      [
        links.length,
        links[0]?.textContent.startsWith("TikTok の投稿を見る（1）"),
        links[1]?.textContent.startsWith("TikTok の投稿を見る（2）"),
        links.every((link) => link.target === "_blank" && link.rel.includes("noopener") && TIKTOK_VIDEO_URL.test(link.href)),
      ],
      [2, true, true, true],
      "詳細に［TikTok の投稿を見る（1）（2）］（公演1日目・2日目。新しいタブ・noopener）",
    );
    const tourCard = spotBox.querySelector('[data-appearance-id="fujiq-highland-conifer-forest--8th-tour"]');
    assertEqual([Boolean(tourCard), tourCard?.querySelector(".seichi-recreate-button") ?? null], [true, null], "公演のお礼の TikTok だけでは［この場面を再現する］を出さない");
    openSpot("saitama-city-hall");
    await waitFor(() => spotBox.querySelector('.seichi-post-link[data-post-platform="tiktok"]'));
    assertEqual(spotBox.querySelector('.seichi-post-link[data-post-platform="tiktok"]')?.textContent.startsWith("TikTok の投稿を見る"), true, "1件だけなら番号なしの［TikTok の投稿を見る］");
    assertEqual(spotBox.querySelectorAll('iframe, blockquote.tiktok-embed, script[src*="tiktok.com"]').length, 0, "TikTok は埋め込まない（プレイヤー・embed.js を読み込まない）");
    assertEqual(document.querySelectorAll('script[src*="tiktok.com"], iframe[src*="tiktok.com"]').length, 0, "ページ全体にも tiktok.com の script・iframe が無い");
  } finally {
    screen.cleanup();
  }
}

export async function runSeichiTiktokV442Tests() {
  runDataTests();
  runInstagramTests();
  runFilterTests();
  await runScreenTests();
}
