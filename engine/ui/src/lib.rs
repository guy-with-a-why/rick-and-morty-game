//! Menus, the HUD and accessibility.

use bevy::app::{App, Plugin};

/// Adds the ui systems to an app.
#[derive(Debug, Default)]
pub struct UiPlugin;

impl Plugin for UiPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(UiPlugin);
        assert!(app.is_plugin_added::<UiPlugin>());
    }
}
