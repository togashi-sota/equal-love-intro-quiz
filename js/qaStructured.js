// 質問AI：条件を組み合わせた質問（2026-12-02新設・R14 本人の依頼）。DOM に触れない。
// 「一番背が高いのは？」「野口衣織と佐々木舞香どっちが年上？」「1月生まれは誰？」「愛知県出身のメンバー」「2024年に発売したCD」
// 「劇薬中毒と呪って呪ってどっちが先？」「呪って呪っての次のシングル」「センター曲が一番多いのは？」「アルバムは何枚？」に、
// 既存のデータ（js/data/members.js・songs.js・cdBonus.js）だけで答える。データを書き写さない（表示のたびに数える）。
//
// 【しくみ】質問を「誰（メンバー・曲）」「何を（身長・年齢・発売日…）」「どう答えるか（一番・どっち・一覧・何件）」に分けて、
//   その組み合わせに当たるときだけ答える。当たらなければ null を返して、今までの答え方（js/qaEngine.js）に任せる。
// 戻り値：{ status, intent, text, details, evidence, links } または null
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { SONGS, CATEGORY } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { computeAge } from "./memberAge.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";
import { makeResultSet, workItems, memberItems, songItems } from "./qaResultSet.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const SINGLES = CD_BONUS_WORKS.filter((work) => work.kind === "single").sort((a, b) => a.number - b.number);
const ALBUMS = CD_BONUS_WORKS.filter((work) => work.kind === "album").sort((a, b) => a.number - b.number);
const ACTIVE = () => MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE);

const PROFILE_EVIDENCE = { label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] };
const SONG_EVIDENCE = { label: "楽曲データ（作品・発売日・センター）", checkedAt: null, urls: [] };
const CD_EVIDENCE = { label: "CD・特典映像図鑑（＝LOVE 公式サイトの各 TYPE のページ）", checkedAt: null, urls: [] };

function formatDate(dateText) {
  const [year, month, day] = String(dateText ?? "").split("-").map(Number);
  return day ? `${year}年${month}月${day}日` : month ? `${year}年${month}月` : `${year}年`;
}
const monthDay = (dateText) => `${Number(dateText.slice(5, 7))}月${Number(dateText.slice(8, 10))}日`;
const memberLink = (member) => ({ label: `${member.name}の個人ページ`, target: { kind: member.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId: member.id } });
const workLink = (work) => ({ label: `${workLabel(work)}「${work.title}」の作品ページ`, target: { kind: "work", workId: work.workId } });
const answer = (intent, text, fields = {}) => ({ status: "answer", intent, text, details: [], evidence: [], links: [], ...fields });
const notFound = (intent, text, fields = {}) => ({ status: "notFound", intent, text, details: [], evidence: [], links: [], ...fields });

// 作品の呼び方は、CD・特典映像図鑑と同じ（「16thシングル」「1stアルバム」）
const workLabel = (work) => (work?.kind === "digital" ? "配信限定シングル" : cdBonusWorkLabel(work));

// ---- 言葉 ----
const RANK = /一番|いちばん|最も|もっとも|1番/;
const COMPARE = /どっち|どちら|どれが|比べ|より/;
const TALL = /背が高|身長が高|大きい|でかい|高身長|(どっち|どちら)が高い|高いのは/;
const SHORT = /背が低|身長が低|小さい|ちっちゃい|低身長|小柄|(どっち|どちら)が低い|低いのは/;
const OLDER = /年上|年齢が上|お姉さん|年長|年が上/;
const YOUNGER = /年下|年齢が下|若い|わかい|年少|年が下/;
const EARLIER = /先|早い|古い|前に出/;
const LATER = /後|あと|遅い|新し[いくめ]|最近/;
// 【R22】発売の前後ではないことを聞いている言葉（売れ方・MV・どちらか片方・歌っている人）
const OTHER_SONG_ASPECT = /ヒット|売れ|人気|再生|MV|PV|ミュージックビデオ|どっちか|どちらか|いずれか|片方|両方|参加|歌って|歌う|メンバー|センター|テレビ|ライブ|公演/i;
const RELEASE_WORDS = /発売|出た|でた|リリース|出し|出てる|出して|発表された/;
const CD_WORDS = /CD|ＣＤ|シングル|アルバム|作品/i;
const COUNT_WORDS = /何枚|なんまい|何作|いくつ|何個|何曲|何本|何件|何回|数/;

// 都道府県（「東京出身」でも「東京都」に当てる）
function prefectureIn(raw) {
  const match = /(北海道|東京|大阪|京都|[^\s、。？?のはがを]{2,3}?)(都|府|県)?(出身|生まれ)/.exec(raw);
  if (!match) return null;
  const name = match[1];
  const hits = [...new Set(MEMBERS.map((member) => member.birthplace).filter(Boolean))].filter((place) => place.startsWith(name));
  return hits.length ? { word: name, places: hits } : { word: name, places: [] };
}

// ---- メンバー：一番・どっち・一覧・条件 ----

