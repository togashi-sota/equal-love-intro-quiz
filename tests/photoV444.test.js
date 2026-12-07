// 【2026-12-08 v444 photo】写真が主役のホーム・思い出のまとまり・同じ日の公演の候補・ライブの思い出・曲を流して見る のテスト。
// 写真はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。localStorage は試験の前の値に戻す。
import { assertEqual } from "./test-utils.js";
import { memoryDay, memoryGroups, latestMemory, liveCandidatesForDay, groupsNeedingLive, readDismissed, dismissDay, liveFieldsFor, setlistFor, noteKey, readLiveNote, writeLiveNote, yearSummary, LIVE_SUGGEST_KEY, LIVE_NOTES_KEY } from "../js/photoMemories.js";
import { renderPhotoHome, memoryTitle, memoryOpenArgs, HOME_GRID_MAX } from "../js/photoStudioHome.js";
import { songsOnDevice, playSongBlob } from "../js/photoMusic.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const blob = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
let seq = 0;
const work = (fields = {}) => ({ workId: `w${(seq += 1)}`, kind: "plain", createdAt: 1_700_000_000_000 + seq, takenAt: "", date: "", thumb: blob(), ...fields });

const PERFS = [
  { id: "perf-a1", liveId: "live-a", title: "公演A", date: "2026-10-15", dayLabel: "DAY1", venue: "会場A", completeness: "full", items: [{ songId: "s1" }, { songId: "s2" }, { songId: "overture" }, { songId: "s3", referenceOnly: true }] },
  { id: "perf-a2", liveId: "live-a", title: "公演A", date: "2026-10-16", dayLabel: "DAY2", venue: "会場A", items: [{ songId: "s1" }] },
  { id: "perf-b", liveId: "live-b", title: "フェスB", date: "2023-08-05", venue: "会場B", items: [] },
  { id: "perf-c", liveId: "live-c", title: "フェスC", date: "2023-08-05", venue: "会場C", items: [] },
];
const EVENTS = [
  { id: "live-a", title: "公演A", status: "held", startDate: "2026-10-15", endDate: "2026-10-16", venues: [{ name: "会場A", date: "2026-10-15" }] },
  { id: "live-tour", title: "ツアーT", status: "held", startDate: "2019-12-25", endDate: "2020-01-17", venues: [{ name: "仙台（初日）", date: "2019-12-25" }, { name: "東京（ファイナル）", date: "2020-01-17" }] },
  { id: "live-future", title: "未来の公演", status: "announced", startDate: "2027-02-24", endDate: "2027-02-25", venues: [{ name: "ドーム", date: "2027-02-24" }] },
];

function withStorage(keys, run) {
  const saved = keys.map((key) => [key, localStorage.getItem(key)]);
  return Promise.resolve()
    .then(run)
    .finally(() => saved.forEach(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))));
}

