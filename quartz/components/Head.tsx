import { i18n } from "../i18n"
import { FullSlug, getFileExtension, joinSegments, pathToRoot } from "../util/path"
import { CSSResourceToStyleElement, JSResourceToScriptElement } from "../util/resources"
import { googleFontHref, googleFontSubsetHref } from "../util/theme"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import { realDate } from "../util/dates"
import { ICON_SPRITE_PRELOAD_ATTR, iconSpriteHref } from "../util/icons"
import { canonicalUrl, isArticle, isNoindex, structuredData } from "../util/seo"

export default (() => {
  const Head: QuartzComponent = ({
    cfg,
    fileData,
    externalResources,
    ctx,
    allFiles,
  }: QuartzComponentProps) => {
    const titleSuffix = cfg.pageTitleSuffix ?? ""
    const title =
      (fileData.frontmatter?.title ?? i18n(cfg.locale).propertyDefaults.title) + titleSuffix
    // A page without a description (pages generated from a .base or .canvas file, tag pages
    // without a note) gets no description tags: search engines then write a snippet from the
    // page, where a placeholder ("No description provided") was shown in results and previews.
    const generated = fileData.description?.trim()
    const description =
      fileData.frontmatter?.socialDescription ??
      fileData.frontmatter?.description ??
      (generated ? unescapeHTML(generated) : undefined)

    const { css, js, additionalHead } = externalResources

    const url = new URL(`https://${cfg.baseUrl ?? "example.com"}`)
    const path = url.pathname as FullSlug
    const baseDir = fileData.slug === "404" ? path : pathToRoot(fileData.slug!)
    const iconPath = joinSegments(baseDir, "static/icon.png")

    const is404 = fileData.slug === "404"
    // 사이트맵과 글자까지 같은 주소를 canonical, og:url, 구조화 데이터에 함께 쓴다
    const pageUrl = is404 ? url.toString() : canonicalUrl(cfg, fileData.slug!)
    const article = isArticle(fileData)
    // Real dates only: a date no source gave is the build time (see util/dates)
    const published = article ? realDate(fileData, "published")?.toISOString() : undefined
    const modified = article ? realDate(fileData, "modified")?.toISOString() : undefined

    const usesCustomOgImage = ctx.cfg.plugins.emitters.some((e) => e.name === "CustomOgImages")
    // the Fonts plugin (configuration.fonts, on by default) loads the fonts itself
    const fontsPluginOn = ctx.cfg.plugins.emitters.some((e) => e.name === "Fonts")
    const ogImageDefaultPath = `https://${cfg.baseUrl}/static/og-image.png`

    const coreStylesheet = css[0]?.content
    const iconSprite = iconSpriteHref(ctx, fileData.slug!)
    const coreScript = js.find(
      (r) => r.loadTime === "beforeDOMReady" && r.contentType === "external",
    )

    // 검색 결과에서 출처가 보이게 title에만 사이트 이름을 붙인다
    const documentTitle = title === cfg.pageTitle ? title : `${title} | ${cfg.pageTitle}`
    const schemaOrgString = is404
      ? null
      : JSON.stringify(structuredData(cfg, fileData, title, description, allFiles)).replace(
          /</g,
          "\\u003c",
        )

    return (
      <head>
        <title>{documentTitle}</title>
        {schemaOrgString && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: schemaOrgString }}
          />
        )}
        <meta charSet="utf-8" />
        <meta name="naver-site-verification" content="c1242d82ba892c9ac6e0542fea634ea5829cf148" />
        <meta
          name="google-site-verification"
          content="GRby-SmWvVKq1RGgI73YGfj0NK-nG6c3R6189cBE9Fw"
        />
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css"
        />
        {coreStylesheet && <link rel="preload" href={coreStylesheet} as="style" />}
        {coreScript && coreScript.contentType === "external" && (
          <link rel="preload" href={coreScript.src} as="script" />
        )}
        {iconSprite && (
          // without it, the icons appear a round trip after the page on a first visit; removed
          // from a page without icons (renderWithIconSprite)
          <link
            rel="preload"
            href={iconSprite}
            as="image"
            type="image/svg+xml"
            {...{ [ICON_SPRITE_PRELOAD_ATTR]: "" }}
          />
        )}
        {cfg.theme.cdnCaching && cfg.theme.fontOrigin === "googleFonts" && !fontsPluginOn && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            {/* Font files are fetched with CORS, so only a CORS connection is reused. */}
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            <link rel="stylesheet" href={googleFontHref(cfg.theme)} />
            {cfg.theme.typography.title && (
              <link rel="stylesheet" href={googleFontSubsetHref(cfg.theme, cfg.pageTitle)} />
            )}
          </>
        )}
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <meta property="og:site_name" content={cfg.pageTitle} />
        <meta property="og:title" content={title} />
        <meta property="og:type" content={article ? "article" : "website"} />
        {published && <meta property="article:published_time" content={published} />}
        {modified && <meta property="article:modified_time" content={modified} />}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        {description && <meta name="twitter:description" content={description} />}
        {description && <meta property="og:description" content={description} />}
        <meta property="og:image:alt" content={description || title} />

        {!usesCustomOgImage && (
          <>
            <meta property="og:image" content={ogImageDefaultPath} />
            <meta property="og:image:url" content={ogImageDefaultPath} />
            <meta name="twitter:image" content={ogImageDefaultPath} />
            <meta
              property="og:image:type"
              content={`image/${(getFileExtension(ogImageDefaultPath) ?? ".png").slice(1)}`}
            />
          </>
        )}

        {cfg.baseUrl && (
          <>
            <meta property="twitter:domain" content={cfg.baseUrl}></meta>
            <meta property="og:url" content={pageUrl}></meta>
            <meta property="twitter:url" content={pageUrl}></meta>
          </>
        )}

        {!is404 && cfg.baseUrl && <link rel="canonical" href={pageUrl} />}
        {isNoindex(fileData) && <meta name="robots" content="noindex, follow" />}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={cfg.pageTitle}
          href={`https://${joinSegments(cfg.baseUrl ?? "example.com", "index.xml")}`}
        />
        <link rel="icon" href={iconPath} />
        {description && <meta name="description" content={description} />}
        <meta name="generator" content="Quartz" />
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.setAttribute('saved-theme', 'dark'); try { localStorage.setItem('theme', 'dark'); } catch (_) {}`,
          }}
        />

        {css.map((resource) => CSSResourceToStyleElement(resource, true))}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) => JSResourceToScriptElement(res, true))}
        {additionalHead.map((resource) => {
          if (typeof resource === "function") {
            return resource(fileData)
          } else {
            return resource
          }
        })}
      </head>
    )
  }

  return Head
}) satisfies QuartzComponentConstructor
