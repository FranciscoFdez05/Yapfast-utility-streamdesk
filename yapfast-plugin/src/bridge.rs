//! The plugin itself: serves the endpoint and answers it from the call.

use crate::call_state::CallState;
use crate::protocol::{Command, Route};
use yapfast_pdk::json::{Value, json};
use yapfast_pdk::prelude::{
    Activation, Context, Event, EventKind, HostReturn, Pending, Plugin, Result, app, call, log,
    method, timers, yapfast_plugin,
};

const TICK_TAG: &str = "tick";
const TICK_MS: u64 = 10_000;
/// Yapfast answers 504 for the plugin after 30 seconds. With one tick of
/// slack, a held request is always answered before that.
const HOLD_MS: u64 = 10_000;
/// A connected client always has a request held, so this long without one
/// means nobody is connected, or that the endpoint is gone: turning powerful
/// plugins off closes it without telling the plugin.
const SILENCE_MS: u64 = 60_000;
/// How Yapfast words a refusal that is only the switch in Advanced being off.
/// Any other refusal is the person's own no, which is never asked again.
const SWITCH_OFF: &str = "powerful plugins are off";

/// Where the endpoint is.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Endpoint {
    /// Not asked for, or it failed in a way worth trying again.
    #[default]
    Closed,
    /// Asked for; the person may be looking at Yapfast's dialog.
    Opening,
    Open,
    /// The person said no. Only turning the plugin on again asks again.
    Refused,
}

/// A state request waiting for something to change.
#[derive(Debug)]
struct HeldRequest {
    request: u64,
    sinceMs: u64,
}

/// The plugin: the last known call and the requests waiting on it.
#[derive(Default)]
pub struct StreamDesk {
    state: CallState,
    /// Tells this instance's revisions from an earlier one's, whose count
    /// started at zero as well.
    startedMs: u64,
    changes: u64,
    held: Vec<HeldRequest>,
    endpoint: Endpoint,
    listenCall: Option<u64>,
    /// `voice.state`, when its answer comes after the activation.
    stateCall: Option<u64>,
    lastRequestMs: u64,
    /// The person has been told why the endpoint isn't open.
    hasWarned: bool,
}

impl StreamDesk {
    fn revision(&self) -> String {
        format!("{}-{}", self.startedMs, self.changes)
    }

    /// The time, or the last one known when Yapfast is too busy to say.
    fn now_ms(&self) -> u64 {
        app::now_ms().unwrap_or(self.lastRequestMs)
    }

    /// Asks Yapfast to serve the endpoint. Asking again replaces the last one,
    /// whose requests are numbered apart, so none may still be held.
    fn open_endpoint(&mut self) -> Result<()> {
        self.answer_held(|_| true);
        self.lastRequestMs = self.now_ms();
        self.endpoint = Endpoint::Opening;
        let answer = call::send(method::NET_LISTEN, json!({}))?;
        match Option::<Pending>::from(answer.clone()) {
            Some(pending) => self.listenCall = pending.call(),
            None => self.handle_listen_answer(&answer),
        }
        Ok(())
    }

    /// Reads one answer to `net.listen`: that it serves, a request, or why not.
    fn handle_listen_answer(&mut self, answer: &HostReturn) {
        match answer {
            HostReturn::Ok(value) if value["request"].is_u64() => {
                if let Err(error) = self.handle_request(value) {
                    log::error(format!("a request failed: {error}"));
                }
            }
            HostReturn::Ok(_) => {
                self.endpoint = Endpoint::Open;
                self.hasWarned = false;
            }
            HostReturn::Denied { reason } if reason.contains(SWITCH_OFF) => {
                self.report_closed(
                    "Turn on Allow powerful plugins in Settings > Plugins > Advanced to connect your Stream Deck.",
                );
            }
            HostReturn::Denied { reason } => {
                self.endpoint = Endpoint::Refused;
                log::warn(format!("the endpoint was refused: {reason}"));
            }
            HostReturn::Error { message } => {
                self.report_closed(&format!("Stream Desk can't connect. {message}"));
            }
            HostReturn::Pending { .. } | HostReturn::Unsupported => {
                self.report_closed("This Yapfast can't serve the Stream Deck endpoint.");
            }
        }
    }

    /// Says why the endpoint isn't open, once: it is tried again every tick,
    /// and a toast every ten seconds would be worse than the problem.
    fn report_closed(&mut self, message: &str) {
        self.endpoint = Endpoint::Closed;
        if !self.hasWarned {
            self.hasWarned = true;
            log::warn(message);
            let _ = call::post(
                method::UI_TOAST,
                json!({ "title": "Stream Desk", "text": message }),
            );
        }
    }

