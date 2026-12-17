"""The latent image of a collection: what a set of pictures holds that no single picture shows.

    python python/variable_machine/latent.py example <out folder>
    python python/variable_machine/latent.py crop <screenshot folder> <out folder> [--grid | --single]   (neither: each screenshot looked at on its own)
    python python/variable_machine/latent.py make <image folder> <out folder> [--with taesd]
    python python/variable_machine/latent.py train <latent folder> <image folder> [--steps 800]
    python python/variable_machine/latent.py gallery <latent folder> <image folder> <out folder> [--brings 4]
    python python/variable_machine/latent.py ways <latent folder> <image folder>
    python python/variable_machine/latent.py themes <latent folder> <image folder> [--themes 5]
    python python/variable_machine/latent.py walk <latent folder> --to theme-1|picture-12|words|"a sentence" [--frames 24]
    python python/variable_machine/latent.py room <latent folder> <image folder> [<raw text folder> …] [--embed nomic-embed-text]
    python python/variable_machine/latent.py respond <latent folder> --pick 3,7,12

All paths are relative to the repo root. The model is Kandinsky 2.2
(Sber AI, Apache 2.0) in workspace/tools/kandinsky/: its image encoder (CLIP
ViT-bigG/14, from the prior repo) and its decoder (a diffusion U-Net and the
MoVQ autoencoder). It runs in torch on the Mac's GPU (MPS). Nothing here
downloads anything.

With --with taesd, make uses TAESD instead (madebyollin/taesd, MIT, 10 MB,
in workspace/tools/taesd/), for a Mac with 8 GB: a tiny autoencoder that
squeezes a 256 px picture into 32 x 32 x 4 numbers (4,096) and back. Its
numbers are about where light and colour fall, not what a picture shows,
and its decoder doesn't draw a whole picture, it only undoes the encoder:
the centre of a varied set decodes as a soft blur. The latent folder
remembers which model made it, and gallery, themes, walk and respond use
the same one. train, the composite's codes average and words for themes
are Kandinsky's only.

What each part does:

- example: a made-up person's photo roll, to try the card before anyone's
  own screenshots are in: 45 prompts turned into Kandinsky's numbers by
  its prior (workspace/tools/kandinsky-prior), drawn by its decoder, and
  laid out as three screenshots of a phone's photo roll, so the example
  goes through the crop like a student's. Nothing in it is anyone's.
- crop: screenshots (of Instagram posts, stories and reels, or with --grid
  of the Saved grid or a photo roll) cut down to the pictures in them, so the app's own
  header, buttons and captions don't become part of the latent image.
- make: the encoder turns each picture into 1280 numbers (an embedding):
  what the picture shows and how it looks, as a model trained on hundreds of
  millions of pictures measures them. The collection's statistics are fitted
  to those: the mean (the centre) and the main axes along which the
  pictures differ (principal components), with their spreads. The decoder
  turns the mean back into a picture: that is the latent image. Each axis is
  shown as two pictures, the mean minus and plus two spreads. Beside them,
  the pixel average is the baseline. The check: is the
  centre the same when made from either half of the collection, and do
  pictures set aside fit the axes as well as the ones they were fitted on?
- train: the decoder itself learns the collection (LoRA: small added
  weights, 1.6M beside the decoder's 1.2 billion), so the latent image is
  drawn in the collection's own look. It needs about 9 GB of memory and
  1.2–1.5 s a step; 800 steps is about 16–20 minutes.
- gallery: every picture in a folder is measured against the latent image:
  how far it is from the centre (in the collection's own spreads: 1 is
  typical), where it sits on the first five axes, and what it brings: the
  share of how it differs that the axes don't explain. The pictures that
  bring most get a picture of it: the latent image with that picture's own
  part added, decoded.
- ways: two more pictures of the set beside the drawing and the pixel
  average: the composite (the pixel average of the 10 pictures nearest
  the centre) and the average in the decoder's own codes, decoded.
- themes: what recurs in the set: its pictures sorted into groups by
  their numbers, each with a composite of its pictures, its centre drawn,
  and words for it read by Kandinsky's text encoder (from the prior).
- walk: an animation from the latent image to a theme, a picture, the
  set's own words, or a sentence: frames drawn along the way, as a loop.
- room: the installation's page (#latent-room/<name>) made ready: each
  picture's distance and what it brings, the media-theory lines, and for
  each line the passages of the chosen texts nearest it (measured by an
  embedding model in Ollama, nomic-embed-text). Nothing is drawn.
- respond: a visitor's choice of pictures, drawn: the centre of the
  pictures chosen, decoded (by the trained decoder, if there is one) in two
  variations, and how near that centre is to the collection's, against
  random choices of as many pictures.

A mean and a few directions of spread is all the latent image is: a picture
made from copies, of no picture. The texts on the card are media theory
(Benjamin, Barthes, Baudrillard, Lacan) and frame it; they don't change it.
"""

from __future__ import annotations

import base64
import html
import io
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps

MODEL = Path("workspace/tools/kandinsky")
TAESD = Path("workspace/tools/taesd")
TAESD_PX = 256  # TAESD's pictures: 256 px in, a code of 32 x 32 x 4 out
EXT = {".jpg", ".jpeg", ".png", ".webp"}
AXES = 5  # measured in the gallery
SHOWN = 3  # axes decoded into pictures
AXES_FROM = 30  # fewer pictures than this: no axis pictures (on 40 landscapes, axis 1 already changed with the half)
GUIDANCE = 2.5  # how hard the decoder is pushed toward the embedding, away from a plain grey picture's
STEPS = 30  # denoising steps per picture


def device() -> str:
    """The Mac's GPU (mps) on macOS 15 or later, else the CPU. torch 2.15's MPS calls an MPSNDArray method that
    macOS 15 added (arrayViewWithShape:strides:); on macOS 14 the process dies there, past Python's reach
    (Jack's M3, 16 December 2026). VM_DEVICE=cpu or VM_DEVICE=mps overrides."""
    asked = os.environ.get("VM_DEVICE", "").lower()
    if asked in ("cpu", "mps"):
        return asked
    if not torch.backends.mps.is_available():
        return "cpu"
    import platform

    mac = platform.mac_ver()[0]
    if mac and int(mac.split(".")[0]) < 15:
        print(f"latent: this Mac runs macOS {mac}; the GPU path needs macOS 15 or later, so this runs on the CPU, several times slower. Update macOS to use the GPU.", file=sys.stderr)
        return "cpu"
    return "mps"


DEV = device()
HALF = torch.float16 if DEV == "mps" else torch.float32  # half precision on the GPU; the CPU draws only in full


# What each part of the gallery page is like, in the media theory the card's texts come from. Each is a likeness:
# the statistics don't do what the theory describes; they give the student a place to argue from.
# Sources: docs/latent-image-reading.md.
PSY = {
    "pixels": "Benjamin: mechanical reproduction strips a picture of its aura, its here and now, and of a negative's prints none is the authentic one (“The Work of Art in the Age of Mechanical Reproduction”, 1935). A screenshot is a copy of a copy; the pixel average is reproduction one step further, a copy of every copy at once.",
    "latent": "Barthes: the studium is the general interest a photograph raises, coded by the viewer's culture (Camera Lucida, 1980). The latent image is the studium of the set: what all of it shares, with nothing in it that pricks. And a photograph says that-has-been: its subject was in front of the lens. No one was ever in front of this one.",
    "trained": "Drawn in the set's own look, copied from no picture in it: in Baudrillard's terms, an image with no relation to any reality, its own simulacrum.",
    "model": [
        "Baudrillard's phases of the image (Simulacra and Simulation, 1981), run through the method: the photograph reflects a reality; the screenshot, cropped, compressed and framed by the app, masks and distorts it; the pixel average masks that there is no one picture behind it; the latent image has no relation to any picture at all. It is a copy without an original, a simulacrum.",
        "Lacan's mirror stage (1949): a child recognises itself in a mirror's whole image while its body feels in pieces, and forms its self on that image of a unity it doesn't have. The saved pictures are a mirror the person recognises themselves in; the latent image is the unified self no single picture shows, and to recognise yourself in it is a misrecognition.",
        "Flusser: a camera is an apparatus with a program, and its pictures are what the program allows (Towards a Philosophy of Photography, 1983). This model learned its program from about two billion pictures from the web, so the latent image can only be a picture that program can draw.",
    ],
    "feed": "If these are saved posts, the person chose them from what the app's recommender offered (Bucher, If...Then, 2018): the set is the person's and the feed's together. The latent image is where the two meet; what a picture brings is where they part.",
    "shots": "Steyerl: a screenshot is a poor image, a copy in motion that loses resolution as it gains reach (“In Defense of the Poor Image”, 2009). The crop cuts each one out of the app's frame; the compression stays in.",
    "axes": "Holmes, on the stereograph: “Form is henceforth divorced from matter” (1859). Each end of an axis is a form with no matter: a way the collection's pictures differ, drawn without any picture.",
    "brings": "Barthes's punctum is the detail that pricks one viewer, by accident; it can't be coded, so no measure finds it. What a picture brings is what the set lacks, which makes it a place to look for one, not the punctum itself.",
}


