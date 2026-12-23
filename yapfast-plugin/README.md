# Stream Desk

The Yapfast half of [Yapfast-utility-streamdesk](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk). It lets the project's Stream Deck and OpenDeck plugin show your mute and deafen, change them, join and leave voice channels, and play soundboard sounds.

Needs a Yapfast with plugin API 2, which means `0.6.0-nightly.20261222.32` or later.

## Permissions

| Permission | Why |
| --- | --- |
| `voice.read` | The keys show whether you are in a call, muted, deafened or speaking. |
| `voice.control` | The keys mute, deafen, join a voice channel and leave the call. Nothing else in this permission is used: no devices, no volumes. Joining waits for a click on a toast, or the plugin's keybind. |
| `voice.soundboard` | A key plays a soundboard sound in the call. |
| `servers.read` | The Stream Deck plugin lists your voice channels, by server, to choose one. |
| `keybinds` | One shortcut, `Ctrl+Alt+Shift+J` until you change or remove it, that confirms joining. |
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
| `GET /v1/rooms` | `{"rooms":[{"id":"discord:1:2","name":"Lounge","server":"Home"}]}`, the voice channels you may join |
| `POST /v1/call/join?room=<id>` | 200 when joining, 202 when it waits for you to confirm it in Yapfast |
| `POST /v1/sound/play?sound=<id>` | `{"ok":true}` |

```json
{ "protocol": 1, "revision": "1767225600000-4", "inCall": true, "room": "discord:1:2", "pendingRoom": null, "muted": false, "deafened": false, "serverMuted": false, "speaking": true }
```

Commands outside a call answer 409, except joining. A channel or a sound that Yapfast refuses answers 422 with a `reason`. The state names no person.

## Build and test

There is nothing to build: `plugin.js` is plain JavaScript for plugin API 2 and is installed as it is.

The tests of the [whole project](..) run it inside Yapfast's own `yapfast-plugins` helper when `YAPFAST_PLUGINS` holds that program's path.

## License

GPL-3.0-or-later.
