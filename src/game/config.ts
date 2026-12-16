// 調整する数字はすべてここに置く。
// 長さの単位は m（メートル）、時間は秒。x は横（0 がコースの真ん中、右がプラス）、y は滑った距離（下り方向がプラス）。

export const CONFIG = {
  sim: {
    /** 1コマの長さ（秒）。計算は常にこの刻みで進める */
    dt: 1 / 120,
  },

  course: {
    /** ゴールまでの距離 */
    goalDistance: 2000,
    /** コースの半分の幅。柵は x = ±halfWidth */
    halfWidth: 9,
    /** スタート直後、障害物を置かない長さ */
    startClear: 60,
    /** ゴールの手前、障害物を置かない長さ */
    goalClear: 25,
    /** ここまでは易しい区間（最初の約30秒） */
    easyUntil: 350,
    /** 易しい区間の障害物の数（100mあたり） */
    densityEasy: 8,
    /** 易しい区間のあとの障害物の数（100mあたり）。ゴールに向けて end まで増える */
    densityStart: 13,
    densityEnd: 30,
    /** 木の割合（残りは岩） */
    treeRatio: 0.55,
    /** 当たり判定の半径 */
    treeRadius: 0.8,
    rockRadius: 0.7,
    /** 障害物どうしの最低のすき間 */
    obstacleSpacing: 0.8,
    /** 必ず通れる道の幅。この幅の中には障害物を置かない */
    corridorWidth: 3.4,
    /** 必ず通れる道の、柵からの余白 */
    corridorEdgeMargin: 0.6,
    /** 必ず通れる道の曲がり具合。1m 下るあいだに横へずれる最大の量 */
    pathMaxSlope: 0.28,
    /** 必ず通れる道の、折れ目どうしの間隔 */
    pathSegmentMin: 18,
    pathSegmentMax: 45,
  },

  player: {
    /** 当たり判定の半径 */
    radius: 0.45,
    /** スタートの速さ（m/秒） */
    speedStart: 10,
    /** ゴール直前の速さ（m/秒） */
    speedEnd: 26,
    /** 速さの上がり方。1 だと距離に比例。大きいほど後半に一気に速くなる */
    speedCurve: 1,
    /** 遅くなったあと、元の速さへ戻る加速（m/秒²） */
    accel: 6,
    /** 横へ動く最大の速さ = 下る速さ × この割合 */
    lateralRatio: 0.55,
    /** 横へ動く最大の速さの下限（m/秒） */
    lateralMin: 6,
    /** 指の動きに体が追いつくまでの時間（秒）。小さいほどキビキビ */
    steerResponse: 0.08,
    /** ジャンプして着地するまでの時間（秒） */
    jumpDuration: 0.6,
    /** ジャンプの高さ（m）。見た目だけ */
    jumpHeight: 1.1,
    /** ぶつかってから、また操作できるまでの時間（秒）。1秒以内にすること */
    crashStun: 0.5,
    /** ぶつかってから、もう一度ぶつからない時間（秒）。crashStun を含む */
    crashInvuln: 1.3,
    /** ぶつかったときに残る速さの割合 */
    crashSpeedKeep: 0.4,
  },

  score: {
    /** 1m ごとの点 */
    pointsPerMeter: 1,
    /** ぶつかったときに引く点 */
    crashPenalty: 100,
  },

  input: {
    /** 指をこれだけ横に動かすと、いちばん強く曲がる（画面の横幅 400 を基準にした大きさ） */
    dragRange: 40,
    /** これより短く押して離したらタップ（ミリ秒） */
    tapMaxTime: 250,
    /** タップのあいだに指が動いてもよい量（画面の横幅 400 を基準） */
    tapMaxMove: 12,
  },

  autopilot: {
    /** 先読みする時間（秒）と、その最低の距離（m）。短いほど道にぴったり沿う */
    lookaheadTime: 0.15,
    lookaheadMin: 0.5,
  },

  view: {
    /** 画面の横幅に映るコースの幅（m） */
    viewWidthMeters: 20,
    /** YUUDAI を置く高さ（画面の上からの割合） */
    playerScreenY: 1 / 3,
  },
} as const;

export type Config = typeof CONFIG;
