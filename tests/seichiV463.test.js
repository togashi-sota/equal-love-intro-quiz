// 【2026-12-24 v463 seichi11】聖地巡礼：場所の種類・推定の説明・一覧から外した場所（本人の依頼【5】）のテスト
// 記録：C:\EqualLove-ai-lab\v463\seichi11\NOTES.md
// ・場所の種類（これからの予定・コラボ展示の会場・ライブイベントの会場・MV などの撮影地・メンバーが訪れた場所・取り上げられた場所）を
//   今ある項目（kind・date・endDate・confirmScope・secondaryScopes・evidenceKind）から決める。2つ以上に当たる場所は全部出す
// ・コラボの会場を「メンバーが訪れた場所」と言わない。「訪れた」は公式の記録（確認済みの訪問・本人の投稿など）があるときだけ
// ・推定の場所（全部）に「根拠・不確かな理由・場所の精度」を同じ形で出す（データに書いた uncertainty があればそれ、無ければ情報源から作る）
// ・根拠の足りない場所は一覧から外す（アプリのデータから外し、元の記録は tools/seichi/held-spots.json。名前だけ js/data/seichiHeldSpots.js）。
//   spotId は変えず、前に［行きたい］［✓ 行った］に入れた人の記録は名前つきで残す
// ・提案 E：「コラボ「…」のコラボ」の言葉の重なりを直す
// ・確認待ちの候補（scripts/candidates/seichiAutoCandidates.mjs）：見張りの言葉が公式 NEWS・SCHEDULE の題に出たら、日付の前でも候補に出す
// ・位置情報の説明の文を動きに合わせる（pp11 の指摘。地図を条件なしで開いたときも現在地を使う。動きは変えない）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SHOWN_SPOT_COUNT } from "../js/data/seichiSummary.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SEICHI_RECENT_ADDITIONS } from "../js/data/seichiRecentAdditions.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SEICHI_HELD_SPOTS } from "../js/data/seichiHeldSpots.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import {
  validateSeichiData,
  seichiPlaceRoles,
  appearancePhase,
  hasOfficialVisit,
  seichiEstimateInfo,
  heldSpotInfo,
  validateSeichiHeldSpots,
  SEICHI_PLACE_ROLES,
  SEICHI_PLACE_ROLE_TEXTS,
  SEICHI_PUBLIC_STATUSES,
  SEICHI_HELD_DEFAULT_NOTE,
  SEICHI_UNCERTAINTY_MAX,
} from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, DEFAULT_SEICHI_FILTERS, buildGoogleMapsDirectionsUrl } from "../js/seichiModel.js";
import { sanitizeSeichiState, createSeichiStore, createMemoryStorage, SEICHI_STORAGE_KEY } from "../js/seichiStore.js";
import { buildDayRecords } from "../js/seichiPersonalSection.js";
import {
  initSeichiScreen,
  openSeichi,
  renderSpotDetail,
  openSpotFromOutside,
  getSeichiSpotSummary,
  heldRecordIds,
  cardRoleList,
  pinRoleOf,
  placeRoleText,
  roleBadgeText,
  spotSummaryWorkText,
} from "../js/seichiScreen.js";
import { resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { findWatchCandidates, watchAnnouncementsOf, buildSeichiAutoCandidates } from "../scripts/candidates/seichiAutoCandidates.mjs";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-24";
const GCT = "minatomirai-grand-central-tower";
const NOA = "purikura-land-noa-harajuku";
const GRANROOF = "tokyo-station-granroof";
const spot = (id) => SEICHI_SPOTS.find((item) => item.spotId === id);
const appearancesOf = (id) => SEICHI_APPEARANCES.filter((item) => item.spotId === id);
const isShown = (item) => SEICHI_PUBLIC_STATUSES.includes(item.status);
let cachedIndex = null;
function realIndex() {
  if (!cachedIndex) cachedIndex = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS, today: TODAY, held: SEICHI_HELD_SPOTS });
  return cachedIndex;
}
const roleIdsOf = (id, index = realIndex()) => (index.byId.get(id)?.roles ?? []).map((role) => role.id);

