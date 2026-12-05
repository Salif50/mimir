# Contribuer à Mimir

Merci de vouloir contribuer. Les corrections, améliorations de documentation,
rapports de bogue et idées sont les bienvenus.

## Avant de commencer

- Pour un changement important, ouvrez d'abord une issue afin de discuter de
  l'approche.
- Vérifiez qu'aucune clé, capture, transcription, fichier `.env`, sortie de build
  ou note personnelle ne figure dans votre proposition.
- Pour un bogue, indiquez le système, les versions de Python/Node/navigateur, les
  étapes pour reproduire et les messages d'erreur utiles. Masquez les clés et
  données privées dans les journaux.

## Développement local

```bash
make setup
cp .env.example .env
# Ajoutez OPENAI_API_KEY dans .env pour essayer les fonctionnalités IA.
make check
```

Les tests utilisent des services simulés et ne nécessitent pas de clé API. Les
tests manuels qui nécessitent Chrome, un micro, une capture d'écran ou une clé
OpenAI sont décrits dans [docs/VALIDATION.md](docs/VALIDATION.md).

## Pull request

1. Créez une branche à partir de `main`.
2. Limitez la proposition à un objectif cohérent et ajoutez ou adaptez les tests.
3. Exécutez `make check` et décrivez son résultat.
4. Expliquez le comportement observé, les changements d'interface et les points
   qui restent à vérifier manuellement.
5. Soumettez une pull request liée à l'issue correspondante.

En contribuant, vous acceptez que votre contribution soit publiée sous la
licence MIT de ce dépôt.
