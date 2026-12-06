// 【2026-12-06 v439】聖地巡礼の残りの直し（C:\EqualLove-ai-lab\v439\seichi\NOTES.md）のテスト。
// ・海外の場所を英語の都市名・国名でも探せる（聖地巡礼の検索・全体検索・近くの聖地の基準の場所）
// ・近くの聖地：国内を優先しない（直線距離だけの順）・基準の国の「広い範囲の情報」を距離なしで出す・遠いときの一言・
//   誤差が大きいときの一言・地図の画像の通信の説明・取り直しの間も一覧を消さない・移動したときの帯（一覧は並べ替えない）
// ・I-17：ホームの目次のチップ（見えている所の真ん中の線・上半分に見出しがあるカードを優先）
// ・N-5：全体検索の機能の結果は、見出しのすぐ下の［この機能を開く］で1回で開ける
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { buildSeichiIndex, filterSeichiEntries, buildNearList, nearBaseCountry, findNearBaseSpots, DEFAULT_SEICHI_FILTERS } from "../js/seichiModel.js";
import { overseasSearchTerms } from "../js/seichiOverseas.js";
import { buildAppSearchEntries, searchAppEntries } from "../js/appSearchIndex.js";
import { buildExpandableResult, createSearchSessionState } from "../js/searchResultUi.js";
import { pickCurrentNavIndex } from "../js/homeScreen.js";
import { openSeichi, recheckNearQuietly, NEAR_MAP_TILE_NOTE } from "../js/seichiScreen.js";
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
const fetchText = async (path) => (await fetch(path)).text();

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const PLACES = {
  seoul: { lat: 37.5665, lng: 126.978 },
  taipei: { lat: 25.033, lng: 121.5654 },
  cebu: { lat: 10.3157, lng: 123.8854 },
  losAngeles: { lat: 34.0522, lng: -118.2437 },
  paris: { lat: 48.8566, lng: 2.3522 },
  tokyo: { lat: 35.6812, lng: 139.7671 },
  fukuoka: { lat: 33.5902, lng: 130.4017 },
  naha: { lat: 26.2124, lng: 127.6809 },
  sapporo: { lat: 43.0618, lng: 141.3545 },
};
const idsOf = (query) => filterSeichiEntries(INDEX, { ...DEFAULT_SEICHI_FILTERS, query }, null, null).map((entry) => entry.id);
const overseasIdsOf = (pred) => INDEX.entries.filter((entry) => entry.overseas && pred(entry)).map((entry) => entry.id).sort();

function runOverseasSearchTests() {
  console.log("--- v439 聖地：海外の場所を英語の都市名・国名でも探す ---");
  const taipei = overseasIdsOf((entry) => /台北/.test(entry.spot.city ?? ""));
  const cebu = overseasIdsOf((entry) => entry.country === "PH");
  const seoul = overseasIdsOf((entry) => /ソウル/.test(`${entry.spot.name} ${entry.spot.city}`));
  assertEqual(taipei.length >= 2 && seoul.length >= 2 && cebu.length >= 6, true, "（前提）台北に2か所以上・ソウルに2か所以上・フィリピンに6か所以上ある");
  assertEqual(idsOf("Taipei").sort(), taipei, "「Taipei」で台北の場所が全部（前は台北101 だけ）");
  assertEqual(idsOf("Seoul").sort(), seoul, "「Seoul」で明洞も（前はソウル〈市内〉だけ）");
  assertEqual(idsOf("Cebu").sort(), cebu, "「Cebu」でセブ・マクタンの場所が全部（前は6か所のうち3か所）");
  assertEqual(idsOf("Kaohsiung").length, 1, "「Kaohsiung」（高雄）で駁二藝術特區（前は0）");
  assertEqual(idsOf("Eiffel Tower").length, 1, "「Eiffel Tower」でエッフェル塔（前は0：TOWER がどこにも無かった）");
  assertEqual([idsOf("America").length, idsOf("Texas").length], [overseasIdsOf((entry) => entry.country === "US").length, overseasIdsOf((entry) => entry.country === "US").length], "「America」「Texas」でアメリカ（ヒューストン）の場所が全部");
  assertEqual(idsOf("タイペイ"), idsOf("台北"), "カタカナの読み（タイペイ）でも台北と同じ");
  // 国内の場所には検索の言葉を足さない（国内の検索は変えない）
  assertEqual(INDEX.entries.filter((entry) => !entry.overseas).every((entry) => overseasSearchTerms(entry.spot).length === 0), true, "国内の場所には検索の言葉を足さない");
  assertEqual(idsOf("東京ドーム").every((id) => !INDEX.byId.get(id).overseas), true, "国内の言葉で海外の場所が混ざらない（東京ドーム）");
  // 近くの聖地の基準の場所（登録済みの場所の名前）
  assertEqual(findNearBaseSpots(INDEX, "Taipei").map((entry) => entry.country), ["TW", "TW"], "近くの聖地の［場所を変える］：「Taipei」で台北の場所");

  // 全体検索（ホームの検索）
  const entries = buildAppSearchEntries();
  const seichiHits = (query) => searchAppEntries(entries, query, "seichi").results.length;
  const before0 = ["Taiwan", "France", "USA", "Philippines", "China", "Kaohsiung"];
  before0.forEach((query) => assertEqual(seichiHits(query) > 0, true, `全体検索「${query}」で海外の聖地が見つかる（前は0件）`));
  assertEqual(seichiHits("Philippines"), cebu.length, "全体検索「Philippines」でフィリピンの場所が全部");
  assertEqual(seichiHits("東京ドーム") > 0 && searchAppEntries(entries, "東京ドーム", "seichi").results.every(({ entry }) => !entry.subtitle.includes("海外")), true, "全体検索の国内の言葉は今までどおり（海外が混ざらない）");
}

