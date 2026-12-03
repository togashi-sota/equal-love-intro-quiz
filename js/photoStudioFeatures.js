// 推しフォトスタジオの「出す機能」の設定（2026-12-03新設・第2段階）。ここを1か所変えるだけで、入口ごと出さなくできる。
// video：動画を飾る・動くフォトカード・動画から1コマ（js/photoStudioVideo.js）。false にすると、トップの［動画を飾る］・
//        アルバムの動画の作品・ストーリーの中の動画を出さない（保存してある動画のデータは消さない）。
// story：推し活ストーリー（js/photoStudioStory.js）。
// 動画の機能が安全に完成しなかったときは、video を false にして写真の機能だけを公開できる。
export const PHOTO_STUDIO_FEATURES = Object.freeze({
  video: true,
  story: true,
});
