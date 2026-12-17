// The TypeScript game's ink edge (src/ink.ts), reading linear depth from the alpha the toon pass wrote.
// For perspective depth d, (d' - d) / (1 - d) is close to 1 - z / z', and 1 - d is close to near / z.
import bevy_core_pipeline::fullscreen_vertex_shader::FullscreenVertexOutput;

@group(0) @binding(0) var screen_texture: texture_2d<f32>;
@group(0) @binding(1) var texture_sampler: sampler;

struct Ink {
    near: f32,
    @if(SIXTEEN_BYTE_ALIGNMENT)
    _webgl2_padding: vec3<f32>,
}

@group(0) @binding(2) var<uniform> ink: Ink;

fn depth_at(p: vec2<i32>, size: vec2<i32>) -> f32 {
    return textureLoad(screen_texture, clamp(p, vec2<i32>(0), size - 1), 0).a;
}

fn neighbours(p: vec2<i32>, size: vec2<i32>, step: i32) -> vec4<f32> {
    return vec4<f32>(
        depth_at(p + vec2<i32>(step, 0), size), depth_at(p + vec2<i32>(0, step), size),
        depth_at(p - vec2<i32>(step, 0), size), depth_at(p - vec2<i32>(0, step), size),
    );
}

fn largest(v: vec4<f32>) -> f32 {
    return max(max(v.x, v.y), max(v.z, v.w));
}

@fragment
fn fragment(in: FullscreenVertexOutput) -> @location(0) vec4<f32> {
    let size = vec2<i32>(textureDimensions(screen_texture));
    let p = vec2<i32>(in.position.xy);
    let paint = textureLoad(screen_texture, p, 0);
    let z = max(paint.a, ink.near);
    let delta = vec4<f32>(1.0) - vec4<f32>(z) / neighbours(p, size, 1);
    let outer = largest(vec4<f32>(1.0) - vec4<f32>(z) / neighbours(p, size, 2));
    let coverage = clamp(f32(size.y) / 600.0 - 1.0, 0.0, 1.0);
    var edge = max(smoothstep(0.011, 0.064, largest(delta)), coverage * smoothstep(0.028, 0.11, outer));
    let inverse_z = ink.near / z;
    let bend = delta.xy + delta.zw;
    let valley = min(-delta.xy, -delta.zw);
    let crease = max(bend, 2.0 * valley);
    let detail = smoothstep(0.003, 0.019, max(crease.x, crease.y));
    edge = max(edge, 0.63 * detail * smoothstep(0.003, 0.009, inverse_z));
    let fade = smoothstep(0.0006, 0.0023, inverse_z);
    let colour = paint.rgb;
    let inked = colour * vec3<f32>(0.10, 0.065, 0.09) + vec3<f32>(0.009, 0.004, 0.012);
    return vec4<f32>(mix(colour, inked, edge * 0.93 * fade), 1.0);
}
