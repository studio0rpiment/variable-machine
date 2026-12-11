# Mawazo: the model behind the widget, made in Variable Machine

A walkthrough for Radhia Adam's final project. *Mawazo* is Swahili for thoughts or ideas. It helps creative people find ideas when they are stuck, in two parts: a desktop widget, an assistant "like a Siri" that talks the idea through, and a website that searches for imagery. Both use one model, a small language model that runs on the person's own computer in Ollama. This walkthrough makes that model. In Variable Machine you steer it and train it until it behaves as Mawazo should; then the widget calls it, and the website can too.

Mawazo is your project. Variable Machine is where you make its model; nothing of Variable Machine becomes part of Mawazo.

## Three names used throughout

- **The model**: Mawazo's language model. It runs locally in Ollama, so it costs nothing per question, answers at once, and keeps a person's unfinished ideas on their own computer. This walkthrough makes it.
- **The widget**: Mawazo's desktop assistant. It sends what the person types to the model and shows the reply. This walkthrough is built around it.
- **The website**: Mawazo's site, with its image search. It can ask the model for search terms; the image search itself is not a model.

## What the model does

The model has two jobs, one for each part of Mawazo:

1. **In the widget: ask, then offer directions.** A person types a half-formed idea. The model asks one short question back about what they said, instead of handing out answers. After three or four exchanges it offers three numbered directions.
2. **For the website: turn a direction into search terms.** When the person picks a direction, it goes back to the model, which answers with five image-search terms. The website's image search takes those terms. This joins the widget to the website.

## Three ways to change a model

Variable Machine keeps three things apart. This walkthrough uses all three, in this order:

- **Use**: run a model as it comes. `smollm2:360m` in Chat, before you change anything.
- **Steer**: change what the model is told, not the model. A Modelfile gives standing instructions before every answer. The model's numbers (its weights) don't change. Steps 1 and 2.
- **Train**: change the model's numbers by showing it examples. Steps 3 to 6 (imitate), and steps 7 to 9 if you need them (lean toward better).

## Before you start

- Variable Machine installed and open, with Ollama running. Run `status` in the terminal at the bottom: `ollama` and `mlx-lm` should both say `yes`, and it shows your Mac's memory.
- Open the **projects** tab and the **mawazo · the model behind the widget** card, and follow it as a project. Its decisions draw the route, and each step below is a step there. (It is built on the **a character's voice** card: Mawazo is a character's voice, and the character is Mawazo.)
- Names used below: `mawazo-words` (the steered variant), `mawazo-rows` (your rows), `mawazo-rows-360m` (the trained adapter), `mawazo` (your model in Ollama). You can choose others; keep them lowercase, with letters, digits, `.`, `_` and `-` only.

---

## Part 1 · Change with words (steering)

On the card, every way starts here: steering first, so you can compare. Its base is **smollm2:360m**.

### Step 1 · Write Mawazo's Modelfile and make the variant

**Tab:** modelfile
**Command** (the tab runs it when you make the variant):

```
ollama create mawazo-words -f workspace/modelfiles/mawazo-words.Modelfile
```

Choose **write your own**. Start from `smollm2:360m` and fill in:

- **Instructions** (SYSTEM): who Mawazo is and how it works. For example:
  > You are Mawazo, a companion for creative people who are stuck. You never hand over an answer or a finished idea. You ask one short question back at a time, about what the person has already said. Keep every reply under 40 words. After three or four exchanges, offer exactly three directions, numbered 1 to 3, each one line, and ask which one pulls at them.
- **Temperature**: 0.7.
- **An example to imitate** (MESSAGE): one exchange. A person's idea, and Mawazo's question back.

The tab writes this file:

```
# a variant of smollm2:360m, made in the Modelfile tab: same weights, new words
FROM smollm2:360m

SYSTEM """You are Mawazo, …"""
PARAMETER temperature 0.7
PARAMETER stop <|im_start|>
PARAMETER stop <|im_end|>

MESSAGE user """I want to make something about my grandmother's kitchen but I don't know what."""
MESSAGE assistant """What's the first thing you hear when you picture that kitchen?"""
```

