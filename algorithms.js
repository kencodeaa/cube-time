/**
 * CUBE TIME — Giai đoạn 3: Module ALGORITHMS LIBRARY
 * Dữ liệu công thức chuẩn cho CFOP, Roux, ZZ (tách biệt hoàn toàn khỏi UI),
 * bộ lọc/tìm kiếm, Detail View (Prev/Next/Copy), Favorites & Learned,
 * Custom Algorithms và Algorithm Practice Mode.
 */

// ============================================================================
// 1. CẤU HÌNH PHƯƠNG PHÁP & DANH MỤC
// ============================================================================

export const METHOD_CATEGORIES = {
  CFOP: ["Cross", "F2L", "OLL", "PLL"],
  Roux: ["First Block", "Second Block", "CMLL", "LSE"],
  ZZ: ["EO", "EOLine", "F2L", "Last Layer"],
};

// ============================================================================
// 1B. CASE VISUALIZATION (BỘ TÍNH TRẠNG THÁI 3x3 & DỰNG SVG THUẦN OFFLINE)
// ============================================================================

const FACE_U = 0;
const FACE_R = 9;
const FACE_F = 18;
const FACE_D = 27;
const FACE_L = 36;
const FACE_B = 45;

const STICKER_COLORS = {
  U: "#facc15", // Vàng
  D: "#f8fafc", // Trắng
  F: "#22c55e", // Xanh lá
  B: "#3b82f6", // Xanh dương
  R: "#ef4444", // Đỏ
  L: "#f97316", // Cam
  DIM: "#1e293b", // Màu trung tính cho sticker không xét (VD: OLL / CMLL M-slice)
};

function createSolvedCube() {
  const arr = new Array(54);
  for (let i = 0; i < 9; i++) arr[FACE_U + i] = "U";
  for (let i = 0; i < 9; i++) arr[FACE_R + i] = "R";
  for (let i = 0; i < 9; i++) arr[FACE_F + i] = "F";
  for (let i = 0; i < 9; i++) arr[FACE_D + i] = "D";
  for (let i = 0; i < 9; i++) arr[FACE_L + i] = "L";
  for (let i = 0; i < 9; i++) arr[FACE_B + i] = "B";
  return arr;
}

function cycle4(c, a, b, d, e) {
  const tmp = c[e];
  c[e] = c[d];
  c[d] = c[b];
  c[b] = c[a];
  c[a] = tmp;
}

function rotateFaceCW(c, base) {
  cycle4(c, base + 0, base + 2, base + 8, base + 6);
  cycle4(c, base + 1, base + 5, base + 7, base + 3);
}

function moveU(c) {
  rotateFaceCW(c, FACE_U);
  cycle4(c, FACE_F + 0, FACE_L + 0, FACE_B + 0, FACE_R + 0);
  cycle4(c, FACE_F + 1, FACE_L + 1, FACE_B + 1, FACE_R + 1);
  cycle4(c, FACE_F + 2, FACE_L + 2, FACE_B + 2, FACE_R + 2);
}

function moveD(c) {
  rotateFaceCW(c, FACE_D);
  cycle4(c, FACE_F + 6, FACE_R + 6, FACE_B + 6, FACE_L + 6);
  cycle4(c, FACE_F + 7, FACE_R + 7, FACE_B + 7, FACE_L + 7);
  cycle4(c, FACE_F + 8, FACE_R + 8, FACE_B + 8, FACE_L + 8);
}

function moveR(c) {
  rotateFaceCW(c, FACE_R);
  cycle4(c, FACE_U + 2, FACE_B + 6, FACE_D + 2, FACE_F + 2);
  cycle4(c, FACE_U + 5, FACE_B + 3, FACE_D + 5, FACE_F + 5);
  cycle4(c, FACE_U + 8, FACE_B + 0, FACE_D + 8, FACE_F + 8);
}

function moveL(c) {
  rotateFaceCW(c, FACE_L);
  cycle4(c, FACE_U + 0, FACE_F + 0, FACE_D + 0, FACE_B + 8);
  cycle4(c, FACE_U + 3, FACE_F + 3, FACE_D + 3, FACE_B + 5);
  cycle4(c, FACE_U + 6, FACE_F + 6, FACE_D + 6, FACE_B + 2);
}

function moveF(c) {
  rotateFaceCW(c, FACE_F);
  cycle4(c, FACE_U + 6, FACE_R + 0, FACE_D + 2, FACE_L + 8);
  cycle4(c, FACE_U + 7, FACE_R + 3, FACE_D + 1, FACE_L + 5);
  cycle4(c, FACE_U + 8, FACE_R + 6, FACE_D + 0, FACE_L + 2);
}

function moveB(c) {
  rotateFaceCW(c, FACE_B);
  cycle4(c, FACE_U + 0, FACE_L + 6, FACE_D + 8, FACE_R + 2);
  cycle4(c, FACE_U + 1, FACE_L + 3, FACE_D + 7, FACE_R + 5);
  cycle4(c, FACE_U + 2, FACE_L + 0, FACE_D + 6, FACE_R + 8);
}

function moveM(c) {
  cycle4(c, FACE_U + 1, FACE_F + 1, FACE_D + 1, FACE_B + 7);
  cycle4(c, FACE_U + 4, FACE_F + 4, FACE_D + 4, FACE_B + 4);
  cycle4(c, FACE_U + 7, FACE_F + 7, FACE_D + 7, FACE_B + 1);
}

function moveE(c) {
  cycle4(c, FACE_F + 3, FACE_R + 3, FACE_B + 3, FACE_L + 3);
  cycle4(c, FACE_F + 4, FACE_R + 4, FACE_B + 4, FACE_L + 4);
  cycle4(c, FACE_F + 5, FACE_R + 5, FACE_B + 5, FACE_L + 5);
}

function moveS(c) {
  cycle4(c, FACE_U + 3, FACE_R + 1, FACE_D + 5, FACE_L + 7);
  cycle4(c, FACE_U + 4, FACE_R + 4, FACE_D + 4, FACE_L + 4);
  cycle4(c, FACE_U + 5, FACE_R + 7, FACE_D + 3, FACE_L + 1);
}

const CUBE_BASE_MOVES = {
  U: (c) => moveU(c),
  D: (c) => moveD(c),
  R: (c) => moveR(c),
  L: (c) => moveL(c),
  F: (c) => moveF(c),
  B: (c) => moveB(c),
  M: (c) => moveM(c),
  E: (c) => moveE(c),
  S: (c) => moveS(c),
  u: (c) => { moveU(c); moveE(c); moveE(c); moveE(c); },
  d: (c) => { moveD(c); moveE(c); },
  r: (c) => { moveR(c); moveM(c); moveM(c); moveM(c); },
  l: (c) => { moveL(c); moveM(c); },
  f: (c) => { moveF(c); moveS(c); },
  b: (c) => { moveB(c); moveS(c); moveS(c); moveS(c); },
  x: (c) => { moveR(c); moveM(c); moveM(c); moveM(c); moveL(c); moveL(c); moveL(c); },
  y: (c) => { moveU(c); moveE(c); moveE(c); moveE(c); moveD(c); moveD(c); moveD(c); },
  z: (c) => { moveF(c); moveS(c); moveB(c); moveB(c); moveB(c); },
};

