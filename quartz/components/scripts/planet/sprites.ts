// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 모눈종이에 마커로 칠한 듯한 도트 그림.
// 한 칸씩 단색으로 칠하고, 바깥에 한 칸 두께의 검은 테두리를 자동으로 두른다.
// 움직임은 8비트 게임처럼 만든다. 부품을 한 칸 단위로만 옮겨 몇 장의 정지 그림을 찍고, 그 그림을 넘긴다.

export const INK = "#1f1b22"
const PAL = {
  k: "#1f1b23", // 눈과 안쪽 선. 바깥 테두리와 구분하려고 끝자리만 다르다
  w: "#fffdf4",
  y: "#ffcb2e",
  Y: "#e39a1b",
  r: "#ee453f",
  R: "#b72d38",
  o: "#fb8a35",
  O: "#cc5a24",
  g: "#35ad4c",
  G: "#1f7f3f",
  l: "#9edb4b",
  b: "#4384ec",
  B: "#2b57b5",
  c: "#86e9ea",
  C: "#37a5cb",
  n: "#a5683a",
  N: "#6f4128",
  t: "#dfa665",
  s: "#c3c9d6",
  S: "#858ca0",
  p: "#ffc59c",
  P: "#f58c7e",
  f: "#ffe679",
  e: "#f7e6bd",
  E: "#dcbf86",
  m: "#8b3441",
  M: "#5a2438",
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
let serial = 0
// 칸 격자에 그리고 테두리를 두른다. 결과의 w, h는 테두리까지 센 칸 수
export function make(w, h, paint, line = true) {
  const grid = new Map()
  const g = {
    r(x, y, a, b, col) {
      for (let j = 0; j < b; j++)
        for (let i = 0; i < a; i++) {
          const X = Math.round(x) + i,
            Y = Math.round(y) + j
          if (X >= 0 && Y >= 0 && X < w && Y < h) grid.set(Y * w + X, PAL[col] || col)
        }
    },
    // 가운데가 (cx, cy)인 계단식 동그라미
    e(cx, cy, rx, ry, col) {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1)
            grid.set(y * w + x, PAL[col] || col)
    },
    art(x, y, rows) {
      rows.forEach((row, j) =>
        [...row].forEach((ch, i) => {
          if (ch !== "." && ch !== " ") g.r(x + i, y + j, 1, 1, ch)
        }),
      )
    },
  }
  paint(g)
  const W = w + 2,
    H = h + 2,
    cells = new Array(W * H).fill(null)
  for (const [k, col] of grid) cells[(Math.floor(k / w) + 1) * W + (k % w) + 1] = col
  if (line) {
    const base = cells.slice()
    for (let i = 0; i < base.length; i++) {
      if (base[i]) continue
      const x = i % W
      if ((x && base[i - 1]) || (x < W - 1 && base[i + 1]) || base[i - W] || base[i + W])
        cells[i] = INK
    }
  }
  return { id: ++serial, w: W, h: H, cells }
}
export const art = (rows, line) =>
  make(Math.max(...rows.map((r) => r.length)), rows.length, (g) => g.art(0, 0, rows), line)

// 부품을 정수 칸에 겹쳐 그림 한 장으로 만든다. (0, 0)이 땅에 닿는 점이고 위로 갈수록 음수
export function compose(parts) {
  const x0 = Math.min(...parts.map(([, x]) => x)),
    y0 = Math.min(...parts.map(([, , y]) => y)),
    w = Math.max(...parts.map(([p, x]) => x + p.w)) - x0,
    h = Math.max(...parts.map(([p, , y]) => y + p.h)) - y0,
    cells = new Array(w * h).fill(null)
  for (const [p, x, y] of parts)
    p.cells.forEach((col, i) => {
      if (col) cells[(y - y0 + Math.floor(i / p.w)) * w + x - x0 + (i % p.w)] = col
    })
  return { id: ++serial, w, h, cells, ax: -x0, ay: -y0 }
}
// 가로줄이나 세로줄을 몇 칸씩 밀어 만든 그림: 기우는 나무, 펄럭이는 깃발
export const lean = (p, n) =>
  slide(p, (x, y) => [Math.round(n * (1 - y / Math.max(1, p.h - 1))), 0], Math.abs(n), 0)
