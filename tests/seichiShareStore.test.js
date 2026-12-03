// 【2026-12-03新設】聖地巡礼モード：共有リンク（js/seichiShare.js）・端末の記録（js/seichiStore.js）・新しい聖地の候補（js/seichiCandidate.js）のテスト。
// 本物の localStorage・navigator は使わない（にせものの保存場所・共有の仕組みを渡す）。
import {
  buildSeichiShareUrl,
  parseSeichiShareValue,
  readSeichiShareFromUrl,
  urlWithoutSeichiShare,
  buildSpotShareText,
  buildRouteShareText,
  buildRecordShareText,
  shareOrCopy,
} from "../js/seichiShare.js";
import {
  createSeichiStore,
  createMemoryStorage,
  sanitizeSeichiState,
  mergeSeichiStates,
  todayInJapan,
  SEICHI_STORAGE_KEY,
  ROUTE_MAX_SPOTS,
  MEMO_MAX_LENGTH,
} from "../js/seichiStore.js";
import { buildSeichiCandidate, buildCandidateFile, parseCandidateFile, candidateFileName, loadCandidates, saveCandidates } from "../js/seichiCandidate.js";
import { registerSeichiPhotoFeature, getSeichiPhotoFeature, hasSeichiPhotoFeature, onSeichiPhotoFeatureChange, resetSeichiPhotoFeatureForTest } from "../js/seichiPhotoHooks.js";
import { assertEqual } from "./test-utils.js";

const BASE = "https://example.github.io/equal-love-intro-quiz/index.html?calltext=on#top";
const KNOWN = ["nippon-budokan", "tokyo-dome", "yokohama-stadium"];
const spot = (id, name, prefecture = "東京都", city = "千代田区") => ({ spotId: id, name, prefecture, city });

