// 聖地巡礼モードの「新しい聖地の候補を作る」を担当するファイル（2026-12-03新設・本人の追加指示の「5. 今後の追加を簡単にする」）。
//
// 本人や友達が新しい聖地を見つけたとき、元の投稿・動画の URL と場所の名前・メモから「候補」を作り、
// ファイル（JSON）に書き出す・共有する。サーバーは使わない。
// 候補は、アプリの聖地のデータには入らない（無審査で公開しない）。管理者（本人）が受け取り、
// 開発者向けのツール（tools/seichi/candidates.mjs）で確かめてから、調査・確認を経て js/data/ に足す。
//
// 候補に入れないもの：現在地（GPS）・写真・個人の連絡先。場所は「名前」と、公開の施設なら住所まで（自宅・私的な場所は書かない）。
import { PREFECTURES, SEICHI_KINDS, isHttpsUrl } from "./seichiSchema.js";
import { makeRecordId, todayInJapan } from "./seichiStore.js";

export const SEICHI_CANDIDATE_FORMAT = "equal-love-seichi-candidates";
export const SEICHI_CANDIDATE_VERSION = 1;
export const SEICHI_CANDIDATES_STORAGE_KEY = "equalLoveSeichi.candidates.v1";
export const CANDIDATES_MAX = 100;
const NAME_MAX = 80;
const ADDRESS_MAX = 120;
const MEMO_MAX = 500;
const WORK_MAX = 120;
const MEMBER_ID_PATTERN = /^[a-z0-9-]{2,40}$/;
const CANDIDATE_ID_PATTERN = /^c-[a-z0-9-]{4,60}$/;
// 【v471 news】もう載っているかもしれない場所の id（聖地の spotId の形。3つまで）
const SPOT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,79}$/;
const SAME_SPOTS_MAX = 3;
const cleanSpotIds = (value) => [...new Set((Array.isArray(value) ? value : []).filter((id) => typeof id === "string" && SPOT_ID_PATTERN.test(id)))].slice(0, SAME_SPOTS_MAX);

// 【v471 news】同じ施設の新しい投稿の決まり（本人の依頼 2026-12-28：施設を重複登録せず、登場として足す）。
// 画面の知らせ・報告用の文・開発者向けの手順（v471 news NOTES）で同じ言い方を使う
export const SEICHI_SAME_FACILITY_RULE = "同じ施設に新しい X・Instagram などの投稿があったときは、新しい場所にはせず、今の場所に新しい登場として足します。";

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "";
}

// 画面の入力から候補を作る。戻り値：{ candidate } ／ { errors: [文] }
// input：{ sourceUrl, placeName, prefecture, address, kind, memberIds, memo, workTitle, sameSpotIds }
//   sameSpotIds：【v471 news】もう載っているかもしれない場所（findCandidateDuplicates で見つけた spotId。管理者が「登場として足す」か決めるため）
export function buildSeichiCandidate(input, { now = Date.now(), random = Math.random, memberIds: knownMemberIds = null } = {}) {
  const errors = [];
  const sourceUrl = typeof input?.sourceUrl === "string" ? input.sourceUrl.trim() : "";
  const placeName = cleanText(input?.placeName, NAME_MAX);
  if (!isHttpsUrl(sourceUrl)) errors.push("元の投稿・動画の URL（https:// から始まるもの）を入れてください");
  if (!placeName) errors.push("場所の名前を入れてください");
  const prefecture = PREFECTURES.includes(input?.prefecture) ? input.prefecture : null;
  const kind = SEICHI_KINDS.includes(input?.kind) ? input.kind : null;
  const known = knownMemberIds ? new Set(knownMemberIds) : null;
  const memberIds = [...new Set((Array.isArray(input?.memberIds) ? input.memberIds : []).filter((id) => MEMBER_ID_PATTERN.test(id) && (!known || known.has(id))))];
  if (errors.length > 0) return { errors };
  return {
    candidate: {
      candidateId: makeRecordId("c", now, random),
      createdAt: todayInJapan(new Date(now)),
      sourceUrl,
      placeName,
      prefecture,
      address: cleanText(input?.address, ADDRESS_MAX) || null,
      kind,
      memberIds,
      memo: cleanText(input?.memo, MEMO_MAX),
      // 【v441】関連する作品・企画の名前（任意。空なら欄を作らない＝前の形のまま）
      ...(cleanText(input?.workTitle, WORK_MAX) ? { workTitle: cleanText(input?.workTitle, WORK_MAX) } : {}),
      // 【v471 news】もう載っているかもしれない場所（無ければ欄を作らない＝前の形のまま）
      ...(cleanSpotIds(input?.sameSpotIds).length ? { sameSpotIds: cleanSpotIds(input?.sameSpotIds) } : {}),
      // 候補はいつも「未確認」。確かめるのは管理者（アプリに自動で載ることはない）
      status: "unverified",
    },
  };
}

