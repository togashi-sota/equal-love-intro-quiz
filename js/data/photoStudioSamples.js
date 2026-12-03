// 推しフォトスタジオの「フレームの見本」に使う写真の一覧（2026-12-03新設）。
// Wikimedia Commons の、使用条件が自由な本物の写真（CC0・パブリックドメイン・CC BY だけ。人の顔が写っていないもの）。
// 画像は assets/samples/ に置き（外のサイトから読み込まない）、見本の近くと「このモードについて」に出典（作者・ライセンス・元のページ）を出す。
// CC BY は作者名とライセンスの表示が必須。一覧が空・画像が読めないときは、アプリの中で描いたイラストの見本に戻る（js/photoStudioSamples.js）。
// 形：{ file（アプリの中の場所）, title（何の写真か）, author, license（例："CC BY 4.0"）, licenseUrl, sourceUrl（Commons のページ）, width, height }
// 【2026-12-04】取りまとめ役が集めた10枚（C:\EqualLove-ai-lab\images\commons\MANIFEST.json）から、軽い2枚だけを入れた（合計 約180KB）。
// 1枚目（ステージの照明・38KB）は Service Worker の事前保存に入れる（オフラインでも見本が出る）。2枚目は開いたときだけ読む（読めなければイラスト）。
export const PHOTO_STUDIO_SAMPLES = [
  {"file": "assets/samples/stage_pink_purple_waiting.jpg", "use": "stage", "title": "Waiting for the concert to start (Unsplash)", "author": "Laura Wielo laurawielo", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en", "sourceUrl": "https://commons.wikimedia.org/wiki/File:Waiting_for_the_concert_to_start_(Unsplash).jpg", "width": 960, "height": 640},
  {"file": "assets/samples/venue_k_arena_yokohama_night.jpg", "use": "venue", "title": "K-Arena Yokohama (night scene) 01", "author": "NEO-NEED", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en", "sourceUrl": "https://commons.wikimedia.org/wiki/File:K-Arena_Yokohama_(night_scene)_01.jpg", "width": 960, "height": 719},
];
