// ルーム招待（フレンドを、今のオンライン対戦ルームへ招待する）の画面配線を担当するファイル
// （2026-11-XX新設、本人指示）。js/onlineBattleLeaveMatchPrompt.js冒頭のコメントと同じ設計方針で、
// このファイルはjs/onlineBattleScreen.jsを一切importしない「末端モジュール」にしてある
// （onlineBattleScreen.js側は逆に、招待を受けて参加するための窓口
// joinRoomFromInvite()をこのファイルへ向けて公開している。片方向のimportだけで完結させ、
// 循環importを避けるため）。
//
// 【役割】
// ①ロビー画面の「友達を招待」：今オンラインの公開プロフィール（フレンド）一覧を出し、
//   選んだ相手へ招待を送る（js/roomInvites.jsのsendRoomInvite()）。
// ②ホーム画面の招待バナー：自分宛の招待をリアルタイム監視し、js/screens.jsの
//   onScreenChangeで「今スタート画面にいるか」を判定したうえで、対戦中の画面へは絶対に
//   割り込まない（本人指示：「招待は安全な画面（ホーム）に来たときだけ表示する」）。
import { sendRoomInvite, subscribeToMyInvites, removeMyInvite, cleanupExpiredInvites } from "./roomInvites.js";
import { listActiveInvites, listExpiredInviteRoomIds, canResendInvite, INVITE_RESEND_COOLDOWN_MS } from "./roomInvitePayloads.js";
import { fetchAllPublicProfiles, getMyUid } from "./publicProfileSync.js";
import { fetchAllPresenceOnceResult } from "./presenceSync.js";
// 【2026-12-14 v449 friends】読み込めないときは決めた時間（v450：通信状況から。既定12秒・遅い回線は長め）で案内＋［もう一度試す］。オフラインならすぐ。
import { loadWithDeadline, buildNetworkRetryNotice, NETWORK_LOAD_STATUS } from "./networkLoadState.js";
import { resolveWithin, NETWORK_WAIT_TIMEOUT_MS } from "./asyncTimeout.js";
import { computeIsOnlineForDisplay, canShowInviteNotification } from "./presencePayloads.js";
import { getServerNowMs } from "./serverClock.js";
import { onScreenChange } from "./screens.js";
import { joinRoomFromInvite, getCurrentOnlineRoomPlayerUids, getCurrentOnlineRoomId } from "./onlineBattleLazy.js"; // 【v463 perf11】オンライン対戦の画面は開いたときに読む（名前は元と同じ）
import { getActivePlayer } from "./playerProfile.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";

// 【2026-11-XX改訂・本人指示：招待通知を表示できる画面の拡大】以前は「ホーム画面
// （"start"）でだけ表示する」という固定の1画面限定だったが、「実際のバトルを邪魔しない
// 画面なら表示してよい」という指示により、js/presencePayloads.jsの
// canShowInviteNotification()（出題・回答中の画面以外はすべて許可）へ判定を一本化した。
// バトル中には絶対表示しない、という核心のルールはこちらの関数がそのまま担う。

// バナーの再判定（期限切れの掃除も含む）を、画面遷移が無いままでも取りこぼさないための
// 定期チェック間隔。招待の有効期限（5分）に対して十分細かく、かつ無駄なタイマー負荷にならない
// 長さとして選んだ。
const BANNER_RECHECK_INTERVAL_MS = 20000;

let elements = null;
let currentScreenName = null;
let latestRawInvites = {};
let activeInvites = [];
// 【2026-11-XX新設・本人の実機テスト指摘：招待通知の二段階UI】以前は招待が届くと
// 最初から「あとで／断る／参加する」の3ボタンを含むパネルが表示されており、実機で
// 「戻る」リンク等を覆ってしまうことがあった。まずコンパクトな1行通知だけを出し、
// 「確認する」を押した人だけ詳細（3択）を開く。js/playInviteUi.jsと同じ設計。
let isDetailExpanded = false;
let expandedForRoomId = null;
// 表示対象（activeInvitesからsnoozedRoomIdsを除いたもの）。accept/decline/laterの
// 各ハンドラは、常にこの配列の先頭（＝今バナーに表示されている招待）を対象にする。
let displayableInvites = [];
let isAcceptBusy = false;

