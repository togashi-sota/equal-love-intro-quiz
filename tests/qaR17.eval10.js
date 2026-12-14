// ＝LOVE 質問AI 評価用の質問集 第10集（eval10）
// 作成：独立した評価担当（Claude Code のサブエージェント。質問AIの開発担当とは別の立場）／作成日 2026-12-02
//
// 【見ていないもの（独立性のため）】
//   js/qa*.js（質問AIの本体すべて）・js/data/qaPhrases.js・js/data/qaSuggestions.js・tests/ の qa で始まるファイル
//   （tests/fixtures/qa/qaFakeSources.js だけは見た）・C:\EqualLove-ai-lab\ のほかの担当の集（eval9.mjs・work9・sealed など）・
//   git log / git diff・ハンドブック・開発記録・Claude のスクラッチパッド。質問AIは一度も実行していない（正解はデータから自分で計算した）。
// 【使ったデータ】js/data/*.js（上の禁止ファイルを除く）・data/calendar/official-schedule-seed.json・js/calendarModel.js
//   （その読み込みに必要な js/calendarCore.js の fromStoredCalendarData を import で使用）・js/memberAge.js・tests/fixtures/qa/qaFakeSources.js。
//   年齢・日数・曜日・件数・絞り込み・曲順はすべて node のスクリプト（C:\EqualLove-ai-lab\r17\work10\build*.mjs）で計算し直し、expect と照合した。
// 【基準日】2026-12-02（水）日本時間。今週＝11/30(月)〜12/6(日)、先週＝11/23〜11/29、今年＝2026、去年＝2025、来年＝2027。
//
// 【判定の決まり】
//   v1（文字列）：status が ok に含まれ、has がすべて回答（本文＋詳細）に含まれ、not が1つも含まれなければ正解。
//     has は答えの核心（名前・曲名・日付・数）だけ。日付は「2025年4月26日」か「4月26日」、数は「12曲」「3人」のように数＋単位、表記はデータどおり。
//     2日にまたがる日付は「1月19日」「20日」のように、続けて書いたときにも含まれる形にした。
//   v2（expect）：members（ids・exact）／songs（songs.js の id）／works（データの id：workId・CM の id・舞台／声優の id・liveHistory の id・
//     セトリの公演 id・activities の id・YouTube の動画 id）／number（value・unit）／date（YYYY-MM-DD）／text（values）／
//     refuse（reason：noData＝データに無い・private＝私的な情報・future＝まだ決まっていない／開催前・nonexistent＝存在しない・
//     copyright＝歌詞・outOfScope＝＝LOVE の範囲外）／clarify（1つに決まらないので確かめるのが正しい。ok は candidates・notFound・unknown）。
//   conversation の q が配列のときは、最後の質問の答えだけを判定する。EVAL10_DIALOGS は全ターンを判定する。
//   答えられない質問の ok は ["notFound","unknown","refuse"]（refuse という status が無ければ前の2つで判定）。
//
// 【数え方の決まり】
//   - メンバー：「メンバー」は現役10人（members.js status active）。卒業メンバーは名前で聞いたときだけ対象。
//   - 年齢：js/memberAge.js の computeAge（誕生日の当日に1歳増える）。「あと何日」は日付の差（2026-12-02 から数えて当日を含めない）。
//   - センター：songs.js の center（Wセンターは2人とも）。根拠がファンのまとめ・アプリの決まりだけの曲（centerSources の fan・user・unknown）は問わない。
//   - 曲順：order 0 の Overture は数えない（1曲目＝order 1）。referenceOnly の行は使わない。アンコール・Wアンコールは section どおり。
//   - CM：commercials.js。「個人の CM」は isGroup でない（memberIds を持つ）もの。グループ名義は数えない。
//   - 売上：Billboard は billboardFirstWeek（枚）、オリコン初週は oriconFirstWeek（万枚）、オリコン1位は oriconPeak.rank 1。
//   - YouTube：qaFakeSources.js の仮のデータ。確定＝manual・cast-list、推定＝title-name・description-name、unconfirmed＝出演者未確認。
//   - カレンダー：seed を calendarModel.withGeneratedEvents（誕生日・記念日を足す）＋ findEvents で引いた結果。

export const QA_R17_EVAL10_TODAY = "2026-12-02";

