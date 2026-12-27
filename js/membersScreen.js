// メンバー一覧画面・メンバー詳細画面を担当するファイル。
// センター曲・参加ユニットはmembers.jsに持たせず、js/memberUtils.jsがsongs.jsから
// 都度算出したものをそのまま描画する（5-1章の「songs.js中心の一元管理」を踏襲）。
//
// members.js（基本プロフィール）・memberProfiles.js（紹介文・趣味・特技・愛称・ファンネーム・
// 加入前の活動・志望動機）・memberActivities.js（個人活動・レギュラー企画）の3ファイルを
// 突き合わせてメンバー詳細画面を組み立てる（2026-08-02、ファイル分割方針）。
// 各項目は、公式情報で確認できなかったものをnull/空のままにする方針（HANDOFF 2-2章参照）。
// そのため、このファイルは値がnull/空のときに「未確認」と表示するか、
// セクションごと非表示にする分岐を必ず用意している。

// 【2026-12-02追加】年齢は生年月日からその日に計算する（js/memberAge.js）
import { computeAge, formatAge, japanTodayIso } from "./memberAge.js";
import {
  getActiveMembers,
  getGraduatedMembers,
  getMemberCenterSongs,
  getMemberUnitSongs,
  getMemberSoloSongs,
  getMemberProfile,
  getMemberActivities,
} from "./memberUtils.js";
import {
  isFavoriteMember,
  isMostOshiMember,
  toggleFavoriteMember,
  setMostOshiMember,
  clearMostOshiMember,
} from "./oshiMembers.js";
import { ACTIVITY_STATUS, ACTIVITY_END_KIND } from "./data/memberActivities.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { getMemberHiatuses, participationRowsForMember, participationCell, liveCell, hiatusDurationText, songsMemberDidNotSing } from "./songParticipation.js";
import { HISTORY_EPISODES } from "./data/groupHistory.js";
import { summarizeMemberCenters, centerRowTags, centerNamesLine, centerEstimateMark, memberCenterCountingNote, CENTER_SHAPE_LABELS, CENTER_ESTIMATE_MARK, CENTER_ESTIMATE_HINT } from "./centerChart.js";
import { buildMemberStageVoiceSections } from "./memberStageVoiceSection.js";
import { createInfoReportEntry } from "./infoReportPanel.js"; // 【v451 report】「この情報が違うかも」
import { memberReportFields } from "./infoReport.js";
import { buildMemberCommercialsSection, getMemberCommercials } from "./commercialsSection.js";
import { COMMERCIALS, COMMERCIAL_KIND } from "./data/commercials.js";
// 【v452 research】雑誌の掲載（js/data/magazines.js）。CM・広告の欄のすぐ下に出す
import { buildMemberMagazinesSection } from "./magazinesSection.js";
// 【2026-11-01追加】テレビ出演（バラエティ・情報番組）の件数
import { TV_VARIETY_RECORDS } from "./data/tvVariety.js";
import { countTvVarietyByMember } from "./tvVarietyModel.js";
// 【2026-11-02追加】YouTube 出演図鑑への導線
import { YOUTUBE_DATA_STATE, getYoutubeAppearanceSnapshot } from "./youtubeAppearanceData.js";
// 【v466 pp13】YouTube の機能の同意の印（同意の前は出演図鑑のデータを読まないので、本数を出さずに案内する）
import { hasYoutubeConsent } from "./youtubeConsentState.js";
import { countYoutubeByMember } from "./youtubeAppearancesModel.js";
// 【v463 info11】歌のあるソロ公演と、歌の無い個人イベントの見分け方（ライブのページ・質問AI と同じ1か所の決まり）
import { memberSoloKindOf, memberEventDates, MEMBER_SOLO_KIND, MEMBER_SOLO_KIND_LABELS, MEMBER_EVENT_KIND_LABELS } from "./liveSetlistStats.js";

// この画面が使うDOM要素一式。initMembersScreen()で受け取って保持する。
let elements = null;

// メンバー一覧で最後に開いた（＝現在詳細を表示している）メンバーのid。
// 一覧に戻ったときに、そのメンバーのカードへアクセントを付けるために保持する。
let lastViewedMemberId = null;

// メンバーカラーが未確認のときの、控えめな代替背景。
const UNCONFIRMED_SWATCH_BACKGROUND = "linear-gradient(145deg, #e8dde3, #d8c8d2)";

// memberColor（{ name, hex } | null）から、丸バッジ・色見本に使うCSSの背景指定を組み立てる。
// name（色名テキスト）とhex（実際の描画色）は別物として持たせているため、必ずhexの方を使う。
function buildSwatchStyle(color) {
  return color?.hex ? `background: ${color.hex};` : `background: ${UNCONFIRMED_SWATCH_BACKGROUND};`;
}

// 公式・本人発信以外の情報（fan等）にだけ、小さな注記チップを添える。
// official/selfは表示過多を避けるため何も出さない（本人希望：「毎回大きく表示する必要はない」）。
const SOURCE_TYPE_LABELS = { reliable: "メディア報道", fan: "ファンの間で定着" };

function buildSourceBadge(sourceType) {
  const label = SOURCE_TYPE_LABELS[sourceType];
  if (!label) return null;
  const badge = document.createElement("span");
  badge.className = "source-badge";
  badge.textContent = label;
  return badge;
}

// 1〜20の数字を丸数字（①②③…）に変換する。出席番号は10人程度を想定しているため、
// 範囲外の場合は素の数字にフォールバックする。
function toCircledNumber(number) {
  const circled = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳";
  if (number >= 1 && number <= circled.length) {
    return circled[number - 1];
  }
  return `${number}.`;
}

// ---- 現役メンバー一覧 ----

// 推し登録のハート・最推し設定の星ボタン。HTMLはbuttonの中にbuttonを入れられないため、
// カード全体（詳細へ遷移するボタン）とは別の、隣り合うbuttonとして作る
// （2026-08-03追加、2026-08-04に星ボタンを分離してどちらも一覧から直接操作できるようにした。
// stopPropagation()で、押してもカード本体の遷移は起きないようにする）。
const HEART_ICON_PATH =
  "M12 20.5 4.6 13.2C2 10.6 2.3 6.4 5.3 4.4c2.3-1.5 5.2-1 6.7 1 1.5-2 4.4-2.5 6.7-1 3 2 3.3 6.2.7 8.8L12 20.5Z";
const STAR_ICON_PATH = "M12 2.5 14.8 8.9 21.8 9.6 16.5 14.2 18.1 21 12 17.4 5.9 21 7.5 14.2 2.2 9.6 9.2 8.9Z";

function buildHeartButton(memberId, onToggle) {
  const button = document.createElement("button");
  button.type = "button";
  const isFavorite = isFavoriteMember(memberId);
  button.className = "member-card-favorite-button";
  button.classList.toggle("is-favorite", isFavorite);
  button.setAttribute("aria-label", isFavorite ? "推しを解除する" : "推しに登録する");
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_ICON_PATH}"/></svg>`;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    playSfx(SFX_EVENTS.UI_CLICK);
    onToggle(memberId);
  });
  return button;
}

// 最推し設定の星ボタン。押すたびに「最推しにする／最推しを解除する」を切り替える
// （すでに最推しの相手をもう一度押すと解除、他のメンバーを押すと、その人が新しい
// 最推しになり以前の最推しは通常の推しとして残る——という既存ルールをそのまま維持）。
function buildStarButton(memberId, onToggleMostOshi) {
  const button = document.createElement("button");
  button.type = "button";
  const isMostOshi = isMostOshiMember(memberId);
  button.className = "member-card-star-button";
  button.classList.toggle("is-most-oshi", isMostOshi);
  button.setAttribute("aria-label", isMostOshi ? "最推しを解除する" : "最推しにする");
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_ICON_PATH}"/></svg>`;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    playSfx(SFX_EVENTS.UI_CLICK);
    onToggleMostOshi(memberId);
  });
  return button;
}

// 恒久テスト（tests/membersScreen.test.js）から、実際のカードDOM構造を検証するために公開している。
export function buildActiveMemberCard(member) {
  const card = document.createElement("div");
  card.className = "member-card";
  if (member.id === lastViewedMemberId) {
    card.classList.add("is-selected");
  }

  const tapTarget = document.createElement("button");
  tapTarget.type = "button";
  tapTarget.className = "member-card-tap-target";
  tapTarget.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onSelectMember(member.id);
  });

  const swatch = document.createElement("span");
  swatch.className = "member-card-swatch";
  swatch.style.cssText = buildSwatchStyle(member.memberColor);
  tapTarget.appendChild(swatch);

  const name = document.createElement("p");
  name.className = "member-card-name";
  name.textContent = `${toCircledNumber(member.attendanceNumber)}${member.name}`;
  tapTarget.appendChild(name);

  if (member.roles && member.roles.length > 0) {
    const roleTag = document.createElement("span");
    roleTag.className = "member-card-role-tag";
    roleTag.textContent = member.roles[0];
    tapTarget.appendChild(roleTag);
  }

  // カード本体がタップできることに気づきにくいという指摘への対応（2026-08-07追加）。
  // tapTarget（button）の中に置くことで、専用のクリック処理を増やさずに
  // 「このテキストを押しても詳細が開く」を自然に実現している。
  const viewProfileHint = document.createElement("span");
  viewProfileHint.className = "member-card-view-hint";
  viewProfileHint.innerHTML =
    'プロフィールを見る<svg class="member-card-view-hint-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  tapTarget.appendChild(viewProfileHint);

  card.appendChild(tapTarget);

  // 星（最推し）→ハート（推し）の順で並べる。凡例の並び順（★最推し・♡推し）に合わせている。
  const actionRow = document.createElement("div");
  actionRow.className = "member-card-action-row";
  actionRow.appendChild(
    buildStarButton(member.id, (memberId) => {
      if (isMostOshiMember(memberId)) {
        clearMostOshiMember();
      } else {
        setMostOshiMember(memberId);
      }
      rerenderActiveMembers();
    })
  );
  actionRow.appendChild(
    buildHeartButton(member.id, (memberId) => {
      toggleFavoriteMember(memberId);
      rerenderActiveMembers();
    })
  );
  card.appendChild(actionRow);

  return card;
}