// 【2026-11-XX改訂・本人指示：「あとで」のUX再設計】「あとで」を押した招待のroomIdを
// 保持する。Firebaseの招待データそのものには一切触れず、この端末のこのセッション内だけの
// 表示状態として扱う。
//
// 【改訂の経緯】以前は「画面が切り替わるたびにスヌーズを解除する」設計だったが、招待通知を
// 表示できる画面がホーム限定から「バトル中以外すべて」へ拡大したことで、「あとで」を押した
// 直後にメンバー紹介やフレンド画面へ移動しただけで、同じ招待バナーが即座に再表示されてしまう
// （＝「あとで」の意味が実質無くなる）という本人指摘を受け、以下の設計へ改めた。
//   ・「あとで」を押した招待は、ページの再読み込み（アプリを閉じて開き直す等）までは
//     自動的には再表示しない（画面を1回切り替えただけで何度も同じ招待を押し付けない）。
//   ・ただし、有効な招待がすべて「あとで」で隠れている間は、通常のバナーの代わりに
//     「📩 保留中の招待が◯件あります」という小さな再確認チップを表示し続ける
//     （renderBanner()参照）。これを押すといつでもスヌーズを解除して確認できるため、
//     「あとで」を押した招待に二度とアクセスできなくなることはない。
//   ・新しい招待が別途届いた場合は、その新しい招待はスヌーズされていないため、通常どおり
//     バナーとして表示される（あとで中の1件だけが再確認チップ側に退避する形になる）。
const snoozedRoomIds = new Set();

// ---- ①ロビーの「友達を招待」ピッカー ----
let pendingInviteRoomId = null;
const sendCooldownByRecipientUid = new Map();

function closeInvitePicker() {
  if (!elements) return;
  elements.pickerModal.hidden = true;
  pendingInviteRoomId = null;
}

// 【本人指示：プレイ中の相手にも招待は送れる】isPlayingは表示・送信後メッセージの
// 出し分けだけに使い、招待の送信自体を止める判定には一切使わない。
function buildInviteRow(profile, isPlaying) {
  const row = document.createElement("div");
  row.className = "room-invite-picker-row";

  const name = document.createElement("span");
  name.className = "room-invite-picker-row-name";
  // 【2026-11-XX新設・本人指示：「🎮 プレイ中」表示】招待する側にも、相手が今
  // 対戦・出題中かどうかが分かるようにする（詳しい曲名・モード・対戦相手までは出さない）。
  name.textContent = isPlaying ? `🎮 ${profile.displayName}` : `🟢 ${profile.displayName}`;
  row.appendChild(name);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary-button room-invite-picker-row-button";
  button.textContent = "招待する";
  button.addEventListener("click", async () => {
    if (!pendingInviteRoomId) return;
    const existing = sendCooldownByRecipientUid.get(profile.uid);
    if (!canResendInvite(existing, Date.now())) {
      button.textContent = "少し待ってから再送できます";
      return;
    }
    playSfx(SFX_EVENTS.UI_CLICK);
    button.disabled = true;
    const inviterDisplayName = getActivePlayer().playerName || "フレンド";
    const result = await sendRoomInvite({
      roomId: pendingInviteRoomId,
      recipientUid: profile.uid,
      inviterDisplayName,
    });
    button.disabled = false;
    if (result.ok) {
      sendCooldownByRecipientUid.set(profile.uid, { createdAt: Date.now() });
      // 【本人指示】プレイ中の相手へ送った場合は、その場では相手のプレイを邪魔しないこと・
      // ホームへ戻った時に通知されることが招待した側にも分かるようにする。
      button.textContent = isPlaying ? "招待しました（プレイ終了後に通知されます）" : "招待を送りました";
      setTimeout(() => {
        if (!button.isConnected) return;
        button.textContent = "招待する";
      }, INVITE_RESEND_COOLDOWN_MS);
    } else {
      // 【2026-11-XX修正】js/roomInvites.jsのsendRoomInvite()はもう"cooldown"を返さない
      // （クールダウン判定は、この関数の直前で行っている端末内のcanResendInvite()判定だけで
      // 十分なため）。ここに来るのは「送信に失敗しました」という素直な失敗のみ。
      button.textContent = "送信に失敗しました";
    }
  });
  row.appendChild(button);

  return row;
}

