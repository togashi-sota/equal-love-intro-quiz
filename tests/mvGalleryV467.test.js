// 【v467 mvx14】MV ギャラリーの最終調整のテスト（2026-12-27。記録：C:\EqualLove-ai-lab\v467\mvx14\NOTES.md）
//   1. 今日の MV：MV 公開記念日が何本もある日の並べ方（MV_GALLERY_TODAY_LAYOUT）
//   2. 推しの公式動画（絞り込みの選ぶ欄。メンバーのページと同じデータ）
//   3. 動画ごとのお気に入り（js/favoriteVideos.js。端末の中に動画 ID だけ）
// 今日のおすすめの回し方のテストは tests/mvGallery.test.js の testTodaysPickSchedule。
// 作ったデータ（台帳・推し・お気に入り）は、テストの中で関数に渡すだけ（js/data・data/ に書かない。端末の記録は元に戻す）。
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { listAllOfficialVideos, mainMvVideoId } from "../js/officialVideos.js";
import { listFavoriteGalleryVideos, describeTodayMvs } from "../js/mvGalleryModel.js";
import { buildGalleryOshiGuide, listGalleryOshiMemberIds, parseOshiFilterValue } from "../js/mvGalleryOshi.js";
import { getMemberUnitSongs, getMemberSoloSongs } from "../js/memberUtils.js";
import { FAVORITE_VIDEOS_LIMIT, getFavoriteVideoIds, isFavoriteVideo, toggleFavoriteVideo } from "../js/favoriteVideos.js";
import { assertEqual } from "./test-utils.js";

const ALL_VIDEOS = listAllOfficialVideos();
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));

// 試験用の端末の保存（Map で作る。本物の localStorage に触らない）
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}

// ---- 3. 動画ごとのお気に入り ----
function testFavoriteVideos() {
  const storage = fakeStorage();
  const mv = mainMvVideoId(SONGS.find((song) => mainMvVideoId(song.id)).id);
  const fancam = ALL_VIDEOS.find((video) => video.kind === "fancam" || /FAN CAM/.test(video.label))?.id ?? ALL_VIDEOS.find((video) => !video.isMainMv).id;
  assertEqual(getFavoriteVideoIds(storage), [], "動画のお気に入り：はじめは空");
  assertEqual([toggleFavoriteVideo(mv, storage), toggleFavoriteVideo(fancam, storage), isFavoriteVideo(mv, storage)], [true, true, true], "動画のお気に入り：入れる（MV・FAN CAM などどの動画でも）");
  const [key] = [...storage.map.keys()];
  assertEqual([/^equalLoveIntroQuiz\.(player\.[^.]+\.)?favoriteVideos$/.test(key), JSON.parse(storage.map.get(key))], [true, [mv, fancam]], "動画のお気に入り：保存は動画 ID の配列だけ（題・再生回数・画像は入れない）・プレイヤーごとのキー");
  assertEqual([toggleFavoriteVideo(mv, storage), getFavoriteVideoIds(storage)], [false, [fancam]], "動画のお気に入り：もう一度押すと外れる");
  assertEqual([toggleFavoriteVideo("not a video id", storage), toggleFavoriteVideo("", storage), getFavoriteVideoIds(storage)], [false, false, [fancam]], "動画のお気に入り：動画 ID の形でないものは入れない");
  // 壊れた保存・形の違う中身は読み捨てる（アプリは止まらない）
  assertEqual(getFavoriteVideoIds(fakeStorage({ [key]: "{broken" })), [], "動画のお気に入り：壊れた保存は空として読む");
  assertEqual(getFavoriteVideoIds(fakeStorage({ [key]: JSON.stringify([mv, 12, mv, "x", { id: fancam }]) })), [mv], "動画のお気に入り：形の違う中身・重なりは読み捨てる");
  const full = fakeStorage({ [key]: JSON.stringify(Array.from({ length: FAVORITE_VIDEOS_LIMIT }, (_, i) => `TESTVID${String(i).padStart(4, "0")}`)) });
  assertEqual([toggleFavoriteVideo(mv, full), getFavoriteVideoIds(full).length], [false, FAVORITE_VIDEOS_LIMIT], `動画のお気に入り：${FAVORITE_VIDEOS_LIMIT}本より多くは入れない`);
  // ギャラリーの一覧：新しく入れた順・図鑑に無い ID は出さない（保存からは消さない）
  const rows = listFavoriteGalleryVideos([mv, "TESTVIDGONE", fancam]);
  assertEqual(rows.map((row) => row.videoId), [fancam, mv], "動画のお気に入り（ギャラリー）：新しく入れた順・図鑑に無い動画は出さない");
  assertEqual([rows[1].isMainMv, rows[0].isMainMv, Boolean(rows[0].kindLabel), rows.every((row) => row.target.focusVideoId === row.videoId || row.target.url)], [true, false, true, true], "動画のお気に入り（ギャラリー）：MV かどうか・種類の札・押すとその動画");
  assertEqual(JSON.stringify(rows).match(/viewCount|views|thumbnail/), null, "動画のお気に入り（ギャラリー）：再生回数・画像の URL を持たない");
}

