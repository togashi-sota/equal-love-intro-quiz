// 【v468 g15】MV再生回数 TOP30 のテスト（2026-12-27・本人の追加の依頼【1】【3】【4】【5】。記録：C:\EqualLove-ai-lab\v468\g15\NOTES.md）
//   1. 順位の決まり（js/mvViewTop30.js の mvViewTop30()）：公式 MV だけ・同じ数のときは台帳の順・数が無い動画を 0回にしない・
//      古い／期限切れ／同意の前／読めていないときは出さない・30位で切る・新しい公式 MV が台帳に足されたら入る・重複は1本
//   2. 画面（ブラウザのときだけ）：入口の3案・TOP30 の画面の行（順位・正確な数・1〜3位の色・押すと曲のページ）・状態ごとの説明・
//      取得の日時・外した本数・「すべての MV」の並びは変わらない・今日の MV の説明を消した・開いたときに読む
// 再生回数はすべて作った数（テストの中で setOfficialVideoStats に渡すだけ。js/data・data/ に書かない）。
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import {
  OFFICIAL_VIDEO_STATS_SCHEMA,
  setOfficialVideoStats,
  resetOfficialVideoStats,
  loadOfficialVideoStats,
  youtubeVideoIdFromUrl,
} from "../js/officialVideos.js";
import { mvViewTop30, mvViewRankOfSong, listTop30Candidates, MV_VIEW_TOP_LIMIT } from "../js/mvViewTop30.js";
import { listMvGalleryCards, sortMvGalleryCards, parseMvGalleryTab } from "../js/mvGalleryModel.js";
import { resetYoutubeConsentMemoryForTest, saveYoutubeConsent, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE } from "../js/youtubeConsentState.js";
import { assertEqual } from "./test-utils.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-27T03:00:00Z");
const YES = () => true;
const NO = () => false;
const SONG_TITLE = new Map(SONGS.map((song) => [song.id, song.title]));

// 試験用の再生回数のファイル。counts：動画 ID → 数（無い動画は「取れていない」）
function statsFile(counts, { fetchedAt = new Date(NOW.getTime() - 2 * 60 * 60 * 1000), perVideoAt = {}, unavailable = [] } = {}) {
  const videos = {};
  Object.entries(counts).forEach(([id, count]) => {
    videos[id] = { viewCount: String(count), fetchedAt: (perVideoAt[id] ?? fetchedAt).toISOString() };
  });
  return {
    schema: OFFICIAL_VIDEO_STATS_SCHEMA,
    source: "youtube-data-api-v3",
    fetchedAt: fetchedAt.toISOString(),
    expiresAt: new Date(fetchedAt.getTime() + 30 * DAY).toISOString(),
    videos,
    unavailable: unavailable.map((id) => ({ id, since: fetchedAt.toISOString() })),
  };
}

// 台帳の公式 MV に、台帳の順で決まった違う数（後ろほど多い＝並びが台帳の順と逆になる）
function countsFor(candidates, base = 1_000_003) {
  const counts = {};
  candidates.forEach((candidate, index) => (counts[candidate.videoId] = base + index * 123_457));
  return counts;
}

