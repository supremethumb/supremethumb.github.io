// @ts-nocheck: 작은 캔버스 그림 코드라 타입을 붙이지 않는다
// 홈: 노트를 묻어 둔 작은 행성을 걸어 다닌다
import {
  World,
  Walker,
  follow,
  LANDS,
  SKIES,
  R0,
  near,
  hash,
  landAt,
  ground,
  noteU,
  still,
  CELL,
  TICK,
  PACE,
  ROW,
  snap,
  strHash,
} from "./world"
import { FOLDERS, MOC, readNotes } from "./notes"
import { GEM } from "./sprites"

const PLACES = {
  about: {
    title: "소개",
    sub: "이 행성을 가꾸는 사람",
    text: "검색과 서비스 경험을 기획하고, AI와 함께 직접 만들어 보는 IT 서비스 기획자입니다.",
    slug: "about",
    go: "소개 읽기",
  },
  game: {
    title: "오행 타워디펜스",
    sub: "만든 것, 개발 중",
    text: "음양오행의 합·충을 전투 규칙으로 쓴 픽셀 타워디펜스입니다. 만들며 뒤집은 결정을 열 편의 기록으로 남겼습니다.",
    slug: "00_lab/projects/turning-lands/",
    go: "제작 기록 보기",
  },
  site: {
    title: "Supreme Note",
    sub: "만든 것, 운영 중",
    text: "공부한 노트를 서로 이어 만든 이 사이트입니다. 어떻게 만들었는지 적어 두었습니다.",
    slug: "00_lab/projects/supreme-note/",
    go: "만든 과정 보기",
  },
}
const DRIFT = 6 // 아이가 이만큼 벗어나야 화면이 따라간다
const url = (slug) => "./" + slug.split("/").map(encodeURIComponent).join("/")

