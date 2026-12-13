// 【v446 verify】確かめ役のテスト（2026-12-14）。
// 1. 聖地の複数選択：分類の中は「または」・分類の間は「かつ」・重複なし（期待値は、区分の決まりを書き直した別の数え方で出す）
// 2. オリジナル問題のセット：保存できなかったときに画面が「保存しました」と出さない（main.js のつなぎ方）
// 3. 写真のバックアップ：いちばん古い形（v1・ストーリーやアルバムの欄が無い）を読める・今ある作品を消さない・2回戻しても増えない
import { assertEqual } from "./test-utils.js";
import { buildSeichiIndex, filterSeichiEntries, selectedSeichiSections, describeSeichiFilters } from "../js/seichiModel.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { createPhotoStudioStore, createMemoryStudioBackend } from "../js/photoStudioStore.js";
import { buildStudioBackupBlob, restoreStudioBackup } from "../js/photoStudioBackup.js";

// ---- 1. 聖地の複数選択 ----
// 区分の決まり（js/seichiSchema.js の SEICHI_SECTIONS）を、ここで別に書き直したもの。アプリの sectionIdsOf は使わない
const KINDS = { mv: ["mv", "ad", "drama", "photobook"], media: ["tv", "youtube", "radio", "bonus-video"], sns: ["sns", "magazine"], live: ["live", "event"], collab: ["collab", "exhibition"] };
const FOOD = ["restaurant", "cafe", "shop", "sightseeing", "onsen"];
const postsOf = (a) => [a.post, ...(Array.isArray(a.posts) ? a.posts : [])].filter((p) => p && typeof p === "object");
const linked = (entry, platform) => entry.appearances.some((a) => postsOf(a).some((p) => p.platform === platform && p.url));
function inSection(entry, id) {
  if (id === "food") return FOOD.includes(entry.spot.category);
  if (id === "mv") return entry.appearances.some((a) => KINDS.mv.includes(a.kind) && a.evidenceKind !== "credit-only" && a.evidenceKind !== "interview");
  // 【v447 seichi】本人SNS・訪問地は SNS・雑誌の登場がある場所だけ（公式の投稿リンクがあるだけのライブ会場などは入れない）
  if (id === "sns") return entry.appearances.some((a) => KINDS.sns.includes(a.kind));
  return entry.appearances.some((a) => KINDS[id].includes(a.kind));
}
function expectedIds(index, { sections = [], platforms = [], prefecture = "", status = "" }) {
  let ids = index.entries.map((e) => e.id);
  if (sections.length) {
    const union = new Set();
    sections.forEach((id) => {
      index.entries.forEach((e) => {
        if (inSection(e, id)) union.add(e.id);
      });
    });
    ids = ids.filter((id) => union.has(id));
  }
  // 【v447 seichi】SNS の投稿へのリンクは区分とは別の条件（かつ）
  if (platforms.length) ids = ids.filter((id) => platforms.some((p) => linked(index.byId.get(id), p)));
  if (prefecture) ids = ids.filter((id) => index.byId.get(id).spot.prefecture === prefecture);
  if (status) ids = ids.filter((id) => index.byId.get(id).spot.status === status);
  return ids.sort();
}

