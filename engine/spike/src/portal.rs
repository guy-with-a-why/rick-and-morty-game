use std::f32::consts::{FRAC_PI_2, PI};

use bevy::camera::RenderTarget;
use bevy::camera::visibility::RenderLayers;
use bevy::prelude::*;
use bevy::render::render_resource::TextureFormat;
use bevy::window::{PrimaryWindow, WindowResized};
use garage_core::{PortalState, Telemetry};

use crate::look::{PortalView, Toon};
use crate::player::{Eye, Player};
use crate::world::LAB;

/// Portal surfaces render on this layer, which the portal camera leaves out so a portal never draws itself.
pub const SURFACES: usize = 1;
const HALF_WIDTH: f32 = 0.5;
const HEIGHT: f32 = 2.2;

#[derive(Component)]
pub struct PortalCamera;

#[derive(Component)]
pub struct Surface;

/// Portal frames A and B. Local +z faces into each room. Walking in along -z leaves the other frame along +z.
#[derive(Resource)]
pub struct Frames {
    a: Transform,
    b: Transform,
    image: Handle<Image>,
    view: Handle<PortalView>,
}

impl Frames {
    /// Maps a transform in front of `from` to the matching transform in front of `to`.
    fn pass(from: &Transform, to: &Transform, x: &Transform) -> Transform {
        let m = to.to_matrix() * Mat4::from_rotation_y(PI) * from.to_matrix().inverse() * x.to_matrix();
        Transform::from_matrix(m)
    }
}

/// WebGL2 can't give a texture a second view format, so the target is sRGB from the start.
fn target_image(size: UVec2) -> Image {
    Image::new_target_texture(size.x, size.y, TextureFormat::Rgba8UnormSrgb, None)
}

pub fn spawn(
    mut commands: Commands,
    window: Single<&Window, With<PrimaryWindow>>,
    mut images: ResMut<Assets<Image>>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut views: ResMut<Assets<PortalView>>,
    mut toons: ResMut<Assets<Toon>>,
) {
    let size = window.physical_size().max(UVec2::ONE);
    let image = images.add(target_image(size));
    let a = Transform::from_xyz(3.2, 0.0, 0.84).with_rotation(Quat::from_rotation_y(-FRAC_PI_2));
    let b = Transform::from_translation(LAB + Vec3::new(0.0, 0.0, 0.0));
    let frames_image = image.clone();
    let view = views.add(PortalView { view: image.clone() });
    commands.insert_resource(Frames {
        a,
        b,
        image,
        view: view.clone(),
    });
    // A box behind A's opening keeps the view on screen while the eye passes the wall plane.
    commands.spawn((
        Mesh3d(meshes.add(Cuboid::new(2.0 * HALF_WIDTH, HEIGHT, 0.6))),
        MeshMaterial3d(view),
        a * Transform::from_xyz(0.0, HEIGHT / 2.0, -0.3),
        RenderLayers::layer(SURFACES),
        Surface,
    ));
    let rim = toons.add(Toon::lit(Color::srgb(0.35, 0.95, 0.35), 1.4));
    for frame in [a, b] {
        for (x, y, w, h) in [
            (-HALF_WIDTH - 0.04, HEIGHT / 2.0, 0.08, HEIGHT),
            (HALF_WIDTH + 0.04, HEIGHT / 2.0, 0.08, HEIGHT),
            (0.0, HEIGHT + 0.04, 2.0 * HALF_WIDTH + 0.16, 0.08),
        ] {
            commands.spawn((
                Mesh3d(meshes.add(Cuboid::new(w, h, 0.04))),
                MeshMaterial3d(rim.clone()),
                frame * Transform::from_xyz(x, y, 0.02),
            ));
        }
    }
    commands.spawn((
        Mesh3d(meshes.add(Cuboid::new(2.0 * HALF_WIDTH, HEIGHT, 0.02))),
        MeshMaterial3d(toons.add(Toon::lit(Color::srgb(0.2, 0.75, 0.3), 1.2))),
        b * Transform::from_xyz(0.0, HEIGHT / 2.0, 0.0),
        RenderLayers::layer(SURFACES),
    ));
    commands.spawn((
        crate::camera(-1),
        RenderTarget::Image(frames_image.into()),
        RenderLayers::layer(0),
        PortalCamera,
    ));
}

/// Keeps the portal image the size of the window. A new image replaces the old one in the camera and the material,
/// because resizing an image in place left them on different textures.
pub fn resize(
    mut resized: MessageReader<WindowResized>,
    window: Single<&Window, With<PrimaryWindow>>,
    mut frames: ResMut<Frames>,
    mut images: ResMut<Assets<Image>>,
    mut views: ResMut<Assets<PortalView>>,
    mut target: Single<&mut RenderTarget, With<PortalCamera>>,
) {
    if resized.read().last().is_none() {
        return;
    }
    let size = window.physical_size().max(UVec2::ONE);
    let old = std::mem::replace(&mut frames.image, images.add(target_image(size)));
    images.remove(&old);
    **target = RenderTarget::Image(frames.image.clone().into());
    if let Some(mut view) = views.get_mut(&frames.view) {
        view.view = frames.image.clone();
    }
}

/// Renders the view through A only while A is on screen, from where the eye would be behind B.
pub fn aim(
    frames: Res<Frames>,
    surface: Single<&ViewVisibility, With<Surface>>,
    eye: Single<&Transform, (With<Eye>, Without<PortalCamera>)>,
    mut camera: Single<(&mut Camera, &mut Transform), With<PortalCamera>>,
) {
    let (camera, transform) = &mut *camera;
    camera.is_active = surface.get();
    **transform = Frames::pass(&frames.a, &frames.b, &eye);
}

/// Moves the body to the far side when its centre passes from the front of a frame to behind it, inside the opening.
pub fn cross(
    frames: Res<Frames>,
    mut telemetry: ResMut<Telemetry>,
    mut player: Single<(&mut Player, &mut Transform)>,
    mut last: Local<Option<Vec3>>,
) {
    let (player, body) = &mut *player;
    let previous = last.unwrap_or(body.translation);
    for (from, to, room) in [(&frames.a, &frames.b, "lab"), (&frames.b, &frames.a, "garage")] {
        let into = from.to_matrix().inverse();
        let (before, now) = (
            into.transform_point3(previous),
            into.transform_point3(body.translation),
        );
        let inside = now.x.abs() < HALF_WIDTH && now.y > 0.0 && now.y < HEIGHT;
        if inside && before.z >= 0.0 && now.z < 0.0 {
            let moved = Frames::pass(from, to, body);
            body.translation = moved.translation;
            player.yaw +=
                PI + to.rotation.to_euler(EulerRot::YXZ).0 - from.rotation.to_euler(EulerRot::YXZ).0;
            telemetry.room = Some(String::from(room));
            telemetry.portal.trips += 1;
            break;
        }
    }
    *last = Some(body.translation);
    telemetry.portal.state = PortalState::Open;
    telemetry.portal.pair = Some(String::from(if telemetry.room.as_deref() == Some("lab") {
        "B1 → A1"
    } else {
        "A1 → B1"
    }));
}
