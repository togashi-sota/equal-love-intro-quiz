// 「みんなのプロフィール」画面のうち、DOM構築・並び替えだけを担当する純粋寄りのファイル。
// Firebase・localStorageには一切触れない（js/fanProfilesScreen.jsが状態管理・イベント配線を担当し、
// このファイルは「データ→DOM要素」の変換だけに専念する）。恒久テストは、Firebase初期化を
// 発生させずにこのファイルだけをimportして直接検証できる
// （js/publicProfilePayloads.jsと同じ、Firebase分離の設計方針）。
import { getMemberById } from "./memberUtils.js";
import { getAchievementById } from "./achievementDefinitions.js";
import { buildAchievementIconMedal } from "./achievementIcons.js";
import { applyOshiBadgeDecorationsFromState } from "./oshiBadge.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { buildPresenceDisplay } from "./presencePayloads.js";
import {
  buildProfileIdentityNote,
  classifyProfileRelation,
  canInviteProfile,
  buildProfileIdentityBadgeText,
  buildProfileIdentityTag,
  buildProfileIdentityTagLabel,
  buildProfileIdentityDetail,
} from "./fanProfilesIdentity.js";

// 【2026-12-23 v460 friends9】短い説明文を、言葉の切れ目（「・」「、」「。」「）」「：」の後、「（」の前、
// 助詞「の」「が」「と」「は」「を」の後）だけで折り返せるように入れる。css は word-break: keep-all（言葉の途中で折り返さない）。
// それでも1つの切れ目が画面の幅より長いときだけ、css の overflow-wrap: anywhere で折り返す（はみ出さない）。
// 後読みの正規表現は古い iPhone で読めないので使わない（js/firstRunGuide.js の appendWithBreaks と同じやり方）。
export function splitTextAtPhraseBreaks(text) {
  if (typeof text !== "string" || !text) return [];
  return text
    .replace(/([・、。：のがとはを])/g, "$1\u0000")
    // 「）」の後ろも切れ目。ただし直後が「。」「、」なら切らない（行の頭に句読点が来ないように）。先読みは古い iPhone でも使える
    .replace(/）(?![。、・])/g, "）\u0000")
    .replace(/（/g, "\u0000（")
    .split("\u0000")
    .filter(Boolean);
}

export function appendWithPhraseBreaks(element, text) {
  splitTextAtPhraseBreaks(text).forEach((part, index) => {
    if (index > 0) element.appendChild(document.createElement("wbr"));
    element.appendChild(document.createTextNode(part));
  });
}

export function buildOshiSwatch(members, oshiMemberId, badgeState) {
  const swatch = document.createElement("span");
  swatch.className = "fan-profile-swatch";
  const member = oshiMemberId ? getMemberById(members, oshiMemberId) : null;
  const hex = member?.memberColor?.hex;
  swatch.style.background = hex ?? "";
  swatch.classList.toggle("is-placeholder", !hex);
  applyOshiBadgeDecorationsFromState(swatch, badgeState);
  return swatch;
}

// 【2026-08-29追加、本人指示】成長段階系（エース）と＝LOVEマスターへの道（マスター）で、
// 同じ系統の上位・下位にあたる3組。上位（マスター側）を持っていれば、代表称号としては
// 下位（エース側）を出さない（＝二段構えの代表称号候補として使う）。
// 取得済み称号データ自体（unlockedAchievementIds）は一切書き換えない。あくまで
// 「一覧でどれを代表として見せるか」という表示側の絞り込みだけを行う。
// 【2026-08-30改訂・本人指示⑤⑥⑪】表示名の変更（ノーミスマスター→イントロマスター等）に
// 合わせてhigherNameを更新し、アウトロ・一瞬チャレンジの2組を追加した。
const REPRESENTATIVE_TIER_PAIRS = [
  { higherId: "no_miss_master", higherName: "イントロマスター", lowerId: "intro_ace", lowerName: "イントロエース" },
  { higherId: "outro_master", higherName: "アウトロマスター", lowerId: "outro_ace", lowerName: "アウトロエース" },
  {
    higherId: "full_chorus_master",
    higherName: "シャッフルマスター",
    lowerId: "shuffle_ace",
    lowerName: "シャッフルエース",
  },
  { higherId: "song_master", higherName: "リリックマスター", lowerId: "lyric_ace", lowerName: "リリックエース" },
  { higherId: "instant_master", higherName: "一瞬マスター", lowerId: "instant_ace", lowerName: "一瞬エース" },
];

// カードに添える「代表称号」ラベル。複合称号を持っていればそれを最優先にし、
// 無ければ取得数だけを見せる（本人指示：「カードには代表称号・取得称号数だけ表示」）。
// 【2026-08-15追加】ノーミスマスターを最下位の代表称号として追加（＝LOVEマスター・
// 完全制覇より下の扱い。上位2つを持つ場合はそちらが優先され、ノーミスマスターは出さない）。
// 【2026-08-29更新、本人指示】上記3組の上位（マスター系）を、複合称号2つに次ぐ代表候補として
// 追加。その系統の上位を持っていなければ、代わりに下位（エース系）を代表候補として見せる
// （フルコーラスマスター・歌マスターは今回追加するまで代表称号として一切表示されていなかった
// ため、これも合わせて拾えるようにする）。
// 【後方互換】unlockedAchievementIdsが同期される前の古いプロフィールデータ
// （hasNoMissMasterの3レガシーフラグだけを持つ）でも、ノーミスマスターだけは正しく
// 代表ラベルに出せるよう、hasNoMissMasterフラグもあわせて見る（js/publicProfilePayloads.js
// 参照：新しいプロフィールは常に両方が一致した状態で同期されるため、通常は同じ結果になる）。
export function buildRepresentativeLabel(profile) {
  if (profile.hasEqualLoveComplete) return "＝LOVE完全制覇";
  if (profile.hasEqualLoveMaster) return "＝LOVEマスター";

  const unlockedSet = new Set(profile.unlockedAchievementIds ?? []);
  if (profile.hasNoMissMaster) unlockedSet.add("no_miss_master");

  for (const pair of REPRESENTATIVE_TIER_PAIRS) {
    if (unlockedSet.has(pair.higherId)) return pair.higherName;
  }
  for (const pair of REPRESENTATIVE_TIER_PAIRS) {
    if (unlockedSet.has(pair.lowerId)) return pair.lowerName;
  }
  return null;
}

