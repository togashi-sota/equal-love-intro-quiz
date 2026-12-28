// 【2026-12-27 v469】MV ギャラリーの細かな直し（本人の依頼【1】【3】【5】）のテスト。記録：C:\EqualLove-ai-lab\v469\STATUS.md
//   1. TOP30：数が取れていない公式 MV があるときだけ、入口と TOP30 の画面の上に「N本の取得データに基づく」（全部取れているときは出さない）
//   2. 図鑑のいちばん上の説明を短く（本人の文）＋小さく「〇曲・〇本の公式動画」（登録データから数える）。規約の文は下の注記に残す
//   3. 「すべての MV」の絞り込みに「公開年」（公開日の無い MV はどの年にも入れない）。初めの並び（新しい順）は変えない
//   4. 季節の MV：曲名に季節の言葉がはっきり入っている曲だけ・その季節の間だけ今日の MV の下に1行（ほかの日は出さない）
// 再生回数はすべて作った数（テストの中で setOfficialVideoStats に渡すだけ）。
import { OFFICIAL_VIDEO_STATS_SCHEMA, setOfficialVideoStats, resetOfficialVideoStats, countOfficialVideos } from "../js/officialVideos.js";
import { mvViewTop30, listTop30Candidates, top30BasisText } from "../js/mvViewTop30.js";
import { listMvGalleryCards, filterMvGalleryCards, listMvGalleryFilterOptions, parseMvGalleryFilterValue, listMvGalleryYears, mvCardPublishedYear, pickSeasonMv, describeTodayMvs, MV_SEASON_FEATURES } from "../js/mvGalleryModel.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { resetYoutubeConsentMemoryForTest, saveYoutubeConsent, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const DAY = 864e5;
function statsFile(counts, fetchedAt) {
  const videos = {};
  Object.entries(counts).forEach(([id, count]) => (videos[id] = { viewCount: String(count), fetchedAt: fetchedAt.toISOString() }));
  return { schema: OFFICIAL_VIDEO_STATS_SCHEMA, source: "youtube-data-api-v3", fetchedAt: fetchedAt.toISOString(), expiresAt: new Date(fetchedAt.getTime() + 30 * DAY).toISOString(), videos, unavailable: [] };
}
function countsFor(candidates, skip = 0) {
  const counts = {};
  candidates.forEach((candidate, index) => {
    if (index < skip) return; // 先頭から skip 本は「取れていない」
    counts[candidate.videoId] = 1_000_003 + index * 123_457;
  });
  return counts;
}
const savedConsent = globalThis.localStorage ? globalThis.localStorage.getItem(YOUTUBE_CONSENT_KEY) : null;
function setConsent(on) {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (storage) {
    if (on) storage.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
    else storage.removeItem(YOUTUBE_CONSENT_KEY);
  } else if (on) saveYoutubeConsent(null);
}
function restoreConsent() {
  resetYoutubeConsentMemoryForTest();
  const storage = globalThis.localStorage;
  if (!storage) return;
  if (savedConsent === null) storage.removeItem(YOUTUBE_CONSENT_KEY);
  else storage.setItem(YOUTUBE_CONSENT_KEY, savedConsent);
}
function waitFor(check, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => (check() || Date.now() - started > timeoutMs ? resolve(check()) : setTimeout(tick, 20));
    tick();
  });
}

// ---- 1. 言葉の決まり（DOM なし） ----
function testBasisText() {
  const now = new Date();
  const candidates = listTop30Candidates();
  setConsent(true);
  try {
    setOfficialVideoStats(statsFile(countsFor(candidates), new Date(now.getTime() - 3600e3)), { now });
    assertEqual(top30BasisText(mvViewTop30({ now })), "", "v469 TOP30：全部取れているときは注意を出さない");
    setOfficialVideoStats(statsFile(countsFor(candidates, 1), new Date(now.getTime() - 3600e3)), { now });
    assertEqual(top30BasisText(mvViewTop30({ now })), `${candidates.length - 1}本の取得データに基づく`, "v469 TOP30：1本取れていないとき「N本の取得データに基づく」");
    setOfficialVideoStats(statsFile(countsFor(candidates, 1), new Date(now.getTime() - 4 * DAY)), { now });
    assertEqual(top30BasisText(mvViewTop30({ now })), "", "v469 TOP30：順位を出さない状態（古い）では注意も出さない");
  } finally {
    resetOfficialVideoStats();
    restoreConsent();
  }
}