function runNearOverseasTests() {
  console.log("--- v439 聖地：近くの聖地（海外にいるとき） ---");
  const near = (place, options = {}) => buildNearList(INDEX, PLACES[place], options);
  // 国内を無条件に優先しない：直線距離の順だけ
  Object.keys(PLACES).forEach((place) => {
    const list = near(place);
    const sorted = list.items.every((item, i) => i === 0 || list.items[i - 1].distance <= item.distance);
    assertEqual(sorted, true, `${place}：近い順（直線距離）だけで並ぶ（国内・海外で分けない）`);
  });
  assertEqual(near("taipei").items.slice(0, 2).map((item) => item.entry.country), ["TW", "TW"], "台北にいるとき：台北の2か所が先（日本より前）");
  assertEqual(near("paris").items.slice(0, 2).map((item) => item.entry.country), ["FR", "FR"], "パリにいるとき：パリの2か所が先");
  assertEqual(near("losAngeles").items[0].entry.country, "US", "ロサンゼルスにいるとき：いちばん近いのはアメリカ（ヒューストン）");
  // 基準の国
  assertEqual(
    ["seoul", "taipei", "cebu", "losAngeles", "paris", "tokyo", "fukuoka", "naha", "sapporo"].map((place) => nearBaseCountry(INDEX, PLACES[place])),
    ["KR", "TW", "PH", "US", "FR", "JP", "JP", "JP", "JP"],
    "基準の国：近くの場所（300km 以内）か、国の範囲（いちばん狭い範囲）で端末の中だけで決める。福岡・那覇は韓国・中国の範囲の四角にも入るが日本",
  );
  assertEqual(nearBaseCountry(INDEX, { lat: -33.8688, lng: 151.2093 }), "AU", "近くに場所が無い国（シドニー）は国の範囲から");
  assertEqual(nearBaseCountry(INDEX, { lat: 0, lng: -150 }), null, "どの国の範囲にも入らない（太平洋の真ん中）は null");
  // 広い範囲の情報（距離なし）
  const seoul = near("seoul");
  assertEqual(
    [seoul.wideNearby.length >= 2, seoul.wideNearby.every((entry) => entry.country === "KR" && entry.wideArea && !entry.located), seoul.wideNearby.at(-1)?.spot.placeLevel],
    [true, true, "country"],
    "ソウル：韓国の広い範囲の情報（明洞・ソウル〈市内〉など）を距離なしで出す。国まで（撮影場所は非公表）は最後",
  );
  assertEqual(near("cebu").wideNearby.every((entry) => entry.country === "PH"), true, "セブ：フィリピンの島（セブ島・マクタン島など）");
  assertEqual([near("tokyo").wideNearby.length, near("fukuoka").wideNearby.length], [0, 0], "日本にいるときは、広い範囲の情報の箱を出さない（今までと同じ）");
  assertEqual(near("seoul", { filters: { ...DEFAULT_SEICHI_FILTERS, scope: "domestic" } }).wideNearby.length, 0, "絞り込み（国内だけ）を守る");
  assertEqual(near("cebu").nearestDistance < 20000 && near("losAngeles").nearestDistance > 1000 * 1000, true, "いちばん近い場所の距離（遠いときの一言に使う）");
}

