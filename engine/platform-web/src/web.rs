use std::sync::atomic::{AtomicBool, Ordering};

use bevy::prelude::*;
use bevy::window::WindowPlugin;
use bevy::winit::WinitSettings;
use garage_core::{RunState, Telemetry};
use wasm_bindgen::prelude::*;

static ENTERED: AtomicBool = AtomicBool::new(false);

#[wasm_bindgen(start)]
fn start() {
    let mut app = App::new();
    app.add_plugins(DefaultPlugins.set(WindowPlugin {
        primary_window: Some(Window {
            canvas: Some(String::from("#view")),
            fit_canvas_to_parent: true,
            prevent_default_event_handling: false,
            ..default()
        }),
        ..default()
    }))
    // The canvas rarely holds focus, and Bevy runs an unfocused window on a timer that drifts against vsync.
    .insert_resource(WinitSettings::continuous());
    super::add_game(&mut app);
    app.world_mut().resource_mut::<Telemetry>().backend = String::from(super::backend());
    app.add_systems(Startup, spawn_camera)
        .add_systems(Last, (follow_menu, publish).chain());
    app.run();
}

/// Called by the page's Enter button.
#[wasm_bindgen]
pub fn enter() {
    ENTERED.store(true, Ordering::Relaxed);
}

fn spawn_camera(mut commands: Commands) {
    commands.spawn((Camera3d::default(), Transform::from_xyz(0.0, 1.66, 0.0)));
}

fn follow_menu(mut telemetry: ResMut<Telemetry>) {
    telemetry.state = if ENTERED.load(Ordering::Relaxed) {
        RunState::Active
    } else {
        RunState::Menu
    };
}

fn publish(telemetry: Res<Telemetry>) {
    let Some(window) = web_sys::window() else { return };
    let Ok(value) = js_sys::JSON::parse(&telemetry.to_json()) else {
        return;
    };
    let _ = js_sys::Reflect::set(&window, &JsValue::from_str("telemetry"), &value);
}