export const wave = (p, f, room = 2) => slide(p, (x) => [0, Math.round(f(x))], 0, room)
function slide(p, move, mx, my) {
  const w = p.w + mx * 2,
    h = p.h + my * 2,
    cells = new Array(w * h).fill(null)
  p.cells.forEach((col, i) => {
    if (!col) return
    const x = i % p.w,
      y = Math.floor(i / p.w),
      [a, b] = move(x, y)
    cells[(y + b + my) * w + x + a + mx] = col
  })
  return { id: ++serial, w, h, cells, ax: (p.ax ?? Math.floor(p.w / 2)) + mx, ay: p.h - 1 + my }
}
export const mirror = (p) => ({
  ...p,
  cells: p.cells.map((_, i) => p.cells[Math.floor(i / p.w) * p.w + p.w - 1 - (i % p.w)]),
  ax: p.w - 1 - (p.ax ?? Math.floor(p.w / 2)),
})
// 돌린 그림도 칸을 새로 찍어 만든다. 칸마다 아홉 군데를 재서 가장 많은 색을 고르고 테두리를 다시 잇는다.
export function turn(p, angle, ax = p.ax ?? Math.floor(p.w / 2), ay = p.ay ?? p.h - 1) {
  if (!angle) return { ...p, ax, ay }
  const R = 1 + Math.ceil(Math.hypot(Math.max(ax + 1, p.w - ax), Math.max(ay + 1, p.h - ay))),
    n = R * 2 + 1,
    out = new Array(n * n).fill(null),
    c = Math.cos(angle),
    s = Math.sin(angle)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const votes = new Map()
      for (let k = 0; k < 9; k++) {
        const dx = x - R + ((k % 3) - 1) / 3,
          dy = y - R + (Math.floor(k / 3) - 1) / 3,
          a = Math.floor(dx * c + dy * s + ax + 0.5),
          b = Math.floor(dy * c - dx * s + ay + 0.5),
          col = a >= 0 && b >= 0 && a < p.w && b < p.h ? p.cells[b * p.w + a] : null
        votes.set(col, (votes.get(col) || 0) + (col === INK ? 1.2 : 1))
      }
      out[y * n + x] = [...votes].sort((a, b) => b[1] - a[1])[0][0]
    }
  const base = out.slice(),
    solid = (i) => base[i] && base[i] !== INK
  base.forEach((col, i) => {
    if (!col && (solid(i - 1) || solid(i + 1) || solid(i - n) || solid(i + n))) out[i] = INK
  })
  return { id: ++serial, w: n, h: n, cells: out, ax: R, ay: R }
}

// 한 칸을 한 점으로 찍는다. 화면 크기로 키우는 일은 CSS가 맡는다. 마커로 칠한 것처럼 칸마다 아주 조금 다르다.
export function print(s, light, rim = INK) {
  const c = document.createElement("canvas")
  c.width = s.w
  c.height = s.h
  const x = c.getContext("2d")
  s.cells.forEach((col, i) => {
    if (!col) return
    if (col === INK) x.fillStyle = rim
    else {
      const m = 0.975 + ((((Math.sin(i * 12.99) * 437.58) % 1) + 1) / 2) * 0.045
      x.fillStyle = `rgb(${rgb(col).map((v, k) => Math.min(255, Math.round(v * m * light[k])))})`
    }
    x.fillRect(i % s.w, Math.floor(i / s.w), 1, 1)
  })
  return c
}

/* ---------- 주인공: 게임 표지의 노란 두건 아이 ---------- */
const FACE = [
  "...yyyyy...",
  ".yyyyyyyyy.",
  "yyyyyNNNNNy",
  "yyyyNNpppNy",
  "yyyypkppkpy",
  "yyyypkppkpy",
  "yyyyPpppPpy",
  ".yyyyppppy.",
  "..yyyyyyy..",
]
export const KID = {
  head: art(FACE),
  wink: art(FACE.map((r, i) => (i === 4 ? r.replace(/k/g, "p") : r))),
  coat: art(["..rrrrr..", ".yyyyyyy.", ".yyyyyyyY", "yyyyyyyyY", "YYYYYYYYY"]),
  leg: art(["nnn", "nnn", "NNNN"]),
  far: art(["NNN", "NNN", "NNNN"]),
  arm: art(["yyy", "yyy", "Ypp"]),
  back: art(["YYY", "YYY", ".pp"]),
  scarf: art(["rrrr", "RRrr"]),
  wheel: art([".rrr.", "grrrw", "ggNww", "gbbyw", ".bby."]),
  spade: art(["nnn", ".n.", ".n.", ".n.", ".n.", ".n.", "sss", "sss", "SsS", ".S."]),
}

