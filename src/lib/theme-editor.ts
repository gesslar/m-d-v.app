/**
 * The theme maker on /themes/create/. One theme object is the state: every
 * control writes to it, and the preview, the file name and the saved draft are
 * all redrawn from it.
 */
export {}

type Theme = {
  name: string
  type: "dark" | "light"
  spacing?: Record<string, string>
  weights?: Record<string, string>
  colors: Record<string, string>
}

const STORE = "theme-draft"
const bases: Record<string, Theme> = JSON.parse(document.getElementById("theme-bases")!.textContent!)
const BUNDLED = Object.keys(bases)
const KEY_ORDER = Object.keys(bases[BUNDLED[0]].colors)
const TOKENS = KEY_ORDER.filter(key => key.startsWith("syntax.") && !key.endsWith(".style"))

const form = document.querySelector<HTMLFormElement>("[data-theme-editor]")!
const preview = document.querySelector<HTMLElement>("[data-theme-preview]")!
const baseSelect = form.querySelector<HTMLSelectElement>("[name=base]")!
const nameInput = form.querySelector<HTMLInputElement>("[name=name]")!
const fileNote = form.querySelector<HTMLElement>("[data-file-name]")!
const download = form.querySelector<HTMLButtonElement>("[data-download]")!
const opener = form.querySelector<HTMLInputElement>("[data-open]")!

let theme: Theme
let edited = false

const clone = (value: Theme): Theme => JSON.parse(JSON.stringify(value))

/* Colours: "#rgb", "#rrggbb" or "#rrggbbaa". Alpha is kept as the byte it was
 * written with, so loading and saving an untouched colour changes nothing. */
type Colour = {rgb: string, alpha: number}

function parse(text: string): Colour | null {
  const hex = text.trim().replace(/^#/, "").toLowerCase()

  if(!/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(hex)) return null

  const full = hex.length === 3 ? [...hex].map(c => c + c).join("") : hex

  return {rgb: `#${full.slice(0, 6)}`, alpha: full.length === 8 ? parseInt(full.slice(6), 16) : 255}
}

const format = ({rgb, alpha}: Colour) =>
  alpha === 255 ? rgb : rgb + alpha.toString(16).padStart(2, "0")

const toPercent = (alpha: number) => Math.round(alpha / 2.55)
const fromPercent = (percent: number) => Math.round(Math.min(100, Math.max(0, percent)) * 2.55)

/** "My Theme!" becomes "my-theme": the file name, and so the id mdv gives it. */
const slug = (name: string) => name
  .normalize("NFKD")
  .replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "") || "my-theme"

/** Fill any key the theme lacks from the bundled default of the same type. */
function complete(input: Theme): Theme {
  const base = bases[BUNDLED.find(id => bases[id].type === input.type) ?? BUNDLED[0]]

  return {
    ...clone(base),
    ...input,
    spacing: {...base.spacing, ...input.spacing},
    weights: {...base.weights, ...input.weights},
    colors: {...base.colors, ...input.colors},
  }
}

/* Contrast, as WCAG measures it. Each foreground is checked against every
 * background it sits on in mdv, and 4.5:1 passes, syntax colours included,
 * since code is normal-size text. */
const PASS = 4.5

/** Each background, as it reads after "on". */
const BACKGROUNDS: Record<string, string> = {
  "text.background": "the page",
  "code.background": "code blocks",
  "code.inline.background": "inline code",
  "blockquote.background": "quotes",
  "table.header.background": "the header row",
}

const PAIRS: Record<string, string[]> = {
  "text.foreground": ["text.background", "code.background"],
  "link.foreground": ["text.background", "blockquote.background", "table.header.background"],
  "heading.foreground": ["text.background", "blockquote.background"],
  "blockquote.foreground": ["blockquote.background"],
  "table.header.foreground": ["table.header.background"],
  "code.foreground": ["code.inline.background"],
}

type RGB = [number, number, number]

const channels = (rgb: string): RGB => [1, 3, 5].map(i => parseInt(rgb.slice(i, i + 2), 16)) as RGB

/** A colour laid over another: the translucent part lets the lower one through. */
function over(colour: Colour, under: RGB): RGB {
  const a = colour.alpha / 255

  // Rounded like mdv's scripts/theme-contrast.py, so both report the same ratios.
  return channels(colour.rgb).map((c, i) => Math.round(c * a + under[i] * (1 - a))) as RGB
}

function luminance(rgb: RGB) {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255

    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a: RGB, b: RGB) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return (light + 0.05) / (dark + 0.05)
}

