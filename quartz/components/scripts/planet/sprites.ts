// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 코드로 찍는 도트 그림.
// 1) make: 작은 캔버스에 덩어리를 그린다  2) 가장자리를 다듬으며 네 배로 키운다(EPX)
// 3) stamp: 원하는 각도와 크기로 다시 찍고, 그 뒤에 빛과 외곽선을 입힌다.
// 기울인 다음에 외곽선을 두르므로 어느 각도에서도 선이 끊기지 않는다.

function brush(x) {
  const g = {
    r(a, b, w, h, col) {
      x.fillStyle = col
      x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h))
    },
    c(a, b, w, h) {
      x.clearRect(Math.round(a), Math.round(b), w, h)
    },
    e(cx, cy, rx, ry, col) {
      for (let j = Math.ceil(-ry); j <= ry; j++) {
        const k = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))))
        if (k > 0) g.r(cx - k, cy + j, k * 2, 1, col)
      }
    },
    t(cx, y, half, h, col, side = 0) {
      for (let j = 0; j < h; j++) {
        const k = Math.max(1, Math.round((half * (j + 1)) / h))
        if (side <= 0) g.r(cx - k, y + j, k, 1, col)
        if (side >= 0) g.r(cx, y + j, k, 1, col)
      }
    },
    // 굵은 선: 팔, 다리, 꼬리
    l(x0, y0, x1, y1, w, col) {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1
      for (let i = 0; i <= n; i++) {
        const a = x0 + ((x1 - x0) * i) / n,
          b = y0 + ((y1 - y0) * i) / n
        if (w > 3) g.e(a, b, w / 2, w / 2, col)
        else g.r(a - w / 2, b - w / 2, w, w, col)
      }
    },
  }
  return g
}

function epx(src, w, h) {
  const W = w * 2,
    out = new Uint32Array(W * h * 2)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = src[y * w + x],
        a = y ? src[(y - 1) * w + x] : 0,
        d = y < h - 1 ? src[(y + 1) * w + x] : 0,
        c = x ? src[y * w + x - 1] : 0,
        b = x < w - 1 ? src[y * w + x + 1] : 0
      const o = y * 2 * W + x * 2
      out[o] = c === a && c !== d && a !== b ? a : p
      out[o + 1] = a === b && a !== c && b !== d ? b : p
      out[o + W] = d === c && d !== b && c !== a ? c : p
      out[o + W + 1] = b === d && b !== a && d !== c ? d : p
    }
  return out
}

let serial = 0
// unit: 그림의 한 점이 행성에서 차지하는 크기. 움직이는 것은 0.5로 더 촘촘하게 그린다.
// ax, ay: 땅에 닿거나 돌아가는 중심점
export function make(w, h, paint, unit = 1, ax = w / 2, ay = h) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const x = c.getContext("2d", { willReadFrequently: true })
  paint(brush(x), x)
  let d = new Uint32Array(x.getImageData(0, 0, w, h).data.buffer),
    m = 1
  while (m * unit < 4 && m < 4 && !(unit === 0.5 && m === 2)) {
    d = epx(d, w * m, h * m)
    m *= 2
  }
  return {
    id: ++serial,
    d,
    W: w * m,
    H: h * m,
    q: m / unit,
    w: w * unit,
    h: h * unit,
    ax: ax * unit,
    ay: ay * unit,
  }
}

const GLOW = new Set(
  ["#ffd66b", "#ffe07a", "#fffbe0", "#ffb13d", "#fff0a0"].map(
    (h) =>
      ((255 << 24) |
        (parseInt(h.slice(5), 16) << 16) |
        (parseInt(h.slice(3, 5), 16) << 8) |
        parseInt(h.slice(1, 3), 16)) >>>
      0,
  ),
)
export const LIGHT = { r: 1, g: 1, b: 1 }

