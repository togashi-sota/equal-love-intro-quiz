// 【v441 seichi-ui】聖地巡礼の画面の直しのテスト（本人の iPhone のスクショ1：カードが縦長・施設名が長い・♡ が大きい・作品が「…」で切れる）。
// 1. 一覧のカード：名前の後ろのかっこは小さな字（文字は1字も変えない）・作品は代表の1つ＋「ほか N件」・場面の説明とメンバーの行は詳細へ・
//    ♡ の押せる範囲は 44px・幅 320〜430px で文字と ♡ が重ならない・横にはみ出さない・前より低い
// 2. 写真が無い場所の絵：淡い色の小さな記号（大きな色の絵ではない）
// 3. 詳細の「根拠：公式・ファンの調査…／最終確認」の1行（データの欄が無くても崩れない）
// 4. js/scrollKeep.js の holdScrollPosition：利用者が自分で動かしたとき（指・ホイール・キー・慣性・画面上端のタップ・スクロールバー）に戻さない
import { cardNameParts, spotBasisText, sourceKindOf, openSeichi, renderSpotDetail } from "../js/seichiScreen.js";
import { holdScrollPosition, releaseScrollHold, isScrollJump } from "../js/scrollKeep.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { buildSeichiCandidate, buildCandidateReportText, sanitizeCandidate } from "../js/seichiCandidate.js";
import { setupSeichiScreenForTest, measureInFrame, inspectCards } from "./seichiUx4.test.js";
import { fakeWindow } from "./uxfixNavV440.test.js";
import { assertEqual } from "./test-utils.js";

function runNamePartsTests() {
  console.log("--- v441 一覧のカード：名前の後ろのかっこを小さな字に（文字は変えない） ---");
  assertEqual(cardNameParts("日比谷野外大音楽堂（日比谷野音）"), { main: "日比谷野外大音楽堂", sub: "（日比谷野音）" }, "後ろのかっこを分ける");
  assertEqual(cardNameParts("Zepp DiverCity（TOKYO）"), { main: "Zepp DiverCity", sub: "（TOKYO）" }, "英字の名前も");
  assertEqual(cardNameParts("名古屋市民会館（Niterra日本特殊陶業市民会館）フォレストホール"), { main: "名古屋市民会館（Niterra日本特殊陶業市民会館）フォレストホール", sub: "" }, "かっこが途中にあるときは分けない");
  assertEqual(cardNameParts("ZOZOマリンスタジアム"), { main: "ZOZOマリンスタジアム", sub: "" }, "かっこが無いときはそのまま");
  assertEqual(cardNameParts("（仮）"), { main: "（仮）", sub: "" }, "前が無いときは分けない");
  const changed = SEICHI_SPOTS.filter((spot) => {
    const parts = cardNameParts(spot.name);
    return parts.main + parts.sub !== spot.name;
  });
  assertEqual(changed.map((spot) => spot.spotId), [], "全部の場所で、分けた2つをつなぐと正式名称と同じ（1字も欠けない）");
}

function runBasisTests() {
  console.log("--- v441 詳細：根拠の種類と最終確認日の1行 ---");
  assertEqual(spotBasisText({ status: "confirmed", sources: [{ url: "https://example.com", label: "公式" }] }), "", "種類の欄が無い確認済みの場所は、種類を書かない（最終確認日だけ）");
  assertEqual(spotBasisText({ status: "fan-probable", sources: [{ url: "https://example.com", label: "記事" }] }), "ファンの調査（公式の確認はありません）", "ファン調査による推定は、欄が無くてもそう書く");
  assertEqual(spotBasisText({ status: "confirmed", sources: [{ kind: "facility" }, { kind: "official" }, { kind: "official" }, { kind: "unknown-kind" }] }), "公式・施設・自治体", "種類があれば、決まった順に重ならないように（知らない値は飛ばす）");
  assertEqual(spotBasisText({ status: "fan-probable", sources: [{ kind: "fan-x" }, { kind: "fan-instagram" }, { kind: "matome" }, { kind: "tourism" }] }), "施設・自治体・ファンの調査（公式の確認はありません）", "seichi-sns の種類（fan-x・fan-instagram・matome・tourism）をまとめて読む");
  assertEqual(spotBasisText({ status: "fan-probable", sources: [{ kind: "fan_blog" }, { kind: "news" }] }), "報道・雑誌・ファンの調査（公式の確認はありません）", "ファン調査の台帳の書き方（fan_blog・news）も読む");
  assertEqual([sourceKindOf({ kind: "fan_x" }), sourceKindOf({ type: "press" }), sourceKindOf({ kind: 3 }), sourceKindOf(null)], ["fan-x", "press", null, null], "種類の欄の読み方（_ を - に・文字でなければ無し）");
  assertEqual(spotBasisText({ status: "fan-probable", sources: [{ type: "media" }] }), "報道・雑誌・ファンの調査（公式の確認はありません）", "type の欄も読む");
  assertEqual(spotBasisText({ status: "confirmed" }), "", "sources が無くても崩れない");
}

