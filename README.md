# Repo Reel Studio

Turn any public GitHub repository link into a vertical **1080×1920, 30fps MP4** promo reel in the illustrated-karaoke style — running 100% in your browser with no backend server, no database, and no login.

## How to run

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000` in a modern Chromium-based browser (Chrome or Edge) or Safari with WebCodecs support.

To create a production build:

```bash
pnpm build
pnpm start
```

## Where to paste your Gemini API key

1. Click **Settings** in the top-right header of Repo Reel Studio.
2. Paste your Gemini API key into **Gemini API Key (localStorage only)**.
3. Optionally choose your preferred Gemini TTS voice (`Kore`, `Puck`, `Fenrir`, or `Charon`), adjust the TTS speed slider (`1.25x` default), or add an optional GitHub Personal Access Token for higher API rate limits.

Your keys stay strictly in browser `localStorage` and are only sent directly to `generativelanguage.googleapis.com` and `api.github.com`. If no Gemini API key is set, the app still runs end-to-end using its built-in script template and browser `speechSynthesis` preview voice.

## Making your first video (`quran-studio` example)

1. Paste `https://github.com/DashingMZA/quran-studio` (or click **Try DashingMZA/quran-studio**) and click **Fetch Repo**.
2. Verify the loaded facts card (stars, license, language, platforms, and top features extracted directly from the README).
3. Click **Generate Script** to produce the hook, name reveal, feature beats, optional privacy beat, and comment-DM end card. Edit any line, comment word (`QURAN`), or creator handle as needed.
4. Use the **Vertical Preview** player on the right to play through the scenes or jump to any scene.
5. Click **Render MP4** to synthesize per-scene Gemini TTS audio (if configured) and encode the `1080×1920` H.264 + AAC MP4 in-browser via Mediabunny, then click **Download MP4** to save `quran-studio-Reel-1080x1920.mp4`.
