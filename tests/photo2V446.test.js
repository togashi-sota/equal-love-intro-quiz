// 【2026-12-14 v446 photo2】写真・動画：公演を自分で選ぶ・外す（［ちがう］のあとでも）／曲を流して見るときに、ほかの音と重ならない・勝手に再開しない のテスト。
// 写真はテストの中で作る小さな Blob だけ（本物の写真・利用者のデータは使わない）。保存先はメモリーの中だけ（IndexedDB に書かない）。
// 公演のデータはテストの中の小さな配列（本物のカレンダーのファイルは読まない＝load を差し替える）。音は鳴らさない（Audio を差し替える）。
import { assertEqual } from "./test-utils.js";
import { allLiveChoices, pickerChoices, normalizeQuery, linkFields, unlinkFields, openLivePicker, closeLivePicker, choiceLabel } from "../js/photoLivePicker.js";
import { playSongBlob, preparePhotoMusic, stopPhotoMusic, photoMusicState, PHOTO_MUSIC_PLAYBACK_KEY } from "../js/photoMusic.js";
import { registerPlaybackStopper, notifyPlaybackStarting } from "../js/playbackCoordinator.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { liveSuggestCard } from "../js/photoStudioHome.js";
import { renderMemoryHead } from "../js/photoMemoryPage.js";
import * as memoriesModule from "../js/photoMemories.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jpeg = (n = 0) => new Blob([new Uint8Array([0xff, 0xd8, n, 0xff, 0xd9])], { type: "image/jpeg" });

const PERFS = [
  { id: "perf-a1", liveId: "live-a", title: "公演A", date: "2026-10-15", dayLabel: "DAY1", venue: "TOYOTA ARENA TOKYO", items: [] },
  { id: "perf-a2", liveId: "live-a", title: "公演A", date: "2026-10-16", dayLabel: "DAY2", venue: "TOYOTA ARENA TOKYO", items: [] },
  { id: "perf-b", liveId: "live-b", title: "＝LOVE 公演B", date: "2025-03-08", dayLabel: "", venue: "会場B", items: [] },
];
const EVENTS = [
  { id: "live-a", title: "公演A", status: "held", venues: [{ name: "TOYOTA ARENA TOKYO", date: "2026-10-15" }, { name: "TOYOTA ARENA TOKYO", date: "2026-10-16" }] },
  { id: "live-c", title: "ツアーC", status: "held", venues: [{ name: "会場C（初日）", date: "2026-09-20" }] },
  { id: "live-x", title: "中止になった公演", status: "cancelled", venues: [{ name: "会場X", date: "2026-10-14" }] },
  { id: "live-y", title: "これからの公演", status: "announced", venues: [{ name: "会場Y", date: "2027-01-10" }] },
];
const CAL = [
  { id: "els-1", dates: ["2026-10-15"], title: "＝LOVE 9周年コンサート", category: "live", status: "scheduled" }, // ライブ履歴と同じ日：重ねない
  { id: "els-2", dates: ["2026-10-15"], title: "【全国握手会】東京都：会場Z", category: "meet", status: "scheduled" },
  { id: "els-3", dates: ["2026-05-03"], title: "個別お話し会", category: "meet", status: "scheduled" },
  { id: "els-4", dates: ["2026-05-03"], title: "オンラインサイン会", category: "meet", status: "scheduled" },
  { id: "els-5", dates: ["2026-05-04"], title: "テレビの出演", category: "tv", status: "scheduled" },
];
const DATA = { performances: PERFS, events: EVENTS, calendar: CAL };

