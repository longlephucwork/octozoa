<img src="docs/logo.svg" alt="Octozoa logo: a core with eight arms, three of them ending in small cores" width="120">

# Octozoa: a Living Core architecture

Research in progress, December 2026. The name joins two animals. The octopus has a central brain and arms that also act by themselves. The bryozoa are tiny colony animals that join together and regrow a worn-out part in the same place. It asks how to build software now that AI has made code cheap to write: a small, stable **core** runs features stored as data (**blocks**), each in a named **slot**, behind a **gate** that tries every new block on a copy of the data.

The experimental skill `dev-workflow:octozoa`, in [ai-harness](https://github.com/lpllabs/ai-harness), delivers stories this way. The files here were moved from `research/octozoa/` in that repository, where their earlier history remains.

This is a design draft with three small trials and one second app. Nothing here shows yet that the design beats a plainly organised app.

## See it

![A core with eight arms: five hold feature blocks, three join neighbour cores, and an AI sub-core sits inside the core](docs/octozoa.png)

Once GitHub Pages is switched on for this repository, these run in the browser with nothing to install:

- [The animation](https://lpllabs.github.io/octozoa/trials/animation/): click a block to break it and watch the core freeze it and grow a replacement.
- [Trial 3](https://lpllabs.github.io/octozoa/trials/trial-3-living-core/): the working app, in Vietnamese. Its "Lõi" page has sample blocks to try, including a broken one.

## Contents

| Path | What |
|---|---|
| [`paper.md`](paper.md) | The draft paper: the design, the biology comparison, what was tested, related work, risks, open questions |
| [`reports/who-builds-apps-from-blocks.md`](reports/who-builds-apps-from-blocks.md) | Who already builds apps from blocks |
| [`reports/prior-art.md`](reports/prior-art.md) | Checked prior art: self-repairing and self-improving code |
| [`reports/sensing-and-learning.md`](reports/sensing-and-learning.md) | Checked research on how a system senses its environment and learns |
| [`reports/ai-delivery-with-replaceable-parts.md`](reports/ai-delivery-with-replaceable-parts.md) | The earlier report behind the `replaceable_parts` option of deliver-story |
| [`trials/trial-1-blocks-as-files/`](trials/trial-1-blocks-as-files/) | Trial 1: a core with blocks as files |
| [`trials/trial-2-blocks-as-text/`](trials/trial-2-blocks-as-text/) | Trial 2: blocks stored as text, a gate, version history |
| [`trials/trial-3-living-core/`](trials/trial-3-living-core/) | Trial 3: a library per slot, the freeze reflex, the memory gate, signals, a rules slot, a brain slot, slot tests, block tests |
| [`trials/animation/index.html`](trials/animation/index.html) | An animation of the idea |

## Run a trial

Each trial is a static page with no dependencies. Its screens are in Vietnamese and it uses sample data.

```bash
cd trials/trial-3-living-core
node --test
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Tests need Node 20 or later; the browser tests also need Playwright with Chromium and are skipped without it.

## Limits

- One author, one browser, no login, no server, no shared database.
- In trials 1 and 2 blocks run with the page's full rights: load only block text you trust. In trial 3 they run in a sandbox with no network, storage or page access and a time limit. Its author and an AI reviewer have attacked it, in Chromium only, and a block that uses all the memory is not stopped.
- The core notices a block that fails. A wrong result is caught only where a slot test or a block test covers it.
- The AI sub-core is a first step only: it grows a replacement for a frozen block when asked. The brain needs a page host that offers an AI model (`window.claude.use("sample")`); opened from a plain web server, the trial runs without it. Outside the page, two real AI models each grew a working replacement for one easy bug.
- The paper's three diagrams are not in this copy.

## Licence and citing

- Code in `trials/`: MIT, see [`LICENSE`](LICENSE).
- The paper, the reports and this README: CC BY 4.0, see [`LICENSE-docs.md`](LICENSE-docs.md).
- To cite this work, use [`CITATION.cff`](CITATION.cff), or the "Cite this repository" button on GitHub.
