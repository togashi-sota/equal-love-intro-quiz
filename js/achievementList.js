// 称号一覧モーダルを担当するファイル（js/titleList.js時代の後継）。
// 開閉ロジック（開く入口・×ボタン・背景クリック・Escキー）はこのファイルにまとめ、
// main.jsは初期化時にinitAchievementListModal()を1回呼ぶだけでよい。
//
// 旧システムと違い、未取得の称号も名前・条件を最初から隠さず表示する（本人指示：
// 「称号は、最初から一覧にすべて表示してください」「説明文も常に読めるようにしてください」）。
// 未取得／取得済みの違いは、CSS側の見た目（グレー・鍵アイコン vs 発光・カラー）だけで表現する。
import { getAchievementListSnapshot } from "./achievementProgress.js";
import { getAchievementById } from "./achievementDefinitions.js";
import { buildAchievementIconMedal, buildLockedAchievementIconMedal } from "./achievementIcons.js";
import { computeBestSpeedProgress, buildSpeedProgressBestBlock } from "./speedAchievementProgress.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
// 【v472 titles・本人の依頼 2026-12-28 §6〜§8】モードごとの称号・［この称号に挑戦する］（DOM を使わない部分）
import {
  MODE_TITLE_GROUPS,
  getModeTitleIds,
  buildTitleChallengePreset,
  resolveDefaultTitleGroup,
  summarizeTitleChallenge,
  findNextTitleGoal,
  MODE_TITLE_GROUP_NOTES,
  getModeTitleTopGoal,
  findTopGoalLabel,
} from "./titleChallenge.js";

// 速度称号（電光石火・メロディアス）だけ、カードにベスト平均タイム・残り秒数を追加表示する。
const SPEED_ACHIEVEMENT_IDS = new Set(["lightning_fast", "melody_ace"]);

// 【2026-08-14改訂・本人指示】17称号・3カテゴリーへ再編。growthは既存の高難度称号より
// 手前にある最初の成長ステップという位置づけのため、一覧の先頭に置く。
const CATEGORY_ORDER = ["growth", "masterPath", "backChallenge"];
const CATEGORY_LABELS = {
  growth: "🌱 ステップアップ",
  masterPath: "👑 ＝LOVEマスターへの道",
  backChallenge: "💎 裏チャレンジ",
};

// 成長段階系5系統（イントロ／アウトロ／シャッフル／リリック／一瞬チャレンジ）。
// 【2026-08-30再改訂・本人指示③】マスター段階まで通常のステップアップ称号と横並びになると
// 見分けづらいという指摘を受け、イントロ／アウトロ／シャッフル／リリックの4系統は
// 「ビギナー→チャレンジャー→エース」の3段階だけをここに残し、マスター段階は下の
// MASTER_TIER_SERIES（専用の「マスター称号」ブロック）へ切り出した。
// 【2026-11-XX改訂・本人指示：称号一覧の再監査】一瞬チャレンジ系だけ、一瞬マスターが
// ＝LOVEマスターの構成要素に含まれないという理由で、これまで例外的に4段階のままこの一覧
// （4列の小さいトロフィーカード）に残していた。しかし「高難度マスター称号は小さいカードに
// 押し込まず、1称号＝1カードで詳しい挑戦条件まで読めるようにしてほしい」という指示により、
// 一瞬マスターも他4系統のマスターと全く同じ扱い（下のMASTER_TIER_SERIES、1称号＝1枚の
// 詳細カード）へ揃えた。＝LOVEマスターの構成要素かどうかという判定ロジック自体
// （js/achievementDefinitions.jsのequal_love_masterのcompositeOf）は一切変更していない
// （一瞬マスターはこれまでどおり＝LOVEマスターの構成要素には含まれない）。
// マスター段階（no_miss_master等）はcategoryとしては従来どおり"masterPath"のままだが
// （fanProfileCard.jsの代表称号タグ表示等、他の場所がcategory:"masterPath"を前提にしている
// ため、既存データ・既存ロジックへの影響を避けてcategory自体は変更しない）、この一覧表示だけは
// GROWTH_SERIES／MASTER_TIER_SERIESのtierIds（idそのもの）を唯一の情報源として、
// どちらのブロックに表示するかを決める（category値では判定しない）。
export const GROWTH_SERIES = [
  {
    label: "🎧 イントロ系",
    tierIds: ["intro_beginner", "intro_challenger", "intro_ace"],
    tierLabels: ["5問", "10問", "20問"],
  },
  {
    label: "🎬 アウトロ系",
    tierIds: ["outro_beginner", "outro_challenger", "outro_ace"],
    tierLabels: ["5問", "10問", "20問"],
  },
  {
    label: "🔀 シャッフル系",
    tierIds: ["shuffle_beginner", "shuffle_challenger", "shuffle_ace"],
    tierLabels: ["5問", "10問", "20問"],
  },
  {
    label: "🎤 リリック系",
    tierIds: ["lyric_beginner", "lyric_challenger", "lyric_ace"],
    tierLabels: ["5問", "10問", "20問"],
  },
  {
    label: "⚡ 一瞬チャレンジ系",
    tierIds: ["instant_beginner", "instant_challenger", "instant_ace"],
    // 【v472 titles】条件を「以上・以下」にしたので、カードの見出しも最低の条件にする（一瞬エースは 0.5秒・全曲へ）
    tierLabels: ["1.5秒・4択・3問〜", "1秒・4択・5問〜", "0.5秒・10択・全曲"],
    // 【v475 titles・§2】この系統の最高の目標（一瞬マスター）はマスター称号の欄にあるので、行の下に1行で案内する
    topGoalGroupKey: "instantChallenge",
  },
];
// 上記5系統、計16個のidの集合。masterPath カテゴリーの通常グリッド（renderAchievementList）
// から、この集合に含まれるidを除外するために使う（二重表示防止）。
const GROWTH_TIER_ID_SET = new Set(GROWTH_SERIES.flatMap((series) => series.tierIds));

