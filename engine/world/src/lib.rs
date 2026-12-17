//! Rooms loaded from data.

use bevy::app::{App, Plugin};

/// Adds the world systems to an app.
#[derive(Debug, Default)]
pub struct WorldPlugin;

impl Plugin for WorldPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(WorldPlugin);
        assert!(app.is_plugin_added::<WorldPlugin>());
    }
}
