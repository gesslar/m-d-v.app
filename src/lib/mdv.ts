/**
 * Where the site's facts about mdv come from: the latest GitHub release, and
 * the files in the repository at that release's tag. Plain URLs rather than
 * the GitHub API, which rate-limits shared CI runners.
 */
export const REPO = "https://github.com/gesslar/mdv"
export const STORE = "https://apps.microsoft.com/detail/9mzc59706nbn"
const RAW = "https://raw.githubusercontent.com/gesslar/mdv"

/** The bundled themes, as dark/light pairs. The first pair is the default. */
export const THEME_IDS = [
  "tuxedo",
  "suit-and-tie",
  "blackboard",
  "whiteboard",
  "bubblegum-goth",
  "cherry-adjacent",
  "corporate",
  "sky-diving",
] as const

export const DEFAULT_DARK = "tuxedo"
export const DEFAULT_LIGHT = "suit-and-tie"

/** e.g. "v2.5.9", read from where /releases/latest redirects. */
export async function latestTag(): Promise<string> {
  const response = await fetch(`${REPO}/releases/latest`)
  const tag = response.url.match(/\/releases\/tag\/([^/]+)$/)?.[1]

  if(!response.ok || !tag)
    throw new Error(`No release tag at ${response.url} (HTTP ${response.status})`)

  return tag
}

/** A text file from the mdv repository, as of the given tag. */
export async function repoFile(tag: string, path: string): Promise<string> {
  const response = await fetch(`${RAW}/${tag}/${path}`)

  if(!response.ok)
    throw new Error(`${path} at ${tag}: HTTP ${response.status}`)

  return response.text()
}

/** The URL of a release download, confirmed to exist. */
export async function assetUrl(tag: string, suffix: string): Promise<string> {
  const url = `${REPO}/releases/download/${tag}/mdv-${tag.slice(1)}-${suffix}`
  const response = await fetch(url, {method: "HEAD"})

  if(!response.ok)
    throw new Error(`${url}: HTTP ${response.status}`)

  return url
}