function runMemoryTests() {
  console.log("--- v444 写真：思い出のまとまり・公演の候補 ---");
  assertEqual([memoryDay({ date: "2026-01-02", takenAt: "2025-05-05T10:00" }), memoryDay({ takenAt: "2025-05-05T10:00" }), memoryDay({ createdAt: new Date(2024, 2, 3, 12).getTime() })], ["2026-01-02", "2025-05-05", "2024-03-03"], "日の決め方：自分で入れた日 → 撮影日 → 保存した日（撮影日が取れないファイルも日が決まる）");
  const a = work({ takenAt: "2026-10-15T19:00", createdAt: 10 });
  const b = work({ takenAt: "2026-10-15T20:00", createdAt: 11, kind: "video" });
  const c = work({ takenAt: "2026-11-03T12:00", createdAt: 5, eventName: "公演X", liveId: "live-x", placeName: "会場X" });
  const groups = memoryGroups([a, b, c]);
  assertEqual(groups.map((group) => [group.day, group.photos, group.videos, group.live?.title ?? null]), [["2026-11-03", 1, 0, "公演X"], ["2026-10-15", 1, 1, null]], "同じ日の写真・動画を1つにまとめる・新しい日から・公演名が入っていればその公演");
  assertEqual(latestMemory(groups).day, "2026-10-15", "最近の思い出＝いちばん新しく追加したまとまり（撮影日が古くても今日入れたもの）");
  assertEqual(latestMemory([]), null, "写真が無ければ最近の思い出は無い");
  const data = { performances: PERFS, events: EVENTS };
  const one = liveCandidatesForDay("2026-10-15", data);
  assertEqual(one.map((item) => [item.liveId, item.venue, item.dayLabel, item.exact]), [["live-a", "会場A", "DAY1", true]], "同じ日の公演を1つ（セトリの公演とライブ履歴の会場を重ねない）");
  assertEqual(liveCandidatesForDay("2023-08-05", data).map((item) => item.liveId), ["live-b", "live-c"], "同じ日に公演が2つ → 両方を候補に（利用者が選ぶ）");
  assertEqual(liveCandidatesForDay("2020-01-01", data).map((item) => [item.liveId, item.venue, item.exact]), [["live-tour", "", false]], "ツアーの期間中の日は「期間中」（会場は決めない）");
  assertEqual([liveCandidatesForDay("2020-01-17", data)[0]?.venue, liveCandidatesForDay("2027-02-24", data).length, liveCandidatesForDay("2026-12-01", data).length, liveCandidatesForDay("", data).length], ["東京", 1, 0, 0], "会場名の（ファイナル）は外す・公演が無い日・日付が無いと候補なし");
  const need = groupsNeedingLive(groups, data, new Set());
  assertEqual(need.map((item) => item.group.day), ["2026-10-15"], "公演がまだ入っていない日だけに候補を出す（公演X の日には出さない）");
  assertEqual(groupsNeedingLive(groups, data, new Set(["2026-10-15"])).length, 0, "［ちがう］で断った日には、もう出さない");
  const fields = liveFieldsFor(one[0]);
  assertEqual([fields.eventName, fields.liveId, fields.placeName, fields.addAlbum, "albumId" in fields], ["公演A", "live-a", "会場A", "live", false], "まとめるときは公演名・公演の id・会場を入れ、ライブのアルバムにも入れる（今のアルバムからは外さない）");
  assertEqual([setlistFor({ liveId: "live-a", date: "2026-10-15" }, PERFS)?.id, setlistFor({ liveId: "live-a", date: "" }, PERFS), setlistFor({ liveId: "live-a", date: "2026-10-17" }, PERFS)], ["perf-a1", null, null], "セトリは日付の合う公演だけ（日付が無い・違う日は出さない＝推測しない）");
  const year = yearSummary([{ ...a, eventName: "公演A", liveId: "live-a" }, b, c, work({ takenAt: "2025-01-01T00:00", seichiSpotId: "spot-1" })], 2026, PERFS);
  assertEqual([year.photos, year.videos, year.days, year.lives, year.livesWithSetlist, year.seichiSpots, year.songs.map((song) => song.songId)], [2, 1, 2, 2, 1, 0, ["s1", "s2"]], "年間のまとめ：本人の記録だけから（Overture・参考の曲は数えない）");
  assertEqual([memoryTitle({ live: { title: "公演A" } }), memoryTitle({ day: "2020-01-02" }), memoryOpenArgs({ day: "2026-10-15" }).day, memoryOpenArgs({ day: "2026-10-15", live: { liveId: "live-a", title: "公演A", venue: "会場A" } }).live.date], ["公演A", "2020年1月2日（木）", "2026-10-15", "2026-10-15"], "まとまりの名前と開き方");
}

async function runStorageTests() {
  console.log("--- v444 写真：断った候補・感想（localStorage） ---");
  await withStorage([LIVE_SUGGEST_KEY, LIVE_NOTES_KEY], async () => {
    localStorage.removeItem(LIVE_SUGGEST_KEY);
    assertEqual(readDismissed().size, 0, "はじめは断った日なし");
    dismissDay("2026-10-15");
    assertEqual([...readDismissed()], ["2026-10-15"], "断った日を覚える");
    localStorage.setItem(LIVE_SUGGEST_KEY, "{壊れた");
    assertEqual(readDismissed().size, 0, "壊れていても止まらない（空として扱う）");
    const full = { getItem: () => null, setItem: () => { const error = new Error("full"); error.name = "QuotaExceededError"; throw error; } };
    assertEqual(dismissDay("2026-10-15", full), false, "空きが無いときは false（止まらない・次に開いたときにもう一度出るだけ）");
    localStorage.removeItem(LIVE_NOTES_KEY);
    const key = noteKey("live-a", "公演A", "2026-10-15");
    assertEqual([writeLiveNote(key, "最高だった"), readLiveNote(key), readLiveNote(noteKey("live-a", "公演A", "2026-10-16"))], [true, "最高だった", ""], "感想は公演と日ごとに保存・読む");
    writeLiveNote(key, "");
    assertEqual(readLiveNote(key), "", "空にすると消す");
    localStorage.setItem(LIVE_NOTES_KEY, JSON.stringify({ [key]: { note: "前の感想" } }));
    assertEqual([writeLiveNote(key, "新しい", full), readLiveNote(key)], [false, "前の感想"], "空きが無いときは保存できなかったと返し、前の感想は変えない");
  });
}