// メンバー一覧の再描画に使う、直近に渡されたメンバー配列。推し登録の切り替え直後に
// このファイル内から再描画するために保持する（2026-08-03追加）。
let lastActiveMembersList = null;

function renderActiveMembers(members) {
  lastActiveMembersList = members;
  const activeMembers = getActiveMembers(members);
  elements.activeCount.textContent = `出席番号順・${activeMembers.length}人`;
  elements.activeGrid.innerHTML = "";
  activeMembers.forEach((member) => {
    elements.activeGrid.appendChild(buildActiveMemberCard(member));
  });
}

function rerenderActiveMembers() {
  if (lastActiveMembersList) renderActiveMembers(lastActiveMembersList);
}

// ---- 卒業メンバー（簡易紹介） ----

function buildGraduatedCard(songs, members, profiles, member) {
  const card = document.createElement("div");
  card.className = "graduated-card";
  card.dataset.memberId = member.id; // 全体検索から該当カードへ移動するための目印（2026-10-23追加）

  const swatch = document.createElement("span");
  swatch.className = "graduated-card-swatch";
  swatch.style.cssText = buildSwatchStyle(member.memberColor);
  card.appendChild(swatch);

  const info = document.createElement("div");
  info.className = "graduated-card-info";

  const name = document.createElement("p");
  name.className = "graduated-card-name";
  name.textContent = member.name;
  info.appendChild(name);

  const period = document.createElement("p");
  period.className = "graduated-card-period";
  const start = member.activePeriod?.start ?? "未確認";
  const end = member.activePeriod?.end ?? member.graduationDate ?? "未確認";
  period.textContent = `在籍：${start} 〜 ${end}`;
  info.appendChild(period);

  const centerSongs = getMemberCenterSongs(songs, members, member.id);
  if (centerSongs.length > 0) {
    const center = document.createElement("p");
    center.className = "graduated-card-center";
    // 【v449 center2】推定のセンターの曲には［推定］
    center.textContent = `センター曲：${centerSongs.map((song) => `${song.title}${centerEstimateMark(song) ? `［${CENTER_ESTIMATE_MARK}］` : ""}`).join("・")}`;
    info.appendChild(center);
  }

  const profile = getMemberProfile(profiles, member.id);
  if (profile?.preDebutActivity) {
    const preDebut = document.createElement("p");
    preDebut.className = "graduated-card-predebut";
    preDebut.textContent = profile.preDebutActivity.text;
    info.appendChild(preDebut);
  }

  // 齊藤なぎさのように卒業後も芸能活動を続けているメンバーだけ、現在の所属・リンクを追加表示する
  // （13章の方針：全出演歴の網羅はしない、簡潔な現状紹介のみ）。
  if (member.currentAffiliation) {
    const current = document.createElement("p");
    current.className = "graduated-card-current";
    current.textContent = `＝LOVE卒業後も芸能活動中（現在の所属：${member.currentAffiliation}）`;
    info.appendChild(current);

    const currentLinks = document.createElement("div");
    currentLinks.className = "graduated-card-links";
    const linkDefs = [
      { key: "profile", label: "現在の公式プロフィール" },
      { key: "x", label: "現在の公式X" },
      { key: "instagram", label: "現在の公式Instagram" },
      { key: "tiktok", label: "現在の公式TikTok" },
    ];
    linkDefs.forEach(({ key, label }) => {
      const url = member.officialLinks?.[key];
      if (!url) return;
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;
      currentLinks.appendChild(a);
    });
    info.appendChild(currentLinks);
  } else {
    // 現在の活動を追跡していないメンバー（佐竹のん乃）は、従来通り関連リンクを1件だけ表示する。
    const link = member.officialLinks?.others?.[0];
    if (link) {
      const linkElement = document.createElement("a");
      linkElement.className = "graduated-card-link";
      linkElement.href = link.url;
      linkElement.target = "_blank";
      linkElement.rel = "noopener noreferrer";
      linkElement.textContent = link.label ?? "関連リンク";
      info.appendChild(linkElement);
    }
  }

  // 【2026-11-03 R10-3】在籍していたころの、公式チャンネルの出演動画（YouTube 出演図鑑をこのメンバーで絞って開く）。
  // 今の在籍の状態（卒業）と混同しないよう、「在籍していたころ」「卒業日」を書く。動画が無ければ出さない
  const youtubeButton = buildGraduatedYoutubeButton(member);
  if (youtubeButton) info.appendChild(youtubeButton);

  card.appendChild(info);

  const tag = document.createElement("span");
  tag.className = "graduated-card-tag";
  tag.textContent = "卒業";
  card.appendChild(tag);

  return card;
}

// 【2026-11-03】YouTube 出演図鑑のデータは、公開のたびに作るファイルを起動のあとで読む（js/youtubeAppearanceData.js）。
// 読めて期限内のときだけ動画の一覧を返す（読み込み中・期限切れ・データなしは空）
function currentYoutubeVideos() {
  const snapshot = getYoutubeAppearanceSnapshot();
  return snapshot.state === YOUTUBE_DATA_STATE.READY ? snapshot.videos : [];
}

// 卒業メンバーの「在籍していたころの YouTube 出演動画」のボタン。出演の記録が無ければ null
// 卒業日より後の動画が1本でもあれば「在籍していたころ」とは書かない（記録と在籍の時期を混同させない）
export function buildGraduatedYoutubeButton(member) {
  if (!elements?.onOpenGraduatedYoutubeAppearances) return null;
  const videos = currentYoutubeVideos().filter((video) => (video.memberIds ?? []).includes(member.id));
  if (videos.length === 0) return null;
  const endDate = member.graduationDate ?? member.activePeriod?.end ?? null;
  const allWhileActive = Boolean(endDate) && videos.every((video) => typeof video.publishedAt === "string" && video.publishedAt <= endDate);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "member-youtube-link graduated-card-youtube";
  button.dataset.memberId = member.id;
  const text = document.createElement("span");
  text.textContent = allWhileActive ? `在籍していたころの YouTube 出演動画（${videos.length}本）` : `YouTube 出演動画（${videos.length}本）`;
  const note = document.createElement("small");
  note.textContent = allWhileActive
    ? `公式チャンネル「イコノイジョイ」の出演（${formatJapaneseDateForCard(endDate)}の卒業まで）`
    : "公式チャンネル「イコノイジョイ」の出演";
  text.appendChild(note);
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "→";
  button.append(text, arrow);
  button.addEventListener("click", () => elements.onOpenGraduatedYoutubeAppearances(member.id));
  return button;
}