async function runShareUrlTests() {
  console.log("--- 聖地巡礼：共有リンク ---");
  assertEqual(buildSeichiShareUrl(BASE, "spot", ["nippon-budokan"]), "https://example.github.io/equal-love-intro-quiz/index.html?seichi=spot:nippon-budokan", "スポットのリンク：アプリの URL ＋ スポットの id だけ（ほかの引数・# は付けない）");
  assertEqual(buildSeichiShareUrl(BASE, "route", ["tokyo-dome", "nippon-budokan", "tokyo-dome"]), "https://example.github.io/equal-love-intro-quiz/index.html?seichi=route:tokyo-dome,nippon-budokan", "ルートのリンク：id を順番どおり（重なりは1つ）");
  assertEqual(buildSeichiShareUrl(BASE, "list", ["Bad ID", "<script>", "nippon-budokan"]), "https://example.github.io/equal-love-intro-quiz/index.html?seichi=list:nippon-budokan", "id の形でない文字はリンクに入れない");
  assertEqual([buildSeichiShareUrl(BASE, "spot", []), buildSeichiShareUrl(BASE, "photo", ["a"]), buildSeichiShareUrl("not a url", "spot", ["a"])], [null, null, null], "共有できないときは null");
  assertEqual(buildSeichiShareUrl(BASE, "spot", ["a", "b"]).endsWith("spot:a"), true, "スポットのリンクは1か所だけ");
  const longRoute = Array.from({ length: 40 }, (_, i) => `s-${i}`);
  assertEqual(buildSeichiShareUrl(BASE, "route", longRoute).split(":").pop().split(",").length, ROUTE_MAX_SPOTS, `ルートは${ROUTE_MAX_SPOTS}か所まで`);

  assertEqual(parseSeichiShareValue("route:tokyo-dome,unknown-place,nippon-budokan", KNOWN), { type: "route", spotIds: ["tokyo-dome", "nippon-budokan"], unknownCount: 1 }, "読む：知っている id だけ・順番どおり・知らない数");
  assertEqual(parseSeichiShareValue("spot:nippon-budokan", new Set(KNOWN)), { type: "spot", spotIds: ["nippon-budokan"], unknownCount: 0 }, "読む：スポット");
  assertEqual([parseSeichiShareValue("photo:abc", KNOWN), parseSeichiShareValue("spot:", KNOWN), parseSeichiShareValue("spot:ABC", KNOWN), parseSeichiShareValue("spot:a;alert(1)", KNOWN), parseSeichiShareValue(null, KNOWN)], [null, null, null, null, null], "読む：形が違うものは読まない");
  assertEqual(readSeichiShareFromUrl("https://example.github.io/app/?seichi=list%3Atokyo-dome%2Cyokohama-stadium", KNOWN), { type: "list", spotIds: ["tokyo-dome", "yokohama-stadium"], unknownCount: 0 }, "URL から読む（: , が %3A %2C になっていても）");
  assertEqual(readSeichiShareFromUrl("https://example.github.io/app/", KNOWN), null, "引数が無ければ null");
  assertEqual(urlWithoutSeichiShare("https://example.github.io/app/index.html?seichi=spot:tokyo-dome&calltext=on#x"), "/app/index.html?calltext=on#x", "読み終えたら URL から共有の引数だけを消す");

  // 個人の情報が入らないこと
  const memoText = "ひみつのメモ 090-1234-5678";
  const url = buildSeichiShareUrl(BASE, "list", ["nippon-budokan", "tokyo-dome"]);
  assertEqual([url.includes("2026"), url.includes("memo"), url.includes("lat"), /[^\x21-\x7e]/.test(url)], [false, false, false, false], "共有のリンクに日付・メモ・位置・日本語（名前など）が入らない");
  const recordText = buildRecordShareText([{ spot: spot("nippon-budokan", "日本武道館"), dates: ["2026-05-01"], memo: memoText }]);
  assertEqual([recordText.includes("2026"), recordText.includes(memoText), recordText.includes("日本武道館")], [false, false, true], "巡礼記録の文：初めは訪問日を入れない・メモは入れない");
  const withDates = buildRecordShareText([{ spot: spot("nippon-budokan", "日本武道館"), dates: ["2026-05-01", "2025-12-24"] }], { includeDates: true });
  assertEqual(withDates, "＝LOVE の聖地を巡りました（1か所）\n・日本武道館（東京都） … 2025/12/24、2026/05/01", "訪問日は、本人が選んだときだけ文に入れる");
  assertEqual(buildSpotShareText(spot("tokyo-dome", "東京ドーム", "東京都", "文京区")), "＝LOVE の聖地「東京ドーム」（東京都文京区）", "スポットの文");
  assertEqual(buildRouteShareText([spot("a", "日本武道館"), spot("b", "東京ドーム")]), "＝LOVE 聖地巡礼ルート（2か所）\n1. 日本武道館（東京都）\n2. 東京ドーム（東京都）", "ルートの文（ルートの名前は入れない）");

  // 共有・コピー（にせものの navigator）
  const payload = { title: "t", text: "文", url: "https://example.com/?seichi=spot:a" };
  let shared = null;
  assertEqual(await shareOrCopy(payload, { share: async (data) => { shared = data; } }), { method: "shared" }, "Web Share API があれば共有の画面で送る");
  assertEqual(shared, { title: "t", text: "文", url: "https://example.com/?seichi=spot:a" }, "共有の画面へ渡すもの（題・文・リンク）");
  assertEqual(await shareOrCopy(payload, { share: async () => { throw Object.assign(new Error("x"), { name: "AbortError" }); } }), { method: "cancelled" }, "共有の画面を閉じた → 何も送らない（コピーもしない）");
  let copied = null;
  assertEqual(await shareOrCopy(payload, { clipboard: { writeText: async (text) => { copied = text; } } }), { method: "copied" }, "共有が無いブラウザ → 文とリンクをコピー");
  assertEqual(copied, "文\nhttps://example.com/?seichi=spot:a", "コピーする中身");
  assertEqual(await shareOrCopy(payload, { share: async () => { throw new Error("NotAllowed"); }, clipboard: { writeText: async () => {} } }), { method: "copied" }, "共有に失敗 → コピーへ");
  assertEqual(await shareOrCopy(payload, { canShare: () => false, share: async () => {}, clipboard: { writeText: async () => {} } }), { method: "copied" }, "canShare が false → コピーへ");
  assertEqual(await shareOrCopy(payload, {}), { method: "manual", text: "文\nhttps://example.com/?seichi=spot:a" }, "共有もコピーもできない → 手でコピーしてもらう文を返す");
}

