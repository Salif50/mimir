# Configuration guide

This guide covers local setup on macOS and Linux. Never share or commit your
OpenAI API key.

## Requirements

- macOS or Linux (Windows through WSL2)
- Recent Google Chrome or Chromium
- Node.js 20.19+ and npm
- Python 3.11+
- An OpenAI API key with access to Realtime and Responses

Check your installed versions:

```bash
node --version
npm --version
python3 --version
```

## Install

```bash
git clone https://github.com/Salif50/mimir.git
cd mimir
make setup
cp .env.example .env
```

`.env` is ignored by Git. Do not upload it, send it in a message, or add it to a
pull request.

## Configure OpenAI access

1. Sign in to the OpenAI Platform.
2. Create or retrieve an API key for your project.
3. Check that the project has billing enabled and access to the required Realtime
   and Responses APIs.
4. Add the key to `.env`:

```dotenv
OPENAI_API_KEY=your_api_key_here
MIMIR_REALTIME_MODEL=gpt-realtime-2.1
MIMIR_SEARCH_MODEL=gpt-6.2-astra
MIMIR_TRANSCRIBE_MODEL=gpt-4o-transcribe
MIMIR_TTS_MODEL=gpt-4o-mini-tts
MIMIR_VOICE=cedar
MIMIR_VOICE_SPEED=1.0
MIMIR_HOST=127.0.0.1
MIMIR_PORT=8765
MIMIR_ALLOWED_ORIGINS=http://127.0.0.1:8765,http://localhost:5173
```

Do not quote the key or put it in frontend code. If it is exposed, revoke it in
the OpenAI Platform and create a replacement. Without a key, the interface
loads, but AI sessions cannot start.

## Start and stop

```bash
make run
```

Open <http://127.0.0.1:8765> in Chrome or Chromium. Stop the server with
`Ctrl+C`. To use another port:

```bash
MIMIR_PORT=8877 make run
```

Then open <http://127.0.0.1:8877>.

## Microphone permissions

1. Click **Start** in Mimir.
2. Allow microphone access when the browser prompts you.
3. If you previously blocked access, change the site's microphone permission in
   Chrome/Chromium settings and reload the page.
4. On macOS, also check **System Settings → Privacy & Security → Microphone**.
   On Linux, check the microphone permissions in your desktop environment.

## Screen sharing

1. Click **Share** and select a browser tab, window, or screen.
2. On macOS, grant Chrome screen recording permission under **System Settings →
   Privacy & Security → Screen & System Audio Recording**, then restart Chrome if
   requested.
3. On Linux, grant the browser access through your desktop environment's screen
   sharing portal (for example, PipeWire).

Mimir does not continuously stream video to the AI service. It captures a frame
when you click **Analyze** or explicitly ask Mimir to inspect the screen.

## Google Meet

1. Open Google Meet in Chrome or Chromium.
2. Pin or enlarge the presentation you want Mimir to inspect.
3. In Mimir, choose **Meeting** mode and share the Meet tab.
4. Click **Analyze** or explicitly ask Mimir to comment on the visible slide.
5. Replies are text-only by default. Use **Private audio** with headphones if
   you want to hear a reply.

Mimir does not join the meeting or listen to other participants' audio. It only
analyzes pixels visible in the shared tab when you request an analysis.

## Troubleshooting

Check the local health endpoint:

```bash
curl http://127.0.0.1:8765/api/health
```

Without a key, the response should include `"real_available":false`. With a key
loaded, it should include `"real_available":true`. After editing `.env`, stop
and restart Mimir.
