import { describe, expect, it } from 'vitest'
import { hasNewAppBuild, publishedModuleScript, scriptFile } from '../../src/domain/update'

const page = (file: string) => `<!doctype html><html><head><script type="module" crossorigin src="/assets/${file}"></script></head></html>`

describe('detecting a published app build', () => {
  it('reads the module script from the generated index', () => {
    expect(publishedModuleScript(page('index-aaa.js'))).toBe('/assets/index-aaa.js')
  })

  it('still finds the script when attributes are in another order', () => {
    const html = `<script crossorigin type="module" src="/assets/index-bbb.js"></script>`
    expect(publishedModuleScript(html)).toBe('/assets/index-bbb.js')
  })

  it('compares file names, not the whole URL', () => {
    expect(scriptFile('https://lingocat-app.web.app/assets/index-aaa.js')).toBe('index-aaa.js')
    expect(scriptFile('/assets/index-aaa.js')).toBe('index-aaa.js')
  })

  it('is true when the server has a different hashed bundle', () => {
    expect(hasNewAppBuild('/assets/index-old.js', page('index-new.js'))).toBe(true)
  })

  it('is false when the running page already is the published build', () => {
    expect(hasNewAppBuild('https://lingocat-app.web.app/assets/index-aaa.js', page('index-aaa.js'))).toBe(false)
  })

  it('is false when the html has no module script', () => {
    expect(hasNewAppBuild('/assets/index-aaa.js', '<html></html>')).toBe(false)
  })
})
