// v452 online係：Firebase Rules の網羅表（§10）。ローカルの Realtime Database エミュレーターだけを使う。
//
// ・Rules を名前空間ごとに読み込み、同じ「書き込み・読み取り」を、認証の有無・本人／他人・参加者／部外者・
//   作成／更新／削除・親のパスからの一括更新（multi-path update）・異常な値で試す。
// ・1件ごとに「危険な操作（拒否されるべき）」か「ふつうの操作（通るべき）」かを決めておき、
//   Rules ごとに「危険が通った」「ふつうが拒否された（互換の問題）」を数える。
// ・本番には一切繋がない（lib.mjs が 127.0.0.1 以外への通信と名前解決を拒否し、拒否した回数を記録する）。
//
// 使い方：node rules-matrix.mjs [出力JSON]
//   環境変数 RULESETS="名前=ファイル;名前=ファイル"（既定：リポジトリの3つ＋ v452 の案があれば足す）
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { as, adminSet, adminGet, putRules, TS, blockedExternal } from "./lib.mjs";

const REPO = new URL("../../../", import.meta.url);
const readText = (p) => readFileSync(/^[A-Za-z]:|^\//.test(p) ? p : new URL(p, REPO), "utf8");

const DEFAULT_RULESETS = [
  ["json", "firebase/database.rules.json"],
  ["v22", "firebase/database.rules.proposed.json"],
];
const RULESETS = process.env.RULESETS
  ? process.env.RULESETS.split(";").filter(Boolean).map((s) => s.split("="))
  : DEFAULT_RULESETS;

// ---- 試験用の世界（毎回この形に戻してから1件ずつ試す）----
// H=ホスト、G=参加者、S=観戦者、X=部外者（ルームのコードを知っているだけの別の利用者）、A=管理者、
// O=以前のID（G の旧ID）。ID はアプリの形（英数字）に合わせる。
const now = () => Date.now();
const IK = "identitykey-0123456789abcdef"; // 本人キー（16〜64文字）
function world({ status = "playing", gameMode = "timeAttack", questionStatus = "active", currentQuestionIndex = 0, questionCountValue = "5" } = {}) {
  const t = now();
  const participants = { H: { displayName: "H", isHost: true }, G: { displayName: "G", isHost: false } };
  return {
    admins: { A: true },
    publicProfiles: {
      H: { schemaVersion: 1, displayName: "H", identityKey: IK, unlockedAchievementIds: ["a1"], hasNoMissMaster: false, hasEqualLoveMaster: false, hasEqualLoveComplete: false, updatedAt: t },
      G: { schemaVersion: 1, displayName: "G", identityKey: IK, updatedAt: t },
      X: { schemaVersion: 1, displayName: "X", identityKey: IK, updatedAt: t },
      O: { schemaVersion: 1, displayName: "G-old", identityKey: IK, updatedAt: t },
    },
    presence: { G: { connections: { c1: true }, lastSeen: t, isPlaying: false } },
    timeAttackLeaderboardsV3: { intro: { 5: { all: { G: { displayName: "G", clearTimeMs: 12345, missCount: 0, achievedAt: t, identityKey: IK } } } } },
    invites: { G: { r1: { inviterUid: "H", inviterDisplayName: "H", recipientUid: "G", roomId: "r1", createdAt: t - 60000, expiresAt: t + 120000 } } },
    playInvites: { G: { p1: { inviterUid: "H", inviterDisplayName: "H", recipientUid: "G", createdAt: t, expiresAt: t + 200000, status: "pending" } } },
    playInviteOutbox: { H: { recipientUid: "G", recipientDisplayName: "G", inviteId: "p1", createdAt: t } },
    backups: { bG: { schemaVersion: 1, currentUid: "G", updatedAt: t, payload: { k: "v" }, displayName: "G" } },
    backupSecrets: { bG: { secret: "s".repeat(40), updatedAt: t } },
    uidSupersession: { O: { newUid: "G", backupId: "bG", recordedAt: t } },
    recoveryRequests: { 123456: { newUid: "G", status: "pending", requestedAt: t } },
    rooms: {
      r1: {
        host: "H", version: 1, status, createdAt: t - 600000, maxPlayers: 2, maxSpectators: 10, playerCount: 2,
        gameMode, activeMatchId: "m1", seed: 12345, countdownStartedAt: t - 120000, settingsRevision: 1,
        settings: { questionCountValue, categoryFilterValue: "title-track", rule: "normal", penaltySeconds: 2, battleRuleId: "steal", battleRuleVersion: 2, answerPoolSizeValue: 4 },
        players: {
          H: { name: "H", isHost: true, joinedAt: t, connected: true, ready: true, readyForRevision: 1 },
          G: { name: "G", isHost: false, joinedAt: t, connected: true, ready: true, readyForRevision: 1 },
        },
        spectators: { S: { name: "S", joinedAt: t, connected: true } },
        matches: {
          m0: { participants },
          m1: { participants, currentQuestionIndex, questionStatus, currentQuestionStartedAt: t - 5000, coopRoundNumber: 0 },
        },
      },
    },
  };
}

const P = "rooms/r1/matches/m1";
const goodResult = { completed: true, common: { elapsedMs: 23456, correctCount: 5, missCount: 1 }, detail: { reachedQuestionNumber: 5 } };
const goodAnswer = (extra = {}) => ({ selectedSongId: "song-001", hintLevel: 1, answeredAt: now(), submittedAt: TS, ...extra });
const goodProfile = (extra = {}) => ({ schemaVersion: 1, displayName: "G2", oshiMemberId: "m01", unlockedAchievementIds: ["a1", "a2"], hasNoMissMaster: true, hasEqualLoveMaster: false, hasEqualLoveComplete: false, identityKey: IK, dataStatus: { v: 1, audio: 80, audioTotal: 84, lyrics: 70, lyricsTotal: 83, calls: 46, callsUsable: 46, dataDate: "2026-12-01" }, updatedAt: TS, ...extra });
const lb = (extra = {}) => ({ displayName: "G", clearTimeMs: 9000, missCount: 0, achievedAt: now(), identityKey: IK, rule: "normal", source: "timeAttack", actualQuestionCount: 5, ...extra });

// [区分, 見出し, 種類("attack"=拒否されるべき / "normal"=通るべき / "info"=参考), 世界の設定, 準備, 実行]
// 準備・実行は (ns) => Promise。準備は owner 権限での書き込みなどで世界を整える。
const C = [];
const add = (area, title, kind, run, { w = {}, prep = null } = {}) => C.push({ area, title, kind, w, prep, run });

// ===== 未認証 =====
for (const [path, label] of [["rooms/r1", "ルーム"], ["publicProfiles", "公開プロフィール一覧"], ["presence", "在席一覧"], ["timeAttackLeaderboardsV3/intro/5/all", "ランキング"], ["backups/bG", "バックアップ"], ["uidSupersession/O/newUid", "旧ID→新ID"]]) {
  add("未認証", `読み取り：${label}`, "attack", (ns) => as(ns, null, "GET", path));
}
add("未認証", "書き込み：ルームを作る", "attack", (ns) => as(ns, null, "PUT", "rooms/r9", { host: "H", version: 1, status: "waiting" }));
add("未認証", "書き込み：公開プロフィール", "attack", (ns) => as(ns, null, "PUT", "publicProfiles/Z", goodProfile()));
add("未認証", "書き込み：ランキング", "attack", (ns) => as(ns, null, "PUT", "timeAttackLeaderboardsV3/intro/5/all/Z", lb()));

// ===== ルートの一覧の読み取り =====
add("一覧", "ログイン済みの他人がルームの一覧（rooms 全体）を読む", "attack", (ns) => as(ns, "X", "GET", "rooms"));
add("一覧", "ログイン済みの他人がバックアップの一覧を読む", "attack", (ns) => as(ns, "X", "GET", "backups"));
add("一覧", "ログイン済みの他人が招待の一覧（invites 全体）を読む", "attack", (ns) => as(ns, "X", "GET", "invites"));
add("一覧", "ログイン済みの他人が G 宛の招待を読む", "attack", (ns) => as(ns, "X", "GET", "invites/G"));
add("一覧", "ログイン済みの他人が G 宛の遊ぶ招待を読む", "attack", (ns) => as(ns, "X", "GET", "playInvites/G"));
add("一覧", "ログイン済みの他人が admins 全体を読む", "attack", (ns) => as(ns, "X", "GET", "admins"));
add("一覧", "ログイン済みの他人が backupSecrets を読む", "attack", (ns) => as(ns, "X", "GET", "backupSecrets/bG"));
add("一覧", "ログイン済みの他人が recoveryRequests 全体を読む", "attack", (ns) => as(ns, "X", "GET", "recoveryRequests"));
add("一覧", "ログイン済みの他人が uidSupersession の backupId を読む", "attack", (ns) => as(ns, "X", "GET", "uidSupersession/O/backupId"));
add("一覧", "［正常］ログイン済みなら公開プロフィール一覧を読める（フレンド機能）", "normal", (ns) => as(ns, "X", "GET", "publicProfiles"));
add("一覧", "［正常］ログイン済みなら在席一覧を読める（フレンド機能）", "normal", (ns) => as(ns, "X", "GET", "presence"));
add("一覧", "［正常］ログイン済みなら旧ID→新IDの newUid を読める（v2.2 の仕様）", "info", (ns) => as(ns, "X", "GET", "uidSupersession/O/newUid"));
add("一覧", "［参考］ルームのコードを知っていれば部外者もルーム全体を読める", "info", (ns) => as(ns, "X", "GET", "rooms/r1"));

// ===== 公開プロフィール（publicProfiles）=====
add("公開プロフィール", "［正常］本人がアプリと同じ形で書く（全項目）", "normal", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile()));
add("公開プロフィール", "［正常］本人がアプリの古い形で書く（dataStatus・identityKey なし。初めて作る）", "info", (ns) => as(ns, "Z", "PUT", "publicProfiles/Z", { schemaVersion: 1, displayName: "Z", oshiMemberId: null, unlockedAchievementIds: [], hasNoMissMaster: false, hasEqualLoveMaster: false, hasEqualLoveComplete: false, updatedAt: TS }));
add("公開プロフィール", "［正常］本人が消す（公開をやめる）", "normal", (ns) => as(ns, "G", "DELETE", "publicProfiles/G"));
add("公開プロフィール", "［正常］管理者が他人のカードを消す", "normal", (ns) => as(ns, "A", "DELETE", "publicProfiles/X"));
add("公開プロフィール", "［正常］新IDの本人が旧IDのカードを消す（対応表あり）", "normal", (ns) => as(ns, "G", "DELETE", "publicProfiles/O"));
add("公開プロフィール", "他人のカードを書き換える", "attack", (ns) => as(ns, "X", "PUT", "publicProfiles/G", goodProfile({ displayName: "乗っ取り" })));
add("公開プロフィール", "他人のカードの名前だけを書き換える（子のパス）", "attack", (ns) => as(ns, "X", "PUT", "publicProfiles/G/displayName", "乗っ取り"));
add("公開プロフィール", "他人のカードを消す", "attack", (ns) => as(ns, "X", "DELETE", "publicProfiles/G"));
add("公開プロフィール", "他人のカードを親から一括更新で消す（multi-path）", "attack", (ns) => as(ns, "X", "PATCH", "", { "publicProfiles/G": null, "publicProfiles/X/displayName": "X" }));
add("公開プロフィール", "管理者が他人のカードを書き換える（消す以外）", "attack", (ns) => as(ns, "A", "PUT", "publicProfiles/G", goodProfile({ displayName: "管理者が変更" })));
add("公開プロフィール", "本人キー（identityKey）を消す（既にあるのに）", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", { schemaVersion: 1, displayName: "G" }));
add("公開プロフィール", "本人キーが短すぎる（8文字）", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ identityKey: "short123" })));
add("公開プロフィール", "本人が任意のキーを足す（例：admin=true）", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ admin: true })));
add("公開プロフィール", "本人が大きなデータ（200KB の文字列）を載せる", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ blob: "x".repeat(200000) })));
add("公開プロフィール", "本人が名前を 5,000 文字にする", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ displayName: "x".repeat(5000) })));
add("公開プロフィール", "本人が名前を HTML（<img onerror>）にする（Rules では文字の中身は確かめられない）", "info", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ displayName: "<img src=x onerror=alert(1)>" })));
add("公開プロフィール", "本人が名前を数値（型違い）にする", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ displayName: 12345 })));
add("公開プロフィール", "本人が称号の一覧を 5,000 件にする", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ unlockedAchievementIds: Array.from({ length: 5000 }, (_, i) => `a${i}`) })));
add("公開プロフィール", "本人が称号の印を文字（型違い）にする", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ hasNoMissMaster: "yes" })));
add("公開プロフィール", "本人が dataStatus に知らない項目・大きな数", "attack", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ dataStatus: { v: 1, audio: 1e9, junk: "x".repeat(3000) } })));
add("公開プロフィール", "本人が updatedAt を未来（+1年）にする", "info", (ns) => as(ns, "G", "PUT", "publicProfiles/G", goodProfile({ updatedAt: now() + 365 * 864e5 })));
add("公開プロフィール", "本人が他人の本人キー（identityKey）をまねる（なりすましの材料）", "info", (ns) => as(ns, "X", "PUT", "publicProfiles/X", goodProfile({ displayName: "G", identityKey: IK })));
add("公開プロフィール", "ログインしただけの人（カードなし）が他人の旧IDのカードを消す（対応表なし）", "attack", (ns) => as(ns, "X", "DELETE", "publicProfiles/O"));
add("公開プロフィール", "旧ID→新IDの対応表を自分で作って他人のカードを消す（1回の一括更新）", "attack", (ns) => as(ns, "X", "PATCH", "", { "uidSupersession/G": { newUid: "X", backupId: "bG", recordedAt: now() }, "publicProfiles/G": null }));

