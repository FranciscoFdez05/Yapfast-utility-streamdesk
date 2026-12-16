#!/bin/sh
# Prepara el plugin y lo instala en OpenDeck, en Linux.
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
	echo "Falta Node.js. Instala la version 24 con tu gestor de paquetes y repite."
	exit 1
fi

echo "Preparando el plugin, tarda menos de un minuto..."
if ! { [ -d node_modules ] || npm ci; } >instalar.log 2>&1 || ! npm run pack >>instalar.log 2>&1; then
	echo "No se ha podido preparar el plugin. Mira el detalle en instalar.log"
	exit 1
fi

node scripts/install.mjs opendeck
