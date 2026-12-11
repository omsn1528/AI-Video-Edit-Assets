# AI Video Editor Playbook (`C:\Ai-Editor`)

This playbook synthesizes all reference prompts, curated style recipes, motion examples, B-roll/SFX libraries, and Shorts/Reels editing patterns in `C:\Ai-Editor\refrence\`.

---

## 1. Directory Contract
- `C:\Ai-Editor\raw\` — Drop raw A-roll (`video.mp4` / `video1.mp4`, optional `audio.mp4` / `audio1.mp4`, optional `script.txt`, and any custom assets).
- `C:\Ai-Editor\output\` — Final rendered 16:9 / 9:16 MP4s, transcripts, beat tables, and project files.
- `C:\Ai-Editor\refrence\` — Curated reference library:
  - **Style Stills (`16x9_widescreen/` & `9x16_vertical/`)**: 10 surviving light-theme directions (`d01`–`d10`).
  - **Motion Examples (`motion_examples_mp4/`)**: 6 surviving 60fps easing/motion patterns (`m01`–`m06`).
  - **B-Rolls (`B rolls/`)**: 18 tech/code/hardware/finance/developer B-roll clips (16:9).
  - **Sound Effects (`sound_effects/`)**: 24 curated `.wav` SFX across 6 categories (`c01_transitions`, `c02_tactile_clicks`, `c03_ui_pops`, `c04_data_ticks`, `c05_payoff_chimes`, `c06_subtle_impacts`).
  - **BGM Mood Playlists (`Comment MUSIC to get the Playlist*.jpg`)**: 5 mood-matched track palettes.
  - **Reference Reels (`Video-*.mp4`)**: High-retention 9:16 Shorts/Reels pacing, typography, and subject-masking references.
- `C:\Ai-Editor\tools\` — Pipeline scripts (`video_pipeline.py`, `install_missing_tools.ps1`).

---

## 2. Core Editing Modes

### Mode A: 16:9 YouTube Long-Form (`cwh_style_videos_long_prompt.txt`)
1. **Audio First & A/V Sync**:
   - If `video*.mp4` + `audio*.mp4` exist, sync camera video to clean mic audio (ignore `audio*.mp4` video track) via 16kHz FFT envelope cross-correlation.
   - Cut retakes/silences cleanly (no dead air between cuts; use subtle zoom-ins to hide jump cuts). Preserve natural pauses needed for emphasis and keep original narrative flow.
   - Apply 30ms audio fades at cut boundaries; master final audio to **-14.0 LUFS** (`TP <= -1.0 dBTP`).
   - Edit and export in **4K (`3840x2160`)** if source is 4K; otherwise `1920x1080`.
2. **Facecam & Circular PiP Rules**:
   - **Always start with facecam**, never visuals-only.
   - Never hide the speaker for more than **30–40s**; use a floating **circular PiP** (lower-left `LL` or lower-right `LR`) with smooth `0.38s` whip-blur entry/exit.
   - Speaker must **look toward the screen content** (apply horizontal flip in PiP if needed, and **always remove the horizontal flip** when returning to full screen).
3. **Minimalism & Anti-Bloat Rules (Non-Negotiable)**:
   - **NO** captions/subtitles/text boxes over talking-head 16:9 video.
   - **NO** top pill badges, metadata eyebrows (`MODEL // ...`), HUD bars, or `//` separators.
   - **60–70% open grid negative space**: 1 bold metric or 1–3 word headline + 1 clean diagram/chart/code spotlight.
   - Capitalize words cleanly (e.g., `Claude`, not `claude`) except literal code identifiers.
4. **Websites, News & Personalities**:
   - Record mentioned websites/news articles at constant slow scroll speed starting at **`t = 0.0s`** (zero static lead-in freeze).
   - Fetch high-res portraits when mentioning scientists/founders/personalities.
5. **Timeline Edit (Continuous Camera World — `timeline_edit_prompt.txt`)**:
   - For timeline/history explanations, build **one continuous 16:9 code-rendered world** (HyperFrames / HTML Canvas / Remotion) with eased camera glides, subtle continuous drift, restrained handheld feel, film grain, vignette, and physical photo/paper drops.
   - **One idea per narration line, one hero visual, never display the same phrase twice, land visuals on the spoken word.**
   - Present a **Beat Table** (`Timestamp | Narration | Primary Visual | On-Screen Text`) before coding/rendering complex timeline sequences.

### Mode B: 9:16 Cinematic Shorts / Reels (`Video-*.mp4` + `9x16_vertical/`)
1. **Hook & Pacing**:
   - Open on an immediate visual/spoken hook (0–2s). Keep cuts tight and rhythmic; zero dead silence.
   - Respect `9x16` safe zones (`1080x1920`, top `200px`, bottom `220px`, left/right `88px`).
2. **Visual Treatments**:
   - **Foreground Subject Masking**: Large condensed/serif kinetic typography placed *behind* the speaker's head/shoulders, or crisp subject cutout outline.
   - **B-Roll & Cutaways**: Mix `B rolls/` clips, movie/cultural cutaways, or press-clipping highlights (`<mark>` yellow/red sweeps) on the beat.
   - **Light-Theme Explainers (`d01`–`d10`)**: When showing stats/code/charts, use surviving `9x16_vertical` recipes with `easeOutCubic` / `easeOutExpo` / `spring_snappy` (never `linear`), and dark charcoal text (`#11151C`) for readability.
3. **Captions**:
   - Use tight, high-contrast dynamic word-by-word or phrase captions (white + accent color on key words, or dark charcoal on light-theme cards) generated from `faster-whisper` word timestamps.

---

## 3. BGM & SFX Palette
- **SFX (`sound_effects/`)**:
  - Transitions: `c01_transitions__01_silk_air_whoosh_fast.wav`, `02_warm_paper_glide.wav`, `03_frosted_glass_shimmer_swipe.wav`, `04_clean_whip_cut.wav`
  - Clicks: `c02_tactile_clicks__01_ceramic_keycap_thock.wav` .. `04_camera_shutter_snap.wav`
  - UI Pops: `c03_ui_pops__01_soft_wooden_pop.wav` .. `04_brutalist_sticker_stamp.wav`
  - Data Ticks: `c04_data_ticks__01_precision_odometer_roll.wav` .. `04_terminal_burst_type.wav`
  - Payoffs: `c05_payoff_chimes__01_warm_glass_fifth.wav` .. `04_minimal_bell_ping.wav`
  - Impacts: `c06_subtle_impacts__01_clean_keynote_sub_hit.wav` .. `04_warm_editorial_chord_swell.wav`
- **BGM Mood Reference (`Comment MUSIC to get the Playlist*.jpg`)**:
  - **Educational**: *Money So Big*, *20 Min*, *Like That*, *Not Like Us*
  - **Storytelling**: *Runaway*, *Walking on a Dream*, *Gibran Alcocer*, *Hotline Bling*
  - **Upbeat Storytelling**: *Memory Reboot*, *Million Dollar Baby*, *Thank You*, *The Young Folks*
  - **Day In The Life**: *Tell Em*, *Surround Sound*, *Paper Planes*, *Space Cadet*
  - **Sad Storytelling**: *Plage Coquillage*, *Frank Saint*, *New Home (Slowed)*, *Another Love*
  - *Audio Mixing Rule*: Keep BGM **26–28 LU** below dialogue (`A1`) and SFX subtle (around `-26 dB` relative / non-intrusive).
