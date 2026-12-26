// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 행성의 땅, 하늘, 그리기. 홈(planet.js)과 노트 머리(strip.js)가 함께 쓴다.
//
// 8비트처럼 보이게 하는 세 가지 약속:
// 1. 도트 한 칸을 캔버스 한 점으로 그린다. 그래서 어떤 것도 한 칸보다 잘게 움직일 수 없다.
// 2. 시간은 1초에 20번만 흐른다(TICK). 속도는 "몇 틱에 몇 칸"이다.
// 3. 자세는 미리 찍어 둔 몇 장의 그림을 넘긴다. 기울기, 흐려짐, 늘어남은 쓰지 않는다.
import {
  INK,
  print,
  compose,
  lean,
  wave,
  mirror,
  turn,
  KID,
  BEASTS,
  B,
  PROPS,
  SIGN,
  TUFT,
  SAILS,
  FLAG,
  FLAMES,
  cloud,
} from "./sprites"

export const R0 = 230 // 행성 반지름
export const CIRC = Math.PI * 2 * R0
export const T = Math.round(CIRC / 2) // 행성 한 바퀴의 칸 수
export const CELL = CIRC / T // 도트 한 칸. 땅도 캐릭터도 모두 이 크기다
export const TICK = 1 / 20
export const PACE = CELL / TICK // 한 틱에 한 칸 가는 속도
export const snap = (u) => (Math.floor(u / CELL) + 0.5) * CELL
const RC = R0 / CELL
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
  GC = Int8Array.from(G, (h) => Math.round(h / CELL))
}
// 같은 높이를 칸 수로 센 것
const HIGH = 10 // 언덕이 솟을 수 있는 칸 수
let GC
const tall = (u) => GC[Math.floor(mod(u / CELL, T))]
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
// 땅 윗면의 두께. 뒤쪽 끝에 집과 나무가, 그 앞에 아이가, 맨 앞에 풀이 선다
export const ROW = { back: 0, pet: 3, kid: 4, front: 7 }
const FACE = 8
// 가로 위치 u, 땅 거죽에서 j칸 아래의 색 번호
function cell(u, j) {
  const t = Math.floor(mod(u / CELL, T)),
    d = j * CELL,
    a = noise((t / T) * 90, j / 5, 90),
    b = noise((t / T) * 240, j / 2 + 90, 240)
  const land = landAt(u + (a - 0.5) * Math.min(24, d * 0.6)),
    bit = hash(t * 3.7 + j * 91.3) > 0.5 ? 1 : 0
  let k
  if (j < 1) k = 0
  else if (j < FACE) {
    // 윗면: 앞으로 올수록 결이 성글어진다
    const f = hash(Math.floor(t / 2) * 5.3 + j * 17.9)
    k = f > 0.93 ? 0 : f < 0.07 ? 2 : 1
  } else if (j < FACE + 2 + Math.round(a * 4)) k = 2
  else {
    const e = d - 8 + (a - 0.5) * 16,
      band = e < 28 ? 0 : e < 52 ? 1 : e < 78 ? 2 : e < 104 ? 3 : 4
    if (band === 4) return 2 + (5 * 13 + Math.min(3, Math.floor((e - 104) / 13))) * 2 + bit
    k = b > 0.83 && band < 3 ? 11 + (band > 0 ? 1 : 0) : 3 + band * 2 + (b < 0.3 ? 1 : 0)
  }
  return 2 + (land * 13 + k) * 2 + bit
}
const CORE = 2 + 68 * 2

