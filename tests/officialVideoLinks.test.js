// 【v461 link10】ライブ履歴・メンバーのページから「MV・公式動画図鑑」への入口のテスト。
// 決まり：公式映像が無い公演・メンバーには出さない／つなぐのは図鑑の公演の liveId だけ（ツアーの別の会場・名前の似た公演はつながない）／
// センターの数え方は js/centerChart.js と同じ／データを2か所に書かない／起動時に読まない（その画面を開いたときに import()）。
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS, LIVE_STATUS } from "../js/data/liveHistory.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { OFFICIAL_VIDEO_SHOWS } from "../js/data/officialVideos.js";
import { officialVideosForLive, officialVideosForMember } from "../js/officialVideos.js";
import { summarizeMemberCenters, centerEstimateMark } from "../js/centerChart.js";
import { listMemberSoloConcerts } from "../js/liveSetlistStats.js";
import { liveOfficialVideoSummary, liveIdsWithOfficialVideos, memberOfficialVideoGuide, memberOfficialVideoSummaryText, describeKinds, videoTagLabel } from "../js/officialVideoLinks.js";
import * as officialVideoData from "../js/data/officialVideos.js";
import { decorateLiveCards, buildLiveOfficialVideoButton, buildMemberOfficialVideosBox, setOfficialVideoOpenerForTest } from "../js/officialVideoLinksView.js";
import { initLiveHubScreen, openLiveHubScreen } from "../js/liveHubScreen.js";
import { buildMemberOfficialVideosSlot } from "../js/membersScreen.js";
import { assertEqual } from "./test-utils.js";

const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const ACTIVE_MEMBERS = MEMBERS.filter((member) => member.status !== "graduated");

async function fetchText(path) {
  return (await fetch(`./${path}`, { cache: "no-store" })).text();
}

// 非同期の import() と描き足しが終わるのを待つ（決まった回数だけ待つ。終わらなければテストが失敗する）
async function waitFor(check, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return check();
}

function runLiveModelTests() {
  console.log("--- 公式動画への入口：ライブ履歴（計算） ---");
  const ids = liveIdsWithOfficialVideos();
  assertEqual(ids.length > 0, true, "A: 公式映像がある公演が1つ以上ある");
  assertEqual(ids.every((id) => LIVE_BY_ID.has(id)), true, "A: つなぐ公演は、どれもライブ履歴（liveHistory.js）にある");
  assertEqual(ids.every((id) => LIVE_BY_ID.get(id).status === LIVE_STATUS.HELD), true, "A: 映像があるのは開催済みの公演だけ（予定の公演は無い）");
  // ライブ履歴の公演ごと：まとめの本数＝図鑑の liveId でつないだ動画の数（重ねて数えない・別の公演の動画を混ぜない）
  const mismatched = LIVE_EVENTS.filter((live) => (liveOfficialVideoSummary(live.id)?.total ?? 0) !== officialVideosForLive(live.id).length);
  assertEqual(mismatched.map((live) => live.id), [], "A: 公演の本数は図鑑の liveId のつながりと同じ");
  const allVideoIds = LIVE_EVENTS.flatMap((live) => liveOfficialVideoSummary(live.id)?.videos.map((video) => video.id) ?? []);
  assertEqual(allVideoIds.length, new Set(allVideoIds).size, "A: 1本の動画が2つの公演に出ない");
  // 映像が無い公演は null（ボタンを出さない）
  assertEqual(liveOfficialVideoSummary("live-tif2017-first-stage"), null, "A: 映像の無い公演は null");
  assertEqual(LIVE_EVENTS.filter((live) => live.status === LIVE_STATUS.ANNOUNCED).map((live) => liveOfficialVideoSummary(live.id)), LIVE_EVENTS.filter((live) => live.status === LIVE_STATUS.ANNOUNCED).map(() => null), "A: 開催前の公演には出さない");
  assertEqual([liveOfficialVideoSummary(""), liveOfficialVideoSummary(null), liveOfficialVideoSummary("live-xxx")], [null, null, null], "A: 公演の id が無い・知らない公演は null");
  // ツアーのほかの会場のダイジェストは、横浜アリーナ・日本武道館の公演につながない（図鑑の show が別）
  const yokohama = liveOfficialVideoSummary("live-zenbu-naisho-tour-2021");
  assertEqual(yokohama.showKeys, ["zenbuYokohama"], "A: 「全部、内緒。」横浜アリーナは横浜の映像だけ（ほかの会場のダイジェストを混ぜない）");
  assertEqual(liveOfficialVideoSummary("live-winter-tour-2021-budokan").showKeys, ["budokan2021"], "A: 冬のツアーの日本武道館は武道館の映像だけ");
  // どの動画も、つないだ公演と同じ liveId を持つ図鑑の公演のもの（liveId の無い公演＝ツアー全体・フェスなどの動画は、どの公演にもつながない）
  const wrongShow = LIVE_EVENTS.flatMap((live) => (liveOfficialVideoSummary(live.id)?.videos ?? []).filter((video) => OFFICIAL_VIDEO_SHOWS[video.show]?.liveId !== live.id));
  assertEqual(wrongShow.map((video) => video.id), [], "A: liveId の無い図鑑の公演の動画は、どの公演にもつながない");
  // ダイジェストと曲ごとの映像の数
  assertEqual(yokohama.digestCount + yokohama.songClipCount, yokohama.total, "A: ダイジェスト＋曲ごとの映像＝本数");
  assertEqual(describeKinds([{ kind: "live" }, { kind: "mv" }, { kind: "live" }]), ["MV", "ライブ映像"], "A: 種類の名前は種類の順に1回ずつ");
  // 札：細かい形（variant。v461 mvdata10 が足す OFFICIAL_VIDEO_VARIANTS）があればその名前、無い版・知らない形は種類の名前
  const variants = officialVideoData.OFFICIAL_VIDEO_VARIANTS;
  const fancamLabel = variants?.fancam?.label ?? "ダンス映像";
  assertEqual([videoTagLabel({ kind: "dance", variant: "fancam" }), videoTagLabel({ kind: "dance", variant: "no-such-variant" }), videoTagLabel({ kind: "live" })], [fancamLabel, "ダンス映像", "ライブ映像"], "A: 動画の札（細かい形 → 種類）");
}

