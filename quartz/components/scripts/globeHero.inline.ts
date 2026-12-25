import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

/* ------------------------------------------------------------------ */
/* Data: turn contentIndex.json into points on a globe                 */
/* ------------------------------------------------------------------ */

interface ContentIndexEntry {
  slug: string
  filePath: string
  title: string
  links?: string[]
  content?: string
}

interface Domain {
  key: string
  label: string
  lat: number
  lon: number
  color: string
}

// One continent per domain folder. Centres are spread so the continents never touch.
const DOMAINS: Domain[] = [
  { key: "01_IT Tech", label: "IT·테크", lat: 10, lon: -25, color: "#9DB6EA" },
  { key: "02_Economics", label: "경제·금융", lat: -8, lon: 72, color: "#9CC7D6" },
  { key: "03_Management", label: "경영·PM", lat: 42, lon: 150, color: "#B0B8E0" },
  { key: "04_Design", label: "UX·디자인", lat: -38, lon: -150, color: "#C3B2E2" },
  { key: "05_Humanities", label: "인문·철학", lat: 52, lon: 40, color: "#D2D6E2" },
]
const PROJECT_PREFIX = "00_Lab/projects/"
const LAND = 0.36 // share of the globe covered by land
const NOISE_AMP = 0.3 // how ragged the coastlines are
const CAND_ROWS = 300 // grid used to place notes on land

interface GlobeNote {
  lat: number
  lon: number
  d: number // domain index
  title: string
  slug: string
  deg: number
  nbrs: number[]
}
interface GlobePin {
  title: string
  slug: string
  summary: string
  lat: number
  lon: number
  targets: number[]
}
interface Continent {
  c: THREE.Vector3
  cos: number
  r: number
  count: number
}
interface GlobeData {
  notes: GlobeNote[]
  pins: GlobePin[]
  arcs: [number, number][]
  cons: Continent[]
}

