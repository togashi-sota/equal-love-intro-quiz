// js/firebaseClient.js の代わり（v452 online係・エミュレーター検証専用）。本番の設定は一切持たない。
// 端末ごと（?device=名前）に別の Firebase アプリを作り、ローカルのエミュレーター（demo- の名前空間）にだけ繋ぐ。
// 認証は Auth エミュレーターを使わず、Database エミュレーターが受け付ける「署名なしの試験用トークン」（mockUserToken）で行う。
// 端末の設定は試験のスクリプトが globalThis.__EMU_DEVICES__[名前] に入れておく：
//   ・この係の形：{ ns, dbPort, uid }（uid=null は未ログインの端末）
//   ・前の回の検証の形：{ projectId, ns, dbPort, signIn }（→ legacyHarnessFirebaseClient.js に任せる）
import { initializeApp } from "firebase/app";
import { getDatabase, connectDatabaseEmulator } from "firebase/database";

const device = new URL(import.meta.url).searchParams.get("device") ?? "default";
const cfg = globalThis.__EMU_DEVICES__?.[device];
if (!cfg) throw new Error(`端末 ${device} の設定がありません`);

async function makeMockClient() {
  if (!/^demo-/.test(cfg.ns)) throw new Error("demo- で始まる名前空間だけを使います（本番に繋がないため）");
  const app = initializeApp(
    { apiKey: "demo-api-key", projectId: cfg.ns, databaseURL: `http://127.0.0.1:${cfg.dbPort}?ns=${cfg.ns}` },
    `device-${device}-${Math.random().toString(36).slice(2)}`
  );
  const database = getDatabase(app);
  connectDatabaseEmulator(database, "127.0.0.1", cfg.dbPort, cfg.uid ? { mockUserToken: { sub: cfg.uid, user_id: cfg.uid } } : undefined);
  const auth = { currentUser: cfg.uid ? { uid: cfg.uid, isAnonymous: true } : null };
  return { app, database, auth, authReady: Promise.resolve(auth.currentUser) };
}
const impl = cfg.signIn ? await import(`./legacyHarnessFirebaseClient.js?device=${device}`) : await makeMockClient();

export const app = impl.app;
export const database = impl.database;
export const auth = impl.auth;
export const authReady = impl.authReady;
export const IS_TEST_RUNNER = false;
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
