// プライバシーポリシーの v465 の書き足しと、YouTube の機能を初めて使う前の同意のテスト（2026-12-25 v465 pp12・本人の依頼【3】）。
// 確かめること：
//   ・同意の部品（js/youtubeConsent.js）：端末に1回だけ記録する（今の版の印だけを同意とみなす）・保存できない端末でも続けて聞き直さない・
//     画面は共通のモーダル（背景の固定の対象）・同意の前は画像も動画も読み込まない・［同意して開く］だけが同意・
//     ［今は使わない］［×］・Esc・外側は記録しない・同時に2回呼んでも画面は1つ・押せる所は 44px 以上
//   ・入口：MV・公式動画図鑑（js/officialVideosEntry.js）と YouTube 出演図鑑（js/main.js）だけが同意を確かめる。同意しなければ開かない。
//     同意の部品は起動で読まない（import() だけ）。ホーム・index.html には足していない。クラウドのバックアップに入らない
//   ・ページ：使う前の同意の説明・Firebase に残るもの（消せると書かない）・作者に消してもらう手順（ID・コードを見せない。
//     【v466 pp13】合言葉だけで消す形をやめ、「本人にしかできない操作を個別に案内」にした。手順の2〜3番目の確かめを新しい書き方に合わせた）・
//     問い合わせ（Issue は公開される場所。書かないことの一覧）・復旧の番号を公開の場所に書かない・最終更新日
import { assertEqual } from "./test-utils.js";
import {
  YOUTUBE_CONSENT_KEY,
  YOUTUBE_CONSENT_VALUE,
  YOUTUBE_CONSENT_OVERLAY_ID,
  YOUTUBE_CONSENT_TEXTS,
  YOUTUBE_TERMS_URL,
  GOOGLE_PRIVACY_URL,
  hasYoutubeConsent,
  saveYoutubeConsent,
  ensureYoutubeConsent,
  resetYoutubeConsentForTest,
} from "../js/youtubeConsent.js";
import { initOfficialVideosEntry, openOfficialVideos } from "../js/officialVideosEntry.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return { ok: response.ok, text: await response.text() };
}

// 端末の保存の偽物（本物の localStorage を汚さない）
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}
// 保存が使えない端末（プライベートブラウズ・空きなし）の偽物
const brokenStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const overlayNow = () => document.getElementById(YOUTUBE_CONSENT_OVERLAY_ID);

function testStorageRules() {
  resetYoutubeConsentForTest();
  assertEqual([YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE], ["equalLoveIntroQuiz.youtubeConsent", "agreed-v1"], "同意の印：キーと値（日時・ID は入れない）");
  const storage = fakeStorage();
  assertEqual(hasYoutubeConsent(storage), false, "同意の印：はじめは同意していない");
  assertEqual(saveYoutubeConsent(storage), true, "同意の印：記録できた");
  assertEqual([storage.map.get(YOUTUBE_CONSENT_KEY), storage.map.size], ["agreed-v1", 1], "同意の印：保存するのはこのキー1つだけ");
  resetYoutubeConsentForTest();
  assertEqual(hasYoutubeConsent(storage), true, "同意の印：記録があれば、次に開いたときは同意済み（もう聞かない）");
  // 版が違う印・ほかの値は同意とみなさない（ページを大きく変えたら版を上げて聞き直せる）
  assertEqual(["agreed-v0", "agreed-v2", "yes", "true", ""].map((value) => hasYoutubeConsent(fakeStorage({ [YOUTUBE_CONSENT_KEY]: value }))), [false, false, false, false, false], "同意の印：今の版（agreed-v1）のほかは同意とみなさない");
  // 保存できない端末：同意したことは、このページを開いている間だけ覚える（続けて聞き直さない）
  resetYoutubeConsentForTest();
  assertEqual(hasYoutubeConsent(brokenStorage), false, "保存できない端末：読めなくても例外にしない（同意していない扱い）");
  assertEqual(saveYoutubeConsent(brokenStorage), false, "保存できない端末：書けなかったことを返す");
  assertEqual(hasYoutubeConsent(brokenStorage), true, "保存できない端末：このページを開いている間は同意した扱い（聞き直さない）");
  resetYoutubeConsentForTest();
}

