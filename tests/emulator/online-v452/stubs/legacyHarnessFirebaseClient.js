// ../presence-auth/stubs/firebaseClient.js の代わり（v452 online係）。
// 前の回のエミュレーター検証（friends-rules・public-profile-data-status など）は Auth エミュレーター（firebase-tools）で
// 匿名ログインしていた。この PC には firebase-tools が無いので、Database エミュレーターが受け付ける
// 署名なしの試験用トークン（mockUserToken）で同じ「別々の利用者」を作る。本番の設定は一切持たない。
import { initializeApp } from "firebase/app";
import { getDatabase, connectDatabaseEmulator } from "firebase/database";

const device = new URL(import.meta.url).searchParams.get("device") ?? "default";
const cfg = globalThis.__EMU_DEVICES__?.[device];
if (!cfg) throw new Error(`端末 ${device} の設定がありません`);
if (!/^demo-/.test(cfg.projectId)) throw new Error("demo- で始まるプロジェクトIDだけを使います（本番に繋がないため）");

export const auth = { currentUser: null };
// signInAnonymously だけを再現する（毎回ランダムな UID。Auth エミュレーターと同じく 28 文字）
const fakeAuthSdk = {
  async signInAnonymously(a) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let uid = "";
    for (let i = 0; i < 28; i += 1) uid += chars[Math.floor(Math.random() * chars.length)];
    a.currentUser = { uid, isAnonymous: true };
    return { user: a.currentUser };
  },
};
const user = await cfg.signIn(auth, fakeAuthSdk);
export const app = initializeApp(
  { apiKey: "demo-api-key", projectId: cfg.projectId, databaseURL: `http://127.0.0.1:${cfg.dbPort}?ns=${cfg.ns}` },
  `device-${device}-${Math.random().toString(36).slice(2)}`
);
export const database = getDatabase(app);
connectDatabaseEmulator(database, "127.0.0.1", cfg.dbPort, user ? { mockUserToken: { sub: user.uid, user_id: user.uid } } : undefined);

export const IS_TEST_RUNNER = false;
export const authReady = Promise.resolve(user ?? null);
export async function waitForAuthReady() {
  return auth.currentUser;
}
export function getCurrentUid() {
  return auth.currentUser?.uid ?? null;
}
export function getAuthUidHistory() {
  return { entries: [] };
}
export function getAuthSessionInfo() {
  return { createdNewAnonymousUserThisSession: false, preSignInProbe: null };
}
