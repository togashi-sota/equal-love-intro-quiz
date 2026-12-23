// 【2026-12-23新設・v460 friends9・本人の実機報告（友だち「ぜんた」のカードだけ形が違う）】の回帰テスト。
// 久しぶりに戻ってきた人のカードが、ほかの人と違う形（名前だけの1行目・「❔ 通信不明（最終確認 36分前）」・
// 「#SGz1・同じ名／前の別プレイヤー」の補足の行）になっていた件。データは全部ここで作った合成のもの（実在の利用者のものではない）。
//
// 再現した形（記録にある事実をまねた形）：
//   ・同じ表示名のカードが2枚。新しいID（本人キーあり、称号はビギナー／チャレンジャーの3個）と、
//     2026-09-03 が最後の更新の古いID（本人キー〈2026-09-22 から〉もオンライン記録〈2026-09-04 から〉も無い形）
//   ・新しいIDのオンライン記録は、接続の印（true）が残ったまま、生存の記録が36分止まっている
// 確かめること：
//   A. 名前が同じだけでは、まとめない・隠さない（本人指示）。両方のカードが残る
//   B. カードは、ほかの人と同じ3行（名前の行・推し・称号）。印（#SGz1）は名前の横。補足の行は足さない
//   C. オンライン表示は短く（「⚫ 36分前」）、意味は読み上げと詳しい画面で正直に説明する。招待の対象にしない
//   D. 「別プレイヤー」と言い切らない（同じ人だと確かめる証拠が無いだけ）
//   E. 称号名と輪が出ないのは仕様（代表称号はエース以上、輪はイントロマスター以上）。データが欠けたせいではない
//   F. 古い版のアプリが書いた形（欠けた項目・古い値）でも壊れない。長く来ていない人・戻ってきた人の表示
//   G. 言葉の途中で折り返さない（切れ目の作り方）
//   H. 画面の配線（詳しい画面・CSS）と、Firebase に触れないこと
// Firebase には一切接続しない（純粋関数・DOM・ソースの構造だけを見る）。
import {
  collapseSamePlayerProfiles,
  annotateSameNameProfiles,
  dedupeProfilesByUid,
  buildProfileIdentityNote,
  buildProfileIdentityTag,
  buildProfileIdentityTagLabel,
  buildProfileIdentityDetail,
} from "../js/fanProfilesIdentity.js";
import {
  buildProfileCard,
  buildRepresentativeLabel,
  buildProfileDetailIdentityBlock,
  formatProfileUpdatedDate,
  splitTextAtPhraseBreaks,
} from "../js/fanProfileCard.js";
import { buildPresenceDisplay, classifyPresenceEntry } from "../js/presencePayloads.js";
import { normalizePublicProfileEntry } from "../js/publicProfilePayloads.js";
import { MEMBERS } from "../js/data/members.js";
import { assertEqual } from "./test-utils.js";

const NOW = Date.UTC(2026, 11, 23, 3, 0, 0);
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NEW_UID = "synthNewUid000000000000AAz1";
const OLD_UID = "synthOldUid000000000000BB33";
const FRIEND_UID = "synthFriend00000000000CCf9";
const VIEWER_UID = "synthViewer00000000000DDv0";

// 新しいID：今の版のアプリが書く形（本人キーあり）。称号はビギナー・チャレンジャーだけ
const newProfile = normalizePublicProfileEntry(NEW_UID, {
  schemaVersion: 1,
  displayName: "そらまめ",
  oshiMemberId: "otani-emiri",
  unlockedAchievementIds: ["intro_beginner", "intro_challenger", "outro_beginner"],
  hasNoMissMaster: false,
  hasEqualLoveMaster: false,
  hasEqualLoveComplete: false,
  identityKey: "k".repeat(64),
  updatedAt: NOW - 40 * MIN,
});
// 古いID：2026-09-03 の版が書いた形（本人キーなし・schemaVersion なし・称号の真偽値なし）
const oldProfile = normalizePublicProfileEntry(OLD_UID, {
  displayName: "そらまめ",
  oshiMemberId: "otani-emiri",
  unlockedAchievementIds: ["intro_beginner"],
  updatedAt: Date.UTC(2026, 8, 3, 3, 0, 0),
});
// ふつうの友だち（比べる相手）
const friendProfile = normalizePublicProfileEntry(FRIEND_UID, {
  displayName: "ゆう",
  oshiMemberId: "noguchi-iori",
  unlockedAchievementIds: ["intro_beginner", "intro_challenger", "intro_ace"],
  identityKey: "f".repeat(64),
  updatedAt: NOW - DAY,
});
const zombiePresence = { connections: { "-Osynthetic000000001": true }, lastSeen: NOW - 36 * MIN, isPlaying: false };
const friendPresence = { lastSeen: NOW - 3 * HOUR };