async function testSheetAgree() {
  resetYoutubeConsentForTest();
  const storage = fakeStorage();
  const sounds = [];
  const trigger = document.createElement("button");
  document.body.append(trigger);
  trigger.focus();
  const answer = ensureYoutubeConsent({ storage, playClickSound: () => sounds.push("click"), playBackSound: () => sounds.push("back") });
  const overlay = overlayNow();
  try {
    assertEqual(Boolean(overlay), true, "同意の画面：まだ同意していないときは出す");
    assertEqual([overlay.parentElement === document.body, overlay.classList.contains("modal-overlay"), overlay.hidden], [true, true, false], "同意の画面：body の直下の .modal-overlay（後ろの画面を止める js/scrollLock.js の対象）");
    const card = overlay.querySelector(".modal-card");
    assertEqual([card?.getAttribute("role"), card?.getAttribute("aria-modal"), card?.getAttribute("aria-labelledby")], ["dialog", "true", `${YOUTUBE_CONSENT_OVERLAY_ID}-title`], "同意の画面：読み上げ用の dialog");
    assertEqual([card.firstElementChild?.classList.contains("modal-close-button"), card.children[1]?.tagName, card.children[1]?.textContent], [true, "H2", YOUTUBE_CONSENT_TEXTS.title], "同意の画面：先頭は［×］、すぐ後が題名（共通の形）");
    assertEqual(document.activeElement === card.firstElementChild, true, "同意の画面：初めのフォーカスは［×］（Enter で同意してしまわない）");
    assertEqual(card.querySelectorAll("img, iframe, video, picture, source, object, embed").length, 0, "同意の画面：同意の前は、YouTube の画像も動画も読み込まない");
    const text = card.textContent;
    // 【v468 c15】画面を短くした（本人の依頼）。仕組みの説明（YouTube API サービス・IP アドレス・端末から API を呼ばない・アカウントを使わない・1回だけ）は
    //   privacy.html の「1.」へまとめた（ページにあることは tests/youtubeConsentV468.test.js で確かめる）。画面には「何に同意するか」と「ほかの機能は使える」を残す
    assertEqual(["YouTube 利用規約とプライバシーポリシーに同意したことになります", "［同意して開く］を押すと", "ほかの機能はそのまま使えます", "取り消せます"].filter((word) => !text.includes(word)), [], "同意の画面：何に同意するか（YouTube 利用規約とプライバシーポリシー・押すと同意）・同意しなくてもほかの機能は使える・取り消せる");
    assertEqual(["YouTube API", "IP アドレス", "API は呼ばず"].filter((word) => text.includes(word)), [], "同意の画面（v468）：仕組みの長い説明は画面に出さない（privacy.html にある）");
    assertEqual([YOUTUBE_CONSENT_TEXTS.titleParts.join(""), card.children[1].querySelectorAll("wbr").length], [YOUTUBE_CONSENT_TEXTS.title, 1], "同意の画面：題名は「YouTubeの公式動画を／楽しむ」の所で折れる（<wbr> 1つ。字は title と同じ）");
    // 【v468 c15】並びは［×］→ 題名 → 本文 → 2つのリンク → 小さな注記 → ボタンの段（何に同意するかの1文はその頭。tests/youtubeConsentV468.test.js）。読み上げでも本文と「何に同意するか」を続けて読む
    assertEqual([...card.children].map((child) => child.className.split(" ").find((name) => name.startsWith("youtube-consent-") || name === "modal-close-button")), ["modal-close-button", "youtube-consent-title", "youtube-consent-lead", "youtube-consent-links", "youtube-consent-note", "youtube-consent-actions"], "同意の画面：並びは［×］→題名→前置き→何に同意するか→リンク→通信の説明→注記→ボタン");
    assertEqual(card.getAttribute("aria-describedby"), `${YOUTUBE_CONSENT_OVERLAY_ID}-lead ${YOUTUBE_CONSENT_OVERLAY_ID}-ask`, "同意の画面：読み上げでは、前置きと「何に同意するか」の文を読む");
    const actionsStyle = getComputedStyle(card.querySelector(".youtube-consent-actions"));
    assertEqual([actionsStyle.position, actionsStyle.bottom], ["sticky", "-20px"], "同意の画面：ボタンの段はカードの下に貼りつく（説明が長い SE でも、ボタンがいつも見える）");
    const links = [...card.querySelectorAll("a")].map((link) => [link.getAttribute("href"), link.getAttribute("target"), /noopener/.test(link.getAttribute("rel") ?? "")]);
    // 【v468 c15】リンクは2つ（YouTube 利用規約・このアプリのプライバシーポリシー）。Google プライバシーポリシーは privacy.html の「1.」にある（v468 のテスト）
    assertEqual(links, [[YOUTUBE_TERMS_URL, "_blank", true], ["privacy.html#youtube", null, false]], "同意の画面：YouTube 利用規約（新しいタブ）と、このアプリのプライバシーポリシー（同じタブ）");
    assertEqual([YOUTUBE_TERMS_URL, GOOGLE_PRIVACY_URL], ["https://www.youtube.com/t/terms", "https://www.google.com/policies/privacy"], "同意の画面：リンクの URL は privacy.html と同じ");
    const buttons = [...card.querySelectorAll("[data-youtube-consent]")];
    assertEqual(buttons.map((button) => [button.dataset.youtubeConsent, button.textContent]), [["decline", "今は使わない"], ["agree", "同意して開く"]], "同意の画面：ボタンは［今は使わない］［同意して開く］の2つ");
    // 高さは offsetHeight（並べたときの大きさ）で測る。カードは出るときに scale(0.98) から大きくなる動き（screenEnter）があり、
    // 出た直後の getBoundingClientRect は 44px の［×］を 43px と返すため（動きが終われば 44px）
    const small = [...card.querySelectorAll("a, button")].map((element) => [element.textContent, element.offsetHeight]).filter(([, height]) => height < 44);
    assertEqual(small, [], "同意の画面：押せる所（リンク・ボタン・［×］）はどれも 44px 以上");
    assertEqual(storage.map.size, 0, "同意の画面：出しただけでは何も記録しない");
    card.querySelector('[data-youtube-consent="agree"]').click();
    assertEqual(await answer, true, "同意：［同意して開く］で true");
    assertEqual([storage.map.get(YOUTUBE_CONSENT_KEY), overlayNow(), sounds], ["agreed-v1", null, ["click"]], "同意：端末に記録して、画面を閉じる（効果音は押した音）");
    // 2回目：何も出さずにすぐ true
    const again = ensureYoutubeConsent({ storage });
    assertEqual(overlayNow(), null, "2回目：同意済みなら画面を出さない");
    assertEqual(await again, true, "2回目：すぐ開く");
  } finally {
    overlayNow()?.remove();
    trigger.remove();
    resetYoutubeConsentForTest();
  }
}

