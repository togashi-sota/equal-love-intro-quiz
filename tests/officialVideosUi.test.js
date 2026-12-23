// 【v461 mvui10】MV・公式動画図鑑の画面の改善のテスト。
// サムネイル（YouTube の公式の画像を出すだけ・読めないときは文字の札）・押したときだけ読む再生・電波が無いときの案内・
// 動画の札（種類・FAN CAM・公演の日・メンバー・投稿元・公開日）・閉じたら再生が止まる・20回開いて閉じても増えない。
// 外へは通信しない：サムネイルは試験用の URL（data: と、自分のサイトの無いファイル）、再生は about:blank に差し替える。
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import {
  listAllOfficialVideos,
  officialVideosForSong,
  officialVideoBadges,
  officialVideoVariantLabel,
  officialVideoShowDates,
  officialVideoShowDateText,
  officialVideoPublishedOn,
  officialVideoFallbackTitle,
  formatYmdRangeJa,
  officialVideoShow,
  officialVideoThumbnailUrl,
  resetOfficialVideoStats,
  loadOfficialVideoStats,
} from "../js/officialVideos.js";
import { assertEqual } from "./test-utils.js";

const officialVideoShowName = (video) => officialVideoShow(video)?.name ?? "";
const byId = (id) => listAllOfficialVideos().find((video) => video.id === id);

function testBadgesAndLines() {
  const mainMv = officialVideosForSong("tokubechu-shite")[0];
  assertEqual(officialVideoBadges(mainMv), ["MV"], "札：本編の MV は「MV」");
  assertEqual(officialVideoBadges(byId("6UopWWhkK9U")), ["ダンス映像", "FAN CAM"], "札：FAN CAM は「ダンス映像」＋「FAN CAM」");
  assertEqual(officialVideoBadges(byId("E-QOlIgSBmo")), ["ダンス映像", "Dance Focus"], "札：Dance Focus");
  assertEqual(officialVideoBadges(byId("glRAoBRLG2w")), ["MV の別バージョン", "ソロ Ver."], "札：ソロ Ver. は MV の別バージョン");
  assertEqual(officialVideoBadges(byId("CecvRrfuZvA")), ["公演のダイジェスト"], "札：ダイジェストは「公演のダイジェスト」");
  const practice = officialVideosForSong("tokubechu-shite").find((video) => video.kind === "dance-practice");
  assertEqual(officialVideoBadges(practice), ["Dance Practice"], "札：Dance Practice（同じ言葉を2回出さない）");
  assertEqual(officialVideoVariantLabel({ ...byId("6UopWWhkK9U"), variant: "no-such-variant" }), null, "札：分からない variant は札にしない（推測しない）");
  assertEqual(listAllOfficialVideos().every((video) => officialVideoBadges(video).every((label) => typeof label === "string" && label.length > 0 && label.length <= 20)), true, "札：全部の動画に短い札がある");
  // 公演の日：ライブ履歴から読む（同じ日を2か所に書かない）
  const sixth = LIVE_EVENTS.find((live) => live.id === "live-6th-anniversary");
  assertEqual(officialVideoShowDates("a6"), { startDate: sixth.startDate, endDate: sixth.endDate, source: "liveHistory" }, "公演の日：ライブ履歴の開催日");
  assertEqual(officialVideoShowDates("no-such-show"), null, "公演の日：無い公演は null");
  const sixthVideo = listAllOfficialVideos().find((video) => video.show === "a6" && video.kind === "live");
  assertEqual(officialVideoShowDateText(sixthVideo), "開催：2023年10月18日〜19日", "公演の日：「開催：2023年10月18日〜19日」");
  assertEqual(officialVideoShowDateText({ ...sixthVideo, performedOn: "2023-10-19" }), "2023年10月19日の公演", "公演の日：その映像の日（performedOn）があればそれを出す");
  // 【v461 統合】mvdata10 がこの動画に映像の日（performedOn）を足したので、日を消した形で「年だけ」を確かめる
  assertEqual(officialVideoShowDateText({ ...byId("CecvRrfuZvA"), performedOn: undefined }), "2020年の公演", "公演の日：日が分からない公演は年だけ（日を作らない）");
  assertEqual(officialVideoShowDateText({ ...byId("CecvRrfuZvA"), show: undefined, performedOn: undefined }), "", "公演の日：公演の無い動画は出さない");
  assertEqual(listAllOfficialVideos().filter((video) => video.kind === "live").every((video) => officialVideoShowDateText(video) !== ""), true, "公演の日：ライブ映像には、日か年が必ずある");
  assertEqual(formatYmdRangeJa("2024-05-03", "2024-06-30"), "2024年5月3日〜6月30日", "日付：月をまたぐ");
  assertEqual(formatYmdRangeJa("2024-12-30", "2025-01-05"), "2024年12月30日〜2025年1月5日", "日付：年をまたぐ");
  assertEqual(formatYmdRangeJa("2024-02-29"), "2024年2月29日", "日付：1日だけ（うるう年の日）");
  assertEqual(formatYmdRangeJa("2024-2-9"), "", "日付：形の違う日は出さない");
  // 公開日：自動の取得が無いときは、本編の MV だけ MV の台帳の日。ほかの動画は出さない
  resetOfficialVideoStats();
  assertEqual(officialVideoPublishedOn(mainMv)?.source, "ledger", "公開日：本編の MV は MV の台帳の日");
  assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(officialVideoPublishedOn(mainMv)?.date ?? ""), true, "公開日：日の形");
  assertEqual(officialVideoPublishedOn(byId("6UopWWhkK9U")), null, "公開日：自動の取得が無い動画は出さない（作らない）");
  // サムネイルが読めないときの札の名前
  assertEqual(officialVideoFallbackTitle(byId("6UopWWhkK9U")), "とくべチュ、して", "札の名前：曲名");
  assertEqual(officialVideoFallbackTitle(byId("CecvRrfuZvA")).includes("WINTER TOUR"), true, "札の名前：ダイジェストは公演名");
  const multi = listAllOfficialVideos().find((video) => video.scope === "multi");
  assertEqual(officialVideoFallbackTitle(multi).endsWith(" ほか"), true, "札の名前：数曲の映像は「〇〇 ほか」");
}

