# Thalia — Screens & Design

Mockups for every screen are in `design/*.dc.html` (open in a text editor — they're
reference markup for layout, spacing, colors and copy; they won't render standalone).
Live canvas: https://claude.ai/artifact/399NGUjg5XGTgEM4TZoLqs


> **Dec 2026 redesign.** The app is transcription-only and dark: charcoal background, white text,
> yellow accent, Inria Sans everywhere (Noto Sans Kannada for Kannada runs), 8 px corners, no
> tab bar. The `design/` mockups predate this; the tokens below and the code win.

## Design tokens (`src/ui/theme.ts`)
```ts
color: bg #161719 (charcoal) · surface #1F2023 · raised #28292D · ink #F4F4F1 (text)
       muted #9C9EA3 · border #2E3034 · accent #FFD23F (yellow, fills only) · onAccent #161719
font:  InriaSans_400Regular (body), InriaSans_700Bold (titles, semibold/bold);
       NotoSansKannada 400/600 for Kannada runs (Txt / TermText split by script)
radius: 8 everywhere; pill only for circles and dots
sizes: title 28, sub-title 22, body 16, transcript 18, label 14, caption 13, overline 12
```
Rules: touch targets ≥ 44; primary CTAs 52 tall; yellow is a fill with charcoal text on it;
uncertain = blue dashed underline; wrong word in Compare = strikethrough; terms = yellow-tint
highlight. Copy is minimal: a label, not a sentence.

## Navigation
One stack, no tabs. **Home** (`index.tsx`) → Recording (full-screen modal), Transcript,
Models, Demo clips, Compare; Benchmark (long-press the version line on Models).

## 1. Home — `index.tsx`
- "Thalia" title; right: active model button → Models.
- 140 px yellow mic button with two soft rings → Recording; "Tap to record". If the active
  model isn't downloaded: "Download a model" instead.
- "Demo clips" row → Demo clips.
- History below: search (with dictate), recordings grouped by day. Each row: play, title,
  time · length, two-line transcript, and a stats line (model · transcribe time · speed ×
  real time). Long-press: Re-transcribe / Delete.

## Transcript stats
The transcript screen shows an **Inference** card (model, audio, transcribe time, real-time
speed, model load) and, for demo clips, the **Reference** with WER, CER and terms found.

## 2. Recording — `recording.tsx` · design/Recording.dc.html (dark)
- Top: close (discard, confirm if > 5 s) · red dot + "Listening · mm:ss" · vehicle pill.
- Noise card: label, 3-segment meter, tip line when heavy.
- Live waveform bars (from PCM levels).
- Transcript area: v1 shows "Transcribing after you stop" placeholder; M7 adds live text.
- Bottom: Discard · big amber ✓ Done · Pause/Resume.
- On Done: stop → write WAV → insert recording row (status draft) → transcribe with progress
  overlay → normalize → navigate to Transcript.

## 3. Review & correct — `transcript/[id].tsx` · design/Transcript.dc.html
- Back · "Review transcript".
- Audio player row (play/pause, scrubber, time).
- Segmented: Mixed / ಕನ್ನಡ / English (English disabled with "coming soon" unless implemented).
- Transcript card: terms as amber-tint inline chips; uncertain word blue dashed underline.
  Tap any word → inline edit. Auto-fixed words show a small "auto-fixed" tooltip on tap.
- "Not sure about one word — which did you say?" card with candidates + pencil (type it).
  After pick: green "Fixed — added to your training queue".
- "Parts & faults detected" chips.
- Checkbox "Save my corrections to improve the model".
- Sticky CTA "Create job card →".

## 4. Job card — removed (Dec 2026)
- Back · "Job card" · Draft/Saved pill.
- Dark summary card: Vehicle, Reg. no., Customer, Service (all editable; placeholders shown).
- Complaint · ದೂರು (with mic button to re-dictate just this field), Diagnosis.
- Work done checklist (editable, add item).
- Parts & labour rows (name · qty · price), Labour total.
- Bottom: Share (text / PDF) · "Save to history" (status → saved) → History.

## 5. History — merged into Home (`index.tsx`); old spec: · design/History.dc.html
- Title + "Every recording, with its audio and job card".
- Search (matches text, vehicle, terms) + voice-search button (records → transcribes → fills query).
- Grouped by Today / Yesterday / date. Each row: play/pause, "Vehicle · Title", time ·
  duration (shows position while playing), Draft/Saved pill, 48-bar waveform (played part in
  ink), 2-line transcript snippet, term chips, "Job card ›". Only one row plays at a time.
- Long-press row → Delete (removes WAV too) / Re-transcribe with another model.
- Empty state: "No recordings yet" + button → Record.

## 6. Models — `models.tsx` (stack screen) · design/Models.dc.html
- Title + "All run offline, 8-bit, on this phone".
- Radio cards per model: name, base, Size, WER, CER, Jargon acc. (from models.json `eval`;
  show "–" if null), status line (Installed · Download (size) with progress · needs N GB RAM).
- "Compare all 3 on one clip" → Compare.
- Training queue card: "N corrected clips" + Export.
- Long-press footer version text → Benchmark (dev).

## 7. Compare — `compare.tsx` · design/Compare.dc.html
- Back · "Compare models".
- Clip picker (from History or bundled test clips) with play.
- "Run all models" → runs each downloaded model sequentially (release between), shows
  per-model card: name, time taken, output with terms highlighted / wrong terms struck.
  If the clip has a corrected transcript, mark differences against it.
- Not-downloaded models: dashed card "Download to compare".