// プロフィール一覧カード1件分を組み立てる。未知のmemberId（getMemberByIdがnullを返す）でも、
// 「推し：未設定」表示にフォールバックするだけで画面は壊れない。
// onSelectは、カードがタップされたときにprofileを引数として呼ばれるコールバック。
//
// options.isAdmin（2026-08-16追加）がtrueのときだけ、管理者専用の削除ボタンをカードの
// 隣に追加する（一般ユーザーには絶対に見えない導線）。button要素の中にbutton要素は
// 置けない（HTML仕様違反・タップ判定が壊れる）ため、削除ボタンありのときだけ
// カード本体を横並びのdivでラップして返す。isAdminを渡さない・falseの場合は今までどおり
// カードのbutton要素をそのまま返すため、既存の呼び出し側・テストの挙動は変わらない。
//
// options.onPlayInviteRequest（2026-11-XX新設・本人指示：「一緒に遊ぶ」）を渡すと、
// カードの下に「一緒に遊ぶ」ボタンをもう1段追加する。押すとonPlayInviteRequest(profile,
// { isOnline, isPlaying })が呼ばれるだけで、実際のFirebase招待処理はこのファイルでは
// 行わない（js/playInviteUi.jsが担当。既存のonAdminDeleteRequestと同じ「DOM構築側は
// コールバックを呼ぶだけ」という役割分担）。options.myUidと同じuidのカードには
// このボタン自体を出さない（自分を自分に招待できないようにする）。
export function buildProfileCard(profile, members, onSelect, options = {}) {
  const {
    isAdmin = false,
    onAdminDeleteRequest = null,
    presenceEntry = null,
    onPlayInviteRequest = null,
    myUid = null,
    // 【2026-09-05新設・本人指示：実機フィードバックによる改善】このプロフィールの人が、
    // 今自分がいるオンラインルームに既に参加しているかどうか。js/fanProfilesScreen.jsが
    // js/onlineBattleScreen.jsのgetCurrentOnlineRoomPlayerUids()から判定して渡す
    // （このファイル自体はFirebase・オンライン対戦の状態に一切触れない設計を保つため）。
    isInMyCurrentRoom = false,
    // 【2026-10-28追加】オンライン判定に使う「今」。js/fanProfilesScreen.js はサーバー時刻の推定値
    // （js/presenceSync.js の getPresenceNowMs()）を渡す。省略時は従来どおり端末時刻。
    nowMs = Date.now(),
    // 【2026-11-01追加・R8 の 4】勲章の状態を呼び出し側で決めて渡せる（js/badgeIdentity.js の共通処理の結果）。
    // 省略時は今までどおり、このプロフィール自身の真偽値で決める。
    badgeState: badgeStateOverride = null,
  } = options;
  const card = document.createElement("button");
  card.type = "button";
  card.className = "fan-profile-card";
  // 【2026-10-31追加】見ている人との関係（今の自分／以前の自分（確認済み・未確認）／別の人）。見た目の出し分けとテストに使う
  card.dataset.identityRelation = classifyProfileRelation(profile, { myUid });
  card.dataset.uid = profile.uid;

  const badgeState = badgeStateOverride ?? {
    hasNoMissMaster: profile.hasNoMissMaster,
    hasEqualLoveMaster: profile.hasEqualLoveMaster,
    hasEqualLoveComplete: profile.hasEqualLoveComplete,
  };
  card.appendChild(buildOshiSwatch(members, profile.oshiMemberId, badgeState));

  const body = document.createElement("span");
  body.className = "fan-profile-card-body";

  const nameRow = document.createElement("span");
  nameRow.className = "fan-profile-card-name-row";

  const name = document.createElement("span");
  name.className = "fan-profile-card-name";
  name.textContent = profile.displayName;
  nameRow.appendChild(name);
  // 【2026-10-31追加・独立レビュー「前のIDのカードが今の自分とほとんど同じに見える」】ひと目で見分けられる小さな札
  const identityBadgeText = buildProfileIdentityBadgeText(card.dataset.identityRelation);
  if (identityBadgeText) {
    const badge = document.createElement("span");
    badge.className = "fan-profile-card-identity-badge";
    badge.textContent = identityBadgeText;
    nameRow.appendChild(badge);
  }
  // 【2026-12-23 v460 friends9】同じ名前のカードがほかにもあるときは、名前の横に ID の末尾（#SGz1）だけを付ける。
  // 以前は補足の行（「#SGz1・同じ名前の別プレイヤー」）を1行足していたため、そのカードだけ形が変わり、
  // 狭い画面では言葉の途中で折り返していた。説明の文は詳しい画面に出す（js/fanProfilesScreen.js）。
  const identityTag = buildProfileIdentityTag(profile, { myUid });
  if (identityTag) {
    const tag = document.createElement("span");
    tag.className = "fan-profile-card-id-tag";
    tag.textContent = identityTag;
    const tagLabel = buildProfileIdentityTagLabel(profile, { myUid });
    if (tagLabel) {
      tag.title = tagLabel;
      tag.setAttribute("aria-label", tagLabel);
    }
    nameRow.appendChild(tag);
  }

  // 【2026-11-XX新設・本人指示：フレンドのオンライン状態】presenceEntryが渡された
  // ときだけ表示する（options自体が省略された既存の呼び出し元・既存テストの見た目は
  // 変えない）。
  if (options.presenceEntry !== undefined) {
    // 【2026-10-28変更】「オンライン／プレイ中／通信不明／最終接続／記録なし」の5状態で表示する
    // （js/presencePayloads.js の buildPresenceDisplay()）。オンライン・オフラインの文言は従来と同じ。
    const { shortText, detailText, isOnline, icon, state } = buildPresenceDisplay(presenceEntry, nowMs);
    const statusChip = document.createElement("span");
    statusChip.className = "fan-profile-card-presence";
    statusChip.classList.toggle("is-online", isOnline);
    statusChip.dataset.presenceState = state;
    // 【2026-11-XX新設・本人指示：「🎮 プレイ中」表示】オンライン中の特別な一状態として、
    // 絵文字だけを🎮に差し替える（isOnline自体の判定・並び順・色分けはオンラインのまま）。
    // 【2026-12-23 v460 friends9】カードには短い文言（ほかの人と同じ形）。説明は読み上げと詳しい画面へ。
    statusChip.textContent = `${icon} ${shortText}`;
    statusChip.title = detailText;
    statusChip.setAttribute("aria-label", detailText);
    nameRow.appendChild(statusChip);
  }
  body.appendChild(nameRow);

  // 【2026-10-28追加】同じ名前の別プレイヤー・管理者向けの旧IDカードを見分ける短い補足
  // （js/fanProfilesIdentity.js。名前だけでカードをまとめることは絶対にしない）。
  // 【2026-12-23 v460 friends9】名前の横に印を付けたカードには、補足の行を足さない（3行の形をそろえる）。
  // 残る補足（以前のIDのカード）は、言葉の切れ目でだけ折り返す（appendWithPhraseBreaks）。
  const identityNote = identityTag ? null : buildProfileIdentityNote(profile, { myUid });
  if (identityNote) {
    const note = document.createElement("span");
    note.className = "fan-profile-card-identity-note";
    appendWithPhraseBreaks(note, identityNote);
    body.appendChild(note);
  }

  const oshiMember = profile.oshiMemberId ? getMemberById(members, profile.oshiMemberId) : null;
  const oshiLine = document.createElement("span");
  oshiLine.className = "fan-profile-card-oshi";
  // 【2026-12-23 v460 friends9】「推し：」の後ろでだけ折り返す（名前の途中で折り返さない）
  appendWithPhraseBreaks(oshiLine, oshiMember ? `推し：${oshiMember.name}` : "推し：未設定");
  body.appendChild(oshiLine);

  const metaLine = document.createElement("span");
  metaLine.className = "fan-profile-card-meta";
  const countText = `称号 ${profile.unlockedAchievementIds.length}個`;
  const representative = buildRepresentativeLabel(profile);
  // 【2026-12-23 v460 friends9】狭い画面で「イントロマ／スター」と称号名の途中で折り返していたので、「・」の後ろでだけ折り返す
  metaLine.appendChild(document.createTextNode(countText));
  if (representative) {
    metaLine.appendChild(document.createTextNode("・"));
    metaLine.appendChild(document.createElement("wbr"));
    // 称号名はひとかたまり（「＝／LOVEマスター」のように記号と英字の間でも折り返さない。どの称号名も9文字以内）
    const titleName = document.createElement("span");
    titleName.className = "fan-profile-card-meta-title";
    titleName.textContent = representative;
    metaLine.appendChild(titleName);
  }
  body.appendChild(metaLine);

  card.appendChild(body);

  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "fan-profile-card-chevron");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("fill", "none");
  chevron.setAttribute("aria-hidden", "true");
  const chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  chevronPath.setAttribute("d", "M9 5 16 12 9 19");
  chevronPath.setAttribute("stroke", "currentColor");
  chevronPath.setAttribute("stroke-width", "2.4");
  chevronPath.setAttribute("stroke-linecap", "round");
  chevronPath.setAttribute("stroke-linejoin", "round");
  chevron.appendChild(chevronPath);
  card.appendChild(chevron);

  if (onSelect) {
    card.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      onSelect(profile);
    });
  }

  // 「一緒に遊ぶ」ボタンが必要な相手（＝自分以外）のときだけ、下に1段追加する。
  // 【2026-10-31】自分の以前のID（確認済み・未確認とも）には「一緒に遊ぶ」を出さない（自分を招待してしまうため）
  const showPlayInviteButton = onPlayInviteRequest !== null && profile.uid !== myUid && canInviteProfile(profile, { myUid });
  const playInviteRow = showPlayInviteButton
    ? buildPlayInviteButtonRow(profile, presenceEntry, onPlayInviteRequest, isInMyCurrentRoom, nowMs)
    : null;

  if (!isAdmin) {
    if (!playInviteRow) return card;
    const wrap = document.createElement("div");
    wrap.className = "fan-profile-card-wrap";
    wrap.appendChild(card);
    wrap.appendChild(playInviteRow);
    return wrap;
  }

  // 管理者だけに見える削除導線。カード本体とは独立したボタンにし、クリックが
  // カード本体のonSelectへ伝わらないようstopPropagation()する。
  const row = document.createElement("div");
  row.className = "fan-profile-card-row";
  row.appendChild(card);

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "fan-profile-admin-delete-button";
  deleteButton.setAttribute("aria-label", `${profile.displayName}さんの公開プロフィールを削除（管理者用）`);
  deleteButton.textContent = "🗑️";
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    playSfx(SFX_EVENTS.UI_CLICK);
    if (onAdminDeleteRequest) onAdminDeleteRequest(profile);
  });
  row.appendChild(deleteButton);

  if (!playInviteRow) return row;
  const wrap = document.createElement("div");
  wrap.className = "fan-profile-card-wrap";
  wrap.appendChild(row);
  wrap.appendChild(playInviteRow);
  return wrap;
}

