// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 행성의 땅, 하늘, 그리기. 홈(planet.js)과 노트 머리(strip.js)가 함께 쓴다.
import { INK, print, KID, BEASTS, B, PROPS, SIGN, TUFT, SAILS, FLAG, FLAME, cloud } from "./sprites"

export const R0 = 230 // 행성 반지름
export const CIRC = Math.PI * 2 * R0
const T = Math.round(CIRC / 2)
export const CELL = CIRC / T // 도트 한 칸. 땅도 캐릭터도 모두 이 크기다
export const LANDS = [
  {
    key: "it",
    name: "IT·테크",
    land: "수정이 자라는 산맥",
    kind: "peak",
    w: 0.3075,
    gem: "#8ff0ec",
    top: ["#ffffff", "#c3c9d6", "#9aa1b8"],
    soil: "#767a99",
    hill: 10,
    pet: "rat",
  },
  {
    key: "eco",
    name: "경제·금융",
    land: "고요한 바닷가",
    kind: "sea",
    w: 0.2628,
    gem: "#ffe07a",
    top: ["#fff0bf", "#ffd98a", "#eebb66"],
    soil: "#d29a58",
    hill: 3,
    pet: "boar",
  },
  {
    key: "pm",
    name: "경영·PM",
    land: "너른 들",
    kind: "field",
    w: 0.1787,
    gem: "#ffc27a",
    top: ["#c8e455", "#9ccb3f", "#77a835"],
    soil: "#b0703f",
    hill: 5,
    pet: "sheep",
  },
  {
    key: "ux",
    name: "UX·디자인",
    land: "잿불땅",
    kind: "ember",
    w: 0.1388,
    gem: "#ff9a6b",
    top: ["#ffab3d", "#f26a35", "#c0432f"],
    soil: "#7d3140",
    hill: 8,
    pet: "horse",
  },
  {
    key: "hum",
    name: "인문·철학",
    land: "가시숲",
    kind: "wood",
    w: 0.1122,
    gem: "#c9f08a",
    top: ["#86db52", "#3fb550", "#2a8f49"],
    soil: "#8f5a36",
    hill: 6,
    pet: "tiger",
  },
]
const ORDER = [4, 2, 0, 1, 3] // 출발점(가시숲)에서 오른쪽으로 도는 순서
{
  let at = (-LANDS[4].w * CIRC) / 2
  for (const i of ORDER) {
    LANDS[i].a = at
    LANDS[i].len = LANDS[i].w * CIRC
    at += LANDS[i].len
  }
}

export const mod = (a, n) => ((a % n) + n) % n
export const near = (a, b) => mod(a - b + CIRC / 2, CIRC) - CIRC / 2
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}
export const strHash = (s) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 100003) / 100003
}
export const landAt = (u) => LANDS.findIndex((L) => mod(u - L.a, CIRC) < L.len)
export const noteU = (slug, i) => LANDS[i].a + 5 + strHash(slug) * (LANDS[i].len - 10)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const pack = (r, g, b) =>
  ((255 << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)) >>> 0
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export { BAYER, pack }
export const still = matchMedia("(prefers-reduced-motion: reduce)")

export const SKIES = {
  dawn: {
    label: "새벽",
    c: ["#3b3a78", "#7a5596", "#d5788f", "#f7b08a", "#ffe0a8"],
    cloud: ["#ffe6d2", "#f7bfae", "#d98f9b"],
    stars: 0.2,
    light: [1, 0.94, 0.94],
  },
  day: {
    label: "낮",
    c: ["#2a7fb8", "#3f9fcb", "#66bfd6", "#98dbdc", "#d6f3de"],
    cloud: ["#ffffff", "#e6f5f7", "#b5dbe6"],
    stars: 0,
    light: [1, 1, 1],
  },
  dusk: {
    label: "해질녘",
    c: ["#2c2a5e", "#5e3a78", "#b34d6d", "#ee7f52", "#ffc765"],
    cloud: ["#ffc08a", "#ee8e72", "#a9557a"],
    stars: 0.35,
    light: [1, 0.92, 0.88],
  },
  night: {
    label: "밤",
    c: ["#141232", "#1d1d4a", "#2a2f68", "#3c4886", "#5a6ba3"],
    cloud: ["#6c7cb4", "#50609c", "#374480"],
    stars: 1,
    light: [0.82, 0.86, 1],
  },
}
export const hourSky = () => {
  const h = new Date().getHours()
  return h < 5 || h >= 20 ? "night" : h < 8 ? "dawn" : h < 17 ? "day" : "dusk"
}

