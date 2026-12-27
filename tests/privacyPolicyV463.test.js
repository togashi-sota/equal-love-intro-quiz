// プライバシーポリシー（privacy.html）のテスト（2026-12-24 v463 pp11・本人の依頼【1】・YouTube API サービスの開発者ポリシー III.A.1・III.A.2）。
// 確かめること：
//   ・ページがある／Service Worker の一覧（APP_SHELL_FILES）にある（オフラインでも開ける）
//   ・外部の読み込みが無い（JavaScript・Firebase・外部の字体や CDN・画像・iframe を読まない。CSP で止める）
//   ・入口のリンクがある（設定・データ管理／ガイド／遊び方・機能ガイド／MV・公式動画図鑑／YouTube 出演図鑑）
//   ・必須の項目の見出しがある（本人の依頼の項目の一覧）
//   ・中の URL が正しい（YouTube 利用規約・Google プライバシーポリシー・問い合わせ・アプリへ戻る・目次）
//   ・共通の決まりの数字（1日最大2回・27日未満・30日・端末に保存しない・順位にしない）と、III.A.1 の一文
//   ・本人の名前・メールを書いていない
import { assertEqual } from "./test-utils.js";
import { PRIVACY_POLICY_URL, PRIVACY_POLICY_YOUTUBE_URL, PRIVACY_POLICY_LINK_TEXT, buildPrivacyPolicyLink } from "../js/privacyPolicyLink.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return { ok: response.ok, status: response.status, text: await response.text() };
}

function parseHtml(text) {
  return new DOMParser().parseFromString(text, "text/html");
}

// 本人の依頼の項目 → ページの見出しの id と、見出しに入っているはずの言葉
const REQUIRED_SECTIONS = [
  ["summary", "はじめに"],
  ["youtube", "YouTube API サービスの利用"],
  ["view-counts", "再生回数の取得と保存"],
  ["video-network", "動画・サムネイルを読み込むときの通信"],
  ["collect", "集める情報"],
  ["firebase", "Firebase を使う機能"],
  ["device", "端末の中に保存する情報"],
  ["photos", "写真・動画"],
  ["qa", "質問AI"],
  ["mic-location", "マイク・カメラ・位置情報"],
  ["network", "外への通信"],
  ["delete", "データを消す方法"],
  ["contact", "問い合わせ"],
  ["updated", "最終更新日"],
];

async function testPageAndServiceWorker() {
  const page = await fetchText(PRIVACY_POLICY_URL);
  assertEqual([page.ok, page.text.startsWith("<!DOCTYPE html>")], [true, true], "ページ：privacy.html がある（HTML）");
  const css = await fetchText("css/privacy.css");
  assertEqual(css.ok, true, "ページ：css/privacy.css がある");

  const sw = (await fetchText("sw.js")).text;
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  const shellBody = sw.slice(shellStart, sw.indexOf("];", shellStart));
  const needed = ["./privacy.html", "./css/privacy.css", "./js/privacyPolicyLink.js", "./css/fonts.css", "./favicon.svg", "./index.html"];
  assertEqual(needed.filter((path) => !shellBody.includes(`"${path}"`)), [], "SW：ページと、ページが読む CSS・字体の CSS・アイコン・戻る先が APP_SHELL_FILES にある（オフラインでも開ける）");
  // 【v470】前は v46[3-9] の正規表現で、v470 で外れた。番号で比べる
  assertEqual(Number(/const CACHE_VERSION = "v(\d+)";/.exec(sw)?.[1]) >= 463, true, "SW：CACHE_VERSION は v463 以降（取りまとめ役が公開のときに上げる）");
  return { doc: parseHtml(page.text), html: page.text, cssText: css.text };
}