// ---------------------------------------------------------------------------
// 1. 場所の種類
// ---------------------------------------------------------------------------
function runRoleTests() {
  console.log("--- v463 seichi11 場所の種類（予定・コラボ・会場・撮影地・訪れた・取り上げられた） ---");
  const index = realIndex();
  // 一覧に出す場所はみな、種類を1つ以上もつ（どれにも当たらない場所は「取り上げられた場所」）・決まった順
  assertEqual(index.entries.filter((entry) => !Array.isArray(entry.roles) || entry.roles.length === 0).map((entry) => entry.id), [], "一覧に出す場所はみな種類を1つ以上もつ");
  assertEqual(
    index.entries.filter((entry) => entry.roles.map((role) => SEICHI_PLACE_ROLES.indexOf(role.id)).some((n, i, all) => n < 0 || (i > 0 && all[i - 1] >= n))).map((entry) => entry.id),
    [],
    "種類は決まった値で、決まった順（予定・コラボを先に）・重ならない",
  );
  // コラボ・展示の登場（期間限定の店など）を「メンバーが訪れた場所」の根拠にしない。ライブ・MV も「訪れた」に入れない
  const visitFromWrongKind = index.entries.filter((entry) => entry.roles.some((role) => role.id === "visit" && role.items.some((item) => ["collab", "exhibition", "live", "event", "mv", "drama", "ad", "photobook"].includes(item.kind))));
  assertEqual(visitFromWrongKind.map((entry) => entry.id), [], "コラボ・展示・ライブ・MV の登場は「メンバーが訪れた場所」に数えない");
  // コラボの会場で「訪れた」も出る場所は、コラボ以外の公式の記録（訪問の確認・本人の投稿・番組など）があるときだけ
  const collabAndVisit = index.entries.filter((entry) => roleIdsOf(entry.id).includes("collab") && hasOfficialVisit(entry.roles));
  assertEqual(
    collabAndVisit.filter((entry) => {
      const scopes = [entry.spot.confirmScope, ...(entry.spot.secondaryScopes ?? [])];
      const visit = entry.roles.find((role) => role.id === "visit");
      return !(scopes.includes("visited") && entry.spot.status === "confirmed") && !visit.items.some((item) => item.status === "confirmed" && item.evidenceKind !== "fan-research");
    }).map((entry) => entry.id),
    [],
    "コラボの会場で「訪れた」と出す場所には、公式の訪問の記録がある",
  );
  // コラボ・展示の会場の説明には、いつも「メンバーの来訪の記録ではありません」（公式の訪問の記録がある場所は、その記録で確かめたと書く）
  index.entries.filter((entry) => roleIdsOf(entry.id).includes("collab")).forEach((entry) => {
    const text = placeRoleText(entry.roles.find((role) => role.id === "collab"), entry.roles);
    if (!(hasOfficialVisit(entry.roles) ? /別の公式の記録で確かめています/.test(text) : /メンバーの来訪の記録ではありません/.test(text))) assertEqual(text, "（来訪の記録ではない旨・公式の記録の旨）", `${entry.id}：コラボの説明`);
  });
  assertEqual(/メンバーの来訪の記録ではありません/.test(SEICHI_PLACE_ROLE_TEXTS.collab), true, "コラボ・展示の会場の説明：「メンバーの来訪の記録ではありません」");
  // 本物の場所の例
  assertEqual(roleIdsOf("mitsui-outlet-park-iruma"), ["upcoming", "collab"], "三井アウトレットパーク入間：これからのコラボ（予定＋コラボの会場。訪れた場所ではない）");
  assertEqual(index.byId.get("mitsui-outlet-park-iruma").roles[0].short, "開催予定", "コラボの予定の札：「開催予定」");
  assertEqual(roleIdsOf("tokyo-dome").slice(0, 2), ["upcoming", "venue"], "東京ドーム：これからの公演＋前のライブ・イベントの会場");
  assertEqual([roleIdsOf("nhk-hall")[0], index.byId.get("nhk-hall").roles[0].short], ["upcoming", "出演予定"], "NHKホール：紅白は「出演予定」（テレビの予定）");
  assertEqual(roleIdsOf(NOA), ["visit"], "プリクラLAND NOA：メンバーが訪れた場所（YouTube のロケ）");
  assertEqual(index.byId.get(NOA).roles[0].estimated, true, "プリクラLAND NOA：訪れた場所は推定（場所はファンの調査）");
  assertEqual(roleIdsOf("hankyu-umeda-main-store").filter((id) => ["collab", "visit"].includes(id)), ["collab", "visit"], "阪急うめだ本店：コラボの会場＋メンバーが訪れた（公式の記録）");
  assertEqual(hasOfficialVisit(index.byId.get("hankyu-umeda-main-store").roles), true, "阪急うめだ本店：訪れたことは公式の記録");
  assertEqual(roleIdsOf("shibuya-tsutaya").includes("venue") && roleIdsOf("tower-records-shibuya").includes("venue"), true, "SHIBUYA TSUTAYA・タワーレコード渋谷：公式のイベント（お渡し会など）の会場（secondaryScopes held-at）");
  // 時期で変わる：期間中は「開催期間中」・終わったらコラボの会場だけ（「開催済み」とは言わない）
  const later = (today) => buildSeichiIndex({ spots: [spot("mitsui-outlet-park-iruma")], appearances: appearancesOf("mitsui-outlet-park-iruma"), today }).entries[0].roles;
  assertEqual([later("2027-01-10").map((role) => role.id), later("2027-01-10")[0].short, later("2027-01-21").map((role) => role.id)], [["upcoming", "collab"], "開催期間中", ["collab"]], "コラボ：期間中は「開催期間中」・終わったあとはコラボの会場だけ");
  assertEqual(/開催済み/.test(JSON.stringify(later("2027-01-21").map((role) => [role.short, placeRoleText(role, later("2027-01-21"))]))), false, "終わったコラボも「開催済み」とは言わない");
  // 時期の判断（月・年までの日付は、同じ月・年なら予定とも過ぎたとも言わない）
  assertEqual(
    [appearancePhase({ date: "2027-01-08", endDate: "2027-01-20" }, TODAY), appearancePhase({ date: "2027-01-08", endDate: "2027-01-20" }, "2027-01-20"), appearancePhase({ date: "2026-12" }, TODAY), appearancePhase({ date: "2027" }, TODAY), appearancePhase({ date: "2025" }, TODAY), appearancePhase({ date: null }, TODAY), appearancePhase({ date: "2027-01-01" }, null)],
    ["upcoming", "ongoing", "unknown", "upcoming", "past", "unknown", "unknown"],
    "時期：予定・期間中・同じ月は分からない・年まで・日付なし・今日が無い",
  );
  // 作った場所で：中止の公演は会場に数えない・取り上げられただけの場所は「訪れた」「会場」と言わない・確認の範囲から決める
  const base = { spotId: "x", status: "confirmed", confirmScope: "held-at" };
  const lives = new Map([["off", { status: "cancelled" }]]);
  assertEqual(seichiPlaceRoles(base, [{ kind: "live", date: "2020-01-01", liveId: "off" }], { today: TODAY, livesById: lives }).map((role) => role.id), ["venue"], "中止の公演の登場は数えない（場所は確認の範囲から会場）");
  assertEqual(seichiPlaceRoles({ ...base, confirmScope: "featured" }, [{ kind: "tv", date: "2024-01-01" }, { kind: "event", date: "2024-02-01" }], { today: TODAY }).map((role) => role.id), ["featured"], "取り上げられただけの場所：番組・イベントの登場があっても「訪れた」「会場」と言わない");
  assertEqual(seichiPlaceRoles({ ...base, confirmScope: "visited" }, [{ kind: "collab", date: "2024-01-01", status: "confirmed" }], { today: TODAY }).map((role) => [role.id, role.estimated]), [["collab", false], ["visit", false]], "訪問を公式に確かめた店のコラボ：コラボの会場＋訪れた（推定ではない）");
  assertEqual(seichiPlaceRoles({ ...base, status: "fan-probable", confirmScope: "fan-estimate" }, [{ kind: "collab", date: "2024-01-01", status: "confirmed", evidenceKind: "official" }], { today: TODAY })[0].estimated, false, "場所が推定でも、公式の発表のあるコラボは推定と言わない");
  assertEqual(seichiPlaceRoles({ ...base, confirmScope: "filmed-at-facility" }, [], { today: TODAY }).map((role) => role.id), ["filming"], "登場が無い場所：確認の範囲（撮影）から撮影地");
  assertEqual([seichiPlaceRoles(null), seichiPlaceRoles(base, null, {}).map((role) => role.id)], [[], ["venue"]], "読めない入力でも止まらない");
  assertEqual(seichiPlaceRoles(base, [{ kind: "mv", date: "2030-01-01" }], { today: TODAY }).map((role) => role.id), ["filming"], "MV の公開日が先でも「予定」とは言わない（予定を言うのはライブ・イベント・コラボ・番組だけ）");
  // カードの札：分類と同じ種類は重ねない・2つまで。ピンの字：いちばん前の種類（取り上げられた場所は字なし）
  assertEqual(cardRoleList(index.byId.get("mitsui-outlet-park-iruma")).map((role) => role.id), ["upcoming"], "カード：コラボの店（分類 collab-shop）には「開催予定」だけ（コラボを重ねない）");
  assertEqual(cardRoleList(index.byId.get("hankyu-umeda-main-store")).map(roleBadgeText).includes("メンバーが訪れた"), true, "カード：コラボの会場で訪れた記録のある場所は「メンバーが訪れた」（利用者の［✓ 行った］と取り違えない言い方）");
  assertEqual(index.entries.every((entry) => cardRoleList(entry).length <= 2), true, "カードの札は2つまで");
  assertEqual([pinRoleOf(index.byId.get("mitsui-outlet-park-iruma")), pinRoleOf(index.byId.get(NOA)), pinRoleOf({ roles: [{ id: "featured" }] }), pinRoleOf({})], ["upcoming", "visit", "", ""], "ピンの字：予定を先に・取り上げられた場所と種類なしは字なし");
}

