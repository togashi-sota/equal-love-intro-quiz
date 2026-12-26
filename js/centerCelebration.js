// 新曲公開・センター就任などを祝う、期間限定のお祝い／案内ポップアップの表示条件・
// 既読管理を担当するファイル（2026-08-24新設、同日全面刷新、2026-08-25複数件対応に拡張）。
//
// 【デザインについて】見た目は本人がChatGPTで作成した1枚の完成画像（assets/images/）を
// そのまま使用する。点線枠の位置に実際のMVサムネイル、「MVを見る」「見た！」の位置に
// 透明なクリック領域を重ねるだけで、CSS/SVGでの再現はしない（画像ごとにレイアウトが
// 異なるため、位置は各CELEBRATIONSエントリのlayoutフィールドにpx実測値から算出した
// %値として持たせ、表示時にインラインstyleで適用する。CSS側は位置を持たない）。
//
// 【表示条件の考え方】「更新するボタンを押したから」ではなく、「対象となる条件（曲データ・
// センター等、無ければ常に対象）が揃っていて、まだこの起動中に見ていない」ことだけを
// 条件にする。js/main.jsの自動更新の仕組み（本人指示により「更新する」ボタンを撤廃し、
// 安全な画面に来たときだけ自動でリロードする設計）と自然に噛み合う。
//
// 【複数件を順番に表示する仕組み（2026-08-25追加 → 2026-10-30改訂：1回の起動で1件だけ。下の pickLaunchCelebration 参照）】CELEBRATIONS配列の並び順どおりに、
// 「未読で条件を満たしている最初の1件」を表示する。「見た！」を押すと、そのお祝いだけを
// 既読にしたうえで、再度findEligibleCelebration()を呼び直す。次に条件を満たす未読の
// お祝いが見つかれば、同じオーバーレイの中身を差し替えて続けて表示する（大場花菜→夢の続き、
// のように連続表示できる）。無ければオーバーレイを閉じてホーム画面へ戻る。
//
// 【既読の扱い（2026-08-24改訂・本人指示）】「見た！」を押しても永久には非表示にしない。
// sessionStorageで管理しているため、アプリを完全に閉じてから開き直すと、同じお祝いの
// 開催期間中はまた表示される（sessionStorageは新しいタブ・新しいPWA起動のたびにリセット
// される）。お祝いの終了は日付等で自動判定せず、本人が今後CELEBRATIONS配列から該当の
// エントリを取り除くまで表示を続ける。
//
// 【2026-11-25 改訂・本人の依頼（企業の採用担当者が初めて開いたときも、すぐホームを使えるように）】
// 起動時の自動表示は、各お祝いの autoShowOnLaunch が true のものだけ。今の2件は false（自動では出さない）。
// お祝い（画像・MV のリンク・「見た！」）は消さず、ホームの「記念ポップアップ」の一覧から見返せる（listCelebrationArchive・
// showCelebrationFromArchive）。一覧から開いたときは、既読・起動時の記録を変えない。
//
// 【複数プレイヤー運用時の注意】既読フラグはプレイヤーごとに別キーで保存するため、
// 1台の端末を複数プレイヤーで使い分けている場合、プレイヤーごとに独立して表示される。

import { canLoadYoutubeMedia } from "./youtubeConsentState.js";
import { playSfx, SFX_EVENTS } from "./soundManager.js";

// 【2026-09-15追加・本人指示：就活ポートフォリオ公開期間の対応】→【同日 第1回実機QA修正で見直し】
// 以前はこの定数を false にして「全ユーザー・全端末で」ポップアップを止めていた（ポートフォリオ撮影・
// 採用担当者向けの一時対応）。その結果、本人の通常利用でもフレンド端末でもお祝いが一切出なくなっていた
// （本人報告：「夢の続き」等のお祝いが通常利用で表示されない）。
// 新しい仕様（本人確定）：
//   ・通常利用（本人・フレンド・一般ユーザー）：条件を満たせば従来どおり表示する（この定数は true）
//   ・ポートフォリオ撮影・紹介用：必要なときだけ「この端末で」非表示にできる
//     → localStorage の CELEBRATION_SUPPRESS_KEY（端末ごとの設定）。切り替え方法は2つ：
//        ① URLに ?celebration=off（非表示）／?celebration=on（通常に戻す）を付けて開く
//           （applyCelebrationQueryOverride が起動時に読んで保存する。PWA再起動後も保持）
//        ② 管理者向け「バックアップ管理」画面の「お祝いポップアップ」切り替えボタン（js/main.js）
//   ・他ユーザーの既存設定は一切書き換えない（このキーが無い端末は「通常表示」）。
// ・CELEBRATIONS配列・表示条件（findEligibleCelebration）・既読管理（sessionStorage）・DOM・CSSは無変更。
export const CELEBRATION_POPUPS_ENABLED = true;

