// 質問AI：人をたどる（2段の質問の「人を指す言い方」を、その人の名前に置きかえる）（2026-12-02・R17 で qaEngine.js から分けた。中身は R16・R17 のまま）。DOM に触れない。
// 「Kiara Tiaraを歌ってる人の出身」「プロ野球ニュースでMCをしてる2人の出身地」「さいたま観光大使をしているメンバーの血液型」のような言い方を、
// データの id でたどって、その人（たち）に決める。1人（または決まった人たち）に決まるときだけ。どう決めたか（why）と、使った記録（refs）を返す。
// 【しくみ】決まりごと（tries）を上から順に試す。1つ目に当たって人が決まったものを使う。決まらなければ null（ほかの答え方に任せる）。
// 【決まり】名前が似ているだけでつながない（記録の名前・役名・企業名が質問にそのまま入っているときだけ）。
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { SONG_CALL_CREDITS } from "./data/songCallCredits.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES as GROUP_ACTIVITIES_FOR_QA } from "./data/groupActivities.js";
import { TV_VARIETY_REGULARS } from "./data/tvVariety.js";
import { COMMERCIALS } from "./data/commercials.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { normalizeTerm } from "./qaText.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const nameOf = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? null;

// 【R16】「（曲）を歌ってる人」「（曲）のセンターの人」「（曲）のコールを考えた人」「メンバーカラーが黄緑の人」「一番背が高い人」を、
// その人の名前に置きかえて聞き直す（2段の質問）。1人に決まるときだけ。置きかえたことは答えに書く
const PERSON_WORD = "(人|子|メンバー|方)";
export function resolveMemberPhrase(rawText, { parseQuestion }) {
  // 「〜を担当しているのは誰？」は「〜を担当している人は誰？」と同じ。ただしライブの日の質問（「6周年の2日目で〜を歌ったのは誰？」）は、その日の記録で答える
  const asked = rawText.normalize("NFKC");
  const raw = /日目|DAY|周年|ライブ|公演|ツアー|コンサート|フェス/i.test(asked) ? asked : asked.replace(/(た|る|てる|ている|ていた)のは(誰|だれ)/, "$1人は$2");
  const songOf = (text) => {
    const parsed = parseQuestion(text.replace(/^.*?(配信曲|ソロ曲|カップリング曲|表題曲|曲)(?=[「『])/, "").replace(/^[「『]|[」』]$/g, ""));
    return parsed.songIds.length === 1 ? SONG_BY_ID.get(parsed.songIds[0]) : null;
  };
  const idOfName = (name) => MEMBERS.find((member) => member.name === name)?.id ?? null;
  const tries = [
    // 曲を歌ってる人（歌唱メンバーの登録が1人の曲）
    [new RegExp(`(.{2,24}?)(を|って)?(歌って(い)?る|歌ってた|歌った|歌唱してる)${PERSON_WORD}`), (match) => {
      const song = songOf(match[1]);
      return song && (song.members ?? []).length === 1 ? { ids: [idOfName(song.members[0])], why: `「${song.title}」を歌っている人（歌唱メンバーの登録）` } : null;
    }],
    // 曲のセンターの人（センターが1人の曲。センターの「出身」など、その人のことを聞いているときだけ）
    [new RegExp(`(.{2,24}?)の(センター)(の|をやってる|やってる|になった)?${PERSON_WORD}?(?=の|って|は|が)(?!.*センターは)`), (match) => {
      const song = songOf(match[1]);
      if (!song || !(song.center ?? []).length || song.center.length > 3 || song.center.includes("全員")) return null;
      // 【R18】出た作品（ミュージカル・舞台・ドラマ・アニメ・写真集など）を聞くときも、その人のこと
      if (!/出身|地元|誕生日|何歳|年齢|血液型|身長|卒業|卒コン|ソロ|趣味|特技|ラジオ|メンバーカラー|星座|加入|CM|共演|声優|番組|予定|ミュージカル|舞台|ドラマ|映画|アニメ|ゲーム|朗読劇|出た|出演|出てる|写真集|YouTube|ブランド|連載|モデル|始球式|役|活動|仕事|レギュラー|MC|大使|アンバサダー|就任|部長|部活/i.test(raw.slice(match.index + match[0].length))) return null;
      return { ids: song.center.map(idOfName).filter(Boolean), why: `「${song.title}」のセンター` };
    }],
    // 曲のコールを考えた人
    [new RegExp(`(.{2,24}?)のコール(を)?(考えた|作った|考案した)${PERSON_WORD}`), (match) => {
      const song = songOf(match[1]);
      const credit = song ? SONG_CALL_CREDITS.find((entry) => entry.songId === song.id)?.credits?.find((entry) => /考案/.test(entry.creditType)) : null;
      return credit && idOfName(credit.creditName) ? { ids: [idOfName(credit.creditName)], why: `「${song.title}」のコールを考えた人（コールの登録）` } : null;
    }],
    // 【R17】役名から人（「ミュージカル『東京リベンジャーズ』で橘日向を演じたメンバー」「シャインポストで兎塚七海の声を担当したメンバー」）
    [new RegExp(`(.{0,30}?)([^\\s、。「」『』]{2,12}?)(を|の声を|役を)(演じた|演じている|演じてる|担当した|担当している|やった|やっている)${PERSON_WORD}`), (match) => peopleOfRole(match[2], match[1])],
    // 【R17】番組・個人活動の役（「プロ野球ニュースでMCをしてる2人」「めざましテレビでマンスリープレゼンターをやってた子」）
    [new RegExp(`(.{2,30}?)(?:で|の)(?:[^をでのMC]{1,6}の)?(メインMC|MC|司会|パーソナリティ|マンスリー[^をで]{0,12}?プレゼンター|プレゼンター|アシスタント|ナビゲーター|レギュラー)(を|として)?(して(い)?る|してた|やって(い)?る|やってた|務めて(い)?る|務めてた|担当して(い)?る|担当してた)?(の)?(2人|二人|3人|${PERSON_WORD})`), (match) => peopleOfProgram(match[1], match[2])],
    // 【R18】「プロ野球ニュースのMCって誰がやってる？」：役の言葉のあとに「誰」
    [new RegExp(`(.{2,30}?)の(メインMC|MC|司会|パーソナリティ|ナビゲーター|アシスタント|マンスリー[^をで]{0,12}?プレゼンター|プレゼンター)(って|は|を)(誰|だれ)(が)?(やって(い)?る|して(い)?る|務めて(い)?る|担当して(い)?る|やってた|してた|やっている)?(の)?`), (match) => peopleOfProgram(match[1], match[2])],
    // 【R17】声優の作品（「シャインポストで声優をしているメンバー」「〜に声優で出てる人」）
    [new RegExp(`(.{2,30}?)(で|に)(声優|声)(を|で|として)(して(い)?る|してた|していた|やって(い)?る|やってた|やっていた|出て(い)?る|出てた|出ていた|出た|出演した|出演していた|担当して(い)?る|担当した)?(2人|二人|${PERSON_WORD})`), (match) => peopleOfVoiceWork(match[1])],
    // 【R18】CM の共演者（「阿部寛と共演したCMに出ているメンバー」「阿部寛とCMで共演したメンバー」）。共演者の登録（coStars）に名前があるときだけ
    [new RegExp(`([^\\s、。「」]{2,12}?)(さん)?と(CMで|テレビCMで|CM)?共演(した|している|してる|していた)(CM|テレビCM)?(に|で)?(出て(い)?る|出た|出演した|出演している)?(の)?(2人|二人|3人|${PERSON_WORD})`), (match) => peopleOfCommercialCoStar(match[1])],
    // 【R18】キャラクターの声（「マクドナルドの「月見パイもち子」の声をやったメンバー」）：声優の出演の役名・CM の説明の「（キャラ）（CV：名前）」
    [new RegExp(`[「『]?([^「」『』の\\s、。]{2,15})[」』]?の(声|CV)(を)?(やった|やってる|やっている|担当した|担当している|担当してる|演じた|してる|している)(の)?(2人|二人|${PERSON_WORD})`, "i"), (match) => peopleOfCharacterVoice(match[1])],
    // 【R18】CM の役（「ソフトバンクのGalaxyのCMでアルパカ役をしたメンバー」）：CM の説明に「（名前）が（役）役」と書かれた人
    [new RegExp(`(.{2,30}?)の(テレビ|Web)?CMで([^\\s、。]{1,12}?)役(を)?(した|やった|演じた|務めた|やってる|している|してる|やっていた)(の)?(2人|二人|${PERSON_WORD})`, "i"), (match) => peopleOfCommercialRole(match[1], match[3])],
    // 【R17】CM（「マクドナルドのCMに出てる人」）
    [new RegExp(`(.{2,20}?)の(テレビ)?CM(に)?(?:個人で)?(出て(い)?る|出た|出てた|出ていた|出演した|出たことのある|出たことがある|出たことある)(2人|二人|3人|${PERSON_WORD}|の(?=(って|は)(誰|だれ|[？?]?$)))`, "i"), (match) => peopleOfCommercial(match[1], Boolean(match[2]))],
    // 【R17】作品の名前（「ミュージカル「東京リベンジャーズ」に出演したメンバー」「TVアニメ『シャインポスト』に出たメンバー」）
    [new RegExp(`(.{2,40}?)(に|で)(出演した|出演している|出演していた|出た|出ている|出てる|出てた|出ていた)(＝LOVEの|=LOVEの|イコラブの)?(2人|二人|${PERSON_WORD})`), (match) => peopleOfProduction(match[1])],
    // 【R17】「（記録の名前）」の2人（「YouTubeチャンネル「イコラブのあんまい」の2人」）
    [new RegExp(`(?:YouTubeチャンネル|チャンネル|番組|ラジオ|ドラマ|企画)?[「『]([^」』]{2,30})[」』]の(2人|二人|3人|メンバー)`, "i"), (match) => peopleOfRecordClause(`「${match[1]}」`)],
    // 【R17】言葉だけの質問（「さいたま観光大使 誰」「舞台けものフレンズ リョコウバト役」）
    // 言葉と「誰」の間に空白があるときだけ（「次のセンターは誰？」のようなふつうの質問には使わない）
    [new RegExp(`^(.{2,24}?)[\\s　]+(誰|だれ)[？?]?$`), (match) => peopleOfRecordClause(match[1])],
    [new RegExp(`(.{0,20}?)[\\s　]*([^\\s　]{2,12})役(は|って)?(誰|だれ)?[？?]?$`), (match) => peopleOfRole(match[2], match[1])],
    // 【R17】個人活動・CM の記録から人（「さいたま観光大使をしているメンバー」「≠MEの櫻井ももと一緒にラジオをしているメンバー」）
    [new RegExp(`(.{3,40}?)(を|の|で|に|と)?(している|してる|していた|やっている|やってる|やっていた|務めている|務めた|になった|をした|に出た|に出ている|に出てる|担当している|担当した|持っている|持ってる|出演した|出演している|出たことのある|出たことがある)(?:＝LOVEの|=LOVEの|イコラブの)?${PERSON_WORD}`), (match) => peopleOfRecordClause(match[1])],
    // 【R17】グループのリーダー（メンバーの役割の登録）
    [new RegExp(`(＝LOVEの|=LOVEの|イコラブの|グループの)?リーダー(?=が|の|は|って)`), () => {
      // 【R18】ほかのグループ（≠ME・≒JOY など）のリーダーを聞いているときは、＝LOVE のリーダーにしない
      if (/≠ME|≒JOY|ノイミー|ニアジョイ|ノットイコールミー|ニアリーイコールジョイ|AKB|HKT|SKE|NMB|NGT|乃木坂|櫻坂|日向坂/i.test(raw)) return null;
      const leaders = MEMBERS.filter((member) => (member.roles ?? []).includes("リーダー"));
      return leaders.length === 1 ? { ids: [leaders[0].id], why: "＝LOVE のリーダー" } : null;
    }],
    // メンバーカラーが○○の人
    [new RegExp(`メンバーカラーが(.{1,6}?)の${PERSON_WORD}`), (match) => {
      const hits = MEMBERS.filter((member) => member.memberColor?.name === match[1]);
      return hits.length === 1 ? { ids: [hits[0].id], why: `メンバーカラーが${match[1]}の人` } : null;
    }],
    // 一番背が高い・低い・年上・年下の人（今のメンバー）
    [new RegExp(`(メンバーで|メンバーの中で)?(一番|いちばん)(背が高い|背の高い|背が低い|背の低い|小さい|年上|年下|若い)(の)?${PERSON_WORD}`), (match) => {
      // 2つの「一番」を比べる質問（「一番年上と一番年下は何歳差？」）は、ここでは決めない
      if ((raw.match(/(一番|いちばん)(背が高い|背の高い|背が低い|背の低い|小さい|年上|年下|若い|高い|低い|大きい)/g) ?? []).length >= 2) return null;
      // 【R18】差・違いを聞く質問（「一番背が高い人と一番低い人の差」）も、ここでは1人に決めない
      if (/差|違う|ちがう|離れ/.test(raw) && /(一番|いちばん)/.test(raw.replace(match[0], ""))) return null;
      const active = MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE);
      const byHeight = active.filter((member) => Number.isFinite(member.heightCm)).sort((a, b) => b.heightCm - a.heightCm);
      const byAge = active.filter((member) => member.birthday).sort((a, b) => a.birthday.localeCompare(b.birthday));
      const pick = /高/.test(match[3]) ? byHeight[0] : /低|小/.test(match[3]) ? byHeight.at(-1) : /年上/.test(match[3]) ? byAge[0] : byAge.at(-1);
      return pick ? { ids: [pick.id], why: `今のメンバーで${match[2]}${match[3]}の人` } : null;
    }],
  ];
  for (const [pattern, resolve] of tries) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const found = resolve(match);
    if (!found?.ids?.[0]) continue;
    const name = nameOf(found.ids[0]);
    const rest = raw.slice(match.index + match[0].length);
    // 【R17】2人以上（「プロ野球ニュースでMCをしてる2人の出身地」）：1人ずつ同じことを聞いて、まとめる
    if (found.ids.length >= 2) {
      const names = found.ids.map(nameOf);
      if (/^[、,\s]*(の)?(うち|中で|なか|中から)/.test(rest)) return { narrow: true, memberIds: found.ids, refs: found.refs ?? [], restText: rest, note: `${found.why}は${names.join("・")}です。` };
      if (!rest.replace(/^(って|は|の|が|を)?(誰|だれ|いる|いますか|いた|いない)?(の|か)?[？?！!。w〜ー]*$/, "")) return { whoOnly: true, memberIds: found.ids, refs: found.refs ?? [], note: `${found.why}は${names.join("・")}です。` };
      const tail = rest.replace(/^[、,]\s*/, "").replace(/^(の|って|は|が)/, "の");
      // 2人を比べる・2人いっしょの質問（「2人の身長差」「何歳差」）は、名前を並べて1つの質問にする
      if (/差|違い|比べ|どっち|どちら|一緒|いっしょ|2人で|二人で|ふたりで|共演/.test(rest)) return { text: `${raw.slice(0, match.index)}${names.join("と")}${tail}`, note: `${found.why}は${names.join("・")}なので、2人について答えています。`, memberId: found.ids[0], refs: found.refs ?? [] };
      return { multi: true, memberIds: found.ids, texts: found.ids.map((id) => `${raw.slice(0, match.index)}${nameOf(id)}${/^(の|って|は|が|を|に|と|も|で)/.test(tail) ? "" : "の"}${tail}`), note: `${found.why}は${names.join("・")}なので、それぞれについて答えています。` };
    }
    // 名前だけで終わる質問（「Kiara Tiaraを歌ってる人は？」）は、置きかえずに、その人を答える
    if (!rest.replace(/^(って|は|の|が|を)?(誰|だれ|いる|いますか|いた)?(の|か)?[？?！!。w〜ー]*$/, "")) return { text: `${name}はどんな人？`, note: `${found.why}は${name}です。`, memberId: found.ids[0], refs: found.refs ?? [], whoOnly: true };
    return { text: `${raw.slice(0, match.index)}${name}${rest}`, note: `${found.why}は${name}なので、${name}について答えています。`, memberId: found.ids[0] };
  }
  return null;
}

