"""A dream installation: four cards for each of who, what, when and where; a visitor chooses one of each.

    python python/variable_machine/dream.py cards <image folder prefix>
    python python/variable_machine/dream.py drawings <image set>
    python python/variable_machine/dream.py deck <dream folder> --who <folder> --what <folder> --when <folder> --where <folder>
    python python/variable_machine/dream.py guide <dream folder> <text> [<text> …] [--embed nomic-embed-text]
    python python/variable_machine/dream.py interpret <dream folder> (--combination 1-2-3-4 | --all) [--model qwen3:4b] [--again] [--chinese]
    python python/variable_machine/dream.py draw <dream folder> (--combination 1-2-3-4 | --all) [--variations 2] [--with cards|prior] [--lead 0.4] [--sentence 0.4] [--average 0] [--style <latent folder>] [--again]
    python python/variable_machine/dream.py draw <dream folder> --combination 1-2-3-4 --variation 3 [--seed n] [--with …] [--lead …] [--sentence …] [--average …] [--style …]
    python python/variable_machine/dream.py mix <dream folder> (--combination 1-2-3-4 | --all) --average 0.25 [--variation 3]
    python python/variable_machine/dream.py average <dream folder>
    python python/variable_machine/dream.py respond <dream folder> [--model qwen3:4b] [--with cards|prior] [--lead 0.4] [--sentence 0.4] [--average 0] [--variations 2] [--read-words] [--style <latent folder>] [--chinese]

All paths are relative to the repo root. Nothing here downloads anything.

The words, as the card uses them:

- A **quality** is one of who (誰), what (什麼), when (何時) and where (何地).
- A **card** is one picture standing for a quality: the student's own, or one
  drawn for a demo. Four cards a quality make the **deck** (16 cards).
- A **combination** is one card of each quality: 4 × 4 × 4 × 4 = 256 of them,
  named by their cards' numbers in the order who-what-when-where ("1-3-2-4").
- The **guide texts** are what the combinations are interpreted with: the
  dream books and other texts brought in with data raw, and the student's own
  writing, uploaded.
- The **interpretation** of a combination is written by a language model from
  the passages of the guide texts nearest its four cards.
- Its **variations** are pictures a diffusion model draws for it.

The models, each a choice:

- **Kandinsky 2.2** (Sber AI, Apache 2.0), loaded by latent.py: its picture
  encoder puts each card into 1280 numbers, and its decoder draws a picture
  from any 1280 numbers. With **--with cards**, a variation is the four cards'
  numbers mixed, each variation led by a different quality (--lead: the
  leading quality's share, 0.4 by default; 0.25 is the four alike).
- **Kandinsky 2.2's prior** (model get kandinsky-prior, Apache 2.0): a text
  encoder and a diffusion prior that turn a sentence into the same 1280
  numbers. With **--with prior**, the interpretation's own picture sentence is
  mixed in with the four cards, so the reading shapes the picture (--sentence:
  the sentence's share, 0.4 by default; the cards share the rest). The prior
  also draws the demo cards (cards) from written prompts.
- **SigLIP** (Google, Apache 2.0), loaded by mood.py: finds the words of a
  glossary nearest each card, which look up the Zhougong jiemeng's lines.
- **An embedding model in Ollama** (nomic-embed-text, Apache 2.0, by default):
  finds the passages of the other guide texts nearest a combination.
- **A language model in Ollama** (qwen3:4b, Apache 2.0, by default; --model
  none for no reading) writes the interpretation, in English (and Traditional Chinese with --chinese).
  Each interpretation keeps the question asked and the answer given, so
  dream rows can make training rows of them: a small model trained on them
  (train, export) is then named with --model, and --again interprets every
  combination again with it.
- **A style**: with --style workspace/latents/<name>, the decoder draws with
  the LoRA latent train made from someone's own drawings, in their look.
- **A seed** starts the decoder's drawing. A first draw gives variation n the
  seed n - 1; drawing a picture again (--again, or --variation n alone) gives
  it a new one. Each picture's seed, shares and sentence are kept in its
  combination's variations.json, so --variation n --seed s makes it again.
- **The cards' pixel average** (latent.py's pixel_average: each card cut to
  512 × 512 and every pixel averaged) can be mixed into each drawing: with
  --average a, the picture is (1 − a) · drawing + a · average. 0 is the
  drawing alone. When a is more than 0, the drawing before the mix is kept
  as v<n>-drawn.png, so mix changes a without drawing again.
- **The drawings' pixel averages**: each combination's average.png, of its
  variations (made after each draw), and the dream's average.png, of every
  drawing in it (made by average, which makes every combination's again
  too). Both are of the drawings before any card mix.

What it is not: the guide texts are what the student chose, and the language
model is a reader of them, not a diviner. The pages say so.
"""

from __future__ import annotations

import html
import json
import os
import random
import re
import sys
import time
import urllib.request
from itertools import product
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np

QUALITIES = ("who", "what", "when", "where")
ZH = {"who": "誰", "what": "什麼", "when": "何時", "where": "何地"}
WORKSPACE = Path("workspace")
PRIOR = WORKSPACE / "tools/kandinsky-prior/prior"
OLLAMA = os.environ.get("OLLAMA_HOST_URL", "http://127.0.0.1:11434")
EMBED = "nomic-embed-text"
LEAD = 0.4  # with --with cards: the share of the quality that leads a variation; the other three share the rest
SENTENCE = 0.4  # with --with prior: the share of the interpretation's picture sentence; the cards share the rest
PASSAGES = 2  # passages from each guide text besides the dream book, up to MAX_PASSAGES in all
MAX_PASSAGES = 10  # the dream book's lines (one a card) and the other texts' passages together

# The demo deck, drawn by `cards` from these prompts, for trying the card before the student's own pictures are in.
# One style for all sixteen, so they read as one deck. Each names something the dream book's glossary has.
STYLE = "ink and watercolour on paper, soft light, quiet, a single subject, dreamlike"
DEMO = {
    "who": ["an old woman in a dark blue robe", "a child holding a paper lantern", "a white snake coiled on a stone", "a monk seen from behind"],
    "what": ["a small wooden boat on still water", "a round bronze mirror", "a lit red candle", "a wooden comb lying on silk"],
    "when": ["a full moon behind clouds at night", "snow falling at dusk", "heavy summer rain", "the sun rising at daybreak"],
    "where": ["a river between mountains", "a temple courtyard with incense smoke", "a mountain path in mist", "an old kitchen with a clay stove"],
}