function runHoldUserScrollTests() {
  console.log("--- v441 R-04：見張り（1.5秒）は利用者のスクロールを戻さない ---");
  assertEqual([isScrollJump(5000, 0, 800), isScrollJump(5000, 4100, 800), isScrollJump(5000, 4950, 800), isScrollJump(300, 0, 800), isScrollJump(60, 0, 800)], [true, true, false, true, false], "飛んだ＝1回で画面の高さ以上／一番上へ一気に 100px 以上");

  let restored = 0;
  const inputs = ["touchstart", "pointerdown", "wheel", "keydown", "mousedown"];
  for (const name of inputs) {
    const win = fakeWindow();
    win.scrollY = 5000;
    holdScrollPosition(5000, { win });
    win.fire(name);
    win.jump(0);
    assertEqual(win.scrollY, 0, `${name} のあとは、一番上へ動かしても戻さない`);
  }

  // 慣性：指を離したあとも少しずつ動き続ける（touchstart で見張りは止まっている）
  let win = fakeWindow();
  win.scrollY = 5000;
  holdScrollPosition(5000, { win });
  win.fire("touchstart");
  win.fire("touchend");
  [4900, 4700, 4400, 4100, 3900, 3800].forEach((y) => win.jump(y));
  assertEqual(win.scrollY, 3800, "指を離したあとの慣性のスクロールを戻さない");

  // 画面上端（時刻の所）のタップで一番上へ（ページには指の知らせが来ない。少しずつ動く）
  win = fakeWindow();
  win.scrollY = 3000;
  holdScrollPosition(3000, { win });
  [2600, 2000, 1300, 700, 250, 40, 0].forEach((y) => win.jump(y));
  win.frame();
  win.frame();
  assertEqual([win.scrollY, win.count("scroll")], [0, 0], "画面上端のタップ（少しずつ一番上へ）は戻さず、見張りをやめる");

  // 遠くからの画面上端のタップ：1フレームで画面の高さ以上動くが、次のフレームも動き続ける → 戻さない
  win = fakeWindow({ height: 40000 });
  win.scrollY = 20000;
  restored = 0;
  holdScrollPosition(20000, { win, onRestore: () => { restored += 1; } });
  win.jump(13000);
  win.jump(8000);
  win.frame();
  win.jump(3000);
  win.frame();
  win.jump(0);
  win.frame();
  win.frame();
  assertEqual([win.scrollY, restored, win.count("scroll")], [0, 0, 0], "大きく動き続ける（アニメーション）ときは戻さず、見張りをやめる");

  // パソコンのスクロールバーのつまみ（知らせが来ない環境でも、少しずつ動く）
  win = fakeWindow();
  win.scrollY = 3000;
  holdScrollPosition(3000, { win });
  [3040, 3110, 3200].forEach((y) => win.jump(y));
  assertEqual(win.scrollY, 3200, "スクロールバーで少しずつ下へ動かしたのを戻さない");

  // 上の画像が読めて、ブラウザが内容を保つために少し動かした（scroll anchoring）
  win = fakeWindow();
  win.scrollY = 3000;
  holdScrollPosition(3000, { win });
  win.jump(3080);
  assertEqual(win.scrollY, 3080, "ブラウザが内容を保つための小さな動きを戻さない（戻すと内容がずれて見える）");

  // R-04 のまね：触っていないのに1回で一番上へ → 戻す。そのあと利用者が触れば自由
  win = fakeWindow();
  win.scrollY = 6000;
  restored = 0;
  holdScrollPosition(6000, { win, onRestore: () => { restored += 1; } });
  win.jump(0);
  assertEqual(win.scrollY, 0, "飛んだ直後はまだ戻さない（2フレーム、続けて動くかを見る）");
  win.frame();
  win.frame();
  assertEqual([win.scrollY, restored], [6000, 1], "触っていないのに一番上へ飛んで止まったら戻す");
  win.fire("wheel");
  win.jump(5000);
  assertEqual(win.scrollY, 5000, "戻したあとに利用者が動かしたら、そのまま");

  // 画面が重く、画面上端のタップのアニメーションが1回の知らせにまとまったとき：戻ってから 0.8 秒を過ぎた一番上への飛びは戻さない
  win = fakeWindow();
  win.scrollY = 6000;
  let clock = 0;
  restored = 0;
  holdScrollPosition(6000, { win, now: () => clock, onRestore: () => { restored += 1; } });
  clock = 900;
  win.jump(0);
  win.frame();
  win.frame();
  assertEqual([win.scrollY, restored], [0, 0], "戻って 0.8 秒を過ぎてから一番上へ動いたのは、利用者（画面上端のタップ）とみて戻さない");
  win.jump(3000);
  win.frame();
  win.frame();
  assertEqual(win.scrollY, 3000, "そのあとは見張りをやめている");
  win = fakeWindow();
  win.scrollY = 6000;
  clock = 0;
  restored = 0;
  holdScrollPosition(6000, { win, now: () => clock, onRestore: () => { restored += 1; } });
  clock = 1200;
  win.jump(400);
  win.frame();
  win.frame();
  assertEqual([win.scrollY, restored], [6000, 1], "一番上でない大きな飛び（画面の高さ以上）は 1.5 秒まで戻す");
  releaseScrollHold();

  // 何度も飛ばされるときは 3回で戦うのをやめる
  win = fakeWindow();
  win.scrollY = 6000;
  holdScrollPosition(6000, { win });
  for (let i = 0; i < 5; i += 1) {
    win.jump(0);
    win.frame();
    win.frame();
  }
  assertEqual([win.scrollY, win.count("scroll")], [0, 0], "4回目からは戻さない（見張りをやめる）");
  releaseScrollHold();
}

