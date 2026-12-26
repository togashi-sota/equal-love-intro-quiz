// 【2026-09-30新設・本人指示】メンバー個人紹介の「活動一覧」について、
//   ・新しい活動ほど上、古い活動ほど下（全メンバー共通の日付降順）
//   ・今回追加した野口衣織（tocco closet）・大場花菜（REDYAZEL）が正しいリンクで載っている
//   ・日付データが壊れていても画面が落ちない
// ことを固定する回帰テスト。今後どの位置にデータを追記しても表示順が崩れないようにするのが目的。
import { MEMBER_ACTIVITIES, ACTIVITY_STATUS } from "../js/data/memberActivities.js";
import { GROUP_ACTIVITIES } from "../js/data/groupActivities.js";
import { MEMBERS } from "../js/data/members.js";
import { getMemberActivities } from "../js/memberUtils.js";
import { sortActivitiesByDateDesc, getActivitySortDate, getActivityGroupRank, buildActivityCard } from "../js/membersScreen.js";
import { assertEqual } from "./test-utils.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function findActivity(id) {
  return MEMBER_ACTIVITIES.find((activity) => activity.id === id) ?? null;
}

export function runMemberActivitiesOrderTests() {
  // ---- A. 野口衣織に 2026-09-30 の tocco closet 項目がある ----
  const tocco = findActivity("noguchi-tocco-closet");
  assertEqual(tocco !== null, true, "A: 野口衣織の tocco closet 活動が登録されている");
  assertEqual(tocco.memberId, "noguchi-iori", "A: memberId が野口衣織");
  assertEqual(tocco.startDate, "2026-09-30", "A: 公式発表・公開日 2026-09-30 が基準日");
  assertEqual(tocco.type, "model", "A: 種別はモデル");
  assertEqual(tocco.title.includes("tocco closet") && tocco.title.includes("2026 AW"), true, "A: タイトルにブランド名とコレクション名が入る");

  // ---- B. 大場花菜に 2026-09-30 の REDYAZEL 項目がある ----
  const redyazel = findActivity("oba-redyazel");
  assertEqual(redyazel !== null, true, "B: 大場花菜の REDYAZEL 活動が登録されている");
  assertEqual(redyazel.memberId, "oba-hana", "B: memberId が大場花菜");
  assertEqual(redyazel.startDate, "2026-09-30", "B: 公式発表日 2026-09-30 が基準日");
  assertEqual(redyazel.type, "model", "B: 種別はモデル");
  assertEqual(redyazel.title.includes("REDYAZEL") && redyazel.title.includes("Azely"), true, "B: タイトルにブランド名とコレクション名が入る");

  // ---- C. 両方のリンクが「本人が掲載されている公式ページ」そのもの ----
  assertEqual(
    tocco.url,
    "https://www.tocco-closet.co.jp/catalog/20260930/20260930_sp.html",
    "C: tocco closet は本人掲載のWEBカタログ本体へ直接飛ぶ（ブランドのトップページや＝LOVEニュースではない）"
  );
  assertEqual(
    redyazel.url,
    "https://www.burnedestrose.com/shop/e/e260930Ra/",
    "C: REDYAZEL は本人掲載の特設ページへ直接飛ぶ"
  );
  [tocco, redyazel].forEach((activity) => {
    assertEqual(activity.url.startsWith("https://"), true, `C: ${activity.id} の主リンクは https`);
    assertEqual(activity.url.includes("equal-love.jp"), false, `C: ${activity.id} の主リンクは＝LOVEニュースではない`);
    assertEqual(activity.sourceType, "official", `C: ${activity.id} は公式情報として登録`);
    assertEqual(activity.sourceUrls.some((url) => url.includes("equal-love.jp/news/detail/")), true, `C: ${activity.id} は＝LOVE公式ニュースを根拠に持つ`);
  });

  // ---- D／E／F. 全メンバーで活動一覧が日付降順（新しいものが一番上・古いものが一番下） ----
  let memberWithActivities = 0;
  MEMBERS.forEach((member) => {
    const activities = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, member.id));
    if (activities.length === 0) return;
    memberWithActivities += 1;
    // 2026-10-04改訂：グループ順位（継続中→年次/不定期→終了）が最優先。その中で日付の新しい順、日付不明は各グループ末尾。
    const ranks = activities.map((activity) => getActivityGroupRank(activity));
    assertEqual(ranks, [...ranks].sort((a, b) => a - b), `D: ${member.name} は継続中→年次/不定期→終了の順に並ぶ`);
    [0, 1, 2].forEach((rank) => {
      const dates = activities.filter((activity) => getActivityGroupRank(activity) === rank).map((activity) => getActivitySortDate(activity));
      const dated = dates.filter((date) => date !== null);
      assertEqual(dated, [...dated].sort().reverse(), `D/E/F: ${member.name} のグループ${rank}は日付の新しい順`);
      const firstNullIndex = dates.indexOf(null);
      assertEqual(
        firstNullIndex === -1 || dates.slice(firstNullIndex).every((date) => date === null),
        true,
        `D: ${member.name} のグループ${rank}は日付不明の活動が末尾にまとまる`
      );
    });
  });
  assertEqual(memberWithActivities > 0, true, "D: 活動を持つメンバーが存在する（テストが空振りしていない）");

  // 今回追加した2件が、それぞれのメンバーの先頭（＝一番新しい）に来る
  const noguchiSorted = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "noguchi-iori"));
  // 【2026-10-28】公開予定の映画『GROTESQQQUE』（2026-11-06、開始予定）が加わったため、tocco closet は継続中で2番目
  // 【2026-12-05 v438】映画は 2026-11-06 に公開された（公式 SCHEDULE 11691・作品公式）ので「過去の活動」（PAST・終了日＝公開日）に直した。
  // 継続中の先頭は tocco closet に戻り、映画は継続中より下（過去の活動の並び）に出る
  assertEqual(noguchiSorted[0].id, "noguchi-tocco-closet", "E: 野口衣織は 2026-09-30 の tocco closet が一番上（公開済みの映画は過去の活動へ）");
  assertEqual(noguchiSorted.findIndex((activity) => activity.id === "noguchi-movie-grotesqque") > 0, true, "E: 公開済みの映画『GROTESQQQUE』は消さずに、先頭より下に残る");
  const obaSorted = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "oba-hana"));
  // 2026-10-02：さいたま観光大使（2026-10-01）が加わったため、REDYAZEL（2026-09-30）は2番目になる
  // 2026-10-23：放送開始予定の「はなまる！」（2026-11-01）が先頭に加わったため、REDYAZELは3番目
  assertEqual(obaSorted[2].id, "oba-redyazel", "E: 大場花菜は 2026-09-30 の REDYAZEL が（はなまる！・さいたま観光大使の次の）3番目");
  assertEqual(
    obaSorted.map((activity) => activity.id),
    // 2026-10-27：開始日未確認の継続中連載「咲かせて！クリエイティ部」が加わった（日付の無い活動は継続中グループの末尾）
    // 2026-10-28：クリエイティ部に公式で確認できた最も古い連載中の時点（2023-02-15）を入れた（並びは変わらない）
    // 2026-12-24 v463 info11：歌の無い個人イベント「はなコミ！」発売記念イベント（1回きり・2026-08-07）が加わった
    // （1回きりは終了・過去と同じ下の方で日付の新しい順。連載の終了 2026-03-30 より新しいので、その上）
    // 2026-12-26 v466 info13：野口衣織と出たドラマ「ヤンテン」（終了・2026-07-01〜07-15。大場花菜は relatedMemberIds）が加わった
    // （終了・過去の中で日付の新しい順。2026-08-07 の個人イベントより古く、連載の終了 2026-03-30 より新しいので、その間）
    ["oba-nack5-hanamaru", "oba-saitama-tourism-ambassador", "oba-redyazel", "oba-artistspoken", "oba-ex-taishu-creative-bu", "oba-hanakomi-release-event-2026", "noguchi-drama-yanten", "oba-manga"],
    "F: 大場花菜は 継続中（2026-10-01 → 2026-09-30 → 2024-06-14 → 2023-02-15）→ 1回きり（2026-08-07 の個人イベント）→ 終了（ヤンテン・はなコミ！）の順"
  );

  // 【2026-10-28追加】公式ニュース再調査で追加・統合した活動
  const handInHand = findActivity("morohashi-hand-in-hand");
  assertEqual(
    [handInHand?.memberId, handInHand?.type, handInHand?.status, handInHand?.startDate, handInHand?.sourceType],
    ["morohashi-sana", "radio", ACTIVITY_STATUS.ONGOING, "2023-08-18", "official"],
    "N: 諸橋沙夏の TOKYO FM「Hand in Hand」現地取材（2023-08-18〜・継続中・公式出典）"
  );
  const honeyCinnamon = findActivity("otani-honeycinnamon");
  assertEqual(
    [honeyCinnamon?.memberId, honeyCinnamon?.type, honeyCinnamon?.status, honeyCinnamon?.startDate, honeyCinnamon?.endDate],
    ["otani-emiri", "model", ACTIVITY_STATUS.UNKNOWN, "2018-06-05", null],
    "N: 大谷映美里の HoneyCinnamon コレクションモデル（2018-06-05〜、終了の告知が無いので現況不明）"
  );
  assertEqual(honeyCinnamon.sourceUrls.every((url) => url.startsWith("https://equal-love.jp/news/detail/")), true, "N: HoneyCinnamon の出典は全て＝LOVE公式ニュース");
  assertEqual(findActivity("saito-kiara-stage"), null, "N: 駅メモ！の重複カード（saito-kiara-stage）は削除され、VOICE側にまとめている");
  assertEqual(findActivity("saito-suyunn-model")?.status, ACTIVITY_STATUS.ONGOING, "N: 齋藤樹愛羅の Suyunn は2026年9月の起用を公式で確認して継続中");
  assertEqual(findActivity("noguchi-nijitsu")?.startDate, "2020-05-01", "N: 二次元領域拡大通信は公式2864の「5/1(金)より」が開始日");

  // 旧仕様（status優先）なら上に来ていた継続中の古い活動が、新しい活動より下になる
  const otaniSorted = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "otani-emiri"));
  const otaniIds = otaniSorted.map((activity) => activity.id);
  assertEqual(
    otaniIds.indexOf("otani-jins-midface") < otaniIds.indexOf("otani-rose-muse"),
    true,
    "E: 2026年の新しい活動が、priority付きの2022年の活動より上に来る（日付が主キー）"
  );
  const takamatsuIds = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "takamatsu-hitomi")).map((a) => a.id);
  // 【2026-11-03】期間中の期間限定（めざましテレビ 11月のプレゼンター）は継続中と同じ上の並びで、開始日が新しいので一番上。その次が Heather
  assertEqual(takamatsuIds.filter((id) => findActivity(id)?.status !== ACTIVITY_STATUS.LIMITED)[0], "takamatsu-heather", "E: 髙松瞳は（期間限定を除くと）2026-09-04 の Heather が一番上");
  // 【2026-10-28】過去の活動「京美人Award Season3」応援アンバサダー（2024-08-23）が加わったため、終了グループは
  // 始球式（2025-09-22）→ 京美人Award（2024-08-23）の順で一番下に並ぶ
  assertEqual(takamatsuIds.slice(-2), ["takamatsu-first-pitch", "takamatsu-kyobijin-award-s3"], "F: 終了済み（過去の活動）が一番下（その中も新しい順）");
  assertEqual(takamatsuIds.indexOf("takamatsu-hamburger-club") < takamatsuIds.indexOf("takamatsu-first-pitch"), true, "F: 日付不明の不定期活動でも、終了した活動より上");

  // グループ活動（ディスコグラフィ画面）も同じ関数で日付降順になる
  const groupSorted = sortActivitiesByDateDesc(GROUP_ACTIVITIES);
  const groupRanks = groupSorted.map((activity) => getActivityGroupRank(activity));
  assertEqual(groupRanks, [...groupRanks].sort((a, b) => a - b), "D: グループ活動一覧も継続中→終了の順");
  [0, 1, 2].forEach((rank) => {
    const dated = groupSorted.filter((activity) => getActivityGroupRank(activity) === rank).map((activity) => getActivitySortDate(activity)).filter((date) => date !== null);
    assertEqual(dated, [...dated].sort().reverse(), `D: グループ活動のグループ${rank}は日付の新しい順`);
  });

  // ---- G. 同日データでも安定した順序（何度並べ替えても同じ／priority→登録順） ----
  const sameDay = [
    { id: "x1", status: ACTIVITY_STATUS.ONGOING, startDate: "2026-09-30", endDate: null },
    { id: "x2", status: ACTIVITY_STATUS.ONGOING, startDate: "2026-09-30", endDate: null, priority: 1 },
    { id: "x3", status: ACTIVITY_STATUS.ONGOING, startDate: "2026-09-30", endDate: null },
  ];
  assertEqual(sortActivitiesByDateDesc(sameDay).map((a) => a.id), ["x2", "x1", "x3"], "G: 同日は priority→登録順の決定的な並び");
  assertEqual(
    sortActivitiesByDateDesc(sortActivitiesByDateDesc(sameDay)).map((a) => a.id),
    ["x2", "x1", "x3"],
    "G: 何度並べ替えても順番が変わらない（再描画で入れ替わらない）"
  );
  assertEqual(
    sortActivitiesByDateDesc(MEMBER_ACTIVITIES).map((a) => a.id),
    sortActivitiesByDateDesc(MEMBER_ACTIVITIES).map((a) => a.id),
    "G: 実データでも並びが毎回同じ"
  );

  // ---- H. 不正日付・欠損があっても壊れない ----
  assertEqual(getActivitySortDate({ startDate: "2026-09-30" }), "2026-09-30", "H: 正常な日付はそのまま基準日になる");
  assertEqual(getActivitySortDate({ status: ACTIVITY_STATUS.ENDED, startDate: "2026-09-30", endDate: "2026-10-05" }), "2026-10-05", "H: 終了した活動は終了日が基準日");
  assertEqual(getActivitySortDate({ status: ACTIVITY_STATUS.ONGOING, startDate: "2026-09-30", endDate: "2028-03-31" }), "2026-09-30", "H: 継続中は開始日が基準日（任期満了日などの未来のendDateは使わない）");
  assertEqual(getActivitySortDate({ startDate: null, endDate: null }), null, "H: 日付が無ければ null");
  assertEqual(getActivitySortDate({ startDate: "2026/09/30" }), null, "H: YYYY/MM/DD 表記は不正として null（並びを壊さない）");
  assertEqual(getActivitySortDate({ startDate: "2026-02-31" }), null, "H: 存在しない日付は null");
  assertEqual(getActivitySortDate({ startDate: "" }), null, "H: 空文字は null");
  assertEqual(getActivitySortDate({ startDate: 20260930 }), null, "H: 数値は null");
  assertEqual(getActivitySortDate(null), null, "H: 活動自体が無くても落ちない");
  const broken = [
    { id: "b1", status: ACTIVITY_STATUS.ONGOING, startDate: "2026-01-01", endDate: null },
    { id: "b2", status: ACTIVITY_STATUS.ONGOING, startDate: "こわれた日付", endDate: null },
    { id: "b3", status: ACTIVITY_STATUS.PAST, startDate: null, endDate: "2026-05-05" },
  ];
  assertEqual(sortActivitiesByDateDesc(broken).map((a) => a.id), ["b1", "b2", "b3"], "H: 壊れた日付が混ざっても例外にならず、継続中の末尾・終了の上にまとまる");

  // ---- 全データの日付監査（書式・欠損・未来日・重複ID） ----
  const ids = MEMBER_ACTIVITIES.map((activity) => activity.id);
  assertEqual(new Set(ids).size, ids.length, "監査: 活動IDに重複が無い");
  const badDates = [];
  const futureDates = [];
  // 2026-10-02：基準日を更新。終了日(endDate)だけは「任期の満了日」など未来の予定日が正しい場合があるため対象外にする
  //（開始日・確認日が未来なら入力ミスの疑い）。
  // 基準日は「実行した日（日本時間）」。以前は固定日付だったため、新しい確認日を入れるたびに更新が必要だった。
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  [...MEMBER_ACTIVITIES, ...GROUP_ACTIVITIES].forEach((activity) => {
    ["startDate", "endDate", "lastVerifiedDate"].forEach((key) => {
      const value = activity[key];
      if (value === null || value === undefined) return;
      if (typeof value !== "string" || !DATE_PATTERN.test(value)) badDates.push(`${activity.id}.${key}=${value}`);
      // 開始予定（UPCOMING）の活動は、公式に発表済みの未来の開始日を持つのが正しいので開始日を対象外にする
      // 【2026-11-03】期間限定（LIMITED）・単発（SINGLE）も、公式に発表済みの日付（例：11月のプレゼンター・11/14のコンサート）を持てる
      else if (key !== "endDate" && !(key === "startDate" && [ACTIVITY_STATUS.UPCOMING, ACTIVITY_STATUS.LIMITED, ACTIVITY_STATUS.SINGLE].includes(activity.status)) && value > today) futureDates.push(`${activity.id}.${key}=${value}`);
    });
    if (activity.startDate && activity.endDate) {
      assertEqual(activity.startDate <= activity.endDate, true, `監査: ${activity.id} は開始日 ≦ 終了日`);
    }
  });
  assertEqual(badDates, [], "監査: 日付は全て YYYY-MM-DD 形式（YYYY/MM/DD 等の混在なし）");
  assertEqual(futureDates, [], "監査: 未来日付の誤入力が無い");

  // ---- K. 外部リンクの体裁（全活動） ----
  const badLinks = [];
  MEMBER_ACTIVITIES.forEach((activity) => {
    const urls = [activity.url, ...(activity.links ?? []).map((link) => link.url), ...(activity.sourceUrls ?? [])].filter(Boolean);
    urls.forEach((url) => {
      if (!/^https:\/\//.test(url)) badLinks.push(`${activity.id}: ${url}`);
    });
  });
  assertEqual(badLinks, [], "K: 全てのリンクが https で始まる");
}