// 【v441 ファン参加】報告用の文（コピーして、LINE・メールなどで管理者へ自分で送る）。どこへも自動では送らない・自動では公開しない。
// memberNames：{ id: 名前 }。kindLabels：{ kind: ラベル }。spotNames：{ spotId: 名前 }（【v471 news】もう載っているかもしれない場所の名前）
export function buildCandidateReportText(candidate, { memberNames = {}, kindLabels = {}, spotNames = {} } = {}) {
  if (!candidate) return "";
  const members = (candidate.memberIds ?? []).map((id) => memberNames[id] ?? id);
  const lines = [
    "【＝LOVE 聖地巡礼の情報】",
    `場所：${candidate.placeName}`,
    candidate.prefecture ? `都道府県：${candidate.prefecture}` : null,
    `関連メンバー：${members.length ? members.join("・") : "分からない・グループ"}`,
    candidate.workTitle ? `作品・企画：${candidate.workTitle}` : null,
    candidate.kind ? `種類：${kindLabels[candidate.kind] ?? candidate.kind}` : null,
    `記事・投稿の URL：${candidate.sourceUrl}`,
    candidate.memo ? `補足：${candidate.memo}` : null,
    // 【v471 news】もう載っているかもしれない場所（同じ施設なら、新しい場所にせず登場として足す）
    candidate.sameSpotIds?.length ? `もう載っているかもしれない場所：${candidate.sameSpotIds.map((id) => spotNames[id] ?? id).join("・")}（同じ施設なら、新しい場所にせず登場として足す）` : null,
    "（＝LOVE 聖地巡礼アプリで作った報告用の文です。管理者が確かめてから載せます。自宅・宿泊先・私的な外出先の情報は書かないでください）",
  ];
  return lines.filter(Boolean).join(String.fromCharCode(10)); // 1行ずつ改行（LF）でつなぐ
}

// 読み込んだ候補（端末の保存・受け取ったファイル）の形を確かめ、使えるものだけを返す
export function sanitizeCandidate(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!CANDIDATE_ID_PATTERN.test(raw.candidateId ?? "") || !isHttpsUrl(raw.sourceUrl)) return null;
  const placeName = cleanText(raw.placeName, NAME_MAX);
  if (!placeName) return null;
  return {
    candidateId: raw.candidateId,
    createdAt: /^\d{4}-\d{2}-\d{2}$/.test(raw.createdAt ?? "") ? raw.createdAt : null,
    sourceUrl: raw.sourceUrl,
    placeName,
    prefecture: PREFECTURES.includes(raw.prefecture) ? raw.prefecture : null,
    address: cleanText(raw.address, ADDRESS_MAX) || null,
    kind: SEICHI_KINDS.includes(raw.kind) ? raw.kind : null,
    memberIds: (Array.isArray(raw.memberIds) ? raw.memberIds : []).filter((id) => typeof id === "string" && MEMBER_ID_PATTERN.test(id)),
    memo: cleanText(raw.memo, MEMO_MAX),
    ...(cleanText(raw.workTitle, WORK_MAX) ? { workTitle: cleanText(raw.workTitle, WORK_MAX) } : {}),
    // 【v471 news】前の形（この欄が無い候補）もそのまま読める
    ...(cleanSpotIds(raw.sameSpotIds).length ? { sameSpotIds: cleanSpotIds(raw.sameSpotIds) } : {}),
    status: "unverified",
  };
}

// 書き出すファイルの中身（JSON の文字）
export function buildCandidateFile(candidates, { now = Date.now() } = {}) {
  return JSON.stringify(
    {
      format: SEICHI_CANDIDATE_FORMAT,
      version: SEICHI_CANDIDATE_VERSION,
      exportedAt: todayInJapan(new Date(now)),
      note: "＝LOVE 聖地巡礼の候補です。アプリには自動で載りません。管理者が確かめてから追加します。",
      candidates: candidates.map(sanitizeCandidate).filter(Boolean),
    },
    null,
    2,
  );
}

// 受け取ったファイルを読む（開発者向けのツールでも使う）。戻り値：{ candidates, problems }
export function parseCandidateFile(text) {
  let data;
  try {
    data = typeof text === "string" ? JSON.parse(text) : text;
  } catch {
    return { candidates: [], problems: ["JSON として読めません"] };
  }
  const problems = [];
  if (data?.format !== SEICHI_CANDIDATE_FORMAT) problems.push(`format が「${SEICHI_CANDIDATE_FORMAT}」ではありません`);
  if (data?.version !== SEICHI_CANDIDATE_VERSION) problems.push(`version が ${SEICHI_CANDIDATE_VERSION} ではありません`);
  const list = Array.isArray(data?.candidates) ? data.candidates : [];
  const candidates = [];
  list.forEach((raw, index) => {
    const candidate = sanitizeCandidate(raw);
    if (candidate) candidates.push(candidate);
    else problems.push(`candidates[${index}] は形が正しくないため読みませんでした`);
  });
  return { candidates, problems };
}