// 【R18】今のメンバーの N 番目（背の高さ・年齢）。同じ値の人は同じ順位として数える
function nthMemberRank(n, word, today) {
  const byHeight = /高|低/.test(word) && !/年/.test(word);
  const descending = byHeight ? /高/.test(word) : /年上|年長|年齢が上/.test(word);
  const list = ACTIVE().filter((member) => (byHeight ? Number.isFinite(member.heightCm) : Boolean(member.birthday)));
  const value = (member) => (byHeight ? member.heightCm : member.birthday);
  // 年上＝生年月日が早い順
  list.sort((a, b) => (byHeight ? (descending ? b.heightCm - a.heightCm : a.heightCm - b.heightCm) : (descending ? String(a.birthday).localeCompare(String(b.birthday)) : String(b.birthday).localeCompare(String(a.birthday)))));
  const pick = list[n - 1];
  if (!pick) return null;
  const ties = list.filter((member) => value(member) === value(pick));
  const label = byHeight ? (descending ? "背が高い" : "背が低い") : descending ? "年上" : "若い";
  const show = (member) => (byHeight ? `${member.heightCm}cm` : `${member.birthday.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}生まれ`);
  return answer(byHeight ? "heightRank" : "ageRank", `今のメンバーで${n}番目に${label}${label === "年上" ? "な" : ""}のは${ties.map((member) => member.name).join("・")}（${show(pick)}）です。`, {
    details: [`${byHeight ? "身長" : "年齢"}の順（${label}順）：${list.map((member, index) => `${index + 1}. ${member.name} ${show(member)}`).join("・")}`],
    answerMemberIds: ties.map((member) => member.id),
    evidence: [PROFILE_EVIDENCE],
    links: ties.map(memberLink),
  });
}

function heightRank(raw) {
  const tall = TALL.test(raw);
  const list = ACTIVE().filter((member) => Number.isFinite(member.heightCm)).sort((a, b) => b.heightCm - a.heightCm);
  if (!list.length) return null;
  const pick = tall ? list[0] : list.at(-1);
  const ties = list.filter((member) => member.heightCm === pick.heightCm);
  return answer("heightRank", `今のメンバーで一番背が${tall ? "高い" : "低い"}のは${ties.map((member) => member.name).join("・")}（${pick.heightCm}cm）です。`, {
    details: [`身長の順（高い順）：${list.map((member) => `${member.name} ${member.heightCm}cm`).join("・")}`],
    evidence: [PROFILE_EVIDENCE],
    links: ties.map(memberLink),
  });
}

function ageCompareOrRank(raw, members, today) {
  const younger = YOUNGER.test(raw);
  const list = members.filter((member) => computeAge(member.birthday, today) !== null).sort((a, b) => a.birthday.localeCompare(b.birthday));
  if (list.length < 2) return null;
  const pick = younger ? list.at(-1) : list[0];
  return answer("ageCompare", `${members.map((member) => member.name).join("と")}では、${pick.name}のほうが${younger ? "年下" : "年上"}です。`, {
    details: list.map((member) => `${member.name}：${formatDate(member.birthday)}生まれ（${computeAge(member.birthday, today)}歳）`),
    evidence: [PROFILE_EVIDENCE],
    links: members.map(memberLink),
  });
}

function heightCompare(raw, members) {
  const list = members.filter((member) => Number.isFinite(member.heightCm));
  if (list.length < members.length) return notFound("heightCompare", "身長が登録されていないメンバーがいるため、比べられません。", { links: members.map(memberLink) });
  const tall = !SHORT.test(raw);
  const sorted = list.slice().sort((a, b) => b.heightCm - a.heightCm);
  if (sorted[0].heightCm === sorted.at(-1).heightCm) return answer("heightCompare", `${members.map((member) => member.name).join("と")}は、どちらも${sorted[0].heightCm}cmです。`, { evidence: [PROFILE_EVIDENCE] });
  const pick = tall ? sorted[0] : sorted.at(-1);
  return answer("heightCompare", `${pick.name}のほうが背が${tall ? "高い" : "低い"}です（${list.map((member) => `${member.name} ${member.heightCm}cm`).join("・")}）。`, { evidence: [PROFILE_EVIDENCE], links: members.map(memberLink) });
}

