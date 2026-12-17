// Toon shading with the TypeScript game's 16-step ramp. Alpha carries linear view depth for the ink pass.
import bevy_pbr::render::{mesh_view_bindings::view, forward_io::VertexOutput};

struct Toon {
    color: vec4<f32>,
    light: vec4<f32>,
    ambient: vec4<f32>,
}

@group(constants::MATERIAL_BIND_GROUP) @binding(0) var<uniform> toon: Toon;

// Matches a 16-texel ramp sampled with linear filtering and clamped edges.
fn ramp(t: f32) -> f32 {
    var steps = array<f32, 16>(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 8.0, 35.0, 90.0, 120.0, 125.0, 133.0, 155.0, 210.0, 250.0);
    let c = clamp(t * 16.0 - 0.5, 0.0, 15.0);
    let i = u32(floor(c));
    let j = min(i + 1u, 15u);
    return mix(steps[i], steps[j], fract(c)) / 255.0;
}

@fragment
fn fragment(mesh: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(mesh.world_normal);
    let shade = ramp(dot(n, normalize(toon.light.xyz)) * 0.5 + 0.5);
    let lit = toon.color.rgb * (toon.ambient.rgb + shade * toon.light.w);
    let depth = -(view.view_from_world * vec4<f32>(mesh.world_position.xyz, 1.0)).z;
    return vec4<f32>(lit, depth);
}