// "2021-03-06" → "2021年3月6日"
function formatJapaneseDateForCard(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function renderGraduatedMembers(songs, members, profiles) {
  const graduatedMembers = getGraduatedMembers(members);
  elements.graduatedList.innerHTML = "";
  graduatedMembers.forEach((member) => {
    elements.graduatedList.appendChild(buildGraduatedCard(songs, members, profiles, member));
  });
}

// ---- メンバー詳細：共通パーツ ----

function buildFactRow(label, value) {
  const row = document.createElement("div");
  row.className = "fact-row";
  const k = document.createElement("span");
  k.className = "fact-row-key";
  k.textContent = label;
  row.appendChild(k);
  const v = document.createElement("span");
  v.className = "fact-row-value";
  if (value === null || value === undefined || value === "") {
    v.classList.add("is-unconfirmed");
    v.textContent = "未確認";
  } else {
    v.textContent = value;
  }
  row.appendChild(v);
  return row;
}

// メンバーカラー／ペンライトカラー専用の行。色名のテキストに加えて、小さな色見本（丸）を
// 1色ずつ添える。colorsは { name, hex } の配列を受け取る（1色でも配列にして渡す）。
function buildColorFactRow(label, colors) {
  const row = document.createElement("div");
  row.className = "fact-row";

  const k = document.createElement("span");
  k.className = "fact-row-key";
  k.textContent = label;
  row.appendChild(k);

  const v = document.createElement("span");
  v.className = "fact-row-value color-fact-value";

  if (!colors || colors.length === 0) {
    v.classList.add("is-unconfirmed");
    v.textContent = "未確認";
  } else {
    colors.forEach((color, index) => {
      if (index > 0) {
        // 色が3つ以上あるときは、2つごとに改行して見やすくする（文字サイズは縮めない方針。
        // 2026-08-03、瀧脇笙古の3色表示で行間が詰まって見づらかったことへの対応）。
        const startsNewLine = colors.length >= 3 && index % 2 === 0;
        if (startsNewLine) {
          // color-fact-valueはdisplay:flexのため、<br>では改行できない。
          // flex-basis:100%の空要素を挟むことで、flexboxの中でも強制的に折り返す。
          const lineBreak = document.createElement("span");
          lineBreak.className = "color-fact-linebreak";
          v.appendChild(lineBreak);
          // 改行後も「×」は表示し、2行目の先頭に付ける（本人希望：オレンジと濃いピンクの
          // 間の「×」が消えて見えたため、2026-08-03追加）。
          v.appendChild(document.createTextNode("× "));
        } else {
          v.appendChild(document.createTextNode(" × "));
        }
      }
      // 丸と色名を1つのまとまり（改行時に離れない）にする。
      const swatch = document.createElement("span");
      swatch.className = "color-swatch-pair";
      const dot = document.createElement("span");
      dot.className = "color-swatch-dot";
      dot.style.cssText = buildSwatchStyle(color);
      swatch.appendChild(dot);
      swatch.appendChild(document.createTextNode(color.name));
      v.appendChild(swatch);
    });
  }

  row.appendChild(v);
  return row;
}

// anchor：ページの中で移る先の目印（data-member-section）。「このメンバーをもっと見る」のボタンが使う
function buildSectionHeading(label, anchor = null) {
  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = label;
  if (anchor) heading.dataset.memberSection = anchor;
  return heading;
}

// 「短い紹介文」「加入前の活動」「志望動機」など、1件のテキスト＋情報源バッジで構成する
// カード。dataがnullのときはカード自体を作らない（呼び出し側でappendしない想定）。
function buildTextCard(data) {
  const card = document.createElement("div");
  card.className = "text-card";

  const text = document.createElement("p");
  text.className = "text-card-body";
  text.textContent = data.text;
  card.appendChild(text);

  const badge = buildSourceBadge(data.sourceType);
  if (badge) {
    card.appendChild(badge);
  }

  return card;
}

// 【v447 history】活動休止と復帰のカード。病名などは載せない（公式の発表の言葉だけ）
function formatHiatusDate(date) {
  const [year, month, day] = String(date ?? "").split("-").map(Number);
  return year && month && day ? `${year}年${month}月${day}日` : String(date ?? "");
}

// 【v448 history】短く：まず休止の期間だけ（1行ずつ）。曲ごとの参加（歌唱・MV・ライブを別々に、確認済み／推定／不明つき）と経緯は［曲の参加と経緯］にたたむ。
// 言い方は js/songParticipation.js の participationCell・liveCell（質問AI・曲の一覧と同じ言葉）。画面で手で書かない
export function buildHiatusCard(hiatuses, participationRows = [], episodes = []) {
  const card = document.createElement("div");
  card.className = "text-card member-hiatus-card";
  const list = document.createElement("ul");
  list.className = "member-hiatus-list";
  hiatuses.forEach((record) => {
    const item = document.createElement("li");
    item.className = "member-hiatus-item";
    const start = record.lastStageDate ? `${formatHiatusDate(record.lastStageDate)}の公演のあと` : formatHiatusDate(record.from);
    const end = record.resumedDate ? `${formatHiatusDate(record.resumedDate)}に再開` : "再開は未発表";
    const length = hiatusDurationText(record);
    item.textContent = `${record.wording}：${start}〜${end}${length ? `（${length}）` : ""}`;
    list.appendChild(item);
  });
  card.appendChild(list);
  if (participationRows.length || episodes.length) {
    const more = document.createElement("details");
    more.className = "member-activity-history member-hiatus-more";
    const summary = document.createElement("summary");
    summary.textContent = participationRows.length ? `曲の参加と経緯（${participationRows.length}曲）` : "経緯";
    more.appendChild(summary);
    const body = document.createElement("div");
    body.className = "member-hiatus-more-body";
    if (participationRows.length) {
      const songs = document.createElement("ul");
      songs.className = "member-hiatus-songs";
      participationRows.forEach((row) => {
        const item = document.createElement("li");
        item.className = "member-hiatus-song";
        item.dataset.songId = row.songId;
        const title = document.createElement("span");
        title.className = "member-hiatus-song-title";
        title.textContent = `${row.label}${row.isCollab ? "（合同曲）" : ""}`;
        const cells = document.createElement("span");
        cells.className = "member-hiatus-song-cells";
        cells.textContent = [participationCell("singing", row.singing), participationCell("mv", row.mv), ...row.live.map(liveCell)].filter(Boolean).join("／");
        item.append(title, cells);
        songs.appendChild(item);
      });
      body.appendChild(songs);
      const legend = document.createElement("p");
      legend.className = "member-hiatus-legend";
      legend.textContent = "確認済み＝公式、または複数の報道／推定＝報道・資料1つ／不明＝確かめられない。休止中に発売された曲でも、記録が無い曲は不参加にしていません。";
      body.appendChild(legend);
    }
    const facts = [...hiatuses.map((record) => record.fact), ...episodes.map((episode) => `${episode.title}：${episode.fact}`)];
    facts.forEach((text) => {
      const line = document.createElement("p");
      line.className = "member-hiatus-fact";
      line.textContent = text;
      body.appendChild(line);
    });
    more.appendChild(body);
    card.appendChild(more);
  }
  const badge = buildSourceBadge("official");
  if (badge) card.appendChild(badge);
  return card;
}

function buildItemListCard(items) {
  const card = document.createElement("div");
  card.className = "text-card";
  const list = document.createElement("p");
  list.className = "text-card-body";
  list.textContent = items.join("、");
  card.appendChild(list);
  return card;
}

// 【v448 center】「「君と私の歌」（2020年）」「記憶のどこかで（2017年・Wセンター）」：個人ページの短い1行
function describeCenterFact(row) {
  if (!row) return "まだありません";
  return `${row.song.title}（${String(row.song.releaseDate ?? "").slice(0, 4)}年${row.shape === "single" ? "" : `・${CENTER_SHAPE_LABELS[row.shape]}`}）`;
}

// 【v449 center2】センター曲の1曲ぶん：曲名（押すと歴代センターのその曲へ）・札（［単独センター］［Wセンター］［初センター］…［推定］）・
// 発売日と「1st・カップリング」・「センター：〇〇」（単独でも名前を出す。W・複数は全員）
function buildCenterSongItem(row) {
  const item = document.createElement("li");
  item.className = "member-center-item";
  item.dataset.songId = row.song.id;
  const title = document.createElement("button");
  title.type = "button";
  title.className = "member-center-title";
  title.textContent = row.song.title;
  title.setAttribute("aria-label", `${row.song.title}を歴代センターで見る`);
  // 画面の移動は main.js の app-navigate に任せる（収録曲一覧の「歴代センター一覧へ」と同じ。「戻る」でこのページへ）
  title.addEventListener("click", () => window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "centers", songId: row.song.id } })));
  item.appendChild(title);
  const tags = centerRowTags(row);
  if (tags.length) {
    const tagBox = document.createElement("span");
    tagBox.className = "member-center-tags";
    tags.forEach((tag) => {
      const chip = document.createElement("span");
      chip.className = tag === CENTER_ESTIMATE_MARK ? "member-center-tag is-estimate" : "member-center-tag";
      chip.textContent = tag;
      if (tag === CENTER_ESTIMATE_MARK) chip.title = CENTER_ESTIMATE_HINT;
      tagBox.appendChild(chip);
    });
    item.appendChild(tagBox);
  }
  const meta = document.createElement("span");
  meta.className = "member-center-meta";
  meta.textContent = `${formatJapaneseDateForCard(row.song.releaseDate)}・${row.place}`;
  item.appendChild(meta);
  const with_ = document.createElement("span");
  with_.className = "member-center-with";
  with_.textContent = centerNamesLine(row.song);
  item.appendChild(with_);
  return item;
}

// 【v449 center2】個人ページのセンター曲は1か所だけ（前は曲名のチップと［センター曲の詳しく］に同じ曲が2回並んでいた。v448 audit #8）。
// 発売順に最初の MEMBER_CENTER_VISIBLE 曲は開いたまま見せ、残りは［ほか n曲を見る］で開く。
// 注：数え方（発売当時・ソロ曲と「全員」は数えない）・［推定］の意味・本人の数え方との違い（当てはまる人だけ、出典つき）
export const MEMBER_CENTER_VISIBLE = 3;
export function buildMemberCenterSongs(summary, { visibleCount = MEMBER_CENTER_VISIBLE } = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "member-center-songs";
  if (!summary.total) {
    const notice = document.createElement("p");
    notice.className = "empty-state-note";
    notice.textContent = "センターを務めた曲はまだ確認できていません";
    wrapper.appendChild(notice);
    return wrapper;
  }
  const makeList = (rows, start) => {
    const list = document.createElement("ol");
    list.className = "member-center-list";
    if (start > 1) list.start = start;
    rows.forEach((row) => list.appendChild(buildCenterSongItem(row)));
    return list;
  };
  // 残りが1曲だけなら、たたまずに全部見せる（1曲のために押させない）
  const shown = summary.rows.length <= visibleCount + 1 ? summary.rows : summary.rows.slice(0, visibleCount);
  const rest = summary.rows.slice(shown.length);
  wrapper.appendChild(makeList(shown, 1));
  if (rest.length) {
    const details = document.createElement("details");
    details.className = "member-activity-history member-center-history member-center-more";
    const head = document.createElement("summary");
    // 【v450 decide・本人の判断】最初の3曲のまま。押すとその場で残りが下に開く（画面は動かさない＝押した所が同じ位置に残る）。
    // 開いたら見出しを「閉じる」の言い方に変え、一覧の最後にも［閉じる］を置く（長い一覧を読み終えた所から閉じられるように）
    const openLabel = `ほか${rest.length}曲を見る（発売順・全${summary.total}曲）`;
    const closeLabel = `ほか${rest.length}曲を閉じる`;
    head.textContent = openLabel;
    details.appendChild(head);
    details.appendChild(makeList(rest, shown.length + 1));
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "member-center-more-close";
    closeButton.textContent = closeLabel;
    // 下の［閉じる］で閉じたとき：一覧が縮んで見ていた所が消えるので、見出し（［ほか n曲を見る］）が画面に見える位置に戻す
    closeButton.addEventListener("click", () => {
      details.open = false;
      const top = head.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight - 40) head.scrollIntoView({ block: "center" });
    });
    details.appendChild(closeButton);
    details.addEventListener("toggle", () => {
      head.textContent = details.open ? closeLabel : openLabel;
    });
    wrapper.appendChild(details);
  }
  const note = document.createElement("p");
  note.className = "member-center-note";
  const hasEstimate = summary.rows.some((row) => row.status && row.status !== "confirmed");
  note.textContent = `発売当時のセンターです（ライブで後から変わった立ち位置は含めません）。ソロ曲・「全員」の曲はセンター曲に数えていません。${hasEstimate ? `［推定］は${CENTER_ESTIMATE_HINT}。` : ""}`;
  wrapper.appendChild(note);
  // 本人の数え方との違い（例：諸橋沙夏はソロ曲もセンター曲と書いている）。出典を押して確かめられるように
  const counting = memberCenterCountingNote(summary.name);
  if (counting) {
    const self = document.createElement("p");
    self.className = "member-center-note member-center-self-count";
    self.appendChild(document.createTextNode(`${counting.text}（出典：`));
    const link = document.createElement("a");
    link.href = counting.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = counting.label;
    self.appendChild(link);
    self.appendChild(document.createTextNode("）"));
    wrapper.appendChild(self);
  }
  return wrapper;
}