function centerCounts() {
  const counts = new Map();
  SONGS.forEach((song) => (song.center ?? []).filter((name) => name !== "全員").forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function centerRank() {
  const ranking = centerCounts();
  if (!ranking.length) return null;
  const top = ranking.filter(([, count]) => count === ranking[0][1]);
  return answer("centerRank", `センターの曲（Wセンターなども含む）が一番多いのは、${top.map(([name]) => name).join("・")}（${ranking[0][1]}曲）です（登録上）。`, {
    details: [`多い順：${ranking.slice(0, 6).map(([name, count]) => `${name} ${count}曲`).join("・")}`, "「全員」がセンターの曲は数えていません。"],
    evidence: [SONG_EVIDENCE],
    links: [{ label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } }],
  });
}

function centerCompare(members) {
  const counts = new Map(centerCounts());
  const rows = members.map((member) => ({ member, count: counts.get(member.name) ?? 0 }));
  const sorted = rows.slice().sort((a, b) => b.count - a.count);
  const text = sorted[0].count === sorted.at(-1).count
    ? `${members.map((member) => member.name).join("と")}のセンターの曲は、どちらも${sorted[0].count}曲です（登録上）。`
    : `センターの曲は、${sorted[0].member.name}のほうが多いです（登録上）。`;
  return answer("centerCompare", text, { details: rows.map(({ member, count }) => `${member.name}：${count}曲（Wセンターなどを含む）`), evidence: [SONG_EVIDENCE], links: members.map(memberLink) });
}

// 【R18】今のメンバーを並べる（年齢・身長）
function orderedMembers(order, today, activeOnly) {
  const byHeight = Boolean(order[5] || order[7]);
  const list = (activeOnly ? ACTIVE() : MEMBERS).filter((member) => (byHeight ? Number.isFinite(member.heightCm) : /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "")));
  if (order[1]) list.sort((a, b) => a.birthday.localeCompare(b.birthday));
  else if (order[3]) list.sort((a, b) => b.birthday.localeCompare(a.birthday));
  else if (order[5]) list.sort((a, b) => b.heightCm - a.heightCm);
  else list.sort((a, b) => a.heightCm - b.heightCm);
  const label = order[1] ? "年上の順" : order[3] ? "年下の順" : order[5] ? "背の高い順" : "背の低い順";
  const show = (member) => (byHeight ? `${member.heightCm}cm` : `${member.birthday.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}生まれ・${computeAge(member.birthday, today)}歳`);
  return answer("memberOrder", `${activeOnly ? "今の" : ""}メンバーを${label}に並べると、${list.map((member) => member.name).join("→")}です。`, {
    details: list.map((member, index) => `${index + 1}. ${member.name}（${show(member)}）`),
    resultSet: makeResultSet("member", `${activeOnly ? "今の" : ""}メンバー（${label}）`, memberItems(list), "given"),
    evidence: [PROFILE_EVIDENCE],
  });
}

// 【R18】両端の差（身長・年齢）
function extremesGap(raw, today) {
  const list = ACTIVE();
  if (/背|身長|cm|センチ|高い|低い/.test(raw)) {
    const withHeight = list.filter((member) => Number.isFinite(member.heightCm)).sort((a, b) => b.heightCm - a.heightCm);
    if (withHeight.length < 2) return null;
    const top = withHeight[0];
    const bottom = withHeight.at(-1);
    const gap = Math.round((top.heightCm - bottom.heightCm) * 10) / 10;
    return answer("heightGap", `今のメンバーで一番背が高いのは${top.name}（${top.heightCm}cm）、一番低いのは${bottom.name}（${bottom.heightCm}cm）で、差は${gap}cmです。`, { answerMemberIds: [top.id, bottom.id], evidence: [PROFILE_EVIDENCE] });
  }
  if (/年上|年下|年長|年少|若い|歳|生まれ|誕生日/.test(raw)) {
    const withBirthday = list.filter((member) => /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "")).sort((a, b) => a.birthday.localeCompare(b.birthday));
    if (withBirthday.length < 2) return null;
    const oldest = withBirthday[0];
    const youngest = withBirthday.at(-1);
    const ageGapYears = computeAge(oldest.birthday, today) - computeAge(youngest.birthday, today);
    // 「生まれた日は何日離れてる？」：生年月日の日数の差
    if (/何日/.test(raw)) {
      const days = Math.round((Date.parse(`${youngest.birthday}T00:00:00Z`) - Date.parse(`${oldest.birthday}T00:00:00Z`)) / 86400000);
      return answer("ageGap", `今のメンバーで一番年上の${oldest.name}（${oldest.birthday.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}生まれ）と、一番年下の${youngest.name}（${youngest.birthday.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}生まれ）の生まれた日は、${days.toLocaleString("ja-JP")}日離れています。`, { answerMemberIds: [oldest.id, youngest.id], evidence: [PROFILE_EVIDENCE] });
    }
    return answer("ageGap", `今のメンバーで一番年上は${oldest.name}（${computeAge(oldest.birthday, today)}歳）、一番年下は${youngest.name}（${computeAge(youngest.birthday, today)}歳）で、今の年齢の差は${ageGapYears}歳です（生年月日：${oldest.birthday}・${youngest.birthday}）。`, { answerMemberIds: [oldest.id, youngest.id], evidence: [PROFILE_EVIDENCE] });
  }
  return null;
}

