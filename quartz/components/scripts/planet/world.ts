// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 행성의 땅, 하늘, 그리기. 홈(planet.js)과 노트 머리(strip.js)가 함께 쓴다.
import {
  stamp,
  LIGHT,
  kid,
  beast,
  BEASTS,
  B,
  PROPS,
  SIGN,
  TUFT,
  SAILS,
  FLAG,
  cloud,
} from "./sprites"

export const R0 = 230 // 행성 반지름
export const CIRC = Math.PI * 2 * R0
export const LANDS = [
  {
    key: "it",
    name: "IT·테크",
    land: "수정이 자라는 산맥",
    kind: "peak",
    w: 0.3075,
    gem: "#8ff0ec",
    top: ["#e4ebf2", "#b3bccb", "#8b8794"],
    soil: "#6b6674",
    hill: 9,
    pet: "rat",
  },
  {
    key: "eco",
    name: "경제·금융",
    land: "고요한 바닷가",
    kind: "sea",
    w: 0.2628,
    gem: "#ffe07a",
    top: ["#fff0cf", "#f0d299", "#d9b273"],
    soil: "#b08a5c",
    hill: 2,
    pet: "boar",
  },
  {
    key: "pm",
    name: "경영·PM",
    land: "너른 들",
    kind: "field",
    w: 0.1787,
    gem: "#ffc27a",
    top: ["#dfe06a", "#aebd45", "#7f9638"],
    soil: "#8f6239",
    hill: 3,
    pet: "sheep",
  },
  {
    key: "ux",
    name: "UX·디자인",
    land: "잿불땅",
    kind: "ember",
    w: 0.1388,
    gem: "#ff9a6b",
    top: ["#ff9a4a", "#b8473a", "#7d2f38"],
    soil: "#5e2a38",
    hill: 6,
    pet: "horse",
  },
  {
    key: "hum",
    name: "인문·철학",
    land: "가시숲",
    kind: "wood",
    w: 0.1122,
    gem: "#c9f08a",
    top: ["#a9dc62", "#5fae46", "#3c8a43"],
    soil: "#6f4a30",
    hill: 4,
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
    light: [1.0, 0.9, 0.92],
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
    light: [1.0, 0.86, 0.84],
  },
  night: {
    label: "밤",
    c: ["#141232", "#1d1d4a", "#2a2f68", "#3c4886", "#5a6ba3"],
    cloud: ["#6c7cb4", "#50609c", "#374480"],
    stars: 1,
    light: [0.7, 0.76, 0.98],
  },
}
export const hourSky = () => {
  const h = new Date().getHours()
  return h < 5 || h >= 20 ? "night" : h < 8 ? "dawn" : h < 17 ? "day" : "dusk"
}