/* ---------- 땅 모양과 땅속 ---------- */
let G
function shape() {
  if (G) return
  G = new Float32Array(T)
  for (let t = 0; t < T; t++) {
    const q = (t / T) * Math.PI * 2,
      n = Math.sin(q * 17) * 0.6 + Math.sin(q * 29 + 2) * 0.4
    let h = 0
    for (let k = -8; k <= 8; k++) h += LANDS[landAt((t + k) * CELL)].hill
    G[t] = Math.round(((h / 17) * (0.5 + 0.5 * n)) / CELL) * CELL
  }
  // 한 칸짜리 돌기와 구멍은 메운다
  for (let t = 0; t < T; t++) if (G[mod(t - 1, T)] === G[(t + 1) % T]) G[t] = G[(t + 1) % T]
}
export const ground = (u) => R0 + G[Math.floor(mod(u / CELL, T))]
// 이음매 없이 도는 부드러운 잡음
function noise(x, y, period) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy)
  const a = xi % period,
    b = (xi + 1) % period,
    p = yi * 311,
    q = p + 311
  const h0 = hash(a + p),
    h1 = hash(b + p),
    h2 = hash(a + q),
    h3 = hash(b + q)
  return (h0 + (h1 - h0) * u) * (1 - v) + (h2 + (h3 - h2) * u) * v
}
// 색 번호: 0 빈칸, 1 테두리, 그다음 땅마다 13가지, 그다음 속흙
function tint(light, rim = INK) {
  const out = []
  const add = (h, m = 1) => out.push(pack(...hex(h).map((v, i) => Math.round(v * m * light[i]))))
  for (const L of LANDS) {
    L.top.forEach((c) => add(c))
    for (const k of [1, 0.85, 0.7, 0.56]) {
      add(L.soil, k)
      add(L.soil, k * 0.9)
    }
    add(L.soil, 1.28)
    add(L.soil, 1.05)
  }
  for (const c of ["#43304a", "#392840", "#2e2036", "#241a2e"]) add(c)
  // 마커로 칠한 듯 칸마다 아주 조금 다른 색
  const lut = new Uint32Array(256)
  lut[1] = pack(...hex(rim))
  out.forEach((v, i) => {
    lut[2 + i * 2] = v
    lut[3 + i * 2] = pack(...[0, 8, 16].map((b) => Math.round(((v >> b) & 255) * 0.965)))
  })
  return lut
}
// 가로 t번째 칸, 땅 기준 높이 h의 색 번호
function cell(u, h) {
  const t = Math.floor(mod(u / CELL, T)),
    g = G[t]
  if (h > g) {
    const side = Math.max(G[mod(t - 1, T)], G[(t + 1) % T])
    return h < g + CELL || h < side ? 1 : 0
  }
  const d = g - h,
    j = Math.floor(d / CELL),
    a = noise((t / T) * 90, j / 5, 90),
    b = noise((t / T) * 240, j / 2 + 90, 240)
  const land = landAt(u + (a - 0.5) * Math.min(24, d * 0.6)),
    bit = hash(t * 3.7 + j * 91.3) > 0.5 ? 1 : 0
  let k
  if (j < 1) k = 0
  else if (j < 2 + Math.round(a * 1.6)) k = 1
  else if (j < 4 + Math.round(a * 3)) k = 2
  else {
    const e = d + (a - 0.5) * 16,
      band = e < 28 ? 0 : e < 52 ? 1 : e < 78 ? 2 : e < 104 ? 3 : 4
    if (band === 4) return 2 + (5 * 13 + Math.min(3, Math.floor((e - 104) / 13))) * 2 + bit
    k = b > 0.83 && band < 3 ? 11 + (band > 0 ? 1 : 0) : 3 + band * 2 + (b < 0.3 ? 1 : 0)
  }
  return 2 + (land * 13 + k) * 2 + bit
}

