#!/usr/bin/env bash
# Lance le programme, capture la fenêtre et vérifie que le poisson est dessiné.
# Usage : [xvfb-run -a -s "-screen 0 800x700x24"] tests/test_rendu.sh [capture.png]
set -euo pipefail
cd "$(dirname "$0")/.."

capture=${1:-build/rendu.png}
mkdir -p "$(dirname "$capture")"

./poisson &
pid=$!
trap 'kill -9 $pid 2>/dev/null || true' EXIT
# La fenêtre met plus ou moins longtemps à s'ouvrir sur une machine chargée : on réessaie jusqu'à 30 s
sleep 4
for essai in $(seq 14); do
    kill -0 $pid 2>/dev/null || { echo "ECHEC : le programme s'est arrêté"; exit 1; }
    timeout 10 import -window Poisson "$capture" 2>/dev/null && break
    [ "$essai" -lt 14 ] || { echo "ECHEC : pas de fenêtre « Poisson »"; exit 1; }
    sleep 2
done

# Une scène vide n'a qu'une couleur, le fond ; le rendu en compte des milliers
couleurs=$(identify -format '%k' "$capture")
echo "couleurs distinctes : $couleurs"
[ "$couleurs" -gt 1000 ] || { echo "ECHEC : scène vide"; exit 1; }

# La tête (à gauche du centre) est turquoise : bleu > rouge, et différente du fond
read -r r g b < <(convert "$capture" -crop 40x40+200+290 +repage -resize '1x1!' \
    -format '%[fx:int(255*r)] %[fx:int(255*g)] %[fx:int(255*b)]\n' info:)
echo "couleur moyenne de la tête : $r $g $b (fond : 102 204 230)"
[ "$b" -gt "$r" ] || { echo "ECHEC : tête non turquoise"; exit 1; }
[ $(( (r-102)**2 + (g-204)**2 + (b-230)**2 )) -gt 400 ] || { echo "ECHEC : tête absente"; exit 1; }

echo "Rendu correct : $capture"