// 각도 a, 배율 k로 다시 찍는다. sway는 뿌리는 두고 위쪽만 바람에 흔든다.
export function stamp(s, k, a = 0, flip = false, sway = 0) {
  const co = Math.cos(a),
    si = Math.sin(a)
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9
  for (const [p, q] of [
    [-s.ax, -s.ay],
    [s.w - s.ax, -s.ay],
    [-s.ax, s.h - s.ay],
    [s.w - s.ax, s.h - s.ay],
  ]) {
    const f = flip ? -p : p,
      X = (f * co - q * si) * k,
      Y = (f * si + q * co) * k
    x0 = Math.min(x0, X)
    x1 = Math.max(x1, X)
    y0 = Math.min(y0, Y)
    y1 = Math.max(y1, Y)
  }
  const pad = 2 + Math.ceil(Math.abs(sway) * k)
  x0 = Math.floor(x0) - pad
  y0 = Math.floor(y0) - pad
  const w = Math.ceil(x1) + pad - x0,
    h = Math.ceil(y1) + pad - y0
  const flat = new Uint32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = (x + x0 + 0.5) / k,
        Y = (y + y0 + 0.5) / k
      let p = X * co + Y * si
      const q = -X * si + Y * co
      if (sway && q < 0) {
        const t = -q / s.h
        p -= sway * t * t
      }
      if (flip) p = -p
      const sx = Math.floor((p + s.ax) * s.q),
        sy = Math.floor((q + s.ay) * s.q)
      if (sx >= 0 && sy >= 0 && sx < s.W && sy < s.H) {
        const v = s.d[sy * s.W + sx]
        if (v >>> 24 > 127) flat[y * w + x] = v
      }
    }
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const cx = c.getContext("2d"),
    im = cx.createImageData(w, h),
    out = new Uint32Array(im.data.buffer)
  const { r: lr, g: lg, b: lb } = LIGHT
  const dye = (v, m) =>
    ((255 << 24) |
      (Math.min(255, ((v >> 16) & 255) * lb * m) << 16) |
      (Math.min(255, ((v >> 8) & 255) * lg * m) << 8) |
      Math.min(255, (v & 255) * lr * m)) >>>
    0
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const o = y * w + x,
        v = flat[o],
        up = flat[o - w],
        dn = flat[o + w],
        lf = flat[o - 1],
        rt = flat[o + 1]
      if (v) {
        if (GLOW.has(v)) {
          out[o] = v
          continue
        }
        // 빛은 언제나 왼쪽 위에서 온다
        const m =
          !up || !lf
            ? 1.16
            : !dn || !rt
              ? 0.8
              : !flat[o + w + 1] || (x < w - 2 && !flat[o + 2])
                ? 0.9
                : 1
        out[o] = dye(v, m)
      } else {
        const n = up || lf || rt || dn
        if (n) out[o] = dye(n, dn ? 0.42 : 0.26)
      }
    }
  cx.putImageData(im, 0, 0)
  return { c, x: x0, y: y0 }
}

/* ---------- 주인공: 게임 표지의 노란 두건 아이 ---------- */
const TAU = Math.PI * 2,
  SEG = ["#3f9b4b", "#d8433a", "#d9a531", "#f2edde", "#3568b8"]