function applyInverseAlg(algStr) {
  const tokens = String(algStr || "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const cube = createSolvedCube();
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    if (!/^[RLUDFBrludfbMESxyz]['2]?$/.test(token)) return null;
    const base = token[0];
    const mod = token.slice(1);
    const fn = CUBE_BASE_MOVES[base];
    if (!fn) return null;

    const times = mod === "'" ? 1 : mod === "2" ? 2 : 3; // Nghịch đảo: ' -> 1x, 2 -> 2x, thường -> 3x
    for (let k = 0; k < times; k++) fn(cube);
  }
  return cube;
}

function buildTopViewSvg(cube, mode, size) {
  const pick = (facelet, isEdge = false) => {
    if (mode === "OLL") return facelet === "U" ? STICKER_COLORS.U : STICKER_COLORS.DIM;
    if (mode === "CMLL" && isEdge) return STICKER_COLORS.DIM;
    return STICKER_COLORS[facelet] || STICKER_COLORS.DIM;
  };

  const rects = [];
  // Lưới 3x3 mặt U (tọa độ trong viewBox 0..100)
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      const idx = r * 3 + col;
      const isEdge = idx === 1 || idx === 3 || idx === 5 || idx === 7;
      const fill = pick(cube[FACE_U + idx], isEdge);
      const x = 16 + col * 23;
      const y = 16 + r * 23;
      rects.push(`<rect x="${x}" y="${y}" width="21" height="21" rx="3" fill="${fill}" />`);
    }
  }

  // 4 dải sticker tầng U ở mặt B (trên), F (dưới), L (trái), R (phải)
  // B0, B1, B2 đảo ngược từ trái qua phải (B2 ở trái, B0 ở phải khi nhìn từ trên)
  const bIdx = [2, 1, 0];
  for (let i = 0; i < 3; i++) {
    const fill = pick(cube[FACE_B + bIdx[i]], i === 1);
    rects.push(`<rect x="${16 + i * 23}" y="6" width="21" height="7" rx="2" fill="${fill}" />`);
  }
  // F0, F1, F2
  for (let i = 0; i < 3; i++) {
    const fill = pick(cube[FACE_F + i], i === 1);
    rects.push(`<rect x="${16 + i * 23}" y="87" width="21" height="7" rx="2" fill="${fill}" />`);
  }
  // L0, L1, L2
  for (let i = 0; i < 3; i++) {
    const fill = pick(cube[FACE_L + i], i === 1);
    rects.push(`<rect x="6" y="${16 + i * 23}" width="7" height="21" rx="2" fill="${fill}" />`);
  }
  // R2, R1, R0 (R2 ở phía trên-phải, R0 ở phía dưới-phải)
  const rIdx = [2, 1, 0];
  for (let i = 0; i < 3; i++) {
    const fill = pick(cube[FACE_R + rIdx[i]], i === 1);
    rects.push(`<rect x="87" y="${16 + i * 23}" width="7" height="21" rx="2" fill="${fill}" />`);
  }

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${rects.join("")}</svg>`;
}

function buildIsoCubeSvg(cube, size) {
  // Phép chiếu isometric nhẹ cho 3 mặt U, F (trái-dưới), R (phải-dưới)
  const project = (x, y, z) => {
    const px = 50 + (x - z) * 12.2;
    const py = 52 + (x + z) * 6.8 - y * 13.4;
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  };

  const polys = [];
  const gap = 0.08;

  // Mặt U (y = 1.5, x từ -1.5..1.5, z từ -1.5..1.5; U0 ở (-1.5, -1.5))
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x0 = -1.5 + col + gap;
      const x1 = -1.5 + col + 1 - gap;
      const z0 = -1.5 + row + gap;
      const z1 = -1.5 + row + 1 - gap;
      const fill = STICKER_COLORS[cube[FACE_U + row * 3 + col]] || STICKER_COLORS.DIM;
      const pts = [
        project(x0, 1.5, z0),
        project(x1, 1.5, z0),
        project(x1, 1.5, z1),
        project(x0, 1.5, z1),
      ].join(" ");
      polys.push(`<polygon points="${pts}" fill="${fill}" />`);
    }
  }

  // Mặt F (z = 1.5, x từ -1.5..1.5, y từ 1.5..-1.5)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x0 = -1.5 + col + gap;
      const x1 = -1.5 + col + 1 - gap;
      const y0 = 1.5 - row - gap;
      const y1 = 1.5 - row - 1 + gap;
      const fill = STICKER_COLORS[cube[FACE_F + row * 3 + col]] || STICKER_COLORS.DIM;
      const pts = [
        project(x0, y0, 1.5),
        project(x1, y0, 1.5),
        project(x1, y1, 1.5),
        project(x0, y1, 1.5),
      ].join(" ");
      polys.push(`<polygon points="${pts}" fill="${fill}" />`);
    }
  }

  // Mặt R (x = 1.5, z từ 1.5..-1.5, y từ 1.5..-1.5)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const z0 = 1.5 - col - gap;
      const z1 = 1.5 - col - 1 + gap;
      const y0 = 1.5 - row - gap;
      const y1 = 1.5 - row - 1 + gap;
      const fill = STICKER_COLORS[cube[FACE_R + row * 3 + col]] || STICKER_COLORS.DIM;
      const pts = [
        project(1.5, y0, z0),
        project(1.5, y0, z1),
        project(1.5, y1, z1),
        project(1.5, y1, z0),
      ].join(" ");
      polys.push(`<polygon points="${pts}" fill="${fill}" />`);
    }
  }

  return `<svg viewBox="0 0 100 106" width="${size}" height="${size}" aria-hidden="true">${polys.join("")}</svg>`;
}

export function renderCaseVisualizationSvg(alg, size = 56) {
  const cube = applyInverseAlg(alg?.algorithm);
  if (!cube) {
    return `<div class="alg-vis-fallback" style="width:${size}px;height:${size}px">3×3</div>`;
  }

  if (alg.category === "OLL") {
    return buildTopViewSvg(cube, "OLL", size);
  }
  if (alg.category === "PLL" || alg.category === "Last Layer") {
    return buildTopViewSvg(cube, "LL", size);
  }
  if (alg.category === "CMLL") {
    return buildTopViewSvg(cube, "CMLL", size);
  }
  return buildIsoCubeSvg(cube, size);
}

// ============================================================================
// 2. DỮ LIỆU CÔNG THỨC MẶC ĐỊNH (ĐÃ KIỂM CHỨNG NOTATION CHUẨN)
// ============================================================================

export const DEFAULT_ALGORITHMS = [
  // CFOP — CROSS
  {
    id: "cfop-cross-good-edge",
    code: "CROSS-01",
    name: "Direct Cross Edge Insert",
    method: "CFOP",
    category: "Cross",
    subgroup: "Fundamentals",
    algorithm: "F2",
    variants: ["R2", "L2", "B2"],
    description: "Cạnh chữ thập đã đúng mặt tâm bên cạnh ở tầng U: xoay 180 độ để đưa thẳng xuống tầng D.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-cross-flipped-edge",
    code: "CROSS-02",
    name: "Flipped Cross Edge (Front)",
    method: "CFOP",
    category: "Cross",
    subgroup: "Flipped Edge",
    algorithm: "F' R' D' R",
    variants: ["U' R' F R", "F R' F' R"],
    description: "Cạnh chữ thập ở tầng trên nhưng bị lật ngược màu: đẩy sang mặt bên rồi đưa xuống đồng thời giữ các cạnh khác.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-cross-offset-d",
    code: "CROSS-03",
    name: "Relative Cross Alignment",
    method: "CFOP",
    category: "Cross",
    subgroup: "Alignment",
    algorithm: "D' R2 D",
    variants: ["D L2 D'", "D2 B2 D2"],
    description: "Đưa các cạnh Cross vào đúng thứ tự tương đối quanh tâm, sau đó xoay tầng D một lần ở bước cuối.",
    image: null,
    isCustom: false,
  },

  // CFOP — F2L
  {
    id: "cfop-f2l-01",
    code: "F2L 01",
    name: "Basic Right Insert",
    method: "CFOP",
    category: "F2L",
    subgroup: "Basic Inserts",
    algorithm: "U R U' R'",
    variants: ["R U R' U'", "y' U' R' U R"],
    description: "Góc và cạnh đã tạo thành cặp sẵn hoặc tách đúng hướng ở mặt phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-02",
    code: "F2L 02",
    name: "Basic Front Insert",
    method: "CFOP",
    category: "F2L",
    subgroup: "Basic Inserts",
    algorithm: "U' F' U F",
    variants: ["y' U' R' U R", "y U' L' U L"],
    description: "Cặp góc-cạnh đưa vào khe trước-phải bằng mặt F hoặc xoay trục y'.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-03",
    code: "F2L 03",
    name: "Basic Pair Split (Right)",
    method: "CFOP",
    category: "F2L",
    subgroup: "Basic Inserts",
    algorithm: "F' U' F",
    variants: ["y' R' U' R", "U' R U R' U2 R U' R'"],
    description: "Góc và cạnh nằm ở vị trí đưa trực tiếp vào khe bằng 3 nước.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-04",
    code: "F2L 04",
    name: "Basic Pair Split (Front)",
    method: "CFOP",
    category: "F2L",
    subgroup: "Basic Inserts",
    algorithm: "R U R'",
    variants: ["U' R U' R' U R U R'"],
    description: "Góc trắng hướng mặt phải, cạnh đối diện: ghép và đưa vào khe trong 3 nước.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-17",
    code: "F2L 17",
    name: "White Up — Standard Pair",
    method: "CFOP",
    category: "F2L",
    subgroup: "Corner White Up",
    algorithm: "R U2 R' U' R U R'",
    variants: ["U' R U2 R' U2 R U' R'"],
    description: "Mặt trắng của góc hướng lên trên (U): đưa cạnh về khớp mặt bên rồi xoay R U2 R' để ghép.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-18",
    code: "F2L 18",
    name: "White Up — Mirror Pair",
    method: "CFOP",
    category: "F2L",
    subgroup: "Corner White Up",
    algorithm: "y' R' U2 R U R' U' R",
    variants: ["F' U2 F U F' U' F"],
    description: "Biến thể đối xứng của trường hợp góc trắng hướng lên trên.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-25",
    code: "F2L 25",
    name: "Corner in Slot (White Front)",
    method: "CFOP",
    category: "F2L",
    subgroup: "Corner in Slot",
    algorithm: "U' R' F R F' R U R'",
    variants: ["R U' R' U R U' R' U2 R U' R'"],
    description: "Góc đã nằm trong khe nhưng bị xoay sai hướng, cạnh ở tầng U.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-31",
    code: "F2L 31",
    name: "Edge in Slot (Flipped)",
    method: "CFOP",
    category: "F2L",
    subgroup: "Edge in Slot",
    algorithm: "U' R U' R' U2 R U' R'",
    variants: ["R U R' U' R U2 R' U' R U R'"],
    description: "Cạnh đã ở khe hoặc góc nằm trên tầng U cần tách ra để ghép lại.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-f2l-37",
    code: "F2L 37",
    name: "Both in Slot (Misoriented)",
    method: "CFOP",
    category: "F2L",
    subgroup: "Both in Slot",
    algorithm: "R U' R' d R' U2 R U2 R' U R",
    variants: ["R U R' U2 R U2 R' U y' R' U' R"],
    description: "Cả góc và cạnh đều nằm trong khe nhưng sai hướng: nhấc ra tầng U rồi ghép chuẩn.",
    image: null,
    isCustom: false,
  },

  // CFOP — OLL
  {
    id: "cfop-oll-27",
    code: "OLL 27",
    name: "Sune",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "R U R' U R U2 R'",
    variants: ["L' U2 L U L' U L"],
    description: "Chữ thập mặt trên đã xong, 1 góc hướng lên (Sune).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-26",
    code: "OLL 26",
    name: "Antisune",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "R U2 R' U' R U' R'",
    variants: ["R' U' R U' R' U2 R"],
    description: "Trường hợp đối xứng ngược của Sune.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-21",
    code: "OLL 21",
    name: "Cross (H / Double Headlights)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "R U R' U R U' R' U R U2 R'",
    variants: ["F (R U R' U')3 F'"],
    description: "Chữ thập xong, 2 cặp đèn pha đối diện nhau ở trước và sau.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-22",
    code: "OLL 22",
    name: "Pi (Bruno)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "R U2 R2 U' R2 U' R2 U2 R",
    variants: [],
    description: "Chữ thập xong, 1 cặp đèn pha bên trái và 2 sticker đối hướng ở bên phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-23",
    code: "OLL 23",
    name: "Headlights (U)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "R2 D' R U2 R' D R U2 R",
    variants: ["R2 D R' U2 R D' R' U2 R'"],
    description: "2 góc đã lật đúng, 2 góc còn lại tạo thành đèn pha cùng hướng.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-24",
    code: "OLL 24",
    name: "Chameleon (T)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "r U R' U' r' F R F'",
    variants: ["L F R' F' L' F R F'"],
    description: "2 góc đã lật đúng kề nhau, 2 góc còn lại hướng ra trước và sau.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-25",
    code: "OLL 25",
    name: "Bowtie (L)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Cross Solved (OCLL)",
    algorithm: "F' r U R' U' r' F R",
    variants: ["R' F R B' R' F' R B"],
    description: "2 góc chéo nhau đã lật đúng tạo hình nơ.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-45",
    code: "OLL 45",
    name: "T-Shape (FRUR'U'F')",
    method: "CFOP",
    category: "OLL",
    subgroup: "T Shapes",
    algorithm: "F R U R' U' F'",
    variants: [],
    description: "Công thức OLL cơ bản và phổ biến nhất (Sexy move kẹp F / F').",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-33",
    code: "OLL 33",
    name: "T-Shape (Sledge)",
    method: "CFOP",
    category: "OLL",
    subgroup: "T Shapes",
    algorithm: "R U R' U' R' F R F'",
    variants: [],
    description: "Hình chữ T với 2 thanh bên song song: kết hợp Sexy move + Sledgehammer.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-44",
    code: "OLL 44",
    name: "P-Shape (Right)",
    method: "CFOP",
    category: "OLL",
    subgroup: "P Shapes",
    algorithm: "f R U R' U' f'",
    variants: ["F U R U' R' F'"],
    description: "Hình chữ P ngược với khối 2x2x1 nằm bên phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-43",
    code: "OLL 43",
    name: "P-Shape (Left)",
    method: "CFOP",
    category: "OLL",
    subgroup: "P Shapes",
    algorithm: "f' L' U' L U f",
    variants: ["R' U' F' U F R"],
    description: "Hình chữ P đối xứng với OLL 44.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-01",
    code: "OLL 01",
    name: "Runway (Dot)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Dot Cases",
    algorithm: "R U2 R2 F R F' U2 R' F R F'",
    variants: [],
    description: "Nhóm Dot (không có cạnh nào lật đúng trên tầng U).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-02",
    code: "OLL 02",
    name: "Zamboni (Dot)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Dot Cases",
    algorithm: "F R U R' U' F' f R U R' U' f'",
    variants: ["r U r' U2 r U2 R' U2 R U' r'"],
    description: "Nhóm Dot với thanh 3 sticker ở một bên.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-28",
    code: "OLL 28",
    name: "Stealth (All Corners)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Edges Only",
    algorithm: "r U R' U' M U R U' R'",
    variants: [],
    description: "4 góc đã đúng hướng, 2 cạnh kề nhau chưa lật.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-57",
    code: "OLL 57",
    name: "H-Edges (All Corners)",
    method: "CFOP",
    category: "OLL",
    subgroup: "Edges Only",
    algorithm: "R U R' U' M' U R U' r'",
    variants: [],
    description: "4 góc đã đúng hướng, 2 cạnh đối diện nhau chưa lật.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-31",
    code: "OLL 31",
    name: "Couch (P-Shape)",
    method: "CFOP",
    category: "OLL",
    subgroup: "P Shapes",
    algorithm: "R' U' F U R U' R' F' R",
    variants: [],
    description: "Chữ P kết hợp setup R' trước khi chạy F U R U' R' F'.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-32",
    code: "OLL 32",
    name: "Anti-Couch (P-Shape)",
    method: "CFOP",
    category: "OLL",
    subgroup: "P Shapes",
    algorithm: "S R U R' U' R' F R f'",
    variants: ["L U F' U' L' U L F L'"],
    description: "Trường hợp đối xứng của OLL 31.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-46",
    code: "OLL 46",
    name: "Seein' Headlights (C-Shape)",
    method: "CFOP",
    category: "OLL",
    subgroup: "C Shapes",
    algorithm: "R' U' R' F R F' U R",
    variants: [],
    description: "Nhóm hình chữ C với cặp đèn pha ở bên phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-34",
    code: "OLL 34",
    name: "City (C-Shape)",
    method: "CFOP",
    category: "OLL",
    subgroup: "C Shapes",
    algorithm: "R U R2 U' R' F R U R U' F'",
    variants: ["f R f' U' r' U' R U M'"],
    description: "Nhóm hình chữ C không có đèn pha.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-oll-37",
    code: "OLL 37",
    name: "Mounted Fish",
    method: "CFOP",
    category: "OLL",
    subgroup: "Fish Shapes",
    algorithm: "F R' F' R U R U' R'",
    variants: ["F R U' R' U' R U R' F'"],
    description: "Hình con cá (Fish) rất nhanh với 8 nước.",
    image: null,
    isCustom: false,
  },

  // CFOP — PLL (21/21 Cases)
  {
    id: "cfop-pll-aa",
    code: "PLL-Aa",
    name: "Aa Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Corners Only",
    algorithm: "x R' U R' D2 R U' R' D2 R2 x'",
    variants: ["x' R2 D2 R' U' R D2 R' U R' x"],
    description: "Hoán vị 3 góc theo chiều kim đồng hồ (block 2x2 nằm góc sau-trái).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ab",
    code: "PLL-Ab",
    name: "Ab Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Corners Only",
    algorithm: "x R2 D2 R U R' D2 R U' R x'",
    variants: ["x' R U' R D2 R' U R D2 R2 x"],
    description: "Hoán vị 3 góc ngược chiều kim đồng hồ (đối xứng Aa Perm).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-e",
    code: "PLL-E",
    name: "E Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Corners Only",
    algorithm: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    variants: ["R2 U R' d' R U R' U' R U R' U' R U R' F U' F2"],
    description: "Đổi chỗ 2 cặp góc song song nhau, các cạnh giữ nguyên.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-h",
    code: "PLL-H",
    name: "H Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Edges Only",
    algorithm: "M2 U M2 U2 M2 U M2",
    variants: ["M2' U' M2' U2' M2' U' M2'"],
    description: "Đổi chỗ 2 cặp cạnh đối diện nhau (EPLL).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ua",
    code: "PLL-Ua",
    name: "Ua Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Edges Only",
    algorithm: "R U R' U R' U' R2 U' R' U R' U R",
    variants: ["M2 U M U2 M' U M2"],
    description: "Hoán vị 3 cạnh ngược chiều kim đồng hồ (thanh 3 màu nằm phía sau).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ub",
    code: "PLL-Ub",
    name: "Ub Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Edges Only",
    algorithm: "R' U R' U' R' U' R' U R U R2",
    variants: ["M2 U' M U2 M' U' M2"],
    description: "Hoán vị 3 cạnh theo chiều kim đồng hồ (thanh 3 màu nằm phía sau).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-z",
    code: "PLL-Z",
    name: "Z Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Edges Only",
    algorithm: "M' U M2 U M2 U M' U2 M2",
    variants: ["M2 U M2 U M' U2 M2 U2 M'"],
    description: "Đổi chỗ 2 cặp cạnh kề nhau theo đường chéo.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-t",
    code: "PLL-T",
    name: "T Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "R U R' U' R' F R2 U' R' U' R U R' F'",
    variants: [],
    description: "Đổi 2 góc phải và 2 cạnh trái-phải (1 cặp đèn pha bên trái).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-f",
    code: "PLL-F",
    name: "F Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
    variants: [],
    description: "Có 1 thanh 3 màu bên trái, đổi cặp góc-cạnh song song bên phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ja",
    code: "PLL-Ja",
    name: "Ja Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "x R2 F R F' R U2 r' U r U2 x'",
    variants: ["L' U' L F L' U' L U L F' L2 U L"],
    description: "Khối 1x1x3 nằm bên trái/trước, đổi 2 góc và 2 cạnh kề.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-jb",
    code: "PLL-Jb",
    name: "Jb Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "R U R' F' R U R' U' R' F R2 U' R' U'",
    variants: ["R U2 R' U' R U2 L' U R' U' L"],
    description: "Khối 1x1x3 nằm bên trái, một trong những PLL nhanh nhất.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ra",
    code: "PLL-Ra",
    name: "Ra Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "R U' R' U' R U R D R' U' R D' R' U2 R'",
    variants: ["R U R' F' R U2 R' U2 R' F R U R U2 R' U'"],
    description: "Đèn pha bên trái, block 2x1 ở mặt trước-phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-rb",
    code: "PLL-Rb",
    name: "Rb Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Adjacent Swap",
    algorithm: "R' U2 R U2 R' F R U R' U' R' F' R2",
    variants: ["R' U2 R' D' R U' R' D R U R U' R' U' R"],
    description: "Đối xứng của Ra Perm (đèn pha phía sau, block 2x1 ở trước-phải).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-v",
    code: "PLL-V",
    name: "V Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Diagonal Swap",
    algorithm: "R' U R' U' y R' F' R2 U' R' U R' F R F",
    variants: ["R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
    description: "Đổi chéo 2 góc và 2 cạnh, có khối 2x2x1 ở góc trước-trái.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-y",
    code: "PLL-Y",
    name: "Y Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Diagonal Swap",
    algorithm: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    variants: [],
    description: "Đổi chéo 2 góc, có 2 block 2x1 kề nhau tạo góc vuông.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-na",
    code: "PLL-Na",
    name: "Na Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Diagonal Swap",
    algorithm: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    variants: ["z U R' D R2 U' R D' U R' D R2 U' R D' z'"],
    description: "Đổi chéo 2 góc và 2 cạnh đối diện, có 2 cặp block 2x1 bên phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-nb",
    code: "PLL-Nb",
    name: "Nb Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "Diagonal Swap",
    algorithm: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
    variants: ["r' D' F r U' r' F' D r2 U r' U' r' F r F'"],
    description: "Đối xứng của Na Perm (2 cặp block 2x1 lệch trái).",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-ga",
    code: "PLL-Ga",
    name: "Ga Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "G Perms",
    algorithm: "R2 U R' U R' U' R U' R2 D U' R' U R D'",
    variants: ["R2 u R' U R' U' R u' R2 y' R' U R"],
    description: "Đèn pha bên trái, block 2x1 nằm ở mặt trước-phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-gb",
    code: "PLL-Gb",
    name: "Gb Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "G Perms",
    algorithm: "R' U' R U D' R2 U R' U R U' R U' R2 D",
    variants: ["F' U' F R2 u R' U R U' R u' R2"],
    description: "Đèn pha bên trái, block 2x1 nằm ở mặt sau-phải.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-gc",
    code: "PLL-Gc",
    name: "Gc Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "G Perms",
    algorithm: "R2 U' R U' R U R' U R2 D' U R U' R' D",
    variants: ["R2 u' R U' R U R' u R2 y R U' R'"],
    description: "Đèn pha bên trái, block 2x1 nằm ở mặt sau-trái.",
    image: null,
    isCustom: false,
  },
  {
    id: "cfop-pll-gd",
    code: "PLL-Gd",
    name: "Gd Perm",
    method: "CFOP",
    category: "PLL",
    subgroup: "G Perms",
    algorithm: "R U R' U' D R2 U' R U' R' U R' U R2 D'",
    variants: ["R U R' y' R2 u' R U' R' U R' u R2"],
    description: "Đèn pha bên trái, block 2x1 nằm ở mặt trước-trái.",
    image: null,
    isCustom: false,
  },

  // ROUX
  {
    id: "roux-fb-01",
    code: "FB-01",
    name: "1x2x2 + Pair (Left)",
    method: "Roux",
    category: "First Block",
    subgroup: "Blockbuilding",
    algorithm: "U' r U' r'",
    variants: ["F' U' F", "R2 B'"],
    description: "First Block chủ yếu giải bằng trực giác (blockbuilding 1x2x3 bên trái); dùng wide r/R để ghép cặp nhanh.",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-sb-01",
    code: "SB-01",
    name: "DR Edge + Right Pair",
    method: "Roux",
    category: "Second Block",
    subgroup: "<R, r, U, M> Gen",
    algorithm: "R U r' U' R'",
    variants: ["r U R' U' M"],
    description: "Second Block chỉ dùng các mặt <R, r, U, M> để bảo toàn First Block bên trái.",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-sune",
    code: "CMLL-S",
    name: "Sune (CMLL)",
    method: "Roux",
    category: "CMLL",
    subgroup: "2-Look / Sune",
    algorithm: "R U R' U R U2 R'",
    variants: [],
    description: "Định hướng và hoán vị góc tầng U (không cần giữ nguyên tầng giữa M).",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-antisune",
    code: "CMLL-AS",
    name: "Antisune (CMLL)",
    method: "Roux",
    category: "CMLL",
    subgroup: "2-Look / Antisune",
    algorithm: "R U2 R' U' R U' R'",
    variants: ["R' U' R U' R' U2 R"],
    description: "Đối xứng ngược của Sune trong CMLL.",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-h-rows",
    code: "CMLL-H1",
    name: "H — Rows",
    method: "Roux",
    category: "CMLL",
    subgroup: "H Cases",
    algorithm: "F R U R' U' R U R' U' R U R' U' F'",
    variants: ["R U R' U R U' R' U R U2 R'"],
    description: "Nhóm H trong CMLL (F + 3x Sexy Move + F').",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-h-col",
    code: "CMLL-H2",
    name: "H — Column",
    method: "Roux",
    category: "CMLL",
    subgroup: "H Cases",
    algorithm: "U R U2 R2 F R F' U2 R' F R F'",
    variants: [],
    description: "Nhóm H dạng cột dọc đối màu.",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-t-niklas",
    code: "CMLL-CP1",
    name: "Niklas (Adjacent Corner Swap)",
    method: "Roux",
    category: "CMLL",
    subgroup: "2-Look CP",
    algorithm: "R' F R F' r U r'",
    variants: ["R U R' F' R U R' U' R' F R2 U' R'"],
    description: "Hoán vị 2 góc kề nhau (không quan tâm tầng M) trong 2-Look CMLL.",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-cmll-diag",
    code: "CMLL-CP2",
    name: "Diagonal Corner Swap (T6)",
    method: "Roux",
    category: "CMLL",
    subgroup: "2-Look CP",
    algorithm: "R' U' F' U F R",
    variants: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"],
    description: "Hoán vị 2 góc chéo nhau trong 2-Look CMLL (bỏ qua M-slice).",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-lse-eo-adj",
    code: "LSE-4a1",
    name: "4a: Two Adjacent Bad Edges",
    method: "Roux",
    category: "LSE",
    subgroup: "4a: Edge Orientation",
    algorithm: "M' U' M U2 M' U' M",
    variants: ["r U R' U' M U R U' R'"],
    description: "Đặt 2 cạnh tốt ở UL và UF (hoặc dùng biến thể r U R' U' M U R U' R' cho UL/UB).",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-lse-eo-opp",
    code: "LSE-4a2",
    name: "4a: Two Opposite Good Edges",
    method: "Roux",
    category: "LSE",
    subgroup: "4a: Edge Orientation",
    algorithm: "R U R' U' M' U R U' r'",
    variants: ["M' U M' U' M'"],
    description: "2 cạnh đúng hướng nằm đối diện nhau (UB và UF).",
    image: null,
    isCustom: false,
  },
  {
    id: "roux-lse-4c-dots",
    code: "LSE-4c",
    name: "4c: Dots / H-Cycle M-Slice",
    method: "Roux",
    category: "LSE",
    subgroup: "4c: L4E",
    algorithm: "M2 U' M2 U2 M2 U' M2",
    variants: ["U2 M2 U2 M2"],
    description: "Hoán vị 4 cạnh cuối tầng M sau khi đã hoàn thành UL/UR (4b).",
    image: null,
    isCustom: false,
  },

  // ZZ
  {
    id: "zz-eo-4bad",
    code: "ZZ-EO1",
    name: "Orient 4 Bad Edges (Front)",
    method: "ZZ",
    category: "EO",
    subgroup: "Edge Orientation",
    algorithm: "F",
    variants: ["F'", "B", "B'"],
    description: "Trong ZZ, xoay mặt F hoặc B một góc 90 độ sẽ lật trạng thái cả 4 cạnh trên mặt đó cùng lúc.",
    image: null,
    isCustom: false,
  },
  {
    id: "zz-eoline-01",
    code: "EOLINE-01",
    name: "Place DF & DB Line Edges",
    method: "ZZ",
    category: "EOLine",
    subgroup: "Line Placement",
    algorithm: "R U2 F2 D'",
    variants: ["L' U2 B2 D"],
    description: "Sau khi định hướng toàn bộ 12 cạnh (EO), đưa 2 cạnh DF và DB xuống đáy để tạo Line.",
    image: null,
    isCustom: false,
  },
  {
    id: "zz-f2l-01",
    code: "ZZ-F2L",
    name: "3-Gen <R, U, L> F2L Insert",
    method: "ZZ",
    category: "F2L",
    subgroup: "Rotationless F2L",
    algorithm: "R U R' U' R U R'",
    variants: ["L' U' L U L' U' L", "U R U' R'"],
    description: "Do toàn bộ cạnh đã được EO từ đầu, ZZ F2L chỉ dùng 3 mặt <R, U, L> và không cần xoay khối.",
    image: null,
    isCustom: false,
  },
  {
    id: "zz-ll-sune",
    code: "ZZ-OCLL1",
    name: "Sune (2-Look LL)",
    method: "ZZ",
    category: "Last Layer",
    subgroup: "OCLL (Edges Oriented)",
    algorithm: "R U R' U R U2 R'",
    variants: [],
    description: "Tất cả cạnh tầng cuối trong ZZ luôn tự động đúng hướng: chỉ cần OCLL + PLL hoặc COLL + EPLL.",
    image: null,
    isCustom: false,
  },
  {
    id: "zz-ll-antisune",
    code: "ZZ-OCLL2",
    name: "Antisune (2-Look LL)",
    method: "ZZ",
    category: "Last Layer",
    subgroup: "OCLL (Edges Oriented)",
    algorithm: "R U2 R' U' R U' R'",
    variants: [],
    description: "Trường hợp Antisune khi toàn bộ cạnh tầng trên đã định hướng.",
    image: null,
    isCustom: false,
  },
  {
    id: "zz-ll-t-coll",
    code: "ZZ-COLL-T",
    name: "Chameleon / T-OCLL",
    method: "ZZ",
    category: "Last Layer",
    subgroup: "OCLL / COLL",
    algorithm: "r U R' U' r' F R F'",
    variants: [],
    description: "Định hướng 2 góc tầng cuối trong ZZ mà không làm hỏng EO.",
    image: null,
    isCustom: false,
  },
];

// ============================================================================
// 3. HÀM TIỆN ÍCH THUẦN CHO ALGORITHMS (Tìm kiếm, lọc)
// ============================================================================

export function normalizeNotationQuery(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function getAllAlgorithms(state) {
  const custom = Array.isArray(state?.algorithms?.custom) ? state.algorithms.custom : [];
  return [...DEFAULT_ALGORITHMS, ...custom];
}

export function filterAlgorithms(
  allAlgs,
  { method, category, search = "", statusFilter = "ALL", sortBy = "DEFAULT" },
  favoritesSet,
  learnedSet
) {
  const q = normalizeNotationQuery(search);

  const filtered = allAlgs.filter((alg) => {
    if (method && alg.method !== method) return false;
    if (category && category !== "ALL" && alg.category !== category) return false;

    if (statusFilter === "FAVORITES" && !favoritesSet.has(alg.id)) return false;
    if (statusFilter === "LEARNED" && !learnedSet.has(alg.id)) return false;
    if (statusFilter === "NOT_LEARNED" && learnedSet.has(alg.id)) return false;

    if (q) {
      const haystacks = [
        alg.name,
        alg.code,
        alg.subgroup || "",
        alg.algorithm,
        ...(Array.isArray(alg.variants) ? alg.variants : []),
      ].map((s) => normalizeNotationQuery(s));

      const matched = haystacks.some((h) => h.includes(q));
      if (!matched) return false;
    }

    return true;
  });

  if (sortBy === "NAME_ASC") {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }
  return filtered;
}

// ============================================================================
// 4. CONTROLLER GIAO DIỆN ALGORITHMS
// ============================================================================

export function createAlgorithmsController({ getState, saveState, showToast }) {
  const uiState = {
    mode: "BROWSE", // "BROWSE" | "PRACTICE"
    method: "CFOP",
    category: "PLL",
    search: "",
    statusFilter: "ALL",
    sortBy: "DEFAULT",
    detailAlgId: null,
    editingCustomId: null,

    practiceSelectedIds: new Set(),
    practiceQueue: [],
    practiceIndex: 0,
    practiceRevealed: false,
    practiceRememberedIds: [],
    practiceNeedPracticeIds: [],
    practiceActive: false,
  };

  const els = {
    totalCount: document.getElementById("alg-total-count"),
    learnedCount: document.getElementById("alg-learned-count"),
    favCount: document.getElementById("alg-fav-count"),

    modeButtons: document.querySelectorAll("[data-alg-mode]"),
    browsePanel: document.getElementById("alg-browse-panel"),
    practicePanel: document.getElementById("alg-practice-panel"),
    btnOpenCustomModal: document.getElementById("btn-open-custom-alg"),

    methodButtons: document.querySelectorAll("[data-alg-method]"),
    categoryBar: document.getElementById("alg-category-bar"),

    searchInput: document.getElementById("alg-search-input"),
    filterButtons: document.querySelectorAll("[data-alg-filter]"),
    sortSelect: document.getElementById("alg-sort-select"),
    grid: document.getElementById("alg-grid"),

    detailModal: document.getElementById("alg-detail-modal"),
    detailCloseBtn: document.getElementById("alg-detail-close"),
    detailMeta: document.getElementById("alg-detail-meta"),
    detailTitle: document.getElementById("alg-detail-title"),
    detailCustomBadge: document.getElementById("alg-detail-custom-badge"),
    detailAlgo: document.getElementById("alg-detail-algo"),
    detailCopyBtn: document.getElementById("alg-detail-copy"),
    detailDesc: document.getElementById("alg-detail-desc"),
    detailVariantsWrap: document.getElementById("alg-detail-variants-wrap"),
    detailVariantsList: document.getElementById("alg-detail-variants"),
    detailFavBtn: document.getElementById("alg-detail-fav"),
    detailLearnedBtn: document.getElementById("alg-detail-learned"),
    detailEditBtn: document.getElementById("alg-detail-edit"),
    detailDeleteBtn: document.getElementById("alg-detail-delete"),
    detailPrevBtn: document.getElementById("alg-detail-prev"),
    detailNextBtn: document.getElementById("alg-detail-next"),

    customModal: document.getElementById("alg-custom-modal"),
    customModalTitle: document.getElementById("alg-custom-modal-title"),
    customCloseBtn: document.getElementById("alg-custom-close"),
    customForm: document.getElementById("alg-custom-form"),
    customNameInput: document.getElementById("alg-custom-name"),
    customMethodSelect: document.getElementById("alg-custom-method"),
    customCategorySelect: document.getElementById("alg-custom-category"),
    customNotationInput: document.getElementById("alg-custom-notation"),
    customDescInput: document.getElementById("alg-custom-desc"),
    customCancelBtn: document.getElementById("alg-custom-cancel"),

    practiceMethodSelect: document.getElementById("practice-method-select"),
    practiceCategorySelect: document.getElementById("practice-category-select"),
    practiceScopeSelect: document.getElementById("practice-scope-select"),
    practiceChecklistWrap: document.getElementById("practice-checklist-wrap"),
    practiceChecklist: document.getElementById("practice-checklist"),
    practiceStartBtn: document.getElementById("practice-start-btn"),
    practiceSetupBox: document.getElementById("practice-setup-box"),
    practiceStageBox: document.getElementById("practice-stage-box"),
    practiceSummaryBox: document.getElementById("practice-summary-box"),
    practiceStatTotal: document.getElementById("practice-stat-total"),
    practiceStatRemembered: document.getElementById("practice-stat-remembered"),
    practiceStatRetry: document.getElementById("practice-stat-retry"),
    practiceProgressText: document.getElementById("practice-progress-text"),
    practiceCaseMeta: document.getElementById("practice-case-meta"),
    practiceCaseName: document.getElementById("practice-case-name"),
    practiceAnswerBox: document.getElementById("practice-answer-box"),
    practiceAnswerAlgo: document.getElementById("practice-answer-algo"),
    practiceAnswerVariants: document.getElementById("practice-answer-variants"),
    practiceRevealBtn: document.getElementById("practice-reveal-btn"),
    practiceRateRow: document.getElementById("practice-rate-row"),
    practiceRememberedBtn: document.getElementById("practice-remembered-btn"),
    practiceRetryBtn: document.getElementById("practice-retry-btn"),
    practiceQuitBtn: document.getElementById("practice-quit-btn"),
    practiceRetryMissedBtn: document.getElementById("practice-retry-missed-btn"),
    practiceRestartBtn: document.getElementById("practice-restart-btn"),
    practiceSummaryText: document.getElementById("practice-summary-text"),
  };

  function getFavoritesSet(state) {
    return new Set(state.algorithms?.favorites || []);
  }

  function getLearnedSet(state) {
    return new Set(state.algorithms?.learned || []);
  }

  function toggleInArray(arr, id) {
    const idx = arr.indexOf(id);
    if (idx === -1) arr.push(id);
    else arr.splice(idx, 1);
  }

  function toggleFavorite(id) {
    const state = getState();
    toggleInArray(state.algorithms.favorites, id);
    saveState();
    render();
    if (uiState.detailAlgId === id) {
      openDetailModal(id);
    }
  }

  function toggleLearned(id) {
    const state = getState();
    toggleInArray(state.algorithms.learned, id);
    saveState();
    render();
    if (uiState.detailAlgId === id) {
      openDetailModal(id);
    }
  }

  async function copyText(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã sao chép công thức");
    } catch {
      showToast("Không thể sao chép tự động");
    }
  }

  function getCurrentFilteredList() {
    const state = getState();
    return filterAlgorithms(
      getAllAlgorithms(state),
      uiState,
      getFavoritesSet(state),
      getLearnedSet(state)
    );
  }

  function renderHeaderStats(state) {
    const all = getAllAlgorithms(state);
    const validIds = new Set(all.map((a) => a.id));
    const learnedCount = (state.algorithms?.learned || []).filter((id) => validIds.has(id)).length;
    const favCount = (state.algorithms?.favorites || []).filter((id) => validIds.has(id)).length;

    els.totalCount.textContent = String(all.length);
    els.learnedCount.textContent = String(learnedCount);
    els.favCount.textContent = String(favCount);
  }

  function renderMethodAndCategories() {
    els.methodButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.algMethod === uiState.method);
    });

    const cats = METHOD_CATEGORIES[uiState.method] || [];
    if (uiState.category !== "ALL" && !cats.includes(uiState.category)) {
      uiState.category = cats[0];
    }

    els.categoryBar.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `seg-btn ${uiState.category === "ALL" ? "active" : ""}`;
    allBtn.textContent = "All";
    allBtn.dataset.algCat = "ALL";
    els.categoryBar.appendChild(allBtn);

    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `seg-btn ${uiState.category === cat ? "active" : ""}`;
      btn.textContent = cat;
      btn.dataset.algCat = cat;
      els.categoryBar.appendChild(btn);
    });
  }

  function renderGrid(state) {
    const favSet = getFavoritesSet(state);
    const learnedSet = getLearnedSet(state);
    const list = getCurrentFilteredList();

    els.grid.innerHTML = "";

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "alg-empty-state glass-surface";
      empty.innerHTML =
        uiState.statusFilter === "FAVORITES"
          ? "<p>Chưa có công thức Favorites nào trong mục này.</p>"
          : "<p>Không tìm thấy công thức nào khớp điều kiện lọc.</p>";
      els.grid.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    list.forEach((alg) => {
      const isFav = favSet.has(alg.id);
      const isLearned = learnedSet.has(alg.id);

      const card = document.createElement("article");
      card.className = `alg-card glass-surface ${isLearned ? "is-learned" : ""}`;
      card.dataset.algId = alg.id;

      card.innerHTML = `
        <div class="alg-card-top">
          <div class="alg-card-badges">
            <span class="alg-code-badge mono">${escapeHtml(alg.code || alg.category)}</span>
            ${alg.isCustom ? '<span class="alg-custom-tag">Custom</span>' : ""}
          </div>
          <button
            type="button"
            class="alg-fav-btn ${isFav ? "active" : ""}"
            data-action="fav"
            title="${isFav ? "Bỏ Favorite" : "Thêm Favorite"}"
            aria-label="Toggle favorite"
          >${isFav ? "★" : "☆"}</button>
        </div>

        <div class="alg-card-main">
          <div class="alg-card-visual">${renderCaseVisualizationSvg(alg, 56)}</div>
          <div class="alg-card-info">
            <h3 class="alg-card-title">${escapeHtml(alg.name)}</h3>
            <div class="alg-card-sub">${escapeHtml(alg.category)}${alg.subgroup ? ` · ${escapeHtml(alg.subgroup)}` : ""}</div>
          </div>
        </div>

        <div class="alg-notation-box mono">${escapeHtml(alg.algorithm)}</div>

        <div class="alg-card-actions">
          <button type="button" class="alg-mini-btn ${isLearned ? "learned" : ""}" data-action="learn">
            ${isLearned ? "Learned" : "Mark Learned"}
          </button>
          <div class="alg-card-right-btns">
            <button type="button" class="alg-mini-btn" data-action="copy">Copy</button>
            <button type="button" class="alg-mini-btn alg-mini-accent" data-action="detail">Details</button>
          </div>
        </div>
      `;

      fragment.appendChild(card);
    });

    els.grid.appendChild(fragment);
  }

  function openDetailModal(algId) {
    const state = getState();
    const all = getAllAlgorithms(state);
    const alg = all.find((a) => a.id === algId);
    if (!alg) return;

    uiState.detailAlgId = algId;
    const favSet = getFavoritesSet(state);
    const learnedSet = getLearnedSet(state);
    const isFav = favSet.has(alg.id);
    const isLearned = learnedSet.has(alg.id);

    els.detailMeta.textContent = `${alg.method} · ${alg.category}${alg.subgroup ? ` · ${alg.subgroup}` : ""}`;
    els.detailTitle.textContent = `${alg.code ? `${alg.code} — ` : ""}${alg.name}`;
    els.detailCustomBadge.classList.toggle("hidden", !alg.isCustom);
    els.detailVisual.innerHTML = renderCaseVisualizationSvg(alg, 128);
    els.detailAlgo.textContent = alg.algorithm;
    els.detailDesc.textContent = alg.description || "Chưa có mô tả chi tiết cho trường hợp này.";

    const variants = Array.isArray(alg.variants) ? alg.variants.filter(Boolean) : [];
    els.detailVariantsList.innerHTML = "";
    if (variants.length > 0) {
      els.detailVariantsWrap.classList.remove("hidden");
      variants.forEach((v) => {
        const li = document.createElement("li");
        li.className = "alg-variant-item";
        li.innerHTML = `
          <span class="mono">${escapeHtml(v)}</span>
          <button type="button" class="ghost-btn" data-copy-variant="${escapeHtml(v)}">Copy</button>
        `;
        els.detailVariantsList.appendChild(li);
      });
    } else {
      els.detailVariantsWrap.classList.add("hidden");
    }

    els.detailFavBtn.textContent = isFav ? "★ Favorited" : "☆ Favorite";
    els.detailFavBtn.classList.toggle("active-penalty", isFav);

    els.detailLearnedBtn.textContent = isLearned ? "✓ Learned" : "Mark Learned";
    els.detailLearnedBtn.classList.toggle("active-penalty", isLearned);

    els.detailEditBtn.classList.toggle("hidden", !alg.isCustom);
    els.detailDeleteBtn.classList.toggle("hidden", !alg.isCustom);

    const list = getCurrentFilteredList();
    const idx = list.findIndex((a) => a.id === alg.id);
    els.detailPrevBtn.disabled = idx <= 0;
    els.detailNextBtn.disabled = idx === -1 || idx >= list.length - 1;

    els.detailModal.classList.remove("hidden");
  }

  function closeDetailModal() {
    uiState.detailAlgId = null;
    els.detailModal.classList.add("hidden");
  }

  function stepDetailModal(offset) {
    if (!uiState.detailAlgId) return;
    const list = getCurrentFilteredList();
    const idx = list.findIndex((a) => a.id === uiState.detailAlgId);
    const next = list[idx + offset];
    if (next) openDetailModal(next.id);
  }

  function populateCustomCategorySelect(method, selectedCategory) {
    const cats = METHOD_CATEGORIES[method] || [];
    els.customCategorySelect.innerHTML = "";
    cats.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      els.customCategorySelect.appendChild(opt);
    });
    if (selectedCategory && cats.includes(selectedCategory)) {
      els.customCategorySelect.value = selectedCategory;
    }
  }

  function openCustomModal(editId = null) {
    uiState.editingCustomId = editId;
    if (editId) {
      const state = getState();
      const target = (state.algorithms?.custom || []).find((a) => a.id === editId);
      if (!target) return;
      els.customModalTitle.textContent = "Edit Custom Algorithm";
      els.customNameInput.value = target.name;
      els.customMethodSelect.value = target.method;
      populateCustomCategorySelect(target.method, target.category);
      els.customNotationInput.value = target.algorithm;
      els.customDescInput.value = target.description || "";
    } else {
      els.customModalTitle.textContent = "Add Custom Algorithm";
      els.customForm.reset();
      els.customMethodSelect.value = uiState.method;
      const defaultCat = uiState.category === "ALL" ? METHOD_CATEGORIES[uiState.method][0] : uiState.category;
      populateCustomCategorySelect(uiState.method, defaultCat);
    }
    els.customModal.classList.remove("hidden");
  }

  function closeCustomModal() {
    uiState.editingCustomId = null;
    els.customModal.classList.add("hidden");
  }

  function saveCustomAlgorithm(e) {
    e.preventDefault();
    const name = els.customNameInput.value.trim();
    const method = els.customMethodSelect.value;
    const category = els.customCategorySelect.value;
    const algorithm = els.customNotationInput.value.trim();
    const description = els.customDescInput.value.trim();

    if (!name || !algorithm) {
      showToast("Vui lòng nhập tên case và công thức notation");
      return;
    }

    const state = getState();
    if (!Array.isArray(state.algorithms.custom)) {
      state.algorithms.custom = [];
    }

    if (uiState.editingCustomId) {
      const existing = state.algorithms.custom.find((a) => a.id === uiState.editingCustomId);
      if (existing) {
        existing.name = name;
        existing.method = method;
        existing.category = category;
        existing.algorithm = algorithm;
        existing.description = description;
      }
      saveState();
      closeCustomModal();
      render();
      if (uiState.detailAlgId === existing?.id) openDetailModal(existing.id);
      showToast("Đã cập nhật công thức cá nhân");
    } else {
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      state.algorithms.custom.unshift({
        id,
        code: "CUSTOM",
        name,
        method,
        category,
        subgroup: "Personal",
        algorithm,
        variants: [],
        description,
        image: null,
        isCustom: true,
      });
      uiState.method = method;
      uiState.category = category;
      saveState();
      closeCustomModal();
      render();
      showToast("Đã thêm công thức cá nhân");
    }
  }

  function deleteCustomAlgorithm(id) {
    const state = getState();
    const target = (state.algorithms?.custom || []).find((a) => a.id === id);
    if (!target) return;
    if (!confirm(`Xóa công thức cá nhân "${target.name}"?`)) return;

    state.algorithms.custom = state.algorithms.custom.filter((a) => a.id !== id);
    state.algorithms.favorites = state.algorithms.favorites.filter((fid) => fid !== id);
    state.algorithms.learned = state.algorithms.learned.filter((lid) => lid !== id);
    saveState();
    closeDetailModal();
    render();
    showToast("Đã xóa công thức cá nhân");
  }

  function populatePracticeSetup() {
    const method = els.practiceMethodSelect.value || uiState.method;
    const cats = METHOD_CATEGORIES[method] || [];
    const prevCat = els.practiceCategorySelect.value;

    els.practiceCategorySelect.innerHTML = '<option value="ALL">All Categories</option>';
    cats.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      els.practiceCategorySelect.appendChild(opt);
    });
    if (prevCat && (prevCat === "ALL" || cats.includes(prevCat))) {
      els.practiceCategorySelect.value = prevCat;
    } else {
      els.practiceCategorySelect.value = cats[0] || "ALL";
    }

    renderPracticeChecklist();
  }

  function getPracticeCandidates() {
    const state = getState();
    const method = els.practiceMethodSelect.value;
    const category = els.practiceCategorySelect.value;
    const scope = els.practiceScopeSelect.value;
    const favSet = getFavoritesSet(state);
    const learnedSet = getLearnedSet(state);

    let statusFilter = "ALL";
    if (scope === "NOT_LEARNED") statusFilter = "NOT_LEARNED";
    if (scope === "FAVORITES") statusFilter = "FAVORITES";

    return filterAlgorithms(
      getAllAlgorithms(state),
      { method, category, statusFilter },
      favSet,
      learnedSet
    );
  }

  function renderPracticeChecklist() {
    const scope = els.practiceScopeSelect.value;
    if (scope !== "CUSTOM_PICK") {
      els.practiceChecklistWrap.classList.add("hidden");
      return;
    }

    els.practiceChecklistWrap.classList.remove("hidden");
    const candidates = getPracticeCandidates();
    els.practiceChecklist.innerHTML = "";

    if (candidates.length === 0) {
      els.practiceChecklist.innerHTML = '<span class="history-meta">Không có case nào trong mục này.</span>';
      return;
    }

    candidates.forEach((alg) => {
      const label = document.createElement("label");
      label.className = "practice-check-item";
      const checked = uiState.practiceSelectedIds.has(alg.id);
      label.innerHTML = `
        <input type="checkbox" value="${alg.id}" ${checked ? "checked" : ""} />
        <span>${escapeHtml(alg.code ? `${alg.code} · ${alg.name}` : alg.name)}</span>
      `;
      els.practiceChecklist.appendChild(label);
    });
  }

  function startPracticeQueue(queue) {
    if (!queue || queue.length === 0) {
      showToast("Không có case nào phù hợp để luyện tập");
      return;
    }
    const shuffled = [...queue];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    uiState.practiceQueue = shuffled;
    uiState.practiceIndex = 0;
    uiState.practiceRevealed = false;
    uiState.practiceRememberedIds = [];
    uiState.practiceNeedPracticeIds = [];
    uiState.practiceActive = true;

    els.practiceSetupBox.classList.add("hidden");
    els.practiceSummaryBox.classList.add("hidden");
    els.practiceStageBox.classList.remove("hidden");
    renderPracticeCard();
  }

  function renderPracticeCard() {
    const total = uiState.practiceQueue.length;
    const practiced = uiState.practiceRememberedIds.length + uiState.practiceNeedPracticeIds.length;

    els.practiceStatTotal.textContent = String(practiced);
    els.practiceStatRemembered.textContent = String(uiState.practiceRememberedIds.length);
    els.practiceStatRetry.textContent = String(uiState.practiceNeedPracticeIds.length);

    if (uiState.practiceIndex >= total) {
      els.practiceStageBox.classList.add("hidden");
      els.practiceSummaryBox.classList.remove("hidden");
      els.practiceSummaryText.textContent = `Bạn đã luyện ${total} case: nhớ ${uiState.practiceRememberedIds.length}, cần ôn lại ${uiState.practiceNeedPracticeIds.length}.`;
      els.practiceRetryMissedBtn.classList.toggle("hidden", uiState.practiceNeedPracticeIds.length === 0);
      return;
    }

    const current = uiState.practiceQueue[uiState.practiceIndex];
    els.practiceProgressText.textContent = `Case ${uiState.practiceIndex + 1} / ${total}`;
    els.practiceCaseMeta.textContent = `${current.method} · ${current.category}${current.code ? ` · ${current.code}` : ""}`;
    els.practiceCaseName.textContent = current.name;

    els.practiceAnswerAlgo.textContent = current.algorithm;
    const variants = Array.isArray(current.variants) ? current.variants.filter(Boolean) : [];
    els.practiceAnswerVariants.textContent = variants.length > 0 ? `Alt: ${variants.join("  |  ")}` : "";

    els.practiceAnswerBox.classList.toggle("hidden", !uiState.practiceRevealed);
    els.practiceRevealBtn.classList.toggle("hidden", uiState.practiceRevealed);
    els.practiceRateRow.classList.toggle("hidden", !uiState.practiceRevealed);
  }

  function ratePracticeCase(remembered) {
    const current = uiState.practiceQueue[uiState.practiceIndex];
    if (!current) return;

    if (remembered) uiState.practiceRememberedIds.push(current.id);
    else uiState.practiceNeedPracticeIds.push(current.id);

    uiState.practiceIndex += 1;
    uiState.practiceRevealed = false;
    renderPracticeCard();
  }

  function quitPracticeMode() {
    uiState.practiceActive = false;
    els.practiceStageBox.classList.add("hidden");
    els.practiceSummaryBox.classList.add("hidden");
    els.practiceSetupBox.classList.remove("hidden");
  }

  function render() {
    const state = getState();
    renderHeaderStats(state);
    renderMethodAndCategories();
    renderGrid(state);
    if (uiState.mode === "PRACTICE" && !uiState.practiceActive) {
      populatePracticeSetup();
    }
  }

  els.modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.mode = btn.dataset.algMode;
      els.modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.algMode === uiState.mode));
      els.browsePanel.classList.toggle("hidden", uiState.mode !== "BROWSE");
      els.practicePanel.classList.toggle("hidden", uiState.mode !== "PRACTICE");
      if (uiState.mode === "PRACTICE" && !uiState.practiceActive) {
        els.practiceMethodSelect.value = uiState.method;
        populatePracticeSetup();
      }
    });
  });

  els.methodButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.method = btn.dataset.algMethod;
      uiState.category = METHOD_CATEGORIES[uiState.method][0];
      render();
    });
  });

  els.categoryBar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-alg-cat]");
    if (!btn) return;
    uiState.category = btn.dataset.algCat;
    render();
  });

  els.searchInput.addEventListener("input", (e) => {
    uiState.search = e.target.value;
    renderGrid(getState());
  });

  els.filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.statusFilter = btn.dataset.algFilter;
      els.filterButtons.forEach((b) =>
        b.classList.toggle("active", b.dataset.algFilter === uiState.statusFilter)
      );
      renderGrid(getState());
    });
  });

  els.sortSelect.addEventListener("change", (e) => {
    uiState.sortBy = e.target.value;
    renderGrid(getState());
  });

  els.grid.addEventListener("click", (e) => {
    const card = e.target.closest(".alg-card");
    if (!card) return;
    const id = card.dataset.algId;
    const actionBtn = e.target.closest("[data-action]");

    if (!actionBtn) {
      openDetailModal(id);
      return;
    }

    const action = actionBtn.dataset.action;
    if (action === "fav") toggleFavorite(id);
    else if (action === "learn") toggleLearned(id);
    else if (action === "copy") {
      const alg = getAllAlgorithms(getState()).find((a) => a.id === id);
      if (alg) copyText(alg.algorithm);
    } else if (action === "detail") {
      openDetailModal(id);
    }
  });

  els.detailCloseBtn.addEventListener("click", closeDetailModal);
  els.detailModal.addEventListener("click", (e) => {
    if (e.target === els.detailModal) closeDetailModal();
  });
  els.detailCopyBtn.addEventListener("click", () => copyText(els.detailAlgo.textContent));
  els.detailVariantsList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy-variant]");
    if (btn) copyText(btn.dataset.copyVariant);
  });
  els.detailFavBtn.addEventListener("click", () => {
    if (uiState.detailAlgId) toggleFavorite(uiState.detailAlgId);
  });
  els.detailLearnedBtn.addEventListener("click", () => {
    if (uiState.detailAlgId) toggleLearned(uiState.detailAlgId);
  });
  els.detailEditBtn.addEventListener("click", () => {
    if (uiState.detailAlgId) openCustomModal(uiState.detailAlgId);
  });
  els.detailDeleteBtn.addEventListener("click", () => {
    if (uiState.detailAlgId) deleteCustomAlgorithm(uiState.detailAlgId);
  });
  els.detailPrevBtn.addEventListener("click", () => stepDetailModal(-1));
  els.detailNextBtn.addEventListener("click", () => stepDetailModal(1));

  els.btnOpenCustomModal.addEventListener("click", () => openCustomModal(null));
  els.customCloseBtn.addEventListener("click", closeCustomModal);
  els.customCancelBtn.addEventListener("click", closeCustomModal);
  els.customModal.addEventListener("click", (e) => {
    if (e.target === els.customModal) closeCustomModal();
  });
  els.customMethodSelect.addEventListener("change", (e) => {
    populateCustomCategorySelect(e.target.value);
  });
  els.customForm.addEventListener("submit", saveCustomAlgorithm);

  els.practiceMethodSelect.addEventListener("change", populatePracticeSetup);
  els.practiceCategorySelect.addEventListener("change", renderPracticeChecklist);
  els.practiceScopeSelect.addEventListener("change", renderPracticeChecklist);
  els.practiceChecklist.addEventListener("change", (e) => {
    const cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    if (cb.checked) uiState.practiceSelectedIds.add(cb.value);
    else uiState.practiceSelectedIds.delete(cb.value);
  });
  els.practiceStartBtn.addEventListener("click", () => {
    let candidates = getPracticeCandidates();
    if (els.practiceScopeSelect.value === "CUSTOM_PICK") {
      candidates = candidates.filter((a) => uiState.practiceSelectedIds.has(a.id));
    }
    startPracticeQueue(candidates);
  });
  els.practiceRevealBtn.addEventListener("click", () => {
    uiState.practiceRevealed = true;
    renderPracticeCard();
  });
  els.practiceRememberedBtn.addEventListener("click", () => ratePracticeCase(true));
  els.practiceRetryBtn.addEventListener("click", () => ratePracticeCase(false));
  els.practiceQuitBtn.addEventListener("click", quitPracticeMode);
  els.practiceRestartBtn.addEventListener("click", quitPracticeMode);
  els.practiceRetryMissedBtn.addEventListener("click", () => {
    const all = getAllAlgorithms(getState());
    const missedSet = new Set(uiState.practiceNeedPracticeIds);
    const missed = all.filter((a) => missedSet.has(a.id));
    startPracticeQueue(missed);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.customModal.classList.contains("hidden")) closeCustomModal();
      else if (!els.detailModal.classList.contains("hidden")) closeDetailModal();
    }
  });

  return { render };
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}