//! The #16 spike: the garage shell with toon shading, the ink outline, a Rapier character and one portal.

mod look;
mod player;
mod portal;
mod world;

use bevy::camera::Hdr;
use bevy::camera::visibility::RenderLayers;
use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::prelude::*;
use bevy_rapier3d::prelude::*;
use garage_core::{CorePlugin, Telemetry};

/// The main camera and the portal camera share one projection, so the portal image lines up on screen.
fn camera(order: isize) -> impl Bundle {
    (
        Camera3d::default(),
        Camera {
            order,
            // Alpha is the depth the ink pass reads, so the empty sky sits far away.
            clear_color: ClearColorConfig::Custom(Color::LinearRgba(LinearRgba::new(
                0.55, 0.7, 0.86, 1000.0,
            ))),
            ..default()
        },
        Hdr,
        Tonemapping::None,
        Projection::Perspective(PerspectiveProjection {
            fov: 67f32.to_radians(),
            near: look::NEAR,
            far: 130.0,
            ..default()
        }),
        look::Ink::default(),
    )
}

/// Adds the spike to an app that already has Bevy's default plugins.
/// `clutter` adds that many spheres to load the frame like the TypeScript garage.
pub fn build(app: &mut App, clutter: usize) {
    app.insert_resource(Time::<Fixed>::from_hz(60.0))
        .add_plugins((
            RapierPhysicsPlugin::<NoUserData>::default().in_fixed_schedule(),
            CorePlugin,
            look::LookPlugin,
        ))
        .add_systems(
            Startup,
            (
                world::spawn,
                player::spawn,
                spawn_eye,
                portal::spawn,
                move |commands: Commands, meshes: ResMut<Assets<Mesh>>, toons: ResMut<Assets<look::Toon>>| {
                    world::clutter(clutter, commands, meshes, toons);
                },
            ),
        )
        .add_systems(FixedUpdate, player::step.before(PhysicsSet::SyncBackend))
        .add_systems(
            Update,
            (
                player::look,
                portal::cross,
                player::follow,
                portal::aim,
                portal::resize,
            )
                .chain(),
        )
        .add_systems(Last, report);
    app.world_mut().resource_mut::<Telemetry>().room = Some(String::from("garage"));
}

fn spawn_eye(mut commands: Commands) {
    commands.spawn((
        camera(0),
        RenderLayers::from_layers(&[0, portal::SURFACES]),
        player::Eye,
    ));
}

pub(crate) fn report(player: Single<(&player::Player, &Transform)>, mut telemetry: ResMut<Telemetry>) {
    let (player, body) = *player;
    telemetry.position = body.translation.to_array();
    telemetry.look = [player.yaw, player.pitch];
    telemetry.grounded = Some(player.grounded);
}

#[cfg(target_arch = "wasm32")]
mod web;

#[cfg(target_arch = "wasm32")]
pub use web::enter;
