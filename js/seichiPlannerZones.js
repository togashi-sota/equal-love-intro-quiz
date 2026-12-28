// 【v471 planner】巡礼プランナーの「おすすめエリア」（巡礼に便利なまとまり）の表。何も読み込まない（質問AI の確かめ・保存の確かめからも軽く使えるように）。
//
// 本人の依頼（2026-12-28 の 2）：聖地が集中している地域を、おすすめエリアとして選びやすくする。
//   ・594か所の実際の分布を数え、聖地がある地域だけを候補にする（分布の表は C:\EqualLove-ai-lab\v471\planner\NOTES.md）
//   ・行政の名前（都道府県・市区町村）と、巡礼に便利なまとまりを分ける
//     → 行政の名前は今までどおり「地域を選ぶ」（データの prefecture・city）。ここは巡礼のまとまりだけを持つ
//   ・お台場は件数が十分なので独立させる
//
// まとまりの決め方（なぜこの形か）：
//   ・まとまりの範囲は「登録済みの聖地（anchors の spotId）を中心にした円」の重なり。中心は実在の聖地の座標だけ
//     （v470 の決まり「手で作った駅の座標は使わない」を守る。spotId は変えない決まりなので、表が古くなりにくい）
//   ・行政の境目で切らない（渋谷・原宿は渋谷区だけでなく、代々木〈渋谷区〉・神宮前〈渋谷区〉・明治神宮〈渋谷区〉のように
//     まとめて歩く所。大阪市周辺は梅田・難波・大阪城のように区をまたいで電車で回る所）
//   ・名前は本人の依頼の例に合わせた短い呼び名（label）と、どのあたりかの説明（hint。データにある地名だけ）
//   ・数はデータから毎回数える（buildPlannerZones。この表には数を書かない）。中心の聖地がデータから消えたら、その円は使わない
//   ・確認済みでプランに入れられる場所が PLANNER_ZONE_MIN_SPOTS より少ないまとまりは画面に出さない（聖地がほとんど無い所をおすすめしない）
//   ・group：tokyo（東京 23 区の中。徒歩でも回りやすい）／region（ほかの地域。電車・バスで回る広さのものもある）
//   ・walkable：まとまりの中を歩いて回れる広さか（直線でおよそ 2km 以内）。false のまとまりで徒歩を選んだときは、プランの中身の決まり
//     （徒歩で 3km を超える区間を作らない）で近い場所だけになる
export const PLANNER_ZONE_MIN_SPOTS = 5;

