// 質問AI：曲の発売の順番（2026-12-03新設・R18 本人の依頼「全曲で、内緒バナシって何枚目のシングルの後に出たか分かるように」）。DOM に触れない。
//
// 【答えること】
//   - 「内緒バナシって何枚目のシングルの後に出た？」：その曲が最初に出た日の前後の CD シングル（同じ日ならそのシングル）
//   - 「内緒バナシは発売順で何番目？」：全部の曲を最初に出た日の順に並べたときの位置（同じ日の曲は同じ順番として数える）
//   - 「内緒バナシの次に出た曲は？」「前に出た曲は？」：最初に出た日がすぐ後・前の曲（同じ日の曲は全部）
// 【決まり】
//   - 曲の発売日は songs.js の releaseDate（その曲が最初に入った CD・配信の日）。CD シングルの番号と発売日は cdBonus.js。
//   - 特別収録曲・Overture は「曲の順番」に数えない（収録の形が違うため）。答えに数え方を書く。
import { SONGS, CATEGORY } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";

const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : "";
};
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const SONG_EVIDENCE = { label: "楽曲のデータ（最初に出た日）・CD のデータ（シングルの番号と発売日）", checkedAt: null, urls: [] };
const SINGLES = CD_BONUS_WORKS.filter((work) => work.kind === "single" && work.releaseDate).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
const ALBUMS = CD_BONUS_WORKS.filter((work) => work.kind === "album" && work.releaseDate).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
// 曲の順番に数える曲（特別収録曲・Overture を除く）
const ORDERED = SONGS.filter((song) => song.releaseDate && song.category !== CATEGORY.SPECIAL && !/^Overture$/i.test(song.title)).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate) || a.title.localeCompare(b.title));
const label = (work) => `${cdBonusWorkLabel(work)}「${work.title}」`;

// その日付の前後の CD シングル
export function singlesAround(date) {
  const same = SINGLES.filter((work) => work.releaseDate === date);
  const before = SINGLES.filter((work) => work.releaseDate < date).at(-1) ?? null;
  const after = SINGLES.find((work) => work.releaseDate > date) ?? null;
  return { same, before, after };
}

const POSITION_ASK = /何枚目と何枚目|(何枚目|どの|どれ)(の)?(シングル|CD)(の|より)?(後|あと|前|まえ|次|つぎ)|シングル(で言うと|の順番で|の間|と.{0,12}の間)|何枚目と何枚目の間|どのシングルとどのシングルの間|(シングル|CD)の(後|あと|前)に出た/;
const ORDER_ASK = /発売順(で|だと)?(何番目|なんばんめ)|(何番目|なんばんめ)に(出た|発売|リリース)/;
const NEIGHBOR_ASK = /(の)?(次|つぎ|すぐ後|すぐあと|直後)に(出た|発売された|リリースされた)(曲)|(の)?(前|まえ|すぐ前|直前)に(出た|発売された|リリースされた)(曲)/;

// 【R18】「次に出たシングルは？」「ひとつ前に出たシングルは？」：その曲（作品）が出た日の前後の CD シングル
const SINGLE_NEIGHBOR = /(次|つぎ|あと|後)に出た(シングル|CD)|次の(シングル|CD)(は|って|何|$)|(ひとつ|一つ|1つ)?前に出た(シングル|CD)|(ひとつ|一つ|1つ)前の(シングル|CD)|前の(シングル|CD)(は|って|何)/;
function answerSingleNeighbor(raw, date, label) {
  const next = /(次|つぎ|あと|後)に出た|次の/.test(raw);
  const { before, after, same } = singlesAround(date);
  // 同じ日のシングル（その曲が入っているシングル）は数えない
  const target = next ? after : before;
  if (!target) return make("notFound", "releaseNeighbor", { reason: "noData", text: `${label}より${next ? "後" : "前"}に出たシングルは、登録されていません。`, evidence: [SONG_EVIDENCE] });
  // その曲が入っているシングルなら番号を、別のシングルなら「と同じ日」を書く（そのシングル自身のことなら書かない）
  const sameOthers = same.filter((work) => !label.includes(`「${work.title}」`) || !/シングル/.test(label));
  const sameNote = sameOthers.length && !(same.length === 1 && label.includes(`${same[0].number}`) && label.includes(`「${same[0].title}」`)) ? `（${sameOthers.map((work) => `${work.number}枚目のシングル`).join("・")}${sameOthers.some((work) => label.includes(work.title)) ? "" : "と同じ日"}）` : "";
  return make("answer", "releaseNeighbor", { text: `${label}${sameNote}の${next ? "次" : "ひとつ前"}に出たシングルは、${cdBonusWorkLabel(target)}「${target.title}」（${target.number}枚目・${fmt(target.releaseDate)}）です。`, subjectWorkId: target.workId, evidence: [SONG_EVIDENCE] });
}

