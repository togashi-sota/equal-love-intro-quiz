// 【2026-12-06 v440】第三者 UX レビューの直し（聖地・移動・見た目）のテスト（C:\EqualLove-ai-lab\v440\review\ISSUES.md）
// ・R-04：詳細から戻った直後の短い間、利用者が触っていないのに位置が変わったら戻した位置へ合わせ直す（原因は未確定。NOTES）
// ・R-05：MV 図鑑の一覧から曲のシーンを開いて［戻る］→ 1回で一覧へ（開いていない作品のページへ行かない）
// ・R-07：MV の絞り込み（撮影地の状態の4つ）が狭い幅でも全部見える（横スクロールの箱で字の途中で切れない）
// ・R-08：施設名は語のまとまりで折る（「マツダスタ／ジアム」にしない）・時刻の札の前で折れる
// ・R-15：Instagram・X で絞ると、その SNS の投稿のリンクがある場所だけ。リンクの無い投稿は詳細に理由を1行
// ・R-16：［もっと見る］の文の形をそろえる（「もっと見る（あと N単位）」）
// ・R-18：私的な場所（家族・宿泊・日常の行きつけ・私的な旅行・出身地での外出）を外した
import { openSeichi, openSpot, phraseParts, resetMvBookForTest } from "../js/seichiScreen.js";
import { moreLabel } from "../js/moreLabel.js";
import { holdScrollPosition, releaseScrollHold } from "../js/scrollKeep.js";
export { fakeWindow };
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { postsOfAppearance } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, snsPlatformCounts } from "../js/seichiModel.js";
import { setupSeichiScreenForTest, measureInFrame } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });

// MV 図鑑を開き、ほかのテストが残した絞り込みを外す
function openMvBook(main) {
  resetMvBookForTest();
  openSeichi({ returnScreen: "start" });
  main.querySelector("#seichi-mv-hero").click();
  main.querySelector("#seichi-mv-clear")?.click();
}

// 小さなにせものの window（スクロールの位置・知らせ・タイマー）
function fakeWindow({ height = 10000 } = {}) {
  const listeners = new Map();
  const timers = [];
  const win = {
    scrollY: 0,
    innerHeight: 800,
    document: { scrollingElement: { scrollHeight: height } },
    restores: 0,
    addEventListener: (name, fn) => listeners.set(`${name}`, [...(listeners.get(name) ?? []), fn]),
    removeEventListener: (name, fn) => listeners.set(name, (listeners.get(name) ?? []).filter((item) => item !== fn)),
    setTimeout: (fn) => timers.push(fn) - 1,
    clearTimeout: (id) => { timers[id] = null; },
    scrollTo: (x, y) => { win.scrollY = Math.max(0, Math.min(y, win.document.scrollingElement.scrollHeight - win.innerHeight)); },
    fire: (name) => (listeners.get(name) ?? []).slice().forEach((fn) => fn()),
    jump: (y) => { win.scrollY = y; win.fire("scroll"); },
    timeUp: () => timers.forEach((fn) => fn && fn()),
    // 【v441】見張りは飛んだあと2フレーム待ってから戻す（frame() で1フレーム進める）
    frames: [],
    requestAnimationFrame: (fn) => win.frames.push(fn),
    frame: () => win.frames.splice(0).forEach((fn) => fn()),
    count: (name) => (listeners.get(name) ?? []).length,
  };
  return win;
}