// ---------------------------------------------------------------------------
// 2. 推定の説明（根拠・不確かな理由・場所の精度）
// ---------------------------------------------------------------------------
function runEstimateTests() {
  console.log("--- v463 seichi11 推定の場所の説明（根拠・不確かな理由・場所の精度） ---");
  const probable = SEICHI_SPOTS.filter((item) => item.status === "fan-probable");
  // 【v471 data 係】芝公園を確認済みにした（公式スケジュールの点灯式の会場。動画の撮影場所だけ推定のまま）ので 178 → 177
  assertEqual(probable.length, 177, "推定の場所は 177 か所（v471 で芝公園を確認済みにした。v463 で1か所を確認候補に戻した。v466 info13 で三井アウトレットパーク 木更津を確認済みにした：公式のコラボの実施施設。動画の来訪だけ推定のまま）");
  const infos = probable.map((item) => [item.spotId, seichiEstimateInfo(item)]);
  assertEqual(infos.filter(([, info]) => !info || !info.basis.trim() || !info.uncertainty.trim() || !info.precisionLabel || !info.precisionShort).map(([id]) => id), [], "推定の全部の場所に、根拠・不確かな理由・場所の精度がある（今ある項目から作る）");
  assertEqual(SEICHI_SPOTS.filter((item) => item.status !== "fan-probable" && seichiEstimateInfo(item) !== null).length, 0, "確認済み・確認候補の場所には推定の説明を出さない");
  assertEqual([seichiEstimateInfo(spot(NOA)).uncertaintyFrom, seichiEstimateInfo(spot(GRANROOF)).uncertaintyFrom], ["data", "data"], "プリクラLAND NOA・グランルーフ：不確かな理由はデータに書いた文");
  assertEqual([/店の名前は無い/.test(spot(NOA).uncertainty), /約230m/.test(spot(GRANROOF).uncertainty)], [true, true], "不確かな理由：店名が公式に無い（NOA）・デッキが長くどこで撮ったか分からない（グランルーフ）");
  assertEqual([seichiEstimateInfo(spot(NOA)).precision, seichiEstimateInfo(spot(GRANROOF)).precision], ["facility", "facility"], "場所の精度：どちらも建物・施設まで");
  // 精度の段階：島・都市・国などの広い範囲は「おおよそ」
  assertEqual(
    [seichiEstimateInfo({ status: "fan-probable", precision: "area", sources: [] }).precision, seichiEstimateInfo({ status: "fan-probable", precision: "facility", placeLevel: "island", sources: [] }).precision, seichiEstimateInfo({ status: "fan-probable", sources: [] }).precision],
    ["area", "unknown", "unknown"],
    "場所の精度：周辺まで・広い範囲はおおよそ・書いていなければおおよそ",
  );
  // 書いていない場所の文：情報源がファンだけか、ほかもあるか
  assertEqual(
    [/ファンの調査だけ/.test(seichiEstimateInfo({ status: "fan-probable", sources: [{ kind: "fan-blog", url: "https://example.com" }] }).uncertainty), /公式の情報で、この場所だと確かめられていません/.test(seichiEstimateInfo({ status: "fan-probable", sources: [{ kind: "official", url: "https://example.com" }] }).uncertainty)],
    [true, true],
    "書いていない場所の不確かな理由：情報源がファンだけ／公式の情報もある、で言い方を変える",
  );
  // 検証：uncertainty の形
  const probe = { ...spot(NOA) };
  const check = (patch) => validateSeichiData([{ ...probe, ...patch }], appearancesOf(NOA));
  const errorCount = (patch) => check(patch).errors.filter((text) => /uncertainty/.test(text)).length;
  assertEqual(
    [errorCount({}), errorCount({ uncertainty: "" }), errorCount({ uncertainty: "あ".repeat(SEICHI_UNCERTAINTY_MAX) }), errorCount({ uncertainty: "あ".repeat(SEICHI_UNCERTAINTY_MAX + 1) }), errorCount({ uncertainty: 3 })],
    [0, 1, 0, 1, 1],
    "検証：不確かな理由は 140 字までの文",
  );
  assertEqual(check({ status: "confirmed", confirmScope: "visited", uncertainty: "x" }).warnings.some((text) => /uncertainty/.test(text)), true, "検証：確認済みの場所の uncertainty は注意（推定の場所に書く項目）");
  assertEqual(validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES).errors, [], "本物のデータ：検証のエラー 0");
}

