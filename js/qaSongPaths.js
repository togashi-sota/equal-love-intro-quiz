// 質問AI：曲を指す言い方を、その曲の名前に置きかえる（2026-12-03新設・R18）。DOM に触れない。
// 人をたどる2段の質問（js/qaPeoplePaths.js）の、曲の版。
//   「9thシングルの表題曲をテレビで初めて歌った番組は？」→「「ウィークエンドシトロン」をテレビで初めて歌った番組は？」
//   「Mステに初めて出たときに歌った曲は、何枚目のシングルの表題曲？」→「「ウィークエンドシトロン」は、何枚目のシングルの表題曲？」
//   「最年少メンバーがセンターの表題曲って、テレビで何回披露された？」→（センターの表題曲が1曲のときだけ）その曲
// 決まり：1曲に決まるときだけ置きかえる（2曲以上・0曲なら置きかえない＝ほかの答え方に任せる）。置きかえたことを答えに書く。
import { SONGS, CATEGORY } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { COMMERCIALS } from "./data/commercials.js";
import { normalizeTerm } from "./qaText.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { matchLiveShows, selectShowPerformances } from "./qaLiveShows.js";

const SINGLE_TITLE = (number, kind = "single") => {
  const work = CD_BONUS_WORKS.find((entry) => entry.workId === `${kind}-${String(number).padStart(2, "0")}`);
  return work ? SONGS.find((song) => song.workId === work.workId && song.category === CATEGORY.TITLE_TRACK) ?? null : null;
};
const PROGRAMS = [
  [/Mステ|ミュージックステーション|MUSIC STATION/i, /ミュージックステーション|MUSIC STATION/i],
  [/CDTV/i, /CDTV/i],
  [/FNS/i, /FNS/i],
  [/紅白/, /紅白/],
  [/ベストアーティスト/, /ベストアーティスト/],
  [/THE MUSIC DAY|ミュージックデイ/i, /THE MUSIC DAY/i],
  [/うたコン/, /うたコン/],
];
const active = () => MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE && member.birthday).sort((a, b) => a.birthday.localeCompare(b.birthday));