/* ---------- 땅 모양과 땅속 ---------- */
const T = Math.round(CIRC * 2)
let G, FINE, SOFT
function shape() {
  if (G) return
  G = new Float32Array(T)
  FINE = new Float32Array(T)
  SOFT = new Uint8Array(T)
  for (let t = 0; t < T; t++) {
    const q = (t / T) * Math.PI * 2,
      n = Math.sin(q * 23) * 0.5 + Math.sin(q * 41 + 2) * 0.32 + Math.sin(q * 71 + 5) * 0.18
    let h = 0
    for (let k = -8; k <= 8; k++) h += LANDS[landAt(t / 2 + k * 2)].hill
    G[t] = (h / 17) * (0.5 + 0.5 * n)
    const kind = LANDS[landAt(t / 2)].kind
    SOFT[t] = kind === "wood" || kind === "field" ? 1 : 0
    FINE[t] =
      G[t] +
      (kind === "wood" || kind === "field"
        ? [0, 0.9, 0.3, 1.3, 0.2, 0.7][Math.floor(hash(t) * 6)]
        : kind === "peak"
          ? Math.floor(hash(t >> 2) * 2) * 0.5
          : 0)
  }
}
export const ground = (u) => R0 + G[Math.floor(mod(u * 2, T))]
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
let dug = null
function soil(depth) {
  if (dug && dug.length >= T * depth * 2) return dug.subarray(0, T * depth * 2)
  const D = depth * 2,
    tex = new Uint32Array(T * D)
  const P = LANDS.map((L) => ({
    top: L.top.map((c) => pack(...hex(c))),
    s: [1, 0.82, 0.65, 0.5].map((k) => {
      const [r, g, b] = hex(L.soil)
      return [1.13, 1, 0.88, 1.32, 0.72].map((m) => pack(r * k * m, g * k * m, b * k * m))
    }),
  }))
  const core = ["#3a2a3c", "#33253a", "#2b1f33", "#241a2e"].map((c) => pack(...hex(c)))
  const pa = Math.round(T / 18),
    pb = Math.round(T / 7)
  for (let j = 0; j < D; j++)
    for (let t = 0; t < T; t++) {
      const d = j / 2,
        a = noise((t / T) * pa, j / 9, pa),
        b = noise((t / T) * pb, j / 4 + 90, pb)
      const p = P[landAt(t / 2 + (a - 0.5) * Math.min(26, 6 + d * 0.5))]
      let c
      if (d < 1.5) c = p.top[0]
      else if (d < 2.5 + a * 4) c = p.top[1]
      else if (d < 4.5 + a * 7) c = p.top[2]
      else {
        const e = d + (a - 0.5) * 13,
          k = e < 24 ? 0 : e < 46 ? 1 : e < 72 ? 2 : e < 100 ? 3 : 4
        c =
          k < 4
            ? p.s[k][b > 0.7 ? 0 : b < 0.27 ? 2 : 1]
            : core[Math.min(3, Math.floor((e - 100) / 13))]
      }
      tex[j * T + t] = c
    }
  // 박힌 돌
  for (let i = 0; i < (T * depth) / 900; i++) {
    const x = Math.floor(hash(i + 0.21) * T),
      y = 20 + Math.floor(hash(i + 0.47) * (Math.min(D, 190) - 30)),
      rx = 3 + hash(i + 0.6) * 5,
      ry = 2 + hash(i + 0.8) * 3
    const s = P[landAt(x / 2)].s[Math.min(3, Math.floor(y / 48))]
    for (let b = -Math.ceil(ry); b <= ry; b++)
      for (let a = -Math.ceil(rx); a <= rx; a++) {
        const q = (a / rx) ** 2 + (b / ry) ** 2
        if (q > 1 || y + b < 0 || y + b >= D) continue
        tex[(y + b) * T + mod(x + a, T)] =
          q > 0.55 && a + b * 1.5 > 0 ? s[4] : a + b * 1.5 < -rx * 0.5 ? s[3] : s[0]
      }
  }
  return (dug = tex)
}

