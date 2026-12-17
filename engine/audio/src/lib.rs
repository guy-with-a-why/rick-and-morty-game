//! Sound cues and the soundscape.

use bevy::app::{App, Plugin};

/// Adds the audio systems to an app.
#[derive(Debug, Default)]
pub struct AudioPlugin;

impl Plugin for AudioPlugin {
    fn build(&self, _app: &mut App) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(AudioPlugin);
        assert!(app.is_plugin_added::<AudioPlugin>());
    }
}
