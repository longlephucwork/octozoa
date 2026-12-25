# Draft announcement

A short text to post when sharing the work. Change it freely.

## Title

Octozoa: an app with a small core that freezes a broken feature and grows a replacement

## Text

AI has made code cheap to write. So I asked: what if an app stopped patching features and started replacing them?

Octozoa is a design draft for that. A small, stable core runs every feature as a block: a piece of code stored as data, in a named slot. A new block must pass a gate, which tries it on a copy of the data. A block that fails three times is frozen, and the core switches to a standby block by itself. An AI sub-core can then write a replacement, which must pass the gate and the tests the old block carried, and waits for the owner to approve it.

The name joins two animals: the octopus, with a central brain and arms that act by themselves, and the bryozoa, colony animals that regrow a worn-out part in the same place.

What exists today: a draft paper, three small trial apps, and an animation. In one run, two AI models each repaired a broken block on the first try.

What does not exist yet: any proof that this beats a plainly organised app. It is one author and small trials. I am sharing it early to get criticism.

- Animation: https://longlephucwork.github.io/octozoa/trials/animation/
- Paper and code: https://github.com/longlephucwork/octozoa

I would most like to hear: where does this break, and who has already built it?