function runScrollHoldTests() {
  console.log("--- v440 R-04：詳細から戻った直後の位置の見張り ---");
  let win = fakeWindow();
  win.scrollY = 6783;
  holdScrollPosition(6783, { win });
  win.jump(0);
  win.frame();
  win.frame();
  assertEqual(win.scrollY, 6783, "触っていないのに一番上へ飛んだら、戻した位置へ合わせ直す");
  // 【v441】小さなずれ（少しずつの動き）は、利用者・ブラウザの動きかもしれないので戻さず、見張りもやめる（scrollKeepV441 のテスト）
  win.jump(6790);
  assertEqual([win.scrollY, win.count("scroll")], [6790, 0], "少しずつの動きは戻さない（見張りをやめる）");
  win.timeUp();
  win.jump(100);
  assertEqual([win.scrollY, win.count("scroll")], [100, 0], "時間が過ぎたら見張らない（知らせの受け取りも外す）");

  win = fakeWindow();
  win.scrollY = 5000;
  holdScrollPosition(5000, { win });
  win.fire("touchstart");
  win.jump(3000);
  assertEqual(win.scrollY, 3000, "利用者が触ったら（指で動かした）、そのまま");

  win = fakeWindow();
  win.scrollY = 5000;
  let view = "works";
  holdScrollPosition(5000, { win, shouldHold: () => view === "works" });
  view = "mvWork";
  win.jump(0);
  assertEqual(win.scrollY, 0, "見え方が変わった（別の一覧へ移った）ら、上から出すのを戻さない");

  win = fakeWindow({ height: 2000 });
  win.scrollY = 1200;
  holdScrollPosition(1200, { win });
  win.document.scrollingElement.scrollHeight = 900;
  win.jump(100);
  assertEqual(win.scrollY, 100, "中身が本当に短くなったときは合わせない（下の端に張り付かせない）");

  win = fakeWindow();
  win.scrollY = 4000;
  holdScrollPosition(4000, { win });
  releaseScrollHold();
  win.jump(0);
  assertEqual(win.scrollY, 0, "わざと上へ移す（scrollToTopNow → releaseScrollHold）ときは戻さない");
  assertEqual(holdScrollPosition(0, { win: fakeWindow() }) instanceof Function, true, "位置 0（一番上）へ戻ったときは見張らない");
}

async function runSpotBackHoldTests() {
  console.log("--- v440 R-04：撮影地の詳細 →［戻る］で見張りが付く ---");
  const screen = setupSeichiScreenForTest();
  const { main, spotBack } = screen;
  try {
    openMvBook(main);
    const link = main.querySelector("#seichi-mv-list .seichi-mv-loc");
    link.click();
    assertEqual(document.body.dataset.screen, "seichiSpot", "撮影地を押すと詳細へ");
    spotBack.click();
    assertEqual([document.body.dataset.screen, Boolean(main.querySelector("#seichi-mv-list"))], ["seichi", true], "［戻る］で MV 図鑑の一覧へ");
  } finally {
    releaseScrollHold();
    screen.cleanup();
  }
}

async function runSongBackTests() {
  console.log("--- v440 R-05：一覧から開いた曲のシーン →［戻る］1回で一覧へ ---");
  const screen = setupSeichiScreenForTest();
  const { main, back } = screen;
  try {
    openMvBook(main);
    const song = main.querySelector("#seichi-mv-list .seichi-mv-song-open");
    assertEqual(Boolean(song), true, "MV 図鑑の一覧に曲の行がある");
    song.click();
    assertEqual(Boolean(main.querySelector("#seichi-mv-song-title")), true, "曲のシーン一覧が開く");
    back.click();
    assertEqual([Boolean(main.querySelector("#seichi-mv-list")), Boolean(main.querySelector("#seichi-mv-song-title"))], [true, false], "［戻る］1回で MV 図鑑の一覧へ（作品のページを通らない）");

    // 作品のページから開いた曲は、今までどおり作品のページへ戻る
    main.querySelector("#seichi-mv-list .seichi-mv-work-head").click();
    const row = main.querySelector(".seichi-mv-song-row");
    assertEqual(Boolean(row), true, "作品のページに曲の行がある");
    const workTitle = main.querySelector(".seichi-view-title")?.textContent;
    row.click();
    back.click();
    assertEqual([Boolean(main.querySelector(".seichi-mv-song-row")), main.querySelector(".seichi-view-title")?.textContent], [true, workTitle], "作品のページから開いた曲は［戻る］で作品のページへ");
    back.click();
    assertEqual(Boolean(main.querySelector("#seichi-mv-list")), true, "作品のページ →［戻る］で一覧へ");

    // 一覧 → 曲 → 画面の中の「〈【作品】…へ」→［戻る］で一覧へ（親へ行く道は残す）
    main.querySelector("#seichi-mv-list .seichi-mv-song-open").click();
    const up = [...main.querySelectorAll(".seichi-up-link")].find((button) => /【.+】.+へ$/.test(button.textContent.trim()));
    assertEqual(Boolean(up), true, "曲のシーンに、親の作品へ行く「〈【作品】…へ」がある");
    up.click();
    assertEqual(Boolean(main.querySelector(".seichi-mv-song-row")), true, "「〈【作品】…へ」で作品のページへ");
    back.click();
    assertEqual(Boolean(main.querySelector("#seichi-mv-list")), true, "その作品のページから［戻る］で一覧へ");
  } finally {
    screen.cleanup();
  }
}

