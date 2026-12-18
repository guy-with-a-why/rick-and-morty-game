// An init script that times the GPU work of each sampling window on WebGPU with timestamp queries.
// The first pass in a window stamps its start and every pass stamps its end, so the span runs from the
// window's first pass to its last, idle gaps included. The stamps are resolved after every submit.
// `window.closeGpuWindow()` ends the current window, starts reading its stamps and returns its number.
// `await window.gpuTimes()` returns the GPU milliseconds of every closed window that was stamped.
// A device without `timestamp-query` is left alone, and its windows have no GPU time.
export function timeGpuPasses() {
  if (!globalThis.GPUAdapter) return
  const slots = 256
  const states = []
  const byDevice = new WeakMap()
  const byQueue = new WeakMap()
  const byEncoder = new WeakMap()
  const times = {}
  const pending = []
  let current = 0

  const requestDevice = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (descriptor = {}) {
    const timed = this.features.has('timestamp-query')
    const required = [...(descriptor.requiredFeatures ?? [])]
    if (timed && !required.includes('timestamp-query')) required.push('timestamp-query')
    const device = await requestDevice.call(this, { ...descriptor, requiredFeatures: required })
    if (timed) {
      const state = {
        device,
        querySet: device.createQuerySet({ type: 'timestamp', count: 2 * slots }),
        resolve: device.createBuffer({ size: 256 * slots, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        stamped: new Set(),
      }
      states.push(state)
      byDevice.set(device, state)
      byQueue.set(device.queue, state)
    }
    return device
  }

  const createCommandEncoder = GPUDevice.prototype.createCommandEncoder
  GPUDevice.prototype.createCommandEncoder = function (...args) {
    const encoder = createCommandEncoder.apply(this, args)
    if (byDevice.has(this)) byEncoder.set(encoder, byDevice.get(this))
    return encoder
  }

  for (const key of ['beginRenderPass', 'beginComputePass']) {
    const begin = GPUCommandEncoder.prototype[key]
    GPUCommandEncoder.prototype[key] = function (descriptor = {}) {
      const state = byEncoder.get(this)
      if (!state || descriptor.timestampWrites) return begin.call(this, descriptor)
      const slot = current % slots
      const timestampWrites = { querySet: state.querySet, endOfPassWriteIndex: 2 * slot + 1 }
      if (!state.stamped.has(current)) timestampWrites.beginningOfPassWriteIndex = 2 * slot
      state.stamped.add(current)
      return begin.call(this, { ...descriptor, timestampWrites })
    }
  }

  const submit = GPUQueue.prototype.submit
  GPUQueue.prototype.submit = function (buffers) {
    const state = byQueue.get(this)
    if (!state?.stamped.has(current)) return submit.call(this, buffers)
    const slot = current % slots
    const encoder = createCommandEncoder.call(state.device)
    encoder.resolveQuerySet(state.querySet, 2 * slot, 2, state.resolve, 256 * slot)
    return submit.call(this, [...buffers, encoder.finish()])
  }

  window.closeGpuWindow = () => {
    const closed = current++
    for (const state of states) {
      if (!state.stamped.delete(closed)) continue
      const slot = closed % slots
      const read = state.device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
      const encoder = createCommandEncoder.call(state.device)
      encoder.copyBufferToBuffer(state.resolve, 256 * slot, read, 0, 16)
      submit.call(state.device.queue, [encoder.finish()])
      pending.push(
        read.mapAsync(GPUMapMode.READ).then(() => {
          const [begin, end] = new BigUint64Array(read.getMappedRange())
          if (begin > 0n && end >= begin) times[closed] = Number(end - begin) / 1e6
          read.unmap()
          read.destroy()
        }),
      )
    }
    return closed
  }

  window.gpuTimes = async () => {
    await Promise.allSettled(pending.splice(0))
    return times
  }
}
