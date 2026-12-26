import { GlobalConfiguration } from "../../cfg"
import { escapeHTML } from "../../util/escape"
import { FullSlug } from "../../util/path"
import { canonicalUrl, isArticle, isNoindex } from "../../util/seo"
import { BuildCtx } from "../../util/ctx"
import { QuartzEmitterPlugin } from "../types"
import { ProcessedContent, QuartzPluginData } from "../vfile"
import { gist, landOfSlug, noteTitle } from "../../components/scripts/planet/notes"
import { write } from "./helpers"

const RSS_LIMIT = 30

/** 폴더와 태그 목록은 날짜가 없으므로 lastmod를 비운다. */
export function siteMap(cfg: GlobalConfiguration, pages: QuartzPluginData[]): string {
  const urls = pages
    .filter((data) => !isNoindex(data))
    .map((data) => {
      const modified = data.dates?.modified
      return `<url>
    <loc>${escapeHTML(canonicalUrl(cfg, data.slug!))}</loc>${
      modified ? `\n    <lastmod>${modified.toISOString()}</lastmod>` : ""
    }
  </url>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`
}

// 작성일을 적지 않은 노트는 빌드한 시각이 날짜로 잡혀 늘 새 글이 되므로 RSS에서 뺀다
const published = (data: QuartzPluginData) =>
  (data.frontmatter as Record<string, unknown> | undefined)?.date
    ? (data.dates?.published ?? data.dates?.created)
    : undefined
const episode = (data: QuartzPluginData) =>
  Number((data.frontmatter as Record<string, unknown> | undefined)?.episode ?? 0)

/** 직접 쓴 글만 새 글 순서로 싣는다. 같은 날 올린 연재는 뒤 편이 먼저다. */
export function rssFeed(cfg: GlobalConfiguration, notes: QuartzPluginData[]): string {
  const items = notes
    .filter(
      (data) => isArticle(data) && !isNoindex(data) && !/_moc$/.test(data.slug!) && published(data),
    )
    .sort(
      (a, b) =>
        published(b)!.getTime() - published(a)!.getTime() ||
        episode(b) - episode(a) ||
        a.slug!.localeCompare(b.slug!),
    )
    .slice(0, RSS_LIMIT)
    .map((data) => {
      const url = escapeHTML(canonicalUrl(cfg, data.slug!))
      const description = data.frontmatter?.description
      return `<item>
      <title>${escapeHTML(data.frontmatter?.title ?? "")}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <description>${description ? escapeHTML(description) : (data.description ?? "")}</description>
      <pubDate>${published(data)!.toUTCString()}</pubDate>
    </item>`
    })
  const home = canonicalUrl(cfg, "index" as FullSlug)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHTML(cfg.pageTitle)}</title>
    <link>${home}</link>
    <atom:link href="${home}index.xml" rel="self" type="application/rss+xml"/>
    <description>${escapeHTML(cfg.pageTitle)}의 새 글</description>
    <language>ko</language>
    ${items.join("\n    ")}
  </channel>
</rss>`
}

/** 사이트맵, RSS와 화면이 쓰는 가벼운 색인. 본문까지 든 색인은 ContentIndex 플러그인이 만든다. */
export const SiteIndex: QuartzEmitterPlugin = () => {
  async function* emit(ctx: BuildCtx, content: ProcessedContent[]) {
    const cfg = ctx.cfg.configuration
    const pages = content
      .map(([, file]) => file.data)
      .filter((data) => (data as { unlisted?: boolean }).unlisted !== true)
    const listed = new Set(ctx.virtualPages.map(([, file]) => file.data.slug))
    const notes = pages.filter((data) => !listed.has(data.slug))

    yield write({
      ctx,
      slug: "sitemap" as FullSlug,
      ext: ".xml",
      content: siteMap(cfg, pages),
    })
    yield write({ ctx, slug: "index" as FullSlug, ext: ".xml", content: rssFeed(cfg, notes) })

    const nav = pages.map((data) => [
      data.slug,
      {
        slug: data.slug,
        filePath: data.relativePath,
        title: data.frontmatter?.title ?? "",
        links: data.links ?? [],
        tags: data.frontmatter?.tags ?? [],
      },
    ])
    yield write({
      ctx,
      slug: "static/navIndex" as FullSlug,
      ext: ".json",
      content: JSON.stringify(Object.fromEntries(nav)),
    })

    const gists = notes
      .filter((data) => landOfSlug(data.slug!) >= 0)
      .map((data) => [data.slug, gist(noteTitle(data.frontmatter?.title ?? ""), data.text)])
    yield write({
      ctx,
      slug: "static/noteGists" as FullSlug,
      ext: ".json",
      content: JSON.stringify(Object.fromEntries(gists)),
    })
  }
  return { name: "SiteIndex", emit, partialEmit: (ctx, content) => emit(ctx, content) }
}