/* ---------- 땅 뒤로 겹치는 산과 숲 ---------- */
// 칸마다의 높이. far는 뾰족한 산, mid는 나무가 선 언덕
let ridges
function range() {
  if (ridges) return ridges
  const far = new Float32Array(T),
    mid = new Float32Array(T)
  const peak = (to, at, h, slope) => {
    for (let i = -Math.ceil(h / slope); i <= h / slope; i++) {
      const t = mod(Math.round(at) + i, T)
      to[t] = Math.max(to[t], h - Math.abs(i) * slope)
    }
  }
  for (let i = 0; i < 26; i++)
    peak(far, ((i + hash(i + 3) * 0.7) / 26) * T, 21 + hash(i + 9) * 17, 0.75 + hash(i) * 0.3)
  for (let t = 0; t < T; t++) {
    const q = (t / T) * Math.PI * 2
    mid[t] = 11 + Math.sin(q * 13) * 4 + Math.sin(q * 31 + 1) * 2
  }
  const hills = mid.slice()
  for (let i = 0; i < 70; i++) {
    const at = Math.floor(((i + hash(i + 71) * 0.9) / 70) * T)
    if (hash(i + 23) > 0.35) peak(mid, at, hills[at] + 5 + hash(i + 5) * 4, 2)
  }
  return (ridges = { far, mid })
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
      if (L.kind === "wood" && k !== 1) o.sway = 1
      if (L.kind === "field") {
        if (k === 0) o.sails = [0, 17]
        if (k === 1) o.sway = 1
      }
      if (L.kind === "sea") {
        if (k === 0) o.lamp = [0, 42]
        if (k === 1) o.sway = 1
        if (k === 2) o.rock = 1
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
        sway: L.kind === "wood" || L.kind === "field" ? 1 : 0,
        row: s % 3 ? ROW.front : 1,
      })
    }
  })
  for (const o of out) o.u = snap(o.u)
  return out
}

