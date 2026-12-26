import test, { describe } from "node:test"
import assert from "node:assert"
import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { rssFeed, siteMap } from "../plugins/emitters/siteIndex"
import { canonicalUrl, isNoindex, structuredData } from "./seo"
import { FullSlug } from "./path"

const cfg = { baseUrl: "example.com", pageTitle: "Blog" } as GlobalConfiguration
const day = (d: string) => ({ created: new Date(d), modified: new Date(d), published: new Date(d) })
const note = (slug: string, frontmatter = {}, date?: string) =>
  ({
    slug,
    frontmatter: { title: slug, date, ...frontmatter },
    dates: date && day(date),
  }) as unknown as QuartzPluginData

describe("isNoindex", () => {
  test("책을 옮긴 묶음만 해당한다", () => {
    assert.ok(isNoindex(note("a", { category: "경제금융용어 800선" })))
    assert.ok(!isNoindex(note("a", { category: "PMBOK 7판" })))
    assert.ok(!isNoindex(note("a")))
  })
  test("robots로 노트마다 바꿀 수 있다", () => {
    assert.ok(!isNoindex(note("a", { category: "경제금융용어 800선", robots: "index" })))
    assert.ok(isNoindex(note("a", { robots: "noindex" })))
  })
})

describe("대표 주소", () => {
  test("폴더와 한글 주소", () => {
    assert.strictEqual(canonicalUrl(cfg, "index" as FullSlug), "https://example.com/")
    assert.strictEqual(canonicalUrl(cfg, "a/index" as FullSlug), "https://example.com/a/")
    assert.strictEqual(
      canonicalUrl(cfg, "가" as FullSlug),
      `https://example.com/${encodeURI("가")}`,
    )
  })
  test("사이트맵과 구조화 데이터가 같은 주소를 쓴다", () => {
    const data = note("a/b", {}, "2026-01-01")
    const [page] = structuredData(cfg, data, "b", "", [data])["@graph"] as { url: string }[]
    assert.ok(siteMap(cfg, [data]).includes(`<loc>${page.url}</loc>`))
  })
})

describe("사이트맵과 RSS", () => {
  const copied = note("copied", { category: "경제금융용어 800선" }, "2026-03-01")
  test("noindex 노트는 빠지고, 날짜 없는 목록에는 lastmod가 없다", () => {
    const xml = siteMap(cfg, [copied, note("tags/x")])
    assert.ok(!xml.includes("copied") && xml.includes("tags/x") && !xml.includes("lastmod"))
  })
  test("새 글 순서, 같은 날은 뒤 편부터", () => {
    const xml = rssFeed(cfg, [
      note("old", {}, "2026-01-01"),
      note("ep1", { episode: 1 }, "2026-02-01"),
      note("ep2", { episode: 2 }, "2026-02-01"),
      note("dir/index", {}, "2026-03-01"),
      note("about", {}, "2026-03-01"),
      note("undated", { date: undefined }, "2026-03-01"),
      copied,
    ])
    const links = [...xml.matchAll(/<guid>https:\/\/example\.com\/(.*?)<\/guid>/g)].map((m) => m[1])
    assert.deepStrictEqual(links, ["ep2", "ep1", "old"])
  })
})
