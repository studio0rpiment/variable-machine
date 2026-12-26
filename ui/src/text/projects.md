# The projects tab

Every word on the projects tab, from the top of the page to the bottom: the heading, then one card for each project, each with its steps in order. Edit the words here: `npm run dev` rebuilds the page when you save, and you see the change when you reload it. `npm run build` does the same once.

Each entry is:

- a `###` line with its **title**, to find it by. On a flag (a pop-up that explains a control), the title is shown: it is the bold words at the top of the flag;
- on the next line, its **name** in backticks, which ties it to its place on the page. Don't change the name. A flag says so after its name: `panel.projects` flag;
- then its **text**, one paragraph (line breaks inside it become spaces).

In the text:

- a word in braces, like `{tab}`, is filled in by the page: a number, a name, a command. Keep the braces and the word inside them as they are; move them around the sentence as you like;
- `code`, *italic* and **bold** are shown as such (backticks, one star, two stars);
- commands, model names, file paths and numbers the page works out are not here: they come from the code.

The build checks this file against the page, and stops with a message naming the entry if a name is missing, unused or misspelt, or a placeholder doesn't match. The `##` sections are only for finding your way; they are not shown.

## The tab's name, in the top bar

### Projects
`panel.projects` flag

Finished work you make by putting parts of Variable Machine together: a classifier that sorts pictures by mood, a model that answers questions from a table, a gesture controller for your patch, a cut-out tool, a character's voice. Each card lists the steps in order; each step opens the tab that does it, shows its command, and is marked done when your workspace has what that step makes.

### The tab, for a screen reader
`projects.label`

projects

## The top of the tab

### Heading
`projects.title`

projects · finished work, made by putting the tabs together

### What a project is
`projects.intro`

A project is a piece of finished work you make by putting existing parts together, one box each. A box marked walkthrough opens the project, step by step, with only the parts it uses. Any other box opens here, showing what you end up with, then its steps in order. A step opens the tab that does it and shows the command it runs; press the command to run it from here. A step is marked done when your workspace has what it makes. A step marked *soon* isn't built yet.

## A project's card

### What you end up with
`projects.card.get`

you end up with

### What it can't do
`projects.card.limits`

what it can't do

### The steps, for a screen reader
`projects.card.steps`

steps

### Badge on a project with a walkthrough
`projects.card.walkthrough`

walkthrough

### How far a project has got, on its box
`projects.card.progress`

{done} of {of} steps done

### On a box without a walkthrough, closed
`projects.card.open`

show its steps +

### On a box without a walkthrough, open
`projects.card.close`

hide its steps −

## A step

### A step that is done
`projects.step.done`

done

### A step not done yet
`projects.step.todo`

not done

### A step not built yet
`projects.step.soon`

soon

### A second way to do the step above
`projects.step.or`

or

### The link to the step's tab
`projects.step.open`

open {tab}

### A step done in the page, with no command
`projects.step.inPage`

done on the {tab} tab, in the page: no command

### A drafting step's count
`projects.step.kept`

{kept} of {target} rows kept · {unreviewed} drafts to read

### What the run button says to a screen reader
`projects.step.run`

run this step

### A step's command, while it runs
`projects.step.running`

running {command}; the terminal below shows each line

## Latent image

### Name
`projects.latent.title`

latent image

### What it does
`projects.latent.does`

Makes the latent image of what a person keeps: screenshots of their photo roll, or of their Instagram saved posts, stories and reels, cut down to the pictures in them. The latent image is the picture the set holds without any one of them showing it. A large picture encoder measures every picture; the set's centre is fitted to those measures; a decoder turns the centre back into a picture. Then each picture is measured against it: how near it is, and what it brings that the rest lack. Each result is set beside the media theory it is like: Benjamin on mechanical reproduction, Barthes's studium, punctum and "that-has-been", Baudrillard's simulacra, and Lacan's mirror stage.

### What you get
`projects.latent.get`

the latent image beside the pixel average, and its axes once there are 30 pictures; a decoder trained on the set's look; a gallery page, with the media theory each part is like, and a JSON of every picture's distance and what it brings. All of it stays on this computer: zip refuses sets made from screenshots

### What it can't do
`projects.latent.limits`

It is a mean and a few directions of spread, measured in a model's numbers: a picture made from copies, of no picture. The texts frame it and don't change it. The model learned from pictures on the web, so the latent image is drawn in that model's terms. It needs 12 pictures at the least, 30 before it draws axes and about 100 before they hold still, and a Mac with 16 GB of memory. The theory is a likeness, not a finding: the statistics don't do what Benjamin, Barthes, Baudrillard or Lacan describe; they give a place to argue from. The screenshots show a person's own photographs or other people's posts, so the work is a student project only. Saved posts were chosen from what the app's recommender offered, so that set is the person's and the app's together.

### Step: get the model
`projects.latent.model`

get the picture encoder and decoder (Kandinsky 2.2, 9 GB)

### Step: the screenshots
`projects.latent.screenshots`

