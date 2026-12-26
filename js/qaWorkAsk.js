// 質問AI：作品（アニメ・声優・舞台）とメンバーの出演を、両方の向きから答える（v455 qa4・本人の依頼 B§3・§4）。DOM に触れない。
//
//   作品 → メンバー：「クラ婚の声優は？」「クラ婚で衣織は何役？」「その3人は何話に出た？」「クラ婚の主題歌は？」「クラ婚の放送日」
//   メンバー → 作品：「声優経験があるメンバーは？」「メンバーが出演した舞台は？」（1人の出演の一覧は、今までの答え方 answerWorks）
//
// 【データ】js/data/memberStageVoice.js（出演・役名・説明）、js/data/groupInfo.js の animeSongs（主題歌）、
//   ＝LOVE 公式スケジュール（カレンダー。「TVアニメ『…』第4話※髙松瞳、…」のような放送回の予定）。登録に無いことは作らない。
// 【答えない理由を分ける】reason：
//   workNoData（作品は分かったが、聞かれたことが未登録）／workNotCast（その人の出演は登録に無い）／workUnsupported（作品の中身など、対応していない質問）
//   作品を特定できない・候補が複数 は js/qaEngine.js（findWorkMention の結果）で出す。
// 【このファイルが答えない質問】作品のほかの条件が付いた質問（出演した人の誕生日・「うち年下は」・2作品の比べ）は null を返して、今までの答え方に任せる。

import { describeDateStatus, todayInJapan } from "./releaseStatus.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { getCalendarSnapshot } from "./calendarData.js";
import { findWorkMention, workKey, WORK_TITLES } from "./qaWorkTitles.js";
import { makeResultSet, memberItems, stageItems } from "./qaResultSet.js";
import { QA_MEMBER_NAME_PARTS } from "./data/qaPhrases.js";
import { CALL_NAME_ENTRIES } from "./data/callNameDictionary.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const nameOf = (id) => MEMBER_BY_ID.get(id)?.name ?? null;
// メンバーの名前の書き方（フルネーム・姓・名・読み・呼び名）。長いものから消す
function memberForms(id) {
  const parts = QA_MEMBER_NAME_PARTS[id] ?? {};
  const forms = [MEMBER_BY_ID.get(id)?.name, parts.family, parts.given, parts.familyReading, parts.givenReading, ...(CALL_NAME_ENTRIES.find((entry) => entry.memberId === id)?.forms ?? [])];
  return [...new Set(forms.filter(Boolean).map((form) => String(form).normalize("NFKC")))].sort((a, b) => b.length - a.length);
}

// 作品の質問で、作品名・メンバー名を除いたあとに残ってよい言葉（これ以外の言葉が残れば、ほかの条件がある質問として今までの答え方に任せる）
const ASPECT_WORDS = {
  theme: /主題歌|オープニング|エンディング|テーマ(曲|ソング)?|\bOP\b|\bED\b|OP|ED|タイアップ|歌って(る|た|いる)?|曲/,
  episodes: /何話|なんわ|話数|第?[0-9０-９]+話|どの回|何回目|エピソード/,
  date: /いつ|放送日|放送|何年|公開|配信日|発売|始ま|開始|何曜|何時/,
  role: /役名|役柄|役|演じ|キャラ|配役|担当/,
  cast: /声優|声|CV|cv|出演してる|出演してた|出演|出てる|出てた|出ていた|出て|出た|出る|誰|だれ|メンバー|キャスト|参加|イコラブ|＝LOVE|=LOVE|人/,
};
// 作品の主題歌の、曲のほうの性質（センター・発売・MV など）→ 曲の名前に置きかえて、曲の答え方に任せる
const SONG_ATTRIBUTE = /センター|発売|リリース|MV|何枚目|作詞|作曲|編曲|収録|シングル|カップリング|歌詞|振り付け|振付|フォーメーション|歌割|ランキング|売上|順位|披露|ライブ/;
// ほかの条件（今までの答え方に任せる）
const OTHER_CONDITION = /誕生日|年齢|何歳|身長|血液|カラー|色|事務所|卒業|年下|年上|ソロ曲|出身|県|大使|うち|以外|ほか|他に|両方|どちら|どっち|一緒に|共通|順番|何人|人数|比べ|多い|少ない|一番|いちばん|最初|最後|前の|次の|ほかの|かつ|または|か、|あらすじ|内容|ストーリー|原作|監督|制作会社|話題|感想|評判|面白|おすすめ|見れる|見られる|配信サイト|サブスク|どこで見/;
const FILLER = /^(の|で|に|は|が|を|と|って|って何|て|も|や|へ|から|まで|した|して|してる|している|していた|した人|する|やった|やってる|やってた|やっていた|だっけ|だった|ですか|でしたか|ですか|かな|かな？|なの|なん|なんだっけ|教えて|おしえて|知りたい|ください|全部|ぜんぶ|それぞれ|名前|役名|は誰|アニメ|作品|ゲーム|舞台|映画|TV|テレビ|イコラブ|＝LOVE|=LOVE|の中で|に出た|ある|あった|いる|いた|何|なに|どんな|どれ|一覧|について|いつ|こと|もの|の人|今|まだ|もう|お願い|リスト|メンバー|人|子|って誰|声|では|じゃあ|その|この|3人|三人|2人|二人|たち|みんな)+$/;

// カレンダー（公式スケジュール）の、作品の放送回の予定
function calendarEpisodes(work) {
  const snapshot = getCalendarSnapshot();
  const events = snapshot?.events ?? [];
  const keys = work.keys;
  return events
    .filter((event) => !event.missing && keys.some((key) => workKey(event.title).key.includes(key)))
    .map((event) => ({ event, episode: Number(/第([0-9]+)話/.exec(String(event.title).normalize("NFKC"))?.[1] ?? NaN), date: event.dates?.[0] ?? null }))
    .filter((entry) => Number.isFinite(entry.episode))
    .sort((a, b) => a.episode - b.episode);
}