// ---- 画面（ブラウザのときだけ） ----
const BIG_THUMB = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#c39"/></svg>')}`;
const GRAY_PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="#ccc"/></svg>')}`;

function waitFor(check, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (check() || Date.now() - started > timeoutMs) resolve(check());
      else setTimeout(tick, 20);
    };
    tick();
  });
}

async function openSong(screen, songId, extra = {}) {
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, ...extra });
  await screen.waitOfficialVideosPanelShown();
  overlay.querySelector(`.ovd-song-button[data-song-id="${songId}"]`).click();
  return overlay;
}

async function testThumbnails(screen) {
  // 1) 読めない（自分のサイトの無いファイル＝404）→ 文字の札
  let overlay = await openSong(screen, "tokubechu-shite");
  const first = overlay.querySelector(".ovd-video");
  const img = first.querySelector("img.ovd-thumb-img");
  assertEqual([img.getAttribute("loading"), img.getAttribute("width"), img.getAttribute("height"), img.getAttribute("alt")], ["lazy", "320", "180", ""], "サムネイル：遅れて読む・幅と高さを決めて置く");
  // 見える所の画像だけが読まれる（lazy）。1枚目は見えているので読まれる
  await waitFor(() => first.querySelector(".ovd-thumb").classList.contains("is-noimage"));
  assertEqual(first.querySelector(".ovd-thumb").classList.contains("is-noimage"), true, "サムネイル：読めなければ文字の札に切り替える");
  const fallback = first.querySelector(".ovd-thumb-fallback");
  assertEqual(fallback.textContent.includes("MV") && fallback.textContent.includes("とくべチュ、して"), true, "サムネイル：札に種類と曲名");
  const box = first.querySelector(".ovd-embed").getBoundingClientRect();
  assertEqual(box.width >= 120 && box.height >= 67 && Math.abs(box.width / box.height - 16 / 9) < 0.05, true, `サムネイル：読めなくても 16:9 の枠のまま（崩れない・120px 以上。${Math.round(box.width)}×${Math.round(box.height)}）`);
  screen.closeOfficialVideosPanel();
  // 2) 本物の大きさの画像 → 画像を出す
  overlay = await openSong(screen, "tokubechu-shite", { thumbnailUrl: () => BIG_THUMB });
  const okThumb = overlay.querySelector(".ovd-thumb");
  await waitFor(() => okThumb.classList.contains("is-loaded"));
  assertEqual(okThumb.classList.contains("is-loaded") && !okThumb.classList.contains("is-noimage"), true, "サムネイル：読めたら画像を出す");
  screen.closeOfficialVideosPanel();
  // 札は枠の中に収まる（下の「▶ 再生」と重ならない）
  const fallbackBox = first.querySelector(".ovd-thumb-fallback-title").getBoundingClientRect();
  const playBox = first.querySelector(".ovd-play").getBoundingClientRect();
  assertEqual(fallbackBox.bottom <= playBox.top + 1, true, `サムネイル：札の曲名と「▶ 再生」が重ならない（${Math.round(fallbackBox.bottom)}・${Math.round(playBox.top)}）`);
  // 3) YouTube が「動画が無い」ときに返す小さな灰色の画像（幅120）→ 札に切り替える
  overlay = await openSong(screen, "tokubechu-shite", { thumbnailUrl: () => GRAY_PLACEHOLDER });
  const grayThumb = overlay.querySelector(".ovd-thumb");
  await waitFor(() => grayThumb.classList.contains("is-noimage"));
  assertEqual(grayThumb.classList.contains("is-noimage"), true, "サムネイル：灰色の代わりの画像（幅120以下）も札に切り替える");
  screen.closeOfficialVideosPanel();
  // 4) 本番の URL の形：i.ytimg.com の公式のサムネイル（mqdefault＝320×180）。画像は出すだけで保存しない
  assertEqual(officialVideoThumbnailUrl("F3P8vcZkIh4"), "https://i.ytimg.com/vi/F3P8vcZkIh4/mqdefault.jpg", "サムネイル：YouTube の公式の画像の URL");
}

