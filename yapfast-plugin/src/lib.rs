//! Local bridge for the yapfast-utility-streamdesk Stream Deck plugin.
//!
//! Yapfast serves a small HTTP endpoint for this plugin (`net.listen`), on
//! loopback and behind a token it makes and checks itself. The Stream Deck
//! plugin reads the call's state from it, as a request held until something
//! changes, and posts the key presses to it.

// The whole project names its variables and fields in camelCase.
#![allow(non_snake_case)]

// The PDK's host functions only exist inside a Yapfast instance, so what calls
// them is left out of the native build that runs the unit tests.
#[cfg(target_family = "wasm")]
pub mod bridge;
pub mod call_state;
pub mod protocol;