function runChoiceTests() {
  console.log("--- v446 photo2：選べる公演・イベントの一覧 ---");
  const all = allLiveChoices(DATA);
  assertEqual(all.map((item) => [item.date, choiceLabel(item), item.calendar, item.setlist]), [
    ["2026-10-16", "公演A DAY2", false, true],
    ["2026-10-15", "公演A DAY1", false, true],
    ["2026-10-15", "東京都：会場Z", true, false],
    ["2026-09-20", "ツアーC", false, false],
    ["2026-05-03", "個別お話し会", true, false],
    ["2025-03-08", "＝LOVE 公演B", false, true],
  ], "セトリの公演・ライブ履歴の会場の日・公式の予定（会場へ行けるもの）を新しい順に。同じ公演は1つ・中止・これからの公演・オンライン・テレビは入れない・同じ日のライブ履歴があればカレンダーのライブは重ねない");
  assertEqual(all.find((item) => item.liveId === "live-c")?.venue, "会場C", "会場の名前の（初日）などは外す");
  assertEqual(allLiveChoices({ performances: PERFS, events: EVENTS, calendar: null }).some((item) => item.calendar), false, "カレンダーが読めない（オフライン）：ライブ履歴・セトリだけで選べる");

  const day = pickerChoices(all, { day: "2026-10-15" });
  assertEqual([day.sameDay.map(choiceLabel), day.others.map(choiceLabel), day.searched], [["公演A DAY1", "東京都：会場Z"], ["公演A DAY2", "ツアーC", "＝LOVE 公演B"], false], "探す語が無いとき：その日の公演を先に、近い日の公演（アプリのデータだけ。公式の予定は探したときに）を近い順に");
  assertEqual(pickerChoices(all, { day: "2026-10-15", nearMax: 1 }).others.map(choiceLabel), ["公演A DAY2"], "近い日は決めた数まで");
  assertEqual(pickerChoices(all, { day: "", query: "" }).sameDay.length, 0, "日付が分からない写真：その日の公演は無し（近い日の代わりに新しい公演）");
  assertEqual(pickerChoices(all, { day: "2026-10-15", query: "toyota" }).others.map(choiceLabel), ["公演A DAY2"], "探す：大文字・小文字を同じに（その日の公演は上の組に）");
  assertEqual(pickerChoices(all, { day: "2026-10-15", query: "=LOVE" }).others.map(choiceLabel), ["＝LOVE 公演B"], "探す：＝ と = を同じに");
  assertEqual(pickerChoices(all, { day: "", query: "2026/5/3" }).others.length + pickerChoices(all, { day: "", query: "2026年5月3日" }).others.length, 2, "探す：日付の書き方（2026/5/3・2026年5月3日）");
  assertEqual(pickerChoices(all, { day: "", query: "お話し会" }).others.map((item) => item.calendar), [true], "探す：公式の予定も出る");
  assertEqual(pickerChoices(all, { day: "", query: "見つからないことば" }).others.length, 0, "見つからないときは空");
  assertEqual([normalizeQuery(" ＴＯＹＯＴＡ　アリーナ "), normalizeQuery("2026-10-15")], ["toyotaアリーナ", "20261015"], "正規化：全角・空白・区切り");

  const link = linkFields(all.find((item) => item.calendar && item.date === "2026-05-03"), { title: "公演A", liveId: "live-a", venue: "TOYOTA ARENA TOKYO" });
  assertEqual([link.clearLive, link.clearPlace, link.eventName, link.liveId, link.placeName, link.addAlbum], [true, "TOYOTA ARENA TOKYO", "個別お話し会", "", "", "live"], "付ける：前の公演の値を消してから入れる（公式の予定は名前だけ）");
  assertEqual(unlinkFields({ title: "公演A", venue: "会場A" }), { clearLive: true, clearPlace: "会場A", removeAlbum: "live", restoreLateNight: true }, "外す：公演名・id・その会場の名前を空に・「ライブ」のアルバムから外すだけ（【v448 photo4】深夜の写真を前の日にした日だけ撮影日に戻す）");
}