/* ---------- 땅 위의 것들 ---------- */
export function furnish() {
  shape()
  const out = [
    { u: -34, img: B.cabin(), id: "about", big: 1, smoke: [10, 39] },
    { u: 84, img: B.tower(), id: "game", big: 1, flag: [1, 60] },
    { u: -112, img: B.dome(), id: "site", big: 1 },
  ]
  const bank = {},
    sign = SIGN(),
    tuft = {}
  LANDS.forEach((L, i) => {
    const slots = Math.max(3, Math.floor(L.len / 38))
    bank[L.kind] = PROPS[L.kind].map((f, k) =>
      [f(0), k === 0 && L.kind === "wood" ? f(1) : null].filter(Boolean),
    )
    tuft[L.kind] = TUFT[L.kind]
    let q = 0,
      signed = false
    for (let s = 0; s < slots; s++) {
      const u = L.a + ((s + 0.5) * L.len) / slots + (hash(i * 9 + s) - 0.5) * 8
      if (out.some((o) => o.big && Math.abs(near(o.u, u)) < 40)) continue
      if (!signed) {
        signed = true
        out.push({ u, img: sign, id: "map", land: i })
        continue
      }
      const k = q % bank[L.kind].length,
        set = bank[L.kind][k],
        o = { u, img: set[s % set.length], id: "note", land: i, rank: q }
      if (L.kind === "wood" && k !== 1) o.sway = 1.4
      if (L.kind === "field") {
        if (k === 0) o.sails = [0, 30]
        if (k === 1) o.sway = 2.2
      }
      if (L.kind === "sea") {
        if (k === 0) o.lamp = [0, 42]
        if (k === 1) o.sway = 1.8
        if (k === 2) o.rock = 0.05
      }
      if (L.kind === "ember") {
        if (k === 0) o.lava = [0, 31]
        if (k === 1) o.fire = [0, 30]
      }
      out.push(o)
      q++
    }
    for (let s = 0; s < L.len / 13; s++) {
      const set = tuft[L.kind]
      out.push({
        u: L.a + hash(i * 31 + s + 0.3) * L.len,
        img: set[Math.floor(hash(i * 17 + s) * set.length)],
        id: "tuft",
        sway: L.kind === "wood" || L.kind === "field" ? 1.1 : 0,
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
      cx: canvas.getContext("2d"),
      host,
      opt,
      cam: 0,
      time: 0,
      bits: [],
      cache: new Map(),
      poses: new Map(),
      sky: hourSky(),
    })
    this.depth = opt.depth
    this.R = opt.radius || R0
    this.raw = soil(opt.depth)
    this.tex = new Uint32Array(this.raw.length)
    this.layer = document.createElement("canvas")
    this.things = furnish()
    this.size()
    this.setSky(this.sky, true)
  }
  size() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight,
      dpr = window.devicePixelRatio || 1
    const S = this.opt.scale(w, h)
    const P = Math.max(1, Math.round((S / 2) * dpr)) / dpr // 도트 하나의 크기. 화면 점에 딱 맞춘다
    this.S = S
    this.P = P
    this.K = S / P
    const W = (this.W = Math.ceil(w / P)),
      H = (this.H = Math.ceil(h / P)),
      K = this.K
    this.cv.width = W
    this.cv.height = H
    this.cv.style.width = W * P + "px"
    this.cv.style.height = H * P + "px"
    this.topY = Math.round(H * this.opt.top(w, h))
    this.X = Math.round(W / 2)
    this.Y = this.topY + this.R * K
    const n = W * H
    this.pt = new Int32Array(n)
    this.pr = new Float32Array(n)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x + 0.5 - this.X,
          dy = y + 0.5 - this.Y,
          r = Math.hypot(dx, dy) / K,
          o = y * W + x
        this.pt[o] = Math.floor(Math.atan2(dx, -dy) * this.R * 2)
        this.pr[o] = r > this.R + 12 ? 99 : r - this.R
      }
    this.img = this.cx.createImageData(W, H)
    this.buf = new Uint32Array(this.img.data.buffer)
    this.layer.width = W
    this.layer.height = H
    this.cache.clear()
    if (this.skyImg) this.paintSky()
  }
  setSky(name, now) {
    this.sky = name
    const [r, g, b] = SKIES[name].light
    LIGHT.r = r
    LIGHT.g = g
    LIGHT.b = b
    this.cache.clear()
    const memo = new Map()
    for (let i = 0; i < this.raw.length; i++) {
      const v = this.raw[i]
      let c = memo.get(v)
      if (c === undefined) {
        c = pack((v & 255) * r, ((v >> 8) & 255) * g, ((v >> 16) & 255) * b)
        memo.set(v, c)
      }
      this.tex[i] = c
    }
    const k = SKIES[name].light
    this.edge = pack(40 * k[0], 28 * k[1], 44 * k[2])
    if (this.skyImg && !now) {
      this.old = this.skyImg
      this.fade = 1
    }
    this.paintSky()
  }
  paintSky() {
    const { W, H, topY, K } = this,
      Q = SKIES[this.sky],
      c = document.createElement("canvas")
    c.width = W
    c.height = H
    const x = c.getContext("2d"),
      im = x.createImageData(W, H),
      b = new Uint32Array(im.data.buffer),
      C = Q.c.map(hex),
      N = 20,
      end = topY + 26 * K
    const steps = Array.from({ length: N + 1 }, (_, i) => {
      const f = (i / N) * (C.length - 1),
        k = Math.min(C.length - 2, Math.floor(f)),
        m = f - k
      return pack(...[0, 1, 2].map((j) => C[k][j] + (C[k + 1][j] - C[k][j]) * m))
    })
    for (let j = 0; j < H; j++) {
      const f = Math.min(0.9999, j / end) * N,
        k = Math.floor(f),
        m = f - k
      for (let i = 0; i < W; i++)
        b[j * W + i] = steps[k + (m > BAYER[(j & 3) * 4 + (i & 3)] ? 1 : 0)]
    }
    x.putImageData(im, 0, 0)
    const spots = [],
      disc = (a, b, r, col) => {
        spots.push([a, b, r + 4])
        x.fillStyle = col
        for (let j = -r; j <= r; j++) {
          const k = Math.round(Math.sqrt(r * r + r * 0.8 - j * j))
          x.fillRect(a - k, b + j, k * 2, 1)
        }
      }
    const small = this.host.clientWidth < 700,
      low = this.opt.lowSun?.(small) || 0
    const mx = Math.round(W * 0.76),
      y0 = Math.round((40 + low) * K)
    const halo = (a, b, r, col) => {
      x.globalAlpha = 0.16
      disc(a, b, Math.round(r * 1.5), col)
      disc(a, b, Math.round(r * 1.25), col)
      x.globalAlpha = 1
    }
    if (!this.opt.noSun) {
      if (this.sky === "day" || this.sky === "dawn") {
        const y = this.sky === "day" ? y0 : Math.round(topY - 58 * K),
          r = Math.round(14 * K)
        halo(mx, y, r, "#fff0b0")
        disc(mx, y, r, "#ffd873")
        disc(mx - Math.round(K), y - Math.round(K), Math.round(r * 0.86), "#ffe795")
      } else {
        const n = small ? 5 : 9,
          sp = Math.min(200 * K, W * 0.42)
        for (let i = 0; i < n; i++) {
          const q = i / (n - 1),
            r = Math.round((2 + (1 - Math.abs(q - 0.5) * 1.1) * 5) * K),
            a = Math.round(W * 0.72 + (q - 0.5) * sp),
            b = Math.round(y0 + (q - 0.5) ** 2 * 90 * K)
          halo(a, b, r, "#fff0b8")
          disc(a, b, r, "#e9cf93")
          disc(a - 1, b - 1, r - 1, "#fff0b8")
          if (r > 6) {
            x.fillStyle = "#ead79c"
            x.fillRect(a - Math.round(r * 0.4), b - 1, Math.round(r * 0.35), Math.round(r * 0.3))
            x.fillRect(
              a + Math.round(r * 0.2),
              b + Math.round(r * 0.25),
              Math.round(r * 0.3),
              Math.round(r * 0.2),
            )
          }
        }
      }
    }
    this.skyImg = c
    this.stars = Array.from({ length: Math.round((W * topY) / (240 * K * K)) }, (_, i) => [
      Math.floor(hash(i) * W),
      Math.floor(hash(i + 0.3) ** 1.3 * topY),
      hash(i + 0.7) * 6.3,
      hash(i + 0.55) > 0.9,
    ]).filter(
      ([a, b], i) =>
        hash(i + 0.9) < Q.stars && !spots.some(([p, q, r]) => Math.hypot(a - p, b - q) < r),
    )
    const [y1, y2] = this.opt.clouds
    this.clouds = Array.from({ length: Math.max(3, Math.round(W / (105 * K))) }, (_, i, a) => {
      const far = i % 2
      return {
        x: hash(i + 40) * (W + 120),
        y: (y1 + hash(i + 50) * (y2 - y1)) * topY,
        v: (far ? 1.2 : 2.4) * K,
        k: far ? 0.05 : 0.14,
        im: cloud(i + 3, ...Q.cloud),
        z: (far ? 0.55 : 0.85) * K,
      }
    }).sort((a, b) => a.z - b.z)
  }
  pose(key, f) {
    let s = this.poses.get(key)
    if (!s) this.poses.set(key, (s = f()))
    return s
  }
  // 행성 위 u 지점에 세운다. ox, oy는 그 물건 안에서의 자리
  put(img, u, { lift = 0, flip = false, sway = 0, tilt = 0, ox = 0, oy = 0 } = {}) {
    const d = near(u, this.cam),
      { K } = this
    if (Math.abs(d) * K > this.W * 0.8 + 60 || Math.abs(d) > this.R * 1.9) return
    const a = d / this.R,
      step = this.rush ? 0.05 : 0.025,
      aq = Math.round((a + tilt) / step),
      sq = Math.round(sway * 2)
    const key = img.id * 4 + (flip ? 1 : 0) + "|" + aq + "|" + sq + (this.rush ? "r" : "")
    let s = this.cache.get(key)
    if (!s) {
      if (this.cache.size > 2600) this.cache.clear()
      this.cache.set(key, (s = stamp(img, K, aq * step, flip, sq / 2)))
    }
    const [x, y] = this.at(u, ground(u) - R0 + lift + oy, ox)
    this.cx.drawImage(s.c, Math.round(x) + s.x, Math.round(y) + s.y)
  }
  at(u, h, ox = 0) {
    const a = near(u, this.cam) / this.R,
      r = (this.R + h) * this.K,
      c = Math.cos(a),
      s = Math.sin(a)
    return [this.X + s * r + c * ox * this.K, this.Y - c * r + s * ox * this.K]
  }
  puff(o) {
    if (this.bits.length < 260)
      this.bits.push({ vu: 0, vh: 0, g: 0, size: 1, grow: 0, life: 1, max: o.life || 1, ...o })
  }
  drawSky() {
    const { cx, W, K, time } = this
    cx.imageSmoothingEnabled = false
    cx.drawImage(this.skyImg, 0, 0)
    if (this.fade > 0) {
      cx.globalAlpha = this.fade
      cx.drawImage(this.old, 0, 0)
      cx.globalAlpha = 1
    }
    cx.fillStyle = "#fff5d6"
    for (const [x, y, p, big] of this.stars) {
      cx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.1 + p * 3)) ** 2
      cx.fillRect(x, y, 1, 1)
      if (big) {
        cx.globalAlpha *= 0.5
        cx.fillRect(x - 1, y, 3, 1)
        cx.fillRect(x, y - 1, 1, 3)
      }
    }
    cx.globalAlpha = 1
    for (const c of this.clouds) {
      const w = (c.im.width * c.z) / 2,
        h = (c.im.height * c.z) / 2
      cx.globalAlpha = c.k < 0.1 ? 0.7 : 1
      cx.drawImage(
        c.im,
        Math.round(mod(c.x + time * c.v - this.cam * c.k * K, W + w * 2) - w * 1.5),
        Math.round(c.y),
        Math.round(w),
        Math.round(h),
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
      this.put(o.img, o.u, { sway: o.sway ? gust * o.sway : 0, tilt, lift: tuft ? -3 : -1.5 })
      if (o.sails)
        this.put(SAILS, o.u, {
          ox: o.sails[0],
          oy: o.sails[1] - 1.5,
          tilt: mod(time * 0.7 + o.u, Math.PI / 2),
        })
      if (o.flag)
        this.put(FLAG[Math.floor(time * 11) & 7], o.u, { ox: o.flag[0], oy: o.flag[1] - 1.5 })
    }
  }
  beam(o) {
    const { cx } = this,
      q = this.time * 0.6 + o.u,
      len = Math.cos(q) * 95,
      [x, y] = this.at(o.u, ground(o.u) - R0 + o.lamp[1]),
      w = (5 + Math.abs(len) * 0.16) * this.K
    const a = near(o.u, this.cam) / this.R
    cx.save()
    cx.translate(x, y)
    cx.rotate(a)
    cx.fillStyle = "#ffe9a0"
    cx.globalAlpha = 0.22
    cx.beginPath()
    cx.moveTo(0, -3 * this.K)
    cx.lineTo(len * this.K, -w)
    cx.lineTo(len * this.K, w)
    cx.lineTo(0, 3 * this.K)
    cx.fill()
    cx.restore()
  }
  drawGround() {
    const { pt, pr, buf, tex, edge } = this,
      rot = Math.round(this.cam * 2),
      max = this.depth * 2 - 1
    for (let i = 0, n = buf.length; i < n; i++) {
      const r = pr[i]
      if (r === 99) {
        buf[i] = 0
        continue
      }
      let t = (pt[i] + rot) % T
      if (t < 0) t += T
      const d = FINE[t] - r
      buf[i] = d < 0 ? (d > -0.55 && !SOFT[t] ? edge : 0) : tex[Math.min(max, (d * 2) | 0) * T + t]
    }
    this.opt.melt?.(this)
    this.layer.getContext("2d").putImageData(this.img, 0, 0)
    this.cx.drawImage(this.layer, 0, 0)
  }
  drawBits() {
    const { cx, K } = this
    for (const b of this.bits) {
      const [x, y] = this.at(b.u, b.h),
        s = Math.max(1, Math.round(b.size * K))
      cx.globalAlpha = (b.a || 1) * Math.min(1, (b.life / b.max) * 1.8)
      cx.fillStyle = b.c
      if (s > 3) {
        cx.fillRect(Math.round(x - s / 2) + 1, Math.round(y - s / 2), s - 2, s)
        cx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2) + 1, s, s - 2)
      } else cx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s)
    }
    cx.globalAlpha = 1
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
            size: 2,
            grow: 1.5,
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
            size: 1.2,
            life: 1.2,
            c: Math.random() < 0.5 ? "#ffb13d" : "#ff7a2e",
          })
        if (o.fire && rnd < dt * 7)
          this.puff({
            u: u + (Math.random() - 0.5) * 5,
            h: h + w[1],
            vu: 1,
            vh: 16,
            size: 1.4,
            grow: -0.8,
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
          size: 0.8,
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
      b.size = Math.max(0.5, b.size + b.grow * dt)
      if (b.life <= 0 || (b.g && b.vh < 0 && b.h < ground(b.u) - R0 - 1)) this.bits.splice(i, 1)
    }
  }
}

