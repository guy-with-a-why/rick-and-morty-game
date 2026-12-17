//! The browser entry point: canvas, backend and telemetry.

#[cfg(target_arch = "wasm32")]
mod web;

use bevy::app::App;

/// Adds every game plugin. Platform crates add windowing and rendering around them.
pub fn add_game(app: &mut App) {
    app.add_plugins((
        garage_core::CorePlugin,
        garage_physics::PhysicsPlugin,
        garage_render::RenderPlugin,
        garage_audio::AudioPlugin,
        garage_world::WorldPlugin,
        garage_actors::ActorsPlugin,
        garage_ui::UiPlugin,
    ));
}

/// The backend this build renders with.
#[must_use]
pub const fn backend() -> &'static str {
    if cfg!(feature = "webgpu") {
        "webgpu"
    } else {
        "webgl2"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adds_every_game_plugin() {
        let mut app = App::new();
        add_game(&mut app);
        assert!(app.is_plugin_added::<garage_core::CorePlugin>());
        assert!(app.is_plugin_added::<garage_ui::UiPlugin>());
        assert!(app.world().contains_resource::<garage_core::Telemetry>());
    }

    #[test]
    fn names_the_default_backend() {
        assert_eq!(backend(), "webgl2");
    }
}