// ---------------------------------------------------------------------------
// 3. 一覧から外した場所（記録は壊さない）
// ---------------------------------------------------------------------------
const OLD_STATE_V1 = {
  version: 1,
  wish: { [GCT]: 1766000000000, [NOA]: 1766000000001 },
  visits: [
    { visitId: "v-old-gct-1", spotId: GCT, date: "2026-12-20", method: "manual", memo: "屋上は見えなかった", createdAt: 1766100000000 },
    { visitId: "v-old-noa-1", spotId: NOA, date: "2026-12-21", method: "gps", memo: "", createdAt: 1766200000000 },
    { visitId: "v-old-gran-1", spotId: GRANROOF, date: "2026-12-22", method: "manual", memo: "", createdAt: 1766300000000 },
  ],
  routes: [{ routeId: "r-old-route-1", name: "横浜と東京", spotIds: [GCT, GRANROOF], createdAt: 1766000000000, updatedAt: 1766000000000 }],
};

function runHeldTests() {
  console.log("--- v463 seichi11 一覧から外した場所（spotId はそのまま・記録は名前つきで残す） ---");
  const index = realIndex();
  const row = SEICHI_HELD_SPOTS.find((item) => item.spotId === GCT);
  // アプリのデータから外した（未確認の場所・登場はアプリのデータに入れない決まり。tests/seichiData.test.js）
  assertEqual([spot(GCT), appearancesOf(GCT).length], [undefined, 0], "グランドセントラルタワー：場所・MV の登場をアプリのデータから外した");
  assertEqual([Boolean(row), row?.name, row?.heldOn, row?.heldIn, [...(row?.note ?? "")].length <= 120], [true, "みなとみらいグランドセントラルタワー（外観）", TODAY, "v463", true], "外した場所の表：spotId はそのまま・記録に出す名前・外した日と版・短い理由");
  assertEqual(validateSeichiHeldSpots(SEICHI_HELD_SPOTS, SEICHI_SPOTS).errors, [], "外した場所の表：検証のエラー 0");
  assertEqual(
    [
      validateSeichiHeldSpots([{ ...row }], [{ spotId: GCT }]).errors.length,
      validateSeichiHeldSpots([{ ...row }, { ...row }], []).errors.length,
      validateSeichiHeldSpots([{ ...row, name: "" }], []).errors.length,
      validateSeichiHeldSpots([{ ...row, note: "あ".repeat(121) }], []).errors.length,
      validateSeichiHeldSpots([{ ...row, heldOn: "2026/12/24", heldIn: "463" }], []).errors.length,
      validateSeichiHeldSpots([{ ...row, spotId: "Bad ID" }], []).errors.length,
      validateSeichiHeldSpots(null).errors.length,
    ],
    [1, 1, 1, 1, 2, 1, 1],
    "外した場所の表の検証：一覧に戻したのに行が残っている・重なり・名前なし・長い理由・日付と版の形・spotId の形・配列でない",
  );
  assertEqual([index.byId.has(GCT), index.heldById.has(GCT), index.heldById.get(GCT)?.name, index.heldById.get(GCT)?.note], [false, true, row.name, row.note], "索引：一覧・地図には出さず、外した場所の名前と説明だけ持つ");
  assertEqual(filterSeichiEntries(index, DEFAULT_SEICHI_FILTERS).some((entry) => entry.id === GCT), false, "一覧に出ない");
  // 一覧に戻した場所（データに同じ spotId がある）は、外した場所の表の行を使わない
  const back = buildSeichiIndex({ spots: [{ ...spot(NOA), spotId: GCT }], appearances: [], held: SEICHI_HELD_SPOTS, today: TODAY });
  assertEqual([back.byId.has(GCT), back.heldById.has(GCT)], [true, false], "一覧に戻した場所は一覧の方を出す（外した場所の表の行は使わない）");
  assertEqual(buildSeichiIndex({ spots: [], appearances: [], held: [{ spotId: "bad id" }, null, { spotId: "ok-id" }] }).heldById.size, 1, "外した場所の表の読めない行は飛ばす");
  // 元の記録は tools/seichi/held-spots.json に残す（node のテストでは読まない。NOTES.md に戻し方）
  // 数・全体検索・質問AI・最近の追加
  const shownCount = SEICHI_SPOTS.filter(isShown).length;
  // 【v465 info12】カラフルタウン岐阜（東京ドーム公演の開催記念コラボ）を足して 585→586 か所・登場 781→782
  // 【v470 係D】公式スケジュールの会場・本人の公式Xの投稿で場所 8 か所・登場 26 件を足して 586→594 か所・登場 782→808（数だけを直した）
  // 【v471 data 係】放送局・施設・本人の公式Xで会場が分かる催しで場所 1 か所・登場 5 件を足して 594→595 か所・登場 808→813（数だけを直した）
  // 【v473 data 係】報道と公式 SCHEDULE で会場が分かるレコード大賞の会場（新国立劇場）1 か所・登場 2 件を足して 595→596 か所・登場 813→815（数だけを直した）
  assertEqual([SEICHI_SPOTS.length, shownCount, SEICHI_SHOWN_SPOT_COUNT, index.entries.length, SEICHI_SEARCH_SPOTS.length, SEICHI_APPEARANCES.length], [596, 596, 596, 596, 596, 815], "場所の数：596（ホームの数・全体検索と同じ）・登場 815");
  assertEqual([SEICHI_SEARCH_SPOTS.some((item) => item[0] === GCT), QA_SEICHI_TRAITS_TEXT.includes(`${GCT}:`)], [false, false], "全体検索・質問AI の表に外した場所が無い");
  assertEqual(SEICHI_RECENT_ADDITIONS.some((group) => group.spotIds.includes(GCT) || group.appearances.some((item) => item.spotId === GCT)), false, "最近追加した場所の控えに外した場所が無い");
  assertEqual(SEICHI_MV_LEDGER.find((item) => item.songId === "koi-hajimemashita")?.locationResearch, "not-found", "MV の台帳：恋、はじめました。は撮影地を載せていない（not-found）");
  // 外した場所の情報：名前が無くても spotId・説明が無ければ決まった文
  assertEqual([heldSpotInfo({ spotId: "a", status: "unverified" }), heldSpotInfo({ spotId: "b", status: "confirmed" }), heldSpotInfo({ spotId: "c", name: "C", note: "理由" })?.note], [{ spotId: "a", name: "a", prefecture: "", note: SEICHI_HELD_DEFAULT_NOTE }, null, "理由"], "外した場所の情報：名前・説明が無くても読める・公開の場所は null");
  // 前の形（v1）の記録：そのまま読める（外した場所の記録も消さない）
  const state = sanitizeSeichiState(JSON.stringify(OLD_STATE_V1));
  assertEqual([Object.keys(state.wish).sort(), state.visits.map((visit) => visit.spotId), state.routes[0].spotIds], [[GCT, NOA].sort(), [GCT, NOA, GRANROOF], [GCT, GRANROOF]], "前の形（v1）の記録：行きたい・行った・ルートの spotId がそのまま残る");
  assertEqual(state.visits[0].memo, "屋上は見えなかった", "前の形の記録：メモも残る");
  const storage = createMemoryStorage();
  storage.setItem(SEICHI_STORAGE_KEY, JSON.stringify(OLD_STATE_V1));
  const store = createSeichiStore(storage);
  assertEqual([store.isWished(GCT), store.isVisited(GCT), store.isVisited(NOA), store.visitedSpotIds().length], [true, true, true, 3], "保存してあった記録を読む：外した場所も［行きたい］［✓ 行った］のまま");
  assertEqual(heldRecordIds(index, store), [GCT], "マイ巡礼に出す「一覧から外した場所の記録」：グランドセントラルタワーだけ（推定のまま残した2か所は一覧に出る）");
  const days = buildDayRecords({ visits: store.allVisits(), entriesById: index.byId, heldById: index.heldById });
  const gctDay = days.find((day) => day.date === "2026-12-20");
  assertEqual([gctDay?.items[0]?.spotId, gctDay?.items[0]?.name, gctDay?.items[0]?.memo], [GCT, SEICHI_HELD_SPOTS[0].name, "屋上は見えなかった"], "日ごとのふり返り：外した場所の行った記録も名前つきで出る");
  assertEqual(days.length, 3, "日ごとのふり返り：3日分（外した場所の日も消えない）");
  assertEqual(buildDayRecords({ visits: store.allVisits(), entriesById: index.byId }).length, 2, "外した場所の表を渡さなければ、今までどおり一覧の場所だけ（呼び出しの形は前のまま使える）");
}

