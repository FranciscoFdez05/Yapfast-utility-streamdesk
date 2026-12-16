# Stream Desk

The Yapfast half of [Yapfast-utility-streamdesk](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk). It lets the project's Stream Deck and OpenDeck plugin show your mute and deafen, change them, and leave the call.

Needs a Yapfast with plugins, which means `0.6.0-nightly` or later.

## Permissions

| Permission | Why |
| --- | --- |
| `voice.read` | The keys show whether you are in a call, muted, deafened or speaking. |
| `voice.control` | The keys mute, deafen and leave the call. Nothing else in this permission is used: no devices, no volumes, no joining. |
| `net.listen` (powerful) | The Stream Deck plugin is another program and has to reach this one. Yapfast serves the endpoint on loopback only, port 28765, and checks its token before this plugin hears of a request. |

Network hosts: none. The plugin makes no outgoing connection.

`network.local` would be a smaller permission, but it only speaks HTTPS with a certificate the system trusts, also on loopback. `net.socket` would open connections to any server, which is more than this needs.

## Endpoint

Every request needs `Authorization: Bearer <token>`, with the token from **Copy token** on the plugin's page. Answers are JSON.

| Request | Answer |
| --- | --- |
| `GET /v1/state` | The state, at once |
| `GET /v1/state?since=<revision>` | The state once its revision is another, or the same one after 10 to 20 seconds |
| `POST /v1/mute/toggle`, `/v1/mute/on`, `/v1/mute/off` | `{"ok":true}` |
| `POST /v1/deafen/toggle` | `{"ok":true}` |
| `POST /v1/call/leave` | `{"ok":true}` |

```json
{ "protocol": 1, "revision": "1767225600000-4", "inCall": true, "muted": false, "deafened": false, "serverMuted": false, "speaking": true }
```

Commands outside a call answer 409. The state names no channel and no person.

## Build and test

```sh
python build.py   # writes plugin.wasm
cargo test        # the logic that needs no Yapfast
```

The module also runs inside Yapfast's own `yapfast-plugins` helper in the tests of the [whole project](..). The harness of the official plugins repository can't do it yet: it answers each call once, and `net.listen` answers once per request.

## License

GPL-3.0-or-later, as the Yapfast plugin development kit it is built with.
