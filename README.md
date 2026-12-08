# ChangePilot

API REST NodeJS qui prépare, déploie et annule des changements de configuration dans un espace isolé `sandbox/`.

## Prerequis

Node.js 18 ou plus recent, puis `npm install`

## Lancement

    npm install
    npm start

L'API ecoute sur http://127.0.0.1:8080 (variable PORT pour changer le port). Au demarrage, `sandbox/targets/` est recree avec trois cibles : dev-01, test-01 (unavailable) et preprod-01.

## Authentification

Header `X-Admin-Key`, une cle de demonstration par role :

| Cle | Role |
|---|---|
| key-lecteur | lecteur |
| key-operateur | operateur |
| key-admin | administrateur |

## Utilisateurs 
Pour ce projet, on a 3 utilisateurs
ada -> administrateur
omar -> opérateur
léa -> lecteur

## Tests et parcours

    npm test
    npm run parcours

`npm run parcours` demande que le serveur tourne dans un autre terminal. Ces scripts ont ete ecrits pour fonctionner sous macOS et Windows ; ne pas annoncer de test de plateforme non execute.

## Exemple

    curl -i http://127.0.0.1:8080/api/targets -H "X-Admin-Key: key-lecteur"

## Etats d'un changement

draft -> approved -> running -> succeeded | partially_failed | failed -> rolled_back

## Orga du code

    server.js            point d'entree
    app.js               application Express, montee sur /api
    routes/              un routeur par ressource
    middleware/auth.js   authentification et roles
    services/            logique metier, un fichier par domaine
      index.js           point d'entree unique des services
      store.js           etat en memoire (maps, verrous, identifiants)
      paths.js           chemins et constantes de la sandbox
      authMethods.js     cles X-Admin-Key et roles
      auditMethods.js    journal d'audit
      targetMethods.js   cibles et initialisation de la sandbox
      versionMethods.js  versions de configuration
      changeMethods.js   changements et previsualisation
      executionMethods.js deploiement, verrous et retour arriere
    validators.js        validation des corps de requêtes JSON (body)
    errors.js            erreurs HTTP et gestionnaire central
    tests.js             tests automatiques
    parcours.js          parcours de démo

## Routes de l'API

Toutes les routes mis à part /health nécessitent `X-Admin-Key`dans les headers. On doit avoir le rôle lecteur(=key_lecteur) à minima.
| Clé de démonstration | Rôle |
|---|---|
| `key-lecteur` | lecteur |
| `key-operateur` | opérateur |
| `key-admin` | administrateur |

### Santé

| Méthode | Route | Rôle | Succès |
|---|---|---|---|
| GET | `/health` | aucun | 200 |

### Cibles

| Méthode | Route | Rôle | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/api/targets` | lecteur | 200 | 401 |
| GET | `/api/targets/{id}` | lecteur | 200 | 401, 404 |
| POST | `/api/targets` | administrateur | 201 | 400, 401, 403, 409 |

### Versions de configuration

| Méthode | Route | Rôle | Succès | Erreurs |
|---|---|---|---|---|
| POST | `/api/config-versions` | opérateur | 201 | 400, 401, 403 |
| GET | `/api/config-versions/{id}` | lecteur | 200 | 401, 404 |

### Changements

| Méthode | Route | Rôle | Succès | Erreurs |
|---|---|---|---|---|
| POST | `/api/changes` | opérateur | 201 | 400, 401, 403, 404 |
| GET | `/api/changes/{id}` | lecteur | 200 | 401, 404 |
| POST | `/api/changes/{id}/plans` | opérateur | 201 | 401, 403, 404 |
| POST | `/api/changes/{id}/approvals` | administrateur | 201 | 401, 403, 404, 409 |
| POST | `/api/changes/{id}/executions` | administrateur | 201 | 401, 403, 404, 409 |

### Exécutions et retours arrière

| Méthode | Route | Rôle | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/api/executions/{id}` | lecteur | 200 | 401, 404 |
| POST | `/api/executions/{id}/rollbacks` | opérateur | 201 | 401, 403, 404, 409 |
| GET | `/api/rollbacks/{id}` | lecteur | 200 | 401, 404 |

### Audit

| Méthode | Route | Rôle | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/api/audit-events` | administrateur | 200 | 401, 403 |

### Corps des requêtes

Créer une cible (`POST /api/targets`) :

```json
{ "id": "qa-01", "name": "Machine qualification", "environment": "test" }
```

`environment` : `dev`, `test` ou `preprod`. `id` : minuscules, chiffres et tirets, 30 caractères maximum.

Créer une version (`POST /api/config-versions`) :

```json
{ "serviceName": "demo-service", "port": 4000, "logLevel": "DEBUG" }
```

`port` : entier entre 1024 et 65535. `logLevel` : `DEBUG`, `INFO`, `WARN` ou `ERROR`. Aucun autre champ n'est accepté.

Créer un changement (`POST /api/changes`) :

```json
{
  "versionId": "config-v1",
  "targets": ["dev-01", "test-01"],
  "justification": "Passage du port 3000 à 4000"
}
```

Les routes `plans`, `approvals`, `executions` et `rollbacks` n'ont pas de corps.

### Codes de réponse

| Code | Signification dans l'API |
|---|---|
| 200 | Lecture réussie |
| 201 | Ressource créée (en-tête `Location` pour les créations de cible, version, changement et exécution) |
| 400 | Corps invalide : JSON mal formé, champ manquant, port hors plage, identifiant interdit |
| 401 | Header `X-Admin-Key` absent ou invalide |
| 403 | Rôle insuffisant |
| 404 | Ressource, version ou cible inconnue |
| 409 | Transition interdite ou conflit (voir ci-dessous) |
| 500 | Erreur interne, sans détail dans la réponse |

Codes `error` renvoyés avec un `409` :

| `error` | Cas |
|---|---|
| `target_exists` | La cible existe déjà |
| `invalid_transition` | Approbation d'un changement qui n'est plus en `draft` |
| `not_approved` | Exécution d'un changement non approuvé |
| `target_locked` | Un déploiement ou une restauration est déjà en cours sur une cible |
| `execution_running` | Retour arrière demandé pendant l'exécution |
| `already_rolled_back` | L'exécution a déjà été restaurée |
| `nothing_to_restore` | Aucune cible modifiée à restaurer |

Toutes les erreurs ont la même forme :

```json
{ "error": "not_approved", "message": "Execution impossible depuis l'etat draft" }
```

### Cycle d'un changement (/api/changes)

`draft` → `approved` → `running` → `succeeded` | `partially_failed` | `failed` → `rolled_back`

on envoie une requête de changement
un admin approuve la requête
on peut alors exécuter le changement
l'exécution peut être
succès -> toutes les cibles ont été modifiées
échec partiel -> certaines cibles n'ont pas été modifiées
échec -> aucune cible modifiée

si nécessaire on peut annuler le changement avec un retour en arrière (rollback)