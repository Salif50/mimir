# Validation de Mimir

## Automatisé (`make check`)

- **Backend (pytest, 12 tests)** : santé avec/sans clé, contrats session/recherche,
  `session_update` de transcription, validation (requête vide, voix inconnue),
  origine refusée, limite locale 429, mapping 401/429/500/timeout, extraction et
  déduplication des citations, jeton absent.
- **Frontend (vitest, 26 tests)** : session Realtime simulée (faux pair WebRTC et
  faux canal) — offre SDP, micro refusé puis réautorisé, coupure micro + vidage du
  tampon, interruption (`response.cancel` + `output_audio_buffer.clear`), erreurs
  bénignes ignorées, transcriptions diffusées, latence, `search_web` dédupliqué
  avec une seule réponse, `capture_screen` (image avant sortie d'outil), capture
  sans partage, Réunion texte → audio via `session.update`, fermeture et résultats
  tardifs ignorés, connexion perdue. Interface : absence de libellé démo/fournisseur,
  clé manquante, micro, texte pendant la connexion (une seule session), messages
  diffusés, sources cliquables, partage annulé/arrêté, deux analyses successives,
  mode Réunion, reconnexion, latence médiane/max, titre effacé au tour suivant.
- **Build** : `tsc -b` puis `vite build`.

## Vérifié en réel (Chrome headless + clé, 23/11/2026)

- Modèles `gpt-realtime-2.1`, `gpt-6.2-astra`, `gpt-4o-transcribe` et voix
  cedar/marin acceptés par l'API.
- Session WebRTC établie en ~4,2 s (micro factice), question texte → `search_web`
  → source nodejs.org cliquable → réponse vocale, titre écrit en direct, puis
  Raccrocher : retour à l'état de veille, aucune erreur console.
- Mode Réunion : partage, Analyser deux fois → deux réponses texte distinctes,
  aucun élément audio joué. (En headless, Chrome capture un écran factice, pas
  l'onglet choisi : la lecture réelle d'une slide reste à valider sur le Mac.)

## Recette manuelle macOS + Chrome

1. Sans clé : « Clé manquante » et Démarrer désactivé. Avec clé : plein écran
   puis Échap (le bouton reflète l'état réel).
2. Avec une clé, tester cinq demandes vocales françaises. Pour chacune, mesurer
   fin de parole → début audio, puis noter médiane et maximum.
3. Parler pendant une réponse : elle doit s'interrompre et ne pas se dupliquer.
   Couper/réactiver le micro sans fermer la session, puis terminer et confirmer
   que Chrome n'affiche plus d'utilisation micro.
4. Refuser le micro : une erreur actionnable apparaît et le texte reste utilisable.
5. Demander une source récente : les liens doivent venir des annotations OpenAI,
   être ouvrables, puis tester hors réseau et une limite 429.
6. Annuler le sélecteur d'écran ; partager ensuite une fenêtre, analyser deux
   frames différentes, arrêter via Chrome et confirmer que l'analyse est bloquée.
7. Dans Meet avec un second compte partageant deux slides : épingler la slide,
   partager l'onglet Meet, analyser chaque slide. En mode Réunion, aucun audio ne
   doit sortir par défaut ; tester ensuite Audio privé au casque et Interrompre.

Ces points exigent respectivement un Mac, les permissions Chrome, du matériel
micro/sortie, une clé OpenAI avec quotas et, pour Meet, un second participant.
