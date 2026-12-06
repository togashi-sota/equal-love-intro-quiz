// 推しフォトスタジオの入口（2026-12-03新設）。main.js が起動時に読み込む小さなファイル。
//
// 写真の仕組み（画面・IndexedDB・画像の処理・フレーム）は、本人が開いたときに初めて読み込む（import()。js/photoStudioScreen.js とその仲間）。
// 起動を重くしないため、ここでは入口のボタンと［戻る］だけをつなぐ。聖地巡礼の入口（js/seichiPhotoEntry.js）と同じ形。
// 写真はこの端末の中（IndexedDB）だけ。Firebase・外部のサーバーには送らない。

let context = null;
let modulePromise = null;
let screenModule = null;

// ctx：{ elements: { screen, content, title, backButton, homeLink }, navigate, playClickSound, playBackSound, onScreenChange,
//   テスト用（省略すると本物）：loadScreen（画面のモジュールを読む関数）・store }
export function initPhotoStudioEntry(ctx) {
  context = ctx;
  modulePromise = null;
  screenModule = null;
  ctx.elements?.homeLink?.addEventListener("click", () => openPhotoStudio("top"));
  ctx.elements?.backButton?.addEventListener("click", () => {
    if (screenModule) screenModule.goBackInPhotoStudio();
    else {
      ctx.playBackSound?.();
      ctx.navigate("start");
    }
  });
}

function loadScreenModule() {
  if (!modulePromise) {
    const load = context.loadScreen ?? (() => import("./photoStudioScreen.js"));
    modulePromise = load()
      .then((module) => {
        module.initPhotoStudioScreen(context);
        screenModule = module;
        return module;
      })
      .catch((error) => {
        modulePromise = null; // 次に押したとき、もう一度読み込む
        throw error;
      });
  }
  return modulePromise;
}

// mode：top ／ album ／ decorate（args.file：選んだ写真）／ work（args.workId）
// 【v437・CONTRACTS A】create：ほかの画面から「入力済み」で開く。
//   openPhotoStudio("create", { source: "seichi" | "live" | "qa" | "album" | "home",
//                               template: "seichi-card" | "live-card" | "oshi-card" | "matome" | "goods-card" | null,
//                               photo: { kind: "seichi-photo", id } | null,   // 聖地巡礼の写真は読むだけ（保存するまで複製しない）
//                               fields: { title, placeName, spotId, workTitle, songTitle, date, liveId, liveTitle, venue, memberIds } })
//   写真が渡されていなければ「写真を選ぶ」画面（そのデザインの見本つき）→ 選ぶとすぐ完成イメージ。［戻る］で呼んだ画面へ帰る。
//   戻り値：開けたら true、読み込めなかったら false（呼ぶ側は今までの動きに戻す）
// 【v437 統合】"create" に対応している印。聖地巡礼の画面（seichiPhotoScreen.js の decorateMine）は、
//   この印があるときだけ "create" で開く（印が無い古い版のフォトスタジオではトップが出てしまうため）。
export const PHOTO_STUDIO_CREATE_READY = true;
// 【v440 11章】ほかの画面から「その公演・場所のアルバム」を開ける印（無い古い版では、呼ぶ側はボタンを出さない）。
//   openPhotoStudio("album", { live: { liveId, title, date, venue } })   … その公演の写真・動画だけ。［＋ 追加］で入れると公演名が入る
//   openPhotoStudio("album", { spot: { spotId, name } })                 … その聖地の写真・動画だけ。［＋ 追加］で入れると場所の名前が入る
//   openPhotoStudio("seichiPick", { spotId })                            … 聖地巡礼で撮ったその場所の写真（飾る・アルバムへ）
//   どれも［戻る］で呼んだ画面へ帰る。写真を選ぶまで何も保存しない
export const PHOTO_STUDIO_ALBUM_LINK_READY = true;

function showLoading() {
  const { content, title } = context.elements ?? {};
  if (!content) return;
  if (title) title.textContent = "推しフォトスタジオ";
  const box = document.createElement("div");
  box.className = "ps-loading";
  box.id = "ps-loading";
  box.setAttribute("role", "status");
  const text = document.createElement("p");
  text.className = "ps-loading-text";
  text.textContent = "写真の画面を読み込んでいます…";
  // 骨組み（アルバム・飾る・再生の3つの入口の形）
  box.append(text, ...["is-tall", "", ""].map((size) => Object.assign(document.createElement("span"), { className: `ps-loading-card ${size}`.trim() })));
  content.replaceChildren(box);
  context.navigate("photoStudio");
}

export async function openPhotoStudio(mode = "top", args = {}) {
  if (!context) return false;
  const from = document.body.dataset.screen || "start";
  // 【v438】先に画面の部品を読み始めてから効果音（初めての効果音は準備に時間がかかる端末があるので、待ち時間を重ねる）
  const loading = loadScreenModule();
  context.playClickSound?.();
  // 【v441】初めて開くときは、読み終わるまで「読み込んでいます」を出して先に画面を移す（前：真っ白で、押せていないように見えた。初見レビュー）
  if (!screenModule) showLoading();
  try {
    const module = await loading;
    module.openPhotoStudioScreen(mode, args, { from });
    return true;
  } catch (error) {
    console.error("[フォトスタジオ] 画面を読み込めませんでした", error);
    const { content, title } = context.elements ?? {};
    if (title) title.textContent = "推しフォトスタジオ";
    if (content) {
      const message = document.createElement("p");
      message.className = "ps-notice ps-notice--warn";
      message.textContent = "フォトスタジオを読み込めませんでした。通信できる所で、アプリを開き直してください。";
      content.replaceChildren(message);
    }
    context.navigate("photoStudio");
    return false;
  }
}