function buildView(profiles, myUid = VIEWER_UID) {
  const collapsed = collapseSamePlayerProfiles(dedupeProfilesByUid(profiles), { myUid });
  return annotateSameNameProfiles(collapsed.profiles);
}

function cardOf(element) {
  return element.classList.contains("fan-profile-card") ? element : element.querySelector(".fan-profile-card");
}

function bodyClassList(element) {
  return [...cardOf(element).querySelector(".fan-profile-card-body").children].map((child) => child.className);
}

function runNeverMergeByNameTests() {
  const view = buildView([newProfile, oldProfile, friendProfile]);
  assertEqual(view.map((p) => p.uid).sort(), [FRIEND_UID, NEW_UID, OLD_UID].sort(), "A1: 名前が同じ2枚（新しいIDと本人キーの無い古いID）は、まとめず両方残す");
  const byUid = Object.fromEntries(view.map((p) => [p.uid, p]));
  assertEqual([byUid[NEW_UID].sameNameSuffix, byUid[OLD_UID].sameNameSuffix, byUid[FRIEND_UID].sameNameSuffix], ["AAz1", "BB33", undefined], "A2: 同じ名前の2枚にだけ ID の末尾の印");
  assertEqual([byUid[NEW_UID].sameNameOtherSuffixes, byUid[OLD_UID].sameNameOtherSuffixes], [["BB33"], ["AAz1"]], "A3: 詳しい画面の説明に使う「ほかのカードの印」");
  assertEqual(byUid[NEW_UID].unverifiedSameAsUid, undefined, "A4: 古いカードに本人キーが無いので「以前のID？」にもならない（同じ人とも別の人とも決めない）");
  // 本人キーが同じでも、名前が同じなだけでは隠さない（隠すのは、端末の所有確認か対応表があるときだけ）
  const sameKey = buildView([newProfile, { ...oldProfile, identityKey: "k".repeat(64) }]);
  assertEqual(sameKey.length, 2, "A5: 本人キーと名前が同じでも隠さない（「以前のID？」と補足するだけ）");
}