function wheel(g, cx, cy, r, turn) {
  g.e(cx, cy, r, r, "#5a3a26")
  for (let b = -r; b <= r; b++)
    for (let a = -r; a < r; a++) {
      const q = (a + 0.5) ** 2 + (b + 0.0) ** 2
      if (q > (r - 2) ** 2) continue
      const k = (((((Math.atan2(b, a + 0.5) + turn) / TAU) % 1) + 1) % 1) * 5
      g.r(cx + a, cy + b, 1, 1, k % 1 < 0.13 ? "#8a5a36" : SEG[Math.floor(k)])
    }
  g.e(cx, cy, 2, 2, "#c08548")
}
// p: 걸음 위상(0~1), amp: 걸음 크기, t: 숨과 목도리의 위상(0~1), blink, dig: 삽질 진행(0~1, 없으면 -1)
export function kid({ p = 0, amp = 0, t = 0, blink = false, dig = -1 }) {
  return make(
    64,
    66,
    (g) => {
      const O = 12,
        F = 63,
        f = p * TAU,
        wave = t * TAU
      let lean = amp * 1.6,
        bob = Math.abs(Math.sin(f)) * 1.8 * amp + (1 - amp) * (Math.sin(wave) * 0.6 + 0.6)
      let sw = 0
      if (dig >= 0) {
        sw =
          dig < 0.42
            ? -Math.sin(((dig / 0.42) * Math.PI) / 2)
            : dig < 0.6
              ? -1 + ((dig - 0.42) / 0.18) * 2
              : 1 - ((dig - 0.6) / 0.4) * 0.8
        lean = 1.5 + sw * 3.5
        bob = 1 + sw * 1.6
      }
      const Y = F - 63 + bob,
        X = O + lean
      const leg = (hip, ph, a, b) => {
        const s = Math.sin(ph) * amp,
          up = Math.max(0, Math.cos(ph)) * 4.5 * amp
        const fx = O + hip + s * 10,
          fy = F - 3 - up,
          kx = O + hip + lean * 0.4 + s * 4 + up * 0.6
        g.l(O + hip + lean * 0.5, F - 18, kx, F - 10 - up * 0.4, 5, a)
        g.l(kx, F - 10 - up * 0.4, fx, fy - 1, 5, a)
        g.r(fx - 3, fy - 1, 7, 4, b)
        g.r(fx + 2, fy, 3, 3, b)
      }
      const spread = dig >= 0 ? 4 : 0
      // 먼 팔
      if (dig < 0) {
        const s = Math.sin(f) * amp
        g.l(X + 22, 32 + Y, X + 23 + s * 6, 41 + Y - Math.abs(s) * 1.5, 5, "#a86f17")
        g.e(X + 23 + s * 6.4, 42 + Y - Math.abs(s) * 1.5, 2, 2, "#c98a60")
      }
      leg(23 + spread, f + Math.PI, "#4d3024", "#33202c")
      leg(17 - spread, f, "#6e4732", "#4a2e36")
      // 외투
      const flow = Math.sin(f * 2) * amp * 1.2
      for (let j = 0; j < 27; j++) {
        const q = j / 26,
          w = 13 + q * 12,
          cx = X + 20 - lean * 0.6 * q - amp * q * 2.2,
          a = cx - w / 2 - q * (flow + amp),
          y = 25 + j + Y
        g.r(a, y, w, 1, "#dea52c")
        g.r(a, y, w * 0.26, 1, "#bd821d")
        g.r(a + w * 0.66, y, w * 0.2, 1, "#f0ba3c")
        if (j > 23) g.r(a, y, w, 1, "#b0761a")
        if (j > 8 && j < 24) g.r(a + w * 0.52, y, 1, 1, "#bd821d")
      }
      // 목도리 꼬리
      let px = X + 13,
        py = 27 + Y
      for (let i = 1; i <= 7; i++) {
        const lift = amp * 1.5,
          nx = px - 1.6 - amp * 0.7,
          ny = py + 1.5 - lift + Math.sin(wave * (amp > 0.1 ? 2 : 1) - i * 0.9) * (0.5 + amp * 0.9)
        g.l(px, py, nx, ny, 4, i < 5 ? "#c93f3a" : "#a92f34")
        px = nx
        py = ny
      }
      wheel(g, Math.round(X + 10 - amp), Math.round(38 + Y), 9, Math.sin(f) * 0.25 * amp + 0.4)
      g.e(X + 20, 27 + Y, 8, 3, "#d9483f")
      g.e(X + 21, 28 + Y, 7, 2, "#a92f34")
      // 두건과 얼굴
      const hy = 15 + Y + Math.sin(f * 2 + 0.6) * 0.5 * amp,
        hx = X + 20 + (dig >= 0 ? sw * 1.5 : 0)
      g.e(hx - 9, hy - 5, 4, 3, "#c98a1f")
      g.e(hx, hy, 12, 12, "#d99d27")
      g.e(hx - 1, hy - 2, 11, 10, "#f3c13d")
      g.e(hx - 4, hy - 7, 5, 3, "#ffdc72")
      g.e(hx + 5, hy + 2, 7, 8, "#a86f17")
      g.e(hx + 6, hy + 2, 6, 7, "#3a2230")
      g.e(hx + 6, hy + 4, 5, 5, "#eab184")
      g.r(hx + 2, hy + 6, 3, 3, "#d0936a")
      if (blink) {
        g.r(hx + 5, hy + 4, 2, 1, "#2a1a22")
        g.r(hx + 9, hy + 4, 2, 1, "#2a1a22")
      } else {
        g.r(hx + 5, hy + 2, 2, 3, "#2a1a22")
        g.r(hx + 9, hy + 2, 2, 3, "#2a1a22")
      }
      g.r(hx + 4, hy + 6, 2, 1, "#e08a72")
      g.r(hx + 10, hy + 6, 1, 1, "#e08a72")
      // 가까운 팔, 삽
      if (dig < 0) {
        const s = -Math.sin(f) * amp
        g.l(X + 19, 32 + Y, X + 20 + s * 6.5, 42 + Y - Math.abs(s) * 1.5, 6, "#eab23a")
        g.e(X + 20 + s * 7, 44 + Y - Math.abs(s) * 1.5, 3, 2, "#eab184")
      } else {
        const an = 1.15 + sw * 0.5,
          hX = X + 29 + sw * 2,
          hY = 36 + Y + sw * 6,
          dx = Math.cos(an),
          dy = Math.sin(an)
        g.l(hX - dx * 12, hY - dy * 12, hX + dx * 13, hY + dy * 13, 3, "#a87440")
        g.l(hX - dx * 12 - 3, hY - dy * 12 + 1, hX - dx * 12 + 3, hY - dy * 12 - 1, 3, "#7d5230")
        g.l(hX + dx * 13, hY + dy * 13, hX + dx * 19, hY + dy * 19, 7, "#aeb8c6")
        g.l(hX + dx * 13 - 1, hY + dy * 13, hX + dx * 18 - 1, hY + dy * 18, 2, "#e8eef5")
        g.l(X + 19, 32 + Y, hX - dx * 5, hY - dy * 5, 6, "#eab23a")
        g.l(X + 22, 32 + Y, hX + dx * 3, hY + dy * 3, 5, "#cf9526")
        g.e(hX - dx * 5, hY - dy * 5, 3, 2, "#eab184")
        g.e(hX + dx * 3, hY + dy * 3, 3, 2, "#eab184")
      }
    },
    0.5 * 0.86,
    32,
    64,
  )
}