// 【2026-12-14 v449】開き直し・［もう一度試す］で古い待ちの答えを捨てるための番号
let invitePickerRequestSeq = 0;

async function loadInvitePickerList() {
  const requestSeq = ++invitePickerRequestSeq;
  elements.pickerList.innerHTML = "";
  elements.pickerEmpty.hidden = true;
  elements.pickerEmpty.textContent = "";
  elements.pickerLoading.hidden = false;

  // 【2026-12-14 v449】3つの読み込み（フレンド・オンライン状態・自分のID）をまとめて、決めた時間で打ち切る。
  // 以前は自分のIDの確認（ログイン待ち）とオンライン状態の読み込みに時間の決まりが無く、
  // 通信できないと「読み込み中…」のままだった。オンライン状態が読めなかったときに
  // 「今オンラインのフレンドはいません」と取り違えないよう、読めなかったことも失敗として扱う。
  const outcome = await loadWithDeadline(async () => {
    const [profilesResult, presenceResult, myUid] = await Promise.all([
      fetchAllPublicProfiles(),
      fetchAllPresenceOnceResult(),
      resolveWithin(getMyUid(), NETWORK_WAIT_TIMEOUT_MS, null),
    ]);
    if (!profilesResult.ok || !presenceResult.ok) return { ok: false };
    return { ok: true, profiles: profilesResult.profiles, presenceByUid: presenceResult.presenceByUid, myUid };
  });
  // ピッカーを開いたまま別のルームへ移動した等、応答が返ってきた時点で状況が変わって
  // いた場合は何もしない（本人指示と同じ「後から届いた古い応答で表示を壊さない」方針）。
  if (requestSeq !== invitePickerRequestSeq || elements.pickerModal.hidden) return;
  elements.pickerLoading.hidden = true;

  if (outcome.status !== NETWORK_LOAD_STATUS.OK) {
    // 案内は一覧の場所に出す（pickerEmpty は <p> なので、ボタンを入れる箱は入れない）
    elements.pickerList.appendChild(
      buildNetworkRetryNotice(document, {
        status: outcome.status,
        subject: "フレンドの一覧",
        onRetry: () => {
          playSfx(SFX_EVENTS.UI_CLICK);
          loadInvitePickerList();
        },
      })
    );
    return;
  }
  const { profiles, presenceByUid, myUid } = outcome.value;

  const now = getServerNowMs(); // 在席の lastSeen はサーバー時刻（v453：端末の時計のずれで「オンラインのフレンドがいません」にならないように）
  // 【2026-09-05新設・本人指示：実機フィードバックによる改善】既にこのルーム（招待先の
  // ルーム）にいる相手は、招待対象から除外する（既に同じルームにいる人を、同じルームへ
  // 改めて招待する意味が無いため）。
  const currentRoomPlayerUids = getCurrentOnlineRoomPlayerUids();
  const onlineFriends = profiles.filter(
    (profile) =>
      profile.uid !== myUid &&
      computeIsOnlineForDisplay(presenceByUid[profile.uid], now) &&
      !currentRoomPlayerUids.has(profile.uid)
  );

  if (onlineFriends.length === 0) {
    elements.pickerEmpty.hidden = false;
    elements.pickerEmpty.textContent = "今オンラインのフレンドはいません。";
    return;
  }

  onlineFriends.forEach((profile) =>
    elements.pickerList.appendChild(buildInviteRow(profile, presenceByUid[profile.uid]?.isPlaying === true))
  );
}

// ロビー画面から呼ぶ想定（js/main.jsの「友達を招待」ボタン配線から）。
export function openInvitePicker(roomId) {
  if (!elements || !roomId) return;
  pendingInviteRoomId = roomId;
  elements.pickerModal.hidden = false;
  loadInvitePickerList();
}

