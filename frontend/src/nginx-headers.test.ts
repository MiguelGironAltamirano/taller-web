import { describe, expect, it } from 'vitest'
import nginx from '../nginx.conf?raw'
import headers from '../security-headers.conf?raw'

// Findings of the OWASP ZAP baseline scan on staging (docs/seguridad/revision-owasp.md, «Análisis dinámico»).
// add_header inside a location replaces every header inherited from the server block, so each location that serves
// the SPA includes the shared file instead of repeating (and eventually forgetting) the headers.

const INCLUDE = 'include /etc/nginx/snippets/security-headers.conf;'

/** Body of `location <path> { … }` in nginx.conf (the SPA locations hold no nested blocks). */
function location(path: string): string {
  const start = nginx.indexOf(`location ${path} {`)
  expect(start, `location ${path} exists`).toBeGreaterThanOrEqual(0)
  return nginx.slice(start, nginx.indexOf('}', start))
}

function header(name: string): string {
  return new RegExp(`add_header ${name} "([^"]+)" always;`).exec(headers)?.[1] ?? ''
}

describe('nginx security headers', () => {
  it('keeps the existing protections', () => {
    expect(header('X-Content-Type-Options')).toBe('nosniff')
    expect(header('X-Frame-Options')).toBe('DENY')
    expect(header('Referrer-Policy')).toBe('no-referrer')
    expect(header('Content-Security-Policy')).toContain("default-src 'self'")
  })

  it('tells browsers to use HTTPS only, for a year (ZAP 10035)', () => {
    expect(header('Strict-Transport-Security')).toBe('max-age=31536000')
  })

  it('turns off browser features the app does not use, but not passkeys (ZAP 10063)', () => {
    const policy = header('Permissions-Policy')
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment']) expect(policy).toContain(`${feature}=()`)
    expect(policy).not.toContain('publickey-credentials')
  })

  it('isolates the window and the resources from other origins (ZAP 90004)', () => {
    expect(header('Cross-Origin-Opener-Policy')).toBe('same-origin')
    expect(header('Cross-Origin-Resource-Policy')).toBe('same-origin')
  })

  it('does not reveal the nginx version (ZAP 10036, 20020)', () => {
    expect(nginx).toMatch(/^\s*server_tokens off;/m)
  })
})

describe('nginx caching of the SPA (ZAP 10049, 10015)', () => {
  it('revalidates index.html and the unversioned files, so a deployment is seen at once', () => {
    const root = location('/')
    expect(root).toContain(INCLUDE)
    expect(root).toContain('add_header Cache-Control "no-cache" always;')
  })

  it('caches the hashed build assets for a year, since their name changes with their content', () => {
    const assets = location('/assets/')
    expect(assets).toContain(INCLUDE)
    expect(assets).toContain('add_header Cache-Control "public, max-age=31536000, immutable" always;')
    expect(assets).toContain('try_files $uri =404;')
  })
})