// ---- I／J／K／L. 実DOM：カードの体裁・375px でのはみ出し・外部リンク属性 ----
export function runMemberActivityCardLayoutTests() {
  const container = document.createElement("div");
  container.className = "activity-list";
  container.style.cssText = "position:absolute;left:-9999px;top:0;width:375px;box-sizing:border-box;";
  document.body.appendChild(container);
  try {
    const noguchi = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "noguchi-iori"));
    const oba = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "oba-hana"));
    [...noguchi, ...oba].forEach((activity) => container.appendChild(buildActivityCard(activity)));

    const cards = [...container.querySelectorAll(".activity-card")];
    assertEqual(cards.length, noguchi.length + oba.length, "I: 既存UIのまま全活動のカードが作られる");
    assertEqual(container.scrollWidth <= container.clientWidth + 1, true, "J: 375px 幅で横にはみ出さない");
    assertEqual(cards.every((card) => card.scrollWidth <= card.clientWidth + 1), true, "J: 各カードも横にはみ出さない");

    // 【2026-10-28】公開予定の映画『GROTESQQQUE』（2026-11-06、開始予定）が継続中グループの先頭に加わったため、tocco closet は2番目
    // 【2026-12-05 v438】映画は公開済み（過去の活動）になったので、tocco closet が先頭に戻った
    const toccoCard = cards[0];
    assertEqual(toccoCard.textContent.includes("tocco closet"), true, "I: 野口衣織の先頭のカードが tocco closet");
    assertEqual(cards.slice(1, noguchi.length).some((card) => card.textContent.includes("GROTESQQQUE")), true, "I: 公開済みの映画『GROTESQQQUE』のカードも残っている");
    const links = [...container.querySelectorAll("a")];
    const toccoLink = links.find((link) => link.href.includes("tocco-closet.co.jp"));
    const redyazelLink = links.find((link) => link.href.includes("burnedestrose.com"));
    assertEqual(toccoLink?.href, "https://www.tocco-closet.co.jp/catalog/20260930/20260930_sp.html", "K: tocco closet のリンク先がカタログ本体");
    assertEqual(redyazelLink?.href, "https://www.burnedestrose.com/shop/e/e260930Ra/", "K: REDYAZEL のリンク先が特設ページ");
    [toccoLink, redyazelLink].forEach((link) => {
      assertEqual(link.target, "_blank", "K: 外部リンクは新しいタブで開く");
      assertEqual(link.rel.includes("noopener") && link.rel.includes("noreferrer"), true, "K: rel=noopener noreferrer が付く");
    });
  } finally {
    container.remove();
  }
}