function buildSongChipRow(songs, emptyMessage) {
  const wrapper = document.createElement("div");

  if (songs.length === 0) {
    const notice = document.createElement("p");
    notice.className = "empty-state-note";
    notice.textContent = emptyMessage;
    wrapper.appendChild(notice);
    return wrapper;
  }

  const chipRow = document.createElement("div");
  chipRow.className = "chip-row";
  songs.forEach((song) => {
    const chip = document.createElement("span");
    chip.className = "song-chip";
    chip.textContent = song.title;
    chipRow.appendChild(chip);
  });
  wrapper.appendChild(chipRow);
  return wrapper;
}

const OFFICIAL_LINK_LABELS = { profile: "公式プロフィール", x: "公式X", instagram: "公式Instagram", tiktok: "公式TikTok" };

function buildOfficialLinksSection(officialLinks) {
  const wrapper = document.createElement("div");
  const fixedLinks = Object.entries(OFFICIAL_LINK_LABELS)
    .map(([key, label]) => ({ label, url: officialLinks?.[key] }))
    .filter((link) => link.url);
  const otherLinks = (officialLinks?.others ?? []).filter((link) => link.url);
  const allLinks = [...fixedLinks, ...otherLinks];

  if (allLinks.length === 0) {
    const notice = document.createElement("p");
    notice.className = "empty-state-note";
    notice.textContent = "公式リンクは準備中です";
    wrapper.appendChild(notice);
    return wrapper;
  }

  allLinks.forEach((link) => {
    const a = document.createElement("a");
    a.className = "official-link-button";
    a.href = link.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = link.label;
    wrapper.appendChild(a);
  });

  return wrapper;
}

export const ACTIVITY_TYPE_LABELS = {
  youtube: "YouTube",
  radio: "ラジオ",
  showroom: "SHOWROOM",
  tv: "テレビ",
  model: "モデル",
  stage: "舞台",
  voice: "声優",
  sports: "スポーツ",
  ambassador: "観光・PR大使",
  // 【v466 info13】実写のドラマ（前は「テレビ」の札で代用していた。js/data/memberActivities.js の ACTIVITY_TYPE.DRAMA）
  drama: "ドラマ",
  // 【v467 info14】映画（前は「活動」の札で代用していた。js/data/memberActivities.js の ACTIVITY_TYPE.MOVIE）
  movie: "映画",
  other: "活動",
};

// activity.status（ACTIVITY_STATUS）ごとの表示ラベルと見た目のクラス。
// unknownはタグ自体を出さない（現況が確認できないものをあえて強調しないため）。
export const ACTIVITY_STATUS_LABELS = {
  upcoming: { text: "開始予定", className: "is-upcoming" },
  ongoing: { text: "継続中", className: "is-ongoing" },
  annual: { text: "年次開催", className: "is-annual" },
  irregular: { text: "不定期", className: "is-irregular" },
  ended: { text: "終了", className: "is-ended" },
  past: { text: "過去の活動", className: "is-past" },
  // 【2026-11-03追加】期間限定・単発（js/data/memberActivities.js の ACTIVITY_STATUS.LIMITED / SINGLE）
  limited: { text: "期間限定", className: "is-limited" },
  single: { text: "単発", className: "is-single" },
};

// カード一覧の並び順（現在も動きがある活動ほど代表的、という考え方で優先度を決める）。
// 【2026-09-30改訂】並び順の主キーは日付になったため、この順序は表示ラベルの整理用にだけ残す。
export const ACTIVITY_STATUS_ORDER = ["ongoing", "limited", "annual", "irregular", "ended", "past", "single", "unknown"];