function runStoreTests() {
  console.log("--- 聖地巡礼：この端末の記録 ---");
  let now = Date.UTC(2026, 11, 3, 3, 0, 0);
  const storage = createMemoryStorage();
  const options = { now: () => (now += 1000), random: () => 0.5 };
  const store = createSeichiStore(storage, options);
  let changes = 0;
  store.onChange(() => (changes += 1));
  assertEqual([store.isWished("tokyo-dome"), store.isVisited("tokyo-dome"), store.routes().length], [false, false, 0], "初めは空");
  store.setWished("tokyo-dome", true);
  store.setWished("nippon-budokan", true);
  assertEqual(store.wishedSpotIds(), ["nippon-budokan", "tokyo-dome"], "行きたい：新しく入れた順");
  store.setWished("tokyo-dome", false);
  assertEqual(store.wishedSpotIds(), ["nippon-budokan"], "行きたいから外す");
  assertEqual(store.setWished("Bad Id", true), false, "id の形でないものは入れない");
  const first = store.addVisit("tokyo-dome", { date: "2026-05-01", memo: "1回目" });
  const second = store.addVisit("tokyo-dome", { date: "2026-06-01", method: "gps" });
  assertEqual([store.visitsOf("tokyo-dome").length, store.visitsOf("tokyo-dome")[0].visitId === second.visitId, first.visitId !== second.visitId], [2, true, true], "複数回の訪問は別の記録（新しい順）");
  assertEqual(Object.keys(second).sort(), ["createdAt", "date", "memo", "method", "spotId", "visitId"], "GPS の記録にも位置（緯度・経度・誤差）は入らない");
  assertEqual(JSON.stringify(JSON.parse(storage.getItem(SEICHI_STORAGE_KEY))).match(/lat|lng|accuracy|coords/), null, "保存された中身に位置が無い");
  assertEqual(store.addVisit("tokyo-dome", { date: "2026-13-40" }).date, todayInJapan(new Date(now)), "日付が正しくなければ今日（日本時間）");
  assertEqual(store.addVisit("tokyo-dome", { memo: "あ".repeat(MEMO_MAX_LENGTH + 50) }).memo.length, MEMO_MAX_LENGTH, `メモは${MEMO_MAX_LENGTH}文字まで`);
  assertEqual(store.visitedSpotIds(), ["tokyo-dome"], "巡礼済みの場所");
  store.updateVisit(first.visitId, { memo: "直したメモ", date: "2026-04-30" });
  assertEqual(store.visitsOf("tokyo-dome").find((visit) => visit.visitId === first.visitId).memo, "直したメモ", "訪問の記録を直す");
  assertEqual(store.removeVisit(first.visitId), true, "訪問の記録を消す");
  assertEqual(store.removeVisit("v-nothing"), false, "無い記録は消さない");
  const route = store.saveRoute({ name: "  横浜めぐり  ", spotIds: ["yokohama-stadium", "tokyo-dome", "yokohama-stadium", "BAD"] });
  assertEqual([route.name, route.spotIds], ["横浜めぐり", ["yokohama-stadium", "tokyo-dome"]], "ルートを保存（名前の空白・重なり・形の違う id を整える）");
  const renamed = store.saveRoute({ routeId: route.routeId, name: "", spotIds: ["tokyo-dome"] });
  assertEqual([renamed.routeId, renamed.name, store.routes().length], [route.routeId, "巡礼ルート", 1], "同じルートを上書き（名前が空なら「巡礼ルート」）");
  assertEqual(changes > 5, true, "記録が変わるたびに知らせる（画面を描き直す）");

  // 読み込み直し（再読み込み後に戻る）
  const reloaded = createSeichiStore(storage, options);
  assertEqual([reloaded.isWished("nippon-budokan"), reloaded.visitsOf("tokyo-dome").length, reloaded.routes()[0].name], [true, 3, "巡礼ルート"], "アプリを開き直しても記録が戻る");
  assertEqual(reloaded.deleteRoute(route.routeId), true, "ルートを消す");

  // 壊れた保存
  const broken = createMemoryStorage();
  broken.setItem(SEICHI_STORAGE_KEY, "{壊れた JSON");
  assertEqual(createSeichiStore(broken).snapshot(), { version: 1, wish: {}, visits: [], routes: [] }, "壊れた保存は空として読む（アプリが落ちない）");
  const messy = sanitizeSeichiState({
    wish: { "tokyo-dome": 5, "BAD ID": 1 },
    visits: [{ visitId: "v-1aaaa", spotId: "tokyo-dome", date: "2026-01-01", method: "gps", lat: 35.7, lng: 139.7 }, { visitId: "v-1aaaa", spotId: "tokyo-dome", date: "2026-01-02" }, { visitId: "x", spotId: "tokyo-dome", date: "2026-01-01" }, null],
    routes: [{ routeId: "r-1aaaa", name: 5, spotIds: ["tokyo-dome", 3] }],
  });
  assertEqual(messy.visits, [{ visitId: "v-1aaaa", spotId: "tokyo-dome", date: "2026-01-01", method: "gps", memo: "", createdAt: 1 }], "形の違う記録・重なり・位置の項目は捨てる");
  assertEqual([Object.keys(messy.wish), messy.routes[0].name, messy.routes[0].spotIds], [["tokyo-dome"], "巡礼ルート", ["tokyo-dome"]], "行きたい・ルートも形を確かめる");

  // 保存できない（容量がいっぱい）
  const full = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  const fullStore = createSeichiStore(full);
  assertEqual([fullStore.setWished("tokyo-dome", true), fullStore.lastSaveOk(), fullStore.isWished("tokyo-dome")], [false, false, true], "保存できないときは false を返し、画面で知らせる（その起動の間は覚えている）");

  // バックアップからの復元用：まとめる（上書きしない）
  const current = { wish: { "tokyo-dome": 10 }, visits: [{ visitId: "v-aaaa1", spotId: "tokyo-dome", date: "2026-01-01", memo: "今の端末" }], routes: [] };
  const incoming = { wish: { "tokyo-dome": 99, "nippon-budokan": 20 }, visits: [{ visitId: "v-aaaa1", spotId: "tokyo-dome", date: "2026-01-01", memo: "バックアップ" }, { visitId: "v-bbbb2", spotId: "nippon-budokan", date: "2025-01-01" }], routes: [{ routeId: "r-cccc3", name: "古いルート", spotIds: ["tokyo-dome"] }] };
  const merged = mergeSeichiStates(current, incoming);
  assertEqual([merged.added, merged.skipped], [{ wish: 1, visits: 1, routes: 1 }, { visits: 1, routes: 0 }], "まとめる：足した数・同じ記録で飛ばした数");
  assertEqual([merged.state.wish["tokyo-dome"], merged.state.visits.find((visit) => visit.visitId === "v-aaaa1").memo], [10, "今の端末"], "同じ記録は今の端末の方を残す（上書きしない）");
  assertEqual(mergeSeichiStates(current, "壊れた").state.visits.length, 1, "壊れたバックアップでは今の記録を消さない");
  assertEqual(todayInJapan(new Date("2026-12-02T15:30:00Z")), "2026-12-03", "今日は日本時間で決める");
}