/* ---------- 땅 위의 것들 ---------- */
export function furnish() {
  shape()
  const out = [
    { u: -34, img: B.cabin(), id: "about", big: 1, smoke: [10, 38] },
    { u: 84, img: B.tower(), id: "game", big: 1, flag: [0.5, 26] },
    { u: -112, img: B.dome(), id: "site", big: 1 },
  ]
  const bank = {},
    sign = SIGN(),
    tuft = {}
  LANDS.forEach((L, i) => {
    const slots = Math.max(3, Math.floor(L.len / 38))
    bank[L.kind] = PROPS[L.kind].map((f) => f())
    tuft[L.kind] = TUFT[L.kind]
    let q = 0,
      signed = false
    for (let s = 0; s < slots; s++) {
      const u = L.a + ((s + 0.5) * L.len) / slots + (hash(i * 9 + s) - 0.5) * 8
      if (out.some((o) => o.big && Math.abs(near(o.u, u)) < 42)) continue
      if (!signed) {
        signed = true
        out.push({ u, img: sign, id: "map", land: i })
        continue
      }
      const k = q % bank[L.kind].length,
        o = { u, img: bank[L.kind][k], id: "note", land: i, rank: q }
      if (L.kind === "wood" && k !== 1) o.sway = 0.045
      if (L.kind === "field") {
        if (k === 0) o.sails = [0, 17]
        if (k === 1) o.sway = 0.09
      }
      if (L.kind === "sea") {
        if (k === 0) o.lamp = [0, 42]
        if (k === 1) o.sway = 0.06
        if (k === 2) o.rock = 0.05
      }
      if (L.kind === "ember") {
        if (k === 0) o.lava = [0, 32]
        if (k === 1) o.fire = [0, 28]
      }
      out.push(o)
      q++
    }
    for (let s = 0; s < L.len / 27; s++) {
      const set = tuft[L.kind]
      out.push({
        u: L.a + hash(i * 31 + s + 0.3) * L.len,
        img: set[Math.floor(hash(i * 17 + s) * set.length)],
        id: "tuft",
        sway: L.kind === "wood" || L.kind === "field" ? 0.14 : 0,
      })
    }
  })
  return out
}

