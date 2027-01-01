// 【v442 seichi-features】聖地巡礼の新しい便利な機能のテスト（本人の依頼 2026-12-07c の 6章）。
// 1. おすすめの選び方を質問AI と共通に（js/seichiPick.js）：点・選び方・日付の種・確かさの読み方（質問AI の表と同じ）
// 2. おまかせ（js/seichiOmakase.js）：訪問をおすすめしない・閉店の場所を出さない／地域・海外・曲・推しメン・まだ行っていない・写真が充実／毎日ちがう
// 3. 画面：さがすのトップの「今日のおすすめ」・［ほかの場所］・［条件を選んでおまかせ］・テーマと地域・曲・［戻る］
// 4. 詳細の「作品・メンバー・写真」の3行・ボタンの字の折れ方
// 5. メンバーの絞り込みで推しメンを先頭に（この端末の設定。読むだけ）
// 6. ふり返りの年ごと・月ごとの数、思い出アルバムの「聖地巡礼」への入口
import { scoreSeichiSpot, pickVariedSeichi, seededRandom, seichiPickTraitsOf } from "../js/seichiPick.js";
import { pickOmakase, omakaseSpotOf, omakaseSongOptions, omakaseRegionOptions, todaySeed, OMAKASE_OVERSEAS } from "../js/seichiOmakase.js";
import { openSeichi, renderSpotDetail, spotSummaryWorkText, spotSummaryMemberText, spotSummaryPhotoText } from "../js/seichiScreen.js";
import { summarizeDayRecords, summaryCountText } from "../js/seichiPersonalSection.js";
import { buildSeichiIndex, filterSeichiEntries, snsPlatformCounts, entryHasSnsPlatform, entryHasAnySnsPlatform, snsPlatformAppearances } from "../js/seichiModel.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { REGIONS, SEICHI_KIND_LABELS, SEICHI_SNS_PLATFORM_FILTERS, SEICHI_SNS_PLATFORM_FILTER_LABELS } from "../js/seichiSchema.js";
import { getPlayerKeyPrefix } from "../js/playerProfile.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const OSHI_KEY = () => `equalLoveIntroQuiz.${getPlayerKeyPrefix()}oshiMembers`;
// 推しメンの設定を試しに入れて、終わったら必ず元に戻す（この端末の本当の設定を変えたままにしない）
async function withOshi(value, run) {
  const key = OSHI_KEY();
  let previous = null;
  try {
    previous = localStorage.getItem(key);
  } catch {
    previous = null;
  }
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return await run();
  } finally {
    try {
      if (previous === null) localStorage.removeItem(key);
      else localStorage.setItem(key, previous);
    } catch {
      // 戻せない環境（プライベートブラウズなど）は何もしない
    }
  }
}

function realSpots() {
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS });
  const photos = new Map(SEICHI_SPOT_PHOTOS.map((photo) => [photo.spotId, photo]));
  return { index, spots: index.entries.map((entry) => omakaseSpotOf(entry, (id) => (photos.has(id) ? (photos.get(id).sceneMatch ? 2 : 1) : 0))) };
}