// ---- 2. 推しの公式動画 ----
function testOshiGuide() {
  const activeCount = MEMBERS.length;
  let checked = 0;
  MEMBERS.forEach((member) => {
    const guide = buildGalleryOshiGuide(member.id);
    if (!guide) return;
    checked += 1;
    // MV：センター・ユニット・ソロの曲で、公式 MV のある曲だけ（全員曲で、センターでない曲は入れない）
    const units = new Set(getMemberUnitSongs(SONGS, MEMBERS, member.id).map((song) => song.id));
    const solos = new Set(getMemberSoloSongs(SONGS, MEMBERS, member.id).map((song) => song.id));
    const wrongMv = [...guide.mvRoles].filter(([songId, label]) => {
      const song = SONGS.find((item) => item.id === songId);
      if (!mainMvVideoId(songId)) return true;
      if (label === "ユニット曲") return !units.has(songId);
      if (label === "ソロ曲") return !solos.has(songId);
      return !(Array.isArray(song.center) && song.center.includes(member.name));
    });
    // その人が中心の動画：データの memberIds にその人がいる・全員（memberIds の無い／全員分の）動画でない・MV の本編でない
    const wrongFocus = guide.focusVideos.filter((entry) => !entry.video.memberIds?.includes(member.id) || entry.video.memberIds.length >= activeCount || entry.video.isMainMv);
    assertEqual([wrongMv.length, wrongFocus.length], [0, 0], `推しの公式動画：${member.name}（MV ${guide.mvRoles.size}・中心の動画 ${guide.focusVideos.length}）はセンター・ユニット・ソロの MV と、本人が中心の動画だけ`);
  });
  assertEqual(checked > 0, true, `推しの公式動画：動画のあるメンバー ${checked}人を確かめた`);
  // 全員が出る動画（memberIds の無い動画）は、だれの「中心の動画」にも入らない
  const groupVideoIds = new Set(ALL_VIDEOS.filter((video) => !video.memberIds?.length).map((video) => video.id));
  const leaked = MEMBERS.flatMap((member) => buildGalleryOshiGuide(member.id)?.focusVideos ?? []).filter((entry) => groupVideoIds.has(entry.video.id));
  assertEqual(leaked.length, 0, "推しの公式動画：全員が出る動画を、推しの個人の動画として出さない");
  // 札：単独のセンターは「センター」、W センター・ユニット曲・ソロ曲
  const labels = new Set(MEMBERS.flatMap((member) => [...(buildGalleryOshiGuide(member.id)?.mvRoles.values() ?? [])]));
  assertEqual(["センター", "Wセンター", "ユニット曲", "ソロ曲"].every((label) => labels.has(label)), true, "推しの公式動画：札は センター・Wセンター・ユニット曲・ソロ曲（メンバーのページと同じ言葉）");
  // 推しの並び：最推しが先・登録の順・重なりと知らない ID は外す
  const [a, b, c] = MEMBERS.map((member) => member.id);
  assertEqual(listGalleryOshiMemberIds({ favoriteIds: [a, b, c, b, "no-such-member"], mostOshiId: c }), [c, a, b], "推しの公式動画：最推しが先、ほかは登録した順（重なり・知らない人は外す）");
  assertEqual(listGalleryOshiMemberIds({ favoriteIds: [], mostOshiId: null }), [], "推しの公式動画：推しがいなければ空");
  assertEqual([parseOshiFilterValue(`oshi:${a}`), parseOshiFilterValue("oshi:no-such"), parseOshiFilterValue("all")], [a, null, null], "推しの公式動画：選ぶ欄の値の読み方");
}