// ---------------------------------------------------------------------------
// 4. 提案 E：作品の1行の言葉の重なり
// ---------------------------------------------------------------------------
function runWordingTests() {
  console.log("--- v463 seichi11 提案 E：「コラボ「…」のコラボ」の重なり ---");
  assertEqual(spotSummaryWorkText([{ kind: "collab", title: "東京ドーム公演 開催記念", date: "2027-01-08" }]), "コラボ「東京ドーム公演 開催記念」（2027年）", "コラボ：後ろの「のコラボ」を重ねない");
  assertEqual(spotSummaryWorkText([{ kind: "collab", title: "＝LOVE×スイパラ コラボカフェ第2弾", date: "2018-06-01" }]), "「＝LOVE×スイパラ コラボカフェ第2弾」（2018年）", "題名に「コラボ」があれば前にも付けない");
  assertEqual(spotSummaryWorkText([{ kind: "event", title: "ラトブでの生誕祭（特設会場）", date: "2026-03-01" }]), "イベント「ラトブでの生誕祭（特設会場）」の会場（2026年）", "「の会場」は題名に「会場」があっても付ける（意味が変わるので外さない）");
  assertEqual(spotSummaryWorkText([{ kind: "event", title: "シングル発売記念イベント", date: "2017-01-01" }]), "「シングル発売記念イベント」の会場（2017年）", "題名に種類の言葉（イベント）があれば前に重ねない");
  assertEqual(spotSummaryWorkText([{ kind: "mv", title: "ドキドキ", date: "2020-01-01" }]), "MV「ドキドキ」の撮影地（2020年）", "重ならないときは今までどおり");
  const index = realIndex();
  assertEqual(index.entries.filter((entry) => /コラボ.*のコラボ/.test(spotSummaryWorkText(entry.appearances))).map((entry) => entry.id), [], "本物のデータ：「コラボ…のコラボ」が1つも無い");
}

