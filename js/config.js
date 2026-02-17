/**
 * 災害情報マップ - 設定ファイル
 */
const CONFIG = {
  // 地図初期設定（日本全域）
  map: {
    center: [36.5, 137.0],
    zoom: 6,
    minZoom: 4,
    maxZoom: 18,
  },

  // タイルレイヤー
  tiles: {
    // 国土地理院タイル（標準地図）
    gsi: {
      url: 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      name: '標準地図',
    },
    // 国土地理院タイル（淡色地図）
    gsiPale: {
      url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      name: '淡色地図',
    },
    // OpenStreetMap（フォールバック）
    osm: {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      name: 'OpenStreetMap',
    },
  },

  // APIエンドポイント
  api: {
    jma: {
      // 気象庁 - 地震情報
      earthquakeList: 'https://www.jma.go.jp/bosai/quake/data/list.json',
      // 気象庁 - 地震詳細
      earthquakeDetail: 'https://www.jma.go.jp/bosai/quake/data/',
      // 気象庁 - 津波情報
      tsunamiList: 'https://www.jma.go.jp/bosai/tsunami/data/list.json',
      // 気象庁 - 気象警報・注意報
      warningOverview: 'https://www.jma.go.jp/bosai/warning/data/warning/map.json',
    },
    nhk: {
      // NHK防災ニュース
      newsUrl: 'https://www3.nhk.or.jp/news/json16/syuyo.json',
    },
  },

  // 自動更新間隔（ミリ秒）
  refreshInterval: 60000, // 1分

  // 災害カテゴリ設定
  categories: {
    earthquake: {
      label: '地震',
      color: '#ef5350',
      icon: 'earthquake',
    },
    tsunami: {
      label: '津波',
      color: '#42a5f5',
      icon: 'tsunami',
    },
    flood: {
      label: '洪水・浸水',
      color: '#29b6f6',
      icon: 'flood',
    },
    landslide: {
      label: '土砂災害・がけ崩れ',
      color: '#8d6e63',
      icon: 'landslide',
    },
    avalanche: {
      label: '雪崩',
      color: '#b0bec5',
      icon: 'avalanche',
    },
    road: {
      label: '道路被害・通行止め',
      color: '#ff9800',
      icon: 'road',
    },
    weather: {
      label: '気象警報',
      color: '#ab47bc',
      icon: 'weather',
    },
  },

  // 震度スケール（気象庁震度階級）
  intensityScale: {
    '1':  { label: '震度1', color: '#f2f2ff', textColor: '#333' },
    '2':  { label: '震度2', color: '#00aaff', textColor: '#fff' },
    '3':  { label: '震度3', color: '#0041ff', textColor: '#fff' },
    '4':  { label: '震度4', color: '#fae696', textColor: '#333' },
    '5-': { label: '震度5弱', color: '#ffe600', textColor: '#333' },
    '5+': { label: '震度5強', color: '#ff9900', textColor: '#fff' },
    '6-': { label: '震度6弱', color: '#ff2800', textColor: '#fff' },
    '6+': { label: '震度6強', color: '#a50021', textColor: '#fff' },
    '7':  { label: '震度7', color: '#b40068', textColor: '#fff' },
  },

  // 地域コード（気象庁の地域コード - 主要都市）
  regionCenters: {
    '011000': { name: '北海道（宗谷）', lat: 45.4, lng: 141.7 },
    '012000': { name: '北海道（上川・留萌）', lat: 43.8, lng: 142.4 },
    '013000': { name: '北海道（網走・北見・紋別）', lat: 44.0, lng: 144.3 },
    '014030': { name: '北海道（十勝）', lat: 42.9, lng: 143.2 },
    '014100': { name: '北海道（釧路・根室）', lat: 43.0, lng: 145.0 },
    '015000': { name: '北海道（胆振・日高）', lat: 42.6, lng: 141.9 },
    '016000': { name: '北海道（石狩・空知・後志）', lat: 43.1, lng: 141.3 },
    '017000': { name: '北海道（渡島・檜山）', lat: 41.8, lng: 140.7 },
    '020000': { name: '青森県', lat: 40.82, lng: 140.74 },
    '030000': { name: '岩手県', lat: 39.70, lng: 141.15 },
    '040000': { name: '宮城県', lat: 38.27, lng: 140.87 },
    '050000': { name: '秋田県', lat: 39.72, lng: 140.10 },
    '060000': { name: '山形県', lat: 38.24, lng: 140.33 },
    '070000': { name: '福島県', lat: 37.75, lng: 140.47 },
    '080000': { name: '茨城県', lat: 36.34, lng: 140.45 },
    '090000': { name: '栃木県', lat: 36.57, lng: 139.88 },
    '100000': { name: '群馬県', lat: 36.39, lng: 139.06 },
    '110000': { name: '埼玉県', lat: 35.86, lng: 139.65 },
    '120000': { name: '千葉県', lat: 35.61, lng: 140.12 },
    '130000': { name: '東京都', lat: 35.69, lng: 139.69 },
    '140000': { name: '神奈川県', lat: 35.45, lng: 139.64 },
    '150000': { name: '新潟県', lat: 37.90, lng: 139.02 },
    '160000': { name: '富山県', lat: 36.70, lng: 137.21 },
    '170000': { name: '石川県', lat: 36.59, lng: 136.63 },
    '180000': { name: '福井県', lat: 36.07, lng: 136.22 },
    '190000': { name: '山梨県', lat: 35.66, lng: 138.57 },
    '200000': { name: '長野県', lat: 36.23, lng: 138.18 },
    '210000': { name: '岐阜県', lat: 35.39, lng: 136.72 },
    '220000': { name: '静岡県', lat: 34.98, lng: 138.38 },
    '230000': { name: '愛知県', lat: 35.18, lng: 136.91 },
    '240000': { name: '三重県', lat: 34.73, lng: 136.51 },
    '250000': { name: '滋賀県', lat: 35.00, lng: 135.87 },
    '260000': { name: '京都府', lat: 35.02, lng: 135.76 },
    '270000': { name: '大阪府', lat: 34.69, lng: 135.52 },
    '280000': { name: '兵庫県', lat: 34.69, lng: 135.18 },
    '290000': { name: '奈良県', lat: 34.69, lng: 135.83 },
    '300000': { name: '和歌山県', lat: 34.23, lng: 135.17 },
    '310000': { name: '鳥取県', lat: 35.50, lng: 134.24 },
    '320000': { name: '島根県', lat: 35.47, lng: 133.05 },
    '330000': { name: '岡山県', lat: 34.66, lng: 133.93 },
    '340000': { name: '広島県', lat: 34.40, lng: 132.46 },
    '350000': { name: '山口県', lat: 34.19, lng: 131.47 },
    '360000': { name: '徳島県', lat: 34.07, lng: 134.56 },
    '370000': { name: '香川県', lat: 34.34, lng: 134.04 },
    '380000': { name: '愛媛県', lat: 33.84, lng: 132.77 },
    '390000': { name: '高知県', lat: 33.56, lng: 133.53 },
    '400000': { name: '福岡県', lat: 33.59, lng: 130.40 },
    '410000': { name: '佐賀県', lat: 33.25, lng: 130.30 },
    '420000': { name: '長崎県', lat: 32.74, lng: 129.87 },
    '430000': { name: '熊本県', lat: 32.79, lng: 130.74 },
    '440000': { name: '大分県', lat: 33.24, lng: 131.61 },
    '450000': { name: '宮崎県', lat: 31.91, lng: 131.42 },
    '460100': { name: '鹿児島県', lat: 31.56, lng: 130.56 },
    '471000': { name: '沖縄県（沖縄本島）', lat: 26.34, lng: 127.80 },
    '472000': { name: '沖縄県（大東島）', lat: 25.83, lng: 131.23 },
    '473000': { name: '沖縄県（宮古島）', lat: 24.79, lng: 125.28 },
    '474000': { name: '沖縄県（八重山）', lat: 24.34, lng: 124.16 },
  },
};
