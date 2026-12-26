"""Stable Audio 3 on this Mac: get the model's files, train an adapter, or make sounds.

Run by `sound get`, `sound train` and `sound make` (helper/src/sound.ts). It drives Stability
AI's own MLX code (sa3_mlx.py, pinned), which is downloaded, not kept in this
repository. The method is the finished 8-step model: a sound starts as noise,
and eight steps turn it into audio that fits the prompt. An adapter (a LoRA
trained on a set of recordings) is added at a strength from 0 to 1.

  sound.py get   --code <folder> --size small|medium [--training]
  sound.py train --code <folder> --size small|medium --jobs '<json>'
      {"songs": [{"file": …, "words": …}, …], "word": …, "steps": 1000, "work": <folder>, "out": <file>}
  sound.py make --code <folder> --jobs '<json>'
      [{"size": …, "prompt": …, "seed": …, "seconds": …, "out": …, "adapters": [["file", "strength=0.5", "steps=1-8"], …],
        "options": {"steps": 8, "cfg": 1, …}, "source": …, "source_at": 0}]
"""

import argparse
import json
import os
import re
import subprocess
import sys
import runpy
import shutil
import tempfile
import time
from pathlib import Path

# each size's model and the audio compressor it was made with
SIZES = {"small": ("sm-music", "same-s"), "medium": ("medium", "same-l")}
FILES = {
    "small": ["dit_sm-music_f16", "same_s_decoder_f32", "same_s_encoder_f32", "t5gemma_f16"],
    "medium": ["dit_medium_f16", "same_l_decoder_f32", "same_l_encoder_f32", "t5gemma_f16"],
}

RATE = 44100
CLIP = 30  # seconds: long enough for a phrase, short enough to train on in a laptop's memory
FEW = 20  # fewer clips than this, and each song is cut three times, a third of a clip apart


