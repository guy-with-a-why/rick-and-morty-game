import { chromium } from 'playwright-core'

// CHROME_CHANNEL: `chrome` (default), `chromium`, or `bundled` for Playwright's headless shell.
// GPU: unset falls back to SwiftShader where there is no GPU.
//   `integrated` renders on the default EGL device. `nvidia` renders through PRIME offload.
const gpus = {
  integrated: { env: {}, args: ['--use-angle=gl-egl'] },
  nvidia: {
    env: {
      __NV_PRIME_RENDER_OFFLOAD: '1',
      __GLX_VENDOR_LIBRARY_NAME: 'nvidia',
      __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json',
    },
    args: ['--use-angle=gl-egl'],
  },
}

// Start-up includes a fixed 6 s splash and shader warm-up, which take minutes on SwiftShader.
export const startup = { timeout: 180000 }

export function launch({ args = [], headless = true, ...options } = {}) {
  const channel = process.env.CHROME_CHANNEL ?? 'chrome'
  const gpu = gpus[process.env.GPU]
  if (process.env.GPU && !gpu) throw new Error('Unknown GPU ' + process.env.GPU)
  return chromium.launch({
    ...options,
    channel: channel === 'bundled' ? undefined : channel,
    headless,
    env: gpu ? { ...process.env, ...gpu.env } : undefined,
    args: [
      '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--enable-precise-memory-info', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
      ...(gpu?.args ?? []), ...args],
  })
}
