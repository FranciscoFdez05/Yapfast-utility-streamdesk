#!/bin/sh
# Prepara el plugin y lo instala en OpenDeck, en Linux.
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
	echo "Falta Node.js. Instala la version 24 con tu gestor de paquetes y repite."
	exit 1
fi

# La compilacion necesita Node.js 22.12 o superior; con uno anterior falla con un error poco claro.
if ! node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)"; then
	echo "Tu Node.js es demasiado antiguo. Instala la version 24 y repite."
	exit 1
fi

echo "Compilando el plugin, tarda menos de un minuto..."
# npm ci deja node_modules/.package-lock.json al terminar; si falta, la instalacion anterior se corto a medias.
if ! { [ -f node_modules/.package-lock.json ] || npm ci; } >instalar.log 2>&1 || ! npm run pack >>instalar.log 2>&1; then
	echo "No se ha podido compilar el plugin. Mira el detalle en instalar.log"
	exit 1
fi

node scripts/install.mjs opendeck
