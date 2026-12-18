use std::sync::atomic::{AtomicBool, Ordering};

use bevy::prelude::*;
use bevy::window::WindowPlugin;
use bevy::winit::WinitSettings;
use garage_core::{RunState, Telemetry};
use wasm_bindgen::prelude::*;

use crate::player::RAW;

static ENTERED: AtomicBool = AtomicBool::new(false);

#[wasm_bindgen(start)]
fn start() {
    let Some(window) = web_sys::window() else { return };
    let search = window.location().search().unwrap_or_default();
    let param = |name: &str| {
        search
            .trim_start_matches('?')
            .split('&')
            .find_map(|pair| pair.strip_prefix(name)?.strip_prefix('='))
            .and_then(|n| n.parse().ok())
            .unwrap_or(0)
    };
    let list = search
        .trim_start_matches('?')
        .split('&')
        .find_map(|pair| pair.strip_prefix("off="));
    let _ = crate::OFF.set(list.unwrap_or_default().split(',').map(String::from).collect());
    let clutter = crate::world::Clutter {
        count: param("clutter"),
        paints: param("paints"),
        merge: param("merge") == 1,
    };
    listen(&window);
    let mut app = App::new();
    let plugins = DefaultPlugins.set(WindowPlugin {
        primary_window: Some(Window {
            canvas: Some(String::from("#view")),
            fit_canvas_to_parent: true,
            prevent_default_event_handling: false,
            ..default()
        }),
        ..default()
    });
    // `?full=1` keeps the plugins the spike never uses, for comparison.
    let plugins = if param("full") == 1 {
        plugins
    } else {
        plugins
            .disable::<bevy::diagnostic::DiagnosticsPlugin>()
            .disable::<bevy::state::app::StatesPlugin>()
            .set(bevy::pbr::PbrPlugin {
                prepass_enabled: false,
                add_default_deferred_lighting_plugin: false,
                ..default()
            })
    };
    app.add_plugins(plugins)
        // The canvas rarely holds focus, and Bevy runs an unfocused window on a timer that drifts against vsync.
        .insert_resource(WinitSettings::continuous());
    super::build(&mut app, clutter);
    let backend = if cfg!(feature = "webgpu") {
        "webgpu"
    } else {
        "webgl2"
    };
    app.world_mut().resource_mut::<Telemetry>().backend = String::from(backend);
    app.add_systems(First, follow_menu)
        .add_systems(Last, publish.after(super::report));
    app.run();
}

/// Called by the page's Enter button.
#[wasm_bindgen]
pub fn enter() {
    ENTERED.store(true, Ordering::Relaxed);
}

fn listen(window: &web_sys::Window) {
    let keydown = Closure::<dyn Fn(web_sys::KeyboardEvent)>::new(|e: web_sys::KeyboardEvent| {
        RAW.with_borrow_mut(|raw| raw.keys.insert(e.code()));
    });
    let keyup = Closure::<dyn Fn(web_sys::KeyboardEvent)>::new(|e: web_sys::KeyboardEvent| {
        RAW.with_borrow_mut(|raw| raw.keys.remove(&e.code()));
    });
    #[allow(clippy::cast_precision_loss)]
    let mousemove = Closure::<dyn Fn(web_sys::MouseEvent)>::new(|e: web_sys::MouseEvent| {
        if !ENTERED.load(Ordering::Relaxed) {
            return;
        }
        RAW.with_borrow_mut(|raw| {
            raw.dx += e.movement_x() as f32;
            raw.dy += e.movement_y() as f32;
        });
    });
    for (name, closure) in [
        ("keydown", keydown.as_ref()),
        ("keyup", keyup.as_ref()),
        ("mousemove", mousemove.as_ref()),
    ] {
        let _ = window.add_event_listener_with_callback(name, closure.unchecked_ref());
    }
    keydown.forget();
    keyup.forget();
    mousemove.forget();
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
