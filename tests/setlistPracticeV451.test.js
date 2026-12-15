// 「このセトリで予習・復習」（v451 live・本人の指示 §5 案A・§12 ソロ公演のセトリ）のテスト。
// ・練習に使う曲：アプリの曲だけ（カバー曲・アプリ未収録・Overture・ファン資料のみの行は使わない）。セトリの順・元のデータは変えない
// ・DAY1／DAY2・昼夜の公演は、名前に部を入れて混ぜない。未来の公演を「過去の公演」と書かない
// ・欄：閉じた欄1つ。端末のデータを読む前は押せない。遊べる曲が0曲のボタンは押せず、理由を書く。端末のデータに書き込まない
// ・ソロ公演のセトリ：＝LOVE の公演と同じ行の形（番号・曲名・札）。カバー曲は「カバー曲」の札で区別
import { SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { SONGS } from "../js/data/songs.js";
import {
  SETLIST_ITEM_KIND,
  classifySetlistItem,
  planSetlistSongs,
  matchSetlistWithDevice,
  describePracticeScope,
  describeReadiness,
  practiceSetName,
  practicePlaybackLabel,
  PRACTICE_SET_NAME_MAX,
  isCustomQuizSpecialMode,
} from "../js/setlistPracticePlan.js";
import {
  buildSetlistPracticePanel,
  markCustomQuizOpenedFromSetlist,
  clearCustomQuizSetlistReturn,
  takeCustomQuizSetlistReturn,
  peekCustomQuizSetlistReturn,
  syncSetlistReturnButton,
  initSetlistPractice,
  noteScreenForSetlistReturn,
  takePendingPracticeReopen,
  splitPracticePhrases,
  countSelectableSetlistSongs,
} from "../js/setlistPractice.js";
import { isAwaitingAudioSource } from "../js/songReadiness.js";
import { buildMemberSoloSetlist } from "../js/liveHubScreen.js";
import { assertEqual } from "./test-utils.js";

const songIdSet = new Set(SONGS.map((song) => song.id));
const hasSong = (songId) => songIdSet.has(songId);

function snapshotLocalStorage() {
  const out = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    out[key] = localStorage.getItem(key);
  }
  return JSON.stringify(Object.keys(out).sort().map((key) => [key, out[key]]));
}