def cut(songs, folder):
    """Each song as clips of up to 30 seconds, without the near-silent ones, and what each measures."""
    import numpy as np
    import soundfile as sf

    length = CLIP * RATE
    total = sum(-(-sf.info(s["file"]).frames // length) for s in songs)
    starts = (0, length // 3, 2 * length // 3) if total < FEW else (0,)
    clips = []
    for n, s in enumerate(songs):
        x, sr = sf.read(s["file"], always_2d=True, dtype="float32")
        if sr != RATE:
            raise SystemExit(f"{s['file']} has {sr} samples a second, not {RATE}: add it again")
        for k, start in enumerate(starts):
            for i, at in enumerate(range(start, len(x), length)):
                part = x[at : at + length]
                # a short piece left at the end says little; a song shorter than that is kept whole
                if len(part) < 0.4 * length and (at > 0 or k > 0):
                    continue
                mono = part.mean(1)
                loud = 20 * np.log10(np.sqrt((mono**2).mean()) + 1e-9)
                if loud < -50 or len(mono) < 4096:
                    continue
                size = 2048
                frames = np.lib.stride_tricks.sliding_window_view(mono, size)[:: size // 2] * np.hanning(size)
                m = np.abs(np.fft.rfft(frames))
                e = (m**2).sum(1) + 1e-12
                centre = ((m**2) * np.fft.rfftfreq(size, 1 / RATE)).sum(1) / e
                change = np.maximum(0, np.diff(np.log1p(100 * m), axis=0)).mean(1)
                name = f"s{n:03d}-{k}-{i:03d}"
                sf.write(folder / f"{name}.wav", part, RATE, subtype="PCM_24")
                clips.append({"name": name, "words": [s["words"]], "measured": [loud, float(np.average(centre, weights=e)), float(change.mean())]})
        print(f"  {n + 1} of {len(songs)}: {s['words']}", flush=True)
    # words that come from measuring: a clip against the others, when there are enough to compare
    if len(clips) >= 6:
        for i, (low, high) in enumerate([("quiet", "loud"), ("dark", "bright"), ("still", "busy")]):
            order = sorted(clips, key=lambda c: c["measured"][i])
            third = len(order) // 3
            for c in order[:third]:
                c["words"].append(low)
            for c in order[-third:]:
                c["words"].append(high)
    return clips


def train(a):
    """One adapter from any number of songs: cut, describe, compress, then train on the base model."""
    import mlx.core as mx

    job = json.loads(a.jobs)
    dit, codec = SIZES[a.size]
    work = Path(job["work"])
    clips_dir, latents = work / "clips", work / "latents"
    clips_dir.mkdir(parents=True)
    print(f"cutting {len(job['songs'])} {'song' if len(job['songs']) == 1 else 'songs'} into clips of up to {CLIP} seconds", flush=True)
    clips = cut(job["songs"], clips_dir)
    if not clips:
        raise SystemExit("the recordings are silent, or too short: nothing to train on")
    print(f"{len(clips)} clips", flush=True)
    if len(clips) < FEW:
        print("that is few clips: the adapter may copy them rather than learn a style", flush=True)
    for c in clips:
        (clips_dir / f"{c['name']}.txt").write_text(", ".join([job["word"], *c["words"]]))
    (work / "captions.json").write_text(json.dumps({"use_tags": True, "tag_keys": ["prompt"], "hide_tag_names": True, "shuffle": False}))

    scripts = Path(a.code) / "scripts"
    sys.argv = ["pre_encode_mlx.py", "--audio-dir", str(clips_dir), "--output-dir", str(latents), "--codec", codec]
    try:
        runpy.run_path(str(scripts / "pre_encode_mlx.py"), run_name="__main__")
    except SystemExit as e:
        if e.code:
            raise
    mx.clear_cache()

    # Stability's trainer tells the model to keep every part of the sound (a mask of ones), while making a
    # sound tells it to create every part (zeros). An adapter trained with ones made sounds worse, so this
    # trains with zeros. Their file is not changed: the edit is made in memory.
    file = scripts / "lora_train_mlx.py"
    ones, zeros = (f"np.concatenate([np.{x}((1, 1, crop_len), np.float32)," for x in ("ones", "zeros"))
    code = file.read_text()
    if code.count(ones) != 1:
        raise SystemExit("Stability's trainer isn't the version this was written for: sound get again")
    steps = int(job["steps"])
    sys.argv = [
        str(file), "--dit", dit, "--latents-dir", str(latents), "--prompt-config", str(work / "captions.json"),
        "--save-dir", str(work / "runs"), "--name", "adapter", "--lr", "1e-4", "--latent-crop-length", str(CLIP * RATE // 4096),
        "--max-steps", str(steps), "--checkpoint-every", str(steps), "--timestep-sampler", "trunc_logit_normal",
        "--use-effective-length", "--beta2", "0.95", "--weight-decay", "0.01", "--lr-scheduler", "inverse",
        "--lr-warmup", "0.995", "--gradient-clip-val", "1.0", *(["--grad-checkpoint"] if a.size == "medium" else []),
    ]  # fmt: skip
    began = time.time()
    os.chdir(work)  # the trainer leaves a log where it runs
    exec(compile(code.replace(ones, zeros), str(file), "exec"), {"__name__": "__main__", "__file__": str(file)})
    made = sorted((work / "runs").glob("**/*.safetensors"), key=lambda f: f.stat().st_mtime)
    if not made:
        raise SystemExit("the training made no adapter; the lines above say why")
    # stopped early (ctrl-c), the trainer still saves the adapter: say how far it got
    at = re.search(r"step=(\d+)", made[-1].name)
    did = int(at.group(1)) if at else steps
    if did < steps:
        print(f"stopped at step {did} of {steps}: the adapter is kept as it was then", flush=True)
    Path(job["out"]).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(made[-1], job["out"])
    (work / "result.json").write_text(json.dumps({"clips": len(clips), "steps": did, "minutes": max(1, round((time.time() - began) / 60))}))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("what", choices=["get", "train", "make"])
    p.add_argument("--code", required=True)
    p.add_argument("--size", choices=list(SIZES))
    p.add_argument("--jobs")
    p.add_argument("--training", action="store_true", help="get: the base model too, which adapters are trained on")
    a = p.parse_args()
    # Stability's code finds its weights from its own folder; ours are given as whole paths
    sys.path[:0] = [os.path.join(a.code, "scripts"), a.code]
    if a.what == "get":
        from weights import ensure_local

        for f in FILES[a.size] + ([f"dit_{SIZES[a.size][0]}-base_f16"] if a.training else []):
            print(f"  {f}", flush=True)
            ensure_local(f"models/mlx/{f}.npz")
        return
    if a.what == "train":
        return train(a)

    import numpy as np
    import sa3_mlx as sa3

    write = sa3.save_wav

    def save(path, audio, *rest, **named):
        # a sound past full scale is turned down whole, rather than cut off (which distorts)
        peak = float(np.abs(audio).max())
        write(path, audio * (0.98 / peak) if peak > 0.98 else audio, *rest, **named)
        if float(np.sqrt((np.asarray(audio, dtype="float32") ** 2).mean())) < 1e-4:
            print("  this one is silent: try another seed, or a lower strength", flush=True)

    sa3.save_wav = save
    read = sa3.read_wav

    def read_from(path, at):
        """The recording to start from, any format, from `at` seconds in."""
        import soundfile as sf

        x, sr = sf.read(path, always_2d=True, dtype="float32")
        x = np.repeat(x, 2, axis=1).T if x.shape[1] == 1 else x.T[:2]
        if sr != 44100:  # the model works at 44,100 samples a second; afconvert is part of macOS
            with tempfile.TemporaryDirectory() as d:
                wav = os.path.join(d, "44100.wav")
                subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", "-c", "2", path, wav], check=True)
                x = read(wav)
        return x[:, int(at * 44100):]

    jobs = json.loads(a.jobs)
    for n, j in enumerate(jobs, 1):
        print(f"\n{n} of {len(jobs)}: {'with the adapter' if j.get('adapters') else 'without an adapter'}, seed {j['seed']}", flush=True)
        dit, decoder = SIZES[j["size"]]
        sys.argv = ["sa3_mlx.py", "--dit", dit, "--decoder", decoder, "--prompt", j["prompt"], "--seed", str(j["seed"]), "--seconds", str(j["seconds"]), "--out", j["out"]]
        for ad in j.get("adapters", []):
            sys.argv += ["--lora", *ad]
        # one word each, so a value that starts with a minus isn't read as a flag
        sys.argv += [f"--{k}={v}" for k, v in j.get("options", {}).items()]
        if j.get("source"):
            sys.argv += ["--init-audio", j["source"]]
            sa3.read_wav = lambda path, at=j.get("source_at", 0): read_from(path, at)
        sa3.main()


if __name__ == "__main__":
    main()