const fmtDate = (date) => {
  const [y, m, d] = String(date ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : String(date ?? "");
};

function castLine(cast) {
  const name = nameOf(cast.memberId) ?? cast.memberId;
  return cast.role ? `${name}（${cast.role}役）` : `${name}${cast.credit ? `（${cast.credit}）` : ""}`;
}

function workLabel(work) {
  const record = work.record;
  const category = record?.category ?? (work.animeSong ? "アニメ" : "");
  const year = record?.yearLabel ?? work.animeSong?.year ?? "";
  return `『${work.title}』${category || year ? `（${[category, year].filter(Boolean).join("・")}）` : ""}`;
}

function workEvidence(work) {
  const urls = [...(work.record?.links ?? []).map((link) => link.url), ...(work.animeSong?.sourceUrls ?? [])];
  return [{ label: "舞台・声優の出演記録（公式の発表・出演情報）", checkedAt: work.record?.lastVerifiedDate ?? work.animeSong?.lastVerifiedDate ?? null, urls: [...new Set(urls)].slice(0, 4) }];
}

function workLinks(work) {
  const links = [...(work.record?.links ?? [])].slice(0, 3).map((link) => ({ label: `${link.label}（${work.title.length > 14 ? `${work.title.slice(0, 14)}…` : work.title}）`, url: link.url }));
  return links;
}

function themeLine(work) {
  const song = work.animeSong;
  return song ? `主題歌：＝LOVE「${song.title}」（${song.themeType === "OP" ? "オープニング" : song.themeType === "ED" ? "エンディング" : "主題歌"}）` : null;
}

// 作品について答える（作品が1つに決まっているとき）。aspect が分からない・ほかの条件があるときは null
export function answerWorkAsk(rawText, { memberIds = [], mention = null } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const found = mention ?? findWorkMention(raw);
  if (!found?.work) return null;
  const work = found.work;
  const record = work.record;
  const casts = record?.casts ?? (work.animeSong?.voiceCast ?? []).map((cast) => ({ ...cast, credit: null }));
  // 作品名とメンバーの名前を除いた残り
  let rest = raw.slice(0, found.span.from) + " " + raw.slice(found.span.to);
  memberIds.forEach((id) => memberForms(id).forEach((term) => (rest = rest.split(term).join(" "))));
  rest = rest.replace(/(ちゃん|さん|くん)/g, " ");
  // 「「女生徒」以外の役」「女生徒じゃなくて名前のある役」：その役を除いた出演（役名が登録にあるときだけ）
  const excluded = /「?([^「」\s、,]{1,12}?)」?(?:じゃなく|ではなく|以外)/.exec(rest)?.[1];
  if (excluded && casts.some((cast) => cast.role === excluded) && !memberIds.length) {
    const others = casts.filter((cast) => cast.role && cast.role !== excluded);
    const ids = [...new Set(others.map((cast) => cast.memberId))];
    return { workId: work.id, refs: record ? [{ type: work.kinds.has("stage") ? "stage" : "voice", id: record.id }] : [], evidence: workEvidence(work), links: workLinks(work), status: "answer", intent: "workCast", answerMemberIds: ids, text: `${workLabel(work)}で「${excluded}」以外の役で出演したのは、${others.map(castLine).join("・")}です。`, details: [`「${excluded}」役：${casts.filter((cast) => cast.role === excluded).map((cast) => nameOf(cast.memberId)).join("・")}`] };
  }
  // 作品の中身（あらすじ・原作・監督・見られる場所・感想）は登録していない：対応外と言い、答えられることを案内する
  const unsupported = /あらすじ|内容|ストーリー|原作|監督|制作会社|感想|評判|面白|おすすめ|配信サイト|どこで見|見れる|見られる|サブスク|声優さん|ほかの声優|主人公/.exec(rest)?.[0];
  if (unsupported) {
    return { workId: work.id, refs: record ? [{ type: work.kinds.has("stage") ? "stage" : "voice", id: record.id }] : [], evidence: workEvidence(work), links: workLinks(work), status: "notFound", intent: "workUnsupported", reason: "workUnsupported", text: `${workLabel(work)}の${unsupported}は、アプリに登録していません（質問AIの対象外です）。`, details: [`この作品で答えられること：＝LOVE メンバーの出演と役名${work.animeSong ? "・主題歌" : ""}・放送や出演の回など。`, casts.length ? `出演（＝LOVE）：${casts.map(castLine).join("・")}` : null, "作品の中身は、作品の公式サイトで確かめてください。"].filter(Boolean) };
  }
  if (OTHER_CONDITION.test(rest) || /じゃなく|ではなく|除/.test(rest)) return null;
  const aspects = Object.entries(ASPECT_WORDS).filter(([, pattern]) => pattern.test(rest)).map(([key]) => key);
  // 聞き方の言葉を外して、なお中身のある言葉が残れば、ほかのことを聞いている（今までの答え方に任せる）
  let leftover = rest;
  Object.values(ASPECT_WORDS).forEach((pattern) => (leftover = leftover.replace(new RegExp(pattern.source, "g"), " ")));
  leftover = leftover.replace(/[\s、。,.!！?？「」『』・]/g, "");
  const leftoverOk = !leftover || FILLER.test(leftover) || /^[ぁ-ゖー]{1,4}$/.test(leftover);
  const themeAsked = aspects.includes("theme");
  // 主題歌の曲のほうの性質（「クラ婚の主題歌のセンターは？」）：曲の名前に置きかえた質問を返す（呼ぶ側が曲の答え方で答える）
  if (themeAsked && SONG_ATTRIBUTE.test(rest) && work.animeSong) {
    const attribute = rest.slice(rest.search(SONG_ATTRIBUTE)).trim();
    return { delegate: `「${work.animeSong.title}」の${attribute}`, workId: work.id, note: `『${work.title}』の主題歌「${work.animeSong.title}」のこととして答えています。` };
  }
  if (!leftoverOk && !(aspects.length && leftover.length <= 3)) return null;
  const base = { workId: work.id, refs: record ? [{ type: work.kinds.has("stage") ? "stage" : "voice", id: record.id }] : [], evidence: workEvidence(work), links: workLinks(work) };
  const castIds = [...new Set(casts.map((cast) => cast.memberId))];
  const castSet = (label) => (castIds.length >= 2 ? makeResultSet("member", label, memberItems(castIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given") : null);

  // 主題歌
  if (themeAsked && !aspects.includes("role")) {
    if (!work.animeSong) {
      return { ...base, status: "notFound", intent: "workTheme", reason: "workNoData", text: `${workLabel(work)}の主題歌を ＝LOVE が歌ったという記録は、アプリに登録されていません。`, details: [`登録されている出演：${casts.map(castLine).join("・") || "なし"}`, "＝LOVE が主題歌を歌ったアニメは「＝LOVEがアニメの主題歌を歌ったのは？」で調べられます。"] };
    }
    const song = work.animeSong;
    return { ...base, status: "answer", intent: "workTheme", text: `${workLabel(work)}の${song.themeType === "OP" ? "オープニング" : song.themeType === "ED" ? "エンディング" : ""}主題歌は、＝LOVE の「${song.title}」です。`, details: [song.broadcast, song.description, casts.length ? `声優で出演：${casts.map(castLine).join("・")}` : null].filter(Boolean), answerSongTitle: song.title };
  }
  // 放送回（何話）・放送日
  const episodes = calendarEpisodes(work);
  const descEpisodes = [...String(record?.description ?? "").normalize("NFKC").matchAll(/第([0-9]+)話/g)].map((m) => Number(m[1]));
  const askedEpisode = Number(/第?([0-9]+)話/.exec(rest)?.[1] ?? NaN);
  if (aspects.includes("episodes") || (aspects.includes("date") && Number.isFinite(askedEpisode))) {
    const focusMembers = memberIds.filter((id) => castIds.includes(id));
    const who = focusMembers.length ? focusMembers.map(nameOf).join("・") : castIds.length >= 2 ? `${castIds.length}人（${castIds.map(nameOf).join("・")}）` : castIds.map(nameOf).join("・");
    if (Number.isFinite(askedEpisode)) {
      const hit = episodes.find((entry) => entry.episode === askedEpisode);
      if (hit) return { ...base, status: "answer", intent: "workEpisodes", text: `${workLabel(work)}の第${askedEpisode}話は、${fmtDate(hit.date)}の放送です（＝LOVE 公式スケジュール）。`, details: [hit.event.title, `出演：${casts.map(castLine).join("・")}`], evidence: [...base.evidence, { label: "＝LOVE 公式スケジュール", checkedAt: null, urls: [hit.event.url].filter(Boolean) }] };
    }
    if (episodes.length) {
      return {
        ...base,
        status: "answer",
        intent: "workEpisodes",
        answerMemberIds: focusMembers.length ? focusMembers : castIds,
        resultSet: castSet(`${work.title}に出演したメンバー`),
        text: `${workLabel(work)}で${who}が出演した回は、${episodes.map((entry) => `第${entry.episode}話（${fmtDate(entry.date)}放送）`).join("・")}です（＝LOVE 公式スケジュールの出演情報）。`,
        details: [record?.description, `役：${casts.map(castLine).join("・")}`, "公式スケジュールに載った回だけです。ほかの回にも出ているかは、アプリでは分かりません。"].filter(Boolean),
        evidence: [...base.evidence, { label: "＝LOVE 公式スケジュール（放送回の出演情報）", checkedAt: null, urls: episodes.map((entry) => entry.event.url).filter(Boolean).slice(0, 4) }],
      };
    }
    if (descEpisodes.length) return { ...base, status: "answer", intent: "workEpisodes", answerMemberIds: castIds, text: `${workLabel(work)}で${who}が出演したのは、${descEpisodes.map((n) => `第${n}話`).join("・")}です（登録上）。`, details: [record?.description, `役：${casts.map(castLine).join("・")}`].filter(Boolean) };
    return { ...base, status: "notFound", intent: "workEpisodes", reason: "workNoData", text: `${workLabel(work)}で何話に出演したかは、アプリに登録されていません。`, details: [`登録されている出演：${casts.map(castLine).join("・")}`, record?.yearLabel ? `時期：${record.yearLabel}` : null].filter(Boolean) };
  }
  if (aspects.includes("date") && !aspects.includes("role")) {
    const when = work.animeSong?.broadcast ?? record?.period ?? record?.yearLabel ?? null;
    const first = episodes[0];
    if (!when && !first) return { ...base, status: "notFound", intent: "workDate", reason: "workNoData", text: `${workLabel(work)}の放送・公開の日は、アプリに登録されていません。` };
    const upcoming = /予定|未発表/.test(`${record?.yearLabel ?? ""}${record?.description ?? ""}`);
    return { ...base, status: "answer", intent: "workDate", text: `${workLabel(work)}：${when ?? `${fmtDate(first.date)}から放送`}${upcoming ? "（予定。変わることがあります）" : ""}。`, details: [record?.description, episodes.length ? `メンバーが出演した回：${episodes.map((entry) => `第${entry.episode}話 ${fmtDate(entry.date)}`).join("・")}` : null, casts.length ? `出演：${casts.map(castLine).join("・")}` : null].filter(Boolean) };
  }
  // メンバーを挙げた質問：その人の役（出ていなければ、登録に無いと言う）
  if (memberIds.length) {
    const lines = memberIds.map((id) => {
      const own = casts.filter((cast) => cast.memberId === id);
      return own.length ? `${nameOf(id)}は${own.map((cast) => (cast.role ? `「${cast.role}」役` : cast.credit ?? "出演")).join("・")}` : null;
    });
    const missing = memberIds.filter((id, index) => !lines[index]);
    if (missing.length === memberIds.length) {
      return { ...base, status: "notFound", intent: "workRole", reason: "workNotCast", text: `${workLabel(work)}に${missing.map(nameOf).join("・")}が出演した記録は、アプリに登録されていません。`, details: [`登録されている＝LOVE の出演：${casts.map(castLine).join("・") || "なし"}`] };
    }
    return { ...base, status: "answer", intent: "workRole", answerMemberIds: memberIds.filter((id) => !missing.includes(id)), text: `${workLabel(work)}で、${lines.filter(Boolean).join("、")}で出演しています。`, details: [missing.length ? `${missing.map(nameOf).join("・")}の出演は登録されていません。` : null, record?.description, themeLine(work), `出演（＝LOVE）：${casts.map(castLine).join("・")}`].filter(Boolean) };
  }
  // 出演したメンバー（「〜の声優は？」「〜に出てたメンバーは？」「〜」だけ）
  if (!casts.length) return { ...base, status: "notFound", intent: "workCast", reason: "workNoData", text: `${workLabel(work)}に出演した＝LOVE のメンバーは、アプリに登録されていません。`, details: [themeLine(work)].filter(Boolean) };
  const isStage = work.kinds.has("stage");
  return {
    ...base,
    status: "answer",
    intent: "workCast",
    answerMemberIds: castIds,
    resultSet: castSet(`${work.title}に出演したメンバー`),
    text: `${workLabel(work)}に${isStage ? "出演した" : "声優で出演した"}＝LOVE のメンバーは、${casts.map(castLine).join("・")}です。`,
    details: [record?.description, record?.period, episodes.length ? `出演した回（公式スケジュール）：${episodes.map((entry) => `第${entry.episode}話 ${fmtDate(entry.date)}`).join("・")}` : null, themeLine(work)].filter(Boolean),
  };
}

// 声優・舞台の経験があるメンバー／メンバーが出た作品の一覧（メンバーを挙げていない質問）
const VOICE_EXPERIENCE = /声優|声の出演|声を(担当|やっ|あて)|声あて|アフレコ|CV|(ゲーム|アニメ)(で|の)(声|ボイス)|吹き?替え?(を|の|した|やっ|出演|経験|に出)|ボイスドラマ|ナレーション(を|の|した|やっ|担当|経験)|(アニメ|ゲーム)で.{0,10}役(を|で|が)/;
const STAGE_EXPERIENCE = /舞台|ミュージカル|朗読劇/;
const HAS_DONE = /出た人|出てる人|出演した人|出た子|出てた人|経験|したこと|やったこと|出たこと|立ったこと|やってる|やってた|してる|してた|した人|やった人|したメンバー|やったメンバー|出たメンバー|出演したメンバー|出てるメンバー|できる|ある人|あるメンバー/;
const ASK_WHO = /メンバー|誰|だれ|人|子/;
const ASK_WORKS = /作品|アニメ|ゲーム|舞台|ミュージカル|朗読劇/;
const CALENDAR_WORDS = /予定|今度|次の|これから|今月|来月|今週|来週|チケット|当日|いつ|何時|会場|劇場はどこ/;

// 役名 → 演じたメンバー（「奥山梨央の声優は？」「上園桃香って誰が演じてる？」）。
//   役名が3文字以上で、質問がそのまま役名を含み、声優・誰・演じ などを聞いているときだけ。「女生徒」のような名前の無い役は当てない
const ROLE_ASKING = /声優|声|CV|cv|誰|だれ|演じ|中の人|役/;
const GENERIC_ROLES = /^(女生徒|生徒|少女|男性|女性|本人|ナレーション|ゲスト|アナウンサー)/;
export function answerRoleAsk(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!ROLE_ASKING.test(raw)) return null;
  const qKey = workKey(raw).key;
  const hits = [];
  [...VOICE_APPEARANCES, ...STAGE_PRODUCTIONS].forEach((record) => (record.casts ?? []).forEach((cast) => {
    const role = String(cast.role ?? "").replace(/役$/, "");
    if (!role || GENERIC_ROLES.test(role)) return;
    const key = workKey(role).key;
    if (key.length >= 3 && qKey.includes(key)) hits.push({ record, cast, role });
  }));
  if (!hits.length) return null;
  const work = (record) => WORK_TITLES.find((item) => item.record === record);
  const lines = hits.map(({ record, cast, role }) => `「${role}」役は${nameOf(cast.memberId)}（${work(record) ? workLabel(work(record)) : `『${record.title}』`}）`);
  const ids = [...new Set(hits.map((hit) => hit.cast.memberId))];
  const first = work(hits[0].record);
  return { status: "answer", intent: "workRoleOwner", workId: first?.id ?? null, answerMemberIds: ids, refs: hits.map((hit) => ({ type: STAGE_PRODUCTIONS.includes(hit.record) ? "stage" : "voice", id: hit.record.id })), evidence: first ? workEvidence(first) : [], links: first ? workLinks(first) : [], text: `${lines.join("、")}です。`, details: [] };
}

// ===== 【v456 qa5】声の出演の種類を、1人ずつの配役で分ける（本人の依頼 1：声優経験者10人の確かめ直し） =====
// 作品の種類（category）だけでは、同じアニメの中の「ナレーション」（えのしまんず の大場花菜）や、
// コラボ企画のキャラクターの声（モンスターコレクト）を「アニメ・ゲームの声優」と数えてしまう。配役の表記（role・credit）も見て分ける。
//   アニメ（TVアニメ・劇場アニメ）／ゲーム／日本語吹替／ボイスドラマ／ナレーション／キャラクターボイス（企業・コラボの企画）
// 役名が無い・「女生徒」などの名前の無い役は minor（端役）として印を付ける（数からは外さないが、「名前のある役」と聞かれたら除く）
export const VOICE_KIND_LABELS = ["TVアニメ", "劇場アニメ", "ゲーム", "日本語吹替", "ボイスドラマ", "ナレーション", "キャラクターボイス"];
export function voiceCastKind(record, cast) {
  const credit = `${cast?.role ?? ""} ${cast?.credit ?? ""}`;
  if (/ナレーション/.test(credit) || record?.category === "ナレーション") return "ナレーション";
  if (record?.category === "キャラクターボイス" || /キャラクター考案/.test(credit)) return "キャラクターボイス";
  return record?.category ?? "";
}
export function isMinorVoiceRole(cast) {
  const role = String(cast?.role ?? "").replace(/役$/, "");
  return !role || GENERIC_ROLES.test(role);
}
// 質問の種類の言葉 → 種類の一覧（「アニメ」は TV・劇場の両方）
export function voiceKindsAsked(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const words = raw.match(/劇場アニメ|アニメ映画|TVアニメ|テレビアニメ|アニメ|ゲーム|吹き?替え?|ボイスドラマ|ナレーション|キャラクターボイス|コラボ/g) ?? [];
  const kinds = new Set();
  words.forEach((word) => {
    if (/劇場アニメ|アニメ映画/.test(word)) kinds.add("劇場アニメ");
    else if (/TVアニメ|テレビアニメ/.test(word)) kinds.add("TVアニメ");
    else if (word === "アニメ") { kinds.add("TVアニメ"); kinds.add("劇場アニメ"); }
    else if (/吹き?替え?/.test(word)) kinds.add("日本語吹替");
    else if (/キャラクターボイス|コラボ/.test(word)) kinds.add("キャラクターボイス");
    else kinds.add(word);
  });
  return [...kinds];
}
// その人の配役が、聞かれた種類に当たるか（kinds が空なら全部。namedOnly なら名前のある役だけ）
export function voiceCastMatches(record, cast, kinds, namedOnly = false) {
  if (kinds.length && !kinds.includes(voiceCastKind(record, cast))) return false;
  return !(namedOnly && isMinorVoiceRole(cast));
}
export const NAMED_ROLE_ASK = /名前のある役|役名のある|役名がある|ちゃんとした役|メインの役|主要な?役|主役|メインキャスト|端役以外/;
// 種類ごとの人の一覧（「声優経験」の答えに付ける内訳）
function voiceKindBreakdown(memberFilter = () => true) {
  return VOICE_KIND_LABELS.map((kind) => {
    const ids = [...new Set(VOICE_APPEARANCES.flatMap((record) => (record.casts ?? []).filter((cast) => voiceCastKind(record, cast) === kind && memberFilter(cast.memberId)).map((cast) => cast.memberId)))].filter((id) => MEMBER_BY_ID.has(id));
    return ids.length ? `${kind}：${ids.map(nameOf).join("・")}` : null;
  }).filter(Boolean);
}

export function answerCareerList(rawText, { memberIds = [], hasOtherEntity = false } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  // 【v457 qa7】「声優の仕事をしたことあるメンバー何人？」：人数を聞くだけなら、人の一覧（答えに人数がある）で答える
  const countOnly = /(メンバー|人|子)(は|って)?(何人|何名)/.test(raw);
  if (memberIds.length || hasOtherEntity || CALENDAR_WORDS.test(raw) || /^(あの|その|この|それ)/.test(raw) || /年|月|最新|新しい|最近|一番|多い|何件|順|ランキング|うち|以外|卒業|今の|現役/.test(raw) || (/何人/.test(raw) && !countOnly)) return null;
  // 作品名（候補・2つ以上を含む）が入っていれば、作品の質問（ここでは答えない）。メンバーの名前の一部（「さいとうさん」）があれば、人の質問（ここでは答えない）
  if (findWorkMention(raw)) return null;
  // 「フルバの舞台に出たのは誰？」：登録の名前と結び付かない作品名が付いている（全体の一覧で答えない。作品を特定できないと案内する）
  const named = /([ァ-ヶー一-龯A-Za-z0-9]{2,})の(舞台|アニメ|ゲーム|作品|ミュージカル|朗読劇)/.exec(raw)?.[1];
  if (named && !/メンバー|イコラブ|LOVE|全員|今まで|これまで|過去/.test(named)) return null;
  if (/さん|ちゃん|くん/.test(raw) || MEMBERS.some((member) => memberForms(member.id).some((form) => form.length >= 2 && raw.includes(form)))) return null;
  const kind = VOICE_EXPERIENCE.test(raw) ? "voice" : STAGE_EXPERIENCE.test(raw) && /出演|出た|出て|立った|経験|やった|したこと/.test(raw) ? "stage" : null;
  if (!kind) return null;
  const pool = kind === "voice" ? VOICE_APPEARANCES : STAGE_PRODUCTIONS;
  const label = kind === "voice" ? "声優（アニメ・ゲーム・吹替など）" : "舞台（ミュージカル・朗読劇を含む）";
  // 「声優経験があるメンバーは？」：人の一覧
  // 種類の言葉（「ミュージカルか朗読劇」「ゲーム」）があれば、その種類だけ
  const kindWords = kind === "voice" ? raw.match(/劇場アニメ|TVアニメ|テレビアニメ|アニメ|ゲーム|吹き?替え?|ボイスドラマ|ナレーション/g) : raw.match(/ミュージカル|朗読劇/g);
  const wantKinds = kind === "voice" ? voiceKindsAsked(raw) : (kindWords ?? []);
  const namedOnly = kind === "voice" && NAMED_ROLE_ASK.test(raw);
  // 【v456 qa5】声は1人ずつの配役の種類で数える（同じアニメの中のナレーションは「アニメの声優」に数えない）
  const castFits = (work, cast) => (kind === "voice" ? voiceCastMatches(work, cast, wantKinds, namedOnly) : !wantKinds.length || wantKinds.some((want) => String(work.category ?? "").includes(want)));
  const inKind = (work) => (work.casts ?? []).some((cast) => castFits(work, cast));
  const kindWordLabel = (kindWords ?? []).map((word) => (word === "テレビアニメ" ? "TVアニメ" : /吹き?替え?/.test(word) ? "日本語吹替" : word));
  const kindLabel = `${wantKinds.length ? [...new Set(kindWordLabel)].join("・") : label}${namedOnly ? "（名前のある役）" : ""}`;
  if ((HAS_DONE.test(raw) && ASK_WHO.test(raw)) || (/誰|だれ/.test(raw) && !ASK_WORKS.test(raw.replace(/声優/g, "")))) {
    const counts = new Map();
    pool.filter(inKind).forEach((work) => [...new Set((work.casts ?? []).filter((cast) => castFits(work, cast)).map((cast) => cast.memberId))].forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
    const rows = [...counts.entries()].filter(([id]) => MEMBER_BY_ID.has(id)).sort((a, b) => b[1] - a[1]);
    const active = rows.filter(([id]) => MEMBER_BY_ID.get(id).status !== MEMBER_STATUS.GRADUATED);
    const graduated = rows.filter(([id]) => MEMBER_BY_ID.get(id).status === MEMBER_STATUS.GRADUATED);
    const line = (list) => list.map(([id, n]) => `${nameOf(id)}（${n}作品）`).join("・");
    return {
      status: "answer",
      intent: kind === "voice" ? "voiceExperience" : "stageExperience",
      answerMemberIds: rows.map(([id]) => id),
      resultSet: makeResultSet("member", `${kindLabel}の出演の記録があるメンバー`, memberItems(rows.map(([id]) => MEMBER_BY_ID.get(id))), "given"),
      text: active.length ? `${kindLabel}の出演の記録があるメンバーは、今のメンバーでは${active.length}人です：${line(active)}。` : `${kindLabel}の出演の記録がある今のメンバーは、登録されていません。`,
      details: [graduated.length ? `卒業したメンバー：${line(graduated)}` : null, kind === "voice" ? "結成当初のゲーム「駅メモ！」など、全員で出演した作品も数えています。1人ずつの作品は「（名前）が声優をしたアニメは？」で見られます。" : "1人ずつの作品は「（名前）が出た舞台は？」で見られます。",
        ...(kind === "voice" ? [
          wantKinds.some((want) => /アニメ/.test(want)) && !namedOnly ? `アニメには、名前の無い役（駅メモ！ショートアニメの「女生徒」、劇場版の「声の出演」）だけの人も入っています。名前のある役だけは「アニメで名前のある役をしたメンバー」で見られます。` : null,
          pool.some((work) => String(work.sortKey ?? "") > todayIso() && inKind(work)) ? "まだ放送・発売の前の作品（発表済みのもの）も数えています。" : null,
          wantKinds.includes("ナレーション") ? "声の出演の記録（アニメ・ゲームなどの作品）の中のナレーションだけです。テレビ番組・CM のナレーションは含みません。" : null,
          wantKinds.length ? null : `種類ごと（1人ずつの配役で分けています）：${voiceKindBreakdown((id) => MEMBER_BY_ID.get(id)?.status !== MEMBER_STATUS.GRADUATED).join("／")}`,
        ] : [])].filter(Boolean),
      evidence: [{ label: "舞台・声優の出演記録（公式の発表・出演情報）", checkedAt: null, urls: [] }],
    };
  }
  // 「メンバーが出演した舞台は？」「メンバーが声優をしたアニメは？」：作品の一覧
  if (ASK_WORKS.test(raw) || /どれ|何|一覧|教えて|は[？?]?$/.test(raw)) {
    const categoryWord = kind === "voice" ? /劇場アニメ|TVアニメ|テレビアニメ|アニメ|ゲーム|吹き?替え|ボイスドラマ/.exec(raw)?.[0] : /ミュージカル|朗読劇/.exec(raw)?.[0];
    const want = categoryWord === "テレビアニメ" ? "TVアニメ" : /吹き?替え/.test(categoryWord ?? "") ? "日本語吹替" : categoryWord;
    const list = pool.filter((work) => !want || String(work.category ?? "").includes(want)).slice().sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
    if (!list.length) return null;
    return {
      status: "answer",
      intent: kind === "voice" ? "voiceWorks" : "stageWorks",
      resultSet: makeResultSet("activity", `メンバーが出た${want ?? label}`, stageItems(list, null), "desc"),
      text: `メンバーが出演した${want ?? label}は、登録上${list.length}作品です（新しい順）。`,
      details: list.slice(0, 12).map((work) => `${work.yearLabel}「${work.title}」：${[...new Set((work.casts ?? []).map((cast) => nameOf(cast.memberId)).filter(Boolean))].join("・")}`),
      evidence: [{ label: "舞台・声優の出演記録（公式の発表・出演情報）", checkedAt: null, urls: [] }],
    };
  }
  return null;
}

// 文の中に名前が出てくるメンバー（姓・名・読み・呼び名。2文字以上の書き方だけ）
export function membersNamedIn(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return MEMBERS.filter((member) => memberForms(member.id).some((form) => form.length >= 2 && raw.includes(form))).map((member) => member.id);
}

// 候補が1つだけで、文に出てくるメンバーがその作品に出ている（「樹愛羅が声やってる月見パイのキャラ」）か
export function candidateFitsMembers(rawText, work) {
  const ids = membersNamedIn(rawText);
  const casts = work.record?.casts ?? work.animeSong?.voiceCast ?? [];
  return ids.length > 0 && ids.every((id) => casts.some((cast) => cast.memberId === id));
}

// 作品の候補（聞き返し）を、質問の形にする
export function workCandidateQuestions(rawText, mention) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return mention.candidates.map((work) => ({ label: `『${work.title}』`, question: `${raw.slice(0, mention.span.from)}『${work.title}』${raw.slice(mention.span.to)}`, workId: work.id }));
}

export { WORK_TITLES };

// ===== 雑誌の掲載（js/data/magazines.js。v452 で登録した 343 件。今までは質問AIから使えなかった） =====
// 「衣織が載った雑誌は？」「衣織と舞香が一緒に掲載された雑誌は？」「舞香が表紙の雑誌は？」「2026年に衣織が載った雑誌」
// 2人以上を挙げたときは、告知に全員の名前が出た号だけ（＝LOVE 名義の号は、誰が載ったか分からないので数えない）
import { MAGAZINE_RECORDS, MAGAZINES_CHECKED_DATE } from "./data/magazines.js";
const MAGAZINE_ASK = /雑誌|掲載|表紙|グラビア|巻頭/;
const MAGAZINE_NAMES = [...new Set(MAGAZINE_RECORDS.map((record) => record.magazine))].filter((name) => workKey(name).key.length >= 3).sort((a, b) => b.length - a.length);
export function answerMagazineAsk(rawText, { memberIds = [] } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!memberIds.length) return answerMagazineByName(raw);
  if (!MAGAZINE_ASK.test(raw)) return null;
  // 写真集・テレビ・CM・曲の「表紙」（ジャケット）は別の答え方
  if (/写真集|テレビ|番組|CM|ジャケット|曲|シングル|アルバム|CD|何人|多い|一番|ランキング|いつから|最初|初めて/.test(raw)) return null;
  const role = /表紙|裏表紙|巻頭|グラビア|インタビュー|対談|連載|付録/.exec(raw)?.[0] ?? null;
  const year = /((?:19|20)\d{2})年/.exec(raw)?.[1] ?? null;
  const list = MAGAZINE_RECORDS.filter((record) => memberIds.every((id) => (record.memberIds ?? []).includes(id)))
    .filter((record) => !role || (role === "表紙" ? (record.coverMemberIds ?? []).some((id) => memberIds.includes(id)) || ((record.roles ?? []).includes("表紙") && record.form === "solo") : (record.roles ?? []).includes(role)))
    .filter((record) => !year || String(record.date).startsWith(year))
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const who = memberIds.map(nameOf).join("と");
  const cond = `${year ? `${year}年に` : ""}${memberIds.length >= 2 ? `${who}が一緒に` : `${who}が`}${role ? `${role}で` : ""}`;
  const evidence = [{ label: "雑誌の掲載（＝LOVE 公式 SCHEDULE の告知で確かめたもの）", checkedAt: MAGAZINES_CHECKED_DATE, urls: list.flatMap((record) => record.officialUrls ?? []).slice(0, 3) }];
  const links = memberIds.slice(0, 2).map((id) => ({ label: `${nameOf(id)}の個人ページ（MAGAZINE）`, target: { kind: "member", memberId: id } }));
  if (!list.length) return { status: "notFound", intent: "magazines", reason: "noData", text: `${cond}掲載された雑誌は、アプリに登録されていません。`, details: [`登録は＝LOVE 公式サイトの告知で確かめた号だけです（${MAGAZINES_CHECKED_DATE} 時点）。＝LOVE 名義の号は、誰が載ったか分からないので数えていません。`], evidence, links };
  const line = (record) => `${fmtDate(record.date)}：${record.magazine}${record.issue ? ` ${record.issue}` : ""}${(record.roles ?? []).length ? `（${record.roles.join("・")}）` : ""}`;
  return {
    status: "answer",
    intent: "magazines",
    text: `${cond}掲載された雑誌は、登録上${list.length}冊（号）です。新しいものは${line(list[0])}。`,
    details: [...list.slice(0, 8).map(line), list.length > 8 ? `ほか${list.length - 8}冊。全部は個人ページの「MAGAZINE」で見られます。` : null].filter(Boolean),
    evidence,
    links,
  };
}

// ===== テレビ出演（バラエティ・情報番組）のうち、スポーツの番組 =====
// 番組のジャンルはデータに無いので、番組名に入っている言葉（野球・駅伝・SASUKE など）で分ける。答えに「番組名から判断」と書く
import { TV_VARIETY_RECORDS, TV_VARIETY_REGULARS, TV_VARIETY_CHECKED_DATE } from "./data/tvVariety.js";
const SPORT_PROGRAM = /野球|プロ野球|ベイスターズ|タイガース|ジャイアンツ|カープ|スワローズ|ドラゴンズ|ファイターズ|ホークス|マリーンズ|ライオンズ|イーグルス|バファローズ|スポーツ|SPORTS|駅伝|マラソン|SASUKE|サッカー|Jリーグ|ゴルフ|競馬|ボクシング|格闘|五輪|オリンピック|陸上|バレーボール|バスケ|ラグビー|相撲|甲子園|スタジアム/;
export function answerSportTv(rawText, { memberIds = [] } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  // 「スポーツ（関連・系）の番組」「野球の番組」だけ。番組の名前を挙げた質問・MC や司会を聞く質問は、今までの答え方（番組・レギュラー）に任せる
  const sportWord = /スポーツ|野球/.exec(raw)?.[0];
  if (!sportWord || !/番組/.test(raw) || memberIds.length > 1 || /MC|司会|レギュラー|ニュース|名前は/.test(raw)) return null;
  const rawKey = workKey(raw).key;
  if ([...TV_VARIETY_RECORDS, ...TV_VARIETY_REGULARS].some((record) => { const key = workKey(record.program).key; return key.length >= 4 && rawKey.includes(key); })) return null;
  const wordPattern = sportWord === "スポーツ" ? SPORT_PROGRAM : /野球|ベイスターズ|タイガース|ジャイアンツ|カープ|スワローズ|ドラゴンズ|ファイターズ|ホークス|マリーンズ|ライオンズ|イーグルス|バファローズ|甲子園/;
  const forMember = (ids) => memberIds.length === 0 || memberIds.some((id) => (ids ?? []).includes(id));
  const singles = TV_VARIETY_RECORDS.filter((record) => wordPattern.test(record.program) && forMember(record.memberIds)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const regulars = TV_VARIETY_REGULARS.filter((regular) => wordPattern.test(regular.program) && forMember(regular.memberIds));
  const who = memberIds.length ? nameOf(memberIds[0]) : "メンバー";
  const label = sportWord === "スポーツ" ? "スポーツの番組" : `${sportWord}の番組`;
  const evidence = [{ label: "テレビ出演の記録（＝LOVE 公式の出演告知）", checkedAt: TV_VARIETY_CHECKED_DATE, urls: singles.flatMap((record) => record.officialUrls ?? []).slice(0, 3) }];
  const note = "番組のジャンルは登録していないので、番組名（野球・駅伝・SASUKE など）から判断しています。番組名に出ない出演は数えていません。";
  if (!singles.length && !regulars.length) return { status: "notFound", intent: "sportTv", reason: "noData", text: `${who}が出演した${label}は、アプリに登録されていません（番組名から判断）。`, details: [note], evidence };
  const programs = [...new Set(singles.map((record) => record.program))];
  return {
    status: "answer",
    intent: "sportTv",
    text: `${who}が出演した${label}（番組名から判断）は、${regulars.length ? `レギュラー：${regulars.map((regular) => `${regular.program}${regular.kind ? `（${regular.kind}）` : ""}`).join("・")}、` : ""}単発の出演が${singles.length}回（${programs.length}番組）です。`,
    details: [...singles.slice(0, 8).map((record) => `${fmtDate(record.date)}：${record.program}（${record.station}）${memberIds.length ? "" : `：${(record.memberIds ?? []).map(nameOf).filter(Boolean).join("・")}`}`), note],
    evidence,
  };
}

// ===== 2つの作品の出演者の組み合わせ（「AかBのどちらかに出たメンバーを全員」「両方に出た人」「Aには出たけどBには出ていない人」） =====
// 今までの答え方（memberSetUnion など）が答えられなかったときだけ使う（js/qaEngine.js）
export function answerWorkSetOp(rawText, works) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!works || works.length !== 2 || !/メンバー|誰|だれ|人|子/.test(raw)) return null;
  const op = /けど|には出て(い)?ない|に出て(い)?ない|出てない/.test(raw) ? "diff" : /両方|どちらにも|どっちにも|ともに|共通/.test(raw) ? "and" : /どちらか|どっちか|いずれか|か一方|全員|みんな/.test(raw) ? "or" : null;
  if (!op) return null;
  // 質問に書かれた順（「Aには出たけどBには出ていない」の A・B）
  const order = works.slice().sort((a, b) => raw.indexOf(a.title.normalize("NFKC").slice(0, 4)) - raw.indexOf(b.title.normalize("NFKC").slice(0, 4)));
  const castsOf = (work) => [...new Set((work.record?.casts ?? work.animeSong?.voiceCast ?? []).map((cast) => cast.memberId))];
  const [a, b] = order.map(castsOf);
  const ids = op === "or" ? [...new Set([...a, ...b])] : op === "and" ? a.filter((id) => b.includes(id)) : a.filter((id) => !b.includes(id));
  const label = op === "or" ? `『${order[0].title}』か『${order[1].title}』のどちらかに出演した` : op === "and" ? `『${order[0].title}』と『${order[1].title}』の両方に出演した` : `『${order[0].title}』に出演して、『${order[1].title}』には出演していない`;
  const evidence = [{ label: "舞台・声優の出演記録（公式の発表・出演情報）", checkedAt: null, urls: [] }];
  if (!ids.length) return { status: "notFound", intent: "workSetOp", reason: "noData", text: `${label}メンバーは、登録されていません。`, details: order.map((work) => `『${work.title}』：${castsOf(work).map(nameOf).join("・") || "なし"}`), evidence };
  return { status: "answer", intent: "workSetOp", answerMemberIds: ids, resultSet: ids.length >= 2 ? makeResultSet("member", `${label}メンバー`, memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given") : null, text: `${label}メンバーは、${ids.map(nameOf).join("・")}です（${ids.length}人・登録上）。`, details: order.map((work) => `『${work.title}』：${castsOf(work).map(nameOf).join("・")}`), evidence };
}

// 文の中の雑誌の名前（いちばん長いもの）。英字の言葉の途中（「Blu-ray」の「ray」）では当てない
// 2文字の雑誌の名前（美的・ar・VB）は、雑誌の言葉（表紙・掲載など）があるときだけ当てる（「美的センス」などと取り違えない）
const MAGAZINE_SHORT_NAMES = [...new Set(MAGAZINE_RECORDS.map((record) => record.magazine))].filter((name) => workKey(name).key.length === 2);
// 【v457 qa7】雑誌のよく使われる略し方（「週プレ」「ヤンジャン」）→ データの雑誌の名前。1つの雑誌に決まる略し方だけ
// （「チャンピオン」「マガジン」は2誌以上に当たるので入れない）。雑誌の言葉（表紙・載った など）があるときだけ当てる
const MAGAZINE_ALIASES = [
  ["週プレ", "週刊プレイボーイ"], ["ヤンジャン", "週刊ヤングジャンプ"], ["ヤンマガ", "週刊ヤングマガジン"], ["ファミ通", "週刊ファミ通"],
  ["声パラ", "声優パラダイスR"], ["スピリッツ", "週刊スピリッツ"], ["プラフラ", "Platinum FLASH"], ["アプトゥ", "アップトゥボーイ"],
].filter(([, name]) => MAGAZINE_RECORDS.some((record) => record.magazine === name));
export function magazineNameIn(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const key = workKey(raw).key;
  const alias = MAGAZINE_CONTEXT.test(raw) ? MAGAZINE_ALIASES.find(([short, name]) => raw.includes(short) && !raw.includes(name)) : null;
  if (alias) return alias[1];
  const names = MAGAZINE_CONTEXT.test(raw) ? [...MAGAZINE_NAMES, ...MAGAZINE_SHORT_NAMES] : MAGAZINE_NAMES;
  return names.find((entry) => {
    const at = key.indexOf(workKey(entry).key);
    if (at < 0) return false;
    const end = at + workKey(entry).key.length;
    return !(/[a-z]/.test(key[at - 1] ?? "") || /[a-z]/.test(key[end] ?? ""));
  }) ?? null;
}
// 【v456 qa5】雑誌の話だと分かる言葉（「sweetの表紙は誰？」で、曲名「Sweetest girl」より雑誌を先にする）
export const MAGAZINE_CONTEXT = /表紙|裏表紙|掲載|雑誌|誌面|載っ|載る|載った|のった|グラビア|巻頭|[0-9０-９]+月号|号に|号の|号で|最新号|発売号/;
// 雑誌の名前と雑誌の言葉が両方あるか（曲・作品の名前より雑誌を先にしてよいか）
export function magazineContextWins(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return Boolean(magazineNameIn(raw)) && MAGAZINE_CONTEXT.test(raw);
}
// 雑誌の名前だけの質問（「sweet」）で、曲名の一部とも読めるとき：どちらかを聞き返す候補（雑誌の言葉があれば雑誌に決める）
export function magazineSongClarify(rawText, songTitles = []) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const name = magazineNameIn(raw);
  if (!name || MAGAZINE_CONTEXT.test(raw) || !songTitles.length) return null;
  const rest = workKey(raw).key.replace(workKey(name).key, "");
  if (!/^(って|とは|は|の|何|なに|って何|ってなに|教えて)*$/.test(rest)) return null;
  // 曲名そのものを書いたときは曲
  if (songTitles.some((title) => workKey(title).key === workKey(raw).key)) return null;
  return {
    status: "candidates",
    intent: "magazineSongClarify",
    reason: "workCandidates",
    text: `「${name}」は、雑誌のことですか？ 曲のことですか？`,
    details: ["雑誌の名前と曲の名前のどちらとも読めるので、確かめています。当てはまるほうを押してください。"],
    candidates: [
      { label: `雑誌「${name}」に載ったメンバー`, question: `${name}に載ったメンバーは？` },
      ...songTitles.slice(0, 2).map((title) => ({ label: `曲「${title}」`, question: `「${title}」について教えて` })),
    ],
  };
}
// 表紙の号（表紙の人が分かる号は人、＝LOVE 名義はグループ）
const isCoverRecord = (record) => (record.roles ?? []).includes("表紙") || (record.coverMemberIds ?? []).length > 0;
const coverWho = (record) => ((record.coverMemberIds ?? []).length ? record.coverMemberIds : record.form === "group" ? [] : record.memberIds ?? []).map(nameOf).filter(Boolean).join("・") || "＝LOVE（グループ）";
// 【v456 qa5】表紙を聞いた質問（「表紙になったメンバーは？」「最近の表紙」「＝LOVE が表紙の雑誌」「sweet の表紙は誰？」）
function answerMagazineCovers(raw, name) {
  const evidence = [{ label: "雑誌の掲載（＝LOVE 公式 SCHEDULE の告知で確かめたもの）", checkedAt: MAGAZINES_CHECKED_DATE, urls: [] }];
  const covers = MAGAZINE_RECORDS.filter((record) => isCoverRecord(record) && (!name || record.magazine === name)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const line = (record) => `${fmtDate(record.date)}：${record.magazine}${record.issue ? ` ${record.issue}` : ""}（${(record.roles ?? []).includes("裏表紙") && !(record.roles ?? []).includes("表紙") ? "裏表紙" : "表紙"}：${coverWho(record)}）`;
  const scope = `登録は＝LOVE 公式サイトの告知で確かめた号だけです（${MAGAZINES_CHECKED_DATE} 時点）。`;
  if (name && !covers.length) {
    const all = MAGAZINE_RECORDS.filter((record) => record.magazine === name);
    return { status: "notFound", intent: "magazineCovers", reason: "noData", text: `「${name}」で＝LOVE のメンバーが表紙の号は、登録されていません（掲載は登録上${all.length}号）。`, details: [scope, `「${name}」に載ったメンバーは「${name}に載ったメンバーは？」で見られます。`], evidence };
  }
  if (!covers.length) return null;
  // ＝LOVE（グループ）が表紙の号だけ
  if (/(イコラブ|＝LOVE|=LOVE|グループ)(が|の)/.test(raw)) {
    const group = covers.filter((record) => !(record.coverMemberIds ?? []).length && record.form === "group");
    if (group.length) return { status: "answer", intent: "magazineCovers", text: `＝LOVE（グループ）が表紙の雑誌は、登録上${group.length}号です。新しいものは${line(group[0])}。`, details: [...group.slice(0, 8).map(line), scope], evidence };
  }
  const counts = new Map();
  covers.forEach((record) => (record.coverMemberIds?.length ? record.coverMemberIds : record.form === "solo" ? record.memberIds ?? [] : []).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
  const rows = [...counts.entries()].filter(([id]) => MEMBER_BY_ID.has(id)).sort((a, b) => b[1] - a[1]);
  const latest = /最近|最新|新しい|直近|今月/.test(raw);
  return {
    status: "answer",
    intent: "magazineCovers",
    answerMemberIds: rows.map(([id]) => id),
    text: latest || name
      ? `${name ? `「${name}」で` : ""}表紙の号の新しいものは、${line(covers[0])}です（登録上${covers.length}号）。`
      : `雑誌の表紙（裏表紙を含む）の号は、登録上${covers.length}号です。表紙になったメンバー：${rows.map(([id, n]) => `${nameOf(id)}（${n}号）`).join("・") || "なし"}${covers.some((record) => coverWho(record) === "＝LOVE（グループ）") ? "。ほかに＝LOVE（グループ）の表紙もあります" : ""}。`,
    details: [...covers.slice(0, 8).map(line), scope],
    evidence,
  };
}
// 雑誌の名前から（「MYOJOに載ったメンバーは？」）・新しい掲載（「最近の雑誌は？」）。メンバーを挙げていない質問
function answerMagazineByName(raw) {
  const name = magazineNameIn(raw);
  // 表紙を聞いた（雑誌の名前があってもなくても）。写真集・CD のジャケットは別
  if (/表紙/.test(raw) && !/写真集|ジャケット|CD|シングル|アルバム|曲|本の/.test(raw) && (name || /雑誌|メンバー|誰|だれ|人|最近|最新|新しい|イコラブ|＝LOVE|=LOVE|グループ/.test(raw))) {
    const covers = answerMagazineCovers(raw, name);
    if (covers) return covers;
  }
  const latestAsk = !name && /雑誌/.test(raw) && /最近|最新|新しい|今月|直近/.test(raw) && !/写真集|テレビ|CM/.test(raw);
  if (!name && !latestAsk) return null;
  if (name && !/載|掲載|表紙|雑誌|グラビア|のった|号/.test(raw)) return null;
  const evidence = [{ label: "雑誌の掲載（＝LOVE 公式 SCHEDULE の告知で確かめたもの）", checkedAt: MAGAZINES_CHECKED_DATE, urls: [] }];
  const line = (record) => `${fmtDate(record.date)}：${record.magazine}${record.issue ? ` ${record.issue}` : ""}${(record.memberIds ?? []).length ? `（${record.memberIds.map(nameOf).filter(Boolean).join("・")}）` : "（＝LOVE 名義）"}`;
  if (latestAsk) {
    const list = MAGAZINE_RECORDS.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
    return { status: "answer", intent: "magazinesRecent", text: `登録されている雑誌の掲載の新しいものは、${line(list[0])}です（${MAGAZINES_CHECKED_DATE} 時点の登録）。`, details: list.slice(1).map(line), evidence };
  }
  const list = MAGAZINE_RECORDS.filter((record) => record.magazine === name).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const counts = new Map();
  list.forEach((record) => (record.memberIds ?? []).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
  const rows = [...counts.entries()].filter(([id]) => MEMBER_BY_ID.has(id)).sort((a, b) => b[1] - a[1]);
  return {
    status: "answer",
    intent: "magazineMembers",
    answerMemberIds: rows.map(([id]) => id),
    text: `「${name}」に掲載されたのは、登録上${list.length}号です。名前が出たメンバー：${rows.map(([id, n]) => `${nameOf(id)}（${n}号）`).join("・") || "なし（＝LOVE 名義だけ）"}。`,
    details: list.slice(0, 6).map(line),
    evidence,
  };
}

// ===== 【v456 qa5】個人の活動を種類から（js/data/memberActivities.js。個人ページの「今の主な活動」と同じデータ） =====
// 「ソロコンサートをしたメンバーは？」「沙夏のソロ公演はどこで？」「モデルをしているメンバー」「ラジオをやっているメンバーは？」
// 種類はデータの type（model・radio・youtube など）と、ソロ公演（soloConcert）・ソロステージ（題名に「ソロ」）で分ける。登録に無いことは作らない
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { memberSoloKindOf, memberEventDates, MEMBER_SOLO_KIND } from "./liveSetlistStats.js";
const SOLO_ASK = /ソロ(の)?(コンサート|公演|ライブ|イベント|ステージ|コン)|ソロで(イベント|ステージ|ライブ|出|歌|公演)|ソロコン|solo ?concert/i;
// 【v463 info11・本人の決定】歌の無い個人イベント（memberEvent。サイン会・トークなど）は、ソロ公演に数えない（題名に「ソロ」があっても）
const isSoloActivity = (activity) => memberSoloKindOf(activity) !== MEMBER_SOLO_KIND.EVENT && (memberSoloKindOf(activity) === MEMBER_SOLO_KIND.CONCERT || /ソロ(コンサート|ステージ|公演|ライブ)|solo concert/i.test(activity.title ?? ""));
const isMemberEvent = (activity) => memberSoloKindOf(activity) === MEMBER_SOLO_KIND.EVENT;
// 「個人イベント」を聞く言葉（「ソロイベント」はソロ公演の聞き方のまま。答えに個人イベントのことを書き添える）
const MEMBER_EVENT_ASK = /個人(の)?イベント/;
const ACTIVITY_KINDS = [
  { type: "model", label: "モデル", words: /モデル/ },
  { type: "radio", label: "ラジオ", words: /ラジオ/ },
  { type: "youtube", label: "個人の YouTube チャンネル", words: /YouTube|ユーチューブ/i, need: /チャンネル/ },
  { type: "ambassador", label: "大使・アンバサダー", words: /大使|アンバサダー/ },
  { type: "sports", label: "スポーツ（始球式など）", words: /スポーツ|始球式/ },
  { type: "showroom", label: "SHOWROOM の企画", words: /SHOWROOM|ショールーム/i, need: /企画|番組/ },
  // 【v466 info13】ドラマ（ACTIVITY_TYPE.DRAMA）。「ドラマに出た（出演した）メンバーは？」の「に出た・に出演」も種類の言葉として読む
  { type: "drama", label: "ドラマ", words: /ドラマ(?:に|へ)?(?:出演|出)?/ },
  // 【v467 info14】映画（ACTIVITY_TYPE.MOVIE）。映画は公開で一区切りの活動なので、「出演している」も「出たことがある」と同じに読む（once）
  { type: "movie", label: "映画", words: /映画(?:に|へ)?(?:出演|出|参加)?/, once: true },
];
// 質問から、メンバーの名前・種類の言葉・聞き方の言葉を除いた残り（ほかの条件が残っていれば、今までの答え方に任せる）
const ACTIVITY_ASK_FILLERS = /メンバー|みんな|全員|誰|だれ|人|子|今も|今|現在|これまで|今まで|過去|活動|仕事|担当|務め|して(い|る|た)*|やって(い|る|た)*|した|やった|こと|ある|いる|経験|教えて|一覧|全部|まとめて|知りたい|って|とは|何|なに|開催|された|済み|もう|開いた|やった|は|が|を|の|に|で|も|と|か|な|よ|ね|て|た|る|い|？|\?|。|、|!|！|ちゃん|さん|くん|専属|レギュラー|個人/g;
function activityResidue(raw, kindPattern, memberIds) {
  let rest = raw;
  memberIds.forEach((id) => memberForms(id).forEach((form) => { rest = rest.split(form).join(" "); }));
  return rest.replace(kindPattern, " ").replace(ACTIVITY_ASK_FILLERS, " ").replace(/\s+/g, "");
}
const CURRENT_STATUSES = new Set(["ongoing", "upcoming", "limited", "annual", "irregular"]);
const todayIso = () => new Date().toISOString().slice(0, 10);
// 今も続いている活動か（期間限定は終わりの日まで）
const isCurrent = (activity, today = todayIso()) => CURRENT_STATUSES.has(activity.status) && !(activity.endDate && String(activity.endDate) < today);
// 【v466 info13】始まる日がまだ先のもの（配信前のドラマなど）は、「今も」ではなく「これから」と書く
const notStartedYet = (activity, today = todayIso()) => Boolean(activity.startDate) && String(activity.startDate) > today;
function activityLine(activity, withName, today = todayIso()) {
  // 【v463 info11】個人イベントで日が分かれているもの（3日に分けたサイン会など）は、間の日も続けて開いたように見せないよう、日を並べる
  const eventDates = isMemberEvent(activity) ? memberEventDates(activity) : [];
  const when = eventDates.length > 1 ? eventDates.map(fmtDate).join("・") : activity.endDate && activity.endDate !== activity.startDate ? `${fmtDate(activity.startDate)}〜${fmtDate(activity.endDate)}` : activity.startDate ? fmtDate(activity.startDate) : "";
  const place = activity.soloConcert?.venue ?? activity.memberEvent?.venue ?? (activity.memberEvent?.online ? "オンライン" : null);
  const venue = place ? `・${place}` : "";
  // 1回きりの公演は、開催済みかこれからかを書く
  // 【v460 qa9】開催を確かめた印がデータに無いので、日付を過ぎても「開催済み」とは言わない（「開催日を過ぎています」）。日付は日本時間
  const single = activity.status === "single" && activity.startDate ? describeDateStatus({ date: activity.startDate, kind: "event" }, todayInJapan()) : null;
  const state = single ? (single.isUpcoming ? "（これから）" : single.isToday ? "（本日開催）" : "（開催日を過ぎています）") : isCurrent(activity, today) ? (notStartedYet(activity, today) ? "（これから）" : "（今も）") : "";
  return `${withName ? `${activityMemberIds(activity).map(nameOf).join("・")}：` : ""}${when ? `${when} ` : ""}${activity.title}${venue}${state}`;
}
// 【v466 info13】活動にかかわるメンバー：主の人（今までどおり）と、relatedMemberIds のうち卒業していない人。
//   2人の活動（例：2人で出たドラマ）の2人目も数える（卒業したメンバーの共演は、今までどおり名前を出さない）
function activityMemberIds(activity) {
  const related = (activity.relatedMemberIds ?? []).filter((id) => id !== activity.memberId && MEMBER_BY_ID.get(id) && MEMBER_BY_ID.get(id).status !== MEMBER_STATUS.GRADUATED);
  return [activity.memberId, ...new Set(related)];
}
// フェスの略し方 → ソロの記録の題名に書かれている名前
const SOLO_EVENT_ALIASES = [[/TIF|TOKYO ?IDOL ?FESTIVAL|東京アイドルフェスティバル/i, "TOKYO IDOL FESTIVAL"]];
export function answerSoloAsk(rawText, { memberIds = [] } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  // 【v463 info11】「個人イベント」を聞いたら、歌の無い個人イベントで答える（ソロ公演とは分ける）
  const askEvents = MEMBER_EVENT_ASK.test(raw);
  if (!(SOLO_ASK.test(raw) || askEvents) || /ソロ曲|ソロパート|ソロカット|ソロダンス|ソロ写真|ソロ歌唱曲/.test(raw) || memberIds.length > 1) return null;
  // 曲順・歌った曲・ほかの条件（「…を開いた年に出た曲」「特典映像」）は、今までの答え方（ソロ公演のセトリなど）に任せる
  if (/曲|セトリ|セットリスト|歌っ|歌った|年に|出身|特典|Type|タイプ|「|『/.test(raw)) return null;
  // 何回目（「初めての」「2回目の」「2nd」）を聞いたら、その1件だけ（ソロコンサートの古い順で数える）
  const ordinal = /初めて|初の|最初|1回目|一回目|1st|ファースト/i.test(raw) ? 1 : /2回目|二回目|2nd|セカンド|2度目/i.test(raw) ? 2 : /3回目|三回目|3rd|サード/i.test(raw) ? 3 : null;
  // 【v457 qa7】フェス・公演の名前（「TIFでソロステージに出たのは誰？」）：ソロの記録の題名・会場に当たる言葉なら、その記録で絞る
  const event = askEvents ? null : SOLO_EVENT_ALIASES.find(([pattern]) => pattern.test(raw));
  const rest = activityResidue((event ? raw.replace(new RegExp(event[0].source, "gi"), " ") : raw).replace(/初めて|初の|最初|[1-3一二三]回目|[1-3]度目|1st|2nd|3rd|ファースト|セカンド|サード|どこ|会場|場所|いつ|何月何日|何月|何日|日付|何年|個人(の)?イベント|ソロ(の)?(コンサート|公演|ライブ|イベント|ステージ|コン)|ソロで|solo ?concert|イベント|ステージ|ライブ|出た|出る|出演|歌/gi, " "), /$^/, memberIds);
  if (rest.length > 1) return null;
  if (askEvents) return answerMemberEventAsk(memberIds, ordinal);
  const ofMember = (activity) => !memberIds.length || activity.memberId === memberIds[0] || (activity.relatedMemberIds ?? []).includes(memberIds[0]);
  let list = MEMBER_ACTIVITIES.filter((activity) => isSoloActivity(activity) && ofMember(activity))
    .filter((activity) => !event || `${activity.title}${activity.soloConcert?.venue ?? ""}`.normalize("NFKC").includes(event[1]))
    .slice().sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
  if (ordinal) {
    const concerts = list.filter((activity) => memberSoloKindOf(activity) === MEMBER_SOLO_KIND.CONCERT).slice().sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    if (!memberIds.length || !concerts[ordinal - 1]) return null;
    list = [concerts[ordinal - 1]];
  }
  const who = memberIds.length ? nameOf(memberIds[0]) : "メンバー";
  const scope = "登録は、公式で確かめた歌のあるソロコンサートと、フェスのソロステージです。サイン会・トークなど歌の無い個人イベントは、ソロ公演に数えていません。生誕祭なども、ソロ公演としては登録していません。";
  // 【v463 info11】この人（全員のときは全員）の個人イベントがあれば、ソロ公演に数えていないことと件数だけを書き添える（答えの件数には入れない）
  const personalEvents = event ? [] : MEMBER_ACTIVITIES.filter((activity) => isMemberEvent(activity) && (!memberIds.length || activity.memberId === memberIds[0]));
  const eventNote = personalEvents.length
    ? `歌の無い個人イベント（サイン会・トークなど）は、ソロ公演とは分けて登録しています（${memberIds.length ? `${who}は` : ""}登録上${personalEvents.length}件。「${memberIds.length ? `${who}の` : ""}個人イベントは？」で聞けます）。`
    : null;
  const evidence = [{ label: "個人の活動の記録（公式の発表）", checkedAt: list[0]?.lastVerifiedDate ?? null, urls: list.map((activity) => activity.url).filter(Boolean).slice(0, 3) }];
  if (!list.length) return { status: "notFound", intent: "soloEvents", reason: "noData", text: `${who}のソロ公演・ソロステージの記録は、アプリに登録されていません。`, details: [scope, ...(eventNote ? [eventNote] : [])], evidence, links: memberIds.length ? [{ label: `${who}の個人ページ`, target: { kind: "member", memberId: memberIds[0] } }] : [] };
  const ids = [...new Set(list.map((activity) => activity.memberId))];
  return {
    status: "answer",
    intent: "soloEvents",
    answerMemberIds: ids,
    text: ordinal
      ? `${who}の${ordinal === 1 ? "初めての" : `${ordinal}回目の`}ソロコンサートは、${activityLine(list[0], false)}です。`
      : memberIds.length
      ? `${who}のソロ公演・ソロステージは、登録上${list.length}件です。いちばん新しいのは${activityLine(list[0], false)}です。`
      : `ソロ公演・ソロステージの記録があるメンバーは、${ids.map(nameOf).join("・")}です（登録上${list.length}件）。`,
    details: [...(list.length === 1 && list[0].description ? [list[0].description] : []), ...list.slice(0, 6).map((activity) => activityLine(activity, !memberIds.length)), scope, ...(eventNote && !ordinal ? [eventNote] : [])],
    evidence,
    links: ids.slice(0, 2).map((id) => ({ label: `${nameOf(id)}の個人ページ`, target: { kind: "member", memberId: id } })),
  };
}
// 【v463 info11・本人の決定】個人イベント（歌の無いサイン会・トークなど。memberEvent）だけで答える。ソロ公演の件数とは混ぜない。
// 「初めての個人イベント」は、すべての個人イベントを登録しているわけではないので「登録の中でいちばん古いもの」と言う（2回目・3回目は数えない）
function answerMemberEventAsk(memberIds, ordinal) {
  const who = memberIds.length ? nameOf(memberIds[0]) : "メンバー";
  let list = MEMBER_ACTIVITIES.filter((activity) => isMemberEvent(activity) && (!memberIds.length || activity.memberId === memberIds[0]))
    .slice().sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
  const oldestOnly = ordinal === 1 && memberIds.length > 0 && list.length > 0;
  if (oldestOnly) list = [list[list.length - 1]];
  const scope = "個人イベントは、＝LOVE 公式サイトの NEWS・SCHEDULE で日付と内容を確かめた、メンバー1人の歌の無いイベント（サイン会・トークなど）です。ソロ公演の数には入れていません。すべての個人イベントを登録しているわけではありません。";
  const evidence = [{ label: "個人の活動の記録（公式の発表）", checkedAt: list[0]?.lastVerifiedDate ?? null, urls: list.map((activity) => activity.url).filter(Boolean).slice(0, 3) }];
  const memberLink = memberIds.length ? [{ label: `${who}の個人ページ`, target: { kind: "member", memberId: memberIds[0] } }] : [];
  if (!list.length) return { status: "notFound", intent: "memberEvents", reason: "noData", text: `${who}の個人イベント（歌の無いサイン会・トークなど）の記録は、アプリに登録されていません。`, details: [scope], evidence, links: memberLink };
  const ids = [...new Set(list.map((activity) => activity.memberId))];
  return {
    status: "answer",
    intent: "memberEvents",
    answerMemberIds: ids,
    text: oldestOnly
      ? `${who}の個人イベントで、登録の中でいちばん古いのは${activityLine(list[0], false)}です。`
      : memberIds.length && list.length === 1
      ? `${who}の個人イベント（歌の無いサイン会・トークなど）は、登録上1件で、${activityLine(list[0], false)}です。`
      : memberIds.length
      ? `${who}の個人イベント（歌の無いサイン会・トークなど）は、登録上${list.length}件です。いちばん新しいのは${activityLine(list[0], false)}です。`
      : `個人イベント（歌の無いサイン会・トークなど）の記録があるメンバーは、${ids.map(nameOf).join("・")}です（登録上${list.length}件）。`,
    details: [...(list.length === 1 && list[0].description ? [list[0].description] : []), ...list.slice(0, 8).map((activity) => activityLine(activity, !memberIds.length)), scope],
    evidence,
    links: ids.slice(0, 2).map((id) => ({ label: `${nameOf(id)}の個人ページ`, target: { kind: "member", memberId: id } })),
  };
}
// 活動の種類から（「モデルをしているメンバー」「衣織のモデルの仕事」）。今までの答え方が弱いときだけ使う（js/qaEngine.js）
export function answerActivityKindAsk(rawText, { memberIds = [], today = todayIso() } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (memberIds.length > 1 || /雑誌|表紙|CM|コマーシャル|番組名|聖地|曲|センター/.test(raw)) return null;
  const kind = ACTIVITY_KINDS.find((entry) => entry.words.test(raw) && (!entry.need || entry.need.test(raw)));
  if (!kind) return null;
  // 番組名・ブランド名・場所・年などのほかの条件が残る質問（「さいたまの観光大使」「2025年に始球式」「どこの球場」）は、今までの答え方に任せる
  if (/「|『/.test(raw) || activityResidue(raw, new RegExp(`${kind.words.source}|${kind.need?.source ?? "$^"}|の活動|モデルの|観光`, "gi"), memberIds).length > 1) return null;
  if (!memberIds.length && !/メンバー|誰|だれ|人|子/.test(raw)) return null;
  if (memberIds.length && !/活動|仕事|して|やって|務め|担当|何|教えて|一覧|ある/.test(raw)) return null;
  const pool = MEMBER_ACTIVITIES.filter((activity) => activity.type === kind.type && (!memberIds.length || activity.memberId === memberIds[0] || (activity.relatedMemberIds ?? []).includes(memberIds[0])) && MEMBER_BY_ID.get(activity.memberId)?.status !== MEMBER_STATUS.GRADUATED);
  const nowOnly = !kind.once && /今|現在|している|してる|やってる|やっている|担当して|務めて/.test(raw) && !/したこと|やったこと|経験|今まで|これまで|過去/.test(raw);
  // 【v466 info13】「今〜している」は、もう始まっているものだけ。始まる日がまだ先のものは「これから」として別に伝える
  const list = (nowOnly ? pool.filter((activity) => isCurrent(activity, today) && !notStartedYet(activity, today)) : pool).slice().sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
  const later = nowOnly ? pool.filter((activity) => isCurrent(activity, today) && notStartedYet(activity, today)).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate))) : [];
  const who = memberIds.length ? nameOf(memberIds[0]) : null;
  const evidence = [{ label: "個人の活動の記録（個人ページの「今の主な活動」と同じデータ）", checkedAt: null, urls: [] }];
  const scope = `登録は、公式・本人の発表で確かめた主な活動です${nowOnly ? "（「今も」は最後に確かめた時点で続いていたもの）" : ""}。`;
  if (!list.length && later.length) {
    const laterIds = [...new Set(later.flatMap(activityMemberIds))];
    return {
      status: "answer",
      intent: "activityKind",
      answerMemberIds: laterIds,
      resultSet: who ? null : makeResultSet("member", `これから${kind.label}の活動があるメンバー`, memberItems(laterIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given"),
      text: `${who ? `${who}の` : ""}今続いている${kind.label}の活動の記録はありません。これから始まるもの（発表済み）は、${who ? `登録上${later.length}件です` : `${laterIds.map(nameOf).join("・")}です（${laterIds.length}人・登録上）`}。`,
      details: [...later.slice(0, 10).map((activity) => activityLine(activity, !who, today)), scope],
      evidence,
      links: laterIds.slice(0, 2).map((id) => ({ label: `${nameOf(id)}の個人ページ`, target: { kind: "member", memberId: id } })),
    };
  }
  if (!list.length) return { status: "notFound", intent: "activityKind", reason: "noData", text: `${who ? `${who}の` : "メンバーの"}${nowOnly ? "今の" : ""}${kind.label}の活動は、アプリに登録されていません。`, details: [scope], evidence };
  const ids = [...new Set(list.flatMap(activityMemberIds))];
  return {
    status: "answer",
    intent: "activityKind",
    answerMemberIds: ids,
    resultSet: who ? null : makeResultSet("member", `${kind.label}の活動があるメンバー`, memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given"),
    text: who
      ? `${who}の${nowOnly ? "今の" : ""}${kind.label}の活動は、登録上${list.length}件です。`
      : `${nowOnly ? "今、" : ""}${kind.label}の活動の記録があるメンバーは、${ids.map(nameOf).join("・")}です（${ids.length}人・登録上）。`,
    details: [...list.slice(0, 10).map((activity) => activityLine(activity, !who, today)), list.length > 10 ? `ほか${list.length - 10}件。` : null, scope].filter(Boolean),
    evidence,
    links: ids.slice(0, 2).map((id) => ({ label: `${nameOf(id)}の個人ページ`, target: { kind: "member", memberId: id } })),
  };
}
