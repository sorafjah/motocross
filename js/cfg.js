// 調整値はここにまとめる
export const VERSION = '2026-12-22d';
export const CFG = {
  race: { laps: 3, riders: 6 },
  grid: { cell: 0.5, chunk: 48, w: 384, d: 288 },          // 地面の格子（m）
  bike: {
    g: 10.2, half: 0.74, wheelR: 0.345, len: 0.74, travel: 0.31,   // len=車輪がのびきったときの 重心→車軸
    k: 56, dampC: 4.2, dampR: 6.4, bottomK: 620, bottomD: 14,
    inertia: 0.42, engine: 9.6, vmax: 25.5, brake: 10.5, coast: 0.55, grass: 2.6,
    grip: 11.5, bermGrip: 15, latDamp: 9, steerMin: 3.4, pop: 2.3, popLip: 2.9,
    airPitch: 6.5, airYaw: 1.0, airSide: 2.2, trimMax: 0.09,
  },
  // assist: steer=ハンドル補助, gas=じどうアクセル, pitch=空中の姿勢補助, land=着地の補助, crash=転倒するか
  levels: {
    1: { name: 'かんたん', steer: 0.55, steer0: 0.95, gas: true, pitch: 9, land: 1, crash: false, ai: 0.86, laps: 2 },
    2: { name: 'ふつう', steer: 0.25, steer0: 0.35, gas: false, pitch: 6, land: 0.8, crash: true, crashAng: 1.15, crashImp: 17, ai: 0.985, laps: 2 },
    3: { name: 'ほんき', steer: 0, steer0: 0, gas: false, pitch: 2.2, land: 0.25, crash: true, crashAng: 0.8, crashImp: 14, ai: 1.075, laps: 3 },
  },
  cam: { dist: 4.6, high: 1.75, look: 1.0, fov: 60, fovSpeed: 16, highDist: 7.6, highUp: 4.3, highAhead: 12, airFollow: 0.5 },  // airFollow: ジャンプ中、カメラが高さを追う割合
  crashTime: 2.4,
};

// コース。pts は中心線の通り道（m）。feats は s（スタートからの距離 m）で置く
export const COURSES = [
  {
    id: 'green', name: 'みどりの丘', kana: 'みどりのおか', seed: 11, half: 5.2, hills: 7.5,
    pts: [[-108,-96],[-60,-97],[-10,-96],[36,-95],[66,-84],[72,-60],[54,-44],[20,-46],[-20,-54],[-56,-50],[-72,-30],[-58,-10],[-20,-8],[24,-15],[66,-20],[104,-30],[130,-16],[130,14],[104,26],[62,20],[24,18],[2,32],[6,56],[34,64],[74,60],[108,66],[116,90],[92,106],[44,102],[-6,104],[-46,94],[-62,66],[-88,50],[-116,44],[-134,20],[-130,-20],[-142,-52],[-138,-84]],
    feats: [
      { t: 'table', s: 238, h: 2.4, up: 9, top: 12, down: 11 }, { t: 'roll', s: 288, n: 3, gap: 9, h: 0.56 },
      { t: 'double', s: 398, h: 2.2, up: 8.5, top: 12, down: 10 }, { t: 'whoops', s: 441, n: 9, gap: 4.2, h: 0.5 }, { t: 'table', s: 492, h: 2.4, up: 9, top: 13, down: 11 },
      { t: 'triple', s: 640, h: 2.7, up: 9.5, top: 17, down: 13 }, { t: 'roll', s: 785, n: 5, gap: 9, h: 0.65 },
      { t: 'table', s: 930, h: 3.2, up: 10.5, top: 18, down: 14 }, { t: 'double', s: 994, h: 2.1, up: 8.5, top: 11, down: 10 },
      { t: 'table', s: 1096, h: 1.6, up: 7, top: 8, down: 9 }, { t: 'whoops', s: 1184, n: 7, gap: 4.2, h: 0.46 }, { t: 'roll', s: 1218, n: 2, gap: 9.5, h: 0.62 },
    ],
    theme: 'day',
  },
  {
    id: 'desert', name: '夕日の谷', kana: 'ゆうひのたに', seed: 29, half: 5.4, hills: 9,
    pts: [[-60,-100],[-10,-102],[44,-100],[92,-98],[126,-84],[132,-54],[108,-38],[66,-46],[26,-60],[-10,-52],[-16,-26],[10,-10],[56,-8],[104,-2],[132,20],[128,54],[98,66],[62,52],[34,26],[0,22],[-20,44],[-4,70],[30,84],[34,106],[4,114],[-44,108],[-96,104],[-130,88],[-134,54],[-104,38],[-70,30],[-58,2],[-82,-18],[-120,-26],[-140,-50],[-132,-84],[-104,-98]],
    feats: [
      { t: 'table', s: 255, h: 2.8, up: 10, top: 15, down: 12 }, { t: 'double', s: 308, h: 2.0, up: 8, top: 10, down: 10 },
      { t: 'whoops', s: 420, n: 10, gap: 4.2, h: 0.5 }, { t: 'triple', s: 478, h: 2.8, up: 10, top: 17, down: 13 },
      { t: 'double', s: 628, h: 2.2, up: 8.5, top: 12, down: 10 }, { t: 'roll', s: 664, n: 2, gap: 9, h: 0.62 }, { t: 'table', s: 791, h: 1.4, up: 6.5, top: 6, down: 8 },
      { t: 'triple', s: 872, h: 3.3, up: 11, top: 19, down: 15 }, { t: 'table', s: 936, h: 2.3, up: 9, top: 12, down: 11 }, { t: 'roll', s: 974, n: 2, gap: 9, h: 0.56 },
      { t: 'double', s: 1066, h: 1.8, up: 7.5, top: 9, down: 9 }, { t: 'roll', s: 1166, n: 3, gap: 9, h: 0.65 },
    ],
    theme: 'sunset',
  },
];