// 【2026-08-30新設・本人指示③→2026-11-XX改訂・本人指示：称号一覧の再監査】
// 「マスター称号」＝「＝LOVEマスターへの道」専用ブロック。以前はここを4列の小さい
// トロフィーカード（buildGrowthBadgeCard、挑戦条件の箇条書きは非表示）で並べていたが、
// 「高難度マスター称号は1称号＝1カードで、挑戦条件を1つずつ読めるように」という指示を
// 受け、buildAchievementCard（挑戦条件チェックリスト付きの通常カード）を1称号ずつ縦に
// 並べる形へ変更した。一瞬マスターも、他4系統のマスターと全く同じ扱いへ揃えてここに含めた
// （GROWTH_SERIES側の一瞬チャレンジ系からは外し、二重表示を防いでいる）。
const MASTER_TIER_SERIES = [
  { id: "no_miss_master", label: "🎧 イントロ" },
  { id: "outro_master", label: "🎬 アウトロ" },
  { id: "full_chorus_master", label: "🔀 シャッフル" },
  { id: "song_master", label: "🎤 リリック" },
  { id: "instant_master", label: "⚡ 一瞬チャレンジ" },
];
const MASTER_PATH_ID_SET = new Set([...MASTER_TIER_SERIES.map((series) => series.id), "equal_love_master"]);

// 【2026-11-XX新設・本人指示22：推しアイコンに特別バッジが付く3称号だけ、未取得のうちから
// バッジの形（見た目）をプレビューできるようにする】js/oshiBadge.jsのgetOshiBadgeState()が
// 見る3つの称号idと完全に一致させている（=特別バッジの対象そのものを二重管理しない）。
export const SPECIAL_BADGE_ACHIEVEMENT_IDS = new Set(["no_miss_master", "equal_love_master", "equal_love_complete"]);

let elements = null;

function isModalOpen() {
  return elements !== null && !elements.overlay.hidden;
}

// groupKey（js/titleChallenge.js の MODE_TITLE_GROUPS のキー）を渡すと、そのゲームの称号だけを開く。
// 渡さない（または入口のボタンのクリックのイベントが来る）ときは、今までどおり全称号の一覧。
function open(groupKey) {
  playSfx(SFX_EVENTS.UI_CLICK);
  if (typeof groupKey === "string" && MODE_TITLE_GROUPS[groupKey]) {
    renderModeTitleList(groupKey);
  } else {
    renderAchievementList();
  }
  elements.modalCard.scrollTop = 0;
  elements.overlay.hidden = false;
}

function close() {
  playSfx(SFX_EVENTS.UI_BACK);
  elements.overlay.hidden = true;
}

function handleKeydown(event) {
  if (event.key !== "Escape") return;
  if (!isModalOpen()) return;
  close();
}

function handleOverlayClick(event) {
  if (event.target !== elements.overlay) return;
  close();
}

