# Mimir

Copilote vocal français local : conversation vocale interruptible
avec une voix naturelle, recherche Web avec sources cliquables, analyse
d'une fenêtre ou d'une slide Google Meet, et retour privé en texte en réunion.

## Lancer Mimir (macOS ou Linux)

### Prérequis

- macOS ou Linux (Windows via WSL2)
- **Google Chrome** ou Chromium récent
- **Node.js 20.19+** et npm : `node --version`
- **Python 3.11+** : `python3 --version`
- une **clé API OpenAI** avec accès Realtime et Responses

### Installation

```bash
git clone https://github.com/Salif50/mimir.git
cd mimir
make setup
```

`make setup` crée l'environnement Python, installe les dépendances verrouillées
du frontend avec `npm ci`, puis construit l'interface.

### Configurer la clé API

```bash
cp .env.example .env
# Modifiez .env avec votre éditeur de texte et ajoutez votre clé API.
```

Renseignez `OPENAI_API_KEY` sans guillemets. `.env` est ignoré par Git et ne
doit jamais être publié. La clé est utilisée exclusivement par le serveur local.
Sans clé, l'interface s'affiche mais les fonctions IA restent indisponibles.

### Démarrer et arrêter

```bash
make run
```

Ouvrez ensuite <http://127.0.0.1:8765> dans Chrome ou Chromium. Le serveur
reste en premier plan ; `Ctrl+C` l'arrête. Le service écoute uniquement sur
votre machine.

Pour choisir un autre port :

```bash
MIMIR_PORT=8877 make run
```

### Développement

```bash
make backend     # API sur http://127.0.0.1:8765
make frontend    # Vite sur http://127.0.0.1:5173 (second terminal)
make check       # tests backend + frontend, puis build
make clean       # supprimer les fichiers générés et dépendances locales
```

Sur macOS, les scripts facultatifs `scripts/setup_macos.sh` et
`scripts/start_mimir.command` installent et lancent Mimir en ouvrant Chrome.
Les commandes `mimir-start` et `mimir-stop` peuvent aussi être installées avec
`scripts/install_commands.sh`.

## Utilisation

| Commande | Effet | Raccourci |
|---|---|---|
| Démarrer / Raccrocher | Ouvre ou ferme la session vocale (micro, partage et canal libérés) | |
| Couper le micro | Coupe l'envoi audio sans fermer la session | `M` |
| Partager | Choisir l'onglet, la fenêtre ou l'écran (Chrome) | |
| Analyser | Envoie l'image visible à cet instant | `A` |
| Zoom (badge Partage actif) | Analyse le centre de la fenêtre en plus grand | |
| Interrompre | Coupe la réponse ; parler l'interrompt aussi | `Espace` |
| Historique | Journal, sources citées et saisie texte | `H` |
| Écouter | Aperçu de la voix choisie, avant de démarrer | |
| Réunion | Réponses privées en texte ; « Audio privé » au casque | |
| Plein écran | | `F` |

Pendant qu'il parle, la réponse de Mimir s'écrit en grand caractère par caractère ;
l'historique complet reste disponible via **Historique**. On peut aussi demander à
voix haute « regarde mon écran » ou « cherche une source récente sur… ».

### Voix naturelle

Choisis Cedar ou Marin dans le menu avant **Démarrer**. Mimir transmet la voix
Realtime directement, à vitesse normale (`MIMIR_VOICE_SPEED=1.0`) : aucun filtre,
accélération ni effet de timbre n'est ajouté. La variable `MIMIR_VOICE_SPEED`
peut être laissée à `1.0` dans `.env`.

Le bouton **▶ Écouter** joue un bref aperçu de la voix sélectionnée avant la
session. L'aperçu utilise le même modèle vocal ; sa phrase peut différer des
réponses de la conversation.

## Dépannage

```bash
curl http://127.0.0.1:8765/api/health   # "real_available": true attendu
tail -60 .mimir/server.log
```

- **Démarrage indisponible** : vérifier `OPENAI_API_KEY` dans `.env`, arrêter le serveur (`Ctrl+C`) puis relancer `make run`.
- **Micro refusé** : Chrome → réglages du site → Micro ; macOS → Réglages Système → Confidentialité et sécurité → Microphone → Chrome. La saisie texte reste disponible.
- **Partage impossible ou capture noire** : vérifier les permissions de partage d'écran de votre système et du navigateur, puis réessayer.

Guide détaillé : [docs/README.md](docs/README.md) · Recette : [docs/VALIDATION.md](docs/VALIDATION.md) ·
Configuration : [config.md](config.md) · Contribution : [CONTRIBUTING.md](CONTRIBUTING.md)

## Communauté et licence

Les contributions sont les bienvenues. Consultez [CONTRIBUTING.md](CONTRIBUTING.md)
avant d'ouvrir une issue ou une pull request. Mimir est distribué sous licence MIT ;
voir [LICENSE](LICENSE).
