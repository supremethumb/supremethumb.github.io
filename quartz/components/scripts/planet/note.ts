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
  CELL,
  TICK,
  PACE,
  snap,
} from "./world"
import { SIGN, FLAG, compose, wave } from "./sprites"
import { landOfSlug } from "./notes"

const PAGE = "rgb(29,23,36)" // --pl-page와 같은 색
// 아래로 갈수록 바탕색 칸이 촘촘해지는 띠
function dither(w, y, n) {
  w.cx.fillStyle = PAGE
  for (let j = 0; j < n; j++)
    for (let i = 0; i < w.W; i++)
      if (j === n - 1 || (j + 0.5) / (n - 1) > BAYER[(j & 3) * 4 + (i & 3)])
        w.cx.fillRect(i, y + j, 1, 1)
}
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

  const w = new World(box.querySelector("canvas"), box, {
    flat: true,
    clouds: [0.12, 0.42],
    noSun: false,
    scale: (a) => Math.max(2, Math.ceil(a / 1300)),
    top: () => 0.66,
    lowSun: () => -20,
    ridge: 0.62,
    // 흙이 글 읽는 바탕색으로 녹아든다
    melt: (w) => dither(w, w.H - 7, 7),
  })
  const me = new Walker(u, "kid"),
    cub = new Walker(u - 30, "tiger")
  const pet = L.pet === "tiger" ? null : Object.assign(new Walker(u + 62, L.pet), { wait: 1 })
  w.cam = me.u
  let rest = 2.5
  function top(dt) {
    w.ambient(dt)
    if (!still.matches && (rest -= dt) < 0) {
      me.want = me.want ? 0 : ((me.u > u ? -1 : 1) * PACE) / 2
      rest = me.want ? 1.2 : 3 + Math.random() * 4
    }
    me.step(dt)
    follow(cub, me, dt)
    if (pet) {
      if (!still.matches && (pet.wait -= dt) < 0) {
        pet.want = pet.want ? 0 : ((near(u + 62, pet.u) > 0 ? 1 : -1) * PACE) / 3
        pet.wait = 1 + Math.random() * 3
      }
      pet.step(dt)
    }
    // 화면을 내리면 먼 산과 하늘이 덜 움직여 뒤로 물러나 보인다
    w.sink = Math.min(16, Math.floor(Math.max(0, scrollY) / w.P / 4))
    w.drawSky()
    w.castAll()
    for (const b of [me, cub, pet]) if (b) w.cast(b.u, 6, b.row + 1)
    w.drawGround()
    w.drawThings(false)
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
    const phone = path.clientWidth <= 800,
      S = phone ? 1 : Math.max(1.5, Math.ceil(path.clientWidth / 650) / 2)
    path.style.height = 72 * S + "px"
    // 바닥글과 동의 창이 길에 가리지 않게 비켜 설 높이
    document.documentElement.style.setProperty("--pl-path-height", 72 * S + "px")
    road = new World(path.querySelector("canvas"), path, {
      flat: true,
      clouds: [0, 0],
      noSun: true,
      ridge: 0,
      scale: () => S,
      rim: "#6a5876",
      top: () => 0.82,
    })
    road.plate = phone
    road.setSky("day", true)
    road.things = []
    const mid = snap(L.a + L.len / 2)
    len = road.W / road.K / 2 - 34
    road.cam = mid
    road.mid = mid
    walker.u = snap(mid - len + measure() * len * 2)
    pup.u = snap(walker.u - 34)
  }
  function foot(dt) {
    goal = snap(road.mid - len + measure() * len * 2)
    const far = Math.round(Math.abs(goal - walker.u) / CELL)
    if (still.matches) walker.u = goal
    // 한 칸 차이로 앞뒤로 떨지 않게, 두 칸 넘게 벌어지면 걷기 시작한다
    walker.want =
      far > 2 || (walker.want && far)
        ? Math.sign(goal - walker.u) * Math.min(6, Math.max(1, Math.ceil(far / 8))) * PACE
        : 0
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
    if (quiet > 6 && Math.floor(road.time / TICK) % 6) return // 멈춰 있을 때는 드물게 그린다
    road.cx.clearRect(0, 0, road.W, road.H)
    // 좁은 화면에서는 글과 겹치지 않게 뒤를 바탕색으로 받친다
    if (road.plate) {
      dither(road, 6, 7)
      road.cx.fillRect(0, 13, road.W, road.H)
    }
    road.cast(road.mid + len + 16, 6, 1)
    road.cast(walker.u, 6, 5)
    road.cast(pup.u, 6, 4)
    road.drawGround()
    const n = Math.floor(road.time * 7) % 4
    road.put(done ? flags[n] : sign, road.mid + len + 16)
    pup.draw(road)
    walker.draw(road)
  }
  const sign = SIGN(),
    flags = [0, 1, 2, 3].map((n) =>
      compose([
        [wave(FLAG, (i) => Math.sin((i / 4 - n / 4) * Math.PI * 2) * Math.min(1, i / 3)), -1, -20],
        [sign, -Math.floor(sign.w / 2), -sign.h + 1],
      ]),
    )
  layRoad()
  let prev = 0,
    debt = 0,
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
    debt = Math.min(TICK * 3, debt + (t - prev) / 1000 || 0)
    prev = t
    for (; debt >= TICK; debt -= TICK) {
      if (seen) top(TICK)
      if (road && scrollY > 120) foot(TICK)
      else path.classList.remove("on")
    }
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
