// Nearby pieces share a batch, so each camera can cull whole sections of the house.
// Cells are 4 m inside the block and 12 m beyond it. Pieces wider than a cell join the shell.
export function cell(center: { x: number; z: number }, span: { x: number; z: number }) {
  const size = center.x < -4 || center.x > 27 || center.z < -16 || center.z > 5 ? 12 : 4
  if (Math.max(span.x, span.z) > size) return 'shell'
  return [size, Math.floor(center.x / size), Math.floor(center.z / size)].join('/')
}