/* ---------- 네발 동물: 게임 속 수호수의 색 ---------- */
export const BEASTS = {
  tiger: {
    c: "#3fa65c",
    l: "#6fd07f",
    d: "#2a7c48",
    stripe: "#1f5f38",
    tail: 13,
    belly: "#d9efc0",
    ear: "round",
  },
  boar: {
    c: "#3c62b5",
    l: "#6a92dd",
    d: "#2b488c",
    tail: 3,
    belly: "#5b7ecb",
    snout: "#e0a2a6",
    tusk: 1,
    ear: "point",
    fat: 1.5,
  },
  sheep: {
    c: "#f0e3bf",
    l: "#fffaf0",
    d: "#c9b083",
    leg: "#7d6248",
    f: "#b58f63",
    tail: 0,
    wool: 1,
    ear: "side",
  },
  horse: {
    c: "#e07a35",
    l: "#f7a758",
    d: "#b2562a",
    mane: "#7d2f1c",
    tail: 10,
    belly: "#f0a060",
    ear: "point",
    tall: 3,
  },
  rat: {
    c: "#8f9bb0",
    l: "#c3cddd",
    d: "#66728a",
    tail: 15,
    thin: "#d99a9a",
    belly: "#d7dce6",
    ear: "big",
    snout: "#e59a9a",
  },
}
export function beast(o, { p = 0, amp = 0, t = 0, blink = false }) {
  return make(
    56,
    42,
    (g) => {
      const f = p * TAU,
        w = t * TAU,
        T = o.tall || 0,
        F = 40,
        fat = o.fat || 0
      const bob = Math.abs(Math.sin(f)) * 1.4 * amp + (1 - amp) * (0.5 + 0.5 * Math.sin(w))
      const by = 25 - T + bob,
        leg = o.leg || o.c,
        legD = o.leg ? "#5e4836" : o.d
      const L = (x, ph, col) => {
        const s = Math.sin(ph) * amp,
          up = Math.max(0, Math.cos(ph)) * 3.5 * amp
        g.l(x, by + 3, x + s * 2 + up * 0.4, F - 6 - up * 0.5, 5, col)
        g.l(x + s * 2 + up * 0.4, F - 6 - up * 0.5, x + s * 5.5, F - 2 - up, 4, col)
        g.r(x + s * 5.5 - 2, F - 2 - up, 5, 2, legD)
      }
      L(20, f + Math.PI, legD)
      L(34, f, legD)
      if (o.tail) {
        let x = 14,
          y = by - 3
        const thin = o.thin || o.mane
        for (let i = 1; i <= o.tail; i++) {
          const q = i / o.tail,
            nx = x - 0.75 - (o.mane ? 0 : 0.1),
            ny = y + (o.mane ? 1.1 : o.thin ? 0.6 - q : -1.15) + Math.sin(w - q * 3) * 0.55
          g.l(x, y, nx, ny, o.thin ? 2 : 4, o.stripe && i % 5 === 0 ? o.stripe : thin || o.c)
          x = nx
          y = ny
        }
      }
      if (o.wool) {
        ;[
          [17, 0, 7],
          [24, -4, 8],
          [32, -3, 8],
          [22, 3, 7],
          [31, 3, 7],
        ].forEach(([x, y, r]) => g.e(x, by - 1 + y, r, r - 1, o.d))
        ;[
          [17, -1, 6],
          [24, -5, 7],
          [32, -4, 7],
          [25, 1, 8],
        ].forEach(([x, y, r]) => g.e(x, by - 1 + y, r, r - 1, o.c))
        ;[
          [17, -4],
          [24, -8],
          [31, -7],
          [27, -1],
        ].forEach(([x, y]) => g.e(x, by + y, 4, 2, o.l))
      } else {
        g.e(26, by, 13 + fat, 7 + fat, o.c)
        g.e(25, by - 3, 10 + fat, 3, o.l)
        g.e(26, by + 5 + fat, 9, 2, o.belly)
        if (o.stripe)
          [18, 24, 30].forEach((x) => {
            g.l(x, by - 6, x + 2, by + 1, 2, o.stripe)
          })
      }
      L(17, f, leg)
      L(31, f + Math.PI, leg)
      const hx = 40,
        hy = by - 8 + Math.sin(f * 2 + 1) * 0.8 * amp + (1 - amp) * Math.sin(w) * 0.4,
        hc = o.f || o.c,
        hl = o.f || o.l
      if (T) g.l(35, by - 2, hx - 1, hy + 1, 8, o.c)
      if (o.mane) {
        g.l(33, by - 5, hx - 4, hy - 6, 5, o.mane)
      }
      if (o.ear === "round") {
        g.e(hx - 4, hy - 8, 3, 3, o.d)
        g.e(hx + 4, hy - 8, 3, 3, o.d)
      }
      if (o.ear === "point") {
        g.t(hx - 3, hy - 12, 3, 7, o.d)
        g.t(hx + 4, hy - 12, 3, 7, o.d)
      }
      if (o.ear === "big") {
        g.e(hx - 5, hy - 8, 5, 5, o.d)
        g.e(hx - 5, hy - 8, 3, 3, "#d99a9a")
        g.e(hx + 4, hy - 8, 4, 4, o.d)
      }
      g.e(hx, hy, 9, 8, hc)
      g.e(hx - 1, hy - 4, 6, 3, hl)
      if (o.wool) {
        g.e(hx - 3, hy - 6, 6, 4, o.c)
        g.e(hx - 4, hy - 7, 3, 2, o.l)
        g.l(hx - 8, hy - 1, hx - 11, hy + 1, 4, o.f)
      }
      g.e(hx + 6, hy + 3, 5, 4, o.wool ? "#cda77a" : o.belly)
      g.r(hx + 9, hy + 1, 3, 2, o.snout || "#2a1a22")
      if (o.tusk) g.r(hx + 6, hy + 5, 2, 3, "#fffbe8")
      if (o.stripe) {
        g.r(hx - 2, hy - 8, 1, 4, o.stripe)
        g.r(hx + 1, hy - 8, 1, 4, o.stripe)
      }
      if (blink) {
        g.r(hx + 1, hy, 3, 1, "#1d1526")
      } else {
        g.r(hx + 1, hy - 2, 2, 4, "#1d1526")
        g.r(hx + 1, hy - 2, 1, 1, "#ffffff")
      }
    },
    0.5 * 0.86,
    27,
    40,
  )
}

