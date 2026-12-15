// v452 online係・エミュレーター検証の共通部品（本番には絶対に繋がない）。
//   ・名前解決（DNS）を localhost 以外すべて拒否し、fetch も 127.0.0.1 以外を拒否する（拒否した数を数えて記録する）
//   ・エミュレーターの REST（owner 権限）で Rules の設定・データの準備・確認を行う
//   ・試験用の署名なしトークン（エミュレーターだけが受け付ける）で、任意の利用者として REST で書き込む
import dns from "node:dns";

export const DB_PORT = Number(process.env.EMU_DB_PORT ?? 9924);
export const BASE = `http://127.0.0.1:${DB_PORT}`;

// ---- 本番へ繋がる経路を塞ぐ（塞いだ回数＝外へ出ようとした回数を記録する）----
const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "::1"]);
export const blockedExternal = [];
const realLookup = dns.lookup;
dns.lookup = function guardedLookup(hostname, ...args) {
  if (!LOCAL_NAMES.has(String(hostname))) {
    blockedExternal.push(`dns:${hostname}`);
    const cb = args[args.length - 1];
    const err = Object.assign(new Error(`検証中は外部の名前解決を禁止しています: ${hostname}`), { code: "ENOTFOUND" });
    if (typeof cb === "function") return process.nextTick(() => cb(err));
    throw err;
  }
  return realLookup.call(dns, hostname, ...args);
};
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  if (!LOCAL_NAMES.has(url.hostname)) {
    blockedExternal.push(`fetch:${url.host}`);
    throw new Error(`検証中は外部への通信を禁止しています: ${url.host}`);
  }
  return realFetch(input, init);
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function waitFor(fn, { timeoutMs = 5000, stepMs = 25 } = {}) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) return null;
    await sleep(stepMs);
  }
}

// ---- REST ----
const OWNER = { Authorization: "Bearer owner" };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export function mockToken(uid) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "anonymous", identities: {} } })}.`;
}
function url(ns, path, uid) {
  const clean = String(path).replace(/^\/+|\/+$/g, "");
  const q = uid ? `&auth=${mockToken(uid)}` : "";
  return `${BASE}/${clean ? `${clean}.json` : ".json"}?ns=${ns}${q}`;
}
export async function putRules(ns, rulesText) {
  const res = await fetch(`${BASE}/.settings/rules.json?ns=${ns}`, { method: "PUT", headers: OWNER, body: rulesText });
  if (!res.ok) throw new Error(`Rules を設定できません(${ns}): ${res.status} ${await res.text()}`);
}
export async function adminSet(ns, path, value) {
  const res = await fetch(url(ns, path), { method: "PUT", headers: OWNER, body: JSON.stringify(value) });
  if (!res.ok) throw new Error(`adminSet ${path}: ${res.status} ${await res.text()}`);
}
export async function adminPatch(ns, path, value) {
  const res = await fetch(url(ns, path), { method: "PATCH", headers: OWNER, body: JSON.stringify(value) });
  if (!res.ok) throw new Error(`adminPatch ${path}: ${res.status} ${await res.text()}`);
}
export async function adminGet(ns, path) {
  const res = await fetch(url(ns, path), { headers: OWNER });
  if (!res.ok) throw new Error(`adminGet ${path}: ${res.status}`);
  return res.json();
}
// uid=null は未認証。戻り値は "allowed" / "denied" / "error:..."
export async function as(ns, uid, method, path, body) {
  const headers = {};
  const res = await fetch(url(ns, path, uid), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 200 || res.status === 204) return "allowed";
  const text = await res.text();
  if (res.status === 401 || res.status === 403 || /Permission denied/i.test(text)) return "denied";
  return `error:${res.status}:${text.slice(0, 80)}`;
}
export const TS = { ".sv": "timestamp" };