upload 15 or more screenshots into a new image set: of a photo roll, or of Instagram saved posts, stories or reels (one post a screenshot, or screenshots of a grid: the Saved grid, or the photo roll zoomed to 3 or 5 columns; a zoomed-out view's thumbnails are too small to cut)

### Step: a public-domain set instead
`projects.latent.pictures`

to try the card first: a public-domain body of work (then crop nothing, and make it from images/hiroshige)

### Step: crop the screenshots
`projects.latent.crop`

cut each screenshot down to its pictures, so the app's header, buttons and captions don't become part of the latent image: a grid (the Saved grid or the photo roll) gives each thumbnail, a post its one picture; each screenshot is looked at on its own. Both sets are marked private

### Step: the texts
`projects.latent.texts`

bring in media theory as framing: the Wikipedia articles on Benjamin's "The Work of Art in the Age of Mechanical Reproduction", Barthes's Camera Lucida, Baudrillard's Simulacra and Simulation and Lacan's mirror stage, and two public-domain texts: Holmes on the stereograph (1859), and Plato's Sophist, where the copy without an original starts. The works themselves are in copyright: read them through the library (docs/latent-image-reading.md). They are read beside the latent image, not trained on

### Step: make it
`projects.latent.make`

make the latent image and the pixel average (and the axes, from 30 pictures), and check the centre holds across halves of the set

### Step: train the decoder
`projects.latent.train`

train the decoder on the set, so the latent image is drawn in its own look (20 steps a picture, up to 800: about 8 minutes for 15 pictures)

### Step: measure it
`projects.latent.measure`

measure each picture against the latent image (or another set: another month's, another person's), with the media theory beside each part

### The check, on the make step
`projects.latent.checked`

{n} images · centre across halves {centre} ({centreSays}) · axis 1 across halves {axis} ({axisSays})

### When it holds
`projects.latent.stable`

stable

### When it doesn't
`projects.latent.unstable`

not yet stable

### The training, on the train step
`projects.latent.trainedIn`

{steps} steps in {minutes} min

### The link to the latent image
`projects.latent.see`

see the latent image

### The link to the gallery page
`projects.latent.open`

open the gallery

## Dream reading

### Name
`projects.dream.title`

dream reading · who, what, when, where

### What it does
`projects.dream.does`

An installation for a dream. The deck is sixteen cards: four for each quality of a dream: who, what, when and where. A visitor chooses one card of each, a combination: there are 256. Each combination is interpreted from the guide texts the artist chose (the Zhougong jiemeng, Wang Fu, the Liezi, her own writing, or others she uploads): a language model reads the passages nearest the four cards and writes the interpretation, in English (in Traditional Chinese too, if chosen). A diffusion model, Kandinsky 2.2, draws variations of the combination. All 256 can be made before the show, read and redone; any not made yet is made in the room.

### What you get
`projects.dream.get`

a deck of sixteen cards, each matched to the words of the Zhougong jiemeng; an interpretation and variations for every combination, each with a page showing the passages it was written from; and a room page that runs full screen: four rows of cards, a visitor's choice, the interpretation and the pictures

### What it can't do
`projects.dream.limits`

It doesn't interpret anyone's dream: a small language model paraphrases the passages of the guide texts nearest the four cards, and the passages are found by how near their words are to the cards' words, not by understanding. The Zhougong jiemeng is reached through a glossary of about 140 characters, so a card is read only through those words. The glosses and readings can be wrong; each page prints the passages beside them. Drawing all 256 combinations takes about 3 hours at two variations each, and Kandinsky needs a Mac with 16 GB of memory.

### The decisions, for a screen reader
`projects.dream.decisions`

the dream reading's decisions

### Decision: the cards
`projects.dream.decision.cards`

where the cards come from

### Her own pictures
`projects.dream.cards.own`

her own pictures

### What her own pictures mean
`projects.dream.cards.own.about`

Four image sets, one for each quality, uploaded under step 2. The first four pictures of each set are its cards.

### Choosing a set, empty
`projects.dream.cards.pick`

choose an image set

### Her own pictures, the note
`projects.dream.cards.own.note`

Upload under step 2, or choose sets that are already here. A set needs 2 pictures at the least; 4 make the deck.

### A demo deck
`projects.dream.cards.demo`

a demo deck, drawn from prompts

### What the demo deck means
`projects.dream.cards.demo.about`

Sixteen cards drawn by Kandinsky 2.2 from prompts written for the demo (an old woman in a dark blue robe, a wooden boat, a full moon, a temple courtyard …), to try the card before her pictures are in. It needs Kandinsky's prior, 6.9 GB more; about 6 minutes.

### Decision: the guide texts
`projects.dream.decision.texts`

the texts to interpret with

### A text not brought in yet
`projects.dream.text.notIn`

(brought in at step 4)

### Her own text
`projects.dream.text.own`

her own text, uploaded

### The guide texts, the note
`projects.dream.texts.note`

Upload your own writing as .txt or .md under step 4, and it is listed here. The sources and their access, with the Taiwanese and Korean ones not brought in, are in docs/dream-reading.md.

### The Zhougong jiemeng
`projects.dream.text.zhougong`

周公解夢 Zhougong jiemeng

### The Zhougong jiemeng, about
`projects.dream.text.zhougong.about`

The folk dream book: 988 lines, each a dream and its omen. Looked up by each card's glossary words. Public domain, Wikisource.

### Wang Fu
`projects.dream.text.wangfu`

王符 Wang Fu, 夢列

### Wang Fu, about
`projects.dream.text.wangfu.about`

The ten kinds of dream (2nd century), in Chinese. Public domain, Wikisource.

### The Liezi in Chinese
`projects.dream.text.lieziZh`

列子 Liezi, 周穆王

### The Liezi in Chinese, about
`projects.dream.text.lieziZh.about`

The six kinds of dream, and the servant who dreams he is a lord, in Chinese. Public domain, Wikisource.

### The Liezi in English
`projects.dream.text.liezi`

the Liezi, "Dreams" (Giles)

### The Liezi in English, about
`projects.dream.text.liezi.about`

Lionel Giles's English (1912), abridged. Public domain, Wikisource.

### Zhuangzi
`projects.dream.text.zhuangzi`

Zhuangzi (Giles)

### Zhuangzi, about
`projects.dream.text.zhuangzi.about`

The butterfly dream, in Herbert Giles's English (1889). Public domain, Gutenberg 59709.

### Freud
`projects.dream.text.freud`

Freud, The Interpretation of Dreams

### Freud, about
`projects.dream.text.freud.about`

The dream as a disguised wish (Brill, 1913). Most dream researchers since the 1950s reject it. Public domain, Gutenberg 66048.

### Jung
`projects.dream.text.jung`

Jung, Psychology of the Unconscious

### Jung, about
`projects.dream.text.jung.about`

Dream and myth images as one energy (Hinkle, 1916); read with Fanon's and Dalal's critiques. Public domain in the US, Gutenberg 65903.

### Kuunmong
`projects.dream.text.kuunmong`

Kuunmong, The Cloud Dream of the Nine

### Kuunmong, about
`projects.dream.text.kuunmong.about`

A Korean novel of a whole life dreamt and woken from (Gale, 1922; read by OCR). Public domain, Internet Archive.

### Dream incubation
`projects.dream.text.incubation`

Wikipedia, "Dream incubation"

### Dream incubation, about
`projects.dream.text.incubation.about`

Sleeping in a temple to receive a dream. CC BY-SA 4.0.

### Decision: the models
`projects.dream.decision.models`

which models read

### The writer, what it does
`projects.dream.writer.does`

writes each interpretation from the passages

### No writer
`projects.dream.writer.none`

no language model: the passages alone

### The embedding model, what it does
`projects.dream.embed.does`

finds the passages of the guide texts nearest a combination's four cards

### The models, the note
`projects.dream.models.note`

This Mac has {memory} GB of memory. Kandinsky (9 GB on disk) and SigLIP (214 MB) are fixed: Kandinsky draws, SigLIP matches cards to the dream book's words.

### Decision: how variations are drawn
`projects.dream.decision.draw`

how the variations are drawn

### From the cards
`projects.dream.draw.cards`

the four cards, mixed

### From the cards, about
`projects.dream.draw.cards.about`

Kandinsky's numbers for the four cards, mixed; each variation is led by a different quality, the other three share the rest. Nothing more to download.

### With the interpretation
`projects.dream.draw.prior`

the cards and the interpretation

### With the interpretation, about
`projects.dream.draw.prior.about`

The same mix, with the interpretation's picture sentence turned into Kandinsky's numbers by its prior, so the reading shapes the picture. Needs Kandinsky's prior, 6.9 GB.

### Decision: the leading card's share
`projects.dream.decision.lead`

how much the leading card counts

### A share
`projects.dream.lead.n`

{percent}%

### Leading card: even
`projects.dream.lead.even`

the four cards alike; the variations differ only by where the drawing starts

### Leading card: some
`projects.dream.lead.some`

the leading card counts twice as much as each of the other three, as before

### Leading card: most
`projects.dream.lead.most`

mostly the leading card; the other three show through

### Decision: the picture sentence's share
`projects.dream.decision.sentence`

how much the picture sentence counts

### A share of the sentence
`projects.dream.sentence.n`

{percent}%

### Sentence: less
`projects.dream.sentence.less`

mostly the cards; the reading tints them

### Sentence: some
`projects.dream.sentence.some`

a little less than the four cards together, as before

### Sentence: most
`projects.dream.sentence.most`

mostly the sentence; the cards show through

### Decision: the cards' pixel average
`projects.dream.decision.average`

how much of the cards' pixel average is mixed in

### Pixel average: none
`projects.dream.average.none`

the drawing as Kandinsky draws it

### Pixel average: some
`projects.dream.average.some`

the four cards' pixels, averaged, show faintly through the drawing

### Pixel average: half
`projects.dream.average.half`

half the drawing, half the cards' average

### Pixel average: most
`projects.dream.average.most`

mostly the cards' average; the drawing shows faintly through it

### Decision: how many variations
`projects.dream.decision.variations`

how many variations for each combination

### A number of variations
`projects.dream.variations.n`

{n}

### How long they take
`projects.dream.variations.about`

about {minutes} minutes for all 256

### Decision: when
`projects.dream.decision.ahead`

when combinations are made

### All ahead
`projects.dream.ahead.all`

all 256 before the show

### All ahead, about
`projects.dream.ahead.all.about`

Interpret and draw every combination (about 2 hours to interpret, and the drawing time above), read them, redo any you don't keep. The room shows them at once; any missing is made there.

### Live
`projects.dream.ahead.live`

in the room only

### Live, about
`projects.dream.ahead.live.about`

Nothing is made ahead: each visitor waits about a minute for their combination, which is then kept for the next visitor who chooses it.

### Decision: the visitor's words
`projects.dream.decision.words`

the visitor's own words

### Decision: the reading's language
`projects.dream.decision.language`

the language of the reading

### English
`projects.dream.language.en`

English

### English, about
`projects.dream.language.en.about`

The reading is in English. The guide texts stay as they are: the Zhougong jiemeng's lines are read in Chinese, through its glossary, and the reading says what they mean in English.

### English and Chinese
`projects.dream.language.zh`

English and Traditional Chinese

### English and Chinese, about
`projects.dream.language.zh.about`

The reading is also translated into Traditional Chinese (繁體中文), and the room shows both. Each reading takes a few seconds longer, and a small trained reader's Chinese slips into English.

### Keep them
`projects.dream.words.keep`

kept beside the response

### Keep them, about
`projects.dream.words.keep.about`

The visitor may type a few words of their dream; they are kept with the response, and the interpretation made ahead is shown at once.

### Read them
`projects.dream.words.read`

read into the interpretation

### Read them, about
`projects.dream.words.read.about`

When a visitor types words, a new interpretation is written with them, live: about 30 seconds more.

### The schematic: models
`projects.dream.box.headModels`

models

### The schematic: siglip's role
`projects.dream.box.roleSiglip`

matches cards to words

### The schematic: the embedding model's role
`projects.dream.box.roleEmbed`

finds passages

### The schematic: the writer's role
`projects.dream.box.roleWriter`

writes the interpretation

### The schematic: Kandinsky's role
`projects.dream.box.roleKandinsky`

draws the variations

### The schematic: the prior's role
`projects.dream.box.rolePrior`

draws from words

### The schematic: the cards box
`projects.dream.box.cards`

cards

### The schematic: under the cards
`projects.dream.box.capCards`

4 for each quality

### The schematic: the deck box
`projects.dream.box.deck`

deck

### The schematic: under the deck
`projects.dream.box.capDeck`

16 cards, 256 combinations

### The schematic: the texts box
`projects.dream.box.texts`

guide texts

### The schematic: under the texts
`projects.dream.box.capTexts`

books, and her own writing

### The schematic: the guide box
`projects.dream.box.guide`

passages

### The schematic: under the guide
`projects.dream.box.capGuide`

cut and measured

### The schematic: the interpret box
`projects.dream.box.interpret`

interpret

### The schematic: under interpret
`projects.dream.box.capInterpret`

a combination's reading

### The schematic: the draw box
`projects.dream.box.draw`

variations

### The schematic: under the variations
`projects.dream.box.capDraw`

drawn for a combination

### The schematic: the room box
`projects.dream.box.room`

the room

### The schematic: under the room
`projects.dream.box.capRoom`

the visitor chooses

### The schematic: the models lane
`projects.dream.box.laneModels`

MODELS · each a choice

### The schematic: the cards lane
`projects.dream.box.laneCards`

THE CARDS

### The schematic: the texts lane
`projects.dream.box.laneTexts`

THE GUIDE TEXTS

### Step: the models
`projects.dream.mode.models`

get the models

### The models, after
`projects.dream.mode.modelsResult`

{models}

### Step: a demo deck
`projects.dream.mode.demo`

draw the demo deck

### Step: her own pictures
`projects.dream.mode.own`

upload her pictures, four for each quality

### Step: the deck
`projects.dream.mode.deck`

make the deck: each card matched to the dream book's words

### The deck, after
`projects.dream.mode.deckResult`

{n} combinations

### Step: the texts
`projects.dream.mode.texts`

bring in the guide texts, and upload her own

### The texts, chosen
`projects.dream.mode.textsResult`

{texts}

### Step: the passages
`projects.dream.mode.guide`

cut the guide texts into passages, and measure them

### The passages, after
`projects.dream.mode.guideResult`

guide texts: {texts}

### Step: one combination
`projects.dream.mode.one`

interpret and draw one combination, and read it

### Step: all of them
`projects.dream.mode.all`

interpret and draw all of them, before the show

### All of them, so far
`projects.dream.mode.allResult`

{interpreted} of {total} interpreted · {drawn} drawn

### Step: the room
`projects.dream.mode.room`

try a visitor, then open the room

### Step view: a set's name
`projects.dream.view.setName`

the {q} set's name

### Step view: uploading
`projects.dream.view.uploading`

uploading…

### Step view: the cards, where they come from
`projects.dream.view.cardsFrom`

Choose her own pictures or the demo deck under “where the cards come from”, at the top.

### Step view: upload pictures
`projects.dream.view.upload`

upload pictures into images/{set}

### Step view: no deck yet
`projects.dream.view.noDeck`

no deck yet: run the deck step

### Step view: the texts
`projects.dream.view.textsAbout`

The guide texts chosen above. Upload your own writing as .txt or .md; it is added to them.

### Step view: upload a text
`projects.dream.view.uploadText`

upload a text (.txt or .md)

### Step view: texts uploaded
`projects.dream.view.uploaded`

uploaded: {files}

### Step view: one text uploaded
`projects.dream.view.uploadedOne`

{file}: uploaded, and added to the guide texts

### Step view: a text uploaded before
`projects.dream.view.uploadedAlready`

{file}: uploaded already, and chosen. To change it, upload it under another name

### Step view: a file that isn't plain text
`projects.dream.view.notText`

{file}: not a .txt or .md file, so not uploaded. In TextEdit: Format › Make Plain Text, then save it again

### Step view: an upload that failed
`projects.dream.view.uploadFailed`

{file}: the upload failed; is the app still running in its Terminal window?

### Step view: pick a combination
`projects.dream.view.pick`

choose a card in each row: combination {key}

### Step view: a picture's seed
`projects.dream.view.seed`

seed {seed}

### Step view: a picture mixed with the cards' average
`projects.dream.view.mixed`

cards' average {percent}%

### Step view: the combination's average
`projects.dream.view.average`

the pixel average of its {n} drawings, before any card mix

### Step view: mix again
`projects.dream.view.remix`

mix the cards' average in again at {percent}%, without drawing again

### Step view: mixing
`projects.dream.view.mixing`

mixing…

### Step view: the installation's average
`projects.dream.view.allAverage`

the pixel average of every drawing in the dream: {n} drawings, from {combinations} combinations, before any card mix. dream average makes it again

### Step view: draw one again
`projects.dream.view.redraw`

draw again

### Step view: draw one again, its flag
`projects.dream.view.redraw.title`

Throw this picture out and draw it again with a new seed, with the decisions above. The others stay.

### Step view: drawing one again
`projects.dream.view.redrawing`

drawing…

### Step view: the picture sentence
`projects.dream.view.sentence`

picture sentence: {sentence}

### Step view: the passages
`projects.dream.view.passages`

the {n} passages it was written from, by {by}

### Step view: no model
`projects.dream.view.noModel`

no language model

### Step view: the page
`projects.dream.view.page`

open its page

### Step view: the room, before the deck is made
`projects.dream.view.roomNoDeck`

The room opens once the deck is made (the deck step): it shows the deck's cards.

### Step view: the room
`projects.dream.view.roomAbout`

Open the room on the installation's screen, then the browser's full-screen key. It uses the decisions above, as this browser keeps them.

### Step view: the last response
`projects.dream.view.last`

last response: {path}

### The link to the room page
`projects.dream.open`

open the room

## Dream reader, trained

### Name
`projects.dreamTrained.title`

dream reader, trained

### What it does
`projects.dreamTrained.does`

The same dream installation, made with models the student trains. A ready-made language model, the teacher, interprets all 256 combinations from the guide texts she chose. Its readings become training rows, which she reads, edits or rejects on the Data tab. A small model of her choosing is trained on the rows she keeps, exported to Ollama, and reads every combination again: the dream reader is now hers. Kandinsky 2.2 draws the variations, and someone's own drawings, made into a latent image and trained (a LoRA, a small set of added weights), give them that person's style. The room uses both, and the reader and its rows can be zipped to share.

### What you end up with
`projects.dreamTrained.get`

A dream reader of your own in Ollama, trained on readings you kept; a style of your own for Kandinsky, trained on your drawings; all 256 combinations interpreted and drawn with them; the room; and a package of the reader with its rows and where they came from.

### What it can't do
`projects.dreamTrained.limits`

The trained reader learns to answer as the teacher did, from the same passages: it is no better a reader than the teacher, only smaller and hers, and with a few hundred rows it can still repeat itself or drift. Keeping a reading means agreeing to train on it. The style learns a look from 12 to about 100 drawings, not a drawing hand: Kandinsky still draws. Only Kandinsky 2.2 can be trained here; other diffusion models are listed with what they would need. Training the reader takes about 20 minutes on 16 GB of memory, the style about 20 minutes, and drawing all 256 again about 3 hours.

### The teacher's readings
`projects.dreamTrained.mode.teacher`

{teacher} interprets every combination

### The teacher's readings, so far
`projects.dreamTrained.mode.teacherResult`

{n} of {total} read by {teacher}

### The rows
`projects.dreamTrained.mode.rows`

the readings become rows; keep the ones to train on

### The rows, so far
`projects.dreamTrained.mode.rowsResult`

{kept} kept of {target} to train on · {unread} to read

### Train the reader
`projects.dreamTrained.mode.train`

train the dream reader on the rows

### Train, the step kept
`projects.dreamTrained.mode.trainKept`

kept step {iter} of {iters}: there the reader was closest to the teacher on the rows set aside (loss {loss}). Training on past it learns the rows by heart and reads new combinations worse.

### Export the reader
`projects.dreamTrained.mode.export`

export it to Ollama

### The reader reads again
`projects.dreamTrained.mode.again`

{reader} interprets every combination again

### The reader's readings, so far
`projects.dreamTrained.mode.againResult`

{n} of {total} read by {reader}

### The drawings
`projects.dreamTrained.mode.drawings`

the drawings become a style

### The drawings, so far
`projects.dreamTrained.mode.drawingsResult`

{n} drawings · {trained}

### The style is trained
`projects.dreamTrained.mode.trainedYes`

trained

### The style is not trained yet
`projects.dreamTrained.mode.trainedNo`

not trained yet

### The drawings, not enough yet
`projects.dreamTrained.mode.drawingsNeed`

{n} drawings: 12 at the least, 30 or more for its axes

### Draw in the style
`projects.dreamTrained.mode.draw`

draw every combination

### Drawn, so far
`projects.dreamTrained.mode.drawResult`

{drawn} of {total} drawn · {styled} in the style

### Package the reader
`projects.dreamTrained.mode.package`

zip the reader and its rows to share

### The schematic: the teacher
`projects.dreamTrained.box.roleTeacher`

the teacher

### The schematic: the rows box
`projects.dreamTrained.box.rows`

rows

### The schematic: under the rows
`projects.dreamTrained.box.capRows`

readings you keep

### The schematic: under train
`projects.dreamTrained.box.capTrain`

a small model learns

### The schematic: under export
`projects.dreamTrained.box.capExport`

into Ollama

### The schematic: under package
`projects.dreamTrained.box.capShare`

to share

### The schematic: the drawings box
`projects.dreamTrained.box.drawings`

drawings

### The schematic: under the drawings
`projects.dreamTrained.box.capDrawings`

someone's own

### The schematic: the style box
`projects.dreamTrained.box.style`

style

### The schematic: under the style
`projects.dreamTrained.box.capStyle`

Kandinsky with a LoRA

### The schematic: the training lane
`projects.dreamTrained.box.laneTrain`

what you train

### The teacher, what it does
`projects.dreamTrained.teacher.does`

reads every combination first; the reader learns from what it writes

### The base, its name
`projects.dreamTrained.base.name`

the reader

### The base, what it does
`projects.dreamTrained.base.does`

the small model you train: both write English; Qwen2.5 writes Chinese too

### A base, on hover
`projects.dreamTrained.base.title`

{base}: Apache 2.0; downloaded when training starts

### Which rows to train on
`projects.dreamTrained.decision.rows`

which readings does the reader learn from?

### Read each one
`projects.dreamTrained.rows.read`

the ones I keep

### Read each one, about
`projects.dreamTrained.rows.read.about`

Each reading is a draft on the Data tab: keep it, edit it first, or reject it. The reader learns only what you kept; 100 is enough to start.

### Keep them all
`projects.dreamTrained.rows.keep`

all of them, unread

### Keep them all, about
`projects.dreamTrained.rows.keep.about`

Every reading goes into training at once. Quicker, but the reader learns the teacher's mistakes too.

### Which diffusion model
`projects.dreamTrained.decision.diffusion`

which diffusion model draws?

### Stable Diffusion 1.5
`projects.dreamTrained.diffusion.sd15`

Stable Diffusion 1.5

### Stable Diffusion 1.5, about
`projects.dreamTrained.diffusion.sd15.about`

Draws from words only, so the cards would reach it through the reading's picture sentence. 4 GB; CreativeML OpenRAIL-M, a licence with use limits.

### Stable Diffusion 1.5, why not yet
`projects.dreamTrained.diffusion.sd15.off`

Not in Variable Machine yet: it needs its own drawing and style training.

### FLUX.1 schnell
`projects.dreamTrained.diffusion.flux`

FLUX.1 schnell

### FLUX.1 schnell, about
`projects.dreamTrained.diffusion.flux.about`

Draws from words, better than either; Apache 2.0. 12 billion weights, about 24 GB on disk.

### FLUX.1 schnell, why not yet
`projects.dreamTrained.diffusion.flux.off`

Too big to train a style on with 32 GB of memory, and slow to draw 256 combinations with.

### Which style
`projects.dreamTrained.decision.style`

in whose style are the variations drawn?

### No style
`projects.dreamTrained.style.none`

Kandinsky's own

### No style, about
`projects.dreamTrained.style.none.about`

The variations look like the cards, mixed. Nothing to train.

### From drawings
`projects.dreamTrained.style.drawings`

from drawings

### From drawings, about
`projects.dreamTrained.style.drawings.about`

Someone's own drawings, 12 or more, become a latent image; latent train teaches Kandinsky's decoder their look (about 20 minutes), and every variation is drawn with it.

### The drawings' set
`projects.dreamTrained.style.set`

drawings

### The drawings, the note
`projects.dreamTrained.style.note`

Upload the drawings at the drawings step, into this set. Photographs of drawings work; crop them to the drawing. To try it first, name a set starting demo (demo-drawings): the step then draws 30 demo drawings in one ink style.

### The drawings view
`projects.dreamTrained.view.drawings`

{n} drawings in images/{set}: 12 at the least, 30 or more and the latent image has axes too.

## The dream room

### The room, when a reading fails
`projects.dream.failed`

The reading didn't come back. The terminal on the Projects tab says why: a model or a style may not be made yet.

### The room, for a screen reader
`projects.dream.roomLabel`

dream reading room

### What the room asks
`projects.dream.ask`

Think of a dream. Choose one card in each row: who, what, when, where.

### The words box
`projects.dream.words`

a few words of your dream (you can leave this empty)

### The button to read
`projects.dream.read`

read my dream

### Before every row has a card
`projects.dream.pickAll`

a card in each row

### While it answers
`projects.dream.waiting`

reading the texts…

### The button to start again
`projects.dream.again`

another dream

### When the room has nothing to show
`projects.dream.none`

no dream installation called {name} yet: the room opens once its deck is made, at the deck step

### Under the reading
`projects.dream.note`

Read from the texts the artist chose, by a small language model. It is what they say, not what will happen.

## Image moods

### Name
`projects.mood.title`

image moods

### What it does
`projects.mood.does`

Learns what a picture conveys, its mood (calm, lively, tense or sombre), from pictures people have rated, and from texts on colour and perception: Goethe, William James, Wikipedia. Then it sorts a gallery: each picture gets a mood, how sure it is, and a one-line reason.

### What you end up with
`projects.mood.get`

a mood classifier (SigLIP, a picture encoder, with a small classifier on top), its score on pictures set aside, and a gallery page with a CSV and JSON of every picture's mood

### What it can't do
`projects.mood.limits`

It judges what a picture conveys by its look: colour, light, what is in it. It can't tell what anyone in a picture feels or is like, and it isn't trained to: reading feelings from faces is unreliable, and the EU AI Act bans it in workplaces and schools. The training pictures have no people in them. The reason's passage is found by nearness, not written: it isn't why the classifier chose.

### Step: encoder
`projects.mood.encoder`

get the picture encoder

### Step: pictures
`projects.mood.pictures`

bring in pictures rated for their mood, as a picture dataset

### Step: texts
`projects.mood.texts`

bring in texts on colour and perception

### Step: split
`projects.mood.split`

set pictures aside for checking

### Step: describe
`projects.mood.describe`

pick each mood's sentences from the texts, into labels.md; read it, and cut what doesn't fit

### Step: train
`projects.mood.train`

train the classifier, and check it on the pictures set aside

### Step: gallery pictures
`projects.mood.gallery`

bring in a gallery to sort: public-domain artworks, or your own photos

### Step: sort
`projects.mood.sort`

sort the gallery: each picture's mood, how sure, and why

### Step: package
`projects.mood.package`

package it with classify.py, to sort pictures in another project

### The check
`projects.mood.checked`

on {n} pictures set aside: {right}% right (balanced F1 {f1}); the texts alone {texts}%, the labels alone {labels}%, always "{common}" {commonest}%

### The gallery
`projects.mood.open`

open the gallery
## The guide bar

A step on a card opens its tab with this bar above it: the project is being followed. It stays on every tab until it is closed. On the tab, a walkthrough points at one control at a time.

### The bar, for a screen reader
`projects.guide.label`

the project you are following

### Which step
`projects.guide.step`

step {n} of {of}

### On a tab the step doesn't use
`projects.guide.elsewhere`

This tab isn't part of step {n}; the step is on the {tab} tab.

### The way back to the step's tab
`projects.guide.backToStep`

back to step {n} →

### Back to the card
`projects.guide.card`

← back to the card

### Next step
`projects.guide.next`

next step →

### The last step's way out
`projects.guide.finished`

that's the last step: back to the card →

### Close
`projects.guide.close`

stop following this project

### A step with no walkthrough
`projects.guide.run`

Its command: press it to run it here, or type it in the terminal, with your own words in place of anything in angle brackets.

### A note whose control isn't in view
`projects.guide.lookFor`

Look for it on the tab:

### A note's place in the walkthrough
`projects.guide.note`

{n} of {of}

### A note's next
`projects.guide.noteNext`

next note ›

### Skip the walkthrough
`projects.guide.skip`

skip the walkthrough

### Show the walkthrough again
`projects.guide.again`

show the walkthrough again

## Ask a table

### Name
`projects.ask.title`

ask a table

### What it does
`projects.ask.does`

Answers questions about a table of facts in plain words. A small model turns the question into a query, and the answer is counted from the table, so it is always what the table says.

### What you end up with
`projects.ask.get`

a package: the model, the table, ask.js and a one-page demo, for a web page, Node, or TouchDesigner and Max over OSC

### Step: the table
`projects.ask.table`

bring in a table of facts

### Step: the training set
`projects.ask.set`

make a training set from it, with one button

### Step: train
`projects.ask.train`

train a small model on it

### Step: export
`projects.ask.export`

export it into Ollama

### Step: check
`projects.ask.check`

check how often its queries give the right answer

### Step: package
`projects.ask.package`

package it

## Gesture controller

### Name
`projects.gesture.title`

gesture controller

### What it does
`projects.gesture.does`

Names the gestures you make at the camera, and sends each name as OSC to TouchDesigner, Max or Pure Data.

### What you end up with
`projects.gesture.get`

a gesture model trained on your own movements, and a patch that listens to it

### Step: tracker
`projects.gesture.tracker`

get the hand tracker

### Step: set
`projects.gesture.set`

make a gesture set

### Step: record
`projects.gesture.record`

record two or more gestures, five examples of each

### Step: record, its check
`projects.gesture.check`

{counts} · done when two gestures have 5 examples or more each

### Step: record, nothing recorded
`projects.gesture.none`

no examples yet

### Step: train
`projects.gesture.train`

train the gesture model

### Step: send
`projects.gesture.send`

send what it sees as OSC

## Cut-out tool

### Name
`projects.cutout.title`

cut-out tool

### What it does
`projects.cutout.does`

Cuts the main thing in a photo out of its background, with a ready-made model that runs in the page.

### What you end up with
`projects.cutout.get`

PNGs with a transparent background, each with a record of which photo and model made it

### Step: tool
`projects.cutout.tool`

get the cut-out model

### Step: photos
`projects.cutout.photos`

bring in photos

### Step: cut
`projects.cutout.cut`

cut one out

## A character's voice

### Name
`projects.voice.title`

a character's voice

### What it does
`projects.voice.does`

A model that answers in one character's voice: by standing instructions in a Modelfile, or by training it on someone's writing.

### What you end up with
`projects.voice.get`

a model of your own in Ollama that speaks as the character

### Step: Modelfile
`projects.voice.modelfile`

describe the voice in a Modelfile and make the variant

### Step: writing
`projects.voice.writing`

bring in their writing: a book, or a text file

### Step: rows
`projects.voice.rows`

have a model draft rows from its passages, then keep, edit or reject each draft

### Step: train
`projects.voice.train`

train on the rows

### Step: export
`projects.voice.export`

export it, and talk to it in Chat

## Mawazo

### Name
`projects.mawazo.title`

mawazo · the model behind the widget

### What it does
`projects.mawazo.does`

Makes the model for Mawazo, Radhia Adam's project for creative people who are stuck: a desktop widget that talks an idea through, and a website that searches for imagery. The model runs locally in Ollama. Here you steer it (tell it how to behave, in words) and, if you choose, train it (change it with exchanges you write), so it asks one question back, offers three directions, and gives the website search terms.

### What you end up with
`projects.mawazo.get`

Mawazo's model in Ollama, on the computer: the widget calls it at http://localhost:11434/api/chat, and the website can too; with what to hand in so someone else can run it

### What it can't do
`projects.mawazo.limits`

The widget and the website are Mawazo itself, built outside Variable Machine; this card makes the model they use, and tries it the way the widget will. The website's image search is not a model. The package command refuses a model trained by imitating, so the hand-in is a zip and a Modelfile.

### Step: pull the base
`projects.mawazo.pull`

get the base to steer: smollm2:360m

### Step: Modelfile
`projects.mawazo.modelfile`

steer: describe Mawazo in a Modelfile and make the variant mawazo-words

### Step: compare
`projects.mawazo.compare`

ask the base and mawazo-words the same thing in Chat; steering changes what the model is told, not the model

### Step: rows
`projects.mawazo.rows`

write the rows yourself: each one a short exchange in Mawazo's voice

### Rows so far, with search terms
`projects.mawazo.rowCount`

{n} of {target} rows: about {ask} asking one question back, {dirs} offering three directions, {terms} answering “search terms: …” with five terms

### Rows so far, without search terms
`projects.mawazo.rowCountNoTerms`

{n} of {target} rows: about {ask} asking one question back, {dirs} offering three directions

### Step: split
`projects.mawazo.split`

set some rows aside to test with

### Rows after the split
`projects.mawazo.splitCount`

{train} rows to train on, {valid} set aside to test with

### Step: train
`projects.mawazo.train`

train on your rows

### Step: export
`projects.mawazo.export`

export it into Ollama as mawazo

### Step: pick
`projects.mawazo.pick`

put mawazo beside mawazo-words in Chat and pick the better answer, again and again

### Step: pairs
`projects.mawazo.pairs`

turn the picks into pairs, then split them

### Step: prefer
`projects.mawazo.prefer`

prefer, starting from your trained model

### Step: export the preferred model
`projects.mawazo.exportDpo`

export it into Ollama as mawazo-dpo

### Step: the widget
`projects.mawazo.widget`

try the model the way the widget will, then put the call in the widget

### Step: hand in
`projects.mawazo.handIn`

hand in the model: a zip, and how to run it

### Step: hand in, steered
`projects.mawazo.handInSteer`

hand in the Modelfile, and how to run it

### The widget's wire, on the schematic
`projects.mawazo.mode.wireWidget`

/api/chat

### The widget's box
`projects.mawazo.mode.boxWidget`

mawazo

### Under the widget's box
`projects.mawazo.mode.capWidget`

the widget, and the website

### Over the widget's box
`projects.mawazo.mode.outside`

outside Variable Machine

### The decisions, as a whole
`projects.mawazo.decisions`

Mawazo's decisions

### Decision: how far
`projects.mawazo.decision.way`

how the model changes

### Way: steer
`projects.mawazo.way.steer`

change with words

### Way: steer, its tab
`projects.mawazo.way.steer.tab`

Modelfile

### Way: steer, time
`projects.mawazo.way.steer.time`

about 15 minutes

### Way: steer, disk
`projects.mawazo.way.steer.disk`

0.7 GB for smollm2:360m; the variant is a few KB

### Way: steer, needs
`projects.mawazo.way.steer.needs`

a paragraph of instructions, and one example exchange

### Way: steer, changes
`projects.mawazo.way.steer.changes`

The model is told how to sound before every answer; its numbers don't change. A small model often copies its example instead of following the instructions.

### Way: train
`projects.mawazo.way.train`

imitate

### Way: train, its tab
`projects.mawazo.way.train.tab`

Modelfile, then Train (LoRA)

### Way: train, time
`projects.mawazo.way.train.time`

a few hours of writing rows; training and export take minutes

### Way: train, disk
`projects.mawazo.way.train.disk`

about 0.7 GB for the base, 0.7 GB for the exported model, 0.6 GB for the zip (360M)

### Way: train, needs
`projects.mawazo.way.train.needs`

about 100 rows, each written by you

### Way: train, changes
`projects.mawazo.way.train.changes`

The numbers learn your rows' form: a question back, then three directions. With too few rows it copies them.

### Way: prefer
`projects.mawazo.way.prefer`

imitate, then lean toward better

### Way: prefer, its tab
`projects.mawazo.way.prefer.tab`

Modelfile, Train, then Prefer (DPO)

### Way: prefer, time
`projects.mawazo.way.prefer.time`

as imitate, and an hour more of picking answers in Chat

### Way: prefer, disk
`projects.mawazo.way.prefer.disk`

as imitate, and 0.7 GB more for the second exported model

### Way: prefer, needs
`projects.mawazo.way.prefer.needs`

your rows, then 30 or more pairs picked in Chat

### Way: prefer, changes
`projects.mawazo.way.prefer.changes`

The trained model moves toward the answers you picked over the ones you didn't.

### Under the ways
`projects.mawazo.way.note`

Every way starts by steering, so you can compare: the steered model against the base, then the trained model against the steered one. Whichever you stop at is the model the widget uses.

### Decision: the base trained on
`projects.mawazo.decision.base`

the base you train on

### Decision: the rows' jobs
`projects.mawazo.decision.jobs`

what the rows teach

### Job: ask back
`projects.mawazo.jobs.ask`

in the widget: ask back, then offer directions

### Job: always
`projects.mawazo.jobs.always`

always: this is what Mawazo is

### Job: ask back, about
`projects.mawazo.jobs.ask.about`

One short question back about what the person said; after three or four exchanges, three numbered directions.

### Job: search terms
`projects.mawazo.jobs.terms`

for the website: search terms

### Job: search terms, about
`projects.mawazo.jobs.terms.about`

A message starting “search terms:” and a direction gets five image-search terms back, separated by commas. This joins the widget to the website.

### Decision: set aside
`projects.mawazo.decision.valid`

how many rows to set aside to test with

### Set aside: 0.15
`projects.mawazo.valid.most`

15 percent

### Set aside: 0.15, about
`projects.mawazo.valid.most.about`

More rows to train on. Training needs at least 4 set aside, so this needs about 27 rows or more.

### Set aside: 0.2
`projects.mawazo.valid.more`

20 percent

### Set aside: 0.2, about
`projects.mawazo.valid.more.about`

For a small first try: 20 rows set aside 4.

### Decision: where the widget runs
`projects.mawazo.decision.runs`

where Mawazo runs

### Runs: here
`projects.mawazo.runs.here`

a desktop widget, or a page on this computer

### Runs: here, about
`projects.mawazo.runs.here.about`

Ollama answers pages from localhost, 127.0.0.1 and file://, and desktop-app wrappers. Nothing to set.

### Runs: on the web
`projects.mawazo.runs.web`

a website on the web

### Runs: on the web, about
`projects.mawazo.runs.web.about`

Ollama refuses a page from any other address (403) until the person running it allows the site's address. The model still runs on the visitor's own computer.

### Decision: what to hand in
`projects.mawazo.decision.handIn`

what you hand in

### Hand in: fused
`projects.mawazo.handIn.fused`

the whole model, zipped

### Hand in: fused, about
`projects.mawazo.handIn.fused.about`

About 0.6 GB for 360M. Whoever runs it needs only Ollama: they unzip it and make the model from the Modelfile.

### Hand in: adapter
`projects.mawazo.handIn.adapter`

the adapter, zipped

### Hand in: adapter, about
`projects.mawazo.handIn.adapter.about`

About 50 MB. Whoever runs it needs Variable Machine and the same base, and exports it themselves.

### The widget's view: what it is
`projects.mawazo.widgetView.about`

This is the call Mawazo makes. The widget sends the whole conversation to the model at http://localhost:11434/api/chat each time, and the model answers the last message; the website sends a picked direction the same way and gets search terms back. No key and no account; nothing leaves the computer. Below, talk to {model} the way the widget will.

### The widget's view: the test
`projects.mawazo.widgetView.try`

try it as the widget will

### The widget's view: no model yet
`projects.mawazo.widgetView.notYet`

{model} isn't in Ollama yet: make it in the steps above, then come back.

### The widget's view: you
`projects.mawazo.widgetView.you`

you

### The widget's view: pick a direction
`projects.mawazo.widgetView.pick`

pick a direction:

### The widget's view: the terms
`projects.mawazo.widgetView.terms`

search terms for “{direction}”:

### The widget's view: the box
`projects.mawazo.widgetView.placeholder`

a half-formed idea, as someone stuck would type it

### The widget's view: waiting
`projects.mawazo.widgetView.waiting`

waiting…

### The widget's view: send
`projects.mawazo.widgetView.send`

send

### The widget's view: start again
`projects.mawazo.widgetView.again`

start again

### The widget's view: the code
`projects.mawazo.widgetView.code`

the widget's code: the calls to the model

### The widget's view: runs here
`projects.mawazo.widgetView.here`

Mawazo runs on this computer, so Ollama answers it as it is.

### The widget's view: runs on the web
`projects.mawazo.widgetView.web`

A website on the web calls the visitor's own Ollama, so the visitor allows the site's address before starting Ollama, with this line in the Terminal (then quit Ollama and open it again):

### The hand-in: the zip
`projects.mawazo.handInView.zip`

the zip

### The hand-in: zipped
`projects.mawazo.handInView.zipped`

Made: {zip}.

### The hand-in: zip first
`projects.mawazo.handInView.zipFirst`

Run the zip command above. Its note that a fused model is large is expected.

### The hand-in: the Modelfile
`projects.mawazo.handInView.modelfile`

the Modelfile beside it

### The hand-in: no Modelfile yet
`projects.mawazo.handInView.noModelfile`

No Modelfile for {model} yet: make the model in the steps above.

### The hand-in: steered
`projects.mawazo.handInView.steerAbout`

Your Modelfile as you wrote it. Whoever runs it gets the base from Ollama and makes the variant from this file.

### The hand-in: FROM
`projects.mawazo.handInView.fromAbout`

The Modelfile export wrote, with its FROM line changed to the folder the zip unzips to, {folder}. Keep it beside the zip, named Modelfile.

### The hand-in: save
`projects.mawazo.handInView.save`

save it as Modelfile

### The hand-in: save again
`projects.mawazo.handInView.savedAgain`

saved · save it again

### The hand-in: your rows
`projects.mawazo.handInView.rows`

Hand in your rows too, workspace/data/mawazo-rows/train.jsonl and valid.jsonl: they are part of the work, and show what the model learned from.

### The hand-in: how a grader runs it
`projects.mawazo.handInView.grader`

what someone grading it runs, in the folder, with Ollama open

### The hand-in: how a grader runs it, in Variable Machine
`projects.mawazo.handInView.graderVm`

what someone grading it runs, in Variable Machine's terminal, with the zip in workspace/shared

## Sound style

### Name
`projects.sound.title`

sound style · an adapter trained on your own music

### What it does
`projects.sound.does`

Fine-tunes Stable Audio 3, a diffusion model that makes sound from words, on your own recordings: one song or many. You bring in the songs, say what each one is, and train one adapter on them. Then you write a prompt of your own, with a slider for every setting the model has.

### What you end up with
`projects.sound.get`

new sounds from your own prompts, made on this Mac with an adapter trained on your songs, and the same prompt without the adapter to compare

### What it can't do
`projects.sound.limits`

It doesn't train a diffusion model from nothing: it adds a small file, an adapter, to a model Stability AI trained. It learns from 30-second clips, so it can't learn how a whole song develops. The high frequencies are its weakest part.

### Step: listen
`projects.sound.listen`

listen to the two originals: the training material

### Step: bring the set
`projects.sound.bring`

bring in the example, a song with its adapters and results: put the set's zip in workspace/shared, then unzip it

### Step: training
`projects.sound.training`

see how the adapters were trained, and how they differ

### Step: compare
`projects.sound.compare`

compare the results, clip by clip

### Step: prompt
`projects.sound.prompt`

write your own prompt

### Step: prompt, made
`projects.sound.promptMade`

{n} made

### Box: model
`projects.sound.box.model`

Stable Audio 3

### Box: recordings
`projects.sound.box.recordings`

recordings

### Box: clips
`projects.sound.box.clips`

clips, words

### Box: adapter
`projects.sound.box.adapter`

adapter

### Box: prompt
`projects.sound.box.prompt`

your prompt

### Box: sound
`projects.sound.box.sound`

new sound

### Box: compare
`projects.sound.box.compare`

compare

### Under the box: model
`projects.sound.cap.model`

trained by Stability AI, unchanged (latent diffusion model)

### Under the box: recordings
`projects.sound.cap.recordings`

one song or many

### Under the box: clips
`projects.sound.cap.clips`

30 seconds each, described (captions)

### Under the box: adapter
`projects.sound.cap.adapter`

what training makes (LoRA)

### Under the box: prompt
`projects.sound.cap.prompt`

the sound you want, in words (text conditioning)

### Under the box: sound
`projects.sound.cap.sound`

made from noise (sampling)

### Under the box: compare
`projects.sound.cap.compare`

same prompt, same seed

### Own: which recordings
`projects.sound.own.which`

the recordings to work with

### Own: the example
`projects.sound.own.example`

the example: one song, adapters already trained

### Own: a new set
`projects.sound.own.new`

new: your own songs

### Own: step, songs
`projects.sound.own.stepSongs`

bring in your recordings: one song or many

### Own: step, words
`projects.sound.own.stepWords`

say what each song is

### Own: step, train
`projects.sound.own.stepTrain`

train an adapter on them

### Own: songs here
`projects.sound.own.songsHere`

{n} brought in

### Own: adapters here
`projects.sound.own.adaptersHere`

{n} trained

### Own: about
`projects.sound.own.about`

An **adapter** is a small file that leans the model toward the recordings it learned from. Trained on one song, it learns that song. Trained on several, it learns what they have in common, so choose songs that share the style you want. Each song is copied; the originals are only read.

### Own: rights
`projects.sound.own.rights`

Use recordings you made, or have permission to train on. They stay on this Mac.

### Own: name
`projects.sound.own.name`

a name for this set of songs

### Own: choose
`projects.sound.own.choose`

choose recordings…

### Own: more
`projects.sound.own.more`

add more recordings…

### Own: folder
`projects.sound.own.folder`

or every recording in a folder on this Mac, by its path

### Own: not audio
`projects.sound.own.notAudio`

Choose .wav, .aiff, .flac, .mp3 or .m4a files.

### Own: copying
`projects.sound.own.copying`

copying {n} of {of}: {name}

### Own: not copied
`projects.sound.own.notCopied`

{name} couldn't be copied. It can be up to 1 GB, and the disk needs room for it.

### Own: remove
`projects.sound.own.remove`

remove

### Own: remove, said aloud
`projects.sound.own.removeLabel`

move {name} to the Trash

### Own: songs first
`projects.sound.own.first`

Bring in at least one song first (step 1).

### Own: words
`projects.sound.own.words`

Training ties the sound of a song to the words that describe it (its **caption**). Later, those words in your prompt call up that sound. A song left empty is described by its name.

### Own: words, how
`projects.sound.own.wordsHow`

Name the style, the instruments, the voice, the tempo and the mood. Use the same words for what the songs share, and different words for what sets one apart. Each song is cut into 30-second clips; words for how loud, bright and busy a clip is are measured and added for you.

### Own: words, example
`projects.sound.own.wordsExample`

ambient, bowed strings, slow, dark

### Own: save
`projects.sound.own.save`

save these words

### Own: train
`projects.sound.own.train`

All the songs you choose go into **one adapter**. A longer song gives more clips, so it counts for more. To compare, train another adapter on some of the songs: each is kept.

### Own: which songs
`projects.sound.own.whichSongs`

train on

### Own: total
`projects.sound.own.total`

songs: {songs} · {length} in all

### Own: none chosen
`projects.sound.own.noneChosen`

Choose at least one song.

### Own: few
`projects.sound.own.few`

Under five minutes of music is little: the adapter may copy it rather than learn a style.

### Own: undescribed
`projects.sound.own.unsaid`

Songs without words: {n}. Their names are used instead (step 2).

### Own: size
`projects.sound.own.size`

the model to train on

### Own: size, line
`projects.sound.own.sizeLine`

{gb} GB of memory, about {minutes} minutes for 1,000 steps

### Own: memory
`projects.sound.own.memory`

This Mac has {memory} GB of memory. Training on the medium model hasn't been tried on less than 32 GB.

### Own: steps
`projects.sound.own.steps`

training steps

### Own: steps, about
`projects.sound.own.stepsAbout`

In one step the model hears one clip and the adapter is corrected a little. More steps bring it closer to your songs; too many and it repeats them.

### Own: needs
`projects.sound.own.needs`

Training needs the **base model** of Stable Audio 3 {size}, the version from before it was made faster: {gb} GB to download, once. By getting it you accept Stability AI's Community License and Google's Gemma terms.

### Own: time
`projects.sound.own.time`

About {minutes} minutes on an M1 Pro, and up to twice that when other apps fill its memory, so close what you can. Keep the Mac awake and plugged in. If you stop it early, you keep the adapter as it is at that step.

### Own: go
`projects.sound.own.go`

train

### Own: training
`projects.sound.own.training`

training the adapter

### Own: failed
`projects.sound.own.failed`

The training didn't finish. The lines in the terminal say why.

### Own: adapters
`projects.sound.own.adapters`

adapters trained so far

### Own: train first
`projects.sound.own.trainFirst`

Train an adapter first (step 3).

### The set isn't here
`projects.sound.notHere`

The example's recordings are not part of Variable Machine, so they come as a separate zip. If you don't have it, choose your own songs above. Put `{zip}` in workspace/shared, then run the command above.

### Originals: what they are
`projects.sound.originals.about`

These two recordings are the training material. Everything further down this page was made by a model, except the stems, which are part of the song.

### Originals: how it was used
`projects.sound.originals.used`

In training

### Parts: heading
`projects.sound.parts.title`

the stems: each part on its own

### Parts: what they are
`projects.sound.parts.about`

A stem is the recording of one part of a song without the others. The song's stems were grouped into ten parts. Here are 15 seconds of four of them.

### Training: what an adapter is
`projects.sound.training.adapter`

A **diffusion model** starts from noise and turns it, step by step, into sound that fits a prompt. Stable Audio 3 is one, trained by Stability AI. We didn't train it again: we trained an **adapter**, a small file (18 MB for the small model, 38 MB for the medium) that is added to the model and leans it toward the song (**fine-tuning**). The method is called LoRA, low-rank adaptation.

### Inside: heading
`projects.sound.inside.title`

how the model turns a prompt into sound

### Inside: about
`projects.sound.inside.about`

Stable Audio 3 is a **latent diffusion model**. A recording has 88,200 numbers for each second of stereo, too many to clean up step by step, so the model works on a compressed form of the sound, called the latent. These are its parts, in the order they work. The technical name is in parentheses.

### Inside: words
`projects.sound.inside.words`

reads your prompt (text encoder)

### Inside: words, what it does
`projects.sound.inside.words.about`

Turns your words into numbers the model can follow. This one is T5Gemma, made by Google.

### Inside: noise
`projects.sound.inside.noise`

the starting noise (latent noise)

### Inside: noise, what it does
`projects.sound.inside.noise.about`

Random numbers in the latent, picked by the seed. Every sound starts here.

### Inside: denoiser
`projects.sound.inside.denoiser`

cleans up the noise (diffusion transformer, DiT)

### Inside: denoiser, what it does
`projects.sound.inside.denoiser.about`

Predicts what to take away to get from noise to sound, following your prompt. It treats the sound as a sequence, as a language model treats words. This is the part the adapter changes.

### Inside: sampler
`projects.sound.inside.sampler`

takes the steps (sampler)

### Inside: sampler, what it does
`projects.sound.inside.sampler.about`

Decides how much noise to clean up at a time. The base model takes about 50 steps. The finished one was trained further to need only 8 (distillation, then adversarial training). After each step but the last, it adds back some new noise, less each time (ping-pong sampling).

### Inside: decoder
`projects.sound.inside.decoder`

turns the result into audio (decoder)

### Inside: decoder, what it does
`projects.sound.inside.decoder.about`

The second half of the audio compressor (autoencoder). The latent has about 11 frames a second, each of 256 numbers: 32 times fewer numbers than the recording. Some fine detail is lost, mostly in the high frequencies.

### Training: how
`projects.sound.training.how`

Each recording was cut into 30-second clips, and each clip was described in words (its caption). In training, noise is added to a clip, the model predicts how to take it away, and the adapter is corrected a little. That is one step. Each adapter took 1,000 or 1,500 steps.

### Training: captions
`projects.sound.training.captions`

Three of the descriptions (captions). Training ties the sound of a clip to the words in its caption, so these are the words the adapter answers to best:

### Training: difference heading
`projects.sound.training.models`

the adapters, and how they differ

### Training: difference
`projects.sound.training.difference`

Only the training material and the model's size change from one to the next. The whole track teaches how the parts sound together. The stems teach what each part is, so you can ask for one alone.

### Table: model
`projects.sound.table.model`

adapter

### Table: trained on
`projects.sound.table.on`

trained on

### Table: training
`projects.sound.table.training`

training

### Table: result
`projects.sound.table.result`

what we found

### Table: training, filled
`projects.sound.table.trainingLine`

{clips} clips, {steps} steps, {minutes} min

### Table: none
`projects.sound.table.none`

not trained

### Sizes: heading
`projects.sound.sizes.title`

small model, medium model

### Sizes: about
`projects.sound.sizes.about`

Stable Audio 3 comes in three sizes. The small and the medium run on this Mac, and both are compared here: the medium is the larger of the two. The third, called Large (2.7 billion parameters), can't be downloaded, so no adapter could be trained for it. Measured on an M1 Pro with 32 GB of memory:

### Sizes: small
`projects.sound.sizes.small`

small

### Sizes: medium
`projects.sound.sizes.medium`

medium

### Sizes: parameters
`projects.sound.sizes.parameters`

parameters, the numbers a model learned

### Sizes: compressor
`projects.sound.sizes.compressor`

audio compressor (autoencoder), which every sound comes out through

### Sizes: download
`projects.sound.sizes.download`

download, to make sounds

### Sizes: memory
`projects.sound.sizes.memory`

memory, to make 45 seconds

### Sizes: time
`projects.sound.sizes.time`

time, to make 45 seconds

### Compare: how
`projects.sound.compare.about`

Choose a comparison, then play any clip. While one plays, choosing another carries on from the same moment, so you hear the difference at once. Clips are set to about the same loudness, since a louder one tends to sound better.

### Compare: from the start
`projects.sound.compare.restart`

from the start

### Compare: carry on
`projects.sound.compare.keep`

carry on from the same moment

### Compare: pick
`projects.sound.compare.pick`

comparisons

### Compare: prompt
`projects.sound.compare.prompt`

prompt

### Compare: settings
`projects.sound.compare.settings`

made with

### Compare: found
`projects.sound.compare.found`

what we found

### Compare: terms
`projects.sound.compare.terms`

The **seed** is the number that sets the starting noise: the same seed, prompt and settings give the same sound. The **strength** (LoRA strength) says how much of the adapter is added, from 0 (none) to 1 (all).

### Compare: next
`projects.sound.compare.next`

next comparison →

### Play a clip
`projects.sound.play`

play {label}

### Pause a clip
`projects.sound.pause`

pause {label}

### A clip that can't be played
`projects.sound.cantPlay`

this sound isn't in the set's folder

### Prompt: about
`projects.sound.try.about`

Say what you want to hear: a style, instruments, a voice, a tempo, a mood. The adapter's own word is added for you.

### Prompt: field
`projects.sound.try.prompt`

your prompt (text conditioning)

### Prompt: example
`projects.sound.try.placeholder`

french pop with a jungle beat, slow intro then intense

### Prompt: adapter
`projects.sound.try.with`

adapter

### Prompt: seed
`projects.sound.try.seed`

seed

### Prompt: seed, what it does
`projects.sound.try.seed.about`

A whole number from 0 to 999,999,999: it picks the noise the sound starts from. RNDM is a new one each time. Keep the same seed to hear what one slider does; change it for a new beat.

### Prompt: seed, when none is typed
`projects.sound.try.seed.random`

RNDM

### Prompt: compare
`projects.sound.try.compare`

also make it without the adapter

### Prompt: make
`projects.sound.try.make`

make

### Prompt: working
`projects.sound.try.busy`

making the sound

### Prompt: needs
`projects.sound.try.needs`

This needs Stable Audio 3 {size} on this Mac: about {gb} GB, once. By getting it you accept Stability AI's Community License and Google's Gemma terms. If you already have a copy, type `sound folder <path>` in the terminal.

### Prompt: memory
`projects.sound.try.memory`

This Mac has {memory} GB of memory. The medium model hasn't been tried on less than 32 GB; the small model uses about 2 GB.

### Prompt: failed
`projects.sound.try.failed`

That didn't work. The terminal at the bottom of the page says why.

### Prompt: made
`projects.sound.try.made`

what you made

### Prompt: made settings
`projects.sound.try.madeLine`

seed {seed} · {seconds} seconds

### Prompt: with strength
`projects.sound.try.madeWith`

{name}, strength {strength}

### Prompt: settings again
`projects.sound.try.again`

use these settings again

### Dials: making
`projects.sound.dial.making`

how the sound is made (sampling)

### Dials: adapter
`projects.sound.dial.adapter`

where the adapter acts

### Dials: from a recording
`projects.sound.dial.from`

start from a recording (audio-to-audio)

### Dials: none
`projects.sound.dial.none`

none

### Dial: part
`projects.sound.dial.part`

remake only a part of it (inpainting)

### Dials: reset
`projects.sound.dial.reset`

put every setting back

### Dial: strength
`projects.sound.dial.strength`

adapter strength (LoRA strength)

### Dial: strength: what it does
`projects.sound.dial.strength.about`

How much of the adapter is added. 0 is none of it, 1 is all of it, and above 1 exaggerates it.

### Dial: length
`projects.sound.dial.seconds`

length in seconds

### Dial: length: what it does
`projects.sound.dial.seconds.about`

Up to {n} for this model. The adapters learned from 30-second clips.

### Dial: steps
`projects.sound.dial.steps`

steps (sampling steps)

### Dial: steps: what it does
`projects.sound.dial.steps.about`

How many times the model cleans up the noise. It was made for 8. Fewer is rougher; more is slower, and not always better.

### Dial: noise
`projects.sound.dial.noise`

starting noise (noise level, sigma)

### Dial: noise: what it does
`projects.sound.dial.noise.about`

How much noise it starts from. 1 is normal, and above 1 is stranger. With a recording to start from, this is how far from it the sound can go: 0.3 stays close, and by 0.7 little of the recording is left.

### Dial: guidance
`projects.sound.dial.guidance`

guidance (classifier-free guidance, CFG)

### Dial: guidance: what it does
`projects.sound.dial.guidance.about`

How hard the sound is pushed toward your prompt. The model predicts twice, with your prompt and without it, and exaggerates the difference. 1 is off. Above 1 pushes toward the prompt, 0 ignores it, and below 0 pushes away from it. Any value but 1 takes twice as long.

### Dial: projection
`projects.sound.dial.projection`

projection (adaptive projected guidance, APG)

### Dial: projection: what it does
`projects.sound.dial.projection.about`

Works with guidance. 1 keeps strong guidance from overloading the sound; 0 lets it.

### Dial: without
`projects.sound.dial.without`

words to avoid (negative prompt)

### Dial: without: what it does
`projects.sound.dial.without.about`

Works with guidance above 1: the sound is pushed away from these words.

### Dial: first step
`projects.sound.dial.first`

adapter starts at step

### Dial: first step: what it does
`projects.sound.dial.first.about`

Early steps set the overall shape, and later ones the detail. Start later to keep the model's own shape.

### Dial: last step
`projects.sound.dial.last`

adapter stops after step

### Dial: last step: what it does
`projects.sound.dial.last.about`

Stop early to take the adapter's shape and the model's own detail.

### Dial: mix
`projects.sound.dial.mix`

second adapter

### Dial: mix: what it does
`projects.sound.dial.mix.about`

Adds another adapter to the first. Both must be for the same size of model.

### Dial: mix strength
`projects.sound.dial.mixStrength`

second adapter's strength

### Dial: mix strength: what it does
`projects.sound.dial.mixStrength.about`

How much of the second adapter is added.

### Dial: source
`projects.sound.dial.source`

recording to start from

### Dial: source: what it does
`projects.sound.dial.source.about`

The sound is made from this recording and not from noise alone. Everything you have made is in the list too.

### Dial: source start
`projects.sound.dial.sourceAt`

start this far into it, in seconds

### Dial: source start: what it does
`projects.sound.dial.sourceAt.about`

Where in the recording to begin. Past its end there is only silence.

### Dial: part from
`projects.sound.dial.partFrom`

remake from second

### Dial: part from: what it does
`projects.sound.dial.partFrom.about`

The rest of the recording stays as it is.

### Dial: part to
`projects.sound.dial.partTo`

remake up to second

### Dial: part to: what it does
`projects.sound.dial.partTo.about`

The new part is made to fit what is before and after it.

### Licence: community
`projects.sound.license.stability`

Stability AI Community License

### Licence: Gemma
`projects.sound.license.gemma`

Gemma Terms of Use

## Endometriosis

### Name
`projects.endometriosis.title`

endometriosis · one topic across science, art, culture and experience

### What it does
`projects.endometriosis.does`

Follows one topic, endometriosis (who gets diagnosed and cared for, and who funds the research), through every kind of source at once: papers, patents, archives, newspapers, media art and net art, and people's own accounts. It starts from a case study's seven research folders, each a question with Claude's decisions and its readings of every claim, so you can see how the checks work before you run your own. Then it searches the topic across all the sources, so the same idea turns up in a clinical guideline, a funding table, a patent, a newspaper page, an artwork and a recorded conversation.

### What you end up with
`projects.endometriosis.get`

a reading list on one topic across science, art, culture and experience, in which every record is checked against Crossref and every claim against its quote, with references.bib and every search; and the seven worked examples beside it

### What it can't do
`projects.endometriosis.limits`

It finds and checks items; the connections between them are yours to make. It reads mostly abstracts. People's own accounts are never searched by a script: the reading list gives you links to open, and you add what you find yourself, by its link and in your own words. The checks hold back a claim whenever they doubt it, so many claims are given as their quote alone. This is research support, not medical advice.

### Step: bring in the worked examples
`projects.endometriosis.bring`

bring in the case study's seven research folders: put their zips in workspace/shared, then unzip each

### Step: the worked examples, brought in
`projects.endometriosis.brought`

{n} of {of} brought in

### Step: read and check a worked example
`projects.endometriosis.read`

read one question's reading list; say whether a claim is right or wrong (papers confirm), then validate it to see how often the checks agree with you

## Research bot

### Name
`projects.research.title`

Transversal Research Engine

### What it does
`projects.research.does`

Finds papers, articles and Substack posts on a topic. Search code finds real items; the model only writes the searches, judges what is relevant and summarises. It never supplies a citation.

### What you end up with
`projects.research.get`

a reading list with why each item is relevant, a BibTeX file, a library of everything seen so a rerun shows only what's new, and, if you train one, a point of view: a small model trained on your own decisions

### What it can't do
`projects.research.limits`

It reads abstracts, the archives' and newspapers' passages and the start of each patent; it reads a full text only when one is free to read or you add your own copy, and never through your library's proxy. US patents come in by number only: Google Patents forbids automated search. Searches are written in today's words, so old newspapers and gazettes are reached only where the words match. There is no official Substack search: a Substack or a blog comes in by its feed address (name.substack.com/feed). The creative arts are the thinnest: most media art archives refuse automated searches (the Archive of Digital Art, ArtStation, CIFRA) or their terms forbid them (the Thoma Foundation, Media Art Xploration), so Matters in Media Art, Rhizome's ArtBase and the media art archives in Europeana are searched. For the Archive of Digital Art, Media Art Xploration and Rhizome's own site, the reading list gives a link to each search, for you to open yourself; add what you find with papers add --url. An ArtBase artwork comes in by its record (title, artists, year, tags), not its description, which is only on its page.

### Step: search
`projects.research.search`

search for papers and articles on a topic

### Step: screen
`projects.research.screen`

screen them: keep or skip, with a reason; change any you disagree with

### Step: reading list
`projects.research.list`

make the reading list and BibTeX

### Step: the point of view's set
`projects.research.judge`

turn your decisions into a training set for a point of view

### Step: train the point of view
`projects.research.trainJudge`

train a point of view on it: a small model that judges relevance the way you do

### Step: export
`projects.research.export`

export the point of view into Ollama

### Step: package
`projects.research.package`

package it with research.js, which runs the whole loop

## Project mode

A card with a schematic (the gesture controller, so far) can be followed as a project: the tabs go, and the schematic of that project alone is the way round it. Its input, its steps, the decisions a student makes and its output; under it, only the parts of the tab the open step uses, then the simulation, which follows one example from the camera to the OSC message.

### Start it, on the card
`projects.mode.start`

follow it as a project →

### Start it, what it does
`projects.mode.about`

Shows only what this project uses, as a schematic. The rest of Variable Machine is one click away.

### The top line, for a screen reader
`projects.mode.label`

project mode

### The top line: the project
`projects.mode.project`

· {project}

### The way back to the project boxes, in the top bar
`projects.mode.projects`

projects

### The way back, on pointing
`projects.mode.projects.about`

back to all the projects

### The open step, over its parts
`projects.mode.open`

step {n} · {name}

### Leave project mode
`projects.mode.leave`

all of Variable Machine →

### Leave project mode: what it does
`projects.mode.leave.about`

Every tab comes back; the guide bar keeps your step.

### The folded terminal: open it
`projects.mode.terminal.open`

open the terminal ▴

### The folded terminal: fold it again
`projects.mode.terminal.fold`

fold the terminal ▾

### The folded terminal, before any command
`projects.mode.terminal.none`

each command shows here as it runs

## Project mode: the schematic

### The schematic, for a screen reader
`projects.schematic.label`

the schematic of the {project}: its input, its steps, its decisions and its output

### Column: input
`projects.schematic.input`

input

### Column: steps
`projects.schematic.steps`

steps

### Column: output
`projects.schematic.output`

output

### The input
`projects.schematic.camera`

the camera

### The input, under it
`projects.schematic.cameraAbout`

points, never video

### The output
`projects.schematic.patch`

your patch

### The output, under it
`projects.schematic.patchAbout`

listens for OSC

### Box 1
`projects.schematic.box1`

tracker

### Box 2
`projects.schematic.box2`

set

### Box 3
`projects.schematic.box3`

record

### Box 4
`projects.schematic.box4`

train

### Box 5
`projects.schematic.box5`

send

### A box's state: the next to do
`projects.schematic.now`

now

### A box's state: after the next
`projects.schematic.waiting`

waiting

### A box's state: gone round
`projects.schematic.skipped`

skipped

### Hands
`projects.schematic.hands`

hands

### A body
`projects.schematic.body`

a body

### Box 1, under it
`projects.schematic.tracker`

follows {what}

### Box 2, under it, before the set is made
`projects.schematic.newSet`

a new set

### Box 3, under it, with the example set
`projects.schematic.recordedAlready`

already recorded

### Box 4, under it, once trained
`projects.schematic.trained`

{correct} of {heldOut} named right

### Box 4, under it, before
`projects.schematic.untrained`

not trained yet

### Box 5, under it, once sent
`projects.schematic.sent`

sending as OSC

### Box 5, under it, before
`projects.schematic.port`

not sent yet

### The way round step 3
`projects.schematic.skip`

its gestures come recorded

### The key, line 1, beside a diamond
`projects.schematic.key1`

a decision: it changes

### The key, line 2
`projects.schematic.key2`

the steps after it

### The key, line 3
`projects.schematic.key3`

click a box: open its step

## Getting ready to work offline

### The box's name, for a screen reader
`projects.offline.label`

getting ready to work offline

### The box's title
`projects.offline.title`

to work offline

### Some things not here yet
`projects.offline.missing`

{n} of the {of} things it downloads for the decisions below aren't here yet. Get them while you have the internet; then it runs without it.

### Everything here
`projects.offline.ready`

Everything it downloads for the decisions below is here, so it runs without the internet. A decision changed may need more.

### The button
`projects.offline.get`

get everything ▸

### The button, while it downloads
`projects.offline.getting`

downloading…

### The button, without the internet
`projects.offline.noInternet`

connect to the internet to get them

### Python packages, as a thing needed
`projects.offline.python`

the Python packages for {extras}

### What the research engine still needs the internet for
`projects.offline.research`

Searching the sources, checking links and reading free copies still need it; screening, your decisions, summaries from abstracts and training don't.

## Project mode: the decisions

### What it follows
`projects.decision.follows`

what it follows

### What it follows, once the set is made
`projects.decision.fixed`

(the set's, now it is made)

### Whose examples
`projects.decision.whose`

whose examples

### Whose examples: the example set
`projects.decision.example`

the example set

### Whose examples: copying the example set
`projects.decision.copying`

copying…

### Whose examples: your own
`projects.decision.own`

your own

### The gesture names
`projects.decision.names`

the gesture names

### The gesture names, before any
`projects.decision.namesNone`

you name them as you record

### Recorded from
`projects.decision.source`

recorded from

### Recorded from: the camera
`projects.decision.camera`

the camera

### Recorded from: a photo
`projects.decision.photo`

a photo

## Project mode: the simulation

### The simulation, for a screen reader
`projects.sim.label`

the simulation: one example, from the camera to the OSC message

### Its title
`projects.sim.title`

follow one example

### Before training: what it follows
`projects.sim.before`

what will happen once it is trained, with a made-up example

### After training: what it follows
`projects.sim.after`

what happened to example {nth} of {label}, one of {aside} set aside when it was trained

### The set, before it has a name
`projects.sim.yourSet`

your-set

### A gesture, before any has a name
`projects.sim.aName`

a-gesture

### Station 1
`projects.sim.points`

the points

### Station 2
`projects.sim.stored`

the stored example

### Station 3
`projects.sim.vote`

the neighbours vote

### Station 4
`projects.sim.sent`

the name sent

### Station 1, before: hands
`projects.sim.points.hands`

the tracker finds 21 points on each hand in the picture

### Station 1: a body
`projects.sim.points.body`

the tracker finds 33 points on the body

### Station 1, after: one hand
`projects.sim.points.one`

21 points, on one hand

### Station 1, after: two hands
`projects.sim.points.two`

42 points, on two hands

### Station 2, before
`projects.sim.stored.will`

{n} numbers: the shape, not where it is in the picture

### Station 2, after
`projects.sim.stored.real`

{n} numbers: … {first} …

### Station 3, before
`projects.sim.vote.will`

the {k} stored examples nearest to it each vote for their gesture's name

### Station 3, after
`projects.sim.vote.real`

{votes}, of the {k} nearest

### Step
`projects.sim.step`

step ›

### Again
`projects.sim.again`

from the start

### Play
`projects.sim.play`

play

### Pause
`projects.sim.pause`

pause

### Another example
`projects.sim.another`

another example

### Under way
`projects.sim.underWay`

press step › to go on to the next station

### The result, before training
`projects.sim.before.result`

Nothing is named until step 4 trains the model: until then there are no stored examples to vote.

### The result, while the model is read
`projects.sim.reading`

reading the trained model…

### The result: named right
`projects.sim.after.right`

Named {got}, the most votes of the {k} nearest: right. {right} of {of} set-aside examples were named right.

### The result: named wrong
`projects.sim.after.wrong`

Named {got}, but it was {label}: record more examples of each, or make the gestures more different. {right} of {of} set-aside examples were named right.


## Project mode: a character's voice

The voice card followed as a project. Its schematic is the Start map's top band, with the route the decisions draw lit and numbered; under it, the decisions, each option with what it costs and what it changes.

## Project mode: the route's steps

### Step: the texts
`projects.voice.mode.texts`

bring in the texts the voice is drawn from: one or more books, or your own writing

### Step: the texts, before any is chosen
`projects.voice.mode.noTexts`

no text chosen yet: choose one or more under the texts, below

### Step: rows written by hand
`projects.voice.mode.corrections`

write rows by hand: a question, and the answer in the character's voice

### Step: rows, how many
`projects.voice.mode.rows`

{n} of {target} rows · then split them, so some are set aside to test with

### Step: export
`projects.voice.mode.export`

export it into Ollama, as a model of your own

### Step, the last of every route: the model made, in Chat
`projects.voice.mode.talk`

talk to it in Chat

### That step's result, before there is a model to talk to
`projects.voice.mode.noModel`

no model yet: the steps above make it

### Step: pick in Chat
`projects.voice.mode.pick`

in Chat, put two models side by side and pick the better answer, again and again

### Step: pairs
`projects.voice.mode.pairs`

turn the picks into pairs on the Data tab, then split them

### Step: pairs, how many
`projects.voice.mode.pairCount`

{n} of {target} pairs

### Step: prefer
`projects.voice.mode.prefer`

lean toward the chosen answers

### Step: a second voice
`projects.voice.mode.second`

train a second voice on the same base: its own text and rows

### Step: a second voice, how many
`projects.voice.mode.voices`

{n} voices on this base

### Step: merge
`projects.voice.mode.merge`

blend the two voices

### Step: the base, for a Modelfile
`projects.voice.mode.pull`

get the base into Ollama

### The route folded into a line, for a screen reader
`projects.voice.mode.line`

the route, step by step

### The button on the folded schematic, while it is zoomed in on the step
`projects.voice.mode.full`

full

### What that button does
`projects.voice.mode.fullTitle`

show the whole route

### The button on the folded schematic, while it shows the whole route
`projects.voice.mode.zoom`

zoom

### What that button does
`projects.voice.mode.zoomTitle`

zoom in on the step you are working on

### What the route ends in
`projects.voice.mode.out`

a model of your own, in Chat

### A step done on its tab, with no command
`projects.voice.mode.inTab`

this step has no command: it is done in the tab below

## Project mode: the decisions

### The decisions, for a screen reader
`projects.voice.decisions`

the decisions: each changes the route, or what you end up with

### Decision: approach
`projects.voice.decision.approach`

how the model changes

### Decision: base
`projects.voice.decision.base`

the base model

### Decision: where prefer starts
`projects.voice.decision.from`

prefer starts from

### Decision: the texts
`projects.voice.decision.texts`

the texts: choose one or more

### Decision: who writes the rows
`projects.voice.decision.rows`

who writes the rows

### Cost: time
`projects.voice.cost.time`

time

### Cost: disk
`projects.voice.cost.disk`

disk

### Cost: what it needs
`projects.voice.cost.needs`

needs

### Cost: what it changes
`projects.voice.cost.changes`

changes

### Approach: change with words
`projects.voice.approach.modelfile`

change with words

### Change with words: its tab
`projects.voice.approach.modelfile.tab`

Modelfile

### Change with words: time
`projects.voice.approach.modelfile.time`

about 5 minutes

### Change with words: disk
`projects.voice.approach.modelfile.disk`

a few KB: a variant shares its base's weights

### Change with words: needs
`projects.voice.approach.modelfile.needs`

a paragraph of instructions

### Change with words: changes
`projects.voice.approach.modelfile.changes`

The model is told how to sound before every answer; its numbers don't change. Quick to try and to undo.

### Approach: imitate
`projects.voice.approach.imitate`

imitate

### Imitate: its tab
`projects.voice.approach.imitate.tab`

Train (LoRA)

### Imitate: time
`projects.voice.approach.imitate.time`

about 30 minutes, most of it reading drafts

### Imitate: disk
`projects.voice.approach.imitate.disk`

about 0.7 GB for the base, and 0.7 GB more for the exported copy (360M)

### Imitate: needs
`projects.voice.approach.imitate.needs`

100 rows kept from the texts

### Imitate: changes
`projects.voice.approach.imitate.changes`

The numbers learn the writer's phrasing; what it knows stays the base's. A model of your own, to package or blend.

### Approach: lean toward better
`projects.voice.approach.prefer`

lean toward better

### Lean toward better: its tab
`projects.voice.approach.prefer.tab`

Prefer (DPO)

### Lean toward better: time
`projects.voice.approach.prefer.time`

about 20 minutes picking answers, then the run (not timed yet)

### Lean toward better: disk
`projects.voice.approach.prefer.disk`

as for imitate

### Lean toward better: needs
`projects.voice.approach.prefer.needs`

30 pairs or more, picked in Chat

### Lean toward better: changes
`projects.voice.approach.prefer.changes`

It leans toward the kind of answer you picked, such as shorter or more in character, without learning new phrasing. On a 40-pair set asking for short answers, answers it hadn't seen went from about 800 characters to about 180.

### Approach: blend two
`projects.voice.approach.blend`

blend two

### Blend two: its tab
`projects.voice.approach.blend.tab`

Merge

### Blend two: time
`projects.voice.approach.blend.time`

two imitate runs, then seconds for the blend

### Blend two: disk
`projects.voice.approach.blend.disk`

two adapters, and a blend twice the size of one

### Blend two: needs
`projects.voice.approach.blend.needs`

two voices trained on the same base

### Blend two: changes
`projects.voice.approach.blend.changes`

A voice between two writers: exactly (1 − t)·A + t·B, with t set on the Merge tab.

### Base: the 360M
`projects.voice.base.small`

0.7 GB download · about 0.8 GB to train · any Mac, 8 GB included · 200 steps in about 2½ minutes (M1 Pro)

### Base: the 1.7B
`projects.voice.base.large`

3.4 GB download · about 8 GB to train · slower, better results · this Mac has {memory} GB

### Base: too big for this Mac
`projects.voice.base.tooBig`

too big for this Mac's {memory} GB

### Base: in Ollama
`projects.voice.base.here`

{gb} GB, in Ollama

### Base: to pull
`projects.voice.base.pull`

about {gb} GB to pull

### Prefer from: the base
`projects.voice.from.base`

the base

### Prefer from: the base, what it means
`projects.voice.from.base.about`

it leans the base toward your picks

### Prefer from: your voice
`projects.voice.from.voice`

your trained voice

### Prefer from: your voice, what it means
`projects.voice.from.voice.about`

imitate first, then prefer on its exported copy: the route takes both

### Texts: none yet
`projects.voice.texts.none`

No texts in the workspace yet: step 1 brings one in.

### Texts: your own
`projects.voice.texts.yours`

your own writing, uploaded

### Texts: a book
`projects.voice.texts.book`

brought in from {source}

### Texts: more
`projects.voice.texts.more`

More texts: a book from Project Gutenberg, or a .txt of your own, on the Data tab (step 1). The rows are drafted from every text chosen.

### Rows: drafted
`projects.voice.rows.draft`

a model drafts them

### Rows: drafted, what it costs
`projects.voice.rows.draft.about`

qwen3:4b drafts 150 rows from each text, and you keep, edit or reject each: about 20 minutes of reading

### Rows: by hand
`projects.voice.rows.corrections`

you write them

### Rows: by hand, what it costs
`projects.voice.rows.corrections.about`

slower, and closest to the voice you mean: each row is yours

## Project mode: the research bot

The research bot's card followed as a project. Its schematic is the Start map opened up: the project opens on the Start map's top band, and in about a second PAPERS opens into its sources and the pipeline that reads them, and MODELS into one model per role. Under it, the decisions, in groups; options that are planned but not built show, and can't be chosen yet.

### Decisions, for a screen reader
`projects.research.decisions`

the research bot's decisions

### Not built yet
`projects.research.notBuilt`

not built yet

### Papers, opened: what the faint sources are
`projects.research.mode.soon`

faint: not chosen, or not built yet

### Group: what it finds
`projects.research.group.find`

what it finds: where it searches, and with what access

### Group: who reads it
`projects.research.group.read`

who reads it: a model for each role, and how much it reads

### Group: the point of view
`projects.research.group.view`

the point of view

### Decision: what you take away
`projects.research.decision.take`

what you take away

### Option: a reading list
`projects.research.take.list`

a reading list

### Option: a reading list, its tab
`projects.research.take.list.tab`

Data: papers and articles

### Option: a reading list, time
`projects.research.take.list.time`

not timed: the searches (they wait on the network), then the screener reading the closest items, a few seconds each

### Option: a reading list, disk
`projects.research.take.list.disk`

the models below, if they aren't here: about 3 GB as chosen first

### Option: a reading list, needs
`projects.research.take.list.needs`

a topic, and two to five papers or articles you already know are relevant

### Option: a reading list, changes
`projects.research.take.list.changes`

No model changes. Real items only, found by search code; why each was kept; BibTeX; a library, so a rerun shows only what's new.

### Option: a point of view
`projects.research.take.view`

a point of view

### Option: a point of view, its tabs
`projects.research.take.view.tab`

+ Train or Prefer, Adapters

### Option: a point of view, time
`projects.research.take.view.time`

the list, then training a small model on your decisions (not timed: a set this size trains in minutes on 360M)

### Option: a point of view, disk
`projects.research.take.view.disk`

+ about 0.7 GB for the base, + about 0.7 GB for the point of view in Ollama (360M)

### Option: a point of view, needs
`projects.research.take.view.needs`

at least 10 decisions of your own; 30 places where you overrode the screener, to train on those alone

### Option: a point of view, changes
`projects.research.take.view.changes`

A small model that judges relevance the way you do. It becomes the screener on the next search, here or, packaged, anywhere. For a class, the students' decisions can be pooled into one.

### Decision: which research
`projects.research.decision.folder`

which research

### Which research: a new one
`projects.research.folder.new`

a new one

### Which research: a new one, about
`projects.research.folder.newAbout`

a topic and its seeds, searched for the first time

### Which research: one here
`projects.research.folder.here`

in workspace/research: search it again, and only what's new comes in

### Decision: where it searches
`projects.research.decision.sources`

where it searches

### Source: scholarship
`projects.research.source.scholarship`

scholarship

### Source: scholarship, about
`projects.research.source.scholarship.about`

OpenAlex, Semantic Scholar and Crossref, in every field; arXiv; and the seeds' citations, both ways

### Source: patents
`projects.research.source.patents`

patents

### Source: patents, about
`projects.research.source.patents.about`

US patents, each fetched from Google Patents by its number, with the start of its text; the numbers come from the archives' and newspapers' pages, or from you (--patent). British and German ones need a key: not built yet

### Source: archives
`projects.research.source.archives`

archives

### Source: archives, about
`projects.research.source.archives.about`

the Internet Archive's full text: books, journals, trade press, the Patent Office's Official Gazette

### Source: JSTOR
`projects.research.source.jstor`

JSTOR

### Source: JSTOR, about
`projects.research.source.jstor.about`

journals and books, many in the arts and humanities, found through Crossref and linked to their JSTOR pages; a full text needs your library's login. JSTOR's own search refuses scripts, so the reading list gives a link to each search there, for you to open

### Source: newspapers
`projects.research.source.newspapers`

newspapers

### Source: newspapers, about
`projects.research.source.newspapers.about`

the Library of Congress: US newspapers, 1756–1963, searched word by word

### Source: media art
`projects.research.source.mediaArt`

media art

### Source: media art, about
`projects.research.source.mediaArt.about`

the creative arts: Matters in Media Art, guidelines by the New Art Trust, MoMA, SFMOMA and Tate for acquiring, lending and preserving media artworks, searched section by section (CC BY 4.0)

### Source: ArtBase
`projects.research.source.artbase`

ArtBase

### Source: ArtBase, about
`projects.research.source.artbase.about`

the creative arts: Rhizome's ArtBase, about 2,350 born-digital and net artworks since 1999, searched by title, artist and tag through its public query service; each keeps its own licence

### Source: Europeana
`projects.research.source.europeana`

Europeana

### Source: Europeana, about
`projects.research.source.europeana.about`

the creative arts: the media art archives in Europeana (Ars Electronica, transmediale, the Inter Media Art Institute), each record linked to its page at the archive; needs your own free key (papers keys)

### Source: accounts
`projects.research.source.accounts`

accounts

### Source: accounts, about
`projects.research.source.accounts.about`

experience: people's own accounts of illness and care (HEXI, Health Experiences USA, Care Opinion, Leicester's oral histories), with StoryCorps. None lets a script search it, so the reading list ends with a link for each search, for you to open; add what you find with papers add --url. Ask your instructor before you collect accounts of your own

### Source: feeds
`projects.research.source.feeds`

feeds

### Source: feeds, about
`projects.research.source.feeds.about`

a Substack or a blog, by its feed address (name.substack.com/feed)

### Sources combine
`projects.research.sources.combine`

Choose any: each is searched, and what they find goes into one library and one reading list. An item found in several places is one entry, with every place it was found.

### Decision: fields to pair
`projects.research.decision.fields`

the four fields every search covers

### Field: the humanities
`projects.research.field.humanities`

the humanities

### Field: the humanities, about
`projects.research.field.humanities.about`

history, philosophy, literature, media studies, the social sciences

### Field: the sciences
`projects.research.field.sciences`

the sciences

### Field: the sciences, about
`projects.research.field.sciences.about`

physics, acoustics, physiology, psychology, medicine

### Field: technology
`projects.research.field.technology`

technology

### Field: technology, about
`projects.research.field.technology.about`

engineering, computer science, inventions

### Field: arts and media arts
`projects.research.field.arts`

arts and media arts

### Field: arts and media arts, about
`projects.research.field.arts.about`

artworks, music, performance, net art, video and sound art

### Fields, about
`projects.research.fields.about`

Not a choice: every search is written for all four fields, so a topic is always looked for outside its own field. Each field gets its own share of what the screener reads, so one field can't crowd out the others. An item's field is the source's own label, never the model's; items with two or more are bridges, and the reading list puts them first.

### Decision: your library
`projects.research.decision.library`

your library

### Library: its proxy
`projects.research.library.proxy`

its proxy, for links

### Library: its proxy, about
`projects.research.library.proxy.about`

every link in the reading list opens through your library's proxy; you sign in yourself, in your browser

### Library: keys
`projects.research.library.keys`

keys you hold

### Library: keys, about
`projects.research.library.keys.about`

a key a source or a publisher gave you, kept in a file on this Mac, never in the workspace you share

### Library: your own copies
`projects.research.library.copies`

your own copies

### Library: your own copies, about
`projects.research.library.copies.about`

PDFs you downloaded through the library: the screener and summariser read their full text

### Library: what is never done
`projects.research.library.never`

Variable Machine never fetches through your library and never keeps a password: you sign in yourself, in your browser. Keys stay in a file in your Library on this Mac (papers keys), outside the workspace, so a zip never carries them.

### Decision: a model for each role
`projects.research.decision.models`

a model for each role

### Role: writer
`projects.research.role.writer`

writer

### Role: writer, what it does
`projects.research.role.writer.does`

writes the searches from the topic and the seeds

### Role: ranker
`projects.research.role.ranker`

ranker

### Role: ranker, what it does
`projects.research.role.ranker.does`

compares each item with the topic and the seeds, so the closest come first

### Role: screener
`projects.research.role.screener`

screener

### Role: screener, what it does
`projects.research.role.screener.does`

keep or skip, with a line why: a model's point of view, not a fact

### Role: summariser
`projects.research.role.summariser`

summariser

### Role: summariser, what it does
`projects.research.role.summariser.does`

claims from what you kept, each quoting the text it rests on, or left out

### Role: second screener
`projects.research.role.second`

second screener

### Role: second screener, what it does
`projects.research.role.second.does`

reads the same items as the first: where the two disagree, your decision settles it

### Models and memory
`projects.research.models.memory`

This Mac has {memory} GB. qwen3:4b is 2.5 GB and wants 16 GB or more; qwen3:1.7b is 1.4 GB, quicker and looser. A ! marks a model too large for this Mac.

### Decision: how many the screener reads
`projects.research.decision.top`

how many the screener reads

### How many: the number
`projects.research.top.n`

the closest {n}

### How many: 40
`projects.research.top.40`

the rest are skipped by closeness alone, and say so

### How many: 100
`projects.research.top.100`

about 2½ times as long; enough to override 30

### How many: 200
`projects.research.top.200`

the longest; the most decisions for a point of view

### Decision: compare two screeners
`projects.research.decision.compare`

compare two screeners

### Compare: no
`projects.research.compare.no`

one screener

### Compare: no, about
`projects.research.compare.no.about`

the model chosen above

### Compare: yes
`projects.research.compare.yes`

two, side by side

### Compare: yes, about
`projects.research.compare.yes.about`

a second screener reads the same items; you see where they disagree, and how often each agrees with you

### Decision: summaries
`projects.research.decision.summaries`

summaries

### Summaries: none
`projects.research.summaries.none`

none

### Summaries: none, about
`projects.research.summaries.none.about`

the list says why each was kept

### Summaries: from abstracts
`projects.research.summaries.abstracts`

from abstracts

### Summaries: from abstracts, about
`projects.research.summaries.abstracts.about`

kept items free to read, with an abstract: papers summarise

### Summaries: from the full text
`projects.research.summaries.full`

from the full text

### Summaries: from the full text, about
`projects.research.summaries.full.about`

items whose source has the text: the archives' scans, patents, your own copies

### Decision: whose decisions
`projects.research.decision.whose`

whose decisions it learns from

### Whose: yours
`projects.research.whose.mine`

yours

### Whose: yours, about
`projects.research.whose.mine.about`

the point of view holds your sense of what is relevant

### Whose: the class, pooled
`projects.research.whose.class`

the class, pooled

### Whose: the class, about
`projects.research.whose.class.about`

every student's decisions on the same topic, pooled: an item is kept when most of those who decided kept it; a tie stays undecided. papers check sets each student against the pool

### Decision: how the point of view is trained
`projects.research.decision.trainFrom`

how the point of view is trained

### Trained from all your decisions
`projects.research.trainFrom.all`

from all your decisions

### Trained from all your decisions, about
`projects.research.trainFrom.all.about`

Train imitates every keep and skip, yours and the screener's where you left them: your whole point of view, with some of the screener's in it where you agreed.

### Trained from your overrides
`projects.research.trainFrom.overrides`

from where you overrode the screener

### Trained from your overrides, about
`projects.research.trainFrom.overrides.about`

Prefer learns only the places you disagreed: your point of view against this screener's. Few examples, all disputed; change the screener and what it learned means something else.

### Decision: the base
`projects.research.decision.base`

the base it is trained on

### Decision: where it runs
`projects.research.decision.runs`

where the point of view runs

### Where it runs: here
`projects.research.runs.here`

here

### Where it runs: here, about
`projects.research.runs.here.about`

it is the screener on each new search: papers screen --model

### Where it runs: a folder of its own
`projects.research.runs.folder`

here, and a folder of its own

### Where it runs: a folder of its own, about
`projects.research.runs.folder.about`

package: the model, research.js and the topic; zip it; node research.js runs the whole loop anywhere with Ollama

## Project mode: the research bot's schematic

### Replay the unfolding
`projects.research.mode.replay`

◂ from the Start map

### New on the Start map
`projects.research.mode.newBox`

new on the start map

### Papers, opened: its head
`projects.research.mode.headPapers`

papers · where it searches

### Models, opened: its head
`projects.research.mode.headModels`

models · one per role

### Lane: inside models
`projects.research.mode.laneModels`

inside models: a model for each role

### Lane: inside papers
`projects.research.mode.lanePapers`

inside papers: what finds and reads the items

### Lane: the point of view
`projects.research.mode.laneView`

the point of view: your decisions become a model

### The point of view becomes the screener
`projects.research.mode.becomes`

your point of view becomes the screener

### Caption: search code
`projects.research.mode.capSearch`

finds every item

### Caption: rank
`projects.research.mode.capRank`

closest first

### Caption: screen
`projects.research.mode.capScreen`

keep or skip, and why

### Caption: you decide
`projects.research.mode.capYou`

keep or skip each

### Caption: reading list
`projects.research.mode.capList`

what you get

### Caption: validate
`projects.research.mode.capValidate`

claims against quotes, records against Crossref

### Caption: data
`projects.research.mode.capData`

your decisions as rows

### Caption: train
`projects.research.mode.capTrain`

imitate them all

### Caption: prefer
`projects.research.mode.capPrefer`

lean toward your side

### Caption: adapters
`projects.research.mode.capAdapters`

export: a point of view

### Caption: share
`projects.research.mode.capShare`

package, zip

## Project mode: the research bot's steps

### Step: the models
`projects.research.mode.models`

get the models for each role, and the ranker

### Step: the models, missing
`projects.research.mode.missing`

not here yet: {models}

### Step: search
`projects.research.mode.search`

search: a topic and its seeds, in the sources chosen

### Step: search, done
`projects.research.mode.searched`

workspace/research/{folder} · searches run: {runs}

### Step: screen
`projects.research.mode.screen`

rank what was found, then screen the closest

### Step: screen, done
`projects.research.mode.screened`

{n} screened by a model

### Step: keys
`projects.research.mode.keys`

put any keys you hold in their file: papers keys shows where, and which are set

### Step: keys, done
`projects.research.mode.keysResult`

the file is outside the workspace, so this page can't see it: papers keys says which keys are set

### Step: your own copies
`projects.research.mode.add`

add your own PDFs (put them in uploads on the Files tab first): each is read in full, every page

### Step: your own copies, done
`projects.research.mode.added`

{n} of your own copies in the library

### Step: the second screener
`projects.research.mode.second`

the second screener reads the same items as the first

### Step: the second screener, done
`projects.research.mode.secondRead`

{n} read by the second screener

### Step: compare the screeners
`projects.research.mode.check`

compare the two screeners with your decisions: how often each agrees with you, and with the other

### Step: pool the class
`projects.research.mode.pool`

bring in your classmates' research folders (each zipped on the Share tab), then pool every student's decisions into the class's

### Step: pool the class, done
`projects.research.mode.pooled`

{n} students pooled · {decided} items with a pooled decision

### Step: decide
`projects.research.mode.decide`

keep or skip each yourself: yours wins, and yours are what a point of view learns from

### Step: decide, how many
`projects.research.mode.decided`

{mine} decided by you, {overrides} of them overriding the screener · {target} needed

### Step: summarise
`projects.research.mode.summarise`

summarise what you kept: each claim quotes the text it rests on

### Step: summarise from the full text
`projects.research.mode.summariseFull`

summarise what you kept from its full text: each claim quotes the text and says where (a page)

### Step: validate
`projects.research.mode.validate`

validate: each record against Crossref, each claim against its quote (rules, then a checker model); a claim that fails either is given as its quote alone

### Step: validate, what it found
`projects.research.mode.validated`

{held} of {claims} claims held back: given as their quote alone

### Step: validate, against your readings
`projects.research.mode.validatedRead`

of {read} claims read against their quotes (by you, or by Claude in the worked examples): {caught} of {wrong} wrong ones caught, {alarms} right ones held back

### Step: the reading list, the last step
`projects.research.mode.read`

make the reading list and BibTeX, and read it

### Step: the reading list, before a point of view
`projects.research.mode.list`

make the reading list and BibTeX from this search

### Step: the point of view's set
`projects.research.mode.set`

turn your decisions into a set for a point of view, and split it

### Step: the set, made
`projects.research.mode.setMade`

{rows} rows · {pairs} pairs where you overrode the screener

### Step: train
`projects.research.mode.train`

train the point of view on all your decisions

### Step: prefer
`projects.research.mode.prefer`

train the point of view on where you overrode the screener

### Step: export
`projects.research.mode.export`

export it into Ollama

### Step: package
`projects.research.mode.package`

package it with research.js, and zip it

### Step: use it, the last step
`projects.research.mode.use`

use it: search again, and your point of view screens what's new

## Project mode: the latent image

### The decisions, for a screen reader
`projects.latent.decisions`

the latent image's decisions

### Not built yet
`projects.latent.notBuilt`

not built yet

### Kandinsky only
`projects.latent.kandinskyOnly`

Kandinsky 2.2 only, not TAESD

### Where the walk goes
`projects.latent.decision.walk`

where the walk goes

### Walk: to a theme
`projects.latent.walk.theme`

to a theme

### Walk: to a theme, about
`projects.latent.walk.theme.about`

to the centre of something that recurs in the set: 1 is the largest theme, the subject the person keeps most. A walk from what the set shares to what it keeps coming back to.

### Walk: to the set's words
`projects.latent.walk.words`

to the set's own words

### Walk: to the set's words, about
`projects.latent.walk.words.about`

to the words Kandinsky's text encoder reads in the set (the themes step finds them), drawn back into a picture: the set described, then the description drawn. Needs Kandinsky's prior.

### Walk: to a sentence
`projects.latent.walk.sentence`

to a sentence

### Walk: to a sentence, about
`projects.latent.walk.sentence.about`

to a sentence you write: what you think the set is about, or what it lacks. Needs Kandinsky's prior, which turns words into the encoder's numbers.

### Walk: to a picture
`projects.latent.walk.picture`

to one picture

### Walk: to a picture, about
`projects.latent.walk.picture.about`

to one picture of the set, by its number: from the picture no one took to one that was taken.

### Walk: which theme
`projects.latent.walk.themeField`

theme

### Walk: the sentence
`projects.latent.walk.sentenceField`

the sentence

### Walk: the sentence, before it is written
`projects.latent.walk.sentencePlaceholder`

a photo of a day by the sea

### Walk: which picture
`projects.latent.walk.pictureField`

picture number

### Walk: a note
`projects.latent.walk.note`

24 frames, about 20 seconds each with the trained decoder (10 without): about 8 minutes. Every frame is drawn from the same noise, so only the numbers change along the way, and the picture moves rather than flickers.

### Which pictures
`projects.latent.decision.pictures`

which pictures

### The example
`projects.latent.pictures.example`

the example: a made-up photo roll

### The example: its tab
`projects.latent.pictures.example.tab`

to try the card first, as the dream reading has its demo deck · image segmentation

### The example: time
`projects.latent.pictures.example.time`

about 25 minutes to draw 45 pictures (28 s each on a 32 GB Mac)

### The example: disk
`projects.latent.pictures.example.disk`

7 GB more for Kandinsky's prior, which draws from words; 10 MB for the screenshots

### The example: needs
`projects.latent.pictures.example.needs`

Kandinsky's prior (Apache 2.0); nobody's pictures: 45 written prompts for one made-up person's roll (a grey cat, coffee, the sea, concerts), drawn and laid out as three photo roll screenshots

### The example: changes
`projects.latent.pictures.example.changes`

the whole route runs as it will on real screenshots, crop included; nothing private: the sets can be zipped and shared

### Your own screenshots
`projects.latent.pictures.screenshots`

your own screenshots

### Your own screenshots: its tab
`projects.latent.pictures.screenshots.tab`

of your photo roll, Instagram's Saved grid, or posts, stories and reels · image segmentation

### Your own screenshots: time
`projects.latent.pictures.screenshots.time`

a few minutes on the phone; the crop takes seconds

### Your own screenshots: disk
`projects.latent.pictures.screenshots.disk`

a few MB

### Your own screenshots: needs
`projects.latent.pictures.screenshots.needs`

a grid zoomed to 3 or 5 columns gives 12 to 40 pictures a screenshot; a post, story or reel gives one, so 15 or more of those

### Your own screenshots: changes
`projects.latent.pictures.screenshots.changes`

adds a crop step: it looks at each screenshot on its own, cuts every thumbnail out of a grid and a post down to its picture; mix them as you like

### A public-domain set
`projects.latent.pictures.museum`

a public-domain body of work

### A public-domain set: its tab
`projects.latent.pictures.museum.tab`

to try the card first · image segmentation

### A public-domain set: time
`projects.latent.pictures.museum.time`

about a minute to download

### A public-domain set: disk
`projects.latent.pictures.museum.disk`

about 30 MB for 100 pictures

### A public-domain set: needs
`projects.latent.pictures.museum.needs`

the internet; Hiroshige's prints from the Art Institute of Chicago, CC0

### A public-domain set: changes
`projects.latent.pictures.museum.changes`

no crop step, and nothing private: the set can be zipped and shared

### That screenshots stay here
`projects.latent.pictures.private`

Screenshots show a person's own photographs or other people's posts. Both sets, the latent image and the gallery are marked private: zip refuses them, so they stay on this computer. Student project only.

### The screenshots' set
`projects.latent.decision.set`

the set they go into

### The set's name
`projects.latent.set.name`

set name

### Where the screenshots and the crop go
`projects.latent.set.about`

This is the one place the set is named: every step below uses it. The screenshots go into workspace/images/{set}; the pictures cut from them into workspace/images/{set}-pictures. Cutting again puts the last cut in the Trash and keeps the name.

### Which diffusion model
`projects.latent.decision.diffusion`

which diffusion model draws it

### Kandinsky 2.2
`projects.latent.diffusion.kandinsky`

Kandinsky 2.2

### Kandinsky 2.2, about
`projects.latent.diffusion.kandinsky.about`

A picture encoder (CLIP ViT-bigG/14) gives each picture 1,280 numbers; a diffusion decoder turns numbers back into a picture, starting from noise and taking it away over 30 steps. Apache 2.0, by Sber AI. A 9 GB download; it needs a Mac with 16 GB of memory.

### Kandinsky 2.2, too big
`projects.latent.diffusion.tooSmall`

this Mac has {memory} GB: too little

### TAESD
`projects.latent.diffusion.taesd`

TAESD, for an 8 GB Mac

### TAESD, about
`projects.latent.diffusion.taesd.about`

A 10 MB autoencoder (MIT, by Ollin Boer Bohan): it squeezes each picture to 256 px and 4,096 numbers, averages the numbers and turns the average back into a picture. Its numbers are about where light and colour fall, not what a picture shows, so its latent image is closer to a blur than a picture. Any Mac, 8 GB included. The decoder can't be trained on the set, and the walk goes to a theme or a picture only.

### Which texts
`projects.latent.decision.texts`

which texts frame it

### Benjamin
`projects.latent.text.benjamin`

Benjamin, on mechanical reproduction

### Benjamin, about
`projects.latent.text.benjamin.about`

the Wikipedia article on "The Work of Art in the Age of Mechanical Reproduction" (CC BY-SA); the essay itself is read through the library

### Barthes
`projects.latent.text.barthes`

Barthes, Camera Lucida

### Barthes, about
`projects.latent.text.barthes.about`

the Wikipedia article (CC BY-SA): studium, punctum and the that-has-been; the book through the library

### Baudrillard
`projects.latent.text.baudrillard`

Baudrillard, Simulacra and Simulation

### Baudrillard, about
`projects.latent.text.baudrillard.about`

the Wikipedia article (CC BY-SA): the copy without an original; the book through the library

### Lacan
`projects.latent.text.lacan`

Lacan, the mirror stage

### Lacan, about
`projects.latent.text.lacan.about`

the Wikipedia article (CC BY-SA): the self formed on an image of unity; the essay through the library

### Holmes
`projects.latent.text.holmes`

Holmes, on the stereograph (1859)

### Holmes, about
`projects.latent.text.holmes.about`

public domain: the whole June 1859 Atlantic Monthly from Project Gutenberg, with "form is henceforth divorced from matter"

### Plato
`projects.latent.text.plato`

Plato, Sophist

### Plato, about
`projects.latent.text.plato.about`

public domain (Jowett's translation, Gutenberg): likeness-making and the "phantastic", where the copy without an original starts

### Your own writing
`projects.latent.text.own`

your own writing, or PDFs

### Your own writing, about
`projects.latent.text.own.about`

Upload a .txt, .md or .pdf: your notes, an essay, or a chapter or article you have as a PDF. It is read into workspace/raw beside the others and marked private, so it stays on this computer.

### Your own writing, already here
`projects.latent.text.own.here`

here: {names}

### The texts and the library
`projects.latent.texts.library`

The texts frame the latent image; they don't change it. The works by Benjamin, Barthes, Baudrillard and Lacan are in copyright: read them through the library (docs/latent-image-reading.md) and quote short passages with their source.

### Whose look
`projects.latent.decision.look`

whose look it is drawn in

### The web's look
`projects.latent.look.web`

the model's look

### The web's look, about
`projects.latent.look.web.about`

Drawn by the decoder as it came: in the look of the two billion pictures from the web it learned from. Nothing to train.

### The set's look
`projects.latent.look.set`

the set's own look

### The set's look, about
`projects.latent.look.set.about`

The decoder learns the set first (LoRA: small added weights), so the latent image is drawn in the set's own look. 20 steps a picture: about 6 minutes for 15 pictures, and 9 GB of memory while it trains.

### Measured against
`projects.latent.decision.against`

what is measured against it

### The set itself
`projects.latent.against.itself`

the set it is made from: how near each picture is to the centre, and what it brings that the rest lack

### Another set
`projects.latent.against.other`

another set: another month's, another person's

### Step: the model
`projects.latent.mode.model`

get the diffusion model: Kandinsky 2.2's picture encoder and decoder (9 GB)

### Step: TAESD
`projects.latent.mode.taesd`

get TAESD, for an 8 GB Mac (10 MB)

### Step: the model, and its prior
`projects.latent.mode.modelPrior`

get the diffusion model: Kandinsky 2.2's picture encoder and decoder (9 GB), and its prior, which turns written words into its numbers, so the example can be drawn (7 GB)

### Step: the example
`projects.latent.mode.example`

draw the example: 45 pictures of a made-up person's photo roll, from written prompts, laid out as three screenshots of the roll

### Step: the public-domain set
`projects.latent.mode.museum`

bring in Hiroshige's prints, a public-domain body of work

### Step: upload the screenshots
`projects.latent.mode.upload`

upload your screenshots into the set {set}, named above under "which pictures": add photos

### Step: whose pictures
`projects.latent.mode.license`

screenshots: student project only, private

### Step: crop
`projects.latent.mode.crop`

cut the screenshots down to their pictures, so the app's header, buttons and captions don't become part of the latent image

### Step: the texts
`projects.latent.mode.texts`

bring in the texts that frame it

### Step: the texts, counted
`projects.latent.mode.textsHere`

{n} of {of} here

### Step: no texts
`projects.latent.mode.noTexts`

no texts chosen: the latent image doesn't need them

### Step: your own writing
`projects.latent.mode.own`

bring in your own writing, or a PDF: choose the file, name it, and say its terms

### Step: make
`projects.latent.mode.make`

make the latent image: the encoder measures every picture, and the diffusion decoder draws their centre

### Step: the latent image, shown
`projects.latent.mode.showLatent`

the latent image

### Step: the median, shown
`projects.latent.mode.showMedian`

the median of the codes, decoded

### Step: the pixel average, shown
`projects.latent.mode.showPixels`

the pixel average


### Step: the composite, shown
`projects.latent.mode.showComposite`

the composite: the pixel average of the 10 pictures nearest the centre

### Step: the average in the decoder's codes, shown
`projects.latent.mode.showCodes`

the average in the decoder's own codes, decoded

### Step: the themes
`projects.latent.mode.themes`

find what recurs in the set: its pictures sorted into themes by their numbers, each with a composite of its pictures, its centre drawn, and words for it

### Step: the themes, found
`projects.latent.mode.themesHere`

{n} themes; the set's own words: {words}

### Step: a theme's composite, shown
`projects.latent.mode.themeComposite`

theme {n}, {size} pictures, composited · {words}

### Step: a theme's centre, shown
`projects.latent.mode.themeDrawn`

theme {n}, its centre drawn

### Step: the walk
`projects.latent.mode.walk`

walk out from the latent image: frames drawn along the way to where the walk goes, as an animation that loops out and back

### Step: the walk, shown
`projects.latent.mode.showWalk`

the walk to {to}

### Step: train the decoder
`projects.latent.mode.train`

train the decoder on the set, so the latent image is drawn in the set's own look

### Step: the trained latent image, shown
`projects.latent.mode.showTrained`

drawn by the trained decoder

### Step: the gallery
`projects.latent.mode.gallery`

measure the pictures against the latent image, with the media theory beside each part, and open the gallery page

### Step: the room
`projects.latent.mode.room`

make the room ready: the installation's own page, where a visitor touches the pictures they would keep and sees the latent image of those, with the media theory and the passages of your texts nearest it

### Step: the room, for the texts it reads
`projects.latent.mode.roomTexts`

reads {n} texts: {texts}

### Step: the room, made with other texts
`projects.latent.mode.roomOtherTexts`

the texts chosen now aren't the ones it reads: run the step to make it again with them

### Step: the room, texts not brought in
`projects.latent.mode.roomMissing`

not brought in yet, so the room reads without them: {texts}. To read them too, run their data raw commands below first, then make the room (again).

### Link: open the room
`projects.latent.openRoom`

open the room (full screen: the browser's full-screen key)

### Box: crop
`projects.latent.mode.boxCrop`

crop

### Box: the latent image
`projects.latent.mode.boxLatent`

latent image

### Box: the gallery
`projects.latent.mode.boxGallery`

gallery

### Box: the room
`projects.latent.mode.boxRoom`

room

### Box: the decoder
`projects.latent.mode.boxDecoder`

train

### Caption: your photos
`projects.latent.mode.capPhotos`

the screenshots

### Caption: crop
`projects.latent.mode.capCrop`

down to the pictures

### Caption: the model
`projects.latent.mode.capModel`

Kandinsky 2.2, a diffusion model

### Caption: the latent image
`projects.latent.mode.capLatent`

the centre, drawn

### Caption: the gallery
`projects.latent.mode.capGallery`

every picture against it

### Caption: the room
`projects.latent.mode.capRoom`

a visitor's choice, drawn

### Caption: your words
`projects.latent.mode.capWords`

media theory, and your writing

### Caption: the decoder
`projects.latent.mode.capDecoder`

on the set's look

### Wire: encode
`projects.latent.mode.wireEncode`

1,280 numbers each

### Wire: decode
`projects.latent.mode.wireDecode`

decoded


### Wire: measure
`projects.latent.mode.wireMeasure`

measured

### Wire: read beside
`projects.latent.mode.wireBeside`

passages, beside a visitor's choice

### A box the project adds
`projects.latent.mode.newBox`

new

## The latent image's room (#latent-room/<name>), the installation's own page

### The room, for a screen reader
`projects.latent.room.label`

the latent image room

### No room yet
`projects.latent.room.none`

No room for {name} yet: latent room {name} makes it ready, on the card's last step.

### What the visitor is asked
`projects.latent.room.ask`

Touch the pictures you would keep: up to {n}.

### The pictures, for a screen reader
`projects.latent.room.pictures`

the pictures

### The set's latent image
`projects.latent.room.theirs`

the latent image of all {n}: their centre, drawn. No single picture shows it.

### The visitor's latent image
`projects.latent.room.yours`

the latent image of the {n} you chose

### The visitor's latent image, of one picture
`projects.latent.room.yoursOne`

the latent image of the one picture you chose

### Choose one
`projects.latent.room.pickOne`

choose a picture

### Draw one
`projects.latent.room.drawOne`

draw the picture this one holds

### Draw
`projects.latent.room.draw`

draw the picture these {n} hold

### Drawing
`projects.latent.room.waiting`

drawing the centre of the pictures you chose

### It didn't draw
`projects.latent.room.failed`

it didn't draw: the terminal on the card says why

### How near
`projects.latent.room.near`

Their centre is {d} spreads from the centre of all of them (1 is a typical picture's distance): nearer than {pct} of random choices of {k} pictures.

### How far
`projects.latent.room.far`

Their centre is {d} spreads from the centre of all of them (1 is a typical picture's distance): further out than {pct} of random choices of {k} pictures.

### How near, one picture
`projects.latent.room.nearOne`

This picture is {d} spreads from the centre of all of them (1 is a typical picture's distance): nearer than {pct} of the others.

### How far, one picture
`projects.latent.room.farOne`

This picture is {d} spreads from the centre of all of them (1 is a typical picture's distance): further out than {pct} of the others.

### Heading: Lacan
`projects.latent.room.lineMirror`

Lacan, the mirror stage

### Heading: the studium
`projects.latent.room.lineStudium`

Barthes, the studium: near the centre

### Heading: the punctum
`projects.latent.room.linePunctum`

Barthes, the punctum: away from the centre

### Heading: Baudrillard
`projects.latent.room.lineSimulacrum`

Baudrillard, the phases of the image

### Heading: the trained decoder
`projects.latent.room.lineTrained`

Baudrillard, the simulacrum: drawn in the set's own look

### The note under the reading
`projects.latent.room.note`

A mean of 1,280 numbers for each picture, decoded by Kandinsky 2.2. The theory is a likeness, not a finding: the numbers don't do what it describes. The passages are the ones nearest each line, measured by an embedding model.

### Again
`projects.latent.room.again`

again