// ---- 1. 順位の決まり ----
function testRules() {
  const candidates = listTop30Candidates();
  const officialCount = SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official").length;
  assertEqual([candidates.length > 0, candidates.length <= officialCount], [true, true], `TOP30：対象は台帳の公式 MV（${candidates.length}本）`);
  assertEqual(
    candidates.every((candidate) => SEICHI_MV_LEDGER.some((entry) => entry.songId === candidate.songId && entry.mv === "official" && youtubeVideoIdFromUrl(entry.videoUrl) === candidate.videoId)),
    true,
    "TOP30：対象はどれも台帳の mv: \"official\" の動画"
  );
  // 公式 MV でない台帳の行（none・unknown）に数があっても入らない
  const notOfficial = SEICHI_MV_LEDGER.filter((entry) => entry.mv !== "official" && youtubeVideoIdFromUrl(entry.videoUrl ?? ""));
  const counts = countsFor(candidates);
  notOfficial.forEach((entry) => (counts[youtubeVideoIdFromUrl(entry.videoUrl)] = 999_999_999));
  setOfficialVideoStats(statsFile(counts), { now: NOW });
  let top = mvViewTop30({ now: NOW, consent: YES });
  assertEqual([top.status, top.items.length, top.total, top.excluded], ["ok", Math.min(MV_VIEW_TOP_LIMIT, candidates.length), candidates.length, 0], "TOP30：30位まで・対象の本数・外した本数 0");
  assertEqual(top.items.some((item) => item.viewCount === 999_999_999), false, "TOP30：公式 MV でない動画（台帳の none・unknown）は数が多くても入らない");
  // 多い順・取った数そのもの（丸めない）・1位から順に番号
  const expected = [...candidates].sort((a, b) => counts[b.videoId] - counts[a.videoId]).slice(0, MV_VIEW_TOP_LIMIT);
  assertEqual(top.items.map((item) => item.videoId), expected.map((candidate) => candidate.videoId), "TOP30：再生回数の多い順");
  assertEqual(top.items.map((item) => item.rank), Array.from({ length: top.items.length }, (_, i) => i + 1), "TOP30：順位は 1 から続く番号");
  assertEqual(top.items.every((item) => item.viewCount === counts[item.videoId]), true, "TOP30：数は取った値そのもの（約〇万回に丸めない）");
  assertEqual(top.items.some((item) => item.rank > MV_VIEW_TOP_LIMIT), false, "TOP30：31位より下は返さない");

  // 同じ数のときは台帳の順（安定した並び）。何度呼んでも同じ
  const tie = {};
  candidates.forEach((candidate) => (tie[candidate.videoId] = 5_000_000));
  setOfficialVideoStats(statsFile(tie), { now: NOW });
  top = mvViewTop30({ now: NOW, consent: YES });
  assertEqual(top.items.map((item) => item.videoId), candidates.slice(0, MV_VIEW_TOP_LIMIT).map((candidate) => candidate.videoId), "TOP30：同じ数のときは台帳の順");
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).items.map((item) => item.videoId), top.items.map((item) => item.videoId), "TOP30：同じデータなら何度呼んでも同じ並び");

  // 数が取れていない動画は 0回にしないで外す（外した本数を返す）。YouTube で公開されていない動画も外す
  const missing = candidates.slice(-3).map((candidate) => candidate.videoId); // いちばん数の多い3本
  const partial = countsFor(candidates);
  missing.forEach((id) => delete partial[id]);
  const gone = candidates[candidates.length - 4].videoId;
  setOfficialVideoStats(statsFile(partial, { unavailable: [gone] }), { now: NOW });
  top = mvViewTop30({ now: NOW, consent: YES });
  assertEqual([top.status, top.excluded, top.items.some((item) => missing.includes(item.videoId) || item.videoId === gone), top.items.some((item) => item.viewCount === 0)], ["ok", 4, false, false], "TOP30：数の無い動画・公開されていない動画は 0回にせず外す（外した本数 4）");
  // 1本だけ前の回の数が残って古い（3日を過ぎた）ものも、今の数として比べない
  const oldOne = candidates[candidates.length - 1].videoId;
  setOfficialVideoStats(statsFile(countsFor(candidates), { perVideoAt: { [oldOne]: new Date(NOW.getTime() - 4 * DAY) } }), { now: NOW });
  top = mvViewTop30({ now: NOW, consent: YES });
  assertEqual([top.items.some((item) => item.videoId === oldOne), top.excluded], [false, 1], "TOP30：1本だけ古い数（3日を過ぎた）は入れない");

  // 出さない状態：同意の前・ファイルの取得が古い（stale）・期限切れ・形が違う・まだ無い・読み込み中・読めない・数が1本も無い
  setOfficialVideoStats(statsFile(countsFor(candidates)), { now: NOW });
  assertEqual([mvViewTop30({ now: NOW, consent: NO }).status, mvViewTop30({ now: NOW, consent: NO }).items.length], ["noConsent", 0], "TOP30：同意の前は出さない");
  assertEqual(mvViewRankOfSong(top.items[0].songId, { now: NOW, consent: NO }), null, "TOP30：同意の前は曲の順位も答えない");
  setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(NOW.getTime() - 4 * DAY) }), { now: NOW });
  const stale = mvViewTop30({ now: NOW, consent: YES });
  assertEqual([stale.status, stale.items.length, Boolean(stale.fetchedAt)], ["stale", 0, true], "TOP30：自動の取得が止まって古い（3日を過ぎた）ときは出さない（最後の取得の日時だけ返す）");
  setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(NOW.getTime() - 31 * DAY) }), { now: NOW });
  assertEqual([mvViewTop30({ now: NOW, consent: YES }).status, mvViewTop30({ now: NOW, consent: YES }).items.length], ["expired", 0], "TOP30：期限切れ（30日を過ぎた）は出さない");
  setOfficialVideoStats({ schema: 999 }, { now: NOW });
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).status, "error", "TOP30：形の違うファイルは出さない（error）");
  setOfficialVideoStats(null, { now: NOW });
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).status, "pending", "TOP30：ファイルがまだ無いときは出さない（pending）");
  resetOfficialVideoStats();
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).status, "pending", "TOP30：まだ読んでいないときは出さない（pending）");
  setOfficialVideoStats(statsFile({}), { now: NOW });
  const empty = mvViewTop30({ now: NOW, consent: YES });
  assertEqual([empty.status, empty.items.length, empty.excluded], ["empty", 0, candidates.length], "TOP30：数が1本も無いときは出さない（empty）");

  // 新しい公式 MV が台帳に足されたら、自動で対象に入る（一覧をどこにも書かない）。同じ動画 ID・同じ曲の2本目は1本にまとめる
  const newEntry = { songId: "__test_new_song__", mv: "official", videoUrl: "https://www.youtube.com/watch?v=TESTNEWMV01", publishedAt: "2027-03-10" };
  const dupVideo = { ...SEICHI_MV_LEDGER.find((entry) => entry.mv === "official"), songId: "__test_dup_video__" };
  const dupSong = { songId: candidates[0].songId, mv: "official", videoUrl: "https://www.youtube.com/watch?v=TESTDUPSONG" };
  const ledger = [...SEICHI_MV_LEDGER, newEntry, dupVideo, dupSong];
  assertEqual(listTop30Candidates(ledger).length, candidates.length + 1, "TOP30：台帳に足した新しい公式 MV が対象に入る・同じ動画・同じ曲の2本目は入らない");
  const withNew = { ...countsFor(candidates), TESTNEWMV01: 900_000_001, TESTDUPSONG: 900_000_002 };
  setOfficialVideoStats(statsFile(withNew), { now: NOW });
  top = mvViewTop30({ now: NOW, consent: YES, ledger });
  assertEqual([top.items[0].videoId, top.items[0].songId, top.items.some((item) => item.videoId === "TESTDUPSONG"), top.total], ["TESTNEWMV01", "__test_new_song__", false, candidates.length + 1], "TOP30：新しい公式 MV は数に合わせた順位に入る（重複は入らない）");
  // 30位で切る：31本以上あっても30本
  assertEqual(top.items.length, MV_VIEW_TOP_LIMIT, "TOP30：31本以上あっても30位まで");
  // 曲の順位：30位まで・31位より下は null
  const rank31 = [...listTop30Candidates(ledger)].sort((a, b) => withNew[b.videoId] - withNew[a.videoId])[MV_VIEW_TOP_LIMIT];
  assertEqual([mvViewRankOfSong("__test_new_song__", { now: NOW, consent: YES, ledger }), mvViewRankOfSong(rank31.songId, { now: NOW, consent: YES, ledger })], [1, null], "TOP30：曲の順位は30位まで（31位より下は答えない）");
  resetOfficialVideoStats();
}