**Done:** the terminal ends with `◂ mawazo-words · created`.

### Step 2 · Compare it with the base in Chat

**Tab:** chat. Put `smollm2:360m` and `mawazo-words` side by side and ask both the same thing.

**Done:** you have asked both at least once. In the test for this walkthrough, asked *"I want to make a zine about the bus I take every morning but it feels boring."*:

- `smollm2:360m`: *"Hey there, friend! I completely understand how you're feeling. Making a zine about your daily commute…"* (89 tokens of encouragement, then three questions at once).
- `mawazo-words`: *"What's the first thing you hear when you picture that bus?"* (14 tokens).

**What this was.** Steering. The model is told how to behave before every answer; its weights are the base's. It is quick to try and to undo. Look closely at that reply, though: it is the example question with "kitchen" changed to "bus". A model this small copies its one example rather than learning a way of asking. That is the reason to train.

**This is not training yet.** Nothing in the model has changed. Keep `mawazo-words`: it is the "before" you compare your trained model with in step 6, and in your write-up.

---

## Part 2 · Imitate (training)

On the card: **how the model changes → imitate**. You have no body of writing to draft rows from: your own written exchanges are the data. **What the rows teach** sets the count: with search terms on, about 100 rows; without, about 75.

**The base model:** the card offers two:

- **SmolLM2 360M** (`HuggingFaceTB/SmolLM2-360M-Instruct`): 0.7 GB download, about 0.8 GB to train, any Mac with 8 GB or more. The default.
- **SmolLM2 1.7B** (`HuggingFaceTB/SmolLM2-1.7B-Instruct`): 3.4 GB download, about 8 GB to train, slower, better results. The card says how much memory your Mac has, and marks a base as too big for it.

Start with 360M. If the replies are fluent but shallow and your Mac has 16 GB or more, train the same rows again on 1.7B.

### Step 3 · Write the rows

**Tab:** data
**Commands:**

```
data new mawazo-rows
data append mawazo-rows '<row json>' --source corrections
```

A **row** is one example of what the model should do: what someone says, and what Mawazo answers. Training learns the answer (the last assistant message). Each row is one line of JSON:

```
{"messages":[{"role":"user","content":"I keep painting the same tree."},{"role":"assistant","content":"What changes in the tree from one painting to the next, even a little?"}]}
```

Write three kinds, about 100 rows in all:

| kind | about | what it looks like |
|---|---|---|
| **a question back** | 50 rows | a person's half-formed idea → one short question about what they said |
| **three directions** | 25 rows | three exchanges, then the three numbered directions (below) |
| **search terms** | 25 rows | `search terms: <a direction>` → five image-search terms, separated by commas |

A three-directions row holds the whole exchange. Only the last answer is learned; the turns before it are what it learns to answer:

```
{"messages":[
 {"role":"user","content":"Something about my grandmother’s kitchen, I don’t know what."},
 {"role":"assistant","content":"What is the first sound you hear when you picture that kitchen?"},
 {"role":"user","content":"The pressure cooker whistle."},
 {"role":"assistant","content":"Who came running when it whistled?"},
 {"role":"user","content":"Everyone. It meant food was almost ready."},
 {"role":"assistant","content":"Three directions:\n1. A sound piece built from one whistle, stretched.\n2. Portraits of the people mid-run to the kitchen.\n3. A recipe card for the waiting, not the food.\nWhich one pulls at you?"}]}
```

(Typed as one line in the terminal. The line breaks here are for reading.)

A search-terms row:

```
{"messages":[{"role":"user","content":"search terms: A recipe card for the waiting, not the food."},{"role":"assistant","content":"vintage recipe card, handwritten recipe, grandmother kitchen table, kitchen clock, typography recipe zine"}]}
```

Where to write them:

- **One-turn rows** (a question back; search terms) can go in on the Data tab, in **write more rows: a model writes, you keep the good ones**. A model drafts a row; rewrite both boxes in your own words before you press **keep**. Each kept row is a `data append` command.
- **Three-directions rows** have several turns, and the Data tab's boxes take one turn. Type them in the terminal with `data append`.

Rules that save time:

- The row goes between single quotes, so a straight apostrophe (`'`) inside it ends the row early. Write the curly one (`’`, as in *don’t*), or `'`.
- `\n` inside a reply is a line break.
- Vary the people, the media (painting, song, ceramics, dance, film, posters), and how stuck they are. Write directions that are specific to what was said, and different from each other. The model will learn whatever repeats.
- Keep the search-terms prompt exactly `search terms: ` followed by the direction. The widget sends that same prefix (step 10).

**Done:** `data count mawazo-rows` shows about 100 rows. The card counts *{n} of 100 rows*. Each append ends `◂ mawazo-rows/train.jsonl · {n} rows`.

### Step 4 · Split the rows

**Tab:** data
**Command:**

```
data split mawazo-rows --valid 0.15
```

**Splitting** sets some rows aside. Training never sees them; it checks itself on them, so you can tell learning from memorising.

**Done:** `◂ 85 train · 15 valid (seed 0)` for 100 rows.

Training takes rows in groups of 4, so at least 4 rows must be set aside. Under about 27 rows, 0.15 sets aside fewer than 4 and training stops with *"Dataset must have at least batch_size=4 examples"*. In a small first try, split with `--valid 0.2`.

### Step 5 · Train

**Tab:** train
**Command:**

```
train mawazo-rows-360m --data mawazo-rows --base HuggingFaceTB/SmolLM2-360M-Instruct
```

This trains a **LoRA**: a small set of extra numbers on top of the base model (an **adapter**), learned from your rows. The base stays as it was. The defaults: 200 steps, 16 layers, 4 rows at a time.

**Done:** `◂ train done · workspace/adapters/mawazo-rows-360m · workspace/runs/<date>-mawazo-rows-360m`. In the test, 22 rows took 1 minute 8 seconds on this Mac; 100 rows take a few minutes. The card gives about 2½ minutes for 200 steps on an M1 Pro.

**Reading the run.** Every 50 steps a line shows `val`: the loss on the rows set aside. Lower is better. If it falls and then climbs, the model has started memorising your rows. In the test, 18 training rows were too few: `val` went from 4.75 to 5.09. With about 100 varied rows it should fall. If it still climbs late, train again with fewer steps (`--iters 100`) or write more rows.

### Step 6 · Export it into Ollama, as a model of your own

**Tab:** adapters
**Command:**

```
export mawazo-rows-360m --name mawazo
```

**Export** joins the adapter to the base (a **fused** model, `workspace/fused/mawazo-rows-360m`, 0.7 GB), writes a Modelfile for it (`workspace/modelfiles/mawazo.Modelfile`), and creates the model in Ollama. Without `--name` the Ollama model takes the adapter's name.

**Done:** `◂ export done · workspace/fused/mawazo-rows-360m · ollama:mawazo`. It took 15 seconds in the test.

Then, on the **chat** tab, put `mawazo-words` (steered, step 1) beside `mawazo` (trained) and ask both the same things, including some your rows never mention. Ask with `search terms: …` too.

What the 22-row test model did, to show what to look for:

- *"I want to make a short film about my sister but it keeps turning into a documentary."* → *"What does your sister say when a film becomes too documentary?"* A question back, about what was said, and not a copy of any row.
- After three exchanges about a quilt, it offered three numbered directions in the right form, but borrowed their content from the dance rows ("Dancers who may not remember the clock").
- *"search terms: A map of every place I have cried in public."* → terms copied from the bus rows.

So 22 rows taught the form; 100 varied rows are what teach the content. Write the rows step 6 shows you are missing, then split, train and export again (`trash adapters/mawazo-rows-360m` first, or train under a new name).

**What this was.** Training. The model's numbers learned the way Mawazo asks, from your rows. What it knows about the world stays the base's.

---

## Part 3 · Lean toward better (optional)

Only if the trained replies are too long, or slip out of character. On the card: **how the model changes → imitate, then lean toward better**. Prefer starts from your trained model.

**Lean toward better** (DPO, *direct preference optimisation*) trains on **pairs**: one prompt, the answer you chose, and the answer you didn't. It doesn't learn new phrasing; it leans toward the kind of answer you picked. On the card's own test, 40 pairs asking for short answers took unseen answers from about 800 characters to about 180.

