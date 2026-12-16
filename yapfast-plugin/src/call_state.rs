//! What the Stream Deck keys need to know about the current call.

use serde_json::{Value, json};

/// The account's own part of the call. Nobody else's data is kept: the keys
/// never need to know who else is in the call or which channel it is.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct CallState {
    pub inCall: bool,
    pub muted: bool,
    pub deafened: bool,
    /// A server moderator muted the account, which its own button can't undo.
    pub serverMuted: bool,
    pub speaking: bool,
    /// Needed to tell the account's own `speaking` events from other people's.
    ownId: Option<String>,
}

impl CallState {
    /// Reads `voice.state`'s answer or a `voice_state` event's payload.
    ///
    /// Outside a call the first is `null` and the second has a `null` room;
    /// both give the default state.
    pub fn from_voice_view(view: &Value) -> Self {
        if view["room"].as_str().is_none() {
            return Self::default();
        }
        let own = view["people"]
            .as_array()
            .into_iter()
            .flatten()
            .find(|person| flag(person, "own"));
        Self {
            inCall: true,
            muted: flag(view, "muted"),
            deafened: flag(view, "deafened"),
            serverMuted: own.is_some_and(|person| flag(person, "server_muted")),
            speaking: own.is_some_and(|person| flag(person, "speaking")),
            ownId: own
                .and_then(|person| person["id"].as_str())
                .map(str::to_owned),
        }
    }

    /// Applies a `speaking` event, ignoring other people's.
    pub fn apply_speaking(&mut self, payload: &Value) {
        let person = payload["person"].as_str();
        if person.is_some() && person == self.ownId.as_deref() {
            self.speaking = flag(payload, "speaking");
        }
    }

    /// The body of a state answer.
    pub fn to_json(&self, revision: &str) -> Value {
        json!({
            "protocol": crate::protocol::PROTOCOL_VERSION,
            "revision": revision,
            "inCall": self.inCall,
            "muted": self.muted,
            "deafened": self.deafened,
            "serverMuted": self.serverMuted,
            "speaking": self.speaking,
        })
    }
}

fn flag(value: &Value, name: &str) -> bool {
    value[name].as_bool().unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn voice_view() -> Value {
        json!({
            "room": "discord:1:2", "name": "Lounge", "phase": "connected",
            "muted": true, "deafened": false,
            "people": [
                { "id": "7", "own": false, "speaking": true, "server_muted": false },
                { "id": "9", "own": true, "speaking": false, "server_muted": true },
            ],
        })
    }

    #[test]
    fn a_call_is_read_from_the_accounts_own_row() {
        let state = CallState::from_voice_view(&voice_view());
        assert!(state.inCall && state.muted && state.serverMuted);
        assert!(!state.deafened && !state.speaking);
    }

    #[test]
    fn no_call_is_the_default_state() {
        assert_eq!(
            CallState::from_voice_view(&Value::Null),
            CallState::default()
        );
        let ended = json!({ "room": null, "people": [] });
        assert_eq!(CallState::from_voice_view(&ended), CallState::default());
    }

    #[test]
    fn only_the_accounts_own_speaking_counts() {
        let mut state = CallState::from_voice_view(&voice_view());
        state.apply_speaking(&json!({ "person": "7", "speaking": true }));
        assert!(!state.speaking);
        state.apply_speaking(&json!({ "person": "9", "speaking": true }));
        assert!(state.speaking);
    }

    #[test]
    fn the_answer_names_no_room_and_no_person() {
        let text = CallState::from_voice_view(&voice_view())
            .to_json("1-1")
            .to_string();
        assert!(!text.contains("Lounge") && !text.contains("discord:1:2"));
    }
}
