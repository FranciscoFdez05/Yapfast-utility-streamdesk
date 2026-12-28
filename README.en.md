<p align="center">
	<a href="README.md"><img src="https://img.shields.io/badge/README-Espa%C3%B1ol-5B6EE1" alt="Leer en español" /></a> · <b>English</b>
</p>

<p align="center">
	<img src="assets/logo.svg" alt="Yapfast Utility Streamdesk logo" width="140" />
</p>

<h1 align="center">Yapfast-utility-streamdesk</h1>

<p align="center">
	<a href="https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest"><img src="https://img.shields.io/badge/version-1.2.0-5B6EE1" alt="Version 1.2.0" /></a>
	<img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4" alt="Windows 10 and 11" />
	<img src="https://img.shields.io/badge/Linux-with%20OpenDeck-FCC624" alt="Linux with OpenDeck" />
	<img src="https://img.shields.io/badge/Stream%20Deck-7.1%2B-14181D" alt="Stream Deck 7.1 or later" />
	<img src="https://img.shields.io/badge/OpenDeck-compatible-3ECF7A" alt="Works with OpenDeck" />
	<img src="https://img.shields.io/badge/license-MIT%20%2B%20GPL--3.0-blue" alt="MIT and GPL-3.0 licenses" />
</p>

Control your [Yapfast](https://github.com/yapfast/yapfast) voice call from a Stream Deck, with Elgato's own software or with [OpenDeck](https://github.com/nekename/OpenDeck). The keys show the real state. It never uses your Discord token or calls Discord's API: everything goes through Yapfast.

<p align="center">
	<img src="assets/preview.png" alt="Keys: microphone open, speaking, muted, sound, deafened and leave call" width="700" />
</p>

## ✨ Features ✨

| Action | What it does | What it shows |
| --- | --- | --- |
| Toggle mute | Mutes or unmutes your microphone | Open, speaking or muted |
| Toggle deafen | Deafens or undeafens you | Sound on or deafened |
| Hold microphone | Opens the microphone while you hold the key, or closes it | Open, speaking or muted |
| Leave call | Leaves the voice call | Whether there is a call |
| Join voice channel | Joins the channel you choose, once you confirm it in Yapfast | Whether you are in it (green border), someone is in it (blue border), or you have to confirm |
| Call member | Mutes someone for you alone, or lets you hear them again | Their picture, their name, whether they are muted or deafened, whether they are speaking (blue border) and whether you have muted them |
| Active channel | Brings Yapfast's window to the front | The name of the voice channel you are in |
| Open Yapfast | Opens Yapfast or brings its window to the front | An icon |
| Play sound | Plays a soundboard sound for everyone in the call | Whether it can play now |

- Changes arrive as they happen, including those you make in Yapfast's window.
- When something is wrong, the key says what: `Yapfast closed`, `Plugin offline`, `Wrong token`, `Wrong version`, `No answer` or `No token`.
- The connection between the two plugins never leaves your computer and needs a token that Yapfast makes.
- In English and Spanish.

It is two plugins that talk to each other: one for the Stream Deck and one for Yapfast.

## 🖥 Requirements

- **Yapfast nightly `0.6.0-nightly.20261222.32` or later.** The stable 0.5.1 has no plugins, and earlier nightlies only take the old plugin format (WebAssembly). Nightlies are on [Yapfast's releases page](https://github.com/yapfast/yapfast/releases), marked *Pre-release*.
- One of these combinations:

| System | Software | Also needed |
| --- | --- | --- |
| Windows 10 or 11 | Elgato Stream Deck 7.1 or later | Nothing: it brings its own Node.js |
| Windows 10 or 11 | OpenDeck (checked against the source of 2.14.3) | [Node.js](https://nodejs.org) 20.5.1 or later, on the PATH |
| Linux | OpenDeck (checked against the source of 2.14.3) | [Node.js](https://nodejs.org) 20.5.1 or later, on the PATH. Wine is not needed |

## 📦 Installation guide ⚙

### Quick way: download the built release

1. From the [latest release](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest), download `com.franciscofdez05.yapfast-utility-streamdesk.streamDeckPlugin` and `yapfast-plugin.zip`.
2. Double-click the `.streamDeckPlugin` and confirm. In OpenDeck, open **Plugins** and install it from file.
3. Unzip `yapfast-plugin.zip` into a folder and follow [section 1](#1-yapfast-plugin-always), picking the `plugin.js` in that folder.

No Node.js is needed to build anything. To update, do the same with the new release and unzip into the same folder: Yapfast only updates a plugin from the folder it was installed from. [CHANGELOG.md](CHANGELOG.md) lists what changed in each release, in Spanish.

### With the installer, from source

1. Download this project. The installer builds the plugin itself and needs [Node.js](https://nodejs.org) 22.12 or later. On Windows, if it is missing, it offers to install it with winget.
2. On Windows, double-click `instalar.cmd` and type `1` for Elgato Stream Deck or `2` for OpenDeck. On Linux, run `sh instalar.sh`, which installs to OpenDeck.
3. Follow what the window says (in Spanish). The Yapfast plugin is installed by hand, because Yapfast asks for your permission; the steps are below.

To update, do the same again. To do everything by hand, follow these sections.

### 1. Yapfast plugin (always)

1. Download this repository.
2. In Yapfast, open **Settings > Plugins > Advanced** and turn on **Allow powerful plugins**.
3. On the same tab, press **Install a plugin** and pick `yapfast-plugin/plugin.js`. Leave the file in its folder: Yapfast also reads the `yapfast-plugin.json` and `icon.webp` beside it.
4. Review the permissions, install it and turn it on under **Installed**.
5. Accept the red dialog that asks to listen on this computer. If you say no, turn the plugin off and on and it asks again.
6. Under **Installed > Stream Desk > Details**, press **Copy token**.

Listening is one of the permissions Yapfast calls *powerful*. Here it only opens port 28765 on your own computer, and Yapfast turns away anything without the token.

If you are updating from 1.0.0 or earlier, install this part again too, from the same folder: it asks for new permissions to show the pictures of the people in your call, reading and searching your messages among them. If Yapfast says `another plugin already uses...`, uninstall the plugin first, keeping its data.

### 2a. Windows with Elgato Stream Deck

1. Download the `.streamDeckPlugin` file from the [latest release](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest), or build it (see [Building from source](#building-from-source)).
2. Double-click it and confirm.
3. Find the **Yapfast Utility Streamdesk** category in the actions list.

### 2b. Windows with OpenDeck

1. Install Node.js and check in a new terminal that `node --version` answers 20.5.1 or later.
2. Quit OpenDeck completely, from the tray too, and open it again.
3. Open **Plugins**, install from a file and pick the `.streamDeckPlugin`.

Logs are in `%APPDATA%\opendeck\logs\`.

### 2c. Linux with OpenDeck

1. Install Node.js 20.5.1 or later with your distribution's package manager and check `node --version`.
2. Check that OpenDeck sees your Stream Deck. If it doesn't, its [udev rules](https://github.com/nekename/OpenDeck#linux) are missing.
3. Open **Plugins**, install from a file and pick the `.streamDeckPlugin`.

With OpenDeck's Flatpak, Node.js has to be installed on the system, not as a Flatpak. Logs are in `~/.local/share/opendeck/logs/`, or in `~/.var/app/me.amankhanna.opendeck/data/opendeck/logs/` with the Flatpak.

### Building from source

The Stream Deck plugin needs Node.js 22.12 or later to build and test:

```bash
npm install
npm run pack
```

The file ends up in `dist/`, with the project's version. Stream Deck won't install a plugin over the same version: for that, use `npm run pack -- --reinstall`, which gives it a higher build number than the installed one.

| Command | What it is for |
| --- | --- |
| `npm run build` | Builds the plugin |
| `npm run watch` | Builds on save and restarts the plugin in Elgato's software |
| `npm run link` | Links the folder to Elgato's software |
| `npm test` | Runs the tests on the built plugin |
| `npm run lint` | Checks style and types |
| `npm run icons` | Draws the icons again |

The Yapfast plugin is plain JavaScript with no build step: `yapfast-plugin/plugin.js` is the file that gets installed as it is.

## 📋 User guide 🕹

1. Drag an action to a key and select it.
2. Paste the token in **Token**. Once is enough, every key shares it.
3. **Status** should say `Connected to Yapfast.`

| Setting | Applies to | Default |
| --- | --- | --- |
| Token | Every key | Empty |
| Port | Every key | 28765 |
| While held | Hold microphone | Microphone open (push to talk) |
| Channel, or its link | Join voice channel | Empty. A link goes before the list |
| Sound, or its ID | Play sound | Empty |
| Blue border on whoever speaks | Every Call member key | On |
| Yapfast's path | Open Yapfast and Active channel | Automatic |

### Opening Yapfast

It needs neither the token nor the connection. It looks for Yapfast where its installer puts it and on the PATH. For a portable copy, type the path of its program in **Yapfast's path**.

### Joining a voice channel

1. Pick the channel in **Channel**. If it isn't there, paste its Discord link (`https://discord.com/channels/...`) in **Or its link**: Yapfast only gives plugins the first 200 rooms.
2. The key shows the channel's name. If you type a title of your own, Stream Deck shows yours. A channel set by its link that isn't in the list has no name until you join it and open its settings again: give it a title yourself.
3. When you press the key, Yapfast shows a notice for 30 seconds. Click it and you are in.

Yapfast doesn't let a plugin join a channel unless you have just done something in Yapfast, and pressing a Stream Deck doesn't count. To leave the mouse alone, press `Ctrl+Alt+Shift+J` instead of clicking: the plugin brings that shortcut, listed as **Stream Desk: Join voice channel** in Yapfast's **Settings > Keybinds**, where you can change it. You can also put them in a multi action, right **before** this one, with your software's hotkey action: Yapfast allows 5 seconds from when it gets them, so you join with no toast.

If you are already in another call, Yapfast asks whether to switch.

The key has a blue border when someone is in the channel, even if you are in no call, and a green one when you are in it.

### Seeing the active channel

**Active channel** shows the name of the voice channel you are in, with nothing to choose, and follows you when you change channel. Pressing it brings Yapfast to the front. It doesn't open the channel: Yapfast lets no plugin do that without a click of yours in its window.

### Playing a sound

Discord's own six sounds are already in **Sound**. Yapfast doesn't give plugins the list of a server's, so you add those: choose **Add a server's sound...** at the end of the list, paste the ID or the address of its file, give it a name and a server, and press **Add to the list**. Once is enough, every key shares it.

The key shows the sound's name. **Listen** plays it on your computer only, downloading it from Discord, and says how long it is.

Only the sounds the soundboard offers you in that call play: Discord's, the server's and, with Nitro, those of your other servers. None play while you are deafened or muted by the server. When Yapfast refuses a sound, the key shows the alert and the reason goes to the log.

### Muting someone for you alone

1. Place as many **Call member** keys as people you want to see. There is nothing to choose.
2. When you join a call, each key takes one person and shows their picture and name. You aren't among them. Whoever has a key keeps it until they leave, and spare keys stay grey.
3. Press one to stop hearing that person, and again to hear them at the volume they had. Everyone else still hears them, and nobody is told.

- A crossed-out red microphone in the corner says that person is muted, by themselves or by the server. Crossed-out red headphones say they are deafened.
- The blue border says who is speaking. To turn it off or on for every key, use **Blue border on whoever speaks** in the settings of any of them.
- Yapfast only gives plugins the pictures of your friends and of the members of the conversation you have open. For anyone else, the plugin searches the call's server for a message of theirs and takes the picture from its author, without using or storing the text. It goes one by one, about 10 seconds per person, and the picture is remembered from then on. If someone has never written in that server, open a text channel that lists them as a member.
- Yapfast doesn't let plugins use the mute in its own menu, so the key sets that person's volume to 0. It lasts until Yapfast closes.
- If you muted them from Yapfast's menu, the key shows it, but pressing it shows the alert: only the menu can undo that.
- A volume changed in Yapfast's window takes up to 10 seconds to show on the key.
- If only these keys say `Wrong version`, install the [Yapfast plugin](#1-yapfast-plugin-always) again.

### Changing the port

Yapfast takes the port from the plugin's manifest. If 28765 is busy, Yapfast says so and the plugin tries again every 10 seconds. To use another:

1. Change `listen-port` in `yapfast-plugin/yapfast-plugin.json`.
2. Install the plugin in Yapfast again and accept the permission, which it asks for anew.
3. Enter the same number in **Port**.

### Limitations

- Outside a call, Yapfast doesn't say whether you are muted. The keys show `No call` and do nothing, except the one that joins a channel.
- **Hold microphone** mutes and unmutes, because Yapfast doesn't offer its push to talk to plugins. Use it with voice activity as the input mode. Yapfast plays its mute sound each time.
- Unmuting also undeafens you, as Yapfast's own button does.
- If a moderator mutes you on the server, the key shows muted and you can't change it.
- **Hold microphone** and **Call member** aren't available in multi actions.

### Differences between the two programs

| Topic | Elgato Stream Deck | OpenDeck |
| --- | --- | --- |
| Settings and token | Kept by Elgato | Unencrypted, in the `settings` folder of its configuration |
| Images | No side effects | Every image change marks the profile to be saved, also when someone with a key starts or stops speaking. The blue border can be turned off |

## 🤝 Contributing 🤝

Issues and pull requests are welcome. Before sending changes, run `npm run build`, `npm run lint` and `npm test`. Then go through the [manual checklist](docs/checklist-pruebas.md) (in Spanish).

The tests start the built plugin under a simulated host that follows Elgato's and OpenDeck's protocols. If the `YAPFAST_PLUGINS` variable holds the path of the `yapfast-plugins` executable Yapfast ships, they also test `plugin.js` inside it.

## 📜 License

- `yapfast-plugin/`: [GPL-3.0-or-later](yapfast-plugin/LICENSE), because it includes Yapfast's development kit, which has that license.
- Everything else: [MIT](LICENSE). It includes [sdpi-components](https://sdpi-components.dev), by Corsair Memory Inc. and contributors. The licenses of the libraries go inside the plugin, in `bin/THIRD-PARTY-NOTICES.txt`.

An independent project, not related to Discord, Elgato, OpenDeck or Yapfast's authors.

---

<p align="center">Developed with ❤ by <a href="https://github.com/FranciscoFdez05">Francisco</a></p>
