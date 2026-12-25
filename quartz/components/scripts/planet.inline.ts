import { startHome } from "./planet/home"
import { startNote } from "./planet/note"

// 탐색기는 지금 노트를 보여 주려고 scrollIntoView를 부르는데, 머리에 지평선이 생긴 뒤로는
// 화면 전체가 함께 밀린다. 탐색기 안에서만 움직이게 한다.
const scrollIntoView = Element.prototype.scrollIntoView
Element.prototype.scrollIntoView = function (arg) {
  const list = this.closest(".explorer-ul")
  if (!list) return scrollIntoView.call(this, arg)
  const gap = this.getBoundingClientRect().top - list.getBoundingClientRect().top
  list.scrollTop += gap - list.clientHeight / 3
}

let running: Element | null = null
async function boot() {
  const hero = document.getElementById("planet")
  const box = document.getElementById("horizon")
  const el = hero ?? box
  if (!el || el === running) return
  running = el
  let stop: (() => void) | undefined
  let gone = false
  // @ts-ignore addCleanup은 Quartz의 화면 전환기가 준다
  window.addCleanup?.(() => {
    gone = true
    running = null
    stop?.()
  })
  try {
    if (hero) {
      // @ts-ignore fetchData는 Quartz가 모든 화면에 넣어 준다
      const index = await fetchData
      if (!gone) stop = startHome(hero, index) as () => void
    } else if (box) {
      stop = startNote(box, document.body.dataset.slug ?? "") as () => void
    }
  } catch (err) {
    console.error(err)
    el.classList.add("failed")
  }
}
document.addEventListener("nav", boot)