# The bridge from cards to the Zhougong jiemeng (周公解夢), when it is a guide text. Each character is one the book's
# dreams use; its English word is what SigLIP is asked to find in a card. Who: people, gods, animals and the body. What:
# things and what happens. When: the sky and the weather, and the times of a life (Wang Fu's ten kinds of dream include
# dreams of the season, 時夢; the book itself has no section on time). Where: places. Edit it to suit the cards.
GLOSSARY = {
    "who": [
        ("人", "a person"), ("婦", "a woman"), ("女", "a girl"), ("男", "a man"), ("子", "a child"), ("妻", "a wife"),
        ("夫", "a husband"), ("王", "a king"), ("官", "an official"), ("君", "a lord"), ("佛", "a buddha"), ("僧", "a monk"),
        ("尼", "a nun"), ("鬼", "a ghost"), ("神", "a god"), ("龍", "a dragon"), ("蛇", "a snake"), ("虎", "a tiger"),
        ("馬", "a horse"), ("牛", "an ox"), ("羊", "a sheep"), ("豬", "a pig"), ("犬", "a dog"), ("雞", "a chicken"),
        ("鳥", "a bird"), ("鶴", "a crane"), ("雀", "a sparrow"), ("鼠", "a rat"), ("魚", "a fish"), ("龜", "a turtle"),
        ("鵝", "a goose"), ("鴨", "a duck"), ("豹", "a leopard"), ("狼", "a wolf"), ("蝶", "a butterfly"), ("蜂", "a bee"),
        ("頭", "a head"), ("齒", "teeth"), ("髮", "hair"), ("手", "hands"), ("腳", "feet"), ("面", "a face"),
    ],
    "what": [
        ("刀", "a knife"), ("劍", "a sword"), ("衣", "clothes"), ("帶", "a belt"), ("冠", "a hat"), ("鞋", "shoes"),
        ("鏡", "a mirror"), ("金", "gold"), ("銀", "silver"), ("玉", "jade"), ("錢", "coins"), ("船", "a boat"),
        ("車", "a cart"), ("書", "a book"), ("筆", "a brush"), ("印", "a seal"), ("酒", "wine"), ("肉", "meat"),
        ("食", "food"), ("米", "rice"), ("花", "flowers"), ("火", "fire"), ("燈", "a lamp"), ("床", "a bed"),
        ("帳", "a curtain"), ("棺", "a coffin"), ("鼓", "a drum"), ("鐘", "a bell"), ("弓", "a bow"), ("梳", "a comb"),
        ("釵", "a hairpin"), ("果", "fruit"), ("菜", "vegetables"), ("燭", "a candle"), ("血", "blood"), ("洗", "washing"),
        ("打", "a fight"), ("殺", "killing"), ("哭", "weeping"), ("歌", "singing"), ("舞", "dancing"), ("飛", "flying"),
    ],
    "when": [
        ("日", "the sun"), ("月", "the moon"), ("星", "stars"), ("天", "the sky"), ("雲", "clouds"), ("雨", "rain"),
        ("雪", "snow"), ("雷", "thunder"), ("風", "wind"), ("露", "dew"), ("光", "light"), ("明", "daybreak"),
        ("黑", "darkness"), ("死", "a death"), ("病", "an illness"), ("孕", "a pregnancy"), ("產", "a birth"),
        ("老", "old age"), ("新", "something new"), ("初", "a beginning"), ("枯", "withering"), ("熟", "ripening"),
        ("種", "sowing"), ("禾", "a harvest"), ("麥", "wheat"), ("春", "spring"),
    ],
    "where": [
        ("山", "a mountain"), ("水", "water"), ("河", "a river"), ("江", "a wide river"), ("石", "rocks"), ("樹", "trees"),
        ("林", "a forest"), ("田", "fields"), ("園", "a garden"), ("屋", "a house"), ("宅", "a home"), ("門", "a gate"),
        ("井", "a well"), ("灶", "a stove"), ("廁", "a toilet"), ("堂", "a hall"), ("樓", "a tower"), ("宮", "a palace"),
        ("城", "a city wall"), ("橋", "a bridge"), ("路", "a road"), ("市", "a market"), ("寺", "a temple"),
        ("墓", "a grave"), ("獄", "a prison"), ("倉", "a granary"), ("牆", "a wall"), ("廚", "a kitchen"),
        ("草", "grass"), ("泥", "mud"), ("地", "the ground"), ("床", "a bed"), ("船", "a boat"),
    ],
}

def ws(p: str | Path) -> Path:
    """A workspace path as the helper writes it ("images/x/a.jpg") to a path from the repo root."""
    return WORKSPACE / p


def rel(p: Path) -> str:
    return str(p.relative_to(WORKSPACE)) if p.is_relative_to(WORKSPACE) else str(p)


def key_of(c: dict[str, int]) -> str:
    return "-".join(str(c[q]) for q in QUALITIES)


def parse_key(k: str) -> dict[str, int]:
    parts = k.split("-")
    if len(parts) != 4 or not all(p.isdigit() for p in parts):
        sys.exit(f"dream: a combination is four card numbers, who-what-when-where, like 1-3-2-4; not {k}")
    return dict(zip(QUALITIES, map(int, parts)))


def say(*a) -> None:
    print(*a, flush=True)


def latent_mod():
    import latent  # Kandinsky's encoder and decoder, loaded the one way (latent.py)

    return latent


def unit(v: np.ndarray) -> np.ndarray:
    return v / max(float(np.linalg.norm(v)), 1e-9)


# ---------------------------------------------------------------- Ollama


def ollama(path: str, body: dict, timeout: int = 600) -> dict:
    req = urllib.request.Request(f"{OLLAMA}{path}", json.dumps(body).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def embed(texts: list[str], model: str) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 32):
        out += ollama("/api/embed", {"model": model, "input": texts[i : i + 32]})["embeddings"]
    a = np.array(out, dtype=np.float32)
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)


def ask(model: str, prompt: str) -> dict | None:
    """One answer as JSON; None when Ollama isn't running or the answer isn't JSON. Qwen3 reasons at length first
    unless the prompt ends with /no_think (Ollama's think: false was ignored when tested)."""
    body = {"model": model, "prompt": prompt + " /no_think", "stream": False, "think": False, "format": "json", "options": {"temperature": 0.6, "repeat_penalty": 1.15, "num_ctx": 8192}}
    try:
        return json.loads(ollama("/api/generate", body)["response"])
    except Exception as err:  # noqa: BLE001: any failure means no reading, said on the page
        say(f"  no reading from {model}: {err}")
        return None


def text_of(v, sep: str = " ") -> str:
    """A model's answer as text: it sometimes gives a list of sentences where one paragraph was asked for."""
    return sep.join(str(x) for x in v) if isinstance(v, list) else str(v or "")


def by_text_of(v) -> list[dict]:
    """The answer's by_text as the prompt asks, a list of {text, sentence}. qwen3:4b gave an object keyed by the
    texts' names in 163 of 256 English readings (2026-11-21); those sentences were lost from the reading."""
    if isinstance(v, dict):
        v = [{"text": x.get("text") or k, "sentence": x.get("sentence", "")} if isinstance(x, dict) else {"text": k, "sentence": x} for k, x in v.items()]
    return [{"text": text_of(x.get("text", "")), "sentence": text_of(x.get("sentence", ""))} for x in v if isinstance(x, dict)] if isinstance(v, list) else []