/* ---------- 따로 움직이는 부품 ---------- */
export const SAILS = make(
  60,
  60,
  (g) => {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.5,
        dx = Math.cos(a),
        dy = Math.sin(a),
        nx = -dy,
        ny = dx
      for (let i = 9; i < 27; i++)
        for (let j = 1; j < 9; j++)
          g.r(
            30 + dx * i + nx * j,
            30 + dy * i + ny * j,
            1.4,
            1.4,
            i % 6 === 0 || j === 8 ? "#cbb894" : "#fff5e0",
          )
      g.l(30, 30, 30 + dx * 28, 30 + dy * 28, 3, "#8f6239")
    }
    g.e(30, 30, 4, 4, "#5b3a2a")
  },
  0.6,
  30,
  30,
)
export const FLAG = [0, 1, 2, 3, 4, 5, 6, 7].map((f) =>
  make(
    30,
    22,
    (g) => {
      for (let i = 0; i < 26; i++) {
        const y = Math.sin(i / 4.2 - (f / 8) * TAU) * (i / 11),
          h = 13 - i * 0.16
        g.r(i, 5 + y, 1, h, Math.cos(i / 4.2 - (f / 8) * TAU) > 0.2 ? "#e2574c" : "#c23a35")
        g.r(i, 5 + y + h - 3, 1, 3, "#a92f34")
      }
    },
    0.5,
    0,
    11,
  ),
)

/* ---------- 만든 것 건물 ---------- */
function brick(g, x, y, w, h, a, b) {
  g.r(x, y, w, h, a)
  for (let j = 0; j < h; j += 4) {
    g.r(x, y + j + 3, w, 1, b)
    for (let i = (j / 4) % 2 ? 2 : 5; i < w; i += 7) g.r(x + i, y + j, 1, 3, b)
  }
}
export const B = {
  tower: () =>
    make(50, 66, (g) => {
      brick(g, 11, 26, 28, 40, "#8b8794", "#66616f")
      g.r(11, 26, 4, 40, "#a8a4b0")
      g.r(34, 26, 5, 40, "#6b6674")
      brick(g, 6, 18, 38, 9, "#a29dab", "#787381")
      for (let i = 0; i < 5; i++) g.r(6 + i * 8, 13, 6, 6, i > 3 ? "#8b8794" : "#b7b3bf")
      g.r(24, 0, 2, 14, "#6b4329")
      const seg = ["#3f9b4b", "#d8433a", "#d9a531", "#f2edde", "#3568b8"]
      g.e(25, 38, 10, 10, "#4d3022")
      for (let b = -8; b <= 8; b++)
        for (let a = -8; a < 8; a++) {
          if ((a + 0.5) ** 2 + b * b > 62) continue
          g.r(
            25 + a,
            38 + b,
            1,
            1,
            seg[Math.floor(((Math.atan2(b, a + 0.5) + Math.PI) / 6.2832) * 4.999)],
          )
        }
      g.e(25, 38, 2, 2, "#f3c13d")
      g.r(20, 54, 10, 12, "#4d3022")
      g.r(21, 55, 8, 11, "#75482d")
      g.r(27, 60, 1, 2, "#f3c13d")
      g.r(0, 60, 8, 6, "#6b8d3a")
      g.r(42, 61, 8, 5, "#567a30")
    }),
  dome: () =>
    make(58, 56, (g) => {
      g.e(28, 30, 21, 21, "#3b7f8c")
      g.e(26, 28, 18, 18, "#4a98a3")
      g.e(22, 23, 11, 10, "#69b8bb")
      g.e(19, 19, 5, 4, "#a9e2d9")
      for (let j = 0; j < 22; j++) g.r(31 + Math.floor(j / 7), 9 + j, 8, 1, "#1d2b4a")
      g.l(34, 24, 47, 9, 7, "#aab3c4")
      g.l(33, 23, 46, 8, 3, "#e8edf4")
      g.l(45, 12, 49, 7, 9, "#d9a531")
      g.r(34, 13, 1, 1, "#fff5d6")
      g.c(0, 33, 58, 25)
      brick(g, 9, 36, 38, 20, "#c9b48e", "#a98f68")
      g.r(9, 36, 4, 20, "#e2d1ad")
      g.r(42, 36, 5, 20, "#a98f68")
      g.r(5, 32, 46, 5, "#8a5f3b")
      g.r(5, 32, 46, 2, "#b8865a")
      g.e(28, 47, 6, 6, "#4d3022")
      g.r(22, 47, 12, 9, "#4d3022")
      g.e(28, 47, 5, 5, "#75482d")
      g.r(23, 47, 10, 9, "#75482d")
      g.r(31, 50, 1, 2, "#f3c13d")
      for (const a of [13, 37]) {
        g.r(a, 41, 7, 8, "#6b4329")
        g.r(a + 1, 42, 5, 6, "#ffd66b")
        g.r(a + 3, 42, 1, 6, "#6b4329")
      }
    }),
  cabin: () =>
    make(44, 40, (g) => {
      g.r(30, 2, 5, 12, "#8b8794")
      g.r(29, 1, 7, 2, "#66616f")
      for (let j = 0; j < 16; j++) {
        g.r(20 - j - 5, 5 + j, j * 2 + 12, 1, j % 4 === 3 ? "#8a2f2c" : "#c04a3c")
        g.r(20 - j - 5, 5 + j, 2, 1, "#e27355")
      }
      g.r(5, 21, 33, 19, "#b98652")
      for (let j = 24; j < 40; j += 4) g.r(5, j, 33, 1, "#8f6239")
      g.r(5, 21, 33, 2, "#6b4329")
      g.r(10, 26, 8, 8, "#5b3a2a")
      g.r(11, 27, 6, 6, "#ffd66b")
      g.r(14, 27, 1, 6, "#5b3a2a")
      g.r(11, 30, 6, 1, "#5b3a2a")
      g.r(24, 26, 9, 14, "#5b3a2a")
      g.r(25, 27, 7, 13, "#3f7d6e")
      g.r(30, 33, 1, 2, "#f3c13d")
    }),
}