// 【2026-10-02追加】大場花菜「さいたま観光大使」（さいたま市公式発表 2026-10-01）の回帰テスト。
export function runSaitamaAmbassadorTests() {
  const activity = findActivity("oba-saitama-tourism-ambassador");
  assertEqual(activity !== null, true, "S: さいたま観光大使が登録されている");
  assertEqual(activity.memberId, "oba-hana", "S: 大場花菜の活動");
  assertEqual(activity.type, "ambassador", "S: 種別は観光大使（汎用のAMBASSADOR）");
  assertEqual(activity.status, ACTIVITY_STATUS.ONGOING, "S: 継続中");
  assertEqual([activity.startDate, activity.endDate], ["2026-10-01", "2028-03-31"], "S: 就任日と任期末が公式どおり");
  assertEqual(activity.url, "https://www.city.saitama.lg.jp/006/014/008/003/015/007/p133595.html", "S: 主リンクは就任発表ページ");
  assertEqual(activity.sourceType, "official", "S: 公式情報");

  const sorted = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "oba-hana"));
  // 2026-10-23：開始予定の「はなまる！」（2026-11-01）が先頭に加わった。さいたま観光大使は継続中で開始日が最も新しいので2番目
  assertEqual(sorted[1].id, "oba-saitama-tourism-ambassador", "S: 大場花菜の活動一覧で、はなまる！（開始予定）の次");
  assertEqual(sorted[2].id, "oba-redyazel", "S: その次はREDYAZEL（既存の並びを壊さない）");
  assertEqual(sorted.some((entry) => entry.id === "oba-manga") && sorted.some((entry) => entry.id === "oba-artistspoken"), true, "S: はなコミ！・イマフレランチも残っている");

  const container = document.createElement("div");
  container.style.cssText = "position:absolute;left:-9999px;top:0;width:375px;box-sizing:border-box;";
  const card = buildActivityCard(activity);
  container.appendChild(card);
  document.body.appendChild(container);
  try {
    assertEqual(card.querySelector(".activity-card-type").textContent, "観光・PR大使", "S: タグ「観光・PR大使」");
    assertEqual(card.querySelector(".activity-card-status").textContent, "継続中", "S: タグ「継続中」");
    assertEqual(card.querySelector(".activity-card-status").classList.contains("is-ongoing"), true, "S: 継続中は既存の緑タグ");
    const link = card.querySelector("a");
    assertEqual([link.textContent, link.target, link.rel.includes("noopener")], ["公式ページ", "_blank", true], "S: 「公式ページ」ボタンが別タブで開く");
    assertEqual(card.textContent.includes("2028年3月31日まで"), true, "S: 任期が説明文にある");
    assertEqual(container.scrollWidth <= container.clientWidth + 1, true, "S: 375px幅で横にはみ出さない");
  } finally {
    container.remove();
  }
}