async function runCardLayoutTests() {
  console.log("--- v441 一覧のカード：コンパクト・♡ 44px・文字と重ならない ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-show-all").click();
    const cards = [...main.querySelectorAll("#seichi-results .seichi-card")];
    assertEqual(cards.length > 10, true, "すべての聖地の一覧が出る");
    const sample = cards.slice(0, 30);
    assertEqual(sample.filter((card) => card.querySelector(".seichi-card-name").textContent !== SEICHI_SPOTS.find((spot) => spot.spotId === card.dataset.spotId)?.name).length, 0, "カードの名前の文字は正式名称と同じ");
    assertEqual(sample.filter((card) => card.querySelector(".seichi-card-scene, .seichi-card-members")).length, 0, "場面の説明・メンバーの行は一覧に出さない（詳細で）");
    const many = cards.find((card) => card.querySelector(".seichi-card-works-more"));
    assertEqual(/^ほか\d+件$/.test(many?.querySelector(".seichi-card-works-more")?.textContent ?? ""), true, "作品が2つ以上なら「ほか N件」");
    assertEqual(sample.every((card) => !/付近）/.test(card.querySelector(".seichi-card-works-title")?.textContent ?? "")), true, "作品の行に動画の時刻を書かない（詳細で）");
    assertEqual(sample.every((card) => card.querySelector(".seichi-card-works")?.title?.length > 0 || !card.querySelector(".seichi-card-works")), true, "作品の全部は title にある");
    for (const width of [320, 375, 390, 430]) {
      const reports = await measureInFrame(main.querySelector("#seichi-results"), width, (doc) => {
        const list = inspectCards(doc, ".seichi-card");
        const hearts = [...doc.querySelectorAll(".seichi-wish-toggle")].map((element) => element.getBoundingClientRect());
        return { list, hearts };
      });
      const bad = reports.list.filter((item) => item.squashed || item.overflowX || item.heartOverlaps || item.heartOutside || !item.visualShown || !item.metaShown || !item.badgeShown);
      assertEqual(bad.length, 0, `幅 ${width}px：潰れない・はみ出さない・♡ が文字・札・絵に重ならない・絵／所在地／札が見える`);
      assertEqual(reports.hearts.every((box) => box.width >= 44 && box.height >= 44), true, `幅 ${width}px：♡ の押せる範囲は 44px 以上`);
      const average = reports.list.reduce((sum, item) => sum + item.height, 0) / reports.list.length;
      assertEqual(average < 150, true, `幅 ${width}px：カードの高さの平均が 150px 未満（前は iPhone 13 で 約182px）：${Math.round(average)}px`);
    }
  } finally {
    screen.cleanup();
  }
}