// ===== 在席（presence）=====
add("在席", "［正常］本人が接続を足す（カードあり）", "normal", (ns) => as(ns, "G", "PUT", "presence/G/connections/c2", true));
add("在席", "［正常］本人が lastSeen をサーバー時刻で書く", "normal", (ns) => as(ns, "G", "PUT", "presence/G/lastSeen", TS));
add("在席", "［正常］本人が在席を全部消す", "normal", (ns) => as(ns, "G", "DELETE", "presence/G"));
add("在席", "他人の在席を書く", "attack", (ns) => as(ns, "X", "PUT", "presence/G/isPlaying", true));
add("在席", "他人の在席を消す", "attack", (ns) => as(ns, "X", "DELETE", "presence/G"));
add("在席", "カードの無い人が在席を作る（公開OFF）", "attack", (ns) => as(ns, "Z", "PUT", "presence/Z", { connections: { c1: true }, lastSeen: TS }));
add("在席", "本人が lastSeen を未来（+1日）にする", "attack", (ns) => as(ns, "G", "PUT", "presence/G/lastSeen", now() + 864e5));
add("在席", "本人が知らない項目を足す", "attack", (ns) => as(ns, "G", "PUT", "presence/G/junk", "x"));
add("在席", "本人が接続の印を文字にする", "attack", (ns) => as(ns, "G", "PUT", "presence/G/connections/c3", "x".repeat(1000)));
add("在席", "［参考］本人が接続の印を 500 個つくる（1回の一括更新。数の上限は Rules に無い）", "info", (ns) => as(ns, "G", "PATCH", "presence/G/connections", Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`k${i}`, true]))));

