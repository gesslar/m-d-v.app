// @ts-check
import {defineConfig, fontProviders} from "astro/config"

// The files come from the installed @fontsource-variable packages.
const provider = fontProviders.npm({remote: false})

// https://astro.build/config
export default defineConfig({
  site: "https://m-d-v.app",
  fonts: [
    {
      provider,
      name: "Comfortaa Variable",
      cssVariable: "--display",
      weights: ["300 700"],
      styles: ["normal"],
      fallbacks: ["system-ui"],
    },
    {
      provider,
      name: "Atkinson Hyperlegible Next Variable",
      cssVariable: "--prose",
      weights: ["200 800"],
      styles: ["normal"],
      fallbacks: ["system-ui"],
    },
    {
      provider,
      name: "Atkinson Hyperlegible Mono Variable",
      cssVariable: "--mono",
      weights: ["200 800"],
      styles: ["normal"],
      fallbacks: ["monospace"],
    },
  ],
})