async function runNoPhotoArtTests() {
  console.log("--- v441 写真が無い場所：淡い色の小さな記号 ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector("#seichi-show-all").click();
    const result = await measureInFrame(main.querySelector("#seichi-results"), 390, (doc, win) => {
      const art = doc.querySelector(".seichi-card-visual > .seichi-art");
      if (!art) return null;
      const icon = art.querySelector(".seichi-art-icon").getBoundingClientRect();
      const style = win.getComputedStyle(art);
      return { icon: Math.round(icon.width), afterDots: win.getComputedStyle(art, "::after").display, gradient: style.backgroundImage.includes("gradient") };
    });
    assertEqual(result && { small: result.icon <= 32, afterDots: result.afterDots, gradient: result.gradient }, { small: true, afterDots: "none", gradient: false }, "写真が無いカードの絵：記号は 32px まで・点の模様なし・濃いグラデーションなし");
  } finally {
    screen.cleanup();
  }
}

async function runDetailBasisLineTests() {
  console.log("--- v441 詳細：根拠の1行が出る ---");
  const screen = setupSeichiScreenForTest();
  try {
    openSeichi({ returnScreen: "start" });
    const fan = SEICHI_SPOTS.find((spot) => spot.status === "fan-probable");
    renderSpotDetail(fan.spotId);
    const line = document.getElementById("seichi-spot-basis");
    assertEqual([Boolean(line), line?.textContent.includes("ファンの調査"), line?.textContent.includes("最終確認")], [true, true, true], "推定の場所：根拠（ファンの調査）と最終確認日");
    const link = document.getElementById("seichi-spot-basis-link");
    const info = document.getElementById("seichi-spot-info");
    if (info) info.open = false;
    link?.click();
    assertEqual([Boolean(link), info?.open, Boolean(document.getElementById("seichi-spot-sources"))], [true, true, true], "［情報源を見る］で下の「根拠・確認の範囲・注意」が開き、情報源の一覧がある");
    assertEqual(link?.textContent.includes("注意") === (fan.cautions.length > 0), true, "注意書きがある場所は、ボタンに注意の件数も出す");
    const items = [...document.querySelectorAll("#seichi-spot-info .seichi-sources li")];
    assertEqual(items.length, fan.sources.length, "情報源は1件ずつ全部出る（リンク）");
  } finally {
    screen.cleanup();
  }
}

function runReportTextTests() {
  console.log("--- v441 ファン参加：報告用の文（コピーするだけ・どこへも送らない） ---");
  const { candidate } = buildSeichiCandidate({ sourceUrl: "https://example.com/post/1", placeName: "○○公園", prefecture: "東京都", kind: "mv", memberIds: ["noguchi-iori"], memo: "0:45 の場面", workTitle: "「サンプル」MV" }, { now: 0, random: () => 0.5 });
  const text = buildCandidateReportText(candidate, { memberNames: { "noguchi-iori": "野口衣織" }, kindLabels: { mv: "MV" } });
  assertEqual(
    ["場所：○○公園", "都道府県：東京都", "関連メンバー：野口衣織", "作品・企画：「サンプル」MV", "種類：MV", "記事・投稿の URL：https://example.com/post/1", "補足：0:45 の場面"].every((line) => text.includes(line)),
    true,
    "場所・メンバー・作品・URL・補足が入る",
  );
  assertEqual(/自宅・宿泊先・私的な外出先/.test(text) && /管理者が確かめてから/.test(text), true, "私的な場所を書かない・確かめてから載せる、の注意が入る");
  const plain = buildSeichiCandidate({ sourceUrl: "https://example.com/a", placeName: "△△" }, { now: 0, random: () => 0.5 }).candidate;
  assertEqual(["workTitle" in plain, buildCandidateReportText(plain).includes("関連メンバー：分からない・グループ")], [false, true], "作品が空なら欄を作らない（前の形のまま）・メンバーが無ければ「分からない・グループ」");
  assertEqual(sanitizeCandidate({ ...candidate }).workTitle, "「サンプル」MV", "保存した候補を読み直しても作品は残る");
  assertEqual(buildSeichiCandidate({ sourceUrl: "http://x", placeName: "" }).errors?.length, 2, "URL（https）と場所の名前が無ければ文を作らない");
}

export async function runSeichiUiV441Tests() {
  runReportTextTests();
  runNamePartsTests();
  runBasisTests();
  runHoldUserScrollTests();
  await runCardLayoutTests();
  await runNoPhotoArtTests();
  await runDetailBasisLineTests();
}