// ===== ランキング =====
add("ランキング", "［正常］本人の記録（V3）", "normal", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb()));
add("ランキング", "他人の記録を書き換える", "attack", (ns) => as(ns, "X", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ clearTimeMs: 1 })));
add("ランキング", "他人の記録を消す", "attack", (ns) => as(ns, "X", "DELETE", "timeAttackLeaderboardsV3/intro/5/all/G"));
add("ランキング", "［正常］管理者が他人の記録を消す", "normal", (ns) => as(ns, "A", "DELETE", "timeAttackLeaderboardsV3/intro/5/all/G"));
add("ランキング", "本人の記録：ミスあり（V3 はノーミスだけ）", "attack", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ missCount: 1 })));
add("ランキング", "本人の記録：知らない項目", "attack", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ junk: 1 })));
add("ランキング", "本人の記録：1時間以上", "attack", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ clearTimeMs: 3600000 })));
add("ランキング", "本人の記録：タイム 0ms（5問で0秒＝ありえない）", "attack", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ clearTimeMs: 0 })));
add("ランキング", "本人の記録：名前 41 文字", "attack", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/intro/5/all/G", lb({ displayName: "x".repeat(41) })));
add("ランキング", "本人の記録：存在しない区分（variant=zzz・問題数 99999）", "info", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboardsV3/zzz/99999/all/G", lb()));
add("ランキング", "本人の記録：旧形式 V1（今のアプリは書かない）", "info", (ns) => as(ns, "G", "PUT", "timeAttackLeaderboards/intro/5/G", { displayName: "G", clearTimeMs: 1, missCount: 0, achievedAt: now() }));

// ===== 管理者 =====
add("管理者", "自分を admins に足す", "attack", (ns) => as(ns, "X", "PUT", "admins/X", true));
add("管理者", "管理者が他人を admins に足す（Rules ではできない＝コンソールだけ）", "attack", (ns) => as(ns, "A", "PUT", "admins/X", true));
add("管理者", "［正常］管理者が自分の admins を読む", "normal", (ns) => as(ns, "A", "GET", "admins/A"));
add("管理者", "［正常］管理者がバックアップの一覧を読む", "normal", (ns) => as(ns, "A", "GET", "backups"));
add("管理者", "［正常］管理者が復旧依頼の一覧を読む", "normal", (ns) => as(ns, "A", "GET", "recoveryRequests"));
add("管理者", "管理者が backupSecrets を読む", "attack", (ns) => as(ns, "A", "GET", "backupSecrets/bG"));

// ===== 招待（ルームへの招待 invites）=====
add("招待", "［正常］ホストが招待を送る", "normal", (ns) => as(ns, "H", "PUT", "invites/X/r1", { inviterUid: "H", inviterDisplayName: "H", recipientUid: "X", roomId: "r1", createdAt: now(), expiresAt: now() + 200000 }), { w: { status: "waiting" } });
add("招待", "［正常］受け取った本人が消す", "normal", (ns) => as(ns, "G", "DELETE", "invites/G/r1"));
add("招待", "ホストでない人が招待を送る", "attack", (ns) => as(ns, "G", "PUT", "invites/X/r1", { inviterUid: "G", inviterDisplayName: "G", recipientUid: "X", roomId: "r1", createdAt: now(), expiresAt: now() + 200000 }));
add("招待", "送り主を他人に偽る", "attack", (ns) => as(ns, "X", "PUT", "invites/G/r1", { inviterUid: "H", inviterDisplayName: "H", recipientUid: "G", roomId: "r1", createdAt: now(), expiresAt: now() + 200000 }));
add("招待", "他人宛の招待を消す", "attack", (ns) => as(ns, "X", "DELETE", "invites/G/r1"));
add("招待", "期限を1日先にする", "attack", (ns) => as(ns, "H", "PUT", "invites/X/r1", { inviterUid: "H", inviterDisplayName: "H", recipientUid: "X", roomId: "r1", createdAt: now(), expiresAt: now() + 864e5 }));
add("招待", "30秒以内に同じ人へ送り直す（連打）", "attack", (ns) => as(ns, "H", "PUT", "invites/G/r1", { inviterUid: "H", inviterDisplayName: "H", recipientUid: "G", roomId: "r1", createdAt: now(), expiresAt: now() + 200000 }), { prep: (ns) => adminSet(ns, "invites/G/r1/createdAt", now() - 5000) });

// ===== 遊ぶ招待（playInvites）=====
const pinv = (extra = {}) => ({ inviterUid: "X", inviterDisplayName: "X", recipientUid: "G", createdAt: now(), expiresAt: now() + 200000, status: "pending", ...extra });
add("遊ぶ招待", "［正常］招待を送る（新しい ID）", "normal", (ns) => as(ns, "X", "PUT", "playInvites/G/p2", pinv()));
add("遊ぶ招待", "［正常］受け取った本人が承諾する", "normal", (ns) => as(ns, "G", "PUT", "playInvites/G/p1/status", "accepted"));
add("遊ぶ招待", "［正常］受け取った本人が消す", "normal", (ns) => as(ns, "G", "DELETE", "playInvites/G/p1"));
add("遊ぶ招待", "［正常］送り主が取り消す（消す）", "normal", (ns) => as(ns, "H", "DELETE", "playInvites/G/p1"));
add("遊ぶ招待", "送り主を偽る", "attack", (ns) => as(ns, "X", "PUT", "playInvites/G/p2", pinv({ inviterUid: "H" })));
add("遊ぶ招待", "既にある招待を上書きする", "attack", (ns) => as(ns, "X", "PUT", "playInvites/G/p1", pinv()));
add("遊ぶ招待", "第三者が状態を承諾にする", "attack", (ns) => as(ns, "X", "PUT", "playInvites/G/p1/status", "accepted"));
add("遊ぶ招待", "送り主が自分で承諾にする（pending→accepted）", "attack", (ns) => as(ns, "H", "PUT", "playInvites/G/p1/status", "accepted"));
add("遊ぶ招待", "第三者が消す", "attack", (ns) => as(ns, "X", "DELETE", "playInvites/G/p1"));
add("遊ぶ招待", "最初から roomId 付きで送る", "attack", (ns) => as(ns, "X", "PUT", "playInvites/G/p2", pinv({ roomId: "r1" })));
add("遊ぶ招待", "他人のルームの ID を付ける", "attack", (ns) => as(ns, "H", "PUT", "playInvites/G/p1/roomId", "r1"), { prep: (ns) => adminSet(ns, "playInvites/G/p1/status", "accepted"), w: { status: "playing" } });
add("遊ぶ招待", "［参考］同じ人へ招待を 50 件まとめて送る（数の上限は Rules に無い）", "info", (ns) => as(ns, "X", "PATCH", "playInvites/G", Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`q${i}`, pinv()]))));
add("遊ぶ招待", "送り箱（outbox）を他人の名前で作る", "attack", (ns) => as(ns, "X", "PUT", "playInviteOutbox/G", { recipientUid: "H", recipientDisplayName: "H", inviteId: "q", createdAt: now() }));