// 端末ごとの「ポートフォリオ撮影用に非表示」フラグ（localStorage）。
export const CELEBRATION_SUPPRESS_KEY = "equalLoveIntroQuiz.celebrationPopupsSuppressed";

export function isCelebrationSuppressed() {
  try {
    return localStorage.getItem(CELEBRATION_SUPPRESS_KEY) === "true";
  } catch {
    return false;
  }
}

export function setCelebrationSuppressed(suppressed) {
  try {
    if (suppressed) localStorage.setItem(CELEBRATION_SUPPRESS_KEY, "true");
    else localStorage.removeItem(CELEBRATION_SUPPRESS_KEY);
  } catch {
    // 保存できない環境では何もしない（通常表示のまま）
  }
}

// URLクエリ ?celebration=off / on を読んで端末の設定へ保存する（起動時に1回呼ぶ）。
// 戻り値: "off" | "on" | null（指定なし）。search は省略時 location.search。
export function applyCelebrationQueryOverride(search = typeof location !== "undefined" ? location.search : "") {
  let value = null;
  try {
    value = new URLSearchParams(search).get("celebration");
  } catch {
    return null;
  }
  if (value === "off") {
    setCelebrationSuppressed(true);
    return "off";
  }
  if (value === "on") {
    setCelebrationSuppressed(false);
    return "on";
  }
  return null;
}

const CELEBRATIONS = [
  {
    id: "obaCenterNatsunagori",
    // 【2026-11-25追加・本人の依頼】記念ポップアップ一覧（アーカイブ）で出す名前・説明。起動時の自動表示は止めた（autoShowOnLaunch: false）
    title: "祝！はなちゃんセンターおめでとう！",
    description: "21stシングル カップリング曲『夏名残サマーチューン』（センター：大場花菜）の MV 公開のお祝い",
    autoShowOnLaunch: false,
    archive: { visible: true, order: 1 },
    songId: "natsunagori-summer-tune",
    centerMemberName: "大場花菜",
    backgroundImageSrc: "assets/images/center-celebration-oba-natsunagori.webp",
    youtubeUrl: "https://www.youtube.com/watch?v=_Bm66BRnM1A",
    youtubeVideoId: "_Bm66BRnM1A",
    ariaLabel: "祝！はなちゃんセンターおめでとう！＝LOVE 21stシングル カップリング曲『夏名残サマーチューン』MV公開！",
    // 縦長画像（1023×1537px、幅:高さ比 約2:3）。標準のカード幅・余白のままで十分な存在感になる。
    frameMaxWidth: "420px",
    overlayPadding: "16px",
    // 本人から預かった背景画像（1023×1537px）を実測して求めた値を%に変換したもの（10-24章と同じ手法）。
    layout: {
      thumb: { left: 15.4, top: 46.8, width: 68.4, height: 26.5 },
      mvHotspot: { left: 14.5, top: 76.0, width: 69.7, height: 7.7 },
      seenHotspot: { left: 14.5, top: 85.5, width: 69.7, height: 8.4 },
    },
  },
  {
    id: "yumeNoTsuzuki",
    // 【2026-11-25追加・本人の依頼】記念ポップアップ一覧で出す名前・説明。起動時の自動表示は止めた
    title: "『夢の続き』MV公開！",
    description: "21stシングル カップリング曲『夢の続き』の MV 公開のお知らせ（国立競技場の背景）",
    autoShowOnLaunch: false,
    archive: { visible: true, order: 2 },
    // songId/centerMemberNameを指定しない＝曲データの有無やセンターと無関係に、常に対象と
    // なる「お知らせ系」のお祝い（21stシングル カップリング曲「夢の続き」のMV公開案内）。
    // songs.jsにまだ「夢の続き」自体を登録していなくても表示できるようにする
    // （曲データ自体の追加は別タスク、HANDOFF.md 18章参照）。
    backgroundImageSrc: "assets/images/celebration-yume-no-tsuzuki.webp",
    youtubeUrl: "https://www.youtube.com/watch?v=RjHjQlEjs_E",
    youtubeVideoId: "RjHjQlEjs_E",
    ariaLabel: "＝LOVE 21stシングル カップリング曲『夢の続き』MV公開！",
    // 【2026-08-26改訂】当初の横長画像（1536×1024px）は縦長画像（obaCenterNatsunagori）より
    // 小さく見えるという実機フィードバックを受け、本人が国立競技場を背景にした縦長画像
    // （1024×1536px、obaCenterNatsunagoriとほぼ同じ縦横比）に作り直した。MV枠が横長の
    // ダミー枠を含む構図になり、実際のMVサムネイル（国立競技場で撮影）を重ねると背景の
    // 国立競技場と自然につながって見えるデザイン（本人承認済み、17-13章参照）。
    // 縦長画像なのでobaCenterNatsunagoriと同じ幅上限・余白に戻す。
    frameMaxWidth: "420px",
    overlayPadding: "16px",
    // 本人から預かった新しい背景画像（1024×1536px）を実測して求めた値を%に変換したもの。
    layout: {
      thumb: { left: 9.77, top: 26.76, width: 80.37, height: 31.64 },
      mvHotspot: { left: 21.09, top: 77.6, width: 58.3, height: 8.66 },
      seenHotspot: { left: 21.09, top: 89.39, width: 58.3, height: 8.14 },
    },
  },
];

