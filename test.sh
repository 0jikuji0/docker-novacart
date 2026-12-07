#!/bin/sh
set -e

# Nombre de lignes dans la table visits
compter() {
  docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT count(*) FROM visits"'
}

echo "1. Démarrage de la pile"
docker compose up -d --build --wait

echo "2. Route /health"
curl -fsS http://localhost/health
echo

echo "3. Écriture dans la base"
avant=$(compter)
curl -fsS http://localhost/visits
echo
apres=$(compter)
echo "Lignes avant : $avant, après : $apres"
[ "$apres" -eq $((avant + 1)) ]

echo "4. Persistance : suppression puis recréation des conteneurs"
docker compose down
docker compose up -d --wait
conserve=$(compter)
echo "Lignes après recréation : $conserve"
[ "$conserve" -eq "$apres" ]

echo "5. Arrêt de la pile"
docker compose down

echo "TESTS OK"