// 【R18】月を2つ以上（「1月か2月に生まれた人」）
function birthMonthsMembers(months, today, activeOnly) {
  const list = (activeOnly ? ACTIVE() : MEMBERS).filter((member) => /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "") && months.includes(Number(member.birthday.slice(5, 7)))).sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)));
  const label = months.map((month) => `${month}月`).join("か");
  if (!list.length) return notFound("birthMonth", `${label}生まれの${activeOnly ? "今の" : ""}メンバーは、登録されているメンバーの中にはいません。`, {});
  return answer("birthMonth", `${label}生まれの${activeOnly ? "今の" : ""}メンバーは${list.map((member) => member.name).join("・")}です。`, {
    answerMemberIds: list.map((member) => member.id),
    resultSet: makeResultSet("member", `${label}生まれのメンバー`, memberItems(list), "given"),
    details: list.map((member) => `${member.name}：${monthDay(member.birthday)}`),
    evidence: [PROFILE_EVIDENCE],
    links: list.map(memberLink),
  });
}

function birthMonthMembers(month, today) {
  const list = MEMBERS.filter((member) => /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "") && Number(member.birthday.slice(5, 7)) === month);
  if (!list.length) {
    return notFound("birthMonth", `${month}月生まれのメンバーは、登録されているメンバーの中にはいません。`, { details: ["生年月日が公式プロフィールに登録されているメンバーだけで数えています。"], evidence: [PROFILE_EVIDENCE] });
  }
  return answer("birthMonth", `${month}月生まれのメンバーは${list.map((member) => member.name).join("・")}です。`, {
    resultSet: makeResultSet("member", `${month}月生まれのメンバー`, memberItems(list), "given"),
    details: list.map((member) => `${member.name}：${monthDay(member.birthday)}（${computeAge(member.birthday, today)}歳）${member.status === MEMBER_STATUS.GRADUATED ? "・元メンバー" : ""}`),
    evidence: [PROFILE_EVIDENCE],
    links: list.map(memberLink),
  });
}

function birthdayList(today) {
  const list = ACTIVE().filter((member) => /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? "")).sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)));
  return answer("birthdayList", `今のメンバー${list.length}人の誕生日です（1月から順に）。`, {
    details: list.map((member) => `${monthDay(member.birthday)}：${member.name}（${computeAge(member.birthday, today)}歳）`),
    evidence: [PROFILE_EVIDENCE],
    links: [{ label: "カレンダーで誕生日を見る", target: { kind: "calendar", category: "birthday" } }],
  });
}

function birthplaceMembers(prefecture) {
  const list = MEMBERS.filter((member) => prefecture.places.includes(member.birthplace));
  if (!list.length) return notFound("birthplaceMembers", `${prefecture.word}出身のメンバーは、登録されている中にはいません。`, { details: ["出身地が公式プロフィールに登録されているメンバーだけで調べています。"], evidence: [PROFILE_EVIDENCE] });
  return answer("birthplaceMembers", `${list[0].birthplace}出身のメンバーは${list.map((member) => member.name).join("・")}です。`, { evidence: [PROFILE_EVIDENCE], links: list.map(memberLink) });
}

// ---- 曲・作品 ----

function worksInYear(year, raw) {
  const albumOnly = /アルバム/.test(raw) && !/シングル/.test(raw);
  const singleOnly = /シングル/.test(raw) && !/アルバム/.test(raw);
  // 【R18】「配信限定も含めて」：配信だけで出た作品（楽曲のデータの workId が digital-）も入れる（CD のデータには無いため）
  const withDigital = /配信(限定)?(シングル)?(も|を)?(含め|入れ)/.test(raw) && !albumOnly;
  const digitalWorks = withDigital ? [...new Map(SONGS.filter((song) => String(song.workId ?? "").startsWith("digital-") && String(song.releaseDate ?? "").startsWith(String(year))).map((song) => [song.workId, { workId: song.workId, title: song.title, releaseDate: song.releaseDate, kind: "digital", number: null }])).values()] : [];
  const list = [...CD_BONUS_WORKS.filter((work) => work.releaseDate.startsWith(String(year)) && (!albumOnly || work.kind === "album") && (!singleOnly || work.kind === "single")), ...digitalWorks]
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const what = `${albumOnly ? "アルバム" : singleOnly ? "シングル" : "CD（シングル・アルバム）"}${withDigital ? "と配信限定シングル" : ""}`;
  // 【R16】「今年発売された曲は全部で何曲？」：作品ではなく曲を数える（Overture などの特別な曲は数えない）
  if (/曲/.test(raw) && !/シングル|アルバム|CD|作品|表題曲/.test(raw)) {
    const songs = SONGS.filter((song) => String(song.releaseDate).startsWith(String(year)) && song.category !== "特別収録曲").sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
    if (!songs.length) return notFound("songsInYear", `${year}年に発売された曲は、アプリに登録されていません。`, { reason: "noData" });
    return answer("songsInYear", `${year}年に発売された曲は、登録上${songs.length}曲です：${songs.map((song) => `「${song.title}」`).join("・")}。`, { details: songs.map((song) => `${formatDate(song.releaseDate)}：「${song.title}」（${song.single}）`), resultSet: makeResultSet("song", `${year}年に発売された曲`, songItems(songs), "asc"), evidence: [SONG_EVIDENCE] });
  }
  // 「何枚出した？」：枚数でも書く
  const askedSheets = /何枚/.test(raw);
  if (!list.length) return notFound("worksInYear", `${year}年に発売された${what}は、アプリに登録されていません。`, { evidence: [CD_EVIDENCE], links: [{ label: "CD・特典映像図鑑を見る", target: { kind: "cdBonus" } }] });
  // 【R14】「2026年に発売されたシングルのセンターは？」：表題曲のセンターも書く
  const withCenter = /センター|真ん中/.test(raw);
  const centerOf = (work) => {
    const title = SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK);
    return title?.center?.length ? `（表題曲のセンター：${title.center.join("・")}）` : "";
  };
  return answer("worksInYear", `${year}年に発売された${what}は、登録上${list.length}作${askedSheets ? `（${list.length}枚）` : ""}です${withCenter ? "。表題曲のセンターも書きます" : ""}。`, {
    resultSet: makeResultSet("work", `${year}年に発売された${what}`, workItems(list, workLabel), "asc"),
    details: list.map((work) => `${formatDate(work.releaseDate)}：${workLabel(work)}「${work.title}」${withCenter ? centerOf(work) : ""}`),
    evidence: [CD_EVIDENCE],
    links: list.slice(0, 3).map(workLink),
  });
}