// ISO日時文字列を、称号一覧に表示する短い日付表記へ変換する。壊れた値はnullを返す
// （呼び出し側で「取得済み」とだけ表示するフォールバックに使う）。
// 【v475b sync】時計が進んでいた端末で取った称号の、先の（未来の）日付は日付として出さない（「取得済み」と出す）。
//   保存されている取得日そのものは変えない（本人の依頼 v475b §1【取得日】：根拠の無い日付を作らない・元の記録を壊さない）
export function formatUnlockedDate(isoString, now = Date.now()) {
  if (typeof isoString !== "string") return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getTime() > now + 24 * 60 * 60 * 1000) return null;
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} 獲得`;
}

// 称号カード1件分を組み立てる。未取得でも名前・条件文は必ず表示する（本人指示）。
//
// entry.guidanceBadgeText（renderAchievementListが計算して詰める、UI専用の付加情報。
// 保存データにもachievementProgress.jsにも一切含めない）：
//   ・成長段階系（growth）のみ：系統（トリオ）ごとに、まだ何も取得していなければ先頭の
//     1件に「🔰 まずはここから」、1つ以上取得済みなら次の未取得1件に「→ 次の目標」バッジ。
// 称号名を「…」で省略しないでください（本人指示・2026-08-07）：長い称号名も2行まで
// 折り返して全文を表示し、カードの高さは内容に合わせて可変にする（固定height指定はしない）。
export function buildAchievementCard(entry) {
  const card = document.createElement("div");
  card.classList.add("achievement-card", entry.isUnlocked ? "is-unlocked" : "is-locked");
  // 【2026-08-14改訂】「複合称号かどうか」の判定を、表示カテゴリー名（category）ではなく
  // compositeOfの有無（compositeProgressの有無で判定できる）に切り替えた。categoryは
  // 今回の再編で「どのセクションに表示するか」だけの役割になり、composite専用の見た目
  // （王冠プレビュー等）とは独立させたため（本人指示：masterPath/backChallengeに
  // ＝LOVEマスター・＝LOVE完全制覇も含めつつ、特別な見た目は維持する）。
  const isComposite = entry.compositeProgress !== null;
  if (isComposite) {
    card.classList.add("achievement-card--composite");
  }
  card.dataset.achievementId = entry.id;

  const header = document.createElement("div");
  header.classList.add("achievement-card-header");
  // 推しアイコンに特別バッジが付く3称号（イントロマスター・＝LOVEマスター・＝LOVE完全制覇）は、
  // 未取得でもバッジの形をそのまま見せ、取得済みになったときだけ色と発光が解放されるようにする
  // （本人指示・2026-11-XX拡張：「取得前でも、手に入るバッジの見た目を確認できるように」。
  // 以前は複合称号〈＝LOVEマスター・＝LOVE完全制覇〉だけの特例だったが、イントロマスターも
  // 同じ特別バッジ対象のためこの一覧へ揃えた）。それ以外の称号は、これまでどおり未取得中は
  // 汎用の鍵アイコンにする。
  const showsLockedPreview = isComposite || SPECIAL_BADGE_ACHIEVEMENT_IDS.has(entry.id);
  if (showsLockedPreview) {
    header.appendChild(buildAchievementIconMedal(entry.iconKey, { locked: !entry.isUnlocked }));
  } else {
    header.appendChild(
      entry.isUnlocked ? buildAchievementIconMedal(entry.iconKey) : buildLockedAchievementIconMedal()
    );
  }

  const name = document.createElement("p");
  name.classList.add("achievement-card-name");
  name.textContent = entry.name;
  header.appendChild(name);
  card.appendChild(header);

  const condition = document.createElement("p");
  condition.classList.add("achievement-card-condition");
  condition.textContent = entry.conditionText;
  card.appendChild(condition);

  // 「挑戦条件」／「達成条件」の詳細箇条書き（本人指示・2026-08-14〜2026-08-15）。
  // マスター・裏称号の単体称号は「挑戦条件」の通常サイズ、成長段階系（growth）は
  // 「達成条件」というコンパクトな見出し・小さめのフォントで表示する（本人指示：
  // 「ステップアップ系はマスター系ほど大きくなくてよいが、情報は削りすぎない」）。
  // 複合称号（compositeOfあり）はcompositeProgressのチェックリストが同じ役割を果たすため、
  // challengeConditions自体を持たない（achievementDefinitions.js側でnullのまま）。
  if (entry.challengeConditions) {
    const isCompact = entry.category === "growth";
    const challengeBlock = document.createElement("div");
    challengeBlock.classList.add("achievement-card-challenge");
    if (isCompact) challengeBlock.classList.add("achievement-card-challenge--compact");

    const challengeTitle = document.createElement("p");
    challengeTitle.classList.add("achievement-card-challenge-title");
    challengeTitle.textContent = isCompact ? "達成条件" : "挑戦条件";
    challengeBlock.appendChild(challengeTitle);

    const challengeList = document.createElement("ul");
    challengeList.classList.add("achievement-card-challenge-list");
    entry.challengeConditions.forEach((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      challengeList.appendChild(item);
    });
    challengeBlock.appendChild(challengeList);

    card.appendChild(challengeBlock);
  }

  const status = document.createElement("p");
  status.classList.add("achievement-card-status");
  if (entry.isUnlocked) {
    status.classList.add("is-achieved");
    const dateLabel = formatUnlockedDate(entry.unlockedAt);
    status.textContent = dateLabel ?? "取得済み";
  } else {
    status.textContent = "未取得";
  }
  card.appendChild(status);

  // 速度称号（電光石火・メロディアス）だけ、これまでのベスト平均タイム・称号までの
  // 残り秒数を追加表示する（本人指示・2026-08-09：「自分が今どのくらいの速さなのか」
  // 「称号まであと何秒縮めればよいのか」が分かるように）。
  if (SPEED_ACHIEVEMENT_IDS.has(entry.id)) {
    const bestProgress = computeBestSpeedProgress(entry.id);
    card.appendChild(buildSpeedProgressBestBlock(bestProgress, entry.isUnlocked));
  }

  // 初心者向けの案内バッジ（本人指示・2026-08-07）。「まずはここを目指そう」という
  // 位置づけが一目で伝わるよう、称号名・条件文の下、達成チェックリストより前に置く。
  if (entry.guidanceBadgeText) {
    const guidance = document.createElement("p");
    guidance.classList.add("achievement-card-guidance", "is-next-step");
    guidance.textContent = entry.guidanceBadgeText;
    card.appendChild(guidance);
  }

  // 複合称号（＝LOVEマスター・＝LOVE完全制覇）は、どの3つを集めれば取得できるのかを
  // 名前つきで一覧表示する（本人指示・2026-08-07：「どの称号を集めれば最終称号になるのか
  // が一目で分かる」）。数字だけの「2 / 3達成」より分かりやすいため、名前入りチェックリストに
  // 置き換えている。未取得はグレーの○、取得済みはピンクの✓で進捗が一目で分かるようにする。
  if (entry.compositeProgress) {
    const requirements = document.createElement("div");
    requirements.classList.add("achievement-card-requirements");

    const title = document.createElement("p");
    title.classList.add("achievement-card-requirements-title");
    title.textContent = "獲得条件";
    requirements.appendChild(title);

    entry.compositeProgress.items.forEach((item) => {
      const row = document.createElement("p");
      row.classList.add("achievement-requirement-item", item.isUnlocked ? "is-fulfilled" : "is-pending");
      row.textContent = item.name;
      requirements.appendChild(row);
    });

    card.appendChild(requirements);
  }

  // 複合称号だけが持つ、特典・推しアイコン変化の予告。未取得のうちから見せることで、
  // 目指す理由が一目で伝わるようにする（本人指示：見やすい場所に表示）。
  if (entry.rewardNote) {
    const reward = document.createElement("p");
    reward.classList.add("achievement-card-reward");
    reward.textContent = entry.rewardNote;
    card.appendChild(reward);
  }

  return card;
}

// 成長段階系（ステップアップ）専用の、トロフィー風バッジカード（2026-08-17再設計）。
// 本人フィードバック「説明カードっぽい・格好良くない」を受け、称号・アイコンを主役にし、
// 条件文は補助情報にする（バッジ→問題数→称号名→条件、の順で視線が流れる構成）。
// masterPath・backChallengeのbuildAchievementCard()とは完全に別関数にすることで、
// 既存の複合称号・裏称号カードには一切影響を与えない。
// 【v472 titles・§7】未取得で、1回のゲームで挑戦できる称号のカードに［この称号に挑戦する］を付ける。
// 押すと一覧を閉じ、対応する設定を選んだ設定画面を開く（js/titleGuide.js。ゲームは始めない）。
// compact：ステップアップの小さいカード用の短い文字（「挑戦する」）
// 【v475 titles・本人の依頼 2027-01-02 §2】「最高の目標」の札（一瞬マスター）。称号名のすぐ下に小さく1行。
// カードの中身（条件・獲得日・挑戦ボタン）と数え方は変えず、札と枠の色だけを足す（取得済みでも付ける＝目標の位置付けは同じ）。
export function appendTopGoalBadge(card, label) {
  if (!label) return null;
  card.classList.add("is-top-goal");
  const badge = document.createElement("p");
  badge.className = "title-top-goal-badge";
  badge.textContent = label;
  const header = card.querySelector(":scope > .achievement-card-header");
  if (header) header.after(badge);
  else card.prepend(badge);
  return badge;
}

export function appendTitleChallengeButton(card, entry, groupKey, { compact = false } = {}) {
  if (entry.isUnlocked || !groupKey || !buildTitleChallengePreset(entry.id, groupKey)) return null;
  const button = document.createElement("button");
  button.type = "button";
  button.className = compact ? "title-challenge-button title-challenge-button--compact" : "title-challenge-button";
  button.dataset.challengeAchievement = entry.id;
  button.dataset.challengeGroup = groupKey;
  button.textContent = compact ? "挑戦する" : "この称号に挑戦する";
  button.setAttribute("aria-label", `${entry.name}に挑戦する（設定画面を開きます）`);
  card.appendChild(button);
  return button;
}

export function buildGrowthBadgeCard(entry, tierLabel) {
  const card = document.createElement("div");
  card.classList.add("growth-badge-card", entry.isUnlocked ? "is-unlocked" : "is-locked");
  card.dataset.achievementId = entry.id;

  const medalWrap = document.createElement("div");
  medalWrap.classList.add("growth-badge-medal-wrap");

  // locked:trueのときは、js/achievementIcons.jsの「形はそのまま・配色だけ落とす」
  // locked-previewの仕組みをここにも適用する（本人指示：「未獲得はシルエット・彩度を抑える」。
  // 既存の＝LOVEマスター・完全制覇と同じ考え方を、ステップアップにも広げた）。
  const medal = buildAchievementIconMedal(entry.iconKey, { locked: !entry.isUnlocked });
  medal.classList.add("growth-badge-medal");
  medalWrap.appendChild(medal);

  // 獲得済みバッジにだけ、小さなチェックマークを重ねて「集めた」満足感を出す
  // （本人指示：「獲得したときの満足感を強くしてください」。ただし発光やアニメーションは
  // 使わず、＝LOVEマスター・完全制覇より必ず控えめに留める）。
  if (entry.isUnlocked) {
    const check = document.createElement("span");
    check.classList.add("growth-badge-check");
    check.setAttribute("aria-hidden", "true");
    check.textContent = "✓";
    medalWrap.appendChild(check);
  }
  card.appendChild(medalWrap);

  const tier = document.createElement("p");
  tier.classList.add("growth-badge-tier");
  tier.textContent = tierLabel;
  card.appendChild(tier);

  const name = document.createElement("p");
  name.classList.add("growth-badge-name");
  name.textContent = entry.name;
  card.appendChild(name);

  if (entry.guidanceBadgeText) {
    const guidance = document.createElement("p");
    guidance.classList.add("growth-badge-guidance");
    guidance.textContent = entry.guidanceBadgeText;
    card.appendChild(guidance);
  }

  const condition = document.createElement("p");
  condition.classList.add("growth-badge-condition");
  condition.textContent = entry.conditionText;
  card.appendChild(condition);

  const status = document.createElement("p");
  status.classList.add("growth-badge-status");
  if (entry.isUnlocked) {
    status.classList.add("is-achieved");
    status.textContent = formatUnlockedDate(entry.unlockedAt) ?? "取得済み";
  } else {
    status.textContent = "未取得";
  }
  card.appendChild(status);

  appendTitleChallengeButton(card, entry, resolveDefaultTitleGroup(entry.id), { compact: true });

  return card;
}

// ステップアップ全体（3系統×3段階）を、系統ごとの横並び3枚のトロフィー行として組み立てる。
// 系統をひとかたまりで見せることで「揃えたい」「あと1つ」という収集欲求が伝わるようにする
// （本人指示のUI/UXデザイナー視点レビューを踏まえた構成）。
export function buildGrowthSection(items) {
  const section = document.createElement("div");
  section.classList.add("achievement-category-section");

  const heading = document.createElement("p");
  heading.classList.add("achievement-category-heading");
  heading.textContent = CATEGORY_LABELS.growth;
  section.appendChild(heading);

  GROWTH_SERIES.forEach((series) => {
    const seriesBlock = document.createElement("div");
    seriesBlock.classList.add("growth-series-block");

    const seriesLabel = document.createElement("p");
    seriesLabel.classList.add("growth-series-label");
    seriesLabel.textContent = series.label;
    seriesBlock.appendChild(seriesLabel);

    const row = document.createElement("div");
    row.classList.add("growth-series-row");
    // 【2026-08-30追加】マスターを切り出した4系統は3段階になったため、4列グリッドのままだと
    // 1列分が余って不自然に見える。3段階の系統だけ3列グリッドへ切り替える専用クラスを足す
    // （一瞬チャレンジ系は従来どおり4段階＝4列のまま）。
    if (series.tierIds.length === 3) row.classList.add("growth-series-row--three");
    series.tierIds.forEach((id, tierIndex) => {
      const entry = items.find((item) => item.id === id);
      if (!entry) return; // 未知のid（将来の仕様差分等）でも画面を壊さず静かに読み飛ばす
      row.appendChild(buildGrowthBadgeCard(entry, series.tierLabels[tierIndex]));
    });
    seriesBlock.appendChild(row);

    // 【v475 titles・§2】一瞬チャレンジ系：3段階の先に最高の目標（一瞬マスター）があることを1行で案内する
    // （カードは置かない＝同じ称号を2か所に並べない。一瞬マスターのカードは下のマスター称号の欄に1枚だけ）
    const topGoal = series.topGoalGroupKey ? getModeTitleTopGoal(series.topGoalGroupKey) : null;
    if (topGoal) {
      const topGoalLine = document.createElement("p");
      topGoalLine.className = "growth-series-top-goal";
      topGoalLine.dataset.topGoalId = topGoal.id;
      const topGoalName = getAchievementById(topGoal.id)?.name ?? topGoal.id;
      topGoalLine.textContent = `${topGoal.label}：👑 ${topGoalName}（下の「マスター称号」の欄）`;
      seriesBlock.appendChild(topGoalLine);
    }

    section.appendChild(seriesBlock);
  });

  return section;
}

// 【2026-08-30新設・本人指示③→2026-11-XX全面改訂・本人指示：称号一覧の再監査】
// 「マスター称号」＝「＝LOVEマスターへの道」専用ブロック。ステップアップ（growth）と
// 裏チャレンジ（backChallenge）の間に独立したセクションとして挟む構成は変えていないが、
// 中身は「4〜5列の小さいトロフィーカード」から「1称号＝1枚の詳細カード（挑戦条件の
// チェックリスト付き）を縦に並べる」形へ全面的に変更した（本人指示：「高難度マスター称号は
// 小さいカードに押し込まず、実際の判定条件を1つずつ読めるように」）。
// イントロ／アウトロ／シャッフル／リリック／一瞬チャレンジの5マスターすべてを同じ扱いで
// 並べたあと、その下に＝LOVEマスター本体（5つすべて集めると解放される複合称号）を続けて
// 表示する（compositeOfの中身は変更していないため、一瞬マスターは引き続き＝LOVEマスターの
// 構成要素には含まれない。ここでの並び順はあくまで一覧の見せ方の話）。
export function buildMasterPathSection(items) {
  const section = document.createElement("div");
  section.classList.add("achievement-category-section", "master-path-section");

  const heading = document.createElement("p");
  heading.classList.add("achievement-category-heading");
  heading.textContent = "👑 マスター称号（＝LOVEマスターへの道）";
  section.appendChild(heading);

  const grid = document.createElement("div");
  grid.classList.add("achievement-card-grid", "master-path-composite-grid", "master-path-single-column-grid");
  MASTER_TIER_SERIES.forEach((series) => {
    const entry = items.find((item) => item.id === series.id);
    if (!entry) return; // 未知のid（将来の仕様差分等）でも画面を壊さず静かに読み飛ばす
    const card = buildAchievementCard(entry);
    appendTopGoalBadge(card, findTopGoalLabel(entry.id)); // 【v475 titles・§2】一瞬マスターだけ
    appendTitleChallengeButton(card, entry, resolveDefaultTitleGroup(entry.id));
    grid.appendChild(card);
  });

  const compositeEntry = items.find((item) => item.id === "equal_love_master");
  if (compositeEntry) {
    grid.appendChild(buildAchievementCard(compositeEntry));
  }
  section.appendChild(grid);

  return section;
}

// 成長段階系（growth）だけが持つ、初心者向けの案内バッジ文言を計算する
// （UI専用の付加情報。achievementProgress.jsの保存データには一切含めない）。
// 【2026-08-14改訂】ブロンズ/シルバー/ゴールド/プラチナの廃止にともない、ノーミスマスター
// 専用の「🎯 最初の目標」バッジは削除した（今は成長段階系が真の最初の目標のため）。
function computeGuidanceBadgeText(entry, snapshot) {
  // 成長段階系（イントロ/シャッフル/リリック）：系統（トリオ）ごとに独立して、
  // まだ誰も取得していないトリオの先頭は「🔰 まずはここから」、1つ以上取得済みなら
  // 未取得の最初の1件だけに「→ 次の目標」を出す（本人指示・2026-08-13：
  // カード単体で見て次にすべきことが一目で分かるように）。
  const series = GROWTH_SERIES.find((s) => s.tierIds.includes(entry.id));
  if (series && !entry.isUnlocked) {
    const tierEntries = series.tierIds.map((id) => snapshot.find((e) => e.id === id));
    const nextStepId = series.tierIds.find((id, index) => !tierEntries[index]?.isUnlocked);
    if (nextStepId !== entry.id) return null;
    const anyUnlocked = tierEntries.some((e) => e?.isUnlocked);
    return anyUnlocked ? "→ 次の目標" : "🔰 まずはここから";
  }

  return null;
}

// 【2026-08-30再改訂・本人指示③→2026-11-XX改訂で表記更新】表示順を①イントロ系②アウトロ系
// ③シャッフル系④リリック系⑤一瞬チャレンジ系（まとめてトロフィー表示、5系統いずれも
// ビギナー〜エースの3段階。一瞬マスターは上のMASTER_TIER_SERIES改訂により他4系統の
// マスターと同じ「マスター称号」専用ブロックへ移したため、ここでは他系統と同じ3段階のまま）
// ⑥マスター称号（イントロ／アウトロ／シャッフル／リリック／一瞬チャレンジの5マスター＋
// ＝LOVEマスター、専用ブロック）⑦裏チャレンジ⑧＝LOVE完全制覇に統一。
// ⑦⑧はCATEGORY_ORDER（backChallenge）の並びのまま、GROWTH_TIER_ID_SET・MASTER_PATH_ID_SETに
// 含まれるid（すでに①〜⑥で表示済み）だけを除外して二重表示を防ぐ。
function renderAchievementList() {
  const rawSnapshot = getAchievementListSnapshot();
  const snapshot = rawSnapshot.map((entry) => ({
    ...entry,
    guidanceBadgeText: computeGuidanceBadgeText(entry, rawSnapshot),
  }));
  elements.listContainer.innerHTML = "";

  const growthItems = snapshot.filter((entry) => GROWTH_TIER_ID_SET.has(entry.id));
  elements.listContainer.appendChild(buildGrowthSection(growthItems));

  const masterPathItems = snapshot.filter((entry) => MASTER_PATH_ID_SET.has(entry.id));
  elements.listContainer.appendChild(buildMasterPathSection(masterPathItems));

  CATEGORY_ORDER.forEach((category) => {
    if (category === "growth" || category === "masterPath") return; // 上ですでに表示済み
    const items = snapshot.filter(
      (entry) => entry.category === category && !GROWTH_TIER_ID_SET.has(entry.id) && !MASTER_PATH_ID_SET.has(entry.id)
    );
    if (items.length === 0) return;

    const section = document.createElement("div");
    section.classList.add("achievement-category-section");

    const heading = document.createElement("p");
    heading.classList.add("achievement-category-heading");
    heading.textContent = CATEGORY_LABELS[category];
    section.appendChild(heading);

    const grid = document.createElement("div");
    grid.classList.add("achievement-card-grid");
    items.forEach((entry) => {
      const card = buildAchievementCard(entry);
      appendTitleChallengeButton(card, entry, resolveDefaultTitleGroup(entry.id));
      grid.appendChild(card);
    });
    section.appendChild(grid);

    elements.listContainer.appendChild(section);
  });
  setModalHeading(null);
}

// 一覧の見出し（「称号一覧」／「一瞬チャレンジの称号」）
function setModalHeading(groupKey) {
  const heading = elements.overlay.querySelector("h2");
  if (!heading) return;
  if (!heading.dataset.defaultText) heading.dataset.defaultText = heading.textContent;
  heading.textContent = groupKey ? `${MODE_TITLE_GROUPS[groupKey].label}の称号` : heading.dataset.defaultText;
}

// 【v472 titles・本人の依頼 2026-12-28 §6〜§8】そのゲームの称号だけの一覧（設定画面の右上の［称号 n/m］から開く）。
// 上から：取得数 → 次の目標（すべて取得済みなら出さない）→ 称号のカード（条件・獲得日・［この称号に挑戦する］）→
// ［すべての称号を見る］（全称号一覧への入口は残す）。
export function buildModeTitleList(groupKey, snapshot) {
  const fragment = document.createDocumentFragment();
  const group = MODE_TITLE_GROUPS[groupKey];
  const ids = getModeTitleIds(groupKey);
  const entries = ids.map((id) => snapshot.find((entry) => entry.id === id)).filter(Boolean);
  const unlockedIdSet = new Set(snapshot.filter((entry) => entry.isUnlocked).map((entry) => entry.id));

  const summary = document.createElement("p");
  summary.className = "mode-title-summary";
  summary.dataset.modeTitleGroup = groupKey;
  summary.textContent = `${group.icon} ${entries.filter((entry) => entry.isUnlocked).length} / ${entries.length} 取得`;
  fragment.appendChild(summary);
  // 【v474 titles・§2】称号どうしの目的の違い（今は一瞬チャレンジだけ）
  if (MODE_TITLE_GROUP_NOTES[groupKey]) {
    const groupNote = document.createElement("p");
    groupNote.className = "mode-title-group-note";
    groupNote.textContent = MODE_TITLE_GROUP_NOTES[groupKey];
    fragment.appendChild(groupNote);
  }

  const nextGoalId = findNextTitleGoal(groupKey, unlockedIdSet);
  const nextGoal = nextGoalId ? entries.find((entry) => entry.id === nextGoalId) : null;
  if (nextGoal) {
    const box = document.createElement("div");
    box.className = "mode-title-next-goal";
    const label = document.createElement("p");
    label.className = "mode-title-next-goal-label";
    label.textContent = `次の目標：${nextGoal.name}`;
    box.appendChild(label);
    const text = summarizeTitleChallenge(nextGoal.id, groupKey);
    if (text) {
      const conditions = document.createElement("p");
      conditions.className = "mode-title-next-goal-conditions";
      conditions.textContent = `${text.conditions}　${text.note}`;
      box.appendChild(conditions);
    }
    appendTitleChallengeButton(box, nextGoal, groupKey);
    fragment.appendChild(box);
  } else if (entries.length > 0 && entries.every((entry) => entry.isUnlocked)) {
    const done = document.createElement("p");
    done.className = "mode-title-all-done";
    done.textContent = "このゲームの称号はすべて獲得しました！";
    fragment.appendChild(done);
  }

  const grid = document.createElement("div");
  grid.classList.add("achievement-card-grid", "master-path-single-column-grid", "mode-title-grid");
  const topGoal = getModeTitleTopGoal(groupKey); // 【v475 titles・§2】一瞬チャレンジだけ（一瞬マスター）
  entries.forEach((entry) => {
    const card = buildAchievementCard(entry);
    if (topGoal?.id === entry.id) appendTopGoalBadge(card, topGoal.label);
    appendTitleChallengeButton(card, entry, groupKey);
    grid.appendChild(card);
  });
  fragment.appendChild(grid);

  const showAll = document.createElement("button");
  showAll.type = "button";
  showAll.className = "rules-link mode-title-show-all";
  showAll.dataset.titleListShowAll = "true";
  showAll.textContent = "すべての称号を見る（＝LOVEマスターの進み具合も）";
  fragment.appendChild(showAll);
  return fragment;
}

function renderModeTitleList(groupKey) {
  const snapshot = getAchievementListSnapshot();
  elements.listContainer.innerHTML = "";
  elements.listContainer.appendChild(buildModeTitleList(groupKey, snapshot));
  setModalHeading(groupKey);
}

// 一覧の中のボタン（［この称号に挑戦する］・［すべての称号を見る］）。カードは描き直すたびに作り直すので、入れ物で受ける
function handleListClick(event) {
  const challengeButton = event.target.closest("[data-challenge-achievement]");
  if (challengeButton) {
    const { challengeAchievement, challengeGroup } = challengeButton.dataset;
    close();
    elements.onChallenge?.(challengeAchievement, challengeGroup);
    return;
  }
  if (event.target.closest("[data-title-list-show-all]")) {
    playSfx(SFX_EVENTS.UI_CLICK);
    renderAchievementList();
    elements.modalCard.scrollTop = 0;
  }
}

// 称号一覧モーダルを使えるようにする。main.jsの初期化処理から1回だけ呼ぶ想定。
//
// elements: {
//   overlay: モーダルの背景を含む、開閉をhiddenで切り替える要素,
//   modalCard: スクロールする実体（.modal-card）,
//   closeButton: ×ボタン,
//   listContainer: 称号カードを並べる入れ物,
//   openTriggers: クリックすると開く要素の配列,
//   onChallenge(achievementId, groupKey): ［この称号に挑戦する］を押したとき（一覧を閉じたあとに呼ぶ。v472）,
// }
export function initAchievementListModal(newElements) {
  elements = newElements;

  elements.openTriggers.forEach((trigger) => {
    trigger.addEventListener("click", open);
  });
  elements.listContainer.addEventListener("click", handleListClick);
  elements.closeButton.addEventListener("click", close);
  elements.overlay.addEventListener("click", handleOverlayClick);
  document.addEventListener("keydown", handleKeydown);

  function destroy() {
    elements.openTriggers.forEach((trigger) => {
      trigger.removeEventListener("click", open);
    });
    elements.closeButton.removeEventListener("click", close);
    elements.listContainer.removeEventListener("click", handleListClick);
    elements.overlay.removeEventListener("click", handleOverlayClick);
    document.removeEventListener("keydown", handleKeydown);
    elements = null;
  }

  return { open, close, destroy };
}
