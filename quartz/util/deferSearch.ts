/**
 * 검색 플러그인 1.1은 색인을 만들 때 글자마다 정규식을 돌려, 한글 노트가 많으면 첫 검색이 두 배 넘게 느리다.
 * 결과는 그대로 두고 필요 없는 일만 건너뛴다. 플러그인 코드가 바뀌어 자리를 못 찾으면 손대지 않는다.
 */
export function speedUpIndexing(script: string): string {
  return (
    script
      // 이미 나온 글자와 한 글자짜리는 더 나눌 것이 없다
      .replace(
        /(\w+)=new Set,(\w+)=(\w+)=>\{\3&&!\1\.has\(\3\)&&\(\1\.add\(\3\),\w+\.push\(\3\)\)\};for\(let (\w+) of [\w$]+\(\w+\)\)\{\2\(\4\);/,
        (loop, seen, add, _x, token) =>
          loop.replace(
            `{${add}(${token});`,
            `{if(${seen}.has(${token}))continue;${add}(${token});if(${token}.length===1)continue;`,
          ),
      )
      // 악센트 붙은 로마자가 없으면 악센트를 떼지 않는다
      .replace(
        /function ([\w$]+)\((\w+)\)\{(?=return \2\.normalize\("NFD"\)\.replace\()/,
        (start, _name, text) =>
          `${start}if(!/[\\u00C0-\\u024F\\u1E00-\\u1EFF\\u212A\\u212B\\p{M}]/u.test(${text}))return ${text}.normalize("NFC");`,
      )
  )
}

/**
 * 검색 플러그인은 화면이 열리자마자 모든 노트 본문(압축 뒤 2.5MB)을 받아 색인을 만든다.
 * 이 함수는 플러그인 스크립트를 감싸 검색을 쓰려 할 때 비로소 돌게 한다. 다른 스크립트는 그대로 둔다.
 */
export function deferSearch(script: string): string {
  // 홈의 행성도 search-container를 살피므로 검색 결과 카드로 알아본다
  if (!script.includes("result-card") || !/\bfetchData\b/.test(script)) return script

  const onNav = /document\.addEventListener\("nav",\s*([\w$]+)\)/g
  if ([...script.matchAll(onNav)].length !== 1) {
    throw new Error(
      "검색 플러그인의 시작 코드가 바뀌어 늦게 불러올 수 없습니다. quartz/util/deferSearch.ts를 고쳐 주세요.",
    )
  }
  const search = speedUpIndexing(script)
    .replace(/\bfetchData\b/g, "fetchSearchData()")
    // 첫 화면의 nav는 이미 지나갔으므로 지금 화면에는 직접 붙인다
    .replace(onNav, (listen, init) => `${listen};searchReady=${init}()`)

  return `
let searchReady, loading;
const run = () => { ${search} };
// 첫 nav보다 먼저 돌면 플러그인이 두 번 시작해 색인이 겹친다
const started = new Promise((done) => document.addEventListener("nav", done, { once: true }));
const load = () => {
  if (!loading) {
    loading = started.then(fetchSearchData).then(() => { run(); return searchReady; });
    // 받지 못했으면 다음에 누를 때 다시 받는다
    loading.catch(() => { loading = undefined; });
  }
  return loading;
};
let ready = false, waiting = false;
const open = async (again) => {
  if (waiting) return;
  waiting = true;
  const path = location.pathname;
  const button = document.querySelector(".search .search-button");
  button?.setAttribute("aria-busy", "true");
  try {
    await load();
    ready = true;
    if (location.pathname === path) again();
  } catch (err) {
    console.error(err);
  } finally {
    waiting = false;
    button?.removeAttribute("aria-busy");
  }
};
const near = (e) => {
  if (!ready && e.target instanceof Element && e.target.closest(".search-button")) load();
};
document.addEventListener("pointerover", near);
document.addEventListener("focusin", near);
document.addEventListener("click", (e) => {
  const button = e.target instanceof Element && e.target.closest(".search-button");
  if (ready || !button) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  open(() => document.querySelector(".search .search-button")?.click());
}, true);
document.addEventListener("keydown", (e) => {
  if (ready || e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  const { key, ctrlKey, metaKey, shiftKey } = e;
  open(() => document.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey, metaKey, shiftKey, bubbles: true, cancelable: true })));
}, true);
// 검색 결과에서 넘어온 화면은 찾은 자리로 옮겨 가야 하므로 바로 불러온다
if (sessionStorage.getItem("search-term")) load().then(() => { ready = true; }, () => {});
`
}