async function runMvFilterTests() {
  console.log("--- v440 R-07：MV の絞り込みが狭い幅でも全部見える ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openMvBook(main);
    const chips = [...main.querySelectorAll("#seichi-mv-status .seichi-chip")];
    assertEqual(chips.map((chip) => chip.textContent), ["すべて", "撮影地あり", "推定あり", "撮影地まだ"], "撮影地の状態の4つ");
    for (const width of [320, 375, 390, 412, 430]) {
      const report = await measureInFrame(main, width, (doc) => {
        const row = doc.querySelector("#seichi-mv-status");
        const box = row.getBoundingClientRect();
        const style = doc.defaultView.getComputedStyle(row);
        const cut = [...row.querySelectorAll(".seichi-chip")].filter((chip) => {
          const rect = chip.getBoundingClientRect();
          return rect.left < box.left - 1 || rect.right > box.right + 1 || chip.scrollWidth > chip.clientWidth + 1;
        }).map((chip) => chip.textContent);
        const select = doc.querySelector("#seichi-mv-type").getBoundingClientRect();
        return { cut, scrolls: row.scrollWidth > row.clientWidth + 1, overflowX: style.overflowX, selectInside: select.right <= doc.documentElement.clientWidth + 1 && select.width > 60 };
      });
      assertEqual([report.cut, report.scrolls, report.selectInside], [[], false, true], `幅 ${width}px：4つのチップが切れずに全部見える（横スクロールしない）・種類の選ぶ欄も画面の中`);
    }
  } finally {
    screen.cleanup();
  }
}

async function runPlaceNameTests() {
  console.log("--- v440 R-08：施設名を語のまとまりで折る ---");
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const parts = phraseParts("MAZDA Zoom-Zoom スタジアム広島（マツダスタジアム）");
    assertEqual([parts.some((part) => part.includes("マツダスタ") && !part.includes("マツダスタジアム")), parts.some((part) => /^（/.test(part))], [false, true], "「マツダスタ／ジアム」で折らない・開きかっこの前では折れる");
    assertEqual(phraseParts("アリスガーデン（広島市）").includes("（広島市）"), true, "「広島／市」で折らない（1字のまとまりは前に付ける）");
    assertEqual(phraseParts("未来心の丘（耕三寺博物館）").some((part) => part.endsWith("博") || part.startsWith("物館")), false, "「耕三寺博／物館」で折らない");
    assertEqual(phraseParts("books&café BOUSINGO").join("|"), "books&café |BOUSINGO", "英字の語の中には印を入れない（空白の所でだけ区切る）");
    assertEqual([phraseParts("MAZDA Zoom-Zoom スタジアム広島（マツダスタジアム）").includes("（マツダスタジアム）"), phraseParts("未来心の丘（耕三寺博物館）").includes("（耕三寺博物館）")], [true, true], "短いかっこの中は、かっこごと1つのまとまり（「（マツダ／スタジアム）」にしない）");
  } else {
    console.log("（この環境には Intl.Segmenter が無いので、今までどおりの折り方。部品のテストは飛ばす）");
  }
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openMvBook(main);
    for (let i = 0; i < 30 && main.querySelector(".seichi-mv-more"); i += 1) main.querySelector(".seichi-mv-more").click();
    const mazda = [...main.querySelectorAll(".seichi-mv-loc")].find((link) => link.dataset.spotId === "mazda-stadium");
    assertEqual(Boolean(mazda), true, "MV 図鑑にマツダスタジアムの撮影地のリンクがある");
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const name = mazda.querySelector(".seichi-mv-loc-name");
      assertEqual([name.classList.contains("is-phrased"), name.querySelectorAll("wbr").length > 0, name.textContent], [true, true, "MAZDA Zoom-Zoom スタジアム広島（マツダスタジアム）"], "名前に折ってよい印（文字はそのまま）");
      // keep-all は使わない（WebKit で同じ字が2行に描かれた）。まとまりは折らない箱
    }
    for (const width of [320, 375, 390]) {
      const report = await measureInFrame(main, width, (doc) => {
        const link = doc.querySelector('.seichi-mv-loc[data-spot-id="mazda-stadium"]');
        const range = doc.createRange();
        range.selectNodeContents(link.querySelector(".seichi-mv-loc-name"));
        const lines = [];
        // 1字ずつ行の上の位置を見て、行ごとの文字にする
        const text = link.querySelector(".seichi-mv-loc-name");
        const walker = doc.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (let i = 0; i < node.length; i += 1) {
            const r = doc.createRange();
            r.setStart(node, i);
            r.setEnd(node, i + 1);
            const rect = r.getClientRects()[0];
            if (!rect) continue;
            const top = Math.round(rect.top);
            const line = lines.find((item) => Math.abs(item.top - top) < 4);
            if (line) line.text += node.data[i];
            else lines.push({ top, text: node.data[i] });
          }
        }
        // keep-all は使わない（WebKit で同じ字が2行に描かれた）。まとまりは折らない箱（画面の CSS を読んだ枠の中で見る）
        const box = text.querySelector(".seichi-nobreak");
        const style = [doc.defaultView.getComputedStyle(text).wordBreak, box ? doc.defaultView.getComputedStyle(box).whiteSpace : null];
        return { lines: lines.map((line) => line.text), style };
      });
      if (typeof Intl !== "undefined" && Intl.Segmenter) assertEqual(report.style, ["normal", "nowrap"], `幅 ${width}px：まとまりは white-space: nowrap の箱（word-break: keep-all は使わない）`);
      const broken = report.lines.some((line, index) => index > 0 && /^(ジアム|アム|ム）)/.test(line));
      assertEqual(broken, false, `幅 ${width}px：マツダスタジアムが語の途中で折れない（${report.lines.join("／")}）`);
    }
  } finally {
    screen.cleanup();
  }
}