// ---- 1. 今日の MV の並べ方（画面。ブラウザのときだけ） ----
// 作った台帳：公式 MV の先頭から count 本の公開日を、その日の月日（1〜count 年前）にする
function fakeLedger(ymd, count) {
  const year = Number(ymd.slice(0, 4));
  return SONGS.filter((song) => mainMvVideoId(song.id))
    .slice(0, count)
    .map((song, index) => ({ songId: song.id, mv: "official", videoUrl: `https://www.youtube.com/watch?v=${mainMvVideoId(song.id)}`, dateSource: "official-news", publishedAt: `${year - 1 - index}-${ymd.slice(5)}` }));
}

async function testTodayLayouts() {
  if (typeof document === "undefined") return;
  const gallery = await import("../js/mvGalleryScreen.js");
  await gallery.ensureMvGalleryStyles();
  const day = "2027-01-01";
  const now = new Date(`${day}T03:00:00Z`);
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:0;top:0;width:393px;";
  document.body.append(host);
  const ctxOf = (extra = {}) => ({ state: gallery.createMvGalleryState(), openTarget() {}, changeView() {}, thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, now: () => now, oshiMemberIds: [], favoriteVideoIds: [], ...extra });
  try {
    assertEqual([gallery.MV_GALLERY_TODAY_LAYOUTS.includes(gallery.MV_GALLERY_TODAY_LAYOUT), gallery.MV_GALLERY_TODAY_LAYOUT], [true, "fold"], "v467 今日の MV：既定の並べ方は fold（いちばん新しい記念日とおすすめの2行＋［ほかの MV 公開記念日を見る］）");
    const ledger = fakeLedger(day, 4);
    const view = describeTodayMvs({ now, ledger });
    assertEqual(view.anniversaries.length, 4, "v467 今日の MV（作った台帳）：記念日 4本の日");
    const measure = (layout) => {
      gallery.renderMvGallery(host, ctxOf({ mvLedger: ledger, todayLayout: layout }));
      const today = host.querySelector(".mvg-sec--today");
      const rows = [...today.querySelectorAll(".mvg-today-row")];
      const visible = rows.filter((row) => row.getBoundingClientRect().height > 0);
      return {
        today,
        rows,
        visible,
        layout: today.dataset.todayLayout,
        height: Math.round(today.getBoundingClientRect().height),
        toAll: Math.round(host.querySelector(".mvg-sec--all").getBoundingClientRect().top - today.getBoundingClientRect().top),
      };
    };
    const results = {};
    gallery.MV_GALLERY_TODAY_LAYOUTS.forEach((layout) => (results[layout] = measure(layout)));
    // どの並べ方でも、記念日 4本とおすすめは全部（DOM に）ある・データの関数と同じ順・押す所は 44px 以上・再生しない
    gallery.MV_GALLERY_TODAY_LAYOUTS.forEach((layout) => {
      const r = measure(layout);
      const expected = [...view.anniversaries.map((row) => `anniversary:${row.songId}`), ...(view.pick ? [`pick:${view.pick.songId}`] : [])];
      assertEqual(r.rows.map((row) => `${row.dataset.todayKind}:${row.dataset.songId}`), expected, `v467 今日の MV（${layout}）：記念日 → おすすめの順で全部ある`);
      assertEqual([r.layout, r.visible.every((row) => row.getBoundingClientRect().height >= 44), host.querySelectorAll(".mvg iframe, .mvg video, .mvg audio").length], [layout, true, 0], `v467 今日の MV（${layout}）：見えている行は 44px 以上・再生しない`);
    });
    const pickRows = view.pick ? 1 : 0;
    assertEqual(
      [results.rows.visible.length, results.compact.visible.length, results.fold.visible.length],
      [4 + pickRows, 4 + pickRows, 1 + pickRows],
      "v467 今日の MV：rows・compact は全部の行、fold はいちばん新しい記念日とおすすめだけが見える"
    );
    // fold の［ほかの MV 公開記念日（3本）を見る］：押すとその場に開く・もう一度で閉じる（画面は移らない）
    const fold = measure("fold");
    const more = fold.today.querySelector(".mvg-today-more");
    assertEqual([more.textContent, more.getAttribute("aria-expanded"), more.getBoundingClientRect().height >= 44], ["ほかの MV 公開記念日（3本）を見る ›", "false", true], "v467 今日の MV（fold）：［ほかの MV 公開記念日（3本）を見る］・押せる高さ");
    more.click();
    assertEqual([more.getAttribute("aria-expanded"), fold.rows.filter((row) => row.getBoundingClientRect().height > 0).length, more.textContent], ["true", 4 + pickRows, "ほかの MV 公開記念日を閉じる"], "v467 今日の MV（fold）：押すと全部の記念日がその場に開く");
    more.click();
    assertEqual(fold.rows.filter((row) => row.getBoundingClientRect().height > 0).length, 1 + pickRows, "v467 今日の MV（fold）：もう一度押すと閉じる");
    // 「すべての MV」までの距離：fold・strip は rows より短い（記念日が4本の日）
    assertEqual(
      [results.fold.toAll < results.rows.toAll, results.strip.toAll < results.rows.toAll, results.compact.toAll < results.rows.toAll],
      [true, true, true],
      `v467 今日の MV：記念日4本の日の「すべての MV」までの距離（rows ${results.rows.toAll}px・compact ${results.compact.toAll}px・strip ${results.strip.toAll}px・fold ${results.fold.toAll}px）`
    );
    // 記念日が1本以下の日は、どの並べ方でも同じ形（fold の［見る］も出ない）
    const one = fakeLedger(day, 1);
    gallery.renderMvGallery(host, ctxOf({ mvLedger: one, todayLayout: "fold" }));
    assertEqual([host.querySelectorAll(".mvg-today-row").length, host.querySelector(".mvg-today-more")], [1 + (describeTodayMvs({ now, ledger: one }).pick ? 1 : 0), null], "v467 今日の MV（fold）：記念日が1本の日は［見る］を出さない");
    // 記念日の言葉に順位・人気を出さない
    gallery.renderMvGallery(host, ctxOf({ mvLedger: ledger }));
    assertEqual(/人気|ランキング|\d+位/.test(host.querySelector(".mvg-sec--today").textContent), false, "v467 今日の MV：順位や人気の言葉を出さない");
  } finally {
    host.remove();
  }
}