// ---- ②ホーム画面の招待バナー ----
function renderBanner() {
  if (!elements) return;
  // 【2026-12-16 v453】招待の期限（サーバー時刻で書かれる）は、サーバー時刻の推定で判定する（端末の時計が進んでいても消えて見えない）
  const now = getServerNowMs();
  activeInvites = listActiveInvites(latestRawInvites, now);
  // snoozedRoomIdsに無い有効期限切れの招待IDは、次にactiveInvitesへ現れることが無いため
  // 自然に意味を失う（掃除自体は下のcleanupExpiredInvitesが担当）。ここでは、有効期限が
  // 切れた招待をいつまでもsnoozedRoomIdsに残さないよう、現存する招待のroomId集合に無い
  // ものを取り除いておく（メモリリークにはならない規模だが、意味の無いIDを持ち続けない）。
  const activeRoomIdSet = new Set(activeInvites.map((invite) => invite.roomId));
  [...snoozedRoomIds].forEach((roomId) => {
    if (!activeRoomIdSet.has(roomId)) snoozedRoomIds.delete(roomId);
  });

  const expiredRoomIds = listExpiredInviteRoomIds(latestRawInvites, now);
  if (expiredRoomIds.length > 0) cleanupExpiredInvites(expiredRoomIds);

  // 「あとで」にした招待は、Firebase上のデータとしては有効なまま（activeInvitesには
  // 含まれ続ける）だが、バナーに表示する候補からは除外する。
  displayableInvites = activeInvites.filter((invite) => !snoozedRoomIds.has(invite.roomId));

  const canShowHere = !isAcceptBusy && canShowInviteNotification(currentScreenName);
  const topInvite = displayableInvites[0] ?? null;

  // 表示対象そのものが変わったら、常にコンパクト表示からやり直す。
  if (!topInvite || topInvite.roomId !== expandedForRoomId) {
    isDetailExpanded = false;
  }

  const shouldShowAnything = canShowHere && topInvite !== null;
  const shouldShowDetail = shouldShowAnything && isDetailExpanded;
  const shouldShowCompact = shouldShowAnything && !isDetailExpanded;
  // 有効な招待は残っているが、全部「あとで」で隠れている間だけ、小さな再確認チップを出す
  // （本人指示：「あとでを押した結果、その招待へ二度とアクセスできなくなるのは避ける」）。
  const shouldShowReminder = canShowHere && !shouldShowAnything && activeInvites.length > 0;

  if (elements.compact) {
    elements.compact.hidden = !shouldShowCompact;
    if (shouldShowCompact) {
      const restCount = activeInvites.length - 1;
      elements.compactText.textContent =
        restCount > 0
          ? `📨 ${topInvite.inviterDisplayName}さんからほか${restCount}件のルーム招待が届いています`
          : `📨 ${topInvite.inviterDisplayName}さんからルーム招待が届きました`;
    }
  }

  elements.banner.hidden = !shouldShowDetail;
  if (elements.bannerReminder) {
    elements.bannerReminder.hidden = !shouldShowReminder;
    elements.bannerReminder.textContent = shouldShowReminder
      ? `📩 保留中のルーム招待が${activeInvites.length}件あります`
      : "";
  }
  if (!shouldShowDetail) return;
  expandedForRoomId = topInvite.roomId;

  elements.bannerText.textContent = `${topInvite.inviterDisplayName}さんから対戦ルームへの招待が届いています`;
  // 「ほか◯件」は、今表示している1件を除いた「有効な招待の総数」（あとで中のものも含む）。
  // あとでにした招待も本人にとっては「まだ残っている招待」であるため、件数からは省かない。
  const restCount = activeInvites.length - 1;
  if (elements.bannerMoreLabel) {
    elements.bannerMoreLabel.hidden = restCount <= 0;
    elements.bannerMoreLabel.textContent = restCount > 0 ? `ほか${restCount}件の招待があります` : "";
  }
}

function handleCompactConfirmClick() {
  if (displayableInvites.length === 0) return;
  playSfx(SFX_EVENTS.UI_CLICK);
  isDetailExpanded = true;
  expandedForRoomId = displayableInvites[0].roomId;
  renderBanner();
}

function setBannerButtonsDisabled(disabled) {
  elements.bannerAcceptButton.disabled = disabled;
  elements.bannerDeclineButton.disabled = disabled;
  if (elements.bannerLaterButton) elements.bannerLaterButton.disabled = disabled;
}

