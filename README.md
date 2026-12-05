# Mimir

A local, French-speaking voice copilot with interruptible conversations, cited
web search, on-demand screen analysis, and private text replies for meetings.
The user interface and voice interaction are currently in French.

## Features

- Natural, interruptible voice conversations over WebRTC.
- Web search with clickable source citations.
- On-demand analysis of a browser tab, window, or screen.
- Private text replies for Google Meet, with optional headphone audio.
- An animated avatar and audio-reactive scene.
- Local-first server: the app listens on `127.0.0.1` by default.

## Requirements

- macOS or Linux (Windows users can use WSL2).
- Recent Google Chrome or Chromium.
- Node.js 20.19+ and npm.
- Python 3.11+.
- An OpenAI API key with access to the Realtime and Responses APIs.

## Quick start

```bash
git clone https://github.com/Salif50/mimir.git
cd mimir
make setup
cp .env.example .env
```

Add your key to `.env`:

```dotenv
OPENAI_API_KEY=your_api_key_here
```

Never commit or share `.env`. It is excluded by `.gitignore`; the key stays on
the local backend and is not included in the frontend bundle.

Start Mimir:

```bash
make run
```

Open <http://127.0.0.1:8765> in Chrome or Chromium. The server runs in the
foreground; press `Ctrl+C` to stop it. To use a different port:

```bash
MIMIR_PORT=8877 make run
```

Without an API key, the interface loads but AI features are unavailable.

## Using Mimir

| Control | Action | Shortcut |
|---|---|---|
| Start / Hang up | Start or close the voice session and release media tracks | |
| Mute microphone | Stop sending audio without ending the session | `M` |
| Share | Select a browser tab, window, or screen | |
| Analyze | Send the currently visible frame for analysis | `A` |
| Interrupt | Stop the current response; speaking also interrupts it | `Space` |
| History | Open conversation history, citations, and text input | `H` |
| Preview voice | Preview the selected voice before starting | |
| Meeting mode | Keep replies private as text; optional headphone audio | |
| Full screen | Toggle full-screen mode | `F` |

Choose Cedar or Marin before starting. Mimir uses the selected Realtime voice at
normal speed (`MIMIR_VOICE_SPEED=1.0`) without voice filters or pitch effects.
Ask Mimir to search for recent information or analyze the shared screen, or use
the controls directly. Screen capture happens only after an explicit request or
when you select **Analyze**.

## Development

```bash
make backend     # API with reload at http://127.0.0.1:8765
make frontend    # Vite at http://127.0.0.1:5173 (use a second terminal)
make check       # backend and frontend tests, then production build
make clean       # remove generated files and local dependencies
```

On macOS, optional convenience scripts are available in `scripts/` to install
shell shortcuts and start Mimir in Chrome. The portable `make` commands above
are the recommended setup for macOS and Linux.

## Project structure

| Path | Purpose |
|---|---|
| `backend/app/main.py` | FastAPI application, local API routes, CORS policy, rate limit, and static frontend hosting |
| `backend/app/config.py` | Environment and `.env` configuration, including the local host and model settings |
| `backend/app/models.py` | Request and response schemas shared by the backend API |
| `backend/app/openai_client.py` | OpenAI API adapter for Realtime sessions, search, and voice previews |
| `backend/tests/` | Backend API tests using mocked services |
| `frontend/src/app/` | Main React application, status headline, and animated Mimir avatar |
| `frontend/src/features/` | Browser features such as screen capture and conversation history |
| `frontend/src/integrations/` | Backend API client, WebRTC voice session, and audio-level meter |
| `frontend/src/styles.css` | Scene design, responsive layout, and state-driven animations |
| `frontend/src/**/*.test.ts(x)` | Frontend and Realtime integration tests |
| `scripts/` | Portable server launcher and optional macOS convenience commands |
| `Makefile` | Setup, development, run, test, build, and cleanup commands |
| `.env.example` | Safe template for local configuration; copy it to `.env` |
| `docs/` | Installation notes and manual/automated validation guide |

## Configuration and troubleshooting

See [config.md](config.md) for environment variables, permissions, Meet setup,
and troubleshooting. [docs/README.md](docs/README.md) has the installation and
privacy guide; [docs/VALIDATION.md](docs/VALIDATION.md) describes automated and
manual checks.

Health check:

```bash
curl http://127.0.0.1:8765/api/health
```

## Contributing and license

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before
opening an issue or pull request. Security reports are described in
[SECURITY.md](SECURITY.md). Mimir is licensed under the MIT License; see
[LICENSE](LICENSE).
