# Thalia

Kannada–English mechanic speech → transcript, fully on-device, with inference stats and demo clips to
try the models on. (The job card feature was removed in Dec 2026.)
RVCE CSE project. Start with [`CLAUDE.md`](CLAUDE.md) and the docs in [`docs/`](docs/).

## Setup

```sh
npm install
cp .env.example .env.local      # EXPO_PUBLIC_ASR_ENGINE=whisper (or mock: no model needed)
npm test                        # jest: src/nlp + src/audio
npx tsc --noEmit                # type check
npx expo lint
```

The app uses native modules, so it needs a **development build** (not Expo Go).
Local Android builds need JDK 17 and the Android SDK (platform 37, build-tools 37, NDK 27.1) with
`JAVA_HOME` / `ANDROID_HOME` set; Gradle gets a 4 GB heap via `plugins/withGradleHeap.js`.

```sh
npx eas-cli@latest build -p android --profile development   # once, or when native deps change
npx expo start --dev-client                                 # daily
# or, with Android Studio + a phone over USB:
npx expo run:android
```

## Layout

| Path | What |
|---|---|
| `app/` | Expo Router screens, one stack: home (record + history), models, recording, transcript, compare, demos, benchmark |
| `src/asr` | `ASREngine` interface, mock engine, whisper.rn engine |
| `src/nlp` | normalize, findTerms, findUncertain, toAllKannada — pure + unit-tested |
| `src/demos` | demo clips: test-set clips with human references; audio from the private HF repo, list in `assets/demos.json` |
| `src/audio` | PCM collector + resampler, WAV encode/parse/save, noise meter, waveform peaks, shared player |
| `src/db` | expo-sqlite client, migrations, recordings, corrections |
| `src/ui` | theme tokens + components |
| `scripts/` | model pipeline helpers (`merge_lora.py`, `eval_ggml.py`) |
| `docs/`, `design/` | spec and screen mockups |

## Status (see [`docs/ROADMAP.md`](docs/ROADMAP.md))

- [x] **M0** skeleton — Expo SDK 58, strict TS, Expo Router, theme + components, tabs, `eas.json`.
  Dev build verified on an Android 16 emulator (Pixel 8, arm64); Kannada fonts render.
- [x] **M1** mock end-to-end — mock engine, `src/nlp` with pilot-fixture tests, DB + migrations,
  Home → Recording (fake timer) → Transcript (auto-fix, "Not sure" card, inline edit) → Job card → History.
- [x] **M2** real audio — expo-audio `AudioStream` → 16 kHz mono PCM16 WAV, live noise meter + waveform,
  pause/resume, mic-permission screen, one-at-a-time playback in Transcript + History.
  Verified on a Redmi Note 13 Pro 5G (HyperOS): live waveform/noise meter, record, play back.
- [x] **M3** whisper.rn engine, model store (download + sha256, delete, USB copy), no-model state.
  Verified on the Redmi: Small and Small KD transcribe on-device; Indic is unreliable there (see Models).
- [x] **M4** inline correction + training export (manifest.jsonl + WAV zip), job card PDF share,
  re-dictate the complaint field. Verified on the Redmi.
- [x] **M5** Compare (all models on one clip, WER vs. your corrected transcript) and Benchmark dev
  screen (long-press the version on Models) → `benchmarks` table → CSV.
- [ ] **M6** app side done (re-transcribe with another model, voice search, stale-model fallback,
  low-storage check); still to do: benchmarks on a 2nd phone, `eval` for the new models, demo script.

## Since M6 (Dec 2026)

- Job card, vehicle picker and the Mixed/ಕನ್ನಡ/English script switch removed. The app is transcription only.
- Transcript screen shows **How it ran**: model, audio length, transcribe time, speed (× real time), model load.
- **Demo clips** (Home → Try a demo clip): 12 test-set clips (5 channels, unseen speakers, 8–20 s), downloaded
  from the private HF repo on first use. Their transcript screen and Compare score against the human reference
  (WER, CER, terms found).
- iOS: download progress and file sizes arrive as BigInt; converted in `src/models/progress.ts`.

## Models

Four GGML models (converted from the trained HF checkpoints with `docs/MODEL_PIPELINE.md`):

| id | File | Size | Notes |
|---|---|---|---|
| `small` | `thalia-small-q8_0.bin` | 264 MB | Whisper-small, 235 min — default |
| `indic` | `thalia-large-q8_0.bin` | 823 MB | Thalia Large (IndicWhisper-Kannada medium, fine-tuned), 8-bit. Most accurate. The earlier 5-bit build returned empty/garbage intermittently on the Redmi; the 8-bit build is untested there |
| `large16` | `thalia-large-f16.bin` | 1.53 GB | Thalia Large unquantized (16-bit), to measure what 8-bit costs. Needs about 6 GB+ of phone RAM; untested on a phone |
| `seqkd` | `thalia-seqkd-q8_0.bin` | 264 MB | Whisper-small from `thalia-small-seqkd` (sequence-level distillation from Thalia Large: trained on human labels plus Large's transcripts); closest small model to Large on our phone clips |

`small60` was dropped from the app (weakest); the 60/120/180/235-min small checkpoints remain useful for the
report's learning curve. `thalia-large-int8` is CTranslate2 (faster-whisper) format and can't run in whisper.cpp.
Models are hosted in the private Hugging Face repo `ranjithrd/thalia`; the app downloads them with the
read-only token in `EXPO_PUBLIC_HF_TOKEN` (`.env.local`; for EAS builds, an EAS environment variable).
To skip the download on a USB-connected Android phone:
`scripts/push-model.sh models/ggml/thalia-small-q8_0.bin`.

**Native patch:** `patches/whisper.rn+0.7.4.patch` (applied on `npm install` via patch-package) strips
invalid UTF-8 from whisper output — Hermes turns it into `""`, which emptied Kannada transcripts — and forces
the plain `armv8` library instead of the fp16 one. Rebuild the dev client after changing it.

Trained weights are **not** in this repo (`models/` is gitignored). Convert them to GGML `q8_0`
following [`docs/MODEL_PIPELINE.md`](docs/MODEL_PIPELINE.md), publish to Hugging Face, and fill
`url` / `sha256` / `sizeBytes` / `eval` in [`assets/models.json`](assets/models.json).