async function runStoreTests() {
  console.log("--- v446 photo2：公演を付ける・変える・外す（データを壊さない） ---");
  const store = createPhotoStudioStore(createMemoryStudioBackend());
  const ids = [];
  for (let i = 0; i < 3; i += 1) {
    const saved = await store.addPlainPhoto({ albumId: i === 0 ? "other" : "custom-1", takenAt: "2026-10-15T19:00", favorite: i === 2, tags: ["前のタグ"], placeName: i === 1 ? "自分で入れた場所" : "" }, { blob: jpeg(i), thumb: jpeg(9), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
    ids.push(saved.work.workId);
  }
  const photosBefore = (await store.listPhotos()).length;
  const all = allLiveChoices(DATA);
  const a1 = all.find((item) => item.liveId === "live-a" && item.date === "2026-10-15");
  await store.updateWorks(ids, linkFields(a1, null));
  let works = await Promise.all(ids.map((id) => store.getWork(id)));
  assertEqual(works.map((item) => [item.eventName, item.liveId, item.placeName, item.albumId, item.alsoAlbumIds.includes("live"), item.favorite, item.tags, item.takenAt]), [
    ["公演A", "live-a", "TOYOTA ARENA TOKYO", "other", true, false, ["前のタグ"], "2026-10-15T19:00"],
    ["公演A", "live-a", "TOYOTA ARENA TOKYO", "custom-1", true, false, ["前のタグ"], "2026-10-15T19:00"],
    ["公演A", "live-a", "TOYOTA ARENA TOKYO", "custom-1", true, true, ["前のタグ"], "2026-10-15T19:00"],
  ], "付ける：公演名・id・会場が入る・アルバム・お気に入り・タグ・撮影日はそのまま");
  // 公式の予定（id なし）へ変える：古い公演の id が残らない
  const cal = all.find((item) => item.calendar && item.date === "2026-10-15");
  await store.updateWorks(ids, linkFields(cal, { title: "公演A", liveId: "live-a", venue: "TOYOTA ARENA TOKYO" }));
  works = await Promise.all(ids.map((id) => store.getWork(id)));
  assertEqual(works.map((item) => [item.eventName, item.liveId, item.placeName]), [["東京都：会場Z", "", ""], ["東京都：会場Z", "", ""], ["東京都：会場Z", "", ""]], "変える：前の公演の id・その会場の名前は消える（公式の予定の名前だけ）");
  await store.updateWorks(ids, unlinkFields({ title: "東京都：会場Z", liveId: "", venue: "" }));
  works = await Promise.all(ids.map((id) => store.getWork(id)));
  assertEqual(works.map((item) => [item.eventName, item.liveId, item.albumId, item.alsoAlbumIds.includes("live"), item.favorite, item.tags.length]), [["", "", "other", false, false, 1], ["", "", "custom-1", false, false, 1], ["", "", "custom-1", false, true, 1]], "外す：公演名・id が空に・「ライブ」のアルバムから外れる・ほかはそのまま");
  assertEqual([(await store.listPhotos()).length, (await store.listWorks()).length], [photosBefore, 3], "付けても外しても、写真は増えない（複製しない）・消えない");
  // 自分で入れた場所の名前は、公演の会場と違えば残す
  const one = await store.addPlainPhoto({ albumId: "other", takenAt: "2026-10-15T19:00", placeName: "自分で入れた場所" }, { blob: jpeg(5), thumb: jpeg(9), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
  await store.updateWorks([one.work.workId], unlinkFields({ title: "公演A", venue: "TOYOTA ARENA TOKYO" }));
  assertEqual((await store.getWork(one.work.workId)).placeName, "自分で入れた場所", "外す：公演の会場と違う場所の名前は消さない");
  // 古い形（clearLive を知らない呼び方）は今までどおり：空の値では変えない
  await store.updateWorks([ids[0]], linkFields(a1, null));
  await store.updateWorks([ids[0]], { eventName: "", liveId: "" });
  assertEqual([(await store.getWork(ids[0])).eventName, (await store.getWork(ids[0])).liveId], ["公演A", "live-a"], "前からの呼び方（空の公演名・空の id）は今までどおり何も変えない（clearLive のときだけ消す）");
}

async function runPickerDomTests() {
  console.log("--- v446 photo2：公演を選ぶ画面 ---");
  const calls = [];
  const done = [];
  const updateWorks = async (ids, fields) => calls.push([ids, fields]);
  let picker = openLivePicker({ workIds: ["w1", "w2", "w1"], day: "2026-10-15", current: null, updateWorks, onDone: (result) => done.push(result), load: async () => DATA });
  await wait(20);
  const items = [...document.querySelectorAll("#ps-live-picker .ps-live-picker-item")];
  assertEqual([Boolean(document.getElementById("ps-live-picker")), document.getElementById("ps-live-picker-title")?.textContent, items.slice(0, 2).map((item) => item.querySelector("b").textContent), Boolean(document.getElementById("ps-live-picker-unlink"))], [true, "公演・イベントを選ぶ", ["公演A DAY1", "東京都：会場Z"], false], "開く：その日の公演が上に・まだ付いていなければ［外す］は出ない");
  assertEqual(document.querySelector("#ps-live-picker")?.classList.contains("modal-overlay"), true, "端末の「戻る」で閉じられる（モーダルの仲間）");
  const search = document.getElementById("ps-live-picker-q");
  search.value = "公演B";
  search.dispatchEvent(new Event("input"));
  assertEqual([...document.querySelectorAll("#ps-live-picker .ps-live-picker-item b")].map((item) => item.textContent), ["＝LOVE 公演B"], "探すと、ほかの日の公演も出る");
  document.querySelector("#ps-live-picker .ps-live-picker-item").click();
  await wait(10);
  assertEqual([calls.length, calls[0]?.[0], calls[0]?.[1].liveId, calls[0]?.[1].clearLive, done[0]?.choice?.liveId, Boolean(document.getElementById("ps-live-picker"))], [1, ["w1", "w2"], "live-b", true, "live-b", false], "押すと付けて閉じる（同じ作品は1回）");
  // 閉じるだけなら何も変えない
  picker = openLivePicker({ workIds: ["w1"], day: "2026-10-15", current: null, updateWorks, load: async () => DATA });
  await wait(10);
  document.getElementById("ps-live-picker-close").click();
  assertEqual([calls.length, Boolean(document.getElementById("ps-live-picker"))], [1, false], "×で閉じる：何も変えない");
  // 付いているとき：［外す］
  openLivePicker({ workIds: ["w1"], day: "2026-10-15", current: { title: "公演A", liveId: "live-a", venue: "TOYOTA ARENA TOKYO" }, updateWorks, onDone: (result) => done.push(result), load: async () => DATA });
  await wait(10);
  assertEqual([document.getElementById("ps-live-picker-title")?.textContent, [...document.querySelectorAll("#ps-live-picker .is-current b")].map((item) => item.textContent)], ["公演を変える・外す", ["公演A DAY1"]], "付いているとき：今の公演（その日だけ。同じ公演の DAY2 には付けない）に印");
  document.getElementById("ps-live-picker-unlink").click();
  await wait(10);
  assertEqual([calls[1]?.[1].removeAlbum, calls[1]?.[1].clearPlace, done[1]?.choice], ["live", "TOYOTA ARENA TOKYO", null], "［外す］：外して閉じる");
  // 書けなかったとき：知らせて、画面は閉じない
  openLivePicker({ workIds: ["w1"], day: "2026-10-15", updateWorks: async () => { throw new Error("quota"); }, load: async () => DATA });
  await wait(10);
  document.querySelector("#ps-live-picker .ps-live-picker-item").click();
  await wait(10);
  assertEqual([Boolean(document.getElementById("ps-live-picker")), /変えられませんでした/.test(document.getElementById("ps-live-picker-status")?.textContent ?? "")], [true, true], "書けない（空き不足など）：成功と出さない・画面に残る");
  closeLivePicker();
  // 読めないとき
  openLivePicker({ workIds: ["w1"], day: "", updateWorks, load: async () => { throw new Error("offline"); } });
  await wait(10);
  assertEqual(/読めませんでした/.test(document.getElementById("ps-live-picker-list")?.textContent ?? ""), true, "一覧が読めないときは、そう知らせる");
  closeLivePicker();
  void picker;
}

async function runEntryTests() {
  console.log("--- v446 photo2：［ちがう］のあとでも、日の思い出・ライブの思い出から選べる ---");
  const saved = localStorage.getItem(memoriesModule.LIVE_SUGGEST_KEY);
  try {
    localStorage.removeItem(memoriesModule.LIVE_SUGGEST_KEY);
    const works = [{ workId: "e1", kind: "plain", takenAt: "2026-10-15T19:00", createdAt: 1, thumb: jpeg() }];
    const need = { group: memoriesModule.memoryGroups(works)[0], candidates: [{ liveId: "live-a", title: "公演A", venue: "会場A", date: "2026-10-15", exact: true }] };
    const host = document.createElement("div");
    document.body.append(host);
    host.append(liveSuggestCard(need, { api: { updateWorks: async () => {} }, memoriesModule, id: "t446-suggest" }));
    assertEqual(document.getElementById("t446-suggest-link")?.textContent, "思い出にする", "セトリの無い候補：［思い出にする］");
    const withSetlist = liveSuggestCard({ ...need, candidates: [{ ...need.candidates[0], performanceId: "perf-a1" }] }, { api: { updateWorks: async () => {} }, memoriesModule, id: "t446-suggest2" });
    assertEqual(withSetlist.querySelector("#t446-suggest2-link")?.textContent, "セトリ付きの思い出に", "セトリのある公演：ボタンの名前で「セトリ付きになる」と伝える（説明文は増やさない）");
    document.getElementById("t446-suggest-no").click();
    assertEqual([memoriesModule.readDismissed().has("2026-10-15"), /公演を選ぶ/.test(host.textContent), document.getElementById("t446-suggest") === null, Boolean(document.getElementById("t446-suggest-later"))], [true, true, true, true], "［ちがう］：その日は二度と聞かない・あとから選べることを1行だけ");
    host.remove();
    // 日の思い出：［公演を選ぶ］
    const slot = document.createElement("div");
    document.body.append(slot);
    const api = { store: { updateWorks: async () => 1 }, push: () => {}, replace: () => {} };
    renderMemoryHead(slot, { focus: { type: "day", id: "2026-10-15", title: "10月15日" }, works: () => works, api, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    assertEqual(slot.querySelector("#ps-memory-link")?.textContent, "公演を選ぶ", "日の思い出（公演なし）：［公演を選ぶ］");
    slot.querySelector("#ps-memory-link").click();
    await wait(60);
    assertEqual(Boolean(document.getElementById("ps-live-picker")), true, "押すと公演を選ぶ画面");
    closeLivePicker();
    // ライブの思い出：［公演を変える・外す］
    const live = [{ ...works[0], eventName: "公演A", liveId: "live-a", placeName: "会場A" }];
    renderMemoryHead(slot, { focus: { type: "live", id: "live-a", title: "公演A", venue: "会場A", date: "2026-10-15" }, works: () => live, api, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    assertEqual(slot.querySelector("#ps-memory-link")?.textContent, "公演を変える・外す", "ライブの思い出：［公演を変える・外す］");
    // 聖地の写真（見るだけの写真）しか無いときは出さない
    renderMemoryHead(slot, { focus: { type: "day", id: "2026-10-15", title: "10月15日" }, works: () => [{ ...works[0], virtual: "seichi" }], api, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    assertEqual(slot.querySelector("#ps-memory-link"), null, "聖地巡礼の写真（思い出アルバムでは見るだけ）だけなら出さない");
    slot.remove();
  } finally {
    if (saved === null) localStorage.removeItem(memoriesModule.LIVE_SUGGEST_KEY);
    else localStorage.setItem(memoriesModule.LIVE_SUGGEST_KEY, saved);
  }
}

// 音：ほかの音と重ならない・勝手に再開しない
class FakeAudio {
  constructor() {
    this.paused = true;
    this.log = [];
    FakeAudio.last = this;
  }
  play() {
    this.paused = false;
    this.log.push("play");
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.log.push("pause");
  }
}
function fakeDoc() {
  const listeners = new Set();
  return {
    visibilityState: "visible",
    addEventListener: (type, fn) => type === "visibilitychange" && listeners.add(fn),
    removeEventListener: (type, fn) => listeners.delete(fn),
    fire(state) {
      this.visibilityState = state;
      listeners.forEach((fn) => fn());
    },
    listeners,
  };
}

async function runMusicTests() {
  console.log("--- v446 photo2：曲を流して見る（ほかの音と重ならない・勝手に再開しない） ---");
  await preparePhotoMusic();
  let otherStopped = 0;
  registerPlaybackStopper("t446-other", () => (otherStopped += 1));
  const doc = fakeDoc();
  const song = new Blob([new Uint8Array(4)], { type: "audio/mpeg" });
  const bgm = playSongBlob(song, { Audio: FakeAudio, document: doc });
  assertEqual([otherStopped >= 1, bgm.audio.paused, photoMusicState().playing], [true, false, true], "流すと、ほかの音（クイズ・試聴・連続再生・ライブコールなど）を止める");
  const before = otherStopped;
  notifyPlaybackStarting("quiz");
  assertEqual([bgm.audio.paused, otherStopped, photoMusicState().active], [true, before + 1, true], "ほかの音が始まったら、この曲は止まる（重ならない）");
  await wait(20);
  assertEqual(bgm.audio.paused, true, "少したっても勝手に再開しない");
  bgm.resume();
  assertEqual(bgm.audio.paused, false, "写真の［再生］を押したら（resume）また流れる");
  doc.fire("hidden");
  assertEqual(bgm.audio.paused, true, "画面が隠れた（ほかのアプリ・画面を消した）：止める");
  doc.fire("visible");
  await wait(20);
  assertEqual(bgm.audio.paused, true, "戻ってきても勝手に再開しない");
  doc.fire("hidden");
  bgm.resume();
  assertEqual(bgm.audio.paused, true, "隠れている間は再開しない");
  doc.fire("visible");
  // 2曲目を流すと1曲目は終わる（1曲だけ）
  const first = bgm.audio;
  const bgm2 = playSongBlob(song, { Audio: FakeAudio, document: doc });
  assertEqual([first.paused, bgm2.audio.paused, doc.listeners.size], [true, false, 1], "新しく流すと前の曲は終わる（いつも1曲だけ）");
  bgm.resume();
  assertEqual(first.paused, true, "終わった曲は、再開を呼ばれても流れない");
  stopPhotoMusic();
  assertEqual([bgm2.audio.paused, photoMusicState().active, doc.listeners.size], [true, false, 0], "止める：曲が止まり、見張りも外す");
  notifyPlaybackStarting("quiz");
  bgm2.resume();
  assertEqual(bgm2.audio.paused, true, "止めた後は、何をしても流れない");
  registerPlaybackStopper("t446-other", () => {});
}

async function runPlayerHookTests() {
  console.log("--- v446 photo2：写真の一時停止・閉じると曲も止まる（思い出の再生） ---");
  let player;
  try {
    player = await import("../js/memoryPlayer.js");
  } catch {
    console.log("（memoryPlayer.js を読めないため、このまとまりは飛ばしました）");
    return;
  }
  const doc = fakeDoc();
  const bgm = playSongBlob(new Blob([new Uint8Array(4)], { type: "audio/mpeg" }), { Audio: FakeAudio, document: doc });
  const changes = [];
  const items = [0, 1].map((i) => ({ id: `t446p${i}`, kind: "photo", loadBlob: async () => jpeg(i) }));
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  let closed = 0;
  const handle = player.openMemoryPlayer({ items, mode: "slideshow", title: "テスト", idPrefix: "t446mp", storage, labEnabled: false, resume: false, onPlayingChange: (playing) => { changes.push(playing); playing ? bgm.resume() : bgm.pause(); }, onClose: () => { closed += 1; bgm.stop(); } });
  await wait(30);
  assertEqual([changes[0], bgm.audio.paused], [true, false], "開く：再生中と知らせる（曲はそのまま）");
  handle.pause();
  assertEqual([changes.at(-1), bgm.audio.paused], [false, true], "写真を一時停止すると曲も止まる");
  handle.resume();
  assertEqual([changes.at(-1), bgm.audio.paused], [true, false], "［再生］で曲もまた流れる");
  handle.pause();
  handle.pause();
  assertEqual(changes.filter((value) => value === false).length, 2, "同じ知らせは何度も出さない");
  handle.close();
  await wait(30);
  assertEqual([closed, bgm.audio.paused, photoMusicState().active, document.getElementById("t446mp-player")], [1, true, false, null], "閉じる：曲が止まり、あとで勝手に再開しない");
  // 前からの呼び方（onPlayingChange なし）も今までどおり開ける
  const plain = player.openMemoryPlayer({ items, mode: "slideshow", idPrefix: "t446mq", storage, labEnabled: false, resume: false });
  await wait(20);
  assertEqual(Boolean(document.getElementById("t446mq-player")), true, "onPlayingChange が無くても開ける（古い呼び方）");
  plain.close();
}

export async function runPhoto2V446Tests() {
  runChoiceTests();
  await runStoreTests();
  await runPickerDomTests();
  await runEntryTests();
  await runMusicTests();
  await runPlayerHookTests();
}