// 戻り値：null／{ text（置きかえた質問）, note }
export function resolveSongPhrase(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const rules = [
    // N枚目のシングル（アルバム）の表題曲
    [/(\d{1,2})(?:st|nd|rd|th|枚目)(?:の)?(シングル)の表題曲/i, (m) => {
      const song = SINGLE_TITLE(Number(m[1]));
      return song ? { song, why: `${m[1]}枚目のシングルの表題曲は「${song.title}」` } : null;
    }],
    // （番組）に初めて出た（とき）に歌った曲
    [/(Mステ|ミュージックステーション|MUSIC STATION|CDTV|FNS歌謡祭|FNS|紅白|ベストアーティスト|THE MUSIC DAY|うたコン)(に|へ)(初めて|はじめて|初)(出た|出演した)(とき|時)?(に)?歌った曲/i, (m) => {
      const program = PROGRAMS.find(([ask]) => ask.test(m[1]))?.[1];
      if (!program) return null;
      const first = TV_APPEARANCES.filter((record) => program.test(record.program)).sort((a, b) => a.date.localeCompare(b.date))[0];
      const songs = (first?.songs ?? []).filter((entry) => entry.songId);
      if (songs.length !== 1) return null;
      const song = SONGS.find((entry) => entry.id === songs[0].songId);
      return song ? { song, why: `「${first.program}」に初めて出た${first.date.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}に歌った曲は「${song.title}」` } : null;
    }],
    // 【R18】アニメの主題歌（「アニメ『クラスの大嫌いな女子と結婚することになった。』のオープニング曲」）：＝LOVE の紹介のアニメの主題歌の登録
    [/(?:TVアニメ|アニメ)?[『「]?([^『』「」]{3,60}?)[』」]?の(OP|ED|オープニング|エンディング|主題歌)(テーマ)?(の曲|曲|ソング)?/i, (m) => {
      const key = normalizeTerm(m[1]);
      const kind = /OP|オープニング/i.test(m[2]) ? "OP" : /ED|エンディング/i.test(m[2]) ? "ED" : null;
      const hits = (GROUP_INFO.animeSongs ?? []).filter((entry) => normalizeTerm(entry.animeTitle).length >= 3 && (key.includes(normalizeTerm(entry.animeTitle)) || normalizeTerm(entry.animeTitle).includes(key)) && (!kind || entry.themeType === kind));
      const song = hits.length === 1 ? SONGS.find((item) => item.title === hits[0].title) : null;
      return song ? { song, why: `アニメ『${hits[0].animeTitle}』の${hits[0].themeType === "OP" ? "オープニング" : hits[0].themeType === "ED" ? "エンディング" : ""}主題歌は「${song.title}」` } : null;
    }],
    // 【R18】ライブで初披露された曲（「6周年コンサートの1日目で初披露された曲」）：曲順の記録の注記に「初披露」とある曲（1曲のときだけ）
    [/(.{2,40}?)で(初披露|初めて披露)された(新)?曲/, (m) => {
      const { shows, terms } = matchLiveShows(m[1]);
      if (shows.length !== 1) return null;
      const perfs = selectShowPerformances(shows[0], m[1], { venueTerms: terms }).perfs;
      const songs = [...new Set(perfs.flatMap((perf) => perf.items.filter((item) => /初披露/.test(item.note ?? "") && item.songId).map((item) => item.songId)))].map((id) => SONGS.find((song) => song.id === id)).filter(Boolean);
      return songs.length === 1 ? { song: songs[0], why: `「${shows[0].title}」${perfs.length === 1 && perfs[0].dayLabel ? `（${perfs[0].dayLabel}）` : ""}で初披露された曲は「${songs[0].title}」` } : null;
    }],
    // 【R18】音楽番組でコラボした曲（「FNS歌謡祭で中島健人とコラボした曲」）：音楽番組の記録の曲の注記に、その人の名前と「コラボ」がある曲（1曲のときだけ）
    [/(.{2,30}?)で([^\s、。でと]{2,12}?)(さん)?と(コラボ|共演|一緒に歌)(した|して(い)?た)曲/, (m) => {
      const program = normalizeTerm(m[1].replace(/^.*[、,]/, ""));
      const songs = TV_APPEARANCES.filter((record) => normalizeTerm(record.program).includes(program) || program.includes(normalizeTerm(record.program).slice(0, 4))).flatMap((record) => (record.songs ?? []).filter((entry) => entry.songId && String(entry.note ?? "").includes(m[2])).map((entry) => entry.songId));
      const unique = [...new Set(songs)].map((id) => SONGS.find((song) => song.id === id)).filter(Boolean);
      return unique.length === 1 ? { song: unique[0], why: `${m[1]}で${m[2]}とコラボした曲は「${unique[0].title}」` } : null;
    }],
    // 【R18】CM で流れた・使われた・替え歌にした曲（「ホットペッパービューティーのWebCMでBGMになった曲」）：CM の説明に『』で書かれた曲（1曲のときだけ）
    [/(.{2,40}?)の(テレビ|Web|WEB)?CM(で|に)(BGM(に|と)?(なった|して|として使われた|として流れた)|流れ(た|てた|ている|てる|ていた)|使われ(た|てた|ている|てる|ていた)|替え歌(に)?(した|された|になった)|起用された)曲/i, (m) => {
      // 「全員出演の」「個人の」のような出演の言い方は、CM を探す言葉にしない（全員出演は、グループ全員の CM に絞る）
      const allMembers = /全員(出演|で出た|が出た)?/.test(m[1]);
      const words = normalizeTerm(m[1].replace(/^.*[、,][ ]*/, "").replace(/[「」『』]/g, "").replace(/全員(出演|で出た|が出た)?|個人(で出た)?|グループ/g, "")).split(/の/).filter((word) => word.length >= 2);
      if (!words.length) return null;
      const hits = COMMERCIALS.filter((cm) => { const text = normalizeTerm(`${cm.brand} ${cm.title ?? ""}`); return words.every((word) => text.includes(word)) && (!allMembers || cm.groupParticipation === "all" || /全員/.test(cm.description ?? "")); });
      const songs = [...new Set(hits.flatMap((cm) => [...String(cm.description ?? "").matchAll(/『([^』]+)』/g)].map((q) => SONGS.find((song) => song.title === q[1])).filter(Boolean)))];
      if (songs.length !== 1) return null;
      const cm = hits.find((entry) => String(entry.description ?? "").includes(`『${songs[0].title}』`));
      return { song: songs[0], why: `${cm.brand}の${cm.kind ?? "CM"}（${cm.title}）で使われた曲は「${songs[0].title}」` };
    }],
    // 最年少・最年長のメンバーがセンターの表題曲（1曲のときだけ）
    [/(最年少|最年長|一番年下|一番年上)(の)?(メンバー)?(が|の)(単独)?センターの表題曲/, (m) => {
      const list = active();
      const member = /最年少|年下/.test(m[1]) ? list.at(-1) : list[0];
      const songs = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK && (song.center ?? []).includes(member.name));
      return songs.length === 1 ? { song: songs[0], why: `${m[1]}の${member.name}がセンターの表題曲は「${songs[0].title}」` } : null;
    }],
  ];
  for (const [pattern, resolve] of rules) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const found = resolve(match);
    if (!found) continue;
    // 前に「（メンバー）がセンターの」が付いていて、その曲のセンターにその人がいるなら、その言葉は外す（同じことを言っているだけ）
    let head = raw.slice(0, match.index);
    const centerPrefix = /([^\s、。]{2,8}?)(さん|ちゃん)?が(単独)?センターの$/.exec(head);
    if (centerPrefix && (found.song.center ?? []).some((name) => name.includes(centerPrefix[1]) || centerPrefix[1].includes(name))) head = head.slice(0, centerPrefix.index);
    // 「〜曲の、センターの出身地は？」：「の、」の読点は外す（続きの言い方を読みやすくする）
    const tail = raw.slice(match.index + match[0].length).replace(/^(の|は)[、,]\s*/, "$1");
    const text = `${head}「${found.song.title}」${tail}`;
    // 曲そのものを聞いている（「〜で流れてた曲は？」）：その曲を答えにする
    const songOnly = !head.trim() && /^(は|って)?(何|なに|なん|どれ)?(ですか|だっけ|でしたっけ|だった)?[？?]?$/.test(tail.trim());
    return { text, note: `${found.why}なので、その曲について答えています。`, songId: found.song.id, songOnly, answerText: `${found.why}です。` };
  }
  return null;
}
