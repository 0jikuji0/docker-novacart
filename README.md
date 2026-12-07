# NovaCart

Conteneurisation de la plateforme NovaCart avec Docker et Docker Compose.

## Architecture

```
            Internet
               |
            port 80
               |
          +---------+
          |  proxy  |  Nginx
          +---------+
               |            réseau "public"
          +---------+
          |   app   |  Node.js (Express)
          +---------+
            |     |         réseau "private"
     +--------+ +---------+
     |   db   | |  cache  |
     +--------+ +---------+
    PostgreSQL 15   Redis
    volume db-data
```

Seul le proxy est accessible de l'extérieur. La base et le cache ne sont que sur le réseau privé.

Routes de l'application :

- `/` : page d'accueil
- `/health` : vérifie que la base et le cache répondent
- `/visits` : ajoute une ligne dans la base, incrémente un compteur dans Redis et renvoie les deux valeurs

## Prérequis

- Docker Engine 24 ou plus
- Docker Compose 2 ou plus
- Git
- curl (pour `test.sh`)

## Installation et utilisation

```sh
git clone <url-du-depot>
cd docker-novacart

cp .env.example .env
# modifier le mot de passe dans .env

# Développement
docker compose up -d --build
docker compose ps

# Production
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# Tests
./test.sh

# Arrêt
docker compose down       # conserve les données
docker compose down -v    # supprime aussi les données
```

L'application est disponible sur http://localhost.

## Choix techniques

**Images.** L'application est en Node.js avec Express. Son Dockerfile est en deux étapes : la première installe les dépendances, la seconde ne garde que `node_modules` et le code. `package.json` est copié avant le code pour que l'installation des dépendances reste en cache quand on modifie seulement le code. Le conteneur tourne avec l'utilisateur `node` et toutes les images ont une version précise.

**Réseaux.** `public` relie le proxy et l'app, `private` relie l'app, la base et le cache. En production le réseau privé est en `internal: true`, il n'a donc aucun accès vers l'extérieur.

**Dev / prod.** `docker-compose.override.yml` est chargé automatiquement par `docker compose up` : le code est monté en volume, l'app se relance à chaque modification (`node --watch`) et les ports 3000, 5432 et 6379 sont exposés. `docker-compose.prod.yml` n'expose rien de plus que le proxy, ajoute `restart: unless-stopped` et limite chaque service à 256 Mo de mémoire et 0,5 CPU.

**Secrets.** Le mot de passe de la base est uniquement dans `.env`, qui est ignoré par Git. En dev il est passé en variable d'environnement. En production il passe par un secret Docker Compose : il est monté dans `/run/secrets/db_password` et lu par PostgreSQL (`POSTGRES_PASSWORD_FILE`) et par l'app (`DB_PASSWORD_FILE`). Il n'apparaît donc ni dans les images ni dans `docker inspect`.

**Persistance.** Les données de PostgreSQL sont dans le volume nommé `db-data`, qui survit à `docker compose down`.

**Supervision.** Chaque service a un healthcheck (`/health` pour l'app et le proxy, `pg_isready` pour la base, `redis-cli ping` pour le cache) et les services démarrent dans l'ordre avec `depends_on: condition: service_healthy`. Pour les logs nous avons choisi la consultation centralisée avec `docker compose logs -f` : pour quatre services c'est suffisant, Prometheus et Grafana auraient ajouté deux services de plus à maintenir.

## Tests

`test.sh` démarre la pile, appelle `/health`, vérifie qu'un appel à `/visits` ajoute bien une ligne dans la base, détruit puis recrée les conteneurs et vérifie que la ligne est toujours là. Le résultat d'une exécution est dans [docs/resultat-test.txt](docs/resultat-test.txt).

## Difficultés rencontrées

- **Démarrage lent du proxy.** Le proxy attend que l'app soit « healthy », et par défaut un healthcheck ne s'exécute que toutes les 30 secondes. Nous avons mis l'intervalle à 5 secondes.
- **Mot de passe en production.** PostgreSQL refuse de démarrer si `POSTGRES_PASSWORD` et `POSTGRES_PASSWORD_FILE` sont définis en même temps. La variable est donc déclarée dans le fichier de dev et non dans le fichier commun.
- **Réseau interne et ports.** Un port ne peut pas être publié sur un réseau `internal`. Le réseau privé n'est donc interne qu'en production, où aucun port de la base ou du cache n'est exposé.

## Sources

- Documentation Docker : https://docs.docker.com
- Documentation Docker Compose : https://docs.docker.com/compose/
- Bonnes pratiques Dockerfile : https://docs.docker.com/develop/develop-images/dockerfile_best-practices/
- Documentation Nginx : https://nginx.org/en/docs/
- Images officielles sur Docker Hub : node, nginx, postgres, redis
