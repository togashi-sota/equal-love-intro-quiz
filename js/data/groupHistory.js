// ＝LOVE の歴史のうち「メンバーの活動休止と復帰」「曲ごとの参加の例外」「確かめたエピソード」を持つデータファイル
// （2026-12-14 v447 history 係・本人の3通目の指示 REQUEST_2026-12-14_history.md）。
//
// 【共通化の決まり（同じ情報を2か所に持たない）】
// - 曲名・発売日・センター・ユニットとソロの歌唱メンバーは js/data/songs.js（center・members）が唯一の情報源。ここには書かない。
// - 加入日・卒業日は js/data/members.js。表題曲・全員曲の「発売の日にいたメンバー」はそこから数える。
// - このファイルが持つのは、それだけでは分からない「例外」だけ：活動休止の期間と、休止などで歌唱・MV に参加しなかった（または確かめられない）こと。
//   曲ごとの参加者は js/songParticipation.js が「songs.js＋members.js＋このファイル」を組み合わせて作る（質問AI・曲の一覧・メンバーの個人ページ・年表が同じ関数を使う）。
// - 周年ヒストリー（js/data/anniversaryHistory.js）・年表（js/data/historyEvents.js）にすでにある出来事は、ここでは id で指すだけにして、文を写さない。
//
// 【書き方の決まり】
// - 事実（fact）／本人の発言（statement：誰が・どこで言ったか）／出典（sources）／ファンとしての前向きな受け止め（appreciation）を分けて持つ。
//   appreciation は「こう受け止められる」という書き方にし、本人の気持ちを断定しない。本人が言っていないことは statement に入れない。
// - 病名・症状・公表されていない事情は書かない。公式の発表の言葉（「体調不良」「療養」「休養」）だけを使う。
// - 感染症などによる数日の欠席・イベントの欠席は「活動休止」に入れない（公式に「活動休止」「休養」と発表された期間だけ）。
// - 発売日が休止の期間に入っているだけで不参加にしない（録音・撮影・発売の時期は違う）。不参加は、公式の発表か、信頼できる報道・資料の記載があるものだけ。
//   確かめられないものは "unknown"（不明）のまま答える。YouTube の説明欄にメンバー全員の名前があるだけでは MV に出ているとしない。
// - basis（根拠の種類）：official＝公式サイト・公式 YouTube・レーベルの公式リリース／press＝信頼できる報道／reference＝事典（Wikipedia など。出典の注記が無いものは参考）
//   confidence：confirmed＝公式または複数の報道で確かめた／probable＝報道・資料1つ、または公式の発表から読める範囲（答えでは「〜とされています」と書く）

