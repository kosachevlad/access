import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Existing component tests exercise the upstream English labels. Keep those
// assertions focused on behavior; the Ukrainian dictionary is checked separately.
vi.mock('./i18n/uk', async () => {
  const actual = await vi.importActual<typeof import('./i18n/uk')>('./i18n/uk')
  return {
    ...actual,
    t: (label: string) => label,
    pluralUk: (count: number, one: string) => {
      const word = one === 'стовпець' ? 'column' : 'row'
      return word + (count === 1 ? '' : 's')
    },
  }
})

// Mock matchMedia for responsive components
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

// Mock ResizeObserver for virtual scroll and responsive layouts
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(window, 'ResizeObserver', {
  writable: true,
  value: ResizeObserverMock,
})

// Mock Range.getClientRects for CodeMirror (jsdom doesn't support it)
Range.prototype.getClientRects = function() {
  return {
    length: 0,
    item: () => null,
    [Symbol.iterator]: function* () {},
  } as DOMRectList
}

Range.prototype.getBoundingClientRect = function() {
  return {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    toJSON: () => ({}),
  }
}

// Mock document.elementFromPoint for CodeMirror
document.elementFromPoint = function() {
  return null
}