function runPickTests() {
  console.log("--- v442 おすすめの選び方（質問AI と共通の js/seichiPick.js） ---");
  const base = { spotId: "a", status: "confirmed", visit: "ok", closed: false, memberIds: ["m1"], mvSongIds: ["s1"] };
  assertEqual(scoreSeichiSpot(base), 4.5, "確認済み3＋訪問できる1＋MV 0.5（v441 の質問AI と同じ点）");
  assertEqual(scoreSeichiSpot({ ...base, status: "fan" }, { memberIds: ["m1"] }), 5, "推定1.5＋訪問1＋推しメン2＋MV 0.5");
  assertEqual(scoreSeichiSpot(base, { memberIds: ["m1"], memberBonus: 1 }), 5.5, "おまかせの「おまかせ」は推しメンの点を 1 に（推しメンの場所ばかりにしない）");
  assertEqual(scoreSeichiSpot(base, { wish: new Set(["a"]), visited: new Set(["a"]) }), 3.5, "行きたい +3・行った −4");
  assertEqual(scoreSeichiSpot(base, { visited: new Set(["a"]), unvisited: true }) < 0, true, "「まだ行っていない」では行った場所は実質出ない");
  assertEqual([scoreSeichiSpot({ ...base, photo: 2 }, { preferPhoto: true }), scoreSeichiSpot({ ...base, photo: 1 }, { preferPhoto: true }), scoreSeichiSpot({ ...base, photo: 0 }, { preferPhoto: true })], [6.5, 5.5, 4.5], "写真が充実：場面に近い写真 +2・写真 +1");
  const a = seededRandom("x");
  const b = seededRandom("x");
  const seqA = [a(), a(), a()];
  assertEqual(seqA, [b(), b(), b()], "同じ種なら同じ並び（今日のおすすめは、その日のあいだ同じ）");
  assertEqual(seqA.every((value) => value >= 0 && value < 1), true, "0 以上 1 未満");
  assertEqual(seededRandom("y")() !== seqA[0], true, "ちがう種ならちがう");
  const scored = ["c", "a", "b", "d"].map((spotId) => ({ spot: { spotId }, score: 3 }));
  const fixed = () => 0;
  assertEqual(pickVariedSeichi(scored, 2, fixed).chosen.map((item) => item.spot.spotId), ["a", "b"], "同じ点のときの並びは、今までどおり id の順（質問AI の答えは変わらない）");
  const shuffled = new Set();
  for (let seed = 0; seed < 20; seed += 1) shuffled.add(pickVariedSeichi(scored, 1, seededRandom(`s${seed}`), 12, { shuffleTies: true }).chosen[0].spot.spotId);
  assertEqual(shuffled.size >= 3, true, `同じ点の並びを混ぜると、毎回 id の若い場所にはならない（20回で ${shuffled.size}種類）`);
  // 確かさ・訪問・閉館の読み方が、質問AI の表（tools/qa/build-seichi-traits.mjs が作る）と同じ
  const table = new Map(String(QA_SEICHI_TRAITS_TEXT).split(/\s+/).filter(Boolean).map((item) => item.split(":")));
  const mismatch = SEICHI_SPOTS.filter((spot) => table.has(spot.spotId)).filter((spot) => {
    const code = table.get(spot.spotId);
    const traits = seichiPickTraitsOf(spot);
    return traits.status !== (code[0] === "c" ? "confirmed" : "fan") || traits.visit !== (code[1] === "o" ? "ok" : code[1] === "x" ? "outside" : "no") || traits.closed !== (code[2] === "1");
  });
  assertEqual(mismatch.map((spot) => spot.spotId), [], "確かさ・訪問・閉館の読み方が質問AI の表と同じ（全部の場所）");
}