async function testCardText(screen) {
  const overlay = await openSong(screen, "tokubechu-shite");
  const cards = [...overlay.querySelectorAll(".ovd-video")];
  const fancam = cards.find((card) => card.dataset.videoId === "6UopWWhkK9U");
  assertEqual([...fancam.querySelectorAll(".ovd-badge")].map((node) => node.textContent), ["ダンス映像", "FAN CAM"], "カード：FAN CAM の札");
  assertEqual(fancam.querySelector(".ovd-video-members")?.textContent, "メンバー：山本杏奈", "カード：FAN CAM は対象のメンバー名（members.js）");
  assertEqual(cards.every((card) => /^投稿：.+（YouTube）$/.test(card.querySelector(".ovd-video-channel")?.textContent ?? "")), true, "カード：どの動画にも投稿元のチャンネル名と YouTube");
  const mv = cards[0];
  assertEqual(/^公開：\d{4}年\d{1,2}月\d{1,2}日$/.test(mv.querySelector(".ovd-video-date")?.textContent ?? ""), true, "カード：本編の MV は公開日");
  assertEqual(mv.querySelector(".ovd-views-slot .ovd-views") !== null, true, "カード：再生回数の行の置き場所（中身は wf10 の決まり）");
  assertEqual(fancam.querySelector(".ovd-views-slot"), null, "カード：再生回数の行は本編の MV だけ（v460 と同じ）");
  const live = cards.find((card) => card.querySelector(".ovd-badge")?.textContent === "ライブ映像");
  const liveVideo = listAllOfficialVideos().find((video) => video.id === live?.dataset.videoId);
  const showName = liveVideo ? officialVideoShowName(liveVideo) : "";
  assertEqual(Boolean(showName) && live.textContent.includes(showName) && /^開催：|の公演$/.test(live.querySelector(".ovd-video-showdate")?.textContent ?? ""), true, "カード：ライブ映像は公演名と開催日");
  assertEqual(live.querySelector(".ovd-video-label").textContent.includes("この曲"), false, "カード：ライブ映像の題名は公演名（「ライブ映像（この曲）」を繰り返さない）");
  assertEqual(cards.every((card) => card.querySelector(".ovd-open")?.textContent === "YouTube で開く" && card.querySelector(".ovd-open").href.startsWith("https://www.youtube.com/watch?v=")), true, "カード：どの動画にも［YouTube で開く］");
  assertEqual(cards.every((card) => card.querySelector(".ovd-thumb").getAttribute("aria-label").includes("再生")), true, "カード：再生のボタンの読み上げ名");
  screen.closeOfficialVideosPanel();
}