// ---- 2・3 の画面（ブラウザのときだけ）：選ぶ欄の中だけに足す・推しの絞り込み・お気に入りの動画 ----
async function testGalleryFilters() {
  if (typeof document === "undefined") return;
  const gallery = await import("../js/mvGalleryScreen.js");
  await gallery.ensureMvGalleryStyles();
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:0;top:0;width:393px;";
  document.body.append(host);
  const ctxOf = (extra = {}) => ({ state: gallery.createMvGalleryState(), openTarget() {}, changeView() {}, thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, oshiMemberIds: [], favoriteVideoIds: [], ...extra });
  try {
    // 推しがいない：選べない案内の1行だけ。上に欄を足さない（ギャラリーの区切りは今の4つ）
    gallery.renderMvGallery(host, ctxOf());
    const sections = [...host.querySelectorAll(".mvg > section")].map((node) => node.dataset.gallerySection);
    const hint = host.querySelector('.mvg-filter option[value="oshi-hint"]');
    // 【v468 g15】「MV再生回数 TOP30」の入口（top30）は本人の追加の依頼で足した区切り（推し・お気に入りの欄ではない）。推し・お気に入りで区切りが増えないことは今まで通り確かめる
    assertEqual([sections.filter((name) => name !== "today"), Boolean(hint?.disabled)], [["recent", "milestones", "top30", "all"], true], "v467 推し・お気に入りの動画：ギャラリーの上に欄を足さない（選ぶ欄の中だけ。v468 の TOP30 の入口のほか）・推しがいないときは選べない案内");
    // 推しがいる（作った登録：野口衣織）
    const oshi = "noguchi-iori";
    const guide = buildGalleryOshiGuide(oshi);
    const state = gallery.createMvGalleryState();
    gallery.renderMvGallery(host, ctxOf({ oshiMemberIds: [oshi], state }));
    const option = host.querySelector(`.mvg-filter option[value="oshi:${oshi}"]`);
    assertEqual([option?.textContent, option?.parentElement.label], [`${MEMBER_BY_ID.get(oshi).name}（${guide.count}）`, "推しの公式動画"], "v467 推し：選ぶ欄の「推しの公式動画」に名前と本数");
    const select = host.querySelector(".mvg-filter");
    select.value = `oshi:${oshi}`;
    select.dispatchEvent(new Event("change"));
    const cards = [...host.querySelectorAll(".mvg-sec--all > .mvg-grid .mvg-card")];
    const focus = host.querySelector(".mvg-oshi-focus");
    assertEqual(
      [cards.length, cards.every((card) => guide.mvRoles.has(card.dataset.songId) && card.querySelector(".mvg-card-role")?.textContent === guide.mvRoles.get(card.dataset.songId)), focus.hidden, focus.querySelectorAll(".mvg-card").length],
      [guide.mvRoles.size, true, false, guide.focusVideos.length],
      "v467 推し：絞り込むと、センター・ユニット・ソロの MV（札つき）と、本人が中心の公式動画"
    );
    assertEqual(host.querySelector(".mvg-filter-note").textContent.includes("全員が出る動画は、ここには入れていません"), true, "v467 推し：全員の動画を入れていないことを書く");
    select.value = "all";
    select.dispatchEvent(new Event("change"));
    assertEqual([host.querySelector(".mvg-oshi-focus").hidden, host.querySelectorAll(".mvg-card-role").length], [true, 0], "v467 推し：「すべての MV」に戻すと、中心の動画の欄は隠れ、札も消える");
    // お気に入りの動画（作った登録：MV 1本と、MV でない動画 1本）
    const mv = mainMvVideoId(SONGS.find((song) => mainMvVideoId(song.id)).id);
    const other = ALL_VIDEOS.find((video) => !video.isMainMv && video.songIds.length).id;
    gallery.renderMvGallery(host, ctxOf({ favoriteVideoIds: [mv, other] }));
    const favSelect = host.querySelector(".mvg-filter");
    const favOption = favSelect.querySelector('option[value="favorite-videos"]');
    assertEqual([favOption?.textContent, favOption?.previousElementSibling?.value], ["お気に入りの動画（2）", "favorite"], "v467 お気に入りの動画：選ぶ欄の「お気に入り曲」の次");
    favSelect.value = "favorite-videos";
    favSelect.dispatchEvent(new Event("change"));
    const favCards = [...host.querySelectorAll(".mvg-sec--all > .mvg-grid .mvg-card")];
    assertEqual(favCards.map((card) => card.dataset.videoId), [other, mv], "v467 お気に入りの動画：新しく入れた順（MV でない動画も）");
    gallery.renderMvGallery(host, ctxOf({ favoriteVideoIds: [] }));
    const emptySelect = host.querySelector(".mvg-filter");
    emptySelect.value = "favorite-videos";
    emptySelect.dispatchEvent(new Event("change"));
    assertEqual(host.querySelector(".mvg-empty")?.textContent.includes("［☆ お気に入り］"), true, "v467 お気に入りの動画：まだ無いときは入れ方を書く");
  } finally {
    host.remove();
  }
}