/* ---------- 화면 ---------- */
export class World {
  constructor(canvas, host, opt) {
    shape()
    Object.assign(this, {
      cv: canvas,
      cx: canvas.getContext("2d", { alpha: !!opt.noSun }),
      host,
      opt,
      cam: 0,
      time: 0,
      bits: [],
      prints: new Map(),
      sky: hourSky(),
    })
    this.things = furnish()
    this.size()
    this.setSky(this.sky, true)
  }
  size() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight,
      dpr = window.devicePixelRatio || 1
    const S = this.opt.scale(w, h)
    // 화면이 아주 크면 점을 묶어 그린다. 도트 한 칸이 커서 차이가 보이지 않는다
    const over = Math.max(1, Math.ceil(Math.sqrt((w * h * dpr * dpr) / 4e6)))
    const P = (over + (this.coarse || 0)) / dpr
    this.S = S
    this.P = P
    this.K = S / P // 행성의 1이 캔버스에서 몇 점인지
    this.C = this.K * CELL // 도트 한 칸이 몇 점인지
    const W = (this.W = Math.ceil(w / P)),
      H = (this.H = Math.ceil(h / P))
    this.cv.width = W
    this.cv.height = H
    this.cv.style.width = W * P + "px"
    this.cv.style.height = H * P + "px"
    this.topY = Math.round(H * this.opt.top(w, h))
    this.X = Math.round(W / 2)
    this.Y = this.topY + R0 * this.K
    this.prints.clear()
    this.survey()
    if (this.skyImg) this.setSky(this.sky, true)
  }
  // 칸마다 색 번호를 한 번만 정해 두고, 하늘이 바뀌면 색만 갈아 끼운다
  survey() {
    const { opt, K } = this,
      c = (this.land = document.createElement("canvas"))
    if (opt.flat) {
      const up = Math.ceil(12 / CELL) + 1,
        rows = up + Math.ceil(opt.depth / CELL)
      c.width = T
      c.height = rows
      this.up = up
      this.ids = new Uint8Array(T * rows)
      for (let j = 0; j < rows; j++)
        for (let t = 0; t < T; t++)
          this.ids[j * T + t] = cell((t + 0.5) * CELL, (up - j - 0.5) * CELL)
      return
    }
    const R = R0 + 14,
      n = (c.width = c.height = Math.ceil(R * K * 2)),
      ids = (this.ids = new Uint8Array(n * n)),
      rings = []
    // 깊은 고리일수록 칸 수를 줄여 어디서나 네모에 가깝게 둔다
    for (let j = -8; j * CELL < R0; j++) {
      const h = -(j + 0.5) * CELL,
        m = j < 2 ? T : Math.max(6, Math.round((Math.PI * 2 * (R0 + h)) / CELL)),
        ring = new Uint8Array(m)
      if (h > -R0 * 0.9) for (let i = 0; i < m; i++) ring[i] = cell(((i + 0.5) / m) * CIRC, h)
      else ring.fill(2 + 68 * 2)
      rings.push(ring)
    }
    const mid = n / 2
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const dx = x + 0.5 - mid,
          dy = y + 0.5 - mid,
          r = Math.sqrt(dx * dx + dy * dy) / K
        if (r > R) continue
        const ring = rings[Math.floor((R0 - r) / CELL) + 8]
        if (!ring) continue
        let q = Math.atan2(dx, -dy) / (Math.PI * 2)
        if (q < 0) q += 1
        ids[y * n + x] = ring[Math.min(ring.length - 1, Math.floor(q * ring.length))]
      }
  }
  setSky(name, now) {
    this.sky = name
    this.prints.clear()
    const lut = tint(SKIES[name].light, this.opt.rim),
      c = this.land,
      x = c.getContext("2d"),
      im = x.createImageData(c.width, c.height),
      b = new Uint32Array(im.data.buffer)
    for (let i = 0; i < b.length; i++) b[i] = lut[this.ids[i]]
    x.putImageData(im, 0, 0)
    if (this.skyImg && !now) {
      this.old = this.skyImg
      this.fade = 1
    }
    this.paintSky()
  }
  paintSky() {
    const { W, H, topY, C } = this,
      Q = SKIES[this.sky],
      w = Math.ceil(W / C),
      h = Math.ceil(H / C),
      small = document.createElement("canvas")
    small.width = w
    small.height = h
    const x = small.getContext("2d"),
      end = topY / C + 8,
      N = 9
    // 넓은 단색 띠를 쌓고, 띠가 만나는 줄만 한 칸씩 엇갈린다
    const tone = Array.from({ length: N }, (_, i) => {
      const f = (i / (N - 1)) * (Q.c.length - 1),
        k = Math.min(Q.c.length - 2, Math.floor(f)),
        a = hex(Q.c[k]),
        b = hex(Q.c[k + 1])
      return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * (f - k))).join()})`
    })
    for (let j = 0; j < h; j++) {
      const f = Math.min(N - 0.01, (j / end) * N),
        k = Math.floor(f)
      x.fillStyle = tone[k]
      x.fillRect(0, j, w, 1)
      if (k < N - 1 && Math.floor(((j + 1) / end) * N) > k) {
        x.fillStyle = tone[k + 1]
        for (let i = j % 2; i < w; i += 2) x.fillRect(i, j, 1, 1)
      }
    }
    const spots = [],
      disc = (a, b, r, col) => {
        x.fillStyle = col
        for (let j = -r; j < r; j++) {
          const k = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2))
          x.fillRect(a - k, b + j, k * 2, 1)
        }
      },
      orb = (a, b, r, edge, body, spot) => {
        spots.push([a, b, r + 3])
        x.globalAlpha = 0.18
        disc(a, b, r + 2, body)
        x.globalAlpha = 1
        disc(a, b, r, edge)
        disc(a, b, r - 1, body)
        if (r > 3) {
          x.fillStyle = spot
          x.fillRect(a - Math.ceil(r / 2), b - 1, 2, 1)
          x.fillRect(a + 1, b + 1, 1, 1)
        }
      }
    const phone = this.host.clientWidth < 700,
      low = (this.opt.lowSun?.(phone) || 0) / CELL,
      y0 = Math.round(20 + low)
    if (!this.opt.noSun) {
      if (this.sky === "day" || this.sky === "dawn")
        orb(
          Math.round(w * 0.76),
          this.sky === "day" ? y0 : Math.round(topY / C - 29),
          this.opt.flat ? 6 : 8,
          "#ffb92e",
          "#ffe15a",
          "#fff3a8",
        )
      else {
        const n = phone ? 5 : 9,
          sp = Math.min(phone ? 60 : 108, w * 0.46)
        for (let i = 0; i < n; i++) {
          const q = i / (n - 1),
            r = Math.round(2 + (1 - Math.abs(q - 0.5) * 2) * 3)
          orb(
            Math.round(w * 0.72 + (q - 0.5) * sp),
            Math.round(y0 + (q - 0.5) ** 2 * 44),
            r,
            "#e8c36a",
            "#fff0b0",
            "#ecd58e",
          )
        }
      }
    }
    const big = document.createElement("canvas")
    big.width = W
    big.height = H
    const y = big.getContext("2d")
    y.imageSmoothingEnabled = false
    y.drawImage(small, 0, 0, w * C, h * C)
    this.skyImg = big
    this.stars = Array.from({ length: Math.round((w * topY) / C / 90) }, (_, i) => [
      Math.floor(hash(i) * w),
      Math.floor((hash(i + 0.3) ** 1.3 * topY) / C),
      hash(i + 0.7) * 6.3,
      hash(i + 0.55) > 0.93,
    ]).filter(
      ([a, b], i) =>
        hash(i + 0.9) < Q.stars && !spots.some(([p, q, r]) => Math.hypot(a - p, b - q) < r),
    )
    const [y1, y2] = this.opt.clouds
    this.clouds = Array.from({ length: Math.max(3, Math.round(w / 34)) }, (_, i) => {
      const far = i % 2
      return {
        x: hash(i + 40) * (W + 40 * C),
        y: (y1 + hash(i + 50) * (y2 - y1)) * topY,
        v: (far ? 0.8 : 1.6) * C,
        k: far ? 0.05 : 0.14,
        far,
        im: cloud(i + 3, ...Q.cloud),
      }
    }).sort((a, b) => b.far - a.far)
  }
  /* 그리기 도구: frame으로 자리를 잡고, 그 안에서는 칸 단위로 붙인다 */
  at(u, h) {
    const d = near(u, this.cam),
      { K } = this
    if (this.opt.flat) return [this.X + d * K, this.topY - h * K, 0]
    const a = d / R0,
      r = (R0 + h) * K
    return [this.X + Math.sin(a) * r, this.Y - Math.cos(a) * r, a]
  }
  frame(u, h, { flip = 1, tilt = 0, skew = 0, sx = 1, sy = 1 } = {}) {
    const d = Math.abs(near(u, this.cam))
    if (d * this.K > this.W * 0.75 + 80 || (!this.opt.flat && d > R0 * 1.9)) return false
    const [x, y, a] = this.at(u, h),
      { cx, C } = this
    cx.setTransform(1, 0, 0, 1, x, y)
    cx.rotate(a + tilt)
    cx.transform(C * flip * sx, 0, -skew * C, C * sy, 0, 0)
    return true
  }
  home() {
    this.cx.setTransform(1, 0, 0, 1, 0, 0)
    this.cx.globalAlpha = 1
  }
  ink(img) {
    let p = this.prints.get(img.id)
    if (!p)
      this.prints.set(
        img.id,
        (p = print(img, Math.max(1, Math.ceil(this.C)), SKIES[this.sky].light, this.opt.rim)),
      )
    return p
  }
  // (x, y)는 그림의 왼쪽 위. y는 땅에서 위로 갈수록 음수
  bit(img, x, y) {
    this.cx.drawImage(this.ink(img), x, y, img.w, img.h)
  }
  // 세로 한 칸씩 잘라 물결치게 붙인다: 깃발, 꼬리, 목도리
  wave(img, x, y, f) {
    const p = this.ink(img),
      n = p.width / img.w
    for (let i = 0; i < img.w; i++)
      this.cx.drawImage(p, i * n, 0, n, p.height, x + i - 0.03, y + f(i), 1.06, img.h)
  }
  spin(img, x, y, a) {
    const { cx } = this
    cx.save()
    cx.translate(x, y)
    cx.rotate(a)
    cx.drawImage(this.ink(img), -img.w / 2, -img.h / 2, img.w, img.h)
    cx.restore()
  }
  // 물건 하나를 땅에 세운다
  put(img, u, { lift = 0, ...o } = {}) {
    if (this.frame(u, ground(u) - R0 + lift, o)) this.bit(img, -img.w / 2, -img.h + 1)
    this.home()
  }
  puff(o) {
    if (this.bits.length < 200)
      this.bits.push({ vu: 0, vh: 0, g: 0, size: 1, grow: 0, life: 1, max: o.life || 1, ...o })
  }
  drawSky() {
    const { cx, W, C, K, time } = this
    this.home()
    cx.imageSmoothingEnabled = true
    cx.drawImage(this.skyImg, 0, 0)
    if (this.fade > 0) {
      cx.globalAlpha = this.fade
      cx.drawImage(this.old, 0, 0)
    }
    cx.fillStyle = "#fff5d6"
    for (const [x, y, p, big] of this.stars) {
      cx.globalAlpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(time * 1.1 + p * 3)) ** 2
      const s = big ? C : C * 0.5
      cx.fillRect(Math.round(x * C), Math.round(y * C), s, s)
    }
    for (const c of this.clouds) {
      const w = c.im.w * C
      cx.globalAlpha = c.far ? 0.6 : 1
      cx.drawImage(
        this.ink(c.im),
        mod(c.x + time * c.v - this.cam * c.k * K, W + w * 2) - w * 1.5,
        c.y,
        w,
        c.im.h * C,
      )
    }
    cx.globalAlpha = 1
  }
  drawThings(tuft) {
    const { time, sky } = this,
      dark = sky === "night" || sky === "dusk"
    for (const o of this.things) {
      if ((o.id === "tuft") !== tuft) continue
      const gust = Math.sin(time * 1.3 + o.u * 0.03) * 0.7 + Math.sin(time * 2.9 + o.u * 0.11) * 0.3
      if (o.lamp && dark && Math.abs(near(o.u, this.cam)) < 240) this.beam(o)
      const tilt = o.rock ? Math.sin(time * 1.5 + o.u) * o.rock : 0
      if (!this.frame(o.u, ground(o.u) - R0, { skew: o.sway ? -gust * o.sway : 0, tilt })) continue
      if (o.flag)
        this.wave(
          FLAG,
          o.flag[0],
          -o.flag[1] - 4,
          (i) => Math.sin(i * 0.8 - time * 6) * Math.min(0.9, i * 0.16),
        )
      if (o.fire) {
        const f = Math.sin(time * 9 + o.u) * 0.08 + Math.sin(time * 15) * 0.05
        this.cx.save()
        this.cx.translate(0, -o.img.h + 2.5)
        this.cx.transform(1 - f, 0, Math.sin(time * 5) * 0.12, 1 + f * 1.6, 0, 0)
        this.bit(FLAME, -FLAME.w / 2, -FLAME.h + 1)
        this.cx.restore()
      }
      this.bit(o.img, -o.img.w / 2, -o.img.h + 1)
      if (o.sails) this.spin(SAILS, o.sails[0], -o.sails[1], time * 0.7 + o.u)
    }
    this.home()
  }
  beam(o) {
    const { cx } = this,
      len = Math.cos(this.time * 0.6 + o.u) * 48,
      w = 2.5 + Math.abs(len) * 0.16
    if (this.frame(o.u, ground(o.u) - R0 + o.lamp[1])) {
      cx.fillStyle = "#ffe9a0"
      cx.globalAlpha = 0.24
      cx.beginPath()
      cx.moveTo(0, -1.5)
      cx.lineTo(len, -w)
      cx.lineTo(len, w)
      cx.lineTo(0, 1.5)
      cx.fill()
    }
    this.home()
  }
  drawGround() {
    const { cx, X, Y, C, land, W } = this
    if (this.opt.flat) {
      cx.imageSmoothingEnabled = false
      const w = T * C,
        y = this.topY - this.up * C
      for (let x = X - mod(this.cam, CIRC) * this.K - w; x < W; x += w)
        if (x + w > 0) cx.drawImage(land, x, y, w, land.height * C)
      cx.imageSmoothingEnabled = true
      this.opt.melt?.(this)
      return
    }
    cx.setTransform(1, 0, 0, 1, X, Y)
    cx.rotate(-this.cam / R0)
    cx.drawImage(land, -land.width / 2, -land.height / 2)
    this.home()
  }
  drawBits() {
    const { cx } = this
    for (const b of this.bits) {
      if (!this.frame(b.u, b.h)) continue
      cx.globalAlpha = (b.a || 1) * Math.min(1, (b.life / b.max) * 1.8)
      cx.fillStyle = b.c
      cx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size)
    }
    this.home()
  }
  // 바람, 연기, 불씨처럼 혼자 움직이는 것
  ambient(dt) {
    if (this.fade > 0) this.fade -= dt * 1.6
    if (!still.matches) {
      this.time += dt
      for (const o of this.things) {
        if (!(o.smoke || o.lava || o.fire) || Math.abs(near(o.u, this.cam)) > 260) continue
        const h = ground(o.u) - R0,
          rnd = Math.random()
        const w = o.smoke || o.lava || o.fire,
          u = o.u + (w[0] / (R0 + w[1])) * R0
        if (o.smoke && rnd < dt * 2.6)
          this.puff({
            u,
            h: h + w[1],
            vu: 2 + Math.random() * 2,
            vh: 8,
            size: 1.1,
            grow: 0.5,
            life: 2.6,
            c: this.sky === "night" ? "#7f86ad" : "#f4efe8",
            a: 0.75,
          })
        if (o.lava && rnd < dt * 5)
          this.puff({
            u: u + (Math.random() - 0.5) * 8,
            h: h + w[1],
            vu: (Math.random() - 0.5) * 14,
            vh: 26 + Math.random() * 18,
            g: 50,
            size: 1,
            life: 1.2,
            c: Math.random() < 0.5 ? "#ffb13d" : "#ff7a2e",
          })
        if (o.fire && rnd < dt * 7)
          this.puff({
            u: u + (Math.random() - 0.5) * 5,
            h: h + w[1],
            vu: 1,
            vh: 16,
            size: 1,
            grow: -0.5,
            life: 0.8,
            c: Math.random() < 0.5 ? "#ffe07a" : "#ff9a3d",
          })
      }
      if (this.sky === "night" && Math.random() < dt * 3)
        this.puff({
          u: LANDS[4].a + Math.random() * LANDS[4].len,
          h: 8 + Math.random() * 30,
          vu: (Math.random() - 0.5) * 8,
          vh: (Math.random() - 0.3) * 5,
          size: 0.6,
          life: 3,
          c: "#e6ff9a",
        })
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]
      b.life -= dt
      b.vh -= b.g * dt
      b.u += b.vu * dt
      b.h += b.vh * dt
      b.size = Math.max(0.35, b.size + b.grow * dt)
      if (b.life <= 0 || (b.g && b.vh < 0 && b.h < ground(b.u) - R0 - 1)) this.bits.splice(i, 1)
    }
  }
}

/* ---------- 걷는 것들 ---------- */
const TAU = Math.PI * 2,
  smooth = (q) => q * q * (3 - 2 * q),
  toward = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
// 디딘 발은 땅에 붙어 뒤로 밀리고, 든 발은 둥글게 앞으로 나간다
function foot(q, amp, reach, up) {
  q = mod(q, 1)
  if (q < 0.5) return [reach * amp * (1 - q * 4), 0]
  const s = (q - 0.5) * 2
  return [reach * amp * (smooth(s) * 2 - 1), Math.sin(s * Math.PI) * up * amp]
}
export class Walker {
  constructor(u, kind) {
    Object.assign(this, {
      u,
      kind,
      reach: kind === "kid" ? 2.1 : 1.4, // 한 걸음의 반, 칸
      v: 0,
      want: 0,
      dir: 1,
      face: 1,
      p: 0,
      idle: hash(u) * 3,
      amp: 0,
      lean: 0,
      hop: 0,
      land: 0,
      dig: -1,
      blinkAt: 2 + hash(u) * 3,
    })
  }
  step(dt, ease = 9) {
    const was = this.v
    this.v = toward(this.v, this.want, ease, dt)
    if (Math.abs(this.v) < 0.4 && !this.want) this.v = 0
    this.u += this.v * dt
    if (Math.abs(this.v) > 3) this.dir = Math.sign(this.v)
    this.face = toward(this.face, this.dir, 16, dt)
    const sp = Math.abs(this.v),
      before = this.p
    this.amp = toward(this.amp, sp < 1 ? 0 : Math.min(1, 0.45 + sp / 70), 11, dt)
    if (this.amp < 0.02) this.amp = 0
    // 발이 미끄러지지 않도록 걸음 폭만큼만 다리를 돌린다
    if (sp) this.p += Math.min(sp / (this.reach * 4 * CELL * Math.max(0.45, this.amp)), 4) * dt
    const push = ((this.v - was) / Math.max(dt, 0.001)) * this.dir
    this.lean = toward(
      this.lean,
      Math.max(-0.1, Math.min(0.14, sp * 0.0011 + push * 0.0005)),
      9,
      dt,
    )
    // 한 칸 높이의 턱을 부드럽게 오르내린다
    const g = ground(this.u) - R0
    this.h = this.h === undefined || sp > 150 ? g : toward(this.h, g, 14, dt)
    if (!still.matches) this.idle += dt
    if (this.hop > 0 && (this.hop = Math.max(0, this.hop - dt * 1.9)) === 0) this.land = 1
    this.land = toward(this.land, 0, 9, dt)
    this.blinkAt -= still.matches ? 0 : dt
    if (this.blinkAt < -0.13) this.blinkAt = 1.6 + Math.random() * 3.4
    return Math.floor(before * 2) !== Math.floor(this.p * 2) && this.amp > 0.5 // 발이 땅에 닿은 순간
  }
  draw(w) {
    const { p, amp, idle } = this,
      air = this.hop > 0 ? Math.sin(this.hop * Math.PI) : 0,
      breath = Math.sin(idle * 2.6) * (1 - amp),
      flip = Math.sign(this.face || 1) * Math.max(0.35, Math.abs(this.face)),
      sq = this.land * 0.14 - air * 0.05
    const at = this.h ?? ground(this.u) - R0
    if (
      !w.frame(this.u, at + air * 12, {
        flip,
        tilt: this.lean * this.dir * 0.8,
        sx: 1 + sq,
        sy: 1 - sq,
      })
    )
      return
    const o = { p, amp, idle, breath, blink: this.blinkAt < 0, dig: this.dig }
    if (this.kind === "kid") kid(w, o)
    else beast(w, BEASTS[this.kind], o)
    w.home()
  }
}
// 몸은 발보다 조금 늦게, 머리는 몸보다 조금 늦게 따라온다
const bounce = (p, amp) => (0.5 - 0.5 * Math.cos((p - 0.06) * TAU * 2)) * amp
function kid(w, { p, amp, idle, breath, blink, dig }) {
  const digs = dig >= 0
  // 삽질: 천천히 치켜들고, 빠르게 찌르고, 흙을 떠 올린다
  const sw = !digs
    ? 0
    : dig < 0.42
      ? -smooth(dig / 0.42)
      : dig < 0.6
        ? -1 + smooth((dig - 0.42) / 0.18) * 2
        : 1 - smooth((dig - 0.6) / 0.4)
  const body = -bounce(p, amp) * 0.8 - breath * 0.12 + sw * 0.5,
    head = -bounce(p - 0.07, amp) * 1.05 - breath * 0.3 + sw * 0.9,
    fx = sw * 0.8
  const [ax, ay] = digs ? [2, 0] : foot(p, amp, 2.1, 1.7),
    [bx, by] = digs ? [-2, 0] : foot(p + 0.5, amp, 2.1, 1.7)
  const swing = Math.sin(p * TAU + 0.5) * 1.7 * amp
  w.bit(KID.far, -1.6 + bx, -4 - by)
  if (!digs) w.bit(KID.back, 0.6 + swing, -7.6 + body - Math.abs(swing) * 0.2)
  w.wave(
    KID.scarf,
    -8.6 - amp * 0.8,
    -9.6 + body,
    (i) =>
      Math.sin(i * 0.9 + idle * (3 + amp * 5)) * (5 - i) * (0.05 + amp * 0.1) +
      (5 - i) * (0.35 - amp * 0.3),
  )
  w.bit(KID.leg, -3.4 + ax, -4 - ay)
  w.bit(KID.coat, -5.5 + fx * 0.4, -9 + body)
  w.spin(KID.wheel, -5 + fx * 0.4, -5.8 + body, Math.sin(p * TAU) * 0.12 * amp)
  w.bit(blink ? KID.wink : KID.head, -5.8 + fx, -17 + head)
  if (digs) {
    const a = -0.3 - sw * 0.22,
      x = 7.4 + sw * 0.9,
      y = -6.6 + sw * 2
    w.spin(KID.spade, x, y, a)
    w.bit(KID.arm, x - 4.4, y - 2.6)
    w.bit(KID.arm, 0.4 + sw * 0.6, y - 1.6)
  } else w.bit(KID.arm, -3 - swing, -8 + body - Math.abs(swing) * 0.2)
}
function beast(w, o, { p, amp, idle, breath, blink }) {
  const L = o.leg.h - 1,
    body = -bounce(p, amp) * 0.5 - breath * 0.12,
    head = -bounce(p - 0.09, amp) * 0.75 - breath * 0.28,
    top = -L + 1 - o.body.h + body
  const leg = (img, x, q) => {
    const [dx, dy] = foot(p + q, amp, 1.4, 1.1)
    w.bit(img, x + dx, -L - dy)
  }
  leg(o.far, -3.2, 0.5)
  leg(o.far, 2.8, 0)
  if (o.tail)
    w.wave(o.tail, -4.6 - o.tail.w, top + 0.6, (i) => {
      const k = o.tail.w - i
      return k * o.rise + Math.sin(idle * (2.4 + amp * 4) - k * 0.55) * k * 0.13
    })
  w.bit(o.body, -6, top)
  leg(o.leg, -5, 0)
  leg(o.leg, 1, 0.5)
  w.bit(blink ? o.wink : o.head, 1, top - o.head.h + 5.5 + head - body)
}
// 따라다니는 호랑이
export function follow(cub, me, dt) {
  const d = near(me.u - me.dir * 30, cub.u),
    far = Math.abs(d)
  cub.want = far > 5 ? Math.sign(d) * Math.min(Math.max(30, Math.abs(me.v) * 1.05), far * 3.2) : 0
  cub.step(dt, 7)
  if (!cub.want && !cub.v) cub.dir = me.dir
}
