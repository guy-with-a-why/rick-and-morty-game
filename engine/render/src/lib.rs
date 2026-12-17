//! Toon shading, the ink outline and portal views.

use bevy::app::{App, Plugin};

/// Adds the render systems to an app.
#[derive(Debug, Default)]
pub struct RenderPlugin;

impl Plugin for RenderPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(RenderPlugin);
        assert!(app.is_plugin_added::<RenderPlugin>());
    }
}