async function runNearScreenTests() {
  console.log("--- v439 聖地：近くの聖地の画面（海外・移動・取り直し） ---");
  const screen = setupSeichiScreenForTest();
  const { main, callbacks } = screen;
  let here = { ...PLACES.cebu };
  let accuracy = 30;
  let calls = 0;
  let hold = null; // 取り直しの途中を見るため、返事を止めておける
  callbacks.geolocation = {
    getCurrentPosition: (ok) => {
      calls += 1;
      const reply = () => ok({ coords: { latitude: here.lat, longitude: here.lng, accuracy } });
      if (hold) hold.push(reply);
      else reply();
    },
  };
  const realNow = Date.now;
  let shift = 0;
  Date.now = () => realNow() + shift;
  try {
    openSeichi({ returnScreen: "start", view: "near" });
    await waitFor(() => main.querySelector("#seichi-near-list .seichi-card"));
    // 前のテストで選んだ距離の範囲・訪問の絞り込みはモードの中で残る（今までの作り）。条件を解除してから見る
    main.querySelector("#seichi-near-clear")?.click();
    // 前のテストの基準（東京駅）が残っていることがあるので、この位置で取り直す
    main.querySelector("#seichi-near-refresh")?.click();
    await waitFor(() => main.querySelector("#seichi-near-wide"));
    const list = main.querySelector("#seichi-near-list");
    const wide = main.querySelector("#seichi-near-wide");
    const firstCard = list.querySelector(":scope > .seichi-card");
    assertEqual(
      [Boolean(wide), wide?.open, wide?.querySelector("summary")?.textContent.startsWith("フィリピンの"), wide?.previousElementSibling === firstCard, wide?.querySelectorAll(".seichi-card").length === buildNearList(INDEX, PLACES.cebu).wideNearby.length],
      [true, true, true, true, true],
      "セブ：空港（10km）のすぐ後ろに「フィリピンの、位置が細かく分からない場所」（開いた状態・距離なし）。遠い台湾より前",
    );
    assertEqual([wide.querySelector(".seichi-card-distance")?.textContent.includes("km"), wide.querySelector(".seichi-card-distance")?.textContent.includes("まで分かる")], [false, true], "広い範囲の情報には距離を付けない（「島まで分かる」）");
    assertEqual(main.querySelector("#seichi-near-map-note")?.textContent, NEAR_MAP_TILE_NOTE, "地図の画像の通信と現在地を送らないことの違いを書く");
    assertEqual(NEAR_MAP_TILE_NOTE.includes("現在地の数字そのものは送りません") && NEAR_MAP_TILE_NOTE.includes("一覧だけなら、地図の画像は取り寄せません"), true, "説明：送らないもの・取り寄せるもの・一覧だけなら取り寄せない");
    assertEqual(main.querySelector("#seichi-near-far"), null, "近くに場所があるときは「近くに登録が無い」を出さない");

    // ロサンゼルス：遠いときの一言
    here = { ...PLACES.losAngeles };
    main.querySelector("#seichi-near-refresh")?.click();
    await waitFor(() => main.querySelector("#seichi-near-far"));
    assertEqual(main.querySelector("#seichi-near-far")?.textContent.includes("国内・海外を分けずに"), true, "ロサンゼルス：100km 以内に無いことと、国内・海外を分けずに近い順だと書く");

    // 取り直しの間も一覧を消さない
    hold = [];
    main.querySelector("#seichi-near-refresh")?.click();
    await wait(20);
    assertEqual([Boolean(main.querySelector("#seichi-near-status")), main.querySelectorAll("#seichi-near-list .seichi-card").length > 0], [true, true], "［更新］で取り直している間も、今の一覧はそのまま（前は一覧が消えて文だけ＝ちらつき）");
    here = { ...PLACES.tokyo };
    hold.splice(0).forEach((reply) => reply());
    hold = null;
    await waitFor(() => !main.querySelector("#seichi-near-status"));
    assertEqual(main.querySelector("#seichi-near-list .seichi-card-name")?.textContent.length > 0 && !main.querySelector("#seichi-near-wide"), true, "取れたら東京の近い順（日本では広い範囲の箱なし）");

    // 誤差が大きい
    accuracy = 3000;
    main.querySelector("#seichi-near-refresh")?.click();
    await waitFor(() => main.querySelector("#seichi-near-rough"));
    assertEqual(main.querySelector("#seichi-near-rough")?.textContent.includes("目安"), true, "誤差が 1km より大きいと「近い順は目安」");
    accuracy = 30;
    main.querySelector("#seichi-near-refresh")?.click();
    await waitFor(() => !main.querySelector("#seichi-near-rough"));

    // 移動したとき：2分たつまでは確かめない
    const callsBefore = calls;
    assertEqual((await recheckNearQuietly()).checked, false, "前に確かめてから2分たっていなければ、位置を取りに行かない（電池）");
    assertEqual(calls, callsBefore, "（位置の問い合わせの回数が増えない）");
    // 3分たって、少しだけ動いた（50m）：帯は出さない
    shift = 3 * 60 * 1000;
    here = { lat: PLACES.tokyo.lat + 0.00045, lng: PLACES.tokyo.lng };
    const small = await recheckNearQuietly();
    assertEqual([small.checked, small.moved, Boolean(main.querySelector("#seichi-near-moved"))], [true, false, false], "動いたのが 150m 未満なら何も出さない（ちらつかない）");
    assertEqual(main.querySelector("#seichi-near-base .seichi-near-accuracy")?.textContent.startsWith("3分前の位置"), true, "何分前の位置で並べているかを書く");
    // さらに3分たって、新宿へ（約6km）：帯を出す・一覧は並べ替えない
    shift = 6 * 60 * 1000;
    here = { lat: 35.6896, lng: 139.7006 };
    const order = [...main.querySelectorAll("#seichi-near-list .seichi-card-name")].slice(0, 5).map((element) => element.textContent);
    const moved = await recheckNearQuietly();
    const orderAfter = [...main.querySelectorAll("#seichi-near-list .seichi-card-name")].slice(0, 5).map((element) => element.textContent);
    assertEqual([moved.moved, Boolean(main.querySelector("#seichi-near-moved")), orderAfter], [true, true, order], "大きく動いたら帯「現在地が約…変わりました」だけを出し、読んでいる一覧は並べ替えない");
    main.querySelector("#seichi-near-moved-apply")?.click();
    await wait(10);
    const resorted = [...main.querySelectorAll("#seichi-near-list .seichi-card-name")].slice(0, 5).map((element) => element.textContent);
    assertEqual([Boolean(main.querySelector("#seichi-near-moved")), resorted.join() !== order.join()], [false, true], "［この位置で並べ直す］で新しい位置の近い順に");
    // 場所を選んだ基準（現在地でない）は確かめない
    shift = 20 * 60 * 1000;
    main.querySelector("#seichi-near-change")?.click();
    const pick = main.querySelector("#seichi-near-pick");
    if (pick) {
      pick.value = "東京ドーム";
      pick.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await wait(10);
    main.querySelector("#seichi-near-pick-results button")?.click();
    await wait(10);
    const callsSpot = calls;
    shift = 40 * 60 * 1000;
    assertEqual([(await recheckNearQuietly()).checked, calls, main.querySelector("#seichi-near-base b")?.textContent.includes("東京ドーム")], [false, callsSpot, true], "基準が選んだ場所（東京ドーム）のときは、時間がたっても現在地を確かめない");
    // 現在地は保存しない
    const stored = JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])));
    assertEqual(stored.includes("139.70") || stored.includes("35.689"), false, "現在地を localStorage に保存しない");
  } finally {
    Date.now = realNow;
    screen.cleanup();
  }
}