export function startHome(hero, index) {
  const NOTES = readNotes(index)
  const $ = (id) => document.getElementById("pl-" + id)
  const off = new AbortController(),
    on = (t, e, f, o = {}) => t.addEventListener(e, f, { ...o, signal: off.signal })
  const counts = LANDS.map((_, i) => NOTES.filter((n) => n.land === i).length)
  const total = NOTES.length.toLocaleString()
  hero.querySelectorAll("[data-total]").forEach((e) => (e.textContent = total))

  const w = new World($("world"), hero, {
    clouds: [0.4, 0.74],
    scale: (a, b) => (a < 700 ? 2 : Math.max(2, Math.round(Math.min(a / 460, b / 290)))),
    top: (a) => (a < 700 ? 0.62 : 0.63),
    lowSun: (small) => (small ? 92 : 0),
  })
  const { things } = w,
    cv = w.cv
  // 자주 이어진 노트일수록 땅 위로 나와 있다
  const best = LANDS.map((_, i) =>
    NOTES.map((n, k) => k)
      .filter((k) => NOTES[k].land === i && !NOTES[k].slug.includes("_moc"))
      .sort((a, b) => NOTES[b].deg - NOTES[a].deg),
  )
  const gems = NOTES.map((n, i) => ({
    u: noteU(n.slug, n.land),
    d: 13 + (1 - Math.sqrt(strHash(n.slug + "~"))) * 137 * (n.deg > 30 ? 0.5 : 1),
    p: Math.floor(hash(i * 3.1) * 60),
  }))
  for (const o of things) {
    if (o.id === "note") {
      const k = best[o.land][o.rank]
      if (k === undefined) {
        o.id = "tree"
        continue
      }
      o.note = k
      o.title = NOTES[k].title
      gems[k].up = o
    } else if (o.id === "map")
      Object.assign(o, {
        title: LANDS[o.land].name + " 지도",
        sub: `노트 ${counts[o.land].toLocaleString()}개`,
        text: `${LANDS[o.land].land}에 묻힌 노트를 주제별로 모아 둔 안내판입니다.`,
        slug: MOC[o.land],
        go: "지도 펼치기",
      })
    else if (PLACES[o.id]) Object.assign(o, PLACES[o.id])
  }

  const me = new Walker(24, "kid"),
    cub = new Walker(-6, "tiger")
  const herd = LANDS.flatMap((L) =>
    L.pet === "tiger"
      ? []
      : [0.3, 0.7].map((k) =>
          Object.assign(new Walker(L.a + L.len * k, L.pet), {
            home: L.a + L.len * k,
            wait: hash(L.a + k) * 4,
          }),
        ),
  )
  let goal = null,
    then = null,
    fast = false,
    digging = null,
    hover = -1,
    tagged = null,
    lastLand = -1
  const keys = { l: false, r: false }
  let found = new Set()
  try {
    found = new Set(JSON.parse(localStorage.getItem("planet-found") || "[]"))
  } catch {}
  // 노트에서 돌아오면 그 노트 자리에 선다
  let back = null
  try {
    back = sessionStorage.getItem("planet-at")
    sessionStorage.removeItem("planet-at")
  } catch {}
  if (back) {
    const n = NOTES.findIndex((x) => x.slug === back)
    const u = n >= 0 ? (gems[n].up ? gems[n].up.u - 20 : gems[n].u) : Number(back)
    if (Number.isFinite(u)) {
      me.u = snap(u)
      cub.u = snap(u - 30)
    }
  }
  w.cam = me.u
  const narrow = matchMedia("(max-width: 699px)")
  const gemArt = LANDS.map((L) => GEM(L.gem, L.top[1]))

  function draw() {
    const { cx, W, H, K, time } = w,
      hole = w.hole,
      beat = Math.floor(time * 6)
    w.drawSky()
    w.castAll()
    for (const b of [...herd, cub, me])
      if (!b.depth) w.cast(b.u, b === me ? 7 : 6, b.row + (b.row < 7 ? 1 : 0))
    w.drawGround()
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i]
      g.x = null
      if (Math.abs(near(g.u, w.cam)) * K > W * 0.8) continue
      const [fx, fy] = w.at(g.u, -g.d),
        x = Math.round(fx),
        y = Math.round(fy)
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      // 이미 파낸 자리에는 보석이 남지 않는다
      if (hole && Math.abs(near(g.u, hole.u)) < 10 * CELL && g.d < (hole.depth + 1) * CELL) continue
      g.x = x
      g.y = y
      const got = found.has(NOTES[i].slug),
        aim = i === hover || digging?.k === i,
        k = (beat + g.p) % 60
      cx.fillStyle = got ? "#fffbe0" : LANDS[NOTES[i].land].gem
      // 반짝임은 어두움, 밝음, 십자 세 장이다
      cx.globalAlpha = got || aim || k > 48 ? 1 : 0.45
      cx.fillRect(x, y, 1, 1)
      if (aim || k > 57) {
        cx.fillRect(x - 1, y, 3, 1)
        cx.fillRect(x, y - 1, 1, 3)
      }
    }
    cx.globalAlpha = 1
    w.drawThings(false)
    for (const h of herd) h.draw(w)
    cub.draw(w)
    me.draw(w)
    if (digging?.phase === "get") {
      const t = digging.t
      w.put(gemArt[NOTES[digging.k].land], me.u, {
        lift: 13 + Math.min(4, t) - me.row - me.depth,
      })
    }
    w.drawThings(true)
    w.drawBits()
  }

  // 구덩이 안팎으로 흙을 튀긴다
  function spray(n, h, colors, up = 40) {
    for (let i = 0; i < n; i++)
      w.puff({
        u: me.u + (Math.random() - 0.5) * 12,
        h,
        vu: (Math.random() - 0.5) * 60,
        vh: up * (0.6 + Math.random() * 0.8),
        g: 170,
        size: Math.random() < 0.3 ? 2 : 1,
        life: 0.8,
        floor: h - 4,
        c: colors[Math.floor(Math.random() * colors.length)],
      })
  }
  /* 땅 파기: 삽질 한 번에 몇 칸씩, 노트가 묻힌 깊이까지 굴이 내려간다 */
  function digTick() {
    const d = digging,
      L = LANDS[NOTES[d.k].land],
      feet = () => ground(me.u) - R0 - (me.row + me.depth) * CELL
    me.want = 0
    d.t++
    if (d.phase === "down") {
      const s = (d.t - 1) % 5
      if (s === 0) me.act = "up"
      if (s === 2) {
        me.act = "hit"
        d.next = Math.min(d.goal, me.depth + d.bite)
        w.hole.depth = me.row + d.next
        w.jolt = 1
        spray(9, feet(), me.depth < 6 ? [L.top[1], L.top[2], L.soil] : [L.soil, "#43304a"])
      }
      if (s === 3) me.depth = Math.ceil((me.depth + d.next) / 2)
      if (s === 4) {
        me.depth = d.next
        if (d.next === d.goal) Object.assign(d, { phase: "get", t: 0 })
      }
    } else if (d.phase === "get") {
      me.act = "get"
      if (d.t === 1) {
        spray(12, feet() + 26, [L.gem, "#fffbe0"], 26)
        cub.hop = 1
      }
      if (d.t === 13) openNote(d.k, "땅에서 캔 노트")
    } else {
      // 올라오는 만큼 흙이 다시 메워진다
      me.act = null
      me.depth = Math.max(0, me.depth - Math.max(2, d.climb))
      w.hole.depth = me.row + me.depth
      if (!me.depth) {
        w.hole = null
        digging = null
        me.hop = 4
        d.after?.()
      }
    }
  }
  function climb(after) {
    if (!digging || digging.phase === "down") return
    digging.after = after
    if (digging.phase === "up") return
    Object.assign(digging, { phase: "up", climb: Math.ceil(me.depth / 12) })
  }

  function tick(dt) {
    w.ambient(dt)
    if (digging && (keys.l || keys.r) && digging.phase === "get" && digging.t > 13) closeCard()
    if (digging) digTick()
    else if (keys.l || keys.r) {
      me.want = ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * PACE
      goal = then = null
    } else if (goal != null) {
      if (still.matches) {
        me.u = snap(goal)
        w.cam = me.u
      }
      const d = near(snap(goal), me.u) / CELL,
        far = Math.round(Math.abs(d))
      if (!far) {
        me.want = 0
        goal = null
        const f = then
        then = null
        f?.()
      } else
        me.want = Math.sign(d) * (fast ? Math.min(6, Math.max(1, Math.ceil(far / 8))) : 1) * PACE
    } else me.want = 0
    if (me.step(dt))
      for (let i = 0; i < 2; i++)
        w.puff({
          u: me.u - me.dir * (6 + i * 4),
          h: ground(me.u) - R0 - (ROW.kid - 1 - i) * CELL,
          vu: -me.dir * 8,
          vh: 5,
          life: 0.3,
          c: LANDS[landAt(me.u)].top[0],
        })
    follow(cub, me, dt)
    for (const h of herd) {
      if (!still.matches && (h.wait -= dt) < 0) {
        if (h.want) {
          h.want = 0
          h.wait = 1.5 + Math.random() * 4
        } else {
          h.want =
            ((Math.abs(near(h.home, h.u)) > 26
              ? Math.sign(near(h.home, h.u))
              : Math.random() < 0.5
                ? -1
                : 1) *
              PACE) /
            3
          h.wait = 1 + Math.random() * 2
        }
      }
      // 굴 앞에서는 비켜선다
      if (w.hole && Math.abs(near(h.u, w.hole.u)) < 17 * CELL)
        h.want = (Math.sign(near(h.u, w.hole.u)) || 1) * PACE
      else if (Math.abs(h.want) === PACE) h.want = 0
      h.step(dt)
    }
    // 화면은 아이가 가운데 칸들을 벗어날 때만 한 칸씩 밀린다. 팔 때는 굴이 곧게 서도록 가운데로 맞춘다
    const off = Math.round(near(me.u, snap(w.cam)) / CELL),
      room = digging ? 0 : DRIFT,
      over = Math.abs(off) - room
    if (over > 0) w.cam = snap(w.cam) + Math.sign(off) * (digging ? 1 : over) * CELL
    // 굴이 깊어지면 화면도 따라 내려간다. 좁은 화면에서는 카드 위로 아이가 보이게 더 내려간다
    const low = narrow.matches && !$("card").hidden && digging,
      depth = me.depth + me.row,
      sight = Math.round(low ? w.topY + depth - w.H * 0.34 : me.depth - w.H * 0.07),
      aim = me.depth ? Math.max(0, Math.min(w.deep, sight)) : 0,
      gap = aim - w.vy
    if (gap) {
      w.vy += Math.sign(gap) * Math.min(Math.abs(gap), Math.max(1, Math.ceil(Math.abs(gap) / 6)))
      $("say").style.transform = `translateY(${-w.vy * w.P}px)`
      $("say").classList.toggle("away", w.vy > 4) // 메뉴 글자와 겹치기 전에 비켜 준다
    }
    w.sink = Math.min(24, Math.floor(Math.max(0, scrollY) / w.P / 6))

    let hit = null,
      hd = 24
    for (const o of things) {
      if (!o.title || digging) continue
      const d = Math.abs(near(o.u, me.u)) - (o.big ? 8 : 0)
      if (d < hd) {
        hit = o
        hd = d
      }
    }
    if (hit !== tagged) {
      tagged = hit
      $("tag").classList.toggle("on", !!hit)
      $("tag").tabIndex = hit ? 0 : -1
      if (hit) $("tagname").textContent = hit.title
    }
    if (tagged) {
      const [x, y] = w.at(
          tagged.u,
          // 이름표가 아이 얼굴을 가리지 않게 머리 위로 띄운다
          ground(tagged.u) -
            R0 +
            Math.max(
              36,
              tagged.img.h * CELL + (tagged.sails || tagged.flag || tagged.fire ? 14 : 4),
            ),
        ),
        half = $("tag").offsetWidth / 2 + 8
      $("tag").style.transform =
        `translate(${Math.max(half, Math.min(hero.clientWidth - half, Math.round(x) * w.P))}px,${Math.round(y) * w.P}px) translate(-50%,-100%)`
    }
    const li = landAt(me.u)
    if (li !== lastLand) {
      lastLand = li
      $("lands")
        .querySelectorAll("button")
        .forEach((b, i) => b.setAttribute("aria-current", String(i === li)))
      $("here").textContent = `${LANDS[li].land}, ${LANDS[li].name}`
    }
  }

  /* 카드 */
  // 노트 요약은 카드를 처음 열 때 한 번만 받는다
  let gists
  const gistOf = (slug) => {
    gists ??= fetch("./static/noteGists.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`noteGists ${r.status}`))))
      .catch((err) => {
        gists = undefined
        throw err
      })
    return gists.then((all) => all[slug] ?? "")
  }
  let opened = 0
  function openCard(o) {
    opened++
    $("c-sub").textContent = o.sub
    $("c-title").textContent = o.title
    $("c-text").textContent = o.text || ""
    $("c-go").setAttribute("href", url(o.slug))
    $("c-go").textContent = o.go
    const links = o.links || []
    $("c-more").hidden = !links.length
    $("c-links").replaceChildren(
      ...links.map((k) => {
        const b = document.createElement("button")
        b.type = "button"
        b.textContent = NOTES[k].title
        b.onclick = () => visit(k)
        return b
      }),
    )
    const c = $("card")
    c.hidden = true
    void c.offsetWidth
    c.hidden = false
    c.scrollTop = 0
  }
  const closeCard = () => {
    $("card").hidden = true
    if (digging?.phase === "get" && digging.t >= 13) climb()
  }
  function openNote(k, how) {
    const n = NOTES[k]
    found.add(n.slug)
    save()
    const turn = opened + 1
    openCard({
      sub: `${how}, ${LANDS[n.land].name}`,
      title: n.title,
      slug: n.slug,
      go: "노트 읽기",
      links: n.near,
    })
    gistOf(n.slug)
      .then((text) => {
        if (turn === opened) $("c-text").textContent = text
      })
      .catch((err) => console.error(err))
  }
  const openThing = (o) =>
    o.note !== undefined ? openNote(o.note, "땅 위에서 만난 노트") : openCard(o)
  function save() {
    $("count").textContent = found.size.toLocaleString()
    try {
      localStorage.setItem("planet-found", JSON.stringify([...found]))
    } catch {}
  }
  function walk(u, f, quick) {
    // 아직 굴 안이면 올라온 다음에 걷는다
    if (digging) return climb(() => walk(u, f, quick))
    goal = me.u + near(u, me.u)
    then = f || null
    fast = !!quick || Math.abs(goal - me.u) > 220
  }
  function meet(o, quick) {
    closeCard()
    const s = Math.sign(near(o.u, me.u)) || 1
    walk(
      o.u - s * (o.big ? 28 : 24),
      () => {
        me.dir = s
        openThing(o)
      },
      quick,
    )
  }
  function visit(k) {
    const o = gems[k].up
    if (o) meet(o, true)
    else {
      closeCard()
      walk(gems[k].u, () => digAt(k), true)
    }
  }
  function digAt(k) {
    if (digging) return
    closeCard()
    goal = null
    if (still.matches) return openNote(k, "땅에서 캔 노트")
    // 발밑이 노트가 묻힌 깊이에 닿을 때까지
    const deep = Math.max(4, Math.round(gems[k].d / CELL) - me.row),
      swings = Math.max(2, Math.min(9, Math.round(deep / 5)))
    me.want = 0
    digging = { k, t: 0, phase: "down", goal: deep, bite: Math.ceil(deep / swings) }
    w.hole = { u: me.u, depth: 0 }
  }
  // 가까이 묻힌 노트 하나를 골라 그 자리로 가서 판다
  function dig() {
    if (digging) {
      if (digging.phase === "get" && digging.t > 13) {
        closeCard()
        climb(dig)
      }
      return
    }
    const li = landAt(me.u),
      pool = gems
        .map((g, i) => ({ i, far: Math.abs(near(g.u, me.u)) }))
        .filter(({ i }) => !gems[i].up && NOTES[i].land === li)
        .sort((a, b) => a.far - b.far),
      fresh = pool.filter(({ i }) => !found.has(NOTES[i].slug)),
      from = fresh.length ? fresh : pool,
      close = from.filter((q) => q.far < 45),
      // 굴이 내려가는 맛이 나도록 되도록 깊이 묻힌 것을 고른다
      deep = close.filter(({ i }) => gems[i].d > 44),
      any = deep.length ? deep : close.length ? close : from.slice(0, 1)
    if (!any.length) return
    const { i } = any[Math.floor(Math.random() * any.length)]
    closeCard()
    walk(gems[i].u, () => digAt(i))
  }

  /* 조작 */
  function pick(e) {
    const r = cv.getBoundingClientRect(),
      x = (e.clientX - r.left) / w.P,
      y = (e.clientY - r.top) / w.P + w.vy,
      dx = x - w.X,
      dy = y - w.Y,
      h = Math.hypot(dx, dy) / w.K - R0,
      u = w.eye + Math.atan2(dx, -dy) * R0
    const g = ground(u) - R0
    for (const b of [...herd, cub])
      if (Math.abs(near(b.u, u)) < 13 && h > g - 8 && h < g + 20) return { pet: b }
    let hit = null,
      hd = 99
    for (const o of things) {
      if (!o.title) continue
      const d = Math.abs(near(o.u, u)) * (1 + h / R0)
      if (
        d < (o.img.w * CELL) / 2 &&
        d < hd &&
        h > g - 3 &&
        h < ground(o.u) - R0 + o.img.h * CELL + 2
      ) {
        hit = o
        hd = d
      }
    }
    if (hit) return { thing: hit }
    if (h < g - 16) {
      let k = -1,
        bd = 6 * w.K
      gems.forEach((q, i) => {
        if (q.x == null) return
        const d = Math.hypot(q.x - x, q.y + w.vy - y)
        if (d < bd) {
          bd = d
          k = i
        }
      })
      if (k >= 0) return { gem: k }
    }
    return { u, floor: h < g + 45 }
  }
  on(cv, "click", (e) => {
    const p = pick(e)
    if (p.pet) p.pet.hop ||= 1
    else if (p.thing) meet(p.thing)
    else if (p.gem !== undefined) {
      closeCard()
      walk(gems[p.gem].u, () => digAt(p.gem))
    } else if (p.floor) {
      closeCard()
      walk(p.u)
    }
  })
  on(cv, "pointermove", (e) => {
    if (e.pointerType !== "mouse") return
    const p = pick(e)
    hover = p.gem ?? -1
    cv.style.cursor = p.thing || p.pet || p.gem !== undefined ? "pointer" : ""
    $("hover").textContent = hover >= 0 ? NOTES[hover].title : ""
  })
  on(cv, "pointerleave", () => {
    hover = -1
    $("hover").textContent = ""
  })
  on(window, "keydown", (e) => {
    const el = document.activeElement,
      busy =
        /INPUT|TEXTAREA/.test(el?.tagName) || document.querySelector(".search-container.active")
    if (e.key === "Escape") {
      closeCard()
      $("list").hidden = true
      return
    }
    if (busy || scrollY > hero.clientHeight * 0.5 || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === "ArrowLeft") keys.l = true
    else if (e.key === "ArrowRight") keys.r = true
    else if (/^(BUTTON|A|SUMMARY)$/.test(el?.tagName)) return
    else if (e.key === " ") {
      e.preventDefault()
      if (!e.repeat) dig()
    } else if (e.key === "Enter" && tagged) openThing(tagged)
  })
  on(window, "keyup", (e) => {
    if (e.key === "ArrowLeft") keys.l = false
    if (e.key === "ArrowRight") keys.r = false
  })
  on(window, "blur", () => {
    keys.l = keys.r = false
  })
  for (const [id, k] of [
    ["left", "l"],
    ["right", "r"],
  ]) {
    const b = $(id)
    on(b, "pointerdown", (e) => {
      b.setPointerCapture(e.pointerId)
      keys[k] = true
    })
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
      on(b, ev, () => (keys[k] = false))
    on(b, "click", (e) => {
      if (e.detail === 0) walk(me.u + (k === "l" ? -40 : 40))
    })
    on(b, "contextmenu", (e) => e.preventDefault())
  }
  on($("dig"), "click", () => {
    $("dig").blur()
    dig()
  })
  // 버튼을 마우스로 누른 뒤에도 스페이스가 땅 파기로 남게 한다
  on(hero, "click", (e) => e.detail && e.target.closest("button")?.blur())
  on($("tag"), "click", () => tagged && openThing(tagged))
  on($("c-close"), "click", closeCard)
  const nameSky = () => {
    $("sky").textContent = "하늘: " + SKIES[w.sky].label
  }
  on($("sky"), "click", () => {
    const k = Object.keys(SKIES)
    w.setSky(k[(k.indexOf(w.sky) + 1) % k.length])
    nameSky()
  })
  nameSky()
  $("lands").replaceChildren(
    ...LANDS.map((L, i) => {
      const b = document.createElement("button"),
        d = document.createElement("i")
      b.type = "button"
      d.style.background = L.top[1]
      b.append(d, L.name)
      b.onclick = () => {
        closeCard()
        const s = things.find((t) => t.id === "map" && t.land === i)
        walk(s ? s.u + 22 : L.a + L.len / 2, null, true)
      }
      return b
    }),
  )

  const low = NOTES.map((n) => n.title.toLowerCase())
  on($("q"), "input", () => {
    const q = $("q").value.trim().toLowerCase(),
      ul = $("list")
    if (!q) {
      ul.hidden = true
      return
    }
    const hit = low
      .map((t, i) => [t.startsWith(q) ? 0 : 1, -NOTES[i].deg, i, t])
      .filter((a) => a[3].includes(q))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .slice(0, 6)
    const row = (text, f) => {
      const li = document.createElement("li"),
        b = document.createElement("button")
      b.type = "button"
      b.textContent = text
      b.onclick = () => {
        ul.hidden = true
        $("q").value = ""
        f()
      }
      li.append(b)
      return li
    }
    const whole = row("본문까지 찾기", () =>
      document.querySelector(".search .search-button")?.click(),
    )
    whole.className = "whole"
    ul.replaceChildren(...hit.map(([, , i]) => row(NOTES[i].title, () => visit(i))), whole)
    ul.hidden = false
  })
  on($("search"), "submit", (e) => {
    e.preventDefault()
    $("list").querySelector("button")?.click()
    $("q").blur()
  })

  save()
  const ro = new ResizeObserver(() => w.size())
  ro.observe(hero)
  let prev = 0,
    seen = true,
    debt = 0,
    raf = 0
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
  })
  io.observe(hero)
  // 화면 주사율이 얼마든 1초에 20번만 움직이고, 움직였을 때만 그린다
  const frame = (t) => {
    debt = Math.min(TICK * 3, debt + (t - prev) / 1000 || 0)
    prev = t
    if (seen && debt >= TICK) {
      for (; debt >= TICK; debt -= TICK) tick(TICK)
      draw()
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  hero.classList.add("ready")
  hero.planet = { me, w, walk, dig }
  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    off.abort()
  }
}
