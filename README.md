<p align="center">
	<b>Español</b> · <a href="README.en.md"><img src="https://img.shields.io/badge/README-English-5B6EE1" alt="Read in English" /></a>
</p>

<p align="center">
	<img src="assets/logo.svg" alt="Logo de Yapfast Utility Streamdesk" width="140" />
</p>

<h1 align="center">Yapfast-utility-streamdesk</h1>

<p align="center">
	<a href="https://github.com/FranciscoFdez05/Yapfast-utility-streamdesk/releases/latest"><img src="https://img.shields.io/badge/versi%C3%B3n-1.2.0-5B6EE1" alt="Versión 1.2.0" /></a>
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
| Entrar en un canal de voz | Entra en el canal que elijas, cuando lo confirmas en Yapfast | Si estás en ese canal (borde verde), si hay gente en él (borde azul) o falta confirmar |
| Miembro de la llamada | Silencia a una persona solo para ti, o vuelves a oírla | Su foto, su nombre, si está silenciada o ensordecida, si habla (borde azul) y si la tienes silenciada |
| Canal activo | Trae la ventana de Yapfast al frente | El nombre del canal de voz en el que estás |
| Abrir Yapfast | Abre Yapfast o trae su ventana al frente | Icono |
| Reproducir sonido | Reproduce un sonido del panel de sonidos para toda la llamada | Si se puede reproducir ahora |

- Los cambios llegan en el momento, también los que haces en la ventana de Yapfast.
- Si algo falla, la tecla dice qué: `Yapfast cerrado`, `Plugin inactivo`, `Token erróneo`, `Versión errónea`, `Sin respuesta` o `Sin token`.
- La conexión entre los dos plugins no sale de tu equipo y pide un token que genera Yapfast.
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

No hace falta Node.js para compilar. Para actualizar, repite lo mismo con la versión nueva y descomprime el zip en la misma carpeta: Yapfast solo actualiza un plugin desde la carpeta de la que lo instaló. Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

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

Si actualizas desde la 1.0.0 o anterior, instala también esta parte otra vez, desde la misma carpeta: pide permisos nuevos para mostrar las fotos de la gente de tu llamada, entre ellos leer tus mensajes y buscar en ellos. Si Yapfast dice `another plugin already uses...`, desinstala antes el plugin, sin borrar sus datos.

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

El archivo queda en `dist/`, con la versión del proyecto. Stream Deck no instala encima un plugin con la misma versión: para eso, usa `npm run pack -- --reinstall`, que le pone un número de compilación mayor que el del instalado.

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
| Canal, o su enlace | Entrar en un canal de voz | Vacío. Si hay enlace, tiene prioridad |
| Sonido, o su ID | Reproducir sonido | Vacío |
| Borde azul en quien habla | Todas las teclas Miembro de la llamada | Activado |
| Ruta de Yapfast | Abrir Yapfast y Canal activo | Automática |

### Abrir Yapfast

No necesita el token ni la conexión. Busca Yapfast donde lo pone su instalador y en el PATH. Si usas una copia portable, escribe la ruta de su ejecutable en **Ruta de Yapfast**.

### Entrar en un canal de voz

1. Elige el canal en **Canal**. Si no sale, pega su enlace de Discord (`https://discord.com/channels/...`) en **O su enlace**: Yapfast solo da a los plugins las primeras 200 salas.
2. La tecla muestra el nombre del canal. Si escribes un título tuyo, Stream Deck muestra el tuyo. Un canal puesto por su enlace que no salga en la lista no tiene nombre hasta que entras y vuelves a abrir sus ajustes: ponle tú el título.
3. Al pulsarla, Yapfast muestra un aviso durante 30 segundos. Haz clic en él y entras.

Yapfast no deja que un plugin entre en un canal si no acabas de hacer algo en Yapfast, y pulsar un Stream Deck no le cuenta. Para no usar el ratón, pulsa `Ctrl+Alt+Shift+J` en vez de hacer clic: el plugin trae ese atajo, que sale como **Stream Desk: Join voice channel** en **Settings > Keybinds** de Yapfast, donde lo puedes cambiar. También puedes ponerlas en una multiacción, justo **antes** de esta acción, con la acción de tecla de acceso rápido de tu programa: Yapfast da 5 segundos desde que las recibe, así que entras sin aviso.

Si ya estás en otra llamada, Yapfast te pregunta si quieres cambiar.

La tecla tiene el borde azul cuando hay alguien en el canal, aunque tú no estés en ninguna llamada, y verde cuando estás tú en él.

### Ver el canal activo

**Canal activo** muestra el nombre del canal de voz en el que estás, sin elegir nada, y cambia sola cuando cambias de canal. Al pulsarla, trae Yapfast al frente. No abre el canal: Yapfast no deja que un plugin lo haga sin un clic tuyo en su ventana.

### Reproducir un sonido

Los seis sonidos de Discord ya están en **Sonido**. Yapfast no da a los plugins la lista de los de un servidor, así que esos los añades tú: elige **Añadir un sonido de un servidor...** al final de la lista, pega el ID o la dirección de su archivo, ponle nombre y servidor y pulsa **Añadir a la lista**. Solo hay que hacerlo una vez, vale para todas las teclas.