// ---- 3 の画面：曲のページの［☆ お気に入り］（図鑑を開く。端末の記録はテストの前に戻す） ----
async function testFavoriteButton() {
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  const { getPlayerKeyPrefix } = await import("../js/playerProfile.js");
  const key = `equalLoveIntroQuiz.${getPlayerKeyPrefix()}favoriteVideos`;
  const saved = localStorage.getItem(key);
  try {
    localStorage.removeItem(key);
    const song = SONGS.find((item) => mainMvVideoId(item.id));
    screen.openOfficialVideosPanel({ songId: song.id, baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg` });
    await screen.waitOfficialVideosPanelShown();
    const button = document.querySelector(`.ovd-overlay .ovd-video[data-video-id="${mainMvVideoId(song.id)}"] .ovd-fav`);
    assertEqual([Boolean(button), button?.getAttribute("aria-pressed"), button?.getBoundingClientRect().height >= 44], [true, "false", true], "v467 お気に入りの動画：曲のページの動画に［☆ お気に入り］（押せる高さ）");
    button.click();
    assertEqual([button.getAttribute("aria-pressed"), button.textContent, JSON.parse(localStorage.getItem(key))], ["true", "★ お気に入り", [mainMvVideoId(song.id)]], "v467 お気に入りの動画：押すと入る（端末に動画 ID だけ）");
    button.click();
    assertEqual([button.getAttribute("aria-pressed"), JSON.parse(localStorage.getItem(key))], ["false", []], "v467 お気に入りの動画：もう一度押すと外れる");
    assertEqual(document.querySelectorAll(".ovd-overlay iframe").length, 0, "v467 お気に入りの動画：押しても再生しない");
    screen.closeOfficialVideosPanel();
  } finally {
    if (saved === null) localStorage.removeItem(key);
    else localStorage.setItem(key, saved);
  }
}

export async function runMvGalleryV467Tests() {
  console.log("--- MV ギャラリーの最終調整（v467 mvx14） ---");
  testFavoriteVideos();
  testOshiGuide();
  await testTodayLayouts();
  await testGalleryFilters();
  await testFavoriteButton();
}