    fn handle_request(&mut self, incoming: &Value) -> Result<()> {
        let request = incoming["request"].as_u64().unwrap_or_default();
        self.lastRequestMs = self.now_ms();
        let route = Route::parse(
            incoming["method"].as_str().unwrap_or_default(),
            incoming["path"].as_str().unwrap_or_default(),
        );
        match route {
            Route::ReadState { since } if since.as_deref() == Some(&self.revision()) => {
                self.held.push(HeldRequest {
                    request,
                    sinceMs: self.lastRequestMs,
                });
                Ok(())
            }
            Route::ReadState { .. } => respond(request, 200, &self.state.to_json(&self.revision())),
            Route::Run(_) if !self.state.inCall => {
                respond(request, 409, &json!({ "error": "notInCall" }))
            }
            Route::Run(command) => match self.run(command) {
                Ok(()) => respond(request, 200, &json!({ "ok": true })),
                Err(error) => {
                    log::error(format!("{command:?} failed: {error}"));
                    respond(request, 500, &json!({ "error": "commandFailed" }))
                }
            },
            Route::Unknown => respond(request, 404, &json!({ "error": "unknownRoute" })),
        }
    }

    /// Does what Yapfast's own button does. The new state isn't assumed: it
    /// arrives as a `voice_state` event, like any change made in the window.
    fn run(&self, command: Command) -> Result<()> {
        match command {
            Command::ToggleMute => {
                request(method::VOICE_SET, json!({ "muted": !self.state.muted }))
            }
            Command::SetMuted(muted) => request(method::VOICE_SET, json!({ "muted": muted })),
            Command::ToggleDeafen => request(
                method::VOICE_SET,
                json!({ "deafened": !self.state.deafened }),
            ),
            Command::LeaveCall => request(method::VOICE_LEAVE, json!({})),
        }
    }

    /// Keeps a new state and tells whoever is waiting, if it is new.
    fn update(&mut self, next: CallState) {
        if next != self.state {
            self.state = next;
            self.changes += 1;
            self.answer_held(|_| true);
        }
    }

    /// Answers the held requests `isDue` picks with the state as it is now.
    fn answer_held(&mut self, isDue: impl Fn(&HeldRequest) -> bool) {
        let body = self.state.to_json(&self.revision());
        self.held.retain(|held| {
            if !isDue(held) {
                return true;
            }
            // An error here is a client that has already gone away.
            if let Err(error) = respond(held.request, 200, &body) {
                log::info(format!("a held request went unanswered: {error}"));
            }
            false
        });
    }
}

/// Makes a call whose answer says nothing but that it was taken. One left
/// pending was: Yapfast is only slower than this call's deadline.
fn request(name: &str, payload: Value) -> Result<()> {
    match call::send(name, payload)? {
        HostReturn::Pending { .. } => Ok(()),
        answer => call::value(name, answer).map(drop),
    }
}

/// Answers one HTTP request with JSON.
fn respond(number: u64, status: u16, body: &Value) -> Result<()> {
    request(
        method::NET_RESPOND,
        json!({
            "request": number,
            "status": status,
            "headers": [["content-type", "application/json"]],
            "text": body.to_string(),
        }),
    )
}

impl Plugin for StreamDesk {
    fn activate(&mut self, _ctx: &Context<'_>, _activation: Activation) -> Result<()> {
        // Nothing here may fail for Yapfast being slow: a failed activation is a
        // fault, and three of them suspend the plugin.
        self.startedMs = self.now_ms();
        // The timer keeps the instance alive and, should it be evicted anyway,
        // starts a new one that opens the endpoint again.
        timers::every(TICK_MS, TICK_TAG)?;
        match call::send(method::VOICE_STATE, json!({}))? {
            HostReturn::Pending { tag } => self.stateCall = tag.parse().ok(),
            HostReturn::Ok(view) => self.state = CallState::from_voice_view(&view),
            refusal => log::warn(format!("the call couldn't be read: {refusal:?}")),
        }
        self.open_endpoint()
    }

    fn answered(&mut self, ctx: &Context<'_>) {
        for result in ctx.results() {
            if Some(result.call) == self.listenCall {
                self.handle_listen_answer(&result.answer);
            } else if Some(result.call) == self.stateCall {
                self.stateCall = None;
                // An event that came first is newer than this answer.
                if let (0, HostReturn::Ok(view)) = (self.changes, &result.answer) {
                    self.update(CallState::from_voice_view(view));
                }
            }
        }
    }

    fn event(&mut self, _ctx: &Context<'_>, event: Event) -> Result<()> {
        match event.kind() {
            EventKind::VoiceState => self.update(CallState::from_voice_view(event.payload())),
            EventKind::Speaking => {
                let mut next = self.state.clone();
                next.apply_speaking(event.payload());
                self.update(next);
            }
            _ => {}
        }
        Ok(())
    }

    fn timer(&mut self, _ctx: &Context<'_>, _tag: &str) -> Result<()> {
        let nowMs = self.now_ms();
        if self.startedMs == 0 {
            self.startedMs = nowMs;
        }
        self.answer_held(|held| nowMs.saturating_sub(held.sinceMs) >= HOLD_MS);
        let isSilent = nowMs.saturating_sub(self.lastRequestMs) >= SILENCE_MS;
        match self.endpoint {
            Endpoint::Closed => self.open_endpoint(),
            Endpoint::Open if isSilent => self.open_endpoint(),
            _ => Ok(()),
        }
    }
}

yapfast_plugin!(StreamDesk);
