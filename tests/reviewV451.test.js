// 【2026-12-15 v451 review】本人の指示 §6（間違えた曲から復習）・§12（壊れた画像・音源が無いときの［開始する］・問題をつくるの下の方）のテスト。
import { SONGS } from "../js/data/songs.js";
import { hasAudioSource } from "../js/data/audioMetadata.js";
import { isLyricsQuizEligibleSong } from "../js/lyricsQuizQuestionBuilder.js";
import {
  MISSED_SONG_ACTIONS,
  listMissedSongActions,
  describeWeakStatus,
  initMissedSongReview,
  renderMissedSongChips,
  renderMissedSongTitle,
  closeMissedSongSheet,
} from "../js/missedSongReview.js";
import { buildImageFallback, isYoutubePlaceholderImage, watchImageFailure, installImageErrorGuard } from "../js/imageFallback.js";
import { buildMvThumbnailElement } from "../js/youtubeThumbnail.js";
import { START_GATE_TEXT, SETUP_START_GATES, isStartBlocked, applyStartGate, installSetupStartGates } from "../js/setupStartGate.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

function runMissedSongActionTests() {
  console.log("--- v451 review：間違えた曲から復習（選べる操作） ---");
  const full = SONGS.find((song) => song.youtubeUrl && isLyricsQuizEligibleSong(song) && hasAudioSource(song));
  const ids = listMissedSongActions(full).map((action) => action.id);
  assertEqual(ids.join(","), "listen,info,lyrics,video,call,weak", "MV・歌詞・音源のある曲：6つの操作が決まった順に出る");
  assertEqual(MISSED_SONG_ACTIONS.length, 6, "操作は6つだけ（1曲ごとにボタンを並べない。シートの中だけ）");
  const video = listMissedSongActions(full).find((action) => action.id === "video");
  assertEqual(video.href, full.youtubeUrl, "公式の動画は楽曲一覧と同じ YouTube のリンク");
  assertEqual(typeof video.label === "string" && video.label.length > 0, true, "動画の名前は楽曲一覧のボタンと同じ（MVを見る・振り付け動画など）");

  const noVideo = SONGS.find((song) => !song.youtubeUrl);
  if (noVideo) {
    assertEqual(listMissedSongActions(noVideo).some((action) => action.id === "video"), false, "動画の無い曲には［MVを見る］を出さない");
  }
  const noLyrics = SONGS.find((song) => !isLyricsQuizEligibleSong(song));
  if (noLyrics) {
    assertEqual(listMissedSongActions(noLyrics).some((action) => action.id === "lyrics"), false, "歌詞の無い曲（Overture など）には［歌詞を見る］を出さない");
  }
  assertEqual(
    listMissedSongActions({ id: "x-no-audio", title: "音源の収録が無い曲" }).some((action) => action.id === "listen"),
    false,
    "音源の収録が無い曲には［曲を聴く］を出さない（楽曲一覧でも［▶］が出ない曲）"
  );
  assertEqual(listMissedSongActions(null).length, 0, "曲が無ければ何も出さない");
  assertEqual(describeWeakStatus(true), "この曲は苦手曲に入っています", "苦手曲に入っている曲はそう書く（v452 で短く）");
  assertEqual(/3回以上.*75%未満/.test(describeWeakStatus(false)), true, "入っていない曲は、苦手曲に入る決まりを書く（手で足すものではない）");
  assertEqual(listMissedSongActions(full, { weakStatus: true }).find((a) => a.id === "weak").note, describeWeakStatus(true), "苦手曲の説明が操作に付く");
}