function runSeichiMultiSelectTests() {
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
  const cases = [
    { sections: ["mv"] },
    { sections: ["mv", "food"] },
    { sections: ["food", "live", "collab"] },
    { sections: ["food", "live"], prefecture: "東京都" },
    { sections: ["food", "live"], prefecture: "東京都", status: "confirmed" },
    { sections: ["sns"], platforms: ["instagram", "x"] },
    { sections: ["sns", "mv"], platforms: ["x"] },
    { sections: ["media", "sns", "mv", "food", "live", "collab"] },
  ];
  cases.forEach((c) => {
    const got = filterSeichiEntries(index, { sections: c.sections, snsPlatforms: c.platforms ?? [], prefecture: c.prefecture ?? "", status: c.status ?? "all" });
    const ids = got.map((e) => e.id);
    const label = `${c.sections.join("+")}${c.platforms ? `（${c.platforms.join("+")}）` : ""}${c.prefecture ? `×${c.prefecture}` : ""}${c.status ? `×${c.status}` : ""}`;
    assertEqual([ids.length, new Set(ids).size], [expectedIds(index, c).length, ids.length], `【v446 verify】聖地の複数選択 ${label}：別の数え方と同じ件数・重複なし`);
    assertEqual([...ids].sort(), expectedIds(index, c), `【v446 verify】聖地の複数選択 ${label}：同じ場所`);
  });
  // 6つ全部を選んでも全件を超えない（重複して数えない）・選んだ順で結果が変わらない
  const ab = filterSeichiEntries(index, { sections: ["food", "mv"] }).map((e) => e.id);
  const ba = filterSeichiEntries(index, { sections: ["mv", "food"] }).map((e) => e.id);
  assertEqual(ab, ba, "【v446 verify】選んだ順（飲食→MV／MV→飲食）で結果は同じ");
  assertEqual(selectedSeichiSections({ sections: ["food", "mv", "food", "nope"] }), ["mv", "food"], "【v446 verify】同じ区分を2回入れても1つ・知らない値は捨てる");
  // 帯の札：本人SNS をほかの区分と一緒に選び SNS の投稿でも絞ったときは、投稿の条件が本人SNS だけにかかると読めるように
  // 【v447 seichi】SNS の投稿は区分とは別の条件（かつ）になったので、いつも別の札
  assertEqual(describeSeichiFilters({ sections: ["mv", "sns"], snsPlatforms: ["x"] }), ["MV・写真集の撮影地 または 本人SNS・訪問地", "X の投稿"], "【v447 seichi】帯の札：X の投稿は別の札（区分の全部にかかる）");
  assertEqual(describeSeichiFilters({ sections: ["sns"], snsPlatforms: ["x"] }), ["本人SNS・訪問地", "X の投稿"], "【v446 verify】帯の札：本人SNS だけのときは今までどおり2つ");
  assertEqual(describeSeichiFilters({ sections: ["mv", "sns"] }), ["MV・写真集の撮影地 または 本人SNS・訪問地"], "【v446 verify】帯の札：SNS の投稿で絞っていなければ今までどおり");
}