async function testPlayback(screen) {
  // 【不具合の再発防止】再生回数の読み込みが終わったときに画面ごと描き直して、始めた再生が消えていた（v460）
  resetOfficialVideoStats();
  const early = await openSong(screen, "tokubechu-shite");
  early.querySelector(".ovd-thumb").click();
  await loadOfficialVideoStats({ baseUrl: "./__no_such_dir__/" });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assertEqual(early.querySelectorAll("iframe").length, 1, "再生：再生回数の読み込みが終わっても、始めた再生は消えない");
  assertEqual(early.querySelector(".ovd-views-slot .ovd-views")?.textContent.includes("準備中"), true, "再生：読み込みのあと、再生回数の行だけが入れ替わる");
  screen.closeOfficialVideosPanel();
  const overlay = await openSong(screen, "tokubechu-shite");
  const thumbs = overlay.querySelectorAll(".ovd-thumb");
  assertEqual(overlay.querySelectorAll("iframe").length, 0, "再生：押すまで埋め込みを作らない");
  thumbs[0].click();
  assertEqual(overlay.querySelectorAll("iframe").length, 1, "再生：押したら1つだけ作る");
  const holder = overlay.querySelector(".ovd-embed.is-playing");
  assertEqual(holder.getBoundingClientRect().height >= 199, true, "再生：再生の枠は 200px 以上（YouTube API の決まり）");
  thumbs[1].click();
  assertEqual(overlay.querySelectorAll("iframe").length, 1, "再生：別の動画を押すと前のものは外す（同時に2つ鳴らない）");
  overlay.querySelector(".ovd-back").click();
  assertEqual(overlay.querySelectorAll("iframe").length, 0, "再生：［‹ 一覧へ］で止まる（埋め込みを外す）");
  overlay.querySelector('.ovd-song-button[data-song-id="tokubechu-shite"]').click();
  overlay.querySelector(".ovd-thumb").click();
  assertEqual(overlay.querySelectorAll("iframe").length, 1, "再生：もう一度再生");
  screen.closeOfficialVideosPanel();
  assertEqual(document.querySelectorAll(".ovd-overlay iframe").length, 0, "再生：画面を閉じると止まる（埋め込みを外す）");
  // Esc でも閉じて止まる（曲のページ → 一覧 → 閉じる）
  const again = await openSong(screen, "tokubechu-shite");
  again.querySelector(".ovd-thumb").click();
  again.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assertEqual(again.querySelectorAll("iframe").length, 0, "再生：Esc（一覧へ戻る）でも止まる");
  again.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assertEqual(again.hidden, true, "再生：2回目の Esc で閉じる");
}