def pictures(folder: Path) -> list[Path]:
    files = sorted(f for f in folder.iterdir() if f.suffix.lower() in EXT and not f.name.startswith("."))
    if not files:
        sys.exit(f"latent: no pictures in {folder}")
    return files


def open_image(f: Path) -> Image.Image:
    return ImageOps.exif_transpose(Image.open(f)).convert("RGB")


def thumb(im: Image.Image, size: int = 320) -> str:
    im = im.copy()
    im.thumbnail((size, size))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=82)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


# ---------------------------------------------------------------- the model


def encode(files: list[Path], extra: list[Image.Image] = ()) -> tuple[np.ndarray, np.ndarray]:
    """Each picture's 1280-number embedding, and the extra pictures' (the grey one)."""
    from transformers import CLIPVisionModelWithProjection

    try:  # the Pillow one: the default asks for torchvision, which this doesn't install
        from transformers import CLIPImageProcessorPil as CLIPImageProcessor
    except ImportError:
        from transformers import CLIPImageProcessor

    enc = CLIPVisionModelWithProjection.from_pretrained(MODEL / "prior/image_encoder", dtype=HALF).to(DEV).eval()
    proc = CLIPImageProcessor.from_pretrained(MODEL / "prior/image_processor")
    out = []
    t = time.time()
    with torch.no_grad():
        for i in range(0, len(files), 16):
            ims = [open_image(f) for f in files[i : i + 16]]
            px = proc(images=ims, return_tensors="pt").pixel_values.to(DEV, HALF)
            out.append(enc(pixel_values=px).image_embeds.float().cpu().numpy())
            print(f"  encoded {min(i + 16, len(files))}/{len(files)}", flush=True)
        ex = enc(pixel_values=proc(images=list(extra), return_tensors="pt").pixel_values.to(DEV, HALF)).image_embeds.float().cpu().numpy() if extra else np.zeros((0, 1280))
    del enc
    if DEV == "mps":
        torch.mps.empty_cache()
    print(f"  {len(files)} pictures in {time.time() - t:.0f}s", flush=True)
    return np.concatenate(out), ex


def decoder(dtype=HALF, lora: Path | None = None):
    from diffusers import KandinskyV22Pipeline

    pipe = KandinskyV22Pipeline.from_pretrained(MODEL / "decoder", dtype=dtype).to(DEV)
    pipe.set_progress_bar_config(disable=True)
    if lora and lora.exists():
        from peft import LoraConfig, set_peft_model_state_dict
        from safetensors.torch import load_file

        cfg = json.loads((lora.parent / "trained.json").read_text())["lora"]
        pipe.unet.add_adapter(LoraConfig(r=cfg["rank"], lora_alpha=cfg["alpha"], target_modules=cfg["targets"]))
        set_peft_model_state_dict(pipe.unet, {k: v.to(dtype) for k, v in load_file(lora).items()})
    return pipe


def draw(pipe, v: np.ndarray, length: float, grey: np.ndarray, seed: int = 0, size: int = 512) -> Image.Image:
    """The decoder's picture of an embedding, scaled to a typical picture's length (a mean is shorter than any picture's)."""
    v = v / np.linalg.norm(v) * length
    dt = pipe.unet.dtype
    return pipe(
        image_embeds=torch.tensor(v[None], dtype=dt, device=DEV),
        negative_image_embeds=torch.tensor(grey[None], dtype=dt, device=DEV),
        height=size, width=size, num_inference_steps=STEPS, guidance_scale=GUIDANCE,
        generator=torch.Generator("cpu").manual_seed(seed),
    ).images[0]


def taesd():
    from diffusers import AutoencoderTiny

    return AutoencoderTiny.from_pretrained(TAESD, dtype=torch.float32).to(DEV).eval()


def taesd_encode(files: list[Path]) -> np.ndarray:
    """Each picture's TAESD code, 32 x 32 x 4, as one row of 4,096 numbers. Each is cropped to a square first."""
    vae = taesd()
    out = []
    t = time.time()
    with torch.no_grad():
        for i in range(0, len(files), 16):
            x = np.stack([np.asarray(ImageOps.fit(open_image(f), (TAESD_PX, TAESD_PX)), dtype=np.float32) for f in files[i : i + 16]])
            x = torch.tensor(x, device=DEV).permute(0, 3, 1, 2) / 127.5 - 1
            out.append(vae.encode(x).latents.reshape(len(x), -1).cpu().numpy())
            print(f"  encoded {min(i + 16, len(files))}/{len(files)}", flush=True)
    del vae
    print(f"  {len(files)} pictures in {time.time() - t:.0f}s", flush=True)
    return np.concatenate(out)


