import {defineCollection} from "astro:content"
import {z} from "astro/zod"
import {glob} from "astro/loaders"
import type {Loader, LoaderContext} from "astro/loaders"
import {THEME_IDS, assetUrl, latestTag, repoFile} from "./lib/mdv"

let tag: Promise<string> | undefined
const currentTag = () => tag ??= latestTag()

/**
 * Wrap a fetch from GitHub as a loader. In `astro dev`, a failed fetch keeps
 * whatever was loaded last time, so the site still runs offline. A build fails
 * instead, which leaves the deployed site as it was.
 */
function remote(name: string, load: (context: LoaderContext, tag: string) => Promise<void>): Loader {
  return {
    name,
    load: async context => {
      try {
        await load(context, await currentTag())
      } catch(error) {
        if(!import.meta.env.DEV || context.store.keys().length === 0)
          throw error

        context.logger.warn(`Using the cached copy: ${error}`)
      }
    },
  }
}

const release = defineCollection({
  loader: remote("mdv-release", async({store, parseData}, tag) => {
    const [dmg, appimage] = await Promise.all([
      assetUrl(tag, "macos-arm64.dmg"),
      assetUrl(tag, "x86_64.AppImage"),
    ])
    const id = "latest"

    store.set({id, data: await parseData({id, data: {version: tag.slice(1), dmg, appimage}})})
  }),
  schema: z.object({
    version: z.string(),
    dmg: z.string(),
    appimage: z.string(),
  }),
})

const themes = defineCollection({
  loader: remote("mdv-themes", async({store, parseData}, tag) => {
    await Promise.all(THEME_IDS.map(async id => {
      const body = await repoFile(tag, `resources/themes/${id}.content.json`)

      store.set({id, body, data: await parseData({id, data: JSON.parse(body)})})
    }))
  }),
  schema: z.object({
    name: z.string(),
    type: z.enum(["dark", "light"]),
    colors: z.record(z.string(), z.string()),
  }),
})

/** What changed in each mdv release. The update-history skill writes these. */
const history = defineCollection({
  loader: glob({
    base: "./src/content/history",
    pattern: "*.md",
    generateId: ({entry}) => entry.replace(/\.md$/, ""),
  }),
  schema: z.object({
    date: z.date(),
    summary: z.string(),
  }),
})

export const collections = {release, themes, history}