/* ---------- 걷는 것들 ---------- */
const Q = (v, n) => Math.floor(mod(v, 1) * n) / n
export class Walker {
  constructor(u, kind, stride) {
    Object.assign(this, {
      u,
      kind,
      stride,
      v: 0,
      want: 0,
      dir: 1,
      p: 0,
      idle: hash(u) * 3,
      amp: 0,
      hop: 0,
      dig: -1,
      blinkAt: 2 + hash(u) * 3,
    })
  }
  step(dt, ease = 9) {
    this.v += (this.want - this.v) * Math.min(1, dt * ease)
    if (Math.abs(this.v) < 0.4 && !this.want) this.v = 0
    this.u += this.v * dt
    if (Math.abs(this.v) > 3) this.dir = Math.sign(this.v)
    const sp = Math.abs(this.v),
      top = this.kind === "kid" ? 48 : 34
    const before = this.p
    this.p += Math.min(sp / this.stride, 3.7) * dt
    this.amp += (Math.min(1.15, sp / top) - this.amp) * Math.min(1, dt * 10)
    if (this.amp < 0.04) this.amp = 0
    if (!still.matches) this.idle += dt * 0.55
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt * 1.9)
    this.blinkAt -= still.matches ? 0 : dt
    if (this.blinkAt < -0.13) this.blinkAt = 1.6 + Math.random() * 3.4
    return Math.floor(before * 2) !== Math.floor(this.p * 2) && this.amp > 0.5 // 발이 땅에 닿은 순간
  }
  draw(w, more = {}) {
    const amp = Math.round(this.amp * 3) / 3,
      blink = this.blinkAt < 0,
      moving = amp > 0
    const p = moving ? Q(this.p, 16) : 0,
      t = moving ? p : Q(this.idle, 12),
      dig = this.dig >= 0 ? Math.floor(this.dig * 18) / 18 : -1
    const o = dig >= 0 ? { t: 0, dig } : { p, amp, t, blink }
    const img = w.pose([this.kind, p, amp, t, blink, dig].join(), () =>
      this.kind === "kid" ? kid(o) : beast(BEASTS[this.kind], o),
    )
    w.put(img, this.u, {
      flip: this.dir < 0,
      lift: -1 + (this.hop > 0 ? Math.sin(this.hop * Math.PI) * 11 : 0),
      ...more,
    })
  }
}
// 따라다니는 호랑이
export function follow(cub, me, dt) {
  const d = near(me.u - me.dir * 25, cub.u),
    far = Math.abs(d)
  cub.want = far > 5 ? Math.sign(d) * Math.min(Math.max(30, Math.abs(me.v) * 1.05), far * 3.2) : 0
  cub.step(dt, 7)
  if (!cub.want && !cub.v) cub.dir = me.dir
}
