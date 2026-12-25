// Google Analytics behind opt-in consent ("basic" consent mode): nothing is requested
// from Google and no cookie is set until the visitor agrees.
// GA_TAG_ID is prepended by addGlobalPageResources in componentResources.ts.
declare const GA_TAG_ID: string

type Choice = "granted" | "denied"

const STORAGE_KEY = "analytics-consent"
// Raise this when the notice changes in a way that needs fresh consent.
const NOTICE_VERSION = 1
const CONSENT_LIFETIME_MS = 365 * 24 * 60 * 60 * 1000
const SETTINGS_HASH = "#analytics-settings"
// Own prefix, so withdrawing consent here never deletes another project's cookies on this host.
const COOKIE_PREFIX = "blog"

const TEXT = {
  ko: {
    label: "방문 통계 동의",
    title: "방문 통계를 수집해도 될까요?",
    body: "어떤 글이 읽히는지 알고 블로그를 고치는 데 Google 애널리틱스를 씁니다. 동의하면 쿠키가 저장되고 방문 기록이 Google로 전송됩니다. 거부해도 모든 글을 똑같이 볼 수 있습니다.",
    summary: "수집 항목과 보관 기간",
    details: [
      ["목적", "방문 통계 분석과 블로그 개선"],
      [
        "항목",
        "본 페이지와 시각, 유입 경로, 기기와 브라우저 종류, 언어, 대략적인 지역, 쿠키에 담긴 무작위 번호",
      ],
      ["보관", "최대 14개월"],
      ["받는 곳", "Google LLC(미국 등 Google 서버가 있는 나라), 방문하는 동안 인터넷으로 전송"],
      [
        "거부할 권리",
        "거부할 수 있고 불이익은 없습니다. 페이지 아래 '통계 설정'에서 언제든 바꿀 수 있습니다.",
      ],
    ],
    policy: "개인정보처리방침",
    deny: "거부",
    grant: "동의",
    current: { granted: "지금은 동의한 상태입니다.", denied: "지금은 거부한 상태입니다." },
  },
  en: {
    label: "Analytics consent",
    title: "May we collect visit statistics?",
    body: "This blog uses Google Analytics to learn which posts are read. If you agree, cookies are stored and your visit is sent to Google. If you decline, every page works the same.",
    summary: "What is collected and for how long",
    details: [
      ["Purpose", "Visit statistics, to improve the blog"],
      [
        "Data",
        "Pages viewed and when, referrer, device and browser type, language, approximate location, a random ID kept in a cookie",
      ],
      ["Retention", "Up to 14 months"],
      [
        "Recipient",
        "Google LLC (the United States and other countries with Google servers), sent over the internet during your visit",
      ],
      [
        "Your choice",
        "You can decline at no disadvantage, and change your mind any time under '통계 설정' at the bottom of the page.",
      ],
    ],
    policy: "Privacy policy",
    deny: "Decline",
    grant: "Agree",
    current: { granted: "You have agreed.", denied: "You have declined." },
  },
}

const win = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] }
let banner: HTMLElement | null = null
let active = false
let loaded = false
let currentUrl = ""
let referrer = document.referrer

function readChoice(): Choice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")
    if (saved?.version !== NOTICE_VERSION) return null
    if (!(Date.now() - saved.time < CONSENT_LIFETIME_MS)) return null
    return saved.choice === "granted" || saved.choice === "denied" ? saved.choice : null
  } catch {
    return null
  }
}

function saveChoice(choice: Choice) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ choice, version: NOTICE_VERSION, time: Date.now() }),
    )
  } catch {
    // Storage is blocked: the choice still applies until the page is reloaded.
  }
}

function gtag(..._args: unknown[]) {
  // gtag.js only understands the `arguments` object, not an array.
  win.dataLayer!.push(arguments)
}

function startAnalytics() {
  if (active) return
  active = true
  win[`ga-disable-${GA_TAG_ID}`] = false
  if (loaded) return
  loaded = true

  win.dataLayer = win.dataLayer ?? []
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  })
  gtag("js", new Date())
  gtag("config", GA_TAG_ID, {
    send_page_view: false,
    cookie_prefix: COOKIE_PREFIX,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })

  const script = document.createElement("script")
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_TAG_ID}`
  script.async = true
  // The SPA router clears <head> on navigation except for persisted elements.
  script.dataset.persist = "true"
  document.head.appendChild(script)
}

function stopAnalytics() {
  active = false
  win[`ga-disable-${GA_TAG_ID}`] = true
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0]
    if (!name.startsWith(`${COOKIE_PREFIX}_ga`)) continue
    for (const domain of ["", `; domain=${location.hostname}`]) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`
    }
  }
}

function trackPageView() {
  if (!active) return
  gtag("event", "page_view", {
    page_title: document.title,
    page_location: location.href,
    page_referrer: referrer,
  })
}

function closeBanner() {
  banner?.remove()
  banner = null
}

function choose(choice: Choice) {
  saveChoice(choice)
  closeBanner()
  if (choice === "denied") {
    stopAnalytics()
  } else if (!active) {
    startAnalytics()
    trackPageView()
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function openBanner(moveFocus: boolean) {
  closeBanner()
  const isKorean = navigator.language.toLowerCase().startsWith("ko")
  const text = isKorean ? TEXT.ko : TEXT.en
  const choice = readChoice()

  banner = element("section", "analytics-consent")
  banner.lang = isKorean ? "ko" : "en"
  banner.tabIndex = -1
  banner.setAttribute("aria-label", text.label)

  const details = element("details")
  const list = element("dl")
  for (const [term, description] of text.details) {
    list.append(element("dt", "", term), element("dd", "", description))
  }
  details.append(element("summary", "", text.summary), list)

  const policy = element("a", "", text.policy)
  policy.href = "/blog-privacy"

  const actions = element("div", "analytics-consent-actions")
  for (const value of ["denied", "granted"] as const) {
    const button = element("button", "pl-btn", value === "denied" ? text.deny : text.grant)
    button.type = "button"
    button.addEventListener("click", () => choose(value))
    actions.append(button)
  }

  banner.append(element("h2", "", text.title), element("p", "", text.body))
  if (choice) banner.append(element("p", "", text.current[choice]))
  banner.append(details, policy, actions)

  // Outside <body>, because the SPA router replaces the contents of <body> on navigation.
  document.documentElement.appendChild(banner)
  if (moveFocus) banner.focus()
}

// Any link that ends in #analytics-settings reopens the choice, so withdrawing
// consent is as easy as giving it. Capture phase, to run before the SPA router.
document.addEventListener(
  "click",
  (event) => {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]")
    if (link?.hash !== SETTINGS_HASH) return
    event.preventDefault()
    event.stopPropagation()
    openBanner(true)
  },
  true,
)

// Follow a choice made in another tab.
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY) return
  const choice = readChoice()
  if (choice) closeBanner()
  if (choice === "granted") startAnalytics()
  else stopAnalytics()
})

// The SPA router fires "nav" for the first page as well, after this script has run.
document.addEventListener("nav", () => {
  if (currentUrl) referrer = currentUrl
  currentUrl = location.href
  trackPageView()
})

const initialChoice = readChoice()
if (initialChoice === "granted") startAnalytics()
if (!initialChoice || location.hash === SETTINGS_HASH) openBanner(false)
