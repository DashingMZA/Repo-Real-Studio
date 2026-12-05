---
name: illustrated-karaoke-reel
description: Make a 36-60s vertical (1080x1920) promo reel for a GitHub repo in the TwinDesk style - upbeat TTS voiceover, blur-in karaoke captions with colour highlights and emojis, flat/3D-style illustrated scenes with a big white cursor, and a comment-gated DM end card. Works with any agent (Claude, Muse, Gemini, GPT, local) that can run Python/Node + ffmpeg and a TTS engine.
---

# illustrated-karaoke-reel (v2 - verified against the real video)

Reference file: `TwinDesk-Reel-1080x1920.mp4` (hayder.developer, same video as both
Facebook links). Measured: 1080x1920, 30fps, AV1 video + AAC audio, **36.78 s**.
Everything below marked (REF) was read from that file frame by frame.
Anything marked (UNVERIFIED) could not be checked without listening
(voice character, "no music/SFX"). Treat those as defaults, not facts.

## 0. Agent compatibility (read first)

This skill is tool-neutral. It needs only four capabilities. Use whatever your agent has:

| Need | Any of |
|---|---|
| Script + timing | the agent itself (LLM) |
| Voice (TTS) | Muse TTS, Gemini TTS, ElevenLabs, OpenAI TTS, Azure, Edge-TTS, Piper. One file per scene |
| Illustration frames | Pillow, HTML+Playwright screenshots, Cairo/Skia, Remotion, Manim, Canvas. Anything that outputs PNG per frame |
| Assembly | `ffmpeg` (required) |

Rules for any agent:
- Do not rely on one vendor's tool names. Describe the step, then use the tool you have.
- Work from a single `beats.json` (section 8). Every renderer reads it. This is how
  different agents can resume each other's work.
- If a capability is missing (e.g. no TTS), say so and stop. Do not fake audio.

## 1. Concept

One feature = one illustrated scene. A large white cursor does the storytelling.
The voiceover says it, the karaoke caption shows it, the illustration proves it, all in the
same beat. No presenter, no face, no filmed hardware, no terminal, no live demo.

## 2. Master timeline (REF, 36.8 s)

| Time (s) | Scene | What is on screen |
|---|---|---|
| 0.0-1.8 | GitHub proof | Browser-window mockup: URL bar `github.com/<owner>/<repo>`, repo icon, repo name as blue link, description, yellow **FREE** sticker, store/download badges (Android, Android TV, AltStore, Windows, macOS, Homebrew, Linux), screenshot strip at bottom |
| 1.8-3.5 | Hero | Illustration of the product in use: laptop, monitor+Windows, phone, glowing outlines (pink/teal) on a desk |
| 3.5-5.5 | Name reveal | Big glowing black rounded-square icon (two overlapping windows + cursor), huge white app name, three white platform icons (Windows, Apple, Linux) under it. Purple/indigo glow behind |
| 5.5-6.8 | Desk setup | Windows monitor with a document window, keyboard + mouse on a purple desk. Pill label "Windows" |
| 6.8-13.6 | Mouse crosses | Cursor leaves the Windows screen edge and lands on the Mac screen (pill "Mac"). Notes window shows "same keyboard check". Keyboard key lights up |
| 13.6-17.1 | Copy / paste / drag | Blue text card "meet at 6, room 204" on Windows copies into Mac Chat box (green outline). Then a PDF card is dragged along a dotted path to a Linux server rack (pill "Linux"), badge "saved check" |
| 17.1-21.0 | "It gets crazier" | Background flashes dark red/maroon (the ONLY maroon moment). Windows pill: Video Editor window is opened from the Mac and floats as its own window |
| 21.0-25.4 | Android joins | Android phone slides in under the Mac, incoming call "Mom", Mac shows "Mom from your phone" with green Answer button, cursor clicks it |
| 25.4-28.5 | Camera | Phone with camera ring, dotted link to a video-meeting grid (two people tiles, one tile "no camera") |
| 28.5-30.3 | No account | "Create account" form (email, password, Sign up) shown, then slashed by a red line and flips away |
| 30.3-31.5 | No cloud | Soft white-orange cloud, red line strikes it |
| 31.5-33.5 | Locked loop | Windows + Mac + Android linked by a dotted white loop around one big gold padlock with a key |
| 33.5-36.8 | End card | Dark grid background. Top card (teal/green glow): avatar, small "you", the comment word big ("twin"), red heart. Below: empty dashed box "your DM", paper-plane flies in, then DM bubble: creator handle, "sent you a message", gradient purple/blue bubble "Here's your link" containing the app icon card + app name + tagline |

Scene cuts measured at: 1.8, 3.5, 5.5, 6.8, 13.6, 14.8, 15.4, 15.9, 17.1, 19.3, 21.0, 25.4, 33.5.

