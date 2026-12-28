# Cambios

## 1.2.0 (2026-12-28)

### Añadido

- Las teclas «Miembro de la llamada» muestran si esa persona está silenciada (micrófono tachado) o ensordecida (auriculares tachados).
- Esas teclas tienen el borde azul mientras la persona habla. Se activa o desactiva para todas en los ajustes de cualquiera de ellas, con «Borde azul en quien habla». Viene activado.
- Acción «Canal activo»: muestra el nombre del canal de voz en el que estás. Al pulsarla, trae Yapfast al frente.
- Los datos nuevos los da el plugin de Yapfast, así que hay que actualizar los dos plugins. El de Yapfast no pide permisos nuevos.

## 1.1.0 (2026-12-26)

### Cambiado

- El plugin de Yapfast pide cinco permisos nuevos: leer perfiles, leer imágenes, guardar datos propios, leer tus mensajes y buscar en ellos. Los usa para encontrar la foto de cada persona de la llamada, mostrarla y recordar su dirección y el volumen que tenía. De los mensajes solo saca la foto de su autor: no usa ni guarda el texto.
- Los dos plugins incluyen ahora los textos de las licencias que les corresponden: las de las librerías en el de Stream Deck y la GPL-3.0 en `yapfast-plugin.zip`.

### Añadido

- Las teclas «Entrar en un canal de voz» tienen el borde azul cuando hay gente en su canal, aunque no estés en ninguna llamada. El verde sigue siendo para el canal en el que estás.
- Acción «Miembro de la llamada»: cada tecla muestra a una persona del canal de voz en el que estás, con su foto y su nombre. Pon tantas teclas como personas quieras ver; no hay nada que elegir. Cada persona conserva su tecla hasta que se va.
- Al pulsar una de esas teclas dejas de oír a esa persona solo tú: el resto de la llamada la sigue oyendo. La foto se ve oscura y tachada. Al pulsarla otra vez, la oyes con el volumen que tenía. El silencio dura hasta que cierras Yapfast.
- Si silencias a alguien desde el menú de Yapfast, su tecla también lo muestra, pero ese silencio solo se puede quitar en ese menú.
- Yapfast solo da las fotos de tus amigos y de los miembros de la sala que tengas abierta. Las demás las busca el plugin en un mensaje de esa persona en el servidor de la llamada, y las recuerda. Si nunca ha escrito allí, la tecla muestra un icono hasta que abras un canal de texto en el que salga en la lista de miembros.

### Corregido

- Si un perfil dañado deja sin ajustes una tecla «Entrar en un canal de voz» o «Reproducir sonido», el plugin la trata como una tecla sin configurar. Antes se producía un error interno.

### Instalación

Los archivos son los mismos para Windows y Linux, en cualquier equipo. Hace falta Yapfast `0.6.0-nightly.20261222.32` o posterior, y Stream Deck 7.1 o superior u OpenDeck con Node.js 20.5.1 o superior.

1. Descarga `com.franciscofdez05.yapfast-utility-streamdesk.streamDeckPlugin`, haz doble clic y confirma. En OpenDeck, instálalo desde **Plugins**, con la opción de instalar desde archivo.
2. Descarga `yapfast-plugin.zip` y descomprímelo en una carpeta que vayas a conservar. Si actualizas, usa la misma carpeta de la que instalaste la versión anterior.
3. En Yapfast, abre **Settings > Plugins > Advanced**, activa **Allow powerful plugins**, pulsa **Install a plugin** y elige el `plugin.js` de esa carpeta.
4. En **Installed**, enciende **Stream Desk** y acepta los permisos.
5. La primera vez, pulsa **Details > Copy token** y pega el token en los ajustes de cualquier tecla.

Hay que actualizar los dos plugins: con el de Yapfast antiguo, las teclas nuevas dicen `Versión errónea`. Si Yapfast dice `another plugin already uses...`, estás instalando desde otra carpeta: usa la de la versión anterior o desinstala antes el plugin, sin borrar sus datos.

`SHA256SUMS` sirve para comprobar que los archivos se han descargado bien.