function buildSeenStorageKey(playerKeyPrefix, celebrationId) {
  return `equalLoveIntroQuiz.${playerKeyPrefix}seenCelebration.${celebrationId}`;
}

// 【2026-08-24改訂・本人指示】以前はlocalStorageで永久に既読管理していたが、
// 「アプリを閉じて開き直したら、同じお祝い期間中はまた表示したい」という指示に合わせて
// sessionStorageに変更した。sessionStorageは今の起動（タブ／PWAセッション）を閉じると
// 自動的に消えるため、「見た！」は「この起動中だけ非表示にする」という意味になる。
function isCelebrationSeen(playerKeyPrefix, celebrationId) {
  try {
    return sessionStorage.getItem(buildSeenStorageKey(playerKeyPrefix, celebrationId)) === "true";
  } catch {
    // sessionStorageが使えない環境（プライベートブラウジング等）でも、アプリ自体は
    // 問題なく動き続けられるようにする。既読管理ができないだけで、他機能には影響しない。
    return false;
  }
}

function markCelebrationSeen(playerKeyPrefix, celebrationId) {
  try {
    sessionStorage.setItem(buildSeenStorageKey(playerKeyPrefix, celebrationId), "true");
  } catch {
    // 保存できなくても致命的ではない（次にお祝いを表示するか判定するときにまた出るだけ）
  }
}

// 曲データ（SONGS）とプレイヤー識別子から、今表示すべきお祝いを1件だけ返す
// （CELEBRATIONSの並び順どおり、条件を満たし未読の最初の1件）。
// songId未指定のエントリは曲データを一切見ず、未読であれば常に対象になる。
// songId指定のエントリは、対象曲が存在しない・センターが確認できていない（center未設定）・
// センターが対象メンバーと一致しない・この起動中に既に見た、のいずれかに該当すれば
// スキップする（＝呼び出し側は何もしなくてよい）。
export function findEligibleCelebration(songs, playerKeyPrefix) {
  for (const celebration of CELEBRATIONS) {
    if (celebration.songId) {
      const song = songs.find((s) => s.id === celebration.songId);
      if (!song) continue;
      if (celebration.centerMemberName && !song.center?.includes(celebration.centerMemberName)) continue;
    }
    if (isCelebrationSeen(playerKeyPrefix, celebration.id)) continue;
    return celebration;
  }
  return null;
}

// ---- 【2026-10-30追加・リニューアル第2段階】起動時に2枚続けて出ないようにする ----
// 以前は「見た！」を押すと、条件を満たす次のお祝いを続けて表示していた（大場花菜→夢の続き）。
// その結果、起動直後に「見た！」を2回押すまでホームを操作できず、ゲームを始めるのが遅れていた。
// 新しい決まり：
//   ・1回の起動（このタブ／PWA を開いている間。自動更新のリロードも含む）で表示するのは最大1件
//   ・どれを出すかは「一番長く表示していないもの」から順番（ローテーション）。同じものばかり出ない
//   ・お祝いそのもの（CELEBRATIONS・表示条件・期間中は毎回の起動で出る考え方）は変えない
//   ・起動直後がホーム以外（初回セットアップ・招待リンクで対戦画面など）なら、その起動中に
//     初めてホームへ来たときに出す（ゲームの途中には出さない）
const LAUNCH_SHOWN_KEY = "equalLoveIntroQuiz.celebrationShownThisLaunch";