// 公式に発表された活動休止・休養と復帰。lastStageDate＝休止の前の最後のステージ（区切りの公演）、from＝休止の始まり、resumedDate＝活動を再開した日
// lastStageShowName・resumedShowName：その公演を曲順のデータ（setlists.js）で探すときの名前（「休養に入る前の最後の公演で最後に歌った曲」を、公演の質問に置きかえる）
export const MEMBER_HIATUS = [
  {
    id: "hiatus-takamatsu-2019",
    memberId: "takamatsu-hitomi",
    wording: "活動休止",
    announcedDate: "2019-08-20",
    lastStageDate: "2019-09-12",
    lastStageLabel: "デビュー2周年記念コンサート（中野サンプラザ）",
    lastStageShowName: "デビュー2周年記念コンサート",
    from: "2019-09-13",
    resumedDate: "2020-09-06",
    resumedAtLabel: "デビュー3周年記念コンサート「＝LOVE 3rd ANNIVERSARY PREMIUM CONCERT」（パシフィコ横浜 国立大ホール）",
    resumedShowName: "デビュー3周年記念コンサート",
    fact: "2019年8月20日に公式サイトで一時活動休止を発表。9月12日のデビュー2周年記念コンサートを区切りに休止し、約1年後の2020年9月6日、デビュー3周年記念コンサートにサプライズで登場して活動を再開しました。",
    officialReason: "公式の発表では「体調不良が続いており、療養が必要」との説明",
    afterReturn: "復帰後の8thシングル「青春“サブリミナル”」で表題曲のセンターに戻り、10thシングル「The 5th」までセンターを務めました。",
    relatedEventIds: ["anv-2019-takamatsu-hiatus", "anv-2019-2nd-anniv-concert"],
    sources: [
      { url: "https://equal-love.jp/news/detail/2047", basis: "official", label: "公式NEWS「髙松瞳 一時活動休止のお知らせ」", date: "2019-08-20" },
      { url: "https://natalie.mu/music/news/395284", basis: "press", label: "音楽ナタリー（3周年コンサートで復帰）", date: "2020-09-06" },
      { url: "https://mdpr.jp/news/detail/2213861", basis: "press", label: "モデルプレス（1年ぶり活動再開）", date: "2020-09-07" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "hiatus-sasaki-2018",
    memberId: "sasaki-maika",
    wording: "活動休止",
    announcedDate: "2018-08-02",
    lastStageDate: null,
    lastStageLabel: null,
    from: "2018-08-02",
    resumedDate: "2018-12-09",
    resumedAtLabel: "4thシングル「Want you！Want you！」の握手会（幕張メッセ）",
    fact: "2018年8月2日に公式サイトで活動休止を発表（4thシングルに関連する活動も休止）。約4か月後の2018年12月9日、幕張メッセの4thシングルの握手会にサプライズで登場して活動を再開し、12人がそろいました。",
    officialReason: "公式の発表では「以前から体調不良が続いていた」ため、療養に専念するとの説明",
    afterReturn: "復帰の日に、2019年2月16日の12人での初コンサート（人見記念講堂）が発表されました。",
    relatedEventIds: [],
    sources: [
      { url: "https://equal-love.jp/news/detail/856", basis: "official", label: "公式NEWS「佐々木舞香 活動休止のお知らせ」", date: "2018-08-02" },
      { url: "https://equal-love.jp/news/detail/1217", basis: "official", label: "公式NEWS「佐々木舞香 活動再開のお知らせ」", date: "2018-12-09" },
      { url: "https://www.oricon.co.jp/news/2125132/", basis: "press", label: "オリコンニュース（4か月ぶり復帰）", date: "2018-12-09" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "hiatus-sasaki-2024",
    memberId: "sasaki-maika",
    wording: "休養",
    announcedDate: "2024-05-28",
    lastStageDate: null,
    lastStageLabel: null,
    from: "2024-05-28",
    resumedDate: "2024-06-26",
    resumedAtLabel: "テレビ東京開局60周年特別企画の音楽番組への出演",
    fact: "2024年5月28日に公式サイトで休養を発表。約1か月後の2024年6月26日、テレビ東京開局60周年特別企画の音楽番組への出演から活動を再開しました（再開は6月22日に公式で発表）。",
    officialReason: "公式の発表では「以前から体調がすぐれない状態が続いていた」ため、療養に専念するとの説明",
    afterReturn: "復帰後の17thシングル「絶対アイドル辞めないで」（2024年7月31日発売）で表題曲のセンターを務めました。",
    relatedEventIds: ["anv-2024-zettai-idol"],
    sources: [
      { url: "https://equal-love.jp/news/detail/8533", basis: "official", label: "公式NEWS「佐々木舞香 休養のお知らせ」", date: "2024-05-28" },
      { url: "https://equal-love.jp/news/detail/8582", basis: "official", label: "公式NEWS「佐々木舞香 活動再開のお知らせ」", date: "2024-06-22" },
    ],
    verifiedDate: "2026-12-14",
  },
];

// 「活動休止」に入れなかったもの（答えで聞かれたときの説明用）。病名は書かない
export const HIATUS_SCOPE_NOTE = "公式に「活動休止」「休養」と発表された期間だけを数えています（数日のイベントの欠席や、出演の一部を控えた日は含めていません）。";

// 曲ごとの参加の例外。songIds の曲で、memberId の人の歌唱（singing）・公式 MV の出演（mv）がどうだったか。
// 値："absent"（参加していない）／"unknown"（確かめられなかった）。ここに無い組み合わせは、songs.js・members.js の決まりどおり。
export const SONG_PARTICIPATION_EXCEPTIONS = [
  {
    id: "part-4th-sasaki",
    workId: "single-04",
    songIds: ["want-you-want-you", "ima-kono-fune-ni-nore", "aikatsu-happy-end"],
    memberId: "sasaki-maika",
    reason: "hiatus",
    hiatusId: "hiatus-sasaki-2018",
    singing: "absent",
    mv: "unknown",
    confidence: "probable",
    note: "公式の休止の発表に「4thシングルに関連する活動も休止」とあり、事典（Wikipedia）では4thシングルは11人での発売とされている。MV の出演者の公式の一覧は確かめられていない。",
    sources: [
      { url: "https://equal-love.jp/news/detail/856", basis: "official", label: "公式NEWS（4thシングルに関連する活動も休止）", date: "2018-08-02" },
      { url: "https://ja.wikipedia.org/wiki/Want_you!_Want_you!", basis: "reference", label: "Wikipedia「Want you! Want you!」（11人でのリリース）", date: null },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "part-6th-takamatsu",
    workId: "single-06",
    songIds: ["zurui-yo-zurui-ne", "sweetest-girl", "oshi-no-iru-sekai"],
    memberId: "takamatsu-hitomi",
    reason: "hiatus",
    hiatusId: "hiatus-takamatsu-2019",
    singing: "absent",
    mv: "absent",
    mvNote: "公式の発表で、6thシングルには参加していません",
    confidence: "confirmed",
    note: "公式の休止の発表に「10月30日発売の6thシングルには参加しません」とある。",
    sources: [
      { url: "https://equal-love.jp/news/detail/2047", basis: "official", label: "公式NEWS（6thシングルには参加しない）", date: "2019-08-20" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "part-7th-takamatsu-cameo",
    workId: "single-07",
    songIds: ["cameo"],
    memberId: "takamatsu-hitomi",
    reason: "hiatus",
    hiatusId: "hiatus-takamatsu-2019",
    singing: "absent",
    mv: "unknown",
    confidence: "probable",
    note: "事典（Wikipedia）では7thシングルも11人での発売とされている（公式の不参加の発表は見つかっていない）。MV（2020年3月28日公開）の出演者の公式の一覧は確かめられていない。",
    sources: [
      { url: "https://ja.wikipedia.org/wiki/CAMEO", basis: "reference", label: "Wikipedia「CAMEO」（今作も11人でのリリース）", date: null },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "part-7th-takamatsu-kimiwata",
    workId: "single-07",
    songIds: ["kimi-to-watashi-no-uta"],
    memberId: "takamatsu-hitomi",
    reason: "hiatus",
    hiatusId: "hiatus-takamatsu-2019",
    singing: "absent",
    mv: "absent",
    mvNote: "報道では、MV にはメンバー11人が出ているとされています",
    confidence: "probable",
    note: "報道（ドワンゴジェイピーnews、2020年4月16日）に「メンバー11人」が MV に出ているとある。歌唱は事典（Wikipedia）の「11人でのリリース」による。",
    sources: [
      { url: "https://news.dwango.jp/idol/48608-2004", basis: "press", label: "ドワンゴジェイピーnews（MV はメンバー11人）", date: "2020-04-16" },
      { url: "https://ja.wikipedia.org/wiki/CAMEO", basis: "reference", label: "Wikipedia「CAMEO」（今作も11人でのリリース）", date: null },
    ],
    verifiedDate: "2026-12-14",
  },
];

// 確かめたエピソード（既にアプリにある出来事の文は写さない）。kind：centerChange／hiatus／firstCenter／mvMaking／songBackground
// fact＝報道・公式で確かめた事実／statement＝本人の発言（who・where）／appreciation＝ファンとしての前向きな受け止め（断定しない）
export const HISTORY_EPISODES = [
  {
    id: "ep-takamatsu-center-change",
    kind: "centerChange",
    date: "2022-04-29",
    memberIds: ["takamatsu-hitomi", "sasaki-maika"],
    songIds: ["ano-ko-complex"],
    title: "髙松瞳が自分から表題曲のセンターを降りた",
    fact: "2022年4月29日、公式 YouTube の動画「11th Singleについてお知らせ」で、デビューから表題曲のセンターを務めてきた髙松瞳が、11thシングルでは表題曲のセンターを務めないことを自分から報告しました。翌日の東京公演で新曲「あの子コンプレックス」が初披露され、センターは佐々木舞香と明らかになりました。",
    statement: {
      who: "髙松瞳",
      where: "公式 YouTube の動画（2022年4月29日）。言葉は音楽ナタリー・ticketjam magazine の記事の引用・要約による",
      summary: "今の＝LOVE は自分がセンターではないほうがもっと上を目指せるのではと考え、「自分がセンターではない＝LOVE を見てみたい」と思って、プロデューサーの指原莉乃に自分から「センターを降ろさせてください」とお願いした、と話しています。センターを降りたことを後悔していないとも話しています。",
    },
    appreciation: "グループがさらに上を目指すことを考えて、本人が自分で選んだ決断だと受け止められます。",
    sources: [
      { url: "https://www.youtube.com/watch?v=_4xV8ZspIvI", basis: "official", label: "＝LOVE 公式 YouTube「11th Singleについてお知らせ」", date: "2022-04-29" },
      { url: "https://natalie.mu/music/pp/equallove13", basis: "press", label: "音楽ナタリー「あの子コンプレックス」特集（発言の引用）", date: "2022-05-26" },
      { url: "https://ticketjam.jp/magazine/music/idol/100617/2", basis: "press", label: "ticketjam magazine（発言の要約・後悔はない）", date: null },
      { url: "https://www.oricon.co.jp/news/2233370/full/", basis: "press", label: "オリコンニュース（自ら降板を願い出た・新センター佐々木舞香）", date: "2022-04-30" },
    ],
    verifiedDate: "2026-12-14",
    verifyNote: "動画のタイトル・公開日・説明欄は公式 YouTube で確かめた。動画の音声は確かめていない（公式の字幕・書き起こしが無い）ため、発言は記事の引用・要約による。",
  },
  {
    id: "ep-sasaki-first-title-center",
    kind: "firstCenter",
    date: "2022-05-25",
    memberIds: ["sasaki-maika"],
    songIds: ["ano-ko-complex"],
    title: "佐々木舞香の初めての表題曲センター（あの子コンプレックス）",
    fact: "11thシングル「あの子コンプレックス」で、佐々木舞香が初めて表題曲のセンターを務めました。新曲は2022年4月30日の全国ツアー東京公演（LINE CUBE SHIBUYA）のアンコールで初披露され、MV もサプライズで初公開されました。",
    statement: {
      who: "佐々木舞香",
      where: "音楽ナタリーのインタビュー（2022年5月26日）",
      summary: "指原莉乃が歌詞を書いている段階で、自分をセンターにする考えがあると聞いていて、プリプロで歌った結果を踏まえて最終的に決めると言われたので、「だったらがんばらなきゃ」と思ったと話しています。",
    },
    appreciation: null,
    sources: [
      { url: "https://natalie.mu/music/pp/equallove13", basis: "press", label: "音楽ナタリー「あの子コンプレックス」特集", date: "2022-05-26" },
      { url: "https://www.oricon.co.jp/news/2233370/full/", basis: "press", label: "オリコンニュース（東京公演で初披露）", date: "2022-04-30" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-sasaki-letter-2018",
    kind: "hiatus",
    date: "2018-09-06",
    memberIds: ["sasaki-maika"],
    songIds: ["want-you-want-you"],
    title: "デビュー1周年のライブで読まれた佐々木舞香の手紙",
    fact: "2018年9月6日のデビュー1周年記念ライブ（Zepp DiverCity）で、4thシングル「Want you！Want you！」が初披露されました。ライブの最後に、活動休止中の佐々木舞香からの手紙をリーダーの山本杏奈が読み上げました。",
    statement: {
      who: "佐々木舞香",
      where: "1周年記念ライブで読まれた手紙（オリコンニュースの記事による）",
      summary: "まだみんなの前に立つことはできないので、11人に任せたと伝え、自分がいない間も＝LOVE を応援してほしいと呼びかけました。",
    },
    appreciation: null,
    sources: [
      { url: "https://www.oricon.co.jp/news/2118947/full/", basis: "press", label: "オリコンニュース（1周年記念ライブ・佐々木舞香の手紙）", date: "2018-09-06" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-sasaki-return-2018",
    kind: "hiatus",
    date: "2018-12-09",
    memberIds: ["sasaki-maika"],
    songIds: ["love"],
    title: "佐々木舞香のサプライズ復帰（2018年12月）",
    fact: "2018年12月9日、幕張メッセの4thシングルの握手会のアンコールで、リーダーの山本杏奈が佐々木舞香の活動再開を報告し、佐々木舞香が登場しました。約4か月ぶりに12人がそろい、最後に12人でデビュー曲「＝LOVE」を歌いました。",
    statement: {
      who: "佐々木舞香",
      where: "復帰の日に読んだ手紙（オリコンニュースの記事による）",
      summary: "長く休んで心配をかけたことを謝り、待っていてくれた人に感謝して、メンバーやファンに追いつけるようにがんばると伝えました。",
    },
    appreciation: null,
    sources: [
      { url: "https://www.oricon.co.jp/news/2125132/", basis: "press", label: "オリコンニュース（4か月ぶり復帰）", date: "2018-12-09" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-noguchi-first-center",
    kind: "firstCenter",
    date: "2020-04-16",
    memberIds: ["noguchi-iori"],
    songIds: ["kimi-to-watashi-no-uta"],
    title: "野口衣織の初めての楽曲センター（「君と私の歌」）",
    fact: "7thシングル「CAMEO」のカップリング曲「『君と私の歌』」で、野口衣織が初めて楽曲のセンターを務めました。MV は画面が3つに分かれる構成で、メンバー11人が出ています（2020年4月16日公開）。",
    statement: {
      who: "野口衣織",
      where: "MV 公開時のコメント（ドワンゴジェイピーnews の記事による）",
      summary: "温かく優しいメッセージが夢や自信に変わる曲なので、胸を張ってステージに立てたらと話しています。",
    },
    appreciation: null,
    sources: [
      { url: "https://news.dwango.jp/idol/48608-2004", basis: "press", label: "ドワンゴジェイピーnews（野口衣織が初センター）", date: "2020-04-16" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-cameo-first-double-center",
    kind: "songBackground",
    date: "2020-03-28",
    memberIds: ["otani-emiri", "saito-nagisa"],
    songIds: ["cameo"],
    title: "「CAMEO」は＝LOVE で初めてのWセンター",
    fact: "7thシングル「CAMEO」は大谷映美里と齊藤なぎさのWセンターで、＝LOVE にとって初めてのWセンターの表題曲です。発表にあたって、メンバーは3日間の強化合宿でダンスと表現力を磨きました。新型コロナウイルスの影響で、発売は4月29日の予定から7月8日に延期されました。",
    statement: null,
    appreciation: null,
    sources: [
      { url: "https://www.billboard-japan.com/d_news/detail/86476/2", basis: "press", label: "Billboard JAPAN（初めてのWセンター）", date: "2020-03-29" },
      { url: "https://natalie.mu/music/pp/equallove07", basis: "press", label: "音楽ナタリー「CAMEO」インタビュー（3日間の強化合宿）", date: "2020-07-08" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-my-voice-mv",
    kind: "mvMaking",
    date: "2022-08-03",
    memberIds: ["morohashi-sana"],
    songIds: ["my-voice-is-for-you"],
    title: "「My Voice Is For You」の MV は約2年後に沖縄で",
    fact: "諸橋沙夏のソロ曲「My Voice Is For You」（2020年7月発売の7thシングルに収録）は、発売当時に沖縄での MV 撮影を予定していたが、コロナ禍で延期になりました。約2年後に沖縄で撮影し、2022年8月3日、本人の誕生日に MV が公開されました。MV の最後には、本人に内緒で＝LOVE の全メンバーによるサプライズの場面が入っています。",
    statement: null,
    appreciation: null,
    sources: [
      { url: "https://prtimes.jp/main/html/rd/p/000003343.000013546.html", basis: "official", label: "ソニー・ミュージックレーベルズのプレスリリース", date: "2022-08-03" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-yamamoto-egao-center",
    kind: "firstCenter",
    date: "2022-05-25",
    memberIds: ["yamamoto-anna", "takamatsu-hitomi"],
    songIds: ["egao-no-recipe", "ima-kono-fune-ni-nore"],
    title: "山本杏奈の初めての単独センター（笑顔のレシピ）",
    fact: "11thシングルのカップリング曲「笑顔のレシピ」で、リーダーの山本杏奈が初めて単独でセンターを務めました。山本杏奈のセンターは、4thシングルの「今、この船に乗れ！」（髙松瞳とのWセンター）以来です。MV は東京ドームを背景に撮影されました。",
    statement: {
      who: "山本杏奈",
      where: "音楽ナタリーのインタビュー（2022年5月26日）",
      summary: "うれしさと同時に正直不安な気持ちが強く、MV の撮影ではみんなの真ん中にいるのが不思議で1日中落ち着かなかったが、みんなが盛り上げてくれて笑顔でいっぱいの現場だったと話しています。",
    },
    appreciation: null,
    sources: [
      { url: "https://natalie.mu/music/pp/equallove13/page/2", basis: "press", label: "音楽ナタリー「あの子コンプレックス」特集", date: "2022-05-26" },
    ],
    verifiedDate: "2026-12-14",
  },
  {
    id: "ep-zettai-idol-theme",
    kind: "songBackground",
    date: "2024-06-22",
    memberIds: ["sasaki-maika"],
    songIds: ["zettai-idol-yamenaide"],
    title: "「絶対アイドル辞めないで」は「カワイイの保存」がテーマ",
    fact: "17thシングル「絶対アイドル辞めないで」は「カワイイの保存」をテーマに制作され、センターは佐々木舞香です。MV は2024年6月22日に公式 YouTube で公開されました。",
    statement: null,
    appreciation: null,
    sources: [
      { url: "https://www.youtube.com/watch?v=17NBPoc78oM", basis: "official", label: "＝LOVE 公式 YouTube（MV の説明欄）", date: "2024-06-22" },
    ],
    verifiedDate: "2026-12-14",
  },
];

// 「活動休止」と「センター交代」の違いを聞かれたときの説明（データの組み合わせから言えることだけ）
export const HIATUS_VS_CENTER_CHANGE = "活動休止は、メンバーが一定の期間グループの活動を休むこと（その間のシングルや出演には参加しないことがあります）。センター交代は、メンバーはそのまま活動しながら、表題曲などの真ん中の立ち位置を別のメンバーが務めることです。たとえば髙松瞳は、2019〜2020年の約1年の活動休止の間は6th・7thシングルに参加しておらず、2022年のセンター交代のあとは、メンバーの1人として表題曲に参加しています。";
