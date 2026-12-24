"""Stable Audio 3 on this Mac: get the model's files, or make sounds with it.

Run by `sound get` and `sound make` (helper/src/sound.ts). It drives Stability
AI's own MLX code (sa3_mlx.py, pinned), which is downloaded, not kept in this
repository. The method is the finished 8-step model: a sound starts as noise,
and eight steps turn it into audio that fits the prompt. An adapter (a LoRA
trained on a set of recordings) is added at a strength from 0 to 1.

  sound.py get  --code <folder> --size small|medium
  sound.py make --code <folder> --jobs '<json>'
      [{"size": …, "prompt": …, "seed": …, "seconds": …, "out": …, "adapter": …, "strength": …}]
"""

import argparse
import json
import os
import sys

# each size's model and the audio compressor it was made with
SIZES = {"small": ("sm-music", "same-s"), "medium": ("medium", "same-l")}
FILES = {
    "small": ["dit_sm-music_f16", "same_s_decoder_f32", "t5gemma_f16"],
    "medium": ["dit_medium_f16", "same_l_decoder_f32", "t5gemma_f16"],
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
    jobs = json.loads(a.jobs)
    for n, j in enumerate(jobs, 1):
        print(f"\n{n} of {len(jobs)}: {'with the adapter' if j.get('adapter') else 'without an adapter'}, seed {j['seed']}", flush=True)
        dit, decoder = SIZES[j["size"]]
        sys.argv = ["sa3_mlx.py", "--dit", dit, "--decoder", decoder, "--prompt", j["prompt"], "--seed", str(j["seed"]), "--seconds", str(j["seconds"]), "--out", j["out"]]
        if j.get("adapter"):
            sys.argv += ["--lora", j["adapter"], "--lora-strength", str(j["strength"])]
        sa3.main()


if __name__ == "__main__":
    main()
