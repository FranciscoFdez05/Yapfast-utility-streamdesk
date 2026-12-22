<p align="center">
	<a href="README.md"><img src="https://img.shields.io/badge/README-Espa%C3%B1ol-5B6EE1" alt="Leer en español" /></a> · <b>English</b>
</p>

<p align="center">
	<img src="assets/logo.svg" alt="Yapfast Utility Streamdesk logo" width="140" />
</p>

<h1 align="center">Yapfast-utility-streamdesk</h1>

<p align="center">
	<a href="https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest"><img src="https://img.shields.io/badge/version-0.9.0-5B6EE1" alt="Version 0.9.0" /></a>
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

- Changes arrive as they happen, including those you make in Yapfast's window.
- When something is wrong, the key says what: `Yapfast closed`, `Plugin offline`, `Wrong token`, `Wrong version`, `No answer` or `No token`.
- The connection never leaves your computer and needs a token that Yapfast makes.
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

No Node.js is needed to build anything. To update, do the same with the new release.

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

The file is written to `dist/`.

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

### Changing the port

Yapfast takes the port from the plugin's manifest. If 28765 is busy, Yapfast says so and the plugin tries again every 10 seconds. To use another:

1. Change `listen-port` in `yapfast-plugin/yapfast-plugin.json`.
2. Install the plugin in Yapfast again and accept the permission, which it asks for anew.
3. Enter the same number in **Port**.

### Limitations

- Outside a call, Yapfast doesn't say whether you are muted. The keys show `No call` and do nothing.
- **Hold microphone** mutes and unmutes, because Yapfast doesn't offer its push to talk to plugins. Use it with voice activity as the input mode. Yapfast plays its mute sound each time.
- Unmuting also undeafens you, as Yapfast's own button does.
- If a moderator mutes you on the server, the key shows muted and you can't change it.
- **Hold microphone** isn't available in multi actions.

### Differences between the two programs

| Topic | Elgato Stream Deck | OpenDeck |
| --- | --- | --- |
| Settings and token | Kept by Elgato | Unencrypted, in the `settings` folder of its configuration |
| Images | No side effects | Every image change marks the profile to be saved, also when you start or stop speaking |

## 🤝 Contributing 🤝

Issues and pull requests are welcome. Before sending changes, run `npm run build`, `npm run lint` and `npm test`. Then go through the [manual checklist](docs/checklist-pruebas.md) (in Spanish).

The tests start the built plugin under a simulated host that follows Elgato's and OpenDeck's protocols. If the `YAPFAST_PLUGINS` variable holds the path of the `yapfast-plugins` executable Yapfast ships, they also test `plugin.js` inside it.

## 📜 License

- `yapfast-plugin/`: [GPL-3.0-or-later](yapfast-plugin/LICENSE), because it includes Yapfast's development kit, which has that license.
- Everything else: [MIT](LICENSE). It includes [sdpi-components](https://sdpi-components.dev), by Corsair Memory Inc. and contributors.

An independent project, not related to Discord, Elgato, OpenDeck or Yapfast's authors.

---

<p align="center">Developed with ❤ by <a href="https://github.com/FranciscoFdez05">Francisco</a></p>
