// Node のモジュール読み込みフック（v452 online係・エミュレーター検証専用。本番アプリでは使わない）。
// ../presence-auth/hooks.mjs と同じ考え方：
// ・アプリが読む https://www.gstatic.com/firebasejs/10.7.1/firebase-*.js を、npm の firebase@10.7.1（同じ版）へ差し替える
// ・アプリの ./firebaseClient.js・./screens.js を、エミュレーターにだけ繋ぐ偽物（stubs/）へ差し替える
// ・「?device=名前」を付けて読み込むと、子モジュールにも同じ印を付ける → 端末ごとに別のモジュールの状態と Firebase アプリを持てる
// ・それ以外の http(s) からの読み込みは全部拒否する（本番へ繋がる経路を作らない）
import { pathToFileURL } from "node:url";

const TOOLS_DIR = process.env.EMU_TOOLS_DIR;
if (!TOOLS_DIR) throw new Error("EMU_TOOLS_DIR（firebase@10.7.1 を入れたフォルダ）が指定されていません");
const TOOLS_PARENT = pathToFileURL(`${TOOLS_DIR.replace(/\\/g, "/")}/package.json`).href;
const STUB_DIR = new URL("./stubs/", import.meta.url).href;
const REPO_JS = new URL("../../../js/", import.meta.url).href;
const GSTATIC = /^https:\/\/www\.gstatic\.com\/firebasejs\/10\.7\.1\/firebase-(app|auth|database)\.js$/;
const STUBBED = new Set(["./firebaseClient.js", "./screens.js"]);

function deviceOf(url) {
  try {
    return new URL(url).searchParams.get("device");
  } catch {
    return null;
  }
}
function withDevice(url, device) {
  if (!device) return url;
  const u = new URL(url);
  u.searchParams.set("device", device);
  return u.href;
}

export async function resolve(specifier, context, nextResolve) {
  const m = specifier.match(GSTATIC);
  if (m) return nextResolve(`firebase/${m[1]}`, { ...context, parentURL: TOOLS_PARENT });
  if (/^https?:/i.test(specifier)) throw new Error(`検証環境では外部からの読み込みを禁止しています: ${specifier}`);
  const parent = context.parentURL ?? "";
  if (/^(firebase\/|@firebase\/)/.test(specifier) && !parent.includes("/node_modules/")) {
    return nextResolve(specifier, { ...context, parentURL: TOOLS_PARENT });
  }
  const device = deviceOf(parent);
  // 前の回の検証（../presence-auth）の偽物の firebaseClient.js は、Auth エミュレーターの代わりに試験用トークンを使う版へ
  if (/\/presence-auth\/stubs\/firebaseClient\.js(\?.*)?$/.test(specifier)) {
    return { url: withDevice(new URL("legacyHarnessFirebaseClient.js", STUB_DIR).href, deviceOf(specifier) ?? device), shortCircuit: true };
  }
  const parentDir = parent.split("?")[0];
  if ((parentDir.startsWith(REPO_JS)) && STUBBED.has(specifier) && !parentDir.slice(REPO_JS.length).includes("/")) {
    return { url: withDevice(new URL(specifier.slice(2), STUB_DIR).href, device), shortCircuit: true };
  }
  const resolved = await nextResolve(specifier, context);
  if (device && (resolved.url.startsWith(REPO_JS) || resolved.url.startsWith(STUB_DIR))) {
    return { ...resolved, url: withDevice(resolved.url, device) };
  }
  return resolved;
}

// JSON の import（import ... with { type: "json" }）はそのまま。