def mend(r: dict) -> bool:
    """An interpretation made before by_text_of: its answer and reading made again from what the model said. True if changed."""
    a = r.get("answer")
    if not a or isinstance(a.get("by_text"), list):
        return False
    a["by_text"] = by_text_of(a.get("by_text"))
    parts = [x["sentence"] for x in a["by_text"]] + [text_of(a.get("together", ""))]
    r["reading"] = " ".join(dict.fromkeys(p.strip() for p in parts if p.strip()))
    return True


def chinese(text: str) -> str:
    """The Chinese reading, sentence by sentence: a small model sometimes leaves English words in it. A sentence with
    English in it is left out; if most of it was English, all of it is."""
    sentences = [x for x in re.split(r"(?<=[。！？])", text) if x.strip()]
    kept = [x for x in sentences if not re.search(r"[A-Za-z]{3,}", x)]
    if len(kept) < len(sentences):
        say(f"  {len(sentences) - len(kept)} of the Chinese reading's sentences had English in them, so they are left out")
    return "".join(kept) if len(kept) * 2 >= len(sentences) else ""


# ---------------------------------------------------------------- the dream book


def read_book(raw: Path) -> list[dict]:
    """The Zhougong jiemeng's lines, each with its section. A line is a dream, then what it foretells, as seven characters or so."""
    text = (raw / "source.txt").read_text(encoding="utf-8")
    section, out = None, []
    for line in text.splitlines():
        m = re.match(r"\s*==\s*(.+?)\s*==\s*$", line)
        if m:
            section = m.group(1)
            continue
        if not section or line.lstrip().startswith(("{{", "[[", "<")):
            continue
        for x in re.split(r"[\s　]+", re.sub(r"\{\{.*?\}\}", "", line).strip()):
            if len(x) >= 4 and re.fullmatch(r"[㐀-鿿]+", x):
                out.append({"section": section, "zh": x})
    return out


def is_book(raw: Path) -> bool:
    """A dream book in the Zhougong jiemeng's form: sections between == marks, lines of Chinese."""
    return (raw / "source.txt").exists() and len(read_book(raw)) >= 100


def lines_for(book: list[dict], ch: str, n: int = 2) -> list[dict]:
    """The book's lines whose dream holds this character: in its first four characters, where the dream is, not the omen."""
    return [b for b in book if ch in b["zh"][:4]][:n]


# ---------------------------------------------------------------- cards: a demo deck from prompts


def prior_pipe(dtype=None):
    import torch
    from diffusers import KandinskyV22PriorPipeline

    if not (PRIOR / "prior/diffusion_pytorch_model.safetensors").exists():
        sys.exit("dream: drawing from words needs Kandinsky's prior: model get kandinsky-prior (6.9 GB, Apache 2.0)")
    from transformers import CLIPVisionModelWithProjection

    try:
        from transformers import CLIPImageProcessorPil as CLIPImageProcessor
    except ImportError:
        from transformers import CLIPImageProcessor
    L = latent_mod()
    dtype = dtype or torch.float16
    enc = CLIPVisionModelWithProjection.from_pretrained(L.MODEL / "prior/image_encoder", dtype=dtype)
    proc = CLIPImageProcessor.from_pretrained(L.MODEL / "prior/image_processor")
    pipe = KandinskyV22PriorPipeline.from_pretrained(PRIOR, image_encoder=enc, image_processor=proc, dtype=dtype).to(L.DEV)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def cards(prefix: str) -> None:
    """The demo deck: Kandinsky's prior turns each prompt into 1280 numbers, its decoder draws them. images/<prefix>-<quality>/."""
    import torch

    L = latent_mod()
    t = time.time()
    pipe = prior_pipe()
    embeds = {}
    with torch.no_grad():
        for q in QUALITIES:
            for i, p in enumerate(DEMO[q]):
                o = pipe(f"{p}, {STYLE}", guidance_scale=4.0, num_inference_steps=25, generator=torch.Generator("cpu").manual_seed(i))
                embeds[(q, i)] = (o.image_embeds.float().cpu(), o.negative_image_embeds.float().cpu())
    del pipe
    if L.DEV == "mps":
        torch.mps.empty_cache()
    say(f"  16 prompts into Kandinsky's numbers by the prior in {time.time() - t:.0f}s")
    dec = L.decoder()
    for q in QUALITIES:
        out = WORKSPACE / "images" / f"{prefix}-{q}"
        out.mkdir(parents=True, exist_ok=True)
        credits = []
        for i, p in enumerate(DEMO[q]):
            e, n = embeds[(q, i)]
            dt = dec.unet.dtype
            t = time.time()
            with torch.no_grad():
                im = dec(image_embeds=e.to(L.DEV, dt), negative_image_embeds=n.to(L.DEV, dt), height=512, width=512, num_inference_steps=L.STEPS, guidance_scale=4.0, generator=torch.Generator("cpu").manual_seed(i)).images[0]
            name = f"{q}-{i + 1}.png"
            im.save(out / name)
            credits.append({"file": name, "title": p, "prompt": f"{p}, {STYLE}"})
            say(f"  ◂ images/{prefix}-{q}/{name}: {p} ({time.time() - t:.0f}s)")
        (out / "cards.json").write_text(json.dumps({"quality": q, "style": STYLE, "credits": credits}, indent=1) + "\n")


# A demo set of drawings for the trained card's style, drawn by `drawings` from these prompts: someone's own drawings
# stand in here until hers are uploaded. One ink line style for all thirty (30 gives the latent image its axes).
DRAWING_STYLE = "loose black ink line drawing on white paper, pen and brush, sparse cross-hatching, sketchbook page"
DRAWING_SUBJECTS = [
    "a sleeping cat", "a teapot", "a pine tree on a cliff", "a bicycle", "an old man reading", "a fishing boat", "a crow on a wire",
    "a doorway with a curtain", "a bowl of oranges", "a girl with an umbrella", "a mountain village", "a hand holding a cup",
    "a lantern", "a bridge over a stream", "a dog lying down", "a temple roof", "a market stall", "a woman sewing",
    "a moon over rooftops", "a staircase", "a rooster", "a chair by a window", "rain on a street", "a koi fish",
    "a tree in winter", "a child sleeping", "a kettle on a stove", "a horse", "a field of reeds", "a shoe",
]


