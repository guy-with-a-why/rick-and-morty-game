use bevy::asset::embedded_asset;
use bevy::core_pipeline::fullscreen_material::{FullscreenMaterial, FullscreenMaterialPlugin};
use bevy::prelude::*;
use bevy::render::RenderApp;
use bevy::render::extract_component::ExtractComponent;
use bevy::render::render_resource::{AsBindGroup, ShaderType};
use bevy::shader::ShaderRef;

/// The camera near plane, shared with the ink pass's depth fade.
pub const NEAR: f32 = 0.04;

pub struct LookPlugin;

impl Plugin for LookPlugin {
    fn build(&self, app: &mut App) {
        embedded_asset!(app, "toon.wesl");
        embedded_asset!(app, "portal.wesl");
        embedded_asset!(app, "ink.wesl");
        app.add_plugins((
            MaterialPlugin::<Toon>::default(),
            MaterialPlugin::<PortalView>::default(),
            FullscreenMaterialPlugin::<Ink>::default(),
        ));
    }
}

#[derive(Asset, TypePath, AsBindGroup, Debug, Clone)]
pub struct Toon {
    #[uniform(0)]
    pub uniforms: ToonUniforms,
}

#[derive(ShaderType, Debug, Clone, Copy)]
pub struct ToonUniforms {
    pub color: Vec4,
    pub light: Vec4,
    pub ambient: Vec4,
}

impl Toon {
    pub fn new(color: Color) -> Self {
        Self::lit(color, 0.5)
    }

    pub fn lit(color: Color, ambient: f32) -> Self {
        Self {
            uniforms: ToonUniforms {
                color: color.to_linear().to_vec4(),
                light: Vec3::new(0.35, 0.9, 0.25).normalize().extend(0.9),
                ambient: Vec4::splat(ambient),
            },
        }
    }
}

impl Material for Toon {
    fn fragment_shader() -> ShaderRef {
        "embedded://garage_spike/toon.wesl".into()
    }
}

#[derive(Asset, TypePath, AsBindGroup, Debug, Clone)]
pub struct PortalView {
    #[texture(0)]
    #[sampler(1)]
    pub view: Handle<Image>,
}

impl Material for PortalView {
    fn fragment_shader() -> ShaderRef {
        "embedded://garage_spike/portal.wesl".into()
    }

    fn specialize(
        _: &bevy::pbr::MaterialPipeline,
        descriptor: &mut bevy::render::render_resource::RenderPipelineDescriptor,
        _: &bevy::mesh::MeshVertexBufferLayoutRef,
        _: bevy::pbr::MaterialPipelineKey<Self>,
    ) -> Result<(), bevy::render::render_resource::SpecializedMeshPipelineError> {
        descriptor.primitive.cull_mode = None;
        Ok(())
    }
}

/// The screen-space ink outline, run before tonemapping on each camera that carries it.
#[derive(Component, ExtractComponent, Clone, Copy, ShaderType)]
#[extract_app(RenderApp)]
pub struct Ink {
    near: f32,
    #[cfg(feature = "webgl2")]
    _webgl2_padding: Vec3,
}

impl Default for Ink {
    fn default() -> Self {
        Self {
            near: NEAR,
            #[cfg(feature = "webgl2")]
            _webgl2_padding: Vec3::ZERO,
        }
    }
}

impl FullscreenMaterial for Ink {
    fn fragment_shader() -> ShaderRef {
        "embedded://garage_spike/ink.wesl".into()
    }
}