// 【R15】配信限定シングル（CD ではない）：曲のデータの「配信限定シングル」
function digitalSinglesInYear(year) {
  const list = SONGS.filter((song) => /配信/.test(song.single ?? "") && String(song.releaseDate).startsWith(String(year))).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  if (!list.length) return notFound("digitalSingles", `${year}年に出た配信限定シングルは、アプリに登録されていません。`, { evidence: [SONG_EVIDENCE] });
  return answer("digitalSingles", `${year}年に出た配信限定シングルは、登録上${list.length}曲です。`, { details: list.map((song) => `${formatDate(song.releaseDate)}：「${song.title}」`), evidence: [SONG_EVIDENCE] });
}

function workCount(raw) {
  const album = /アルバム/.test(raw);
  const list = album ? ALBUMS : SINGLES;
  const last = list.at(-1);
  if (!last) return null;
  return answer("workCount", `アプリに登録されている${album ? "アルバム" : "シングル"}は${list.length}作です${album ? `（${list.map((work) => `「${work.title}」`).join("・")}）` : `（最新は${last.number}枚目「${last.title}」）`}。`, {
    details: ["まだ発売されていない作品は入っていません。新しい発表は公式サイトを確かめてください。"],
    evidence: [CD_EVIDENCE],
    links: [workLink(last)],
  });
}

function singleOfSong(song) {
  return SINGLES.find((work) => work.workId === song.workId) ?? null;
}

function neighborSingle(song, raw) {
  const work = singleOfSong(song);
  if (!work) return notFound("neighborSingle", `「${song.title}」はシングルの曲ではないため、前後のシングルは答えられません。`, { evidence: [SONG_EVIDENCE] });
  const previous = /前の|ひとつ前|一つ前|1つ前/.test(raw);
  const target = SINGLES.find((entry) => entry.number === work.number + (previous ? -1 : 1));
  if (!target) {
    return notFound("neighborSingle", previous ? `「${work.title}」は1枚目のシングルなので、前のシングルはありません。` : `「${work.title}」（${work.number}枚目）の次のシングルは、アプリにまだ登録されていません。`, {
      details: previous ? [] : ["新しい発表は、最新情報（公式 NEWS）や公式サイトを確かめてください。"],
      evidence: [CD_EVIDENCE],
      links: [workLink(work)],
    });
  }
  return answer("neighborSingle", `「${work.title}」（${work.number}枚目）の${previous ? "前" : "次"}のシングルは、${target.number}枚目「${target.title}」（${formatDate(target.releaseDate)}発売）です。`, { evidence: [CD_EVIDENCE], links: [workLink(target)] });
}

function songCompare(songs, raw) {
  const later = LATER.test(raw) && !EARLIER.test(raw);
  const sorted = songs.slice().sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  if (sorted[0].releaseDate === sorted.at(-1).releaseDate) {
    return answer("songCompare", `${songs.map((song) => `「${song.title}」`).join("と")}は、同じ日（${formatDate(sorted[0].releaseDate)}）に出た曲です。`, { evidence: [SONG_EVIDENCE] });
  }
  const pick = later ? sorted.at(-1) : sorted[0];
  return answer("songCompare", `「${pick.title}」のほうが${later ? "後" : "先"}に出ました。`, {
    answerSongId: pick.id,
    details: sorted.map((song) => `「${song.title}」：${formatDate(song.releaseDate)}（${song.single}）`),
    evidence: [SONG_EVIDENCE],
  });
}

// ---- 2人以上・2曲以上を並べる（「野口衣織と佐々木舞香の誕生日」「呪って呪ってと劇薬中毒のセンター」） ----

