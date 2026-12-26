// YouTube の機能の同意の v467 の直しのテスト（2026-12-27 v467 pp14・本人の依頼【4】）。
// 確かめること：
//   ・同意の状態（今の版／前の版＝聞き直す／無し）・取り消し（印を消す・受け手に知らせる・もう一度同意できる）
//   ・同意の前は YouTube の画像の URL を作らない（楽曲一覧・＝LOVEについての MV の画像・聖地の動画の絵）
//   ・「YouTube の機能を使う」の案内：同意済みなら出さない・押して同意したら消えて知らせる・断ったら残る
//   ・アプリのお知らせ：同意の前の一言の下に［YouTube の機能を使う］（一言の文は v466 のまま）
//   ・取り消しの後片付け：画面の YouTube の画像・埋め込み・図鑑の画面を外す／YouTube のデータの箱を消す／読み込んだデータを捨てる
//     （取り消しの前に始めた読み込みの結果も捨てる）
//   ・設定のシート：同意している→［同意を取り消す］→ 結果と［読み込み直す］／していない→［同意の画面を開く］
//   ・前の版の印だけがある人の同意の画面に「変わったので、もう一度」の一言
//   ・SW の一覧・設定の行・起動で読む部品に新しい書き方を入れない
// 画像は、読み込みの起きない別の document（createHTMLDocument）の中だけで作る（YouTube へ通信しない）。
// 端末の本物の同意の印には触れない（偽の storage を使う）。メモリーの同意は毎回初めに戻す。
import { assertEqual } from "./test-utils.js";
import {
  YOUTUBE_CONSENT_KEY,
  YOUTUBE_CONSENT_VALUE,
  YOUTUBE_CONSENT_VERSION,
  hasYoutubeConsent,
  canLoadYoutubeMedia,
  youtubeConsentStatus,
  saveYoutubeConsent,
  revokeYoutubeConsent,
  onYoutubeConsentGranted,
  onYoutubeConsentRevoked,
  resetYoutubeConsentMemoryForTest,
} from "../js/youtubeConsentState.js";
import * as consentSheet from "../js/youtubeConsent.js";
import { buildYoutubeConsentHint, YOUTUBE_CONSENT_HINT_BUTTON_LABEL } from "../js/youtubeConsentHint.js";
import { buildMvThumbnailElement } from "../js/youtubeThumbnail.js";
import { videoThumbElement } from "../js/seichiArt.js";
import { buildAutoUpdatesSection, AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE } from "../js/appUpdatesPanel.js";
import {
  purgeYoutubeMediaFromDocument,
  deleteYoutubeDataCaches,
  revokeYoutubeConsentAndClean,
  openYoutubeConsentSettings,
  YOUTUBE_CONSENT_SETTINGS_ID,
  YOUTUBE_CONSENT_SETTINGS_TEXTS,
  YOUTUBE_DATA_CACHE_NAMES,
} from "../js/youtubeConsentRevoke.js";
import {
  YOUTUBE_DATA_STATE,
  getYoutubeAppearanceSnapshot,
  loadYoutubeAppearanceData,
  setYoutubeAppearanceSnapshotForTest,
} from "../js/youtubeAppearanceData.js";

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
}

