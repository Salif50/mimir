# Contributing to Mimir

Thanks for your interest in contributing. Bug fixes, documentation improvements,
feature ideas, and usability feedback are welcome.

## Before you start

- For a substantial change, open an issue first to discuss the approach.
- Do not include API keys, screen captures, transcripts, `.env` files, build
  output, or personal notes in an issue or pull request.
- Bug reports should include your operating system, Python/Node/browser versions,
  reproduction steps, and relevant error messages. Redact keys and private data
  from logs.

## Local development

```bash
make setup
cp .env.example .env
# Add OPENAI_API_KEY to .env to try AI features.
make check
```

Automated tests use mocked services and do not require an API key. Manual checks
that need Chrome, a microphone, screen capture, or an OpenAI API key are listed
in [docs/VALIDATION.md](docs/VALIDATION.md).

## Pull requests

1. Create a branch from `main`.
2. Keep the change focused and add or update tests where appropriate.
3. Run `make check` and report the result.
4. Describe the behavior change, UI impact, and any remaining manual checks.
5. Link the pull request to its related issue.

By submitting a contribution, you agree that it may be distributed under this
repository's MIT License.