function runHomeTocTests() {
  console.log("--- v439 I-17：ホームの目次のチップ ---");
  // iPhone 13 の幅の本物の位置（目次の下 50px・見えている所の真ん中 357px）。カード：ゲーム・ライブ・楽曲・聖地巡礼・フォト・＝LOVE・マイ・データ
  const at = (tops) => pickCurrentNavIndex(tops, 357, false, 50);
  assertEqual(at([-1830, -801, -502, 300, 592, 752, 2019]), 3, "聖地巡礼のカードが画面の真ん中より上に来たら聖地巡礼（前は上から3割の線で「楽曲」のまま）");
  assertEqual(at([-2041, -1012, -713, -136, 58, 218, 1808]), 4, "目次で［フォト］を押して見出しが目次のすぐ下：短いフォトのカードでも、下の＝LOVE に先に移らない");
  assertEqual(at([-2101, -1072, -773, -196, -2, 158, 1748]), 5, "フォトの見出しが目次に隠れたら、上半分に見出しがある＝LOVE");
  assertEqual(at([-1000, 30, 330, 900, 1200, 1400, 2700]), 2, "見出しが目次に少し（12px 以上）隠れたカードより、上半分に見出しがあるカード");
  assertEqual(at([-1300, -300, -2, 575, 867, 1027, 2294]), 2, "見出しが見えなくても、真ん中を占めているカード（楽曲）");
  assertEqual(pickCurrentNavIndex([100, 800, 1400], 120, false), 0, "前の呼び方（3つの引数）は前と同じ答え");
  assertEqual(pickCurrentNavIndex([-2000, -1500, -900, -300, 300], 357, true, 50), 4, "一番下ではマイ・データ");
}

