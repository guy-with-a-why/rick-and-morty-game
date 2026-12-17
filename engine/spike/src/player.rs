use std::cell::RefCell;
use std::collections::HashSet;

use bevy::prelude::*;
use bevy_rapier3d::prelude::*;
use garage_core::{RunState, Telemetry};

/// Constants from `src/motion.ts` and `src/main.ts`, so both builds move and look the same.
const WALK: f32 = 4.5;
const SPRINT: f32 = 7.5;
const GRAVITY: f32 = 20.0;
const EYE: f32 = 0.75;
const TURN: f32 = 0.002;

/// Raw input from the page's `window` events, the same events the TypeScript game reads.
#[derive(Default)]
pub struct Raw {
    pub keys: HashSet<String>,
    pub dx: f32,
    pub dy: f32,
}

thread_local! {
    pub static RAW: RefCell<Raw> = RefCell::new(Raw::default());
}

#[derive(Component)]
pub struct Player {
    pub yaw: f32,
    pub pitch: f32,
    vy: f32,
    pub grounded: bool,
}

#[derive(Component)]
pub struct Eye;

pub fn spawn(mut commands: Commands) {
    commands.spawn((
        Player {
            yaw: 0.88,
            pitch: -0.185,
            vy: 0.0,
            grounded: false,
        },
        Transform::from_xyz(-0.14, 0.9, -1.62),
        RigidBody::KinematicPositionBased,
        Collider::capsule_y(0.58, 0.32),
        KinematicCharacterController {
            offset: CharacterLength::Absolute(0.01),
            autostep: Some(CharacterAutostep {
                max_height: CharacterLength::Absolute(0.24),
                min_width: CharacterLength::Absolute(0.18),
                include_dynamic_bodies: false,
            }),
            snap_to_ground: Some(CharacterLength::Absolute(0.05)),
            ..default()
        },
    ));
}

pub fn look(telemetry: Res<Telemetry>, mut player: Single<&mut Player>) {
    let (dx, dy) = RAW.with_borrow_mut(|raw| (std::mem::take(&mut raw.dx), std::mem::take(&mut raw.dy)));
    if telemetry.state != RunState::Active {
        return;
    }
    player.yaw -= dx * TURN;
    player.pitch = (player.pitch - dy * TURN).clamp(-1.54, 1.54);
}

pub fn step(
    time: Res<Time>,
    telemetry: Res<Telemetry>,
    mut query: Query<(
        &mut Player,
        &mut KinematicCharacterController,
        Option<&KinematicCharacterControllerOutput>,
    )>,
) {
    let Ok((mut player, mut controller, output)) = query.single_mut() else {
        return;
    };
    let dt = time.delta_secs();
    player.grounded = output.is_some_and(|o| o.grounded) && player.vy <= 0.0;
    let held = |code: &str| RAW.with_borrow(|raw| f32::from(u8::from(raw.keys.contains(code))));
    let active = telemetry.state == RunState::Active;
    let (forward, right) = if active {
        (held("KeyW") - held("KeyS"), held("KeyD") - held("KeyA"))
    } else {
        (0.0, 0.0)
    };
    let sprint = held("ShiftLeft") + held("ShiftRight") > 0.0;
    let speed = if sprint { SPRINT } else { WALK } / forward.hypot(right).max(1.0);
    let (s, c) = player.yaw.sin_cos();
    let vx = (right * c - forward * s) * speed;
    let vz = (-right * s - forward * c) * speed;
    if player.grounded {
        player.vy = if active && held("Space") > 0.0 {
            40f32.sqrt() + GRAVITY * dt / 2.0
        } else {
            0.0
        };
    }
    player.vy -= GRAVITY * dt;
    controller.translation = Some(Vec3::new(vx, player.vy, vz) * dt);
}

pub fn follow(
    player: Single<(&Player, &Transform), Without<Eye>>,
    mut eye: Single<&mut Transform, With<Eye>>,
) {
    let (player, body) = *player;
    eye.translation = body.translation + Vec3::Y * EYE;
    eye.rotation = Quat::from_euler(EulerRot::YXZ, player.yaw, player.pitch, 0.0);
}