function runCandidateTests() {
  console.log("--- 聖地巡礼：新しい聖地の候補 ---");
  const ok = buildSeichiCandidate({ sourceUrl: " https://x.com/test/status/1 ", placeName: " テストカフェ ", prefecture: "東京都", kind: "sns", memberIds: ["noguchi-iori", "nobody"], memo: "投稿の2枚目" }, { now: Date.UTC(2026, 11, 3), random: () => 0.25, memberIds: ["noguchi-iori"] });
  assertEqual(
    { ...ok.candidate, candidateId: ok.candidate.candidateId.startsWith("c-") },
    { candidateId: true, createdAt: "2026-12-03", sourceUrl: "https://x.com/test/status/1", placeName: "テストカフェ", prefecture: "東京都", address: null, kind: "sns", memberIds: ["noguchi-iori"], memo: "投稿の2枚目", status: "unverified" },
    "候補を作る：いつも未確認（アプリに自動で載らない）・知らないメンバーは入れない",
  );
  assertEqual(Object.keys(ok.candidate).some((key) => /lat|lng|gps|photo|image/.test(key)), false, "候補に現在地・写真は入らない");
  assertEqual(buildSeichiCandidate({ sourceUrl: "http://example.com", placeName: "" }).errors.length, 2, "URL（https）と場所の名前は必須");
  const file = buildCandidateFile([ok.candidate, { bad: true }], { now: Date.UTC(2026, 11, 3) });
  const parsed = parseCandidateFile(file);
  assertEqual([parsed.candidates.length, parsed.problems], [1, []], "書き出したファイルを読み直せる（壊れた候補は書き出さない）");
  assertEqual(JSON.parse(file).format, "equal-love-seichi-candidates", "ファイルの印");
  assertEqual(parseCandidateFile("{").problems, ["JSON として読めません"], "壊れたファイル");
  assertEqual(parseCandidateFile({ format: "x", version: 9, candidates: [{}] }).problems.length, 3, "違う形のファイルは問題として返す");
  assertEqual(candidateFileName(Date.UTC(2026, 11, 3)), "seichi-candidates-2026-12-03.json", "ファイルの名前（日付だけ）");
  const storage = createMemoryStorage();
  assertEqual([saveCandidates([ok.candidate], storage), loadCandidates(storage).length, loadCandidates(createMemoryStorage()).length], [true, 1, 0], "候補をこの端末に保存・読み込み");
}

function runPhotoHookTests() {
  console.log("--- 聖地巡礼：写真再現・巡礼アルバムのつなぎ口 ---");
  resetSeichiPhotoFeatureForTest();
  assertEqual([getSeichiPhotoFeature(), hasSeichiPhotoFeature("openCompare")], [null, false], "まだ何も登録されていない（入口は「準備中」）");
  let notified = 0;
  onSeichiPhotoFeatureChange(() => (notified += 1));
  registerSeichiPhotoFeature({ openCompare: () => "compare", unknown: () => {}, countPhotos: "not a function" });
  assertEqual([hasSeichiPhotoFeature("openCompare"), hasSeichiPhotoFeature("openAlbum"), hasSeichiPhotoFeature("countPhotos"), Object.keys(getSeichiPhotoFeature()), notified], [true, false, false, ["openCompare"], 1], "登録した関数だけを使う（知らない名前・関数でないものは無視）");
  registerSeichiPhotoFeature({});
  assertEqual(getSeichiPhotoFeature(), null, "空の登録は「無し」");
  resetSeichiPhotoFeatureForTest();
}

export async function runSeichiShareStoreTests() {
  await runShareUrlTests();
  runStoreTests();
  runCandidateTests();
  runPhotoHookTests();
}
