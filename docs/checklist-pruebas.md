# Checklist de pruebas manuales

Repite la parte común en cada combinación. Hace falta una llamada de voz de verdad, mejor en un servidor de pruebas.

## Preparación

- [ ] Yapfast `0.6.0-nightly.20261222.32` o posterior, con la sesión iniciada.
- [ ] Plugin Stream Desk instalado y activo. Su página muestra `Listening on http://127.0.0.1:28765/`.
- [ ] Token copiado.

## Instalación, según la combinación

### Windows con Elgato Stream Deck

- [ ] El `.streamDeckPlugin` se instala con doble clic.
- [ ] Aparecen las nueve acciones con su icono.

### Windows con OpenDeck

- [ ] `node --version` responde con la 20.5.1 o superior.
- [ ] El `.streamDeckPlugin` se instala desde **Plugins** y no sale ningún aviso.
- [ ] Aparecen las nueve acciones con su icono.

### Linux con OpenDeck

- [ ] `node --version` responde con la 20.5.1 o superior.
- [ ] El `.streamDeckPlugin` se instala desde **Plugins** y no sale ningún aviso, sin Wine.
- [ ] Aparecen las nueve acciones con su icono.
- [ ] Con Yapfast abierto y su plugin apagado, la tecla dice `Plugin inactivo`, no `Yapfast cerrado`. Comprueba que el proceso se detecta con el nombre `yapfast`.

## Parte común

### Ajustes

- [ ] Sin token, la tecla dice `Sin token`.
- [ ] El panel de ajustes se ve completo. Al pegar el token, **Estado** pasa a `Conectado a Yapfast.`
- [ ] Al reiniciar el programa, el token y el puerto siguen ahí.
- [ ] Con un token inventado, la tecla dice `Token erróneo`.

### En una llamada

- [ ] **Silenciar micrófono** silencia y activa, y el icono cambia.
- [ ] Al hablar, el icono se pone verde, y vuelve a blanco al callar.
- [ ] **Ensordecer** cambia su icono y también el del micrófono.
- [ ] Silenciar desde la ventana de Yapfast cambia la tecla al momento.
- [ ] **Mantener micrófono** en modo hablar: abierto al pulsar, silenciado al soltar.
- [ ] **Mantener micrófono** en modo silenciar: silenciado al pulsar, abierto al soltar. Si ya estabas silenciado, sigues silenciado.
- [ ] Mantén la tecla, cambia de perfil y suelta: el micrófono queda silenciado.
- [ ] **Salir de la llamada** sale, y todas las teclas dicen `Sin llamada`.

### Canales de voz y sonidos

- [ ] **Canal** lista tus canales de voz por servidor.
- [ ] Al pulsar **Entrar en un canal de voz**, la tecla dice `Confirma en la app` y sale el aviso. Al hacer clic en él, entras y la tecla se pone verde.
- [ ] Con un atajo asignado en **Settings > Keybinds**, el atajo confirma igual que el clic. También desde una multiacción.
- [ ] Sin confirmar, la tecla vuelve a su estado en menos de un minuto.
- [ ] Cuando alguien entra en un canal elegido en el que no estás, su tecla se pone con el borde azul. Cuando se va el último, se le quita. También sin llamada.
- [ ] En otra llamada, Yapfast pregunta si quieres cambiar.
- [ ] Las teclas muestran el nombre del canal y el del sonido.
- [ ] **Añadir a la lista** guarda un sonido del servidor, lo deja elegido y sale en otra tecla. El token sigue ahí.
- [ ] **Escuchar** reproduce el sonido solo en tu equipo.
- [ ] **Reproducir sonido** suena para toda la llamada, y muestra el aviso con un ID que no existe.

### Miembros de la llamada

- [ ] Con varias teclas **Miembro de la llamada**, cada una muestra a una persona distinta, y tú no sales.
- [ ] Cada tecla muestra la foto de su persona, con el nombre legible. Silenciada, sale oscura y tachada.
- [ ] La foto de alguien que no es tu amigo sale sola en menos de un minuto, sin abrir ningún canal, si ha escrito en ese servidor.
- [ ] Al pulsar una, dejas de oír a esa persona y los demás la siguen oyendo. Al pulsarla otra vez, vuelve con el volumen que tenía.
- [ ] Cuando alguien entra o sale, los demás no cambian de tecla.
- [ ] Cuando alguien se silencia o se ensordece, su tecla muestra el micrófono o los auriculares tachados, y se le quitan al volver.
- [ ] Quien habla tiene el borde azul. Al desmarcar **Borde azul en quien habla**, desaparece de todas las teclas, y la opción sigue desmarcada al reiniciar.

### Canal activo

- [ ] La tecla muestra el nombre del canal en el que estás, cambia al cambiar de canal y dice `Sin llamada` al salir.
- [ ] Al pulsarla, Yapfast pasa al frente.

### Abrir Yapfast

- [ ] Con Yapfast cerrado, lo abre, y las demás teclas se recuperan solas.
- [ ] Con Yapfast minimizado, detrás de otra ventana o en la bandeja, trae su ventana al frente.
- [ ] Con una ruta que no existe, la tecla muestra el aviso.

### Errores y reconexión

- [ ] Al cerrar Yapfast del todo, la tecla dice `Yapfast cerrado`.
- [ ] Al abrirlo, se recupera sola.
- [ ] Al apagar el plugin en Yapfast, la tecla dice `Plugin inactivo`. Al encenderlo, se recupera.
- [ ] Al apagar y encender **Allow powerful plugins**, se recupera en poco más de un minuto.
- [ ] Con Yapfast cerrado a la bandeja durante diez minutos, las teclas siguen respondiendo.
- [ ] Con el puerto 28765 ocupado por otro programa, Yapfast muestra un aviso.

## Qué está probado sin intervención

`npm test` arranca el plugin compilado con los protocolos simulados de Elgato y de OpenDeck, y `plugin.js` dentro del ejecutable `yapfast-plugins` si `YAPFAST_PLUGINS` tiene su ruta. No cubre los programas reales, un Stream Deck físico, la ventana de Yapfast ni una llamada.