// 【R17】番組・個人活動の名前から、その役の人（個人活動・レギュラー番組の記録の id でたどる。名前が1つの記録に決まるときだけ）
const titleCore = (title) => normalizeTerm(String(title ?? "").replace(/[＝=]\s*LOVE|≠ME|≒JOY/gi, " ").replace(/[「」『』（）()]/g, " ").split(/\s+/).filter(Boolean)[0] ?? "");
export function findRecordsByName(text, records, titleOf) {
  const asked = normalizeTerm(text);
  if (asked.length < 3) return [];
  return records.filter((record) => {
    const full = normalizeTerm(titleOf(record));
    const core = titleCore(titleOf(record));
    return (core.length >= 4 && asked.includes(core)) || (asked.length >= 4 && full.includes(asked));
  });
}
function peopleOfProgram(nameText, role) {
  const raw = String(nameText ?? "").replace(/^.*[、。]/, "");
  const activities = findRecordsByName(raw, [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES_FOR_QA], (activity) => activity.title);
  const regulars = findRecordsByName(raw, TV_VARIETY_REGULARS, (entry) => entry.program).filter((entry) => (entry.memberIds ?? []).length);
  // 役の言葉が記録に合うもの（「MC」なら MC の記録）。合うものが無ければ、名前の当たった記録
  const roleWord = /MC|司会/.test(role) ? /MC|司会/ : /プレゼンター/.test(role) ? /プレゼンター/ : /パーソナリティ/.test(role) ? /パーソナリティ|ラジオ/ : null;
  const fit = (text) => !roleWord || roleWord.test(text);
  const fromActivities = activities.filter((activity) => fit(`${activity.title} ${activity.description ?? ""}`));
  const fromRegulars = regulars.filter((entry) => fit(`${entry.kind ?? ""} ${entry.program}`));
  const ids = new Set();
  const pick = fromRegulars.length ? fromRegulars : [];
  pick.forEach((entry) => entry.memberIds.forEach((id) => ids.add(id)));
  if (!ids.size) (fromActivities.length ? fromActivities : []).forEach((activity) => [activity.memberId, ...(activity.relatedMemberIds ?? [])].filter((id) => MEMBER_BY_ID.has(id)).forEach((id) => ids.add(id)));
  const title = pick[0]?.program ?? fromActivities[0]?.title;
  // 2つ以上の別の番組に当たったら決めない
  const titles = new Set([...pick.map((entry) => titleCore(entry.program)), ...(!pick.length ? fromActivities.map((activity) => titleCore(activity.title)) : [])]);
  if (!ids.size || titles.size !== 1) return null;
  return { ids: [...ids], refs: fromActivities.map((activity) => ({ type: "activity", id: activity.id })), why: `「${title}」で${role}を務める人（個人活動・レギュラー番組の記録）` };
}
// 【R18】キャラクターの名前から、その声を担当した人（声優の出演の役名・CM の説明の「（CV：名前）」）
function peopleOfCharacterVoice(roleText) {
  const key = normalizeTerm(roleText);
  if (key.length < 2) return null;
  const byCast = VOICE_APPEARANCES.flatMap((work) => (work.casts ?? []).filter((cast) => cast.role && normalizeTerm(cast.role).includes(key)).map((cast) => ({ id: cast.memberId, ref: { type: "voice", id: work.id }, where: work.title })));
  const byCm = COMMERCIALS.flatMap((cm) => {
    const match = new RegExp(`${String(roleText).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[」』]?（CV[:：]\\s*([^）]+)）`).exec(cm.description ?? "");
    const member = match ? MEMBERS.find((entry) => match[1].includes(entry.name)) : null;
    return member ? [{ id: member.id, ref: { type: "commercial", id: cm.id }, where: cm.brand }] : [];
  });
  const rows = [...byCast, ...byCm];
  const ids = [...new Set(rows.map((row) => row.id))].filter((id) => MEMBER_BY_ID.has(id));
  if (ids.length !== 1) return null;
  return { ids, refs: rows.map((row) => row.ref), why: `「${roleText}」の声を担当した人（${[...new Set(rows.map((row) => row.where))].join("・")}の記録）` };
}