const MEMBER_ATTRIBUTES = [
  { key: "birthday", pattern: /誕生日|生年月日|いつ生まれ|たんじょうび/, label: "誕生日", value: (member) => (member.birthday ? formatDate(member.birthday) : null) },
  { key: "age", pattern: /何歳|年齢|いくつ/, label: "年齢", value: (member, today) => (computeAge(member.birthday, today) !== null ? `${computeAge(member.birthday, today)}歳` : null) },
  { key: "height", pattern: /身長|背|しんちょう/, label: "身長", value: (member) => (Number.isFinite(member.heightCm) ? `${member.heightCm}cm` : null) },
  { key: "birthplace", pattern: /出身|どこ生まれ/, label: "出身", value: (member) => member.birthplace ?? null },
  { key: "color", pattern: /メンバーカラー|カラー|何色|色は/, label: "メンバーカラー", value: (member) => member.memberColor?.name ?? null },
  { key: "bloodType", pattern: /血液型|けつえきがた/, label: "血液型", value: (member) => member.bloodType ?? null },
  { key: "zodiac", pattern: /星座/, label: "星座", value: (member) => zodiacOf(member) },
  { key: "joinDate", pattern: /加入|入った|入ったの/, label: "加入", value: (member) => (member.joinDate ? formatDate(member.joinDate) : null) },
];

// 【R14】星座は、公式プロフィールに登録された値（members.js の zodiacSign）だけを使う（計算で決めない）
const zodiacOf = (member) => member.zodiacSign ?? null;

// 【R14】2人の年の差（生年月日の差。「3歳4か月」）
function ageGap(members, today) {
  const [a, b] = members.slice(0, 2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.birthday ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(b.birthday ?? "")) return notFound("ageGap", "生年月日が登録されていないメンバーがいるため、年の差は計算できません。", { links: members.map(memberLink) });
  const [older, younger] = a.birthday <= b.birthday ? [a, b] : [b, a];
  const [oy, om, od] = older.birthday.split("-").map(Number);
  const [yy, ym, yd] = younger.birthday.split("-").map(Number);
  let months = (yy - oy) * 12 + (ym - om) - (yd < od ? 1 : 0);
  const years = Math.floor(months / 12);
  months -= years * 12;
  const ageNow = (member) => computeAge(member.birthday, today);
  const nowGap = Number.isInteger(ageNow(older)) && Number.isInteger(ageNow(younger)) ? ageNow(older) - ageNow(younger) : null;
  return answer("ageGap", `${older.name}のほうが${years}歳${months ? `${months}か月` : ""}年上です（学年ではなく、生年月日の差）。${nowGap !== null ? `今の年齢は${older.name}${ageNow(older)}歳・${younger.name}${ageNow(younger)}歳で、${nowGap}歳差です。` : ""}`, {
    details: [older, younger].map((member) => `${member.name}：${formatDate(member.birthday)}生まれ（今${computeAge(member.birthday, today)}歳）`),
    evidence: [PROFILE_EVIDENCE],
    links: members.map(memberLink),
  });
}

function memberAttributeTable(members, attribute, today) {
  const rows = members.map((member) => ({ member, value: attribute.value(member, today) }));
  const known = rows.filter((row) => row.value);
  if (!known.length) return notFound("memberAttributes", `${members.map((member) => member.name).join("・")}の${attribute.label}は、アプリに登録されていません。`, { evidence: [PROFILE_EVIDENCE], links: members.map(memberLink) });
  const same = known.length === rows.length && new Set(known.map((row) => row.value)).size === 1;
  const lead = same && attribute.key === "joinDate"
    ? `${members.map((member) => member.name).join("と")}は、同じ日（${known[0].value}）に加入しました。`
    : same
      ? `${members.map((member) => member.name).join("と")}の${attribute.label}は、どちらも${known[0].value}です。`
      // 【v445 qa】3人までで値が短いときは、答えの文に値も書く（「出身地を教えて」に文で答える）
      : rows.length <= 3 && known.length === rows.length && known.every((row) => String(row.value).length <= 16)
        ? `${rows.map((row, index) => `${row.member.name}${index === 0 ? `の${attribute.label}` : ""}は${row.value}`).join("、")}です。`
        : `${members.map((member) => member.name).join("と")}の${attribute.label}です。`;
  // 【R16】身長の差（「身長差」「何センチ違う」）：2人とも登録があれば、差も書く
  const heights = attribute.key === "height" && known.length === 2 ? known.map((row) => row.member.heightCm).filter(Number.isFinite) : [];
  const gap = heights.length === 2 ? Math.round(Math.abs(heights[0] - heights[1]) * 10) / 10 : null;
  return answer("memberAttributes", gap !== null && !same ? `${lead.replace(/です。$/, "")}で、差は${gap}cmです。` : lead, {
    details: rows.map((row) => `${row.member.name}：${row.value ?? "登録なし"}`),
    evidence: [PROFILE_EVIDENCE],
    links: members.map(memberLink),
  });
}

