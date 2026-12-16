//! The HTTP routes the Stream Deck plugin calls.
//!
//! Yapfast has already checked the token and the `Host` header by the time a
//! request gets here, so a route only has to be recognised.

/// Raised when an answer changes in a way an older client can't read.
pub const PROTOCOL_VERSION: u32 = 1;

/// Something the keys can do to the call.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Command {
    ToggleMute,
    SetMuted(bool),
    ToggleDeafen,
    LeaveCall,
}

/// One request, recognised.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Route {
    /// Wait for a state other than `since`, or answer at once without one.
    ReadState {
        since: Option<String>,
    },
    Run(Command),
    Unknown,
}

impl Route {
    /// Recognises a request by its method and its path.
    ///
    /// Commands carry everything in the path: there is no body to decode and
    /// nothing free-form for a caller to get wrong.
    pub fn parse(method: &str, path: &str) -> Self {
        let (path, query) = path.split_once('?').unwrap_or((path, ""));
        match (method, path) {
            ("GET", "/v1/state") => Route::ReadState {
                since: query
                    .split('&')
                    .find_map(|pair| pair.strip_prefix("since="))
                    .filter(|since| !since.is_empty())
                    .map(str::to_owned),
            },
            ("POST", "/v1/mute/toggle") => Route::Run(Command::ToggleMute),
            ("POST", "/v1/mute/on") => Route::Run(Command::SetMuted(true)),
            ("POST", "/v1/mute/off") => Route::Run(Command::SetMuted(false)),
            ("POST", "/v1/deafen/toggle") => Route::Run(Command::ToggleDeafen),
            ("POST", "/v1/call/leave") => Route::Run(Command::LeaveCall),
            _ => Route::Unknown,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_state_request_may_name_the_revision_it_has() {
        let since = |path| match Route::parse("GET", path) {
            Route::ReadState { since } => since,
            other => panic!("{other:?}"),
        };
        assert_eq!(since("/v1/state"), None);
        assert_eq!(since("/v1/state?since="), None);
        assert_eq!(since("/v1/state?since=5-2"), Some("5-2".to_owned()));
    }

    #[test]
    fn commands_are_post_only_and_anything_else_is_unknown() {
        assert_eq!(
            Route::parse("POST", "/v1/mute/off"),
            Route::Run(Command::SetMuted(false))
        );
        assert_eq!(Route::parse("GET", "/v1/mute/off"), Route::Unknown);
        assert_eq!(Route::parse("POST", "/v1/state"), Route::Unknown);
        assert_eq!(Route::parse("POST", "/"), Route::Unknown);
    }
}