// 書き出すファイルの名前（日付だけ。個人の名前は入れない）
export function candidateFileName(now = Date.now()) {
  return `seichi-candidates-${todayInJapan(new Date(now))}.json`;
}

// ---- この端末に保存する候補（localStorage・最大100件） ----
export function loadCandidates(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(SEICHI_CANDIDATES_STORAGE_KEY) ?? "[]");
    return (Array.isArray(raw) ? raw : []).map(sanitizeCandidate).filter(Boolean).slice(0, CANDIDATES_MAX);
  } catch {
    return [];
  }
}

export function saveCandidates(candidates, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SEICHI_CANDIDATES_STORAGE_KEY, JSON.stringify(candidates.slice(0, CANDIDATES_MAX)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

// ---- 【v470】登録済みの場所との重複の確かめ（本人の依頼 11「既に登録されている場所との重複確認」） ----
// 同じ投稿・動画の URL、または同じ（よく似た）名前の場所が、もうアプリにあるかを確かめる。見つけても保存は止めない
// （同じ施設に新しい投稿が見つかったときは、施設を重ねずに今の場所へ情報を足すため。管理者が見て決める）。
// URL は「x.com と twitter.com」「www.・m.・mobile.」「? 以降・# 以降・最後の /」の違いを同じとみなす。
// entries：聖地の索引（js/seichiModel.js の buildSeichiIndex の entries。{ id, spot, appearances }）。
// 戻り値：[{ spotId, name, reason: "url"｜"name" }]（URL が同じものを先に、最大 limit 件）
export function normalizeCandidateUrl(url) {
  try {
    const parsed = new URL(String(url ?? "").trim());
    let host = parsed.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, "");
    if (host === "twitter.com") host = "x.com";
    if (host === "youtu.be") return `youtube.com/watch/${parsed.pathname.replace(/^\/+|\/+$/g, "")}`;
    if (host === "youtube.com" && parsed.searchParams.get("v")) return `youtube.com/watch/${parsed.searchParams.get("v")}`;
    if (host === "youtube.com" && parsed.pathname.startsWith("/shorts/")) return `youtube.com/watch/${parsed.pathname.slice(8).replace(/\/+$/, "")}`;
    return `${host}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return "";
  }
}

// 名前の比べ方：全角・半角、大文字・小文字、空白・記号の違いを無視する
export function normalizeCandidateName(name) {
  return String(name ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･,，.。、「」『』（）()［］\[\]【】!！?？'"’”＆&\-‐−ー〜~]/g, "");
}

function urlsOfEntry(entry) {
  return [
    ...(entry.spot?.sources ?? []).map((source) => source?.url),
    ...(entry.appearances ?? []).flatMap((item) => [item?.url, ...(item?.sources ?? []).map((source) => source?.url), item?.post?.url, ...(item?.posts ?? []).map((post) => post?.url)]),
  ].filter((url) => typeof url === "string" && url);
}

export function findCandidateDuplicates({ sourceUrl = "", placeName = "" } = {}, entries = [], { limit = 5 } = {}) {
  const url = normalizeCandidateUrl(sourceUrl);
  const name = normalizeCandidateName(placeName);
  const found = [];
  const seen = new Set();
  if (url) {
    entries.forEach((entry) => {
      if (seen.has(entry.id)) return;
      if (urlsOfEntry(entry).some((other) => normalizeCandidateUrl(other) === url)) {
        seen.add(entry.id);
        found.push({ spotId: entry.id, name: entry.spot.name, reason: "url" });
      }
    });
  }
  // 名前：同じ、または片方がもう片方を含む（短すぎる名前〈2文字以下〉は「含む」で比べない。「駅」などで全部に当たらないように）
  if (name.length >= 2) {
    entries.forEach((entry) => {
      if (seen.has(entry.id)) return;
      const other = normalizeCandidateName(entry.spot?.name);
      if (!other) return;
      const same = other === name || (name.length >= 3 && other.length >= 3 && (other.includes(name) || name.includes(other)));
      if (same) {
        seen.add(entry.id);
        found.push({ spotId: entry.id, name: entry.spot.name, reason: "name" });
      }
    });
  }
  return found.slice(0, limit);
}

// 【v471 news】見つけた重なりから、どうするかの案内（画面の知らせに使う。保存は止めない）
//   戻り値：null（重なりなし）／{ action: "already"｜"appearance", text }
//   already：同じ投稿・動画の URL がもう載っている（その場所の、その投稿はもうある）
//   appearance：似た名前の場所がある（同じ施設なら、新しい場所ではなく登場として足す）
export function candidateDuplicateAdvice(found) {
  const list = Array.isArray(found) ? found : [];
  if (list.length === 0) return null;
  if (list.some((item) => item.reason === "url")) return { action: "already", text: "この投稿・動画は、もう上の場所に載っています。別の場所のことなら、補足に書いて送ってください。" };
  return { action: "appearance", text: `${SEICHI_SAME_FACILITY_RULE}同じ施設なら、補足に「○○に追加」と書いて送ってください（違う施設ならそのまま送ってください）。` };
}
