// @ts-nocheck: 검색 색인에서 행성에 쓸 만큼만 추린다
export const FOLDERS = ["01_IT Tech", "02_Economics", "03_Management", "04_Design", "05_Humanities"]
export const MOC = [
  "01_it-tech/00_02_it_tech_moc",
  "02_economics/00_02_economics_moc",
  "03_management/00_03_management_moc",
  "04_design/00_04_design_moc",
  "05_humanities/00_05_humanities_moc",
]
export const landOfSlug = (slug) =>
  FOLDERS.findIndex((f) => slug.toLowerCase().startsWith(f.toLowerCase().replace(/ /g, "-") + "/"))

const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'", "#039": "'" }
// 빌드에서도 쓰므로 화면(document)에 기대지 않는다
export const plain = (t) =>
  t
    .replace(/&(#?\w+);/g, (m, k) => ENTITY[k] ?? m)
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/\s+/g, " ")
    .trim()
export const noteTitle = (t) => plain(t).replace(/^\d+\.\s*/, "")
// 본문 앞부분에서 정의 한 문장을 골라낸다
export function gist(title, content) {
  let c = plain((content || "").slice(0, 700))
  const m = c.slice(0, 260).match(/(?:정의|개념)\s/)
  if (m) c = c.slice(m.index + m[0].length)
  else if (c.startsWith(title + " ")) c = c.slice(title.length)
  c = c
    .replace(/^[\s\-:·>]+/, "")
    .replace(/\((?:Definition|Overview|Concept)\)\s*/g, "")
    .split(/\s(?:상세 설명|나\.|II\.|2\.|핵심 개념|주요 특징)\s/)[0]
  if (/^(학습:|관련 노트|\(Map of)/.test(c)) return ""
  const end = c.slice(20).search(/[다음임함]\.(\s|$)/)
  if (end >= 0 && end < 100) return c.slice(0, end + 22)
  return c.length > 92 ? c.slice(0, 92).trimEnd() + "…" : c
}
export function readNotes(index) {
  const rows = [],
    at = new Map()
  for (const e of Object.values(index)) {
    if (!e?.slug || !e.title || !e.filePath || e.slug.startsWith("tags/")) continue
    const land = FOLDERS.findIndex((f) => e.filePath.startsWith(f + "/"))
    if (land < 0) continue
    at.set(e.slug, rows.length)
    rows.push({ e, land, links: new Set() })
  }
  rows.forEach((r, i) =>
    (r.e.links || []).forEach((l) => {
      const j = at.get(l)
      if (j !== undefined && j !== i) {
        r.links.add(j)
        rows[j].links.add(i)
      }
    }),
  )
  return rows.map((r) => {
    const title = noteTitle(r.e.title)
    return {
      title,
      slug: r.e.slug,
      land: r.land,
      deg: r.links.size,
      get near() {
        return [...r.links]
          .filter((j) => !rows[j].e.slug.includes("_moc"))
          .sort((a, b) => rows[b].links.size - rows[a].links.size)
          .slice(0, 4)
      },
    }
  })
}