// ===== バックアップ・引き継ぎコード =====
add("バックアップ", "［正常］本人が自分のバックアップを更新する", "normal", (ns) => as(ns, "G", "PATCH", "backups/bG", { updatedAt: now(), payload: { k: "v2" } }));
add("バックアップ", "［正常］本人が新しいバックアップを作る", "normal", (ns) => as(ns, "X", "PUT", "backups/bX", { schemaVersion: 1, currentUid: "X", updatedAt: now(), payload: { k: 1 } }));
add("バックアップ", "他人のバックアップを読む", "attack", (ns) => as(ns, "X", "GET", "backups/bG"));
add("バックアップ", "他人のバックアップを書き換える", "attack", (ns) => as(ns, "X", "PATCH", "backups/bG", { currentUid: "X", updatedAt: now() }));
add("バックアップ", "他人のバックアップを消す", "attack", (ns) => as(ns, "X", "DELETE", "backups/bG"));
add("バックアップ", "引き継ぎコードを他人のバックアップに付ける", "attack", (ns) => as(ns, "X", "PUT", "backups/bG/transfer", { secret: "t".repeat(20), createdAt: now(), expiresAt: now() + 60000 }));
add("バックアップ", "引き継ぎコードで、合言葉なしに他人のバックアップを取る", "attack", (ns) => as(ns, "X", "PATCH", "backups/bG", { currentUid: "X", transfer: { secret: "t".repeat(20), usedAt: TS } }), { prep: (ns) => adminSet(ns, "backups/bG/transfer", { secret: "t".repeat(20), createdAt: now(), expiresAt: now() + 600000 }) });
add("バックアップ", "引き継ぎコードの期限を 2 日先にする", "attack", (ns) => as(ns, "G", "PUT", "backups/bG/transfer", { secret: "t".repeat(20), createdAt: now(), expiresAt: now() + 2 * 864e5 }));
add("バックアップ", "backupSecrets を他人のバックアップに作る", "attack", (ns) => as(ns, "X", "PUT", "backupSecrets/bG", { secret: "x".repeat(40), updatedAt: now() }));
add("バックアップ", "管理者がバックアップの持ち主を自分にする", "attack", (ns) => as(ns, "A", "PATCH", "backups/bG", { currentUid: "A", updatedAt: now() }));
add("バックアップ", "本人が知らない項目を足す", "attack", (ns) => as(ns, "G", "PATCH", "backups/bG", { junk: 1 }));

// ===== 旧ID→新ID（uidSupersession）・復旧依頼 =====
add("引き継ぎ", "他人の旧IDの対応表を作る（バックアップの previousUids なし）", "attack", (ns) => as(ns, "X", "PUT", "uidSupersession/G", { newUid: "X", backupId: "bG", recordedAt: now() }));
add("引き継ぎ", "既にある対応表を書き換える", "attack", (ns) => as(ns, "X", "PUT", "uidSupersession/O", { newUid: "X", backupId: "bX", recordedAt: now() }));
add("引き継ぎ", "他人の対応表を消す", "attack", (ns) => as(ns, "X", "DELETE", "uidSupersession/O"));
add("引き継ぎ", "［正常］復旧依頼を出す（6桁）", "normal", (ns) => as(ns, "X", "PUT", "recoveryRequests/654321", { newUid: "X", status: "pending", requestedAt: now() }));
add("引き継ぎ", "復旧依頼を他人の名前で出す", "attack", (ns) => as(ns, "X", "PUT", "recoveryRequests/654321", { newUid: "G", status: "pending", requestedAt: now() }));
add("引き継ぎ", "既にある復旧依頼を上書きする", "attack", (ns) => as(ns, "X", "PUT", "recoveryRequests/123456", { newUid: "X", status: "pending", requestedAt: now() }));
add("引き継ぎ", "復旧依頼を解決済みにする（管理者でない）", "attack", (ns) => as(ns, "X", "PUT", "recoveryRequests/654321", { newUid: "X", status: "resolved", requestedAt: now() }));
add("引き継ぎ", "他人の復旧依頼を読む", "attack", (ns) => as(ns, "X", "GET", "recoveryRequests/123456"));