function runCardShapeTests() {
  const view = buildView([newProfile, oldProfile, friendProfile]);
  const byUid = Object.fromEntries(view.map((p) => [p.uid, p]));
  const build = (profile, presenceEntry) =>
    buildProfileCard(profile, MEMBERS, null, { presenceEntry, onPlayInviteRequest: () => {}, myUid: VIEWER_UID, nowMs: NOW });
  const newCard = build(byUid[NEW_UID], zombiePresence);
  const oldCard = build(byUid[OLD_UID], null);
  const friendCard = build(byUid[FRIEND_UID], friendPresence);
  const shape = ["fan-profile-card-name-row", "fan-profile-card-oshi", "fan-profile-card-meta"];
  assertEqual(bodyClassList(newCard), shape, "B1: 戻ってきた人（新しいID）のカードも、ほかの人と同じ3行");
  assertEqual(bodyClassList(oldCard), shape, "B2: 古いIDのカードも同じ3行");
  assertEqual(bodyClassList(friendCard), shape, "B3: ふつうの友だちのカードは3行（比べる基準）");
  assertEqual(cardOf(newCard).querySelector(".fan-profile-card-identity-note"), null, "B4: 補足の行（以前の「#…・同じ名前の別プレイヤー」）は足さない");
  assertEqual(cardOf(newCard).querySelector(".fan-profile-card-id-tag")?.textContent, "#AAz1", "B5: ID の末尾は名前の横の小さな印");
  assertEqual(cardOf(newCard).querySelector(".fan-profile-card-id-tag")?.getAttribute("aria-label"), "ID の末尾 AAz1。同じ名前のカードがほかにもあります", "B6: 印の意味は読み上げで分かる");
  assertEqual(cardOf(friendCard).querySelector(".fan-profile-card-id-tag"), null, "B7: 名前がほかと重ならない人には印を付けない");
  // 名前の行の中身の順番：名前 → 印 → オンライン表示
  assertEqual(
    [...cardOf(newCard).querySelector(".fan-profile-card-name-row").children].map((child) => child.className.split(" ")[0]),
    ["fan-profile-card-name", "fan-profile-card-id-tag", "fan-profile-card-presence"],
    "B8: 名前の行は「名前・印・オンライン表示」の順"
  );
  assertEqual(cardOf(newCard).querySelector(".fan-profile-card-meta").textContent, "称号 3個", "B9: 称号の行は数だけ（下の E を参照）");
  // 自分のカード（同じ名前の人がいるとき）は「#…・あなた」
  const meView = buildView([newProfile, oldProfile], NEW_UID);
  const meCard = buildProfileCard(meView.find((p) => p.uid === NEW_UID), MEMBERS, null, { presenceEntry: zombiePresence, myUid: NEW_UID, nowMs: NOW });
  assertEqual(cardOf(meCard).querySelector(".fan-profile-card-id-tag")?.textContent, "#AAz1・あなた", "B10: 自分のカードの印は「#…・あなた」");
  assertEqual(bodyClassList(meCard), shape, "B11: 自分のカードも3行");
  // 自分の以前のIDらしいカード（本人キーと名前が同じ）は、今までどおり札＋補足の行（点線の枠で別物と分かるように）
  const candidateView = buildView([newProfile, { ...oldProfile, identityKey: "k".repeat(64) }], NEW_UID);
  const candidate = candidateView.find((p) => p.uid === OLD_UID);
  const candidateCard = buildProfileCard(candidate, MEMBERS, null, { presenceEntry: null, myUid: NEW_UID, nowMs: NOW });
  assertEqual(cardOf(candidateCard).querySelector(".fan-profile-card-identity-note")?.textContent, "#BB33・あなたの以前のIDかもしれません（未確認）", "B12: 以前のIDらしいカードの補足は今までどおり");
  assertEqual(cardOf(candidateCard).querySelectorAll(".fan-profile-card-identity-note wbr").length > 0, true, "B13: 補足は言葉の切れ目（<wbr>）でだけ折り返す");
  assertEqual(cardOf(meCard).querySelector(".fan-profile-card-oshi").textContent, "推し：大谷映美里", "B14: 推しの行の文字は今までと同じ（切れ目の印は文字に入らない）");
}

