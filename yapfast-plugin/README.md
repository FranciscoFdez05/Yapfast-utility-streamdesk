# Stream Desk

The Yapfast half of [Yapfast-utility-streamdesk](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk). It lets the project's Stream Deck and OpenDeck plugin show your mute and deafen, change them, join and leave voice channels, silence people for you alone, and play soundboard sounds.

Needs a Yapfast with plugin API 2, which means `0.6.0-nightly.20261222.32` or later.

## Permissions

| Permission | Why |
| --- | --- |
| `voice.read` | The keys show whether you are in a call, muted, deafened or speaking, the channel's name, and who else is in it, whether they are muted, deafened or speaking, and whether you have silenced them. Also whether anyone is in the voice channels chosen for the keys. |
| `voice.control` | The keys mute, deafen, join a voice channel, leave the call and set one person's volume to 0 for you alone, or back. Nothing else in this permission is used: no devices, no volumes of your own. Joining waits for a click on a toast, or the plugin's keybind. |
| `voice.soundboard` | A key plays a soundboard sound in the call. |
| `servers.read` | The Stream Deck plugin lists your voice channels, by server, to choose one. |
| `people.read` | The address of the avatar of each person in your call. |
| `media.read` | That avatar's picture, for their key. Yapfast fetches it from Discord when it has no copy. |
| `messages.search` | Yapfast only tells the avatars of friends and of the open conversation. For anyone else in your call, the plugin searches the call's server for a message of theirs, one person at a time and only while a Stream Deck is connected. |
| `messages.read` | Reads that one message, whose author comes with their avatar. Its text is neither used, stored nor sent. |
| `storage` | Remembers those addresses, so nobody is searched for twice, and the volume each silenced person had. |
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
| `GET /v1/state?rooms=<id>,<id>` | The same, also watching those voice channels, for a minute after the last request that names them. `since` can go with it |
| `POST /v1/mute/toggle`, `/v1/mute/on`, `/v1/mute/off` | `{"ok":true}` |
| `POST /v1/deafen/toggle` | `{"ok":true}` |
| `POST /v1/call/leave` | `{"ok":true}` |
| `GET /v1/rooms` | `{"rooms":[{"id":"discord:1:2","name":"Lounge","server":"Home"}]}`, the voice channels you may join |
| `GET /v1/person/avatar?person=<id>` | `{"picture":"<PNG in base64>"}` |
| `POST /v1/call/join?room=<id>` | 200 when joining, 202 when it waits for you to confirm it in Yapfast |
| `POST /v1/sound/play?sound=<id>` | `{"ok":true}` |
| `POST /v1/person/toggle?person=<id>` | `{"ok":true}`, once that person is silenced for you alone, or heard again |

```json
{ "protocol": 1, "revision": "1767225600000-4", "inCall": true, "room": "discord:1:2", "roomName": "Lounge", "pendingRoom": null, "muted": false, "deafened": false, "serverMuted": false, "speaking": true, "people": [{ "id": "7", "name": "Ada", "muted": false, "deafened": false, "speaking": false, "silenced": false, "avatar": null }], "occupied": ["discord:1:3"] }
```

Commands outside a call answer 409, except joining. A channel, a sound or a person that is refused answers 422 with a `reason`. `people` leaves you out; in it, `muted` counts a mute by the server too. `occupied` has the watched channels with someone in. No event tells of a volume changed in Yapfast's window, so `silenced` can take 10 seconds to follow one.

## Build and test

There is nothing to build: `plugin.js` is plain JavaScript for plugin API 2 and is installed as it is.

The tests of the [whole project](..) run it inside Yapfast's own `yapfast-plugins` helper when `YAPFAST_PLUGINS` holds that program's path.

## License

GPL-3.0-or-later.