// 活動の「グループ順位」。個人活動・レギュラー企画の表示は必ずこの順位が最優先になる
// （2026-10-04改訂・本人指示：継続中を必ず上、終了をその下）。
//   0 = 継続中（ongoing）
//   1 = 年次開催・不定期（annual / irregular）＝終了ではなく現在も動きがある活動。status未設定・unknownもここ
//   2 = 終了・過去の活動（ended / past）
// 「新しく終了したから」という理由だけで、現在活動中の仕事より上に出ないようにするための仕組み。
// 【2026-10-23追加】日本時間の今日（YYYY-MM-DD）。表示上のステータス判定に使う。
export function getTodayInJapan(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

// 【2026-10-23追加】表示に使うステータス。「開始予定」は startDate（日本時間）を迎えたら「継続中」として扱う。
// 公式に開始日が決まっている定期番組などが、日付を過ぎても「予定」のまま残る構造的な問題を防ぐため。
// それ以外のステータスは、日付で勝手に変えない（終了・開催などは公式情報を確認してデータを直す）。
// 【2026-12-04追加】活動そのものの終了日が公式に決まっている（endKind: ACTIVITY）なら、その日を過ぎたら「終了」として扱う。
// キャンペーン期間・任期の終わり（endKind: CAMPAIGN／TERM）や、endKind の無い endDate では状態を変えない。
// 期間限定（limited）・単発（single）・終了・過去は、今までどおりの扱い（期間限定は getActivityGroupRank で下げる）。
const STATUSES_ENDED_BY_OFFICIAL_END_DATE = new Set([ACTIVITY_STATUS.UPCOMING, ACTIVITY_STATUS.ONGOING, ACTIVITY_STATUS.ANNUAL, ACTIVITY_STATUS.IRREGULAR, ACTIVITY_STATUS.UNKNOWN]);

export function getEffectiveActivityStatus(activity, today = getTodayInJapan()) {
  const status = activity?.status;
  if (activity?.endKind === ACTIVITY_END_KIND.ACTIVITY && STATUSES_ENDED_BY_OFFICIAL_END_DATE.has(status) && typeof activity.endDate === "string" && activity.endDate < today) {
    return ACTIVITY_STATUS.ENDED;
  }
  if (status === ACTIVITY_STATUS.UPCOMING && typeof activity.startDate === "string" && activity.startDate <= today) {
    return ACTIVITY_STATUS.ONGOING;
  }
  return status;
}

// 【2026-11-03追加】期間限定（limited）は、終わりの日（endDate）までは継続中と同じ上の並び、過ぎたら終了の並び。
// 単発（single）は終了・過去の活動と同じ並び（予定の公演も、日付の新しい順でその並びの上に来る）。
export function getActivityGroupRank(activity, today = getTodayInJapan()) {
  switch (getEffectiveActivityStatus(activity, today)) {
    case ACTIVITY_STATUS.UPCOMING:
    case ACTIVITY_STATUS.ONGOING:
      return 0;
    case ACTIVITY_STATUS.LIMITED:
      return typeof activity.endDate === "string" && activity.endDate < today ? 2 : 0;
    case ACTIVITY_STATUS.ENDED:
    case ACTIVITY_STATUS.PAST:
    case ACTIVITY_STATUS.SINGLE:
      return 2;
    default:
      return 1;
  }
}

// 並べ替えの基準日を1つ返す。
//   ・継続中／年次／不定期：開始日（startDate）。endDateは「任期の満了日」など未来の予定日のことがあるので使わない。
//   ・終了／過去：終了日（endDate）。無ければ開始日。
// どちらも無ければnull。
// "YYYY-MM-DD" 以外（欠損・空文字・書式違い）は null 扱いにして、不正な日付が紛れ込んでも
// 並びが壊れない・画面が落ちないようにする（本人指示の監査項目）。
const ACTIVITY_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function getActivitySortDate(activity) {
  const candidate = getActivityGroupRank(activity) === 2 ? (activity?.endDate ?? activity?.startDate) : activity?.startDate;
  if (typeof candidate !== "string" || !ACTIVITY_DATE_PATTERN.test(candidate)) return null;
  // 2026-02-31 のような「書式は正しいが存在しない日」も弾く
  const [year, month, day] = candidate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return candidate;
}

// 活動一覧の共通の並び順（メンバー個人ページ・グループ活動の両方で使う）。
//   1. グループ順位（継続中 → 年次/不定期 → 終了/過去）
//   2. 同じグループ内は基準日の新しい順（継続中系＝開始日、終了系＝終了日）
//   3. 日付が分からない活動（noguchi-game-club 等）は、そのグループの末尾にまとめる
//   4. 同じ日付どうしは、priority（小さいほど上。省略時は最後）→ データの登録順
// 新しい活動を足すときは startDate と status を入れるだけで、自動的に正しい位置に並ぶ。
// 再描画のたびに順番が入れ替わらないよう、必ず決定的（安定）な並びになるようにしている。
// 【旧仕様】2026-09-30〜10-03は status を見ず日付だけで並べていたため、終了した活動が
// 継続中の活動より上に出ることがあった（例：2026-10-03に終了した大谷映美里のアッパレ）。
export function sortActivitiesByDateDesc(activities) {
  return [...activities]
    .map((activity, index) => ({ activity, index }))
    .sort((a, b) => {
      const aRank = getActivityGroupRank(a.activity);
      const bRank = getActivityGroupRank(b.activity);
      if (aRank !== bRank) return aRank - bRank;

      const aDate = getActivitySortDate(a.activity);
      const bDate = getActivitySortDate(b.activity);
      if (aDate && bDate && aDate !== bDate) return aDate < bDate ? 1 : -1;
      if (aDate && !bDate) return -1;
      if (!aDate && bDate) return 1;

      const aPriority = Number.isFinite(a.activity.priority) ? a.activity.priority : Number.POSITIVE_INFINITY;
      const bPriority = Number.isFinite(b.activity.priority) ? b.activity.priority : Number.POSITIVE_INFINITY;
      if (aPriority !== bPriority) return aPriority - bPriority;

      return a.index - b.index;
    })
    .map((entry) => entry.activity);
}

// 活動のカードの札の文字。ソロ公演・個人イベントは、種類（「活動」）ではなく「ソロ公演」「個人イベント」と出す（【v463 info11】）
export function activityTypeLabel(activity) {
  const soloKind = memberSoloKindOf(activity);
  if (soloKind) return MEMBER_SOLO_KIND_LABELS[soloKind];
  return ACTIVITY_TYPE_LABELS[activity?.type] ?? activity?.type ?? "活動";
}

export function buildActivityCard(activity) {
  const card = document.createElement("div");
  card.className = "activity-card";
  // 全体検索から該当カードへ移動するための目印（2026-10-23追加）
  card.dataset.activityId = activity.id;

  const typeTag = document.createElement("span");
  typeTag.className = "activity-card-type";
  typeTag.textContent = activityTypeLabel(activity);
  card.appendChild(typeTag);

  const statusInfo = getActivityStatusLabel(activity);
  if (statusInfo) {
    const statusTag = document.createElement("span");
    statusTag.className = `activity-card-status ${statusInfo.className}`;
    statusTag.textContent = statusInfo.text;
    card.appendChild(statusTag);
  }

  const title = document.createElement("p");
  title.className = "activity-card-title";
  title.textContent = activity.title;
  card.appendChild(title);

  if (activity.description) {
    const description = document.createElement("p");
    description.className = "activity-card-description";
    description.textContent = activity.description;
    card.appendChild(description);
  }

  // linksが指定されていればそれを使い、無ければurlから「公式ページ」ボタンを1つ自動生成する
  // （既存のurl一本のデータを壊さず、複数リンクにも対応できるようにするため）。
  const links = activity.links ?? (activity.url ? [{ label: "公式ページ", url: activity.url }] : []);
  links.forEach((link) => {
    const linkButton = document.createElement("a");
    linkButton.className = "official-link-button activity-card-link";
    linkButton.href = link.url;
    linkButton.target = "_blank";
    linkButton.rel = "noopener noreferrer";
    linkButton.textContent = link.label;
    card.appendChild(linkButton);
  });

  return card;
}

// ---- 個人活動の3つの欄（2026-11-03 R10 メンバー紹介3） ----

// 今の主な活動の最初の件数（多い人も、最初はこの数まで。残りは「詳しい活動履歴」で全部見られる）
export const CURRENT_ACTIVITY_LIMIT = 5;

// 表示する札。日付で決まるもの（開始予定→継続中、単発の予定→開催予定）は日本時間の今日で決める
export function getActivityStatusLabel(activity, today = getTodayInJapan()) {
  const status = getEffectiveActivityStatus(activity, today);
  if (status === ACTIVITY_STATUS.SINGLE && typeof activity.startDate === "string" && activity.startDate > today) {
    return { text: "開催予定", className: "is-upcoming" };
  }
  if (status === ACTIVITY_STATUS.UNKNOWN) return { text: "継続状況未確認", className: "is-unknown" };
  return ACTIVITY_STATUS_LABELS[status] ?? null;
}

// 今の主な活動に入れるか：継続中・開始予定・年次開催・不定期、期間中（または期間未定）の期間限定、これからの単発
// 終了・過去の活動・終わった期間限定・終わった単発・継続状況未確認は入れない
export function isCurrentActivity(activity, today = getTodayInJapan()) {
  const status = getEffectiveActivityStatus(activity, today);
  switch (status) {
    case ACTIVITY_STATUS.ONGOING:
    case ACTIVITY_STATUS.UPCOMING:
    case ACTIVITY_STATUS.ANNUAL:
    case ACTIVITY_STATUS.IRREGULAR:
      return true;
    case ACTIVITY_STATUS.LIMITED:
      return !(typeof activity.endDate === "string" && activity.endDate < today);
    case ACTIVITY_STATUS.SINGLE:
      return typeof activity.startDate === "string" && activity.startDate >= today;
    default:
      return false;
  }
}

function buildActivityList(activities) {
  const list = document.createElement("div");
  list.className = "activity-list";
  activities.forEach((activity) => list.appendChild(buildActivityCard(activity)));
  return list;
}

// 【2026-12-04追加】CM・広告のデータのうち「今続いている役目」（キャンペーンキャラクター等・currentRole: true）を、
// 「今の主な活動」に並べるための形にして返す。CM・広告の1件をそのまま参照する（データは複製しない）。
// 詳しい活動履歴・件数には入れない（件数は CM・広告の欄で数える。二重に数えない）。公式の終了日を過ぎたものは出さない。
export const CURRENT_ROLE_COMMERCIAL_KINDS = new Set([COMMERCIAL_KIND.CAMPAIGN_CHARACTER, COMMERCIAL_KIND.AMBASSADOR, COMMERCIAL_KIND.IMAGE_CHARACTER]);

export function getCurrentRoleActivities(memberId, today = getTodayInJapan(), commercials = COMMERCIALS) {
  return getMemberCommercials(memberId, commercials)
    .filter((cm) => cm.currentRole === true && CURRENT_ROLE_COMMERCIAL_KINDS.has(cm.kind) && (cm.memberIds ?? []).includes(memberId))
    .filter((cm) => !(typeof cm.endDate === "string" && cm.endDate < today))
    .map((cm) => ({
      id: cm.id,
      type: cm.kind, // 札は種別の名前（「キャンペーンキャラクター」等）をそのまま出す
      status: typeof cm.date === "string" && cm.date > today ? ACTIVITY_STATUS.UPCOMING : ACTIVITY_STATUS.ONGOING,
      title: cm.title,
      description: cm.description,
      startDate: cm.date,
      endDate: cm.endDate ?? null,
      links: cm.links,
      lastVerifiedDate: cm.lastVerifiedDate,
      commercialId: cm.id, // もとの CM・広告のデータの id（同じ1件を指す）
    }));
}

export function buildMemberActivitySections(memberActivities, memberId, today = getTodayInJapan(), roleActivities = getCurrentRoleActivities(memberId, today)) {
  const fragment = document.createDocumentFragment();
  const sorted = sortActivitiesByDateDesc(memberActivities);
  // 今の主な活動には、続いている役目（CM・広告のデータを参照）も一緒に新しい順で並べる
  const current = sortActivitiesByDateDesc([...memberActivities, ...roleActivities]).filter((activity) => isCurrentActivity(activity, today)).slice(0, CURRENT_ACTIVITY_LIMIT);
  // 代表的な活動（データの highlightFor にこのメンバーの理由があるもの）は古い順（その人の歩みの順に読めるように）。
  // 【2026-11-03 本人の決定】「今の主な活動」に出ているものは、代表的な活動には重ねて出さない（データは消さず、表示だけ分ける）
  const currentIds = new Set(current.map((activity) => activity.id));
  const highlights = memberActivities
    .filter((activity) => Boolean(activity.highlightFor?.[memberId]) && !currentIds.has(activity.id))
    .sort((a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999"));

  // 見出しの目印 "activities" は「このメンバーをもっと見る」の［個人活動 ↓］の行き先（最初の欄に付ける）
  let anchorUsed = false;
  const heading = (label) => {
    const element = buildSectionHeading(label, anchorUsed ? null : "activities");
    anchorUsed = true;
    return element;
  };
  if (current.length > 0) {
    fragment.appendChild(heading("今の主な活動"));
    const list = buildActivityList(current);
    list.classList.add("is-current");
    fragment.appendChild(list);
  }
  if (highlights.length > 0) {
    fragment.appendChild(heading("これまでの代表的な活動"));
    const list = buildActivityList(highlights);
    list.classList.add("is-highlight");
    fragment.appendChild(list);
  }
  // 詳しい活動履歴：全部の活動（代表に選ばなかったものも隠さない）。長くなるので、たたんでおく
  const history = document.createElement("details");
  history.className = "member-activity-history";
  const summary = document.createElement("summary");
  summary.textContent = `詳しい活動履歴（全${sorted.length}件）`;
  history.appendChild(summary);
  history.appendChild(buildActivityList(sorted));
  if (!anchorUsed) {
    fragment.appendChild(heading("個人活動・レギュラー企画"));
    history.open = true;
  }
  fragment.appendChild(history);
  return fragment;
}

// ---- メンバー詳細：ソロ公演・個人イベント（2026-12-24 v463 info11・本人の決定） ----
// 歌のあるソロ公演（soloConcert）と、歌の無い個人イベント（memberEvent。サイン会・トークなど）を分けて並べる。
// 個人イベントはソロ公演に数えない（ライブのページの「メンバーのソロ公演」・質問AI のソロ公演の答えにも入れない）。
// カードは個人活動のカードと同じもの（同じ1件のデータ。詳しい活動履歴にも今までどおり入る）。どちらも無い人は欄ごと出さない。
const SOLO_EVENT_GROUPS = [
  { kind: MEMBER_SOLO_KIND.CONCERT, label: "ソロ公演（歌あり）" },
  { kind: MEMBER_SOLO_KIND.EVENT, label: "個人イベント（歌なし）" },
];

// 個人イベントのカードに足す1行：種類（サイン会など）と、会場（オンラインの回があればそれも）
export function memberEventMetaText(activity) {
  const event = activity?.memberEvent;
  if (!event) return "";
  const kind = MEMBER_EVENT_KIND_LABELS[event.kind] ?? MEMBER_SOLO_KIND_LABELS[MEMBER_SOLO_KIND.EVENT];
  const days = memberEventDates(activity).length;
  const place = [event.venue, event.online ? "オンライン" : null].filter(Boolean).join("／");
  return [kind, days > 1 ? `${days}日` : null, place || null].filter(Boolean).join("・");
}

export function buildMemberSoloEventsSection(memberActivities, memberId) {
  const fragment = document.createDocumentFragment();
  const own = (memberActivities ?? []).filter((activity) => activity.memberId === memberId);
  const groups = SOLO_EVENT_GROUPS.map((group) => ({ ...group, items: sortActivitiesByDateDesc(own.filter((activity) => memberSoloKindOf(activity) === group.kind)) })).filter((group) => group.items.length > 0);
  if (groups.length === 0) return fragment;
  fragment.appendChild(buildSectionHeading("ソロ公演・個人イベント", "solo-events"));
  const box = document.createElement("div");
  box.className = "member-solo-events";
  const note = document.createElement("p");
  note.className = "member-solo-events-note";
  note.textContent = "歌のあるソロ公演と、歌の無い個人イベント（サイン会・トークなど）を分けています。個人イベントは、ソロ公演の数に入れていません。";
  box.appendChild(note);
  groups.forEach((group) => {
    const section = document.createElement("div");
    section.className = "member-solo-events-group";
    section.dataset.soloKind = group.kind;
    const label = document.createElement("p");
    label.className = "member-solo-events-label";
    label.textContent = `${group.label}　${group.items.length}件`;
    section.appendChild(label);
    const list = buildActivityList(group.items);
    list.classList.add("is-solo-events");
    // 個人イベントのカードには、種類と会場の1行を題名の下に足す
    list.querySelectorAll(".activity-card").forEach((card, index) => {
      const meta = memberEventMetaText(group.items[index]);
      if (!meta) return;
      const line = document.createElement("p");
      line.className = "activity-card-meta";
      line.textContent = meta;
      card.querySelector(".activity-card-title")?.after(line);
    });
    section.appendChild(list);
    box.appendChild(section);
  });
  fragment.appendChild(box);
  return fragment;
}

// ---- メンバー詳細：このメンバーをもっと見る（2026-11-03 新設・本人の依頼 R10-3） ----

// 一覧の画面へ移るボタン（YouTube 出演・テレビ出演）。見た目は今までの導線（css/youtubeAppearances.css・css/tvVariety.css）のまま
function buildExploreLinkButton(className, memberId, label, noteText, onClick) {
  const link = document.createElement("button");
  link.type = "button";
  link.className = className;
  link.dataset.memberId = memberId;
  const text = document.createElement("span");
  text.textContent = label;
  const note = document.createElement("small");
  note.textContent = noteText;
  text.appendChild(note);
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "→";
  link.append(text, arrow);
  link.addEventListener("click", onClick);
  return link;
}

// このページの中の見出しへ移るボタン（個人活動・センター曲／ユニット曲）
function buildExploreJumpButton(anchor, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "member-explore-jump";
  button.dataset.jumpTo = anchor;
  button.textContent = label;
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↓";
  button.appendChild(arrow);
  button.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    const target = elements.memberDetailContent.querySelector(`[data-member-section="${anchor}"]`);
    if (!target) return;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 12), behavior: reduce ? "auto" : "smooth" });
  });
  return button;
}

