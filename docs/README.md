# Install and run Mimir

This guide describes local installation on macOS and Linux. Windows users can
run Mimir through WSL2.

## Requirements

- macOS or Linux
- Recent Google Chrome or Chromium
- Node.js 20.19+ and npm
- Python 3.11+
- An OpenAI API key with access to Realtime and Responses

## Install

From a terminal:

```bash
git clone https://github.com/Salif50/mimir.git
cd mimir
make setup
cp .env.example .env
```

Set `OPENAI_API_KEY` in `.env`. Keep the key out of frontend code and never
commit `.env`. The server can serve the interface without a key, but AI features
will remain unavailable.

## Run

```bash
make run
```

Open <http://127.0.0.1:8765>. The server stays in the foreground; stop it with
`Ctrl+C`. To change the port:

```bash
MIMIR_PORT=8877 make run
```

For development, use two terminals:

```bash
make backend
make frontend
```

The backend is available at `http://127.0.0.1:8765`; Vite is at
`http://127.0.0.1:5173`.

## Permissions and privacy

The browser asks for microphone access when you click **Start**. Screen sharing
uses the browser's tab/window/screen picker. macOS may require screen recording
permission in System Settings. Linux may require permission through the desktop
environment's screen sharing portal.

Mimir captures a frame only when you click **Analyze** or explicitly ask it to
inspect the screen. In Meeting mode, replies are text-only by default. Use
**Private audio** with headphones to hear a reply.

During a real session, audio, questions, searches, and requested screen frames
are processed by OpenAI. Mimir does not persist conversation media locally.
Keep your API key in the local backend `.env` file and do not share it.

## Tests and build

```bash
make test
make build
# or run both tests and build
make check
```

See [VALIDATION.md](VALIDATION.md) for automated and manual verification steps.
