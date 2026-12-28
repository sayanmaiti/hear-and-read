<img src="icons/128.png" width="96" alt="">

# Hear & Read

Press Play and listen to the article you have open, instead of reading it.

Hear & Read is a free Chrome extension by [Sayan Maiti](https://sayanmaiti.com).

- Reads English articles aloud in a natural AI voice, with the sentence being read highlighted on the page
- Speeds from 1x to 2x, and a slider to move through the article
- Keeps playing when you close the popup or switch tabs, and stops when you close the article
- No account, no cost and no server: the voice runs on your own computer

## Try it

You need Node.js 22 or later.

```
npm install
npm run build
```

Open `chrome://extensions`, switch on Developer mode, choose **Load unpacked** and select the `dist` folder. The first build downloads the voice model (about 120 MB).

## How it works

| File | What it does |
|---|---|
| `src/extract.js` | Finds the article on the page with Mozilla Readability |
| `src/normalize.js`, `src/g2p.js` | Turn text into sentences, spoken words and sounds |
| `src/tts-worker.js` | Runs the Kokoro voice model in the browser |
| `src/offscreen.js` | Plays the sound and recovers if it stalls |
| `src/highlight.js` | Highlights the sentence being read |
| `src/note.js` | Shows a small note on the page when the voice is starting, buffering or paused |
| `src/popup.*` | The window you see |

## Limits

English only, in one voice. Unusual names may be mispronounced. Chrome on phones does not support extensions.

## Privacy

Article text never leaves your computer. If you send feedback, the form includes the link to the article, which you can delete first. See [PRIVACY.md](PRIVACY.md).

## Please note

The voice is made by AI and can misread words, so check the article itself for anything important. Hear & Read is for listening privately to pages you are allowed to read. It does not get round paywalls, and it does not save or share recordings. It is not connected to the websites it reads or to Google. It comes with no warranty, as set out in the [license](LICENSE).

## Feedback

Use **Give feedback** in the extension, fill in the [feedback form](https://docs.google.com/forms/d/e/1FAIpQLSewA8Yt3zw7LGrBx1TZs7Znh1IjWKrSGIsteVUX80fwr1Kd4g/viewform), or open an issue here.

## License and credit

Copyright (C) 2026 Sayan Maiti. Licensed under GPL-3.0 with additional terms in [NOTICE](NOTICE): if you share a version of this, you must credit Sayan Maiti, publish your source code under the same license, and use a different name and icon.

Third-party parts are listed in [THIRD_PARTY.txt](THIRD_PARTY.txt).