// 【v466 pp13】同意の前のメンバーのページの YouTube 出演のボタンの説明（本数は YouTube から取った情報なので、同意の前は出さない）
export const MEMBER_YOUTUBE_BEFORE_CONSENT_NOTE = "公式チャンネルの企画動画（本数は、YouTube の機能に同意すると表示します）";

export function buildMemberExploreSection(songs, members, member, memberActivities) {
  const fragment = document.createDocumentFragment();
  const youtubeState = getYoutubeAppearanceSnapshot().state;
  const youtubeLoading = youtubeState === YOUTUBE_DATA_STATE.IDLE || youtubeState === YOUTUBE_DATA_STATE.LOADING;
  const youtubeCount = countYoutubeByMember(currentYoutubeVideos(), member.id);
  const tvVarietyCount = countTvVarietyByMember(TV_VARIETY_RECORDS, member.id);
  const soloCount = getMemberSoloSongs(songs, members, member.id).length;
  const songCount = getMemberCenterSongs(songs, members, member.id).length + getMemberUnitSongs(songs, members, member.id).length + soloCount;
  const links = [];
  // YouTube 出演図鑑：公式チャンネルの、そのメンバーが出た動画に絞った一覧を開く。本数が0（まだ動画を集めていないときも）なら出さない
  // （読み込み中は本数なしで出す。期限切れ・データなしのときは出さない）
  // 【v466 pp13】同意の前（データを読んでいない＝まだ読んでいない状態のまま）は本数を出さず、同意すると出ることを短く添える。
  //   押すと今までどおり出演図鑑の入口（同意の確認が出る）。操作は増やさない
  const youtubeBeforeConsent = youtubeState === YOUTUBE_DATA_STATE.IDLE && !hasYoutubeConsent();
  if ((youtubeCount > 0 || youtubeLoading) && elements.onOpenYoutubeAppearances) {
    links.push(
      buildExploreLinkButton(
        "member-youtube-link",
        member.id,
        youtubeCount > 0 ? `YouTube 出演動画を見る（${youtubeCount}本）` : "YouTube 出演動画を見る",
        youtubeBeforeConsent ? MEMBER_YOUTUBE_BEFORE_CONSENT_NOTE : "公式チャンネル「イコラブ ノイミー ニアジョイ チャンネル」の企画動画",
        () => elements.onOpenYoutubeAppearances(member.id)
      )
    );
  }
  // テレビ出演（バラエティ・情報番組）：そのメンバーで絞った一覧を開く。件数が0なら出さない
  if (tvVarietyCount > 0 && elements.onOpenTvVariety) {
    links.push(
      buildExploreLinkButton(
        "member-tv-variety-link",
        member.id,
        `テレビ出演（バラエティ・情報番組）${tvVarietyCount}件を見る`,
        "個人名が告知に出た出演だけ。歌の披露は［音楽番組］",
        () => elements.onOpenTvVariety(member.id)
      )
    );
  }
  const jumps = [];
  if (memberActivities.length > 0) jumps.push(buildExploreJumpButton("activities", `個人活動 ${memberActivities.length}件`));
  if (songCount > 0) jumps.push(buildExploreJumpButton("songs", soloCount > 0 ? "センター曲・ユニット曲・ソロ曲" : "センター曲・ユニット曲"));
  if (links.length === 0 && jumps.length === 0) return fragment;

  fragment.appendChild(buildSectionHeading("このメンバーをもっと見る"));
  const box = document.createElement("div");
  box.className = "member-explore";
  links.forEach((link) => box.appendChild(link));
  if (jumps.length > 0) {
    const row = document.createElement("div");
    row.className = "member-explore-jumps";
    jumps.forEach((jump) => row.appendChild(jump));
    box.appendChild(row);
  }
  fragment.appendChild(box);
  return fragment;
}

// ---- メンバー詳細：公式動画（2026-12-23 v461 link10） ----
// 図鑑のデータ（js/data/officialVideos.js）は大きいので、起動時には読まない。メンバーのページを初めて開いたときに
// js/officialVideoLinksView.js を import() で読み、2回目からは読み終えた部品をそのまま使う（推しの登録で描き直しても欄が遅れて出ない）。
// 読めなかったとき（電波が無く、まだ端末に保存されていないなど）は欄を出さない（ほかの欄はそのまま）。
let officialVideoLinksView = null;
let officialVideoLinksViewPromise = null;
function loadOfficialVideoLinksView() {
  // 古い Safari（14.0）でも読めるよう ??= を使わない（v461 統合：起動時に読むファイルのため）
  if (!officialVideoLinksViewPromise) officialVideoLinksViewPromise = import("./officialVideoLinksView.js").then(
    (module) => (officialVideoLinksView = module),
    (error) => {
      officialVideoLinksViewPromise = null; // 次に開いたとき、もう一度読む
      throw error;
    },
  );
  return officialVideoLinksViewPromise;
}