def taesd_draw(vae, v: np.ndarray) -> Image.Image:
    with torch.no_grad():
        im = vae.decode(torch.tensor(v.reshape(1, 4, TAESD_PX // 8, TAESD_PX // 8), dtype=torch.float32, device=DEV)).sample
    return Image.fromarray(((im[0].permute(1, 2, 0).cpu().numpy() + 1) * 127.5).clip(0, 255).astype(np.uint8))


def model_of(latent: Path) -> str:
    """Which model made a latent folder: kandinsky, or taesd. Folders made before TAESD was built are Kandinsky's."""
    z = np.load(latent / "stats.npz")
    return str(z["model"]) if "model" in z.files else "kandinsky"


def drawer(latent: Path, z, dtype=None):
    """A function from numbers to a picture, for the model that made the latent folder (and its trained decoder, if any)."""
    if model_of(latent) == "taesd":
        vae = taesd()
        return lambda v, seed=0: taesd_draw(vae, v)
    lora = latent / "lora.safetensors"
    pipe = decoder(dtype or (torch.float32 if lora.exists() else HALF), lora if lora.exists() else None)
    length, grey = float(z["length"]), z["grey"]

    def d(v, seed=0):
        with torch.no_grad():
            return draw(pipe, v, length, grey, seed)

    return d


def embed_pictures(latent: Path, files: list[Path]) -> np.ndarray:
    """New pictures in the numbers of the model that made the latent folder."""
    return taesd_encode(files) if model_of(latent) == "taesd" else encode(files)[0]


def only_kandinsky(latent: Path, what: str) -> None:
    if model_of(latent) == "taesd":
        sys.exit(f"latent: {latent.name} was made with TAESD, and {what} is Kandinsky's only. Make it again with Kandinsky (16 GB or more): latent make <name> images/<set>")


# ---------------------------------------------------------------- statistics


def fit(E: np.ndarray, k: int = AXES):
    mean = E.mean(0)
    C = E - mean
    _, S, Vt = np.linalg.svd(C, full_matrices=False)
    sd = S / np.sqrt(max(len(E) - 1, 1))
    share = S**2 / (S**2).sum()
    return mean, Vt[:k], sd[:k], share[:k]


def explained(E: np.ndarray, mean: np.ndarray, V: np.ndarray) -> np.ndarray:
    """For each picture: the share of how it differs from the centre that the axes explain."""
    C = E - mean
    P = C @ V.T @ V
    return 1 - ((C - P) ** 2).sum(1) / np.maximum((C**2).sum(1), 1e-9)


def check(E: np.ndarray, rounds: int = 20) -> dict:
    """Stability across halves, and fit on pictures set aside."""
    rng = np.random.default_rng(0)
    U = E / np.linalg.norm(E, axis=1, keepdims=True)
    centre, axis, aside = [], [], []
    for _ in range(rounds):
        p = rng.permutation(len(U))
        a, b = U[p[: len(U) // 2]], U[p[len(U) // 2 :]]
        ma, Va, _, _ = fit(a, 1)
        mb, Vb, _, _ = fit(b, 1)
        centre.append(float(ma @ mb / np.linalg.norm(ma) / np.linalg.norm(mb)))
        axis.append(float(abs(Va[0] @ Vb[0])))
        q = rng.permutation(len(U))
        te, tr = U[q[: max(1, len(U) // 5)]], U[q[max(1, len(U) // 5) :]]
        m, V, _, _ = fit(tr)
        aside.append(float(explained(te, m, V).mean() / max(explained(tr, m, V).mean(), 1e-9)))
    c = {
        "pictures": len(E),
        "rounds": rounds,
        "centreAcrossHalves": round(float(np.mean(centre)), 3),
        "axis1AcrossHalves": round(float(np.mean(axis)), 3),
        "axis1AcrossHalvesMin": round(float(np.min(axis)), 3),
        "asideFitRatio": round(float(np.mean(aside)), 3),
    }
    c["centreStable"] = c["centreAcrossHalves"] >= 0.95
    c["axesStable"] = c["axis1AcrossHalves"] >= 0.7
    c["asideFits"] = c["asideFitRatio"] >= 0.75
    return c


def pixel_average(files: list[Path], size: int = 512) -> Image.Image:
    acc = np.zeros((size, size, 3))
    for f in files:
        acc += np.asarray(ImageOps.fit(open_image(f), (size, size)), dtype=np.float64)
    return Image.fromarray((acc / len(files)).round().astype(np.uint8))


# ---------------------------------------------------------------- screenshots


def _runs(mask: np.ndarray, min_len: int, gap: int = 0) -> list[tuple[int, int]]:
    """Runs of True at least min_len long, with gaps of up to `gap` False closed first."""
    m = mask.copy()
    if gap:
        idx = np.flatnonzero(m)
        for a, b in zip(idx[:-1], idx[1:]):
            if 1 < b - a <= gap + 1:
                m[a:b] = True
    out, start = [], None
    for i, v in enumerate(list(m) + [False]):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if i - start >= min_len:
                out.append((start, i))
            start = None
    return out


def _content(a: np.ndarray) -> np.ndarray:
    """Per pixel: not the app's background. The background is the commonest colour in the top and bottom strips of the
    screen (the status bar and the app's bar of buttons), which the app draws in one flat colour."""
    h = a.shape[0]
    strip = np.concatenate([a[: max(2, h // 50)].reshape(-1, 3), a[-max(3, h // 33) :].reshape(-1, 3)]).astype(int)
    q = strip // 16
    vals, counts = np.unique(q, axis=0, return_counts=True)
    bg = np.median(strip[(q == vals[counts.argmax()]).all(1)], 0)
    return np.abs(a.astype(int) - bg).max(2) > 6


def crop_screen(im: Image.Image) -> tuple[list[int], str]:
    """The picture in one screenshot of a post, story or reel: (box, how it was found).

    A post shows its picture as a band of rows that are almost all picture, between the
    app's header and its buttons and caption, which are mostly background: the box runs
    from the first such row to the last. A story or
    reel fills the screen, with the app drawn over it: there the box is the middle
    square, which leaves out the name at the top and the caption and reply bar at the
    bottom."""
    W, H = im.size
    k = 360 / W
    a = np.asarray(im.resize((360, max(1, round(H * k)))))
    c = _content(a)
    h = a.shape[0]
    full = np.flatnonzero(c.mean(1) > 0.8)
    if len(full):
        y0, y1 = int(full[0]), int(full[-1]) + 1  # from the first row that is all picture to the last
        if h // 8 <= (y1 - y0) < 0.75 * h:
            cols = _runs(c[y0:y1].mean(0) > 0.5, 360 // 4, gap=6)
            x0, x1 = max(cols, key=lambda r: r[1] - r[0]) if cols else (0, 360)
            return [round(x0 / k), round(y0 / k), round(x1 / k), round(y1 / k)], "post"
    side = min(W, H)
    return [(W - side) // 2, (H - side) // 2, (W - side) // 2 + side, (H - side) // 2 + side], "full screen: the middle square"


HEADER, FOOTER = 0.115, 0.915  # a phone's Photos app draws its title and its bar of buttons over the grid: a row reaching above the first share of the height is left out, and one reaching below the second is kept only if the line under it shows (the bar hides it; Instagram draws no bar over its grid)


def _gaps(a: np.ndarray, axis: int, thin: int) -> list[tuple[int, int]]:
    """The thin lines of one even colour across a grid: along axis 0, columns; along axis 1, rows. A line is even when
    its pixels hardly vary along it (the gap between thumbnails, white or black); a plain area inside a picture can be
    even too, but it is thicker than `thin`, so it isn't taken for a gap."""
    sd = a.std(axis).mean(-1)
    return [(x0, x1) for x0, x1 in _runs(sd < 12, 1) if x1 - x0 <= thin]


def _cells(gaps: list[tuple[int, int]], n: int) -> list[tuple[int, int]]:
    edges = [0] + [x for g in gaps for x in g] + [n]
    return [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2) if edges[i + 1] > edges[i]]


def crop_grid(im: Image.Image) -> list[list[int]]:
    """The thumbnails in a screenshot of a grid (Instagram's Saved grid, or a phone's photo roll): blocks of picture
    between thin lines of one even colour. The columns are found in the middle of the screen, where nothing is drawn
    over the grid; the rows are placed by the grid's pitch, fitted to the lines that run the whole width. Kept: cells as wide as a column, about square or a little taller (Instagram's are 3:4), and
    clear of the Photos app's title and bar. The lines are 1–3 pixels, so the grid is read at the screenshot's own
    size: shrinking it blurs them into the pictures. A zoomed-out view (Years, Months, or many columns) has no lines,
    and gives nothing."""
    W, H = im.size
    k = min(1.0, 2000 / W)
    a = np.asarray(im if k == 1 else im.resize((round(W * k), max(1, round(H * k))))).astype(np.int16)
    h, w = a.shape[:2]
    cols = [c for c in _cells(_gaps(a[int(0.3 * h) : int(0.8 * h)], 0, max(2, w // 80)), w) if c[1] - c[0] >= w // 12]
    if len(cols) < 2:
        return []
    cw = float(np.median([x1 - x0 for x0, x1 in cols]))
    cols = [c for c in cols if abs(c[1] - c[0] - cw) <= 0.06 * cw]
    gap = max(1, round((w - cw * len(cols)) / max(1, len(cols) - 1)))
    # The rows, by the grid's pitch: a dark or plain picture can hide a line or make a false one, so the lines found
    # are only evidence. The pitch is the commonest spacing between them (a column's width plus a line on a phone,
    # taller on Instagram); the phase is the one most lines agree with; every row is then placed by the two.
    starts = [y0 for y0, _ in _gaps(a, 1, max(2, w // 80))]
    even = a.std(1).mean(-1) < 12  # rows of one even colour: the lines, and an app's plain header
    steps = [d - c for c, d in zip(starts, starts[1:]) if cw <= d - c <= 1.45 * cw + 2 * gap]
    if not steps:
        return []
    vals, counts = np.unique(np.round(steps), return_counts=True)
    pitch = float(vals[counts.argmax()])
    best = max(starts, key=lambda c: sum(min((d - c) % pitch, pitch - (d - c) % pitch) <= 2 for d in starts))
    on = [(round((d - best) / pitch), d) for d in starts if min((d - best) % pitch, pitch - (d - best) % pitch) <= 2]
    if len(on) >= 2:  # the pitch to a fraction of a pixel, fitted to the lines that agree
        pitch, best = np.polyfit([i for i, _ in on], [d for _, d in on], 1)
    k0 = -int(best // pitch) - 1
    rows = [(round(best + i * pitch + gap), round(best + (i + 1) * pitch)) for i in range(k0, k0 + int(h / pitch) + 3)]
    boxes = []
    for y0, y1 in rows:
        if y0 < max(0, HEADER * h) or y1 > h or (y1 > FOOTER * h and not any(abs(d - y1) <= 2 for d in starts)):
            continue
        if y0 > gap + 8 and even[y0 - gap - 8 : y0].all():  # its top is under a plain header, not a dark picture's sky: start below the header
            while y0 < y1 and even[y0]:
                y0 += 1
        if not (0.94 <= (y1 - y0) / cw <= 1.4):
            continue
        for x0, x1 in cols:
            boxes.append([round(x0 / k), round(y0 / k), round(x1 / k), round(y1 / k)])
    return boxes


GRID_AT_LEAST = 4  # thumbnails found in a screenshot before it is taken for a grid; fewer, and it is one picture


def crop(folder: Path, out: Path, how: str = "auto") -> None:
    """Each screenshot cut down to its pictures, into out. how: "grid" (every screenshot a grid of thumbnails),
    "single" (one picture each), or "auto": each screenshot looked at on its own, a grid if the lines between
    thumbnails are found in it, else one picture. So a student doesn't have to say which kind they took."""
    files = pictures(folder)
    out.mkdir(parents=True, exist_ok=True)
    made = []
    for f in files:
        im = open_image(f)
        boxes = crop_grid(im) if how != "single" else []
        if how == "grid" or len(boxes) >= GRID_AT_LEAST:
            for j, b in enumerate(boxes):
                name = f"{f.stem}-{j + 1:02d}.png"
                im.crop(b).save(out / name)
                made.append({"file": name, "from": f.name, "box": b, "found": "grid"})
            why = "" if boxes else ": no lines between thumbnails found. A zoomed-out view (Years, Months, or many small columns) has none: zoom in to 3 or 5 columns"
            print(f"  {f.name}: a grid, {len(boxes)} thumbnails{why}", flush=True)
        else:
            b, found = crop_screen(im)
            name = f"{f.stem}.png"
            im.crop(b).save(out / name)
            made.append({"file": name, "from": f.name, "box": b, "found": found})
            print(f"  {f.name}: one picture ({found}) {b[2] - b[0]}×{b[3] - b[1]}", flush=True)
    grids = sum(1 for f in files if any(m["from"] == f.name and m["found"] == "grid" for m in made))
    (out / "crops.json").write_text(json.dumps({"from": str(folder), "how": how, "grid": grids > 0, "grids": grids, "screenshots": len(files), "crops": made}, indent=1) + "\n")
    print(f"  ◂ {len(made)} pictures into {out}: {grids} of {len(files)} screenshots were grids; check them: a picture with large plain areas can be cut short", flush=True)



# ---------------------------------------------------------------- commands


def make(folder: Path, out: Path, model: str = "kandinsky") -> None:
    files = pictures(folder)
    if len(files) < 12:
        sys.exit(f"latent make: {len(files)} pictures; a latent image needs 12 at the least, 30 before it draws its axes, and about 100 for them to hold still")
    out.mkdir(parents=True, exist_ok=True)
    if model == "taesd":
        print(f"  {len(files)} pictures from {folder}; encoder: TAESD (a tiny autoencoder, {TAESD_PX} px, 4,096 numbers a picture), on {DEV}", flush=True)
        E, grey = taesd_encode(files), np.zeros((1, 0))
    else:
        print(f"  {len(files)} pictures from {folder}; encoder: CLIP ViT-bigG/14 (Kandinsky 2.2's), on {DEV}", flush=True)
        E, grey = encode(files, [Image.new("RGB", (224, 224), (128, 128, 128))])
    mean, V, sd, share = fit(E)
    length = float(np.linalg.norm(E, axis=1).mean())
    np.savez(out / "stats.npz", embeddings=E, mean=mean, axes=V, spreads=sd, share=share, length=length, grey=grey[0], model=model)
    (out / "files.json").write_text(json.dumps([f.name for f in files], indent=0) + "\n")
    c = check(E)
    c["axisShares"] = [round(float(s), 3) for s in share]
    (out / "check.json").write_text(json.dumps(c, indent=1) + "\n")
    print(f"  centre across halves {c['centreAcrossHalves']:.3f} (stable at 0.95) · axis 1 across halves {c['axis1AcrossHalves']:.2f} (stable at 0.7) · set-aside fit {c['asideFitRatio']:.2f} of training (fits at 0.75)", flush=True)
    print(f"  the first {AXES} axes hold " + ", ".join(f"{s:.0%}" for s in share) + " of the spread", flush=True)

    pixel_average(files).save(out / "pixel-average.png")
    print("  ◂ pixel-average.png", flush=True)
    paint = drawer(out, np.load(out / "stats.npz"))
    t = time.time()
    # Kandinsky's decoder draws a different picture from each seed; TAESD's draws the same one, so it draws one
    for seed in range(3 if model == "kandinsky" else 1):
        paint(mean, seed).save(out / ("latent.png" if seed == 0 else f"latent-{seed + 1}.png"))
        print(f"  ◂ {'latent.png' if seed == 0 else f'latent-{seed + 1}.png'} ({time.time() - t:.0f}s)", flush=True)
    if model == "taesd":
        paint(np.median(E, axis=0)).save(out / "latent-median.png")
        print("  ◂ latent-median.png: the median of the codes, which a few unlike pictures move less than the mean", flush=True)
    for a in range(SHOWN if len(files) >= AXES_FROM else 0):
        for sign, tag in ((-2, "minus"), (2, "plus")):
            paint(mean + sign * sd[a] * V[a]).save(out / f"axis-{a + 1}-{tag}.png")
        print(f"  ◂ axis-{a + 1}-minus.png, axis-{a + 1}-plus.png", flush=True)
    if len(files) < AXES_FROM:
        print(f"  no axis pictures: {len(files)} pictures is too few for the ways they differ to mean anything ({AXES_FROM} or more draws them)", flush=True)
    C = E - mean
    d = np.linalg.norm(C, axis=1)
    near = [files[i].name for i in np.argsort(d)[:5]]
    ends = {f"axis{a + 1}": {"minus": [files[i].name for i in np.argsort(C @ V[a])[:3]], "plus": [files[i].name for i in np.argsort(C @ V[a])[-3:][::-1]]} for a in range(SHOWN)}
    (out / "latent.json").write_text(json.dumps({"pictures": len(files), "model": model, "nearest": near, "axisEnds": ends, "check": c}, indent=1) + "\n")
    print(f"  nearest the centre: {', '.join(near[:3])}")
    del paint
    if DEV == "mps":
        torch.mps.empty_cache()
    ways(out, folder)


def train(latent: Path, folder: Path, steps: int) -> None:
    only_kandinsky(latent, "training the decoder")
    from diffusers import DDPMScheduler
    from peft import LoraConfig, get_peft_model_state_dict
    from safetensors.torch import save_file

    z = np.load(latent / "stats.npz")
    names = json.loads((latent / "files.json").read_text())
    files = [folder / n for n in names if (folder / n).exists()]
    if len(files) != len(names):
        sys.exit(f"latent train: {latent} was made from {len(names)} pictures; {len(files)} of them are in {folder}")
    E = z["embeddings"]
    pipe = decoder(torch.float32)
    unet, movq = pipe.unet, pipe.movq
    t = time.time()
    lats = []
    with torch.no_grad():
        for f in files:
            x = torch.tensor(np.asarray(ImageOps.fit(open_image(f), (512, 512))), dtype=torch.float32, device=DEV).permute(2, 0, 1)[None] / 127.5 - 1
            lats.append(movq.encode(x).latents.cpu())
    L = torch.cat(lats)
    print(f"  {len(files)} pictures into the decoder's own codes in {time.time() - t:.0f}s", flush=True)
    cfg = {"rank": 8, "alpha": 8, "targets": ["to_k", "to_q", "to_v", "to_out.0"], "lr": 1e-4, "batch": 2}
    unet.requires_grad_(False)
    movq.requires_grad_(False)
    unet.add_adapter(LoraConfig(r=cfg["rank"], lora_alpha=cfg["alpha"], init_lora_weights="gaussian", target_modules=cfg["targets"]))
    params = [p for p in unet.parameters() if p.requires_grad]
    print(f"  training {sum(p.numel() for p in params):,} added weights (LoRA rank {cfg['rank']}) for {steps} steps of {cfg['batch']} pictures", flush=True)
    opt = torch.optim.AdamW(params, lr=cfg["lr"])
    sched = DDPMScheduler.from_pretrained(MODEL / "decoder", subfolder="scheduler")
    Et = torch.tensor(E, dtype=torch.float32)
    rng = np.random.default_rng(0)
    unet.train()
    t = time.time()
    losses, run = [], []
    for s in range(steps):
        idx = rng.choice(len(L), cfg["batch"], replace=False)
        x0, e = L[idx].to(DEV), Et[idx].to(DEV)
        noise = torch.randn_like(x0)
        ts = torch.randint(0, sched.config.num_train_timesteps, (cfg["batch"],), device=DEV)
        pred = unet(sched.add_noise(x0, noise, ts), ts, None, added_cond_kwargs={"image_embeds": e}).sample[:, :4]
        loss = torch.nn.functional.mse_loss(pred, noise)
        loss.backward()
        opt.step()
        opt.zero_grad()
        run.append(loss.item())
        if (s + 1) % 50 == 0 or s + 1 == steps:
            losses.append({"step": s + 1, "loss": round(float(np.mean(run)), 4)})
            run = []
            left = (time.time() - t) / (s + 1) * (steps - s - 1)
            print(f"  step {s + 1}/{steps} · loss {losses[-1]['loss']:.4f} (the last 50) · about {left / 60:.0f} min left", flush=True)
    minutes = (time.time() - t) / 60
    unet.eval()
    save_file({k: v.detach().cpu().contiguous() for k, v in get_peft_model_state_dict(unet).items()}, latent / "lora.safetensors")
    (latent / "trained.json").write_text(json.dumps({"steps": steps, "minutes": round(minutes, 1), "pictures": len(files), "lora": cfg, "losses": losses}, indent=1) + "\n")
    print(f"  ◂ lora.safetensors ({minutes:.0f} min)", flush=True)
    mean, V, sd, length, grey = z["mean"], z["axes"], z["spreads"], float(z["length"]), z["grey"]
    with torch.no_grad():
        draw(pipe, mean, length, grey).save(latent / "latent-trained.png")
        print("  ◂ latent-trained.png: the latent image, drawn by the trained decoder", flush=True)
        if len(files) >= AXES_FROM:
            for a in range(SHOWN):
                for sign, tag in ((-2, "minus"), (2, "plus")):
                    draw(pipe, mean + sign * sd[a] * V[a], length, grey).save(latent / f"axis-{a + 1}-{tag}-trained.png")
            print(f"  ◂ axis-1 … axis-{SHOWN} -trained.png", flush=True)


def gallery(latent: Path, folder: Path, out: Path, brings: int) -> None:
    z = np.load(latent / "stats.npz")
    mean, V, sd, length, grey = z["mean"], z["axes"], z["spreads"], float(z["length"]), z["grey"]
    typical = float(np.linalg.norm(z["embeddings"] - mean, axis=1).mean())
    check_ = json.loads((latent / "check.json").read_text())
    files = pictures(folder)
    out.mkdir(parents=True, exist_ok=True)
    credits = {}
    m = folder / "manifest.json"
    if m.exists():
        credits = {c["file"]: c for c in json.loads(m.read_text()).get("credits", [])}
    E = embed_pictures(latent, files)
    C = E - mean
    coords = C @ V.T / sd
    dist = np.linalg.norm(C, axis=1) / typical
    share = 1 - explained(E, mean, V)
    subject = (E @ mean) / (np.linalg.norm(E, axis=1) * np.linalg.norm(mean))
    items = []
    for i, f in enumerate(files):
        c = credits.get(f.name, {})
        items.append({
            "file": f.name,
            "distance": round(float(dist[i]), 2),
            "axes": [round(float(x), 2) for x in coords[i]],
            "brings": round(float(share[i]), 3),
            "nearInSubject": round(float(subject[i]), 3),
            **{k: c[k] for k in ("title", "author", "license", "url") if c.get(k)},
        })
    # what the pictures that bring most bring: the latent image plus each one's own part (what the axes don't explain)
    trained = latent / "lora.safetensors"
    top = list(np.argsort(-share)[:brings]) if brings else []
    if top:
        paint = drawer(latent, z)
        for i in top:
            resid = C[i] - C[i] @ V.T @ V
            name = f"brings-{Path(files[i].name).stem}.png"
            paint(mean + resid).save(out / name)
            items[i]["bringsPicture"] = name
            print(f"  ◂ {name}: what {files[i].name} brings", flush=True)
    for name in ["latent.png", "latent-median.png", "latent-trained.png", "pixel-average.png"] + [f"axis-{a + 1}-{s}{t}.png" for a in range(SHOWN) for s in ("minus", "plus") for t in ("", "-trained")]:
        if (latent / name).exists():
            (out / name).write_bytes((latent / name).read_bytes())
    (out / "latent.json").write_text(json.dumps({"latent": latent.name, "folder": folder.name, "axes": AXES, "check": check_, "pictures": sorted(items, key=lambda x: x["distance"])}, indent=1) + "\n")
    write_html(out / "gallery.html", items, files, latent, out, folder, check_)
    print(f"  {len(items)} pictures: nearest {min(dist):.2f}, furthest {max(dist):.2f} spreads from the centre (1 is typical of {latent.name})")
    print(f"  wrote {out}/gallery.html, latent.json")


# Any picture on a gallery page opens large when clicked, and a second click closes it. The helper serves these pages
# with scripts off, so it is done with a hidden checkbox and CSS alone. The drawn pictures are kept at their full size
# (512 px from Kandinsky, 256 px from TAESD) and the set's own photos at 640 px, for this.
ZOOM_CSS = ".z{display:contents;cursor:zoom-in}.z input{display:none}.z input:checked+img{position:fixed;inset:0;z-index:9;width:100vw!important;height:100vh!important;max-width:none;padding:1.5rem;box-sizing:border-box;object-fit:contain;background:rgba(17,17,17,.94);border:0;cursor:zoom-out}"


def zoomable(page: str) -> str:
    """Every picture on a page, made to open large on a click (ZOOM_CSS)."""
    page = re.sub(r"(<img [^>]*>)", r'<label class="z"><input type="checkbox">\1</label>', page)
    return page.replace("</style>", ZOOM_CSS + "\n</style>", 1)


def write_html(path: Path, items: list[dict], files: list[Path], latent: Path, out: Path, folder: Path, check_: dict) -> None:
    e = html.escape

    def img(name: str, alt: str) -> str:
        p = out / name
        return f'<img src="{thumb(Image.open(p), 512)}" alt="{e(alt)}">' if p.exists() else ""

    trained = (out / "latent-trained.png").exists()
    how = (
        f"in TAESD's codes (a tiny autoencoder: {TAESD_PX} px, 4,096 numbers a picture, about where light and colour fall), decoded by TAESD, so it is a soft blur rather than a picture"
        if model_of(latent) == "taesd"
        else "as a large picture encoder measures them (CLIP ViT-bigG/14), decoded into a picture by Kandinsky 2.2"
    )
    head = [f'<figure>{img("latent.png", "the latent image")}<figcaption><b>the latent image</b> the centre of {e(latent.name)}, decoded. {PSY["latent"]}</figcaption></figure>']
    if trained:
        head.append(f'<figure>{img("latent-trained.png", "the latent image, trained decoder")}<figcaption><b>drawn by the trained decoder</b> the same centre, by a decoder that learned the collection. {PSY["trained"]}</figcaption></figure>')
    if (out / "latent-median.png").exists():
        head.append(f'<figure>{img("latent-median.png", "the median of the codes")}<figcaption><b>the median</b> the median of the codes, decoded: a few unlike pictures move it less than the mean.</figcaption></figure>')
    head.append(f'<figure>{img("pixel-average.png", "pixel average")}<figcaption><b>pixel average</b> every pixel averaged: the baseline. {PSY["pixels"]}</figcaption></figure>')
    t = "-trained" if trained else ""
    axes = "".join(
        f'<div class="ax"><span>axis {a + 1} · {check_["axisShares"][a]:.0%} of the spread</span>{img(f"axis-{a + 1}-minus{t}.png", f"axis {a + 1}, minus")}{img(f"axis-{a + 1}-plus{t}.png", f"axis {a + 1}, plus")}<span>− 2 spreads · + 2 spreads</span></div>'
        for a in range(SHOWN)
    )
    has_axes = (out / "axis-1-minus.png").exists()
    axes_part = (
        f'<h2>the axes: the main ways the collection\'s pictures differ, each decoded at two spreads either side of the centre</h2><p>{PSY["axes"]}</p><div class="axes">{axes}</div>'
        if has_axes
        else f'<h2>no axes</h2><p>{check_["pictures"]} pictures is too few for the ways they differ to mean anything: the axes are drawn from {AXES_FROM} pictures. The bars below are a sketch.</p>'
    )
    shots = (folder / "crops.json").exists()
    psy = "".join(f"<li>{x}</li>" for x in PSY["model"] + ([PSY["shots"], PSY["feed"]] if shots else []))
    by = {f.name: f for f in files}
    cards = []
    for i in sorted(items, key=lambda x: x["distance"]):
        bars = "".join(f'<i title="axis {k + 1}: {v:+.1f}"><u style="left:{50 + max(-50, min(50, v * 16.7)):.0f}%"></u></i>' for k, v in enumerate(i["axes"]))
        credit = " · ".join(x for x in [i.get("title", ""), i.get("author", ""), i.get("license", "")] if x)
        bring = f'<span class="r">what it brings:</span>{img(i["bringsPicture"], "what it brings")}' if i.get("bringsPicture") else ""
        cards.append(
            f'<figure><img src="{thumb(open_image(by[i["file"]]), 640)}" alt="{e(i.get("title", i["file"]))}"><figcaption>'
            f'<b>{i["distance"]:.2f}</b><span class="c">spreads from the centre</span>'
            f'<span class="c">brings {i["brings"]:.0%} · near in subject {i["nearInSubject"]:.2f}</span>'
            f'<span class="bars">{bars}</span><span class="c">axes 1–{AXES}: {" ".join(f"{v:+.1f}" for v in i["axes"])}</span>{bring}'
            f'<span class="f">{e(i["file"])}{" · " + e(credit) if credit else ""}</span></figcaption></figure>'
        )
    stable = "stable" if check_["centreStable"] else "not stable: too few pictures, or too mixed"
    axes_ok = "" if check_["axesStable"] or check_["pictures"] < AXES_FROM else f' Axis 1 changes with the half ({check_["axis1AcrossHalves"]:.2f}; stable at 0.7): read the axes as a sketch until the collection has about 100 pictures.'
    path.write_text(zoomable(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>latent image · {e(folder.name)}</title>
<style>
body{{font:0.875rem/1.45 ui-monospace,Menlo,monospace;background:#111;color:#ddd;margin:1.5rem}}
ul{{color:#999;max-width:60rem;padding-left:1.25rem;margin:.25rem 0}} li{{margin:.25rem 0}}
h1,h2{{font-size:1rem;font-weight:500;color:#5CF25C;margin:1.25rem 0 .5rem}} p{{margin:.25rem 0;color:#999;max-width:60rem}}
.top{{display:flex;flex-wrap:wrap;gap:1rem}} .top figure{{width:20rem}} .axes{{display:flex;flex-wrap:wrap;gap:1.5rem}}
.ax{{display:grid;grid-template-columns:10rem 10rem;gap:.25rem}} .ax span{{grid-column:1/3;color:#999}} .ax img{{width:10rem}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:1rem;margin-top:1rem}}
figure{{margin:0;background:#1a1a1a;border:1px solid #2a2a2a}} img{{width:100%;aspect-ratio:1;object-fit:cover;display:block}}
figcaption{{padding:.5rem .625rem;display:flex;flex-wrap:wrap;gap:.25rem .5rem}} b{{color:#5CF25C;font-weight:500}}
.c{{color:#999}} .r{{flex-basis:100%;color:#ccc}} .f{{flex-basis:100%;color:#777;font-size:.75rem}}
.bars{{flex-basis:100%;display:grid;grid-template-columns:repeat({AXES},1fr);gap:.25rem}} .bars i{{position:relative;height:.5rem;background:#2a2a2a}}
.bars u{{position:absolute;top:0;width:.25rem;height:.5rem;background:#5CF25C;margin-left:-.125rem}}
</style></head><body>
<h1>the latent image of {e(latent.name)} · {len(items)} pictures from {e(folder.name)} measured against it</h1>
<p>The latent image is the centre of the collection's pictures {how}. It is a mean of copies: no single picture shows it. The centre is {stable} across halves of the collection ({check_["centreAcrossHalves"]:.3f}; stable at 0.95).{axes_ok}</p>
<div class="top">{"".join(head)}</div>
<h2>what media theory says it is like</h2>
<ul>{psy}</ul>
{axes_part}
<h2>the pictures, nearest the centre first</h2>
<p>Distance is in the collection's own spreads: 1 is a typical picture of it. The bars are each picture's place on axes 1–{AXES} (centre line 0, ends ±3). "Brings" is the share of how a picture differs from the centre that the axes don't explain: high means it brings something the collection mostly lacks. "Near in subject" is the cosine between the picture and the centre (1 is the same direction). {PSY["brings"]}</p>
<main>{"".join(cards)}</main></body></html>
"""))


# ---------------------------------------------------------------- the example: a made-up person's photo roll


PRIOR = Path("workspace/tools/kandinsky-prior")
# One made-up person's camera roll: a city by the sea, a cat, coffee, cooking, concerts, a few trips. Things come back,
# as they do in a real roll, so the centre has something to lean toward. No faces: no one is made up who could be mistaken for someone.
EXAMPLE_STYLE = "a casual phone photo, natural light, slightly grainy, snapshot"
EXAMPLE = [
    "a cup of coffee on a small cafe table by a window",
    "a grey cat asleep on a sofa cushion",
    "the sea at sunset from a stony beach",
    "a bowl of pasta with tomato sauce on a kitchen counter",
    "a city street at night with neon signs and wet pavement",
    "a concert stage with blue and purple lights seen from the crowd",
    "a grey cat sitting on a windowsill looking out",
    "a flat white with latte art, seen from above",
    "waves breaking on a sea wall on a cloudy day",
    "a houseplant in a terracotta pot on a windowsill",
    "a pile of second-hand books on a wooden floor",
    "a train window with fields passing by",
    "a bowl of ramen with an egg, seen from above",
    "a harbour with small fishing boats in the morning",
    "a grey cat in a cardboard box",
    "a vinyl record player with a record spinning",
    "a snowy street with parked cars in the evening",
    "a croissant and a coffee on a paper napkin",
    "a cathedral ceiling seen from below",
    "a bunch of tulips in a glass jar on a table",
    "a lighthouse on a rocky point under a pink sky",
    "a crowded bar with warm lights, blurred",
    "a homemade loaf of bread on a cutting board",
    "a mountain lake with pine trees and still water",
    "a grey cat's paws on a laptop keyboard",
    "an empty beach in winter with footprints in the sand",
    "a market stall full of lemons and oranges",
    "a bicycle leaning against a painted wall",
    "a guitar on a bed next to a notebook",
    "a cup of coffee and an open book on a bed",
    "rain on a bus window at night with city lights",
    "a plate of dumplings on a wooden table",
    "a sunset over rooftops from a balcony",
    "a festival crowd at dusk with stage lights in the distance",
    "a grey cat stretched out in a patch of sunlight",
    "a pier stretching into a calm sea at dawn",
    "a shelf of spices and jars in a small kitchen",
    "a museum room with large paintings and a bench",
    "fog over the sea from a cliff path",
    "a pizza in a cardboard box on a coffee table",
    "a forest path with autumn leaves",
    "an iced coffee on a sunny outdoor table",
    "a ferry crossing a bay on a bright day",
    "a candle and a teapot on a windowsill at night",
    "a grey cat curled up on a knitted blanket",
]


def prior_pipe():
    from diffusers import KandinskyV22PriorPipeline
    from transformers import CLIPVisionModelWithProjection

    try:
        from transformers import CLIPImageProcessorPil as CLIPImageProcessor
    except ImportError:
        from transformers import CLIPImageProcessor
    if not (PRIOR / "prior/prior/diffusion_pytorch_model.safetensors").exists():
        sys.exit("latent example: drawing from words needs Kandinsky's prior: model get kandinsky-prior (6.9 GB, Apache 2.0)")
    enc = CLIPVisionModelWithProjection.from_pretrained(MODEL / "prior/image_encoder", dtype=HALF)
    proc = CLIPImageProcessor.from_pretrained(MODEL / "prior/image_processor")
    pipe = KandinskyV22PriorPipeline.from_pretrained(PRIOR / "prior", image_encoder=enc, image_processor=proc, dtype=HALF).to(DEV)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def roll_screens(ims: list[Image.Image]) -> list[Image.Image]:
    """The pictures laid out as screenshots of a phone's photo roll: 1179 × 2556, three columns, thin white lines, a title and a bar."""
    from PIL import ImageDraw

    w, h, gap, cols, rows = 1179, 2556, 3, 3, 5
    side = (w - gap * (cols - 1)) // cols
    top = 300
    screens = []
    for s in range(0, len(ims), cols * rows):
        sc = Image.new("RGB", (w, h), (255, 255, 255))
        d = ImageDraw.Draw(sc)
        d.rectangle([0, 0, w, top - 6], fill=(250, 250, 250))
        d.text((48, 150), "Recents", fill=(0, 0, 0), font_size=72)
        for k, im in enumerate(ims[s : s + cols * rows]):
            r, c = divmod(k, cols)
            sc.paste(ImageOps.fit(im, (side, side)), (c * (side + gap), top + r * (side + gap)))
        d.rectangle([0, int(h * 0.915), w, h], fill=(245, 245, 245))
        d.text((w // 2 - 220, int(h * 0.94)), "Library     For You     Albums", fill=(120, 120, 120), font_size=44)
        screens.append(sc)
    return screens


def example(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    t = time.time()
    pipe = prior_pipe()
    embeds = []
    with torch.no_grad():
        for i, p in enumerate(EXAMPLE):
            o = pipe(f"{p}, {EXAMPLE_STYLE}", guidance_scale=4.0, num_inference_steps=25, generator=torch.Generator("cpu").manual_seed(i))
            embeds.append((o.image_embeds.float().cpu(), o.negative_image_embeds.float().cpu()))
    del pipe
    if DEV == "mps":
        torch.mps.empty_cache()
    print(f"  {len(EXAMPLE)} prompts into Kandinsky's numbers by the prior in {time.time() - t:.0f}s", flush=True)
    dec = decoder()
    dt = dec.unet.dtype
    ims = []
    for i, (e, n) in enumerate(embeds):
        t = time.time()
        with torch.no_grad():
            ims.append(dec(image_embeds=e.to(DEV, dt), negative_image_embeds=n.to(DEV, dt), height=512, width=512, num_inference_steps=STEPS, guidance_scale=4.0, generator=torch.Generator("cpu").manual_seed(i)).images[0])
        print(f"  drawn {i + 1}/{len(EXAMPLE)}: {EXAMPLE[i]} ({time.time() - t:.0f}s)", flush=True)
    for k, sc in enumerate(roll_screens(ims)):
        sc.save(out / f"roll-{k + 1}.png")
        print(f"  ◂ roll-{k + 1}.png: a photo roll screenshot, 15 pictures", flush=True)
    (out / "example.json").write_text(json.dumps({"style": EXAMPLE_STYLE, "prompts": EXAMPLE, "screens": (len(ims) + 14) // 15}, indent=1) + "\n")


# ---------------------------------------------------------------- more ways to make the picture


COMPOSITE = 10  # the composite: the pixel average of the pictures nearest the centre


def ways(latent: Path, folder: Path) -> None:
    """Two more pictures of the set beside the drawing and the pixel average: the composite of the pictures
    nearest the centre (as Galton composited faces), and the average in the decoder's own codes (MoVQ), decoded."""
    z = np.load(latent / "stats.npz")
    names = json.loads((latent / "files.json").read_text())
    files = [folder / n for n in names]
    C = z["embeddings"] - z["mean"]
    near = [files[i] for i in np.argsort(np.linalg.norm(C, axis=1))[:COMPOSITE]]
    pixel_average(near).save(latent / "composite.png")
    print(f"  ◂ composite.png: the pixel average of the {len(near)} pictures nearest the centre", flush=True)
    if model_of(latent) == "taesd":
        print("  no codes-average.png: with TAESD the latent image is already the average of the codes, decoded", flush=True)
        return
    pipe = decoder(torch.float32)
    t = time.time()
    with torch.no_grad():
        acc = None
        for f in files:
            x = torch.tensor(np.asarray(ImageOps.fit(open_image(f), (512, 512))), dtype=torch.float32, device=DEV).permute(2, 0, 1)[None] / 127.5 - 1
            code = pipe.movq.encode(x).latents
            acc = code if acc is None else acc + code
        im = pipe.movq.decode(acc / len(files), force_not_quantize=True).sample
    a = ((im[0].permute(1, 2, 0).float().cpu().numpy() + 1) * 127.5).clip(0, 255).astype(np.uint8)
    Image.fromarray(a).save(latent / "codes-average.png")
    print(f"  ◂ codes-average.png: every picture in the decoder's own codes, averaged and decoded ({time.time() - t:.0f}s)", flush=True)


# ---------------------------------------------------------------- themes: what recurs in the set

# Words the text encoder can name a theme with: the things a photo roll or a feed holds. Each is read as "a photo of …".
VOCAB = """cat dog bird horse animal pet flower plant tree forest leaves garden park field grass meadow mountain lake river sea ocean
beach wave sand rock cliff island harbour boat ship ferry pier lighthouse sky cloud sunset sunrise night moon star rain snow fog
city street building skyscraper house window door room bedroom kitchen living-room bathroom office desk table chair sofa bed
bookshelf book library museum painting sculpture gallery church cathedral temple bridge road car bus train station airport
plane bicycle motorcycle crowd concert stage festival party bar restaurant cafe coffee tea wine beer cocktail food meal breakfast
bread cake dessert pizza pasta noodles ramen sushi dumplings salad fruit vegetables market shop clothes shoes fashion mirror
selfie face portrait person people friends family child baby wedding birthday candle christmas holiday travel hotel pool
football football-pitch stadium sport tennis basketball running gym yoga swimming skiing hiking camping tent fire screen
phone laptop computer television film cinema camera photograph poster sign text meme screenshot drawing sketch illustration
cartoon comic diagram map chart document receipt record vinyl guitar piano music dancer dance theatre art graffiti wall
architecture interior light shadow reflection neon colour black-and-white dark bright vintage close-up landscape still-life""".split()


def text_encoder():
    from transformers import CLIPTextModelWithProjection, CLIPTokenizer

    if not (PRIOR / "prior/text_encoder/model.safetensors").exists():
        return None
    enc = CLIPTextModelWithProjection.from_pretrained(PRIOR / "prior/text_encoder", dtype=HALF).to(DEV).eval()
    tok = CLIPTokenizer.from_pretrained(PRIOR / "prior/tokenizer")
    return enc, tok


def vocab_vectors(te) -> np.ndarray:
    enc, tok = te
    out = []
    with torch.no_grad():
        for i in range(0, len(VOCAB), 64):
            ids = tok([f"a photo of {w.replace('-', ' ')}" for w in VOCAB[i : i + 64]], padding="max_length", max_length=77, truncation=True, return_tensors="pt").to(DEV)
            out.append(enc(**ids).text_embeds.float().cpu().numpy())
    T = np.concatenate(out)
    return T / np.linalg.norm(T, axis=1, keepdims=True)


def unit(v: np.ndarray) -> np.ndarray:
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def kmeans(U: np.ndarray, k: int, rounds: int = 20) -> np.ndarray:
    """k groups of unit vectors by cosine, from the best of a few starts (k-means++)."""
    best, best_in = None, -1.0
    for seed in range(8):
        rng = np.random.default_rng(seed)
        cent = [U[rng.integers(len(U))]]
        for _ in range(k - 1):
            d = np.clip(1 - np.max(U @ np.array(cent).T, axis=1), 0, None).astype(np.float64)
            cent.append(U[rng.choice(len(U), p=d / d.sum()) if d.sum() > 0 else rng.integers(len(U))])
        cent = np.array(cent)
        for _ in range(rounds):
            lab = np.argmax(U @ cent.T, axis=1)
            cent = np.array([unit(U[lab == j].mean(0)) if (lab == j).any() else cent[j] for j in range(k)])
        inside = float(np.mean(np.sum(U * cent[lab], axis=1)))
        if inside > best_in:
            best, best_in = lab, inside
    return best


def silhouette(U: np.ndarray, lab: np.ndarray) -> float:
    D = 1 - U @ U.T
    s = []
    for i in range(len(U)):
        same = lab == lab[i]
        if same.sum() < 2:
            s.append(0.0)
            continue
        a = D[i, same].sum() / (same.sum() - 1)
        b = min(D[i, lab == j].mean() for j in set(lab.tolist()) if j != lab[i])
        s.append((b - a) / max(a, b))
    return float(np.mean(s))


def themes(latent: Path, folder: Path, k: int | None) -> None:
    """The set's recurring subjects: its pictures sorted into groups by the encoder's numbers (k-means, cosine);
    for each group, its pictures' pixel composite, its centre drawn, and words for it from the text encoder."""
    z = np.load(latent / "stats.npz")
    E, length, grey = z["embeddings"], float(z["length"]), z["grey"]
    names = json.loads((latent / "files.json").read_text())
    files = [folder / n for n in names]
    U = unit(E)
    if k is None:
        tries = {j: kmeans(U, j) for j in range(2, max(3, min(8, len(U) // 5) + 1))}
        scores = {j: silhouette(U, lab) for j, lab in tries.items()}
        k = max(scores, key=scores.get)
        print("  how well the set splits (silhouette, higher is clearer): " + ", ".join(f"{j} themes {s:.2f}" for j, s in scores.items()), flush=True)
        lab = tries[k]
    else:
        lab = kmeans(U, k)
    groups = sorted(range(k), key=lambda j: -(lab == j).sum())
    # words are read in Kandinsky's numbers; TAESD's are about light and colour, so its themes have none
    te = text_encoder() if model_of(latent) == "kandinsky" else None
    T = vocab_vectors(te) if te else None
    if te:
        del te
    out = latent / "themes"
    out.mkdir(exist_ok=True)
    paint = drawer(latent, z)
    setU = unit(U.mean(0))
    made = []
    for n, j in enumerate(groups, start=1):
        idx = np.where(lab == j)[0]
        centre = unit(U[idx].mean(0))
        idx = idx[np.argsort(-(U[idx] @ centre))]
        pixel_average([files[i] for i in idx]).save(out / f"theme-{n}-composite.png")
        paint(E[idx].mean(0)).save(out / f"theme-{n}-drawn.png")
        # words that name this theme more than they name the set as a whole
        words = [VOCAB[w].replace("-", " ") for w in np.argsort(-(T @ centre - 0.5 * (T @ setU)))[:4]] if T is not None else []
        made.append({"n": n, "pictures": [int(i) + 1 for i in idx], "files": [names[i] for i in idx], "size": len(idx), "words": words, "composite": rel(out / f"theme-{n}-composite.png"), "drawn": rel(out / f"theme-{n}-drawn.png")})
        print(f"  ◂ theme {n}: {len(idx)} pictures{' · ' + ', '.join(words) if words else ''}", flush=True)
    set_words = [VOCAB[w].replace("-", " ") for w in np.argsort(-(T @ setU))[:5]] if T is not None else []
    (out / "themes.json").write_text(json.dumps({"themes": made, "words": set_words, "k": k, "byText": T is not None}, indent=1) + "\n")
    if T is None and model_of(latent) == "taesd":
        print("  no words: TAESD's numbers are about light and colour, and words are read in Kandinsky's", flush=True)
    elif T is None:
        print("  no words: they need Kandinsky's prior, whose text encoder reads them (model get kandinsky-prior)", flush=True)
    else:
        print(f"  the set's own words: {', '.join(set_words)}", flush=True)


# ---------------------------------------------------------------- the walk: an animation out from the centre


def slerp(a: np.ndarray, b: np.ndarray, t: float) -> np.ndarray:
    a, b = unit(a), unit(b)
    om = np.arccos(np.clip(a @ b, -1, 1))
    return a if om < 1e-6 else (np.sin((1 - t) * om) * a + np.sin(t * om) * b) / np.sin(om)


def walk(latent: Path, to: str, frames: int) -> None:
    """Frames drawn along the way from the latent image to a target, as one looping animation (animated WebP):
    theme-N (a recurring subject's centre), picture-N (one picture), words (the set's own words, from themes),
    or a sentence (through Kandinsky's prior, which turns words into the encoder's numbers)."""
    z = np.load(latent / "stats.npz")
    E, mean, length, grey = z["embeddings"], z["mean"], float(z["length"]), z["grey"]
    if m := re.fullmatch(r"theme-(\d+)", to):
        th = json.loads((latent / "themes" / "themes.json").read_text())["themes"]
        target = E[[p - 1 for p in th[int(m[1]) - 1]["pictures"]]].mean(0)
        what = f"theme {m[1]}"
    elif m := re.fullmatch(r"picture-(\d+)", to):
        target = E[int(m[1]) - 1]
        what = f"picture {m[1]}"
    else:
        only_kandinsky(latent, "a walk to words or a sentence")
        sentence = to
        if to == "words":
            w = json.loads((latent / "themes" / "themes.json").read_text())["words"]
            if not w:
                sys.exit("latent walk: the set has no words yet; they need Kandinsky's prior (model get kandinsky-prior), then latent themes")
            sentence = "a photo of " + ", ".join(w)
        pipe = prior_pipe()
        with torch.no_grad():
            target = pipe(sentence, guidance_scale=4.0, num_inference_steps=25, generator=torch.Generator("cpu").manual_seed(0)).image_embeds[0].float().cpu().numpy()
        del pipe
        if DEV == "mps":
            torch.mps.empty_cache()
        what = f'"{sentence}"'
    slug = re.sub(r"[^a-z0-9]+", "-", to.lower()).strip("-")[:48] or "walk"
    out = latent / "walks"
    (out / slug).mkdir(parents=True, exist_ok=True)
    lora = latent / "lora.safetensors"
    paint = drawer(latent, z)
    taesd_ = model_of(latent) == "taesd"
    t0 = time.time()
    ims = []
    with torch.no_grad():
        for i in range(frames):
            t = i / (frames - 1)
            # the same noise every frame, so only the numbers change and the picture moves rather than flickers;
            # TAESD's codes are a picture's own numbers, so the way there is a straight line, not an arc
            im = paint((1 - t) * mean + t * target if taesd_ else slerp(mean, target, t), 0)
            im.save(out / slug / f"{i + 1:03d}.png")
            ims.append(im.resize((384, 384)))
            print(f"  frame {i + 1}/{frames} ({time.time() - t0:.0f}s)", flush=True)
    # out and back, as a loop; the ends held a moment
    seq = [ims[0]] * 4 + ims + [ims[-1]] * 6 + ims[::-1]
    seq[0].save(out / f"{slug}.webp", save_all=True, append_images=seq[1:], duration=120, loop=0, quality=80)
    (out / f"{slug}.json").write_text(json.dumps({"to": to, "what": what, "frames": frames, "trained": lora.exists(), "animation": rel(out / f"{slug}.webp")}, indent=1) + "\n")
    print(f"  ◂ walks/{slug}.webp: {frames} frames from the latent image to {what}, out and back", flush=True)


# ---------------------------------------------------------------- the room


OLLAMA = os.environ.get("OLLAMA_HOST_URL", "http://127.0.0.1:11434").rstrip("/")
# The lines the room sets beside a visitor's latent image; for each, the passages of the chosen texts nearest it.
ROOM_LINES = {
    "mirror": PSY["model"][1],
    "studium": PSY["latent"],
    "punctum": PSY["brings"],
    "simulacrum": PSY["model"][0],
    "trained": PSY["trained"],
}
# a wiki page's markup, left out of the passages
MARKUP = re.compile(r"\{\{.*?\}\}|\[\[|\]\]|'{2,3}|</?\w+[^>]*>|={2,}[^=\n]*={2,}", re.S)


def rel(p: Path) -> str:
    """A path as the app's workspace file API takes it: without workspace/."""
    s = str(p)
    return s[len("workspace/") :] if s.startswith("workspace/") else s


def embed(texts: list[str], model: str) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 32):
        req = urllib.request.Request(f"{OLLAMA}/api/embed", json.dumps({"model": model, "input": texts[i : i + 32]}).encode(), {"content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=600) as r:
            out += json.loads(r.read())["embeddings"]
    a = np.array(out, dtype=np.float32)
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)


def passages_of(raw: Path) -> list[str]:
    """A raw text's passages: its chunks, cut at sentences into pieces a visitor can read standing (about 450 characters)."""
    out = []
    for line in (raw / "chunks.jsonl").read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        cur = ""
        for sent in re.split(r"(?<=[.!?])\s+", " ".join(MARKUP.sub("", json.loads(line)["text"]).split())):
            if len(cur) + len(sent) > 450 and cur:
                out.append(cur.strip())
                cur = ""
            cur += sent + " "
        if cur.strip():
            out.append(cur.strip())
    return [p for p in out if len(p) >= 120]


def room(latent: Path, folder: Path, texts: list[Path], model: str) -> None:
    z = np.load(latent / "stats.npz")
    E, mean, V = z["embeddings"], z["mean"], z["axes"]
    names = json.loads((latent / "files.json").read_text())
    C = E - mean
    typical = float(np.linalg.norm(C, axis=1).mean())
    dist = np.linalg.norm(C, axis=1) / typical
    brings = 1 - explained(E, mean, V)
    pics = [{"n": i + 1, "file": rel(folder / f), "distance": round(float(dist[i]), 2), "brings": round(float(brings[i]), 3)} for i, f in enumerate(names)]
    rows, about = [], []
    for t in texts:
        if not (t / "chunks.jsonl").exists():
            sys.exit(f"latent room: no text in {t}; bring it in first with data raw")
        m = json.loads((t / "manifest.json").read_text()) if (t / "manifest.json").exists() else {}
        ps = passages_of(t)
        rows += [{"from": t.name, "text": p} for p in ps]
        about.append({"name": t.name, "about": m.get("about", t.name), "license": m.get("license", ""), "private": bool(m.get("private")), "passages": len(ps)})
        print(f"  {t.name}: {len(ps)} passages", flush=True)
    passages: dict[str, list[dict]] = {}
    if rows:
        t0 = time.time()
        try:
            P = embed([f"search_document: {r['text']}" for r in rows], model)
            Q = embed([f"search_query: {ROOM_LINES[k]}" for k in ROOM_LINES], model)
        except Exception as err:  # noqa: BLE001
            sys.exit(f"latent room: {model} in Ollama didn't answer ({err}); is Ollama running, and has it {model}? ollama pull {model}")
        print(f"  {len(rows)} passages measured by {model} in {time.time() - t0:.0f}s", flush=True)
        for k, q in zip(ROOM_LINES, Q):
            order = np.argsort(-(P @ q))
            # the nearest passage, then the nearest from another text, so one text doesn't speak for all of them
            first = rows[order[0]]
            other = next((rows[i] for i in order[1:] if rows[i]["from"] != first["from"]), None)
            passages[k] = [first] + ([other] if other else [])
    trained = (latent / "latent-trained.png").exists()
    out = latent / "room"
    out.mkdir(exist_ok=True)
    (out / "room.json").write_text(json.dumps({
        "latent": latent.name,
        "set": folder.name,
        "image": rel(latent / ("latent-trained.png" if trained else "latent.png")),
        "trained": trained,
        "check": json.loads((latent / "check.json").read_text()),
        "pictures": pics,
        "lines": ROOM_LINES,
        "texts": about,
        "embed": model if rows else None,
        "passages": passages,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"  ◂ {out}/room.json: {len(pics)} pictures, {len(about)} texts, {len(rows)} passages", flush=True)


def respond(latent: Path, picks: list[int]) -> None:
    out = latent / "room"
    key = "-".join(str(n) for n in sorted(set(picks)))
    resp = out / "responses"
    resp.mkdir(parents=True, exist_ok=True)
    if (resp / f"{key}.json").exists():
        (out / "latest.json").write_text(json.dumps({"response": rel(resp / f"{key}.json")}) + "\n")
        print(f"  pictures {key.replace('-', ', ')}: drawn before; shown at once", flush=True)
        return
    z = np.load(latent / "stats.npz")
    E, mean, length, grey = z["embeddings"], z["mean"], float(z["length"]), z["grey"]
    idx = [n - 1 for n in sorted(set(picks))]
    if not idx or min(idx) < 0 or max(idx) >= len(E):
        sys.exit(f"latent respond: the pictures are numbered 1 to {len(E)}")
    m = E[idx].mean(0)
    typical = float(np.linalg.norm(E - mean, axis=1).mean())
    d = float(np.linalg.norm(m - mean)) / typical
    # how near, against 500 random choices of as many pictures: a mean of a few pictures is near the centre by chance alone
    rng = np.random.default_rng(0)
    rand = np.array([np.linalg.norm(E[rng.choice(len(E), len(idx), replace=False)].mean(0) - mean) / typical for _ in range(500)])
    nearer = float((rand > d).mean())
    lora = latent / "lora.safetensors"
    t = time.time()
    paint = drawer(latent, z)
    print(f"  the decoder loaded in {time.time() - t:.0f}s{', trained on the set' if lora.exists() else ''}", flush=True)
    made = []
    with torch.no_grad():
        for seed in range(2 if model_of(latent) == "kandinsky" else 1):
            name = f"{key}-{seed + 1}.png"
            paint(m, seed).save(resp / name)
            made.append(rel(resp / name))
            print(f"  ◂ {name} ({time.time() - t:.0f}s)", flush=True)
    lines = ["mirror", "studium" if nearer >= 0.5 else "punctum"] + (["trained"] if lora.exists() else ["simulacrum"])
    (resp / f"{key}.json").write_text(json.dumps({
        "pictures": [n + 1 for n in idx],
        "distance": round(d, 2),
        "nearer": round(nearer, 2),
        "drawn": made,
        "trained": lora.exists(),
        "lines": lines,
        "created": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }, indent=1) + "\n")
    (out / "latest.json").write_text(json.dumps({"response": rel(resp / f"{key}.json")}) + "\n")
    print(f"  their centre is {d:.2f} spreads from the set's: nearer than {nearer:.0%} of random choices of {len(idx)}", flush=True)


def main(argv: list[str]) -> None:
    def opt(name: str, default: int) -> int:
        return int(argv[argv.index(name) + 1]) if name in argv else default

    pos = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or not argv[i - 1].startswith("--"))]
    if len(pos) == 3 and pos[0] == "make":
        model = argv[argv.index("--with") + 1] if "--with" in argv else "kandinsky"
        if model not in ("kandinsky", "taesd"):
            sys.exit("latent make: --with kandinsky or --with taesd")
        make(Path(pos[1]), Path(pos[2]), model)
    elif len(pos) == 3 and pos[0] == "train":
        train(Path(pos[1]), Path(pos[2]), opt("--steps", 800))
    elif len(pos) == 2 and pos[0] == "example":
        example(Path(pos[1]))
    elif len(pos) == 3 and pos[0] == "crop":
        crop(Path(pos[1]), Path(pos[2]), "grid" if "--grid" in argv else "single" if "--single" in argv else "auto")
    elif len(pos) == 4 and pos[0] == "gallery":
        gallery(Path(pos[1]), Path(pos[2]), Path(pos[3]), opt("--brings", 4))
    elif len(pos) == 3 and pos[0] == "ways":
        ways(Path(pos[1]), Path(pos[2]))
    elif len(pos) == 3 and pos[0] == "themes":
        themes(Path(pos[1]), Path(pos[2]), opt("--themes", 0) or None)
    elif len(pos) == 2 and pos[0] == "walk" and "--to" in argv:
        walk(Path(pos[1]), argv[argv.index("--to") + 1], opt("--frames", 24))
    elif len(pos) >= 3 and pos[0] == "room":
        room(Path(pos[1]), Path(pos[2]), [Path(p) for p in pos[3:]], argv[argv.index("--embed") + 1] if "--embed" in argv else "nomic-embed-text")
    elif len(pos) == 2 and pos[0] == "respond" and "--pick" in argv:
        respond(Path(pos[1]), [int(x) for x in argv[argv.index("--pick") + 1].split(",")])
    else:
        sys.exit(__doc__.split("\n\n")[1])


if __name__ == "__main__":
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    main(sys.argv[1:])