function runPresenceDisplayTests() {
  const zombie = buildPresenceDisplay(zombiePresence, NOW);
  assertEqual([zombie.state, zombie.icon, zombie.shortText], ["unknown", "⚫", "36分前"], "C1: 接続の印が残り36分止まっている人は、カードでは「⚫ 36分前」（ほかのオフラインの人と同じ形）");
  assertEqual(zombie.isOnline, false, "C2: 招待の対象にしない（今までどおり）");
  assertEqual(zombie.detailText, "最後に確かめられたのは36分前。アプリを閉じたあとの切断が、まだ届いていないだけかもしれません（いまは招待できません）", "C3: 詳しい説明は正直に（分かっているのは最後に確かめた時刻だけ）");
  assertEqual(zombie.text, "通信不明（最終確認 36分前）", "C4: 以前の長い文言（text）は互換のため残す");
  const newCard = buildProfileCard(newProfile, MEMBERS, null, { presenceEntry: zombiePresence, onPlayInviteRequest: () => {}, myUid: VIEWER_UID, nowMs: NOW });
  const chip = cardOf(newCard).querySelector(".fan-profile-card-presence");
  assertEqual([chip.textContent, chip.dataset.presenceState], ["⚫ 36分前", "unknown"], "C5: カードの表示");
  assertEqual(chip.getAttribute("aria-label"), zombie.detailText, "C6: 読み上げは詳しい説明");
  assertEqual(newCard.tagName, "BUTTON", "C7: 「一緒に遊ぶ」の行は付けない（オンラインと確かめられないため）");
  // 1時間を超えたら、今までどおり「最終接続 ○前」（接続の印は残骸）
  assertEqual(buildPresenceDisplay({ ...zombiePresence, lastSeen: NOW - 2 * HOUR }, NOW).shortText, "2時間前", "C8: 1時間を超えて止まった印は残骸＝ふつうのオフライン");
  // 戻ってきてアプリを開いている（2分ごとの記録が届く）→ オンライン、招待できる
  const back = { connections: { "-Osynthetic000000002": true }, lastSeen: NOW - 30 * 1000 };
  assertEqual([buildPresenceDisplay(back, NOW).state, buildPresenceDisplay(back, NOW).shortText], ["online", "オンライン"], "C9: 戻ってきて開いている人はオンライン");
  const backCard = buildProfileCard(newProfile, MEMBERS, null, { presenceEntry: back, onPlayInviteRequest: () => {}, myUid: VIEWER_UID, nowMs: NOW });
  assertEqual(backCard.className, "fan-profile-card-wrap", "C10: オンラインに戻れば「一緒に遊ぶ」の行が付く");
  // 通信が切れて戻った直後（接続の印が一瞬0件・12秒以内）はオンライン相当のまま（ちらつかない）
  assertEqual(classifyPresenceEntry({ lastSeen: NOW - 5000 }, NOW).state, "online", "C11: 切断から戻る間の一瞬はオンライン相当（今までどおり）");
  // 記録の無い古いID
  const none = buildPresenceDisplay(null, NOW);
  assertEqual([none.state, none.shortText], ["none", "記録なし"], "C12: オンライン記録の無いID（2026-09-04 より前のカード）は「記録なし」");
  // 長く来ていない人
  assertEqual(buildPresenceDisplay({ lastSeen: NOW - 70 * DAY }, NOW).shortText, "2か月前", "C13: 長く来ていない人は「○か月前」");
  // とても古い版のアプリの形（lastSeen の無い接続の印だけ）は、今までどおりオンライン扱い
  assertEqual(buildPresenceDisplay({ connections: { a: true } }, NOW).state, "online", "C14: lastSeen の無いとても古い形は今までどおり");
  // どの状態でも短い文言は11文字以下（名前の横に入る長さ）
  const shortTexts = [
    zombie,
    buildPresenceDisplay(back, NOW),
    buildPresenceDisplay({ ...back, isPlaying: true }, NOW),
    buildPresenceDisplay({ connections: { a: true } }, NOW),
    buildPresenceDisplay({ connections: { a: "broken" } }, NOW),
    none,
  ].map((d) => d.shortText.length <= 11);
  assertEqual(shortTexts.every(Boolean), true, "C15: どの状態でも、カードの文言は短い（名前の横に入る）");
}

function runHonestWordingTests() {
  const view = buildView([newProfile, oldProfile]);
  const notes = view.map((p) => buildProfileIdentityNote(p, { myUid: VIEWER_UID }));
  assertEqual(notes.some((note) => note.includes("別プレイヤー")), false, "D1: 「別プレイヤー」と言い切らない");
  assertEqual(notes[0].includes("同じ名前のカードがほかにもあります"), true, "D2: 分かっていること（同じ名前のカードが複数ある）だけを書く");
  const detail = buildProfileIdentityDetail(view.find((p) => p.uid === NEW_UID), { myUid: VIEWER_UID });
  assertEqual(
    detail,
    "このカード（#AAz1）と同じ名前のカードがほかにもあります（#BB33）。名前が同じでも、同じ人かどうかはアプリでは確かめられません。ID の末尾で見分けてください。",
    "D3: 詳しい画面の説明"
  );
  assertEqual(buildProfileIdentityTag(friendProfile, { myUid: VIEWER_UID }), null, "D4: 名前が重ならない人には印も説明も無い");
  assertEqual(buildProfileIdentityTagLabel(friendProfile, { myUid: VIEWER_UID }), null, "D5: 読み上げの説明も無い");
}