function centersOfSongs(songs) {
  // 【v445 qa】センターの登録が無いユニット・ソロ曲は、歌唱メンバーを書く
  const valueOf = (song) => (song.center?.length ? song.center.join("・") : song.members?.length ? `センターの登録なし（歌唱：${song.members.join("・")}）` : "登録なし");
  // 答えの文は今まで通り（人の名前を文に並べると、次の「2人のどっちか」などの指す先が変わる）。値は詳しくに並べる
  const lead = `${songs.map((song) => `「${song.title}」`).join("と")}のセンターです。`;
  return answer("centersOfSongs", lead, {
    details: songs.map((song) => `「${song.title}」：${valueOf(song)}`),
    evidence: [SONG_EVIDENCE],
  });
}

function singlesOfSongs(songs) {
  return answer("singlesOfSongs", `${songs.map((song) => `「${song.title}」`).join("と")}の作品です。`, {
    details: songs.map((song) => {
      const work = SINGLES.find((entry) => entry.workId === song.workId);
      return work ? `「${song.title}」：${workLabel(work)}「${work.title}」（${work.number}枚目・${formatDate(work.releaseDate)}発売）` : `「${song.title}」：シングルではありません（${song.single}）`;
    }),
    evidence: [SONG_EVIDENCE, CD_EVIDENCE],
  });
}

// 1人の星座（「野口衣織の星座は？」）
function zodiacAnswer(member) {
  const sign = zodiacOf(member);
  if (!sign) return notFound("zodiac", `${member.name}の星座は、アプリに登録されていません。`, { links: [memberLink(member)] });
  return answer("zodiac", `${member.name}の星座は${sign}です。`, { evidence: [PROFILE_EVIDENCE], links: [memberLink(member)] });
}