export function buildMemberOfficialVideosSlot(memberId) {
  const slot = document.createElement("div");
  slot.className = "member-official-videos-slot";
  const fill = (view) => {
    const box = view.buildMemberOfficialVideosBox(memberId);
    if (!box) {
      slot.remove();
      return;
    }
    slot.append(buildSectionHeading("公式動画（MV・ダンス映像など）", "official-videos"), box);
  };
  if (officialVideoLinksView) {
    fill(officialVideoLinksView);
    // 動画の無い人：空の枠を置かない（何も足さない空の断片を返す）
    return slot.childNodes.length ? slot : document.createDocumentFragment();
  }
  loadOfficialVideoLinksView().then(
    (view) => {
      if (slot.isConnected) fill(view); // 読んでいる間に別のメンバーへ移った・描き直した：何もしない
    },
    () => slot.remove(),
  );
  return slot;
}

// ---- メンバー詳細：画面全体の組み立て ----

// メンバー詳細画面の「推しに登録」「最推しにする」ボタン列（2026-08-03追加）。
// 押すたびにoshiMembers.jsのデータを更新し、この画面全体を再描画して見た目に反映する。
function buildOshiActionRow(memberId) {
  const row = document.createElement("div");
  row.className = "member-detail-oshi-row";

  const isFavorite = isFavoriteMember(memberId);
  const isMostOshi = isMostOshiMember(memberId);

  const favoriteButton = document.createElement("button");
  favoriteButton.type = "button";
  favoriteButton.className = "oshi-action-button";
  favoriteButton.classList.toggle("is-active", isFavorite);
  favoriteButton.textContent = isFavorite ? "♥ 推し登録中" : "♡ 推しに登録";
  favoriteButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    toggleFavoriteMember(memberId);
    rerenderMemberDetail();
    rerenderActiveMembers();
  });
  row.appendChild(favoriteButton);

  // 最推しボタンは、推しメン登録済みのときだけ出す（まだ推しでもない相手を
  // いきなり最推しにはできない、という順序を画面上でも分かりやすくするため）。
  if (isFavorite) {
    const mostOshiButton = document.createElement("button");
    mostOshiButton.type = "button";
    mostOshiButton.className = "oshi-action-button is-most-oshi-button";
    mostOshiButton.classList.toggle("is-active", isMostOshi);
    mostOshiButton.textContent = isMostOshi ? "★ 最推しです" : "☆ 最推しにする";
    mostOshiButton.addEventListener("click", () => {
      playSfx(SFX_EVENTS.UI_CLICK);
      if (isMostOshi) {
        clearMostOshiMember();
      } else {
        setMostOshiMember(memberId);
      }
      rerenderMemberDetail();
      rerenderActiveMembers();
    });
    row.appendChild(mostOshiButton);
  }

  return row;
}

// メンバー詳細画面の再描画に使う、直近に渡された引数一式。推し登録の切り替え直後に
// このファイル内から再描画するために保持する（2026-08-03追加）。
let lastDetailArgs = null;

function rerenderMemberDetail() {
  if (!lastDetailArgs) return;
  const { songs, members, profiles, activities, member } = lastDetailArgs;
  renderMemberDetail(songs, members, profiles, activities, member);
}