export async function runSetlistPracticeV451Tests() {
  console.log("--- v451 live：このセトリで予習・復習 ---");

  // ---- 1行の種類 ----
  const first = SETLIST_PERFORMANCES.find((performance) => performance.id === "perf-1st-concert-2019");
  const kinds = first.items.map((item) => classifySetlistItem(item, hasSong));
  assertEqual(
    [kinds[0], kinds.filter((kind) => kind === SETLIST_ITEM_KIND.COVER).length, kinds.filter((kind) => kind === SETLIST_ITEM_KIND.SONG).length],
    [SETLIST_ITEM_KIND.OVERTURE, 9, 13],
    "1stコンサート：Overture・カバー曲9曲（メドレー）・アプリの曲13行"
  );

  // ---- 練習に使う曲（1stコンサート）：同じ曲（=LOVE）は1回・セトリの順・カバーは入らない ----
  const before = JSON.stringify(first.items);
  const firstPlan = planSetlistSongs(first.items, hasSong);
  assertEqual(
    [firstPlan.songIds.length, firstPlan.songIds[0], firstPlan.songIds[1], firstPlan.repeatedTitles, firstPlan.covers.length, firstPlan.covers[0].order, firstPlan.unlisted.length],
    [12, "love", "bukatsuchu-ni-megaau-natte-omotteta-nda", ["=LOVE"], 9, 5, 0],
    "1stコンサート：練習は12曲（=LOVE の2回目はまとめる）・カバー9曲は入らない"
  );
  assertEqual(JSON.stringify(first.items), before, "練習の曲を決めても、セトリの元のデータ（曲順・曲目）は変わらない");

  // ---- すべての公演：練習の曲はアプリの曲だけ・順はセトリのまま・カバー曲は混ざらない ----
  let allOk = true;
  let coverLeak = 0;
  let orderOk = true;
  [...SETLIST_PERFORMANCES, ...MEMBER_SOLO_SETLISTS].forEach((performance) => {
    const plan = planSetlistSongs(performance.items, hasSong);
    if (!plan.songIds.every(hasSong) || new Set(plan.songIds).size !== plan.songIds.length) allOk = false;
    const coverTitles = new Set(plan.covers.map((item) => item.title));
    coverLeak += performance.items.filter((item) => coverTitles.has(item.title) && item.songId).length;
    // セトリの中の最初の位置の順に並んでいる
    const firstIndex = (songId) => performance.items.findIndex((item) => item.songId === songId && !item.referenceOnly);
    const indexes = plan.songIds.map(firstIndex);
    if (indexes.some((value, index) => index > 0 && value < indexes[index - 1])) orderOk = false;
  });
  assertEqual([allOk, coverLeak, orderOk], [true, 0, true], "全公演：練習の曲はアプリの曲だけ（重複なし）・カバー曲は混ざらない・セトリの順");

  // ファンの資料にしか無い行は使わない
  const withReference = SETLIST_PERFORMANCES.find((performance) => performance.items.some((item) => item.referenceOnly));
  const referencePlan = planSetlistSongs(withReference.items, hasSong);
  assertEqual(
    [referencePlan.referenceCount, withReference.items.filter((item) => item.referenceOnly).length],
    [withReference.items.filter((item) => item.referenceOnly).length, referencePlan.referenceCount],
    `ファンの資料にしか無い行（${withReference.id}）は練習に使わない（数えて伝える）`
  );

  // ---- ソロ公演（2nd）：カバー5曲・アプリの曲21曲 ----
  const solo2 = MEMBER_SOLO_SETLISTS.find((entry) => entry.activityId === "morohashi-2nd-solo-concert-2026");
  const soloPlan = planSetlistSongs(solo2.items, hasSong);
  assertEqual(
    [soloPlan.songIds.length, soloPlan.covers.map((item) => item.title), soloPlan.unlisted.length],
    [21, ["愛くださいませ", "メリクリ", "ヒロイン", "白い恋人達", "恋音と雨空"], 0],
    "2nd Solo：練習は21曲・カバー5曲（≠ME・BoA・back number・桑田佳祐・AAA）は入らない"
  );

  // ---- DAY1／DAY2・昼夜を混ぜない ----
  const byLive = new Map();
  SETLIST_PERFORMANCES.filter((performance) => performance.liveId).forEach((performance) => {
    byLive.set(performance.liveId, [...(byLive.get(performance.liveId) ?? []), performance]);
  });
  const multiDay = [...byLive.values()].filter((list) => list.length > 1);
  const namesDistinct = multiDay.every((list) => new Set(list.map(practiceSetName)).size === list.length && new Set(list.map(practicePlaybackLabel)).size === list.length);
  assertEqual([multiDay.length > 0, namesDistinct], [true, true], `複数日の公演（${multiDay.length}件）：問題をつくるの名前・再生元の名前は日ごとに別（DAY1／DAY2・昼夜を混ぜない）`);
  // 名前は長くても日付・部（DAY1・夜の部など）を必ず残す（公演名のほうを「…」で短くする）。公演名と同じ語を部でくり返さない
  const nameProblems = [...SETLIST_PERFORMANCES, ...MEMBER_SOLO_SETLISTS].flatMap((performance) => {
    const name = practiceSetName(performance);
    const [y, m, d] = (performance.date ?? "").split("-");
    const problems = [];
    if (name.length > PRACTICE_SET_NAME_MAX) problems.push(`${performance.id}:長さ${name.length}`);
    if (performance.date && !name.includes(`${y}/${Number(m)}/${Number(d)}`)) problems.push(`${performance.id}:日付なし`);
    (performance.dayLabel ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .forEach((word) => {
        if (!name.includes(word)) problems.push(`${performance.id}:${word}なし`);
        if (name.split(word).length > 2) problems.push(`${performance.id}:${word}が2回`);
      });
    return problems;
  });
  assertEqual(nameProblems, [], "問題をつくるの名前：60字以内・日付と部（DAY・部）が必ず残る・同じ語（追加公演 など）をくり返さない");
  const day1 = multiDay[0][0];
  assertEqual(describePracticeScope(day1, "2099-01-01").includes(day1.dayLabel ?? "—"), Boolean(day1.dayLabel), "どの公演のセトリかの文に、部（DAY1 など）を入れる");
  assertEqual(
    [describePracticeScope({ date: "2025-04-01", dayLabel: null }, "2026-12-15").endsWith("（過去の公演）"), describePracticeScope({ date: "2027-01-19", dayLabel: null }, "2026-12-15").includes("過去")],
    [true, false],
    "過去の公演だけ「過去の公演」と書く（未来の日付には書かない）"
  );

  // ---- 端末のデータとの突き合わせ ----
  const matched = matchSetlistWithDevice(["a", "b", "c"], { audioIds: new Set(["c", "a"]), lyricsIds: ["b"], callIds: [], favoriteIds: ["c"], introWeakIds: ["b"], lyricsWeakIds: undefined });
  assertEqual(matched, { audio: ["a", "c"], lyrics: ["b"], calls: [], favorites: ["c"], introWeak: ["b"], lyricsWeak: [] }, "端末のデータとの突き合わせ：セトリの順のまま、ある曲だけ");
  assertEqual([describeReadiness("audio", 0), describeReadiness("lyrics", 3).ok], [{ ok: false, text: "音源なし（0曲）" }, true], "0曲のときは押せない・理由を書く");

  // ---- 問題をつくるの［戻る］の行き先（セトリから開いたときだけセトリへ。1回だけ） ----
  markCustomQuizOpenedFromSetlist();
  const once = [takeCustomQuizSetlistReturn(), takeCustomQuizSetlistReturn()];
  markCustomQuizOpenedFromSetlist("photoStudio");
  const fromAlbum = [peekCustomQuizSetlistReturn(), peekCustomQuizSetlistReturn()];
  clearCustomQuizSetlistReturn();
  assertEqual(
    [...once, ...fromAlbum, takeCustomQuizSetlistReturn()],
    ["liveHub", null, "photoStudio", "photoStudio", null],
    "問題をつくるの［戻る］：セトリから開いたときの1回だけ開いた画面（セトリ・アルバム）へ。結果画面用の確認では忘れない。セット一覧を通ったら忘れる"
  );

  // ---- 印を忘れる画面（問題をつくる・クイズ・結果・歌詞クイズ以外。ゲーム一覧・特別モード一覧・苦手曲・セット一覧・ホームなど） ----
  const kept = ["customQuiz", "quiz", "result", "lyricsQuizQuestion", "lyricsQuizResult"].map((screen) => {
    markCustomQuizOpenedFromSetlist("liveHub");
    noteScreenForSetlistReturn(screen);
    return peekCustomQuizSetlistReturn();
  });
  const forgotten = ["gameHub", "specialModes", "weakSongs", "customQuizPresets", "start", "liveHub", "photoStudio"].map((screen) => {
    markCustomQuizOpenedFromSetlist("liveHub");
    noteScreenForSetlistReturn(screen);
    return peekCustomQuizSetlistReturn();
  });
  assertEqual([kept, forgotten], [Array(5).fill("liveHub"), Array(7).fill(null)], "印は問題をつくる・クイズ・結果・歌詞クイズの間だけ。ゲーム一覧（gameHub）・特別モード一覧・苦手曲などへ行ったら忘れる");
  assertEqual(
    ["customQuiz", "customQuizRandomPlayback", "customQuizOutro", "weakSongs", "outroQuiz", undefined].map(isCustomQuizSpecialMode),
    [true, true, true, false, false, false],
    "結果画面の［セトリに戻る］は、問題をつくるの3種類の回だけ"
  );

  // ---- 結果画面の［セトリに戻る］（セトリから始めた回だけ。今のボタンの下に1つ） ----
  const resultArea = document.createElement("div");
  const listButton = document.createElement("button");
  listButton.textContent = "オリジナル問題一覧に戻る";
  resultArea.appendChild(listButton);
  const returned = [];
  initSetlistPractice({ returnToSetlist: (screen) => returned.push(screen) });
  clearCustomQuizSetlistReturn();
  const none = syncSetlistReturnButton(listButton, { id: "test-setlist-return" });
  markCustomQuizOpenedFromSetlist("liveHub");
  syncSetlistReturnButton(listButton, { id: "test-setlist-return" });
  const placed = syncSetlistReturnButton(listButton, { id: "test-setlist-return" }); // 2回呼んでも1つだけ
  const shown = [none, resultArea.querySelectorAll(".setlist-return-button").length, listButton.nextSibling === placed, placed?.textContent, Boolean(listButton.isConnected || resultArea.contains(listButton))];
  placed.click();
  assertEqual(
    [...shown, returned, peekCustomQuizSetlistReturn(), resultArea.querySelectorAll(".setlist-return-button").length],
    [null, 1, true, "セトリに戻る", true, ["liveHub"], null, 0],
    "結果画面：セトリ以外の回はボタンなし・セトリの回は今のボタン（オリジナル問題一覧に戻る）を残してその下に［セトリに戻る］1つ・押すと開いた画面へ戻って忘れる"
  );
  // 印が残っていても、今の回が問題をつくるの回でなければ出さない（例：苦手曲を練習の結果）
  markCustomQuizOpenedFromSetlist("liveHub");
  const otherRun = syncSetlistReturnButton(listButton, { id: "test-setlist-return", isCustomQuizRun: false });
  assertEqual([otherRun, resultArea.querySelectorAll(".setlist-return-button").length], [null, 0], "結果画面：別のモードの回では、印が残っていても［セトリに戻る］を出さない");
  clearCustomQuizSetlistReturn();
  initSetlistPractice({});

  // ---- アルバムの欄から出かけて戻ったら、欄を開き直す印（その欄の reopenKey だけ・1回だけ・関係ない画面で忘れる） ----
  const opened = [];
  initSetlistPractice({ playInOrder: () => opened.push("listen"), openCustomQuiz: (type) => opened.push(type) });
  const reopenPanel = buildSetlistPracticePanel(first, { reopenKey: "album:test" });
  const noPending = takePendingPracticeReopen("album:test");
  const reopenListen = reopenPanel.querySelector('[data-practice-action="listen"]');
  reopenListen.disabled = false;
  reopenListen.click();
  noteScreenForSetlistReturn("continuousPlay");
  const reopenResult = [noPending, takePendingPracticeReopen("album:other"), takePendingPracticeReopen("album:test"), takePendingPracticeReopen("album:test")];
  reopenListen.click();
  noteScreenForSetlistReturn("start");
  reopenResult.push(takePendingPracticeReopen("album:test"));
  const plainPanel = buildSetlistPracticePanel(first);
  const plainListen = plainPanel.querySelector('[data-practice-action="listen"]');
  plainListen.disabled = false;
  plainListen.click();
  reopenResult.push(takePendingPracticeReopen("album:test"));
  assertEqual(
    [reopenResult, opened],
    [[false, false, true, false, false, false], ["listen", "listen", "listen"]],
    "アルバムの欄から出かけたときだけ、戻って描き直した欄を開き直す（1回だけ・ホームなどを通ったら忘れる・セトリの欄では付けない）"
  );
  initSetlistPractice({});

  // ---- 「4曲以上で作れます」は、問題をつくるで実際に選ばれる曲（音源の準備がない曲を除く）で数える ----
  const readyIds = SONGS.filter((song) => !isAwaitingAudioSource(song)).slice(0, 3).map((song) => song.id);
  const awaitingIds = SONGS.filter((song) => isAwaitingAudioSource(song)).map((song) => song.id);
  assertEqual(
    [countSelectableSetlistSongs(readyIds), countSelectableSetlistSongs([...readyIds, ...awaitingIds.slice(0, 1)]), countSelectableSetlistSongs([...readyIds, "no-such-song"])],
    [3, 3, 3],
    `選べる曲の数：音源の準備がない曲（${awaitingIds.length}曲）・アプリに無い曲は数えない`
  );

  // ---- 小さい字の折り返し（句のまとまりごと） ----
  assertEqual(
    [splitPracticePhrases("コール表なし（0曲）"), splitPracticePhrases("3曲から出題（4曲以上で作れます。曲を足せます）").join("")],
    [["コール表なし", "（0曲）"], "3曲から出題（4曲以上で作れます。曲を足せます）"],
    "小さい字は「（」の前などで区切り、語の途中で折れないようにする（文字は変えない）"
  );

  // ---- 欄（DOM） ----
  const storageBefore = snapshotLocalStorage();
  const panel = buildSetlistPracticePanel(first, { onOpenAlbum: () => {} });
  const buttons = [...panel.querySelectorAll(".setlist-practice-action")];
  assertEqual(
    [panel.tagName, panel.open, buttons.map((button) => button.dataset.practiceAction), buttons.slice(0, 4).every((button) => button.disabled)],
    ["DETAILS", false, ["listen", "intro", "lyrics", "calls", "album"], true],
    "欄：閉じた欄1つ・聴く／イントロ／歌詞／コール／アルバム・端末のデータを読む前は押せない"
  );
  assertEqual(panel.querySelector(".setlist-practice-summary-sub").textContent, "聴く・クイズ・コール・アルバム", "欄の見出しの説明：アルバムのボタンがあるときだけ「アルバム」を書く");
  assertEqual(
    [panel.querySelector(".setlist-practice-count")?.textContent, panel.querySelectorAll(".setlist-practice-excluded li").length, panel.textContent.includes("2回歌った曲（＝LOVE）は1回にまとめます")], // 【v452 ux】曲名はアプリの表記・数は披露の数と分けて書く
    ["セトリ 22曲のうち、練習に使う曲：12曲（カバー曲 9曲・同じ曲の2回目 1曲は入りません）", 9, true],
    "欄：練習に使う曲の数・入らない曲（カバー曲）の名前・2回歌った曲をまとめること を書く"
  );
  await panel.refreshSetlistPractice();
  const consistent = buttons.slice(0, 4).every((button) => button.disabled === /なし（0曲）/.test(button.querySelector(".setlist-practice-action-sub").textContent));
  const deviceText = panel.querySelector(".setlist-practice-device").textContent;
  assertEqual([consistent, /この端末で：音源 \d+曲／歌詞 \d+曲／コール表 \d+曲（12曲中）|確かめられませんでした/.test(deviceText)], [true, true], "欄：読んだあと、0曲のボタンだけ押せない（理由つき）・端末の曲数を出す");
  const audioCount = Number((/音源 (\d+)曲/.exec(deviceText) ?? [])[1] ?? 0);
  if (audioCount === 0) {
    assertEqual(Boolean(panel.querySelector(".setlist-practice-import .data-import-prompt-button")), true, "欄：音源が無い端末では「データを追加・更新へ」を出す");
  }
  // 苦手曲の集計は、初めて読むときだけ今までの履歴から作って保存する（苦手曲を練習の画面と同じ今までの動き）。
  // それ以外（お気に入り・問題をつくるのセット・選んだ曲・プレイリスト・プレイ履歴）は変えない。2回目に読んでも何も変わらない
  const userKeys = (json) => JSON.stringify(JSON.parse(json).filter(([key]) => /favorite|customQuizPresets|pickedSongs|playlists|history/i.test(key)));
  const storageAfterFirst = snapshotLocalStorage();
  await panel.refreshSetlistPractice();
  assertEqual(
    [userKeys(storageAfterFirst) === userKeys(storageBefore), snapshotLocalStorage() === storageAfterFirst],
    [true, true],
    "欄：お気に入り・セット・選んだ曲・プレイリスト・履歴に書き込まない（読み直しても端末のデータは変わらない）"
  );

  // ---- ソロ公演のセトリ（§12）：同じ行の形・カバー曲の札・欄 ----
  const soloBox = buildMemberSoloSetlist(solo2, { practice: true });
  const rows = [...soloBox.querySelectorAll("li.setlist-item")];
  const coverRows = rows.filter((row) => [...row.querySelectorAll(".setlist-item-tag")].some((tag) => tag.textContent === "カバー曲"));
  assertEqual(
    [rows.length, coverRows.length, rows[0].querySelector(".setlist-item-order")?.textContent, rows[6].querySelector(".setlist-item-note")?.textContent, Boolean(soloBox.querySelector(".setlist-practice"))],
    [26, 5, "1", "≠ME のカバー", true],
    "ソロ公演のセトリ：26曲を ＝LOVE の公演と同じ行の形で・カバー5曲に「カバー曲」の札・予習・復習の欄"
  );
  const plainSolo = buildMemberSoloSetlist(solo2);
  assertEqual([Boolean(plainSolo.querySelector(".setlist-practice")), plainSolo.querySelectorAll("li").length], [false, 26], "ソロ公演のセトリ：欄を頼まないときは今までどおり曲順だけ");

  // ---- 思い出アルバムのセトリ欄（photoMemoryPage.js）からも同じ欄（新しい部品は作らず setlistPractice.js を使う） ----
  const albumSource = await fetch("./js/photoMemoryPage.js").then((response) => response.text()).catch(() => "");
  assertEqual(
    [/appendSetlistPractice\(setlistBox, found\)/.test(albumSource), /import\("\.\/setlistPractice\.js"\)/.test(albumSource), /buildSetlistPracticePanel\(performance, \{ reopenKey \}\)/.test(albumSource)],
    [true, true, true],
    "思い出アルバム：セトリがある日のセトリ欄に、同じ「このセトリで予習・復習」の欄を足す（アルバムのボタンは出さない）"
  );
  const albumPanel = buildSetlistPracticePanel({ ...solo2, isSolo: true });
  assertEqual(
    [albumPanel.querySelectorAll(".setlist-practice-action").length, Boolean(albumPanel.querySelector('[data-practice-action="album"]'))],
    [4, false],
    "思い出アルバムの欄：聴く・イントロ・歌詞・コールの4つ（アルバムの中なので「この公演のアルバム」は出さない）"
  );
  assertEqual(albumPanel.querySelector(".setlist-practice-summary-sub").textContent, "聴く・クイズ・コール", "思い出アルバムの欄の見出しの説明は、出しているボタン（聴く・クイズ・コール）に合わせる");
  const albumHasReopen = /takePendingPracticeReopen\(reopenKey\)/.test(albumSource) && /ps-memory-more-toggle/.test(albumSource);
  assertEqual(albumHasReopen, true, "思い出アルバム：欄から出かけて戻ったら［セトリ・感想など］と欄を開き直す");
}
