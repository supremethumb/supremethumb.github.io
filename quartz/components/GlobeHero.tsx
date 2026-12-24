import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
// @ts-ignore
import globeHeroScript from "./scripts/globeHero.inline"

/**
 * Knowledge globe hero for the home page.
 *
 * Every note is a point on a dark globe, grouped into five "knowledge continents"
 * (one per domain folder). Lab projects stand on the globe as amber pins, and arcs
 * fly between linked notes in different domains. The layout is computed in the
 * browser from contentIndex.json, so it follows the notes without a build step.
 */
export default (() => {
  const GlobeHero: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
    if (fileData.slug !== "index") {
      return null
    }

    return (
      <section id="globe-hero" class="globe-hero" aria-label="지식 지구본">
        <header class="gh-top">
          <a class="gh-brand" href="./">
            Supreme Note
          </a>
          <nav class="gh-nav" aria-label="주 메뉴">
            <a href="./00_lab/">만든 것</a>
            <a href="#gh-garden" id="gh-garden-link">
              지식 정원
            </a>
            <a href="./about">소개</a>
          </nav>
          <button class="gh-search" id="gh-search" type="button">
            검색 <kbd>Ctrl K</kbd>
          </button>
        </header>

        <div class="gh-copy">
          <h1>
            배운 것을 연결하고,
            <br />
            <span>AI와 직접 만들어 봅니다.</span>
          </h1>
          <p class="gh-stats">
            <span>
              <b id="gh-n-notes">2,500+</b>개의 노트
            </span>
            <span>
              <b>5</b>개의 지식 대륙
            </span>
            <span>
              만든 것 <b id="gh-n-made">-</b>개
            </span>
          </p>
          <div class="gh-actions">
            <a class="gh-btn gh-primary" href="./00_lab/">
              최근 만든 것 보기
            </a>
            <button class="gh-btn" id="gh-find-btn" type="button" aria-expanded="false">
              노트 찾기
            </button>
          </div>
          <div class="gh-find" id="gh-find" hidden>
            <label class="gh-sr" for="gh-q">
              노트 제목으로 찾기
            </label>
            <input
              id="gh-q"
              type="search"
              placeholder="노트 제목으로 찾기 (예: 제텔카스텐)"
              autocomplete="off"
            />
            <ul id="gh-res" hidden></ul>
          </div>
        </div>

        <div class="gh-labels" id="gh-labels" aria-hidden="true"></div>
        <div class="gh-stage" id="gh-stage">
          <div class="gh-still" aria-hidden="true"></div>
        </div>
        <div class="gh-loading" id="gh-loading" aria-live="polite">
          지구본을 그리는 중…
        </div>
        <div class="gh-chips" id="gh-chips" role="group" aria-label="지식 대륙"></div>
        <div class="gh-card" id="gh-card" role="status"></div>
      </section>
    )
  }

  GlobeHero.afterDOMLoaded = globeHeroScript as unknown as string

  return GlobeHero
}) satisfies QuartzComponentConstructor
