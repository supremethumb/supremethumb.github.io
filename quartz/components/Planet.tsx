import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { pathToRoot } from "../util/path"
// @ts-ignore
import script from "./scripts/planet.inline"

/**
 * 홈에서는 노트를 묻어 둔 픽셀 행성을, 다른 화면에서는 같은 행성의 지평선을 보여 준다.
 * 노트는 contentIndex.json에서 읽으므로 따로 만들 파일이 없다.
 */
export default (() => {
  const Planet: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
    if (fileData.slug !== "index") {
      return (
        <>
          <div id="horizon">
            <canvas aria-hidden="true"></canvas>
            <a href={pathToRoot(fileData.slug!)} data-no-popover="true">
              행성으로 돌아가기
            </a>
            <span class="pl-where" hidden></span>
          </div>
          <div id="pl-path" aria-hidden="true" hidden>
            <canvas></canvas>
          </div>
        </>
      )
    }
    return (
      <section id="planet" aria-label="노트를 묻어 둔 픽셀 행성">
        <canvas
          id="pl-world"
          role="img"
          aria-label="픽셀 행성. 같은 노트를 위 검색과 아래 목록에서도 열 수 있습니다."
        ></canvas>
        <header id="pl-top">
          <a class="pl-brand" href="./">
            Supreme Note
          </a>
          <nav aria-label="주 메뉴">
            <a href="./00_lab/">만든 것</a>
            <a href="#다섯-땅의-지도">지식 정원</a>
            <a href="./about">소개</a>
          </nav>
          <form id="pl-search" role="search">
            <input
              id="pl-q"
              type="search"
              placeholder="노트 제목으로 찾기"
              aria-label="노트 제목으로 찾기"
              autocomplete="off"
            />
            <ul id="pl-list" hidden></ul>
          </form>
        </header>
        <div id="pl-say">
          <h1>
            공부한 것 <span data-total>2,549</span>개를 묻어 둔 작은 행성
          </h1>
          <p>걸어 다니다가 아무 데나 파 보세요.</p>
        </div>
        <button id="pl-tag" type="button" tabIndex={-1}>
          <span id="pl-tagname"></span>
          <small>열기</small>
        </button>
        <p id="pl-hover" aria-hidden="true"></p>
        <p id="pl-here" aria-live="polite"></p>
        <div id="pl-hud">
          <div id="pl-lands" role="group" aria-label="지역으로 가기"></div>
          <div id="pl-move">
            <button id="pl-left" type="button" aria-label="왼쪽으로 걷기">
              ◀
            </button>
            <button id="pl-dig" class="pl-gold" type="button">
              땅 파기
            </button>
            <button id="pl-right" type="button" aria-label="오른쪽으로 걷기">
              ▶
            </button>
          </div>
          <div id="pl-bag">
            <button id="pl-sky" type="button"></button>
            <p>
              찾은 노트 <span id="pl-count">0</span> / <span data-total>2,549</span>
            </p>
          </div>
        </div>
        <article id="pl-card" aria-live="polite" hidden>
          <button id="pl-c-close" type="button" aria-label="닫기">
            X
          </button>
          <p class="pl-small" id="pl-c-sub"></p>
          <h2 id="pl-c-title"></h2>
          <p id="pl-c-text"></p>
          <a class="pl-btn pl-gold" id="pl-c-go" href="./" data-no-popover="true"></a>
          <p class="pl-small" id="pl-c-more">
            이어진 노트로 가기
          </p>
          <div id="pl-c-links"></div>
        </article>
      </section>
    )
  }
  Planet.afterDOMLoaded = script as unknown as string
  return Planet
}) satisfies QuartzComponentConstructor