/* ---------- 화면 ---------- */
const LEAN = Math.PI / 12 // 비탈에 선 물건은 이 각도 단위로만 기운다
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f))
const css = (c) => `rgb(${c.join()})`
const shots = new Map() // 한 번 찍은 자세는 모든 화면이 나눠 쓴다
const shot = (key, f) => {
  let p = shots.get(key)
  if (!p) shots.set(key, (p = f()))
  return p
}
export class World {
  constructor(canvas, host, opt) {
    shape()
    Object.assign(this, {
      cv: canvas,
      cx: canvas.getContext("2d", { alpha: !!opt.noSun }),
      host,
      opt,
      cam: 0,
      vy: 0, // 땅속으로 내려간 칸 수
      sink: 0, // 화면을 내린 만큼 먼 것이 덜 움직이는 칸 수
      jolt: 0,
      time: 0,
      bits: [],
      prints: new Map(),
      shade: new Uint8Array(T),
      hole: null,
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
    // 한 칸이 화면의 온전한 점 몇 개가 되게 맞춰야 칸 크기가 고르다
    const P = (this.P = Math.max(1, Math.round(this.opt.scale(w, h) * CELL * dpr)) / dpr)
    this.K = 1 / CELL
    const W = (this.W = Math.ceil(w / P)),
      H = (this.H = Math.ceil(h / P))
    this.cv.width = W
    this.cv.height = H
    this.cv.style.width = W * P + "px"
    this.cv.style.height = H * P + "px"
    this.topY = Math.round(H * this.opt.top(w, h))
    this.X = Math.round(W / 2)
    this.Y = this.topY + RC
    this.deep = this.opt.flat ? 0 : 90 + Math.ceil(H * 0.4)
    this.survey()
    if (this.skyImg) this.setSky(this.sky, true)
  }
  // 화면 칸마다 행성의 어느 고리, 어느 각도인지 한 번만 재 둔다. 걷는 동안에는 각도만 더한다
  survey() {
    const { W, X, Y, topY, opt } = this,
      rows = this.H + this.deep,
      up = (this.upJ = new Int16Array(W * rows)),
      at = (this.atQ = new Float32Array(W * rows))
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < W; x++) {
        const dx = x + 0.5 - X,
          dy = y + 0.5 - Y,
          p = y * W + x
        up[p] = opt.flat ? topY - y - 1 : Math.floor(Math.hypot(dx, dy) - RC)
        at[p] = opt.flat ? dx / T : Math.atan2(dx, -dy) / (Math.PI * 2)
      }
    this.im = new ImageData(W, this.H)
    this.px = new Uint32Array(this.im.data.buffer)
    this.ids = new Uint8Array(W * this.H)
    this.sheet = document.createElement("canvas")
    this.sheet.width = W
    this.sheet.height = this.H
    if (World.rings) return
    // 깊은 고리일수록 칸 수를 줄여 어디서나 네모에 가깝게 둔다. rings[j]는 땅 기준 j - HIGH칸
    World.rings = Array.from({ length: Math.ceil(RC) + HIGH }, (_, j) => {
      const up = HIGH - 1 - j,
        m = up >= -2 ? T : Math.max(6, Math.round(Math.PI * 2 * (RC + up + 0.5)))
      if (up < -RC * 0.92) return new Uint8Array(m).fill(CORE)
      return Uint8Array.from({ length: m }, (_, i) => {
        const u = ((i + 0.5) / m) * CIRC,
          d = tall(u) - 1 - up
        return d < 0 ? 0 : cell(u, d)
      })
    })
  }
  setSky(name, now) {
    this.sky = name
    this.prints.clear()
    const { light, c } = SKIES[name],
      dim = (f) =>
        tint(
          light.map((v) => v * f),
          this.opt.rim,
        )
    this.lut = dim(1)
    this.dusk = dim(0.74) // 그림자
    this.wall = dim(0.4) // 파낸 굴의 안쪽 벽
    const tone = (a, b, f) => mix(hex(c[a]), hex(c[b]), f),
      far = tone(3, 1, 0.45),
      mid = tone(2, 0, 0.5)
    this.haze = [far, mix(far, hex(c[4]), 0.55), mid, mix(mid, hex(c[3]), 0.35)].map((v) =>
      pack(...v),
    )
    if (this.skyImg && !now) {
      this.old = this.skyImg
      this.fade = 1
    }
    this.paintSky()
  }
  paintSky() {
    const { W: w, topY } = this,
      Q = SKIES[this.sky],
      h = this.H + Math.ceil(this.deep * 0.3),
      img = document.createElement("canvas")
    img.width = w
    img.height = h
    const x = img.getContext("2d"),
      end = topY + 8,
      N = 9
    // 넓은 단색 띠를 쌓고, 띠가 만나는 줄만 한 칸씩 엇갈린다
    const tone = Array.from({ length: N }, (_, i) => {
      const f = (i / (N - 1)) * (Q.c.length - 1),
        k = Math.min(Q.c.length - 2, Math.floor(f))
      return css(mix(hex(Q.c[k]), hex(Q.c[k + 1]), f - k))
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
          this.sky === "day" ? y0 : Math.round(topY - 29),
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
    this.skyImg = img
    this.stars = Array.from({ length: Math.round((w * topY) / 90) }, (_, i) => [
      Math.floor(hash(i) * w),
      Math.floor(hash(i + 0.3) ** 1.3 * topY),
      Math.floor(hash(i + 0.7) * 40),
      hash(i + 0.55) > 0.93,
    ]).filter(
      ([a, b], i) =>
        hash(i + 0.9) < Q.stars && !spots.some(([p, q, r]) => Math.hypot(a - p, b - q) < r),
    )
    // 먼 구름은 작고 흐리고 낮게, 가까운 구름은 크고 또렷하고 높게 뜬다
    const [y1, y2] = this.opt.clouds,
      air = hex(Q.c[3]),
      tiers = this.opt.flat ? [0, 1] : [0, 1, 2]
    this.clouds = tiers.flatMap((size) => {
      const fade = [0.55, 0.25, 0][size],
        ink = Q.cloud.map((c) => {
          const v = mix(hex(c), air, fade)
          return "#" + v.map((n) => n.toString(16).padStart(2, "0")).join("")
        }),
        n = Math.max(2, Math.round(w / [44, 62, 105][size])),
        span = w + 80
      return Array.from({ length: n }, (_, i) => ({
        x: ((i + hash(i + 40 + size * 7) * 0.8) / n) * span,
        y: Math.round((y2 - ((size + hash(i + 50 + size)) / tiers.length) * (y2 - y1)) * topY),
        v: [0.4, 1, 2][size],
        k: [0.04, 0.1, 0.2][size],
        span,
        im: cloud(i + 3 + size * 11, ink[0], ink[1], size),
      }))
    })
  }
  /* 그리기 도구: 자리는 모두 칸으로 떨어진다 */
  get eye() {
    return snap(this.cam)
  }
  at(u, h) {
    const d = near(u, this.eye) / CELL,
      top = this.topY - this.vy
    if (this.opt.flat) return [this.X + d, top - h / CELL, 0]
    const a = d / RC,
      r = RC + h / CELL
    return [this.X + Math.sin(a) * r, top + RC - Math.cos(a) * r, a]
  }
  ink(img, step, flip) {
    const key = img.id * 128 + (step + 32) * 2 + (flip < 0 ? 1 : 0)
    let p = this.prints.get(key)
    if (!p) {
      const t = turn(flip < 0 ? mirror(img) : img, step * LEAN)
      this.prints.set(key, (p = { c: print(t, SKIES[this.sky].light, this.opt.rim), ...t }))
    }
    return p
  }
  // 그림 한 장을 땅에 세운다. lift는 칸 수
  put(img, u, { lift = 0, flip = 1 } = {}) {
    const d = Math.abs(near(u, this.eye)) / CELL
    if (d > this.W * 0.75 + 20 || (!this.opt.flat && d > RC * 1.9)) return
    const [x, y, a] = this.at(u, ground(u) - R0 + lift * CELL),
      // 풀처럼 작은 것과 비탈이 완만한 곳의 물건은 똑바로 선다
      step = img.w < 9 || Math.abs(a) < LEAN ? 0 : Math.round(a / LEAN),
      p = this.ink(img, step, flip)
    this.cx.drawImage(p.c, Math.round(x) - p.ax, Math.round(y) - p.ay)
  }
  dot(u, h, size, color) {
    const [x, y] = this.at(u, h)
    this.cx.fillStyle = color
    this.cx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size)
  }
  puff(o) {
    if (this.bits.length < 200)
      this.bits.push({ vu: 0, vh: 0, g: 0, size: 1, grow: 0, life: 1, max: o.life || 1, ...o })
  }
  drawSky() {
    const { cx, W, time } = this,
      beat = Math.floor(time * 5),
      slip = this.cam / CELL,
      drop = this.sink - Math.round(this.vy * 0.3)
    cx.drawImage(this.skyImg, 0, Math.min(0, drop))
    if (drop > 0) cx.drawImage(this.skyImg, 0, drop)
    if (this.fade > 0) this.dissolve(Math.min(0, drop))
    cx.fillStyle = "#fff5d6"
    for (const [x, y, p, big] of this.stars) {
      const k = (beat + p) % 40
      if (k < 3) continue
      cx.globalAlpha = k < 24 ? 0.45 : 1
      cx.fillRect(x, y + drop, 1, 1)
      if (big && k > 30) {
        cx.fillRect(x - 1, y + drop, 3, 1)
        cx.fillRect(x, y + drop - 1, 1, 3)
      }
    }
    cx.globalAlpha = 1
    for (const c of this.clouds) {
      const p = this.ink(c.im, 0, 1),
        x = mod(Math.floor(c.x + time * c.v) - Math.round(slip * c.k), c.span) - 40
      if (x < W) cx.drawImage(p.c, Math.floor(x), c.y + drop - Math.round(this.vy * c.k))
    }
  }
  // 하늘이 바뀔 때는 흐려지지 않고 칸이 하나씩 넘어간다
  dissolve(y) {
    const c = document.createElement("canvas"),
      x = c.getContext("2d"),
      level = Math.ceil(this.fade * 6) / 6,
      tile = document.createElement("canvas")
    c.width = this.old.width
    c.height = this.old.height
    tile.width = tile.height = 4
    const t = tile.getContext("2d")
    BAYER.forEach((v, i) => v < level && t.fillRect(i & 3, i >> 2, 1, 1))
    x.fillStyle = x.createPattern(tile, "repeat")
    x.fillRect(0, 0, c.width, c.height)
    x.globalCompositeOperation = "source-in"
    x.drawImage(this.old, 0, 0)
    this.cx.drawImage(c, 0, y)
  }
  // 윗면에 떨어지는 그림자. row는 발이 닿는 줄
  cast(u, half, row) {
    const t = Math.floor(mod(u / CELL, T))
    for (let i = -half; i <= half; i++) this.shade[mod(t + i, T)] |= 1 << row
  }
  drawGround() {
    const { W, H, px, ids, upJ, atQ, lut, dusk, shade, opt, haze, sink } = this,
      { far, mid } = range(),
      turnBy = Math.floor(this.cam / CELL) / T,
      skip = (this.vy + this.jolt) * W,
      rings = World.rings,
      tallness = opt.ridge ?? 1,
      rim = lut[1],
      farBy = turnBy * 0.2,
      midBy = turnBy * 0.5
    for (let p = 0; p < px.length; p++) {
      const up = upJ[p + skip],
        q0 = atQ[p + skip]
      let q = q0 + turnBy
      q -= Math.floor(q)
      ids[p] = 0
      if (up < HIGH) {
        const t = Math.floor(q * T),
          d = GC[t] - 1 - up
        if (d >= 0) {
          const ring = rings[HIGH - 1 - up] ?? rings[rings.length - 1],
            id = (ids[p] = ring[Math.floor(q * ring.length)] || CORE)
          px[p] = d < 8 && shade[t] & (1 << d) ? dusk[id] : lut[id]
          continue
        }
      }
      let col = 0
      if (tallness && up < 46) {
        q = q0 + midBy
        let top = Math.round(mid[Math.floor((q - Math.floor(q)) * T)] * tallness) - (sink >> 1)
        if (up < top) col = haze[up === top - 1 ? 3 : 2]
        else {
          q = q0 + farBy
          const t = Math.floor((q - Math.floor(q)) * T)
          top = Math.round(far[t] * tallness) - sink
          // 산꼭대기의 눈은 톱니처럼 끝난다
          if (up < top) col = haze[up > 25 * tallness - sink + (t % 4 < 2 ? 1 : 0) ? 1 : 0]
        }
      }
      px[p] = col
    }
    // 테두리는 화면에서 다시 이어 언제나 한 칸 두께로 둔다
    for (let p = 0; p < px.length; p++)
      if (
        !ids[p] &&
        ((p + W < px.length && ids[p + W]) ||
          (p % W && ids[p - 1]) ||
          (p % W < W - 1 && ids[p + 1]) ||
          (p >= W && ids[p - W]))
      )
        px[p] = rim
    if (this.hole) this.carve()
    this.sheet.getContext("2d").putImageData(this.im, 0, 0)
    this.cx.drawImage(this.sheet, 0, 0)
    this.opt.melt?.(this)
    shade.fill(0)
  }
  // 파 내려간 굴. 뒤쪽 풀은 남겨 두어 땅에 두께가 보인다
  carve() {
    const { W, H, X, px, ids, wall, lut, hole } = this,
      a = near(hole.u, this.eye) / R0,
      s = Math.sin(a),
      c = Math.cos(a),
      top = RC + tall(hole.u),
      cy = this.topY - this.vy - this.jolt + RC
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = y * W + x
        if (!ids[p]) continue
        const dx = x + 0.5 - X,
          dy = y + 0.5 - cy,
          side = dx * c + dy * s,
          d = Math.floor(top - (dx * s - dy * c)),
          left = hole.depth - d
        if (d < 2 || left < 0 || Math.abs(side) > 13) continue
        // 곡괭이 자국처럼 줄마다 한 칸씩 들쭉날쭉하고 바닥은 둥글다
        const chip = hash(Math.floor(d / 2) * 7.7 + (side < 0 ? 3 : 0)) > 0.55 ? 1 : 0,
          half = 9 + chip - Math.max(0, 2 - left)
        const far = Math.abs(side)
        if (far > half) continue
        px[p] = far > half - 1 || left === 0 ? lut[1] : d === 2 ? lut[1] : wall[ids[p]]
      }
  }
  // 지금 이 물건이 보여 줄 그림 한 장
  pose(o) {
    const { time } = this,
      k = Math.floor(time * 4 + o.u * 0.06)
    let img = o.img
    if (o.sway) {
      // 바람은 땅을 따라 차례로 지나간다
      const n = [0, 0, 0, 1, 1, 0, 1, 0][mod(k, 8)]
      if (n) img = shot(`lean${img.id}`, () => lean(o.img, n))
    }
    const base = [img, -(img.ax ?? Math.floor(img.w / 2)), -img.h + 1]
    if (o.flag) {
      const n = mod(Math.floor(time * 7), 4)
      img = shot(`flag${o.img.id}/${n}`, () =>
        compose([
          [
            wave(FLAG, (i) => Math.sin(((i - 1) / 4 - n / 4) * TAU) * Math.min(1, i / 3)),
            o.flag[0] | 0,
            -o.flag[1] - 6,
          ],
          base,
        ]),
      )
    } else if (o.fire) {
      const n = mod(Math.floor(time * 7 + o.u), 3)
      img = shot(`fire${o.img.id}/${n}`, () => compose([[FLAMES[n], -3, -o.img.h - 4], base]))
    } else if (o.sails) {
      // 네 날개라 90도를 네 장으로 나누면 끝없이 돈다
      const n = mod(Math.floor(time * 5 + o.u), 4)
      img = shot(`sail${o.img.id}/${n}`, () => {
        const s = turn(SAILS, (n * Math.PI) / 8, 10, 10)
        return compose([base, [s, -s.ax, -o.sails[1] - s.ay]])
      })
    }
    return img
  }
  drawThings(front) {
    const { time, sky } = this,
      dark = sky === "night" || sky === "dusk"
    for (const o of this.things) {
      const row = o.row ?? (o.big ? 2 : ROW.back)
      if (row > ROW.kid !== front) continue
      if (Math.abs(near(o.u, this.eye)) / CELL > this.W * 0.75 + 20) continue
      if (o.lamp && dark) this.beam(o)
      // 굴 입구에 선 풀은 함께 파인다
      if (front && this.hole && Math.abs(near(o.u, this.hole.u)) < 12 * CELL) continue
      const bob = o.rock && Math.floor(time * 1.5 + o.u) % 2 ? 1 : 0
      this.put(this.pose(o), o.u, { lift: bob - row })
    }
  }
  castAll() {
    for (const o of this.things) if (o.id !== "tuft") this.cast(o.u, (o.img.w >> 1) + 1, 1)
  }
  beam(o) {
    const { cx } = this,
      len = Math.round(Math.cos((Math.floor(this.time * 2 + o.u) / 8) * TAU) * 24),
      [x, y, a] = this.at(o.u, ground(o.u) - R0 + o.lamp[1])
    cx.fillStyle = "#ffe9a0"
    cx.globalAlpha = 0.6
    for (let i = 0; i < Math.abs(len); i++) {
      const h = 1 + Math.floor(i * 0.17)
      for (let j = -h; j <= h; j++)
        if ((i + j) & 1) {
          const k = i * Math.sign(len)
          cx.fillRect(
            Math.round(x + k * Math.cos(a) - j * Math.sin(a)),
            Math.round(y + k * Math.sin(a) + j * Math.cos(a)),
            1,
            1,
          )
        }
    }
    cx.globalAlpha = 1
  }
  drawBits() {
    const beat = Math.floor(this.time / TICK)
    for (const b of this.bits) {
      // 사라질 때는 흐려지지 않고 깜빡인다
      if (b.life < b.max * 0.3 && beat % 2) continue
      this.dot(b.u, b.h, Math.max(1, Math.round(b.size)), b.c)
    }
  }
  // 바람, 연기, 불씨처럼 혼자 움직이는 것
  ambient(dt) {
    if (this.fade > 0) this.fade -= dt * 1.6
    this.jolt = 0
    if (!still.matches) {
      this.time += dt
      for (const o of this.things) {
        if (!(o.smoke || o.lava || o.fire) || Math.abs(near(o.u, this.cam)) > 260) continue
        const h = ground(o.u) - R0,
          rnd = Math.random()
        const w = o.smoke || o.lava || o.fire,
          u = o.u + (w[0] / (R0 + w[1])) * R0
        if (o.smoke && Math.floor(this.time / dt) % 12 === 0)
          this.puff({
            u,
            h: h + w[1],
            vu: 2,
            vh: 9,
            size: 1,
            grow: 0.9,
            life: 2.6,
            c: this.sky === "night" ? "#7f86ad" : "#f4efe8",
          })
        if (o.lava && rnd < dt * 5)
          this.puff({
            u: u + (Math.random() - 0.5) * 8,
            h: h + w[1],
            vu: (Math.random() - 0.5) * 14,
            vh: 26 + Math.random() * 18,
            g: 50,
            life: 1.2,
            c: Math.random() < 0.5 ? "#ffb13d" : "#ff7a2e",
          })
        if (o.fire && rnd < dt * 4)
          this.puff({
            u: u + (Math.random() - 0.5) * 5,
            h: h + w[1] + 6,
            vu: 1,
            vh: 16,
            life: 0.7,
            c: Math.random() < 0.5 ? "#ffe07a" : "#ff9a3d",
          })
      }
      if (this.sky === "night" && Math.random() < dt * 3)
        this.puff({
          u: LANDS[4].a + Math.random() * LANDS[4].len,
          h: 8 + Math.random() * 30,
          vu: (Math.random() - 0.5) * 8,
          vh: (Math.random() - 0.3) * 5,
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
      b.size += b.grow * dt
      const floor = b.floor ?? ground(b.u) - R0 - ROW.kid * CELL
      if (b.life <= 0 || (b.g && b.vh < 0 && b.h < floor)) this.bits.splice(i, 1)
    }
  }
}

/* ---------- 걷는 것들 ---------- */
const HOP = [3, 5, 7, 8, 8, 7, 5, 3]
export class Walker {
  constructor(u, kind) {
    Object.assign(this, {
      u: snap(u),
      kind,
      row: kind === "kid" ? ROW.kid : ROW.pet,
      want: 0, // 바라는 속도. 붙고 줄어드는 시간 없이 곧바로 그 속도로 간다
      v: 0,
      rest: 0, // 아직 한 칸이 못 된 거리
      dir: 1,
      steps: 0, // 걸은 칸 수
      age: Math.floor(hash(u) * 60), // 틱
      hop: 0,
      depth: 0, // 땅을 파고 내려간 칸 수
      act: null, // 삽질과 노트를 든 자세
      blinkAt: 40 + Math.floor(hash(u) * 60),
    })
  }
  step(dt) {
    this.v = this.want
    const before = this.steps
    if (this.want) {
      this.dir = Math.sign(this.want)
      this.rest += (Math.abs(this.want) * dt) / CELL
      const n = Math.floor(this.rest + 1e-6)
      this.rest -= n
      this.steps += n
      this.u = snap(this.u + this.dir * n * CELL)
    } else this.rest = 0
    if (!still.matches) this.age++
    if (this.hop && ++this.hop > HOP.length) this.hop = 0
    if (!still.matches && --this.blinkAt < -2) this.blinkAt = 32 + Math.floor(Math.random() * 68)
    return Math.floor(before / 6) !== Math.floor(this.steps / 6) // 발이 땅에 닿은 순간
  }
  draw(w) {
    const { kind, age } = this,
      air = this.hop ? HOP[this.hop - 1] : 0,
      go = air ? 0 : this.v ? Math.floor(this.steps / 3) % 4 : -1,
      idle = go < 0 && !this.act && age % 24 > 13 ? 1 : 0, // 숨: 머리가 한 칸 내려갔다 올라온다
      flap = Math.floor(age / (this.v ? 3 : 6)) % 3,
      blink = this.blinkAt < 0 ? 1 : 0,
      key = [kind, go, idle, flap, blink, this.act].join()
    const img = shot(key, () =>
      kind === "kid"
        ? kid({ go, idle, flap, blink, act: this.act })
        : beast(BEASTS[kind], { go, idle, flap, blink }),
    )
    w.put(img, this.u, { lift: air - this.row - this.depth, flip: this.dir })
  }
}
const TAU = Math.PI * 2
// 걸음 네 장: 벌리고, 모으고, 반대로 벌리고, 모은다. [앞다리, 뒷다리의 앞뒤, 든 높이, 몸 높이, 팔]
const STRIDE = [
  [2, 0, -2, 0, 0, -2],
  [0, 0, 0, 1, -1, 0],
  [-2, 0, 2, 0, 0, 2],
  [0, 1, 0, 0, -1, 0],
]
const STAND = [0, 0, 0, 0, 0, 0]
function kid({ go, idle, flap, blink, act }) {
  const hit = act === "hit" ? 1 : 0,
    [ax, ay, bx, by, bob, arm] = STRIDE[go] ?? STAND,
    body = bob + hit,
    head = body + idle,
    trail = go < 0 ? 0.35 : 0.1,
    scarf = shot(`scarf${flap}${go < 0}`, () =>
      wave(
        KID.scarf,
        (i) => (5 - i) * trail + Math.sin(((flap + i) / 3) * TAU) * (i < 3 ? 0.8 : 0),
      ),
    )
  const parts = [[KID.far, -1 + (act ? 1 : bx), -4 - by]]
  if (!act) parts.push([KID.back, 1 - arm, -8 + body])
  parts.push(
    [scarf, -9 - (go < 0 ? 0 : 1), -12 + body],
    [KID.leg, -4 + (act ? -1 : ax), -4 - ay],
    [KID.coat, -6, -9 + body],
    [KID.wheel, -9, -9 + body],
    [blink || act === "get" ? KID.wink : KID.head, -6, -17 + head],
  )
  if (act === "get") parts.push([KID.arm, 3, -14], [KID.arm, -7, -14])
  else if (act)
    parts.push(
      [KID.spade, 3, hit ? -10 : -20],
      [KID.arm, 3, hit ? -8 : -13],
      [KID.arm, -1, hit ? -7 : -10],
    )
  else parts.push([KID.arm, -3 + arm, -8 + body])
  return compose(parts)
}
function beast(o, { go, idle, flap, blink }) {
  const L = o.leg.h - 1,
    s = STRIDE[go] ?? STAND,
    [ax, ay, bx, by] = s.map((v) => Math.sign(v)),
    top = -L + 1 - o.body.h + s[4],
    parts = [
      [o.far, -3 + bx, -L - by],
      [o.far, 3 + ax, -L - ay],
    ]
  if (o.tail) {
    const n = o.tail.w,
      wag = [-1, 0, 1][flap],
      tail = shot(`tail${o.tail.id}/${flap}`, () =>
        wave(o.tail, (i) => (n - i) * o.rise + ((n - i) / n) * wag, 6),
      )
    parts.push([tail, -5 - n, top + 1 - 6])
  }
  parts.push(
    [o.body, -6, top],
    [o.leg, -5 + ax, -L - ay],
    [o.leg, 1 + bx, -L - by],
    [blink ? o.wink : o.head, 1, top - o.head.h + 6 + idle],
  )
  return compose(parts)
}
// 따라다니는 호랑이
export function follow(cub, me, dt) {
  const d = near(me.u - me.dir * 34, cub.u) / CELL,
    far = Math.abs(d)
  // 조금 처지면 그냥 두었다가, 네 칸 넘게 벌어지면 따라붙는다
  if (far > 4 || (cub.want && far >= 1))
    cub.want = Math.sign(d) * Math.min(far, Math.max(1, Math.ceil(far / 9))) * PACE
  else cub.want = 0
  cub.step(dt)
  if (!cub.want) cub.dir = me.dir
}