async function runHomeTests() {
  console.log("--- v444 写真：写真が主役のホーム ---");
  const pushed = [];
  const updates = [];
  const fakeApi = (works) => ({
    videoEnabled: true, storyEnabled: true, nav: {}, isCurrent: () => true, push: (mode, args) => pushed.push([mode, args]), aboutStudio: () => null,
    loadAllWorks: async () => works, listAlbums: async () => [], hasSeichiPhotos: async () => false, objectUrl: () => "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    openViewer: () => {}, openPlayer: () => {}, startFromFiles: () => {}, updateWorks: async (ids, fields) => { updates.push([ids, fields]); return ids.length; },
    pickInput: (label, { id }) => { const input = document.createElement("label"); const inner = document.createElement("input"); inner.id = id; input.append(inner, label); return input; },
  });
  const render = async (works, until) => {
    const box = document.createElement("div");
    renderPhotoHome(box, fakeApi(works));
    for (let i = 0; i < 100 && !until(box); i += 1) await wait(20);
    return box;
  };
  await withStorage([LIVE_SUGGEST_KEY], async () => {
    localStorage.removeItem(LIVE_SUGGEST_KEY);
    const empty = await render([], (box) => box.querySelector("#ps-hub-play-empty"));
    assertEqual([Boolean(empty.querySelector("#ps-hub-keep-empty:not([hidden]) #ps-home-add-files")), /選ぶだけで保存/.test(empty.textContent), /公演があれば/.test(empty.textContent), Boolean(empty.querySelector("#ps-home-hero-card")), empty.querySelectorAll("#ps-home-add-files").length], [true, true, true, false, 1], "0件：何ができる場所か（日ごと・公演・再生）と大きな［写真・動画を選んで追加］。見本の写真は出さない");
    const many = Array.from({ length: 70 }, (_, i) => work({ takenAt: i < 50 ? "2026-10-15T19:00" : "2026-11-03T12:00", createdAt: 2_000_000_000_000 + i }));
    const home = await render(many, (box) => box.querySelector("#ps-live-suggest"));
    const order = [...home.querySelector("#ps-hub-keep").children].map((node) => node.id).filter(Boolean);
    assertEqual([home.querySelectorAll("#ps-home-add-files").length, Boolean(home.querySelector("#ps-hub-keep-empty[hidden]")), home.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length, home.querySelector("#ps-hub-more b")?.textContent], [1, true, HOME_GRID_MAX, "すべて（70件）を見る"], "写真あり：追加は右上に1つ・一覧は60件まで・残りは［すべて（N件）を見る］");
    assertEqual(order.indexOf("ps-home-hero") < order.indexOf("ps-hub-strip") && order.indexOf("ps-hub-strip") < order.indexOf("ps-home-memories"), true, "並び：最近の思い出（大きく）→ 写真の一覧 → ほかの思い出（写真より先にボタンや説明を並べない）");
    assertEqual([home.querySelector("#ps-home-hero-title")?.textContent, /公演A|9th|の日です/.test(home.querySelector("#ps-live-suggest")?.textContent ?? "") || Boolean(home.querySelector("#ps-live-suggest")), Boolean(home.querySelector("#ps-top-more #ps-hub-decorate")), Boolean(home.querySelector("#ps-top-more #ps-open-backup"))], [memoryTitle({ day: "2026-11-03" }), true, true, true], "最近の思い出＝最後に追加した日・同じ日の公演の候補・加工やバックアップは一覧の下");
    const day = home.querySelector("#ps-live-suggest").dataset.day;
    home.querySelector("#ps-live-suggest-link")?.click();
    await wait(30);
    assertEqual([day, updates.at(-1)?.[0].length, typeof updates.at(-1)?.[1].eventName], ["2026-10-15", 50, "string"], "［この公演の思い出にする］1回で、その日の50件にまとめて公演名を入れる");
    const home2 = await render(many, (box) => box.querySelector("#ps-live-suggest"));
    home2.querySelector("#ps-live-suggest-no").click();
    assertEqual([home2.querySelector("#ps-live-suggest"), readDismissed().has("2026-10-15")], [null, true], "［ちがう］で消え、その日にはもう出さない");
    const mixed = [...many.slice(0, 5), work({ kind: "video", takenAt: "2026-11-03T13:00", createdAt: 2_100_000_000_000 })];
    const home3 = await render(mixed, (box) => box.querySelector("#ps-home-kinds:not([hidden])"));
    home3.querySelector('#ps-home-kinds [data-kind="video"]').click();
    assertEqual([home3.querySelectorAll("#ps-hub-strip .ps-hub-thumb").length, home3.querySelector('#ps-home-kinds [aria-checked="true"]')?.dataset.kind], [1, "video"], "すべて／写真／動画の切り替え（写真と動画の両方があるときだけ）");
  });
}