La tecla muestra el nombre del sonido. **Escuchar** lo reproduce solo en tu equipo, descargándolo de Discord, y dice cuánto dura.

Solo suenan los que el panel de sonidos te ofrece en esa llamada: los de Discord, los del servidor y, con Nitro, los de tus otros servidores. No suenan si estás ensordecido o silenciado por el servidor. Si Yapfast rechaza un sonido, la tecla muestra el aviso y el motivo queda en el registro.

### Silenciar a alguien solo para ti

1. Pon tantas teclas **Miembro de la llamada** como personas quieras ver. No hay nada que elegir.
2. Al entrar en una llamada, cada tecla coge a una persona y muestra su foto y su nombre. Tú no sales. Quien ya tiene tecla la conserva hasta que se va, y las que sobran quedan en gris.
3. Pulsa una para dejar de oír a esa persona, y otra vez para volver a oírla con el volumen que tenía. Los demás la siguen oyendo y no se entera nadie.

- Un micrófono rojo tachado en la esquina dice que esa persona está silenciada, por ella misma o por el servidor. Unos auriculares rojos tachados, que está ensordecida.
- El borde azul dice quién habla. Para quitarlo o ponerlo en todas las teclas, usa **Borde azul en quien habla** en los ajustes de cualquiera de ellas.
- Yapfast solo da a los plugins las fotos de tus amigos y de los miembros de la sala que tengas abierta. Para los demás, el plugin busca un mensaje suyo en el servidor de la llamada y saca de ahí su foto, sin usar ni guardar el texto. Va de uno en uno, unos 10 segundos por persona, y la foto queda guardada para otras veces. Si alguien nunca ha escrito en ese servidor, abre un canal de texto en el que salga en la lista de miembros.
- Yapfast no deja a los plugins usar el silencio de su menú, así que la tecla pone el volumen de esa persona a 0. Dura hasta que cierras Yapfast.
- Si la has silenciado desde el menú de Yapfast, la tecla lo muestra, pero al pulsarla sale el aviso: eso solo se quita en el menú.
- Un cambio de volumen hecho en la ventana de Yapfast tarda hasta 10 segundos en verse en la tecla.
- Si sale `Versión errónea` solo en estas teclas, instala otra vez el [plugin de Yapfast](#1-plugin-de-yapfast-en-todos-los-casos).

### Cambiar el puerto

Yapfast fija el puerto en el manifest del plugin. Si el 28765 está ocupado, Yapfast lo avisa y el plugin lo vuelve a intentar cada 10 segundos. Para usar otro:

1. Cambia `listen-port` en `yapfast-plugin/yapfast-plugin.json`.
2. Instala otra vez el plugin en Yapfast y acepta el permiso, que se pide de nuevo.
3. Pon el mismo número en **Puerto**.

### Limitaciones

- Fuera de una llamada, Yapfast no dice si estás silenciado. Las teclas muestran `Sin llamada` y no hacen nada, salvo la de entrar en un canal.
- **Mantener micrófono** silencia y activa, porque Yapfast no ofrece su pulsar para hablar a los plugins. Úsalo con el modo de entrada por voz. Yapfast hace sonar su aviso de silencio cada vez.
- Activar el micrófono también te quita el ensordecido, igual que el botón de Yapfast.
- Si un moderador te silencia en el servidor, la tecla sale silenciada y no puedes cambiarlo.
- **Mantener micrófono** y **Miembro de la llamada** no están disponibles en multiacciones.

### Diferencias entre los dos programas

| Tema | Elgato Stream Deck | OpenDeck |
| --- | --- | --- |
| Ajustes y token | Los guarda Elgato | Sin cifrar, en la carpeta `settings` de su configuración |
| Imágenes | Sin efectos secundarios | Cada cambio de imagen marca el perfil para guardarse, también cuando alguien con tecla empieza o deja de hablar. El borde azul se puede desactivar |

## 🤝 Contribuciones 🤝

Las incidencias y los pull requests son bienvenidos. Antes de enviar cambios, ejecuta `npm run build`, `npm run lint` y `npm test`. Después repasa la [checklist de pruebas manuales](docs/checklist-pruebas.md).

Los tests arrancan el plugin compilado con un anfitrión simulado que sigue los protocolos de Elgato y de OpenDeck. Si la variable `YAPFAST_PLUGINS` tiene la ruta del ejecutable `yapfast-plugins` que trae Yapfast, prueban también `plugin.js` dentro de él.

## 📜 Licencia

- `yapfast-plugin/`: [GPL-3.0-or-later](yapfast-plugin/LICENSE), porque incluye el kit de desarrollo de Yapfast, que tiene esa licencia.
- El resto: [MIT](LICENSE). Incluye [sdpi-components](https://sdpi-components.dev), de Corsair Memory Inc. y colaboradores. Las licencias de las librerías van dentro del plugin, en `bin/THIRD-PARTY-NOTICES.txt`.

Proyecto independiente, sin relación con Discord, Elgato, OpenDeck ni los autores de Yapfast.

---

<p align="center">Developed with ❤ by <a href="https://github.com/FranciscoFdez05">Francisco</a></p>