// 読み込み中・読めない（loadOfficialVideoStats を作った fetch で動かす）
const NOT_FOUND_FETCH = async () => ({ ok: false, status: 404, json: async () => ({}) });

async function testLoadingStates() {
  // 前のテストで図鑑を開いたときの読み込みが残っていれば、終わるのを待つ（その読み込みを横取りしない）
  await loadOfficialVideoStats({ fetchImpl: NOT_FOUND_FETCH });
  resetOfficialVideoStats();
  let release;
  const pending = new Promise((resolve) => (release = resolve));
  const loading = loadOfficialVideoStats({ fetchImpl: () => pending, now: () => NOW, force: true });
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).status, "loading", "TOP30：読み込み中は出さない（loading）");
  release({ status: 500, ok: false, json: async () => ({}) });
  await loading;
  assertEqual(mvViewTop30({ now: NOW, consent: YES }).status, "error", "TOP30：読めなかったときは出さない（error）");
  resetOfficialVideoStats();
}

// 直接開く入口（質問AI の案内）："gallery:top30"
function testEntryArg() {
  assertEqual([parseMvGalleryTab("gallery:top30").section, parseMvGalleryTab("gallery", { section: "top30" }).section, parseMvGalleryTab("gallery:xxx").section], ["top30", "top30", null], "TOP30：\"gallery:top30\" で TOP30 の画面を直接開ける（知らない行き先は最初の画面）");
}