// 【2026-10-02追加】齋藤樹愛羅「とちぎ未来大使」（栃木県公式名簿・令和8年3月31日現在で確認）の回帰テスト。
export function runTochigiAmbassadorTests() {
  const activity = findActivity("saito-tochigi-future-ambassador");
  assertEqual(activity !== null, true, "T: とちぎ未来大使が登録されている");
  assertEqual(activity.memberId, "saito-kiara", "T: 齋藤樹愛羅の活動");
  assertEqual(activity.type, "ambassador", "T: さいたま観光大使と同じ汎用種別AMBASSADOR");
  assertEqual(activity.status, ACTIVITY_STATUS.ONGOING, "T: 継続中");
  assertEqual([activity.startDate, activity.endDate], ["2024-04-17", null], "T: 就任日は2024-04-17、終了日なし");
  assertEqual(activity.description.includes("2024年4月17日") && activity.description.includes("とちぎ＝LOVE♡") && activity.description.includes("とちブラ"), true, "T: 就任日・担当名・とちブラが説明文にある");
  assertEqual(activity.links[0].url, "https://www.pref.tochigi.lg.jp/c05/pref/kihon/sonota/1285545941380.html", "T: 主リンクは栃木県公式のとちぎ未来大使ページ");
  assertEqual(activity.links.every((link) => link.url.startsWith("https://www.pref.tochigi.lg.jp/")), true, "T: リンクは全て栃木県公式");
  assertEqual(activity.type !== "stage" && activity.type !== "voice", true, "T: STAGE/VOICEの種別ではない（個人活動・レギュラー企画の扱い）");

  const container = document.createElement("div");
  container.style.cssText = "position:absolute;left:-9999px;top:0;width:375px;box-sizing:border-box;";
  const card = buildActivityCard(activity);
  container.appendChild(card);
  document.body.appendChild(container);
  try {
    assertEqual(card.querySelector(".activity-card-type").textContent, "観光・PR大使", "T: さいたま観光大使と同じタグ「観光・PR大使」");
    assertEqual(card.querySelector(".activity-card-status").textContent, "継続中", "T: 「継続中」");
    assertEqual(card.querySelector(".activity-card-status").classList.contains("is-ongoing"), true, "T: 既存の緑タグ");
    const anchors = [...card.querySelectorAll("a")];
    assertEqual(anchors.length, 2, "T: ボタンは2つ");
    assertEqual(anchors.every((link) => link.target === "_blank" && link.rel.includes("noopener")), true, "T: 別タブ・安全属性");
    assertEqual(container.scrollWidth <= container.clientWidth + 1, true, "T: 375px幅で横にはみ出さない");
  } finally {
    container.remove();
  }
  const ids = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "saito-kiara")).map((entry) => entry.id);
  assertEqual(ids.indexOf("saito-kiara-berippichi-radio") < ids.indexOf("saito-tochigi-future-ambassador"), true, "T: 2026年開始のラジオより下（日付降順）");
  assertEqual(ids.indexOf("saito-tochigi-future-ambassador") < ids.indexOf("saito-sasaki-einstein-tv"), true, "T: 2022年開始のTVより上（日付降順）");
}