/* ---------- 네발 동물: 게임 속 수호수의 색 ---------- */
const animal = (body, head, leg, far, tail, more = {}) => {
  // 눈 두 칸 가운데 위쪽만 지우면 감은 눈이 된다
  const eye = head.findIndex((r) => r.includes("k")),
    shut = head.map((r, i) => (i === eye ? r.replace(/k/g, r[3]) : r))
  return {
    body: art(body),
    head: art(head),
    wink: art(shut),
    leg: art(leg),
    far: art(far),
    tail: tail && art(tail),
    ...more,
  }
}
export const BEASTS = {
  tiger: animal(
    [".gGggGggg.", "ggGggGgggg", "gggGggGggg", "ggggggggGG", ".eeeeeeee."],
    ["GG...GG", "ggGgGgg", "ggGgGgg", "gkgggkg", "gkgggkg", "geekeeg", ".eeeee."],
    ["gg", "gg", "GG"],
    ["GG", "GG", "GG"],
    ["GggGg"],
    { rise: -0.75 },
  ),
  boar: animal(
    ["..BBBBBB..", ".bbbbbbbbb", "bbbbbbbbbb", "bbbbbbbbbb", ".bbbbbbbb."],
    ["B.....B", "bbbbbbb", "bkbbbkb", "bkbbbkb", "bPPPPPb", "wPkPkPw", ".bbbbb."],
    ["bb", "BB"],
    ["BB", "BB"],
    ["B"],
    { rise: -0.3 },
  ),
  sheep: animal(
    [".ww.www.w.", "wwwwwwwwww", "wewwwewwww", "wwwwwwwwew", "wwwwewwwww", ".wwwwwwww."],
    [".wwwww.", "wwwwwww", "ntttttn", ".ktttk.", ".ktttk.", ".ttttt.", "..tNt.."],
    ["nn", "NN"],
    ["NN", "NN"],
    null,
  ),
  horse: animal(
    [".oooooooo.", "oooooooooo", "oooooooooo", ".eeeeeeeo."],
    ["mo...o.", "mmooooo", "mmooooo", "mokooko", "mokooko", "moooooo", ".oeeeee", ".oekeke"],
    ["oo", "oo", "oo", "NN"],
    ["OO", "OO", "OO", "NN"],
    ["mmmm", "mm.."],
    { rise: 0.7 },
  ),
  rat: animal(
    ["..ssssss..", ".ssssssss.", "ssssssssss", ".wwwwwwww."],
    ["ss...ss", "sPs.sPs", "sssssss", "sksssks", "sksssks", "sswPwss", ".sssss."],
    ["ss", "SS"],
    ["SS", "SS"],
    ["PPPPP"],
    { rise: -0.15 },
  ),
}

/* ---------- 따로 움직이는 부품 ---------- */
export const SAILS = make(19, 19, (g) => {
  g.r(9, 1, 1, 17, "N")
  g.r(1, 9, 17, 1, "N")
  g.r(10, 1, 3, 6, "w")
  g.r(12, 10, 6, 3, "w")
  g.r(6, 12, 3, 6, "w")
  g.r(1, 6, 6, 3, "w")
  g.r(8, 8, 3, 3, "r")
})
export const FLAG = art(["rrrrrrr", "rrrrrrr", "rrrrrr.", "RRRRR.."])
export const FLAMES = [
  art(["..r..", ".rr..", ".roor", "roffo", "roffo", ".off."]),
  art([".....", "...r.", ".rrr.", "rooor", "offor", ".ffo."]),
  art([".r...", ".r.r.", "rorr.", "roofr", "offfo", ".ffo."]),
]
export const GEM = (a, b) =>
  make(7, 7, (g) => {
    ;[
      [2, 0, 3],
      [1, 1, 5],
      [1, 2, 5],
      [2, 3, 3],
      [3, 4, 1],
    ].forEach(([x, y, n]) => {
      g.r(x, y, n, 1, a)
      g.r(x + Math.ceil(n / 2), y, Math.floor(n / 2), 1, b)
    })
    g.r(2, 1, 1, 1, "w")
  })

