import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "node:fs"
import { deferSearch, speedUpIndexing } from "./deferSearch"

describe("deferSearch", () => {
  test("다른 스크립트는 그대로 둔다", () => {
    const planet = `const q = ".search-container.active"; document.addEventListener("nav", go); await fetchData`
    assert.strictEqual(deferSearch(planet), planet)
  })

  test("검색은 전체 색인을 쓰고, 부를 때까지 돌지 않는다", () => {
    const out = deferSearch(
      `const q = "result-card"; async function a(){ await fetchData } document.addEventListener("nav",a);`,
    )
    assert.match(out, /const run = \(\) => \{/)
    assert.match(out, /await fetchSearchData\(\)/)
    assert.match(out, /document\.addEventListener\("nav",a\);searchReady=a\(\);/)
    assert.doesNotThrow(() => new Function(out))
  })

  test("시작 코드를 못 찾으면 빌드를 멈춘다", () => {
    assert.throws(() => deferSearch(`"result-card"; await fetchData`))
  })

  test("설치된 검색 플러그인에 맞는다", async (t) => {
    const entry = "node_modules/@quartz-community/search/dist/index.js"
    if (!fs.existsSync(entry)) return t.skip("플러그인이 설치되지 않음")
    const { Search } = await import(`../../${entry}`)
    const scripts = [Search().afterDOMLoaded].flat()
    assert.ok(scripts.some((s: string) => deferSearch(s) !== s))
  })

  test("설치된 검색 플러그인의 색인 코드 두 곳을 빠르게 한다", async (t) => {
    const entry = "node_modules/@quartz-community/search/dist/index.js"
    if (!fs.existsSync(entry)) return t.skip("플러그인이 설치되지 않음")
    const { Search } = await import(`../../${entry}`)
    const script = [Search().afterDOMLoaded].flat().find((s: string) => s.includes("result-card"))
    const fast = speedUpIndexing(script)
    assert.match(fast, /\.has\(\w+\)\)continue;\w+\(\w+\);if\(\w+\.length===1\)continue;/)
    assert.match(fast, /\\p\{M\}\]\/u\.test\(\w+\)\)return \w+\.normalize\("NFC"\);return/)
  })
})