// ---------------------------------------------------------------------------
// 5. 確認待ちの候補：見張りの言葉（カラフルタウン岐阜）
// ---------------------------------------------------------------------------
// 位置を外へ出さないことの確かめ（説明の文の裏づけ）：Google マップの行き方のリンクに現在地（出発地）を入れない
function runLocationTextTests() {
  console.log("--- v463 seichi11 位置情報の説明の裏づけ（行き方のリンクに現在地を入れない） ---");
  const url = buildGoogleMapsDirectionsUrl(spot("tokyo-dome"), "transit");
  assertEqual([/origin=/.test(url ?? ""), /destination=/.test(url ?? "")], [false, true], "行き方のリンク：目的地だけ（出発地＝現在地は Google マップがその場で使う。アプリは渡さない）");
}

function runWatchTests() {
  console.log("--- v463 seichi11 確認待ちの候補：発表されたら日付の前でも出す ---");
  const watch = { items: [{ id: "seichi-watch-colorful-town-gifu-collab-2027", title: "カラフルタウン岐阜", from: "2026-12-25", urls: ["https://www.colorfultown.jp/"], words: ["カラフルタウン"] }] };
  const news = { items: [{ title: "【カラフルタウン岐阜】＝LOVE 東京ドーム公演開催記念コラボ 詳細決定", url: "https://equal-love.jp/news/detail/99999", publishedOn: "2026-12-24" }, { title: "別のお知らせ", url: "https://equal-love.jp/news/detail/1" }] };
  const calendar = { events: [{ t: "ｶﾗﾌﾙﾀｳﾝ 岐阜 コラボ", s: 88888, d: ["2027-01-08"] }, { t: "カラフルタウン（URL なし）" }] };
  assertEqual(findWatchCandidates({ watch, today: TODAY }).length, 0, "発表が無ければ、日付（12/25）の前は出さない（今までどおり）");
  const early = findWatchCandidates({ watch, today: TODAY, newsData: news, calendarData: calendar });
  assertEqual([early.length, early[0]?.announced, early[0]?.evidence.map((item) => item.url)], [1, true, ["https://equal-love.jp/news/detail/99999", "https://equal-love.jp/schedule/detail/88888", "https://www.colorfultown.jp/"]], "公式 NEWS・SCHEDULE の題に言葉があれば日付の前でも出す（根拠のリンクを先頭に。半角カナ・空白の違いも同じに読む）");
  assertEqual(/発表らしいお知らせ・予定が見つかった/.test(early[0]?.reasons[0] ?? ""), true, "理由の行：発表が見つかったこと");
  const onDate = findWatchCandidates({ watch, today: "2026-12-25" });
  assertEqual([onDate.length, onDate[0]?.announced], [1, false], "日付（12/25）を過ぎたら、発表が無くても出す（今までどおり）");
  assertEqual([watchAnnouncementsOf(["カ"], { newsData: news }).length, watchAnnouncementsOf(null, { newsData: news }).length, watchAnnouncementsOf(["カラフルタウン"], {}).length], [0, 0, 0], "言葉が1字・無い・データが無いときは何も見つけない");
  // まとめの中でも同じ（ほかの種類の候補の作り方は変えない）
  const result = buildSeichiAutoCandidates({ newsData: news, calendarData: calendar, youtubeData: null, fixed: { spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, liveEvents: LIVE_EVENTS }, watch, today: TODAY });
  assertEqual(result.candidates.filter((row) => row.kind === "watch").map((row) => [row.id, row.announced]), [["seichi-watch-colorful-town-gifu-collab-2027", true]], "まとめ：発表があれば 12/24 でも見張りの候補が出る");
}