// 【R18】CM の共演者の名前から、その CM に出ている人
function peopleOfCommercialCoStar(nameText) {
  // 「≠MEの鈴木瞳美」：グループ名などの前置きは外して、人の名前で探す
  const name = String(nameText ?? "").replace(/^.*の/, "") || String(nameText ?? "");
  const key = normalizeTerm(name);
  if (key.length < 2) return null;
  const hits = COMMERCIALS.filter((cm) => cm.coStars && normalizeTerm(cm.coStars).includes(key));
  const ids = [...new Set(hits.flatMap((cm) => cm.memberIds ?? []))].filter((id) => MEMBER_BY_ID.has(id));
  if (!ids.length) return null;
  return { ids, refs: hits.map((cm) => ({ type: "commercial", id: cm.id })), why: `${name}と共演した CM（${[...new Set(hits.map((cm) => cm.brand))].join("・")}）に出ている人（CM・企業コラボの記録の共演者）` };
}
// 【R18】CM の説明に「（名前）が（役）役」と書かれた人。CM は、質問の言葉（「の」で区切った2文字以上の言葉）が全部、企業名・題・説明に入っているもの
function peopleOfCommercialRole(brandText, role) {
  const words = normalizeTerm(brandText).split(/の/).filter((word) => word.length >= 2);
  if (!words.length) return null;
  const hits = COMMERCIALS.filter((cm) => { const text = normalizeTerm(`${cm.brand} ${cm.title ?? ""} ${cm.description ?? ""}`); return words.every((word) => text.includes(word)); });
  const rows = hits.flatMap((cm) => (cm.memberIds ?? []).filter((id) => new RegExp(`${nameOf(id)}が[^、。]{0,10}${role}役`).test(cm.description ?? "")).map((id) => ({ cm, id })));
  const ids = [...new Set(rows.map((row) => row.id))];
  if (!ids.length) return null;
  return { ids, refs: [...new Set(rows.map((row) => row.cm))].map((cm) => ({ type: "commercial", id: cm.id })), why: `${rows[0].cm.brand}の CM で${role}役をした人（CM の説明）` };
}