function checkContrast() {
  const colour = (key: string) => parse(theme.colors[key] ?? "")
  const page = channels((colour("text.background") ?? {rgb: "#000000"}).rgb)
  const ground = (key: string) => key === "text.background" ? page : over(colour(key) ?? {rgb: "#000000", alpha: 0}, page)

  for(const row of form.querySelectorAll<HTMLElement>("[data-key]")) {
    const key = row.dataset.key!
    const out = row.querySelector<HTMLElement>("[data-contrast]")

    if(!out) continue

    // A missing foreground inherits the body text.
    const fore = colour(key) ?? colour("text.foreground") ?? {rgb: "#ffffff", alpha: 255}
    const grounds = key.startsWith("syntax.") ? ["code.background"] : PAIRS[key] ?? []

    out.replaceChildren(...grounds.map(bg => {
      const behind = ground(bg)
      const value = ratio(over(fore, behind), behind)
      const pass = value >= PASS
      const item = document.createElement("span")

      item.className = pass ? "pass" : "fail"
      // Named by its key, which can be searched for on the page.
      item.append(
        `${pass ? "✓" : "✗"} ${value.toFixed(1)}:1${pass ? "" : " too faint"} on `,
        Object.assign(document.createElement("code"), {textContent: bg}),
      )
      item.title = `${pass ? "Passes" : "Fails"} WCAG AA (${PASS}:1) on ${BACKGROUNDS[bg]}`

      return item
    }))
  }
}

/* Drawing */

function draw() {
  checkContrast()

  for(const [key, value] of Object.entries(theme.colors))
    if(!key.endsWith(".style")) preview.style.setProperty(`--${key.replaceAll(".", "-")}`, value)

  // Every token, styled or not, so going back to Normal clears the old style.
  for(const key of TOKENS) {
    const style = theme.colors[`${key}.style`] ?? ""
    const name = `--${key.replaceAll(".", "-")}`

    preview.style.setProperty(`${name}-weight`, style.includes("bold") ? "bold" : "normal")
    preview.style.setProperty(`${name}-slant`, style.includes("italic") ? "italic" : "normal")
  }

  for(const [key, value] of Object.entries(theme.spacing ?? {}))
    preview.style.setProperty(`--space-${key.replaceAll(".", "-")}`, value)

  preview.style.setProperty("--heading-weight", theme.weights?.heading || "200")
  preview.style.colorScheme = theme.type

  const id = slug(theme.name)
  const clash = BUNDLED.includes(id)

  fileNote.textContent = clash
    ? `“${id}” is the name of a theme that comes with mdv, which would refuse it. Choose another name.`
    : `Saves as ${id}.content.json`
  fileNote.classList.toggle("warn", clash)
  download.disabled = clash

  try {
    localStorage.setItem(STORE, JSON.stringify(theme))
  } catch {
    // Storage is blocked: the work lasts until the page is left.
  }
}

/** Put every control in step with the theme, after loading one. */
function fill() {
  nameInput.value = theme.name
  form.querySelector<HTMLInputElement>(`[name=type][value=${theme.type}]`)!.checked = true
  form.querySelector<HTMLInputElement>("[name=weight]")!.value = theme.weights?.heading || "200"

  for(const input of form.querySelectorAll<HTMLInputElement>("[data-spacing]"))
    input.value = theme.spacing?.[input.dataset.spacing!] ?? ""

  for(const row of form.querySelectorAll<HTMLElement>("[data-key]")) {
    const key = row.dataset.key!
    const colour = parse(theme.colors[key] ?? "") ?? {rgb: "#000000", alpha: 255}

    showColour(row, colour)

    const style = row.querySelector<HTMLSelectElement>("[data-style]")

    if(style) style.value = theme.colors[`${key}.style`] ?? ""
  }

  draw()
}

function showColour(row: HTMLElement, colour: Colour, except?: Element) {
  const set = (selector: string, value: string) => {
    const input = row.querySelector<HTMLInputElement>(selector)

    if(input && input !== except) input.value = value
  }

  set("[data-picker]", colour.rgb)
  set("[data-hex]", format(colour))
  set("[data-slider]", String(toPercent(colour.alpha)))
  set("[data-percent]", String(toPercent(colour.alpha)))
  row.querySelector("[data-hex]")!.removeAttribute("aria-invalid")
}

/** Switch to another theme. If it can't be shown, the old one comes back. */
function load(next: Theme) {
  const previous = theme

  try {
    theme = complete(next)
    fill()
    edited = false
  } catch(error) {
    if(!previous) throw error

    theme = previous
    fill()
    throw error
  }
}

/* Wiring */