// 「一緒に遊ぶ」ボタン1件分。オンライン・プレイ中のときだけ組み立てて返す。
// 【2026-11-XX改訂・本人の実機テスト指摘】以前はオフラインのときも「オフライン」という
// disabled状態のボタンを表示していたが、実機で見ると名前横に既に「● 3分前」等の
// 最終ログイン表示があるため情報が重複し、カード下部に大きな横長のUIが増えるだけで
// 見た目が良くなかった（本人指示：「カード下部に大きなアクションボタンが出るのは、
// 実際に「一緒に遊ぶ」を利用できるオンライン/プレイ中ユーザーだけにします」）。
// オフラインのときはnullを返し、呼び出し側（buildProfileCard）はそのまま何も
// 追加しない（カード本体だけを返す、既存の「ボタン行が無い場合」の経路に自然に乗る）。
// 【2026-09-05改訂・本人指示：実機フィードバックによる改善】既に自分と同じオンライン
// ルームにいるフレンドには、「一緒に遊ぶ」ボタンではなく「🏠 同じルームにいます」という
// 状態表示にする（既に同じゲームにいる相手を、同じゲームへ改めて招待する意味が無いため）。
// 大きな無効ボタンを置くより、既存のオンライン状態表示（🟢オンライン・🎮プレイ中）と
// 同じ「状態を短く伝えるだけ」の見せ方に馴染ませる。
function buildPlayInviteButtonRow(profile, presenceEntry, onPlayInviteRequest, isInMyCurrentRoom, nowMs = Date.now()) {
  // 【2026-10-28変更】カードの状態表示と同じ判定（buildPresenceDisplay）を使い、表示とボタンを食い違わせない
  const { isOnline, isPlaying } = buildPresenceDisplay(presenceEntry, nowMs);
  if (!isOnline) return null;

  const row = document.createElement("div");
  row.className = "fan-profile-play-invite-row";

  if (isInMyCurrentRoom) {
    const status = document.createElement("span");
    status.className = "fan-profile-play-invite-same-room-status";
    status.textContent = "🏠 同じルームにいます";
    row.appendChild(status);
    return row;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary-button fan-profile-play-invite-button";
  button.textContent = "🤝 一緒に遊ぶ";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    if (button.disabled) return;
    // 【2026-11-XX新設・本人指示：重要操作の二重押し防止】送信処理は非同期のため、
    // 応答が返るまでボタン自体を無効化する（js/roomInviteUi.jsの招待ピッカーボタンと
    // 同じ「ボタンをdisabledにしてから送る」方式）。
    button.disabled = true;
    playSfx(SFX_EVENTS.UI_CLICK);
    Promise.resolve(onPlayInviteRequest(profile, { isOnline, isPlaying })).finally(() => {
      if (button.isConnected) button.disabled = false;
    });
  });
  row.appendChild(button);

  return row;
}