export const PLANNER_ZONES = Object.freeze([
  // ---- 東京 23 区 ----
  { id: "shibuya-harajuku", label: "渋谷・原宿", hint: "渋谷駅・原宿・代々木", group: "tokyo", walkable: true, words: ["渋谷", "原宿", "表参道", "竹下通り", "代々木公園"], anchors: [{ spotId: "shibuya-109", radiusMeters: 900 }, { spotId: "harajuku-takeshita-dori", radiusMeters: 800 }] },
  { id: "shinjuku", label: "新宿", hint: "新宿駅・新宿三丁目・歌舞伎町", group: "tokyo", walkable: true, words: ["新宿", "歌舞伎町", "新大久保"], anchors: [{ spotId: "shinjuku-wald-9", radiusMeters: 1300 }] },
  { id: "tokyo-marunouchi", label: "東京・丸の内", hint: "東京駅・丸の内・有楽町・日比谷", group: "tokyo", walkable: true, words: ["東京駅", "丸の内", "有楽町", "日比谷", "八重洲"], anchors: [{ spotId: "tokyo-station-marunouchi-plaza", radiusMeters: 1200 }, { spotId: "tohocinemas-hibiya", radiusMeters: 600 }] },
  { id: "ginza-shinbashi", label: "銀座・新橋・築地", hint: "銀座・新橋・汐留・築地・浜離宮", group: "tokyo", walkable: true, words: ["銀座", "新橋", "築地", "汐留", "浜離宮"], anchors: [{ spotId: "fukuenya-shinbashi", radiusMeters: 900 }, { spotId: "tsukiji-uogashi", radiusMeters: 700 }] },
  { id: "odaiba", label: "お台場", hint: "台場・青海（フジテレビ・ダイバーシティのあたり）", group: "tokyo", walkable: true, words: ["お台場", "台場", "青海", "ダイバーシティ"], anchors: [{ spotId: "fcg-building-odaiba", radiusMeters: 1300 }] },
  { id: "ariake-toyosu", label: "有明・豊洲", hint: "有明のアリーナ・豊洲のあたり", group: "tokyo", walkable: false, words: ["有明", "豊洲"], anchors: [{ spotId: "tokyo-garden-theater", radiusMeters: 1000 }, { spotId: "lalaport-toyosu", radiusMeters: 800 }] },
  { id: "roppongi-akasaka", label: "六本木・赤坂・東京タワー", hint: "六本木・赤坂・麻布・芝公園", group: "tokyo", walkable: true, words: ["六本木", "赤坂", "東京タワー", "麻布"], anchors: [{ spotId: "roppongi-hills", radiusMeters: 900 }, { spotId: "suntory-hall", radiusMeters: 600 }, { spotId: "tokyo-tower", radiusMeters: 500 }] },
  { id: "asakusa-ueno", label: "浅草・上野・スカイツリー", hint: "浅草・上野・押上", group: "tokyo", walkable: false, words: ["浅草", "上野", "スカイツリー", "押上", "御徒町"], anchors: [{ spotId: "asakusa-kaminarimon-nakamise", radiusMeters: 1000 }, { spotId: "tokyo-skytree-town", radiusMeters: 600 }, { spotId: "ueno-park-outdoor-stage", radiusMeters: 800 }] },
  { id: "tokyo-dome", label: "東京ドーム・水道橋", hint: "東京ドームシティ・水道橋・九段下（日本武道館）", group: "tokyo", walkable: true, words: ["東京ドーム", "水道橋", "後楽園", "九段下", "武道館"], anchors: [{ spotId: "tokyo-dome", radiusMeters: 900 }, { spotId: "nippon-budokan", radiusMeters: 500 }] },
  { id: "ikebukuro", label: "池袋", hint: "池袋駅・サンシャインのあたり", group: "tokyo", walkable: true, words: ["池袋", "サンシャイン"], anchors: [{ spotId: "seibu-ikebukuro", radiusMeters: 1100 }] },
  { id: "shinagawa", label: "品川・天王洲", hint: "品川駅・天王洲", group: "tokyo", walkable: true, words: ["品川", "天王洲"], anchors: [{ spotId: "shinagawa-intercity-hall", radiusMeters: 1000 }, { spotId: "tennozu-ginga-theater", radiusMeters: 500 }] },
  // ---- ほかの地域 ----
  { id: "yokohama", label: "横浜", hint: "みなとみらい・関内・中華街", group: "region", walkable: false, words: ["横浜", "みなとみらい", "関内", "中華街"], anchors: [{ spotId: "pia-arena-mm", radiusMeters: 1500 }, { spotId: "yokohama-chinatown", radiusMeters: 1000 }] },
  { id: "makuhari", label: "幕張", hint: "幕張メッセ・海浜幕張のあたり", group: "region", walkable: true, words: ["幕張", "海浜幕張"], anchors: [{ spotId: "makuhari-event-hall", radiusMeters: 1500 }] },
  { id: "omiya", label: "大宮・さいたま新都心", hint: "大宮駅・さいたま新都心・盆栽町", group: "region", walkable: false, words: ["大宮", "さいたま新都心", "盆栽"], anchors: [{ spotId: "omiya-sonic-city", radiusMeters: 1100 }, { spotId: "saitama-super-arena", radiusMeters: 700 }, { spotId: "omiya-bonsai-art-museum", radiusMeters: 800 }] },
  { id: "hitachinaka", label: "ひたちなか", hint: "那珂湊・阿字ヶ浦・ひたち海浜公園（湊線の沿線）", group: "region", walkable: false, words: ["ひたちなか", "那珂湊", "阿字ヶ浦", "ひたち海浜公園"], anchors: [{ spotId: "nakaminato-osakana-ichiba", radiusMeters: 1500 }, { spotId: "ajigaura-onsen-nozomi", radiusMeters: 1000 }, { spotId: "hitachi-seaside-park", radiusMeters: 800 }] },
  { id: "sendai", label: "仙台", hint: "仙台駅・宮城野（球場）のあたり", group: "region", walkable: false, words: ["仙台"], anchors: [{ spotId: "ebeans-sendai", radiusMeters: 2600 }] },
  { id: "nagoya", label: "名古屋", hint: "栄・名古屋駅のあたり", group: "region", walkable: false, words: ["名古屋"], anchors: [{ spotId: "sunshine-sakae", radiusMeters: 1300 }, { spotId: "zepp-nagoya", radiusMeters: 800 }] },
  { id: "osaka", label: "大阪市周辺", hint: "梅田・難波・心斎橋・大阪城", group: "region", walkable: false, words: ["大阪", "梅田", "難波", "なんば", "心斎橋", "大阪城"], anchors: [{ spotId: "hep-five", radiusMeters: 1500 }, { spotId: "bigcat-osaka", radiusMeters: 1500 }, { spotId: "osaka-jo-hall", radiusMeters: 1200 }] },
  { id: "hiroshima", label: "広島市の中心", hint: "紙屋町・八丁堀・広島駅のあたり", group: "region", walkable: false, words: ["広島", "八丁堀", "紙屋町"], anchors: [{ spotId: "orizuru-tower", radiusMeters: 1300 }, { spotId: "hiroshima-station-minamoa", radiusMeters: 900 }] },
  { id: "fukuoka", label: "福岡市周辺", hint: "天神・博多・中洲のあたり", group: "region", walkable: false, words: ["福岡", "天神", "博多", "中洲"], anchors: [{ spotId: "solaria-plaza-love-fm-studio", radiusMeters: 2000 }, { spotId: "jr-hakata-city-kyushu-hall", radiusMeters: 1200 }] },
]);

export const PLANNER_ZONE_IDS = Object.freeze(PLANNER_ZONES.map((zone) => zone.id));
export const PLANNER_ZONE_BY_ID = new Map(PLANNER_ZONES.map((zone) => [zone.id, zone]));
export const PLANNER_ZONE_GROUP_LABELS = Object.freeze({ tokyo: "東京", region: "ほかの地域" });
