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
    p: hash(i * 3.1) * 6.3,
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
    pop = null,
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
      me.u = u
      cub.u = u - 30
    }
  }
  w.cam = me.u
  const gemArt = LANDS.map((L) => GEM(L.gem, L.top[1]))

  function draw() {
    w.drawSky()
    w.drawThings(false)
    w.drawGround()
    const { cx, W, H, K, C, time } = w
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i]
      if (Math.abs(near(g.u, w.cam)) * K > W * 0.8) {
        g.x = null
        continue
      }
      const [x, y, a] = w.at(g.u, -g.d)
      g.x = x
      g.y = y
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      const got = found.has(NOTES[i].slug),
        on = got || i === hover,
        tw = on ? 1 : (0.5 + 0.5 * Math.sin(time * 0.9 + g.p * 4)) ** 4,
        s = C * (0.42 + 0.5 * tw)
      cx.setTransform(1, 0, 0, 1, x, y)
      cx.rotate(a)
      cx.fillStyle = got ? "#fffbe0" : LANDS[NOTES[i].land].gem
      cx.globalAlpha = 0.3 + 0.7 * tw
      cx.fillRect(-s / 2, -s / 2, s, s)
      if (i === hover) {
        cx.fillRect(-C * 1.5, -C / 2, C * 3, C)
        cx.fillRect(-C / 2, -C * 1.5, C, C * 3)
      }
    }
    w.home()
    for (const h of herd) h.draw(w)
    cub.draw(w)
    me.draw(w)
    w.drawThings(true)
    w.drawBits()
    if (pop) {
      const q = Math.min(1, pop.t / 0.55),
        e = 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2
      w.put(gemArt[pop.land], me.u + me.dir * 9 * (1 - e), {
        lift: 40 * e + Math.sin(time * 3) * 1.2,
        tilt: Math.sin(time * 2) * 0.12,
      })
    }
  }

  function tick(dt) {
    w.ambient(dt)
    if (digging) {
      me.want = 0
      digging.t += dt
      const q = digging.t / 0.62,
        was = me.dig
      me.dig = q % 1
      if ((was < 0.56 && me.dig >= 0.56) || (was < 0 && q >= 0.56))
        for (let i = 0; i < 12; i++)
          w.puff({
            u: me.u + me.dir * 20,
            h: ground(me.u) - R0,
            vu: me.dir * (6 - Math.random() * 34),
            vh: 40 + Math.random() * 44,
            g: 150,
            size: 0.6 + Math.random() * 0.7,
            life: 0.9,
            c: Math.random() < 0.3 ? LANDS[landAt(me.u)].top[1] : LANDS[landAt(me.u)].soil,
          })
      if (q >= 2) {
        const k = digging.k
        digging = null
        me.dig = -1
        pop = { t: 0, land: NOTES[k].land, k }
        for (let i = 0; i < 14; i++)
          w.puff({
            u: me.u + me.dir * 9,
            h: ground(me.u) - R0 + 3,
            vu: (Math.random() - 0.5) * 46,
            vh: 26 + Math.random() * 36,
            g: 60,
            size: 0.6,
            life: 0.9,
            c: i % 2 ? LANDS[NOTES[k].land].gem : "#fffbe0",
          })
      }
    } else if (keys.l || keys.r) {
      me.want = ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 52
      goal = then = null
      pop = null
    } else if (goal != null) {
      const d = goal - me.u,
        top = fast ? Math.max(110, Math.min(330, Math.abs(d) * 1.7)) : 58
      if (still.matches) {
        me.u = goal
        w.cam = goal
      }
      if (Math.abs(goal - me.u) < 0.8) {
        me.want = me.v = 0
        goal = null
        const f = then
        then = null
        f?.()
      } else me.want = Math.sign(d) * Math.min(top, Math.max(9, Math.abs(d) * 5))
    } else me.want = 0
    if (me.step(dt))
      for (let i = 0; i < 2; i++)
        w.puff({
          u: me.u - me.dir * 3,
          h: ground(me.u) - R0 + 0.5,
          vu: -me.dir * (5 + Math.random() * 8),
          vh: 4 + Math.random() * 6,
          size: 0.7,
          grow: 0.9,
          life: 0.45,
          c: LANDS[landAt(me.u)].top[1],
          a: 0.7,
        })
    if (pop) {
      pop.t += dt
      if (pop.t > 0.7 && !pop.open) {
        pop.open = true
        openNote(pop.k, "땅에서 캔 노트")
      }
    }
    follow(cub, me, dt)
    for (const h of herd) {
      if (!still.matches && (h.wait -= dt) < 0) {
        if (h.want) {
          h.want = 0
          h.wait = 1.5 + Math.random() * 4
        } else {
          h.want =
            (Math.abs(near(h.home, h.u)) > 26
              ? Math.sign(near(h.home, h.u))
              : Math.random() < 0.5
                ? -1
                : 1) * 15
          h.wait = 1 + Math.random() * 2
        }
      }
      h.step(dt, 5)
    }
    // 걷는 쪽을 조금 더 보여 준다
    const lead = me.u + me.dir * 9 * Math.min(1, Math.abs(me.v) / 50)
    w.cam += (lead - w.cam) * Math.min(1, dt * 6)
    w.rush = Math.abs(me.v) > 120

    let hit = null,
      hd = 24
    for (const o of things) {
      if (!o.title) continue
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
            Math.max(42, tagged.img.h * CELL + (tagged.sails || tagged.flag ? 10 : 4)),
        ),
        half = $("tag").offsetWidth / 2 + 8
      $("tag").style.transform =
        `translate(${Math.round(Math.max(half, Math.min(hero.clientWidth - half, x * w.P)))}px,${Math.round(y * w.P)}px) translate(-50%,-100%)`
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
    pop = null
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
    if (digging) return
    goal = me.u + near(u, me.u)
    then = f || null
    fast = !!quick || Math.abs(goal - me.u) > 220
  }
  function meet(o, quick) {
    closeCard()
    const s = Math.sign(near(o.u, me.u)) || 1
    walk(
      o.u - s * 20,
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
    digging = { k, t: 0 }
    me.dig = -1
  }
  function dig() {
    const li = landAt(me.u),
      pool = []
    gems.forEach((g, i) => {
      if (
        !g.up &&
        NOTES[i].land === li &&
        !found.has(NOTES[i].slug) &&
        Math.abs(near(g.u, me.u)) < 45
      )
        pool.push(i)
    })
    const any = pool.length ? pool : NOTES.map((_, i) => i).filter((i) => NOTES[i].land === li)
    if (any.length) digAt(any[Math.floor(Math.random() * any.length)])
  }

  /* 조작 */
  function pick(e) {
    const r = cv.getBoundingClientRect(),
      x = (e.clientX - r.left) / w.P,
      y = (e.clientY - r.top) / w.P,
      dx = x - w.X,
      dy = y - w.Y,
      h = Math.hypot(dx, dy) / w.K - R0,
      u = w.cam + Math.atan2(dx, -dy) * R0
    const g = ground(u) - R0
    for (const b of [...herd, cub])
      if (Math.abs(near(b.u, u)) < 13 && h > g - 2 && h < g + 24) return { pet: b }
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
    if (h < g - 9) {
      let k = -1,
        bd = 6 * w.K
      gems.forEach((q, i) => {
        if (q.x == null) return
        const d = Math.hypot(q.x - x, q.y - y)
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
    if (p.pet) p.pet.hop = 1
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
    pace = 0.016,
    slow = 0,
    raf = 0
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
  })
  io.observe(hero)
  const frame = (t) => {
    const dt = Math.min(0.05, (t - prev) / 1000 || 0)
    prev = t
    // 느린 기기에서는 한 번만 그리는 점을 묶어 움직임을 지킨다
    pace += (dt - pace) * 0.02
    if (pace > 0.025 && ++slow > 60 && !w.coarse) {
      w.coarse = 1
      w.size()
    }
    if (seen) {
      tick(dt)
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
