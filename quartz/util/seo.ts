import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { FullSlug, joinSegments, simplifySlug } from "./path"

/** 글쓴이. 구조화 데이터와 소개 페이지가 같은 사람을 가리키게 한 곳에 둔다. */
export const AUTHOR = {
  name: "SupremeThumb",
  aboutSlug: "about" as FullSlug,
  sameAs: ["https://github.com/supremethumb"],
}

/** frontmatter의 `robots`로 검색엔진에 올리지 않을 노트를 고른다. */
export function isNoindex(data: QuartzPluginData): boolean {
  const frontmatter = data.frontmatter as Record<string, unknown> | undefined
  const robots = frontmatter?.robots
  return typeof robots === "string" && /\bnoindex\b/i.test(robots)
}

/** 사이트맵, canonical, og:url, 구조화 데이터가 함께 쓰는 대표 주소. */
export function canonicalUrl(cfg: GlobalConfiguration, slug: FullSlug): string {
  return `https://${joinSegments(cfg.baseUrl ?? "example.com", encodeURI(simplifySlug(slug)))}`
}

const isListing = (slug: string) => slug.startsWith("tags/") || slug.endsWith("/index")

export function isArticle(data: QuartzPluginData): boolean {
  return ["Article", "BlogPosting"].includes(pageType(data))
}

function pageType(data: QuartzPluginData): string {
  const slug = data.slug!
  const type = (data.frontmatter as Record<string, unknown> | undefined)?.type
  if (slug === "index") return "WebSite"
  if (slug === AUTHOR.aboutSlug) return "ProfilePage"
  if (slug === "404") return "WebPage"
  if (isListing(slug)) return "CollectionPage"
  // 약관과 개인정보처리방침
  if (/(^|\/)(blog-privacy|privacy|terms)(-en)?$/.test(slug)) return "WebPage"
  if (type === "devlog") return "BlogPosting"
  return "Article"
}

const titleCache = new WeakMap<QuartzPluginData[], Map<string, string>>()
function titlesOf(allFiles: QuartzPluginData[]): Map<string, string> {
  let titles = titleCache.get(allFiles)
  if (!titles) {
    titles = new Map(allFiles.map((f) => [f.slug as string, f.frontmatter?.title ?? ""]))
    titleCache.set(allFiles, titles)
  }
  return titles
}

function breadcrumbs(
  cfg: GlobalConfiguration,
  slug: FullSlug,
  title: string,
  allFiles: QuartzPluginData[],
) {
  const titles = titlesOf(allFiles)
  const trail = [{ name: cfg.pageTitle, url: canonicalUrl(cfg, "index" as FullSlug) }]
  const parts = slug.replace(/\/index$/, "").split("/")
  for (let i = 1; i < parts.length; i++) {
    const parent = `${parts.slice(0, i).join("/")}/index` as FullSlug
    trail.push({ name: titles.get(parent) || parts[i - 1], url: canonicalUrl(cfg, parent) })
  }
  trail.push({ name: title, url: canonicalUrl(cfg, slug) })
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(({ name, url }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: url,
    })),
  }
}

export function structuredData(
  cfg: GlobalConfiguration,
  data: QuartzPluginData,
  title: string,
  description: string,
  allFiles: QuartzPluginData[],
) {
  const slug = data.slug!
  const url = canonicalUrl(cfg, slug)
  const type = pageType(data)
  const person = {
    "@type": "Person",
    name: AUTHOR.name,
    url: canonicalUrl(cfg, AUTHOR.aboutSlug),
    sameAs: AUTHOR.sameAs,
  }
  const page: Record<string, unknown> = { "@type": type, url, description }

  if (type === "WebSite") {
    page.name = cfg.pageTitle
    page.author = person
  } else if (type === "ProfilePage") {
    page.name = title
    page.mainEntity = person
  } else if (type === "Article" || type === "BlogPosting") {
    page.headline = title
    page.author = person
    page.mainEntityOfPage = url
    page.datePublished = data.dates?.published?.toISOString()
    page.dateModified = data.dates?.modified?.toISOString()
  } else {
    page.name = title
  }

  return {
    "@context": "https://schema.org",
    "@graph": slug === "index" ? [page] : [page, breadcrumbs(cfg, slug, title, allFiles)],
  }
}