function buildLastShownStorageKey(playerKeyPrefix, celebrationId) {
  return `equalLoveIntroQuiz.${playerKeyPrefix}celebrationLastShownAt.${celebrationId}`;
}

// 表示できる候補（条件を満たし、この起動中にまだ見ていないもの）を、CELEBRATIONS の並び順で返す
// list：調べるお祝い（省略時はすべて。起動時は autoShowOnLaunch のものだけを渡す）
export function listEligibleCelebrations(songs, playerKeyPrefix, list = CELEBRATIONS) {
  return list.filter((celebration) => {
    if (celebration.songId) {
      const song = songs.find((s) => s.id === celebration.songId);
      if (!song) return false;
      if (celebration.centerMemberName && !song.center?.includes(celebration.centerMemberName)) return false;
    }
    return !isCelebrationSeen(playerKeyPrefix, celebration.id);
  });
}

// 候補の中から、最後に表示した時刻（lastShownAtById：{ id: ミリ秒 }）が一番古いものを1件選ぶ純粋関数。
// 一度も表示していないもの（記録なし）を最優先し、同じなら並び順の早いもの。候補が無ければ null。
export function chooseCelebrationForLaunch(candidates, lastShownAtById = {}) {
  let chosen = null;
  let chosenTime = Infinity;
  for (const celebration of candidates) {
    const raw = lastShownAtById[celebration.id];
    const time = Number.isFinite(raw) ? raw : -Infinity;
    if (chosen === null || time < chosenTime) {
      chosen = celebration;
      chosenTime = time;
    }
  }
  return chosen;
}