// ---- 入口 ----
// parsed：js/qaEngine.js の parseQuestion の結果
export function answerStructuredQuestion(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const members = parsed.memberIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
  const songs = parsed.songIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean);

  // 曲が2つ：センターを並べる・どっちが先？
  if (songs.length >= 2 && /センター/.test(raw)) {
    // 【v445 qa】「（舞香の）ダブルセンター2曲の、もう1人のセンターは誰？」：名前が出た人を除いた、もう1人のセンター（どの曲でも同じ人なら答える）
    if (/もう1人|もう一人|もうひとり|相方|もう片方/.test(raw) && members.length) {
      const named = new Set(members.map((member) => member.name));
      const others = songs.slice(0, 3).map((song) => (song.center ?? []).filter((name) => name !== "全員" && !named.has(name)));
      const same = others.every((list) => list.length === 1 && list[0] === others[0][0]);
      const target = same ? MEMBERS.find((member) => member.name === others[0][0]) : null;
      if (target) {
        return answer("centersOfSongs", `${songs.slice(0, 3).map((song) => `「${song.title}」`).join("と")}で${[...named].join("・")}と一緒にセンターなのは、${target.name}です。`, {
          answerMemberId: target.id,
          answerMemberIds: [target.id],
          details: songs.slice(0, 3).map((song) => `「${song.title}」：${(song.center ?? []).join("・") || "登録なし"}`),
          evidence: [SONG_EVIDENCE],
          links: [memberLink(target)],
        });
      }
    }
    return centersOfSongs(songs.slice(0, 3));
  }
  if (songs.length >= 2 && /何枚目|何番目|何作目|何thシングル|なんまいめ/.test(raw) && !COMPARE.test(raw)) return singlesOfSongs(songs.slice(0, 4));
  // 【R22】発売の前後を聞いているときだけ（「よりヒットしたのは」「どっちかを歌ってる人」「MV が先」を発売の前後で答えない）
  if (songs.length >= 2 && (EARLIER.test(raw) || LATER.test(raw) || /早|発売|リリース|配信|出た|出て|いつ/.test(raw)) && !OTHER_SONG_ASPECT.test(raw)) return songCompare(songs.slice(0, 2), raw);
  // 曲＋次の／前のシングル
  if (songs.length === 1 && /(次|つぎ|前|まえ)の?(シングル|作品|曲)/.test(raw)) return neighborSingle(songs[0], raw);

  if (members.length === 1 && !songs.length && /星座|何座|なに座/.test(raw)) return zodiacAnswer(members[0]);
  // メンバー2人：どっち
  if (members.length >= 2 && COMPARE.test(raw) && !/年の差|歳差|何歳違|年齢差/.test(raw)) {
    if (/センター/.test(raw)) return centerCompare(members.slice(0, 2));
    if (TALL.test(raw) || SHORT.test(raw) || /身長/.test(raw)) return heightCompare(raw, members.slice(0, 2));
    if (OLDER.test(raw) || YOUNGER.test(raw) || /年齢|歳/.test(raw)) return ageCompareOrRank(raw, members.slice(0, 2), today);
  }
  // メンバー2人以上：同じ項目を並べる（「野口衣織と佐々木舞香の誕生日」「どっちが先に加入した？」）
  if (members.length >= 2 && !songs.length) {
    if (/年の差|歳差|何歳違|いくつ違|年齢差|年齢の差|何歳離れ|いくつ離れ/.test(raw)) return ageGap(members, today);
    if (/センター/.test(raw)) return centerCompare(members.slice(0, 2));
    const attribute = MEMBER_ATTRIBUTES.find((entry) => entry.pattern.test(raw));
    if (attribute) return memberAttributeTable(members.slice(0, 4), attribute, today);
  }

  if (!members.length && !songs.length) {
    // 【R18】「現役メンバーを年上の順に並べて」「身長の高い順」：今のメンバーを並べた一覧（次の「その中で」「そのうち」に使う）
    const order = /(年上|年齢の高い|年長|誕生日の早い|生まれた順)(の)?順|(年下|若い|年齢の低い)(の)?順|(背の高い|身長の高い|背が高い)(の)?順|(背の低い|身長の低い|背が低い)(の)?順/.exec(raw);
    if (order && /並べ|順に|順番|順で|リスト|一覧/.test(raw)) return orderedMembers(order, today, !/卒業|元メンバー|全員/.test(raw) || /現役|今の/.test(raw));
    // 【R18】「一番背が高い人と一番低い人の差」「一番年上と一番年下は何歳差」：今のメンバーの両端の差
    if (/差|違う|ちがう|離れ/.test(raw) && (raw.match(/一番|いちばん|最/g) ?? []).length >= 2) {
      const extremes = extremesGap(raw, today);
      if (extremes) return extremes;
    }
    // 【R18】「1月か2月に生まれた人」：月を2つ以上（か・と・または）
    const months = [...raw.matchAll(/(\d{1,2})月/g)].map((m) => Number(m[1])).filter((m) => m >= 1 && m <= 12);
    if (months.length >= 2 && /(\d{1,2})月(か|と|または|や|、)\s*(\d{1,2})月/.test(raw) && /生まれ|誕生日/.test(raw)) return birthMonthsMembers([...new Set(months)], today, /現役|今の/.test(raw));
    // 【R18】「2番目に背が高い」「3番目に若い」：今のメンバーの順位
    const nth = /(\d{1,2})番目に(背が高|身長が高|高い|背が低|身長が低|低い|年上|年長|年齢が上|年下|若い|年少|年齢が下)/.exec(raw);
    if (nth) return nthMemberRank(Number(nth[1]), nth[2], today);
    // 【R16】「一番高い人と低い人って何センチ違う？」は差を答える（qaEngine の日付と数の計算）
    if (RANK.test(raw) && (TALL.test(raw) || SHORT.test(raw)) && !(TALL.test(raw) && SHORT.test(raw) && /違|差/.test(raw))) return heightRank(raw);
    if ((RANK.test(raw) || /最多|多い順/.test(raw)) && /センター/.test(raw)) return centerRank();
    if (/身長順|背の順/.test(raw)) return heightRank("背が高");
    const month = /(\d{1,2})月(生まれ|に生まれ|が誕生日|誕生日)/.exec(raw);
    if (month && Number(month[1]) >= 1 && Number(month[1]) <= 12) return birthMonthMembers(Number(month[1]), today);
    if (/誕生日/.test(raw) && /一覧|全員|みんな|まとめて|リスト|順番/.test(raw)) return birthdayList(today);
    if (/出身|生まれ/.test(raw) && /メンバー|誰|だれ|人/.test(raw)) {
      const prefecture = prefectureIn(raw);
      if (prefecture) return birthplaceMembers(prefecture);
    }
    // 作品：年＋CD（「2024年に発売したCD」「2023年に出たシングル」）・何枚
    // 【R16】「今年」「去年」も年として読む（カレンダーの発売の予定の一覧にしない）
    const thisYear = Number(today.slice(0, 4));
    const year = parsed.year ?? (/今年|ことし/.test(raw) ? thisYear : /去年|昨年/.test(raw) ? thisYear - 1 : /一昨年|おととし/.test(raw) ? thisYear - 2 : null);
    // 【R18】「配信限定は入れないで」「配信限定も含めて」は、配信限定だけを聞いていない
    if (year && /配信/.test(raw) && /シングル|曲|リリース/.test(raw) && !/配信(限定)?(シングル)?(の曲)?(は|を|も)?(入れないで|入れずに|除いて|除く|以外|抜きで|含めないで|含めて|含めると|入れて|入れると)/.test(raw)) return digitalSinglesInYear(year);
    if (year && (CD_WORDS.test(raw) || (RELEASE_WORDS.test(raw) && /曲|作品/.test(raw))) && !/特典|映像|DVD|Blu-ray|予定|今後|これから/i.test(raw)) return worksInYear(year, raw);
    if (/アルバム|シングル/.test(raw) && COUNT_WORDS.test(raw) && !parsed.workNumber && !parsed.year && !/センター|特典|TYPE|タイプ|曲目/i.test(raw)) return workCount(raw);
  }
  return null;
}
