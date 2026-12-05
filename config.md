# Configuration à faire de votre côté

Ce fichier regroupe les réglages nécessaires pour utiliser Mimir en local sur
macOS ou Linux. Ne partagez jamais votre clé OpenAI et ne la commitez pas.

## 1. Installer les prérequis

Vérifiez que votre ordinateur possède :

- Google Chrome ou Chromium récent ;
- Node.js 20.19 ou plus récent ;
- npm ;
- Python 3.11 ou plus récent.

Vérification :

```bash
node --version
npm --version
python3 --version
```

## 2. Installer Mimir

Clonez le dépôt, placez-vous à sa racine puis exécutez :

```bash
git clone https://github.com/Salif50/mimir.git
cd mimir
make setup
```

## 3. Créer la configuration locale

Créez votre fichier `.env` à partir de l'exemple :

```bash
cp .env.example .env
```

Le fichier `.env` est ignoré par Git. Il ne doit jamais être envoyé, publié ou
copié dans un message.

La clé est obligatoire : sans elle, Mimir affiche « Clé manquante » et ne
démarre pas de session (le mode démo a été retiré).

### Utilisation réelle avec OpenAI

1. Connectez-vous à votre compte OpenAI Platform.
2. Créez ou récupérez une clé API pour votre projet OpenAI.
3. Vérifiez que la facturation et les limites d'utilisation du projet permettent
   l'accès aux API Realtime et Responses.
4. Ouvrez `.env` localement et renseignez la clé après le signe `=` :

```dotenv
OPENAI_API_KEY=votre_cle_ici
MIMIR_REALTIME_MODEL=gpt-realtime-2.1
MIMIR_SEARCH_MODEL=gpt-6.2-astra
MIMIR_TRANSCRIBE_MODEL=gpt-4o-transcribe
MIMIR_VOICE=cedar
MIMIR_HOST=127.0.0.1
MIMIR_PORT=8765
MIMIR_ALLOWED_ORIGINS=http://127.0.0.1:8765,http://localhost:5173
```

Ne mettez pas de guillemets autour de la clé. Ne placez jamais cette clé dans le
code frontend. Si une clé a été exposée, révoquez-la immédiatement depuis OpenAI
Platform et créez-en une nouvelle.

## 4. Lancer Mimir

```bash
make run
```

Le serveur démarre uniquement sur votre machine à l'adresse :

<http://127.0.0.1:8765>

Ouvrez cette adresse dans Chrome ou Chromium. Pour arrêter le serveur, faites
`Ctrl+C` dans le terminal.

Si le port 8765 est déjà utilisé, choisissez-en un autre :

```bash
MIMIR_PORT=8877 make run
```

Dans ce cas, ouvrez <http://127.0.0.1:8877>.

## 5. Autoriser le micro

1. Dans Mimir, cliquez sur **Démarrer**.
2. Lorsque Chrome demande l'accès au micro, cliquez sur **Autoriser**.
3. Si vous avez refusé par erreur, ouvrez les réglages du site dans Chrome,
   autorisez le micro puis rechargez la page.
4. Si macOS bloque encore le micro, ouvrez **Réglages Système → Confidentialité
   et sécurité → Microphone**, puis autorisez Chrome. Sur Linux, vérifiez les
   permissions microphone de votre environnement de bureau.

## 6. Autoriser le partage d'écran

1. Dans Mimir, cliquez sur **Partager** et choisissez l'onglet, la fenêtre ou
   l'écran à analyser.
2. Sur macOS, si demandé, ouvrez **Réglages Système → Confidentialité et
   sécurité → Enregistrement de l'écran et de l'audio du système**, autorisez
   Chrome, puis relancez-le si nécessaire.
3. Sur Linux, accordez l'autorisation demandée par le navigateur et votre
   environnement de bureau (PipeWire/portail de partage d'écran).

Mimir n'envoie pas continuellement la vidéo. Une image est extraite uniquement
au clic sur **Analyser** ou après une demande vocale explicite de regarder l'écran.

## 7. Utiliser Mimir dans Google Meet

1. Ouvrez Google Meet dans Chrome.
2. Demandez à un second compte ou à un collègue de partager une présentation.
3. Épinglez ou agrandissez la présentation reçue afin qu'elle soit lisible.
4. Dans Mimir, sélectionnez le mode **Réunion**.
5. Cliquez sur **Partager** et choisissez l'onglet Google Meet.
6. Cliquez sur **Analyser**, ou demandez vocalement à Mimir de commenter la slide.
7. Vérifiez que la réponse reste textuelle et privée par défaut.
8. Pour tester le son, branchez un casque puis cliquez sur **Audio privé**.

La voix peut être changée avant de cliquer sur Démarrer (menu en haut à droite) ;

Mimir n'est pas un participant Meet et n'écoute pas l'audio des autres personnes.
Il analyse uniquement les pixels actuellement visibles dans l'onglet partagé.

## 8. Vérifications réelles à effectuer

Avec une clé OpenAI et Chrome, vérifiez les points suivants :

- poser cinq questions vocales en français ;
- noter, pour chaque question, le délai entre la fin de votre phrase et le début
  de la réponse, puis calculer la médiane et le maximum ;
- parler pendant une réponse et vérifier que Mimir s'interrompt ;
- couper puis réactiver le micro sans terminer la session ;
- demander une information récente et ouvrir les liens cités ;
- partager deux slides différentes et vérifier que chaque analyse correspond à
  la slide actuellement visible ;
- arrêter le partage depuis Chrome et vérifier que le badge disparaît ;
- terminer la session et vérifier que Chrome n'indique plus l'utilisation du
  micro ou du partage ;
- dans Meet, vérifier l'absence d'audio par défaut, puis tester volontairement
  **Audio privé** avec un casque ;
- comparer Cedar et Marin avec ▶ Écouter (avant Démarrer), et fixer la préférée dans `MIMIR_VOICE`.

## 9. En cas de problème

Consultez les journaux locaux :

```bash
tail -60 .mimir/server.log
```

Vérifiez le serveur :

```bash
curl http://127.0.0.1:8765/api/health
```

Résultat attendu sans clé :

```json
{"status":"ok","real_available":false,"voice":"cedar"}
```

Avec une clé chargée correctement, `real_available` doit être `true`. Après toute modification de `.env`, arrêtez puis relancez Mimir.