def drawings(name: str) -> None:
    """Thirty demo drawings, drawn as the demo cards are, into images/<name>, with drawings.json naming each prompt."""
    import torch

    L = latent_mod()
    out = WORKSPACE / "images" / name
    out.mkdir(parents=True, exist_ok=True)
    t = time.time()
    pipe = prior_pipe()
    embeds = []
    with torch.no_grad():
        for i, p in enumerate(DRAWING_SUBJECTS):
            o = pipe(f"{p}, {DRAWING_STYLE}", guidance_scale=4.0, num_inference_steps=25, generator=torch.Generator("cpu").manual_seed(i))
            embeds.append((o.image_embeds.float().cpu(), o.negative_image_embeds.float().cpu()))
    del pipe
    if L.DEV == "mps":
        torch.mps.empty_cache()
    say(f"  {len(DRAWING_SUBJECTS)} prompts into Kandinsky's numbers by the prior in {time.time() - t:.0f}s")
    dec = L.decoder()
    credits = []
    for i, (p, (e, n)) in enumerate(zip(DRAWING_SUBJECTS, embeds)):
        t = time.time()
        dt = dec.unet.dtype
        with torch.no_grad():
            im = dec(image_embeds=e.to(L.DEV, dt), negative_image_embeds=n.to(L.DEV, dt), height=512, width=512, num_inference_steps=L.STEPS, guidance_scale=4.0, generator=torch.Generator("cpu").manual_seed(i)).images[0]
        f = f"drawing-{i + 1:02d}.png"
        im.save(out / f)
        credits.append({"file": f, "title": p, "prompt": f"{p}, {DRAWING_STYLE}"})
        say(f"  ◂ images/{name}/{f}: {p} ({time.time() - t:.0f}s)")
    (out / "drawings.json").write_text(json.dumps({"style": DRAWING_STYLE, "credits": credits}, indent=1) + "\n")


# ---------------------------------------------------------------- deck