/* ---------- 지형마다 다른 노트 자리 ---------- */
const TREE = (a, b, c, d) => (n) =>
  make(30, 38, (g) => {
    g.r(13, 24, 5, 14, "#6b4329")
    g.r(13, 24, 2, 14, "#8f6239")
    g.r(11, 36, 9, 2, "#6b4329")
    const s = n % 3
    g.e(9, 18, 8, 7, c)
    g.e(21, 18, 8, 7, d)
    g.e(15, 12 - s, 11, 10, b)
    g.e(12, 9 - s, 6, 5, a)
    g.e(7, 16, 4, 3, b)
    g.r(17, 14, 3, 2, c)
    g.r(21, 19, 3, 2, c)
    g.r(13, 20, 4, 2, d)
    if (n % 2)
      [
        [8, 14],
        [20, 12],
        [14, 18],
        [22, 20],
      ].forEach(([p, q]) => g.r(p, q, 2, 2, "#e2574c"))
  })
export const PROPS = {
  // 인문: 가시숲
  wood: [
    TREE("#9ed45f", "#5fae46", "#3c8a43", "#28693d"),
    () =>
      make(20, 20, (g) => {
        g.e(10, 7, 10, 6, "#c9423b")
        g.c(0, 8, 20, 6)
        g.r(7, 9, 6, 11, "#efe3c4")
        g.r(7, 9, 2, 11, "#fffbe8")
        g.r(1, 8, 18, 2, "#8f2a33")
        g.r(4, 4, 3, 2, "#fff5d6")
        g.r(11, 2, 3, 2, "#fff5d6")
        g.r(14, 6, 3, 2, "#fff5d6")
      }),
    TREE("#b9d36a", "#7fae45", "#567f38", "#3c6433"),
  ],
  // 경영: 너른 들
  field: [
    () =>
      make(34, 48, (g) => {
        for (let j = 0; j < 30; j++) {
          const w = 9 + Math.floor(j / 4)
          g.r(17 - Math.floor(w / 2), 18 + j, w, 1, "#e8dcc0")
          g.r(17 - Math.floor(w / 2), 18 + j, 3, 1, "#fffbe8")
          g.r(17 + Math.ceil(w / 2) - 3, 18 + j, 3, 1, "#c0ad87")
        }
        g.t(17, 10, 7, 9, "#b0563a")
        g.r(15, 39, 5, 9, "#5b3a2a")
        g.r(15, 26, 4, 4, "#5b3a2a")
      }),
    () =>
      make(26, 18, (g) => {
        for (let i = 0; i < 9; i++) {
          const h = 11 + ((i * 7) % 5)
          g.r(1 + i * 3, 18 - h, 1, h, "#b98a2e")
          g.r(i * 3, 17 - h, 3, 5, "#f0c750")
          g.r(i * 3, 17 - h, 1, 5, "#fff0a0")
        }
      }),
    () =>
      make(22, 24, (g) => {
        g.e(11, 14, 11, 10, "#d9a531")
        g.r(0, 20, 22, 6, "#d9a531")
        g.e(8, 11, 6, 6, "#f0c750")
        g.r(2, 17, 18, 1, "#a87a24")
        g.r(1, 21, 20, 1, "#a87a24")
        g.r(10, 1, 2, 5, "#8f6239")
      }),
  ],
  // IT: 수정과 모루의 산맥
  peak: [
    () =>
      make(26, 32, (g) => {
        ;[
          [7, 12, 5, 20, "#4fb6c9", "#2f7f9e"],
          [19, 16, 4, 16, "#4fb6c9", "#2f7f9e"],
          [13, 0, 6, 32, "#7fe3e0", "#3f9db8"],
        ].forEach(([x, y, w, h, a, b]) => {
          g.t(x, y, w, 7, a, -1)
          g.t(x, y, w, 7, b, 1)
          g.r(x - w, y + 7, w, h - 7, a)
          g.r(x, y + 7, w, h - 7, b)
          g.r(x - w + 1, y + 8, 1, h - 12, "#d8fff4")
        })
      }),
    () =>
      make(28, 44, (g) => {
        g.r(5, 40, 18, 4, "#66616f")
        for (let j = 0; j < 30; j++) {
          const w = 3 + Math.floor(j / 5)
          g.r(14 - w, 11 + j, 2, 1, "#c3cddd")
          g.r(12 + w, 11 + j, 2, 1, "#8f9bb0")
          if (j % 7 === 3) g.r(14 - w, 11 + j, w * 2, 1, "#a7b2c6")
        }
        g.e(14, 8, 9, 5, "#d7dce6")
        g.e(14, 7, 6, 3, "#8f9bb0")
        g.r(13, 0, 2, 8, "#d7dce6")
        g.r(12, 0, 4, 3, "#e2574c")
      }),
    () =>
      make(38, 34, (g) => {
        g.t(14, 6, 14, 28, "#9c98a6", -1)
        g.t(14, 6, 14, 28, "#6b6674", 1)
        g.t(27, 14, 11, 20, "#8b8794", -1)
        g.t(27, 14, 11, 20, "#5a5562", 1)
        g.t(14, 6, 4, 8, "#fbfdff", -1)
        g.t(14, 6, 4, 8, "#c3cddd", 1)
        g.t(27, 14, 3, 6, "#fbfdff")
      }),
    () =>
      make(26, 20, (g) => {
        g.r(2, 2, 20, 6, "#8f9bb0")
        g.r(0, 3, 6, 3, "#c3cddd")
        g.r(2, 2, 20, 2, "#d7dce6")
        g.r(8, 8, 9, 5, "#5e6880")
        g.r(5, 13, 15, 7, "#75482d")
        g.r(5, 13, 15, 2, "#a87440")
      }),
  ],
  // 경제: 고요한 바다
  sea: [
    () =>
      make(26, 50, (g) => {
        g.e(13, 47, 13, 5, "#8b8794")
        g.c(0, 50, 26, 4)
        for (let j = 0; j < 32; j++) {
          const w = 10 + Math.floor(j / 6)
          const c = Math.floor(j / 7) % 2 ? "#d9483f" : "#fff5e6"
          g.r(13 - Math.floor(w / 2), 14 + j, w, 1, c)
          g.r(
            13 + Math.ceil(w / 2) - 3,
            14 + j,
            3,
            1,
            Math.floor(j / 7) % 2 ? "#a92f34" : "#d3c4b0",
          )
        }
        g.r(6, 12, 14, 2, "#3a2f45")
        g.r(9, 5, 8, 7, "#ffe07a")
        g.r(12, 5, 2, 7, "#fffbe0")
        g.t(13, 0, 7, 5, "#a92f34")
      }),
    () =>
      make(34, 34, (g) => {
        for (let i = 0; i < 26; i++)
          g.r(16 + Math.round(Math.sin(i / 11) * 4), 8 + i, 4, 1, i % 4 ? "#a87440" : "#7d5230")
        ;[
          [-1, 0],
          [1, 0],
          [-1, 5],
          [1, 5],
        ].forEach(([s, dy]) => {
          for (let i = 0; i < 14; i++)
            g.r(
              17 + s * i,
              6 + dy + Math.round((i * i) / 22) - (dy ? 0 : 3),
              3,
              3,
              dy ? "#2f8a55" : "#5cc26a",
            )
        })
        g.r(15, 11, 3, 3, "#6b4329")
        g.r(20, 12, 3, 3, "#6b4329")
      }),
    () =>
      make(34, 32, (g) => {
        g.r(3, 23, 28, 3, "#a87440")
        g.r(5, 26, 24, 3, "#7d5230")
        g.r(8, 29, 18, 2, "#5b3a2a")
        g.r(16, 1, 2, 22, "#6b4329")
        for (let j = 0; j < 18; j++) {
          g.r(18, 3 + j, 3 + Math.round(j * 0.55), 1, "#fff5e6")
          g.r(15 - Math.round(j * 0.45), 4 + j, 1 + Math.round(j * 0.45), 1, "#f0c750")
        }
      }),
    () =>
      make(26, 20, (g) => {
        g.r(1, 8, 24, 12, "#8f5a30")
        g.r(1, 8, 24, 2, "#c08548")
        g.e(13, 8, 12, 7, "#a86c3a")
        g.r(1, 9, 24, 2, "#4d3022")
        g.r(3, 6, 20, 3, "#f3c13d")
        g.r(6, 4, 5, 3, "#fff0a0")
        g.r(14, 5, 5, 2, "#fff0a0")
        g.r(11, 9, 4, 5, "#d7dce6")
      }),
  ],
  // 디자인: 잿불땅
  ember: [
    () =>
      make(48, 38, (g) => {
        for (let j = 0; j < 30; j++) {
          const w = 7 + Math.round(j * 0.56)
          g.r(24 - w, 8 + j, w, 1, "#7d3a3c")
          g.r(24, 8 + j, w, 1, "#4e2433")
        }
        g.r(17, 7, 14, 3, "#ffb13d")
        g.r(20, 7, 8, 2, "#fff0a0")
        ;[
          [21, 10, 3, 9],
          [23, 18, 3, 8],
          [28, 10, 2, 12],
          [18, 11, 2, 5],
          [25, 25, 3, 8],
        ].forEach(([a, b, c, d]) => g.r(a, b, c, d, "#ff7a2e"))
      }),
    () =>
      make(20, 34, (g) => {
        g.r(8, 14, 5, 20, "#a87440")
        g.r(8, 14, 2, 20, "#d39a5c")
        g.r(6, 11, 9, 5, "#c3cddd")
        g.r(6, 11, 9, 1, "#fbfdff")
        g.t(10, 0, 6, 8, "#ff7a2e")
        g.r(4, 7, 13, 4, "#e2574c")
        g.r(6, 5, 3, 5, "#ffb13d")
      }),
    () =>
      make(28, 34, (g) => {
        g.r(4, 2, 2, 32, "#8f6239")
        g.r(22, 2, 2, 32, "#8f6239")
        g.r(13, 0, 2, 6, "#8f6239")
        g.r(1, 4, 26, 20, "#a87440")
        g.r(3, 6, 22, 16, "#fff5e6")
        g.r(3, 14, 22, 8, "#3f9db8")
        g.e(18, 11, 3, 3, "#ff7a2e")
        g.t(9, 9, 6, 9, "#5cae5a")
      }),
    () =>
      make(24, 26, (g) => {
        g.r(10, 10, 5, 16, "#4e2433")
        g.r(4, 6, 3, 9, "#4e2433")
        g.r(4, 12, 8, 3, "#4e2433")
        g.r(18, 2, 3, 12, "#6b3440")
        g.r(13, 11, 7, 3, "#6b3440")
        g.r(10, 10, 2, 16, "#7d3a3c")
        ;[
          [4, 4],
          [18, 0],
          [11, 8],
        ].forEach(([a, b]) => {
          g.r(a, b, 3, 3, "#ff7a2e")
          g.r(a + 1, b, 1, 2, "#fff0a0")
        })
      }),
  ],
}
export const SIGN = () =>
  make(26, 28, (g) => {
    g.r(11, 10, 4, 18, "#6b4329")
    g.r(11, 10, 1, 18, "#8f6239")
    g.r(1, 1, 23, 13, "#8f5a30")
    g.r(2, 2, 21, 11, "#c08548")
    g.r(2, 2, 21, 1, "#e0ad6c")
    g.r(5, 5, 15, 1, "#5b3a2a")
    g.r(5, 8, 11, 1, "#5b3a2a")
  })

