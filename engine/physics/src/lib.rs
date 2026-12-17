//! Bodies, colliders and the character controller.

use bevy::app::{App, Plugin};

/// Adds the physics systems to an app.
#[derive(Debug, Default)]
pub struct PhysicsPlugin;

impl Plugin for PhysicsPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(PhysicsPlugin);
        assert!(app.is_plugin_added::<PhysicsPlugin>());
    }
}