async function runHomeTocSourceTests() {
  const source = await fetchText("js/homeScreen.js");
  assertEqual(
    [source.includes('addEventListener("scrollend"'), source.includes("new IntersectionObserver("), source.includes("setTimeout(run, 120)")],
    [true, true, true],
    "I-17：scroll の知らせが遅れる環境でも決め直す（scrollend・IntersectionObserver・描画の合図が来ないときの 120ms）",
  );
}

function runSearchQuickOpenTests() {
  console.log("--- v439 N-5：全体検索の機能は1回で開ける ---");
  const state = createSearchSessionState();
  const opened = [];
  const item = buildExpandableResult({
    key: "feature:x",
    expandedKeys: state.expandedKeys,
    buildHeader: (header) => header.append("近くの聖地"),
    buildBody: (body) => body.append("説明"),
    buildQuick: () => {
      const button = document.createElement("button");
      button.className = "search-result-quick-open";
      button.addEventListener("click", () => opened.push("near"));
      return button;
    },
  });
  assertEqual([item.children[1]?.className, item.querySelector(".search-result-body").hidden], ["search-result-quick-open", true], "見出しのすぐ下に、閉じていても押せるボタン");
  item.querySelector(".search-result-quick-open").click();
  assertEqual(opened, ["near"], "1回押すだけで開く（前は見出し→［この機能を開く］の2回）");
  const plain = buildExpandableResult({ key: "song:x", expandedKeys: state.expandedKeys, buildHeader: (header) => header.append("曲"), buildBody: (body) => body.append("本文") });
  assertEqual(plain.children.length, 2, "buildQuick が無い結果（曲・メンバー・聖地の場所など）は今までどおり（見出しと本文だけ）");
}

async function runSearchQuickOpenSourceTests() {
  const source = await fetchText("js/appSearchScreen.js");
  assertEqual(
    [source.includes('return entry.action?.target?.kind === "feature";'), source.includes("if (entry.action && !isQuickOpenEntry(entry))"), source.includes("buildQuick: () => buildQuickOpen(entry)")],
    [true, true, true],
    "N-5：機能・設定・遊び方の結果だけ見出しの下にボタン、本文には同じボタンを重ねない",
  );
}

export async function runSeichiV439Tests() {
  runOverseasSearchTests();
  runNearOverseasTests();
  await runNearScreenTests();
  runHomeTocTests();
  await runHomeTocSourceTests();
  runSearchQuickOpenTests();
  await runSearchQuickOpenSourceTests();
}
