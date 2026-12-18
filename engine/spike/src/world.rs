use bevy::prelude::*;
use bevy_rapier3d::prelude::Collider;

use crate::look::Toon;

/// Centre x, y, z, then width, height, depth in metres, and a finish. Copied from `src/layout.ts`.
type Solid = (f32, f32, f32, f32, f32, f32, &'static str);

/// The garage, which opens toward +z. The right wall leaves a 1 m by 2.2 m opening for portal A at z 0.84.
const GARAGE: &[Solid] = &[
    (0.0, -0.1, 0.0, 80.0, 0.2, 80.0, "floor"),
    (0.0, 3.35, -0.8, 6.8, 0.2, 10.0, "ceiling"),
    (-3.3, 1.625, -0.8, 0.2, 3.25, 9.6, "wall"),
    (0.0, 1.625, -5.7, 6.8, 3.25, 0.2, "wall"),
    (3.3, 1.625, -4.91, 0.2, 3.25, 1.38, "wall"),
    (3.3, 1.625, -1.36, 0.2, 3.25, 3.4, "wall"),
    (3.3, 1.625, 2.67, 0.2, 3.25, 2.66, "wall"),
    (3.3, 2.725, 0.84, 0.2, 1.05, 1.0, "wall"),
    (3.3, 2.755, -3.64, 0.2, 0.99, 1.16, "beam"),
    (3.86, 1.12, -4.175, 1.08, 2.24, 0.074, "door"),
    (0.0, 2.975, 4.1, 6.8, 0.55, 0.2, "beam"),
    (-2.94, 1.35, 4.1, 0.92, 2.7, 0.2, "wall"),
    (2.94, 1.35, 4.1, 0.92, 2.7, 0.2, "wall"),
    (-2.77, 0.482, -2.04, 0.86, 0.964, 7.12, "bench"),
    (-1.46, 0.482, -5.17, 1.76, 0.964, 0.86, "bench"),
    (-1.43, 0.482, 1.09, 1.82, 0.964, 0.86, "bench"),
    (-1.4, 0.64, -0.19, 0.695, 1.28, 0.678, "chair"),
    (-2.9, 1.75, -2.25, 0.6, 1.57, 5.6, "apparatus"),
    (-1.47, 1.75, -5.43, 1.73, 1.52, 0.34, "board"),
    (0.94, 0.59, -5.15, 3.04, 1.18, 0.9, "laundry"),
    (2.78, 1.35, -1.59, 0.84, 2.7, 2.38, "storage"),
    (2.95, 0.28, -2.95, 0.5, 0.56, 0.34, "bucket"),
];

/// The lab sits far below the garage. Portal B stands free in its middle with 8 m clear on each side.
pub const LAB: Vec3 = Vec3::new(0.0, -50.0, 0.0);
const LAB_ROOM: &[Solid] = &[
    (0.0, -0.1, 0.0, 14.0, 0.2, 18.0, "lab floor"),
    (0.0, 3.6, 0.0, 14.0, 0.2, 18.0, "lab ceiling"),
    (-7.0, 1.75, 0.0, 0.2, 3.5, 18.0, "lab wall"),
    (7.0, 1.75, 0.0, 0.2, 3.5, 18.0, "lab wall"),
    (0.0, 1.75, -9.0, 14.0, 3.5, 0.2, "lab wall"),
    (0.0, 1.75, 9.0, 14.0, 3.5, 0.2, "lab wall"),
    (-4.5, 0.9, 5.0, 1.6, 1.8, 0.8, "tank"),
    (4.2, 0.5, 6.0, 2.4, 1.0, 1.0, "console"),
    (2.0, 1.2, 8.4, 3.0, 2.4, 0.6, "screens"),
    (-3.0, 0.45, -6.0, 2.0, 0.9, 1.2, "crate"),
];

fn colour(finish: &str) -> Color {
    let hex = match finish {
        "floor" => "#c2c1b6",
        "ceiling" => "#d9d4c7",
        "wall" => "#cfc4a8",
        "beam" => "#b9ad90",
        "bench" => "#8a6b4a",
        "chair" => "#3d5a6c",
        "apparatus" => "#6f7f86",
        "board" => "#4b5d4a",
        "laundry" => "#e6e6e0",
        "storage" => "#a35d3c",
        "bucket" => "#d1a23b",
        "door" => "#8c6a4f",
        "lab floor" => "#3e4642",
        "lab ceiling" => "#2f3532",
        "lab wall" => "#5c6b63",
        "tank" => "#5fb3a1",
        "console" => "#9aa39c",
        "screens" => "#2b6f4e",
        _ => "#7d6e5a",
    };
    Srgba::hex(hex).map_or(Color::WHITE, Color::from)
}

/// With `?merge=1`, static meshes that share a material become one mesh, while colliders stay one per solid.
#[derive(Resource, Clone, Copy, Debug, Default)]
pub struct Merge(pub bool);

/// A mesh placed in the world.
type Part = (Mesh, Transform);

/// Joins meshes, each placed by its transform, into one mesh in world space.
fn merged(parts: impl IntoIterator<Item = Part>) -> Option<Mesh> {
    parts
        .into_iter()
        .map(|(mesh, at)| mesh.transformed_by(at))
        .reduce(|mut all, part| {
            let _ = all.merge(&part);
            all
        })
}

pub fn spawn(
    merge: Res<Merge>,
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<Toon>>,
) {
    let solids: Vec<_> = GARAGE
        .iter()
        .map(|s| (*s, Vec3::ZERO))
        .chain(LAB_ROOM.iter().map(|s| (*s, LAB)))
        .collect();
    if !merge.0 {
        for ((x, y, z, w, h, d, finish), origin) in solids {
            commands.spawn((
                Mesh3d(meshes.add(Cuboid::new(w, h, d))),
                MeshMaterial3d(materials.add(Toon::new(colour(finish)))),
                Transform::from_translation(origin + Vec3::new(x, y, z)),
                Collider::cuboid(w / 2.0, h / 2.0, d / 2.0),
            ));
        }
        return;
    }
    let mut groups: Vec<(&str, Vec3, Vec<Part>)> = Vec::new();
    for &((x, y, z, w, h, d, finish), origin) in &solids {
        let at = Transform::from_translation(origin + Vec3::new(x, y, z));
        commands.spawn((at, Collider::cuboid(w / 2.0, h / 2.0, d / 2.0)));
        let part = (Cuboid::new(w, h, d).into(), at);
        match groups.iter_mut().find(|(f, o, _)| *f == finish && *o == origin) {
            Some((_, _, parts)) => parts.push(part),
            None => groups.push((finish, origin, vec![part])),
        }
    }
    for (finish, _, parts) in groups {
        if let Some(mesh) = merged(parts) {
            commands.spawn((
                Mesh3d(meshes.add(mesh)),
                MeshMaterial3d(materials.add(Toon::new(colour(finish)))),
                Transform::IDENTITY,
            ));
        }
    }
}

/// Spheres that load a frame like the TypeScript garage: `count` distinct meshes in a ring under the ceiling.
/// They cycle through `paints` shared materials, or each gets its own when `paints` is 0.
#[derive(Clone, Copy, Debug, Default)]
pub struct Clutter {
    pub count: usize,
    pub paints: usize,
    pub merge: bool,
}

pub fn clutter(
    settings: Clutter,
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<Toon>>,
) {
    let Clutter { count, paints, merge } = settings;
    #[allow(clippy::cast_precision_loss)]
    let hue = |i: usize, of: usize| i as f32 / of.max(1) as f32 * 360.0;
    let shared: Vec<_> = (0..paints)
        .map(|i| materials.add(Toon::new(Color::hsl(hue(i, paints), 0.5, 0.6))))
        .collect();
    let sphere = |i: usize| {
        let angle = hue(i, count).to_radians();
        #[allow(clippy::cast_precision_loss)]
        let radius = 0.12 + 0.0001 * i as f32;
        let at = Transform::from_xyz(-0.14 + 2.4 * angle.sin(), 2.2, -1.62 + 2.4 * angle.cos());
        (Sphere::new(radius).mesh().uv(48, 29), at)
    };
    if merge && paints > 0 {
        for (p, paint) in shared.iter().enumerate() {
            if let Some(mesh) = merged((p..count).step_by(paints).map(sphere)) {
                commands.spawn((
                    Mesh3d(meshes.add(mesh)),
                    MeshMaterial3d(paint.clone()),
                    Transform::IDENTITY,
                ));
            }
        }
        return;
    }
    for i in 0..count {
        let paint = shared
            .get(i % paints.max(1))
            .cloned()
            .unwrap_or_else(|| materials.add(Toon::new(Color::hsl(hue(i, count), 0.5, 0.6))));
        let (mesh, at) = sphere(i);
        commands.spawn((Mesh3d(meshes.add(mesh)), MeshMaterial3d(paint), at));
    }
}