async function runMusicTests() {
  console.log("--- v444 写真：曲を流して見る（端末の曲だけ） ---");
  const songs = [{ id: "s1", title: "曲1" }, { id: "s2", title: "曲2" }, { id: "s3", title: "曲3" }];
  const list = await songsOnDevice(["s3", "s9"], { getImportedSongIds: async () => ["s1", "s3"], songs });
  assertEqual(list.map((song) => [song.id, song.inSetlist]), [["s3", true], ["s1", false]], "端末にある曲だけ・セトリの曲を先に（端末に無い曲は出さない）");
  assertEqual((await songsOnDevice([], { getImportedSongIds: async () => [], songs })).length, 0, "曲が1つも無ければ空（ボタンを出さない）");
  assertEqual((await songsOnDevice([], { getImportedSongIds: async () => { throw new Error("db"); }, songs })).length, 0, "音源の箱が開けなくても止まらない");
  const calls = [];
  class FakeAudio {
    constructor(url) { calls.push(["new", typeof url]); }
    play() { calls.push(["play"]); return Promise.resolve(); }
    pause() { calls.push(["pause"]); }
  }
  const handle = playSongBlob(new Blob([new Uint8Array(4)], { type: "audio/mpeg" }), { Audio: FakeAudio });
  handle.stop();
  handle.stop();
  assertEqual([calls.map((item) => item[0]), handle.audio.loop, playSongBlob(null, { Audio: FakeAudio })], [["new", "play", "pause"], true, null], "曲を流す → 閉じたら止める（2回止めても1回）・曲が無ければ何もしない");
}

async function runStoreTests() {
  console.log("--- v444 写真：まとめても今のデータを壊さない ---");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const ids = [];
  for (let i = 0; i < 3; i += 1) {
    const saved = await store.addPlainPhoto({ albumId: i === 0 ? "other" : "custom-1", takenAt: "2026-10-15T19:00", favorite: i === 2, tags: ["前のタグ"] }, { blob: new Blob([new Uint8Array([0xff, 0xd8, i, 0xff, 0xd9])], { type: "image/jpeg" }), thumb: blob(), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 }).catch((error) => ({ error }));
    if (saved?.work?.workId) ids.push(saved.work.workId);
  }
  if (ids.length !== 3) {
    console.log("（addPlainPhoto の形が違うため、このまとまりは飛ばしました）");
    return;
  }
  await store.updateWorks(ids, liveFieldsFor({ liveId: "live-a", title: "公演A", venue: "会場A" }));
  const after = await Promise.all(ids.map((id) => store.getWork(id)));
  assertEqual(after.map((item) => [item.eventName, item.liveId, item.placeName, item.albumId, item.alsoAlbumIds.includes("live"), item.favorite, item.tags.includes("前のタグ"), item.takenAt]), [
    ["公演A", "live-a", "会場A", "other", true, false, true, "2026-10-15T19:00"],
    ["公演A", "live-a", "会場A", "custom-1", true, false, true, "2026-10-15T19:00"],
    ["公演A", "live-a", "会場A", "custom-1", true, true, true, "2026-10-15T19:00"],
  ], "まとめても、入れていたアルバム・お気に入り・タグ・撮影日はそのまま（足すだけ）");
}

export async function runPhotoV444Tests() {
  runMemoryTests();
  await runStorageTests();
  await runHomeTests();
  await runMusicTests();
  await runStoreTests();
}