// 【2026-10-04追加】大谷映美里「アッパレやってまーす！～土曜日です～」2026年10月3日放送で卒業（終了表示）の回帰テスト。
export function runOtaniAppareGraduationTests() {
  const activity = findActivity("otani-appare-saturday-radio");
  assertEqual(activity !== null, true, "U: アッパレ土曜日のカードが残っている（削除していない）");
  assertEqual(activity.status, ACTIVITY_STATUS.ENDED, "U: 継続中ではなく終了");
  assertEqual(activity.endDate, "2026-10-03", "U: 終了日は2026年10月3日放送");
  assertEqual(activity.description.includes("2026年10月3日放送をもって卒業"), true, "U: 説明文に卒業日");
  assertEqual(/理由|改編|ため/.test(activity.description), false, "U: 推測の卒業理由を書いていない");
  assertEqual(activity.links.map((link) => link.url), ["https://www.mbs1179.com/yaru/"], "U: 番組公式URLが残っている");
  assertEqual(activity.links[0].label, "番組公式ページ", "U: ボタンは「番組公式ページ」");

  const container = document.createElement("div");
  container.style.cssText = "position:absolute;left:-9999px;top:0;width:375px;box-sizing:border-box;";
  const card = buildActivityCard(activity);
  container.appendChild(card);
  document.body.appendChild(container);
  try {
    assertEqual(card.querySelector(".activity-card-type").textContent, "ラジオ", "U: タグ「ラジオ」");
    assertEqual(card.querySelector(".activity-card-status").textContent, "終了", "U: タグ「終了」");
    assertEqual(card.querySelector(".activity-card-status").classList.contains("is-ended"), true, "U: 既存の終了タグの見た目");
    const link = card.querySelector("a");
    assertEqual([link.target, link.rel.includes("noopener")], ["_blank", true], "U: 別タブ・安全属性");
    assertEqual(container.scrollWidth <= container.clientWidth + 1, true, "U: 375px幅で横にはみ出さない");
  } finally {
    container.remove();
  }
  const otani = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "otani-emiri"));
  const otaniIds = otani.map((entry) => entry.id);
  // 【2026-10-27】大谷映美里に終了済みの活動（ラヴィット！2024・写真集）が加わったため、アッパレは末尾ではなく
  // 「継続中の活動すべてより下で、終了グループの先頭（終了日が一番新しい）」であることを確かめる
  const appareIndex = otaniIds.indexOf("otani-appare-saturday-radio");
  // 【v463 統合】info11 の個人イベント（サイン会・トーク。status "single"＝1日だけの、終わった催し）も終了グループに入る（getActivityGroupRank が 2）
  const endedStatuses = ["ended", "past", "single"];
  assertEqual(
    otani.slice(0, appareIndex).every((entry) => !endedStatuses.includes(entry.status)) &&
      otani.slice(appareIndex + 1).every((entry) => endedStatuses.includes(entry.status)),
    true,
    "U: 終了したアッパレは継続中の活動より下（終了グループの先頭）"
  );
  assertEqual(otaniIds.indexOf("otani-jins-midface") < otaniIds.indexOf("otani-appare-saturday-radio"), true, "U: JINS（継続中）がアッパレ（終了）より上");
  assertEqual(otani.some((entry) => entry.id === "otani-jins-midface") && otani.some((entry) => entry.id === "otani-rose-muse"), true, "U: ほかの大谷映美里の活動カードは残っている");
}