// 画像を読み込まない document（src を入れても通信が起きない）
function quietDocument() {
  return document.implementation.createHTMLDocument("pp14");
}

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return { ok: response.ok, text: await response.text() };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function runYoutubeConsentV467Tests() {
  console.log("--- YouTube の機能の同意（v467 pp14：取り消し・版・同意の前の画像・案内） ---");
  resetYoutubeConsentMemoryForTest();

  // ---- 1. 状態と版 ----
  assertEqual(
    [YOUTUBE_CONSENT_VERSION, YOUTUBE_CONSENT_VALUE],
    [1, "agreed-v1"],
    "v467 同意の版：今は 1（agreed-v1）のまま（同意済みの人に聞き直さない）"
  );
  assertEqual(
    [
      youtubeConsentStatus(fakeStorage()),
      youtubeConsentStatus(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v1" })),
      youtubeConsentStatus(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" })),
      youtubeConsentStatus(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "yes" })),
      youtubeConsentStatus(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v9" })),
      youtubeConsentStatus(null),
    ],
    ["none", "agreed", "outdated", "none", "none", "none"],
    "v467 同意の状態：無し／今の版／前の版（聞き直す）／形の違う値・先の版・保存なしは「無し」"
  );
  assertEqual(
    [hasYoutubeConsent(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" })), canLoadYoutubeMedia(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" })), canLoadYoutubeMedia(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v1" }))],
    [false, false, true],
    "v467 前の版の印では YouTube の情報も画像も出さない（版を上げたら聞き直す仕組み）・今の版なら画像を読める"
  );
  const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
  assertEqual([youtubeConsentStatus(throwing), canLoadYoutubeMedia(throwing)], ["none", false], "v467 保存を読めない端末：同意の無い扱い（画像を読まない）");

  // ---- 2. 取り消し ----
  {
    resetYoutubeConsentMemoryForTest();
    const storage = fakeStorage();
    const log = [];
    const offGrant = onYoutubeConsentGranted(() => log.push("granted"));
    const offRevoke = onYoutubeConsentRevoked(() => log.push("revoked"));
    const noOp = revokeYoutubeConsent(storage); // 同意していないときの取り消し：知らせない
    saveYoutubeConsent(storage);
    const before = hasYoutubeConsent(storage);
    const removed = revokeYoutubeConsent(storage);
    const after = [hasYoutubeConsent(storage), storage.map.has(YOUTUBE_CONSENT_KEY), youtubeConsentStatus(storage)];
    saveYoutubeConsent(storage); // もう一度同意できる（受け手にもう一度知らせる）
    const again = hasYoutubeConsent(storage);
    revokeYoutubeConsent(storage);
    offGrant();
    offRevoke();
    resetYoutubeConsentMemoryForTest();
    assertEqual(
      [noOp, before, removed, after, again, log],
      [true, true, true, [false, false, "none"], true, ["granted", "revoked", "granted", "revoked"]],
      "v467 取り消し：印とメモリーの同意が消える・同意していたときだけ知らせる・もう一度同意すると、また知らせる"
    );
  }
  {
    resetYoutubeConsentMemoryForTest();
    saveYoutubeConsent(throwing); // 保存できない端末：メモリーだけ同意
    const inMemory = hasYoutubeConsent(throwing);
    const removed = revokeYoutubeConsent(throwing);
    assertEqual([inMemory, removed, hasYoutubeConsent(throwing)], [true, false, false], "v467 取り消し（保存できない端末）：メモリーの同意も消える（戻り値で「端末には書けなかった」と分かる）");
    resetYoutubeConsentMemoryForTest();
  }
  {
    // 受け手の失敗で取り消しを止めない
    resetYoutubeConsentMemoryForTest();
    const storage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: YOUTUBE_CONSENT_VALUE });
    const originalError = console.error;
    console.error = () => {};
    const off = onYoutubeConsentRevoked(() => {
      throw new Error("受け手の失敗（テスト）");
    });
    let ok = false;
    try {
      ok = revokeYoutubeConsent(storage) && !hasYoutubeConsent(storage);
    } finally {
      off();
      console.error = originalError;
    }
    assertEqual(ok, true, "v467 取り消し：受け手が失敗しても、印は消える");
  }

  // ---- 3. 同意の前は YouTube の画像を作らない ----
  {
    const url = "https://www.youtube.com/watch?v=AAAAAAAAAAA";
    const before = buildMvThumbnailElement(url, { canLoadMedia: () => false, title: "テストの曲" });
    // 同意のあと：別の document の中で作ったように src だけ確かめる（本物の document に足さない。lazy なので足さなければ読まない）
    const after = buildMvThumbnailElement(url, { canLoadMedia: () => true, title: "テストの曲" });
    const src = after?.querySelector("img")?.getAttribute("src") ?? null;
    after?.querySelector("img")?.removeAttribute("src");
    assertEqual([before, src], [null, "https://img.youtube.com/vi/AAAAAAAAAAA/hqdefault.jpg"], "v467 楽曲一覧の MV の画像：同意の前は作らない（null・［MVを見る］は別にある）・同意のあとは今まで通り");
  }
  {
    const art = videoThumbElement("AAAAAAAAAAA", { canLoadMedia: () => false, fallback: { tone: "mv", icon: "play" } });
    assertEqual(
      [art.querySelector?.("img") ?? null, art.classList.contains("seichi-thumb")],
      [null, false],
      "v467 聖地の動画の絵：同意の前は YouTube の画像を読まず、種類の絵（img なし）"
    );
  }

  // ---- 4. 「YouTube の機能を使う」の案内 ----
  {
    const doc = quietDocument();
    assertEqual(buildYoutubeConsentHint({ text: "説明", doc, hasConsent: () => true }), null, "v467 案内：同意済みなら出さない");
    let agreedCalls = 0;
    let answer = false;
    const hint = buildYoutubeConsentHint({ text: "MV の画像は、同意すると表示します。", doc, hasConsent: () => false, request: async () => answer, onAgreed: () => agreedCalls++ });
    doc.body.append(hint);
    const button = hint.querySelector("button");
    const shape = [hint.className.includes("yt-consent-hint"), hint.textContent.includes("MV の画像は"), button?.textContent, button?.type];
    button.click();
    await tick();
    const afterDecline = [hint.isConnected, agreedCalls];
    answer = true;
    button.click();
    await tick();
    assertEqual(
      [shape, afterDecline, [hint.isConnected, agreedCalls]],
      [[true, true, YOUTUBE_CONSENT_HINT_BUTTON_LABEL, "button"], [true, 0], [false, 1]],
      "v467 案内：1行＋［YouTube の機能を使う］・断ったら残る・同意したら消えて知らせる"
    );
  }
  {
    const items = [{ key: "news:1", kind: "news", title: "（架空）公式のお知らせ", date: "2026-12-20" }];
    let requested = 0;
    const withButton = buildAutoUpdatesSection(items, () => {}, new Date("2026-12-27T00:00:00Z"), { youtubeHidden: true, onRequestConsent: () => requested++ });
    withButton.querySelector(".yt-consent-hint-button")?.click();
    const withoutButton = buildAutoUpdatesSection(items, () => {}, new Date("2026-12-27T00:00:00Z"), { youtubeHidden: false, onRequestConsent: () => requested++ });
    assertEqual(
      [withButton.querySelector("[data-youtube-consent-hidden]")?.textContent === AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE, requested, withoutButton.querySelector(".yt-consent-hint-button")],
      [true, 1, null],
      "v467 お知らせ：MV の項目を外したときだけ、一言（v466 の文のまま）の下に［YouTube の機能を使う］"
    );
  }

  // ---- 5. 取り消しの後片付け ----
  {
    const doc = quietDocument();
    doc.body.innerHTML = [
      '<a class="track-mv-thumb" href="https://www.youtube.com/watch?v=AAAAAAAAAAA"><img src="https://img.youtube.com/vi/AAAAAAAAAAA/hqdefault.jpg"></a>',
      '<span class="seichi-thumb"><img src="https://img.youtube.com/vi/BBBBBBBBBBB/mqdefault.jpg"></span>',
      '<img id="g" src="https://i.ytimg.com/vi/CCCCCCCCCCC/mqdefault.jpg">',
      '<iframe src="https://www.youtube-nocookie.com/embed/DDDDDDDDDDD"></iframe>',
      '<div class="modal-overlay ovd-overlay"><p>（架空）11,111,111 回</p></div>',
      '<img id="keep" src="assets/test.png"><a id="link" href="https://www.youtube.com/watch?v=EEEEEEEEEEE">YouTube で見る</a>',
    ].join("");
    const removed = purgeYoutubeMediaFromDocument(doc);
    assertEqual(
      [removed, doc.querySelectorAll(".track-mv-thumb").length, doc.querySelectorAll("iframe").length, doc.querySelectorAll(".ovd-overlay").length, !!doc.getElementById("keep"), !!doc.getElementById("link"), doc.body.innerHTML.includes("ytimg")],
      [4, 0, 0, 0, true, true, false],
      "v467 取り消し：画面の YouTube の画像（3）と埋め込み（1）・図鑑の画面を外す。ほかの画像・YouTube へのリンクは残す"
    );
  }
  {
    const deleted = [];
    const fakeCaches = { delete: async (name) => { deleted.push(name); return true; } };
    const count = await deleteYoutubeDataCaches(fakeCaches);
    const none = await deleteYoutubeDataCaches(null);
    const swText = (await fetchText("sw.js")).text;
    assertEqual(
      [count, deleted, none, YOUTUBE_DATA_CACHE_NAMES.every((name) => swText.includes(`"${name}"`))],
      [1, ["equal-love-youtube-data"], 0, true],
      "v467 取り消し：Service Worker の YouTube のデータの箱（sw.js と同じ名前）を消す・箱を使えない端末では何もしない"
    );
  }
  {
    resetYoutubeConsentMemoryForTest();
    const storage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: YOUTUBE_CONSENT_VALUE });
    setYoutubeAppearanceSnapshotForTest({ state: YOUTUBE_DATA_STATE.READY, data: { fetchedAt: "2026-12-26T00:00:00Z" }, videos: [{ id: "ZZtestvid01", title: "（架空）" }], error: null });
    let statsReset = 0;
    const doc = quietDocument();
    const outcome = await revokeYoutubeConsentAndClean({ doc, storage, cachesApi: { delete: async () => true }, loadOfficialVideos: async () => ({ resetOfficialVideoStats: () => statsReset++ }) });
    const snap = getYoutubeAppearanceSnapshot();
    assertEqual(
      [outcome.stored, outcome.deletedCaches, statsReset, snap.state, snap.videos.length, hasYoutubeConsent(storage)],
      [true, 1, 1, YOUTUBE_DATA_STATE.IDLE, 0, false],
      "v467 取り消し：印を消す・出演図鑑のデータと再生回数をメモリーから捨てる・箱を消す"
    );
    resetYoutubeConsentMemoryForTest();
  }
  {
    // 取り消しの前に始めた読み込みの結果は使わない
    setYoutubeAppearanceSnapshotForTest(null);
    let release = null;
    const gate = new Promise((resolve) => (release = resolve));
    const fetchImpl = async () => {
      await gate;
      return { ok: true, status: 200, json: async () => ({ schema: 1, videos: [] }) };
    };
    const pending = loadYoutubeAppearanceData({ fetchImpl });
    const resetStorage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: YOUTUBE_CONSENT_VALUE });
    resetYoutubeConsentMemoryForTest();
    await revokeYoutubeConsentAndClean({ doc: quietDocument(), storage: resetStorage, cachesApi: null, loadOfficialVideos: async () => null });
    release();
    await pending;
    assertEqual(getYoutubeAppearanceSnapshot().state, YOUTUBE_DATA_STATE.IDLE, "v467 取り消し：途中だった読み込みが後で終わっても、データを入れない");
    setYoutubeAppearanceSnapshotForTest(null);
    resetYoutubeConsentMemoryForTest();
  }

  // ---- 6. 設定のシート ----
  {
    resetYoutubeConsentMemoryForTest();
    const doc = quietDocument();
    const storage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: YOUTUBE_CONSENT_VALUE });
    let changes = 0;
    let reloads = 0;
    const overlay = openYoutubeConsentSettings({ doc, storage, onChange: () => changes++, reload: () => reloads++, cachesApi: null, loadOfficialVideos: async () => null });
    const firstText = overlay.textContent;
    const revokeButton = overlay.querySelector('[data-youtube-consent="revoke"]');
    const closeFirst = overlay.querySelector(".modal-close-button")?.getAttribute("aria-label");
    revokeButton.click();
    for (let i = 0; i < 5; i += 1) await tick();
    const afterText = overlay.textContent;
    overlay.querySelector(".youtube-consent-reload")?.click();
    assertEqual(
      [firstText.includes(YOUTUBE_CONSENT_SETTINGS_TEXTS.agreed), !!revokeButton, closeFirst, storage.map.has(YOUTUBE_CONSENT_KEY), changes, afterText.includes(YOUTUBE_CONSENT_SETTINGS_TEXTS.revoked), reloads],
      [true, true, YOUTUBE_CONSENT_SETTINGS_TEXTS.close, false, 1, true, 1],
      "v467 設定：同意していれば［同意を取り消す］→ その場で取り消し・結果と［読み込み直す］"
    );
    overlay.querySelector(".modal-close-button").click();
    assertEqual(doc.getElementById(YOUTUBE_CONSENT_SETTINGS_ID), null, "v467 設定：［×］で閉じる");
    setYoutubeAppearanceSnapshotForTest(null);
    resetYoutubeConsentMemoryForTest();
  }
  {
    resetYoutubeConsentMemoryForTest();
    const doc = quietDocument();
    const storage = fakeStorage();
    let requested = 0;
    const overlay = openYoutubeConsentSettings({ doc, storage, request: async () => { requested++; return false; } });
    const text = overlay.textContent;
    overlay.querySelector('[data-youtube-consent="open"]').click();
    await tick();
    assertEqual(
      [text.includes(YOUTUBE_CONSENT_SETTINGS_TEXTS.none), requested, doc.getElementById(YOUTUBE_CONSENT_SETTINGS_ID)],
      [true, 1, null],
      "v467 設定：同意していなければ［同意の画面を開く］（シートを閉じてから同意の画面）"
    );
  }

  // ---- 7. 前の版の印の人への一言 ----
  {
    consentSheet.resetYoutubeConsentForTest();
    const doc = quietDocument();
    const outdatedStorage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" });
    const pending = consentSheet.ensureYoutubeConsent({ doc, storage: outdatedStorage });
    const outdatedLine = doc.querySelector(".youtube-consent-outdated")?.textContent ?? null;
    doc.querySelector('[data-youtube-consent="decline"]').click();
    const answer = await pending;
    consentSheet.resetYoutubeConsentForTest();
    const doc2 = quietDocument();
    const pending2 = consentSheet.ensureYoutubeConsent({ doc: doc2, storage: fakeStorage() });
    const noLine = doc2.querySelector(".youtube-consent-outdated");
    doc2.querySelector('[data-youtube-consent="decline"]').click();
    await pending2;
    consentSheet.resetYoutubeConsentForTest();
    assertEqual(
      [outdatedLine, answer, outdatedStorage.map.get(YOUTUBE_CONSENT_KEY), noLine],
      [consentSheet.YOUTUBE_CONSENT_TEXTS.outdated, false, "agreed-v0", null],
      "v467 前の版の印：同意の画面に「変わったので、もう一度」の一言（初めての人には出さない）・断っても印は変えない"
    );
    assertEqual(consentSheet.YOUTUBE_CONSENT_TEXTS.note.includes("［設定・データ管理］からいつでも取り消せます"), true, "v467 同意の画面：取り消せる場所を書く");
  }

  // ---- 8. 登録・起動の軽さ ----
  {
    const [sw, index, mainJs] = await Promise.all([fetchText("sw.js"), fetchText("index.html"), fetchText("js/main.js")]);
    assertEqual(
      [
        sw.text.includes('"./js/youtubeConsentHint.js"'),
        sw.text.includes('"./js/youtubeConsentRevoke.js"'),
        index.text.includes('id="settings-youtube-consent"'),
        /import\(\s*"\.\/youtubeConsentRevoke\.js"\s*\)/.test(mainJs.text),
        /^import[^\n]*youtubeConsentRevoke/m.test(mainJs.text),
      ],
      [true, true, true, true, false],
      "v467 登録：新しい2つのファイルは SW の一覧に・設定の行あり・取り消しの部品は押したときに import()（起動では読まない）"
    );
    const [stateJs, hintJs] = await Promise.all([fetchText("js/youtubeConsentState.js"), fetchText("js/youtubeConsentHint.js")]);
    const modern = /\?\?=|\|\|=|&&=|\.at\(|\.findLast\(|structuredClone|Object\.hasOwn/;
    assertEqual([modern.test(stateJs.text), modern.test(hintJs.text)], [false, false], "v467 起動で読む同意の部品に、古い Safari で読めない書き方を入れない");
  }
}

// ---- 9. ページ（privacy.html） ----
export async function runYoutubeConsentV467PageTests() {
  console.log("--- YouTube の機能の同意（v467 pp14：プライバシーポリシーのページ） ---");
  const doc = new DOMParser().parseFromString((await fetchText("privacy.html")).text, "text/html");
  const textOf = (selector) => (doc.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ");
  let consentText = "";
  for (let node = doc.getElementById("youtube-consent")?.nextElementSibling; node && node.tagName !== "H3"; node = node.nextElementSibling) consentText += node.textContent;
  consentText = consentText.replace(/\s+/g, " ");
  assertEqual(
    ["［YouTube の機能の同意］→［同意を取り消す］", "同意したあとだけ", "YouTube API サービスで取ったものではありません", "同意しなくても今までどおり出します", "前の同意のままでは", "security.google.com/settings/security/permissions"].filter((word) => !consentText.includes(word)),
    [],
    "v467 ページ：取り消しの場所・登録した ID の画像も同意のあと・YouTube と関係ない情報は出す・版を上げたら聞き直す・Google の設定のページ（III.A.2.h）"
  );
  assertEqual(/同意の印だけを消す操作は、今はアプリにありません|同意を聞かずに表示します/.test(consentText), false, "v467 ページ：古い文（取り消せない・画像は同意を聞かずに表示）を残していない");
  assertEqual(textOf("#delete").includes("YouTube の機能の同意：［設定・データ管理］の［YouTube の機能の同意］から取り消し"), true, "v467 ページ：アプリの中で消せるものに、YouTube の機能の同意");
  const security = textOf("#contact-security") + (doc.getElementById("contact-security")?.nextElementSibling?.textContent ?? "").replace(/\s+/g, " ");
  assertEqual(
    [doc.getElementById("contact-security")?.tagName, security.includes("詳しい内容や手順を書かないでください"), security.includes("セキュリティの報告の窓口ではなく")],
    ["H3", true, true],
    "v467 ページ：セキュリティの問題は公開の Issue に詳しく書かない・削除の相談はセキュリティの窓口を使わない"
  );
  assertEqual(textOf("#summary").includes("同意は［設定・データ管理］から取り消せます"), true, "v467 ページ：はじめにも、取り消せることを書く");
}