async function runMissedSongSheetTests() {
  console.log("--- v451 review：間違えた曲の札とシート ---");
  const song = SONGS.find((s) => s.youtubeUrl && isLyricsQuizEligibleSong(s) && hasAudioSource(s));
  const calls = [];
  let screenListener = null;
  initMissedSongReview({
    onScreenChange: (fn) => (screenListener = fn),
    openSongInList: (songId, action) => calls.push(["list", songId, action]),
    openCall: (songId) => calls.push(["call", songId]),
    openWeakSongs: (mode) => calls.push(["weak", mode]),
    isWeakSong: () => false,
    stopAudio: () => calls.push(["stop"]),
  });
  const row = document.createElement("div");
  document.body.append(row);
  try {
    renderMissedSongChips(row, [song, null], { mode: "outro" });
    const chips = row.querySelectorAll("button.missed-song-chip");
    assertEqual(chips.length, 1, "札は押せるボタン（null は飛ばす）");
    assertEqual(chips[0].textContent, song.title, "札の文字は曲名だけ");
    assertEqual(chips[0].getAttribute("aria-haspopup"), "dialog", "押すとシートが開くことを読み上げにも伝える");

    chips[0].click();
    const sheet = document.getElementById("missed-song-review-sheet");
    assertEqual(Boolean(sheet), true, "札を押すとシートが開く");
    assertEqual(sheet.querySelector("[role=dialog]")?.getAttribute("aria-modal"), "true", "シートは dialog");
    assertEqual(sheet.querySelector(".missed-song-sheet-title")?.textContent, song.title, "シートの見出しは曲名");
    assertEqual(sheet.querySelectorAll("[data-review-action]").length, 6, "シートに6つの操作");
    assertEqual(sheet.querySelector('[data-review-action="video"]')?.tagName, "A", "動画はリンク（別のタブ）");

    sheet.querySelector('[data-review-action="info"]').click();
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "操作を選ぶとシートは閉じる");
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["list", song.id, "info"]), "楽曲の情報＝楽曲一覧のその曲");

    chips[0].click();
    document.querySelector('#missed-song-review-sheet [data-review-action="listen"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["list", song.id, "listen"]), "曲を聴く＝楽曲一覧のその曲の［▶］");
    chips[0].click();
    document.querySelector('#missed-song-review-sheet [data-review-action="lyrics"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["list", song.id, "lyrics"]), "歌詞を見る＝楽曲一覧のその曲の［歌詞を見る］");
    chips[0].click();
    document.querySelector('#missed-song-review-sheet [data-review-action="call"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["call", song.id]), "コールを覚える＝そのコール表");
    chips[0].click();
    document.querySelector('#missed-song-review-sheet [data-review-action="weak"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["weak", "outro"]), "苦手曲を練習＝苦手曲を練習の画面（遊んだモードのタブ）");

    // 閉じ方：背景・×・Escape
    chips[0].click();
    const overlay = document.getElementById("missed-song-review-sheet");
    overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "背景を押すと閉じる");
    chips[0].click();
    document.querySelector("#missed-song-review-sheet .modal-close-button").click();
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "×で閉じる");
    chips[0].click();
    document.querySelector("#missed-song-review-sheet .modal-close-button").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "Escape で閉じる");
    chips[0].click();
    chips[0].click();
    assertEqual(document.querySelectorAll("#missed-song-review-sheet").length, 1, "2回押してもシートは1つだけ");
    // Tab はシートの中で回る・Esc はどこにフォーカスがあっても閉じる
    const focusables = [...document.querySelectorAll("#missed-song-review-sheet button, #missed-song-review-sheet a[href]")];
    focusables.at(-1).focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    assertEqual(document.activeElement, focusables[0], "最後の操作で Tab → シートの最初（×）へ戻る");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
    assertEqual(document.activeElement, focusables.at(-1), "最初で Shift+Tab → シートの最後へ");
    document.body.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "フォーカスがシートの外でも Esc で閉じる");
    // 開いたまま別の画面へ移ったら閉じる
    chips[0].click();
    screenListener?.("quiz");
    assertEqual(document.getElementById("missed-song-review-sheet"), null, "シートを開いたまま画面が変わったら閉じる");
    screenListener?.("result");

    // 歌詞クイズ・一瞬チャレンジの結果の「第N問：曲名」
    const titleRow = document.createElement("span");
    row.append(titleRow);
    renderMissedSongTitle(titleRow, song, { prefix: "第2問：", suffix: "（聞き直し1回）", mode: "lyrics" });
    assertEqual(titleRow.textContent, `第2問：${song.title}（聞き直し1回）`, "行の文字はそのまま（曲名だけ押せる）");
    titleRow.querySelector("button.missed-song-title-link").click();
    assertEqual(Boolean(document.getElementById("missed-song-review-sheet")), true, "曲名を押すとシート");
    document.querySelector('#missed-song-review-sheet [data-review-action="weak"]').click();
    await nextTick();
    assertEqual(JSON.stringify(calls.at(-1)), JSON.stringify(["weak", "lyrics"]), "歌詞クイズの結果からは苦手曲の「リリック」タブ");
  } finally {
    closeMissedSongSheet({ silent: true, restoreFocus: false });
    row.remove();
  }

  const html = await fetchText("./index.html");
  const result = html.slice(html.indexOf('<section id="result-screen"'), html.indexOf("</section>", html.indexOf('<section id="result-screen"')));
  assertEqual(result.includes('class="missed-songs-hint"'), true, "結果画面に「曲名を押すと…」の一言がある");
  const main = await fetchText("./js/main.js");
  assertEqual(/renderMissedSongChips\(missedSongsChipRowElement, missedSongs, \{ mode: /.test(main), true, "結果画面の札は共通の部品で描く");
  assertEqual(/openSearchTarget\(\{ kind: "song", songId \}\)/.test(main), true, "楽曲一覧へは全体検索と同じ openSearchTarget で移る（［戻る］で結果へ戻る）");
}

async function runImageFallbackTests() {
  console.log("--- v451 review：画像を読み込めなかったときの代わりの表示 ---");
  const box = buildImageFallback({ title: "テストの曲", kind: "MV（画像を表示できません）" });
  assertEqual(box.className, "image-fallback", "代わりの表示のクラス");
  assertEqual(box.textContent, "テストの曲MV（画像を表示できません）", "曲名と種類が分かる");
  assertEqual(box.querySelector("img"), null, "代わりの表示に画像は使わない");

  assertEqual(isYoutubePlaceholderImage({ src: "https://img.youtube.com/vi/x/hqdefault.jpg", naturalWidth: 120, naturalHeight: 90 }), true, "YouTube の「画像なし」（120×90）は無いと見なす");
  assertEqual(isYoutubePlaceholderImage({ src: "https://img.youtube.com/vi/x/hqdefault.jpg", naturalWidth: 480, naturalHeight: 360 }), false, "本物のサムネイル（480×360）はそのまま");
  assertEqual(isYoutubePlaceholderImage({ src: "https://example.com/a.png", naturalWidth: 100, naturalHeight: 80 }), false, "YouTube 以外の小さい画像は対象外");

  // 失敗したら1回だけ
  const img = document.createElement("img");
  let failed = 0;
  watchImageFailure(img, () => failed++);
  img.dispatchEvent(new Event("error"));
  img.dispatchEvent(new Event("error"));
  assertEqual(failed, 1, "失敗の知らせは1回だけ");

  // サムネイル：曲名を渡したら代わりの表示、渡さなければ今までどおり隠す
  // 【v467 pp14】同意の前は画像を作らない（tests/youtubeConsentV467.test.js）。ここは同意のあとの読めないときの形を確かめる
  const link = buildMvThumbnailElement("https://www.youtube.com/watch?v=abc123", { title: "テストの曲", kindLabel: "振り付け動画", canLoadMedia: () => true });
  link.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual(link.classList.contains("is-fallback"), true, "サムネイルが届かないと代わりの表示になる");
  assertEqual(link.querySelector("img"), null, "壊れた画像は残さない");
  assertEqual(/振り付け動画/.test(link.textContent) && /画像を表示できません/.test(link.textContent), true, "代わりの表示に種類と理由（曲名はすぐ上の行にある）");
  assertEqual(link.textContent.includes("テストの曲"), false, "箱の中で曲名をくり返さない");
  assertEqual(link.href, "https://www.youtube.com/watch?v=abc123", "代わりの表示でもリンクは押せる");
  const plain = buildMvThumbnailElement("https://www.youtube.com/watch?v=abc124", { canLoadMedia: () => true });
  plain.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual(plain.hidden, true, "曲名が無い呼び出しは今までどおり隠す");

  // 最後の守り
  const root = document.createElement("div");
  document.body.append(root);
  const stop = installImageErrorGuard(root);
  try {
    const a = document.createElement("img");
    a.setAttribute("src", "data:,broken");
    root.append(a);
    a.dispatchEvent(new Event("error"));
    await nextTick();
    assertEqual(a.dataset.imageBroken, "true", "失敗した画像に印が付く（CSS で見えなくする）");
    a.dispatchEvent(new Event("load"));
    assertEqual(a.dataset.imageBroken, undefined, "あとで読み込めたら印を外す");
    const b = document.createElement("img");
    b.setAttribute("src", "data:,first");
    root.append(b);
    b.dispatchEvent(new Event("error"));
    b.setAttribute("src", "data:,second");
    await nextTick();
    assertEqual(b.dataset.imageBroken, undefined, "失敗のあと別の画像に替えて読み直しているときは印を付けない");
    const c = document.createElement("img");
    c.setAttribute("src", "data:,replaced");
    root.append(c);
    c.dispatchEvent(new Event("error"));
    c.remove();
    await nextTick();
    assertEqual(c.dataset.imageBroken, undefined, "自分で代わりに差し替えた（ページから外れた）画像には何もしない");
  } finally {
    stop();
    root.remove();
  }

  const css = await fetchText("./css/reviewFlow.css");
  assertEqual(/\.track-mv-thumb\[hidden\]\s*\{\s*display:\s*none/.test(css), true, "隠すと決めたサムネイルの箱は CSS でも隠れる（display: block に負けない）");
  assertEqual(/img\[data-image-broken="true"\]\s*\{\s*visibility:\s*hidden/.test(css), true, "印の付いた画像は見えなくする");
}

async function runStartGateTests() {
  console.log("--- v451 review：音源が無いときの［開始する］ ---");
  assertEqual(isStartBlocked([]), true, "0曲なら開始できない");
  assertEqual(isStartBlocked(["love"]), false, "1曲でもあれば今までどおり");
  assertEqual(isStartBlocked(null), false, "数えられなかったら今までどおり（止めない）");

  const host = document.createElement("div");
  const button = document.createElement("button");
  button.id = "review-v451-test-start";
  button.className = "primary-button";
  host.className = "quiz-setup-start-sticky";
  host.append(button);
  document.body.append(host);
  const savedScreen = document.body.dataset.screen;
  try {
    const note = applyStartGate(button, { blocked: true, need: "audio", withButton: true });
    assertEqual(button.classList.contains("is-start-gated") && button.getAttribute("aria-disabled") === "true", true, "開始できないときは灰色（aria-disabled）");
    assertEqual(note.textContent.startsWith(START_GATE_TEXT.audio), true, "すぐ上に理由の1行");
    assertEqual(Boolean(note.querySelector(".data-import-prompt-button")), true, "画面の上に案内が無い画面では、理由の下に［データを入れる画面へ］");
    assertEqual(note.nextElementSibling, button, "理由は［開始する］の直前");
    assertEqual(host.classList.contains("is-start-gated-bar"), true, "貼り付いた帯ごと背景を敷く");
    assertEqual(Boolean(note.querySelector("wbr")), true, "理由は「、」の後ろでだけ折れる（言葉の途中で折らない）");
    applyStartGate(button, { blocked: true, need: "lyrics" });
    assertEqual(host.querySelectorAll(".setup-start-gate-note").length, 1, "何度呼んでも理由は1つ");
    assertEqual(host.querySelector(".setup-start-gate-note").textContent, START_GATE_TEXT.lyrics, "歌詞クイズは歌詞の理由（文字は同じ）");
    applyStartGate(button, { blocked: false });
    assertEqual(button.classList.contains("is-start-gated") || button.hasAttribute("aria-disabled") || Boolean(host.querySelector(".setup-start-gate-note")), false, "データが入ったら元に戻る");
    assertEqual(host.classList.contains("is-start-gated-bar"), false, "帯の背景も元に戻る");

    // 押したときに始める処理を止めるのは「その画面で・開始できないとき」だけ
    let started = 0;
    button.addEventListener("click", () => started++);
    let listener = null;
    let ids = [];
    const resync = installSetupStartGates({
      onScreenChange: (fn) => (listener = fn),
      getIds: { audio: async () => ids, lyrics: async () => ids },
      gates: { reviewTestScreen: { buttonId: button.id, need: "audio", promptId: null } },
    });
    document.body.dataset.screen = "reviewTestScreen";
    listener("reviewTestScreen");
    await nextTick();
    await nextTick();
    button.click();
    assertEqual(started, 0, "音源0曲：押してもゲームは始まらない");
    assertEqual(host.querySelector(".setup-start-gate-note")?.classList.contains("is-attention"), true, "押すと理由を目立たせる（押して何も起きない、を無くす）");
    document.body.dataset.screen = "start";
    button.click();
    assertEqual(started, 1, "別の画面からの押し（ホームの［この設定でスタート］など）は止めない");
    document.body.dataset.screen = "reviewTestScreen";
    ids = ["love"];
    await resync();
    button.click();
    assertEqual(started, 2, "音源が入ったら今までどおり始まる");
    assertEqual(button.classList.contains("is-start-gated"), false, "灰色も消える");
  } finally {
    if (savedScreen === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = savedScreen;
    host.remove();
  }

  const html = await fetchText("./index.html");
  Object.entries(SETUP_START_GATES).forEach(([screenName, config]) => {
    assertEqual(html.includes(`id="${config.buttonId}"`), true, `${screenName} の［開始する］が index.html にある`);
  });
  const main = await fetchText("./js/main.js");
  Object.values(SETUP_START_GATES)
    .filter((config) => config.promptId)
    .forEach((config) => assertEqual(main.includes(`id: "${config.promptId}"`), true, `画面の上の案内（${config.promptId}）と同じ id を指している`));
}

async function runCustomQuizLayoutTests() {
  console.log("--- v451 review：問題をつくるの下の方 ---");
  const html = await fetchText("./index.html");
  const start = html.indexOf('<section id="custom-quiz-screen"');
  const section = html.slice(start, html.indexOf("</section>", start));
  assertEqual(section.includes('class="custom-quiz-save-heading">セットとして保存（任意）'), true, "名前・メモの欄に「セットとして保存（任意）」の見出し");
  const manage = section.slice(section.indexOf('class="custom-quiz-manage-row"'));
  assertEqual(manage.indexOf('id="custom-quiz-duplicate-button"') > 0 && manage.indexOf('id="custom-quiz-delete-button"') > 0, true, "複製・削除は1行のまとまりの中");
  assertEqual(section.includes("この曲で<wbr>クイズを始める"), true, "［この曲でクイズを始める］は「この曲で」の後ろで折り返す");
  ["custom-quiz-min-notice", "custom-quiz-save-button", "custom-quiz-start-button", "custom-quiz-name-input", "custom-quiz-memo-input", "custom-quiz-action-bar-count"].forEach((id) =>
    assertEqual(section.includes(`id="${id}"`), true, `機能は削っていない（#${id}）`)
  );
  assertEqual(html.includes('href="css/reviewFlow.css"'), true, "css/reviewFlow.css を読み込む");
  const flowCss = await fetchText("./css/reviewFlow.css");
  assertEqual(/[^\s(]:has\(/.test(flowCss.replace(/\/\*[\s\S]*?\*\//g, "")), false, "古い iPhone で使えない :has() を使わない");
  assertEqual(/\.quiz-setup-start-sticky\.is-start-gated-bar \{[^}]*background: var\(--color-surface\)/.test(flowCss), true, "開始できないときは帯に白い背景（後ろが透けない）");
  assertEqual(/#custom-quiz-screen \.single-group-header \{\s*flex: 1 1 260px;/.test(flowCss), true, "作品の見出しに最低の幅（狭い画面では［全選択］［全解除］を次の行へ）");
  assertEqual(/\n\.single-group-(header|name|bulk-actions) \{/.test(flowCss), false, "共通の .single-group-* は、ほかの画面（対戦の選曲・収録曲一覧）では変えない");
  const sw = await fetchText("./sw.js");
  ["./js/imageFallback.js", "./js/missedSongReview.js", "./js/setupStartGate.js", "./css/reviewFlow.css"].forEach((path) =>
    assertEqual(sw.includes(`"${path}"`), true, `オフライン用の一覧に ${path}`)
  );
}

export async function runReviewV451Tests() {
  runMissedSongActionTests();
  await runMissedSongSheetTests();
  await runImageFallbackTests();
  await runStartGateTests();
  await runCustomQuizLayoutTests();
}