async function runSnsLinkTests() {
  console.log("--- v440 R-15：Instagram・X の絞り込みは投稿のリンクがある場所だけ ---");
  for (const platform of ["instagram", "x"]) {
    const list = filterSeichiEntries(INDEX, { section: "sns", snsPlatform: platform });
    const noLink = list.filter((entry) => !entry.appearances.some((item) => postsOfAppearance(item).some((post) => post.platform === platform && post.url))).map((entry) => entry.id);
    assertEqual([list.length > 0, noLink], [true, []], `${platform}：絞った場所は全部、その SNS の投稿のリンクがある（${list.length}か所）`);
  }
  const counts = snsPlatformCounts(INDEX, {});
  const withoutUrl = INDEX.entries.filter((entry) => entry.appearances.some((item) => postsOfAppearance(item).some((post) => !post.url)));
  // 【v441 seichi-sns】リンクの無い投稿だった私的な外出の近況投稿（ディズニーなど）を外したので、今は「本人SNS・訪問地」の場所にリンクの無い投稿は無い
  //   （リンクの無い投稿はマクセル アクアパーク品川〈番組〉だけ）。SNS・雑誌の登場がある「リンクの無い投稿の場所」は、どれも［すべての SNS］に残ることを確かめる
  const snsAll = filterSeichiEntries(INDEX, { section: "sns" });
  assertEqual(withoutUrl.length > 0 && withoutUrl.filter((entry) => entry.appearances.some((item) => ["sns", "magazine"].includes(item.kind))).every((entry) => snsAll.includes(entry)), true, `リンクの無い投稿の場所は［すべての SNS］（${counts.all}）に残る`);
  const screen = setupSeichiScreenForTest();
  const { spotBox } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    // v441：ディズニーの私的な外出の投稿を外したので、URL の無い Instagram の投稿がある場所はマクセル アクアパーク品川（公式の Instagram の告知）で確かめる
    openSpot("maxell-aqua-park-shinagawa");
    const note = spotBox.querySelector(".seichi-post-missing");
    assertEqual([Boolean(note), note?.textContent.includes("Instagram") && note?.textContent.includes("確認できませんでした") && !note?.textContent.includes("ありません")], [true, true], "投稿の URL が無い場所の詳細に「Instagram の投稿の URL は確認できませんでした」と理由（v443：「ありません」と断定しない）");
    // v441：昭和記念公園の Instagram の近況投稿を外したので、リンクのある Instagram の投稿はヒューストンの場所で確かめる
    openSpot("houston-city");
    assertEqual([Boolean(spotBox.querySelector('.seichi-post-link[data-post-platform="instagram"]')), spotBox.querySelector(".seichi-post-missing")], [true, null], "リンクがある場所には、その1行を出さない");
  } finally {
    screen.cleanup();
  }
}