function testNoExternalLoads(doc, html, cssText) {
  assertEqual(doc.querySelectorAll("script").length, 0, "外部の読み込み：script が1つも無い（アプリの JS・Firebase を読まない）");
  const handlers = [...doc.querySelectorAll("*")].flatMap((element) => [...element.attributes].map((attr) => attr.name)).filter((name) => /^on/i.test(name));
  assertEqual(handlers, [], "外部の読み込み：onclick などの書き込み式の JavaScript も無い");
  const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? "";
  assertEqual(
    ["default-src 'none'", "script-src 'none'", "connect-src 'none'", "frame-src 'none'", "style-src 'self'", "font-src 'self'", "img-src 'self'"].filter((rule) => !csp.includes(rule)),
    [],
    "外部の読み込み：CSP でスクリプト・通信・iframe を止め、CSS・字体・画像は同じ場所だけ"
  );
  const loadedUrls = [...doc.querySelectorAll("link[href]")].map((link) => link.getAttribute("href"));
  assertEqual(loadedUrls, ["favicon.svg", "css/fonts.css", "css/privacy.css"], "外部の読み込み：読むのはアイコン・アプリの中の字体の CSS・ページの CSS だけ（css/style.css も読まない）");
  assertEqual(doc.querySelectorAll("img, iframe, object, embed, video, audio, source, picture, form, base").length, 0, "外部の読み込み：画像・iframe・動画・フォームが無い");
  assertEqual(/gstatic|firebase(io|database|app)?\.|googleapis|cdn|unpkg|jsdelivr/i.test(loadedUrls.join(" ")), false, "外部の読み込み：Firebase・Google Fonts・CDN を読まない");
  assertEqual([/@import/i.test(cssText), /url\(\s*["']?https?:/i.test(cssText)], [false, false], "外部の読み込み：css/privacy.css も外を読まない（@import・外の url が無い）");
  assertEqual(/<link[^>]+rel="(preconnect|dns-prefetch|preload|prefetch|modulepreload)"/i.test(html), false, "外部の読み込み：先に外へつなぐ印（preconnect など）が無い");
}

function testRequiredSections(doc) {
  const missing = REQUIRED_SECTIONS.filter(([id, word]) => {
    const element = doc.getElementById(id);
    const heading = element?.matches("h2, h3") ? element : element?.querySelector("h2, h3");
    return !heading || !heading.textContent.includes(word);
  });
  assertEqual(missing.map(([id]) => id), [], "見出し：本人の依頼の項目がすべて見出しになっている（YouTube API・取得する情報・再生回数・外部通信・Firebase・端末・写真と質問AI・マイクと位置・消し方・問い合わせ・最終更新日）");
  const tocTargets = [...doc.querySelectorAll(".pp-toc a")].map((link) => link.getAttribute("href"));
  assertEqual(tocTargets.filter((href) => !href.startsWith("#") || !doc.getElementById(href.slice(1))), [], "見出し：目次のリンクはどれもページの中の見出しへ飛べる");
  assertEqual(doc.querySelector("h1")?.textContent, "プライバシーポリシー", "見出し：ページの名前");
  assertEqual(doc.documentElement.getAttribute("lang"), "ja", "見出し：日本語のページ（lang=ja）");
  assertEqual(Boolean(doc.querySelector('meta[name="viewport"][content*="viewport-fit=cover"]')), true, "見た目：iPhone の時計・ホームバーに合わせる viewport");
}

// 上の［← アプリに戻る］は画面の上に貼りつける帯の中（途中の見出し〈#youtube〉から開いても、すぐ戻れる。
// iPhone のホーム画面のアプリにはブラウザの［戻る］が無い）。飛んだ見出しが帯に隠れないよう scroll-padding-top も見る。
function testStickyBackBar(doc, cssText) {
  assertEqual(doc.querySelector(".pp-topbar > #pp-back-top") !== null, true, "戻る：上の［アプリに戻る］は .pp-topbar の中");
  const topbarRule = /\.pp-topbar\s*\{([^}]*)\}/.exec(cssText)?.[1] ?? "";
  assertEqual([/position:\s*sticky/.test(topbarRule), /top:\s*0/.test(topbarRule)], [true, true], "戻る：帯は画面の上に貼りつく（position: sticky・top: 0）");
  assertEqual(/scroll-padding-top:/.test(/html\s*\{([^}]*)\}/.exec(cssText)?.[1] ?? ""), true, "戻る：見出しへ飛んだとき帯に隠れない（html の scroll-padding-top）");
}

function testUrls(doc) {
  const hrefOf = (selector) => doc.querySelector(selector)?.getAttribute("href") ?? null;
  assertEqual(hrefOf("#pp-youtube-terms-link"), "https://www.youtube.com/t/terms", "URL：YouTube 利用規約（III.A.1）");
  assertEqual(hrefOf("#pp-google-privacy-link"), "https://www.google.com/policies/privacy", "URL：Google プライバシーポリシー（III.A.2 の記載どおりの場所。https）");
  assertEqual(hrefOf("#pp-contact-issues-link"), "https://github.com/togashi-sota/equal-love-intro-quiz/issues", "URL：問い合わせ（公開リポジトリの Issues）");
  assertEqual([hrefOf("#pp-back-top"), hrefOf("#pp-back-bottom")], ["index.html", "index.html"], "URL：上と下の［アプリに戻る］はアプリ（index.html）へ");
  const external = [...doc.querySelectorAll('a[href^="http"]')];
  assertEqual(external.filter((link) => !link.getAttribute("href").startsWith("https://")).map((link) => link.getAttribute("href")), [], "URL：外のリンクはすべて https");
  assertEqual(
    external.filter((link) => link.getAttribute("target") !== "_blank" || !/noopener/.test(link.getAttribute("rel") ?? "")).map((link) => link.getAttribute("href")),
    [],
    "URL：外のリンクは新しいタブ（noopener）で開く"
  );
  const allowedHosts = ["www.youtube.com", "www.google.com", "firebase.google.com", "docs.github.com", "osmfoundation.org", "x.com", "github.com"];
  assertEqual(external.map((link) => new URL(link.getAttribute("href")).hostname).filter((host) => !allowedHosts.includes(host)), [], "URL：外のリンクの行き先は、決めた公式のページだけ");
}

function testContent(doc) {
  const text = doc.body.textContent.replace(/\s+/g, " ");
  const has = (word) => text.includes(word);
  assertEqual(has("このアプリの YouTube の機能（MV・公式動画図鑑、YouTube 出演図鑑、動画の再生とサムネイル）を使うことで、YouTube の利用規約に同意したものとみなされます。"), true, "中身：使うと YouTube の利用規約に同意したことになる一文（III.A.1）");
  assertEqual(["YouTube API サービス", "Google プライバシーポリシー"].every(has), true, "中身：YouTube API サービスを使っていること・Google プライバシーポリシーへの言及（III.A.2）");
  assertEqual(
    ["1日に最大2回", "取得から27日未満", "30日を超えて残さない", "30日を過ぎた数は表示しません", "皆さんの端末に保存しません", "順位を付けたり", "皆さんの端末から YouTube API を呼ぶことはありません"].filter((word) => !has(word)),
    [],
    "中身：再生回数の決まり（1日最大2回・Pages だけ・27日未満・30日・端末に保存しない・順位にしない・端末から API を呼ばない）"
  );
  assertEqual(["i.ytimg.com", "www.youtube-nocookie.com", "［再生］を押したときだけ", "IP アドレス"].every(has), true, "中身：サムネイルと埋め込みの通信（押したときだけ・IP アドレスが届く）（III.E.4.i）");
  assertEqual(["非公式のファンアプリ", "＝LOVE の運営・所属事務所・レコード会社とは関係がありません", "このアプリの作者（個人）"].every(has), true, "中身：非公式・運営と関係がない・運営者は作者（個人）");
  assertEqual(["自動でインターネット上（Firebase）にバックアップ", "匿名のアカウント", "はじめは OFF", "Realtime Database"].every(has), true, "中身：Firebase（自動のバックアップ・匿名ログイン・公開は初めは OFF）");
  assertEqual(["localStorage", "IndexedDB", "Cache Storage", "Cookie"].every(has), true, "中身：端末に保存する仕組み（Cookie についても書く）");
  assertEqual(["Firebase・作者・ほかのサーバーへは送りません", "位置情報（GPS）・機種などの撮影データを消します", "動画は形を変えずに保存します"].every(has), true, "中身：写真・動画の実際の扱い");
  assertEqual(["生成AI を使いません", "履歴は保存しません", "端末の外へ送りません"].every(has), true, "中身：質問AI（端末の中だけ・質問を送らない・履歴を残さない）");
  assertEqual(["Google・Apple など", "現在地は保存しません", "OpenStreetMap"].every(has), true, "中身：マイク（ブラウザによっては外の認識）・位置（保存しない・地図の画像で場所が伝わる）");
  assertEqual(["履歴をすべて削除", "サイトのデータ", "アプリから消せないもの", "公開を OFF にしても残ります"].every(has), true, "中身：消し方（アプリの中・端末の全部・Firebase の側で消せないもの）");
  assertEqual(["Issue に書いたことは、だれでも見られます", "引き継ぎコード"].every(has), true, "中身：問い合わせ（Issue は公開されるので個人の情報を書かない）");
  // 【v465 pp12】ページを書き足したので、最終更新日を 2026年12月25日 にした（取りまとめ役が公開日に合わせて直す。上と下で同じことは今までどおり確かめる）
  // 【v466 pp13】同意の範囲と消してもらう手順の書き方を直したので、最終更新日を 2026年12月26日 にした（上と下で同じことは今までどおり確かめる）
  // 【v467 pp14】同意の取り消し・同意の前の画像・セキュリティの相談を書き足したので、2026年12月27日 にした（取りまとめ役が公開日に合わせて直す）
  assertEqual(doc.querySelectorAll(".pp-updated").length >= 2 && [...doc.querySelectorAll(".pp-updated")].every((element) => element.textContent === "最終更新日：2026年12月27日"), true, "中身：最終更新日（上と下で同じ）");
  // 本人の名前・メールを書かない（共通の決まり）。リポジトリの URL のアカウント名は、アプリの URL（togashi-sota.github.io）で既に公開されている
  assertEqual(/冨樫|颯太|とがし|そうた|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(doc.documentElement.outerHTML), false, "中身：本人の名前・メールアドレスを書いていない");
  assertEqual(/LINE/.test(text), false, "中身：個人の連絡先（LINE など）を書いていない");
}

async function testEntries() {
  const index = parseHtml((await fetchText("index.html")).text);
  const entries = [
    ["settings-screen", "settings-privacy-link"],
    ["guide-hub-screen", "guide-hub-privacy-link"],
    ["guide-screen", "guide-privacy-link"],
  ];
  assertEqual(
    entries.map(([screenId, linkId]) => {
      const link = index.querySelector(`#${screenId} #${linkId}`);
      return [linkId, link?.tagName ?? null, link?.getAttribute("href") ?? null, link?.getAttribute("target") ?? null, link?.querySelector(".hub-row-label")?.textContent ?? null];
    }),
    entries.map(([, linkId]) => [linkId, "A", "privacy.html", null, "プライバシーポリシー"]),
    "入口：設定・データ管理／ガイド／遊び方・機能ガイドに［プライバシーポリシー］（同じタブで開き、ページから戻る）"
  );
  assertEqual(Boolean(index.querySelector("#start-screen [data-privacy-policy-link]")), false, "入口：ホームには足していない（［スタート］の位置は変えない）");
  assertEqual(index.querySelectorAll('[data-privacy-policy-link="true"]').length, 3, "入口：index.html の入口は3つだけ（新しいポップアップは作らない）");

  // 小さな部品（YouTube の2つの画面が使う）
  assertEqual([PRIVACY_POLICY_URL, PRIVACY_POLICY_YOUTUBE_URL, PRIVACY_POLICY_LINK_TEXT], ["privacy.html", "privacy.html#youtube", "このアプリのプライバシーポリシー"], "部品：ページの場所・YouTube の段落・文言");
  const link = buildPrivacyPolicyLink({ className: "x-link", href: PRIVACY_POLICY_YOUTUBE_URL });
  assertEqual([link.tagName, link.className, link.getAttribute("href"), link.textContent, link.getAttribute("target"), link.dataset.privacyPolicyLink], ["A", "x-link", "privacy.html#youtube", "このアプリのプライバシーポリシー", null, "true"], "部品：<a> を作る（同じタブ）");

  // MV・公式動画図鑑：注記のいちばん下に一文と入口（画面を実際に開いて確かめる。外の画像・動画には繋がない）
  const screen = await import("../js/officialVideosScreen.js");
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "about:blank", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg` });
  try {
    await screen.waitOfficialVideosPanelShown();
    const foot = overlay.querySelector(".ovd-foot");
    const policyLink = foot?.querySelector(".ovd-foot-policy-link");
    assertEqual([policyLink?.getAttribute("href"), policyLink?.textContent, policyLink?.getAttribute("target")], ["privacy.html#youtube", "このアプリのプライバシーポリシー", null], "入口：MV・公式動画図鑑の注記にこのアプリのプライバシーポリシー");
    assertEqual(foot?.querySelector(".ovd-foot-policy")?.textContent.includes("YouTube の利用規約に同意したものとみなされます"), true, "入口：MV・公式動画図鑑にも III.A.1 の一文");
    assertEqual([...foot.querySelectorAll("a")].slice(0, 2).map((a) => a.getAttribute("href")), ["https://www.youtube.com/t/terms", "https://policies.google.com/privacy"], "入口：MV・公式動画図鑑の YouTube 利用規約・Google プライバシーポリシーのリンクは前のまま");
    const box = policyLink.getBoundingClientRect();
    assertEqual(box.height >= 44, true, `入口：MV・公式動画図鑑の入口は押せる高さ 44px 以上（${Math.round(box.height)}px）`);
  } finally {
    screen.closeOfficialVideosPanel();
  }
  // YouTube 出演図鑑：画面の DOM の確かめは tests/youtubeAppearances.test.js（規約のリンクの3つ目）。ここではつなぎ方を確かめる
  const ytaSource = (await fetchText("js/youtubeAppearancesScreen.js")).text;
  assertEqual(ytaSource.includes('buildPrivacyPolicyLink({ className: "yta-text-link yta-privacy-link", href: PRIVACY_POLICY_YOUTUBE_URL })'), true, "入口：YouTube 出演図鑑の「YouTube のデータについて」の規約のリンクの並びにも入口");
  const ytaCss = (await fetchText("css/youtubeAppearances.css")).text;
  assertEqual(/\.yta-privacy-link\s*\{\s*min-height:\s*44px;/.test(ytaCss), true, "入口：YouTube 出演図鑑の入口は押せる高さ 44px");
}

export async function runPrivacyPolicyV463Tests() {
  const { doc, html, cssText } = await testPageAndServiceWorker();
  testNoExternalLoads(doc, html, cssText);
  testRequiredSections(doc);
  testUrls(doc);
  testStickyBackBar(doc, cssText);
  testContent(doc);
  await testEntries();
}
