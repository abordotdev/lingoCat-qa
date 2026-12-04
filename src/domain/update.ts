/** The hashed file name of a script src, whether it is a path or a full URL. */
export function scriptFile(src: string): string {
  const file = src.split('/').pop() ?? src
  try {
    return decodeURIComponent(file)
  } catch {
    return file
  }
}

/** How often the running app asks the server whether a newer build is up. */
export const UPDATE_CHECK_MS = 10 * 60 * 1000

/** The entry script Vite writes into index.html. */
export function publishedModuleScript(html: string): string {
  const tag = html.match(/<script\b[^>]*\btype="module"[^>]*>/)?.[0]
  return tag?.match(/\ssrc="([^"]+)"/)?.[1] ?? ''
}

/**
 * True when the page is still running an older build than the one the server is serving.
 * The service worker file rarely changes, so this compares the hashed module in index.html.
 */
export function hasNewAppBuild(runningSrc: string, publishedHtml: string): boolean {
  const published = publishedModuleScript(publishedHtml)
  if (!runningSrc || !published) return false
  return scriptFile(runningSrc) !== scriptFile(published)
}