function runMemberModelTests() {
  console.log("--- 公式動画への入口：メンバー（計算） ---");
  assertEqual(memberOfficialVideoGuide("nobody"), null, "B: 知らないメンバーは null");
  ACTIVE_MEMBERS.forEach((member) => {
    const guide = memberOfficialVideoGuide(member.id);
    const label = member.name;
    if (!guide) {
      assertEqual(officialVideosForMember(member.id).length, 0, `B: ${label}：まとめが無いのは動画が無いときだけ`);
      return;
    }
    // 本人が中心の動画：データの memberIds にその人がいるもの（全員の映像には memberIds を付けない決まり）。図鑑の officialVideosForMember と数がそろう
    assertEqual(guide.focusVideos.every(({ video }) => video.memberIds.includes(member.id)), true, `B: ${label}：本人が中心の動画は、memberIds にその人がいる映像だけ`);
    assertEqual(guide.focusCount, officialVideosForMember(member.id).filter((video) => video.scope !== "digest" && video.songIds.some((id) => SONG_BY_ID.has(id))).length, `B: ${label}：本人が中心の動画の数は図鑑のデータと同じ`);
    assertEqual(guide.focusVideos.every(({ otherMembers }) => !otherMembers.includes(member.name)), true, `B: ${label}：「一緒に」に本人を入れない`);
    const order = guide.focusVideos.map(({ song }) => song.releaseDate);
    assertEqual(order.every((date, index) => index === 0 || order[index - 1] <= date), true, `B: ${label}：本人が中心の動画は曲の発売順（再生回数の順ではない）`);
    // センター曲：summarizeMemberCenters（発売当時・ソロ曲と「全員」は数えない）のうち、動画がある曲だけ。並びも同じ
    const centerIds = summarizeMemberCenters(member.name, SONGS).rows.map((row) => row.song.id);
    const guideIds = guide.centerSongs.map(({ song }) => song.id);
    assertEqual(guideIds.every((id) => centerIds.includes(id)), true, `B: ${label}：センター曲の動画は、センターの数え方（centerChart.js）の曲だけ`);
    assertEqual(guideIds, centerIds.filter((id) => guideIds.includes(id)), `B: ${label}：センター曲は発売順（センターの欄と同じ順）`);
    assertEqual(guide.centerSongs.every((entry) => entry.videos.length > 0), true, `B: ${label}：動画の無いセンター曲は出さない`);
    assertEqual(guide.centerSongs.every(({ song }) => !(Array.isArray(song.members) && song.members.length === 1)), true, `B: ${label}：ソロ曲はセンター曲に入れない`);
    assertEqual(guide.centerSongs.every(({ song }) => song.centerType !== "all"), true, `B: ${label}：「全員」の曲はセンター曲に入れない`);
    assertEqual(guide.centerSongs.every((entry) => entry.estimated === (centerEstimateMark(entry.song) === "推定")), true, `B: ${label}：［推定］はほかの画面と同じ判定`);
  });
  // 今のデータ：10人とも「この空がトリガー」の Dance Focus がある（mvdata10 が動画を足しても崩れない形で確かめる）
  assertEqual(ACTIVE_MEMBERS.every((member) => memberOfficialVideoGuide(member.id)?.focusVideos.some(({ song }) => song.id === "kono-sora-ga-trigger")), true, "B: 今のメンバー全員に、本人が中心の動画がある");
  const sasaki = memberOfficialVideoGuide("sasaki-maika");
  assertEqual(memberOfficialVideoSummaryText(sasaki), "本人が中心の動画と、センター曲の動画です", "B: 説明の文（本数は書かない＝人を比べない）");
  assertEqual(memberOfficialVideoSummaryText({ focusCount: 0, centerSongCount: 2 }), "センター曲の動画です", "B: センター曲だけの人の説明");
  // 卒業したメンバー：本人が中心の動画は無く、センター曲の動画だけ
  const satake = memberOfficialVideoGuide("satake-nonno");
  assertEqual([satake?.focusCount, (satake?.centerSongCount ?? 0) >= 1], [0, true], "B: 卒業したメンバーはセンター曲の動画だけ");
}