export function answerReleaseQuestion(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  // 作品（アルバム・シングル）が主語：「1stアルバム「全部、内緒。」は、何枚目と何枚目のシングルの間に出た？」
  // 【R18】2曲の間に出たシングル（「Be Selfishとナツマトペの間に出たCDシングル」）：2曲の最初に出た日の間（両端の日は入れない）
  if (parsed.songIds.length === 2 && /間|あいだ/.test(raw) && /シングル|CD/.test(raw)) {
    const [a, b] = parsed.songIds.map((id) => SONGS.find((entry) => entry.id === id)).filter((song) => song?.releaseDate).sort((x, y) => x.releaseDate.localeCompare(y.releaseDate));
    if (a && b) {
      const between = SINGLES.filter((entry) => entry.releaseDate > a.releaseDate && entry.releaseDate < b.releaseDate);
      const head = `「${a.title}」（${fmt(a.releaseDate)}）と「${b.title}」（${fmt(b.releaseDate)}）の間に出た CD シングル`;
      if (!between.length) return make("answer", "releaseBetween", { text: `${head}は、ありません（0作）。`, answerCount: 0, evidence: [SONG_EVIDENCE] });
      return make("answer", "releaseBetween", { text: `${head}は、${between.map((entry) => `${label(entry)}（${entry.number}枚目・${fmt(entry.releaseDate)}）`).join("・")}です。`, answerWorkIds: between.map((entry) => entry.workId), subjectWorkId: between.length === 1 ? between[0].workId : null, details: ["曲の日付は、その曲が最初に出た日です。両方の曲が出た日のシングルは入れていません。"], evidence: [SONG_EVIDENCE] });
    }
  }
  // 【R18】「16枚目のシングルの次に出たシングル」：番号で書いたシングルも
  const numberedSingle = !parsed.songIds.length && !parsed.workIds.length && parsed.workNumber && /シングル/.test(raw) && !/アルバム/.test(raw) ? CD_BONUS_WORKS.find((entry) => entry.workId === `single-${String(parsed.workNumber).padStart(2, "0")}`) : null;
  if (numberedSingle?.releaseDate && SINGLE_NEIGHBOR.test(raw)) return answerSingleNeighbor(raw, numberedSingle.releaseDate, `${cdBonusWorkLabel(numberedSingle)}「${numberedSingle.title}」`);
  const work = !parsed.songIds.length ? (parsed.workIds.length === 1 ? CD_BONUS_WORKS.find((entry) => entry.workId === parsed.workIds[0]) : parsed.workNumber && /アルバム/.test(raw) ? CD_BONUS_WORKS.find((entry) => entry.workId === `album-${String(parsed.workNumber).padStart(2, "0")}`) : null) : null;
  if (work?.releaseDate && (POSITION_ASK.test(raw) || /何枚目と何枚目の(シングルの)?間/.test(raw))) {
    const { before, after } = singlesAround(work.releaseDate);
    return make("answer", "releasePosition", { text: `${cdBonusWorkLabel(work)}「${work.title}」（${fmt(work.releaseDate)}）は、${before ? `${label(before)}（${before.number}枚目・${fmt(before.releaseDate)}）の後` : "最初のシングルより前"}${after ? `、${label(after)}（${after.number}枚目・${fmt(after.releaseDate)}）の前` : ""}に出ました。`, subjectWorkId: work.workId, evidence: [SONG_EVIDENCE] });
  }
  if (work?.releaseDate && SINGLE_NEIGHBOR.test(raw) && work.kind !== "single") return answerSingleNeighbor(raw, work.releaseDate, `${cdBonusWorkLabel(work)}「${work.title}」`);
  if (parsed.songIds.length !== 1) return null;
  const song = SONGS.find((entry) => entry.id === parsed.songIds[0]);
  if (!song?.releaseDate) return null;
  if (SINGLE_NEIGHBOR.test(raw)) return answerSingleNeighbor(raw, song.releaseDate, `「${song.title}」`);
  if (POSITION_ASK.test(raw)) {
    const { same, before, after } = singlesAround(song.releaseDate);
    const sameTitle = same.find((work) => work.workId === song.workId) ?? same[0] ?? null;
    const head = `「${song.title}」（${song.single ?? ""}・${fmt(song.releaseDate)}）`;
    let text;
    if (sameTitle && sameTitle.workId === song.workId) {
      text = `${head}は、${label(sameTitle)}の曲です${song.category === CATEGORY.TITLE_TRACK ? "（表題曲）" : ""}。${before ? `ひとつ前のシングルは${label(before)}（${fmt(before.releaseDate)}）です。` : "最初のシングルです。"}`;
    } else if (sameTitle) {
      text = `${head}は、${label(sameTitle)}と同じ日に出ました。`;
    } else {
      text = `${head}は、${before ? `${label(before)}（${fmt(before.releaseDate)}）の後` : "最初のシングルより前"}${after ? `、${label(after)}（${fmt(after.releaseDate)}）の前` : "（それより後のシングルは、まだ登録されていません）"}に出ました。`;
    }
    return make("answer", "releasePosition", { text, answerSongId: song.id, subjectWorkId: before?.workId ?? null, details: [`曲の日付は、その曲が最初に出た日（${song.single ?? "CD・配信"}）です。`], evidence: [SONG_EVIDENCE] });
  }
  if (ORDER_ASK.test(raw)) {
    const dates = [...new Set(ORDERED.map((entry) => entry.releaseDate))];
    const rank = dates.indexOf(song.releaseDate) + 1;
    const sameDay = ORDERED.filter((entry) => entry.releaseDate === song.releaseDate);
    if (!rank) return null;
    return make("answer", "releaseOrder", { text: `「${song.title}」（${fmt(song.releaseDate)}）は、登録されている曲を最初に出た日の順に並べると、${rank}番目の日に出た曲です${sameDay.length > 1 ? `（同じ日に出た曲が${sameDay.length}曲：${sameDay.map((entry) => `「${entry.title}」`).join("・")}）` : ""}。`, answerSongId: song.id, details: [`数え方：特別収録曲・Overture を除く${ORDERED.length}曲、発売日が${dates.length}通り。`], evidence: [SONG_EVIDENCE] });
  }
  const neighbor = NEIGHBOR_ASK.exec(raw);
  if (neighbor) {
    const next = Boolean(neighbor[2]);
    const pool = next ? ORDERED.filter((entry) => entry.releaseDate > song.releaseDate) : ORDERED.filter((entry) => entry.releaseDate < song.releaseDate);
    if (!pool.length) return make("notFound", "releaseNeighbor", { reason: "noData", text: `「${song.title}」より${next ? "後" : "前"}に出た曲は、登録されていません。`, evidence: [SONG_EVIDENCE] });
    const date = next ? pool[0].releaseDate : pool.at(-1).releaseDate;
    const hits = pool.filter((entry) => entry.releaseDate === date);
    return make("answer", "releaseNeighbor", { text: `「${song.title}」（${fmt(song.releaseDate)}）の${next ? "次" : "前"}に出た曲は、${hits.map((entry) => `「${entry.title}」`).join("・")}（${fmt(date)}・${hits[0].single ?? ""}）です。`, answerSongId: hits.length === 1 ? hits[0].id : null, details: [`同じ日（${fmt(song.releaseDate)}）に出た曲は数えていません。`], evidence: [SONG_EVIDENCE] });
  }
  return null;
}

export { ALBUMS };