Background (REF): near-black navy `~#080B16` for most of the video. Purple/indigo glow
on name reveal and privacy beat, dark red `~#54131F` flash only during "crazier",
teal/green glow on the DM card. So: the tint does NOT change every scene. It is
mostly navy with three accent moments.

## 3. Voiceover (REF, reconstructed from caption timings)

Words in [brackets] were not fully legible in captions and are best guesses.

> There is a **free** tool on **GitHub** that turns all your computers into one single
> **desk**, and it's called **TwinDesk**. You just push your **mouse** off the edge of one
> screen and it lands on the next computer, while your **keyboard** follows right along.
> So you can **copy** something on a Windows PC and **paste** it on your Mac, or even
> **drag** a file straight across to a Linux machine. And it gets **crazier**, because
> you can [open] an app that lives on one computer in its own **window** on another one.
> Even your **Android** phone joins in, so you can answer its **calls** from your computer
> and use its [camera] in your video meetings. And all of that works without any account
> or **cloud**, because your devices [only] talk to each other, fully **encrypted**.
> Comment **twin** and I will send you the link.

~165 words in 36.8 s = ~4.5 words/s. Short sentences, one idea each.
Voice (UNVERIFIED): young adult, American, fast, upbeat, studio-smooth synthetic.
Whatever TTS you use, pick the closest male-sounding fast voice and set speed so the
final track lands at about 4.3-4.7 words/s.

## 4. Karaoke captions (REF)

