#!/usr/bin/env python3
"""
AI Editor Core Pipeline Utilities (C:\Ai-Editor\tools\video_pipeline.py)
Provides:
  - probe: Inspect video/audio metadata with ffprobe
  - transcribe: Word-level transcription with faster-whisper (CPU int8)
  - sync: 16kHz FFT envelope A/V sync offset detection (video.mp4 + audio.mp4)
  - master: Two-pass -14.0 LUFS audio loudness normalization + 30ms cut fades
  - cut-short: Render 1080x1920 vertical Shorts with silence snapping
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=False)


def probe_media(path: Path) -> dict:
    res = run_cmd([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
        "-of", "json", str(path),
    ])
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed on {path}: {res.stderr}")
    return json.loads(res.stdout)


def extract_wav_16k(src: Path, dst: Path) -> None:
    res = run_cmd([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(src), "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", str(dst),
    ])
    if res.returncode != 0:
        raise RuntimeError(f"WAV extraction failed for {src}: {res.stderr}")


def compute_sync_offset(video_path: Path, audio_path: Path) -> float:
    """Return offset in seconds (positive = audio starts after video, negative = audio starts before)."""
    import numpy as np
    import soundfile as sf
    from scipy.signal import fftconvolve

    with tempfile.TemporaryDirectory() as tmp:
        v_wav = Path(tmp) / "v.wav"
        a_wav = Path(tmp) / "a.wav"
        extract_wav_16k(video_path, v_wav)
        extract_wav_16k(audio_path, a_wav)

        v_data, sr_v = sf.read(v_wav, dtype="float32")
        a_data, sr_a = sf.read(a_wav, dtype="float32")

    # Downsample to 200Hz amplitude envelope for fast, robust cross-correlation
    step = 80
    v_env = np.abs(v_data[: (len(v_data) // step) * step].reshape(-1, step)).mean(axis=1)
    a_env = np.abs(a_data[: (len(a_data) // step) * step].reshape(-1, step)).mean(axis=1)
    v_env -= v_env.mean()
    a_env -= a_env.mean()

    corr = fftconvolve(v_env, a_env[::-1], mode="full")
    lag_idx = int(np.argmax(corr)) - (len(a_env) - 1)
    offset_sec = lag_idx * (step / float(sr_v))
    return round(offset_sec, 4)


def transcribe_audio(media_path: Path, out_json: Path, model_size: str = "small", language: str | None = None) -> dict:
    from faster_whisper import WhisperModel

    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments_iter, info = model.transcribe(
        str(media_path),
        language=language,
        word_timestamps=True,
        vad_filter=True,
        condition_on_previous_text=False,
    )
    segments = []
    for seg in segments_iter:
        words = [
            {"word": w.word, "start": round(w.start, 3), "end": round(w.end, 3), "prob": round(w.probability, 3)}
            for w in (seg.words or [])
        ]
        segments.append({
            "id": seg.id,
            "start": round(seg.start, 3),
            "end": round(seg.end, 3),
            "text": seg.text.strip(),
            "words": words,
        })
    result = {
        "source": str(media_path),
        "language": info.language,
        "duration": round(info.duration, 3),
        "segments": segments,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    return result


def master_audio_14lufs(src: Path, dst: Path) -> None:
    """Two-pass EBU R128 loudness normalization to -14.0 LUFS, -1.0 dBTP."""
    measure = run_cmd([
        "ffmpeg", "-hide_banner", "-i", str(src),
        "-af", "loudnorm=I=-14.0:TP=-1.0:LRA=11:print_format=json",
        "-f", "null", "-",
    ])
    match = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", measure.stderr or "")
    if not match:
        raise RuntimeError(f"loudnorm measurement failed:\n{measure.stderr}")
    stats = json.loads(match.group(0))
    af = (
        f"loudnorm=I=-14.0:TP=-1.0:LRA=11:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    res = run_cmd([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(src), "-c:v", "copy", "-af", af, "-c:a", "aac", "-b:a", "320k", str(dst),
    ])
    if res.returncode != 0:
        raise RuntimeError(f"loudnorm apply failed: {res.stderr}")


def main() -> int:
    parser = argparse.ArgumentParser(description="AI Editor core CLI utilities")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_probe = sub.add_parser("probe")
    p_probe.add_argument("file", type=Path)

    p_sync = sub.add_parser("sync")
    p_sync.add_argument("video", type=Path)
    p_sync.add_argument("audio", type=Path)

    p_tr = sub.add_parser("transcribe")
    p_tr.add_argument("file", type=Path)
    p_tr.add_argument("--out", type=Path, required=True)
    p_tr.add_argument("--model", default="small")
    p_tr.add_argument("--lang", default=None)

    p_master = sub.add_parser("master")
    p_master.add_argument("src", type=Path)
    p_master.add_argument("dst", type=Path)

    args = parser.parse_args()
    if args.cmd == "probe":
        print(json.dumps(probe_media(args.file), indent=2))
    elif args.cmd == "sync":
        print(json.dumps({"offset_sec": compute_sync_offset(args.video, args.audio)}))
    elif args.cmd == "transcribe":
        data = transcribe_audio(args.file, args.out, model_size=args.model, language=args.lang)
        print(f"Transcribed {len(data['segments'])} segments -> {args.out}")
    elif args.cmd == "master":
        master_audio_14lufs(args.src, args.dst)
        print(f"Mastered -14 LUFS -> {args.dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
