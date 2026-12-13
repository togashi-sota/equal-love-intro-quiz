// 【2026-12-06 v440】Instagram・X などから分かった聖地（C:\EqualLove-ai-lab\v440\sns\NOTES.md）のテスト。
// ・データの整合：同じ場所の重複なし・分類（SNS の場所を MV 撮影地にしない）・投稿の URL の形・私的な場所の印が無い・本文や画像を持たない
// ・古い形（post だけ）も新しい形（post ＋ posts）も読める
// ・「本人SNS・訪問地」の中で Instagram・X を絞り込める（メンバーから・近い順・全体検索でも出る）
// ・詳細に［Instagram の投稿を見る］［X の投稿を見る］（新しいタブ・埋め込みなし）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { validateSeichiData, postsOfAppearance, SEICHI_REVIEW_WORDS, isFilmingAppearance } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, snsPlatformCounts, entryHasSnsPlatform, buildMemberSections, buildNearList, describeSeichiFilters, sanitizeSeichiFilters } from "../js/seichiModel.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { openSeichi, openSpot } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { buildSnsPlaceCandidates, snsPlaceWordsOf, registeredSeichiNewsNumbers } from "../scripts/candidates/snsPlaceCandidates.mjs";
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
const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const POST_URL = {
  x: /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/,
  instagram: /^https:\/\/www\.instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/$/,
  blog: /^https:\/\/ameblo\.jp\/[a-z0-9-]+\/entry-\d+\.html$/,
};
// v440 で足した場所（調べの記録の代表。消されたり MV 撮影地にされたりしないことを確かめる）
// 【v440 R-18】太宰府天満宮・キャナルシティ博多・筥崎宮（出身地での年末年始の外出）・宝塚大劇場（私的な旅行）・世羅高原農場（出身地）は、私的な場所の見直しで外した
const V440_SPOTS = ["cafe-cervin-omiya", "youme-town-minami-yukuhashi", "lucua-osaka", "nagoya-parco", "hep-five", "jr-shinanomachi-station", "tower-records-shibuya"];