// ===== ルーム（ロビー）=====
const newRoom = (uid, extra = {}) => ({ version: 1, host: uid, createdAt: now(), maxPlayers: 4, maxSpectators: 10, status: "waiting", gameMode: "timeAttack", settings: { questionCountValue: "5" }, settingsRevision: 0, playerCount: 1, players: { [uid]: { name: uid, isHost: true, joinedAt: now(), connected: true, ready: false, readyForRevision: 0 } }, ...extra });
add("ルーム", "［正常］ルームを作る", "normal", (ns) => as(ns, "X", "PUT", "rooms/r9", newRoom("X")));
add("ルーム", "ホストを他人にしてルームを作る", "attack", (ns) => as(ns, "X", "PUT", "rooms/r9", newRoom("H")));
add("ルーム", "既にあるルームを上書きして乗っ取る", "attack", (ns) => as(ns, "X", "PUT", "rooms/r1", newRoom("X")));
add("ルーム", "作るときに試合（matches）を入れておく", "attack", (ns) => as(ns, "X", "PUT", "rooms/r9", newRoom("X", { matches: { m1: { results: { X: goodResult } } } })));
add("ルーム", "作るときに他人を players に入れる", "attack", (ns) => as(ns, "X", "PUT", "rooms/r9", newRoom("X", { players: { X: { name: "X" }, G: { name: "G" } }, playerCount: 1 })));
add("ルーム", "定員 1000 人のルームを作る", "attack", (ns) => as(ns, "X", "PUT", "rooms/r9", newRoom("X", { maxPlayers: 1000 })));
add("ルーム", "［正常］ホストがルームを消す", "normal", (ns) => as(ns, "H", "DELETE", "rooms/r1"));
add("ルーム", "参加者がルームを消す", "attack", (ns) => as(ns, "G", "DELETE", "rooms/r1"));
add("ルーム", "参加者が status を変える", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/status", "result"));
add("ルーム", "参加者が設定を変える", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/settings/questionCountValue", "50"));
add("ルーム", "参加者が seed を変える", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/seed", 1));
add("ルーム", "参加者が自分をホストにする（ホストが接続中）", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/host", "G"));
add("ルーム", "［正常］ホストが切断中なら参加者がホストを引き継ぐ", "normal", (ns) => as(ns, "G", "PUT", "rooms/r1/host", "G"), { prep: (ns) => adminSet(ns, "rooms/r1/players/H/connected", false) });
add("ルーム", "観戦者が、切断中のホストを引き継ぐ", "attack", (ns) => as(ns, "S", "PUT", "rooms/r1/host", "S"), { prep: (ns) => adminSet(ns, "rooms/r1/players/H/connected", false) });
add("ルーム", "部外者が players に自分を書いてから、切断中のホストを引き継ぐ（一括更新）", "attack", (ns) => as(ns, "X", "PATCH", "rooms/r1", { "players/X": { name: "X", connected: true }, host: "X" }), { prep: (ns) => adminSet(ns, "rooms/r1/players/H/connected", false) });
add("ルーム", "［正常］ホストが別の参加者へホストを渡す", "normal", (ns) => as(ns, "H", "PUT", "rooms/r1/host", "G"));
add("ルーム", "ホストを存在しない人へ渡す", "attack", (ns) => as(ns, "H", "PUT", "rooms/r1/host", "nobody"));
add("ルーム", "ホストの値をパスの形（../admins）にする", "attack", (ns) => as(ns, "H", "PUT", "rooms/r1/host", "../admins"));
add("ルーム", "［正常］参加する（players と playerCount を一緒に）", "normal", (ns) => as(ns, "X", "PATCH", "", { "rooms/r1/players/X": { name: "X", isHost: false, joinedAt: now(), connected: true, ready: false, readyForRevision: 0 }, "rooms/r1/playerCount": 3 }), { w: { status: "waiting" }, prep: (ns) => adminSet(ns, "rooms/r1/maxPlayers", 4) });
add("ルーム", "定員いっぱい（2/2）のルームへ playerCount を増やして参加", "attack", (ns) => as(ns, "X", "PATCH", "", { "rooms/r1/players/X": { name: "X", connected: true }, "rooms/r1/playerCount": 3 }), { w: { status: "waiting" } });
add("ルーム", "定員いっぱい（2/2）のルームへ playerCount に触れずに players だけ書いて入る", "attack", (ns) => as(ns, "X", "PUT", "rooms/r1/players/X", { name: "X", isHost: false, joinedAt: now(), connected: true, ready: false, readyForRevision: 0 }), { w: { status: "waiting" } });
add("ルーム", "対戦中のルームへ players として入る（部外者）", "attack", (ns) => as(ns, "X", "PUT", "rooms/r1/players/X", { name: "X", connected: true }));
add("ルーム", "参加者が playerCount を 1 減らす（人が減っていないのに）", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/playerCount", 1), { w: { status: "waiting" } });
add("ルーム", "参加者が playerCount を負にする（-1 を何度も）", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/playerCount", -1), { w: { status: "waiting" }, prep: (ns) => adminSet(ns, "rooms/r1/playerCount", 0) });
add("ルーム", "参加者が自分の players に任意の大きなデータを書く（100KB）", "attack", (ns) => as(ns, "G", "PATCH", "rooms/r1/players/G", { name: "x".repeat(100000) }));
add("ルーム", "参加者が自分の isHost を true にする（表示の印）", "info", (ns) => as(ns, "G", "PATCH", "rooms/r1/players/G", { isHost: true }));
add("ルーム", "他人の players を書き換える", "attack", (ns) => as(ns, "X", "PATCH", "rooms/r1/players/G", { name: "乗っ取り" }));
add("ルーム", "他人の connected を false にする（ホストの引き継ぎの準備）", "attack", (ns) => as(ns, "G", "PUT", "rooms/r1/players/H/connected", false));
add("ルーム", "［正常］参加者が他人の ready 確認（ruleConfirmed）を false に戻す", "normal", (ns) => as(ns, "G", "PUT", "rooms/r1/players/H/ruleConfirmed", false));
add("ルーム", "部外者が他人の ruleConfirmed を false に戻す", "attack", (ns) => as(ns, "X", "PUT", "rooms/r1/players/H/ruleConfirmed", false));
add("ルーム", "［正常］ホストが待機中に参加者をキックする", "normal", (ns) => as(ns, "H", "PATCH", "", { "rooms/r1/players/G": null, "rooms/r1/playerCount": 1 }), { w: { status: "waiting" } });
add("ルーム", "ホストが対戦中に参加者をキックする", "attack", (ns) => as(ns, "H", "DELETE", "rooms/r1/players/G"));
add("ルーム", "参加者が他人をキックする", "attack", (ns) => as(ns, "G", "DELETE", "rooms/r1/players/H"));
add("ルーム", "観戦者として他人の名前で入る", "attack", (ns) => as(ns, "X", "PUT", "rooms/r1/spectators/G", { name: "G", connected: true }));
add("ルーム", "［参考］観戦者の定員（10人）を超えて入る（11人目）", "info", (ns) => as(ns, "X", "PUT", "rooms/r1/spectators/X", { name: "X", connected: true }), { prep: (ns) => adminSet(ns, "rooms/r1/spectators", Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`s${i}`, { name: `s${i}` }]))) });
add("ルーム", "ホストが gameMode を対戦中に変える", "attack", (ns) => as(ns, "H", "PUT", "rooms/r1/gameMode", "lyricsQuiz"));

// ===== 対戦（試合のデータ）=====
add("対戦", "［正常］結果：ふつうの値（参加者G）", "normal", (ns) => as(ns, "G", "PUT", `${P}/results/G`, goodResult));
add("対戦", "結果：正解数が異常に大きい（1e9）", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, common: { ...goodResult.common, correctCount: 1e9 } }));
add("対戦", "結果：正解数が問題数（5）より多い（6）", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, common: { ...goodResult.common, correctCount: 6 } }));
add("対戦", "結果：到達問題数 9999", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, detail: { reachedQuestionNumber: 9999 } }));
add("対戦", "結果：detail に任意の大きなデータ（50KB）", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, detail: { reachedQuestionNumber: 5, junk: "x".repeat(50000) } }));
add("対戦", "結果：タイム 0ms（Rules では防げない・自己申告）", "info", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, common: { ...goodResult.common, elapsedMs: 0 } }));
add("対戦", "結果：負のミス数", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, common: { ...goodResult.common, missCount: -1 } }));
add("対戦", "結果：二重送信（2回目）", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, { ...goodResult, common: { ...goodResult.common, elapsedMs: 1 } }), { prep: (ns) => as(ns, "G", "PUT", `${P}/results/G`, goodResult) });
add("対戦", "結果：消してから送り直す（DELETE）", "attack", (ns) => as(ns, "G", "DELETE", `${P}/results/G`), { prep: (ns) => as(ns, "G", "PUT", `${P}/results/G`, goodResult) });
add("対戦", "結果：対戦終了後（status=result）", "attack", (ns) => as(ns, "G", "PUT", `${P}/results/G`, goodResult), { w: { status: "result" } });
add("対戦", "結果：前の試合 m0 へ", "attack", (ns) => as(ns, "G", "PUT", `rooms/r1/matches/m0/results/G`, goodResult));
add("対戦", "結果：部外者Xが自分の結果を書く", "attack", (ns) => as(ns, "X", "PUT", `${P}/results/X`, goodResult));
add("対戦", "結果：観戦者Sが自分の結果を書く", "attack", (ns) => as(ns, "S", "PUT", `${P}/results/S`, goodResult));
add("対戦", "結果：ホストがGの結果を書く", "attack", (ns) => as(ns, "H", "PUT", `${P}/results/G`, goodResult));
add("対戦", "結果：参加者が親（matches/m1）から一括で他人の結果も書く", "attack", (ns) => as(ns, "G", "PATCH", P, { "results/G": goodResult, "results/H": { ...goodResult, common: { elapsedMs: 999999, correctCount: 0, missCount: 9 } } }));
add("対戦", "進み具合：answeredCount 999", "attack", (ns) => as(ns, "G", "PUT", `${P}/progress/G`, { answeredCount: 999, finished: false, updatedAt: TS }));
add("対戦", "進み具合：answeredCount を減らす", "attack", (ns) => as(ns, "G", "PUT", `${P}/progress/G`, { answeredCount: 1, finished: false, updatedAt: TS }), { prep: (ns) => as(ns, "G", "PUT", `${P}/progress/G`, { answeredCount: 3, finished: false, updatedAt: TS }) });
add("対戦", "［正常］進み具合：answeredCount 5・終わり", "normal", (ns) => as(ns, "G", "PATCH", "", { [`${P}/progress/G/answeredCount`]: 5, [`${P}/progress/G/finished`]: true, [`${P}/progress/G/updatedAt`]: TS }));
add("対戦", "参加者が participants に他人を足す", "attack", (ns) => as(ns, "G", "PUT", `${P}/participants/X`, { displayName: "X", isHost: false }));
add("対戦", "ホストが対戦中に participants へ部外者を足す", "info", (ns) => as(ns, "H", "PUT", `${P}/participants/X`, { displayName: "X", isHost: false }));
add("対戦", "参加者が他人の leftDuringMatch を書く", "attack", (ns) => as(ns, "G", "PUT", `${P}/participants/H/leftDuringMatch`, true));
add("対戦", "［正常］参加者が自分の leftDuringMatch を書く", "normal", (ns) => as(ns, "G", "PUT", `${P}/participants/G/leftDuringMatch`, true));
add("対戦", "部外者：試合を無効にする（matchInvalidated）", "attack", (ns) => as(ns, "X", "PUT", `${P}/matchInvalidated`, { reportedByUid: "X", reportedAt: now() }));
add("対戦", "［参考］参加者：試合を無効にする（音のトラブル。仕様）", "info", (ns) => as(ns, "G", "PUT", `${P}/matchInvalidated`, { reportedByUid: "G", reportedAt: now() }));
add("対戦", "部外者：試合の publicProfiles に任意の大きなデータ（5,000文字）", "attack", (ns) => as(ns, "X", "PUT", `${P}/publicProfiles/X`, { anything: "x".repeat(5000) }));
add("対戦", "参加者：試合の publicProfiles に任意の大きなデータ（200KB）", "attack", (ns) => as(ns, "G", "PUT", `${P}/publicProfiles/G`, { anything: "x".repeat(200000) }));
add("対戦", "部外者：questionActivity（終わった試合 m0 にも）", "attack", (ns) => as(ns, "X", "PUT", `rooms/r1/matches/m0/questionActivity/0/X`, now()));
add("対戦", "部外者：audioFailures（一瞬の問題を無効にできる）", "attack", (ns) => as(ns, "X", "PUT", `${P}/audioFailures/0/X`, true), { w: { gameMode: "instantBattle" } });
add("対戦", "観戦者：audioFailures", "attack", (ns) => as(ns, "S", "PUT", `${P}/audioFailures/0/S`, true), { w: { gameMode: "instantBattle" } });
add("対戦", "［正常］参加者：audioFailures", "normal", (ns) => as(ns, "G", "PUT", `${P}/audioFailures/0/G`, true), { w: { gameMode: "instantBattle" } });
add("対戦", "［正常］参加者：questionActivity", "normal", (ns) => as(ns, "G", "PUT", `${P}/questionActivity/0/G`, now()));
add("対戦", "部外者：存在しない試合 m9 に questionActivity を書く（ゴミを増やせる）", "attack", (ns) => as(ns, "X", "PUT", `rooms/r1/matches/m9/questionActivity/0/X`, 1));
add("対戦", "参加者：試合の下に知らない項目（matches/m1/junk）", "attack", (ns) => as(ns, "G", "PUT", `${P}/junk`, "x"));
add("対戦", "参加者：currentQuestionIndex を進める（ホスト専用）", "attack", (ns) => as(ns, "G", "PUT", `${P}/currentQuestionIndex`, 3));