function runDataOwnershipTests(sources) {
  console.log("--- 公式動画への入口：データの持ち主・起動の軽さ ---");
  // 起動時（main.js・index.html）に図鑑のデータと入口の部品を読まない。画面のファイルは import() で読む
  assertEqual(/officialVideoLinks/.test(sources.main) || /officialVideoLinks/.test(sources.index), false, "C: main.js・index.html は入口の部品を読まない");
  assertEqual(/from\s+["']\.\/officialVideoLinks/.test(sources.liveHub) || /from\s+["']\.\/officialVideoLinks/.test(sources.members), false, "C: ライブ・メンバーの画面は静的に import しない");
  assertEqual([/import\(["']\.\/officialVideoLinksView\.js["']\)/.test(sources.liveHub), /import\(["']\.\/officialVideoLinksView\.js["']\)/.test(sources.members)], [true, true], "C: 画面を開いたときに import() で読む");
  assertEqual(/(from\s+|import\()["'][^"']*data\/officialVideos\.js/.test(sources.liveHub + sources.members), false, "C: ライブ・メンバーの画面は図鑑のデータを直接読まない");
  // 入口の部品はデータを持たない（動画・公演・センターは持ち主のファイルから読む）
  assertEqual(/youtube\.com|youtu\.be|songIds:\s*\[|liveId:\s*"/.test(sources.links + sources.view), false, "C: 入口の部品に動画・公演の登録を書かない");
  // Service Worker と tests.html に登録
  assertEqual(["./js/officialVideoLinks.js", "./js/officialVideoLinksView.js"].every((path) => sources.sw.includes(`"${path}"`)), true, "C: sw.js に新しいファイルを登録");
  assertEqual(sources.tests.includes("./tests/officialVideoLinks.test.js"), true, "C: tests.html に登録");
  // ソロ公演：記録は memberActivities.js の soloConcert の1か所だけ（liveHistory.js には書かない）
  const soloIds = MEMBER_ACTIVITIES.filter((activity) => activity.soloConcert).map((activity) => activity.id);
  assertEqual(listMemberSoloConcerts().map((concert) => concert.activityId).sort(), soloIds.slice().sort(), "C: ソロ公演の欄は memberActivities.js の soloConcert から");
  assertEqual(LIVE_EVENTS.some((live) => soloIds.includes(live.id) || /ソロ(コンサート|公演|ライブ)|Solo concert/i.test(live.title)), false, "C: ライブ履歴にソロ公演を二重に書かない");
  // ソロ公演の記録は、公式の出典・日付・会場があり、開催済み（今日より前）か予定かを日付で分ける
  const solo = MEMBER_ACTIVITIES.filter((activity) => activity.soloConcert);
  assertEqual(solo.every((activity) => activity.sourceType === "official" && /^\d{4}-\d{2}-\d{2}$/.test(activity.startDate) && activity.soloConcert.venue && (activity.sourceUrls ?? []).some((url) => /^https:\/\/equal-love\.jp\//.test(url))), true, "C: ソロ公演は公式（equal-love.jp）の出典・日付・会場がある");
  const upcoming = listMemberSoloConcerts({ today: "2026-11-13" });
  assertEqual(upcoming.find((concert) => concert.activityId === "morohashi-2nd-solo-concert-2026")?.upcoming, true, "C: 開催日より前の日に見ると「開催予定」");
  assertEqual(listMemberSoloConcerts({ today: "2026-11-14" }).find((concert) => concert.activityId === "morohashi-2nd-solo-concert-2026")?.upcoming, false, "C: 開催日の当日からは予定と言わない");
}

function runViewTests() {
  console.log("--- 公式動画への入口：部品 ---");
  const opened = [];
  setOfficialVideoOpenerForTest((options) => opened.push(options));
  try {
    // ライブ履歴のカード：映像がある公演だけボタンを足す（「詳しく見る」の前）。2回呼んでも1つ
    const root = document.createElement("div");
    root.innerHTML = `
      <article data-live-id="live-6th-anniversary"><div class="live-hub-chip-row"><button class="live-hub-chip">セトリ</button></div><details class="live-hub-more"></details></article>
      <article data-live-id="live-tif2017-first-stage"></article>
      <article data-live-id="live-1st-concert"><details class="live-hub-more"></details></article>`;
    decorateLiveCards(root);
    decorateLiveCards(root);
    const buttons = [...root.querySelectorAll("[data-official-videos-live]")];
    assertEqual(buttons.map((button) => button.dataset.officialVideosLive), ["live-6th-anniversary", "live-1st-concert"], "D: 映像がある公演だけにボタン（2回呼んでも1つ）");
    assertEqual(root.querySelector('[data-live-id="live-6th-anniversary"] .live-hub-chip-row').children.length, 2, "D: 今あるボタンの列の最後に足す");
    const firstCard = root.querySelector('[data-live-id="live-1st-concert"]');
    assertEqual(firstCard.firstElementChild.classList.contains("live-hub-chip-row") && firstCard.lastElementChild.classList.contains("live-hub-more"), true, "D: ボタンの列が無いカードは「詳しく見る」の前に列を作る");
    const sixth = liveOfficialVideoSummary("live-6th-anniversary");
    assertEqual(buttons[0].textContent, `▶YouTube の公式映像（${sixth.total}本）`, "D: ボタンの文字に本数（▶ は読み上げない印）");
    assertEqual(buttons[0].querySelector(".ovl-play-mark")?.getAttribute("aria-hidden"), "true", "D: ▶ の印は読み上げない");
    assertEqual(buttons[0].getAttribute("aria-label").includes("MV・公式動画図鑑"), true, "D: 読み上げで行き先が分かる");
    buttons[0].click();
    assertEqual(opened.pop(), { tab: "shows", liveId: "live-6th-anniversary" }, "D: 押すと図鑑の「公演から探す」をその公演で開く");
    assertEqual(buildLiveOfficialVideoButton("live-tif2017-first-stage"), null, "D: 映像の無い公演はボタンを作らない");

    // メンバーのページ
    const box = buildMemberOfficialVideosBox("otani-emiri");
    const guide = memberOfficialVideoGuide("otani-emiri");
    assertEqual(box.querySelectorAll(".member-ovl-list.is-focus > li").length, guide.focusCount, "D: 本人が中心の動画の行の数");
    assertEqual(box.querySelectorAll(".member-ovl-list.is-center > li").length, guide.centerSongCount, "D: センター曲の行の数");
    assertEqual(box.querySelector(".member-ovl-centers").open, false, "D: センター曲はたたんでおく（上の欄と同じ曲が並ぶため）");
    const focusRow = box.querySelector(".member-ovl-list.is-focus > li");
    focusRow.querySelector("button").click();
    assertEqual(opened.pop(), { songId: guide.focusVideos[0].song.id, focusVideoId: guide.focusVideos[0].video.id }, "D: 本人が中心の動画を押すと、その曲のページのその動画へ");
    box.querySelector(".member-ovl-list.is-center > li button").click();
    assertEqual(opened.pop(), { songId: guide.centerSongs[0].song.id }, "D: センター曲を押すと、その曲のページへ");
    const estimatedRows = [...box.querySelectorAll(".member-ovl-list.is-center > li")].filter((row) => row.querySelector(".member-center-tag.is-estimate"));
    assertEqual(estimatedRows.length, guide.centerSongs.filter((entry) => entry.estimated).length, "D: ［推定］の札はデータどおり");
    const satakeBox = buildMemberOfficialVideosBox("satake-nonno");
    assertEqual([satakeBox.querySelector(".member-ovl-list.is-focus"), satakeBox.querySelector(".member-ovl-centers").open], [null, true], "D: 本人が中心の動画が無い人は、センター曲の欄を開いておく");
    assertEqual(buildMemberOfficialVideosBox("nobody"), null, "D: 動画の無いメンバーは欄を作らない");
    assertEqual(box.textContent.includes("再生回数") || box.textContent.includes("位") || /\d+本|\d+曲/.test(box.textContent), false, "D: 再生回数・順位・人ごとの本数を出さない");
  } finally {
    setOfficialVideoOpenerForTest(null);
  }
}

async function runScreenTests() {
  console.log("--- 公式動画への入口：画面（ライブ・メンバー） ---");
  // ライブ履歴：開いたあと、映像がある開催済みの公演のカードにだけボタンが付く
  const container = document.createElement("div");
  document.body.appendChild(container);
  try {
    initLiveHubScreen({ container }, { onOpenSong: () => {}, onOpenAction: () => {}, onRevealTarget: () => {} });
    openLiveHubScreen({ view: "history" });
    const expected = liveIdsWithOfficialVideos().sort();
    const ok = await waitFor(() => container.querySelectorAll('[data-view="history"] [data-official-videos-live]').length === expected.length);
    const got = [...container.querySelectorAll('[data-view="history"] [data-official-videos-live]')].map((button) => button.closest("[data-live-id]").dataset.liveId).sort();
    assertEqual([ok, got], [true, expected], "E: ライブ履歴で、映像がある公演のカードにだけボタン");
    assertEqual(container.querySelectorAll('[data-view="history"] .is-member-solo [data-official-videos-live]').length, 0, "E: ソロ公演のカードには出さない（図鑑に映像が無い）");
    // セットリスト：公演の liveId に映像があれば「YouTube の公式映像」
    const performance = SETLIST_PERFORMANCES.find((entry) => entry.liveId && liveOfficialVideoSummary(entry.liveId));
    openLiveHubScreen({ view: "setlistDetail", performanceId: performance.id });
    const okDetail = await waitFor(() => container.querySelector('[data-view="setlistDetail"] [data-official-videos-live]'));
    assertEqual([okDetail, container.querySelector('[data-view="setlistDetail"] [data-official-videos-live]')?.dataset.officialVideosLive], [true, performance.liveId], "E: セットリストから、その公演の公式映像へ");
    const noVideo = SETLIST_PERFORMANCES.find((entry) => entry.liveId && !liveOfficialVideoSummary(entry.liveId));
    if (noVideo) {
      openLiveHubScreen({ view: "setlistDetail", performanceId: noVideo.id });
      await waitFor(() => !container.querySelector('[data-view="setlistDetail"] .live-hub-chip-slot'));
      assertEqual([container.querySelector('[data-view="setlistDetail"] [data-official-videos-live]'), container.querySelector('[data-view="setlistDetail"] .live-hub-chip-slot')], [null, null], "E: 映像の無い公演のセットリストには出さない（仮の枠も残さない）");
    }
  } finally {
    container.remove();
  }
  // メンバーのページ：欄（見出し「公式動画」）が付く。動画の無い人は欄ごと消える
  const page = document.createElement("div");
  document.body.appendChild(page);
  try {
    const slot = buildMemberOfficialVideosSlot("noguchi-iori");
    const empty = buildMemberOfficialVideosSlot("nobody");
    page.append(slot, empty);
    // 部品を読み終えていれば、動画の無い人には空の断片（何も足さない）。まだなら空の枠を置き、読み終えたら消す
    await waitFor(() => slot.querySelector(".member-ovl") && page.querySelectorAll(".member-official-videos-slot").length === 1);
    assertEqual([slot.querySelector('[data-member-section="official-videos"]')?.textContent, Boolean(slot.querySelector(".member-ovl")), page.querySelectorAll(".member-official-videos-slot").length], ["公式動画（MV・ダンス映像など）", true, 1], "E: メンバーのページに「公式動画」の欄（動画の無い人は出さない・空の枠も残さない）");
    // 2回目は読み終えた部品ですぐ作る（推しの登録で描き直しても、欄が遅れて出ない）
    const again = buildMemberOfficialVideosSlot("noguchi-iori");
    assertEqual(Boolean(again.querySelector(".member-ovl")), true, "E: 2回目からはすぐに欄ができる");
  } finally {
    page.remove();
  }
}

export async function runOfficialVideoLinksTests() {
  runLiveModelTests();
  runMemberModelTests();
  const [main, index, liveHub, members, links, view, sw, tests] = await Promise.all(
    ["js/main.js", "index.html", "js/liveHubScreen.js", "js/membersScreen.js", "js/officialVideoLinks.js", "js/officialVideoLinksView.js", "sw.js", "tests.html"].map(fetchText),
  );
  runDataOwnershipTests({ main, index, liveHub, members, links, view, sw, tests });
  runViewTests();
  await runScreenTests();
}