function runDataTests() {
  console.log("--- v440 SNS：データの整合 ---");
  const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN);
  assertEqual(result.errors, [], "聖地のデータの検証でエラーが無い（posts の形も含む）");
  assertEqual(V440_SPOTS.filter((id) => !SEICHI_SPOTS.some((spot) => spot.spotId === id)), [], "v440 の代表の場所がデータにある");

  // 同じ場所の重複なし：spotId・appearanceId・名前（括弧の前）＋都道府県
  const ids = SEICHI_SPOTS.map((spot) => spot.spotId);
  assertEqual(ids.length, new Set(ids).size, "spotId が重ならない");
  const appIds = SEICHI_APPEARANCES.map((item) => item.appearanceId);
  assertEqual(appIds.length, new Set(appIds).size, "appearanceId が重ならない");
  const nameKey = (spot) => `${String(spot.name).replace(/[（(].*$/, "").replace(/\s+/g, "")}|${spot.prefecture ?? spot.country}`;
  const names = new Map();
  const dupNames = [];
  SEICHI_SPOTS.forEach((spot) => {
    const key = nameKey(spot);
    if (names.has(key)) dupNames.push(`${names.get(key)} / ${spot.spotId}`);
    names.set(key, spot.spotId);
  });
  assertEqual(dupNames, [], "同じ名前・同じ都道府県の場所が2件無い（Instagram と X の両方に出た場所も1件）");
  // 同じ投稿の URL が、同じ場所に2回つながっていない（Instagram と X の両方は1つの場所に複数の関連情報として持つ）
  const postKeys = new Set();
  const dupPosts = [];
  SEICHI_APPEARANCES.forEach((item) => postsOfAppearance(item).forEach((post) => {
    if (!post.url) return;
    const key = `${item.spotId}|${post.url}`;
    if (postKeys.has(key)) dupPosts.push(key);
    postKeys.add(key);
  }));
  assertEqual(dupPosts, [], "同じ場所に同じ投稿が2回つながっていない");

  // 投稿の URL の形（Instagram・X・ブログ）と、本文・画像を持たない
  const badUrl = [];
  const withBody = [];
  SEICHI_APPEARANCES.forEach((item) => postsOfAppearance(item).forEach((post) => {
    if (post.url && POST_URL[post.platform] && !POST_URL[post.platform].test(post.url)) badUrl.push(`${item.appearanceId}：${post.url}`);
    if (["text", "body", "image", "images", "caption", "photo"].some((key) => key in post)) withBody.push(item.appearanceId);
  }));
  assertEqual(badUrl, [], "Instagram・X・ブログの投稿の URL が、それぞれの公開の投稿の形");
  assertEqual(withBody, [], "投稿の本文・画像（caption・photo を含む）を持たない");
  const nonHttps = SEICHI_APPEARANCES.flatMap((item) => (item.sources ?? []).filter((source) => !/^https:\/\//.test(source.url)).map(() => item.appearanceId));
  assertEqual(nonHttps, [], "登場の出典の URL はすべて https");

  // 分類：SNS・雑誌・イベント・コラボの登場だけの場所を「MV撮影地」の分類にしない／SNS の登場を撮影地と言わない
  const snsOnlyMv = INDEX.entries.filter((entry) => entry.spot.category === "mv-location" && entry.appearances.every((item) => ["sns", "magazine", "event", "collab", "exhibition"].includes(item.kind))).map((entry) => entry.id);
  assertEqual(snsOnlyMv, [], "SNS・取材・イベント・コラボだけの場所を MV 撮影地に分類しない");
  assertEqual(SEICHI_APPEARANCES.filter((item) => item.kind === "sns" && isFilmingAppearance(item)).length, 0, "SNS の登場は撮影地として数えない");
  const v440Mv = V440_SPOTS.filter((id) => INDEX.byId.get(id)?.appearances.some((item) => item.kind === "mv"));
  assertEqual(v440Mv, [], "v440 の SNS・公式企画の場所に MV の登場をつけていない");

  // 私的な場所の印が無い（自宅・実家・宿泊先・寮など。今までの点検の言葉＋ホテル・旅館・ゲストハウス）
  const privateWords = [...SEICHI_REVIEW_WORDS.filter((word) => word !== "学校"), "ホテル", "旅館", "ゲストハウス", "行きつけ", "家族と"];
  const v440Ids = new Set(SEICHI_APPEARANCES.filter((item) => postsOfAppearance(item).length > 0).map((item) => item.spotId));
  const privateHits = SEICHI_SPOTS.filter((spot) => v440Ids.has(spot.spotId)).filter((spot) => privateWords.some((word) => `${spot.name}${spot.evidence}`.includes(word))).map((spot) => spot.spotId);
  assertEqual(privateHits, [], "SNS の投稿がつながった場所に、自宅・宿泊先・行きつけなどの私的な場所の印が無い");
  const snsNoVisit = INDEX.entries.filter((entry) => entry.appearances.some((item) => item.kind === "sns") && entry.spot.visit === "no-visit").map((entry) => entry.id);
  assertEqual(snsNoVisit, [], "SNS の場所は一般に訪ねられる場所だけ（訪問をおすすめしない場所に SNS の登場をつけない）");

  // 索引（全体検索・質問AI）がデータと同じ数
  assertEqual(SEICHI_SEARCH_SPOTS.length, INDEX.entries.length, "全体検索・質問AI の軽い索引の場所の数がデータと同じ");
  assertEqual(["cafe-cervin-omiya", "lucua-osaka", "jr-ebisu-station"].every((id) => SEICHI_SEARCH_SPOTS.some((row) => row[0] === id)), true, "v440 の場所が軽い索引に入っている");
}

function runCompatTests() {
  console.log("--- v440 SNS：古い形と新しい形の投稿 ---");
  const old = { post: { url: "https://x.com/a/status/1", author: "A", postedAt: "2020-01-01", platform: "x", accessible: true } };
  assertEqual(postsOfAppearance(old).map((post) => post.platform), ["x"], "古い形（post だけ）を読める");
  const both = { ...old, posts: [{ url: "https://www.instagram.com/p/AbC/", author: "A", postedAt: null, platform: "instagram", accessible: true }] };
  assertEqual(postsOfAppearance(both).map((post) => post.platform), ["x", "instagram"], "新しい形（post ＋ posts）を順に読める");
  assertEqual(postsOfAppearance({}).length + postsOfAppearance({ posts: "壊れた値" }).length + postsOfAppearance({ post: { platform: "?" } }).length, 0, "投稿が無い・壊れた値は空として読む");
  // 【v440 R-18】私的な場所の見直しで、前に使っていた登場（住吉神社の X）を外したので、URL のある X の投稿を選ぶ
  const base = SEICHI_APPEARANCES.find((item) => item.kind === "sns" && item.post?.platform === "x" && item.post.url);
  const spot = SEICHI_SPOTS.find((item) => item.spotId === base.spotId);
  const check = (extra) => validateSeichiData([spot], [{ ...base, ...extra }], KNOWN).errors;
  assertEqual(check({}).length, 0, "古い形の登場はそのまま通る");
  assertEqual(check({ posts: [{ url: "https://www.instagram.com/p/AbC/", author: "A", postedAt: "2020-01-01", platform: "instagram", accessible: true }] }).length, 0, "posts（Instagram の2件目）を足しても通る");
  assertEqual(check({ posts: [{ ...base.post }] }).some((text) => text.includes("重なって")), true, "post と同じ URL を posts に入れると止める");
  assertEqual(check({ posts: [{ url: "http://x.com/a/status/1", author: "A", postedAt: null, platform: "x", accessible: true }] }).some((text) => text.includes("https")), true, "posts の URL も https だけ");
  assertEqual(check({ posts: [{ url: "https://x.com/a/status/2", author: "A", postedAt: null, platform: "x", accessible: true, text: "本文" }] }).some((text) => text.includes("本文")), true, "posts にも本文を入れられない");
  assertEqual(check({ posts: {} }).some((text) => text.includes("配列")), true, "posts は配列だけ");
}

function runFilterTests() {
  console.log("--- v440 SNS：Instagram・X の絞り込み・メンバー・近い順・全体検索 ---");
  const counts = snsPlatformCounts(INDEX, {});
  assertEqual([counts.instagram > 0, counts.x > 0, counts.all >= counts.instagram], [true, true, true], `本人SNS・訪問地の件数（すべて ${counts.all}・Instagram ${counts.instagram}・X ${counts.x}）`);
  const insta = filterSeichiEntries(INDEX, { section: "sns", snsPlatform: "instagram" });
  assertEqual(insta.every((entry) => entryHasSnsPlatform(entry, "instagram")), true, "Instagram を選ぶと、Instagram の投稿がある場所だけ");
  // 【v447 seichi】SNS の投稿の条件は区分とは別（かつ）。コラボの告知の投稿の場所は、区分を選ばずに X で絞ると出て、本人SNS・訪問地には入らない
  const x = filterSeichiEntries(INDEX, { section: "sns", snsPlatform: "x" });
  const xAll = filterSeichiEntries(INDEX, { snsPlatforms: ["x"] });
  assertEqual([x.every((entry) => entryHasSnsPlatform(entry, "x")), x.some((entry) => entry.id === "lucua-osaka"), xAll.some((entry) => entry.id === "lucua-osaka")], [true, false, true], "X を選ぶと X の投稿がある場所だけ（コラボの告知の投稿の場所は本人SNS・訪問地ではなく、区分なしの X で出る）");
  assertEqual(filterSeichiEntries(INDEX, { section: "live", snsPlatform: "x" }).every((entry) => entryHasSnsPlatform(entry, "x")), true, "ほかの区分でも投稿の場所の絞り込みが効く（かつ）");
  assertEqual(describeSeichiFilters({ section: "sns", snsPlatform: "instagram" }), ["本人SNS・訪問地", "Instagram の投稿"], "絞り込みの帯の言葉");
  assertEqual(sanitizeSeichiFilters({ section: "sns", snsPlatform: "x" }).snsPlatform, "all", "投稿の場所の絞り込みは保存された値から戻さない（開き直したら、すべての SNS）");
  // 【v441 seichi-sns】大谷映美里の昭和記念公園の Instagram（連休の近況投稿）は私的な外出として外したので、
  //   公式の遠征中の投稿（大場花菜 Instagram・ヒューストンの街並み）で確かめる
  const oba = filterSeichiEntries(INDEX, { section: "sns", snsPlatform: "instagram", memberId: "oba-hana" }).map((entry) => entry.id);
  assertEqual(oba.includes("houston-city"), true, "メンバー（大場花菜）＋Instagram でヒューストンが出る");
  const sections = buildMemberSections(INDEX, "oba-hana");
  assertEqual(sections.find((section) => section.id === "sns")?.items.some((item) => item.entry.id === "houston-city"), true, "メンバーから探す：大場花菜の「本人SNS・訪問地」にヒューストン");
  const near = buildNearList(INDEX, { lat: 33.5902, lng: 130.4207 });
  const nearIds = near.items.map((item) => item.entry.id);
  assertEqual(nearIds.slice(0, 15).includes("jr-hakata-city-kyushu-hall"), true, "近い順（博多駅から）：JR博多シティ（タワーレコードの来店）が近くに出る");
  const entries = buildAppSearchEntries();
  const found = (query, id) => searchAppEntries(entries, query, "seichi").results.some(({ entry }) => JSON.stringify(entry).includes(id));
  assertEqual([found("盆栽美術館", "omiya-bonsai-art-museum"), found("ルクア", "lucua-osaka")], [true, true], "全体検索で v440 の場所が見つかる");
  assertEqual(filterSeichiEntries(INDEX, { query: "インスタ" }).every((entry) => entry.platforms.has("instagram")), true, "聖地の検索「インスタ」で Instagram の投稿の場所");
}

async function runScreenTests() {
  console.log("--- v440 SNS：画面（絞り込みのチップ・詳細のリンク） ---");
  const screen = setupSeichiScreenForTest();
  const { main, spotBox } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    await waitFor(() => main.querySelector("#seichi-show-all"));
    main.querySelector("#seichi-show-all")?.click();
    await waitFor(() => main.querySelector("#seichi-section-chips"));
    // 【v447 seichi】SNS のチップは区分とは別の条件として「さらに絞り込む」の中にいつもある（閉じていれば見えない）
    assertEqual(Boolean(main.querySelector("#seichi-more-filters #seichi-sns-platform-chips")), true, "SNS の種類のチップは「さらに絞り込む」の中");
    assertEqual(main.querySelector("#seichi-more-filters")?.open, false, "初めは「さらに絞り込む」は閉じている（区分が「すべて」の画面を複雑にしない）");
    main.querySelector('#seichi-section-chips [data-section="sns"]')?.click();
    await waitFor(() => main.querySelector("#seichi-sns-platform-chips"));
    const chips = [...main.querySelectorAll("#seichi-sns-platform-chips [data-sns-platform]")];
    // 【v442 tiktok-sns】TikTok を足した（最後に［TikTok］）
    // 【v444 filters】複数選択にしたので［すべての SNS］は無くした（何も選ばない＝本人SNS・訪問地の全体）
    assertEqual(chips.map((chip) => chip.dataset.snsPlatform), ["instagram", "x", "tiktok"], "本人SNS・訪問地：［Instagram］［X］［TikTok］");
    assertEqual(chips.every((chip) => chip.getAttribute("aria-pressed") === "false"), true, "初めはどれも選ばない");
    chips[0].click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="instagram"][aria-pressed="true"]'));
    const counts = snsPlatformCounts(INDEX, { section: "sns" });
    assertEqual(main.querySelector('#seichi-sns-platform-chips [data-sns-platform="instagram"]')?.textContent, `Instagram（${counts.instagram}）`, "チップに件数");
    assertEqual(main.querySelector('#seichi-section-chips [data-section="sns"]')?.getAttribute("aria-pressed"), "true", "Instagram を選んでも区分（本人SNS・訪問地）は選んだまま");
    // 【v444 filters】区分は複数選べる：ライブを足しても SNS のチップは残る。本人SNS・訪問地を外すと消える
    main.querySelector('#seichi-section-chips [data-section="live"]')?.click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="live"][aria-pressed="true"]'));
    assertEqual(Boolean(main.querySelector("#seichi-sns-platform-chips")), true, "ほかの区分を足しても SNS の種類のチップは残る");
    main.querySelector('#seichi-section-chips [data-section="sns"]')?.click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="sns"][aria-pressed="false"]'));
    assertEqual(main.querySelector('#seichi-sns-platform-chips [data-sns-platform="instagram"]')?.getAttribute("aria-pressed"), "true", "【v447 seichi】本人SNS・訪問地を外しても SNS の選択は残る（区分とは別の条件）");

    // 詳細：Instagram と X のリンク（新しいタブ・noopener）
    openSpot("houston-city"); // 【v441】昭和記念公園の Instagram を外したので、ヒューストン（大場花菜 Instagram）で
    await waitFor(() => spotBox.querySelector(".seichi-post-link"));
    const instaLinks = [...spotBox.querySelectorAll('.seichi-post-link[data-post-platform="instagram"]')];
    assertEqual([instaLinks.length > 0, instaLinks.every((link) => link.textContent.includes("Instagram の投稿を見る")), instaLinks.every((link) => link.target === "_blank" && link.rel.includes("noopener"))], [true, true, true], "詳細に［Instagram の投稿を見る］（新しいタブ）");
    openSpot("lucua-osaka");
    await waitFor(() => spotBox.querySelector('.seichi-post-link[data-post-platform="x"]'));
    const xLinks = [...spotBox.querySelectorAll('.seichi-post-link[data-post-platform="x"]')];
    assertEqual([xLinks.length, xLinks[0]?.textContent.startsWith("X の投稿を見る（1）"), xLinks[1]?.textContent.startsWith("X の投稿を見る（2）")], [2, true, true], "同じ出来事の X の投稿が2件なら（1）（2）");
    assertEqual(spotBox.querySelectorAll("iframe, blockquote.twitter-tweet, blockquote.instagram-media").length, 0, "投稿は埋め込まない（押したときだけ開く）");
    openSpot("eiffel-tower");
    await waitFor(() => spotBox.querySelector('.seichi-post-link[data-post-platform="blog"]'));
    assertEqual(spotBox.querySelector('.seichi-post-link[data-post-platform="blog"]')?.textContent.startsWith("ブログを見る"), true, "ブログは［ブログを見る］");
  } finally {
    screen.cleanup();
  }
}

