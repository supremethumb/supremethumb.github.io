// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 노트 화면: 머리에는 그 노트가 묻힌 자리의 지평선, 발치에는 읽은 만큼 걷는 길
import {
  World,
  Walker,
  follow,
  LANDS,
  noteU,
  near,
  landAt,
  ground,
  R0,
  still,
  BAYER,
} from "./world"
import { SIGN, FLAG } from "./sprites"
import { landOfSlug } from "./notes"

const PAGE = "rgb(29,23,36)" // --pl-page와 같은 색
export function startNote(box, slug) {
  const known = landOfSlug(slug),
    land = known < 0 ? 4 : known,
    L = LANDS[land]
  const u = slug.startsWith("00_lab/projects/turning-lands")
    ? 58
    : slug.startsWith("00_lab")
      ? -86
      : known < 0
        ? -8
        : noteU(slug, land)
  document.body.dataset.land = L.key
  const off = new AbortController(),
    on = (t, e, f, o = {}) => t.addEventListener(e, f, { ...o, signal: off.signal })
  const label = box.querySelector(".pl-where")
  label.textContent = `${L.land}, ${L.name}`
  label.hidden = known < 0
  on(box.querySelector("a"), "click", () => {
    try {
      sessionStorage.setItem("planet-at", known < 0 ? String(u) : slug)
    } catch {}
  })

  let fog = null
  const w = new World(box.querySelector("canvas"), box, {
    depth: 46,
    flat: true,
    clouds: [0.12, 0.42],
    noSun: false,
    scale: (a) => Math.max(2, Math.ceil(a / 1300)),
    top: (a) => (a < 700 ? 0.6 : 0.62),
    lowSun: () => -24,
    // 흙이 글 읽는 바탕색으로 녹아든다
    melt(w) {
      const n = 7,
        y = Math.round(w.H - n * w.C)
      if (fog?.width !== w.W || fog.C !== w.C) {
        fog = document.createElement("canvas")
        fog.width = w.W
        fog.height = Math.ceil(n * w.C)
        fog.C = w.C
        const x = fog.getContext("2d"),
          s = Math.ceil(w.C)
        x.fillStyle = PAGE
        for (let j = 0; j < n; j++)
          for (let i = 0; i * w.C < w.W; i++)
            if (j === n - 1 || (j + 0.5) / (n - 1) > BAYER[(j & 3) * 4 + (i & 3)])
              x.fillRect(Math.round(i * w.C), Math.round(j * w.C), s, s)
      }
      w.cx.drawImage(fog, 0, y)
    },
  })
  const me = new Walker(u, "kid"),
    cub = new Walker(u - 30, "tiger")
  const pet = L.pet === "tiger" ? null : Object.assign(new Walker(u + 62, L.pet), { wait: 1 })
  w.cam = u
  let rest = 2.5
  function top(dt) {
    w.ambient(dt)
    if (!still.matches && (rest -= dt) < 0) {
      me.want = me.want ? 0 : (me.u > u ? -1 : 1) * 26
      rest = me.want ? 1.1 : 3 + Math.random() * 4
    }
    me.step(dt, 7)
    follow(cub, me, dt)
    if (pet) {
      if (!still.matches && (pet.wait -= dt) < 0) {
        pet.want = pet.want ? 0 : (near(u + 62, pet.u) > 0 ? 1 : -1) * 14
        pet.wait = 1 + Math.random() * 3
      }
      pet.step(dt, 5)
    }
    w.drawSky()
    w.drawThings(false)
    w.drawGround()
    pet?.draw(w)
    cub.draw(w)
    me.draw(w)
    w.drawThings(true)
    w.drawBits()
  }

  /* 읽은 만큼 걷는 길 */
  const path = document.getElementById("pl-path"),
    article = document.querySelector(".center article")
  let road = null,
    goal = 0,
    walker = new Walker(0, "kid"),
    pup = new Walker(-30, "tiger"),
    len = 100,
    done = false,
    quiet = 0
  const measure = () => {
    if (!article) return 0
    const r = article.getBoundingClientRect(),
      all = r.height - innerHeight * 0.7
    return all < innerHeight * 0.4
      ? -1
      : Math.max(0, Math.min(1, (innerHeight * 0.3 - r.top) / all))
  }
  function layRoad() {
    const s = measure() < 0
    path.hidden = s
    if (s) {
      road = null
      return
    }
    // 언덕 위에서 뛰어올라도 머리가 잘리지 않을 만큼 높이를 둔다
    const S = Math.max(1.5, Math.ceil(path.clientWidth / 650) / 2)
    path.style.height = 72 * S + "px"
    // 바닥글과 동의 창이 길에 가리지 않게 비켜 설 높이
    document.documentElement.style.setProperty("--pl-path-height", 72 * S + "px")
    road = new World(path.querySelector("canvas"), path, {
      depth: 14,
      flat: true,
      clouds: [0, 0],
      noSun: true,
      scale: () => S,
      rim: "#6a5876",
      top: () => 0.875,
    })
    road.setSky("day", true)
    road.things = []
    const mid = L.a + L.len / 2
    len = road.W / road.K / 2 - 34
    road.cam = mid
    road.mid = mid
    walker.u = mid - len + measure() * len * 2
    pup.u = walker.u - 30
  }
  function foot(dt) {
    goal = road.mid - len + measure() * len * 2
    const d = goal - walker.u,
      far = Math.abs(d)
    if (still.matches) walker.u = goal
    walker.want =
      far > 1.5 ? Math.sign(d) * Math.min(Math.max(56, far * 2), Math.max(8, far * 4)) : 0
    walker.step(dt)
    follow(pup, walker, dt)
    quiet = walker.v || pup.v || walker.hop ? 0 : quiet + dt
    path.classList.toggle("on", scrollY > 160)
    const end = measure() > 0.985
    if (end && !done) {
      walker.hop = pup.hop = 1
    }
    done = end
    road.time += still.matches ? 0 : dt
    if (quiet > 6 && road.time % 0.25 > dt) return // 멈춰 있을 때는 드물게 그린다
    road.cx.clearRect(0, 0, road.W, road.H)
    road.drawGround()
    road.put(sign, road.mid + len + 16)
    if (done && road.frame(road.mid + len + 16, ground(road.mid + len + 16) - R0))
      road.wave(FLAG, -1, -14, (i) => Math.sin(i * 0.8 - road.time * 6) * Math.min(0.9, i * 0.16))
    road.home()
    pup.draw(road)
    walker.draw(road)
  }
  const sign = SIGN()
  layRoad()
  let prev = 0,
    raf = 0,
    seen = true,
    width = innerWidth
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
  })
  io.observe(box)
  const ro = new ResizeObserver(() => {
    if (box.clientWidth !== width) {
      width = box.clientWidth
      w.size()
      layRoad()
    }
  })
  ro.observe(box)
  width = box.clientWidth
  const settle = setTimeout(() => {
    if (!road && measure() >= 0) layRoad()
  }, 1500)
  const frame = (t) => {
    const dt = Math.min(0.05, (t - prev) / 1000 || 0)
    prev = t
    if (seen) top(dt)
    if (road && scrollY > 120) foot(dt)
    else path.classList.remove("on")
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => {
    cancelAnimationFrame(raf)
    clearTimeout(settle)
    io.disconnect()
    ro.disconnect()
    off.abort()
  }
}