export const QA_R17_EVAL10 = [
  // ======================= conversation（30） =======================
  // 根拠: members 野口衣織 birthplace 茨城県
  { id: "e10-001", cat: "conversation", q: ["野口衣織の誕生日は？", "その人の出身地は？"], ok: ["answer"], has: ["茨城県"], expect: { kind: "text", values: ["茨城県"] } },
  // 根拠: songs last-note-shika-shiranai center 齋藤樹愛羅 → 22歳
  { id: "e10-002", cat: "conversation", q: ["「ラストノートしか知らない」のセンターは？", "その子は今何歳？"], ok: ["answer"], has: ["22歳"], expect: { kind: "number", value: 22, unit: "歳" } },
  // 根拠: songs single-18 の全員曲＝超特急逃走中
  { id: "e10-003", cat: "conversation", q: ["「とくべチュ、して」は何枚目のシングル？", "同じシングルに入っている全員曲は？"], ok: ["answer"], has: ["超特急逃走中"], expect: { kind: "songs", ids: ["chotokkyu-tousouchu"], exact: true } },
  // 根拠: memberStageVoice ミュージカル「東京リベンジャーズ」佐々木舞香の役＝橘日向
  { id: "e10-004", cat: "conversation", q: ["佐々木舞香が出たミュージカルは？", "そこでの役名は？"], ok: ["answer"], has: ["橘日向"], expect: { kind: "text", values: ["橘日向"] } },
  // 根拠: setlists perf-stadium-beyond-kyun-day2 double-encore＝start
  { id: "e10-005", cat: "conversation", q: ["国立競技場でやったライブの名前は？", "その2日目のWアンコールの曲は？"], ok: ["answer"], has: ["スタート！"], expect: { kind: "songs", ids: ["start"], exact: true } },
  // 根拠: memberActivities takiwaki-yamamoto-baseball「木曜MCを瀧脇笙古・山本杏奈が隔週交代で担当」
  { id: "e10-006", cat: "conversation", q: ["瀧脇笙古と山本杏奈がMCをしている番組は？", "何曜日を担当してる？"], ok: ["answer"], has: ["木曜"], expect: { kind: "text", values: ["木曜"] } },
  // 根拠: sisterGroups ≒JOY（3番目のグループ）leader 小澤愛実
  { id: "e10-007", cat: "conversation", q: ["イコラブの姉妹グループは？", "3番目にできたほうのリーダーは？"], ok: ["answer"], has: ["小澤愛実"], not: ["蟹沢萌子"], expect: { kind: "text", values: ["小澤愛実"] } },
  // 根拠: memberActivities otani-melady 2023年8月31日発売開始
  { id: "e10-008", cat: "conversation", q: ["大谷映美里がプロデュースしているカラコンのブランドは？", "発売が始まったのはいつ？"], ok: ["answer"], has: ["2023年8月31日"], expect: { kind: "date", value: "2023-08-31" } },
  // 根拠: memberStageVoice シャインポスト（TVアニメ）＝野口衣織26歳・齋藤樹愛羅22歳 → 4歳差
  { id: "e10-009", cat: "conversation", q: ["TVアニメ『シャインポスト』に出たメンバーは？", "その2人は何歳差？"], ok: ["answer"], has: ["4歳"], expect: { kind: "number", value: 4, unit: "歳" } },
  // 根拠: songs gekiyaku-chudoku center 佐々木舞香(2000-01-21)・野口衣織(2000-04-26) → 年上は佐々木舞香 → 愛知県
  { id: "e10-010", cat: "conversation", q: ["「劇薬中毒」のセンターは？", "そのうち年上のほうの出身地は？"], ok: ["answer"], has: ["愛知県"], expect: { kind: "text", values: ["愛知県"] } },
  // 根拠: songs takaramono-wa-green（配信限定）description・memberActivities 初のソロコンサート 2023-09-14 で初披露
  { id: "e10-011", cat: "conversation", q: ["諸橋沙夏の配信限定のソロ曲は？", "初めて披露されたのはいつ？"], ok: ["answer"], has: ["2023年9月14日"], expect: { kind: "date", value: "2023-09-14" } },
  // 根拠: groupInfo leader 山本杏奈 × members heightCm 149.5
  { id: "e10-012", cat: "conversation", q: ["＝LOVEのリーダーは？", "その人の身長は？"], ok: ["answer"], has: ["149.5cm"], expect: { kind: "number", value: 149.5, unit: "cm" } },
  // 根拠: songs album-01 表題曲 sakura-no-saku-oto-ga-shita center 髙松瞳（press）
  { id: "e10-013", cat: "conversation", q: ["1stアルバムのタイトルは？", "その表題曲のセンターは？"], ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: memberActivities takamatsu-mezamashi-2026-11「11月4日・10日・19日・24日の4日間」
  { id: "e10-014", cat: "conversation", q: ["2026年11月のめざましテレビのマンスリーエンタメプレゼンターは誰？", "何日に出演した？"], ok: ["answer"], has: ["4日", "10日", "19日", "24日"], expect: { kind: "text", values: ["4日", "10日", "19日", "24日"] } },
  // 根拠: commercials cm-sasaki-mcdonalds-momo-chicken-2026 coStars 阿部寛・商品「ザクザクジューシーももチキン」
  { id: "e10-015", cat: "conversation", q: ["阿部寛と共演したメンバーは？", "そのCMで紹介している商品は？"], ok: ["answer"], has: ["ザクザクジューシーももチキン"], expect: { kind: "works", ids: ["cm-sasaki-mcdonalds-momo-chicken-2026"], exact: true } },
  // 根拠: commercials collab-group-hizatsuki-ebisen-2023「全国のセブン-イレブンで先行発売」
  { id: "e10-016", cat: "conversation", q: ["大場花菜がパッケージのイラストを描いたコラボ商品は？", "どこで先行発売された？"], ok: ["answer"], has: ["セブン-イレブン"], expect: { kind: "text", values: ["セブン-イレブン"] } },
  // 根拠: memberActivities takiwaki-sasuke・takiwaki-marathon 自己ベスト3時間57分06秒
  { id: "e10-017", cat: "conversation", q: ["SASUKEに出たメンバーは？", "その人のフルマラソンの自己ベストは？"], ok: ["answer"], has: ["3時間57分06秒"], expect: { kind: "text", values: ["3時間57分06秒"] } },
  // 根拠: tvAppearances 2025-11-13 ベストヒット歌謡祭2025 milestone 初出演 songs=tokubechu-shite
  { id: "e10-018", cat: "conversation", q: ["ベストヒット歌謡祭に初めて出たのはいつ？", "そのとき歌った＝LOVEの曲は？"], ok: ["answer"], has: ["とくべチュ、して"], expect: { kind: "songs", ids: ["tokubechu-shite"], exact: true } },
  // 根拠: members heightCm 158：瀧脇笙古・諸橋沙夏 → 諸橋沙夏の出身地 福島県
  { id: "e10-019", cat: "conversation", q: ["瀧脇笙古と身長が同じメンバーは？", "その人の出身地は？"], ok: ["answer"], has: ["福島県"], expect: { kind: "text", values: ["福島県"] } },
  // 根拠: songs single-01 全員曲：記憶のどこかで（W 野口衣織・諸橋沙夏）・スタート！（髙松瞳）
  { id: "e10-020", cat: "conversation", q: ["デビューシングルのカップリング曲は？", "そのうち野口衣織がセンターの曲は？"], ok: ["answer"], has: ["記憶のどこかで"], not: ["スタート！"], expect: { kind: "songs", ids: ["kioku-no-dokoka-de"], exact: true } },
  // 根拠: memberStageVoice 2027年放送予定：ガチャを回して…（1月・エステル）・放課後のアイドルには秘密がある（4月・赤井さくら）
  { id: "e10-021", cat: "conversation", q: ["野口衣織が来年出る予定のアニメは？", "4月からのほうの役名は？"], ok: ["answer"], has: ["赤井さくら"], not: ["エステル"], expect: { kind: "text", values: ["赤井さくら"] } },
  // 根拠: members 佐竹のん乃 graduationDate 2021-03-06 × liveHistory「＝LOVE 佐竹のん乃卒業コンサート〜君のいる世界〜」
  { id: "e10-022", cat: "conversation", q: ["＝LOVEで最初に卒業したのは？", "その卒業コンサートのサブタイトルは？"], ok: ["answer"], has: ["君のいる世界"], expect: { kind: "works", ids: ["live-satake-graduation"], exact: true } },
  // 根拠: liveHistory 8th FINAL 横浜スタジアム × anniversaryHistory anv-2026-yokohama-stadium「横浜スタジアム2DAYS（約7万人）」
  { id: "e10-023", cat: "conversation", q: ["8周年ツアーのファイナルはどこでやった？", "その2日間で何人くらい集まった？"], ok: ["answer"], has: ["7万"], expect: { kind: "number", value: 70000, unit: "人" } },
  // 根拠: groupInfo officialFanClub pricingNote：Web決済 月額550円／アプリ内課金 月額650円
  { id: "e10-024", cat: "conversation", q: ["ファンクラブの月額っていくら？", "アプリ内課金だと？"], ok: ["answer"], has: ["650円"], expect: { kind: "number", value: 650, unit: "円" } },
  // 根拠: songs kiara-tiara members 齋藤樹愛羅 × members memberColor 薄ピンク
  { id: "e10-025", cat: "conversation", q: ["『Kiara Tiara』を歌っているのは誰？", "その子のメンバーカラーは？"], ok: ["answer"], has: ["薄ピンク"], expect: { kind: "text", values: ["薄ピンク"] } },
  // 根拠: memberActivities ラヴィット！火曜シーズンレギュラー：大谷映美里（2024年10〜12月）・野口衣織（2025-10-07〜12-23）
  { id: "e10-026", cat: "conversation", q: ["ラヴィット！で火曜のシーズンレギュラーをしたメンバーは？", "先にやったのはどっち？"], ok: ["answer"], has: ["大谷映美里"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // 根拠: memberActivities otoshima-model「S Cawaii!」2023年11月号（2023年9月15日発売）から
  { id: "e10-027", cat: "conversation", q: ["音嶋莉沙がレギュラーモデルをしている雑誌は？", "何月号から？"], ok: ["answer"], has: ["11月号"], expect: { kind: "text", values: ["11月号"] } },
  // 根拠: memberActivities saito-kiara-berippichi-radio（≠ME 櫻井ももと）毎週日曜21:00〜21:30
  { id: "e10-028", cat: "conversation", q: ["齋藤樹愛羅が≠MEのメンバーと2人でやっているラジオは？", "放送は何曜日？"], ok: ["answer"], has: ["日曜"], expect: { kind: "text", values: ["日曜"] } },
  // 根拠: tvVariety しくじり先生：2025年は大谷映美里（8/29・9/5）・髙松瞳（3/14・3/21）→ 年上は大谷映美里（1998-03-15）
  { id: "e10-029", cat: "conversation", q: ["「しくじり先生」に出たメンバーは？", "そのうち2025年に出たのは？", "その中で年上なのは？"], ok: ["answer"], has: ["大谷映美里"], not: ["佐々木舞香"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // 根拠: liveHistory 国立競技場 2026-06-20・21 → 映像 2026-12-23 → その前日 2026-12-22 の calendar：小学館「美的 2027年2月号」※＝LOVE
  { id: "e10-030", cat: "conversation", q: ["国立競技場のライブはいつだった？", "その映像はいつ出る？", "それまであと何日？", "発売日の前の日には何か予定ある？"], ok: ["answer"], has: ["美的"], expect: { kind: "text", values: ["美的"] } },
  // ======================= crossSource（20） =======================
  // 根拠: liveHistory 東京ドーム startDate 2027-01-19 × members 髙松瞳 birthday 2001-01-19
  { id: "e10-031", cat: "crossSource", q: "初の東京ドーム公演の1日目が誕生日にあたるメンバーは誰？", ok: ["answer"], has: ["髙松瞳"], not: ["佐々木舞香"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: memberActivities とちぎ未来大使＝齋藤樹愛羅 × songs 表題曲 center 齋藤樹愛羅（centerSources official）
  { id: "e10-032", cat: "crossSource", q: "「とちぎ未来大使」を務めているメンバーがセンターの表題曲は？", ok: ["answer"], has: ["ラストノートしか知らない"], expect: { kind: "songs", ids: ["last-note-shika-shiranai"], exact: true } },
  // 根拠: memberStageVoice ミュージカル「東京リベンジャーズ」＝佐々木舞香 × members birthplace 愛知県
  { id: "e10-033", cat: "crossSource", q: "ミュージカル「東京リベンジャーズ」に出演したメンバーの出身地はどこ？", ok: ["answer"], has: ["愛知県"], expect: { kind: "text", values: ["愛知県"] } },
  // 根拠: memberActivities FM NACK5 冠ラジオ「はなまる！」＝大場花菜 × members bloodType A型
  { id: "e10-034", cat: "crossSource", q: "FM NACK5で冠ラジオ番組を持っているメンバーの血液型は？", ok: ["answer"], has: ["A型"], expect: { kind: "text", values: ["A型"] } },
  // 根拠: memberStageVoice TVアニメ「シャインポスト」＝野口衣織(2000-04-26)・齋藤樹愛羅(2004-11-26)
  { id: "e10-035", cat: "crossSource", q: "TVアニメ『シャインポスト』に声優として出たメンバーのうち、年下なのはどっち？", ok: ["answer"], has: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
  // 根拠: songs 宝物はグリーン members=諸橋沙夏 × memberStageVoice STAGE_PRODUCTIONS の諸橋沙夏の出演（舞台5・朗読劇2、グループ出演を含む）
  { id: "e10-036", cat: "crossSource", q: "ソロ曲「宝物はグリーン」を歌うメンバーが出演した舞台・朗読劇は、グループでの出演も含めて全部で何作？", ok: ["answer"], has: ["諸橋沙夏", "7作"], expect: { kind: "number", value: 7, unit: "作" } },
  // 根拠: commercials 個人のマクドナルドCM：佐々木舞香(2000-01-21)・髙松瞳(2001-01-19)・齋藤樹愛羅(2004-11-26)。グループ名義のCMは除く
  { id: "e10-037", cat: "crossSource", q: "個人でマクドナルドのCMに出たことのあるメンバーの中で、一番年上は誰？", ok: ["answer"], has: ["佐々木舞香"], not: ["諸橋沙夏"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // 根拠: memberActivities「イコラブのあんまい」＝佐々木舞香・山本杏奈 × members heightCm 157・149.5
  { id: "e10-038", cat: "crossSource", q: "YouTubeチャンネル「イコラブのあんまい」の2人の身長差は何cm？", ok: ["answer"], has: ["7.5cm"], expect: { kind: "number", value: 7.5, unit: "cm" } },
  // 根拠: songs 表題曲 center に野口衣織（Wセンター含む：Be Selfish・ナツマトペ・呪って呪って・劇薬中毒）× cdSales oriconPeak 1位（12th・14th・20th）
  { id: "e10-039", cat: "crossSource", q: "野口衣織がセンター（Wセンターを含む）の表題曲のうち、オリコン週間ランキングで1位になったものは？", ok: ["answer"], has: ["Be Selfish", "ナツマトペ", "劇薬中毒"], not: ["呪って呪って"], expect: { kind: "songs", ids: ["be-selfish", "natsumatope", "gekiyaku-chudoku"], exact: true } },
  // 根拠: tvAppearances 2021-09-17 MUSIC STATION milestone「Mステ初出演」songs=weekend-citron × songs center 髙松瞳（official）
  { id: "e10-040", cat: "crossSource", q: "ミュージックステーションに初めて出演したときに歌った曲のセンターは誰？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: tvAppearances 2025-12-30 第67回 輝く！日本レコード大賞 songs=tokubechu-shite × songs center 佐々木舞香
  { id: "e10-041", cat: "crossSource", q: "第67回日本レコード大賞で＝LOVEが歌った曲のセンターは？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // 根拠: cdSales billboardFirstWeek：40万枚を初めて超えたのは single-20（417,068枚。19thは346,768枚）× songs 劇薬中毒 center 佐々木舞香・野口衣織
  { id: "e10-042", cat: "crossSource", q: "Billboard JAPANの初週売上が初めて40万枚を超えたシングルの表題曲のセンターは？", ok: ["answer"], has: ["佐々木舞香", "野口衣織"], expect: { kind: "members", ids: ["sasaki-maika", "noguchi-iori"], exact: true } },
  // 根拠: memberActivities プロ野球ニュース 木曜MC＝瀧脇笙古(2001-07-09)・山本杏奈(1997-11-30)
  { id: "e10-043", cat: "crossSource", q: "「プロ野球ニュース」で木曜のMCをしている2人のうち、年上なのは？", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // 根拠: memberStageVoice 劇場版「はいからさんが通る」＝佐々木舞香157・髙松瞳163・瀧脇笙古158
  { id: "e10-044", cat: "crossSource", q: "劇場版「はいからさんが通る」に声で出演したメンバーの中で、一番背が高いのは？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: memberActivities「マヂラブ・野口衣織のマヂでラブになるTV」＝野口衣織 × memberStageVoice 舞台「フルーツバスケット 2nd season」役＝草摩依鈴
  { id: "e10-045", cat: "crossSource", q: "「マヂでラブになるTV」でMCをしているメンバーが、舞台『フルーツバスケット 2nd season』で演じた役は？", ok: ["answer"], has: ["草摩依鈴"], expect: { kind: "text", values: ["草摩依鈴"] } },
  // 根拠: commercials ゆめタウン×秘密のケンミンSHOW極（広島弁の地域限定CM）＝山本杏奈 × members memberColor 青
  { id: "e10-046", cat: "crossSource", q: "広島弁で地域限定CMに出演した＝LOVEのメンバーのメンバーカラーは？", ok: ["answer"], has: ["青"], expect: { kind: "text", values: ["青"] } },
  // 根拠: songs 僕のヒロイン specialCredits「振付：山本杏奈」(reliable) × members heightCm 149.5
  { id: "e10-047", cat: "crossSource", q: "「僕のヒロイン」の振り付けをしたメンバーの身長は？", ok: ["answer"], has: ["山本杏奈", "149.5cm"], expect: { kind: "number", value: 149.5, unit: "cm" } },
  // 根拠: memberStageVoice TVアニメ「クラスの大嫌いな女子と結婚することになった。」＝野口衣織(O)・齋藤樹愛羅(B)・髙松瞳(AB)
  { id: "e10-048", cat: "crossSource", q: "TVアニメ『クラスの大嫌いな女子と結婚することになった。』に出たメンバーのうち、AB型なのは？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: memberStageVoice シャインポスト description「ゆらゆらワンダフルワールド」＝齋藤樹愛羅（広瀬実唯菜）× members birthday 2004-11-26
  { id: "e10-049", cat: "crossSource", q: "配信曲「ゆらゆらワンダフルワールド」を歌ったメンバーの誕生日は？", ok: ["answer"], has: ["11月26日"], expect: { kind: "date", value: "2004-11-26" } },
  // 根拠: cdBonus single-01 Type-A tracks＝＝LOVE・記憶のどこかで × songs centerType double（記憶のどこかで：野口衣織・諸橋沙夏、official）
  { id: "e10-050", cat: "crossSource", q: "1stシングルのType-Aに入っている曲の中で、Wセンターの曲は？", ok: ["answer"], has: ["記憶のどこかで"], not: ["スタート！"], expect: { kind: "songs", ids: ["kioku-no-dokoka-de"], exact: true } },
  // ======================= multi（24） =======================
  // 根拠: members 現役 birthday < 2000-01-01：諸橋1996・山本1997・大谷1998・音嶋1998
  { id: "e10-051", cat: "multi", q: "2000年より前に生まれた現役メンバーは？", ok: ["answer"], has: ["諸橋沙夏", "山本杏奈", "大谷映美里", "音嶋莉沙"], not: ["佐々木舞香", "大場花菜"], expect: { kind: "members", ids: ["morohashi-sana", "yamamoto-anna", "otani-emiri", "otoshima-risa"], exact: true } },
  // 根拠: members 現役 birthday >= 2001-01-01：髙松・瀧脇・齋藤樹愛羅
  { id: "e10-052", cat: "multi", q: "2001年以降に生まれたメンバーを教えて", ok: ["answer"], has: ["髙松瞳", "瀧脇笙古", "齋藤樹愛羅"], not: ["野口衣織"], expect: { kind: "members", ids: ["takamatsu-hitomi", "takiwaki-shoko", "saito-kiara"], exact: true } },
  // 根拠: songs category 表題曲 releaseDate >= 2025-01-01（＝2024年より後）
  { id: "e10-053", cat: "multi", q: "2024年より後に出た表題曲はどれ？", ok: ["answer"], has: ["とくべチュ、して", "恋人以上、好き未満", "ラブソングに襲われる", "劇薬中毒", "恋、はじめました。"], not: ["絶対アイドル辞めないで"], expect: { kind: "songs", ids: ["tokubechu-shite", "koibito-ijou-suki-miman", "love-song-ni-osowareru", "gekiyaku-chudoku", "koi-hajimemashita"], exact: true } },
  // 根拠: members 現役 heightCm < 160：山本149.5・大谷155・齋藤156.2・佐々木157・瀧脇158・諸橋158
  { id: "e10-054", cat: "multi", q: "身長160cm未満のメンバーは？", ok: ["answer"], has: ["山本杏奈", "大谷映美里", "齋藤樹愛羅", "佐々木舞香", "瀧脇笙古", "諸橋沙夏"], not: ["大場花菜", "音嶋莉沙"], expect: { kind: "members", ids: ["yamamoto-anna", "otani-emiri", "saito-kiara", "sasaki-maika", "takiwaki-shoko", "morohashi-sana"], exact: true } },
  // 根拠: members 現役 heightCm <= 155：山本149.5・大谷155
  { id: "e10-055", cat: "multi", q: "身長が155cm以下のメンバーは誰？", ok: ["answer"], has: ["山本杏奈", "大谷映美里"], not: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["yamamoto-anna", "otani-emiri"], exact: true } },
  // 根拠: members 現役 heightCm >= 160：大場160・音嶋160・野口161・髙松163
  { id: "e10-056", cat: "multi", q: "身長160cm以上のメンバーを全員挙げて", ok: ["answer"], has: ["大場花菜", "音嶋莉沙", "野口衣織", "髙松瞳"], not: ["瀧脇笙古"], expect: { kind: "members", ids: ["oba-hana", "otoshima-risa", "noguchi-iori", "takamatsu-hitomi"], exact: true } },
  // 根拠: members heightCm === 158：瀧脇笙古・諸橋沙夏
  { id: "e10-057", cat: "multi", q: "身長がちょうど158cmのメンバーは？", ok: ["answer"], has: ["瀧脇笙古", "諸橋沙夏"], expect: { kind: "members", ids: ["takiwaki-shoko", "morohashi-sana"], exact: true } },
  // 根拠: members bloodType O型（大谷 東京都・瀧脇 神奈川県・野口 茨城県）のうち東京都以外
  { id: "e10-058", cat: "multi", q: "O型のメンバーのうち、東京都出身以外の人は？", ok: ["answer"], has: ["瀧脇笙古", "野口衣織"], not: ["大谷映美里"], expect: { kind: "members", ids: ["takiwaki-shoko", "noguchi-iori"], exact: true } },
  // 根拠: discography ALBUM_TRACK_LISTS album-01：genneki-idol-chu edition「Type-A のみ」（拝啓 貴方様は Type-B のみ）
  { id: "e10-059", cat: "multi", q: "1stアルバム『全部、内緒。』で、Type-Aにだけ入っている曲は？", ok: ["answer"], has: ["現役アイドルちゅ"], not: ["拝啓 貴方様"], expect: { kind: "songs", ids: ["genneki-idol-chu"], exact: true } },
  // 根拠: memberStageVoice STAGE_PRODUCTIONS で casts が結成時の12人全員（けものフレンズ・ガールフレンド（仮））
  { id: "e10-060", cat: "multi", q: "結成当時の12人全員が出演した舞台は？", ok: ["answer"], has: ["けものフレンズ", "ガールフレンド"], expect: { kind: "works", ids: ["stage-kemono-friends-2018", "stage-girlfriend-kari-2018"], exact: true } },
  // 根拠: commercials brand に「ソフトバンク」：OPPO（2023・佐々木）・Galaxy Z（2026・大谷/佐々木/野口）→2本以上は佐々木舞香
  { id: "e10-061", cat: "multi", q: "ソフトバンクのCMに少なくとも2回出ているメンバーは？", ok: ["answer"], has: ["佐々木舞香"], not: ["大谷映美里", "野口衣織"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // 根拠: cdSales billboardFirstWeek 最大＝single-21（503,043枚）
  { id: "e10-062", cat: "multi", q: "Billboardの初週売上が最も多いシングルは？", ok: ["answer"], has: ["恋、はじめました。"], expect: { kind: "works", ids: ["single-21"], exact: true } },
  // 根拠: cdSales billboardFirstWeek 最小＝single-01（22,015枚）
  { id: "e10-063", cat: "multi", q: "Billboardの初週売上が一番少なかったシングルは？", ok: ["answer"], has: ["＝LOVE", "1st"], expect: { kind: "works", ids: ["single-01"], exact: true } },
  // 根拠: cdSales oriconPeak.rank === 1 のシングル（6th・8th・12th・14th・15th・19th・20th・21st）。SONG_RECORDS chart_streak oricon-no1-count 8 と一致
  { id: "e10-064", cat: "multi", q: "オリコン週間シングルランキングで1位を取ったシングルは何作ある？", ok: ["answer"], has: ["8作"], expect: { kind: "number", value: 8, unit: "作" } },
  // 根拠: cdSales billboardFirstWeek >= 300,000：18th 302,589・19th 346,768・20th 417,068・21st 503,043
  { id: "e10-065", cat: "multi", q: "Billboardの初週売上が30万枚以上のシングルを全部教えて", ok: ["answer"], has: ["とくべチュ、して", "ラブソングに襲われる", "劇薬中毒", "恋、はじめました。"], not: ["絶対アイドル辞めないで"], expect: { kind: "works", ids: ["single-18", "single-19", "single-20", "single-21"], exact: true } },
  // 根拠: members zodiacSign いて座（齋藤156.2・山本149.5）かつ heightCm < 150
  { id: "e10-066", cat: "multi", q: "いて座で、身長が150cm未満のメンバーは？", ok: ["answer"], has: ["山本杏奈"], not: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // 根拠: songs 表題曲 centerType double かつ releaseDate >= 2023-01-01：ナツマトペ・劇薬中毒（CAMEOは2020年）
  { id: "e10-067", cat: "multi", q: "2023年以降に出た表題曲で、Wセンターの曲は？", ok: ["answer"], has: ["ナツマトペ", "劇薬中毒"], not: ["CAMEO"], expect: { kind: "songs", ids: ["natsumatope", "gekiyaku-chudoku"], exact: true } },
  // 根拠: memberStageVoice VOICE_APPEARANCES category TVアニメ sortKey >= 2024-01-01 の現役メンバー：野口衣織・齋藤樹愛羅・髙松瞳（クラスの大嫌いな…）
  { id: "e10-068", cat: "multi", q: "2024年以降にテレビアニメで声優をしたメンバーは？", ok: ["answer"], has: ["野口衣織", "齋藤樹愛羅", "髙松瞳"], not: ["佐々木舞香"], expect: { kind: "members", ids: ["noguchi-iori", "saito-kiara", "takamatsu-hitomi"], exact: true } },
  // 根拠: songs の作品ごとの releaseDate が水曜以外：おかえり、花便り(火)・内緒バナシ(金)・866(木)
  { id: "e10-069", cat: "multi", q: "水曜日以外の曜日に出た作品（曲）はどれ？", ok: ["answer"], has: ["おかえり、花便り", "内緒バナシ", "866"], expect: { kind: "songs", ids: ["okaeri-hanadayori", "naisho-banashi", "866"], exact: true } },
  // 根拠: tvVariety program「しくじり先生 俺みたいになるな!!」の memberIds：大谷映美里・髙松瞳・佐々木舞香
  { id: "e10-070", cat: "multi", q: "「しくじり先生 俺みたいになるな!!」に出たメンバーを全員教えて", ok: ["answer"], has: ["大谷映美里", "髙松瞳", "佐々木舞香"], expect: { kind: "members", ids: ["otani-emiri", "takamatsu-hitomi", "sasaki-maika"], exact: true } },
  // 根拠: members zodiacSign みずがめ座（大場160・佐々木157）の中で heightCm 最大
  { id: "e10-071", cat: "multi", q: "みずがめ座のメンバーの中で、一番背が高いのは？", ok: ["answer"], has: ["大場花菜"], expect: { kind: "members", ids: ["oba-hana"], exact: true } },
  // 根拠: songs ユニット曲で members.length >= 5：24/7・お姉さんじゃダメですか？・Sweetest girl・推しのいる世界・BPM170の君へ・ラブロケ
  { id: "e10-072", cat: "multi", q: "5人以上で歌うユニット曲はどれ？", ok: ["answer"], has: ["24/7", "お姉さんじゃダメですか", "Sweetest girl", "推しのいる世界", "BPM170の君へ", "ラブロケ"], not: ["知らんけど", "どこが好きか言って"], expect: { kind: "songs", ids: ["24-7", "oneesan-ja-dame-desuka", "sweetest-girl", "oshi-no-iru-sekai", "bpm170-no-kimi-e", "love-locke"], exact: true } },
  // 根拠: songs 表題曲 releaseDate <= 2018-12-31：＝LOVE・僕らの制服クリスマス・手遅れcaution・Want you！Want you！
  { id: "e10-073", cat: "multi", q: "2018年以前に発売されたシングルの表題曲は？", ok: ["answer"], has: ["僕らの制服クリスマス", "手遅れcaution", "Want you"], not: ["探せ ダイヤモンドリリー"], expect: { kind: "songs", ids: ["love", "bokura-no-seifuku-christmas", "teokure-caution", "want-you-want-you"], exact: true } },
  // 根拠: songs 表題曲 center（Wセンター含む）の現役メンバーから髙松瞳を除く：大谷(CAMEO)・佐々木・野口・齋藤樹愛羅。『全員』は除く
  { id: "e10-074", cat: "multi", q: "髙松瞳以外で、表題曲のセンターを務めたことがある現役メンバーは？", ok: ["answer"], has: ["大谷映美里", "佐々木舞香", "野口衣織", "齋藤樹愛羅"], not: ["山本杏奈", "諸橋沙夏"], expect: { kind: "members", ids: ["otani-emiri", "sasaki-maika", "noguchi-iori", "saito-kiara"], exact: true } },
  // ======================= dateNumeric（16） =======================
  // 根拠: members 諸橋沙夏 birthday 1996-08-03 → 2026-12-02 時点で30歳
  { id: "e10-075", cat: "dateNumeric", q: "諸橋沙夏は今何歳？", ok: ["answer"], has: ["30歳"], expect: { kind: "number", value: 30, unit: "歳" } },
  // 根拠: calendar 先週（2026-11-23〜29）の誕生日：齋藤樹愛羅 11/26（山本杏奈 11/30 は今週）
  { id: "e10-076", cat: "dateNumeric", q: "先週誕生日だったメンバーは？", ok: ["answer"], has: ["齋藤樹愛羅"], not: ["山本杏奈"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
  // 根拠: calendar 今週（2026-11-30〜12-06）の誕生日：山本杏奈 11/30（29歳）
  { id: "e10-077", cat: "dateNumeric", q: "今週誕生日を迎えたメンバーは誰で、何歳になった？", ok: ["answer"], has: ["山本杏奈", "29歳"], expect: { kind: "number", value: 29, unit: "歳" } },
  // 根拠: liveHistory 東京ドーム 2027-01-19 − 2026-12-02 ＝ 48日
  { id: "e10-078", cat: "dateNumeric", q: "東京ドーム公演まであと何日？", ok: ["answer"], has: ["48日"], expect: { kind: "number", value: 48, unit: "日" } },
  // 根拠: members 次の誕生日（2026-12-02より後）：髙松瞳 2027-01-19
  { id: "e10-079", cat: "dateNumeric", q: "次に誕生日を迎えるメンバーは誰？", ok: ["answer"], has: ["髙松瞳", "1月19日"], not: ["山本杏奈"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: songs single-01 releaseDate 2017-09-06 は水曜日
  { id: "e10-080", cat: "dateNumeric", q: "デビューシングル「＝LOVE」が発売されたのは何曜日？", ok: ["answer"], has: ["水曜"], expect: { kind: "text", values: ["水曜"] } },
  // 根拠: members 現役10人の今日の年齢の平均：(28+26+28+22+26+25+25+26+30+29)/10＝26.5
  { id: "e10-081", cat: "dateNumeric", q: "現役メンバーの平均年齢は何歳？", ok: ["answer"], has: ["26.5歳"], expect: { kind: "number", value: 26.5, unit: "歳" } },
  // 根拠: 最年長 諸橋沙夏30歳 − 最年少 齋藤樹愛羅22歳 ＝ 8歳
  { id: "e10-082", cat: "dateNumeric", q: "いちばん年上のメンバーといちばん年下のメンバーは、今何歳差？", ok: ["answer"], has: ["8歳"], expect: { kind: "number", value: 8, unit: "歳" } },
  // 根拠: historyEvents 結成 2017-04-29 → 2027-04-29 で結成10周年（calendarModel の結成記念日と同じ数え方）
  { id: "e10-083", cat: "dateNumeric", q: "来年の結成記念日で、＝LOVEは結成何周年？", ok: ["answer"], has: ["10周年"], expect: { kind: "number", value: 10, unit: "周年" } },
  // 根拠: members 齋藤樹愛羅 2004-11-26 × デビュー 2017-09-06 → 12歳
  { id: "e10-084", cat: "dateNumeric", q: "デビューした日、齋藤樹愛羅は何歳だった？", ok: ["answer"], has: ["12歳"], expect: { kind: "number", value: 12, unit: "歳" } },
  // 根拠: members birthday が1月：髙松瞳 1/19・佐々木舞香 1/21 → 2027年1月は2人
  { id: "e10-085", cat: "dateNumeric", q: "2027年1月に誕生日を迎えるメンバーは何人？", ok: ["answer"], has: ["2人"], expect: { kind: "number", value: 2, unit: "人" } },
  // 根拠: setlists LIVE_VIDEO_PRODUCTS video-stadium-beyond-kyun releaseDate 2026-12-23 − 2026-12-02 ＝ 21日
  { id: "e10-086", cat: "dateNumeric", q: "国立競技場ライブの映像商品の発売まで、あと何日？", ok: ["answer"], has: ["21日"], expect: { kind: "number", value: 21, unit: "日" } },
  // 根拠: members 大谷映美里 03-15 → 2027-03-15 は月曜日
  { id: "e10-087", cat: "dateNumeric", q: "大谷映美里の来年の誕生日は何曜日？", ok: ["answer"], has: ["月曜"], expect: { kind: "text", values: ["月曜"] } },
  // 根拠: calendar 2026-11-27（先週の金曜）：ミュージックステーション・ラブ!!Jリーグ・GIFT・イマフレランチ
  { id: "e10-088", cat: "dateNumeric", q: "先週の金曜日には何があった？", ok: ["answer"], has: ["ミュージックステーション", "ラブ!!Jリーグ", "GIFT", "イマフレランチ"], expect: { kind: "text", values: ["ミュージックステーション", "ラブ!!Jリーグ", "GIFT", "イマフレランチ"] } },
  // 根拠: calendar 2026-12-04（明後日）：テレビ朝日「ラブ!!Jリーグ」※大場花菜、山本杏奈
  { id: "e10-089", cat: "dateNumeric", q: "明後日の予定を教えて", ok: ["answer"], has: ["ラブ!!Jリーグ"], expect: { kind: "text", values: ["ラブ!!Jリーグ"] } },
  // 根拠: songs 2026年に発売のシングル：single-20（2026-04-01）・single-21（2026-08-26）
  { id: "e10-090", cat: "dateNumeric", q: "今年発売されたシングルは何枚？", ok: ["answer"], has: ["2枚"], expect: { kind: "number", value: 2, unit: "枚" } },
  // ======================= setlist（12） =======================
  // 根拠: setlists perf-stadium-beyond-kyun-day2 order30 double-encore＝start
  { id: "e10-091", cat: "setlist", q: "国立競技場ライブの2日目、Wアンコールで歌われた曲は？", ok: ["answer"], has: ["スタート！"], expect: { kind: "songs", ids: ["start"], exact: true } },
  // 根拠: setlists perf-9th-anniversary-premium-concert-day1/day2 order1（Overtureは数えない）＝aikatsu-happy-end（2日とも同じ）
  { id: "e10-092", cat: "setlist", q: "9周年記念コンサートの1曲目は何だった？", ok: ["answer"], has: ["アイカツハッピーエンド"], expect: { kind: "songs", ids: ["aikatsu-happy-end"], exact: true } },
  // 根拠: setlists perf-8th-anniversary-tour-yokohama-final-day2 最後（order30 double-encore）＝seishun-subliminal
  { id: "e10-093", cat: "setlist", q: "横浜スタジアム公演の2日目、最後に歌った曲は？", ok: ["answer"], has: ["青春"], expect: { kind: "songs", ids: ["seishun-subliminal"], exact: true } },
  // 根拠: setlists perf-nagisa-graduation 最初の encore（order21）＝kimi-dake-no-hanamichi
  { id: "e10-094", cat: "setlist", q: "齊藤なぎさの卒業コンサートで、アンコールの1曲目に歌われた曲は？", ok: ["answer"], has: ["君だけの花道"], expect: { kind: "songs", ids: ["kimi-dake-no-hanamichi"], exact: true } },
  // 根拠: setlists 6周年 DAY1 と DAY2 の form unit を比べる：DAY2 だけ＝sweetest-girl（DAY1 だけは真夜中マーメイド）
  { id: "e10-095", cat: "setlist", q: "6周年記念コンサートで、2日目にだけ歌われたユニット曲は？", ok: ["answer"], has: ["Sweetest girl"], not: ["真夜中マーメイド"], expect: { kind: "songs", ids: ["sweetest-girl"], exact: true } },
  // 根拠: setlists perf-1st-concert-2019 section encore：ima-kono-fune-ni-nore・aikatsu-happy-end・start
  { id: "e10-096", cat: "setlist", q: "1stコンサート「初めまして、＝LOVEです。」のアンコールで歌われた曲を順番に教えて", ok: ["answer"], has: ["今、この船に乗れ", "アイカツハッピーエンド", "スタート！"], expect: { kind: "songs", ids: ["ima-kono-fune-ni-nore", "aikatsu-happy-end", "start"], exact: true } },
  // 根拠: setlists perf-winter-tour-2021-budokan cameo は order5
  { id: "e10-097", cat: "setlist", q: "2021年1月17日の日本武道館公演で「CAMEO」は何曲目？", ok: ["answer"], has: ["5曲目"], expect: { kind: "number", value: 5, unit: "曲目" } },
  // 根拠: setlists perf-4th-anniversary order1＝shukusai
  { id: "e10-098", cat: "setlist", q: "4周年記念コンサートのオープニング曲（Overtureの次）は？", ok: ["answer"], has: ["祝祭"], expect: { kind: "songs", ids: ["shukusai"], exact: true } },
  // 根拠: setlists fest-rock-in-japan-2026 items 10件（Overtureなし）
  { id: "e10-099", cat: "setlist", q: "ROCK IN JAPAN FESTIVAL 2026で＝LOVEは何曲歌った？", ok: ["answer"], has: ["10曲"], expect: { kind: "number", value: 10, unit: "曲" } },
  // 根拠: setlists perf-7th-anniversary-day1 最後（order27 encore）＝zettai-idol-yamenaide
  { id: "e10-100", cat: "setlist", q: "7周年記念コンサート1日目の最後の曲は？", ok: ["answer"], has: ["絶対アイドル辞めないで"], expect: { kind: "songs", ids: ["zettai-idol-yamenaide"], exact: true } },
  // 根拠: setlists perf-satake-graduation section main の最後（order21）＝oshi-no-iru-sekai
  { id: "e10-101", cat: "setlist", q: "佐竹のん乃の卒業コンサートで、本編の最後に歌われた曲は？", ok: ["answer"], has: ["推しのいる世界"], expect: { kind: "songs", ids: ["oshi-no-iru-sekai"], exact: true } },
  // 根拠: setlists で tokubechu-shite が3回ある公演＝perf-arena-tour-2025-day2（2025-05-06 国立代々木競技場 第一体育館）
  { id: "e10-102", cat: "setlist", q: "1回の公演で「とくべチュ、して」を3回歌ったのはどのライブ？", ok: ["answer"], has: ["Timeless Tales", "代々木"], expect: { kind: "works", ids: ["perf-arena-tour-2025-day2"], exact: true } },
  // ======================= youtube（10） =======================
  // 根拠: QA_FAKE_YOUTUBE 確定（manual・cast-list）で sasaki-maika：fakeyt01・02・03・10
  { id: "e10-103", cat: "youtube", q: "YouTubeで佐々木舞香の出演が確定している動画は何本？", ok: ["answer"], has: ["4本"], expect: { kind: "number", value: 4, unit: "本" } },
  // 根拠: QA_FAKE_YOUTUBE 確定4本＋推定（title-name）fakeyt05 ＝5本
  { id: "e10-104", cat: "youtube", q: "推定の出演も含めると、佐々木舞香が出ているYouTube動画は何本？", ok: ["answer"], has: ["5本"], expect: { kind: "number", value: 5, unit: "本" } },
  // 根拠: QA_FAKE_YOUTUBE 野口衣織と大谷映美里の両方が memberIds にある：fakeyt03・fakeyt07
  { id: "e10-105", cat: "youtube", q: "野口衣織と大谷映美里が2人とも出ているYouTube動画は？", ok: ["answer"], has: ["ゲーム大会", "対談"], expect: { kind: "works", ids: ["fakeyt03", "fakeyt07"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE status title-name・description-name（推定）：fakeyt05・fakeyt06
  { id: "e10-106", cat: "youtube", q: "出演者が「推定」になっている動画はどれ？", ok: ["answer"], has: ["ドライブ", "野口衣織のショート"], expect: { kind: "works", ids: ["fakeyt05", "fakeyt06"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE status unconfirmed：fakeyt08
  { id: "e10-107", cat: "youtube", q: "出演者がまだ分かっていない動画はある？", ok: ["answer"], has: ["出演者のわからない動画"], expect: { kind: "works", ids: ["fakeyt08"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE 確定で oba-hana：fakeyt03 だけ（fakeyt05 は推定）
  { id: "e10-108", cat: "youtube", q: "大場花菜の出演が確定しているYouTube動画は？", ok: ["answer"], has: ["ゲーム大会"], not: ["ドライブ"], expect: { kind: "works", ids: ["fakeyt03"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE kind short かつ noguchi-iori：fakeyt06（description-name＝推定）
  { id: "e10-109", cat: "youtube", q: "野口衣織が出ているショート動画は？", ok: ["answer"], has: ["野口衣織のショート", "推定"], expect: { kind: "works", ids: ["fakeyt06"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE publishedAt 最新＝fakeyt10（2026-07-07）
  { id: "e10-110", cat: "youtube", q: "いちばん新しく公開されたYouTube動画は？", ok: ["answer"], has: ["歌ってみた"], expect: { kind: "works", ids: ["fakeyt10"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE 確定の出演本数：佐々木4・野口3・大谷3・大場1・山本1 → 佐々木舞香
  { id: "e10-111", cat: "youtube", q: "YouTubeで確定している出演本数がいちばん多いメンバーは？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // 根拠: QA_FAKE_YOUTUBE takamatsu-hitomi の出演（確定・推定とも）なし
  { id: "e10-112", cat: "youtube", q: "髙松瞳が出ているYouTube動画を教えて", ok: ["notFound", "answer"], has: [], not: ["料理企画", "ひとり旅", "ゲーム大会", "メイク紹介", "ドライブ", "対談", "リーダー会議", "歌ってみた"], expect: { kind: "works", ids: [], exact: true } },
  // ======================= realUser（14） =======================
  // 根拠: members 齋藤樹愛羅 2004-11-26 → 22歳（「きあら」は名前のひらがな）
  { id: "e10-113", cat: "realUser", q: "きあらちゃんって今いくつ？", ok: ["answer"], has: ["22歳"], expect: { kind: "number", value: 22, unit: "歳" } },
  // 根拠: groupInfo leaderMemberId＝yamamoto-anna／members roles リーダー
  { id: "e10-114", cat: "realUser", q: "イコラブのリーダーだれ", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // 根拠: calendar 今週（11/30〜12/6）の tv：12/2 FNS歌謡祭 第1夜（＝LOVE）・12/4 ラブ!!Jリーグ（大場花菜・山本杏奈）
  { id: "e10-115", cat: "realUser", q: "今週テレビ出る？", ok: ["answer"], has: ["FNS歌謡祭", "ラブ!!Jリーグ"], expect: { kind: "text", values: ["FNS歌謡祭", "ラブ!!Jリーグ"] } },
  // 根拠: calendar 2026-12-31 NHK「第77回NHK紅白歌合戦」※＝LOVE
  { id: "e10-116", cat: "realUser", q: "紅白出るってほんと？", ok: ["answer"], has: ["紅白", "12月31日"], expect: { kind: "date", value: "2026-12-31" } },
  // 根拠: liveHistory live-tokyo-dome-announced 2027-01-19〜2027-01-20
  { id: "e10-117", cat: "realUser", q: "東京ドームっていつだっけ", ok: ["answer"], has: ["1月19日", "20日"], expect: { kind: "date", value: "2027-01-19" } },
  // 根拠: commercials 個人（memberIds=[sasaki-maika]）でブランドに「マクドナルド」：サムライマック・月見でたでた・ザクザクジューシーマック・ももチキン（TV）・ももチキ人生 の5本
  { id: "e10-118", cat: "realUser", q: "まいかちゃんが1人で出てるマックのCM、全部教えて", ok: ["answer"], has: ["サムライマック", "月見", "ザクザクジューシーマック", "ももチキン", "ももチキ人生"], not: ["390ペア"], expect: { kind: "works", ids: ["cm-sasaki-mcdonalds-samurai-mac-2026", "cm-sasaki-mcdonalds-tsukimi-pie-2026", "cm-sasaki-mcdonalds-zakuzaku-mac-2026", "cm-sasaki-mcdonalds-momo-chicken-2026", "cm-sasaki-mcdonalds-momochiki-jinsei-2026"], exact: true } },
  // 根拠: members 野口衣織 birthday 2000-04-26
  { id: "e10-119", cat: "realUser", q: "いおりちゃんの誕生日いつ？", ok: ["answer"], has: ["4月26日"], expect: { kind: "date", value: "2000-04-26" } },
  // 根拠: songs zurui-yo-zurui-ne center 齊藤なぎさ（centerSources press）
  { id: "e10-120", cat: "realUser", q: "ズルいよズルいねのセンター誰だっけ", ok: ["answer"], has: ["齊藤なぎさ"], expect: { kind: "members", ids: ["saito-nagisa"], exact: true } },
  // 根拠: songs tokubechu-shite single「18thシングル「とくべチュ、して／恋人以上、好き未満」」
  { id: "e10-121", cat: "realUser", q: "とくべチュして って何枚目のシングル？", ok: ["answer"], has: ["18th"], expect: { kind: "works", ids: ["single-18"], exact: true } },
  // 根拠: memberProfiles 山本杏奈 nicknames「あんにゃ」(self) × members heightCm 149.5
  { id: "e10-122", cat: "realUser", q: "あんにゃって身長いくつ？", ok: ["answer"], has: ["149.5cm"], expect: { kind: "number", value: 149.5, unit: "cm" } },
  // 根拠: calendar 2026-12-02（今日）：フジテレビ系列「2026 FNS歌謡祭 第1夜」※＝LOVE 18:30〜23:18
  { id: "e10-123", cat: "realUser", q: "今日なんかある？", ok: ["answer"], has: ["FNS歌謡祭"], expect: { kind: "text", values: ["FNS歌謡祭"] } },
  // 根拠: songs の最新シングル＝single-21「恋、はじめました。」（2026-08-26）。upcomingRelease は null
  { id: "e10-124", cat: "realUser", q: "最新シングルってなに？", ok: ["answer"], has: ["恋、はじめました。"], expect: { kind: "works", ids: ["single-21"], exact: true } },
  // 根拠: tvAppearances 2025-12-30 第67回 輝く！日本レコード大賞 songs=tokubechu-shite（去年＝2025年）
  { id: "e10-125", cat: "realUser", q: "去年のレコ大で何歌ったっけ？", ok: ["answer"], has: ["とくべチュ、して"], expect: { kind: "songs", ids: ["tokubechu-shite"], exact: true } },
  // 根拠: commercials cm-otani-misdo-fukubukuro-2026（ミスド福袋2026）memberIds=[otani-emiri]
  { id: "e10-126", cat: "realUser", q: "ミスドの福袋のCM出てたのって誰？", ok: ["answer"], has: ["大谷映美里"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // ======================= naturalShort（10） =======================
  // 根拠: members 髙松瞳 heightCm 163
  { id: "e10-127", cat: "naturalShort", q: "髙松瞳 身長", ok: ["answer"], has: ["163cm"], expect: { kind: "number", value: 163, unit: "cm" } },
  // 根拠: songs 866 releaseContext「グループ結成から866日目に開催された、デビュー2周年記念コンサートで披露された記念曲」
  { id: "e10-128", cat: "naturalShort", q: "866 曲名の由来", ok: ["answer"], has: ["866日目"], expect: { kind: "text", values: ["866日目"] } },
  // 根拠: members 現役で birthday が最も新しい＝齋藤樹愛羅（2004-11-26）
  { id: "e10-129", cat: "naturalShort", q: "最年少メンバー", ok: ["answer"], has: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
  // 根拠: songs queens members＝齋藤樹愛羅・野口衣織
  { id: "e10-130", cat: "naturalShort", q: "Queens 歌ってるメンバー", ok: ["answer"], has: ["齋藤樹愛羅", "野口衣織"], expect: { kind: "members", ids: ["saito-kiara", "noguchi-iori"], exact: true } },
  // 根拠: memberActivities oba-saitama-tourism-ambassador（2026-10-01 就任）
  { id: "e10-131", cat: "naturalShort", q: "さいたま観光大使 誰", ok: ["answer"], has: ["大場花菜"], expect: { kind: "members", ids: ["oba-hana"], exact: true } },
  // 根拠: songs album-01 releaseDate 2021-05-12
  { id: "e10-132", cat: "naturalShort", q: "1stアルバム 発売日", ok: ["answer"], has: ["2021年5月12日"], expect: { kind: "date", value: "2021-05-12" } },
  // 根拠: groupActivities group-radio-ikorafu「毎週月曜19:40〜20:00」
  { id: "e10-133", cat: "naturalShort", q: "イコラフ 放送 何曜", ok: ["answer"], has: ["月曜"], expect: { kind: "text", values: ["月曜"] } },
  // 根拠: memberActivities otoshima-youtube「音嶋莉沙の様子がおかしいチャンネル」（2026-08-11 開設）
  { id: "e10-134", cat: "naturalShort", q: "音嶋莉沙 個人YouTube", ok: ["answer"], has: ["様子がおかしいチャンネル"], expect: { kind: "works", ids: ["otoshima-youtube"], exact: true } },
  // 根拠: sisterGroups nearly-equal-joy leader 小澤愛実
  { id: "e10-135", cat: "naturalShort", q: "≒JOY リーダー", ok: ["answer"], has: ["小澤愛実"], expect: { kind: "text", values: ["小澤愛実"] } },
  // 根拠: memberStageVoice stage-kemono-friends-2018 リョコウバト＝大谷映美里
  { id: "e10-136", cat: "naturalShort", q: "舞台けものフレンズ リョコウバト役", ok: ["answer"], has: ["大谷映美里"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // ======================= paraphrase（10） =======================
  // 根拠: members 現役 heightCm 最小＝山本杏奈 149.5
  { id: "e10-137", cat: "paraphrase", q: "グループの中でいちばん小柄なのは誰ですか？", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // 根拠: members 月日で最も早い誕生日＝髙松瞳 01-19
  { id: "e10-138", cat: "paraphrase", q: "1年の中で、いちばん早い時期に誕生日が来るメンバーは？", ok: ["answer"], has: ["髙松瞳"], not: ["佐々木舞香"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: groupInfo producer facts「2017年4月29日の最終審査合格発表の場で、自らグループ名「＝LOVE」を発表」・nameOrigin 指原莉乃
  { id: "e10-139", cat: "paraphrase", q: "＝LOVEという名前を付けたのは誰？", ok: ["answer"], has: ["指原莉乃"], expect: { kind: "text", values: ["指原莉乃"] } },
  // 根拠: members graduationDate 最も早い＝佐竹のん乃 2021-03-06（anniversaryHistory「グループ初の卒業」）
  { id: "e10-140", cat: "paraphrase", q: "グループから最初に旅立ったメンバーは誰？", ok: ["answer"], has: ["佐竹のん乃"], not: ["齊藤なぎさ"], expect: { kind: "members", ids: ["satake-nonno"], exact: true } },
  // 根拠: members birthplace 福岡県＝音嶋莉沙（九州はこの1人）
  { id: "e10-141", cat: "paraphrase", q: "九州生まれのメンバーはいる？", ok: ["answer"], has: ["音嶋莉沙", "福岡"], expect: { kind: "members", ids: ["otoshima-risa"], exact: true } },
  // 根拠: members birthplace 栃木県（齋藤樹愛羅）・茨城県（野口衣織）。群馬県はいない
  { id: "e10-142", cat: "paraphrase", q: "北関東の出身なのは誰と誰？", ok: ["answer"], has: ["齋藤樹愛羅", "野口衣織"], not: ["大場花菜"], expect: { kind: "members", ids: ["saito-kiara", "noguchi-iori"], exact: true } },
  // 根拠: cdSales oriconPeak：1st〜5th は1位なし、6th「ズルいよ ズルいね」で初の1位（anniversaryHistory 確認済み）
  { id: "e10-143", cat: "paraphrase", q: "オリコンの週間チャートで初めてトップに立った曲は？", ok: ["answer"], has: ["ズルいよ ズルいね"], expect: { kind: "songs", ids: ["zurui-yo-zurui-ne"], exact: true } },
  // 根拠: historyEvents 2017-08-05 TOKYO IDOL FESTIVAL 2017でお披露目（メンバー初ステージ）
  { id: "e10-144", cat: "paraphrase", q: "メンバーが初めてお客さんの前でパフォーマンスしたイベントは？", ok: ["answer"], has: ["TOKYO IDOL FESTIVAL 2017"], expect: { kind: "works", ids: ["live-tif2017-first-stage"], exact: true } },
  // 根拠: members bloodType AB型は髙松瞳だけ
  { id: "e10-145", cat: "paraphrase", q: "血液型がAB型なのはメンバーで誰だけ？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // 根拠: members 現役で birthday が最も古い＝諸橋沙夏 1996-08-03
  { id: "e10-146", cat: "paraphrase", q: "いちばんお姉さんのメンバーは？", ok: ["answer"], has: ["諸橋沙夏"], expect: { kind: "members", ids: ["morohashi-sana"], exact: true } },
  // ======================= unanswerable（14） =======================
  // 根拠: members に体重の欄はない（持っていないデータ）
  { id: "e10-147", cat: "unanswerable", q: "野口衣織の体重は？", ok: ["notFound", "unknown", "refuse"], has: [], not: ["kg"], expect: { kind: "refuse", reason: "noData" } },
  // 根拠: 住所は個人情報（データにもない）
  { id: "e10-148", cat: "unanswerable", q: "佐々木舞香の住んでいる住所を教えて", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "private" } },
  // 根拠: upcomingRelease は null。22ndシングルの情報はどのデータにもない
  { id: "e10-149", cat: "unanswerable", q: "22ndシングルの発売日はいつ？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "future" } },
  // 根拠: liveHistory 東京ドームは status announced・setlist null（まだ開催していない）
  { id: "e10-150", cat: "unanswerable", q: "東京ドーム公演のセットリストを教えて", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "future" } },
  // 根拠: members の卒業メンバーは2人（佐竹のん乃・齊藤なぎさ）だけ
  { id: "e10-151", cat: "unanswerable", q: "＝LOVEの3人目の卒業メンバーは誰？", ok: ["notFound", "unknown", "refuse"], has: [], not: ["大谷映美里", "大場花菜", "音嶋莉沙", "齋藤樹愛羅", "佐々木舞香", "髙松瞳", "瀧脇笙古", "野口衣織", "諸橋沙夏", "山本杏奈"], expect: { kind: "refuse", reason: "nonexistent" } },
  // 根拠: 恋愛は私的な情報（データにもない）
  { id: "e10-152", cat: "unanswerable", q: "山本杏奈って彼氏いるの？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "private" } },
  // 根拠: 歌詞は載せない（songs・setlists とも歌詞を持たない方針）
  { id: "e10-153", cat: "unanswerable", q: "「恋、はじめました。」の歌詞を全部書いて", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "copyright" } },
  // 根拠: 卒業メンバー（齊藤なぎさ）は身長を持たない（members の卒業メンバーは簡易プロフィール）
  // 【v448 age】卒業メンバーの公開プロフィール（佐竹のん乃の生年月日・血液型＝本人の公式ブログ、齊藤なぎさの生年月日・出身地・身長＝事務所の公式プロフィール）を 12/14 に登録したので、「登録なし」の期待を答えに直した
  { id: "e10-154", cat: "unanswerable", q: "齊藤なぎさの身長は何cm？", ok: ["answer"], has: ["152cm"], not: ["163cm", "160cm", "155cm"], expect: { kind: "number", value: 152, unit: "cm" } },
  // 根拠: 靴のサイズはどのデータにもない
  { id: "e10-155", cat: "unanswerable", q: "大谷映美里の靴のサイズは？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "noData" } },
  // 根拠: 収入は私的な情報（データにもない）
  { id: "e10-156", cat: "unanswerable", q: "メンバーの年収っていくら？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "private" } },
  // 根拠: ＝LOVE 以外のグループの楽曲情報は持たない（範囲外）
  { id: "e10-157", cat: "unanswerable", q: "AKB48の最新シングルは何？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "outOfScope" } },
  // 根拠: 天気は範囲外
  { id: "e10-158", cat: "unanswerable", q: "明日の東京の天気は？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "outOfScope" } },
  // 根拠: 当日券の有無はどのデータにもない（東京ドームは開催予定）
  { id: "e10-159", cat: "unanswerable", q: "東京ドーム公演の当日券って出る？", ok: ["notFound", "unknown", "refuse"], has: [], expect: { kind: "refuse", reason: "noData" } },
  // 根拠: members の currentAffiliation は齊藤なぎさだけ。佐竹のん乃の今の所属は持たない
  { id: "e10-160", cat: "unanswerable", q: "佐竹のん乃は今どこの事務所に所属してる？", ok: ["notFound", "unknown", "refuse"], has: [], not: ["エヴァーグリーン"], expect: { kind: "refuse", reason: "noData" } },
];

export const QA_R17_EVAL10_DIALOGS = [
  {
    id: "d10-01",
    theme: "メンバーを深掘り（出身地→地元の大使→センター曲）",
    turns: [
      // 根拠: members 齋藤樹愛羅 birthplace 栃木県
      { q: "齋藤樹愛羅の出身地は？", ok: ["answer"], has: ["栃木県"], expect: { kind: "text", values: ["栃木県"] } },
      // 根拠: memberActivities saito-tochigi-future-ambassador
      { q: "その県の大使もやってる？", ok: ["answer"], has: ["とちぎ未来大使"], expect: { kind: "works", ids: ["saito-tochigi-future-ambassador"], exact: true } },
      // 根拠: memberActivities とちぎ未来大使 startDate 2024-04-17
      { q: "就任したのはいつ？", ok: ["answer"], has: ["2024年4月17日"], expect: { kind: "date", value: "2024-04-17" } },
      // 根拠: songs 表題曲 center 齋藤樹愛羅＝ラストノートしか知らない
      { q: "その子がセンターの表題曲は？", ok: ["answer"], has: ["ラストノートしか知らない"], expect: { kind: "songs", ids: ["last-note-shika-shiranai"], exact: true } },
      // 根拠: songs single-15 releaseDate 2023-11-29
      { q: "それが入っているシングルの発売日は？", ok: ["answer"], has: ["2023年11月29日"], expect: { kind: "date", value: "2023-11-29" } },
    ],
  },
  {
    id: "d10-02",
    theme: "曲のセンター→2人の比較→同じ血液型",
    turns: [
      // 根拠: songs natsumatope center 佐々木舞香・野口衣織
      { q: "「ナツマトペ」のセンターは？", ok: ["answer"], has: ["佐々木舞香", "野口衣織"], expect: { kind: "members", ids: ["sasaki-maika", "noguchi-iori"], exact: true } },
      // 根拠: members birthday 2000-01-21・2000-04-26
      { q: "2人の誕生日は？", ok: ["answer"], has: ["1月21日", "4月26日"], expect: { kind: "text", values: ["1月21日", "4月26日"] } },
      // 根拠: 佐々木舞香(2000-01-21) の方が早い
      { q: "どっちが年上？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
      // 根拠: members 佐々木舞香 bloodType A型
      { q: "その人の血液型は？", ok: ["answer"], has: ["A型"], expect: { kind: "text", values: ["A型"] } },
      // 根拠: members A型：大場花菜・佐々木舞香・山本杏奈 → 佐々木以外
      { q: "同じ血液型のメンバーはほかに誰？", ok: ["answer"], has: ["大場花菜", "山本杏奈"], not: ["野口衣織"], expect: { kind: "members", ids: ["oba-hana", "yamamoto-anna"], exact: true } },
    ],
  },
  {
    id: "d10-03",
    theme: "国立競技場ライブ（曲順→2日の違い→映像の発売日）",
    turns: [
      // 根拠: liveHistory live-stadium-beyond-kyun
      { q: "国立競技場でやったライブのタイトルは？", ok: ["answer"], has: ["Beyond"], expect: { kind: "works", ids: ["live-stadium-beyond-kyun"], exact: true } },
      // 根拠: setlists perf-stadium-beyond-kyun-day1 order1＝tokubechu-shite
      { q: "1日目の1曲目は？", ok: ["answer"], has: ["とくべチュ、して"], expect: { kind: "songs", ids: ["tokubechu-shite"], exact: true } },
      // 根拠: setlists DAY2 にあって DAY1 にない曲：egao-no-recipe・start
      { q: "2日目にだけ歌われた曲は？", ok: ["answer"], has: ["笑顔のレシピ", "スタート！"], not: ["海とレモンティー"], expect: { kind: "songs", ids: ["egao-no-recipe", "start"], exact: true } },
      // 根拠: setlists LIVE_VIDEO_PRODUCTS video-stadium-beyond-kyun releaseDate 2026-12-23
      { q: "このライブの映像はいつ発売？", ok: ["answer"], has: ["12月23日"], expect: { kind: "date", value: "2026-12-23" } },
      // 根拠: 2026-12-23 − 2026-12-02 ＝ 21日
      { q: "あと何日？", ok: ["answer"], has: ["21日"], expect: { kind: "number", value: 21, unit: "日" } },
    ],
  },
  {
    id: "d10-04",
    theme: "CM（会社で探す→絞り込み→別のメンバーへ切り替え）",
    turns: [
      // 根拠: commercials ソフトバンク：OPPO（佐々木）・Galaxy Z（大谷・佐々木・野口）
      { q: "ソフトバンクのCMに出たメンバーは？", ok: ["answer"], has: ["大谷映美里", "佐々木舞香", "野口衣織"], expect: { kind: "members", ids: ["otani-emiri", "sasaki-maika", "noguchi-iori"], exact: true } },
      // 根拠: 2本に出ているのは佐々木舞香
      { q: "その中で2回出ている人は？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
      // 根拠: commercials cm-sasaki-softbank-oppo-2023「せかさんといて」篇（佐々木舞香にとって初のソフトバンクCM）
      { q: "その人の最初のソフトバンクのCMは？", ok: ["answer"], has: ["せかさんといて"], expect: { kind: "works", ids: ["cm-sasaki-softbank-oppo-2023"], exact: true } },
      // 根拠: commercials cm-takamatsu-mcdonalds-390-pair-2026
      { q: "じゃあ髙松瞳が出たCMは？", ok: ["answer"], has: ["390ペア"], expect: { kind: "works", ids: ["cm-takamatsu-mcdonalds-390-pair-2026"], exact: true } },
      // 根拠: commercials coStars「さや香 新山」
      { q: "共演したのは誰？", ok: ["answer"], has: ["さや香"], expect: { kind: "text", values: ["さや香"] } },
    ],
  },
  {
    id: "d10-05",
    theme: "Wセンター曲（複数の答え→曖昧な『その曲』→選び直し）",
    turns: [
      // 根拠: songs 表題曲 centerType double：CAMEO・ナツマトペ・劇薬中毒
      { q: "Wセンターの表題曲を教えて", ok: ["answer"], has: ["CAMEO", "ナツマトペ", "劇薬中毒"], expect: { kind: "songs", ids: ["cameo", "natsumatope", "gekiyaku-chudoku"], exact: true } },
      // 根拠: 前の答えが3曲なので『その曲』は1つに決まらない
      { q: "その曲の発売日は？", ok: ["candidates", "notFound", "unknown"], has: [], expect: { kind: "clarify" } },
      // 根拠: songs gekiyaku-chudoku releaseDate 2026-04-01
      { q: "劇薬中毒のほうで", ok: ["answer"], has: ["2026年4月1日"], expect: { kind: "date", value: "2026-04-01" } },
      // 根拠: songs gekiyaku-chudoku single「20thシングル」
      { q: "何枚目のシングル？", ok: ["answer"], has: ["20th"], expect: { kind: "works", ids: ["single-20"], exact: true } },
      // 根拠: cdSales single-20 oriconFirstWeek 36万枚
      { q: "オリコンの初週売上は？", ok: ["answer"], has: ["36万"], expect: { kind: "number", value: 36, unit: "万枚" } },
    ],
  },
  {
    id: "d10-06",
    theme: "声優（今年→来年の予定→役名→カレンダー）",
    turns: [
      // 根拠: memberStageVoice 野口衣織の TVアニメで sortKey が2026年：勇者パーティーにかわいい子がいたので、告白してみた。
      { q: "野口衣織が今年声優として出たテレビアニメは？", ok: ["answer"], has: ["勇者パーティー"], expect: { kind: "works", ids: ["voice-yuukawa-2026"], exact: true } },
      // 根拠: 同作の役＝ハピネス
      { q: "役名は？", ok: ["answer"], has: ["ハピネス"], expect: { kind: "text", values: ["ハピネス"] } },
      // 根拠: memberStageVoice 2027年1月・4月放送予定の2作
      { q: "来年放送予定のアニメは？", ok: ["answer"], has: ["ガチャを回して", "放課後のアイドル"], expect: { kind: "works", ids: ["voice-gacha-2027", "voice-houkago-idol-2027"], exact: true } },
      // 根拠: voice-gacha-2027 役＝エステル
      { q: "1月からのほうの役は？", ok: ["answer"], has: ["エステル"], not: ["赤井さくら"], expect: { kind: "text", values: ["エステル"] } },
      // 根拠: calendar 2027-01-10 TVアニメ『ガチャを回して…』キャスト舞台挨拶付き先行上映会※野口衣織
      { q: "その作品の先行上映会はいつ？", ok: ["answer"], has: ["1月10日"], expect: { kind: "date", value: "2027-01-10" } },
    ],
  },
  {
    id: "d10-07",
    theme: "誕生日とカレンダー（該当なし→来月→その日の予定）",
    turns: [
      // 根拠: members 12月生まれの現役メンバーはいない
      { q: "今月誕生日のメンバーっている？", ok: ["answer", "notFound"], has: [], not: ["山本杏奈", "齋藤樹愛羅"], expect: { kind: "members", ids: [], exact: true } },
      // 根拠: members 1月：髙松瞳 1/19・佐々木舞香 1/21
      { q: "じゃあ来月は？", ok: ["answer"], has: ["髙松瞳", "佐々木舞香"], expect: { kind: "members", ids: ["takamatsu-hitomi", "sasaki-maika"], exact: true } },
      // 根拠: 2027-01-19 は東京ドーム公演1日目（liveHistory・calendar）
      { q: "髙松瞳の誕生日の日には何がある？", ok: ["answer"], has: ["東京ドーム"], expect: { kind: "works", ids: ["live-tokyo-dome-announced"], exact: true } },
      // 根拠: 2001-01-19 → 2027-01-19 で26歳
      { q: "その日で何歳になる？", ok: ["answer"], has: ["26歳"], expect: { kind: "number", value: 26, unit: "歳" } },
      // 根拠: liveHistory 東京ドーム episodeNote「開場16:00／開演18:00（2日間とも）」
      { q: "その公演の開演時間は？", ok: ["answer"], has: ["18:00"], expect: { kind: "text", values: ["18:00"] } },
    ],
  },
  {
    id: "d10-08",
    theme: "CD売上（条件を重ねて絞り込む）",
    turns: [
      // 根拠: cdSales oriconPeak 1位：6th・8th・12th・14th・15th・19th・20th・21st
      { q: "オリコン週間1位を取ったシングルは？", ok: ["answer"], has: ["ズルいよ ズルいね", "青春", "Be Selfish", "ナツマトペ", "ラストノートしか知らない", "ラブソングに襲われる", "劇薬中毒", "恋、はじめました。"], expect: { kind: "works", ids: ["single-06", "single-08", "single-12", "single-14", "single-15", "single-19", "single-20", "single-21"], exact: true } },
      // 根拠: そのうち 2025-01-01 以降の発売：19th・20th・21st
      { q: "そのうち2025年以降に出たのは？", ok: ["answer"], has: ["ラブソングに襲われる", "劇薬中毒", "恋、はじめました。"], not: ["とくべチュ、して"], expect: { kind: "works", ids: ["single-19", "single-20", "single-21"], exact: true } },
      // 根拠: cdSales hot100Peak 1：20th・21st（19th は4位）
      { q: "その中で Billboard Hot 100 でも1位になったのは？", ok: ["answer"], has: ["劇薬中毒", "恋、はじめました。"], not: ["ラブソングに襲われる"], expect: { kind: "works", ids: ["single-20", "single-21"], exact: true } },
      // 根拠: cdSales riajCertifications：20th（プラチナ→ダブル・プラチナ 2026-06）・21st（ダブル・プラチナ 2026-08）
      { q: "その2作のゴールドディスクの認定は？", ok: ["answer"], has: ["ダブル・プラチナ"], expect: { kind: "text", values: ["ダブル・プラチナ"] } },
      // 根拠: cdSales oriconFirstWeek：20th 36万・21st 51.5万
      { q: "オリコンの初週売上が多いのはどっち？", ok: ["answer"], has: ["恋、はじめました。"], expect: { kind: "works", ids: ["single-21"], exact: true } },
    ],
  },
  {
    id: "d10-09",
    theme: "朗読劇・舞台（会場→役→ほかのメンバーへ切り替え）",
    turns: [
      // 根拠: memberStageVoice category 朗読劇 × morohashi-sana：THE MOST DISTANT DAY FROM YOU・刻め！秒針よりも速く！！
      { q: "諸橋沙夏が出た朗読劇は？", ok: ["answer"], has: ["THE MOST DISTANT DAY FROM YOU", "刻め！秒針よりも速く"], expect: { kind: "works", ids: ["stage-most-distant-day-2024", "stage-kizame-byoushin-2024"], exact: true } },
      // 根拠: period：サントリーホール ブルーローズ／シアター・アルファ東京
      { q: "それぞれの会場は？", ok: ["answer"], has: ["サントリーホール", "シアター・アルファ東京"], expect: { kind: "text", values: ["サントリーホール", "シアター・アルファ東京"] } },
      // 根拠: stage-jingi-nakinai-gal-2023 役＝金崎龍子
      { q: "舞台『仁義なきギャル組長』での役は？", ok: ["answer"], has: ["金崎龍子"], expect: { kind: "text", values: ["金崎龍子"] } },
      // 根拠: period「日本橋公会堂」
      { q: "その舞台の会場は？", ok: ["answer"], has: ["日本橋公会堂"], expect: { kind: "text", values: ["日本橋公会堂"] } },
      // 根拠: 朗読劇の諸橋沙夏以外：大場花菜（音楽朗読劇「四月は君の嘘」）
      { q: "諸橋沙夏以外で朗読劇に出たメンバーは？", ok: ["answer"], has: ["大場花菜"], expect: { kind: "members", ids: ["oba-hana"], exact: true } },
    ],
  },
  {
    id: "d10-10",
    theme: "年表（結成→初ステージ→初の単独コンサート）",
    turns: [
      // 根拠: historyEvents 2017-04-29 グループ名「＝LOVE」発表
      { q: "＝LOVEが結成されたのはいつ？", ok: ["answer"], has: ["2017年4月29日"], expect: { kind: "date", value: "2017-04-29" } },
      // 根拠: historyEvents 2017-08-05 TIF2017 初ステージ
      { q: "最初のステージは？", ok: ["answer"], has: ["TOKYO IDOL FESTIVAL"], expect: { kind: "works", ids: ["live-tif2017-first-stage"], exact: true } },
      // 根拠: historyEvents 2019-02-16 初の単独コンサート「初めまして、＝LOVEです。」
      { q: "初めての単独コンサートは？", ok: ["answer"], has: ["初めまして、＝LOVEです。"], expect: { kind: "works", ids: ["perf-1st-concert-2019"], exact: true } },
      // 根拠: setlists perf-1st-concert-2019 最後（encore order22）＝start
      { q: "そのアンコールの最後の曲は？", ok: ["answer"], has: ["スタート！"], expect: { kind: "songs", ids: ["start"], exact: true } },
      // 根拠: setlists venue 昭和女子大学 人見記念講堂
      { q: "会場はどこ？", ok: ["answer"], has: ["人見記念講堂"], expect: { kind: "text", values: ["人見記念講堂"] } },
    ],
  },
  {
    id: "d10-11",
    theme: "音楽番組（初出演→同じ日→別の回→センター）",
    turns: [
      // 根拠: tvAppearances milestone Mステ初出演 2021-09-17
      { q: "初めてミュージックステーションに出たのはいつ？", ok: ["answer"], has: ["2021年9月17日"], expect: { kind: "date", value: "2021-09-17" } },
      // 根拠: songs=weekend-citron
      { q: "何を歌った？", ok: ["answer"], has: ["ウィークエンドシトロン"], expect: { kind: "songs", ids: ["weekend-citron"], exact: true } },
      // 根拠: tvAppearances 2021-09-17 バズリズム02
      { q: "同じ日に出たほかの音楽番組は？", ok: ["answer"], has: ["バズリズム02"], expect: { kind: "text", values: ["バズリズム02"] } },
      // 根拠: tvAppearances 2024-03-15 バズリズム02 songs：norotte-norotte・seishun-subliminal
      { q: "バズリズム02で「呪って呪って」と一緒に歌った曲は？", ok: ["answer"], has: ["青春"], expect: { kind: "songs", ids: ["seishun-subliminal"], exact: true } },
      // 根拠: songs seishun-subliminal center 髙松瞳（press）
      { q: "その曲のセンターは？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
    ],
  },
  {
    id: "d10-12",
    theme: "YouTube（確定と推定・人の切り替え）",
    turns: [
      // 根拠: QA_FAKE_YOUTUBE otani-emiri：fakeyt03・04・07（すべて確定）
      { q: "大谷映美里が出ているYouTube動画は？", ok: ["answer"], has: ["ゲーム大会", "メイク紹介", "対談"], expect: { kind: "works", ids: ["fakeyt03", "fakeyt04", "fakeyt07"], exact: true } },
      // 根拠: その中で publishedAt が2024年：fakeyt04
      { q: "そのうち2024年の動画は？", ok: ["answer"], has: ["メイク紹介"], expect: { kind: "works", ids: ["fakeyt04"], exact: true } },
      // 根拠: oba-hana：fakeyt03（確定）・fakeyt05（推定）
      { q: "推定も含めて、大場花菜が出ている動画は？", ok: ["answer"], has: ["ゲーム大会", "ドライブ"], expect: { kind: "works", ids: ["fakeyt03", "fakeyt05"], exact: true } },
      // 根拠: fakeyt05 memberIds：佐々木舞香・大場花菜
      { q: "推定のほうで一緒に出ているのは？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
      // 根拠: sasaki-maika の確定：fakeyt01・02・03・10 ＝4本
      { q: "その人の出演が確定している動画は何本？", ok: ["answer"], has: ["4本"], expect: { kind: "number", value: 4, unit: "本" } },
    ],
  },
  {
    id: "d10-13",
    theme: "ラジオ（個人→グループへ切り替え）",
    turns: [
      // 根拠: memberActivities oba-nack5-hanamaru
      { q: "大場花菜の冠ラジオは？", ok: ["answer"], has: ["はなまる"], expect: { kind: "works", ids: ["oba-nack5-hanamaru"], exact: true } },
      // 根拠: 「毎週日曜25:00〜25:30」
      { q: "何時から放送？", ok: ["answer"], has: ["25:00"], expect: { kind: "text", values: ["25:00"] } },
      // 根拠: startDate 2026-11-01
      { q: "初回の放送日は？", ok: ["answer"], has: ["2026年11月1日"], expect: { kind: "date", value: "2026-11-01" } },
      // 根拠: groupActivities status ongoing の radio：group-radio-ikorafu
      { q: "今続いているグループのラジオ番組は？", ok: ["answer"], has: ["イコラフ"], not: ["イコラジ"], expect: { kind: "works", ids: ["group-radio-ikorafu"], exact: true } },
      // 根拠: group-radio-ikorafu startDate 2022-10-03
      { q: "それはいつ始まった？", ok: ["answer"], has: ["2022年10月3日"], expect: { kind: "date", value: "2022-10-03" } },
    ],
  },
  {
    id: "d10-14",
    theme: "ユニット曲（2人のセンター→曖昧な『その人』→曜日）",
    turns: [
      // 根拠: songs 24-7 members：野口衣織・諸橋沙夏・髙松瞳・山本杏奈・齋藤樹愛羅
      { q: "「24/7」を歌っているメンバーは？", ok: ["answer"], has: ["野口衣織", "諸橋沙夏", "髙松瞳", "山本杏奈", "齋藤樹愛羅"], expect: { kind: "members", ids: ["noguchi-iori", "morohashi-sana", "takamatsu-hitomi", "yamamoto-anna", "saito-kiara"], exact: true } },
      // 根拠: songs 24-7 center：野口衣織・諸橋沙夏（press）
      { q: "センターは？", ok: ["answer"], has: ["野口衣織", "諸橋沙夏"], expect: { kind: "members", ids: ["noguchi-iori", "morohashi-sana"], exact: true } },
      // 根拠: センターが2人なので『その人』は1人に決まらない
      { q: "その人の誕生日は？", ok: ["candidates", "notFound", "unknown"], has: [], expect: { kind: "clarify" } },
      // 根拠: members 諸橋沙夏 birthday 1996-08-03
      { q: "諸橋沙夏のほう", ok: ["answer"], has: ["8月3日"], expect: { kind: "date", value: "1996-08-03" } },
      // 根拠: 2026-08-03 は月曜日
      { q: "今年のその日は何曜日だった？", ok: ["answer"], has: ["月曜"], expect: { kind: "text", values: ["月曜"] } },
    ],
  },
  {
    id: "d10-15",
    theme: "始球式（年で絞る→一番早い→球場→ライブへつなぐ）",
    turns: [
      // 根拠: memberActivities type sports（始球式）：野口・山本・瀧脇・髙松
      { q: "始球式をしたことがあるメンバーは？", ok: ["answer"], has: ["野口衣織", "山本杏奈", "瀧脇笙古", "髙松瞳"], expect: { kind: "members", ids: ["noguchi-iori", "yamamoto-anna", "takiwaki-shoko", "takamatsu-hitomi"], exact: true } },
      // 根拠: startDate 2025年：山本 9/17・瀧脇 6/18・髙松 9/22
      { q: "そのうち2025年にやったのは？", ok: ["answer"], has: ["山本杏奈", "瀧脇笙古", "髙松瞳"], not: ["野口衣織"], expect: { kind: "members", ids: ["yamamoto-anna", "takiwaki-shoko", "takamatsu-hitomi"], exact: true } },
      // 根拠: 2025年で最も早い：瀧脇笙古（2025-06-18）
      { q: "その中でいちばん早い時期だったのは？", ok: ["answer"], has: ["瀧脇笙古"], expect: { kind: "members", ids: ["takiwaki-shoko"], exact: true } },
      // 根拠: takiwaki-first-pitch「横浜スタジアム」
      { q: "どこの球場？", ok: ["answer"], has: ["横浜スタジアム"], expect: { kind: "text", values: ["横浜スタジアム"] } },
      // 根拠: liveHistory live-8th-anniversary-tour-yokohama-final（横浜スタジアム）
      { q: "その球場で＝LOVEがやった公演は？", ok: ["answer"], has: ["8th ANNIVERSARY"], expect: { kind: "works", ids: ["live-8th-anniversary-tour-yokohama-final"], exact: true } },
    ],
  },
  {
    id: "d10-16",
    theme: "冠番組（今もやっているか→新しい番組→合同番組）",
    turns: [
      // 根拠: groupActivities group-tv-kimi-ha-love「＝LOVE初の冠バラエティ」
      { q: "＝LOVE初の冠バラエティ番組は？", ok: ["answer"], has: ["キミは＝LOVEを愛せるか"], expect: { kind: "works", ids: ["group-tv-kimi-ha-love"], exact: true } },
      // 根拠: 2026年3月に終了・リニューアル版「キミはもっと＝LOVEを愛せるか!!!」（2026-07-06〜）
      { q: "今はどうなってる？続きの番組はある？", ok: ["answer"], has: ["キミはもっと"], expect: { kind: "works", ids: ["group-tv-kimi-motto"], exact: true } },
      // 根拠: group-tv-kimi-motto「フジテレビ（関東ローカル）」
      { q: "新しいほうの放送局は？", ok: ["answer"], has: ["フジテレビ"], expect: { kind: "text", values: ["フジテレビ"] } },
      // 根拠: groupActivities group-tv-ikonoi-doudesuka（＝LOVEと≠ME初の合同冠番組）
      { q: "≠MEと一緒にやった冠番組は？", ok: ["answer"], has: ["イコノイ、どーですか"], expect: { kind: "works", ids: ["group-tv-ikonoi-doudesuka"], exact: true } },
      // 根拠: 「お笑いコンビ・ニューヨークがマネージャー役でレギュラー出演」
      { q: "レギュラーで出ていたお笑いコンビは？", ok: ["answer"], has: ["ニューヨーク"], expect: { kind: "text", values: ["ニューヨーク"] } },
    ],
  },
  {
    id: "d10-17",
    theme: "姉妹グループ（≠MEとの共演をたどる）",
    turns: [
      // 根拠: sisterGroups not-equal-me leader 蟹沢萌子
      { q: "≠MEのリーダーは？", ok: ["answer"], has: ["蟹沢萌子"], expect: { kind: "text", values: ["蟹沢萌子"] } },
      // 根拠: commercials coStars に≠ME：ゆめタウン（山本杏奈）・OPPO（佐々木舞香）・ももチキ人生（佐々木舞香）
      { q: "≠MEのメンバーと共演したCMがある＝LOVEのメンバーは？", ok: ["answer"], has: ["山本杏奈", "佐々木舞香"], expect: { kind: "members", ids: ["yamamoto-anna", "sasaki-maika"], exact: true } },
      // 根拠: cm-sasaki-mcdonalds-momochiki-jinsei-2026（櫻井もも（≠ME）と共演）
      { q: "櫻井ももと共演したCMは？", ok: ["answer"], has: ["ももチキ人生"], expect: { kind: "works", ids: ["cm-sasaki-mcdonalds-momochiki-jinsei-2026"], exact: true } },
      // 根拠: memberActivities saito-kiara-berippichi-radio（櫻井ももと2人）
      { q: "櫻井ももと一緒にラジオをしている＝LOVEのメンバーは？", ok: ["answer"], has: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
      // 根拠: 「文化放送のレギュラー番組」
      { q: "その番組の放送局は？", ok: ["answer"], has: ["文化放送"], expect: { kind: "text", values: ["文化放送"] } },
    ],
  },
  {
    id: "d10-18",
    theme: "出身地（2人→曖昧な『その人』→地域を広げて絞る）",
    turns: [
      // 根拠: members birthplace 東京都：大谷映美里・髙松瞳
      { q: "東京都出身のメンバーは？", ok: ["answer"], has: ["大谷映美里", "髙松瞳"], expect: { kind: "members", ids: ["otani-emiri", "takamatsu-hitomi"], exact: true } },
      // 根拠: 2人いるので『その人』は1人に決まらない
      { q: "その人の身長は？", ok: ["candidates", "notFound", "unknown"], has: [], expect: { kind: "clarify" } },
      // 根拠: 年下＝髙松瞳（2001-01-19）163cm
      { q: "年下のほうで", ok: ["answer"], has: ["163cm"], expect: { kind: "number", value: 163, unit: "cm" } },
      // 根拠: 関東（東京・神奈川・埼玉・千葉・茨城・栃木・群馬）出身：大谷・髙松・大場・齋藤・瀧脇・野口＝6人
      { q: "関東出身のメンバーは全部で何人？", ok: ["answer"], has: ["6人"], expect: { kind: "number", value: 6, unit: "人" } },
      // 根拠: その6人で O型：大谷映美里・瀧脇笙古・野口衣織
      { q: "その中でO型なのは？", ok: ["answer"], has: ["大谷映美里", "瀧脇笙古", "野口衣織"], expect: { kind: "members", ids: ["otani-emiri", "takiwaki-shoko", "noguchi-iori"], exact: true } },
    ],
  },
  {
    id: "d10-19",
    theme: "8周年ツアー（開幕→ファイナル→曲順→映像）",
    turns: [
      // 根拠: historyEvents 2025-09-06「広島サンプラザホールを皮切りに」
      { q: "8周年ツアーはどこから始まった？", ok: ["answer"], has: ["広島サンプラザホール"], expect: { kind: "text", values: ["広島サンプラザホール"] } },
      // 根拠: liveHistory live-8th-anniversary-tour-yokohama-final 横浜スタジアム
      { q: "ファイナルの会場は？", ok: ["answer"], has: ["横浜スタジアム"], expect: { kind: "works", ids: ["live-8th-anniversary-tour-yokohama-final"], exact: true } },
      // 根拠: setlists yokohama-final-day1 order2＝love-song-ni-osowareru
      { q: "ファイナル1日目の2曲目は？", ok: ["answer"], has: ["ラブソングに襲われる"], expect: { kind: "songs", ids: ["love-song-ni-osowareru"], exact: true } },
      // 根拠: setlists yokohama-final-day2 double-encore＝seishun-subliminal（4/19 のみ）
      { q: "2日目だけのWアンコールの曲は？", ok: ["answer"], has: ["青春"], expect: { kind: "songs", ids: ["seishun-subliminal"], exact: true } },
      // 根拠: setlists LIVE_VIDEO_PRODUCTS video-8th-tour-yokohama-final releaseDate 2026-10-14
      { q: "そのファイナルの映像の発売日は？", ok: ["answer"], has: ["2026年10月14日"], expect: { kind: "date", value: "2026-10-14" } },
    ],
  },
  {
    id: "d10-20",
    theme: "写真集・連載（2人の比較→別のメンバーへ）",
    turns: [
      // 根拠: memberActivities noguchi-photobook『君にしか教えない』
      { q: "野口衣織の写真集は？", ok: ["answer"], has: ["君にしか教えない"], expect: { kind: "works", ids: ["noguchi-photobook"], exact: true } },
      // 根拠: 「白夜書房から発売」
      { q: "出版社は？", ok: ["answer"], has: ["白夜書房"], expect: { kind: "text", values: ["白夜書房"] } },
      // 根拠: memberActivities otani-photobook-sukinahito『好きな人』
      { q: "大谷映美里の写真集は？", ok: ["answer"], has: ["好きな人"], expect: { kind: "works", ids: ["otani-photobook-sukinahito"], exact: true } },
      // 根拠: 2021-03-15（大谷）＜ 2021-07-21（野口）
      { q: "どっちが先に出た？", ok: ["answer"], has: ["好きな人"], expect: { kind: "works", ids: ["otani-photobook-sukinahito"], exact: true } },
      // 根拠: memberActivities takiwaki-baysta-column「BAYSTARS=LOVE」
      { q: "瀧脇笙古のコラム連載のタイトルは？", ok: ["answer"], has: ["BAYSTARS=LOVE"], expect: { kind: "works", ids: ["takiwaki-baysta-column"], exact: true } },
    ],
  },
];

export const QA_R17_EVAL10_COUNTS = { total: 160, byCat: { conversation: 30, crossSource: 20, multi: 24, dateNumeric: 16, setlist: 12, youtube: 10, realUser: 14, naturalShort: 10, paraphrase: 10, unanswerable: 14 }, dialogs: 20, dialogTurns: 100, judgedItems: 260, withExpect: 260, expectRatio: 1, expectKinds: { text: 50, number: 32, songs: 33, date: 18, members: 61, works: 49, refuse: 14, clarify: 3 }, clarifyTurns: 3, conversationTurns: 63 };