async function runMoreLabelTests() {
  console.log("--- v440 R-16：［もっと見る］の文の形をそろえる ---");
  assertEqual([moreLabel(8), moreLabel(19, "作品"), moreLabel(290, "か所"), moreLabel(12, "本"), moreLabel(77, "件", { prefix: "2026年・" })], ["もっと見る（あと 8件）", "もっと見る（あと 19作品）", "もっと見る（あと 290か所）", "もっと見る（あと 12本）", "もっと見る（2026年・あと 77件）"], "形は「もっと見る（あと N単位）」");
  // 画面のファイルに古い書き方が残っていない（「残りN件」「あと8件」の空白なし・「2026年のあとN件を見る」）
  const files = ["anniversaryScreen", "commercialsSection", "memberStageVoiceSection", "officialNewsScreen", "searchResultUi", "seichiPersonalSection", "seichiScreen", "tvAppearancesScreen", "youtubeAppearancesScreen", "goodsScreen", "tvVarietyScreen"];
  const old = [];
  for (const name of files) {
    const text = await (await fetch(`js/${name}.js`)).text();
    if (/もっと見る（(残り|あと\$\{)|年のあと\$\{[^}]+\}件を見る/.test(text)) old.push(name);
  }
  assertEqual(old, [], "画面のファイルに古い［もっと見る］の書き方が無い（moreLabel を使う）");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openMvBook(main);
    assertEqual(/^もっと見る（あと \d+作品）$/.test(main.querySelector("#seichi-mv-more")?.textContent ?? ""), true, "MV 図鑑：もっと見る（あと N作品）");
  } finally {
    screen.cleanup();
  }
}

function runPrivatePlaceTests() {
  console.log("--- v440 R-18：私的な場所を外した ---");
  const removed = ["pgm-golf-academy-ginza", "kinunoyu", "spa-resort-hawaiians", "sumiyoshi-jinja-hakata", "dazaifu-tenmangu", "hakozakigu", "canal-city-hakata", "sera-kogen-farm", "bihoku-kyuryo-park", "hiroshima-gokoku-jinja", "meiji-jingu-stadium", "takarazuka-grand-theater", "toba-aquarium"];
  const left = removed.filter((id) => SEICHI_SPOTS.some((spot) => spot.spotId === id) || SEICHI_APPEARANCES.some((item) => item.spotId === id) || SEICHI_SEARCH_SPOTS.some((row) => row[0] === id) || SEICHI_SPOT_PHOTOS.some((photo) => photo.spotId === id));
  assertEqual(left, [], "外した場所が、データ・軽い索引・場所の写真に残っていない");
  const removedAppearances = ["miyajima-itsukushima--yamamoto-x-2023", "mazda-stadium--yamamoto-suumo-2019", "hiroshima-hondori--yamamoto-suumo-2019", "universal-studios-japan--saito-insta-2026", "universal-studios-japan--morohashi-x-2025", "tokyo-disney-resort--takiwaki-insta-2026"];
  assertEqual(removedAppearances.filter((id) => SEICHI_APPEARANCES.some((item) => item.appearanceId === id)), [], "外した登場（家族旅行・通った球場・学生時代の商店街・私的な旅行・本人が場所を書いていない投稿）が無い");
  // 場所そのものは、ほかの公式の登場があるので残る
  // v441：ディズニー（tokyo-disney-resort）は残りの登場も私的な外出の近況投稿だったので場所ごと外した（tests/seichiSnsV441.test.js）
  assertEqual(["miyajima-itsukushima", "mazda-stadium", "hiroshima-hondori", "universal-studios-japan"].every((id) => SEICHI_SPOTS.some((spot) => spot.spotId === id)), true, "ほかの登場がある場所（宮島・マツダスタジアム・本通・USJ）は残る");
  const privateWords = /家族|帰省|実家|地元の|行きつけ|通っている|泊ま|宿泊|ひとり旅|一人旅/;
  const hits = SEICHI_APPEARANCES.filter((item) => (item.kind === "sns" || item.kind === "magazine") && privateWords.test(`${item.title ?? ""} ${item.scene ?? ""}`)).map((item) => item.appearanceId);
  assertEqual(hits, [], "SNS・取材の登場の説明に、家族・帰省・行きつけ・宿泊などの言葉が無い");
}

export async function runUxfixNavV440Tests() {
  runScrollHoldTests();
  await runSpotBackHoldTests();
  await runSongBackTests();
  await runMvFilterTests();
  await runMoreLabelTests(); // ［もっと見る］を押し切る R-08 のテストより先に（MV 図鑑の出している数は画面をまたいで残る）
  await runPlaceNameTests();
  await runSnsLinkTests();
  runPrivatePlaceTests();
}