async function handleAcceptClick() {
  if (isAcceptBusy || displayableInvites.length === 0) return;
  const topInvite = displayableInvites[0];

  // 【2026-09-06修正・真の同時実行テストで発見】canShowInviteNotification()は「対戦中の
  // 画面（出題・回答中）でなければ表示してよい」という基準のため、既に別のルームの
  // ロビーで待機中でもこのバナーは表示され得る。ここで「今どこかのルームに参加中か」を
  // 確認しないまま参加すると、joinRoomFromInvite()が新しいルームへは正しく参加させる一方、
  // 元居たルームからは何も退出処理をしないため、元のルームには「本人はもう居ないのに
  // connected:trueのまま」という幽霊プレイヤーが残ってしまう（実Firebaseで実際に再現・確認
  // 済み）。js/playInviteUi.jsの「一緒に遊ぶ」招待では既にこの確認（getCurrentOnlineRoomId()
  // !== null）が実装されており、同じ会話文言・同じガードをこちらにも揃える。
  if (getCurrentOnlineRoomId() !== null) {
    if (elements.bannerError) {
      elements.bannerError.textContent = "現在ルームに参加中です。先にルームから退出してください。";
      elements.bannerError.hidden = false;
    }
    return;
  }

  playSfx(SFX_EVENTS.UI_CONFIRM);
  isAcceptBusy = true;
  setBannerButtonsDisabled(true);

  const playerName = getActivePlayer().playerName || "プレイヤー";
  const result = await joinRoomFromInvite({ roomId: topInvite.roomId, playerName });

  setBannerButtonsDisabled(false);
  isAcceptBusy = false;

  // 【2026-09-06改訂・本人の実機報告：満員ルームへの招待で「参加するを押しても何も
  // 起きない」ように見える】招待が届いた時点では空きがあっても、実際に「参加する」を
  // 押す直前・直後に別の人が入って満員になっている場合がある（逆に、届いた時点で満員でも
  // その後1人退出して空くこともある）。そのため参加を試みた「その瞬間」の結果を正本とし、
  // reason:"full"（プレイヤー・観戦者どちらの定員超過も含む）のときだけは、
  // 「満員だった」という理由だけで招待自体を消費済み扱いにしない：招待はそのまま残し、
  // 5分の有効期限（js/roomInvitePayloads.jsのINVITE_EXPIRY_MS、変更なし）が来るまでは
  // 何度でも「参加する」を押しなおせるようにする。それ以外の失敗理由（ルーム自体が
  // 既に無い・バージョン不一致・未対応モード・書き込み失敗等）は、参加時点の最新状態で
  // 恒久的に無効と判明したケースであり、招待を残しても再度押せるだけで意味が無いため、
  // 従来どおりここで消費する。
  if (result.ok) {
    removeMyInvite(topInvite.roomId);
    if (elements.bannerError) elements.bannerError.hidden = true;
  } else if (result.reason === "full") {
    if (elements.bannerError) {
      elements.bannerError.textContent =
        "ルームが満員です。参加しようとしたルームは定員に達しているため、現在は参加できません。空きができたら、もう一度「参加する」を押してください。";
      elements.bannerError.hidden = false;
    }
  } else {
    if (elements.bannerError) {
      elements.bannerError.textContent = "ルームへの参加に失敗しました（ルームが終了している可能性があります）。";
      elements.bannerError.hidden = false;
    }
    // 【2026-09-06修正・最終QAフェーズの実機テストで発見】以前はここで即座に
    // removeMyInvite()していたが、Firebase側の削除がonValue()の再描画へ伝播すると
    // renderBanner()がtopInviteを見失ってバナーごと閉じてしまい、上で今まさに
    // 表示したエラー文を利用者が読む間もなく一緒に消えてしまっていた（「満員」以外の
    // 恒久的な失敗理由が、実質的に一度も見えないのと同じ状態だった）。エラー文を
    // 読む時間を確保するため、実際の削除を数秒遅らせる（動作確認済み：エラー表示自体は
    // renderBanner()の中でこの直後に即座に行われ、削除だけがここで4秒遅延する）。
    setTimeout(() => removeMyInvite(topInvite.roomId), 4000);
  }
  renderBanner();
}

// 「断る」：処理済み扱い（本人指示どおり）。Firebase上の招待データを削除する。
function handleDeclineClick() {
  if (displayableInvites.length === 0) return;
  playSfx(SFX_EVENTS.UI_BACK);
  const topInvite = displayableInvites[0];
  removeMyInvite(topInvite.roomId);
  renderBanner();
}

