# Mimir validation

## Automated checks (`make check`)

The command runs backend tests, frontend tests, and the production build.

- **Backend (pytest, 13 tests):** health with and without a key, session and
  search contracts, transcript updates, input validation, origin checks, local
  rate limiting, upstream error mapping, citation extraction/deduplication, and
  missing-token handling.
- **Frontend (Vitest, 28 tests):** mocked WebRTC session setup, microphone
  permission failures, mute and interruption behavior, streaming transcripts,
  search and cited links, on-demand screen capture, Meeting mode audio controls,
  stale responses, connection loss, UI state, and avatar presence on launch.
- **Production build:** TypeScript project build followed by Vite bundling.

Run the complete check with:

```bash
make check
```

Tests use mocks and do not require an API key, microphone, or screen capture.

## Live API verification

The following was previously checked using headless Chrome and an OpenAI API
key (November 23, 2026):

- The configured Realtime, Responses, and transcription models and Cedar/Marin
  voices were accepted by the API.
- A WebRTC session connected with a fake microphone; a text question triggered
  `search_web`, displayed a clickable `nodejs.org` citation, and received a
  spoken response.
- Meeting mode returned two separate text replies without playing audio.

Headless Chrome uses a synthetic screen, so selecting and analyzing an actual
shared slide still requires a manual browser check.

## Manual checks: macOS, Chrome, microphone, and API key

1. With no key, confirm that the interface reports the missing key and disables
   voice-session startup. With a key, check full-screen mode and exit with Esc.
2. Ask five questions in French. For each one, measure the time from the end of
   speech to the beginning of the reply; record the median and maximum.
3. Speak while Mimir is replying. Confirm that it interrupts and does not
   duplicate the response. Mute/unmute, then end the session and check that the
   browser releases the microphone.
4. Deny microphone access. Confirm that an actionable error appears and text
   input remains usable.
5. Ask for a recent source. Open the citations, then check behavior offline and
   when the API returns a rate limit.
6. Cancel the screen picker, then share a window and analyze two different
   frames. Stop sharing in the browser and confirm that analysis is disabled.
7. In Meet, share two slides from another account. Analyze each slide. Confirm
   that Meeting mode produces no audio by default; then try **Private audio**
   with headphones and test **Interrupt**.

These manual checks require the relevant browser/system permissions, microphone
and audio hardware, an OpenAI API key with quota, and a second Meet participant
for the meeting scenario.
