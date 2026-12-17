// The `window.telemetry` contract from ADR 13. Browser suites read this object, never the debug panel.
export type PortalState = 'idle' | 'waiting' | 'preparing' | 'open' | 'closing'

export interface Telemetry {
  version: 1
  build: 'three' | 'bevy'
  backend: 'webgl2' | 'webgpu'
  state: 'menu' | 'active' | 'paused'
  room: string | null
  position: [number, number, number]
  look: [number, number]
  grounded: boolean | null
  portal: { state: PortalState; target: string | null; pair: string | null; trips: number }
  frame: { count: number; ms: number }
  detail: Record<string, unknown>
}

export function createTelemetry(): Telemetry {
  return {
    version: 1,
    build: 'three',
    backend: 'webgl2',
    state: 'menu',
    room: null,
    position: [0, 0, 0],
    look: [0, 0],
    grounded: null,
    portal: { state: 'idle', target: null, pair: null, trips: 0 },
    frame: { count: 0, ms: 0 },
    detail: {},
  }
}

export function portalState(preparing: boolean, closing: boolean, open: boolean, waiting: boolean): PortalState {
  if (preparing) return 'preparing'
  if (closing) return 'closing'
  if (open) return 'open'
  return waiting ? 'waiting' : 'idle'
}

const worlds: Record<string, string> = { garage: 'Garage A', lab: 'Underground B' }
const fixed = (values: number[], digits: number) => values.map((n) => n.toFixed(digits)).join(' ')

// The F3 panel, for people. Its layout is not a contract.
export function panel(t: Telemetry): string {
  const detail = t.detail as { seed?: number; art?: string; morty?: number[]; house?: string; jerry?: string; breeze?: string }
  return [
    'WORLD   ' + (worlds[t.room ?? ''] ?? t.room ?? '—'),
    'FRAME   ' + t.frame.ms.toFixed(1) + ' ms',
    'XYZ     ' + fixed(t.position, 3),
    'STATE   ' + t.state + ' / ' + (t.grounded ? 'ground' : 'air'),
    'LOOK    ' + fixed(t.look, 3),
    'PORTAL  ' + t.portal.state,
    'TARGET  ' + (t.portal.target ?? 'blocked'),
    'PAIR    ' + (t.portal.pair === 'local' ? 'local · left ↔ right' : (t.portal.pair ?? '—')),
    'SEED    ' + (detail.seed ?? '—') + '   TRIPS  ' + t.portal.trips,
    'ART     ' + (detail.art ?? '—'),
    'MORTY   ' + (detail.morty ? fixed(detail.morty, 2) : '—'),
    'HOUSE   ' + (detail.house ?? '—'),
    'JERRY   ' + (detail.jerry ?? '—'),
    'BREEZE  ' + (detail.breeze ?? '—'),
  ].join('\n')
}
