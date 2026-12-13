// 質問AI：アプリの使い方の言葉のまとまり（js/data/qaFeatureIndex.js の QA_FEATURE_WORDS）を、正規表現の文字に広げる（2026-12-14 v447 appguide 新設）。DOM に触れない。
// 「@写真」→「(?:写真|しゃしん|画像|…)」。機能の索引（js/qaFeatureFacts.js）と使い方の案内の重み（js/qaAppGuide.js）の両方で使う。
import { QA_FEATURE_WORDS } from "./data/qaFeatureIndex.js";

// 知らない名前はそのまま残す（tests/qaFeatureIndex.test.js が知らない名前を見つける）
export function expandFeatureWords(source) {
  return String(source).replace(/@([^|()[\]{}.?*+\\!@$^]+)/g, (whole, name) => (QA_FEATURE_WORDS[name] ? `(?:${QA_FEATURE_WORDS[name]})` : whole));
}
// 広げた文字に、知らない「@名前」が残っていないか（テスト用）
export const unknownFeatureWords = (source) => [...String(source).matchAll(/@([^|()[\]{}.?*+\\!@$^]+)/g)].map((hit) => hit[1]).filter((name) => !QA_FEATURE_WORDS[name]);