async function testSheetDecline() {
  const cases = [
    ["［今は使わない］", (overlay) => overlay.querySelector('[data-youtube-consent="decline"]').click()],
    ["［×］", (overlay) => overlay.querySelector(".modal-close-button").click()],
    ["Esc", () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))],
    ["外側（暗い所）", (overlay) => overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }))],
  ];
  const results = [];
  for (const [name, act] of cases) {
    resetYoutubeConsentForTest();
    const storage = fakeStorage();
    const sounds = [];
    const trigger = document.createElement("button");
    document.body.append(trigger);
    trigger.focus();
    const answer = ensureYoutubeConsent({ storage, playClickSound: () => sounds.push("click"), playBackSound: () => sounds.push("back") });
    act(overlayNow());
    const agreed = await answer;
    results.push([name, agreed, storage.map.size, overlayNow() === null, sounds.join(","), document.activeElement === trigger]);
    trigger.remove();
  }
  assertEqual(
    results,
    cases.map(([name]) => [name, false, 0, true, "back", true]),
    "同意しない：［今は使わない］・［×］・Esc・外側は false。何も記録せず、画面を閉じ、押したボタンへフォーカスを戻す"
  );
  // 同意しなかったあとは、次に開くときにもう一度聞く
  resetYoutubeConsentForTest();
  const storage = fakeStorage();
  const first = ensureYoutubeConsent({ storage });
  overlayNow().querySelector('[data-youtube-consent="decline"]').click();
  await first;
  const second = ensureYoutubeConsent({ storage });
  assertEqual(Boolean(overlayNow()), true, "同意しない：次に開くときは、もう一度聞く");
  overlayNow().querySelector('[data-youtube-consent="decline"]').click();
  await second;
  resetYoutubeConsentForTest();
}