// ---------------------------------------------------------------------------
// 6. 画面（詳しい画面の種類・コラボの注意・推定の3行・外した場所）
// ---------------------------------------------------------------------------
function setupScreen(store) {
  const root = document.createElement("div");
  root.hidden = true;
  const main = document.createElement("div");
  main.className = "seichi-content";
  const spotBox = document.createElement("div");
  const routeBox = document.createElement("div");
  const back = document.createElement("button");
  const spotBack = document.createElement("button");
  root.append(main, spotBox, routeBox, back, spotBack);
  document.body.append(root);
  const previousScreen = document.body.dataset.screen;
  resetSeichiPhotoFeatureForTest();
  initSeichiScreen(
    { mainContainer: main, spotContainer: spotBox, routeContainer: routeBox, mainBackButton: back, spotBackButton: spotBack },
    {
      navigate: (name) => { document.body.dataset.screen = name; },
      playClickSound: () => {},
      playBackSound: () => {},
      onScreenChange: () => {},
      store,
      storage: createMemoryStorage(),
      mapsEnabled: false,
      guideEnabled: false,
    },
  );
  return {
    main,
    spotBox,
    cleanup: () => {
      root.remove();
      if (previousScreen === undefined) delete document.body.dataset.screen;
      else document.body.dataset.screen = previousScreen;
    },
  };
}