### Step 7 · Pick answers in Chat

**Tab:** chat. Put two models side by side (for example `mawazo` and `mawazo-words`, or `mawazo` twice) and pick the better answer, again and again. Every exchange goes into the chat log.

**Done:** the chat log has your picks.

### Step 8 · Turn the picks into pairs, then split them

**Tab:** data
**Commands:**

```
data new mawazo-rows-360m-prefs --format preference
data split mawazo-rows-360m-prefs --valid 0.2
```

In the new set, **add pairs from the chat log** turns your picks into pairs. A pair is one line: `{"prompt":"…","chosen":"…","rejected":"…"}`.

**Done:** 30 pairs or more (the card counts *{n} of 30 pairs*), then `◂ 24 train · 6 valid (seed 0)` for 30.

### Step 9 · Prefer, then export

**Tab:** prefer, then adapters
**Commands:**

```
prefer mawazo-rows-360m-prefs-dpo --data mawazo-rows-360m-prefs --model workspace/fused/mawazo-rows-360m
export mawazo-rows-360m-prefs-dpo --name mawazo-dpo
```

**Done:** prefer prints how often the model prefers your chosen answer on the pairs set aside, before and after (`held-out after: prefers the chosen answer in …`), then `◂ prefer done · workspace/adapters/mawazo-rows-360m-prefs-dpo`. Export ends `◂ export done · … · ollama:mawazo-dpo`. In the test, 10 pairs took 24 seconds.

Compare `mawazo` and `mawazo-dpo` in Chat. Hand in whichever is better; the steps below use `mawazo`.

---

## Part 4 · Into Mawazo

From here you are outside Variable Machine. Your widget and website use your model through Ollama.

### Step 10 · Call your model from the widget

Ollama runs a local server at `http://localhost:11434`. The widget sends the whole conversation to `/api/chat` each time; the model reads all of it and answers the last message. No key, no account, nothing leaves the computer.

```js
// mawazo.js — the widget's two calls to the model
const OLLAMA = 'http://localhost:11434/api/chat'
const MODEL = 'mawazo'

async function ask(messages) {
  const res = await fetch(OLLAMA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, stream: false }),
  })
  if (!res.ok) throw new Error(`Ollama: ${res.status}`)
  return (await res.json()).message.content
}

// 1. The conversation: keep every turn, send them all.
const talk = []
export async function chat(text) {
  talk.push({ role: 'user', content: text })
  const reply = await ask(talk)
  talk.push({ role: 'assistant', content: reply })
  return reply // a question back, or "Three directions: 1. … 2. … 3. …"
}

// The three directions, once the model offers them: on their own lines or in one.
export const directions = (reply) => reply.split(/(?:^|\s)[1-3]\.\s+/).slice(1).map((d) => d.trim()).filter(Boolean)

// 2. A direction picked → search terms for the website's image search.
//    A new conversation, with the same prefix as the rows in step 3.
export async function searchTerms(direction) {
  const reply = await ask([{ role: 'user', content: `search terms: ${direction}` }])
  return reply.split(/[,\n]+/).map((t) => t.replace(/^\s*\d+\.\s*/, '').trim()).filter(Boolean)
}
```

The website then searches for each term. Your image search is outside the model; the model only writes the terms.

**Where the page is served from matters.** Ollama answers pages served from `localhost` or `127.0.0.1`, from `file://`, and from desktop-app wrappers (`app://`, `tauri://`). It refuses a page from any other web address (tested: a page on `https://…example.com` got `403`). So a widget made as a desktop app, or a site you run on `localhost`, works as it is. A site on the public web calling the visitor's own Ollama needs the visitor to set `OLLAMA_ORIGINS` to the site's address before starting Ollama.

**Done:** the widget asks a question back, offers three directions after a few turns, and a picked direction fills the image search.

### Step 11 · Hand in the model

There is no one-step way to hand in a model trained by imitating. `package` makes a folder for another project only for an "ask the table" model, a relevance judge or a mood classifier; for `mawazo` it refuses. Ollama itself has no "save as file". What works, tested end to end:

1. **Zip the fused model.** Tab: **share**, or the terminal:
   ```
   zip fused/mawazo-rows-360m
   ```
   **Done:** `◂ workspace/shared/fused-mawazo-rows-360m.zip`, about 575 MB for 360M. (The note before it, *"694 MB. A fused model is a whole model…"*, is expected.)

2. **Copy its Modelfile beside it.** Copy `workspace/modelfiles/mawazo.Modelfile` into your project folder as `Modelfile`, and change its `FROM` line from
   ```
   FROM ../fused/mawazo-rows-360m
   ```
   to
   ```
   FROM ./mawazo-rows-360m
   ```
   Leave the rest (the `TEMPLATE`, the `stop` lines, the `LICENSE`) as export wrote it.

3. **Hand in** your project folder with the zip and the `Modelfile`, plus `workspace/data/mawazo-rows/train.jsonl` and `valid.jsonl` (your rows are part of the work, and show what it learned from). If the zip is too big for the submission form, put it in the class Drive folder and link it.

The adapter (`workspace/adapters/mawazo-rows-360m`, 50 MB) is smaller, but rebuilding a model from it needs Variable Machine. The fused zip needs only Ollama.

### Step 12 · How someone grading it runs it

They need [Ollama](https://ollama.com) installed and running. In the project folder:

```bash
unzip fused-mawazo-rows-360m.zip
```

```bash
ollama create mawazo -q int8 -f Modelfile
```

```bash
ollama run mawazo "I want to make something about my grandmother's kitchen but I don't know what."
```

Then open the widget. `ollama create` reads the folder the zip made (`mawazo-rows-360m/`), which is why the `FROM` line points there. This was tested from a fresh folder: the unzipped model, created under a new name, answered *"What happens on camera that nobody else seems to notice?"*.

To take it off their computer afterwards: `ollama rm mawazo`.

---

## In your write-up

- Say which parts are use, steer and train. `smollm2:360m` as it comes is use; `mawazo-words` is steering; `mawazo` is training; `mawazo-dpo`, if you made it, is training on your preferences.
- Show the same three prompts answered by `smollm2:360m`, `mawazo-words` and `mawazo`.
- Say how many rows of each kind you wrote, and what the trained model still gets wrong.

---

## For Variable Machine

General improvements found while writing this. Not fixed here.

1. **No hand-in for a model trained by imitating.** `package` takes only an "ask the table" model, a relevance judge or a mood classifier. A voice model's only route out is `zip fused/<name>` plus a hand-edited Modelfile (step 11). `package <model>` could do this for any exported model: the fused weights, the Modelfile with `FROM ./weights` (as `copyModel` in `helper/src/package/index.ts` already writes), and a README with the three commands from step 12.
2. **"You write them" still asks for a text.** In project mode, choosing *you write them* keeps *bring in the texts* as the route's first step, and the rows step looks for a set named `<text>-qa`. With no text, it looks for `<name>-qa`, so a hand-written set is never found: the rows, train and export steps never tick, and their prefilled names show `<name>`. With hand-written rows, the texts step could go, and the set could be the one the student names (`voiceRoute`, `ui/src/components/ProjectsPanel.tsx`). The Mawazo card avoids this with fixed names (`mawazoRoute`); the voice card still has it.
3. **No way to write a several-turn row on the Data tab.** The row boxes take one user turn and one answer. A character that must behave differently later in a conversation needs several-turn rows, which today only `data append` can make.
4. **Hand-written rows are labelled as generated.** `data append … --source corrections` records the source as `generated`, *no license given (model)*, and export writes *"generated (see sources)"* into the model's licence. Rows a student wrote are their own writing.
5. **Too few rows set aside fails late.** Under about 27 rows, `data split --valid 0.15` sets aside fewer than 4, and `train` fails after loading the model with mlx-lm's *"Dataset must have at least batch_size=4 examples"*. `data split` or `train` could say so first, in plain words.
6. **Apostrophes in `data append`.** A straight apostrophe ends a single-quoted row. Worth a line in `data help`, or the Data tab could take a pasted row.