function testYearFilter() {
  const cards = listMvGalleryCards({ now: new Date() });
  const years = listMvGalleryYears(cards);
  assertEqual([years.length > 0, years.every((year, index) => index === 0 || years[index - 1] > year)], [true, true], "v469 公開年：年の一覧は新しい年から");
  const total = years.reduce((sum, year) => sum + filterMvGalleryCards(cards, { type: "year", year }).cards.length, 0);
  const dated = cards.filter((card) => mvCardPublishedYear(card) !== null).length;
  assertEqual(total, dated, "v469 公開年：年ごとの本数の合計は、公開日のある MV の本数と同じ（どの年にも二重に入らない）");
  const noDate = [{ songId: "x", publishedOn: null }, { songId: "y", publishedOn: "2025-13" }];
  assertEqual([mvCardPublishedYear(noDate[0]), mvCardPublishedYear(noDate[1]), listMvGalleryYears(noDate)], [null, null, []], "v469 公開年：公開日が無い・読めない MV は年に入れない（推測しない）");
  const options = listMvGalleryFilterOptions(cards).filter((option) => option.group === "year");
  assertEqual([options.length, options[0]?.value, options[0]?.label], [years.length, `year:${years[0]}`, `${years[0]}年に公開`], "v469 公開年：選ぶ欄の行（「2026年に公開」の形）");
  assertEqual([parseMvGalleryFilterValue("year:2025"), parseMvGalleryFilterValue("year:abc")], [{ type: "year", year: 2025 }, { type: "all" }], "v469 公開年：選ぶ欄の値の読み方");
}

function testSeason() {
  const at = (ymd) => new Date(`${ymd}T03:00:00Z`); // 日本時間の昼
  const titleOf = new Map(SONGS.map((song) => [song.id, song.title]));
  const seasonWord = { spring: /桜|春/, summer: /夏|ナツ|サマー/, christmas: /クリスマス/ };
  // 【v471 data 係】曲名に季節の言葉が無い曲は、公式の発表（レーベルの PR TIMES・＝LOVE 公式サイト）の URL と、その発表の季節の言葉を officialBasis に持つときだけ
  const officialWord = { spring: /卒業|春|桜/, summer: /夏|サマー/, christmas: /クリスマス/ };
  const hasBasis = (feature, songId) => {
    const basis = feature.officialBasis?.[songId];
    return Boolean(basis) && /^https:\/\/(prtimes\.jp\/main\/html\/rd\/p\/\d+\.000013546\.html|equal-love\.jp\/)/.test(basis.url) && officialWord[feature.key].test(basis.words ?? "");
  };
  assertEqual(
    MV_SEASON_FEATURES.every((feature) => feature.songIds.every((songId) => (seasonWord[feature.key].test(titleOf.get(songId) ?? "") || hasBasis(feature, songId)) && SEICHI_MV_LEDGER.some((row) => row.songId === songId && row.mv === "official"))),
    true,
    "v469 季節の MV：どの曲も曲名に季節の言葉があるか公式の発表に季節の言葉があり、公式 MV が台帳にある（推測で選ばない・歌詞からは選ばない）"
  );
  assertEqual(
    [MV_SEASON_FEATURES[0].songIds.includes("kimi-no-dai-3-button"), ["umi-to-lemon-tea", "koi-hajimemashita"].every((songId) => MV_SEASON_FEATURES[1].songIds.includes(songId)), MV_SEASON_FEATURES.flatMap((feature) => Object.keys(feature.officialBasis ?? {}).filter((songId) => !feature.songIds.includes(songId)))],
    [true, true, []],
    "v471 季節の MV：公式の発表で「卒業ソング」の君の第3ボタンは春、「サマーソング」の海とレモンティー・「サマーラブソング」の恋、はじめました。は夏（根拠はその季節の曲だけに書く）"
  );
  assertEqual([pickSeasonMv({ now: at("2026-12-10") })?.songId, pickSeasonMv({ now: at("2026-12-25") })?.key, pickSeasonMv({ now: at("2026-12-26") }), pickSeasonMv({ now: at("2026-12-27") })], ["bokura-no-seifuku-christmas", "christmas", null, null], "v469 季節の MV：クリスマスは 12/1〜12/25 だけ（12/26 から出さない）");
  assertEqual([pickSeasonMv({ now: at("2026-03-15") })?.key, pickSeasonMv({ now: at("2026-04-16") }), pickSeasonMv({ now: at("2026-06-30") }), pickSeasonMv({ now: at("2026-01-15") })], ["spring", null, null, null], "v469 季節の MV：季節の外の日は出さない");
  const summer = new Set(["2026-07-01", "2026-07-02", "2026-07-03", "2026-08-31"].map((ymd) => pickSeasonMv({ now: at(ymd) })?.songId));
  assertEqual([summer.size >= 2, [...summer].every((songId) => MV_SEASON_FEATURES[1].songIds.includes(songId))], [true, true], "v469 季節の MV：夏は5曲（v471 で海とレモンティー・恋、はじめました。を足した）から日付で1曲（毎日かわる）");
  assertEqual(pickSeasonMv({ now: at("2026-12-10"), exclude: ["bokura-no-seifuku-christmas"] }), null, "v469 季節の MV：もう今日の MV に出ている曲は、もう1行出さない");
  const today = describeTodayMvs({ now: at("2026-12-10") });
  assertEqual([today.season?.songId === today.pick?.songId, today.anniversaries.some((row) => row.songId === today.season?.songId)], [false, false], "v469 季節の MV：今日のおすすめ・記念日と同じ曲にならない");
}