Position: centred horizontally, in the **top band, y = 5% to 17%** of the frame
(roughly y 90-330 px of 1920). Lines may wrap to 2 lines (e.g. "while your keyboard /
follows"). Never overlap the scene art.

Behaviour (this is the signature, copy exactly):
1. **Accumulate, not 1-3 words.** Words are added one by one as spoken. A line builds up
   to about 4-5 words ("tool on GitHub that"), then the whole line clears and a new one starts.
2. Each new word **fades in from blur** (about 0.15-0.2 s), newest word slightly dimmer/blurred
   until settled. Older words in the line stay solid white.
3. Style: bold rounded sans-serif (Inter / SF Pro / Poppins Bold), white, black soft drop shadow.
4. **Highlighted words** sit on a solid rounded-rectangle chip. Text on the chip is
   **dark (black/near-black)**, never white. Chips have a soft glow of their own colour.
5. Several highlights per scene are normal (hook has four). Highlight nouns/verbs the viewer
   must remember, not filler.
6. Some highlights carry a small **emoji after the word**.

Highlight map (REF; hex approximate, sample and match):

| Colour | Hex ~ | Used on (time of first appearance) |
|---|---|---|
| Yellow | #FFD66B | free (0.0, + coin/star emoji), copy (11.7), drag (15.0) |
| Light blue | #8EB8FF | GitHub (1.0), TwinDesk (4.7), mouse (6.3, mouse emoji), window (21.3) |
| Purple | #8B7CFF | desk (3.7), keyboard (9.7, keyboard emoji) |
| Green | #3DDC97 | paste (13.7), Android (23.0), calls (25.3, phone emoji), encrypted (33.3, lock emoji), twin (34.3) |
| Red/coral | #FF5A6A | crazier (17.7), cloud (30.7, cloud emoji) |

No-chip emoji: "file" + folder emoji (15.7), no chip.

Word cue table (REF, seconds from start of video; +-0.3 s, sampled at 3 fps):

```
0.0 There is a [free]      1.0 tool on [GitHub] that      1.7 turns all your computers
2.7 into one single [desk] 4.0 and it's called [TwinDesk] 5.7 You just push your
6.3 [mouse] off the edge   7.0 of one screen              8.0 and it lands on
8.7 the next computer      9.3 while your [keyboard]      10.0 follows right along
11.3 So you can [copy]     12.0 something on a Windows PC 13.7 and [paste] it
14.0 on your Mac           14.7 or even [drag] a          15.3 file(folder) straight across
16.3 to a Linux machine    17.3 And it gets [crazier]     18.3 because you can
19.3 [open] an app that lives 20.0 on one computer in     21.0 its own [window]
21.7 on another one        22.7 Even your [Android] phone 23.7 joins in
24.3 so you can answer     25.0 its [calls] from          25.7 your computer
26.3 and use its camera    27.0 in your video meetings    28.7 And all of that
29.0 works without any      30.3 account or [cloud]        31.0 because your devices only
32.0 talk to each other     33.0 fully [encrypted]         34.0 Comment [twin]
34.7 and I will send you the link
```

## 5. Illustration rules

- Flat/3D-style UI composites: clean windows, phone, file cards, soft shadows, soft glow.
  Rounded corners, thin outlines, subtle glass look. No real screenshots (except the
  GitHub page which is a **mockup**), no photos of hardware.
- **Cursor:** large white arrow with soft shadow, about 90-110 px, moves along easing curves,
  clicks with a small ripple, drags objects. Dotted white paths (with small travelling dots)
  connect devices. Small white **pill labels** name platforms: "Windows", "Mac", "Linux".
- Each scene = ONE clear action. Objects enter with ease-out slide + slight scale (0.9 to 1.0).
- Transitions: hard cut on the beat, or a 4-6 frame slide/blur. No long crossfades.
- Keep the caption band (top 17%) empty of art.

## 6. Audio

- Voice only (UNVERIFIED that the original has no music/SFX; assume none).
- Mix target: voice peaks about -2 dBFS, mean about -17 dB (REF: max -2.0 dB, mean -17.6 dB).
- Generate **one TTS file per scene**; measure each real duration; cut and re-time visuals
  and captions from those durations, never from guessed seconds.
- Word timing: use the TTS engine's word timestamps if it gives them (best). If not, split
  by character count weighted by syllables, not equal words. Fall back to
  duration / word count only as a last resort.

## 7. Adapting to any repo

1. Fetch real facts first (GitHub API + README): name, description, stars, license,
   platforms, features. **Never invent** stars, URLs, downloads or features. If the repo has
   no privacy claim, drop that beat.
2. Hook: "There is a free tool on GitHub that [one-line user outcome], and it's called [Name]."
3. GitHub mockup uses real name, description, license/stars and the repo's real badges or
   file list. Shown once, first ~2 s, never again.
4. Name reveal: real icon if available, else a glowing rounded-square with the app's mark.
   Platform icons only for platforms the repo really supports.
5. Pick 3-5 feature beats in the order a user meets them (setup/use first, power features
   next). The "gets crazier" beat is the most surprising feature. It alone gets the red flash.
6. Optional privacy beat: strike through the real negatives (e.g. account form, cloud icon) with
   red line, then gold padlock + dotted device loop. Highlight the trust word (encrypted, local,
   offline) in green with emoji.
7. CTA: one short lowercase comment word tied to the repo (twin, forms, quran). Spoken
   "Comment [word] and I will send you the link." Shown typed in the DM mockup. Never show a
   URL. Never "link in bio".
8. Length: ~4.5 words/s. 4 features = about 37 s (as REF). Add about 5-6 s per extra feature.
   Max 60 s.
9. Keep the proportions of the master timeline: hook+hero about 13%, name reveal about 5%,
   features about 60%, privacy about 13%, end card about 9%.

## 8. beats.json (shared plan for all agents)

```json
{
  "repo": "owner/name", "app": "Name", "comment_word": "name",
  "creator_handle": "handle", "fps": 30, "size": [1080, 1920],
  "scenes": [
    {"id": "hook", "t0": 0.0, "t1": 3.5, "voice": "There is a free tool...",
     "visual": "github_mockup then hero",
     "words": [{"w": "free", "t": 0.0, "chip": "yellow", "emoji": "coin"}]},
    {"id": "reveal", "t0": 3.5, "t1": 5.5, "visual": "icon+name+platform icons"}
  ]
}
```

Every renderer (TTS step, frame step, caption step, ffmpeg step) reads and updates this file.

## 9. Assembly (ffmpeg, any agent)

```bash
# frames/%05d.png at 30fps + voice.wav
ffmpeg -framerate 30 -i frames/%05d.png -i voice.wav \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium \
  -c:a aac -b:a 192k -shortest -movflags +faststart out.mp4
```

Original is AV1; deliver h264 + AAC for max compatibility (Facebook, Instagram, TikTok, YouTube Shorts).

## 10. QC checklist (do before delivering)

- [ ] 1080x1920, 30fps, h264+AAC, duration within +-1 s of plan
- [ ] Caption band y 5-17%, no overlap with art, no overflow, 2-line wrap works
- [ ] Words fade in from blur; line clears every 4-5 words; highlight text is dark
- [ ] Highlight colours and emojis match section 4
- [ ] Frames checked: 0.5 s (GitHub), 4.5 s (name reveal), one mid feature, red flash, privacy, 35 s (end card)
- [ ] Every fact verified from the repo (stars, license, platforms, features)
- [ ] No link, no URL, no price besides "free" spoken in the video
- [ ] Delivery note says honestly: illustrations are programmatic composites (not true 3D) and
      the voice is synthetic

## 11. What to leave out

Presenter/face, filmed hardware, live demo, terminal, install commands, pricing beyond
"free", star count spoken aloud, comparisons beyond the hook, limitations section, a visible
link, "link in bio".

## 12. Inputs / outputs

Inputs: repo URL (owner/name); optional comment word; optional creator handle.
Outputs: `out.mp4`, `beats.json`, and this skill file updated if the style changed.
