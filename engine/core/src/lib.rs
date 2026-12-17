//! Time, input and saves shared by every other crate.

mod telemetry;

use bevy::app::{App, Last, Plugin};

pub use telemetry::{Frame, Portal, PortalState, RunState, Telemetry};

/// Adds the core resources and systems to an app.
#[derive(Debug, Default)]
pub struct CorePlugin;

impl Plugin for CorePlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<Telemetry>()
            .add_systems(Last, telemetry::count_frame);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_into_an_app() {
        let mut app = App::new();
        app.add_plugins(CorePlugin);
        assert!(app.is_plugin_added::<CorePlugin>());
    }

    #[test]
    fn counts_each_update_as_a_frame() {
        let mut app = App::new();
        app.add_plugins((bevy::time::TimePlugin, CorePlugin));
        app.update();
        app.update();
        assert_eq!(app.world().resource::<Telemetry>().frame.count, 2);
    }
}
