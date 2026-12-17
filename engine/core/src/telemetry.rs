use bevy::ecs::resource::Resource;
use bevy::ecs::system::{Res, ResMut};
use bevy::time::Time;
use serde::Serialize;

/// The game state that browser suites read from `window.telemetry`.
#[derive(Resource, Serialize, Debug, Clone, PartialEq)]
pub struct Telemetry {
    pub version: u32,
    pub build: &'static str,
    pub backend: String,
    pub state: RunState,
    pub room: Option<String>,
    pub position: [f32; 3],
    pub look: [f32; 2],
    pub grounded: Option<bool>,
    pub portal: Portal,
    pub frame: Frame,
}

#[derive(Serialize, Debug, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum RunState {
    #[default]
    Loading,
    Menu,
    Active,
    Paused,
}

#[derive(Serialize, Debug, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum PortalState {
    #[default]
    Idle,
    Waiting,
    Preparing,
    Open,
    Closing,
}

#[derive(Serialize, Debug, Clone, PartialEq, Default)]
pub struct Portal {
    pub state: PortalState,
    pub target: Option<String>,
    pub pair: Option<String>,
    pub trips: u32,
}

#[derive(Serialize, Debug, Clone, Copy, PartialEq, Default)]
pub struct Frame {
    pub count: u64,
    pub ms: f32,
}

impl Default for Telemetry {
    fn default() -> Self {
        Self {
            version: 1,
            build: "bevy",
            backend: String::from("native"),
            state: RunState::default(),
            room: None,
            position: [0.0; 3],
            look: [0.0; 2],
            grounded: None,
            portal: Portal::default(),
            frame: Frame::default(),
        }
    }
}

impl Telemetry {
    /// The object published to `window.telemetry`, as JSON.
    #[must_use]
    pub fn to_json(&self) -> String {
        serde_json::to_string(self).unwrap_or_default()
    }
}

pub(crate) fn count_frame(time: Res<Time>, mut telemetry: ResMut<Telemetry>) {
    telemetry.frame.count += 1;
    telemetry.frame.ms = time.delta_secs() * 1000.0;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serialises_the_contract_fields() {
        let json: serde_json::Value = serde_json::from_str(&Telemetry::default().to_json()).unwrap();
        assert_eq!(json["version"], 1);
        assert_eq!(json["build"], "bevy");
        assert_eq!(json["state"], "loading");
        assert_eq!(json["room"], serde_json::Value::Null);
        assert_eq!(json["grounded"], serde_json::Value::Null);
        assert_eq!(json["position"].as_array().unwrap().len(), 3);
        assert_eq!(json["look"].as_array().unwrap().len(), 2);
        assert_eq!(json["portal"]["state"], "idle");
        assert_eq!(json["portal"]["trips"], 0);
        assert_eq!(json["frame"]["count"], 0);
    }

    #[test]
    fn names_states_in_lower_case() {
        let telemetry = Telemetry {
            state: RunState::Paused,
            portal: Portal {
                state: PortalState::Closing,
                ..Portal::default()
            },
            ..Telemetry::default()
        };
        let json: serde_json::Value = serde_json::from_str(&telemetry.to_json()).unwrap();
        assert_eq!(json["state"], "paused");
        assert_eq!(json["portal"]["state"], "closing");
    }
}
