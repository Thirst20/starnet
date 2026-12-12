#!/usr/bin/env bash
# Put the narrator on the video: bash add_voice.sh path/to/voice.mp3   (from the skill folder)
# Voiceover URL (vidIQ, voice "Liam"): https://assets.vidiq.com/voiceovers/05f49f9b-4bdd-4571-adfe-700f630c69ff/3aada545-5ffb-4c6e-8db8-d0aee4e8265c.mp3  (58.88 s, starts at 0:00)
set -euo pipefail; cd "$(dirname "$0")/../.."; W=work/2026-12-12-luck-story
.venv/bin/python $W/src/sound.py $W/audio/with-voice.wav 59.6 "$1"
.venv/bin/python scripts/loudness.py $W/audio/with-voice.wav $W/sound-voice.wav
bash scripts/mux.sh $W/video-full.mp4 $W/sound-voice.wav $W/final-with-voice.mp4
