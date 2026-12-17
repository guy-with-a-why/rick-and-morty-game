// A portal surface shows the portal camera's image at the same screen position. Alpha carries view depth.
import bevy_pbr::render::{
    mesh_view_bindings::view,
    forward_io::VertexOutput,
    utils::coords_to_viewport_uv,
};

@group(constants::MATERIAL_BIND_GROUP) @binding(0) var view_texture: texture_2d<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(1) var view_sampler: sampler;

@fragment
fn fragment(mesh: VertexOutput) -> @location(0) vec4<f32> {
    let uv = coords_to_viewport_uv(mesh.position.xy, view.viewport);
    let colour = textureSample(view_texture, view_sampler, uv).rgb;
    let depth = -(view.view_from_world * vec4<f32>(mesh.world_position.xyz, 1.0)).z;
    return vec4<f32>(colour, depth);
}