function runTitleAndRingTests() {
  // 代表称号はエース以上・マスター・＝LOVE の称号だけ（2026-08-29 の本人指示）。ビギナー・チャレンジャーだけなら数だけ
  assertEqual(buildRepresentativeLabel(newProfile), null, "E1: ビギナー・チャレンジャーだけの人は、称号名を出さない（仕様。データの欠けではない）");
  assertEqual(buildRepresentativeLabel({ ...newProfile, unlockedAchievementIds: [...newProfile.unlockedAchievementIds, "intro_ace"] }), "イントロエース", "E2: エースを取れば称号名が出る");
  const aceCard = buildProfileCard({ ...newProfile, unlockedAchievementIds: [...newProfile.unlockedAchievementIds, "intro_ace"] }, MEMBERS, null, { presenceEntry: null, myUid: VIEWER_UID, nowMs: NOW });
  const meta = cardOf(aceCard).querySelector(".fan-profile-card-meta");
  assertEqual([meta.textContent, meta.querySelector(".fan-profile-card-meta-title")?.textContent], ["称号 4個・イントロエース", "イントロエース"], "E2b: 称号名はひとかたまり（途中で折り返さない）。文字は今までと同じ");
  // 輪（勲章）はイントロマスター以上の3つだけ（js/oshiBadge.js の4段階）
  const plain = buildProfileCard(newProfile, MEMBERS, null, { presenceEntry: zombiePresence, myUid: VIEWER_UID, nowMs: NOW });
  assertEqual(cardOf(plain).querySelector(".fan-profile-swatch [class*='oshi-badge-layer']"), null, "E3: イントロマスター未満は輪なし（仕様）");
  const ringed = buildProfileCard({ ...newProfile, hasNoMissMaster: true }, MEMBERS, null, { presenceEntry: zombiePresence, myUid: VIEWER_UID, nowMs: NOW });
  assertEqual(Boolean(cardOf(ringed).querySelector(".fan-profile-swatch .oshi-badge-layer--tier1")), true, "E4: イントロマスターを持てば輪が付く");
  // 推しは、古いIDのカードでもそのまま
  assertEqual(oldProfile.oshiMemberId, "otani-emiri", "E5: 古い形のカードでも推しは保たれる");
}

function runOldShapeTests() {
  // 古い版・壊れた値の形でも、カードが壊れない
  const shapes = [
    { displayName: "古い1" },
    { displayName: "古い2", unlockedAchievementIds: "broken", oshiMemberId: 42, updatedAt: "x" },
    { displayName: "", unlockedAchievementIds: ["intro_beginner", 5, null], schemaVersion: "1" },
    { displayName: "古い4", oshiMemberId: "unknown-member", hasNoMissMaster: "true" },
  ];
  const results = shapes.map((raw, index) => {
    const normalized = normalizePublicProfileEntry(`synthLegacy${index}`, raw);
    const card = buildProfileCard(normalized, MEMBERS, null, { presenceEntry: null, myUid: VIEWER_UID, nowMs: NOW });
    return bodyClassList(card).length === 3 && Array.isArray(normalized.unlockedAchievementIds) && normalized.identityKey === null;
  });
  assertEqual(results, [true, true, true, true], "F1: 欠けた項目・壊れた値の古い形でも、カードは3行で作れる");
  assertEqual(normalizePublicProfileEntry("u", { displayName: "古い4", hasNoMissMaster: "true" }).hasNoMissMaster, false, "F2: 真偽値でない古い値は「持っていない」扱い（輪を勝手に付けない）");
  // 詳しい画面の説明
  const view = buildView([newProfile, oldProfile]);
  const oldBlock = buildProfileDetailIdentityBlock(view.find((p) => p.uid === OLD_UID), { presenceEntry: null, nowMs: NOW, myUid: VIEWER_UID });
  const kinds = [...oldBlock.children].map((line) => line.dataset.kind);
  assertEqual(kinds, ["presence", "identity", "updated", "legacy"], "F3: 古いカードの詳しい画面：オンライン記録・同じ名前・最終更新・古い版のカード");
  assertEqual(oldBlock.querySelector("[data-kind='updated']").textContent, "このカードの最終更新：2026年9月3日", "F4: 最終更新は日本時間の日付");
  const newBlock = buildProfileDetailIdentityBlock(view.find((p) => p.uid === NEW_UID), { presenceEntry: zombiePresence, nowMs: NOW, myUid: VIEWER_UID });
  assertEqual([...newBlock.children].map((line) => line.dataset.kind), ["presence", "identity", "updated"], "F5: 本人キーのある今のカードには「古い版」の説明を出さない");
  assertEqual(newBlock.querySelector("[data-kind='presence']").textContent.startsWith("⚫ 最後に確かめられたのは36分前"), true, "F6: 詳しい画面のオンライン状態の説明");
  const friendBlock = buildProfileDetailIdentityBlock(friendProfile, { presenceEntry: friendPresence, nowMs: NOW, myUid: VIEWER_UID });
  assertEqual([...friendBlock.children].map((line) => line.dataset.kind), ["presence", "updated"], "F7: ふつうの友だちは、オンライン状態と最終更新だけ");
  // 日付（日本時間で日付が変わる境目）
  assertEqual(formatProfileUpdatedDate(Date.UTC(2026, 8, 3, 15, 30)), "2026年9月4日", "F8: 日本時間の0時を過ぎたら次の日");
  assertEqual([formatProfileUpdatedDate(null), formatProfileUpdatedDate("x"), formatProfileUpdatedDate(0)], [null, null, null], "F9: 読めない値は null（「記録なし」）");
}