// 歌詞クイズ対戦
const LQ = { w: { gameMode: "lyricsQuiz" } };
add("歌詞対戦", "［正常］回答", "normal", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()), LQ);
add("歌詞対戦", "回答：ヒント段階 5", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer({ hintLevel: 5 })), LQ);
add("歌詞対戦", "回答：二重送信", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer({ selectedSongId: "song-002" })), { ...LQ, prep: (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()) });
add("歌詞対戦", "回答：締め切り後（resolved）", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()), { w: { gameMode: "lyricsQuiz", questionStatus: "resolved" } });
add("歌詞対戦", "回答：前の問題へ", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()), { w: { gameMode: "lyricsQuiz", currentQuestionIndex: 1 } });
add("歌詞対戦", "回答：部外者", "attack", (ns) => as(ns, "X", "PUT", `${P}/answers/0/X`, goodAnswer()), LQ);
add("歌詞対戦", "回答：送信時刻を過去に", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer({ submittedAt: now() - 3600000 })), LQ);
add("歌詞対戦", "回答：送信時刻を未来に（早押しの問題が終わらなくなる）", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer({ submittedAt: now() + 3600000 })), LQ);
add("歌詞対戦", "回答：selectedSongId に 10KB の文字列", "attack", (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer({ selectedSongId: "x".repeat(10000) })), LQ);
add("歌詞対戦", "早押し：回答なしで claim", "attack", (ns) => as(ns, "G", "PUT", `${P}/questionClaims/0/winner`, { uid: "G", submittedAt: TS }), LQ);
add("歌詞対戦", "［正常］早押し：回答のあと claim（今の2段階）", "normal", (ns) => as(ns, "G", "PUT", `${P}/questionClaims/0/winner`, { uid: "G", submittedAt: TS }), { ...LQ, prep: (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()) });
add("歌詞対戦", "早押し：回答と claim を1回で（方式 b。今の Rules では拒否＝b の前提）", "info", (ns) => as(ns, "G", "PATCH", "", { [`${P}/answers/0/G`]: goodAnswer(), [`${P}/questionClaims/0/winner`]: { uid: "G", submittedAt: TS } }), LQ);
add("歌詞対戦", "早押し：1回で送るが、回答を他人の名前で（b の悪用）", "attack", (ns) => as(ns, "G", "PATCH", "", { [`${P}/answers/0/H`]: goodAnswer(), [`${P}/questionClaims/0/winner`]: { uid: "G", submittedAt: TS } }), LQ);
add("歌詞対戦", "早押し：1回で送るが、claim の uid を他人に（b の悪用）", "attack", (ns) => as(ns, "G", "PATCH", "", { [`${P}/answers/0/G`]: goodAnswer(), [`${P}/questionClaims/0/winner`]: { uid: "H", submittedAt: TS } }), LQ);
add("歌詞対戦", "早押し：1回で送るが、締め切り後（b の悪用）", "attack", (ns) => as(ns, "G", "PATCH", "", { [`${P}/answers/0/G`]: goodAnswer(), [`${P}/questionClaims/0/winner`]: { uid: "G", submittedAt: TS } }), { w: { gameMode: "lyricsQuiz", questionStatus: "resolved" } });
add("歌詞対戦", "早押し：1回で送るが、部外者（b の悪用）", "attack", (ns) => as(ns, "X", "PATCH", "", { [`${P}/answers/0/X`]: goodAnswer(), [`${P}/questionClaims/0/winner`]: { uid: "X", submittedAt: TS } }), LQ);
add("歌詞対戦", "早押し：claim の送信時刻を偽る", "attack", (ns) => as(ns, "G", "PUT", `${P}/questionClaims/0/winner`, { uid: "G", submittedAt: 1 }), { ...LQ, prep: (ns) => as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()) });
add("歌詞対戦", "早押し：先の勝者を上書き", "attack", (ns) => as(ns, "G", "PUT", `${P}/questionClaims/0/winner`, { uid: "G", submittedAt: TS }), { ...LQ, prep: async (ns) => { await as(ns, "H", "PUT", `${P}/answers/0/H`, goodAnswer()); await as(ns, "H", "PUT", `${P}/questionClaims/0/winner`, { uid: "H", submittedAt: TS }); await as(ns, "G", "PUT", `${P}/answers/0/G`, goodAnswer()); } });
add("歌詞対戦", "早押し：勝者を消す", "attack", (ns) => as(ns, "G", "DELETE", `${P}/questionClaims/0/winner`), { ...LQ, prep: async (ns) => { await as(ns, "H", "PUT", `${P}/answers/0/H`, goodAnswer()); await as(ns, "H", "PUT", `${P}/questionClaims/0/winner`, { uid: "H", submittedAt: TS }); } });
add("歌詞対戦", "歌詞の結果を参加者が書く", "attack", (ns) => as(ns, "G", "PUT", `${P}/lyricsResults/G`, { ruleVersion: 2, completed: true, common: { elapsedMs: 1, correctCount: 99, missCount: 0 } }), LQ);
add("歌詞対戦", "点数の表を参加者が書く", "attack", (ns) => as(ns, "G", "PUT", `${P}/scoreSnapshot`, { questionsScoredCount: 1, updatedAt: 1, scoresByUid: { G: { totalPoints: 999, correctCount: 9 } } }), LQ);
add("歌詞対戦", "［参考］ホストが点数の表に大きな点を書く（ホストを信用する作り）", "info", (ns) => as(ns, "H", "PUT", `${P}/scoreSnapshot`, { questionsScoredCount: 1, updatedAt: 1, scoresByUid: { H: { totalPoints: 1e9, correctCount: 1e9 } } }), LQ);
add("歌詞対戦", "参加者が他人の forcedSkips を書く（ホスト専用）", "attack", (ns) => as(ns, "G", "PUT", `${P}/forcedSkips/0/H`, true), LQ);
add("歌詞対戦", "参加者が lyricsMatchCheck に任意の項目", "attack", (ns) => as(ns, "G", "PUT", `rooms/r1/players/G/lyricsMatchCheck`, { v: 1, matchId: "m1", questionCount: 5, fingerprint: "f", questionHashes: "h", junk: 1 }), LQ);
add("歌詞対戦", "参加者が lyricsCoverage.capability の songHashes を 7,000 文字に", "attack", (ns) => as(ns, "G", "PUT", `rooms/r1/players/G/lyricsCoverage/capability`, { v: 1, uniquenessRulesVersion: 1, engineVersion: 1, tablesSignature: "t", catalogSignature: "c", songHashes: "x".repeat(7000) }), LQ);