async function runScreenTests() {
  console.log("--- v463 seichi11 画面：種類の欄・コラボの注意・推定の3行・外した場所 ---");
  const storage = createMemoryStorage();
  storage.setItem(SEICHI_STORAGE_KEY, JSON.stringify(OLD_STATE_V1));
  const store = createSeichiStore(storage);
  const screen = setupScreen(store);
  try {
    openSeichi({ returnScreen: "start" });
    // 位置情報の説明（pp11 の指摘）：地図を開いたときも使う・保存せず送らない・地図の画像は見ている範囲の分を取り寄せる
    const about = document.getElementById("seichi-about-location")?.textContent ?? "";
    assertEqual(
      [/地図を開いたとき/.test(about), /押したときだけ/.test(about), /保存せず、どこにも送りません/.test(about), /OpenStreetMap/.test(about), /許可済みのときだけ/.test(about)],
      [true, false, true, true, true],
      "位置情報の説明：地図を開いたときも使う（「押したときだけ」と書かない）・保存も送信もしない・地図の画像の取り寄せ・アプリに戻ったときの確かめ直し",
    );
    // コラボの店：種類の欄に「コラボ・展示の会場」と来訪の記録ではない旨（「メンバーが訪れた場所」は出ない）
    renderSpotDetail("mitsui-outlet-park-iruma");
    const roles = [...document.querySelectorAll("#seichi-spot-roles .seichi-spot-role")];
    assertEqual(roles.map((li) => li.dataset.role), ["upcoming", "collab"], "詳しい画面（コラボの店）：種類は予定とコラボの会場");
    assertEqual([/メンバーの来訪の記録ではありません/.test(roles[1]?.textContent ?? ""), /期間限定/.test(roles[1]?.textContent ?? ""), /予定/.test(roles[0]?.textContent ?? "")], [true, true, true], "コラボの店：来訪の記録ではない・期間限定・予定の日付");
    assertEqual(document.querySelector("#seichi-spot-roles")?.textContent.includes("メンバーが訪れた場所"), false, "コラボの店：「メンバーが訪れた場所」と言わない");
    assertEqual(document.querySelector("#seichi-spot-roles .seichi-spot-roles-title")?.textContent, "この場所の種類（2つ）", "2つ以上に当たる場所は、数を出して全部並べる");
    // 推定の場所：上の注意の帯に根拠・不確かな理由・場所の精度の3行
    renderSpotDetail(NOA);
    const lines = [...document.querySelectorAll("[data-estimate]")].map((p) => p.dataset.estimate);
    assertEqual(["basis", "uncertainty", "precision"].every((key) => lines.includes(key)), true, "詳しい画面（推定）：根拠・不確かな理由・場所の精度の3行");
    assertEqual(document.querySelector('[data-estimate="precision"]')?.textContent, "場所の精度：建物・施設まで（建物の中のどこかは分かりません）", "推定：場所の精度の言い方");
    assertEqual(document.querySelector('[data-estimate="uncertainty"]')?.textContent.includes(spot(NOA).uncertainty), true, "推定：データに書いた不確かな理由");
    assertEqual([...document.querySelectorAll("#seichi-spot-roles .seichi-spot-role")].map((li) => [li.dataset.role, /推定/.test(li.textContent)]), [["visit", true]], "推定の場所の「訪れた場所」は推定と書く");
    // 確認済みの場所には推定の3行を出さない
    renderSpotDetail("tokyo-dome");
    assertEqual(document.querySelectorAll("[data-estimate]").length, 0, "確認済みの場所には推定の説明を出さない");
    // 外した場所：詳しい画面は名前と説明・自分の記録だけ（地図・行き方は出さない）
    renderSpotDetail(GCT);
    assertEqual([document.getElementById("seichi-spot-title")?.textContent, Boolean(document.getElementById("seichi-spot-held")), /行った記録：1回/.test(screen.spotBox.textContent), Boolean(screen.spotBox.querySelector("a[href*='google']"))], [SEICHI_HELD_SPOTS[0].name, true, true, false], "外した場所の詳しい画面：名前・外した説明・行った記録の数（行き方のリンクは無い）");
    screen.spotBox.replaceChildren();
    assertEqual([openSpotFromOutside(GCT, { returnScreen: "start" }), Boolean(document.getElementById("seichi-spot-held")), openSpotFromOutside("no-such-spot")], [true, true, false], "写真・共有のリンクなど外から開く：外した場所は名前だけの詳しい画面（無い場所は今までどおり開かない）");
    const summary = getSeichiSpotSummary(GCT);
    assertEqual([summary?.held, summary?.name, summary?.works.length, summary?.recreatable], [true, SEICHI_HELD_SPOTS[0].name, 0, false], "写真の画面などに渡す要約：外した場所は名前だけ（場面の再現は出さない）");
    assertEqual(getSeichiSpotSummary("no-such-spot"), null, "無い場所は今までどおり null");
    // マイ巡礼：外した場所の記録の欄（名前・行った回数・行きたい・外す説明）。押すまで行きたいは外さない
    screen.main.querySelector('[data-seichi-tab="my"]')?.click();
    const held = screen.main.querySelector("#seichi-held-list");
    const item = held?.querySelector(`[data-spot-id="${GCT}"]`);
    assertEqual([Boolean(held), held?.querySelectorAll(".seichi-held-item").length, item?.querySelector(".seichi-held-name")?.textContent], [true, 1, SEICHI_HELD_SPOTS[0].name], "マイ巡礼：「一覧から外した場所の記録」にグランドセントラルタワーの名前");
    assertEqual([/行った記録：1回/.test(item?.textContent ?? ""), /行きたい場所に入っています/.test(item?.textContent ?? ""), store.isWished(GCT)], [true, true, true], "外した場所の記録：行った回数・行きたいのまま（自動では外さない）");
    [...(item?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "行きたい場所から外す")?.click();
    assertEqual([store.isWished(GCT), store.isVisited(GCT)], [false, true], "［行きたい場所から外す］を押したときだけ外れる（行った記録は残る）");
  } finally {
    screen.cleanup();
  }
}

export async function runSeichiV463Tests() {
  runRoleTests();
  runEstimateTests();
  runHeldTests();
  runWordingTests();
  runWatchTests();
  runLocationTextTests();
  await runScreenTests();
}