// 【本人指示：3択仕様】「あとで」：Firebase上の招待データには一切触れない（未処理のまま
// 有効期限まで残る）。この端末では、いま表示していたバナーだけをその場で閉じる。
// 他の招待（複数招待のうち残りの分）には一切影響しない。
function handleLaterClick() {
  if (displayableInvites.length === 0) return;
  playSfx(SFX_EVENTS.UI_BACK);
  const topInvite = displayableInvites[0];
  snoozedRoomIds.add(topInvite.roomId);
  renderBanner();
}

// 「保留中の招待が◯件あります」チップを押したとき：スヌーズを全解除し、あとでにしていた
// 招待をまとめて通常のバナーへ戻す。
function handleReminderClick() {
  playSfx(SFX_EVENTS.UI_CLICK);
  snoozedRoomIds.clear();
  renderBanner();
}

function handleInvitesUpdate(rawInvitesValue) {
  latestRawInvites = rawInvitesValue || {};
  renderBanner();
}

// 【動作確認用】Firebaseの実データを介さずに、invites/{自分のuid}の生データが届いた場合と
// 全く同じ経路（handleInvitesUpdate→renderBanner）を直接呼び出す。本番Firebase Rulesが
// 未公開の間、Browserペインで3択（参加する／あとで／断る）の表示・状態遷移を検証するために
// 追加した（実際のFirebase書き込みには一切触れない、副作用の無い診断用の入口）。
export function simulateInvitesUpdateForTesting(rawInvitesValue) {
  handleInvitesUpdate(rawInvitesValue);
}

// js/main.jsから一度だけ呼ぶ。
export function initRoomInviteUi(newElements) {
  elements = newElements;

  // 【実機相当のBrowserペイン確認で発見・修正】js/main.jsは起動時、このinitRoomInviteUi()
  // より前の時点で既にshowScreen("start")を呼び終えている（オンボーディング不要な
  // 既存ユーザーの場合）。onScreenChange()は「これから先に起きる画面切り替え」しか
  // 通知しないため、登録が遅れるこのタイミングでは最初のstart画面表示を取りこぼし、
  // currentScreenNameがnullのままになる＝home画面にいるのにバナーが一切表示されない、
  // という実害のあるバグになっていた。js/screens.jsのshowScreen()がdocument.body.dataset.
  // screenへ同期的に書き込んでいることを利用し、起動時点の現在画面をここで直接読み取って
  // 初期同期する。
  currentScreenName = document.body.dataset.screen ?? null;

  elements.compactConfirmButton?.addEventListener("click", handleCompactConfirmClick);
  elements.bannerAcceptButton.addEventListener("click", handleAcceptClick);
  elements.bannerDeclineButton.addEventListener("click", handleDeclineClick);
  elements.bannerLaterButton?.addEventListener("click", handleLaterClick);
  elements.bannerReminder?.addEventListener("click", handleReminderClick);

  elements.pickerCloseButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_BACK);
    closeInvitePicker();
  });
  elements.pickerModal.addEventListener("click", (event) => {
    if (event.target !== elements.pickerModal) return;
    playSfx(SFX_EVENTS.UI_BACK);
    closeInvitePicker();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || elements.pickerModal.hidden) return;
    playSfx(SFX_EVENTS.UI_BACK);
    closeInvitePicker();
  });

  // 【2026-11-XX再改訂・本人指示：「あとで」のUX再設計】以前はここで「画面が切り替わる
  // たびにスヌーズを解除する」処理をしていたが、招待バナーを表示できる画面が拡大した結果、
  // 単なる画面遷移だけで同じ招待バナーが即座に再表示され「あとで」の意味が薄れてしまう
  // という指摘を受け、画面遷移によるスヌーズ解除はやめた（snoozedRoomIds宣言部のコメント
  // 参照）。ここではcurrentScreenNameの更新とrenderBanner()の再判定だけを行う。
  onScreenChange((screenName) => {
    currentScreenName = screenName;
    renderBanner();
  });

  subscribeToMyInvites(handleInvitesUpdate);
  setInterval(renderBanner, BANNER_RECHECK_INTERVAL_MS);
}