function readLastShownAt(playerKeyPrefix, celebrationId) {
  try {
    const value = Number(localStorage.getItem(buildLastShownStorageKey(playerKeyPrefix, celebrationId)));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

function writeLastShownAt(playerKeyPrefix, celebrationId, nowMs) {
  try {
    localStorage.setItem(buildLastShownStorageKey(playerKeyPrefix, celebrationId), String(nowMs));
  } catch {
    // 保存できなくても、並び順どおりに出るだけで困らない
  }
}

export function hasShownCelebrationThisLaunch() {
  try {
    return sessionStorage.getItem(LAUNCH_SHOWN_KEY) === "true";
  } catch {
    return false;
  }
}

function markCelebrationShownThisLaunch() {
  try {
    sessionStorage.setItem(LAUNCH_SHOWN_KEY, "true");
  } catch {
    // 保存できない環境では、このページを開いている間だけ下の変数で防ぐ
  }
  shownThisPageLoad = true;
}
let shownThisPageLoad = false;

// テスト用：起動ごとの記録を消す
export function resetCelebrationLaunchStateForTest() {
  shownThisPageLoad = false;
  try {
    sessionStorage.removeItem(LAUNCH_SHOWN_KEY);
  } catch {
    // 何もしない
  }
}

// この起動で表示するお祝いを1件選ぶ（すでにこの起動で1件出していれば null）
// 【2026-11-25改訂・本人の依頼】起動時に自動で出すのは、autoShowOnLaunch: true のお祝いだけ。
// 今の2件（はなちゃんセンター・夢の続き）は false＝起動時には出さない（初めての人・前から使っている人・アップデートの後も）。
// お祝いそのものは消さず、記念ポップアップ一覧（showCelebrationFromArchive）から本人の意思で見返せる。
// 新しいお祝いを足すときも、本人が希望しない限り autoShowOnLaunch は false にする。
// options.entries：テスト用（並び順・ローテーションの決まりを、ダミーのお祝いで確かめる）
export function isLaunchAutoShow(celebration) {
  return celebration?.autoShowOnLaunch === true;
}

export function pickLaunchCelebration(songs, playerKeyPrefix, { entries = null } = {}) {
  if (shownThisPageLoad || hasShownCelebrationThisLaunch()) return null;
  const candidates = listEligibleCelebrations(songs, playerKeyPrefix, entries ?? CELEBRATIONS.filter(isLaunchAutoShow));
  const lastShownAtById = {};
  candidates.forEach((celebration) => {
    lastShownAtById[celebration.id] = readLastShownAt(playerKeyPrefix, celebration.id);
  });
  return chooseCelebrationForLaunch(candidates, lastShownAtById);
}

// お祝い表示中は、背後のホーム画面を完全に操作不能にする（本人指示）。
// オーバーレイ自体は.modal-overlay（position:fixed; inset:0、17-17章のセーフエリア対策込みで
// css/style.cssの.modal-overlay.celebration-overlay参照）で背後のクリック・タップを
// 塞いでいるが、ページ本体（body）がビューポートより縦に長い場合、オーバーレイの上での
// スワイプ操作でオーバーレイの「後ろ側」のページがスクロールしてしまうことがあるため、
// 表示中はbodyの位置を固定してスクロールできないようにし、閉じたら元の位置に戻す。
// js/lyricsFullscreen.jsのlockBodyScroll()と同じ、実機でも実績のある構成
// （17-16章の調査で、この方式自体は原因ではないと確認済み）。
let lockedScrollY = 0;
let isBackgroundScrollLocked = false;

// 【2026-08-26追記・17-18章】17-17章のenv(safe-area-inset-bottom)対策を実機で確認したところ、
// 白い帯の見え方が変化しなかった。本人と実機の実測値（オーバーレイはwindow.innerHeightまで
// 完全に届いている）から検討した結果、この白い帯はDOM要素（オーバーレイ・body）の
// 「範囲が足りない」問題ではなく、iOS standalone PWAのホームインジケーター側セーフエリアを、
// WebKitがhtml/bodyのレイアウト・サイズ計算そのものとは別枠で、html要素の背景色だけを
// 敷き詰めて描画する仕組みになっている（＝position:fixedの要素やCSSのheight/inset計算が
// 原理的に届かない領域がある）ためだと判断した。この領域へ実際のホーム画面・オーバーレイの
// 内容を描画することはWebKit側の制約上できないため、「無地の白」ではなく「お祝い表示中の
// 半透明オーバーレイをこの端末の通常の背景色の上に重ねたときと近い色」を、お祝い表示中だけ
// html・bodyの背景として一時的に敷くことで、白い帯が完全に浮かないようにする
// （本人指示：完全再現できないなら、違和感のない色へのfallbackで良い）。
// rgba(20, 40, 60, 0.55)（.celebration-overlayの背景）を、通常時の背景グラデーションの
// 終点寄りの色（css/style.cssの--color-background-end: #dff2ff）の上に重ねた場合の
// 近似値を採用している（正確な合成値である必要はなく、見た目の違和感を減らす目的のため）。
const SAFE_AREA_FALLBACK_BACKGROUND = "#6f8394";

function lockBackgroundScroll() {
  if (isBackgroundScrollLocked) {
    return; // 連続表示（大場花菜→夢の続き）の間、bodyの二重ロックはしない
  }
  isBackgroundScrollLocked = true;
  lockedScrollY = window.scrollY;
  document.body.style.position = "fixed";
  document.body.style.top = `-${lockedScrollY}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.overflow = "hidden";
  document.documentElement.style.background = SAFE_AREA_FALLBACK_BACKGROUND;
  document.body.style.background = SAFE_AREA_FALLBACK_BACKGROUND;
}

function unlockBackgroundScroll() {
  if (!isBackgroundScrollLocked) return;
  isBackgroundScrollLocked = false;
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.right = "";
  document.body.style.overflow = "";
  document.documentElement.style.background = "";
  document.body.style.background = "";
  window.scrollTo(0, lockedScrollY);
}

// %指定の矩形（{left, top, width, height}）を要素へインラインstyleとして適用する。
function applyLayoutRect(element, rect) {
  element.style.left = `${rect.left}%`;
  element.style.top = `${rect.top}%`;
  element.style.width = `${rect.width}%`;
  element.style.height = `${rect.height}%`;
}

// 指定のお祝いの内容をオーバーレイへ反映して表示する（内部ヘルパー）。
function renderCelebration(celebration, playerKeyPrefix, elements) {
  elements.overlay.dataset.celebrationId = celebration.id;
  elements.overlay.dataset.playerKeyPrefix = playerKeyPrefix;
  elements.overlay.setAttribute("aria-label", celebration.ariaLabel);
  elements.bgImage.src = celebration.backgroundImageSrc;
  elements.bgImage.alt = celebration.ariaLabel;

  // カードの最大幅・オーバーレイの余白を、画像の縦横比に合わせて調整する
  // （2026-08-25追加。縦長・横長どちらの画像でも、伸縮・トリミングせず画面幅を
  // 最大限活かせるようにするため。値はcelebration.frameMaxWidth/overlayPaddingが無ければ
  // CSSの既定値（420px／16px）を使う）。
  const frameElement = elements.overlay.querySelector(".celebration-frame");
  frameElement.style.maxWidth = celebration.frameMaxWidth ?? "420px";
  elements.overlay.style.padding = celebration.overlayPadding ?? "16px";

  // 「MVを見る」領域・サムネイル自体のタップの両方から同じ公式MVへ移動できるようにする
  // （本人指示・2026-08-24）。
  elements.mvButton.href = celebration.youtubeUrl;
  elements.thumbLink.href = celebration.youtubeUrl;
  elements.mvButton.setAttribute("aria-label", "MVを見る");
  elements.thumbLink.setAttribute("aria-label", "MVを見る");

  applyLayoutRect(elements.thumbLink, celebration.layout.thumb);
  applyLayoutRect(elements.mvButton, celebration.layout.mvHotspot);
  applyLayoutRect(elements.seenButton, celebration.layout.seenHotspot);

  // MVサムネイルはYouTube側のURLをそのまま参照するだけで、アプリ側には一切保存しない。
  // 【2026-08-26追記】まず上下に黒帯の入らない高解像度版（maxresdefault.jpg、1280×720の
  // 16:9）を試し、その動画に用意されていない場合（YouTube側でmaxresdefaultが生成されない
  // 動画もある）だけ、必ず存在する標準解像度（hqdefault.jpg、480×360の4:3、動画によっては
  // 上下に黒帯が入る）へ自動的に切り替える。黒帯が入っても表示自体は今までどおり成立する
  // ため、実害はない安全なフォールバック。どちらも読み込みに失敗した場合（オフライン等）は
  // 非表示にし、背景画像の点線枠だけが見える状態にする。
  // 【v467 pp14】YouTube の機能に同意する前は、MV の画像を YouTube から読まない（点線の枠だけ。［MVを見る］はそのまま押せる）。
  //   動画 ID はアプリのデータ（自分たちの登録）だが、画像を読むのは YouTube への通信のため
  if (!canLoadYoutubeMedia()) {
    elements.thumbImage.onerror = null;
    elements.thumbImage.onload = null;
    elements.thumbImage.removeAttribute("src");
    elements.thumbImage.hidden = true;
    elements.overlay.hidden = false;
    lockBackgroundScroll();
    return;
  }
  elements.thumbImage.hidden = false;
  elements.thumbImage.dataset.triedFallback = "false";
  const fallbackToHqDefault = () => {
    if (elements.thumbImage.dataset.triedFallback === "true") {
      elements.thumbImage.hidden = true; // hqdefaultも失敗した場合だけ非表示にする
      return;
    }
    elements.thumbImage.dataset.triedFallback = "true";
    elements.thumbImage.src = `https://img.youtube.com/vi/${celebration.youtubeVideoId}/hqdefault.jpg`;
  };
  elements.thumbImage.onerror = fallbackToHqDefault;
  // 【重要】maxresdefault.jpgが用意されていない動画では、YouTube側が404ではなく
  // 120×90のグレーのプレースホルダー画像をHTTP 200で返すことがある（onerrorが発火しない）。
  // 読み込み後に極端に小さい場合はプレースホルダーとみなし、hqdefaultへ切り替える。
  elements.thumbImage.onload = () => {
    if (elements.thumbImage.dataset.triedFallback === "false" && elements.thumbImage.naturalWidth <= 120) {
      fallbackToHqDefault();
    }
  };
  elements.thumbImage.src = `https://img.youtube.com/vi/${celebration.youtubeVideoId}/maxresdefault.jpg`;

  elements.overlay.hidden = false;
  lockBackgroundScroll();
}

// elements: { overlay, bgImage, thumbLink, thumbImage, mvButton, seenButton }
// songs: SONGS配列（2026-10-30以降は続けて表示しないため使っていないが、呼び出し側との互換のため引数は残す）。
export function initCenterCelebration(elements, songs) {
  elements.seenButton.addEventListener("click", () => {
    // 【2026-11-XX追加・本人指示：無音ボタンの洗い出し】「見た！」は他の画面のボタンと
    // 同じUI_CLICK相当のSEを鳴らす（他の起動時ポップアップの閉じるボタンと揃える）。
    playSfx(SFX_EVENTS.UI_CLICK);
    const celebrationId = elements.overlay.dataset.celebrationId;
    const playerKeyPrefix = elements.overlay.dataset.playerKeyPrefix;
    // 【2026-11-25】記念ポップアップ一覧から開いたとき：既読・起動時の記録を変えずに閉じて、一覧へ戻る
    if (elements.overlay.dataset.mode === "archive") {
      elements.overlay.hidden = true;
      delete elements.overlay.dataset.mode;
      unlockBackgroundScroll();
      const onClose = archiveCloseHandler;
      archiveCloseHandler = null;
      onClose?.();
      return;
    }
    if (celebrationId) {
      markCelebrationSeen(playerKeyPrefix, celebrationId);
    }

    // 【2026-10-30改訂】以前はここで次のお祝いを続けて表示していたが、起動直後に2枚続くと
    // ゲームを始めるまでに「見た！」を2回押す必要があったため、1回の起動で1件だけにした
    // （残りのお祝いは次の起動で順番に出る。上の pickLaunchCelebration 参照）。
    elements.overlay.hidden = true;
    unlockBackgroundScroll();
  });
}

// 表示条件を満たしていれば、実際にポップアップを組み立てて表示する。
// 満たしていなければ何もしない（呼び出し側は条件分岐を書かなくてよい）。
// 戻り値：表示したら true、表示しなかったら false（テストで確認しやすくするため）。
// options.enabled：ポップアップ表示スイッチ（既定値は CELEBRATION_POPUPS_ENABLED かつ端末で非表示に
// していないこと）。テストから true/false を明示して渡せるようにしてある。
export function showCenterCelebrationIfEligible(songs, playerKeyPrefix, elements,
  { enabled = CELEBRATION_POPUPS_ENABLED && !isCelebrationSuppressed() } = {}) {
  if (!enabled) return false; // ポートフォリオ撮影用に非表示にしている端末：何も表示せず、通常のホーム画面へ
  // 【2026-10-30改訂】1回の起動で1件だけ・一番長く表示していないものから（pickLaunchCelebration）
  const celebration = pickLaunchCelebration(songs, playerKeyPrefix);
  if (!celebration) return false;
  markCelebrationShownThisLaunch();
  writeLastShownAt(playerKeyPrefix, celebration.id, Date.now());
  renderCelebration(celebration, playerKeyPrefix, elements);
  return true;
}

// ---- 【2026-11-25新設・本人の依頼】記念ポップアップ一覧（アーカイブ） ----
// 起動時には出さなくなったお祝いを、利用者が自分の意思で見返すための入口（js/celebrationArchiveScreen.js）。
// 新しいお祝いを足すときは、CELEBRATIONS に1件足して title・description・archive（visible・order）を書くだけで一覧に出る。
let archiveCloseHandler = null;

// 一覧に出すお祝い（archive.visible のもの、archive.order の順）。画面に出すのに必要な項目だけを返す
export function listCelebrationArchive() {
  return CELEBRATIONS.filter((celebration) => celebration.archive?.visible)
    .slice()
    .sort((a, b) => (a.archive.order ?? 0) - (b.archive.order ?? 0))
    .map((celebration) => ({
      id: celebration.id,
      title: celebration.title ?? celebration.ariaLabel,
      description: celebration.description ?? "",
      imageSrc: celebration.backgroundImageSrc,
      youtubeUrl: celebration.youtubeUrl,
      autoShowOnLaunch: isLaunchAutoShow(celebration),
    }));
}

// 一覧から1件を開く。既読（sessionStorage）・起動時の記録（celebrationLastShownAt・この起動で出したか）は変えない。
// options.onClose：「見た！」（閉じる）を押したとき（一覧へ戻す）。戻り値：開けたら true
export function showCelebrationFromArchive(celebrationId, elements, { onClose = null } = {}) {
  const celebration = CELEBRATIONS.find((entry) => entry.id === celebrationId && entry.archive?.visible);
  if (!celebration || !elements?.overlay) return false;
  archiveCloseHandler = onClose;
  renderCelebration(celebration, elements.overlay.dataset.playerKeyPrefix ?? "", elements);
  elements.overlay.dataset.mode = "archive";
  return true;
}
