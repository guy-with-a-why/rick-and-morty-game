//! Characters and their routines.

use bevy::app::{App, Plugin};

/// Adds the actors systems to an app.
#[derive(Debug, Default)]
pub struct ActorsPlugin;

impl Plugin for ActorsPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(ActorsPlugin);
        assert!(app.is_plugin_added::<ActorsPlugin>());
    }
}