// 【2026-12-23 v460 friends9】カードの最終更新日（日本時間の年月日）。読めない値なら null。
// 久しぶりに戻ってきた人・同じ名前のカードが2枚ある人で、「どちらが古いカードか」を本人が見分けられるようにする。
export function formatProfileUpdatedDate(updatedAt) {
  if (typeof updatedAt !== "number" || !Number.isFinite(updatedAt) || updatedAt <= 0) return null;
  const jst = new Date(updatedAt + 9 * 60 * 60 * 1000);
  return `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;
}

// 【2026-12-23 v460 friends9】詳しい画面に出す説明（オンライン状態のくわしい意味・同じ名前のカード・カードの更新日）。
// 一覧のカードには短い形だけを出すので、意味はここで分かるようにする。Firebase には触れない（表示だけ）。
export function buildProfileDetailIdentityBlock(profile, { presenceEntry = null, nowMs = Date.now(), myUid = null } = {}) {
  const block = document.createElement("div");
  block.className = "fan-profile-detail-identity";
  const addLine = (kind, text) => {
    if (!text) return;
    const line = document.createElement("p");
    line.className = "fan-profile-detail-identity-line";
    line.dataset.kind = kind;
    appendWithPhraseBreaks(line, text);
    block.appendChild(line);
  };
  if (profile) {
    const { icon, detailText } = buildPresenceDisplay(presenceEntry, nowMs);
    addLine("presence", `${icon} ${detailText}`);
    addLine("identity", buildProfileIdentityDetail(profile, { myUid }));
    const updated = formatProfileUpdatedDate(profile.updatedAt);
    addLine("updated", updated ? `このカードの最終更新：${updated}` : "このカードの最終更新：記録なし");
    // 本人キー（2026-09-22 から必ず載る）が無いカードは、それより前の版のアプリで書かれたまま更新されていない
    // （今の版は起動のたびに本人キーつきで書き直す）。同じ名前のカードのどちらが古いかを見分ける手がかりになる。
    if (profile.identityKey === null) addLine("legacy", "このカードは2026年9月より前の版のアプリで書かれたまま、更新されていません");
  }
  return block;
}

// 表示名順（ロケールを考慮した並び替え）。本人指示：「取得称号数によるランキングにはしない」
// 「毎回並びが大きく変わるのが使いにくければ表示名順でもOK」を踏まえ、最も安定した順番として採用。
// 元の配列は変更しない（呼び出し側がFirebaseから受け取った配列をそのまま渡せるように）。
export function sortProfiles(profiles) {
  return [...profiles].sort((a, b) => a.displayName.localeCompare(b.displayName, "ja"));
}

// 取得済み称号1件分の、小さなカードを組み立てる。未知のachievementId（getAchievementByIdが
// nullを返す＝将来バージョン差等）はnullを返し、呼び出し側で静かに読み飛ばす。
export function buildAchievedCard(achievementId) {
  const definition = getAchievementById(achievementId);
  if (!definition) return null;

  const card = document.createElement("div");
  card.className = "fan-profile-achievement-card";

  card.appendChild(buildAchievementIconMedal(definition.iconKey));

  const name = document.createElement("span");
  name.className = "fan-profile-achievement-name";
  name.textContent = definition.name;
  card.appendChild(name);

  return card;
}

// ===== クイズ系統（イントロ／アウトロ／ランダム再生／歌詞クイズ／一瞬チャレンジ）の定義 =====
// 称号を5つのクイズ系統に分け、各系統は「ステップアップ（ビギナー→チャレンジャー→
// エース）→マスターへの道→裏チャレンジ」の低→高の順で並ぶ1本のはしごとして扱う
// （本人指示・2026-08-29：「マスター称号は独立ブロックにせず、対応するクイズ系統の
// 通常ルートの最終段階として扱う」「裏チャレンジ称号だけは別の独立ブロックにする」）。
// 系統・称号IDの対応関係は、js/achievementDefinitions.jsの実際の定義（conditionText等）を
// 確認したうえで、名前からの推測ではなくID同士の対応として組んでいる。
// 「すべての称号を見る」（buildAchievedAchievementsList）・代表称号選出
// （getRepresentativeAchievementCandidates）の両方がこの同じ定義を再利用し、
// 称号の対応関係を二重管理しない。
// 【2026-08-30改訂・本人指示④⑥⑦⑬⑯】アウトロ系・一瞬チャレンジ系を追加し、5系統・
// イントロ→アウトロ→シャッフル→リリック→一瞬チャレンジの順に統一。
const ACHIEVEMENT_SERIES = [
  ["intro_beginner", "intro_challenger", "intro_ace", "no_miss_master", "lightning_fast"],
  ["outro_beginner", "outro_challenger", "outro_ace", "outro_master", "complete_finale"],
  ["shuffle_beginner", "shuffle_challenger", "shuffle_ace", "full_chorus_master", "melody_ace"],
  ["lyric_beginner", "lyric_challenger", "lyric_ace", "song_master", "lyric_master"],
  ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"],
];
// ACHIEVEMENT_SERIESの各行の中身（低→高）の並びを名前で参照するためのインデックス定数。
const [TIER_BEGINNER, TIER_CHALLENGER, TIER_ACE, TIER_MASTER, TIER_BACK_CHALLENGE] = [0, 1, 2, 3, 4];

// クイズ系統の表示名（ACHIEVEMENT_SERIESと同じ順番＝イントロ／アウトロ／ランダム再生／
// 歌詞クイズ／一瞬チャレンジ）。「次のチャレンジ」案内文の組み立てに使う。
const SERIES_QUIZ_NAMES = ["イントロクイズ", "アウトロクイズ", "ランダム再生クイズ", "歌詞クイズ", "一瞬チャレンジ"];

// 「すべての称号を見る」に表示する、通常5系統のブロック構造（2026-08-30改訂・本人指示）。
// 各系統は「ビギナー→チャレンジャー→エース→マスター」の4段階（ACHIEVEMENT_SERIESの
// 先頭4件、TIER_BACK_CHALLENGEの手前まで）。裏チャレンジ（電光石火等）は「イントロを
// 使う称号ではあるが、通常のイントロ系の成長称号とは別物」（本人指示）のため、この5ブロックには
// 含めず、下の独立した裏チャレンジブロックにまとめる。
const NORMAL_SERIES_BLOCKS = [
  { label: "🎧 イントロ系", ids: ACHIEVEMENT_SERIES[0].slice(TIER_BEGINNER, TIER_BACK_CHALLENGE) },
  { label: "🎬 アウトロ系", ids: ACHIEVEMENT_SERIES[1].slice(TIER_BEGINNER, TIER_BACK_CHALLENGE) },
  { label: "🔀 シャッフル系", ids: ACHIEVEMENT_SERIES[2].slice(TIER_BEGINNER, TIER_BACK_CHALLENGE) },
  { label: "🎤 リリック系", ids: ACHIEVEMENT_SERIES[3].slice(TIER_BEGINNER, TIER_BACK_CHALLENGE) },
  { label: "⚡ 一瞬チャレンジ系", ids: ACHIEVEMENT_SERIES[4].slice(TIER_BEGINNER, TIER_BACK_CHALLENGE) },
];

// 裏チャレンジ5種（電光石火／完全終曲／絶対音感／完全記憶／即聞即答）。通常5系統には混ぜず、
// 独立したブロックとして、本人が取得しているものだけをイントロ→アウトロ→ランダム再生→
// 歌詞クイズ→一瞬チャレンジの順で表示する（本人指示）。
const BACK_CHALLENGE_IDS = ACHIEVEMENT_SERIES.map((series) => series[TIER_BACK_CHALLENGE]);

// ＝LOVEマスター・＝LOVE完全制覇に添える1行の説明。既存のconditionTextは長めの一文なので、
// この特別枠専用に、達成した到達点が一目で伝わる短い言い回しにする
// （本人指示：「表攻略の最終到達点」「裏攻略の最終到達点」という違いが伝わるように）。
const SPECIAL_ACHIEVEMENT_TAGLINES = {
  equal_love_master: "表攻略の最終到達点",
  equal_love_complete: "裏攻略の最終到達点",
};

// ＝LOVEマスター／＝LOVE完全制覇専用の特別カードを組み立てる（本人指示：「通常の称号と
// 同じ2列の小さな表示にはせず、明らかに特別な称号と分かる専用デザインに」）。
// 既存の称号一覧モーダル（js/achievementList.jsの.achievement-card--composite）が使う
// ＝LOVEマスター＝ゴールド系の発光、＝LOVE完全制覇＝紫〜水色系の発光と同じ配色・
// アニメーションをCSS側で再利用し、ゲーム全体でこの2称号の見た目に一貫性を持たせる
// （新しい色を作らず、既存デザインとの統一感を優先）。未獲得者には表示しない
// （呼び出し側がunlockedSetを見て判断する）。
function buildSpecialAchievementBlock(achievementId) {
  const definition = getAchievementById(achievementId);
  if (!definition) return null;

  const section = document.createElement("div");
  section.className = "fan-profile-achievement-block";

  const card = document.createElement("div");
  card.className = `fan-profile-special-achievement-card fan-profile-special-achievement-card--${achievementId}`;
  card.appendChild(buildAchievementIconMedal(definition.iconKey));

  const textBlock = document.createElement("div");
  textBlock.className = "fan-profile-special-achievement-text";

  const name = document.createElement("p");
  name.className = "fan-profile-special-achievement-name";
  name.textContent = definition.name;
  textBlock.appendChild(name);

  const tagline = document.createElement("p");
  tagline.className = "fan-profile-special-achievement-tagline";
  tagline.textContent = SPECIAL_ACHIEVEMENT_TAGLINES[achievementId] ?? "";
  textBlock.appendChild(tagline);

  const condition = document.createElement("p");
  condition.className = "fan-profile-special-achievement-condition";
  condition.textContent = definition.conditionText;
  textBlock.appendChild(condition);

  card.appendChild(textBlock);
  section.appendChild(card);
  return section;
}

// 通常の2列グリッドのブロック（イントロ系／シャッフル系／リリック系／裏チャレンジ）を
// 組み立てる共通ヘルパー。該当する取得済みIDが1件も無ければnullを返す。
function buildNormalAchievementBlock(label, idsInBlock) {
  if (idsInBlock.length === 0) return null;

  const section = document.createElement("div");
  section.className = "fan-profile-achievement-block";

  const heading = document.createElement("p");
  heading.className = "fan-profile-achievement-block-heading";
  heading.textContent = label;
  section.appendChild(heading);

  const grid = document.createElement("div");
  grid.className = "fan-profile-achievement-grid";
  idsInBlock.forEach((id) => {
    const card = buildAchievedCard(id);
    if (card) grid.appendChild(card);
  });
  section.appendChild(grid);

  return section;
}

// 取得済み称号を、以下の固定順（2026-08-30改訂・本人指示⑯）に並べたコンテナ要素を
// 組み立てる（他人のプロフィールでは取得済みだけ表示し、未取得称号は出さない）。
//   ①イントロ系→②アウトロ系→③シャッフル系→④リリック系→⑤一瞬チャレンジ系
//     （各ブロックの中はビギナー→チャレンジャー→エース→マスターの順）
//   →⑥＝LOVEマスター（取得者だけの特別枠）
//   →⑦裏チャレンジ（電光石火／完全終曲／絶対音感／完全記憶／即聞即答のうち取得済みのものだけ）
//   →⑧＝LOVE完全制覇（取得者だけの特別枠）
// 1件も無ければ「まだ称号を取得していません。」の案内だけを返す。
// 【2026-08-29再設計・本人指示】このリストの役割は、フレンド詳細モーダルの主表示から
// 「すべての称号を見る」の全件確認用。代表称号とは別の場所・別の目的の表示になったため、
// ここでは代表称号の絞り込みは行わず、取得済みを全件そのまま表示する（上位称号の取得に
// よって代表表示から省略された下位称号も、ここでは変わらず「取得済み」として確認できる。
// 本人指示：「取得データ自体を消したり未取得扱いにしたりしない」）。
// 「称号◯個」の個数バッジ（buildProfileCard・buildAchievementCountText）は、元から
// フィルタしていないunlockedAchievementIds.lengthを使うため、この変更による影響はない。
export function buildAchievedAchievementsList(unlockedAchievementIds) {
  const container = document.createElement("div");

  if (unlockedAchievementIds.length === 0) {
    const empty = document.createElement("p");
    empty.className = "fan-profile-achievement-empty";
    empty.textContent = "まだ称号を取得していません。";
    container.appendChild(empty);
    return container;
  }

  const unlockedSet = new Set(unlockedAchievementIds);

  NORMAL_SERIES_BLOCKS.forEach((block) => {
    const section = buildNormalAchievementBlock(
      block.label,
      block.ids.filter((id) => unlockedSet.has(id))
    );
    if (section) container.appendChild(section);
  });

  if (unlockedSet.has("equal_love_master")) {
    container.appendChild(buildSpecialAchievementBlock("equal_love_master"));
  }

  const unlockedBackChallengeIds = BACK_CHALLENGE_IDS.filter((id) => unlockedSet.has(id));
  const backChallengeSection = buildNormalAchievementBlock("💎 裏チャレンジ", unlockedBackChallengeIds);
  if (backChallengeSection) container.appendChild(backChallengeSection);

  if (unlockedSet.has("equal_love_complete")) {
    container.appendChild(buildSpecialAchievementBlock("equal_love_complete"));
  }

  return container;
}

// マスター系・裏チャレンジ系の称号に添える、シンプルな日本語タグ（本人指示：
// 「変に英語のランク名などを新しく作る必要はない」）。ステップアップ系にはタグを付けない。
const CATEGORY_TAG_LABELS = { masterPath: "マスター称号", backChallenge: "裏チャレンジ称号" };

// フレンドプロフィールの代表称号を、表示順（本人指示・2026-08-29再設計）ですべて返す純粋関数。
// 上限（最大3個等）は設けない：裏チャレンジ・マスターはどちらも難関のため、片方を持って
// いるからもう片方が消えることは絶対にない。取得データ本体（unlockedAchievementIds）は
// 一切変更しない。
//
// 系統（イントロ／アウトロ／ランダム再生／歌詞クイズ／一瞬チャレンジ）ごとに、
// 以下のルールで代表候補を決める：
// ①裏チャレンジ称号を取得済みなら、必ず代表候補に含める。
// ②マスターへの道の称号を取得済みなら、必ず代表候補に含める（①とは独立。両方あれば両方出す）。
// ③裏チャレンジ・マスターのどちらも未取得の場合だけ、取得済みステップアップ称号のうち
//   最も上位のもの1つを代表候補に含める（本人指示：どちらか一方でも取得済みなら、
//   同じ系統のステップアップ称号はもう代表候補に出さない）。
// 表示順は「①裏チャレンジ×5系統→②マスター×5系統→③ステップアップ×5系統（必要な場合のみ）」
// に固定し、各グループ内はイントロ→アウトロ→ランダム再生→歌詞クイズ→一瞬チャレンジの順（本人指示）。
// ＝LOVEマスター・＝LOVE完全制覇（複合称号）は特定の系統に属さない別枠のため、
// この代表称号システムには含めない（最大でも裏チャレンジ5＋マスター5＝10個）。
// 取得済みかどうかは「すべての称号を見る」で確認できる。
export function getRepresentativeAchievementCandidates(unlockedAchievementIds) {
  const unlockedSet = new Set(unlockedAchievementIds);
  const backChallengeItems = [];
  const masterItems = [];
  const growthItems = [];

  ACHIEVEMENT_SERIES.forEach((seriesIdsLowToHigh) => {
    const backChallengeId = seriesIdsLowToHigh[TIER_BACK_CHALLENGE];
    const masterId = seriesIdsLowToHigh[TIER_MASTER];
    const hasBackChallenge = unlockedSet.has(backChallengeId);
    const hasMaster = unlockedSet.has(masterId);

    if (hasBackChallenge) backChallengeItems.push(getAchievementById(backChallengeId));
    if (hasMaster) masterItems.push(getAchievementById(masterId));

    if (!hasBackChallenge && !hasMaster) {
      const growthIdsHighToLow = [
        seriesIdsLowToHigh[TIER_ACE],
        seriesIdsLowToHigh[TIER_CHALLENGER],
        seriesIdsLowToHigh[TIER_BEGINNER],
      ];
      const topGrowthId = growthIdsHighToLow.find((id) => unlockedSet.has(id));
      if (topGrowthId) growthItems.push(getAchievementById(topGrowthId));
    }
  });

  return [...backChallengeItems, ...masterItems, ...growthItems].filter(Boolean);
}

// 各クイズ系統（イントロ／アウトロ／ランダム再生／歌詞クイズ／一瞬チャレンジ）で、
// 称号を1つでも取得しているかどうか。
// 「次のチャレンジ」案内の判定に使う（本人指示：プレイ履歴ではなく取得済み称号の有無で
// 判定する。「やったことがない」とは表示しない）。
function getSeriesHasAnyAchievement(unlockedSet) {
  return ACHIEVEMENT_SERIES.map((seriesIds) => seriesIds.some((id) => unlockedSet.has(id)));
}

// 「次のチャレンジ」案内カード（本人指示・2026-08-29追加）：5系統のうち称号0個の系統が
// 1つでもあれば、その系統名を挙げて挑戦を促す。5系統すべてに1個以上あれば、呼び出し側が
// このカード自体を呼ばない（本人指示：「そこから先はステップアップ・マスター・裏チャレンジを
// 目指す現在の称号表示だけで十分」）。
function buildNextChallengeCard(missingSeriesNames) {
  const card = document.createElement("div");
  card.className = "fan-profile-next-challenge";

  const title = document.createElement("p");
  title.className = "fan-profile-next-challenge-title";
  title.textContent = "🎯 次のチャレンジ";
  card.appendChild(title);

  const text = document.createElement("p");
  text.className = "fan-profile-next-challenge-text";
  text.textContent = `${missingSeriesNames.join("・")}の称号にも挑戦してみよう！`;
  card.appendChild(text);

  return card;
}

// 獲得称号の総数テキスト（本人指示：「代表表示から除外された下位称号も、取得済みである
// こと自体は変わらないので総数には含める」）。unlockedAchievementIdsをそのままlengthで
// 数えるだけなので、代表称号選出（getRepresentativeAchievementCandidates）の絞り込みとは
// 完全に独立している。
export function buildAchievementCountText(unlockedAchievementIds) {
  return `🏅 獲得称号 ${unlockedAchievementIds.length}個`;
}

// 代表称号1件分のチップ（アイコン＋称号名＋1行の獲得条件＋カテゴリータグ）を組み立てる。
// 獲得条件はachievementDefinitions.jsのconditionText（一覧モーダルと同じ、既存の短文）を
// そのまま再利用し、新しい説明文は作らない（本人指示：「既存の称号判定ロジックを再利用」）。
export function buildRepresentativeAchievementChip(achievement) {
  const chip = document.createElement("div");
  chip.className = "fan-profile-representative-chip";

  const tagLabel = CATEGORY_TAG_LABELS[achievement.category];
  if (tagLabel) {
    const tag = document.createElement("span");
    tag.className = `fan-profile-representative-tag fan-profile-representative-tag--${achievement.category}`;
    tag.textContent = tagLabel;
    chip.appendChild(tag);
  }

  const row = document.createElement("div");
  row.className = "fan-profile-representative-row";
  row.appendChild(buildAchievementIconMedal(achievement.iconKey));

  const textBlock = document.createElement("div");
  textBlock.className = "fan-profile-representative-text";

  const name = document.createElement("p");
  name.className = "fan-profile-representative-name";
  name.textContent = achievement.name;
  textBlock.appendChild(name);

  const condition = document.createElement("p");
  condition.className = "fan-profile-representative-condition";
  condition.textContent = achievement.conditionText;
  textBlock.appendChild(condition);

  row.appendChild(textBlock);
  chip.appendChild(row);

  return chip;
}

// フレンドプロフィール上部の「ランク感」＋代表称号（上限なし）＋「次のチャレンジ」を
// まとめて組み立てる（本人指示・2026-08-29再設計：称号0個／1〜2個／3個以上で見せ方を
// 変える。「1〜2個」「3個以上」は、js/fanProfileCard.jsのbuildAchievementCountTextと同じ
// unlockedAchievementIds.length＝獲得称号の総数を基準にする）。
// ・0個：「これから挑戦！」＋イントロクイズから始める案内（次のチャレンジカードは出さない。
//   このメッセージ自体がその役割を兼ねる）
// ・1〜2個：「CHALLENGER」＋取得済みの代表称号＋（未取得系統があれば）次のチャレンジ
// ・3個以上：「代表称号」＋優先順位に沿った代表称号＋（未取得系統があれば）次のチャレンジ
// 「次のチャレンジ」は、5系統（イントロ／アウトロ／ランダム再生／歌詞クイズ／一瞬チャレンジ）の
// うち称号0個の系統が1つでもあれば表示し、5系統すべてに1個以上あれば表示しない
// （本人指示：CHALLENGER専用の機能にしない。称号3個以上でも未取得系統があれば表示する）。
export function buildFriendAchievementSummary(unlockedAchievementIds) {
  const container = document.createElement("div");
  container.className = "fan-profile-achievement-summary";

  const unlockedSet = new Set(unlockedAchievementIds);

  const rankLabel = document.createElement("p");
  rankLabel.className = "fan-profile-rank-label";
  container.appendChild(rankLabel);

  if (unlockedAchievementIds.length === 0) {
    rankLabel.textContent = "これから挑戦！";
    rankLabel.classList.add("is-empty");
    const hintLine1 = document.createElement("p");
    hintLine1.className = "fan-profile-rank-empty-hint";
    hintLine1.textContent = "まずはイントロクイズから挑戦してみよう！";
    container.appendChild(hintLine1);
    const hintLine2 = document.createElement("p");
    hintLine2.className = "fan-profile-rank-empty-hint";
    hintLine2.textContent = "慣れてきたらランダム再生クイズ・歌詞クイズにも挑戦！";
    container.appendChild(hintLine2);
    return container;
  }

  const isChallenger = unlockedAchievementIds.length <= 2;
  rankLabel.textContent = isChallenger ? "CHALLENGER" : "代表称号";
  rankLabel.classList.add(isChallenger ? "is-challenger" : "is-representative");

  const candidates = getRepresentativeAchievementCandidates(unlockedAchievementIds);
  const list = document.createElement("div");
  list.className = "fan-profile-representative-list";
  candidates.forEach((achievement) => {
    list.appendChild(buildRepresentativeAchievementChip(achievement));
  });
  container.appendChild(list);

  const seriesHasAny = getSeriesHasAnyAchievement(unlockedSet);
  const missingSeriesNames = SERIES_QUIZ_NAMES.filter((_name, index) => !seriesHasAny[index]);
  if (missingSeriesNames.length > 0) {
    container.appendChild(buildNextChallengeCard(missingSeriesNames));
  }

  return container;
}
