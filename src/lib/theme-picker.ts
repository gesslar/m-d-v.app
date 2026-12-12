/** Wires up every [data-theme-picker] group of radios to the page's theme. */
const root = document.documentElement
const inputs = document.querySelectorAll<HTMLInputElement>("[data-theme-picker] input")

for(const input of inputs) {
  input.checked = input.value === (root.dataset.theme ?? "")

  input.addEventListener("change", () => {
    const apply = () => {
      if(input.value) root.dataset.theme = input.value
      else delete root.dataset.theme
    }

    try {
      if(input.value) localStorage.setItem("theme", input.value)
      else localStorage.removeItem("theme")
    } catch {
      // Storage is blocked: the choice lasts until the page is left.
    }

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches

    if(document.startViewTransition && !still) document.startViewTransition(apply)
    else apply()
  })
}
