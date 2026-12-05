# Installer et utiliser Mimir sur macOS et Linux

## Prérequis

- macOS ou Linux, Chrome ou Chromium récent ;
- Node.js 20.19 ou plus récent et npm ;
- Python 3.11 ou plus récent ;
- une clé OpenAI ayant accès à Realtime et Responses (obligatoire).

## Installation vérifiable

Depuis la racine du dépôt :

```bash
make setup
cp .env.example .env
```

Renseigner `OPENAI_API_KEY` dans `.env` (jamais dans le frontend). Sans clé, le
serveur démarre mais l'interface affiche « Clé manquante » et le bouton Démarrer
reste désactivé : il n'y a plus de mode démo. Les modèles (`MIMIR_REALTIME_MODEL`,
`MIMIR_SEARCH_MODEL`, `MIMIR_TRANSCRIBE_MODEL`) et la voix (`MIMIR_VOICE` : cedar ou marin) se règlent dans ce même fichier ; les valeurs par défaut
ont été vérifiées contre l'API le 23 novembre 2026.

## Lancer et arrêter

```bash
make run
```

Le serveur sert le build sur `127.0.0.1:8765`. Ouvrez cette adresse dans le
navigateur. Il reste au premier plan ; arrêtez-le avec `Ctrl+C`. Pour changer de
port :

```bash
MIMIR_PORT=8877 make run
```

En développement, utiliser deux terminaux :

```bash
make backend
make frontend
```

## Permissions et confidentialité

Au premier clic sur **Démarrer**, le navigateur demande le micro. Au clic sur
**Partager**, macOS peut demander l'autorisation d'enregistrement d'écran dans
Réglages Système ; Linux peut demander une autorisation via le portail système.
Le navigateur présente ensuite son sélecteur d'onglet, de fenêtre ou d'écran. Mimir ne capture qu'au clic
sur **Analyser** ou après une demande vocale explicite `capture_screen`.

Pour Google Meet, épingler/agrandir la présentation reçue, partager l'onglet Meet
depuis Mimir et choisir **Réunion**. Les réponses restent textuelles par défaut.
**Audio privé** réactive volontairement la sortie ; utiliser un casque pour ne pas
la diffuser dans la réunion.

En mode réel, les extraits audio de session, questions, recherches et captures
explicitement demandées sont traités par OpenAI. Rien n'est écrit localement et
les journaux ne contiennent ni média, ni jeton, ni texte de réunion.

## Tests et build

```bash
make test
make build
# ou tout vérifier
make check
```

La recette matérielle détaillée est dans [VALIDATION.md](VALIDATION.md).