// ---- 2. 画面（ブラウザのときだけ） ----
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
    const tick = () => {
      if (check() || Date.now() - started > timeoutMs) resolve(check());
      else setTimeout(tick, 20);
    };
    tick();
  });
}

async function testScreen() {
  if (typeof document === "undefined") return;
  const gallery = await import("../js/mvGalleryScreen.js");
  const { createMvGalleryState, renderMvGallery } = gallery;
  await gallery.ensureMvGalleryStyles();
  const realNow = new Date();
  const candidates = listTop30Candidates();
  const counts = countsFor(candidates);
  const skipped = candidates[candidates.length - 1].videoId; // いちばん数の多い1本を「取れていない」に
  delete counts[skipped];
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:0;top:0;width:393px;";
  document.body.append(host);
  const opened = [];
  const views = [];
  const ctxOf = (extra = {}) => ({
    state: createMvGalleryState(),
    openTarget: (target) => opened.push(target),
    changeView: (view) => views.push(view),
    thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`,
    now: () => realNow,
    ...extra,
  });
  try {
    setConsent(true);
    setOfficialVideoStats(statsFile(counts, { fetchedAt: new Date(realNow.getTime() - 2 * 60 * 60 * 1000) }), { now: realNow });
    const top = mvViewTop30({ now: realNow });
    assertEqual([top.status, top.excluded], ["ok", 1], "TOP30 画面：作った数（1本だけ取れていない）");

    // 入口の3案：どれも再生記念の下・今日の MV の上。押す所は 44px 以上。押すと TOP30 の画面へ
    assertEqual(gallery.MV_GALLERY_TOP30_ENTRIES.includes(gallery.MV_GALLERY_TOP30_ENTRY), true, `TOP30 入口：既定（${gallery.MV_GALLERY_TOP30_ENTRY}）は3案のどれか`);
    gallery.MV_GALLERY_TOP30_ENTRIES.forEach((variant) => {
      renderMvGallery(host, ctxOf({ top30Entry: variant }));
      const sections = [...host.querySelectorAll(".mvg > .mvg-sec")].map((node) => node.dataset.gallerySection);
      const at = sections.indexOf("top30");
      assertEqual([sections[at - 1], sections.slice(at + 1).includes("all"), sections[sections.length - 1]], ["milestones", true, "all"], `TOP30 入口（${variant}）：再生記念のすぐ下（すべての MV は最後のまま）`);
      const entry = host.querySelector(".mvg-sec--top30");
      assertEqual([entry.dataset.top30Entry, entry.dataset.top30Status], [variant, "ok"], `TOP30 入口（${variant}）：形と状態`);
      const taps = [...entry.querySelectorAll("button, a")];
      assertEqual(taps.length > 0 && taps.every((node) => node.getBoundingClientRect().height >= 44), true, `TOP30 入口（${variant}）：押す所は 44px 以上`);
      assertEqual(/(^|[^\d,])0回/.test(entry.textContent), false, `TOP30 入口（${variant}）：「0回」と出さない`);
      views.length = 0;
      (entry.querySelector(".mvg-top30-row, .mvg-top30-card, .mvg-top30-all")).click();
      assertEqual(views, ["top30"], `TOP30 入口（${variant}）：押すと TOP30 の画面`);
    });
    renderMvGallery(host, ctxOf({ top30Entry: "b" }));
    const card = host.querySelector(".mvg-top30-card");
    assertEqual([card.dataset.videoId, card.querySelector(".mvg-top30-title").textContent, card.querySelector(".mvg-top30-views").textContent], [top.items[0].videoId, SONG_TITLE.get(top.items[0].songId), `${top.items[0].viewCount.toLocaleString("ja-JP")}回`], "TOP30 入口（b）：いまの1位のサムネイル・曲名・正確な数");
    assertEqual(host.querySelector(".mvg-sec--top30 .mvg-count").textContent.endsWith("時点・YouTube"), true, "TOP30 入口（b）：取得の日時を添える");
    renderMvGallery(host, ctxOf({ top30Entry: "c" }));
    const mini = [...host.querySelectorAll(".mvg-sec--top30 .mvg-top30-item")];
    assertEqual(mini.map((row) => row.querySelector(".mvg-top30-line").dataset.videoId), top.items.slice(0, 3).map((item) => item.videoId), "TOP30 入口（c）：1〜3位の3行（mvViewTop30 の順）");
    opened.length = 0;
    mini[1].querySelector(".mvg-top30-line").click();
    assertEqual(opened, [{ songId: top.items[1].songId, focusVideoId: top.items[1].videoId }], "TOP30 入口（c）：行を押すと曲のページのその MV");

    // 今日の MV の説明（「おすすめは日付で毎日かわります（再生回数では選びません）。」）は消した。ほかのギャラリーの所は順位の言葉を出さない
    renderMvGallery(host, ctxOf());
    assertEqual([host.querySelector(".mvg-today-note"), host.textContent.includes("再生回数では選びません"), host.textContent.includes("順位ではありません")], [null, false, false], "v468 今日の MV：カードの下の説明を消した（絞り込みのくり返しの注記も）");
    const outside = [...host.querySelectorAll(".mvg > .mvg-sec")].filter((node) => node.dataset.gallerySection !== "top30").map((node) => node.textContent).join("");
    assertEqual(/人気|ランキング|\d+位/.test(outside), false, "v468：順位の言葉は TOP30 の所だけ（ほかの所は今まで通り出さない）");
    // 「すべての MV」の初めの並びは今まで通り（新しい順。再生回数の順にしない）
    const allIds = [...host.querySelectorAll(".mvg-sec--all .mvg-card")].map((node) => node.dataset.songId);
    assertEqual(allIds, sortMvGalleryCards(listMvGalleryCards({ now: realNow }), "newest").map((cardData) => cardData.songId), "v468：「すべての MV」の初めは新しい順のまま");
    assertEqual(host.querySelector(".mvg-order").value, "newest", "v468：「すべての MV」の並びの初めは「新しい順」");

    // TOP30 の画面（開いたときに読む）
    const pageCtx = ctxOf();
    pageCtx.state.view = "top30";
    renderMvGallery(host, pageCtx);
    await gallery.loadMvTop30Screen();
    await waitFor(() => host.querySelector(".mvg-top30-list"));
    const page = host.querySelector(".mvg-page--top30");
    const rows = [...page.querySelectorAll(".mvg-top30-item")];
    assertEqual([page.dataset.top30Status, rows.length], ["ok", Math.min(30, candidates.length - 1)], "TOP30 画面：30位まで（31位より下は作らない）");
    assertEqual(rows.map((row) => row.querySelector(".mvg-top30-line").dataset.videoId), top.items.map((item) => item.videoId), "TOP30 画面：並びは mvViewTop30 の答えそのまま");
    assertEqual(
      rows.every((row, index) => row.dataset.rank === String(index + 1) && row.querySelector(".mvg-top30-rank").textContent === String(index + 1) && row.querySelector(".mvg-top30-views").textContent === `${top.items[index].viewCount.toLocaleString("ja-JP")}回` && row.querySelector(".mvg-top30-title").textContent === SONG_TITLE.get(top.items[index].songId)),
      true,
      "TOP30 画面：各行に順位・曲名・正確な再生回数（「12,345,678回」の形）"
    );
    assertEqual(rows.map((row) => [...row.classList].filter((name) => /^is-top/.test(name)).join("")).slice(0, 5), ["is-top1", "is-top2", "is-top3", "", ""], "TOP30 画面：1〜3位だけ特別な色・4位からは同じ形");
    assertEqual(rows.every((row) => row.querySelector("img")?.getAttribute("src").includes(row.querySelector(".mvg-top30-line").dataset.videoId)), true, "TOP30 画面：同意のあとはその MV のサムネイル");
    assertEqual(rows.every((row) => row.querySelector(".mvg-top30-line").getBoundingClientRect().height >= 44), true, "TOP30 画面：各行は 44px 以上");
    assertEqual([page.querySelector(".mvg-top30-when").textContent.includes("時点・YouTube"), page.querySelector(".mvg-top30-basis")?.textContent], [true, `${top.total - 1}本の取得データに基づく順位です（全${top.total}本のうち1本は再生回数を取得できていないため、入れていません）。`], "TOP30 画面：取得の日時・取れていない本数（v469：上部に「N本の取得データに基づく」）");
    assertEqual([rows.some((row) => row.querySelector(".mvg-top30-line").dataset.videoId === skipped), /(^|[^\d,])0回/.test(page.textContent), page.querySelectorAll("iframe, video, audio").length], [false, false, 0], "TOP30 画面：取れていない MV は 0回にせず出さない・再生しない");
    opened.length = 0;
    rows[4].querySelector(".mvg-top30-line").click();
    assertEqual(opened, [{ songId: top.items[4].songId, focusVideoId: top.items[4].videoId }], "TOP30 画面：行（サムネイル・曲名）を押すと曲のページのその MV");

    // 状態ごと：順位を出さずに短い説明（古い数を最新として見せない）
    const stateCases = [
      ["stale", () => setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(realNow.getTime() - 4 * DAY) }), { now: realNow })],
      ["expired", () => setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(realNow.getTime() - 31 * DAY) }), { now: realNow })],
      ["empty", () => setOfficialVideoStats(statsFile({}, { fetchedAt: new Date(realNow.getTime() - 3600 * 1000) }), { now: realNow })],
      ["pending", () => setOfficialVideoStats(null, { now: realNow })],
      ["error", () => setOfficialVideoStats({ schema: 999 }, { now: realNow })],
    ];
    stateCases.forEach(([status, prepare]) => {
      prepare();
      renderMvGallery(host, pageCtx);
      const statePage = host.querySelector(".mvg-page--top30");
      assertEqual([statePage.dataset.top30Status, statePage.querySelectorAll(".mvg-top30-item").length, statePage.querySelector(".mvg-top30-status").textContent.length > 0], [status, 0, true], `TOP30 画面（${status}）：順位を出さずに説明だけ`);
      if (status === "stale") assertEqual(statePage.textContent.includes("最後の取得"), true, "TOP30 画面（stale）：最後の取得の日時を添える");
      renderMvGallery(host, ctxOf({ top30Entry: "c" }));
      const entry = host.querySelector(".mvg-sec--top30");
      assertEqual([entry.dataset.top30Entry, entry.querySelectorAll(".mvg-top30-item").length, /\d+位/.test(entry.textContent)], ["a", 0, false], `TOP30 入口（${status}）：1行に説明だけ（順位を出さない）`);
    });
    // 同意の前（取り消したあと）：順位・サムネイルを出さない
    setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(realNow.getTime() - 3600 * 1000) }), { now: realNow });
    setConsent(false);
    renderMvGallery(host, pageCtx);
    const noConsentPage = host.querySelector(".mvg-page--top30");
    assertEqual([noConsentPage.dataset.top30Status, noConsentPage.querySelectorAll(".mvg-top30-item, img").length], ["noConsent", 0], "TOP30 画面（同意の前）：順位もサムネイルも出さない");

    // 起動を重くしない：TOP30 の画面はギャラリーの部品から import() で読むだけ（起動のファイルからは読まない）
    const [screenCode, mainCode, indexCode] = await Promise.all(["./js/mvGalleryScreen.js", "./js/main.js", "./index.html"].map((path) => fetch(path, { cache: "no-store" }).then((response) => response.text())));
    assertEqual([/from\s+["']\.\/mvTop30Screen\.js["']/.test(screenCode), /import\(\s*["']\.\/mvTop30Screen\.js["']\s*\)/.test(screenCode), /mvTop30Screen|mvViewTop30/.test(mainCode + indexCode)], [false, true, false], "TOP30：画面は開いたときに import() で読む（起動のファイルに入れない）");
  } finally {
    host.remove();
    resetOfficialVideoStats();
    restoreConsent();
  }
}

// 図鑑の中で：入口 → TOP30 の画面 → ［‹ ギャラリーへ］で戻る。"gallery:top30" で直接開くと、端末の戻る1回で閉じる
async function testInPanel() {
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  const realNow = new Date();
  const candidates = listTop30Candidates();
  const opts = { baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg` };
  try {
    setConsent(true);
    setOfficialVideoStats(statsFile(countsFor(candidates), { fetchedAt: new Date(realNow.getTime() - 3600 * 1000) }), { now: realNow });
    let overlay = screen.openOfficialVideosPanel({ ...opts, tab: "gallery" });
    await screen.waitOfficialVideosPanelShown();
    await screen.waitOfficialVideosGallery();
    await waitFor(() => overlay.querySelector(".mvg-sec--top30"));
    overlay.querySelector(".mvg-sec--top30 .mvg-top30-row, .mvg-sec--top30 .mvg-top30-card, .mvg-sec--top30 .mvg-top30-all").click();
    await waitFor(() => overlay.querySelector(".mvg-top30-list"));
    const back = overlay.querySelector(".ovd-back");
    assertEqual([overlay.querySelector(".mvg").dataset.view, back.hidden, back.textContent, back.id], ["top30", false, "‹ ギャラリーへ", "ovd-back-to-list-close"], "TOP30（図鑑の中）：入口から開くと［‹ ギャラリーへ］（端末の戻るでも戻る）");
    const firstRow = overlay.querySelector(".mvg-top30-line");
    const firstVideo = firstRow.dataset.videoId;
    firstRow.click();
    assertEqual([overlay.querySelector(".ovd-video.is-focus")?.dataset.videoId, Boolean(overlay.querySelector(".ovd-video.is-focus .ovd-open"))], [firstVideo, true], "TOP30（図鑑の中）：行を押すと曲のページのその MV（［YouTube で開く］もある）");
    overlay.querySelector(".ovd-back").click();
    assertEqual(overlay.querySelector(".mvg").dataset.view, "top30", "TOP30（図鑑の中）：曲のページから戻ると TOP30 の画面");
    overlay.querySelector(".ovd-back").click();
    assertEqual(overlay.querySelector(".mvg").dataset.view, "top", "TOP30（図鑑の中）：［‹ ギャラリーへ］で最初の画面");
    screen.closeOfficialVideosPanel();
    overlay = screen.openOfficialVideosPanel({ ...opts, tab: "gallery:top30" });
    await screen.waitOfficialVideosPanelShown();
    await screen.waitOfficialVideosGallery();
    await waitFor(() => overlay.querySelector(".mvg-top30-list"));
    assertEqual([overlay.querySelector(".mvg").dataset.view, overlay.querySelector(".ovd-back").id], ["top30", "ovd-back-to-list"], "TOP30（図鑑の中）：\"gallery:top30\" で直接開くと、端末の戻る1回で閉じる");
    screen.closeOfficialVideosPanel();
    // 質問AI の答えの行き先 { type: "officialVideos", tab: "gallery:top30" }：main.js は "app-navigate" に tab をそのまま載せる → 図鑑の入口が受けて TOP30 の画面を開く
    //   （main.js は変えていない。入口の部品を、作った window・同意・試験の行き先で動かす）
    const entry = await import("../js/officialVideosEntry.js");
    const target = new EventTarget();
    entry.initOfficialVideosEntry({
      target,
      ensureConsent: async () => true,
      loadModule: async () => ({ ...screen, openOfficialVideosPanel: (options) => screen.openOfficialVideosPanel({ ...options, ...opts }) }),
      alert: () => {},
    });
    target.dispatchEvent(Object.assign(new Event("app-navigate"), { detail: { screen: "officialVideos", songId: null, tab: "gallery:top30", liveId: null, focusVideoId: null } }));
    await waitFor(() => document.querySelector(".ovd-overlay:not([hidden]) .mvg-top30-list"));
    const navOverlay = document.querySelector(".ovd-overlay:not([hidden])");
    assertEqual([navOverlay?.querySelector('.ovd-tab[aria-selected="true"]')?.dataset.tab, navOverlay?.querySelector(".mvg")?.dataset.view], ["gallery", "top30"], "TOP30（質問AI の行き先）：tab \"gallery:top30\" の app-navigate で、ギャラリーのタブの TOP30 の画面が開く");
    screen.closeOfficialVideosPanel();
  } finally {
    // 図鑑を開いたときに始まった再生回数の読み込み（試験の行き先＝無いファイル）を待ってから戻す（次のテストの読み込みの試験に残さない）
    await loadOfficialVideoStats({ fetchImpl: NOT_FOUND_FETCH });
    resetOfficialVideoStats();
    restoreConsent();
  }
}

export async function runMvTop30V468Tests() {
  console.log("--- MV再生回数 TOP30（v468 g15） ---");
  testRules();
  await testLoadingStates();
  testEntryArg();
  await testScreen();
  await testInPanel();
}