// 【R17】個人活動・CM の記録の索引：記録の言葉（題・説明・種類）に、質問の言葉がすべて入っている記録の人。1人に決まるときだけ
const ACTIVITY_TYPE_WORDS = { radio: "ラジオ", tv: "テレビ 番組", youtube: "YouTube ユーチューブ チャンネル", showroom: "SHOWROOM ショールーム 配信", model: "モデル", stage: "舞台", voice: "声優", sports: "スポーツ", ambassador: "大使 アンバサダー 観光大使", drama: "ドラマ 出演", other: "" };
const RECORD_INDEX = [
  ...MEMBER_ACTIVITIES.map((activity) => ({ ref: { type: "activity", id: activity.id }, ids: [activity.memberId, ...(activity.relatedMemberIds ?? [])].filter((id) => MEMBER_BY_ID.has(id)), title: activity.title, text: normalizeTerm(`${activity.title} ${activity.description ?? ""} ${ACTIVITY_TYPE_WORDS[activity.type] ?? ""}`) })),
  ...COMMERCIALS.filter((cm) => (cm.memberIds ?? []).length).map((cm) => ({ ref: { type: "commercial", id: cm.id }, ids: cm.memberIds.filter((id) => MEMBER_BY_ID.has(id)), title: `${cm.brand}の CM`, text: normalizeTerm(`${cm.brand} ${cm.title ?? ""} ${cm.description ?? ""} CM コマーシャル ${cm.kind ?? ""}`) })),
];
const CLAUSE_STOP = /一緒に|いっしょに|メンバー|している|してる|していた|やっている|やってる|務めている|務めた|担当|出演|今の|現在|今も|ずっと|一緒/g;
function peopleOfRecordClause(clauseText) {
  const clauseRaw = String(clauseText ?? "").normalize("NFKC");
  // かぎかっこの名前（「イコラブのあんまい」）は、記録の題とそのまま比べる
  const quoted = /[「『]([^」』]{2,40})[」』]/.exec(clauseRaw)?.[1];
  if (quoted) {
    const titled = RECORD_INDEX.filter((record) => record.ids.length && normalizeTerm(record.title).includes(normalizeTerm(quoted)));
    const titledIds = [...new Set(titled.flatMap((record) => record.ids))];
    if (titled.length && titledIds.length <= 4) return { ids: titledIds, refs: titled.map((record) => record.ref), why: `「${titled[0].title}」の記録の人（個人活動・CM の記録）` };
  }
  const clause = clauseRaw.replace(/^.*[、。]/, "").replace(CLAUSE_STOP, " ").replace(/([一-龯々ァ-ヶーA-Za-z0-9])[でのをにとがへやも](?=[一-龯々ァ-ヶーA-Za-z0-9])/g, "$1 "); // 前の1文字は残して助詞だけを空白に（後読みを使わない・古い iPhone 対応）
  // 手がかりの言葉（漢字2文字以上・カタカナや英数字2文字以上のかたまり）。グループの名前は手がかりにしない
  // ひらがなは、漢字・カタカナにつながるときだけ（「さいたま観光大使」）。終わりの助詞は外す
  const tokens = [...new Set((clause.match(/[ぁ-ん]*[一-龯々ァ-ヶーA-Za-z0-9＝≠≒&・]+[ぁ-ん一-龯々ァ-ヶーA-Za-z0-9＝≠≒&・]*/g) ?? []).map((token) => token.replace(/^(≠ME|≒JOY|＝LOVE|=LOVE)の?/, "").replace(/[をのでにとがはもへや]+$/, "").replace(/^[をのでにとがはもへや]+/, "")).filter((token) => token.length >= 2 && !/^(≠ME|≒JOY|＝LOVE|=?LOVE|イコラブ|NOT|ME|JOY)$/i.test(token)))];
  // ありふれた言葉（プロデュース・センター・モデル・MC など）だけでは、人を決めない
  const GENERIC = /^(プロデュース|プロデューサー|センター|モデル|MC|司会|ラジオ|テレビ|番組|配信|YouTube|CM|声優|舞台|出演|イベント|担当|大使|アンバサダー|レギュラー|メンバー|コラボ|企画|活動|仕事|個人|次|最新|今)$/i;
  if (!tokens.length || tokens.every((token) => GENERIC.test(token))) return null;
  const hits = RECORD_INDEX.filter((record) => record.ids.length && tokens.every((token) => record.text.includes(normalizeTerm(token))));
  const ids = [...new Set(hits.flatMap((record) => record.ids))];
  if (!hits.length || ids.length !== 1) return null;
  return { ids, refs: hits.map((record) => record.ref), why: `「${hits[0].title}」の記録の人（個人活動・CM の記録）` };
}