// link10 の入口（ライブ履歴・メンバーのページ）からの行き先
async function testFocus(screen) {
  const target = officialVideosForSong("kono-sora-ga-trigger").find((video) => video.memberIds?.includes("noguchi-iori"));
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, songId: "kono-sora-ga-trigger", focusVideoId: target.id });
  await screen.waitOfficialVideosPanelShown();
  const focused = overlay.querySelectorAll(".ovd-video.is-focus");
  assertEqual([focused.length, focused[0]?.dataset.videoId], [1, target.id], "行き先：曲のページでその動画にふち");
  // 【v461 統合】動画が曲のページの終わりの方にあると、いちばん上までは送れない（下に余りが無い）。見える所まで送れていればよい
  const bodyBox = overlay.querySelector(".ovd-body").getBoundingClientRect();
  const focusBox = focused[0].getBoundingClientRect();
  const body = overlay.querySelector(".ovd-body");
  // ふちが上の端で切れないよう、CSS で上に少し余白（scroll-margin-top）を取っている。その分を引いて比べる
  const margin = parseFloat(getComputedStyle(focused[0]).scrollMarginTop) || 0;
  const atTop = Math.abs(focusBox.top - bodyBox.top - margin) < 4;
  const atEnd = body.scrollTop > 0 && Math.abs(body.scrollTop + body.clientHeight - body.scrollHeight) < 4 && focusBox.top >= bodyBox.top - 1 && focusBox.top < bodyBox.bottom;
  // CSS が読めない試験のページでは、本文の箱が伸びて外側（ページ）が動く。そのときは画面の上の方に来ていればよい
  const pageScrolled = body.scrollHeight <= body.clientHeight && focusBox.top >= -1 && focusBox.top < 40;
  assertEqual(atTop || atEnd || pageScrolled, true, "行き先：その動画の所へ送る");
  // 端末の「戻る」は ID が -close で終わるボタンを先に押す（js/appHistory.js）。直接開いた曲のページでは［×］が押される（link10 の B-3）
  assertEqual([overlay.querySelector('[id$="-close"]')?.id ?? null, overlay.querySelector("#ovd-close-button") !== null], [null, true], "戻る：外から直接開いた曲のページでは、端末の戻るで図鑑を閉じる");
  overlay.querySelector(".ovd-back").click();
  overlay.querySelector('.ovd-song-button[data-song-id="kono-sora-ga-trigger"]').click();
  assertEqual(overlay.querySelectorAll(".is-focus").length, 0, "行き先：一覧へ戻ると印は消える");
  assertEqual(overlay.querySelector('[id$="-close"]')?.id, "ovd-back-to-list-close", "戻る：一覧から選んだ曲のページでは、端末の戻るで一覧へ（今までどおり）");
  screen.closeOfficialVideosPanel();
  const shows = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, tab: "shows", liveId: "live-6th-anniversary" });
  await screen.waitOfficialVideosPanelShown();
  const card = shows.querySelectorAll(".ovd-show.is-focus");
  assertEqual([card.length, card[0]?.querySelector(".ovd-show-title")?.textContent.includes("6th ANNIVERSARY")], [1, true], "行き先：公演から探すでその公演にふち");
  shows.querySelector('.ovd-tab[data-tab="songs"]').click();
  shows.querySelector('.ovd-tab[data-tab="shows"]').click();
  assertEqual(shows.querySelectorAll(".is-focus").length, 0, "行き先：タブを変えると印は消える");
  screen.closeOfficialVideosPanel();
}

async function testOffline(screen) {
  const overlay = await openSong(screen, "tokubechu-shite", { isOnline: () => false });
  assertEqual(overlay.querySelector(".ovd-offline").hidden, false, "電波なし：上に案内を出す");
  overlay.querySelector(".ovd-thumb").click();
  assertEqual(overlay.querySelectorAll("iframe").length, 0, "電波なし：埋め込みを作らない（真っ白な枠を出さない）");
  const problem = overlay.querySelector(".ovd-embed-problem");
  assertEqual(Boolean(problem?.textContent.includes("電波が無い") && problem.textContent.includes("YouTube で開く")), true, "電波なし：枠の中に案内（［YouTube で開く］へ）");
  problem.querySelector(".ovd-embed-problem-close").click();
  assertEqual(overlay.querySelector(".ovd-embed-problem"), null, "電波なし：［サムネイルに戻る］で元に戻る");
  screen.closeOfficialVideosPanel();
  const online = await openSong(screen, "tokubechu-shite", { isOnline: () => true });
  assertEqual(online.querySelector(".ovd-offline").hidden, true, "電波あり：案内は出さない");
  // 読み込みが終わらないとき：時間切れで案内を重ねる（埋め込みは残す。遅いだけなら、そのうち映る）
  online.querySelector(".ovd-thumb").click();
  const frame = online.querySelector("iframe");
  screen.closeOfficialVideosPanel();
  assertEqual(frame.isConnected, false, "読み込み中に閉じても、埋め込みは残らない");
}