export const TUFT = {
  wood: [0, 1, 2].map((n) =>
    make(9, 7, (g) => {
      for (let i = 0; i < 5; i++)
        g.l(
          1 + i * 1.7,
          7,
          0.4 + i * 1.9 + (i - 2) * 0.5,
          1 + ((i * 3 + n * 2) % 4),
          1,
          i % 2 ? "#9ed45f" : "#4a9a45",
        )
    }),
  ),
  field: [0, 1, 2].map((n) =>
    make(9, 9, (g) => {
      g.l(4, 9, 4, 4, 1, "#6f9638")
      g.r(5, 6, 2, 1, "#8fb045")
      const c = ["#fff5e6", "#ffb7a8", "#ffe9a0"][n]
      g.r(3, 1, 3, 1, c)
      g.r(2, 2, 5, 2, c)
      g.r(3, 4, 3, 1, c)
      g.r(4, 2, 1, 2, "#e0a52e")
    }),
  ),
  peak: [0, 1].map((n) =>
    make(11, 7, (g) => {
      g.e(5, 5, 4 + n, 3, "#8b8794")
      g.e(4, 4, 3, 2, "#aeb0bd")
    }),
  ),
  sea: [0, 1].map((n) =>
    make(9, 6, (g) => {
      if (n) {
        g.e(4, 4, 3, 2, "#ffc9b0")
        g.r(2, 2, 1, 3, "#fff0e2")
        g.r(4, 2, 1, 3, "#fff0e2")
      } else {
        g.r(3, 1, 2, 5, "#ff9a7a")
        g.r(1, 3, 6, 1, "#ff9a7a")
      }
    }),
  ),
  ember: [0, 1].map((n) =>
    make(8, 7, (g) => {
      g.l(3, 7, 2 + n, 2, 2, "#5a2a36")
      g.l(4, 5, 6, 3, 1, "#5a2a36")
      g.r(1 + n, 1, 2, 2, "#ffb13d")
    }),
  ),
}

export function cloud(seed, light, mid, dark) {
  const r = (n) => {
    const s = Math.sin(seed * 91.7 + n * 47.3) * 9301.7
    return s - Math.floor(s)
  }
  const W = 110,
    H = 44,
    c = document.createElement("canvas")
  c.width = W
  c.height = H
  const g = brush(c.getContext("2d")),
    puffs = []
  const n = 5 + Math.floor(r(1) * 3),
    len = 52 + r(2) * 40
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1)
    puffs.push([
      W / 2 + (q - 0.5) * len,
      33 - Math.sin(q * Math.PI) * (6 + r(i + 5) * 9),
      6 + Math.sin(q * Math.PI) * (6 + r(i + 9) * 4),
    ])
  }
  for (const [dx, dy, k, col] of [
    [0, 2, 1, dark],
    [0, 0, 1, mid],
    [-1, -2, 0.82, light],
  ])
    for (const [x, y, q] of puffs) g.e(x + dx, y + dy, q * k * 1.25, q * k, col)
  g.c(0, 37, W, 7)
  g.r(W / 2 - len / 2 - 2, 36, len + 4, 1, dark)
  return c
}