// 【2026-10-10追加】齋藤樹愛羅「MeloRia（メロリア）イメージモデル」（＝LOVE公式NEWS 2026-10-09）の回帰テスト。
export function runMeloRiaImageModelTests() {
  const activity = findActivity("saito-meloria-image-model");
  assertEqual(activity !== null, true, "M: MeloRiaイメージモデルが登録されている");
  assertEqual(activity.memberId, "saito-kiara", "M: 齋藤樹愛羅の活動");
  assertEqual(activity.type, "model", "M: 種別はモデル");
  assertEqual(activity.status, ACTIVITY_STATUS.ONGOING, "M: 継続中");
  assertEqual([activity.startDate, activity.endDate], ["2026-10-09", null], "M: 発表日（開始日）は2026-10-09、終了日なし");
  assertEqual(activity.title.includes("MeloRia") && activity.title.includes("メロリア"), true, "M: ブランド名の表記");
  assertEqual(
    ["2026年10月9日", "MeloRia", "イメージモデルに就任", "2026年10月21日（水）12:00", "全6色", "瞳に魔法、心にティアラ"].every((text) => activity.description.includes(text)),
    true,
    "M: 説明文に発表日・ブランド名・就任・発売日時・全6色・コンセプト"
  );
  assertEqual(activity.links.map((link) => link.url), ["https://www.meloria.jp/", "https://equal-love.jp/news/detail/12240"], "M: リンクはブランド公式と＝LOVE公式NEWS");
  assertEqual(activity.sourceType, "official", "M: 公式情報");

  const ids = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "saito-kiara")).map((entry) => entry.id);
  assertEqual(ids.indexOf("saito-meloria-image-model") < ids.indexOf("saito-tochigi-future-ambassador"), true, "M: 共通ソートで、とちぎ未来大使（2024開始）より上");
  assertEqual(ids.indexOf("saito-meloria-image-model") < ids.indexOf("saito-sasaki-einstein-tv"), true, "M: テレビ朝日の番組（2022開始）より上");
  assertEqual(ids.indexOf("saito-meloria-image-model") > ids.indexOf("saito-kiara-berippichi-radio") || ids.indexOf("saito-meloria-image-model") === 0, true, "M: 位置は開始日の順（手動固定ではない）");
  assertEqual(ids[0], "saito-meloria-image-model", "M: 継続中で最も新しいため一番上");

  // 終了に変えるだけで終了グループへ自動移動する（今後の終了発表への備え）
  const ended = { ...activity, status: ACTIVITY_STATUS.ENDED, endDate: "2027-03-31" };
  const moved = sortActivitiesByDateDesc(getMemberActivities(MEMBER_ACTIVITIES, "saito-kiara").map((entry) => (entry.id === activity.id ? ended : entry))).map((entry) => entry.id);
  assertEqual(moved.indexOf("saito-meloria-image-model") > moved.indexOf("saito-tochigi-future-ambassador"), true, "M: 終了にするととちぎ未来大使（継続中）より下へ移る");

  const container = document.createElement("div");
  container.style.cssText = "position:absolute;left:-9999px;top:0;width:375px;box-sizing:border-box;";
  const card = buildActivityCard(activity);
  container.appendChild(card);
  document.body.appendChild(container);
  try {
    assertEqual(card.querySelector(".activity-card-type").textContent, "モデル", "M: タグ「モデル」");
    assertEqual(card.querySelector(".activity-card-status").textContent, "継続中", "M: タグ「継続中」");
    assertEqual(card.querySelector(".activity-card-status").classList.contains("is-ongoing"), true, "M: 既存の緑タグ");
    const anchors = [...card.querySelectorAll("a")];
    assertEqual(anchors.map((link) => link.textContent), ["ブランド公式サイト", "＝LOVE公式情報"], "M: ボタン2つ");
    assertEqual(anchors.every((link) => link.target === "_blank" && link.rel.includes("noopener")), true, "M: 別タブ・安全属性");
    assertEqual(container.scrollWidth <= container.clientWidth + 1, true, "M: 375px幅で横にはみ出さない");
  } finally {
    container.remove();
  }
}