for(const row of form.querySelectorAll<HTMLElement>("[data-key]")) {
  const key = row.dataset.key!
  const current = () => parse(theme.colors[key]) ?? {rgb: "#000000", alpha: 255}

  const commit = (colour: Colour, from: Element) => {
    theme.colors[key] = format(colour)
    edited = true
    showColour(row, colour, from)
    draw()
  }

  row.querySelector("[data-picker]")!.addEventListener("input", event => {
    const input = event.currentTarget as HTMLInputElement

    commit({...current(), rgb: input.value}, input)
  })

  const hex = row.querySelector<HTMLInputElement>("[data-hex]")!

  hex.addEventListener("input", () => {
    const colour = parse(hex.value)

    if(!colour) return hex.setAttribute("aria-invalid", "true")

    // Syntax colours stay solid; see THEMING.md.
    if(!row.querySelector("[data-slider]")) colour.alpha = 255

    commit(colour, hex)
  })

  hex.addEventListener("change", () => showColour(row, current()))

  row.querySelector("[data-slider]")?.addEventListener("input", event => {
    const input = event.currentTarget as HTMLInputElement

    commit({...current(), alpha: fromPercent(Number(input.value))}, input)
  })

  const percent = row.querySelector<HTMLInputElement>("[data-percent]")

  percent?.addEventListener("input", () => {
    if(percent.value.trim() === "" || !Number.isFinite(percent.valueAsNumber)) return

    commit({...current(), alpha: fromPercent(percent.valueAsNumber)}, percent)
  })

  percent?.addEventListener("change", () => showColour(row, current()))

  const style = row.querySelector<HTMLSelectElement>("[data-style]")

  style?.addEventListener("change", () => {
    if(style.value) theme.colors[`${key}.style`] = style.value
    else delete theme.colors[`${key}.style`]

    edited = true
    draw()
  })
}

nameInput.addEventListener("input", () => {
  theme.name = nameInput.value
  edited = true
  draw()
})

for(const radio of form.querySelectorAll<HTMLInputElement>("[name=type]")) {
  radio.addEventListener("change", () => {
    theme.type = radio.value as Theme["type"]
    edited = true
    draw()
  })
}

form.querySelector("[name=weight]")!.addEventListener("input", event => {
  theme.weights = {...theme.weights, heading: (event.currentTarget as HTMLInputElement).value}
  edited = true
  draw()
})

for(const input of form.querySelectorAll<HTMLInputElement>("[data-spacing]")) {
  input.addEventListener("input", () => {
    theme.spacing = {...theme.spacing, [input.dataset.spacing!]: input.value}
    edited = true
    draw()
  })
}

const ask = () => !edited || confirm("Start again? The changes you've made will be lost.")

baseSelect.addEventListener("change", () => {
  if(!baseSelect.value) return

  if(!ask()) {
    baseSelect.value = ""
    return
  }

  load({...clone(bases[baseSelect.value]), name: `My ${bases[baseSelect.value].type} theme`})
  baseSelect.value = ""
})

opener.addEventListener("change", () => {
  const file = opener.files?.[0]

  opener.value = ""

  if(file) open(file)
})

/* A file dropped anywhere on the page opens too. */
let depth = 0
const dragging = (on: boolean) => document.documentElement.classList.toggle("dragging", on)
const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files")

addEventListener("dragenter", event => {
  if(!hasFile(event)) return

  depth++
  dragging(true)
})

addEventListener("dragleave", event => {
  if(hasFile(event) && --depth <= 0) dragging(false)
})

addEventListener("dragover", event => {
  if(hasFile(event)) event.preventDefault()
})

addEventListener("drop", event => {
  if(!hasFile(event)) return

  event.preventDefault()
  depth = 0
  dragging(false)

  const file = event.dataTransfer!.files[0]

  if(file) open(file)
})

async function open(file: File) {
  if(!ask()) return

  try {
    const data = JSON.parse(await file.text())

    if(typeof data?.colors !== "object" || !Object.keys(data.colors).length)
      throw new Error("It has no \"colors\" section.")

    if(data.type !== "dark" && data.type !== "light")
      throw new Error("Its \"type\" must be \"dark\" or \"light\".")

    for(const section of ["colors", "spacing", "weights"]) {
      const values = data[section] ?? {}

      if(typeof values !== "object" || Object.values(values).some(value => typeof value !== "string"))
        throw new Error(`Everything in its "${section}" section must be text in quotes.`)
    }

    load({...data, name: String(data.name ?? file.name.replace(/\..*$/, ""))})
  } catch(error) {
    alert(`That file isn't a theme mdv can read. ${error instanceof Error ? error.message : ""}`)
  }
}

download.addEventListener("click", () => {
  const colors = Object.fromEntries([
    ...KEY_ORDER.filter(key => key in theme.colors),
    ...Object.keys(theme.colors).filter(key => !KEY_ORDER.includes(key)),
  ].map(key => [key, theme.colors[key]]))

  const file = {name: theme.name.trim() || "My theme", type: theme.type, spacing: theme.spacing, weights: theme.weights, colors}
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(file, null, 2)}\n`], {type: "application/json"}))
  const link = Object.assign(document.createElement("a"), {href: url, download: `${slug(theme.name)}.content.json`})

  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
})

form.addEventListener("submit", event => event.preventDefault())

/* Start from the saved draft, or else the default dark theme. */
let draft: Theme | null = null

try {
  draft = JSON.parse(localStorage.getItem(STORE) ?? "null")
} catch {
  // Nothing saved, or storage is blocked.
}

const fresh = () => load({...clone(bases[BUNDLED[0]]), name: "My dark theme"})

try {
  if(!draft?.colors) throw new Error("No draft")

  load(draft)
  edited = true
} catch {
  // A draft this page can't show is set aside, not left to break it.
  fresh()
}