def deck(out: Path, folders: dict[str, Path]) -> None:
    from latent import pictures
    from mood import Siglip
    from PIL import Image

    files, titles = {}, {}
    for q in QUALITIES:
        fs = pictures(folders[q])
        if len(fs) < 2:
            sys.exit(f"dream deck: {folders[q]} has {len(fs)} pictures; a quality needs 2 cards at the least (4 is the deck)")
        files[q] = fs[:4]
        for name in ("manifest.json", "cards.json"):
            m = folders[q] / name
            if m.exists():
                for c in json.loads(m.read_text()).get("credits", []):
                    titles[(q, c["file"])] = c.get("title", "")
        say(f"  {q} ({ZH[q]}): {len(files[q])} cards from {folders[q]}" + (f" (the first 4 of {len(fs)})" if len(fs) > 4 else ""))
    out.mkdir(parents=True, exist_ok=True)
    allf = [f for q in QUALITIES for f in files[q]]
    L = latent_mod()
    E, grey = L.encode(allf, [Image.new("RGB", (224, 224), (128, 128, 128))])
    sg = Siglip()
    S = sg.images(allf)
    words = {q: sg.sentences([f"a picture of {en}" for _, en in GLOSSARY[q]]) for q in QUALITIES}
    qs, i = {}, 0
    for q in QUALITIES:
        cs = []
        for n, f in enumerate(files[q], 1):
            sim = words[q] @ S[i]
            top = np.argsort(-sim)[:3]
            cs.append({"n": n, "file": rel(f), "index": i, "title": titles.get((q, f.name), ""), "words": [{"zh": GLOSSARY[q][k][0], "en": GLOSSARY[q][k][1], "score": round(float(sim[k]), 3)} for k in top]})
            say(f"  {q} {n}: {f.name}" + (f" ({cs[-1]['title']})" if cs[-1]["title"] else "") + " · " + ", ".join(f"{w['en']} {w['zh']}" for w in cs[-1]["words"]))
            i += 1
        qs[q] = {"folder": rel(folders[q]), "cards": cs}
    np.savez(out / "embeddings.npz", kandinsky=E, siglip=S, grey=grey[0], length=float(np.linalg.norm(E, axis=1).mean()))
    n = 1
    for q in QUALITIES:
        n *= len(qs[q]["cards"])
    (out / "deck.json").write_text(json.dumps({"qualities": qs, "zh": ZH, "combinations": n}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    say(f"  ◂ deck.json: {sum(len(qs[q]['cards']) for q in QUALITIES)} cards, {n} combinations")


def describe(card: dict) -> str:
    """A card in words: its title, if it has one; else its nearest glossary words (SigLIP's second and third guesses
    can be wrong, as an ox for a snake, so a title is better when there is one)."""
    return card["title"] if card.get("title") else ", ".join(w["en"] for w in card["words"])


# ---------------------------------------------------------------- guide texts


def passages_of(src: str) -> tuple[list[str], dict]:
    """A guide text's passages: raw/<name> is cut already (chunks.jsonl); uploads/<file> is cut here, by paragraphs."""
    p = ws(src)
    if src.startswith("raw/"):
        m = json.loads((p / "manifest.json").read_text()) if (p / "manifest.json").exists() else {}
        chunks = [json.loads(l)["text"] for l in (p / "chunks.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
        about = {"name": p.name, "license": m.get("license", ""), "about": m.get("about", "")}
    else:
        text = p.read_text(encoding="utf-8", errors="replace")
        chunks, cur = [], ""
        for para in re.split(r"\n\s*\n", text):
            if len(cur) + len(para) > 900 and cur:
                chunks.append(cur.strip())
                cur = ""
            cur += para + "\n\n"
        if cur.strip():
            chunks.append(cur.strip())
        about = {"name": p.name, "license": "the student's own", "about": "uploaded"}
    # leave out a wiki page's markup lines and a book's front matter, which say nothing about dreams
    chunks = [re.sub(r"\{\{.*?\}\}|\[\[|\]\]|'''|''|</?\w+[^>]*>|^=+.*?=+\s*$", "", c, flags=re.S | re.M).strip() for c in chunks]
    return [c for c in chunks if len(c) >= 80], about


def guide(out: Path, texts: list[str], model: str) -> None:
    if not (out / "deck.json").exists():
        sys.exit(f"dream guide: no deck in {out}; make it first with dream deck")
    rows, about, book = [], [], None
    for src in texts:
        p = ws(src)
        if not p.exists():
            sys.exit(f"dream guide: no {p}")
        if src.startswith("raw/") and is_book(p):
            book = src
            n = len(read_book(p))
            about.append({"from": src, "name": p.name, "kind": "dream book", "passages": n})
            say(f"  {src}: a dream book, {n} lines; looked up by the cards' glossary words")
            continue
        ps, a = passages_of(src)
        rows += [{"from": src, "text": t[:900]} for t in ps]
        about.append({"from": src, **a, "kind": "text", "passages": len(ps)})
        say(f"  {src}: {len(ps)} passages")
    V = np.zeros((0, 768), np.float32)
    if rows:
        t = time.time()
        try:
            V = embed([f"search_document: {r['text']}" for r in rows], model)
        except Exception as err:  # noqa: BLE001
            sys.exit(f"dream guide: {model} in Ollama didn't answer ({err}); is Ollama running, and has it {model}? ollama pull {model}")
        say(f"  {len(rows)} passages measured by {model} in {time.time() - t:.0f}s")
    np.save(out / "guide.npy", V)
    with (out / "guide-passages.jsonl").open("w", encoding="utf-8") as f:
        for i, r in enumerate(rows):
            f.write(json.dumps({"i": i, **r}, ensure_ascii=False) + "\n")
    (out / "guide.json").write_text(json.dumps({"texts": about, "book": book, "embed": model}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    say(f"  ◂ guide.json: {len(about)} guide texts" + (f", the dream book {book}" if book else ""))


# ---------------------------------------------------------------- interpret


# How each library text is named to the language model and on the pages.
TITLES = {
    "zhougong-jiemeng": "the Zhougong jiemeng",
    "wangfu-menglie": "Wang Fu",
    "liezi-zh": "the Liezi",
    "liezi-dreams": "the Liezi",
    "zhuangzi": "the Zhuangzi",
    "freud-dreams": "Freud",
    "jung-unconscious": "Jung",
    "kuunmong": "the Kuunmong",
    "dream-incubation": "Wikipedia on dream incubation",
}


def title_of(src: str) -> str:
    return TITLES.get(ws(src).name, ws(src).stem.replace("-", " "))


PROMPT = """You interpret dreams for an art installation, using only the guide texts below; they are what the artist chose.

A visitor chose four cards for their dream:
{cards}{dream}

Passages from the guide texts, numbered, with the text each is from:
{passages}

Answer in JSON with these keys:
- "by_text": one entry for each of these texts: {texts}. Each is {{"text": its name, "sentence": one sentence to the visitor ("you") on what that text's passages say about this dream as a whole}}. Begin each sentence with the text's name ("The Zhougong jiemeng says …", "Wang Fu writes …", "In the Liezi …").
- "together": one sentence joining them: what the four cards mean together, as these texts read them. Say it is what the texts say, not what will happen.
{chinese}- "picture": one sentence, under 35 words, describing a single dream picture that holds the four cards and the reading, for a painter. No names of texts.
- "used": the numbers of the passages you used.
Use only the passages; don't add omens or ideas that aren't in them."""


# --chinese: the reading also in Traditional Chinese. Off by default: the installation reads in English
CHINESE = """- "reading_zh": all of those sentences, in order, translated into Traditional Chinese (繁體中文): every word in Chinese, no English.
"""


def interpret_one(out: Path, d: dict, g: dict, c: dict[str, int], model: str, words: str = "", zh: bool = False) -> dict:
    cards_ = {q: d["qualities"][q]["cards"][c[q] - 1] for q in QUALITIES}
    found = []
    if g.get("book"):
        book = read_book(ws(g["book"]))
        # one line a card: the first of its words that the book has a line for
        for q in QUALITIES:
            for w in cards_[q]["words"]:
                b = next((b for b in lines_for(book, w["zh"], 3) if not any(f["text"] == b["zh"] for f in found)), None)
                if b:
                    found.append({"from": g["book"], "text": b["zh"], "about": f"{b['section']} · {w['en']} {w['zh']} ({q})"})
                    break
    V = np.load(out / "guide.npy")
    if len(V):
        rows = [json.loads(l) for l in (out / "guide-passages.jsonl").read_text(encoding="utf-8").splitlines()]
        query = "; ".join(f"{q}: {describe(cards_[q])}" for q in QUALITIES) + (f"; the dream: {words}" if words else "")
        qv = embed([f"search_query: a dream of {query}"], g["embed"])[0]
        sim = V @ qv
        per: dict[str, int] = {}
        for i in np.argsort(-sim):
            r = rows[i]
            if per.get(r["from"], 0) >= PASSAGES or len(found) >= MAX_PASSAGES:
                continue
            per[r["from"]] = per.get(r["from"], 0) + 1
            found.append({"from": r["from"], "text": r["text"], "about": f"nearness {sim[i]:.2f}"})
    said = None
    if model != "none" and found:
        named = list(dict.fromkeys(title_of(f["from"]) for f in found))
        asked = PROMPT.format(
            cards="\n".join(f"- {q}{f' ({ZH[q]})' if zh else ''}: {describe(cards_[q])}" for q in QUALITIES),
            chinese=CHINESE if zh else "",
            dream=f'\nThey said of their dream: "{words}"' if words else "",
            passages="\n".join(f"[{i + 1}] ({title_of(f['from'])}) {f['text']}" for i, f in enumerate(found)),
            texts=", ".join(named),
        )
        said = ask(model, asked)
    if said:
        # the question and the model's own answer (by_text as a list): dream rows makes training rows of them
        said["by_text"] = by_text_of(said.get("by_text"))
        answer = {k: v for k, v in said.items() if k != "reading"}
        parts = [x["sentence"] for x in said["by_text"]] + [text_of(said.get("together", ""))]
        said["reading"] = " ".join(dict.fromkeys(p.strip() for p in parts if p.strip()))
    return {
        "combination": key_of(c),
        "cards": {q: {"n": c[q], "file": cards_[q]["file"], "title": cards_[q].get("title", ""), "words": cards_[q]["words"]} for q in QUALITIES},
        "dream": words,
        "passages": found,
        "reading": text_of(said.get("reading", "")) if said else "",
        "reading_zh": chinese(text_of(said.get("reading_zh", ""), "")) if said else "",
        "picture": text_of(said.get("picture", "")) if said else "a dream of " + ", ".join(describe(cards_[q]) for q in QUALITIES),
        "used": said.get("used", []) if said else [],
        "model": model if said else None,
        **({"asked": asked, "answer": answer} if said else {}),
        "guide": [t["from"] for t in g["texts"]],
        "made": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }


def all_combinations(d: dict) -> list[dict[str, int]]:
    return [dict(zip(QUALITIES, ns)) for ns in product(*[range(1, len(d["qualities"][q]["cards"]) + 1) for q in QUALITIES])]


def chosen(d: dict, key: str | None, every: bool) -> list[dict[str, int]]:
    if every:
        return all_combinations(d)
    c = parse_key(key or "")
    for q in QUALITIES:
        if not 1 <= c[q] <= len(d["qualities"][q]["cards"]):
            sys.exit(f"dream: {q} has cards 1 to {len(d['qualities'][q]['cards'])}; not {c[q]}")
    return [c]


def interpret(out: Path, key: str | None, every: bool, model: str, again: bool = False, zh: bool = False) -> None:
    d, g = read(out)
    combos = chosen(d, key, every)
    made = [c for c in combos if every and not again and (out / "combinations" / key_of(c) / "interpretation.json").exists()]
    combos = [c for c in combos if c not in made]
    mended = 0
    for c in made:
        cdir = out / "combinations" / key_of(c)
        r = json.loads((cdir / "interpretation.json").read_text(encoding="utf-8"))
        if mend(r):
            (cdir / "interpretation.json").write_text(json.dumps(r, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            write_page(out, cdir)
            mended += 1
    if made:
        say(f"  {len(made)} interpreted already, kept{f' ({mended} had by_text as an object: their reading is made again from it)' if mended else ''}; {len(combos)} to go")
    t0 = time.time()
    for k, c in enumerate(combos, 1):
        cdir = out / "combinations" / key_of(c)
        t = time.time()
        r = interpret_one(out, d, g, c, model, zh=zh)
        cdir.mkdir(parents=True, exist_ok=True)
        (cdir / "interpretation.json").write_text(json.dumps(r, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        write_page(out, cdir)
        left = (time.time() - t0) / k * (len(combos) - k)
        say(f"  ◂ {key_of(c)}: {len(r['passages'])} passages, {'a reading' if r['reading'] else 'no reading'} ({time.time() - t:.0f}s{f'; about {left / 60:.0f} min left' if len(combos) > 1 else ''})")
        if len(combos) == 1 and r["reading"]:
            say(f"  {r['reading']}")


def read(out: Path) -> tuple[dict, dict]:
    if not (out / "deck.json").exists():
        sys.exit(f"dream: no deck in {out}; dream deck first")
    if not (out / "guide.json").exists():
        sys.exit(f"dream: no guide texts for {out}; dream guide first")
    return json.loads((out / "deck.json").read_text(encoding="utf-8")), json.loads((out / "guide.json").read_text(encoding="utf-8"))


# ---------------------------------------------------------------- draw


def weights_for(v: int, lead_share: float = LEAD) -> dict[str, float]:
    """Variation v is led by quality v (who, what, when, where, then round again): it takes lead_share; the rest share."""
    lead = QUALITIES[v % 4]
    return {q: lead_share if q == lead else (1 - lead_share) / 3 for q in QUALITIES}


def seed_for(cdir: Path, v: int, given: int | None = None) -> int:
    """A first draw keeps seed v, as before, so pictures drawn then can be made again; a picture drawn again gets a new seed."""
    if given is not None:
        return given
    return random.SystemRandom().randrange(1, 2**31) if (cdir / f"v{v + 1}.png").exists() else v


DRAWN = re.compile(r"^v(\d+)\.png$")  # a variation as shown; v<n>-drawn.png is its drawing before the card mix


def card_average(d: dict, c: dict[str, int]):
    """The pixel average of a combination's four cards, as latent.py makes a set's: each cut to 512 × 512, then averaged."""
    from latent import pixel_average

    return pixel_average([ws(d["qualities"][q]["cards"][c[q] - 1]["file"]) for q in QUALITIES])


def mixed(drawing, avg, a: float):
    """(1 − a) · drawing + a · average."""
    from PIL import Image

    return drawing.convert("RGB") if a <= 0 else Image.blend(drawing.convert("RGB"), avg, a)


def drawings_of(cdir: Path) -> list[Path]:
    """A combination's drawings as drawn: v<n>-drawn.png where it was kept (the card mix was on), else v<n>.png."""
    vs = sorted((p for p in cdir.glob("v*.png") if DRAWN.match(p.name)), key=lambda p: int(DRAWN.match(p.name)[1]))
    return [cdir / f"v{DRAWN.match(p.name)[1]}-drawn.png" if (cdir / f"v{DRAWN.match(p.name)[1]}-drawn.png").exists() else p for p in vs]


def combination_average(cdir: Path) -> int:
    """average.png: the pixel average of a combination's drawings. The number of drawings in it."""
    from latent import pixel_average

    fs = drawings_of(cdir)
    if fs:
        pixel_average(fs).save(cdir / "average.png")
        (cdir / "average.json").write_text(json.dumps({"drawings": len(fs), "from": "the drawings, before any card mix"}) + "\n")
    return len(fs)


def average(out: Path) -> None:
    """Every combination's average.png again, and the dream's own: the pixel average of every drawing in it."""
    from latent import pixel_average

    d, _ = read(out)
    cdirs = [out / "combinations" / key_of(c) for c in all_combinations(d)]
    fs, n = [], 0
    for cdir in cdirs:
        if combination_average(cdir):
            n += 1
            fs += drawings_of(cdir)
            if (cdir / "interpretation.json").exists():
                write_page(out, cdir)
    if not fs:
        return say("  nothing drawn yet: dream draw first")
    pixel_average(fs).save(out / "average.png")
    (out / "average.json").write_text(json.dumps({"drawings": len(fs), "combinations": n, "from": "the drawings, before any card mix"}) + "\n")
    say(f"  ◂ average.png: the pixel average of {len(fs)} drawings, from {n} combinations; and each combination's average.png")


def mix(out: Path, key: str | None, every: bool, a: float, only: int | None = None) -> None:
    """The cards' pixel average mixed into drawings already made, at a new share, from the drawings as drawn: nothing is drawn again."""
    d, _ = read(out)
    n = 0
    for c in chosen(d, key, every):
        cdir = out / "combinations" / key_of(c)
        meta_p = cdir / "variations.json"
        if not meta_p.exists():
            continue
        meta = json.loads(meta_p.read_text())
        avg = card_average(d, c) if a > 0 else None
        for x in meta["variations"]:
            if only is not None and x["file"] != f"v{only}.png":
                continue
            shown, drawn = cdir / x["file"], cdir / x["file"].replace(".png", "-drawn.png")
            if not drawn.exists():
                if x.get("average"):
                    say(f"  {key_of(c)}/{x['file']}: its drawing before the mix wasn't kept; dream draw it again")
                    continue
                if not shown.exists() or a <= 0:
                    continue
                from PIL import Image

                Image.open(shown).save(drawn)
            from PIL import Image

            mixed(Image.open(drawn), avg, a).save(shown)
            x["average"], x["drawn"] = a, drawn.name
            n += 1
        meta_p.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        if (cdir / "interpretation.json").exists():
            write_page(out, cdir)
    say(f"  ◂ {n} pictures mixed with their cards' pixel average at {a:g}" if n else "  nothing to mix: no drawings there yet")


def draw(out: Path, key: str | None, every: bool, variations: int, way: str, style: Path | None = None, again: bool = False,
         lead: float = LEAD, sentence_share: float = SENTENCE, only: int | None = None, seed: int | None = None, avg_share: float = 0.0) -> None:
    """With a style (a latent folder trained by latent train), the decoder draws with its LoRA: the look of the drawings it learned.
    With only (a variation's number, from 1), that one variation of one combination is drawn again and the others are kept."""
    import torch

    d, _ = read(out)
    if only is not None and (every or not key):
        sys.exit("dream draw: --variation is for one combination: --combination 1-2-3-4 --variation n")
    if seed is not None and only is None:
        sys.exit("dream draw: --seed is for one variation: --combination 1-2-3-4 --variation n --seed s")
    combos = [c for c in chosen(d, key, every) if not (every and not again and (out / "combinations" / key_of(c) / f"v{variations}.png").exists())]
    if not combos:
        return say("  every combination has its variations already")
    which = [only - 1] if only is not None else list(range(variations))
    z = np.load(out / "embeddings.npz")
    K, grey, length = z["kandinsky"], z["grey"], float(z["length"])
    L = latent_mod()
    idx = lambda c, q: d["qualities"][q]["cards"][c[q] - 1]["index"]  # noqa: E731
    jobs = []  # (combination, variation, embeds, negative or None, sentence)
    if way == "prior":
        t = time.time()
        pipe = prior_pipe()
        with torch.no_grad():
            for c in combos:
                ip = out / "combinations" / key_of(c) / "interpretation.json"
                sentence = json.loads(ip.read_text(encoding="utf-8"))["picture"] if ip.exists() else "a dream of " + ", ".join(describe(d["qualities"][q]["cards"][c[q] - 1]) for q in QUALITIES)
                # the sentence into Kandinsky's numbers by the prior, once a combination; then mixed with the cards here
                # (diffusers' interpolate takes a tensor as a picture's pixels, not as these numbers)
                o = pipe(sentence, guidance_scale=4.0, num_inference_steps=25, generator=torch.Generator("cpu").manual_seed(0))
                text_e, neg = o.image_embeds.float().cpu()[0].numpy(), o.negative_image_embeds.float().cpu()
                for v in which:
                    w = weights_for(v, lead)
                    e = sum(w[q] * (1 - sentence_share) * K[idx(c, q)] for q in QUALITIES) + sentence_share * text_e
                    jobs.append((c, v, torch.tensor(e, dtype=torch.float32)[None], neg, sentence, w))
        del pipe
        if L.DEV == "mps":
            torch.mps.empty_cache()
        say(f"  {len(jobs)} variations mixed with their picture sentences by the prior in {time.time() - t:.0f}s")
    else:
        for c in combos:
            for v in which:
                w = weights_for(v, lead)
                jobs.append((c, v, sum(w[q] * unit(K[idx(c, q)]) for q in QUALITIES), None, "", w))
    lora = style / "lora.safetensors" if style else None
    if lora and not lora.exists():
        sys.exit(f"dream draw: {style} has no lora.safetensors; latent train {style.name} first")
    dec = L.decoder(lora=lora)
    if lora:
        say(f"  drawing in the style of {style}: the decoder with its LoRA")
    t0 = time.time()
    for k, (c, v, e, neg, sentence, w) in enumerate(jobs, 1):
        cdir = out / "combinations" / key_of(c)
        cdir.mkdir(parents=True, exist_ok=True)
        t = time.time()
        s = seed_for(cdir, v, seed)
        with torch.no_grad():
            if neg is None:
                im = L.draw(dec, e, length, grey, seed=s)
            else:
                dt = dec.unet.dtype
                im = dec(image_embeds=e.to(L.DEV, dt), negative_image_embeds=neg.to(L.DEV, dt), height=512, width=512, num_inference_steps=L.STEPS, guidance_scale=4.0, generator=torch.Generator("cpu").manual_seed(s)).images[0]
        drawn = cdir / f"v{v + 1}-drawn.png"
        if avg_share > 0 or drawn.exists():  # the drawing before the mix, kept so mix can change the share
            im.save(drawn)
        mixed(im, card_average(d, c) if avg_share > 0 else None, avg_share).save(cdir / f"v{v + 1}.png")
        meta_p = cdir / "variations.json"
        meta = json.loads(meta_p.read_text()) if meta_p.exists() else {"variations": []}
        meta["variations"] = [x for x in meta["variations"] if x["file"] != f"v{v + 1}.png"] + [{"file": f"v{v + 1}.png", "seed": s, "with": way, "leads": QUALITIES[v % 4], "lead": lead, "weights": {q: round(x, 3) for q, x in w.items()}, **({"style": rel(style)} if style else {}), **({"sentence": sentence, "sentenceWeight": sentence_share} if way == "prior" else {}), "average": avg_share, **({"drawn": drawn.name} if drawn.exists() else {})}]
        meta["variations"].sort(key=lambda x: x["file"])
        meta_p.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        left = (time.time() - t0) / k * (len(jobs) - k)
        say(f"  ◂ {key_of(c)}/v{v + 1}.png, led by {QUALITIES[v % 4]}, seed {s} ({time.time() - t:.0f}s{f'; about {left / 60:.0f} min left' if len(jobs) > 1 else ''})")
        if k == len(jobs) or jobs[k][0] != c:  # the combination's last picture: its drawings' average
            combination_average(cdir)
        if (cdir / "interpretation.json").exists():
            write_page(out, cdir)


# ---------------------------------------------------------------- respond


def respond(out: Path, model: str, way: str, variations: int, read_words: bool, style: Path | None = None, zh: bool = False,
            lead: float = LEAD, sentence_share: float = SENTENCE, avg_share: float = 0.0) -> None:
    choice = json.loads((out / "choice.json").read_text(encoding="utf-8"))
    d, g = read(out)
    c = {q: int(choice[q]) for q in QUALITIES}
    key = key_of(c)
    cdir = out / "combinations" / key
    words = choice.get("dream", "")
    live_reading = read_words and bool(words)
    ip = cdir / "interpretation.json"
    if ip.exists() and not live_reading:
        say(f"  {key}: interpreted ahead of time")
        r = json.loads(ip.read_text(encoding="utf-8"))
    else:
        say(f"  {key}: interpreting now" + (" (with the visitor's words)" if live_reading else ""))
        r = interpret_one(out, d, g, c, model, words if live_reading else "", zh)
        if not live_reading:
            cdir.mkdir(parents=True, exist_ok=True)
            ip.write_text(json.dumps(r, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if not (cdir / "v1.png").exists():
        say(f"  {key}: drawing now")
        draw(out, key, False, variations, way, style, lead=lead, sentence_share=sentence_share, avg_share=avg_share)
    else:
        say(f"  {key}: drawn ahead of time")
    n = len(list((out / "responses").glob("*"))) + 1 if (out / "responses").exists() else 1
    rdir = out / "responses" / f"{n:03d}"
    rdir.mkdir(parents=True, exist_ok=True)
    pics = sorted((p.name for p in cdir.glob("v*.png") if DRAWN.match(p.name)), key=lambda f: int(DRAWN.match(f)[1]))
    result = {**r, "dream": words, "at": choice.get("at"), "variations": [f"dreams/{out.name}/combinations/{key}/{p}" for p in pics], "page": f"dreams/{out.name}/combinations/{key}/page.html"}
    (rdir / "response.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (out / "latest.json").write_text(json.dumps({"response": rel(rdir / "response.json"), "at": choice.get("at")}) + "\n")
    write_page(out, cdir)
    if r.get("reading"):
        say(f"  {r['reading']}")
    say(f"  wrote {rdir}/response.json")


# ---------------------------------------------------------------- the page


def write_page(out: Path, cdir: Path) -> None:
    """One combination's page: its four cards, its variations, its interpretation and the passages it was written from."""
    from latent import open_image, thumb, zoomable

    r = json.loads((cdir / "interpretation.json").read_text(encoding="utf-8"))
    meta = json.loads((cdir / "variations.json").read_text()) if (cdir / "variations.json").exists() else {"variations": []}
    e = html.escape
    img = lambda p, size=512: f'<img src="{thumb(open_image(p), size)}" alt="">' if p.exists() else ""  # noqa: E731
    zh = bool(r.get("reading_zh"))  # Chinese on the page only when the reading was made with --chinese
    cards_ = "".join(f'<figure>{img(ws(r["cards"][q]["file"]))}<figcaption><b>{q}{" " + ZH[q] if zh else ""} · {r["cards"][q]["n"]}</b> {e(r["cards"][q].get("title") or "")} <span class=c>{e(", ".join(w["en"] + (" " + w["zh"] if zh else "") for w in r["cards"][q]["words"]))}</span></figcaption></figure>' for q in QUALITIES)
    vars_ = "".join(f'<figure>{img(cdir / v["file"], 512)}<figcaption>{e(v["file"])} · led by {e(v["leads"])}{" (" + str(int(v["lead"] * 100)) + "%)" if v.get("lead") is not None else ""} · {e(v["with"])}{" · with the sentence (" + str(int(v["sentenceWeight"] * 100)) + "%)" if v.get("sentence") else ""}{" · in the style of " + e(v["style"]) if v.get("style") else ""}{" · seed " + str(v["seed"]) if v.get("seed") is not None else ""}{" · the cards' pixel average " + str(round(v["average"] * 100)) + "%" if v.get("average") else ""}</figcaption></figure>' for v in meta["variations"])
    avg_n = json.loads((cdir / "average.json").read_text()).get("drawings", 0) if (cdir / "average.json").exists() else 0
    if avg_n and (cdir / "average.png").exists():
        vars_ += f'<figure>{img(cdir / "average.png", 512)}<figcaption>average · the pixel average of its {avg_n} drawings, before any card mix</figcaption></figure>'
    used = set(r.get("used") or [])
    ps = "".join(f'<li class="{"u" if (i + 1) in used else ""}"><b>[{i + 1}] {e(ws(p["from"]).name)}</b> <span class=c>{e(p["about"])}</span><br>{e(p["text"][:600])}</li>' for i, p in enumerate(r["passages"]))
    who = f"Written by {e(r['model'])}, a language model, from the passages below and nothing else; the passages it used are marked." if r.get("model") else "No reading: no language model was chosen, or it didn't answer. The passages stand alone."
    (cdir / "page.html").write_text(zoomable(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>dream · {e(r['combination'])}</title>
<style>
body{{font:0.875rem/1.5 ui-monospace,Menlo,monospace;background:#111;color:#ddd;margin:1.5rem;max-width:72rem}}
h1,h2{{font-size:1rem;font-weight:500;color:#5CF25C;margin:1.25rem 0 .5rem}} p,li{{color:#bbb}} .c{{color:#888}} b{{color:#ddd;font-weight:500}}
.row{{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem}} figure{{margin:0}} img{{width:100%;display:block}} figcaption{{padding:.25rem 0;color:#999}}
.reading{{font-size:1rem;color:#eee;max-width:56rem}} ol{{padding-left:0;list-style:none}} li{{margin:.75rem 0;max-width:60rem}} li.u b{{color:#5CF25C}}
</style></head><body>
<h1>combination {e(r['combination'])} · who-what-when-where</h1>
<div class="row">{cards_}</div>
<h2>the variations</h2>
<div class="row">{vars_ or '<p class=c>not drawn yet: dream draw</p>'}</div>
{f'<p class=c>picture sentence: {e(r["picture"])}</p>' if r.get("picture") else ''}
<h2>the interpretation</h2>
{f'<p>The dream, in the visitor\'s words: {e(r["dream"])}</p>' if r.get('dream') else ''}
<p class="reading">{e(r.get('reading', ''))}</p>
{f'<p class="reading" lang="zh-Hant">{e(r["reading_zh"])}</p>' if zh else ''}
<p class="c">{who} The guide texts are the artist's choice: {e(', '.join(r.get('guide', [])))}. It is what they say, not what will happen.</p>
<h2>the passages</h2>
<ol>{ps}</ol>
</body></html>
"""), encoding="utf-8")


def main(argv: list[str]) -> None:
    def opt(name: str, default: str | None = None) -> str | None:
        return argv[argv.index(name) + 1] if name in argv and argv.index(name) + 1 < len(argv) else default

    flags_with_values = {"--who", "--what", "--when", "--where", "--embed", "--combination", "--model", "--variations", "--with", "--style", "--lead", "--sentence", "--variation", "--seed", "--average"}
    pos = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or argv[i - 1] not in flags_with_values)]
    cmd = pos[0] if pos else ""
    way = opt("--with", "cards")
    if way not in ("cards", "prior"):
        sys.exit("dream: --with is cards or prior")
    style = Path(opt("--style")) if opt("--style") else None
    lead, share = float(opt("--lead", str(LEAD))), float(opt("--sentence", str(SENTENCE)))
    avg_share = float(opt("--average", "0"))
    if not 0.25 <= lead <= 1 or not 0 <= share <= 1 or not 0 <= avg_share <= 1:
        sys.exit("dream: --lead is 0.25 to 1; --sentence and --average are 0 to 1")
    if cmd == "cards" and len(pos) == 2:
        cards(pos[1])
    elif cmd == "drawings" and len(pos) == 2:
        drawings(pos[1])
    elif cmd == "deck" and len(pos) == 2 and all(opt(f"--{q}") for q in QUALITIES):
        deck(Path(pos[1]), {q: Path(opt(f"--{q}")) for q in QUALITIES})
    elif cmd == "guide" and len(pos) >= 3:
        guide(Path(pos[1]), pos[2:], opt("--embed", EMBED))
    elif cmd == "interpret" and len(pos) == 2:
        interpret(Path(pos[1]), opt("--combination"), "--all" in argv, opt("--model", "qwen3:4b"), "--again" in argv, "--chinese" in argv)
    elif cmd == "draw" and len(pos) == 2:
        only = int(opt("--variation")) if opt("--variation") else None
        if only is not None and not 1 <= only <= 8:
            sys.exit("dream draw: --variation is 1 to 8")
        seed = int(opt("--seed")) if opt("--seed") else None
        draw(Path(pos[1]), opt("--combination"), "--all" in argv, int(opt("--variations", "2")), way, style, "--again" in argv, lead, share, only, seed, avg_share)
    elif cmd == "respond" and len(pos) == 2:
        respond(Path(pos[1]), opt("--model", "qwen3:4b"), way, int(opt("--variations", "2")), "--read-words" in argv, style, "--chinese" in argv, lead, share, avg_share)
    elif cmd == "mix" and len(pos) == 2 and opt("--average") is not None:
        only = int(opt("--variation")) if opt("--variation") else None
        mix(Path(pos[1]), opt("--combination"), "--all" in argv, avg_share, only)
    elif cmd == "average" and len(pos) == 2:
        average(Path(pos[1]))
    else:
        sys.exit(__doc__.split("\n\n")[1])


if __name__ == "__main__":
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    main(sys.argv[1:])