async function testSheetEdgeCases() {
  // 同時に2回（2つの入口がほぼ同時に押された）：画面は1つ・答えも同じ
  resetYoutubeConsentForTest();
  const storage = fakeStorage();
  const a = ensureYoutubeConsent({ storage });
  const b = ensureYoutubeConsent({ storage });
  assertEqual(document.querySelectorAll(`#${YOUTUBE_CONSENT_OVERLAY_ID}`).length, 1, "同時に2回：画面は1つだけ");
  overlayNow().querySelector('[data-youtube-consent="agree"]').click();
  assertEqual(await Promise.all([a, b]), [true, true], "同時に2回：同じ答え");
  resetYoutubeConsentForTest();
  // 画面の無い所（node など）：同意したことにしない
  assertEqual(await ensureYoutubeConsent({ doc: {}, storage: fakeStorage() }), false, "画面が無い所：同意したことにしない（false）");
  resetYoutubeConsentForTest();
}

async function testEntries() {
  // MV・公式動画図鑑：同意しなかったら開かない（画面の部品も読まない・案内も出さない）
  const log = [];
  const messages = [];
  initOfficialVideosEntry({
    target: new EventTarget(),
    alert: (text) => messages.push(text),
    ensureConsent: async () => {
      log.push("consent");
      return false;
    },
    loadModule: async () => {
      log.push("load");
      return { openOfficialVideosPanel: () => log.push("open") };
    },
  });
  assertEqual([await openOfficialVideos({ songId: "shukipi" }), log, messages], [null, ["consent"], []], "入口（MV・公式動画図鑑）：同意しなければ開かない・画面の部品も読まない・案内も出さない");
  log.length = 0;
  initOfficialVideosEntry({ target: new EventTarget(), ensureConsent: async () => (log.push("consent"), true), loadModule: async () => (log.push("load"), { openOfficialVideosPanel: () => (log.push("open"), "panel") }) });
  assertEqual([await openOfficialVideos(), log], ["panel", ["consent", "load", "open"]], "入口（MV・公式動画図鑑）：同意を確かめてから、画面を読んで開く");
  // 同意の部品を読めない（電波が無く、まだ保存されていない）：開かずに案内する
  const lost = [];
  initOfficialVideosEntry({ target: new EventTarget(), alert: (text) => lost.push(text), ensureConsent: async () => { throw new Error("offline"); }, loadModule: async () => ({ openOfficialVideosPanel: () => lost.push("open") }) });
  assertEqual([await openOfficialVideos(), lost.length, lost[0]?.includes("読み込めませんでした")], [null, 1, true], "入口（MV・公式動画図鑑）：同意の部品を読めないときは、開かずに案内する（同意を聞かないまま開かない）");
  initOfficialVideosEntry({ target: new EventTarget() }); // 後のテストに差し替えを残さない

  const entrySource = (await fetchText("js/officialVideosEntry.js")).text;
  assertEqual([entrySource.includes('await import("./youtubeConsent.js")'), /from\s+"\.\/youtubeConsent\.js"/.test(entrySource), entrySource.indexOf("await confirmYoutubeConsent()") > 0 && entrySource.indexOf("await confirmYoutubeConsent()") < entrySource.indexOf("await loadScreenModule()")], [true, false, true], "入口（MV・公式動画図鑑）：同意の部品は押したときに import() で読む（起動では読まない）。画面を読むより先に確かめる");

  // YouTube 出演図鑑（main.js）：4つの入口は今までどおり openYoutubeAppearances(...) を呼び、その中で同意を確かめてから画面を開く
  const main = (await fetchText("js/main.js")).text;
  assertEqual(main.includes('import { initYoutubeAppearancesScreen, openYoutubeAppearances as showYoutubeAppearances } from "./youtubeAppearancesScreen.js";'), true, "入口（YouTube 出演図鑑）：画面を開く関数は showYoutubeAppearances の名前で読む");
  const wrapperStart = main.indexOf("function openYoutubeAppearances(options) {");
  const wrapper = main.slice(wrapperStart, main.indexOf("\n}\n", wrapperStart));
  assertEqual(
    [wrapperStart > 0, wrapper.includes('import("./youtubeConsent.js")'), wrapper.includes("ensureYoutubeConsent("), /if \(agreed\) showYoutubeAppearances\(options\);/.test(wrapper)],
    [true, true, true, true],
    "入口（YouTube 出演図鑑）：同意の部品を押したときに読み、同意したときだけ画面を開く"
  );
  assertEqual((main.match(/showYoutubeAppearances\(/g) ?? []).length, 1, "入口（YouTube 出演図鑑）：画面を直接開くのは、同意を確かめる関数の中の1か所だけ（同意を飛ばす道が無い）");
  assertEqual(
    ['openYoutubeAppearances({ memberIds: [memberId], returnScreen: "memberDetail" })', 'openYoutubeAppearances({ memberIds: [memberId], returnScreen: "members" })', "openYoutubeAppearances({ query: target.query", 'openYoutubeAppearances({ returnScreen: "start" })'].filter((call) => !main.includes(call)),
    [],
    "入口（YouTube 出演図鑑）：メンバーのページ・メンバー一覧・検索・ホームの4か所は、同意を確かめる関数を通る"
  );

  // 起動で読まない・ホームと index.html は変えない・クラウドのバックアップに入らない
  const [indexHtml, backupSync, ytaScreen, sw] = await Promise.all(["index.html", "js/backupSync.js", "js/youtubeAppearancesScreen.js", "sw.js"].map(async (path) => (await fetchText(path)).text));
  assertEqual([main, entrySource, ytaScreen].map((source) => /from\s+"\.\/youtubeConsent\.js"/.test(source)), [false, false, false], "起動：同意の部品を静的に読むファイルが無い（main.js・入口・出演図鑑の画面）");
  // 【v467 pp14】設定・データ管理に［YouTube の機能の同意］の行（settings-youtube-consent と説明の -desc）を足した。同意の画面（シート）とホームは変えていない
  assertEqual(
    [indexHtml.includes("youtube-consent-overlay"), indexHtml.includes("youtubeConsent"), (indexHtml.match(/youtube-consent/g) ?? []).length, indexHtml.indexOf('id="settings-youtube-consent"') > indexHtml.indexOf('id="settings-screen"')],
    [false, false, 2, true],
    "ホーム：index.html に同意の画面を足していない（［スタート］の位置は変わらない）。同意の行は設定の画面だけ"
  );
  assertEqual([backupSync.includes("youtubeConsent"), backupSync.includes("qaVoiceConsent")], [false, false], "保存：同意の印はクラウドのバックアップの対象に入らない（マイクの同意と同じ）");
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  assertEqual(sw.slice(shellStart, sw.indexOf("];", shellStart)).includes('"./js/youtubeConsent.js"'), true, "SW：同意の部品も APP_SHELL_FILES にある（オフラインでも出せる）");
  assertEqual(/youtube-consent-actions[\s\S]*min-height:\s*48px/.test((await fetchText("css/style.css")).text), true, "見た目：同意の画面のボタンは高さ 48px 以上（css/style.css）");
}

async function testPolicyPage() {
  const doc = new DOMParser().parseFromString((await fetchText("privacy.html")).text, "text/html");
  const textOf = (selector) => (doc.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ");
  const all = doc.body.textContent.replace(/\s+/g, " ");

  // 使う前の同意（1. YouTube）。画面の言葉とページの言葉をそろえる
  const consentHeading = doc.getElementById("youtube-consent");
  assertEqual([consentHeading?.tagName, consentHeading?.closest("section")?.id], ["H3", "youtube"], "ページ：「使う前の同意」は 1. YouTube の段の中");
  let consentText = "";
  for (let node = consentHeading?.nextElementSibling; node && node.tagName !== "H3"; node = node.nextElementSibling) consentText += node.textContent;
  consentText = consentText.replace(/\s+/g, " ");
  assertEqual(
    ["初めて開くとき", "1回だけ", `［${YOUTUBE_CONSENT_TEXTS.agree}］`, `［${YOUTUBE_CONSENT_TEXTS.decline}］`, "同意する前は、YouTube から画像も動画も読み込みません", "Firebase・作者へは送りません", "記録のバックアップにも入りません", "同意したあとだけ", "皆さんの端末は YouTube に接続しません"].filter((word) => !consentText.includes(word)),
    [],
    // 【v467 pp14】YouTube の画像は、アプリに登録した動画 ID のものも同意のあとだけ読む（v465 の「同意を聞かずに表示します」は仕様が変わった）
    "ページ：同意の範囲（2つの図鑑・初めて開くとき・1回）・同意の前は読み込まない・端末だけに記録・YouTube の画像（登録した ID のものも）は同意のあとだけ"
  );
  assertEqual(all.includes("このアプリの YouTube の機能（MV・公式動画図鑑、YouTube 出演図鑑、動画の再生とサムネイル）を使うことで、YouTube の利用規約に同意したものとみなされます。"), true, "ページ：III.A.1 の一文は残す（YouTube 利用規約）");
  assertEqual(textOf("#summary").includes("初めて開くときに1回だけ"), true, "ページ：はじめにも、同意を聞くのは2つの図鑑を初めて開くときだけと書く");
  assertEqual(textOf("#device").includes("マイク・YouTube の機能を使うことへの同意の印"), true, "ページ：端末に保存するものに、YouTube の機能の同意の印");

  // Firebase に残るもの：消せると書かない・何が残るかを並べる
  const remain = [...doc.querySelectorAll("#delete .pp-remain-list li")].map((li) => li.textContent.replace(/\s+/g, " "));
  assertEqual(remain.length, 6, "ページ：Firebase に残るもの（アプリから消せないもの）は6つ");
  assertEqual(
    ["記録のバックアップ", "ランキングの記録", "復旧の依頼", "引き継ぎコードの記録", "ユーザーID の付けかえの記録", "対戦の部屋", "招待", "匿名のアカウント", "メールアドレス"].filter((word) => !remain.join(" ").includes(word)),
    [],
    "ページ：残るもの（バックアップ・ランキング・復旧の依頼・引き継ぎ・ID の付けかえ・部屋・招待・匿名のアカウント・メール）"
  );
  assertEqual([remain[0].includes("プレイヤーを消しても、端末のデータを消しても残ります"), remain[1].includes("公開を OFF にしても残ります")], [true, true], "ページ：プレイヤーの削除・端末の削除・公開の OFF でも残ることを書く");
  assertEqual(textOf("#delete-firebase-warning").includes("今のアプリの中からは消せません"), true, "ページ：アプリの中からは消せないと、はっきり書く");
  let inAppText = "";
  for (let node = doc.getElementById("delete-in-app")?.nextElementSibling; node && node.tagName !== "H3"; node = node.nextElementSibling) inAppText += node.textContent;
  const firebaseLines = inAppText.split("\n").filter((line) => line.includes("Firebase"));
  assertEqual(firebaseLines.length === 1 && firebaseLines[0].includes("公開プロフィールとオンラインの表示"), true, "ページ：「アプリの中で消せるもの」で Firebase から消えると書くのは、公開プロフィールとオンラインの表示だけ（バックアップ・ランキングを消せると書かない）");
  assertEqual(/(バックアップ|ランキングの記録)[^。]{0,20}(アプリで|自分で|アプリの中から)消せます/.test(all), false, "ページ：バックアップ・ランキングをアプリで消せる、とは書いていない");

  // 作者に消してもらう手順：端末を持っている本人と確かめる（ID・コード・番号を見せない）
  // 【v466 pp13】本人の依頼【4】「合言葉だけで削除を許す形にしない」：合言葉の言葉は使わず、本人にしかできない操作を個別に案内する形にした。
  //   手順の数（6）・1番目（書かないもの）・6番目（作者が消す）は今までどおり。2〜4番目は新しい書き方を確かめる（v466 のテストでも細かく見る）
  const steps = [...doc.querySelectorAll("#delete ol.pp-steps > li")].map((li) => li.textContent.replace(/\s+/g, " "));
  assertEqual(steps.length, 6, "ページ：作者に消してもらう手順は6つ");
  assertEqual([steps[0].includes("名前・ユーザーID・コード・番号は書かないでください"), steps[1].includes("個別に案内"), steps[2].includes("「しました」とだけ書きます"), steps[3].includes("Issue を作ったのと同じ GitHub のアカウント"), steps[5].includes("作者が Firebase のデータを消し")], [true, true, true, true, true], "ページ：手順（Issue には書かない → 確かめ方を個別に案内 → 操作したと書く → 同じアカウントで頼む → 作者が確かめて消す）");
  assertEqual(steps.some((step) => step.includes("合言葉")), false, "ページ：【v466】手順に「合言葉」を使わない（言葉が合うだけで消す形にしない）");
  assertEqual(textOf("#delete").includes("ユーザーID・引き継ぎコード・復旧の番号を、作者に見せる必要はありません"), true, "ページ：本人の確かめに ID・コード・番号を使わない");
  assertEqual(textOf("#delete").includes("記録はまた自動でバックアップされます"), true, "ページ：使い続けると、またバックアップされることも書く（消したつもりにさせない）");
  assertEqual(textOf("#delete").includes("確かめる方法が今は無いため、消せないことがあります"), true, "ページ：端末が手元にないときは確かめられない（できないことを正直に書く）");

  // 問い合わせ：Issue は公開される場所・書かないこと・直接の連絡・復旧
  assertEqual(doc.getElementById("pp-contact-issues-link")?.getAttribute("href"), "https://github.com/togashi-sota/equal-love-intro-quiz/issues", "問い合わせ：GitHub の Issue（v463 と同じ場所）");
  assertEqual([textOf("#contact-public-warning").includes("だれでも見られます"), textOf("#contact").includes("アカウントの名前も、だれでも見られます")], [true, true], "問い合わせ：Issue と GitHub のアカウントの名前は、だれでも見られると書く");
  const doNotWrite = [...doc.querySelectorAll("#contact-do-not-write li")].map((li) => li.textContent).join(" ");
  assertEqual(["連絡先", "ユーザーID", "短い印", "引き継ぎコード", "復旧の依頼の番号", "パスワード", "画面の写真"].filter((word) => !doNotWrite.includes(word)), [], "問い合わせ：書かないこと（連絡先・ユーザーID〈短い印も〉・引き継ぎコード・復旧の番号・パスワード・それが写った画面）");
  assertEqual([textOf("#contact").includes("引き継ぎコードは、だれにも送らないでください"), textOf("#contact").includes("連絡先は、公開していません")], [true, true], "問い合わせ：引き継ぎコードはだれにも送らない・作者の連絡先は公開していない");
  assertEqual(["contact-issues", "contact-direct", "contact-recovery"].map((id) => doc.getElementById(id)?.tagName), ["H3", "H3", "H3"], "問い合わせ：Issue・直接の連絡・復旧の3つに分ける");
  assertEqual(/冨樫|颯太|とがし|そうた|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|LINE/.test(doc.documentElement.outerHTML), false, "ページ：本人の名前・メールアドレス・個人の連絡先を書いていない");
  assertEqual([...doc.querySelectorAll(".pp-updated")].map((element) => element.textContent), ["最終更新日：2026年12月27日", "最終更新日：2026年12月27日"], "ページ：最終更新日（上と下）");

  // アプリの復旧の番号のそばにも、公開の場所に書かない一言
  const index = new DOMParser().parseFromString((await fetchText("index.html")).text, "text/html");
  const note = index.querySelector("#data-recovery-code-panel #data-recovery-code-public-note");
  assertEqual(note?.textContent, "番号は、GitHub の Issue など、だれでも見られる場所には書かないでください。", "アプリ：復旧の番号の欄に、公開の場所に書かない一言");
}

export async function runPrivacyPolicyV465Tests() {
  testStorageRules();
  if (typeof document === "undefined") return; // 画面の確かめはブラウザだけ
  await testSheetAgree();
  await testSheetDecline();
  await testSheetEdgeCases();
  await testEntries();
  await testPolicyPage();
  await tick();
}