function renderMemberDetail(songs, members, profiles, activities, member) {
  const profile = getMemberProfile(profiles, member.id);
  const memberActivities = getMemberActivities(activities, member.id);

  elements.memberDetailName.textContent = member.name;
  elements.memberDetailContent.innerHTML = "";

  // 1. ヒーロー（名前・読み方・出席番号・役割・代表カラー）
  const hero = document.createElement("div");
  hero.className = "detail-hero";

  const swatch = document.createElement("span");
  swatch.className = "member-detail-swatch";
  swatch.style.cssText = buildSwatchStyle(member.memberColor);
  hero.appendChild(swatch);

  const name = document.createElement("p");
  name.className = "member-detail-name";
  name.textContent = member.name;
  hero.appendChild(name);

  const reading = document.createElement("p");
  reading.className = "member-detail-reading";
  reading.textContent = member.reading ?? "読み方：未確認";
  hero.appendChild(reading);

  const badgeRow = document.createElement("div");
  badgeRow.className = "member-detail-badge-row";
  const attendance = document.createElement("span");
  attendance.className = "member-detail-attendance";
  attendance.textContent = `出席番号 ${member.attendanceNumber}番`;
  badgeRow.appendChild(attendance);
  (member.roles ?? []).forEach((role) => {
    const roleBadge = document.createElement("span");
    roleBadge.className = "member-detail-role-badge";
    roleBadge.textContent = role;
    badgeRow.appendChild(roleBadge);
  });
  hero.appendChild(badgeRow);

  const colorFacts = document.createElement("div");
  colorFacts.className = "fact-list";
  colorFacts.appendChild(buildColorFactRow("メンバーカラー", member.memberColor ? [member.memberColor] : null));
  colorFacts.appendChild(buildColorFactRow("ペンライトカラー", member.penlightColors));
  hero.appendChild(colorFacts);

  hero.appendChild(buildOshiActionRow(member.id));

  elements.memberDetailContent.appendChild(hero);

  // 2. 短い紹介文
  if (profile?.introduction) {
    elements.memberDetailContent.appendChild(buildSectionHeading("紹介"));
    elements.memberDetailContent.appendChild(buildTextCard(profile.introduction));
    // 【2026-11-03 R10-3】紹介文と出典の種類が違う補足（例：ファンの間で定着している評価）は、別のカードにして札を付ける
    (profile.introductionNotes ?? []).forEach((note) => elements.memberDetailContent.appendChild(buildTextCard(note)));
  }

  // 2.5. このメンバーをもっと見る（2026-11-03 新設・本人の依頼 R10-3「個人ページからの回遊」）。
  // YouTube 出演・テレビ出演（そのメンバーで絞った一覧を開く）と、このページの中の個人活動・センター曲／ユニット曲へ移るボタン。
  // 増やしすぎない（4つまで）。件数が0のものは出さない。
  elements.memberDetailContent.appendChild(buildMemberExploreSection(songs, members, member, memberActivities));

  // 3. 基本プロフィール
  elements.memberDetailContent.appendChild(buildSectionHeading("プロフィール"));
  const profileFacts = document.createElement("div");
  profileFacts.className = "fact-list";
  profileFacts.appendChild(buildFactRow("生年月日", member.birthday));
  // 【2026-12-02追加・本人の依頼】年齢（日本時間の今日の年齢。生年月日が無い・正しくないときは行ごと出さない）
  const ageText = formatAge(computeAge(member.birthday, japanTodayIso()));
  if (ageText) {
    const ageRow = buildFactRow("年齢", ageText);
    const ageValue = ageRow.querySelector(".fact-row-value");
    ageValue.dataset.ageBirthday = member.birthday; // 開いたまま誕生日を迎えたら書き直す（js/memberAge.js の refreshAgeElements）
    profileFacts.appendChild(ageRow);
  }
  profileFacts.appendChild(buildFactRow("出身地", member.birthplace));
  profileFacts.appendChild(buildFactRow("身長", member.heightCm ? `${member.heightCm}cm` : null));
  profileFacts.appendChild(buildFactRow("血液型", member.bloodType));
  profileFacts.appendChild(buildFactRow("星座", member.zodiacSign));
  profileFacts.appendChild(buildFactRow("加入日", member.joinDate));
  elements.memberDetailContent.appendChild(profileFacts);

  // 4. 趣味・特技・好きなもの（1件でもあればセクションを出す）
  const hasHobbies = profile?.hobbies?.items?.length > 0;
  const hasSkills = profile?.skills?.items?.length > 0;
  const hasFavorites = profile?.favoriteThings?.items?.length > 0;
  // 【2026-11-03 R10-3】公式プロフィールの「資格」欄（今は諸橋沙夏だけ）
  const hasQualifications = profile?.qualifications?.items?.length > 0;
  if (hasHobbies || hasSkills || hasFavorites || hasQualifications) {
    elements.memberDetailContent.appendChild(buildSectionHeading("趣味・特技・好きなもの"));
    const trivia = document.createElement("div");
    trivia.className = "fact-list";
    if (hasHobbies) trivia.appendChild(buildFactRow("趣味", profile.hobbies.items.join("、")));
    if (hasSkills) trivia.appendChild(buildFactRow("特技", profile.skills.items.join("、")));
    if (hasFavorites) trivia.appendChild(buildFactRow("好きなもの", profile.favoriteThings.items.join("、")));
    if (hasQualifications) trivia.appendChild(buildFactRow("資格", profile.qualifications.items.join("、")));
    elements.memberDetailContent.appendChild(trivia);
  }

  // 5. ＝LOVE加入前の活動（「前世」という表現は使わない）
  if (profile?.preDebutActivity) {
    elements.memberDetailContent.appendChild(buildSectionHeading("＝LOVE加入前の活動"));
    elements.memberDetailContent.appendChild(buildTextCard(profile.preDebutActivity));
  }

  // 6. ＝LOVEを目指したきっかけ
  if (profile?.auditionMotivation) {
    elements.memberDetailContent.appendChild(buildSectionHeading("＝LOVEを目指したきっかけ"));
    elements.memberDetailContent.appendChild(buildTextCard(profile.auditionMotivation));
  }

  // 6.5. エピソード・転機（活動休止・センター交代など、紹介文に入れると長くなる出来事。
  // 現時点では髙松瞳のみ登録。データがあるメンバーだけ表示する）
  if (profile?.episodeNote) {
    elements.memberDetailContent.appendChild(buildSectionHeading("エピソード・転機"));
    elements.memberDetailContent.appendChild(buildTextCard(profile.episodeNote));
  }

  // 6.6. 【v447 history】活動休止と復帰（公式に発表された期間だけ。js/data/groupHistory.js の記録から作る）
  const hiatuses = getMemberHiatuses(member.id);
  if (hiatuses.length) {
    elements.memberDetailContent.appendChild(buildSectionHeading("活動休止と復帰"));
    elements.memberDetailContent.appendChild(buildHiatusCard(hiatuses, participationRowsForMember(member.id), HISTORY_EPISODES.filter((episode) => episode.kind === "hiatus" && episode.memberIds.includes(member.id))));
  }

  // 7. ＝LOVEでの役割・活動データ
  const unitSongs = getMemberUnitSongs(songs, members, member.id);
  // 【v450 decide・本人の判断】ソロ曲はユニット曲に含めず、別の項目に（センター曲・ユニット曲・ソロ曲を混同しない）
  const soloSongs = getMemberSoloSongs(songs, members, member.id);
  // 【v448 center】センターの歴史は js/centerChart.js の共通の計算から（質問AI・歴代センターと同じ数）
  const centerSummary = summarizeMemberCenters(member.name, songs);
  elements.memberDetailContent.appendChild(buildSectionHeading("＝LOVEでの活動"));
  const activityFacts = document.createElement("div");
  activityFacts.className = "fact-list";
  if (member.roles && member.roles.length > 0) {
    activityFacts.appendChild(buildFactRow("役割", member.roles.join("・")));
  }
  activityFacts.appendChild(buildFactRow("センター曲数", centerSummary.total ? `${centerSummary.total}曲（単独${centerSummary.singleCount}・W/複数${centerSummary.multiCount}）` : "0曲"));
  // 【v448 audit】数えているのはユニットの数ではなく曲の数（下の一覧も曲名）
  // 【v449 center2】本人の指示どおり「参加ユニット曲数」に（下の見出し「参加ユニット曲」とそろえる）
  activityFacts.appendChild(buildFactRow("参加ユニット曲数", `${unitSongs.length}曲`));
  if (soloSongs.length > 0) activityFacts.appendChild(buildFactRow("ソロ曲数", `${soloSongs.length}曲`));
  activityFacts.appendChild(buildFactRow("初センター曲", describeCenterFact(centerSummary.firstCenter)));
  // 初単独・初表題曲が初センターと同じ曲なら、同じ曲名を3行並べない
  if (centerSummary.firstSingleCenter && centerSummary.firstSingleCenter !== centerSummary.firstCenter) {
    activityFacts.appendChild(buildFactRow("初単独センター", describeCenterFact(centerSummary.firstSingleCenter)));
  }
  if (centerSummary.firstTitleCenter && centerSummary.firstTitleCenter !== centerSummary.firstCenter) {
    activityFacts.appendChild(buildFactRow("初表題曲センター", describeCenterFact(centerSummary.firstTitleCenter)));
  }
  elements.memberDetailContent.appendChild(activityFacts);

  // 8. センター曲（【v449 center2】1か所にまとめた：最初の数曲は見えていて、残りは［ほか n曲を見る］）
  elements.memberDetailContent.appendChild(buildSectionHeading("センター曲", "songs"));
  elements.memberDetailContent.appendChild(buildMemberCenterSongs(centerSummary));

  // 9. 参加ユニット曲の一覧（【v449 center2】並んでいるのは曲名なので「参加ユニット曲」）
  elements.memberDetailContent.appendChild(buildSectionHeading("参加ユニット曲"));
  elements.memberDetailContent.appendChild(
    buildSongChipRow(unitSongs, "参加しているユニット曲はまだ確認できていません")
  );
  // 9-2. 【v450 decide】ソロ曲（ある人だけ。ユニット曲の数には入れない）
  if (soloSongs.length > 0) {
    elements.memberDetailContent.appendChild(buildSectionHeading("ソロ曲"));
    elements.memberDetailContent.appendChild(buildSongChipRow(soloSongs, ""));
  }
  // 9-3. 【v461 link10】公式動画（本人が中心の動画・センター曲の動画）。図鑑のデータは、このページを初めて開いたときに読む。
  // 動画が1本も無い人は欄ごと出さない
  elements.memberDetailContent.appendChild(buildMemberOfficialVideosSlot(member.id));

  // 10. 個人活動：3つの欄（2026-11-03 R10 メンバー紹介3・本人の採用）。無ければ欄ごと出さない。
  //   ・今の主な活動：続いているもの・期間中の期間限定・これからの予定（最初の5件まで）
  //   ・これまでの代表的な活動：データの highlightFor にこのメンバーの理由がある活動（共同の活動も、選んだメンバーのページだけに出る）
  //   ・詳しい活動履歴：全部（今までの1つの一覧と同じ並び）。たたんでおき、押すと開く
  // 同じ活動が2つの欄に出るときも、同じ1件のデータを使う（データを二重に持たない）
  // 【2026-12-04】個人活動が無くても、続いている役目（キャンペーンキャラクター等）があれば「今の主な活動」を出す
  const roleActivities = getCurrentRoleActivities(member.id);
  if (memberActivities.length > 0 || roleActivities.length > 0) {
    elements.memberDetailContent.appendChild(buildMemberActivitySections(memberActivities, member.id, undefined, roleActivities));
  }
  // 10-1b. 【v463 info11・本人の決定】ソロ公演（歌あり）と個人イベント（歌なし）を分けた欄。どちらも無い人は何も足さない
  elements.memberDetailContent.appendChild(buildMemberSoloEventsSection(memberActivities, member.id));

  // 10-2. STAGE（舞台・朗読劇）／VOICE（声優・ボイス出演）。該当が無いメンバーは何も追加されない。
  elements.memberDetailContent.appendChild(buildMemberStageVoiceSections(member.id));
  // 10-3. CM・広告出演（2026-10-23新設。js/data/commercials.js を参照。全員出演は「＝LOVEについて」へ案内）
  elements.memberDetailContent.appendChild(buildMemberCommercialsSection(member.id));
  // 10-3b. 【v452 research・本人の指示 §15】雑誌の掲載（公式 SCHEDULE で告知された号。無いメンバーは何も足さない）
  elements.memberDetailContent.appendChild(buildMemberMagazinesSection(member.id));
  // 10-4・10-5. テレビ出演・YouTube 出演への導線は、2026-11-03 R10-3 で紹介のすぐ下の「このメンバーをもっと見る」へ移した
  // （下まで読まないと見つからなかったため。同じ行き先を2か所に置かない）

  // 11. ファンの愛称・ニックネーム（無ければセクションごと非表示）
  const nicknames = profile?.nicknames ?? [];
  const fanName = profile?.fanName ?? null;
  if (nicknames.length > 0 || fanName) {
    elements.memberDetailContent.appendChild(buildSectionHeading("愛称・ファンネーム"));
    const chipRow = document.createElement("div");
    chipRow.className = "chip-row";
    nicknames.forEach((nickname) => {
      const chip = document.createElement("span");
      chip.className = "nickname-chip";
      chip.textContent = nickname.text;
      const badge = buildSourceBadge(nickname.sourceType);
      if (badge) chip.appendChild(badge);
      chipRow.appendChild(chip);
    });
    if (fanName) {
      const chip = document.createElement("span");
      chip.className = "nickname-chip is-fanname";
      chip.textContent = `ファンの愛称：${fanName.text}`;
      const badge = buildSourceBadge(fanName.sourceType);
      if (badge) chip.appendChild(badge);
      chipRow.appendChild(chip);
    }
    elements.memberDetailContent.appendChild(chipRow);
  }

  // 12. 公式リンク
  elements.memberDetailContent.appendChild(buildSectionHeading("公式リンク"));
  elements.memberDetailContent.appendChild(buildOfficialLinksSection(member.officialLinks));

  // 【v451 report・本人の指示 §9】いちばん下に小さく「この情報が違うかも」（プロフィールの事実だけ。推し・フレンドの情報は入らない）
  elements.memberDetailContent.appendChild(
    createInfoReportEntry({ screenName: "メンバー紹介（個人ページ）", subjectLabel: `メンバー「${member.name}」`, subjectId: member.id, getFields: () => memberReportFields(member, profile) }),
  );
}

// メンバー一覧画面全体（現役グリッド＋卒業メンバー）を描画する。
export function renderMembersScreen(songs, members, profiles) {
  renderActiveMembers(members);
  renderGraduatedMembers(songs, members, profiles);
}

// メンバーカードがタップされたときに、メンバー詳細画面へ渡すデータを組み立てる。
export function openMemberDetail(songs, members, profiles, activities, memberId) {
  const member = members.find((candidate) => candidate.id === memberId);
  if (!member) return;
  lastViewedMemberId = memberId;
  lastDetailArgs = { songs, members, profiles, activities, member };
  renderMemberDetail(songs, members, profiles, activities, member);
}

// 【v470 係G2】メンバーのページで今出している人（「戻る」で元の人のページへ戻すため。js/backVisitStack.js）
export function getOpenedMemberId() {
  return lastViewedMemberId;
}

// メンバー一覧・詳細画面を使えるようにする。main.jsの初期化処理から1回だけ呼ぶ想定。
//
// elements: {
//   activeGrid, activeCount: 現役メンバーグリッドとその人数表示,
//   graduatedList: 卒業メンバーの簡易カードを並べる場所,
//   memberDetailName, memberDetailContent: メンバー詳細画面の中身,
//   onSelectMember: 現役メンバーのカードがタップされたときに呼ばれるコールバック（memberIdを受け取る）,
// }
export function initMembersScreen(newElements) {
  elements = newElements;
}