/* ---------- 만든 것 건물 ---------- */
export const B = {
  tower: () =>
    make(19, 27, (g) => {
      g.r(3, 8, 13, 19, "s")
      g.r(13, 8, 3, 19, "S")
      for (const x of [1, 5, 9, 13]) g.r(x, 3, 3, 3, x > 12 ? "S" : "s")
      g.r(17, 3, 1, 3, "S")
      g.r(1, 5, 17, 3, "s")
      g.r(14, 5, 4, 3, "S")
      g.r(1, 8, 17, 1, INK)
      ;[
        [4, 11],
        [12, 23],
        [4, 21],
        [13, 10],
      ].forEach(([x, y]) => g.r(x, y, 2, 1, "S"))
      // 오색 바퀴 창
      g.r(6, 10, 7, 9, INK)
      g.r(5, 11, 9, 7, INK)
      g.art(6, 11, ["..rrr..", ".rrrrr.", "ggrrrww", "gggNwww", "gggbyyw", ".gbbyy.", "..bby.."])
      g.r(7, 21, 5, 6, INK)
      g.r(8, 22, 3, 5, "n")
      g.r(10, 24, 1, 1, "y")
      g.r(9, 0, 1, 3, "N")
    }),
  dome: () =>
    make(23, 21, (g) => {
      g.e(11, 10, 9, 9, "C")
      g.e(9.5, 8.5, 6.5, 6.5, "c")
      g.r(6, 4, 2, 2, "w")

      const scope = [
        "......yyy",
        ".....yyyy",
        "....ssyy.",
        "...sss...",
        "..sss....",
        ".sss.....",
        "sss......",
        "ss.......",
      ]
      for (const [a, b] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        g.art(
          12 + a,
          b,
          scope.map((r) => r.replace(/[^.]/g, "k")),
        )
      g.art(12, 0, scope)
      g.r(1, 11, 21, 10, INK)
      g.r(2, 12, 19, 9, "e")
      g.r(17, 12, 4, 9, "E")
      g.r(1, 10, 21, 2, "n")
      g.r(1, 12, 21, 1, INK)
      g.r(8, 14, 7, 7, INK)
      g.r(9, 15, 5, 6, "n")
      g.r(12, 18, 1, 1, "y")
      for (const x of [3, 17]) {
        g.r(x, 14, 4, 4, INK)
        g.r(x + 1, 15, 2, 2, "f")
      }
    }),
  cabin: () =>
    make(21, 18, (g) => {
      g.r(14, 0, 3, 6, "s")
      for (let j = 0; j < 7; j++) g.r(9 - j - 1, 1 + j, j * 2 + 5, 1, j > 4 ? "R" : "r")
      g.r(1, 8, 19, 1, INK)
      g.r(2, 9, 17, 9, "t")
      g.r(2, 12, 17, 1, "n")
      g.r(2, 15, 17, 1, "n")
      g.r(4, 10, 6, 6, INK)
      g.art(5, 11, ["ffkf", "ffkf", "kkkk", "ffkf"])
      g.r(12, 10, 5, 8, INK)
      g.r(13, 11, 3, 7, "C")
      g.r(15, 14, 1, 1, "y")
    }),
}

/* ---------- 지형마다 다른 노트 자리 ---------- */
const TREE = (a, b, fruit) => () =>
  make(15, 19, (g) => {
    g.r(6, 11, 3, 8, "N")
    g.r(6, 11, 1, 8, "n")
    g.r(3, 0, 9, 13, b)
    g.r(1, 3, 13, 8, b)
    g.r(0, 5, 15, 4, b)
    g.r(4, 0, 6, 4, a)
    g.r(2, 3, 6, 4, a)
    g.r(1, 5, 3, 2, a)
    if (fruit)
      [
        [4, 6],
        [10, 3],
        [11, 8],
        [6, 10],
      ].forEach(([x, y]) => g.r(x, y, 2, 2, "r"))
  })
export const PROPS = {
  wood: [
    TREE("l", "g"),
    () =>
      art([
        "..rrrrrr..",
        ".rwwrrrrr.",
        "rrwwrrwwrr",
        "rrrrrrwwrr",
        "RRRRRRRRRR",
        ".kkkkkkkk.",
        "...eeeE...",
        "...eeeE...",
        "...eeeE...",
      ]),
    TREE("g", "G", true),
  ],
  field: [
    () =>
      make(11, 22, (g) => {
        g.art(0, 0, ["....rrr....", "...rrrrr...", "..rrrrrrR..", "..RRRRRRR.."])
        g.r(2, 4, 7, 1, INK)
        g.r(2, 5, 7, 9, "w")
        g.r(1, 12, 9, 10, "w")
        g.r(7, 5, 2, 9, "e")
        g.r(8, 12, 2, 10, "e")
        g.r(3, 16, 5, 6, INK)
        g.r(4, 17, 3, 5, "n")
      }),
    () =>
      art([
        ".y...y...y.",
        "yyy.yyy.yyy",
        "yfy.yfy.yfy",
        "yyy.yyy.yyy",
        ".y...y...y.",
        ".Y.Y.Y.Y.Y.",
        ".YYY.Y.YYY.",
        "..YYYYYYY..",
      ]),
    () =>
      art([
        ".....nn....",
        "...yyyyy...",
        "..yffyyyy..",
        ".yffyyyyyY.",
        ".yyyyyyyYY.",
        "YYYYYYYYYYY",
        "yyyyyyyyyYY",
        "yyyyyyyyyYY",
        "YYYYYYYYYYY",
      ]),
  ],
  peak: [
    () =>
      art([
        ".....c.....",
        "....ccC....",
        "...cwcCC...",
        "...cwcCC...",
        "...cwcCC...",
        ".c.cwcCC...",
        "cccccCCC.c.",
        "cwCcwcCCccC",
        "cwCcwcCCcwC",
        "cwCcwcCCcwC",
        "ccCcccCCccC",
        "ccCcccCCccC",
      ]),
    () =>
      art([
        "ww.......r.",
        "wsw.....S..",
        "wssw...S...",
        "wsssw.S....",
        "wsssswS....",
        ".wssssww...",
        ".SwssssswS.",
        "..SSwssssw.",
        "...SSSSSS..",
        ".....SS....",
        ".....sS....",
        ".....sS....",
        "....ssSS...",
        "...sssSSS..",
      ]),
    () =>
      art([
        ".....ww.........",
        "....wwww........",
        "...wwwwww..w....",
        "...sswsSS.www...",
        "..ssssSSSwwwww..",
        "..ssssSSSsswSS..",
        ".sssssSSSSssSSS.",
        ".ssssSSSSSsssSS.",
        "ssssssSSSSSssSSS",
        "ssssssSSSSSSsSSS",
      ]),
    () =>
      art([
        "..sssssssss",
        "wwsssssssss",
        ".wwsssssSS.",
        "....SSSS...",
        "....SSS....",
        "..nnnnnnn..",
        "..tnnnnnN..",
        "..tnnnnnN..",
      ]),
  ],
  sea: [
    () =>
      make(11, 23, (g) => {
        g.art(0, 0, ["....rrr....", "..rrrrrrr..", "..RRRRRRR.."])
        g.r(3, 3, 5, 3, "f")
        g.r(5, 3, 1, 3, "w")
        g.r(1, 6, 9, 1, INK)
        for (let j = 0; j < 14; j++) {
          const wide = j > 6 ? 1 : 0
          g.r(2 - wide, 7 + j, 7 + wide * 2, 1, Math.floor(j / 3) % 2 ? "r" : "w")
          g.r(7, 7 + j, 2 + wide, 1, Math.floor(j / 3) % 2 ? "R" : "e")
        }
        g.r(0, 21, 11, 2, "S")
      }),
    () =>
      art([
        "...ggg...ggg...",
        "..ggggg.ggggg..",
        ".gGG.gglgg.GGg.",
        "gg..gggggggg.gg",
        "g..ggG.t.Gggg.g",
        "..gg..Nt.N.gg..",
        "..g...ttt...g..",
        "......nt.......",
        "......tt.......",
        "......nn.......",
        ".......tt......",
        ".......nn......",
        ".......tt......",
        ".......nnn.....",
      ]),
    () =>
      art([
        ".......N.......",
        "......wNr......",
        ".....wwNrr.....",
        "....wwwNrrr....",
        "...wwwwNrrrr...",
        "...wwwwNrrrrr..",
        "..wwwwwNrrrrr..",
        ".......N.......",
        "ttttttttttttttt",
        ".nnnnnnnnnnnnn.",
        "..NNNNNNNNNNN..",
      ]),
    () =>
      art([
        "..nnnnnnnn..",
        ".ntttttttnn.",
        ".nnnnnnnnnn.",
        "..yfyyfyyy..",
        ".kkkkyykkkk.",
        ".nnnnyynnnN.",
        ".nnnnnnnnnN.",
        ".NNNNNNNNNN.",
      ]),
  ],
  ember: [
    () =>
      make(20, 15, (g) => {
        for (let j = 0; j < 13; j++) {
          const k = 3 + Math.floor(j * 0.56)
          g.r(10 - k, 2 + j, k * 2, 1, "m")
          g.r(12, 2 + j, k - 2, 1, "M")
        }
        g.r(7, 1, 6, 2, "o")
        g.r(8, 0, 4, 2, "f")
        g.r(8, 3, 2, 3, "o")
        g.r(8, 6, 1, 2, "o")
        g.r(11, 3, 1, 6, "o")
      }),
    () => art(["SSSSS", "sssSS", ".tnn.", ".tnn.", ".tnn.", ".tnn.", ".tnn.", ".tnn."]),
    () =>
      art([
        "......n......",
        ".nnnnnnnnnnn.",
        ".nwwwwwwwwwn.",
        ".nwwgwwwoown.",
        ".nwgggwwoown.",
        ".ngggggwwwwn.",
        ".nbbbbbbbbbn.",
        ".nbbbbbbbbbn.",
        ".nnnnnnnnnnn.",
        "..n...n...n..",
        ".nn...n...nn.",
        ".n....n....n.",
      ]),
    () =>
      art([
        ".o.....f",
        "of....of",
        ".m....m.",
        ".mm...m.",
        "..mm.mm.",
        "...mmm..",
        "...mM...",
        "...mM...",
        "...mM...",
        "..mmMM..",
      ]),
  ],
}
export const SIGN = () =>
  art([
    "ttttttttttt",
    "tNNNNNNNtnn",
    "ttttttttttn",
    "tNNNNNttttn",
    "nnnnnnnnnnn",
    "....nN.....",
    "....nN.....",
    "....nN.....",
    "....nN.....",
  ])

export const TUFT = {
  wood: [art(["l...l", "gl.lg", "ggggg"]), art([".g..l", "gg.lg", "ggggg"]), art(["g.l", "ggg"])],
  field: [
    art([".w.", "wyw", ".w.", ".g.", "gg."]),
    art([".P.", "PyP", ".P.", ".g.", ".gg"]),
    art([".f.", "foo", ".g.", "gg."]),
  ],
  peak: [art([".ss.", "sssS"]), art(["ss.", "sSS"])],
  sea: [art(["..o..", "ooooo", ".ooo.", ".o.o."]), art([".wPw.", "wPwPw", ".PPP."])],
  ember: [art([".f.", ".o.", "mmm"]), art(["MmM", "mmmm"])],
}

// size: 0 먼 구름, 1 가운데 구름, 2 가까운 구름
export function cloud(seed, light, mid, size = 1) {
  const r = (n) => {
    const s = Math.sin(seed * 91.7 + n * 47.3) * 9301.7
    return s - Math.floor(s)
  }
  const n = [2, 3, 5][size] + Math.floor(r(1) * 2),
    W = 9 + n * 4,
    H = [6, 9, 15][size],
    puff = [0.5, 1, 1.5][size]
  return make(
    W,
    H,
    (g) => {
      for (const [dy, col] of [
        [1, mid],
        [0, light],
      ]) {
        g.r(1, H - 3 + dy, W - 2, 1, col)
        g.r(0, H - 2, W, 1, col)
        for (let i = 0; i < n; i++) {
          // 둥근 덩어리를 높낮이를 달리해 이어 붙인다
          const q =
            (1.8 + Math.sin(((i + 0.7) / (n + 0.4)) * Math.PI) * 1.3 + r(i + 5) * 0.9) * puff
          g.e(4.5 + i * 4, H - 1.8 - q + dy, q + 1, q, col)
        }
      }
    },
    false,
  )
}