function runPhraseBreakTests() {
  assertEqual(splitTextAtPhraseBreaks("#AAz1・同じ名前のカードがほかにもあります"), ["#AAz1・", "同じ名前の", "カードが", "ほかにもあります"], "G1: 「同じ名／前」のような言葉の途中では切らない");
  const parts = splitTextAtPhraseBreaks("このカード（#AAz1）と同じ名前のカードがほかにもあります（#BB33）。名前が同じでも、同じ人かどうかはアプリでは確かめられません。");
  assertEqual(parts.some((part) => /^[。、・）]/.test(part)), false, "G2: 句読点・閉じかっこを行の頭にしない");
  assertEqual(parts.join(""), "このカード（#AAz1）と同じ名前のカードがほかにもあります（#BB33）。名前が同じでも、同じ人かどうかはアプリでは確かめられません。", "G3: 切れ目を入れても文字は変わらない");
  assertEqual(splitTextAtPhraseBreaks("推し：大谷映美里"), ["推し：", "大谷映美里"], "G4: 推しの名前の途中では切らない");
  assertEqual([splitTextAtPhraseBreaks(""), splitTextAtPhraseBreaks(null)], [[], []], "G5: 空は空");
}

async function runWiringTests() {
  const screen = await (await fetch("js/fanProfilesScreen.js", { cache: "no-store" })).text();
  assertEqual(screen.includes("buildProfileDetailIdentityBlock(profile, { presenceEntry: latestPresenceByUid[profile.uid] ?? null, nowMs: getPresenceNowMs(), myUid })"), true, "H1: 詳しい画面に、オンライン状態・同じ名前・最終更新の説明を出す");
  const css = await (await fetch("css/friendsFix.css", { cache: "no-store" })).text();
  const unknownRule = css.slice(css.indexOf('.fan-profile-card-presence[data-presence-state="unknown"]'), css.indexOf("}", css.indexOf('.fan-profile-card-presence[data-presence-state="unknown"]')));
  assertEqual(unknownRule.includes("white-space: normal"), false, "H2: 「通信不明」の表示を折り返す指定（名前の横に入らなくなる原因）を外した");
  const noteRule = css.slice(css.indexOf(".fan-profile-card-identity-note {"), css.indexOf("}", css.indexOf(".fan-profile-card-identity-note {")));
  assertEqual(noteRule.includes("word-break: keep-all"), true, "H3: 補足は言葉の途中で折り返さない");
  assertEqual(/\.fan-profile-card-id-tag \{[^}]*white-space: nowrap/.test(css), true, "H4: 印（#…）は折り返さない");
  // 表示だけ：カードと判定のファイルは Firebase を読み込まない・書かない
  for (const path of ["js/fanProfileCard.js", "js/fanProfilesIdentity.js", "js/presencePayloads.js"]) {
    const src = await (await fetch(path, { cache: "no-store" })).text();
    assertEqual(/from\s+["'][^"']*firebase[^"']*["']/i.test(src) || /import\(\s*["'][^"']*firebase/i.test(src), false, `H5: ${path} は Firebase を読み込まない（表示と判定だけ。だれのデータも書かない）`);
  }
  // CSS の新しいファイルは無い（既存の css/friendsFix.css に足しただけ）ので sw.js の一覧は変わらない
  const sw = await (await fetch("sw.js", { cache: "no-store" })).text();
  assertEqual(sw.includes('"./css/friendsFix.css"') && sw.includes('"./js/fanProfileCard.js"'), true, "H6: 変えたファイルは sw.js の一覧に入っている");
}

export async function runFriendsReturningUser1223Tests() {
  runNeverMergeByNameTests();
  runCardShapeTests();
  runPresenceDisplayTests();
  runHonestWordingTests();
  runTitleAndRingTests();
  runOldShapeTests();
  runPhraseBreakTests();
  await runWiringTests();
}