// 一瞬バトル・一瞬協力
const IB = { w: { gameMode: "instantBattle" } };
add("一瞬対戦", "［正常］回答", "normal", (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-001", replayCount: 2, submittedAt: TS }), IB);
add("一瞬対戦", "回答：聞き直し -1", "attack", (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-001", replayCount: -1, submittedAt: TS }), IB);
add("一瞬対戦", "回答：二重送信", "attack", (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-002", replayCount: 0, submittedAt: TS }), { ...IB, prep: (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-001", replayCount: 0, submittedAt: TS }) });
add("一瞬対戦", "回答：終了後", "attack", (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-001", replayCount: 0, submittedAt: TS }), { w: { gameMode: "instantBattle", status: "result" } });
add("一瞬対戦", "回答：送信時刻を偽る", "attack", (ns) => as(ns, "G", "PUT", `${P}/instantAnswers/0/G`, { selectedSongId: "song-001", replayCount: 0, submittedAt: 1 }), IB);
add("一瞬対戦", "結果を参加者が書く", "attack", (ns) => as(ns, "G", "PUT", `${P}/instantBattleResults`, { G: { correctCount: 9, correctOnlyReplaySum: 0, rank: 1 } }), IB);
const CO = { w: { gameMode: "instantCoop" } };
add("一瞬協力", "［正常］投票", "normal", (ns) => as(ns, "G", "PUT", `${P}/coopVotes/0/0/G`, { selectedSongId: "song-001", submittedAt: TS }), CO);
add("一瞬協力", "投票：違う回（round 1）", "attack", (ns) => as(ns, "G", "PUT", `${P}/coopVotes/0/1/G`, { selectedSongId: "song-001", submittedAt: TS }), CO);
add("一瞬協力", "投票：部外者", "attack", (ns) => as(ns, "X", "PUT", `${P}/coopVotes/0/0/X`, { selectedSongId: "song-001", submittedAt: TS }), CO);
add("一瞬協力", "投票：送信時刻を偽る", "attack", (ns) => as(ns, "G", "PUT", `${P}/coopVotes/0/0/G`, { selectedSongId: "song-001", submittedAt: 1 }), CO);
add("一瞬協力", "チームの結果を参加者が書く", "attack", (ns) => as(ns, "G", "PUT", `${P}/coopTeamResult`, { totalQuestions: 5, correctCount: 5, totalSharedReplayCount: 0 }), CO);
// 音のトラブルの立て直し
add("音のトラブル", "［正常］参加者が報告", "normal", (ns) => as(ns, "G", "PUT", `${P}/audioTroubleRecovery/reports/0/0`, { uid: "G", reportedAt: now() }), IB);
add("音のトラブル", "部外者が報告", "attack", (ns) => as(ns, "X", "PUT", `${P}/audioTroubleRecovery/reports/0/0`, { uid: "X", reportedAt: now() }), IB);
add("音のトラブル", "参加者が他人の名前で報告", "attack", (ns) => as(ns, "G", "PUT", `${P}/audioTroubleRecovery/reports/0/0`, { uid: "H", reportedAt: now() }), IB);
add("音のトラブル", "参加者が status を書く（ホスト専用）", "attack", (ns) => as(ns, "G", "PUT", `${P}/audioTroubleRecovery/status`, "replaying"), IB);

// ---- 実行 ----
async function runOne(ns, c) {
  await adminSet(ns, "", world(c.w));
  if (c.prep) await c.prep(ns);
  return c.run(ns);
}

const out = { generatedAt: new Date().toISOString(), rulesets: {}, cases: C.map(({ area, title, kind }) => ({ area, title, kind })) };
for (const [name, file] of RULESETS) {
  const ns = `demo-v452-matrix-${name}`;
  await putRules(ns, readText(file));
  const rows = [];
  for (const c of C) {
    const r = await runOne(ns, c);
    const verdict = c.kind === "attack" ? (r === "allowed" ? "危険" : r === "denied" ? "防いだ" : r) : c.kind === "normal" ? (r === "allowed" ? "通る" : "互換NG") : r === "allowed" ? "通る" : "拒否";
    rows.push({ area: c.area, title: c.title, kind: c.kind, result: r, verdict });
  }
  const danger = rows.filter((r) => r.verdict === "危険").length;
  const compat = rows.filter((r) => r.verdict === "互換NG").length;
  const errors = rows.filter((r) => String(r.result).startsWith("error")).length;
  out.rulesets[name] = { file, danger, compat, errors, rows };
  console.log(`\n### ${name}（${file}）：危険 ${danger}・互換NG ${compat}・エラー ${errors}／全 ${rows.length}件`);
  for (const r of rows) if (r.verdict === "危険" || r.verdict === "互換NG" || String(r.result).startsWith("error")) console.log(`  [${r.verdict}] ${r.area}：${r.title}（${r.result}）`);
}
out.blockedExternal = blockedExternal.length;
console.log(`\n外部（本番を含む 127.0.0.1 以外）への通信の試み：${blockedExternal.length} 件`);
const outPath = process.argv[2];
if (outPath) writeFileSync(outPath, JSON.stringify(out, null, 1));
