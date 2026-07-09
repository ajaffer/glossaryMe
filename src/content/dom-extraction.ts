// DESIGN INTENT: Pull only human-readable prose/code from the page and drop chrome (nav/aside/etc.).
// The cleaned text is sent to the model and discarded; it should never be persisted (see capture
// service's privacy invariant).

import { canonicalizeUrl, domainFromUrl } from '@/domain/term-normalizer'
import type { ExtractedPage } from '@/domain/models'

const _BLOCK_SELECTORS = [
  'nav',
  'header',
  'footer',
  'aside',
  'script',
  'style',
  'noscript',
  'form',
  'button',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[aria-hidden="true"]',
  '.sidebar',
  '.nav',
  '.menu',
  '.advertisement',
  '.ad',
  '.cookie',
  '.comments',
]

const _CONTENT_SELECTORS = ['article', 'main', '[role="main"]', '#content', '.content']

const _TEXT_SELECTORS = 'h1, h2, h3, h4, h5, h6, p, li, pre, code, td, th, blockquote, dd, dt'

/** Extract readable content from the current document, trimmed to `maxChars`. */
export function extractReadablePage(maxChars: number): ExtractedPage {
  const root = _pickRoot()
  const clone = _cleanClone(root)
  let text = _collectText(clone)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const wordCount = text ? text.split(/\s+/).length : 0
  if (text.length > maxChars) text = text.slice(0, maxChars)
  return {
    url: location.href,
    canonicalUrl: _canonical(),
    title: document.title || location.href,
    domain: domainFromUrl(location.href),
    text,
    wordCount,
  }
}

function _pickRoot(): HTMLElement {
  for (const sel of _CONTENT_SELECTORS) {
    const el = document.querySelector<HTMLElement>(sel)
    if (el && (el.innerText?.trim().length ?? 0) > 200) return el
  }
  return document.body
}

function _cleanClone(root: HTMLElement): HTMLElement {
  const clone = root.cloneNode(true) as HTMLElement
  for (const sel of _BLOCK_SELECTORS) clone.querySelectorAll(sel).forEach((n) => n.remove())
  return clone
}

function _collectText(root: HTMLElement): string {
  const parts: string[] = []
  const seen = new Set<string>()
  root.querySelectorAll(_TEXT_SELECTORS).forEach((node) => {
    const text = (node as HTMLElement).innerText?.replace(/\s+\n/g, '\n').trim()
    if (!text || text.length < 3 || seen.has(text)) return
    seen.add(text)
    parts.push(text)
  })
  return parts.length ? parts.join('\n\n') : (root.innerText?.trim() ?? '')
}

function _canonical(): string {
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  return canonicalizeUrl(link?.href || location.href)
}