async function runQaSharesPickerTests() {
  console.log("--- v442 質問AI のおすすめも同じ選び方を使う（別の仕組みを二重に持たない） ---");
  const source = await fetch(new URL("../js/qaSeichiGuide.js", import.meta.url)).then((response) => response.text());
  assertEqual(source.includes('from "./seichiPick.js"'), true, "js/qaSeichiGuide.js は js/seichiPick.js を使う");
  assertEqual(/function pickVaried\(|score \+= spot\.status/.test(source), false, "質問AI の中に選び方の写しが残っていない");
}

function runOmakaseModelTests() {
  console.log("--- v442 おまかせの選び方（本物のデータ） ---");
  const { index, spots } = realSpots();
  const name = (id) => index.membersById.get(id)?.name ?? "";
  const bad = spots.filter((spot) => spot.visit === "no" || spot.closed).map((spot) => spot.spotId);
  const domestic = spots.filter((spot) => !spot.overseas && spot.visit !== "no" && !spot.closed).length;
  const today = pickOmakase(spots, { random: todaySeed("2026-12-07"), memberName: name });
  assertEqual(today.picks.length, 3, "3か所");
  assertEqual(today.poolCount, domestic, `地域を選ばないときは国内の訪問できる場所から（${domestic}か所）`);
  assertEqual(today.picks.every((pick) => !bad.includes(pick.spot.spotId) && !pick.spot.overseas), true, "訪問をおすすめしない・閉店の場所・海外は出さない");
  assertEqual(today.picks.every((pick) => pick.reason.startsWith("選んだ理由：")), true, "理由の1行がある");
  const again = pickOmakase(spots, { random: todaySeed("2026-12-07"), memberName: name });
  assertEqual(again.picks.map((pick) => pick.spot.spotId), today.picks.map((pick) => pick.spot.spotId), "同じ日なら同じ（今日のおすすめ）");
  const days = new Set();
  for (let day = 1; day <= 30; day += 1) days.add(pickOmakase(spots, { count: 1, random: todaySeed(`2026-11-${String(day).padStart(2, "0")}`) }).picks[0].spot.spotId);
  assertEqual(days.size >= 15, true, `30日で ${days.size}種類（毎回同じ場所にならない）`);
  // ［ほかの場所］：出した場所を除く
  const next = pickOmakase(spots, { random: seededRandom("n"), exclude: today.picks.map((pick) => pick.spot.spotId) });
  assertEqual(next.picks.some((pick) => today.picks.some((old) => old.spot.spotId === pick.spot.spotId)), false, "［ほかの場所］は前に出した場所を除く");
  // 地域・海外
  const kinki = pickOmakase(spots, { region: "近畿", random: seededRandom("k") });
  assertEqual(kinki.picks.length > 0 && kinki.picks.every((pick) => pick.spot.region === "近畿"), true, "地域（近畿）で絞る");
  const regions = omakaseRegionOptions(spots, REGIONS);
  if (regions.includes(OMAKASE_OVERSEAS)) {
    const abroad = pickOmakase(spots, { region: OMAKASE_OVERSEAS, random: seededRandom("o") });
    assertEqual(abroad.picks.length > 0 && abroad.picks.every((pick) => pick.spot.overseas), true, "海外を選んだら海外の場所だけ");
  }
  assertEqual(regions.every((region) => region === OMAKASE_OVERSEAS || REGIONS.includes(region)), true, "地域の選択肢は決まった地方と海外だけ");
  // 曲
  const songs = omakaseSongOptions(spots, SONGS);
  assertEqual(songs.length > 0, true, `曲の選択肢がある（${songs.length}曲）`);
  const song = songs[0];
  const bySong = pickOmakase(spots, { songId: song.id, random: seededRandom("s") });
  assertEqual(bySong.picks.length > 0 && bySong.picks.every((pick) => pick.spot.songIds.includes(song.id)), true, "曲で絞る");
  assertEqual(bySong.picks.every((pick) => pick.reason.includes("「") || pick.reason.includes("撮影地")), true, "曲を選んだときは、その曲の何の場所かを理由に書く");
  // 推しメン
  assertEqual(pickOmakase(spots, { theme: "oshi", device: { oshiIds: [] } }).empty, "oshi-unset", "推しメンが無いときは「未登録」（勝手にだれかを選ばない）");
  const oshiId = MEMBERS[0].id;
  const oshi = pickOmakase(spots, { theme: "oshi", device: { oshiIds: [oshiId] }, random: seededRandom("m"), memberName: name });
  assertEqual(oshi.picks.length > 0 && oshi.picks.every((pick) => pick.spot.memberIds.includes(oshiId)), true, "推しメンのテーマは推しメンゆかりの場所だけ");
  assertEqual(oshi.picks.every((pick) => pick.reason.includes(`推しメン ${name(oshiId)}ゆかり`)), true, "理由に推しメンのゆかりを書く");
  assertEqual(oshi.usedDevice.includes("推しメン"), true, "この端末の推しメンを使ったことを返す（画面に書く）");
  // まだ行っていない
  const visited = new Set(today.picks.map((pick) => pick.spot.spotId));
  const unvisited = pickOmakase(spots, { theme: "unvisited", device: { visited }, random: todaySeed("2026-12-07") });
  assertEqual(unvisited.picks.some((pick) => visited.has(pick.spot.spotId)), false, "まだ行っていない：行った場所は出さない");
  const kinkiIds = new Set(spots.filter((spot) => spot.region === "近畿").map((spot) => spot.spotId));
  assertEqual(pickOmakase(spots, { theme: "unvisited", region: "近畿", device: { visited: kinkiIds } }).empty, "all-visited", "その地域に全部行ったら「全部行った」と分かる");
  // 写真が充実
  const photo = pickOmakase(spots, { theme: "photo", random: seededRandom("p") });
  assertEqual(photo.picks.length > 0 && photo.picks.every((pick) => pick.spot.photo > 0), true, "写真が充実：場所の写真がある場所だけ");
  assertEqual(photo.picks.every((pick) => /場所の写真あり|場面の場所に近い写真あり/.test(pick.reason)), true, "写真が充実：理由に写真のことを書く");
  // 行きたい（♡）は優先される
  const wishId = spots.find((spot) => spot.visit === "ok" && !spot.closed && !spot.overseas && spot.status === "confirmed").spotId;
  let wishHits = 0;
  for (let seed = 0; seed < 20; seed += 1) if (pickOmakase(spots, { count: 3, device: { wish: new Set([wishId]) }, random: seededRandom(`w${seed}`) }).picks.some((pick) => pick.spot.spotId === wishId)) wishHits += 1;
  assertEqual(wishHits >= 6 && wishHits <= 18, true, `♡ 行きたいの場所は出やすいが、毎回ではない（20回中 ${wishHits}回）`);
  assertEqual(pickOmakase(spots, { region: "近畿", songId: "no-such-song" }).empty, "none", "合う場所が無いときは「無い」と返す（落ちない）");
}

async function runOmakaseScreenTests() {
  console.log("--- v442 おまかせの画面（さがすのトップ・条件の画面） ---");
  await withOshi(null, async () => {
    const screen = setupSeichiScreenForTest();
    const { main } = screen;
    let seed = 0;
    screen.callbacks.random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    try {
      openSeichi({ returnScreen: "start" });
      const hub = main.querySelector("#seichi-omakase-hub");
      assertEqual(Boolean(hub), true, "さがすのトップに「今日のおすすめ」がある（押さなくても1か所見える）");
      assertEqual(hub.querySelectorAll(".seichi-card").length, 1, "今日のおすすめは1か所");
      assertEqual(/^選んだ理由：/.test(hub.querySelector("#seichi-omakase-hub-reason")?.textContent ?? ""), true, "選んだ理由の1行");
      const tiles = main.querySelector(".seichi-tiles");
      assertEqual(Boolean(tiles.compareDocumentPosition(hub) & Node.DOCUMENT_POSITION_FOLLOWING), true, "4つの探し方のタイルの後ろ（探し方の入口を押し下げない）");
      const first = hub.querySelector(".seichi-card").dataset.spotId;
      // ♡ を押しても今日のおすすめは入れ替わらない
      hub.querySelector(".seichi-wish-toggle")?.click();
      assertEqual(main.querySelector("#seichi-omakase-hub .seichi-card")?.dataset.spotId, first, "♡ を押しても今日のおすすめは同じ場所のまま");
      main.querySelector("#seichi-omakase-hub .seichi-wish-toggle")?.click();
      main.querySelector("#seichi-omakase-hub-next").click();
      const second = main.querySelector("#seichi-omakase-hub .seichi-card")?.dataset.spotId;
      assertEqual(Boolean(second) && second !== first, true, "［ほかの場所］で別の場所になる");
      main.querySelector("#seichi-omakase-open").click();
      assertEqual(main.querySelectorAll("#seichi-omakase-list .seichi-card").length, 3, "［条件を選んでおまかせ］で3か所（押す回数 1）");
      assertEqual([...main.querySelectorAll("[data-omakase-theme]")].map((chip) => chip.textContent), ["おまかせ", "推しメン", "まだ行っていない", "写真が充実"], "テーマは4つ（推しメン未登録のとき）");
      assertEqual(Boolean(main.querySelector("#seichi-search-input")?.closest("[hidden]")), true, "条件の画面では上の検索欄を隠す（入力欄を2つ見せない）");
      const before = [...main.querySelectorAll("#seichi-omakase-list .seichi-card")].map((card) => card.dataset.spotId);
      main.querySelector("#seichi-omakase-next").click();
      const after = [...main.querySelectorAll("#seichi-omakase-list .seichi-card")].map((card) => card.dataset.spotId);
      assertEqual(after.length === 3 && after.every((id) => !before.includes(id)), true, "［ほかの3か所］は前の3か所と重ならない");
      main.querySelector('[data-omakase-theme="oshi"]').click();
      assertEqual(main.querySelector("#seichi-omakase-empty")?.dataset.empty, "oshi-unset", "推しメン未登録：登録のしかたを案内する");
      assertEqual(Boolean(main.querySelector("#seichi-omakase-to-members")), true, "推しメン未登録：［メンバーから探す］で代わりに探せる");
      main.querySelector('[data-omakase-theme="photo"]').click();
      const region = main.querySelector("#seichi-omakase-region");
      region.value = "近畿";
      region.dispatchEvent(new Event("change"));
      const places = [...main.querySelectorAll("#seichi-omakase-list .seichi-card-place")].map((element) => element.textContent);
      assertEqual(places.length > 0 && places.every((text) => /京都|大阪|兵庫|奈良|和歌山|滋賀|三重/.test(text)), true, `写真が充実×近畿の組み合わせ：${places.join("・")}`);
      assertEqual(/この端末|か所から選んでいます/.test(main.querySelector("#seichi-omakase-how")?.textContent ?? ""), true, "選び方の説明（何か所から・端末の記録を使ったか）");
      screen.back.click();
      assertEqual(Boolean(main.querySelector("#seichi-omakase-hub")), true, "［戻る］でさがすのトップへ");
    } finally {
      screen.cleanup();
    }
  });
  // 推しメンを登録しているとき
  await withOshi({ favoriteMemberIds: [MEMBERS[1].id, MEMBERS[0].id], mostOshiMemberId: MEMBERS[0].id }, async () => {
    const screen = setupSeichiScreenForTest();
    const { main } = screen;
    try {
      openSeichi({ returnScreen: "start" });
      main.querySelector("#seichi-omakase-open").click();
      assertEqual(main.querySelector('[data-omakase-theme="oshi"]').textContent, `推しメン（${MEMBERS[0].name} ほか）`, "推しメンのテーマに最推しの名前");
      main.querySelector('[data-omakase-theme="oshi"]').click();
      assertEqual(main.querySelectorAll("#seichi-omakase-list .seichi-card").length > 0, true, "推しメンゆかりの場所が出る");
      assertEqual([...main.querySelectorAll("#seichi-omakase-list .seichi-omakase-reason")].every((element) => /推しメン .+ゆかり/.test(element.textContent)), true, "理由に推しメンのゆかり");
      // メンバーの絞り込み：推しメンを先頭に「（推しメン）」
      screen.back.click();
      main.querySelector("#seichi-show-all").click();
      const options = [...main.querySelectorAll("#seichi-filter-member option")].map((option) => option.textContent);
      assertEqual([options[1], options[2]], [`${MEMBERS[0].name}（推しメン）`, `${MEMBERS[1].name}（推しメン）`], "メンバーの絞り込み：最推し → 推しメンの順で先頭に");
      assertEqual(options.filter((text) => text.includes(MEMBERS[0].name)).length, 1, "推しメンを2回並べない");
    } finally {
      screen.cleanup();
    }
  });
}

function runSummaryTests() {
  console.log("--- v442 詳細の「作品・メンバー・写真」の3行 ---");
  assertEqual(spotSummaryWorkText([{ kind: "mv", title: "＝LOVE「青春\"サブリミナル\"」MV", date: "2020-01-01" }]), "＝LOVE「青春\"サブリミナル\"」MVの撮影地（2020年）", "題名にかっこ・MV が入っていれば重ねない");
  assertEqual(spotSummaryWorkText([{ kind: "live", title: "全国ツアー", date: "2024-05-01" }, { kind: "event", title: "握手会" }, { kind: "live", title: "全国ツアー" }]), "ライブ「全国ツアー」の会場（2024年） ほか1件", "代表の1つ＋ほか N件（同じ作品は数えない）");
  assertEqual(spotSummaryWorkText([{ kind: "event", title: "イ" }, { kind: "mv", title: "ドキドキ", evidenceKind: "credit-only" }]), "イベント「イ」の会場 ほか1件", "撮影協力だけの MV は代表にしない");
  assertEqual(spotSummaryWorkText([{ kind: "mv", title: "ドキドキ", evidenceKind: "credit-only" }]), "MV「ドキドキ」（撮影協力の欄に名前）", "撮影協力だけなら撮影地と書かない");
  assertEqual([...spotSummaryWorkText([{ kind: "youtube", title: "あ".repeat(50) }])].length < 45, true, "長い題名は短く（全部は下の一覧）");
  assertEqual(spotSummaryWorkText([]), "", "登場が無ければ書かない");
  const byId = new Map(MEMBERS.map((member) => [member.id, member]));
  assertEqual(spotSummaryMemberText([], byId), "グループ全体（メンバーの指定なし）", "メンバーの指定が無いとき");
  assertEqual(spotSummaryMemberText(MEMBERS.slice(0, 5).map((member) => member.id), byId).endsWith("ほか2人"), true, "4人以上は3人＋ほか N人");
  const graduated = MEMBERS.find((member) => member.status === "graduated");
  if (graduated) assertEqual(spotSummaryMemberText([graduated.id], byId), `${graduated.name}（卒業）`, "卒業したメンバーは（卒業）");
  assertEqual(spotSummaryPhotoText({ photo: { subject: "exterior" } }), "この場所の外観の写真（＝LOVE の場面の写真ではありません）", "ふつうの写真：場面の写真ではない");
  assertEqual(spotSummaryPhotoText({ photo: { subject: "exterior", coverage: "building" } }), "施設の外観の写真（場面・お店の場所そのものではありません）", "施設全体の写真");
  assertEqual(spotSummaryPhotoText({ photo: { subject: "area", sceneMatch: { level: "same-spot" } } }), "場面の場所の写真（＝LOVE と同じ時の写真ではありません）", "場面に近い写真");
  assertEqual(spotSummaryPhotoText({ photo: { subject: "area" }, wideArea: true, placeLevelLabel: "島" }), "島そのものの写真（撮影の場面ではありません）", "広い範囲の写真");
  assertEqual(spotSummaryPhotoText({ video: true }), "場所の写真はまだありません（上は関連動画＝公式の動画のサムネイル）", "動画のサムネイルのとき（【v474】「関連動画」の言葉）");
  assertEqual(spotSummaryPhotoText({}), "場所の写真はまだありません", "写真が無いとき");

  const screen = setupSeichiScreenForTest();
  try {
    openSeichi({ returnScreen: "start" });
    const spot = SEICHI_SPOTS.find((item) => item.spotId === "es-con-field-hokkaido") ?? SEICHI_SPOTS.find((item) => item.status === "confirmed");
    renderSpotDetail(spot.spotId);
    const summary = screen.spotBox.querySelector("#seichi-spot-summary");
    assertEqual([...(summary?.querySelectorAll("dt") ?? [])].map((element) => element.textContent), ["作品", "メンバー", "写真"], "詳細に「作品・メンバー・写真」の3行");
    const head = screen.spotBox.querySelector(".seichi-spot-head");
    assertEqual(head?.contains(summary), true, "3行は名前のすぐ下（下の一覧まで読まなくても分かる）");
    const building = SEICHI_SPOT_PHOTOS.find((photo) => photo.coverage === "building" && SEICHI_SPOTS.some((item) => item.spotId === photo.spotId && item.status !== "unverified"));
    if (building) {
      renderSpotDetail(building.spotId);
      assertEqual([...screen.spotBox.querySelectorAll("#seichi-spot-summary dt")].map((element) => element.textContent), ["作品", "メンバー"], "施設全体の写真は、写真の下の説明に書いてあるので写真の行を出さない（2回書かない）");
      renderSpotDetail(spot.spotId);
    }
    const label = screen.spotBox.querySelector("#seichi-spot-save-photo .seichi-action-label");
    if (label) assertEqual([...label.querySelectorAll(".seichi-nobreak")].map((element) => element.textContent), ["写真を撮る・", "保存"], "［写真を撮る・保存］は「・」の後ろだけで折る（字は同じ）");
    assertEqual(label ? label.textContent : "写真を撮る・保存", "写真を撮る・保存", "ボタンの字は変えない");
  } finally {
    screen.cleanup();
  }
}

async function runMemoryTests() {
  console.log("--- v442 ふり返り：年ごと・月ごとの数、思い出アルバムへの入口 ---");
  const days = [
    { date: "2026-11-24", items: [{ type: "spot", spotId: "a", photos: [1, 2] }] },
    { date: "2026-11-23", items: [{ type: "spot", spotId: "b", photos: [] }, { type: "memory", memoryId: "m1", photos: [1] }] },
    { date: "2026-08-10", items: [{ type: "spot", spotId: "a", photos: [] }] },
    { date: "2025-05-03", items: [{ type: "spot", spotId: "c", photos: [1] }] },
    { date: "bad", items: [{ type: "spot", spotId: "z", photos: [] }] },
  ];
  const summary = summarizeDayRecords(days);
  assertEqual(summary.years.map((year) => [year.key, year.places, year.memories, year.photos, year.months]), [["2026", 2, 1, 3, ["2026-11", "2026-08"]], ["2025", 1, 0, 1, ["2025-05"]]], "年ごと：同じ場所は1つ・写真の枚数・月の一覧（日付の形がおかしい日は数えない）");
  assertEqual(summaryCountText(summary.months.get("2026-11")), "2か所・自分だけの記録 1件・写真 3枚", "月ごとの数の文");
  assertEqual(summaryCountText({ places: 1, memories: 0, photos: 0 }), "1か所", "0 のものは書かない");
  assertEqual(summarizeDayRecords([]).years, [], "記録が無ければ空");

  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  const opened = [];
  screen.callbacks.openPhotoStudio = async (mode, args) => {
    opened.push([mode, args]);
    return true;
  };
  try {
    const ids = SEICHI_SPOTS.filter((spot) => spot.status === "confirmed" && spot.visit === "ok").slice(0, 3).map((spot) => spot.spotId);
    screen.callbacks.store.addVisit(ids[0], { date: "2026-11-23", method: "manual" });
    screen.callbacks.store.addVisit(ids[1], { date: "2026-08-10", method: "manual" });
    screen.callbacks.store.addVisit(ids[2], { date: "2025-05-03", method: "manual" });
    openSeichi({ returnScreen: "start", tab: "my" });
    main.querySelector('[data-review="date"]').click();
    assertEqual([...main.querySelectorAll(".seichi-review-year b")].map((element) => element.textContent), ["2026年", "2025年"], "ふり返り（日付・写真）に年ごとのまとめ");
    assertEqual(main.querySelector('.seichi-review-year[data-year="2026"] small')?.textContent, "2か所", "その年に行った場所の数");
    assertEqual([...main.querySelectorAll(".seichi-review-month-row")].map((element) => element.dataset.month), ["2026-11", "2026-08", "2025-05"], "月の見出し（新しい順）");
    assertEqual(main.querySelector('.seichi-review-month-row[data-month="2026-11"] .seichi-review-month-count')?.textContent, "1か所", "月の見出しに数");
    const link = main.querySelector("#seichi-my-memory-album");
    assertEqual(Boolean(link), true, "巡礼アルバムに「思い出アルバムの『聖地巡礼』で見る」");
    link.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assertEqual(opened, [["album", { albumId: "seichi" }]], "思い出アルバムを「聖地巡礼」のアルバムで開く（アルバムの中身は触らない）");
  } finally {
    screen.cleanup();
  }
}

// 【v442 取りまとめ役から（TikTok を足した SNS の絞り込み）】件数の数え方・チップの並び・カードの「なぜ出たか」
async function runSnsPlatformTests() {
  console.log("--- v442 SNS の種類：［すべての SNS］は各 SNS 以上・カードに「○○ の投稿」・チップは2列 ---");
  const { index } = realSpots();
  assertEqual(SEICHI_KIND_LABELS.photobook, "写真集・グラビア", "種類の名前：雑誌のグラビアの撮影地も入るので「写真集・グラビア」");
  const platforms = SEICHI_SNS_PLATFORM_FILTERS.filter((platform) => platform !== "all");
  const counts = snsPlatformCounts(index, {});
  assertEqual(platforms.every((platform) => counts.all >= counts[platform]), true, `［すべての SNS］（${counts.all}）は、どの SNS の件数以上（${platforms.map((platform) => `${platform} ${counts[platform]}`).join("・")}）`);
  const allIds = new Set(filterSeichiEntries(index, { section: "sns", snsPlatform: "all" }).map((entry) => entry.id));
  assertEqual(platforms.every((platform) => filterSeichiEntries(index, { section: "sns", snsPlatform: platform }).every((entry) => allIds.has(entry.id))), true, "どの SNS で絞った場所も［すべての SNS］に入っている");
  // 【v447 seichi】コラボの告知の X の投稿の場所（ルクア大阪）は、区分なしの X で出て、本人SNS・訪問地には入らない（公式の活動と本人の訪問地を混ぜない）
  const xOnly = filterSeichiEntries(index, { snsPlatforms: ["x"] }).find((entry) => entry.id === "lucua-osaka");
  assertEqual([Boolean(xOnly), entryHasAnySnsPlatform(xOnly), allIds.has("lucua-osaka")], [true, true, false], "コラボの告知の X の投稿の場所（ルクア大阪）は X で出て、本人SNS・訪問地には入らない");
  assertEqual(filterSeichiEntries(index, { section: "live" }).length, filterSeichiEntries(index, { section: "live", snsPlatform: "all" }).length, "ほかの区分の件数は変わらない");
  const insta = filterSeichiEntries(index, { snsPlatforms: ["instagram"] });
  assertEqual(insta.every((entry) => entryHasSnsPlatform(entry, "instagram") && snsPlatformAppearances(entry, "instagram").length > 0), true, "絞った場所には、その SNS の投稿のある登場がある");
  assertEqual(snsPlatformAppearances(insta[0], "all"), [], "［すべての SNS］では理由の登場を選ばない");

  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    await waitForElement(main, "#seichi-show-all");
    main.querySelector("#seichi-show-all").click();
    await waitForElement(main, "#seichi-section-chips");
    main.querySelector('#seichi-section-chips [data-section="sns"]').click();
    await waitForElement(main, '#seichi-section-chips [data-section="sns"][aria-pressed="true"]');
    const chips = [...main.querySelectorAll("#seichi-sns-platform-chips [data-sns-platform]")];
    // 【v447 seichi】件数は今の条件（本人SNS・訪問地）のまま数える
    const snsCounts = snsPlatformCounts(index, { sections: ["sns"] });
    assertEqual(chips.map((chip) => chip.textContent), platforms.map((platform) => `${SEICHI_SNS_PLATFORM_FILTER_LABELS[platform]}（${snsCounts[platform]}）`), "チップの字は「名前（件数）」のまま（【v444】［すべての SNS］は無くした）");
    assertEqual(chips.every((chip) => chip.querySelector(".seichi-sns-platform-name") && chip.querySelector(".seichi-sns-platform-count")), true, "名前と件数は別の要素（狭い画面で件数だけ次の行へ折る）");
    assertEqual(main.querySelectorAll("#seichi-results .seichi-badge--sns").length, 0, "SNS を選んでいないときは「○○ の投稿」の札を出さない");
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="instagram"]').click();
    await waitForElement(main, '#seichi-sns-platform-chips [data-sns-platform="instagram"][aria-pressed="true"]');
    const cards = [...main.querySelectorAll("#seichi-results .seichi-card")];
    assertEqual([cards.length > 0, cards.every((card) => card.querySelector(".seichi-badge--sns")?.textContent === "Instagram の投稿")], [true, true], "Instagram で絞ると、どのカードにも「Instagram の投稿」の札");
    const first = index.byId.get(cards[0].dataset.spotId);
    const reasonTitles = snsPlatformAppearances(first, "instagram").map((item) => item.title);
    assertEqual(reasonTitles.some((title) => cards[0].querySelector(".seichi-card-works-title")?.textContent.includes(title)), true, "作品の行は、その SNS の投稿のある登場を代表にする");
  } finally {
    screen.cleanup();
  }
}

async function waitForElement(root, selector, timeout = 3000) {
  const start = Date.now();
  while (!root.querySelector(selector)) {
    if (Date.now() - start > timeout) throw new Error(`見つからない：${selector}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return root.querySelector(selector);
}

export async function runSeichiFeaturesV442Tests() {
  runPickTests();
  await runQaSharesPickerTests();
  runOmakaseModelTests();
  await runOmakaseScreenTests();
  runSummaryTests();
  await runMemoryTests();
  await runSnsPlatformTests();
}
