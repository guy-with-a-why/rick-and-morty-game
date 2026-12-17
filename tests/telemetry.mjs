// Reads `window.telemetry`, the contract in ADR 13.
export const read = (page) => page.evaluate(() => window.telemetry)

// Waits until the field at a dotted path matches. A string matches when it includes the expected text.
export function field(page, path, expected, options) {
  return page.waitForFunction(
    ({ path, expected }) => {
      const value = path.split('.').reduce((v, key) => v?.[key], window.telemetry)
      return typeof expected === 'string' && typeof value === 'string' ? value.includes(expected) : value === expected
    },
    { path, expected },
    options,
  )
}

// Waits until the game is running with its character settled on the ground.
// A build with no character body reports `grounded: null` and counts as settled.
export const settled = (page, options) =>
  page.waitForFunction(
    () => window.telemetry?.state === 'active' && window.telemetry.grounded !== false,
    undefined,
    options,
  )