function runCandidateTests() {
  console.log("--- v440 SNS：公式の最新情報から聖地の候補（確認待ち） ---");
  assertEqual(snsPlaceWordsOf("○○シングル発売記念 スペシャルリリースイベント開催決定！").length > 0, true, "リリースイベントの題は候補");
  assertEqual(snsPlaceWordsOf("コラボカフェのオンライン抽選受付開始のお知らせ"), [], "オンライン・抽選・受付の題は候補にしない");
  const registered = registeredSeichiNewsNumbers(SEICHI_APPEARANCES);
  assertEqual(registered.has("11477"), true, "聖地のデータにつながったお知らせ（JR 東日本 TRAIN キャンペーン）は登録済み");
  const newsData = { items: [
    { id: "n1", title: "TRAINキャンペーン開催決定！", publishedOn: "2026-12-01", url: "https://equal-love.jp/news/detail/11477" },
    { id: "n2", title: "新しいコラボカフェの開催が決定！", publishedOn: "2026-12-02", url: "https://equal-love.jp/news/detail/99999" },
    { id: "n3", title: "新曲のMV公開", publishedOn: "2026-12-03", url: "https://equal-love.jp/news/detail/99998" },
    { id: "n4", title: "ポップアップストア開催決定", publishedOn: "2026-12-04", url: "https://equal-love.jp/news/detail/99997" },
  ] };
  const result = buildSnsPlaceCandidates({ newsData, appearances: SEICHI_APPEARANCES, decisions: [{ id: "seichi-place-n4", decision: "rejected" }], today: "2026-12-06" });
  assertEqual([result.candidates.map((item) => item.id), result.candidates[0]?.review, result.skipped.registered, result.skipped.decided], [["seichi-place-n2"], "pending", 1, 1], "候補は確認待ち（pending）だけ。登録済み・人の判断済みは外す");
  assertEqual(SEICHI_SPOTS.some((spot) => spot.status === "unverified"), false, "未確認のまま聖地のデータに入った場所は無い");
}

export async function runSeichiSnsV440Tests() {
  runCandidateTests();
  runDataTests();
  runCompatTests();
  runFilterTests();
  await runScreenTests();
}