// 20回 開く → 曲のページ → 再生 → 一覧へ → 公演のタブ → 閉じる。DOM・イベント・iframe・CSS が増えないこと
async function testRepeatOpen(screen) {
  const counts = { add: 0, remove: 0 };
  const targets = new Set([window, document, document.body, document.documentElement]);
  const originalAdd = EventTarget.prototype.addEventListener;
  const originalRemove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function patchedAdd(...args) {
    if (targets.has(this)) counts.add += 1;
    return originalAdd.apply(this, args);
  };
  EventTarget.prototype.removeEventListener = function patchedRemove(...args) {
    if (targets.has(this)) counts.remove += 1;
    return originalRemove.apply(this, args);
  };
  const snapshots = [];
  try {
    for (let round = 0; round < 20; round += 1) {
      const overlay = await openSong(screen, "tokubechu-shite");
      overlay.querySelector(".ovd-thumb").click();
      overlay.querySelector(".ovd-back").click();
      overlay.querySelector('.ovd-tab[data-tab="shows"]').click();
      screen.closeOfficialVideosPanel();
      snapshots.push({
        nodes: document.getElementsByTagName("*").length,
        overlays: document.querySelectorAll(".ovd-overlay").length,
        iframes: document.querySelectorAll("iframe").length,
        styles: document.querySelectorAll("#official-videos-style").length,
        globalListeners: counts.add - counts.remove,
      });
    }
  } finally {
    EventTarget.prototype.addEventListener = originalAdd;
    EventTarget.prototype.removeEventListener = originalRemove;
  }
  const firstRound = snapshots[0];
  const lastRound = snapshots[19];
  assertEqual(lastRound.nodes, firstRound.nodes, `20回開閉：DOM の数が増えない（1回目 ${firstRound.nodes}・20回目 ${lastRound.nodes}）`);
  assertEqual([lastRound.overlays, lastRound.styles], [1, 1], "20回開閉：画面と CSS は1つだけ");
  assertEqual(snapshots.every((snap) => snap.iframes === 0), true, "20回開閉：閉じたあとに iframe が残らない");
  assertEqual(lastRound.globalListeners - firstRound.globalListeners, 0, `20回開閉：window・document のイベントが増えない（1回目のあと ${firstRound.globalListeners}・20回目のあと ${lastRound.globalListeners}）`);
}

async function testServiceWorkerKeepsThumbnailsOut() {
  const text = await (await fetch("./sw.js", { cache: "no-store" })).text();
  const line = text.match(/const SW_PASS_THROUGH_HOST_PATTERN = (.+);/)?.[1] ?? "";
  assertEqual(line.includes("ytimg\\.com"), true, "Service Worker：i.ytimg.com のサムネイルは素通し（保存しない）");
  assertEqual(/"[^"\n]*(?:youtube-nocookie|ytimg)[^"\n]*"/.test(text.match(/const APP_SHELL_FILES[\s\S]*?\];/)?.[0] ?? ""), false, "Service Worker：保存する一覧に YouTube の物は無い");
}

export async function runOfficialVideosUiTests() {
  console.log("--- MV・公式動画図鑑の画面（v461 mvui10） ---");
  testBadgesAndLines();
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  resetOfficialVideoStats();
  await testThumbnails(screen);
  await testCardText(screen);
  await testPlayback(screen);
  await testOffline(screen);
  await testFocus(screen);
  await testRepeatOpen(screen);
  await testServiceWorkerKeepsThumbnailsOut();
  resetOfficialVideoStats();
}