// ---- 2. 画面（ブラウザのときだけ） ----
async function testScreen() {
  if (typeof document === "undefined") return;
  const gallery = await import("../js/mvGalleryScreen.js");
  await gallery.ensureMvGalleryStyles();
  const now = new Date();
  const candidates = listTop30Candidates();
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:0;top:0;width:393px;";
  document.body.append(host);
  const ctxOf = (extra = {}) => ({ state: gallery.createMvGalleryState(), openTarget: () => {}, changeView: () => {}, thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, now: () => now, ...extra });
  setConsent(true);
  try {
    // 1本取れていない：入口（案B）と TOP30 の画面の上に注意
    setOfficialVideoStats(statsFile(countsFor(candidates, 1), new Date(now.getTime() - 3600e3)), { now });
    const basis = `${candidates.length - 1}本の取得データに基づく`;
    gallery.MV_GALLERY_TOP30_ENTRIES.forEach((variant) => {
      gallery.renderMvGallery(host, ctxOf({ top30Entry: variant }));
      const entry = host.querySelector(".mvg-sec--top30");
      assertEqual(entry.textContent.includes(basis), true, `v469 TOP30 入口（${variant}）：取れていない MV があるとき「${basis}」`);
    });
    gallery.renderMvGallery(host, ctxOf());
    const entryB = host.querySelector(".mvg-sec--top30");
    const note = entryB.querySelector(".mvg-top30-basis");
    assertEqual([entryB.dataset.top30Entry, Boolean(note), note && note.compareDocumentPosition(entryB.querySelector(".mvg-top30-card")) === Node.DOCUMENT_POSITION_FOLLOWING], ["b", true, true], "v469 TOP30 入口（既定の案B）：注意はカードの上");
    const pageCtx = ctxOf();
    pageCtx.state.view = "top30";
    gallery.renderMvGallery(host, pageCtx);
    await gallery.loadMvTop30Screen();
    await waitFor(() => host.querySelector(".mvg-top30-list"));
    gallery.renderMvGallery(host, pageCtx);
    const page = host.querySelector(".mvg-page--top30");
    const pageNote = page.querySelector(".mvg-top30-basis");
    assertEqual([Boolean(pageNote), pageNote?.textContent.startsWith(basis), pageNote && pageNote.compareDocumentPosition(page.querySelector(".mvg-top30-list")) === Node.DOCUMENT_POSITION_FOLLOWING], [true, true, true], "v469 TOP30 画面：注意は一覧の上（取得の日時のすぐ下）");
    assertEqual(page.querySelector(".mvg-top30-excluded"), null, "v469 TOP30 画面：下の「〇本は入れていません」は上の注意にまとめた（同じことを2回書かない）");
    // 全部取れている：注意を出さない
    setOfficialVideoStats(statsFile(countsFor(candidates), new Date(now.getTime() - 3600e3)), { now });
    gallery.renderMvGallery(host, ctxOf());
    assertEqual([host.querySelector(".mvg-top30-basis"), host.textContent.includes("取得データに基づく")], [null, false], "v469 TOP30 入口：全部取れているときは注意なし");
    gallery.renderMvGallery(host, pageCtx);
    assertEqual([host.querySelector(".mvg-top30-basis"), host.querySelector(".mvg-note").textContent.includes(`（${candidates.length}本）`)], [null, true], "v469 TOP30 画面：全部取れているときは注意なし（本数は今までの説明に）");
    // 公開年の絞り込み：選ぶ欄に「公開年」のまとまり。初めは「すべての MV」の新しい順のまま
    gallery.renderMvGallery(host, ctxOf());
    const select = host.querySelector(".mvg-filter");
    const yearGroup = [...select.querySelectorAll("optgroup")].find((group) => group.label === "公開年");
    assertEqual([Boolean(yearGroup), yearGroup?.querySelectorAll("option").length > 0, select.value, host.querySelector(".mvg-order").value], [true, true, "all", "newest"], "v469 公開年：選ぶ欄に「公開年」。初めは「すべての MV」の新しい順");
    select.value = yearGroup.querySelector("option").value;
    select.dispatchEvent(new Event("change"));
    await waitFor(() => host.querySelectorAll(".mvg-sec--all .mvg-card").length > 0);
    const year = Number(select.value.slice(5));
    const shown = [...host.querySelectorAll(".mvg-sec--all .mvg-card")].map((node) => node.dataset.songId);
    const expected = filterMvGalleryCards(listMvGalleryCards({ now }), { type: "year", year }).cards.map((card) => card.songId);
    assertEqual([shown.length > 0, shown.slice().sort().join(), expected.slice().sort().join()].slice(0, 2).concat(shown.slice().sort().join() === expected.slice().sort().join()), [true, shown.slice().sort().join(), true], `v469 公開年：${year}年を選ぶと、その年に公開された MV だけ`);
  } finally {
    host.remove();
    resetOfficialVideoStats();
    restoreConsent();
  }

  // 季節の MV：12/10 は今日の MV のいちばん下に1行。12/27 は出さない
  {
    const seasonHost = document.createElement("div");
    seasonHost.style.cssText = "position:absolute;left:0;top:0;width:393px;";
    document.body.append(seasonHost);
    try {
      const dec10 = new Date("2026-12-10T03:00:00Z");
      gallery.renderMvGallery(seasonHost, { state: gallery.createMvGalleryState(), openTarget: () => {}, changeView: () => {}, thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, now: () => dec10 });
      const rows = [...seasonHost.querySelectorAll(".mvg-sec--today .mvg-today-row")];
      const last = rows[rows.length - 1];
      assertEqual([last?.dataset.todayKind, last?.querySelector(".mvg-today-badge")?.textContent, seasonHost.querySelectorAll('[data-today-kind="season"]').length], ["season", "クリスマスの MV", 1], "v469 季節の MV（画面）：季節の間は今日の MV のいちばん下に1行だけ");
      assertEqual(last.getBoundingClientRect().height >= 44, true, "v469 季節の MV（画面）：押す所は 44px 以上");
      const dec27 = new Date("2026-12-27T03:00:00Z");
      gallery.renderMvGallery(seasonHost, { state: gallery.createMvGalleryState(), openTarget: () => {}, changeView: () => {}, thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, now: () => dec27 });
      assertEqual(seasonHost.querySelectorAll('[data-today-kind="season"]').length, 0, "v469 季節の MV（画面）：季節の外は出さない（画面は長くならない）");
    } finally {
      seasonHost.remove();
    }
  }

  // 図鑑のいちばん上の説明（本人の文）と、登録データから数えた曲数・本数
  const screen = await import("../js/officialVideosScreen.js");
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg` });
  await screen.waitOfficialVideosPanelShown();
  try {
    const counts = countOfficialVideos();
    assertEqual(overlay.querySelector(".ovd-lead").textContent, "＝LOVEの公式MV・ライブ・ダンス映像などを楽しめます。", "v469 図鑑：いちばん上の説明は本人の文");
    assertEqual(overlay.querySelector(".ovd-lead-count").textContent, `${counts.songs}曲・${counts.total}本の公式動画`, `v469 図鑑：小さく「${counts.songs}曲・${counts.total}本の公式動画」（登録データから数える）`);
    assertEqual(parseFloat(getComputedStyle(overlay.querySelector(".ovd-lead-count")).fontSize) < parseFloat(getComputedStyle(overlay.querySelector(".ovd-lead")).fontSize), true, "v469 図鑑：数の行は説明より小さい字");
    assertEqual(overlay.textContent.includes("YouTube の利用規約に同意したものとみなされます"), true, "v469 図鑑：規約の文（下の注記）はそのまま");
  } finally {
    screen.closeOfficialVideosPanel();
  }
}

export async function runMvGalleryV469Tests() {
  testBasisText();
  testYearFilter();
  testSeason();
  await testScreen();
}