function vec(lat: number, lon: number, r = 1): THREE.Vector3 {
  const la = THREE.MathUtils.degToRad(lat)
  const lo = THREE.MathUtils.degToRad(lon)
  return new THREE.Vector3(
    Math.cos(la) * Math.cos(lo) * r,
    Math.sin(la) * r,
    -Math.cos(la) * Math.sin(lo) * r,
  )
}
function noise(p: THREE.Vector3): number {
  const { x, y, z } = p
  return (
    Math.sin(3.1 * x + 1.7 * y + 0.3) * Math.cos(2.3 * z - 1.1 * x + 0.7) +
    0.5 * Math.sin(5.7 * y + 4.3 * z + 2.1) +
    0.25 * Math.sin(9.1 * x - 7.3 * y + 5.9 * z)
  )
}
function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}
function strHash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0) / 0xffffffff
}
function domOf(p: THREE.Vector3, cons: Continent[]): number {
  let best = -1e9
  let bi = -1
  for (let i = 0; i < cons.length; i++) {
    const s = (p.dot(cons[i].c) - cons[i].cos) / cons[i].r + NOISE_AMP * noise(p)
    if (s > best) {
      best = s
      bi = i
    }
  }
  return best > 0 ? bi : -1
}
function normSlug(s: string): string {
  let t = s.replace(/^\.?\//, "")
  if (t === "" || t.endsWith("/")) t += "index"
  return t
}
function toLatLon(v: THREE.Vector3): [number, number] {
  const n = v.clone().normalize()
  return [THREE.MathUtils.radToDeg(Math.asin(n.y)), THREE.MathUtils.radToDeg(Math.atan2(-n.z, n.x))]
}

function buildGlobe(index: Record<string, ContentIndexEntry>): GlobeData {
  const entries = Object.values(index).filter((e) => e && e.slug && e.title && e.filePath)
  const domainOf = (fp: string) => DOMAINS.findIndex((d) => fp.startsWith(d.key + "/"))

  const raw: { e: ContentIndexEntry; d: number }[] = []
  const projects: ContentIndexEntry[] = []
  for (const e of entries) {
    if (e.slug.startsWith("tags/")) continue
    if (e.filePath.startsWith(PROJECT_PREFIX) && e.filePath.endsWith("/index.md")) {
      projects.push(e)
      continue
    }
    const d = domainOf(e.filePath)
    if (d >= 0) raw.push({ e, d })
  }

  // links in both directions, between notes on the globe
  const bySlug = new Map<string, number>()
  raw.forEach((r, i) => bySlug.set(r.e.slug, i))
  const adj: Set<number>[] = raw.map(() => new Set<number>())
  raw.forEach((r, i) => {
    for (const l of r.e.links ?? []) {
      const j = bySlug.get(normSlug(l))
      if (j !== undefined && j !== i) {
        adj[i].add(j)
        adj[j].add(i)
      }
    }
  })
  const deg = adj.map((s) => s.size)

  // continents sized by how many notes each domain has
  const counts = DOMAINS.map((_, i) => raw.filter((r) => r.d === i).length)
  const total = Math.max(
    1,
    counts.reduce((a, b) => a + b, 0),
  )
  const cons: Continent[] = DOMAINS.map((d, i) => {
    const cos = 1 - (2 * LAND * counts[i]) / total
    return { c: vec(d.lat, d.lon), cos, r: Math.max(Math.acos(cos), 0.15), count: counts[i] }
  })

  // land cells, nearest to each continent's centre first
  const cand: { lat: number; lon: number; dot: number }[][] = DOMAINS.map(() => [])
  for (let r = 0; r < CAND_ROWS; r++) {
    const lat = -90 + (180 * (r + 0.5)) / CAND_ROWS
    const k = Math.max(1, Math.round(2 * CAND_ROWS * Math.cos(THREE.MathUtils.degToRad(lat))))
    for (let q = 0; q < k; q++) {
      const lon = -180 + (360 * (q + 0.5)) / k
      const p = vec(lat, lon)
      const d = domOf(p, cons)
      if (d >= 0) cand[d].push({ lat, lon, dot: p.dot(cons[d].c) })
    }
  }

  // well-linked notes sit near the centre of their continent
  const place: [number, number][] = new Array(raw.length)
  DOMAINS.forEach((_, di) => {
    const members = raw
      .map((_, i) => i)
      .filter((i) => raw[i].d === di)
      .sort((a, b) => deg[b] - deg[a] || raw[a].e.slug.localeCompare(raw[b].e.slug))
    const cs = cand[di].sort((a, b) => b.dot - a.dot)
    if (!members.length || !cs.length) return
    const step = cs.length / members.length
    members.forEach((i, rank) => {
      const j = Math.min(cs.length - 1, Math.floor((rank + strHash(raw[i].e.slug) * 0.9) * step))
      place[i] = [cs[j].lat, cs[j].lon]
    })
  })

  const notes: GlobeNote[] = raw.map((r, i) => ({
    lat: place[i]?.[0] ?? 0,
    lon: place[i]?.[1] ?? 0,
    d: r.d,
    title: r.e.title,
    slug: r.e.slug,
    deg: deg[i],
    nbrs: [...adj[i]].sort((a, b) => deg[b] - deg[a]).slice(0, 6),
  }))

  // project pins: arcs go to the knowledge notes a project page links to
  const pins: GlobePin[] = projects
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((e, pi) => {
      const targets = [
        ...new Set(
          (e.links ?? [])
            .map((l) => bySlug.get(normSlug(l)))
            .filter((j): j is number => j !== undefined),
        ),
      ]
      let lat: number
      let lon: number
      if (targets.length) {
        const s = new THREE.Vector3()
        for (const t of targets) s.add(vec(notes[t].lat, notes[t].lon))
        ;[lat, lon] = toLatLon(s)
      } else {
        // no links yet: stand in open sea, spaced apart
        lat = 18 - pi * 11
        lon = -170 + pi * 61
        for (let k = 0; k < 90 && domOf(vec(lat, lon), cons) >= 0; k++) lon += 4
      }
      const summary = (e.content ?? "").replace(/\s+/g, " ").trim()
      return {
        title: e.title,
        slug: e.slug,
        summary: summary.length > 90 ? summary.slice(0, 88) + "…" : summary,
        lat,
        lon,
        targets: targets.slice(0, 8),
      }
    })

  // arcs between linked notes in different continents, busiest links first
  const cross: [number, number, number][] = []
  adj.forEach((s, a) =>
    s.forEach((b) => {
      if (a < b && raw[a].d !== raw[b].d) cross.push([deg[a] + deg[b], a, b])
    }),
  )
  cross.sort((x, y) => y[0] - x[0])
  const perNote = new Map<number, number>()
  const arcs: [number, number][] = []
  for (const [, a, b] of cross) {
    if (arcs.length >= 220) break
    if ((perNote.get(a) ?? 0) >= 6 || (perNote.get(b) ?? 0) >= 6) continue
    perNote.set(a, (perNote.get(a) ?? 0) + 1)
    perNote.set(b, (perNote.get(b) ?? 0) + 1)
    arcs.push(hash(a + b) > 0.5 ? [a, b] : [b, a])
  }

  return { notes, pins, arcs, cons }
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

const esc = (s: string) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  )
const hrefOf = (slug: string) => "./" + slug.replace(/(^|\/)index$/, "$1")

function hasGL(): boolean {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

const pointVS = `
  attribute vec3 aColor; attribute float aSize; attribute float aGlow; attribute float aPhase;
  uniform float uPR; uniform float uTime; uniform float uTwinkle; uniform float uLift;
  varying vec3 vC; varying float vA; varying float vGlow;
  void main(){
    vec4 mv = modelViewMatrix*vec4(position,1.0);
    vec3 n = normalize(normalMatrix*normalize(position));
    float facing = dot(n, normalize(-mv.xyz)) + uLift;
    vA = smoothstep(0.02, 0.45, facing);
    float tw = 1.0 - uTwinkle*0.22*(0.5 + 0.5*sin(uTime*1.6 + aPhase*6.2831));
    vC = aColor*tw; vGlow = aGlow;
    gl_PointSize = aSize*uPR*(0.7 + 0.3*clamp(facing, 0.0, 1.0));
    gl_Position = projectionMatrix*mv;
  }`
const pointFS = `
  varying vec3 vC; varying float vA; varying float vGlow;
  void main(){
    float d = length(gl_PointCoord - 0.5)*2.0; if (d > 1.0 || vA < 0.01) discard;
    float e = 0.85 - vGlow*0.55; float core = 1.0 - smoothstep(e*0.55, e, d);
    float halo = (1.0 - d)*(1.0 - d)*vGlow;
    gl_FragColor = vec4(vC*(core + halo*0.9), vA*clamp(core + halo, 0.0, 1.0));
  }`
const arcVS =
  "varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }"
const arcFS = `uniform vec3 c; uniform float uHead; uniform float uTail; uniform float uTrail; uniform float uFade; varying float vU;
  void main(){ if (vU > uHead) discard;
    float k = clamp(1.0 - (uHead - vU)/uTail, 0.0, 1.0);
    float a = max(pow(k, 1.6), uTrail)*uFade;
    gl_FragColor = vec4(c*(1.0 + pow(k, 8.0)*1.5), a); }`

type Sel = { note?: number; pin?: number }

async function startGlobe(root: HTMLElement): Promise<() => void> {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const disposers: (() => void)[] = []
  let disposed = false
  const cleanup = () => {
    disposed = true
    while (disposers.length) {
      try {
        disposers.pop()!()
      } catch {
        /* ignore */
      }
    }
  }
  const on = <K extends keyof WindowEventMap>(
    target: Window | HTMLElement,
    type: K | string,
    fn: (e: any) => void,
  ) => {
    target.addEventListener(type, fn)
    disposers.push(() => target.removeEventListener(type, fn))
  }

  const loading = $("gh-loading")
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
  const isMobile = matchMedia("(max-width: 820px)").matches

  // top bar buttons work even before the globe is ready
  on($("gh-search"), "click", () => {
    const btn = document.querySelector(".search-button") as HTMLElement | null
    btn?.click()
  })
  on($("gh-garden-link"), "click", (e: Event) => {
    const target =
      document.querySelector("article.popover-hint") ?? document.querySelector(".center")
    if (target) {
      e.preventDefault()
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    }
  })

  // @ts-ignore fetchData is defined by Quartz in the page head
  const dataPromise: Promise<Record<string, ContentIndexEntry>> =
    // @ts-ignore
    typeof fetchData !== "undefined"
      ? // @ts-ignore
        fetchData
      : fetch("./static/contentIndex.json").then((r) => r.json())

  let data: GlobeData
  try {
    data = buildGlobe(await dataPromise)
  } catch {
    loading.textContent = "노트 데이터를 불러오지 못했어요."
    return cleanup
  }
  if (disposed || !root.isConnected) return cleanup

  const N = data.notes
  const P = data.pins
  const A = data.arcs
  const cons = data.cons
  const COLORS = DOMAINS.map((d) => d.color)
  const AMBER = new THREE.Color("#F4BE6A")

  $("gh-n-notes").textContent = N.length.toLocaleString("ko-KR")
  $("gh-n-made").textContent = String(P.length)
  const chips = $("gh-chips")
  chips.innerHTML =
    `<button class="gh-chip" type="button" data-d="-1" aria-pressed="true">전체</button>` +
    DOMAINS.map(
      (d, i) =>
        `<button class="gh-chip" type="button" data-d="${i}" aria-pressed="false"><i style="background:${d.color}"></i>${esc(d.label)}<small>${cons[i].count.toLocaleString("ko-KR")}</small></button>`,
    ).join("")

  if (!hasGL()) {
    loading.textContent = "이 브라우저에서는 지구본 대신 정지 화면을 보여 드려요."
    return cleanup
  }

  /* renderer */
  const stage = $("gh-stage")
  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: true,
    powerPreference: "high-performance",
  })
  let pr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(pr)
  stage.appendChild(renderer.domElement)
  disposers.push(() => {
    renderer.dispose()
    renderer.domElement.remove()
  })
  const scene = new THREE.Scene()
  disposers.push(() =>
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose?.()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose?.()
    }),
  )
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80)
  scene.add(camera)
  const DIST = 6.1
  const uniforms = { uTime: { value: 0 }, uPR: { value: pr } }

  /* far stars: very faint, they drift a little as the camera orbits */
  {
    const n = isMobile ? 500 : 1100
    const pos = new Float32Array(n * 3)
    const sz = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const u = hash(i * 3 + 1) * 2 - 1
      const t = hash(i * 3 + 2) * Math.PI * 2
      const r = 26 + hash(i * 3 + 3) * 10
      const s = Math.sqrt(1 - u * u)
      pos.set([Math.cos(t) * s * r, u * r, Math.sin(t) * s * r], i * 3)
      sz[i] = 0.6 + hash(i * 7) * 1.4
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aSize", new THREE.BufferAttribute(sz, 1))
    scene.add(
      new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          vertexShader:
            "attribute float aSize; uniform float uPR; varying float vA; void main(){ vA = 0.25 + aSize*0.18; gl_PointSize = aSize*uPR; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
          fragmentShader:
            "varying float vA; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(0.78,0.84,1.0, vA*(1.0-d*2.0)); }",
        }),
      ),
    )
  }

  const world = new THREE.Group()
  scene.add(world)

  /* globe body: lit from the top left, a cool rim at the edge */
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        cDeep: { value: new THREE.Color("#060B1A") },
        cLit: { value: new THREE.Color("#1A2D5E") },
        cRim: { value: new THREE.Color("#6F92FF") },
      },
      vertexShader:
        "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
      fragmentShader: `uniform vec3 cDeep; uniform vec3 cLit; uniform vec3 cRim; varying vec3 vN; varying vec3 vV;
        void main(){ vec3 L = normalize(vec3(-0.55,0.6,0.6)); float lit = smoothstep(-0.35,1.0,dot(vN,L));
          float fr = pow(1.0 - max(dot(vN,vV),0.0), 3.0);
          vec3 c = mix(cDeep, cLit, lit*0.8) + cRim*fr*0.35;
          gl_FragColor = vec4(c,1.0); }`,
    }),
  )
  world.add(sphere)

  /* atmosphere: wide soft glow behind, fine bright line on the edge */
  const glowBack = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 64, 64),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        c1: { value: new THREE.Color("#5A7DFF") },
        c2: { value: new THREE.Color("#A9C1FF") },
      },
      vertexShader:
        "varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `uniform vec3 c1; uniform vec3 c2; varying vec3 vN;
        void main(){ float i = pow(max(0.0, 0.69 - dot(vN, vec3(0.0,0.0,1.0))), 4.4)*1.3; float top = smoothstep(-0.6,0.8, vN.y*0.6 - vN.x*0.5);
          gl_FragColor = vec4(mix(c1,c2,top), 1.0)*i; }`,
    }),
  )
  camera.add(glowBack)
  glowBack.position.set(0, 0, -DIST)
  world.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1.006, 96, 96),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color("#9FB8FF") } },
        vertexShader:
          "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
        fragmentShader:
          "uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(vN,vV),0.0), 6.0); float top = 0.55 + 0.45*smoothstep(-0.5,0.9, vN.y - vN.x*0.4); gl_FragColor = vec4(c, f*0.7*top); }",
      }),
    ),
  )

  function pointsMaterial(twinkle: number, additive: boolean, lift = 0) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uPR: uniforms.uPR,
        uTime: uniforms.uTime,
        uTwinkle: { value: reduce ? 0 : twinkle },
        uLift: { value: lift },
      },
      vertexShader: pointVS,
      fragmentShader: pointFS,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
  }
  function makePoints(list: THREE.Vector3[], lift: number) {
    const n = list.length
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    list.forEach((p, i) => pos.set([p.x * lift, p.y * lift, p.z * lift], i * 3))
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    for (const k of ["aSize", "aGlow", "aPhase"])
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 1))
    return g
  }
  const attr = (g: THREE.BufferGeometry, k: string) => g.getAttribute(k) as THREE.BufferAttribute

  /* land: dense fine dots from the same continent function */
  const ROWS = isMobile ? 170 : 210
  const land: [THREE.Vector3, number][] = []
  for (let r = 0; r < ROWS; r++) {
    const lat = -90 + (180 * (r + 0.5)) / ROWS
    const k = Math.max(1, Math.round(2 * ROWS * Math.cos(THREE.MathUtils.degToRad(lat))))
    for (let q = 0; q < k; q++) {
      const p = vec(lat, -180 + (360 * (q + 0.5)) / k)
      const d = domOf(p, cons)
      if (d >= 0) land.push([p, d])
    }
  }
  const landGeo = makePoints(
    land.map((l) => l[0]),
    1.0015,
  )
  const landBase = land.map(([, d]) => new THREE.Color(COLORS[d]).multiplyScalar(0.4))
  land.forEach((_, i) => {
    attr(landGeo, "aColor").setXYZ(i, landBase[i].r, landBase[i].g, landBase[i].b)
    attr(landGeo, "aSize").setX(i, isMobile ? 1.5 : 1.7)
  })
  world.add(new THREE.Points(landGeo, pointsMaterial(0, false)))

  /* notes: soft glowing points, bigger when more connected */
  const notePos = N.map((n) => vec(n.lat, n.lon))
  const noteGeo = makePoints(notePos, 1.004)
  const noteBase = N.map((n) => new THREE.Color(COLORS[n.d]))
  const noteSize = N.map((n) => (isMobile ? 0.8 : 1) * (2.6 + (Math.min(n.deg, 40) / 40) * 4.6))
  const noteGlow = (i: number) => 0.25 + (Math.min(N[i].deg, 40) / 40) * 0.4
  N.forEach((_, i) => {
    const c = noteBase[i]
    attr(noteGeo, "aColor").setXYZ(i, c.r * 0.9, c.g * 0.9, c.b * 0.9)
    attr(noteGeo, "aSize").setX(i, noteSize[i])
    attr(noteGeo, "aGlow").setX(i, noteGlow(i))
    attr(noteGeo, "aPhase").setX(i, hash(i))
  })
  const notePts = new THREE.Points(noteGeo, pointsMaterial(1, true))
  world.add(notePts)

  /* pins: thin beam that fades upward, a glowing orb, a slow ring at the base */
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { c: { value: AMBER } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      "varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader:
      "uniform vec3 c; varying float vY; void main(){ gl_FragColor = vec4(c, (1.0 - vY)*0.85 + 0.1); }",
  })
  const pinHeads: THREE.Mesh[] = []
  const pinRings: THREE.Mesh[] = []
  const pinDirs: THREE.Vector3[] = []
  const orbList: THREE.Vector3[] = []
  P.forEach((p, i) => {
    const dir = vec(p.lat, p.lon)
    const h = 0.2
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0032, h, 8, 1, true), beamMat)
    beam.position.copy(dir).multiplyScalar(1 + h / 2)
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    )
    head.position.copy(dir).multiplyScalar(1 + h)
    head.userData.pin = i
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.018, 0.021, 48),
      new THREE.MeshBasicMaterial({
        color: AMBER,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    ring.position.copy(dir).multiplyScalar(1.004)
    ring.lookAt(dir.clone().multiplyScalar(2))
    world.add(beam, head, ring)
    pinHeads.push(head)
    pinRings.push(ring)
    pinDirs.push(dir)
    orbList.push(dir.clone().multiplyScalar(1 + h))
  })
  if (orbList.length) {
    const orbGeo = makePoints(orbList, 1)
    orbList.forEach((_, i) => {
      attr(orbGeo, "aColor").setXYZ(i, AMBER.r, AMBER.g, AMBER.b)
      attr(orbGeo, "aSize").setX(i, isMobile ? 16 : 20)
      attr(orbGeo, "aGlow").setX(i, 1)
      attr(orbGeo, "aPhase").setX(i, i * 0.37)
    })
    world.add(new THREE.Points(orbGeo, pointsMaterial(0.6, true, 0.35)))
  }

  /* arcs: a comet that draws the path, leaves a faint trail, then lands with a ring */
  const slerpDir = (a: THREE.Vector3, b: THREE.Vector3, t: number) =>
    new THREE.Vector3().copy(a).lerp(b, t).normalize()
  function arcCurve(a: THREE.Vector3, b: THREE.Vector3) {
    const ang = a.angleTo(b)
    const h = ang < 0.6 ? 1.1 : ang < 1.4 ? 1.27 : 1.5
    return new THREE.CubicBezierCurve3(
      a.clone().multiplyScalar(1.004),
      slerpDir(a, b, 0.25).multiplyScalar(h),
      slerpDir(a, b, 0.75).multiplyScalar(h),
      b.clone().multiplyScalar(1.004),
    )
  }
  type ArcSpec = { a: THREE.Vector3; b: THREE.Vector3; pin: boolean; ti: number }
  const queue: ArcSpec[] = []
  P.forEach((p, pi) =>
    p.targets.forEach((t) => queue.push({ a: pinDirs[pi], b: notePos[t], pin: true, ti: t })),
  )
  const crossList: ArcSpec[] = A.map(([a, b]) => ({
    a: notePos[a],
    b: notePos[b],
    pin: false,
    ti: b,
  }))
  const linkedPins = P.map((_, i) => i).filter((i) => P[i].targets.length)
  let crossIdx = 0
  let served = 0
  function nextArc(): ArcSpec | null {
    served++
    if (queue.length) return queue.shift()!
    if (linkedPins.length && served % 7 === 0) {
      const pi = linkedPins[served % linkedPins.length]
      const t = P[pi].targets[served % P[pi].targets.length]
      return { a: pinDirs[pi], b: notePos[t], pin: true, ti: t }
    }
    if (!crossList.length) return null
    return crossList[crossIdx++ % crossList.length]
  }
  type LiveArc = {
    mesh: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>
    ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
    age: number
    rs: number
    dur: number
    ti: number
    pin: boolean
    landed: boolean
  }
  const live: LiveArc[] = []
  let maxArcs = isMobile ? 5 : 8
  const ringGeo = new THREE.RingGeometry(0.01, 0.0125, 40)
  function spawnArc(): boolean {
    const s = nextArc()
    if (!s) return false
    const curve = arcCurve(s.a, s.b)
    const geo = new THREE.TubeGeometry(curve, 96, s.pin ? 0.0022 : 0.0014, 6, false)
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        c: { value: s.pin ? AMBER.clone() : new THREE.Color("#C8D6FF") },
        uHead: { value: 0 },
        uTail: { value: s.pin ? 0.42 : 0.3 },
        uTrail: { value: 0 },
        uFade: { value: s.pin ? 1 : 0.8 },
      },
      vertexShader: arcVS,
      fragmentShader: arcFS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const mesh = new THREE.Mesh(geo, mat)
    world.add(mesh)
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: s.pin ? AMBER : 0xc8d6ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    ring.position.copy(s.b).multiplyScalar(1.005)
    ring.lookAt(s.b.clone().multiplyScalar(2))
    world.add(ring)
    live.push({
      mesh,
      ring,
      age: 0,
      rs: 0,
      dur: 1.5 + curve.getLength() * 0.35,
      ti: s.ti,
      pin: s.pin,
      landed: false,
    })
    return true
  }
  function updateArcs(dt: number) {
    if (reduce) return
    while (live.length < maxArcs && spawnArc()) {
      /* fill up */
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const L = live[i]
      const u = L.mesh.material.uniforms
      L.age += dt
      const t = L.age / L.dur
      if (t < 1) {
        const e = 1 - Math.pow(1 - t, 2.2)
        u.uHead.value = e
        u.uTrail.value = 0.18 * e
      } else {
        if (!L.landed) {
          L.landed = true
          showTopic(L.ti, L.pin)
        }
        u.uHead.value = 1
        const f = Math.min(1, (L.age - L.dur) / 1.6)
        u.uTrail.value = 0.18 * (1 - f)
        u.uTail.value = Math.max(0.0001, u.uTail.value * (1 - dt * 2.2))
        L.rs += (1 - L.rs) * 0.05
        L.ring.scale.setScalar(1 + L.rs * 3.4)
        L.ring.material.opacity = 0.9 * (1 - L.rs)
        if (f >= 1 && L.rs > 0.97) {
          world.remove(L.mesh, L.ring)
          L.mesh.geometry.dispose()
          L.mesh.material.dispose()
          L.ring.material.dispose()
          live.splice(i, 1)
        }
      }
    }
  }
  if (reduce) {
    for (let i = 0; i < 6 && spawnArc(); i++) {
      const u = live[i].mesh.material.uniforms
      u.uHead.value = 1
      u.uTail.value = 1
      u.uTrail.value = 0.5
    }
  }

  /* state for hover / select, used by the topic labels too */
  let hovered: Sel | null = null
  let locked: Sel | null = null
  let focus = -1
  function noteColor(i: number): [number, number, number] {
    const c = noteBase[i]
    const k = focus < 0 || N[i].d === focus ? 0.9 : 0.18
    return [c.r * k, c.g * k, c.b * k]
  }
  function setNoteHighlight(i: number | undefined, lit: boolean) {
    if (i == null) return
    if (lit) {
      attr(noteGeo, "aColor").setXYZ(i, 1.4, 1.35, 1.2)
      attr(noteGeo, "aSize").setX(i, noteSize[i] * 2.4)
      attr(noteGeo, "aGlow").setX(i, 1)
    } else {
      attr(noteGeo, "aColor").setXYZ(i, ...noteColor(i))
      attr(noteGeo, "aSize").setX(i, noteSize[i])
      attr(noteGeo, "aGlow").setX(i, noteGlow(i))
    }
    attr(noteGeo, "aColor").needsUpdate = true
    attr(noteGeo, "aSize").needsUpdate = true
    attr(noteGeo, "aGlow").needsUpdate = true
  }

  /* topic labels: each time an arc lands, the note it lands on shows its topic for a moment */
  const labelsEl = $("gh-labels")
  type Topic = { i: number; el: HTMLElement; age: number; life: number }
  const topics: Topic[] = []
  const MAX_TOPICS = isMobile ? 2 : 4
  const camDir = new THREE.Vector3()
  const projV = new THREE.Vector3()
  function showTopic(i: number, fromPin: boolean) {
    if (locked != null || topics.some((t) => t.i === i)) return
    camDir.copy(camera.position).normalize()
    if (notePos[i].dot(camDir) < 0.25) return // only topics on the side we can see
    if (topics.length >= MAX_TOPICS) hideTopic(topics[0])
    const n = N[i]
    const el = document.createElement("div")
    el.className = "gh-tl" + (fromPin ? " pin" : "")
    el.innerHTML = `<span class="stem"></span><span class="pill"><i style="background:${COLORS[n.d]};color:${COLORS[n.d]}"></i><b>${esc(n.title)}</b><small>${esc(DOMAINS[n.d].label)}</small></span>`
    labelsEl.appendChild(el)
    const t: Topic = { i, el, age: 0, life: 3.2 }
    topics.push(t)
    placeTopic(t)
    requestAnimationFrame(() => el.classList.add("on"))
    setNoteHighlight(i, true)
  }
  function hideTopic(t: Topic) {
    const k = topics.indexOf(t)
    if (k >= 0) topics.splice(k, 1)
    t.el.classList.remove("on")
    setTimeout(() => t.el.remove(), 500)
    if (locked?.note !== t.i && hovered?.note !== t.i) setNoteHighlight(t.i, false)
  }
  function placeTopic(t: Topic) {
    projV.copy(notePos[t.i]).multiplyScalar(1.004).project(camera)
    const r = renderer.domElement.getBoundingClientRect()
    const hr = labelsEl.getBoundingClientRect()
    const x = ((projV.x + 1) / 2) * r.width + (r.left - hr.left)
    const y = ((1 - projV.y) / 2) * r.height + (r.top - hr.top)
    t.el.style.transform = `translate(${x.toFixed(1)}px, ${(y - t.el.offsetHeight).toFixed(1)}px)`
    camDir.copy(camera.position).normalize()
    t.el.style.visibility = notePos[t.i].dot(camDir) > 0.12 ? "visible" : "hidden"
  }
  function updateTopics(dt: number) {
    for (let k = topics.length - 1; k >= 0; k--) {
      const t = topics[k]
      t.age += dt
      placeTopic(t)
      if (t.age > t.life) hideTopic(t)
    }
  }
  const clearTopics = () => {
    while (topics.length) hideTopic(topics[0])
  }

  /* neighbour lines for the selected note */
  let nbLines: THREE.LineSegments | null = null
  function showNeighbours(i: number | null) {
    if (nbLines) {
      world.remove(nbLines)
      nbLines.geometry.dispose()
      ;(nbLines.material as THREE.Material).dispose()
      nbLines = null
    }
    if (i == null) return
    const pts: THREE.Vector3[] = []
    for (const j of N[i].nbrs) {
      const c = new THREE.QuadraticBezierCurve3(
        notePos[i].clone().multiplyScalar(1.004),
        slerpDir(notePos[i], notePos[j], 0.5).multiplyScalar(
          1.05 + notePos[i].angleTo(notePos[j]) * 0.12,
        ),
        notePos[j].clone().multiplyScalar(1.004),
      )
      const sp = c.getPoints(32)
      for (let k = 0; k < sp.length - 1; k++) pts.push(sp[k], sp[k + 1])
    }
    nbLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: 0xf1f4ff,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    world.add(nbLines)
  }

  /* controls */
  const controls = new OrbitControls(camera, renderer.domElement)
  disposers.push(() => controls.dispose())
  controls.enableZoom = false
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.rotateSpeed = 0.4
  controls.autoRotate = !reduce
  controls.autoRotateSpeed = 0.28
  controls.minPolarAngle = Math.PI * 0.24
  controls.maxPolarAngle = Math.PI * 0.76
  let resumeT: ReturnType<typeof setTimeout> | undefined
  disposers.push(() => clearTimeout(resumeT))
  const resumeLater = (ms: number) => {
    clearTimeout(resumeT)
    if (!reduce)
      resumeT = setTimeout(() => {
        if (locked == null) controls.autoRotate = true
      }, ms)
  }
  controls.addEventListener("start", () => {
    controls.autoRotate = false
    clearTimeout(resumeT)
  })
  controls.addEventListener("end", () => resumeLater(4000))

  let fly: { from: THREE.Vector3; to: THREE.Vector3; t: number } | null = null
  function lookAtDir(dir: THREE.Vector3, instant = false) {
    const tilt = dir.clone()
    tilt.y += 0.2
    tilt.normalize()
    const to = tilt.multiplyScalar(DIST)
    if (instant || reduce) {
      camera.position.copy(to)
      camera.lookAt(0, 0, 0)
      controls.update()
      return
    }
    fly = { from: camera.position.clone().normalize(), to: to.clone().normalize(), t: 0 }
    controls.autoRotate = false
  }
  lookAtDir(pinDirs[0] ?? cons[0].c, true)

  /* the canvas covers the whole hero, so only the screen edge can cut the globe or its glow.
     The globe is placed by shifting the view (setViewOffset), not by moving a box. */
  function size() {
    const w = stage.clientWidth
    const h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    let R: number, cx: number, cy: number
    if (w <= 820) {
      R = w * 0.6
      cx = w / 2
      cy = h - w * 0.5
    } else {
      // on very wide screens the globe stays near the centered column instead of drifting right
      cx = w / 2 + Math.min(w * 0.22, 480)
      cy = h * 0.6
      R = Math.min(w * 0.34, cy / 1.22, 640)
    }
    const alpha = Math.asin(1 / DIST)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(((h / 2) * Math.tan(alpha)) / R))
    camera.aspect = w / h
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
    camera.updateProjectionMatrix()
    stage.style.setProperty("--cx", cx + "px")
    stage.style.setProperty("--cy", cy + "px")
    stage.style.setProperty("--r", R + "px")
  }
  const ro = new ResizeObserver(size)
  ro.observe(stage)
  disposers.push(() => ro.disconnect())
  size()

  /* hover / select */
  const ray = new THREE.Raycaster()
  ray.params.Points = { threshold: 0.014 }
  const mouse = new THREE.Vector2()
  let pointer: { x: number; y: number } | null = null
  let dirty = false
  const card = $("gh-card")
  function cardHTML(sel: Sel) {
    if (sel.pin != null) {
      const p = P[sel.pin]
      const linked = p.targets.length
        ? `이어진 지식 노트 ${p.targets.length}개`
        : "아직 이어진 지식 노트가 없어요"
      return `<div class="d">프로젝트 · ${linked}</div><div class="t">${esc(p.title)}</div>${p.summary ? `<p class="s">${esc(p.summary)}</p>` : ""}<a href="${hrefOf(p.slug)}">프로젝트 열기 →</a>`
    }
    const n = N[sel.note!]
    return `<div class="d"><i style="background:${COLORS[n.d]}"></i>${esc(DOMAINS[n.d].label)} · 연결 ${n.deg}</div><div class="t">${esc(n.title)}</div><a href="${hrefOf(n.slug)}">노트 열기 →</a>${locked == null ? '<div class="hint">누르면 고정돼요</div>' : ""}`
  }
  function showCard(sel: Sel, x: number, y: number) {
    card.innerHTML = cardHTML(sel)
    const w = card.offsetWidth || 260
    const h = card.offsetHeight || 100
    card.style.left = Math.min(window.innerWidth - w - 12, x + 18) + "px"
    card.style.top = Math.max(12, Math.min(window.innerHeight - h - 12, y - h - 14)) + "px"
    card.classList.add("show")
  }
  const hideCard = () => card.classList.remove("show", "locked")
  function pick(): Sel | null {
    ray.setFromCamera(mouse, camera)
    const s = ray.intersectObject(sphere, false)[0]
    const limit = s ? s.distance + 0.004 : Infinity
    const ph = ray.intersectObjects(pinHeads, false)[0]
    if (ph && ph.distance < limit + 0.3) return { pin: ph.object.userData.pin as number }
    if (!s) return null
    const hits = ray.intersectObject(notePts, false).filter((h) => h.distance < limit)
    if (!hits.length) return null
    hits.sort((a, b) => (a.distanceToRay ?? 0) - (b.distanceToRay ?? 0))
    return { note: hits[0].index }
  }
  const setMouse = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  }
  const canvas = renderer.domElement
  canvas.addEventListener("pointermove", (e: PointerEvent) => {
    setMouse(e)
    pointer = { x: e.clientX, y: e.clientY }
    dirty = true
  })
  canvas.addEventListener("pointerleave", () => {
    pointer = null
    if (locked == null) {
      setNoteHighlight(hovered?.note, false)
      hovered = null
      hideCard()
      canvas.style.cursor = ""
    }
  })
  let downAt: { x: number; y: number } | null = null
  canvas.addEventListener("pointerdown", (e: PointerEvent) => {
    downAt = { x: e.clientX, y: e.clientY }
  })
  canvas.addEventListener("pointerup", (e: PointerEvent) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return
    setMouse(e)
    const sel = pick()
    if (sel) select(sel, e.clientX, e.clientY)
    else unselect()
  })
  function select(sel: Sel, x: number, y: number) {
    if (locked?.note != null) setNoteHighlight(locked.note, false)
    if (hovered?.note != null) setNoteHighlight(hovered.note, false)
    clearTopics()
    locked = sel
    hovered = null
    if (sel.note != null) {
      setNoteHighlight(sel.note, true)
      showNeighbours(sel.note)
    } else showNeighbours(null)
    controls.autoRotate = false
    showCard(sel, x, y)
    card.classList.add("locked")
  }
  function unselect() {
    if (locked?.note != null) setNoteHighlight(locked.note, false)
    locked = null
    showNeighbours(null)
    hideCard()
    resumeLater(2500)
  }
  on(window, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Escape") unselect()
  })

  /* continent focus */
  function applyFocus() {
    N.forEach((_, i) => attr(noteGeo, "aColor").setXYZ(i, ...noteColor(i)))
    land.forEach(([, d], i) => {
      const k = focus < 0 || d === focus ? 1 : 0.4
      const c = landBase[i]
      attr(landGeo, "aColor").setXYZ(i, c.r * k, c.g * k, c.b * k)
    })
    attr(noteGeo, "aColor").needsUpdate = true
    attr(landGeo, "aColor").needsUpdate = true
    if (locked?.note != null) setNoteHighlight(locked.note, true)
  }
  chips.addEventListener("click", (e: Event) => {
    const b = (e.target as HTMLElement).closest(".gh-chip") as HTMLElement | null
    if (!b) return
    focus = Number(b.dataset.d)
    for (const c of Array.from(chips.children))
      c.setAttribute("aria-pressed", c === b ? "true" : "false")
    applyFocus()
    if (focus >= 0) lookAtDir(cons[focus].c)
  })

  /* title search that flies the globe to the note */
  const find = $("gh-find")
  const q = $<HTMLInputElement>("gh-q")
  const res = $("gh-res")
  const findBtn = $("gh-find-btn")
  findBtn.addEventListener("click", () => {
    find.hidden = !find.hidden
    findBtn.setAttribute("aria-expanded", String(!find.hidden))
    if (!find.hidden) q.focus()
  })
  q.addEventListener("input", () => {
    const s = q.value.trim().toLowerCase()
    if (!s) {
      res.hidden = true
      res.innerHTML = ""
      return
    }
    const hits: number[] = []
    for (let i = 0; i < N.length && hits.length < 6; i++)
      if (N[i].title.toLowerCase().includes(s)) hits.push(i)
    res.innerHTML = hits.length
      ? hits
          .map(
            (i) =>
              `<li><button type="button" data-i="${i}">${esc(N[i].title)}<small>${esc(DOMAINS[N[i].d].label)}</small></button></li>`,
          )
          .join("")
      : '<li class="none">맞는 노트가 없어요</li>'
    res.hidden = false
  })
  let pendingSelect: number | null = null
  function selectAfterFly() {
    if (pendingSelect == null) return
    const i = pendingSelect
    pendingSelect = null
    world.updateMatrixWorld()
    const v = notePos[i]
      .clone()
      .multiplyScalar(1.004)
      .applyMatrix4(world.matrixWorld)
      .project(camera)
    const r = canvas.getBoundingClientRect()
    select({ note: i }, r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height)
  }
  res.addEventListener("click", (e: Event) => {
    const b = (e.target as HTMLElement).closest("button[data-i]") as HTMLElement | null
    if (!b) return
    const i = Number(b.dataset.i)
    res.hidden = true
    lookAtDir(notePos[i])
    pendingSelect = i
    if (reduce) selectAfterFly()
  })

  /* quality tiers: drop pixel ratio and arc count when frames run slow */
  let frames: number[] = []
  let tier = 0
  let rayEvery = 2
  let frameNo = 0
  function quality(dt: number) {
    frames.push(dt)
    if (frames.length < 50) return
    const fps = 50 / frames.reduce((a, b) => a + b, 0)
    frames = []
    if (fps < 50 && tier < 3) {
      tier++
      pr = Math.max(1, pr - 0.5)
      renderer.setPixelRatio(pr)
      uniforms.uPR.value = pr
      size()
      maxArcs = Math.max(3, maxArcs - 2)
      rayEvery += 2
    }
  }

  /* render loop, paused off screen */
  let visible = true
  const io = new IntersectionObserver(
    (es) => {
      visible = es[0].isIntersecting
    },
    { threshold: 0.05 },
  )
  io.observe(stage)
  disposers.push(() => io.disconnect())
  let last = performance.now()
  let first = true
  let raf = 0
  disposers.push(() => cancelAnimationFrame(raf))
  function tick() {
    raf = requestAnimationFrame(tick)
    const now = performance.now()
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    if (!visible || document.hidden) return
    frameNo++
    uniforms.uTime.value += dt
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 1.2)
      const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2
      camera.position.copy(slerpDir(fly.from, fly.to, e)).multiplyScalar(DIST)
      camera.lookAt(0, 0, 0)
      if (fly.t >= 1) {
        fly = null
        controls.update()
        selectAfterFly()
      }
    } else controls.update()
    updateArcs(dt)
    updateTopics(dt)
    if (!reduce) {
      const k = (uniforms.uTime.value * 0.5) % 1
      for (const ring of pinRings) {
        ring.scale.setScalar(1 + k * 2.4)
        ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k)
      }
    }
    if (dirty && pointer && locked == null && frameNo % rayEvery === 0) {
      dirty = false
      const sel = pick()
      const same = sel && hovered && sel.note === hovered.note && sel.pin === hovered.pin
      if (!same) {
        setNoteHighlight(hovered?.note, false)
        hovered = sel
        if (sel) {
          setNoteHighlight(sel.note, true)
          showCard(sel, pointer.x, pointer.y)
          canvas.style.cursor = "pointer"
        } else {
          hideCard()
          canvas.style.cursor = ""
        }
      } else if (sel) showCard(sel, pointer.x, pointer.y)
    }
    renderer.render(scene, camera)
    if (first) {
      first = false
      stage.classList.add("ready")
      loading.textContent = "끌어서 돌려 보세요 · 점이나 핀을 누르면 노트가 열려요"
    }
    if (!reduce) quality(dt)
  }
  tick()

  return cleanup
}

/* ------------------------------------------------------------------ */
/* Lifecycle: start on the home page, clean up when Quartz navigates   */
/* ------------------------------------------------------------------ */

function initGlobe() {
  const root = document.getElementById("globe-hero")
  if (!root || root.dataset.started) return
  root.dataset.started = "1"
  let stop: (() => void) | null = null
  let cancelled = false
  startGlobe(root).then((fn) => {
    if (cancelled) fn()
    else stop = fn
  })
  const end = () => {
    cancelled = true
    stop?.()
    stop = null
  }
  // @ts-ignore addCleanup is provided by Quartz's SPA router
  if (typeof window.addCleanup === "function") window.addCleanup(end)
}

document.addEventListener("nav", initGlobe)
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initGlobe)
else initGlobe()