// 役名（舞台・声優・アニメの主題歌の作品の役）から人。役名がそのまま登録にあり、1人に決まるときだけ（作品の名前があれば、その作品で）
function peopleOfRole(roleText, workText = "") {
  const role = normalizeTerm(String(roleText ?? "").replace(/^.*[でのが]/, ""));
  if (role.length < 2) return null;
  const work = normalizeTerm(String(workText ?? "").replace(/[『』「」]/g, ""));
  const pools = [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES, ...(GROUP_INFO.animeSongs ?? []).map((entry) => ({ title: entry.animeTitle, casts: entry.voiceCast ?? [] }))];
  const hits = pools.flatMap((production) => (production.casts ?? []).filter((cast) => cast.role && normalizeTerm(cast.role) === role).map((cast) => ({ production, cast })))
    .filter(({ production }) => !work || work.length < 3 || normalizeTerm(production.title).includes(work.replace(/^(舞台|ミュージカル|アニメ|ゲーム)/, "")) || work.includes(normalizeTerm(production.title).slice(0, 4)));
  const ids = [...new Set(hits.map(({ cast }) => cast.memberId))].filter((id) => MEMBER_BY_ID.has(id));
  if (ids.length !== 1) return null;
  return { ids, refs: hits.map(({ production }) => (production.id ? { type: STAGE_PRODUCTIONS.includes(production) ? "stage" : "voice", id: production.id } : null)).filter(Boolean), why: `「${hits[0].production.title}」で${hits[0].cast.role}を演じた人（舞台・声優の出演記録）` };
}
// 舞台・声優の作品の名前から出演者（作品の名前が1つに決まるときだけ）
function peopleOfProduction(nameText) {
  const quoted = /[「『]([^」』]{2,40})[」』]/.exec(String(nameText ?? ""))?.[1];
  const raw = quoted ?? String(nameText ?? "").replace(/^.*[、。]/, "").replace(/^(舞台|ミュージカル|朗読劇|TVアニメ|テレビアニメ|アニメ|劇場アニメ|ゲーム|映画)/, "").replace(/[「」『』]/g, "");
  if (raw.length < 3) return null;
  const works = [...STAGE_PRODUCTIONS, ...VOICE_APPEARANCES].filter((work) => normalizeTerm(work.title).includes(normalizeTerm(raw)) || normalizeTerm(raw).includes(normalizeTerm(work.title).replace(/^(ミュージカル|舞台)/, "")));
  const exact = works.filter((work) => normalizeTerm(work.title).replace(/^(ミュージカル|舞台|音楽朗読劇|朗読劇)/, "") === normalizeTerm(raw));
  const pick = exact.length ? exact : works;
  const castKey = (work) => (work.casts ?? []).map((cast) => cast.memberId).sort().join(",");
  if (!pick.length || new Set(pick.map(castKey)).size !== 1) return null;
  const ids = (pick[0].casts ?? []).map((cast) => cast.memberId).filter((id) => MEMBER_BY_ID.has(id));
  return ids.length ? { ids, refs: pick.map((work) => ({ type: STAGE_PRODUCTIONS.includes(work) ? "stage" : "voice", id: work.id })), why: `「${pick[0].title}」に出演した人（舞台・声優の出演記録）` } : null;
}
function peopleOfVoiceWork(nameText) {
  // 【R18】『』「」で囲んだ作品名は、その中だけ（題名の中の「。」で切らない：『走り続けてよかったって。』）
  const quoted = /[『「]([^』」]+)[』」]/.exec(String(nameText ?? ""));
  const raw = quoted ? quoted[1] : String(nameText ?? "").replace(/^.*[、。]/, "");
  let works = findRecordsByName(raw, VOICE_APPEARANCES, (work) => work.title);
  // 名前がそのまま同じ作品を先に。いくつかに当たっても、出演者が同じなら同じ人たち（アニメとゲームなど）
  const exact = works.filter((work) => normalizeTerm(work.title) === normalizeTerm(raw));
  if (exact.length === 1) works = exact;
  const castKey = (work) => (work.casts ?? []).map((cast) => cast.memberId).sort().join(",");
  if (!works.length || new Set(works.map(castKey)).size !== 1) return null;
  const ids = (works[0].casts ?? []).map((cast) => cast.memberId).filter((id) => MEMBER_BY_ID.has(id));
  return ids.length ? { ids, refs: works.map((work) => ({ type: "voice", id: work.id })), why: `「${works[0].title}」で声優をしている人（声優の出演記録）` } : null;
}
function peopleOfCommercial(nameText, tvOnly) {
  const BRAND_SHORT = [[/ミスド/, "ミスタードーナツ"], [/マック(?!ス)|マクド(?!ナルド)/, "マクドナルド"], [/ファミマ/, "ファミリーマート"], [/セブン(?!-)/, "セブン-イレブン"], [/ケンタ(?!ッキー)/, "ケンタッキー"]];
  let text = String(nameText ?? "").replace(/^.*[、。]/, "").replace(/^(じゃあ|じゃ|では|あと|ちなみに|それなら)\s*/, "").replace(/^(ほかに|他に|ほか|他|個人で)/, "");
  BRAND_SHORT.forEach(([pattern, full]) => (text = text.replace(pattern, full)));
  const raw = normalizeTerm(text.replace(/の(福袋|新商品|キャンペーン).*$/, ""));
  if (raw.length < 2) return null;
  // 【R18】「ソフトバンクのGalaxy Z」：「の」で区切った言葉が全部、企業名・題に入っている CM も
  const words = raw.split(/の/).filter((word) => word.length >= 2);
  const hits = COMMERCIALS.filter((cm) => (!tvOnly || /テレビCM/.test(cm.kind ?? "")) && (normalizeTerm(cm.brand).includes(raw) || raw.includes(normalizeTerm(cm.brand)) || (words.length >= 2 && words.every((word) => normalizeTerm(`${cm.brand} ${cm.title ?? ""}`).includes(word)))));
  // 個人の出演の記録がある人（グループ名義の CM は、出演者を1人ずつは数えない。そのことを書く）
  const ids = [...new Set(hits.filter((cm) => (cm.memberIds ?? []).length).flatMap((cm) => cm.memberIds))].filter((id) => MEMBER_BY_ID.has(id));
  if (!ids.length) return null;
  const groupNote = hits.some((cm) => cm.isGroup && !(cm.memberIds ?? []).length) ? "（このほか＝LOVE 名義の CM もあります）" : "";
  const brand = String(hits[0].brand).replace(/「.*$/, "").trim();
  return { ids, refs: hits.map((cm) => ({ type: "commercial", id: cm.id })), why: `${brand}の${tvOnly ? "テレビ" : ""}CMに個人で出ている人（CM・企業コラボの記録）${groupNote}` };
}
