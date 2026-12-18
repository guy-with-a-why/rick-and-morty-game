// An init script that counts draw calls and triangles for WebGL2 and WebGPU, and times each frame's cost.
// Triangles count triangle lists only. Indirect draws hide their counts, so they are counted apart.
// On WebGL2, cost runs from the start of a frame's animation callbacks until `gl.finish()` returns, and
// `wait` is the part spent inside `gl.finish()`.
// On WebGPU it covers the callbacks alone. `tests/gpu-time.mjs` times the GPU work, added once it is read back.
// `window.resetStats()` returns the totals since the last call and starts again. `window` numbers the
// GPU timing window it closes, when `tests/gpu-time.mjs` is installed.
export function countDraws() {
  let calls = 0,
    triangles = 0,
    indirect = 0,
    cost = 0,
    wait = 0,
    context
  const proto = WebGL2RenderingContext.prototype
  for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = proto[key]
    proto[key] = function (...args) {
      context = this
      calls++
      if (args[0] === 4)
        triangles += (args[key.includes('Arrays') ? 2 : 1] / 3) * (key.includes('Instanced') ? args.at(-1) : 1)
      return draw.apply(this, args)
    }
  }
  if (globalThis.GPURenderPassEncoder) {
    const topology = new WeakMap()
    const current = new WeakMap()
    for (const key of ['createRenderPipeline', 'createRenderPipelineAsync']) {
      const create = GPUDevice.prototype[key]
      GPUDevice.prototype[key] = function (descriptor) {
        const shape = descriptor.primitive?.topology ?? 'triangle-list'
        const result = create.call(this, descriptor)
        if (result instanceof Promise) return result.then((pipeline) => (topology.set(pipeline, shape), pipeline))
        topology.set(result, shape)
        return result
      }
    }
    const pass = GPURenderPassEncoder.prototype
    const setPipeline = pass.setPipeline
    pass.setPipeline = function (pipeline) {
      current.set(this, topology.get(pipeline))
      return setPipeline.call(this, pipeline)
    }
    for (const key of ['draw', 'drawIndexed']) {
      const draw = pass[key]
      pass[key] = function (count, instances = 1, ...rest) {
        calls++
        if (current.get(this) === 'triangle-list') triangles += (count / 3) * instances
        return draw.call(this, count, instances, ...rest)
      }
    }
    for (const key of ['drawIndirect', 'drawIndexedIndirect']) {
      const draw = pass[key]
      pass[key] = function (...args) {
        calls++
        indirect++
        return draw.apply(this, args)
      }
    }
  }
  const frame = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) =>
    frame((now) => {
      const start = performance.now()
      callback(now)
      const finish = performance.now()
      context?.finish()
      wait += performance.now() - finish
      cost += performance.now() - start
    })
  window.resetStats = () => {
    const result = { calls, triangles, indirect, cost, wait, window: window.closeGpuWindow?.() }
    calls = triangles = indirect = cost = wait = 0
    return result
  }
}