// ---- 2. オリジナル問題のセット：保存の失敗を成功と出さない（main.js のつなぎ方） ----
async function runPresetSaveWiringTests() {
  const main = await (await fetch("./js/main.js", { cache: "no-store" })).text();
  const onSave = main.slice(main.indexOf("onSave: (presetData) => {"), main.indexOf("onUpdate: (id, presetData) => {"));
  assertEqual(/if \(!saveNewPreset\(presetData\)\) \{\s*showCustomQuizSaveError\(\);\s*return;/.test(onSave), true, "【v446 verify】セットを保存できなかったら、一覧へ移らず「保存できませんでした」を出す");
  assertEqual(onSave.indexOf("showCustomQuizSaveError") < onSave.indexOf("を保存しました"), true, "【v446 verify】「保存しました」は保存できたときだけ");
  const onUpdate = main.slice(main.indexOf("onUpdate: (id, presetData) => {"), main.indexOf("onDelete: (id) => {"));
  assertEqual(/if \(!updatePreset\(id, presetData\)\) \{\s*showCustomQuizSaveError\(\);/.test(onUpdate), true, "【v446 verify】上書き保存できなかったら「更新しました」と出さない");
}

// ---- 3. 写真のバックアップ：古い形・今のデータを失わない ----
async function solidBlob(width, height, color) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

async function runPhotoBackupCompatTests() {
  const thumb = await solidBlob(40, 40, "#ff0000");
  const render = { thumb, thumbWidth: 40, thumbHeight: 40 };
  const source = createPhotoStudioStore(createMemoryStudioBackend());
  const a = { blob: await solidBlob(200, 150, "#00ff00"), thumb, width: 200, height: 150, hash: "s-v446old0001" };
  const b = { blob: await solidBlob(150, 200, "#0000ff"), thumb, width: 150, height: 200, hash: "s-v446old0002" };
  const w1 = (await source.addWork({ settings: {}, title: "古い1" }, [a], render)).work;
  const w2 = (await source.addWork({ settings: {}, title: "古い2" }, [b], render)).work;
  const text = await (await buildStudioBackupBlob(source)).blob.text();
  // いちばん古い形（2026-12-03 の v1）：見出しに format・version・exportedAt・note だけ（アルバム・ストーリー・数の欄が無い）
  const lines = text.split("\n");
  const head = JSON.parse(`${lines[0].slice(0, -`,"photos":[`.length)}}`);
  const oldHead = { format: head.format, version: 1, exportedAt: head.exportedAt, note: head.note };
  const oldText = [`${JSON.stringify(oldHead).slice(0, -1)},"photos":[`, ...lines.slice(1)].join("\n");
  const oldFile = new File([oldText], "old.json", { type: "application/json" });

  // 今の端末にはすでに別の作品がある → 戻しても消えない（足すだけ）
  const target = createPhotoStudioStore(createMemoryStudioBackend());
  const mine = (await target.addWork({ settings: {}, title: "今の端末の作品" }, [{ blob: await solidBlob(100, 100, "#ffff00"), thumb, width: 100, height: 100, hash: "s-v446mine001" }], render)).work;
  const first = await restoreStudioBackup(oldFile, target);
  const titles = (await target.listWorks()).map((w) => w.title).sort();
  assertEqual([first.photosAdded, first.worksAdded, first.albumsAdded, first.storiesAdded], [2, 2, 0, 0], "【v446 verify】古い形（v1・アルバム／ストーリーの欄なし）の写真バックアップを読める");
  assertEqual(titles, ["今の端末の作品", "古い1", "古い2"].sort(), "【v446 verify】戻しても今の端末の作品は消えない（足すだけ）");
  const again = await restoreStudioBackup(oldFile, target);
  assertEqual([again.worksAdded, (await target.listWorks()).length, (await target.listPhotos()).length], [0, 3, 3], "【v446 verify】同じバックアップを2回戻しても増えない");
  assertEqual(Boolean(await target.getWork(mine.workId)) && Boolean(await target.getWork(w1.workId)) && Boolean(await target.getWork(w2.workId)), true, "【v446 verify】戻した後も、どの作品も開ける");

  // 新しいバックアップ（今の端末＋戻したもの）を別の端末に戻す → 前の3件が全部入る（新しいバックアップで前のデータを失わない）
  const newer = new File([(await buildStudioBackupBlob(target)).blob], "new.json", { type: "application/json" });
  const third = createPhotoStudioStore(createMemoryStudioBackend());
  const r3 = await restoreStudioBackup(newer, third);
  assertEqual([r3.worksAdded, (await third.listWorks()).length], [3, 3], "【v446 verify】新しいバックアップに、前に戻した作品も入っている");

  // 新しい版で作られたバックアップ（version 2 の JSON）は読まずに案内する（今の作品は変わらない）
  const future = new File([text.replace('"version":1', '"version":9')], "future.json", { type: "application/json" });
  let code = "";
  try {
    await restoreStudioBackup(future, third);
  } catch (error) {
    code = error.code;
  }
  assertEqual([code, (await third.listWorks()).length], ["version", 3], "【v446 verify】新しい版のバックアップは読まない・今の作品は変わらない");
}

export async function runVerifyV446Tests() {
  runSeichiMultiSelectTests();
  await runPresetSaveWiringTests();
  await runPhotoBackupCompatTests();
}
