<p align="center">
	<b>Español</b> · <a href="README.en.md"><img src="https://img.shields.io/badge/README-English-5B6EE1" alt="Read in English" /></a>
</p>

<p align="center">
	<img src="assets/logo.svg" alt="Logo de Yapfast Utility Streamdesk" width="140" />
</p>

<h1 align="center">Yapfast-utility-streamdesk</h1>

<p align="center">
	<a href="https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest"><img src="https://img.shields.io/badge/versi%C3%B3n-0.9.0-5B6EE1" alt="Versión 0.9.0" /></a>
	<img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4" alt="Windows 10 y 11" />
	<img src="https://img.shields.io/badge/Linux-con%20OpenDeck-FCC624" alt="Linux con OpenDeck" />
	<img src="https://img.shields.io/badge/Stream%20Deck-7.1%2B-14181D" alt="Stream Deck 7.1 o superior" />
	<img src="https://img.shields.io/badge/OpenDeck-compatible-3ECF7A" alt="Compatible con OpenDeck" />
	<img src="https://img.shields.io/badge/licencia-MIT%20%2B%20GPL--3.0-blue" alt="Licencias MIT y GPL-3.0" />
</p>

Controla la llamada de voz de [Yapfast](https://github.com/yapfast/yapfast) desde un Stream Deck, con el software oficial de Elgato o con [OpenDeck](https://github.com/nekename/OpenDeck). Las teclas muestran el estado real. No usa tu token de Discord ni llama a su API: todo pasa por Yapfast.

<p align="center">
	<img src="assets/preview.png" alt="Teclas: micrófono abierto, hablando, silenciado, sonido, ensordecido y salir de la llamada" width="700" />
</p>

## ✨ Características ✨

| Acción | Qué hace | Qué muestra |
| --- | --- | --- |
| Silenciar micrófono | Silencia o activa tu micrófono | Abierto, hablando o silenciado |
| Ensordecer | Te ensordece o te devuelve el sonido | Con sonido o ensordecido |
| Mantener micrófono | Abre el micrófono mientras mantienes la tecla, o lo cierra | Abierto, hablando o silenciado |
| Salir de la llamada | Sale de la llamada de voz | Si hay llamada o no |

- Los cambios llegan en el momento, también los que haces en la ventana de Yapfast.
- Si algo falla, la tecla dice qué: `Yapfast cerrado`, `Plugin inactivo`, `Token erróneo`, `Versión errónea`, `Sin respuesta` o `Sin token`.
- La conexión no sale de tu equipo y pide un token que genera Yapfast.
- En español e inglés.

Son dos plugins que se hablan entre ellos: uno para el Stream Deck y otro para Yapfast.

## 🖥 Requisitos

- **Yapfast nightly `0.6.0-nightly.20261222.32` o posterior.** La versión estable 0.5.1 no admite plugins, y las nightly anteriores solo admiten el formato antiguo de plugins (WebAssembly). Las nightly están en las [versiones de Yapfast](https://github.com/yapfast/yapfast/releases), marcadas como *Pre-release*.
- Una de estas combinaciones:

| Sistema | Programa | Requisito extra |
| --- | --- | --- |
| Windows 10 u 11 | Elgato Stream Deck 7.1 o superior | Ninguno: incluye su propio Node.js |
| Windows 10 u 11 | OpenDeck (revisado con el código de la 2.14.3) | [Node.js](https://nodejs.org) 20.5.1 o superior, en el PATH |
| Linux | OpenDeck (revisado con el código de la 2.14.3) | [Node.js](https://nodejs.org) 20.5.1 o superior, en el PATH. No hace falta Wine |

## 📦 Guía de instalación ⚙

### Forma rápida: descargar la versión ya compilada

1. En la [última versión](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest), descarga `com.franciscofdez05.yapfast-utility-streamdesk.streamDeckPlugin` y `yapfast-plugin.zip`.
2. Haz doble clic en el `.streamDeckPlugin` y confirma la instalación. En OpenDeck, ábrelo desde **Plugins** e instala desde archivo.
3. Descomprime `yapfast-plugin.zip` en una carpeta y sigue el [apartado 1](#1-plugin-de-yapfast-en-todos-los-casos) eligiendo el `plugin.js` de esa carpeta.

No hace falta Node.js para compilar. Para actualizar, repite lo mismo con la versión nueva.

### Con el instalador, desde el código

1. Descarga este proyecto. El instalador compila el plugin por sí mismo y necesita [Node.js](https://nodejs.org) 22.12 o superior. En Windows, si no lo tienes, te ofrece instalarlo con winget.
2. En Windows, haz doble clic en `instalar.cmd` y escribe `1` para Elgato Stream Deck o `2` para OpenDeck. En Linux, ejecuta `sh instalar.sh`, que instala en OpenDeck.
3. Sigue las indicaciones de la ventana. El plugin de Yapfast se instala a mano, porque Yapfast pide tu permiso, y la ventana te dice los pasos y el archivo.

Para actualizar, repite lo mismo. Si prefieres hacerlo todo a mano, sigue estos apartados.

### 1. Plugin de Yapfast (en todos los casos)

1. Descarga este repositorio.
2. En Yapfast, abre **Settings > Plugins > Advanced** y activa **Allow powerful plugins**.
3. En la misma pestaña, pulsa **Install a plugin** y elige `yapfast-plugin/plugin.js`. Deja el archivo en su carpeta, porque Yapfast lee también el `yapfast-plugin.json` y el `icon.webp` que están al lado.
4. Revisa los permisos, instálalo y actívalo en **Installed**.
5. Acepta el aviso rojo que pide permiso para escuchar en este equipo. Si dices que no, apaga y enciende el plugin para que lo pida otra vez.
6. En **Installed > Stream Desk > Details**, pulsa **Copy token**.

El permiso para escuchar es de los que Yapfast llama *powerful*. Aquí solo abre el puerto 28765 de tu propio equipo, y Yapfast rechaza todo lo que no lleve el token.

### 2a. Windows con Elgato Stream Deck

1. Descarga el archivo `.streamDeckPlugin` de la [última versión](https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest), o compílalo (ver [Compilar desde el código](#compilar-desde-el-código)).
2. Haz doble clic en él y confirma la instalación.
3. Busca la categoría **Yapfast Utility Streamdesk** en la lista de acciones.

### 2b. Windows con OpenDeck

1. Instala Node.js y comprueba en una terminal nueva que `node --version` responde con la 20.5.1 o superior.
2. Cierra OpenDeck del todo, también en la bandeja, y vuelve a abrirlo.
3. Abre **Plugins**, instala desde archivo y elige el `.streamDeckPlugin`.

Los registros están en `%APPDATA%\opendeck\logs\`.

### 2c. Linux con OpenDeck

1. Instala Node.js 20.5.1 o superior con el gestor de paquetes de tu distribución y comprueba `node --version`.
2. Comprueba que OpenDeck ve tu Stream Deck. Si no, faltan sus [reglas udev](https://github.com/nekename/OpenDeck#linux).
3. Abre **Plugins**, instala desde archivo y elige el `.streamDeckPlugin`.

Con el Flatpak de OpenDeck, Node.js tiene que estar instalado en el sistema, no como Flatpak. Los registros están en `~/.local/share/opendeck/logs/`, o en `~/.var/app/me.amankhanna.opendeck/data/opendeck/logs/` con Flatpak.

### Compilar desde el código

El plugin de Stream Deck necesita Node.js 22.12 o superior para compilar y pasar los tests:

```bash
npm install
npm run pack
```

El archivo queda en `dist/`.

| Comando | Para qué sirve |
| --- | --- |
| `npm run build` | Compila el plugin |
| `npm run watch` | Compila al guardar y reinicia el plugin en el software de Elgato |
| `npm run link` | Enlaza la carpeta con el software de Elgato |
| `npm test` | Ejecuta los tests sobre el plugin compilado |
| `npm run lint` | Revisa el estilo y los tipos |
| `npm run icons` | Vuelve a dibujar los iconos |

El plugin de Yapfast es JavaScript sin compilar: `yapfast-plugin/plugin.js` es el archivo que se instala tal cual.

## 📋 Guía de uso 🕹

1. Arrastra una acción a una tecla y selecciónala.
2. Pega el token en **Token**. Solo hay que hacerlo una vez, vale para todas las teclas.
3. **Estado** tiene que decir `Conectado a Yapfast.`

| Ajuste | Se aplica a | Valor por defecto |
| --- | --- | --- |
| Token | Todas las teclas | Vacío |
| Puerto | Todas las teclas | 28765 |
| Al mantener | Mantener micrófono | Micrófono abierto (pulsar para hablar) |

### Cambiar el puerto

Yapfast fija el puerto en el manifest del plugin. Si el 28765 está ocupado, Yapfast lo avisa y el plugin lo vuelve a intentar cada 10 segundos. Para usar otro:

1. Cambia `listen-port` en `yapfast-plugin/yapfast-plugin.json`.
2. Instala otra vez el plugin en Yapfast y acepta el permiso, que se pide de nuevo.
3. Pon el mismo número en **Puerto**.

### Limitaciones

- Fuera de una llamada, Yapfast no dice si estás silenciado. Las teclas muestran `Sin llamada` y no hacen nada.
- **Mantener micrófono** silencia y activa, porque Yapfast no ofrece su pulsar para hablar a los plugins. Úsalo con el modo de entrada por voz. Yapfast hace sonar su aviso de silencio cada vez.
- Activar el micrófono también te quita el ensordecido, igual que el botón de Yapfast.
- Si un moderador te silencia en el servidor, la tecla sale silenciada y no puedes cambiarlo.
- **Mantener micrófono** no está disponible en multiacciones.

### Diferencias entre los dos programas

| Tema | Elgato Stream Deck | OpenDeck |
| --- | --- | --- |
| Ajustes y token | Los guarda Elgato | Sin cifrar, en la carpeta `settings` de su configuración |
| Imágenes | Sin efectos secundarios | Cada cambio de imagen marca el perfil para guardarse, también cuando empiezas o dejas de hablar |

## 🤝 Contribuciones 🤝

Las incidencias y los pull requests son bienvenidos. Antes de enviar cambios, ejecuta `npm run build`, `npm run lint` y `npm test`. Después repasa la [checklist de pruebas manuales](docs/checklist-pruebas.md).

Los tests arrancan el plugin compilado con un anfitrión simulado que sigue los protocolos de Elgato y de OpenDeck. Si la variable `YAPFAST_PLUGINS` tiene la ruta del ejecutable `yapfast-plugins` que trae Yapfast, prueban también `plugin.js` dentro de él.

## 📜 Licencia

- `yapfast-plugin/`: [GPL-3.0-or-later](yapfast-plugin/LICENSE), porque incluye el kit de desarrollo de Yapfast, que tiene esa licencia.
- El resto: [MIT](LICENSE). Incluye [sdpi-components](https://sdpi-components.dev), de Corsair Memory Inc. y colaboradores.

Proyecto independiente, sin relación con Discord, Elgato, OpenDeck ni los autores de Yapfast.

---

<p align="center">Developed with ❤ by <a href="https://github.com/FranciscoFdez05">Francisco</a></p>
