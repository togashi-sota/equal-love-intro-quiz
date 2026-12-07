// 【2026-12-08 v444】聖地の追加調査（ファンのロケ地ブログの未登録の MV の場所）と写真の数え方のテスト
// 記録：C:\EqualLove-ai-lab\v444\seichi\NOTES.md・COUNTS.md
// ・足した 2 か所はファン調査による推定（fan-probable / fan-estimate）。公式の発表は無いので確認済みにしない
// ・公共施設・観光農園で、宿泊先・私生活の場所ではない。注意書き（中に入れる条件）がある
// ・ハウススタジオ（Palms 22）は載せない
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { validateSeichiData, looksLikeLodging, isFanSourceKind } from "../js/seichiSchema.js";
import { assertEqual } from "./test-utils.js";

const KNOWN = { songIds: SONGS.map((song) => song.id), memberIds: MEMBERS.map((member) => member.id), liveIds: LIVE_EVENTS.map((live) => live.id) };
const NEW_SPOT_IDS = ["tomiyama-iwai-community-center", "farmasea-garden-uraga"];
const NEW_APP_IDS = ["tomiyama-iwai-community-center--love", "farmasea-garden-uraga--yume-no-tsuzuki"];
const spotOf = (spotId) => SEICHI_SPOTS.find((spot) => spot.spotId === spotId);

function runDataTests() {
  console.log("--- v444 聖地の追加調査：取り込んだデータ ---");
  assertEqual(validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, KNOWN).errors, [], "検証のエラーが無い");
  const spots = NEW_SPOT_IDS.map(spotOf);
  const apps = NEW_APP_IDS.map((id) => SEICHI_APPEARANCES.find((item) => item.appearanceId === id));
  assertEqual([spots.every(Boolean), apps.every(Boolean)], [true, true], "v444 の新しい場所 2・登場 2 がデータにある");
  assertEqual(spots.every((spot) => spot.status === "fan-probable" && spot.confirmScope === "fan-estimate" && spot.visit === "ok" && Number.isFinite(spot.lat) && spot.cautions.length >= 2), true, "新しい場所はファン調査の推定・座標・注意書きがある");
  assertEqual(apps.every((item) => item.status === "fan-probable" && item.evidenceKind === "fan-research" && item.kind === "mv"), true, "新しい登場は MV のファン調査の推定（確認済みにしない）");
  assertEqual(apps.every((item) => item.sources.some((source) => isFanSourceKind(source.kind) && /^https:\/\/miruwz7\.blog\.jp\/archives\/\d+\.html$/.test(source.url))), true, "根拠のファンのロケ地ブログは記事ごとの URL");
  assertEqual(spots.every((spot) => spot.sources.some((source) => ["municipality", "facility"].includes(source.kind))), true, "場所の所在地・公開の条件は自治体・施設の公式で確かめた");
  assertEqual(spots.filter((spot) => looksLikeLodging(spot)).map((spot) => spot.spotId), [], "宿泊施設に見える名前の場所は無い");
  assertEqual(SEICHI_SPOTS.some((spot) => /Palms ?22/i.test(spot.name)), false, "ハウススタジオ（Palms 22）は載せない");
  assertEqual(spotOf("farmasea-garden-uraga").cautions.some((text) => text.includes("予約")), true, "農園はふだん非公開で、予約した果物狩りの日だけ入れると書いてある");
  assertEqual(apps.every((item) => !/v44\d|担当|取りまとめ/.test(`${item.evidence}${item.scene}`)), true, "利用者に見える文に調査の内部のメモが無い");
  assertEqual(NEW_SPOT_IDS.every((id) => SEICHI_SEARCH_SPOTS.some((row) => row.spotId === id || row.id === id || row[0] === id)), true, "検索のまとめにも新しい場所が入っている");
}

export async function runSeichiResearchV444Tests() {
  runDataTests();
}
