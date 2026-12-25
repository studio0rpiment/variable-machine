"""Stable Audio 3 on this Mac: get the model's files, or make sounds with it.

Run by `sound get` and `sound make` (helper/src/sound.ts). It drives Stability
AI's own MLX code (sa3_mlx.py, pinned), which is downloaded, not kept in this
repository. The method is the finished 8-step model: a sound starts as noise,
and eight steps turn it into audio that fits the prompt. An adapter (a LoRA
trained on a set of recordings) is added at a strength from 0 to 1.

  sound.py get  --code <folder> --size small|medium
  sound.py make --code <folder> --jobs '<json>'
      [{"size": …, "prompt": …, "seed": …, "seconds": …, "out": …, "adapters": [["file", "strength=0.5", "steps=1-8"], …],
        "options": {"steps": 8, "cfg": 1, …}, "source": …, "source_at": 0}]
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile

# each size's model and the audio compressor it was made with
SIZES = {"small": ("sm-music", "same-s"), "medium": ("medium", "same-l")}
FILES = {
    "small": ["dit_sm-music_f16", "same_s_decoder_f32", "same_s_encoder_f32", "t5gemma_f16"],
    "medium": ["dit_medium_f16", "same_l_decoder_f32", "same_l_encoder_f32", "t5gemma_f16"],
}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("what", choices=["get", "make"])
    p.add_argument("--code", required=True)
    p.add_argument("--size", choices=list(SIZES))
    p.add_argument("--jobs")
    a = p.parse_args()
    # Stability's code finds its weights from its own folder; ours are given as whole paths
    sys.path[:0] = [os.path.join(a.code, "scripts"), a.code]
    if a.what == "get":
        from weights import ensure_local

        for f in FILES[a.size]:
            print(f"  {f}", flush=True)
            ensure_local(f"models/mlx/{f}.npz")
        return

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
