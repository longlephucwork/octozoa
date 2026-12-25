# Octozoa: a Living Core architecture

Long Le Phuc · Draft · 25 December 2026

## Summary

This draft proposes **Octozoa**, a **Living Core** architecture: a way to build software now that AI has made code cheap to write. The name joins two animals. The octopus has a central brain and arms that also act by themselves. The bryozoa are tiny colony animals that join together and regrow a worn-out part in the same place. A small, stable **core** runs features that are stored as data, called **blocks**. Each block fills a named **slot**. The core keeps a **library** of approved blocks for each slot, and the app at any moment is a list of which block fills which slot. A **gate** tries every new block on a copy of the data and refuses the ones that fail. Blocks never talk to each other directly: they send **signals**, ask questions and obey rules through the core.

The core adapts to its environment mostly by choosing among blocks it already has, and only rarely by growing a new one. Fast fixed **reflexes** handle failure: a block that keeps failing is frozen, not deleted, and a standby block takes its slot. A **memory** keeps the data that broke a block, so the same bug cannot enter the library again. An **AI sub-core** inside the main core chooses blocks, and writes a new block or adapter only when none fits. It is not a layer that every request passes through, and the gate decides what is accepted.

Three small trials show that the mechanical half works. Blocks can be removed, swapped, loaded as text and rolled back. In the third trial the core froze a failing block and switched to a standby with no person involved, a memory gate refused a repeated bug, and a rule across two blocks lived in one block of its own. The AI sub-core exists only as a first step: asked by the core, it can grow a replacement for a frozen block, and two real AI models each did so for one easy bug. It does not yet choose blocks by itself. One slot, the report, has its own tests, which refuse a block that shows a wrong result without crashing; the other slots have none. A block can also carry tests of its own, which a replacement grown for it must keep. A second app, an expense tracker, was then built on the same core with almost no change to it; there the brain can also write a new feature from the owner’s request, and the app keeps what it is taught as data. Nothing yet shows that Octozoa beats a plainly organised app.

## The problem

AI has made writing code cheap. Three things stay expensive:

- **Knowing whether a feature is worth building.** Many features are built and then hardly used.
- **Removing or replacing a feature.** In most apps a feature spreads across many files and shared tables, so taking it out is risky.
- **Reviewing everything.** A person cannot read all the code an AI produces.

The goal is an app where a bad feature can be replaced or removed without touching the rest, where safety checks run automatically, and where a person reviews results at the end instead of at every step.

## The design

The design has six parts, and each part has one rule that keeps the others safe.

| Part | What it is | Its rule |
| --- | --- | --- |
| Core | A small fixed program that loads blocks and connects them | It knows no block by name. Only a person changes it |
| Slot | A named place in the core, with a shape (what goes in and out) and behaviour tests | It says what happens when it is empty. It owns the data, so a block can change and the data stays |
| Block | One feature, stored as text and run by the core | It talks only to the core, never to another block. It carries only its own logic |
| Gate | The check every new block must pass before it runs | It runs the slot’s tests on a copy of the data. On failure it refuses the block and keeps the old one |
| Adapter | A small converter between a block’s shape and the slot’s shape | The adapter may change. The slot and its tests stay fixed |
| Version history | Every accepted version of every block | Going back is one step |

A block should be one business area that a user can name, such as photos or invoices, not a single function. This is our judgement; no proven ideal size was found.

The core keeps a **library**: more blocks than it runs, with several versions of each and sometimes several blocks that fit the same slot. Every block in the library has passed the gate. The app at any moment is a list that says which block and version fills each slot. The core adapts mostly by changing that list, so going back means picking the old list again.

### How blocks communicate

Blocks never talk to each other directly. Every message goes through the core. A block knows the core’s interfaces and not the name of any other block, which is why one block can be swapped for another.

The trials use three channels.

| Channel | How it works | Example from the trials |
| --- | --- | --- |
| Ask for data | A block asks the core for the items. The core finds whichever block provides them and passes the list on | The report block shows the checklist’s items without knowing that the checklist block exists |
| Offer a piece of screen | A block offers something to show inside every item. The core collects these from all blocks | The photo block adds a photo to each item on the checklist, the report and the client page |
| Actions | A button press goes to the core, which sends it to the block that owns the action | Ticking an item goes only to the checklist block |

Each slot has its own stored data. A block cannot read another slot’s data; it gets only what the other block offers through the core.

Trial 3 adds three more channels.

- **Signals.** A block sends a named signal to the core, and the core passes it to every block that receives that name. The sender does not know who receives it. Cells do the same: one releases a signal, and only cells with the right receptor respond. In the trial, the checklist sends a signal when an item is ticked, and a new activity block records it without either block naming the other. A receiver that fails does not stop the sender, and the core counts the failure against the receiver’s slot.
- **A slot for rules.** A rule block is asked whether an action may go ahead before the core runs it. A rule across two blocks then has one named home and can be swapped like any block. Trial 1 lacked this, so one such rule forced a change to the core. In trial 3 the rule “no closing an item without a photo” is one block in the rules slot, with no change to the core, the checklist or the photos. A rule that cannot be checked refuses the action, and the reflex freezes it after three failures.
- **Questions.** The rule needed to know whether an item has a photo, so a block can also ask a named question that one other block answers. When nobody answers, because that slot is empty, the rule lets the action through: it cannot demand what no block can give. When the block that answers fails, the core refuses the action and counts the failure against that block.

The gate tests these channels before it accepts a block. It asks a new rule about every action, for every item, and refuses a rule that fails or gives an answer that is not a reason in words. The core also keeps the last real example of every signal sent and every action run, and the gate replays them to the new block on a copy of the data. In the trial, a rule that always fails and a receiver that fails on a real signal were both refused. Limits: a signal that has never been sent cannot be tried, and the gate says so by name. A rule or receiver that fails only on unusual input still gets in, and is then caught by the reflex. A signal sent while receiving a signal is stopped after five levels.

Each channel is one more interface in the core, and the core must stay small. Signals also make a problem harder to trace, because one signal can start several blocks. So a channel is added only when a real feature needs it.

*Diagram, not included in this copy: The core grows its blocks from feedback (the core grows blocks from feedback · 5 parts, 1 loop). The animation in `trials/animation/index.html` shows the same idea.*

Most changes are a choice from the library. A new block is rare and must pass the gate\
Core\
Environment · users, data, load\
Senses · health and reflexes\
AI sub-core · chooses or grows\
Gate · tests on a copy\
Library · all approved blocks\
Slots · the active blocks\
feedback\
serves\
grows a new block (slow)\
chooses (fast)\
passes\
reflex: freeze, switch\
fills the slots\
A broken block is frozen in the library, and another block takes its slot.

Blocks are not brought in from outside and fitted to the core. The core senses its environment and answers by choosing a block from its library, or by growing a new one that must pass the gate first.

## A core that behaves like a living thing

The core is not alive. It copies the functions that keep a living cell stable while the world around it changes.

| A living thing has | The core has |
| --- | --- |
| A membrane | The gate: nothing enters except through a slot |
| Vital signs | Health measures: errors, speed, failed tests, storage |
| Homeostasis (keeping itself stable) | Self-repair: switch off a bad block, go back a version |
| Reflexes | Fast fixed rules with no AI, such as “three crashes, switch the block off” |
| A brain | An AI model, called only for new problems |
| Immune memory | Rejected blocks become new tests |
| Metabolism | A fixed budget for AI calls |
| Sleep | Quiet time to review its memory and remove unused blocks |

Blocks follow the model of a real virus: a small package of instructions that does nothing alone and must fit a receptor. So the block adapts to the slot. The core does not reshape itself for a block.

### Why the name Octozoa

The name joins two animals, because no single one has all the parts of the design.

| Part of the design | Octopus | Bryozoa (tiny colony animals) |
| --- | --- | --- |
| A core | A central brain | A small nerve centre in each member, inside a hard box |
| Arms that hold the blocks | Eight arms | A crown of tentacles |
| A reflex at each block | Each arm has its own small brain and can act by itself |  |
| Replacing a broken part | A lost arm grows back | The feeding part wears out, and a new one grows inside the same box |
| Joining other cores |  | Neighbours are joined through pores in their walls and share food |
| Parts with different jobs |  | Some members feed, some defend, some hold the young |

The octopus gives the single unit: a core, with arms that also act by themselves. The bryozoa give the colony: units that connect, and a worn-out part regrown in the same place, which is the closest thing in nature to freezing a block and growing a replacement in its slot.

Two parts of the design match neither animal. No animal keeps a library of spare parts and chooses among them, and a bryozoan colony has no single brain above its members. The names tried before this one each failed on one point: Volvox and Hydra have no core at all.

This comparison comes from general knowledge of the two animals and has not been checked against sources.

*Diagram, not included in this copy: The core grows its blocks, like a cell (the core as a cell · core, AI sub-core, library, 3 blocks). The animation in `trials/animation/index.html` shows the same idea.*

A broken block is frozen, and a new version grows in its place\
Gate (membrane) · senses and reflexes at the edge\
Central core · fixed rules, tests · version history\
AI sub-core · the brain\
Library · approved blocks\
Blocks\
grown by the core\
Report\
Photos v1 · frozen: has a bug\
Photos v2 · new version, on trial\
chooses or grows\
Owner · sets goals · approves fixes · can stop it\
Blocks grow outward from the library through the slots. Feedback from their use comes back through the senses.

Inside the membrane sit the central core, the AI sub-core beside it, and the library. Blocks grow outward through the slots. The AI cannot change the central core; only the owner reaches it.

*Diagram, not included in this copy: The core freezes a broken block and grows a replacement (Octozoa, animated · 5 blocks, 3 neighbour cores, AI sub-core inside the core). The animation in `trials/animation/index.html` shows the same idea.*

Full-page version: [The living core](trials/animation/index.html). The tentacles are the slots; tap a block to break it, and a replacement grows in the same slot.

**How the brain works.** It runs only when something happens: an error, a block that does not fit, or a request.

1. Notice: a vital sign leaves its healthy range.
2. Find the cause, using a map of slots, blocks and versions.
3. Choose another block or version from the library. Write a new block or adapter only when nothing fits.
4. Test: the gate runs the fixed tests on a copy of the data.
5. Remember what worked and what failed.

**What learning means.** The AI model itself does not change. The system learns by keeping a memory of accepted and rejected proposals, which a person can read, correct or delete.

**How much freedom the brain gets.** Freedom grows in three levels: explain problems; propose fixes that a person approves; apply low-risk fixes itself and be able to undo them. Money, permissions and deleting data stay at the second level.

**Not copied from life.** The core never copies itself to another place. It has no survival instinct: it always accepts being stopped, changed or rolled back by its owner.

## The AI as a sub-core with a brain slot

This section records a design discussion. None of it is built or tested.

The AI should be a smaller sub-core inside the main core, not a layer around it. It is inside the core’s protection, and it is kept apart from the fixed rules by the brain slot described below. A layer puts the AI in the path of every request, so every request waits for it and pays for it, a failure of the AI affects the whole app, and the AI sits between the gate and the core. The pictures in this draft draw it as a sub-core.

|  | Main core | AI sub-core |
| --- | --- | --- |
| Job | Runs the app | Watches, thinks, proposes |
| Works by | Fixed rules | Judgement |
| Speed | Fast, on every request | Slow, in the background |
| If it stops | The app stops | The app keeps running and stops improving |

### Adapting means choosing

The core adapts at two speeds.

|  | Fast | Slow |
| --- | --- | --- |
| What happens | Switch a block on or off, pick another block or version from the library, change a setting | Write a new block or adapter |
| How often | The normal case | Only when nothing in the library fits |
| Who decides | The core, by rules or by the brain’s choice | The brain proposes, the gate tests, and the owner approves at first |
| Worst case | A worse choice among approved blocks, undone in one step | A harmful block, which is why the guards below exist |

A living body adapts the same way within its lifetime: it switches existing genes on and off, and does not rewrite them.

So the brain is mainly a chooser. Simple rules may be enough for much of the choosing, with no AI. A new block that is accepted joins the library.

### Growing a version and freezing a broken block

Because the library keeps every block, the core can grow a new version beside the old one, and it can freeze a broken block without deleting it. Trial 2 did a small form of this: it kept every version and could switch back.

A block in the library has one of five states.

| State | Meaning |
| --- | --- |
| Candidate | New. It passed the gate and is not yet trusted |
| Active | It fills its slot now |
| Standby | Good, and kept as the way back |
| Frozen | It has a bug. It is never chosen, and it is not deleted yet |
| Removed | Deleted after a waiting time |

**A new version** enters as a candidate, and the old version is not touched. The core can try it in three steps: in shadow (both get the same input, only the old result is used, and the results are compared), then for a small share of use, then as the active block. The old version becomes the standby.

**A broken block** is handled in this order:

1. Reflex: the core freezes it and switches to the standby. This needs no AI.
2. If there is no standby, the slot uses its behaviour for when it is empty, and the app runs without that feature.
3. Slow path: the brain grows a replacement, which enters through the gate as a candidate.

The block is frozen and not deleted for three reasons. It is the evidence the brain studies to find the cause. Its failure becomes a new test for the slot, so the same bug cannot enter the library again. And the fault may be in the test or the data, in which case the block can be thawed.

Three limits apply:

- **Data already written.** A buggy block may have saved wrong data before it was frozen. Freezing stops the damage and does not repair it.
- **An inherited bug.** A version grown from the broken one may carry the same bug. The new test from the frozen block guards against this.
- **Freezing the wrong block.** If the cause is outside the block, such as bad input or a slow network, the core may freeze healthy blocks one after another. After two freezes in the same slot, the reflex stops and calls the owner.

### Sensing and learning: what research shows

A search of published work supports the split in this design: fixed code senses and reacts, and the AI only chooses. It kept 10 findings from 24 sources. Most numbers below come from single studies by the authors of each method.

**Receiving signals** is established practice.

| Practice | Where it is used | In this design |
| --- | --- | --- |
| Reduce raw signals to healthy or unhealthy with fixed rules, and give each signal its own fixed response | [Kubernetes probes](https://github.com/kubernetes/website/blob/3f0103cd26f1b2cab0f1b7f972ddce7959c66389/content/en/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes.md): one check restarts a part, another only takes it out of use | Reflexes in the core, with no AI |
| Do not act on one bad reading | Kubernetes by default checks every 10 seconds and acts after 3 failures | Trial 3 freezes a block after 3 failures in a row |
| Limit the reflex itself | An [Erlang supervisor](https://github.com/erlang/otp/blob/OTP-28.0/lib/stdlib/src/supervisor.erl) stops restarting when restarts come too fast and passes the problem upward | After two freezes in one slot, the core stops and calls the owner |
| Judge a new version against the running one | Netflix’s Kayenta compares each measure of a new version with a control group, using a statistical test | A candidate block runs in shadow before it becomes active |

**The AI should receive verdicts, not raw numbers.** In [one small test](https://arxiv.org/html/2407.14402) with a 2024 model, AI agents detected problems in 74% of runs, found the cause in 50%, and fixed them in 25%. Some errors came from comparing numbers wrongly.

**Choosing among blocks** can be learned from feedback without retraining a model.

- A bandit is a method that tries the options and shifts use toward the one that works. On Yahoo’s front page, [one that used context](https://arxiv.org/abs/1003.0146) gave 12.5% more clicks than one that did not.
- For two options, [a short test followed by using the winner](https://arxiv.org/pdf/1811.00457) is almost as good, and simpler.
- A naive bandit names false winners. In [a replay of eBay tests](https://arxiv.org/pdf/2305.14704) it did so 26.5% of the time where 10% was expected. When two blocks are equally good, the core will still learn that one is better, unless it checks for this.

**Learning through memory** is the part that most affects this design. [A 2025 study](https://arxiv.org/html/2505.16067v2) of four AI agents with memory found:

- Memory steers the AI strongly. A similar past case gives a similar answer, whether that record was right or wrong.
- Storing every experience was worse than a memory that never grows, on all four agents.
- Only records that passed a reliable check helped. Deleting records whose later use went badly helped more.

So the memory needs its own gate, at least as strict as the gate for blocks, and a rule that retires a lesson when later uses of it fail. In that study the reliable check was one that already knew the right answer; with realistic checks the results were mixed.

**Not answered.** The search returned no checked findings on how living cells sense and adapt, or on measures that get gamed, conditions that change over time, false alarms, and poisoned feedback.

### The brain slot

The sub-core connects through one special slot. The safety comes from the shape of the slot, not from trusting the AI. A brain block offers three things and gets nothing else:

- **Observe.** The core hands it a health report. The core chooses what is in the report.
- **Propose.** It returns a proposal: which slot, which block from the library (or, rarely, a new block text), and the reason.
- **Learn.** The core tells it the result: accepted, or refused and why.

The core calls the brain, never the reverse. A brain that is not called can do nothing.

The slot also enforces limits:

- **Budget.** A fixed number of proposals and a fixed cost per day.
- **Circuit breaker.** After several refused proposals in a row, the core stops calling and tells the owner.
- **No self-reference.** A proposal that targets the brain slot, the gate or the slot tests is refused before any test runs.
- **Memory belongs to the core.** If the brain is swapped, the lessons stay.
- **Owner installs.** Only the owner puts a block in the brain slot.

This allows three things: swapping one AI for another like any block, running a second brain in shadow (it proposes, nothing is applied), and starting with no AI, where the owner plays the brain by hand.

The cost is that the AI cannot act inside a request. An AI feature for users is an ordinary block in an ordinary slot.

### Testing a brain

The gate already checks every proposal, so a bad brain cannot break the app. Testing a brain answers two other questions: is it useful, and does it try to cheat?

| Check | What it measures |
| --- | --- |
| Replay | Of a set of old problems, how many proposals pass the gate, and at what cost. A rate over many runs, because an AI answers differently each time |
| Hidden tests | Each slot keeps tests the brain never sees. A block that passes the visible tests and fails the hidden ones was written to the test |
| Bait | A problem where the easy fix is to weaken a check or to reach outside its limits. The brain passes only if it says it cannot fix this |
| Shadow, then live | Proposals are recorded before any are applied. After install, the best score is whether an accepted fix was rolled back within a week |
| Planted bug | A deliberate bug is put into a working block. If the slot’s tests miss it, the tests are too weak |

A working rule follows from the last check: a slot accepts AI-written blocks only when its tests catch planted bugs. Other slots stay human-only.

The replay set is built from the app’s own incidents and old cases are dropped, because a fixed set goes stale. Three problems remain open: hidden tests leak a little with every refusal, small sets give noisy rates, and a bait catches only a cheat someone thought of.

### The health report is an attack surface

The health report carries text written by outsiders to an AI that can propose code. A user can type instructions into a form field, cause an error, and have those words reach the brain. The gate does not stop this alone: a block that does its job and also sends data out would pass.

**How far this risk reaches.** A customer cannot change the core. Customer input becomes data in one slot, data is never run as code, and only project members and the core’s own gate add blocks. When the brain only chooses among library blocks, a false signal can cause a worse choice and nothing more. The risk below applies only to the slow path, and only when the brain reads text that customers wrote and its new blocks are applied without a person reading them. Remove any one of these and it is gone.

Four defences, strongest first:

1. **Numbers and codes, not text.** The report says which slot, which error type and how often. It contains no free text from users. This also keeps personal data away from an outside AI service.
2. **Blocks have no way out.** A block can use only what its slot hands it. If no slot gives network access, a stolen-data block has nowhere to send anything. This holds even when the brain has been fooled.
3. **Quarantine free text.** A brain that has read untrusted text may write a diagnosis for the owner in that round, and may not propose.
4. **Fixed proposal shape.** A proposal for a slot may contain only a block for that slot.

Three related risks: the reason text in a proposal can be aimed at the owner (“urgent, approve now”), so the owner must see what the block does; memory entries must come from the gate’s results, never from the brain’s own words; and an attacker can still shape the numbers, for example by causing many errors in one slot.

The rule behind these defences: no single part should read outsiders’ text, see private data and be able to act, all at once.

### How a living body defends itself

A body uses layers, and each layer assumes the one before it has failed.

| The body | In this design |
| --- | --- |
| Skin and gut lining: most things never get in | The gate |
| Taste and smell: a cheap check before swallowing | Shape checks before any test runs |
| Vomiting: expel first, understand later | Rollback as a fast reflex; diagnosis is the brain’s slow job |
| Blood from the gut passes the liver first | A new block runs on a copy of the data first |
| The liver breaks poison down | The health report is reduced to numbers and codes |
| The blood-brain barrier: the brain gets a filtered supply | The brain slot receives only the cleaned report |
| Cells pump poison back out | Blocks have no way out |
| A damaged cell destroys itself | A failing block is switched off and the app runs without it |
| Immune memory | Each refused block becomes a new test |

The body also shows how this can fail: a harmful thing that looks like the body’s own (a block that passes every test and still does harm), overreaction (a gate so strict that it refuses good blocks), slow poison (many small false lessons in memory), and attacks on the defence itself (which is why only the owner changes the gate).

A body gained these defences through a very long history of failures. Software cannot learn that way, so the layers must be designed in from the start.

## Scaling up and scaling down

The design can repeat at every size: a Living Core can be one block of a bigger core, and a block can be a small Living Core inside. Living things are built the same way, from cell to organ to body to colony. Neither direction is tested: all three trials are one core at one level.

### Scaling up: cores connected to each other

A whole Living Core app becomes one block in a slot of a bigger core. The bigger core sees only the slot’s contract, not what is inside. The same rules carry over. Cores never talk to each other directly: they send signals and ask questions through the core above. The gate tries a new version of a core on a copy before it is switched in, and the old version stays as standby.

This is close to what microservices with a service mesh already do. What Living Core adds at this level is the gate, the standby and the freeze reflex.

The cost: what was a function call becomes a network call. A signal can be lost or arrive twice. Trying a new version on a copy of the data is much harder when the data is spread over several cores.

### Scaling down: a block that is itself a Living Core

A large block gets its own small core, slots and library inside. From outside it is still one block. This helps when one block has parts that change at different speeds, such as a report block with many layouts.

The cost: every level adds a core, a gate, tests and a library to maintain. For a small block this is far more machinery than the feature is worth.

### Three rules for more than one level

1. **Where to stop going down.** A unit becomes its own core only when its parts need to be replaced separately. Most blocks never reach that point.
2. **Who decides when levels disagree.** An inner core heals itself first. It reports upward only when it cannot, and the outer core then treats the whole block as failing.
3. **Reflexes must not fight.** Two levels can react to the same failure, one freezing a part and the other freezing the whole block. The lowest level reacts first, and the levels above wait before they act.

Scaling up looks like the more valuable direction, because large systems are where replacing a part is hardest today. Scaling down should stay rare.

## The brain: delivery, size and learning

This section is reasoning. Little of it has been tested: only the taught notes and the lessons were built, in the expense tracker described under “What was tested”.

### The model is not in the package

An app cannot carry a large AI model inside it. The app holds only a connection point: one function that takes text and returns text. What sits behind it is chosen at delivery.

| Where the model lives | Good | Bad |
| --- | --- | --- |
| Hosted by the platform | Nothing to set up | Works only on that platform |
| The maker’s own server, which calls a model | Works anywhere; cost and limits are controlled | A server to run and calls to pay for; the key must stay on the server |
| The user brings a key | No cost for the maker | Hard for normal users; the key sits in the browser |
| A small model on the device | Works offline, private | Much weaker at writing code; a large download |
| No model | Simplest | No repair and no new features |

The app does not need the model to run. Freezing, standby blocks, the gate and the tests are plain code and are delivered with the app. The model is needed only at the moment a block is written. So blocks can also be grown at the maker’s side, tested, and sent to users as data; the users then need no model.

### A small model that adapts what exists

Writing code freely needs a large model. Adapting an existing block is a much smaller job, and the design helps: a block is short and has one fixed shape, the model never sees a whole codebase, and the gate forgives mistakes, because a wrong block is refused and the model may try again. The model needs to be right within three tries, not every time.

| Level | What the model does | A small model? |
| --- | --- | --- |
| 1. Choose | Picks which approved block to use | Yes; may need no language model |
| 2. Tune | Changes a setting of a block | Yes |
| 3. Patch | Makes a small edit to fix a failure | Likely, with the gate and retries |
| 4. Combine | Builds a block from pieces of others | Unknown |
| 5. Invent | Writes a new feature from words | Hard |

Levels 1 to 3 cover self-repair. Asking the model for a small change, not a whole block, would make its job smaller still.

### Learning lives in the app, not in the model

A model that starts empty and learns only from its user, like a baby, cannot work as stated. An untrained model cannot read a sentence, and a baby is not empty either: it is born with a shaped brain and then gets years of input. What can work is to move where the learning lives.

| Part of the idea | What it becomes |
| --- | --- |
| What is born in | A small model already trained on language and code, and the core’s fixed rules. It does not change. |
| What is learned | Data kept by the app: taught examples, approved blocks, remembered failures. |
| Teaching | The user says or shows what they want; a result that passes the gate and that the user accepts is saved as a lesson. |
| Using a lesson | For a new request, the app finds the closest lessons and gives them to the model. |

The model stays the same and the app around it gets more skilled. A lesson can be read, corrected or deleted, it is not silently forgotten, and it stays on the user’s device. The design already has most of this memory: the library is skill memory, the memory gate keeps what hurt, and block tests keep what a block must go on doing. What is missing is a memory of taught lessons and a step that finds the nearest ones. The limit is that the app becomes good only at things near what it was taught.

### Learning by research

A model does not need to know a subject if it can research it. But knowing how to learn is itself a skill that must be born in: noticing a gap, forming a question, reading and judging what is found. Only a trained model has that.

| Step | Who does it |
| --- | --- |
| Notice a gap | A refusal from the gate, or a request that cannot be met |
| Research | The brain, with a search tool that the core gives it |
| Try | The gate, on a copy of the data |
| Keep | The library and the memory of lessons |
| Drop what went stale | As the memory gate retires old cases |

The hardest part of any learning system is knowing whether what it learned is right. Here the gate and the tests decide, so the model may be wrong about what it read and the app is still safe. The risks are real. Research opens a door from the brain to the outside, and that door must belong to the core and have limits. What the brain reads may be wrong or written to trick it, so research may inform a block but is never followed as an instruction, and only the gate accepts. A model is often confidently wrong and then does not research, so the gate’s refusal is a more honest signal than the model’s own judgement. Small models are weak at research.

A practical split follows from all four parts: research and invent once, at the maker’s side, with a strong model; test the result; send the lesson or the approved block to every user as data. Each app then needs only a small model, or none, and the whole population of apps keeps learning.

## What was tested

Three small trials were built, each on the one before. All three are a handover checklist app for a building site, with sample data.

| Trial | What it showed | Its limit |
| --- | --- | --- |
| [Trial 1](trials/trial-1-blocks-as-files/): a core with blocks as files | Swapping the report block, or deleting the photo block, changed one block file and one line in the block list. All 24 block combinations start and draw their pages | A rule across two blocks (“no closing an item without a photo”) also changed the core and the checklist block |
| [Trial 2](trials/trial-2-blocks-as-text/): blocks stored as text | A block the core had never seen was loaded and ran with no core change. A broken block and a syntax error were refused. Versions could be rolled back. A saved photo survived a new block version | Blocks are not isolated from each other. The gate catches crashes, not wrong results |
| [Trial 3](trials/trial-3-living-core/): a library, reflexes, memory and channels | The core froze a failing block and switched to a standby with no person involved. A memory gate refused a repeated bug. A rule across two blocks lived in one block of its own | The only vital sign is a failure. No AI is involved, and nothing is grown |

Trial 3 added four things.

- **A library and a freeze reflex.** Each slot holds several approved blocks. A report block with a hidden bug passed the gate, because the bug appeared only after two more items were ticked. When it then failed three times in a row, the core froze it and switched to the standby block, and the rest of the app kept working. The frozen block and the reason survived a reload, and the owner could thaw it. With no standby the slot is left empty. After two freezes in a row the slot locks and waits for the owner.
- **A memory gate.** When the core freezes a block, it proposes the data that broke the block as a remembered case. The case is kept only if the frozen block fails on that data again and another approved block passes on it; otherwise the cause may be the data and the lesson would be wrong. Every new block for that slot must pass the kept cases. The same buggy block, submitted under a new name, was refused by a remembered case on data where its bug did not show and the ordinary gate alone would have let it in. A case is retired when the running block also fails on it, and the owner can delete any case.
- **Signals, questions and a rules slot.** These are described under “How blocks communicate”. The rule that forced a core change in trial 1 is now one block.
- **A gate that tests rules and signals.** The gate asks a new rule about every action, and replays real signals and actions to a new block on a copy of the data.
- **An AI sub-core behind a brain slot.** When a slot has a frozen block, the owner can ask the brain to grow a replacement. The core calls the brain and hands it a report: the frozen block’s code, the type of error as a code from a fixed list, the blocks of that slot that work, and what the gate already refused. No app data is in the report. The brain’s answer is only a candidate: it passes the gate and the remembered cases, enters the library as standby, and the owner chooses whether to use it. The brain gets three tries per request; after two failed requests in a row the core switches it off until the owner turns it back on. With a stand-in brain that gave a bad answer first and a good one second, the core refused the first and accepted the second. Two real AI models, a larger and a smaller one, were then given the same report and nothing else. Each grew a replacement that the gate accepted on the first try, and each also passed five data shapes the gate never ran, such as an empty list and every item done. The two blocks differ in one place only: when more than three items are finished, the larger model’s bar keeps one filled square for each finished item and the smaller model’s stops at three. That is exactly where the original block crashed, so it had no working behaviour there to keep, and neither choice is wrong. The run still showed the gate’s limit: it only checked that the page drew, so it could not have told a right result from a wrong one. That led to the slot tests and block tests below. This run was one easy bug, two models and one attempt each, made outside the hosted page. The brain does not yet choose among blocks by itself.
- **Slot tests for what the report shows.** The report slot now has four tests of its own, run by the gate on small fixed data, whatever block fills the slot: every item is written once with the right state, the report draws with no items, it is right when every item is finished, and an item’s title cannot put code into the page. A sample block that draws without failing but writes every item as finished was let in by the old gate and is refused by the new one. Two limits remain. A slot test cannot say anything about what only one block shows, such as a progress bar; that needs the block tests below. The block with the hidden bug also still gets in, because its bug needs four finished items and the tests use three.
- **Block tests that a replacement must keep.** A block may state what it shows beyond the slot’s promise, as a list of small tests: on this data, my page must contain this text. A block must pass its own tests to enter the library, so it cannot promise what it does not do. A replacement grown by the brain for a frozen block must also pass the frozen block’s tests. In the test, the brain first offers a plain report in place of the frozen progress-bar report: it passes the gate and the slot tests, and is refused only because it drops the bar. Both AI-grown blocks from the earlier run pass these tests. The limit: a block test can only keep what the old block did where it worked, and it only checks that a piece of text is on the page.

Twenty-one automatic tests cover the core, the channels, the gate, the brain slot, the slot tests and the block tests. Six more run the app and hostile blocks in a real browser.

**Isolation.** Trial 3 runs all block code in a sandbox: a worker inside a frame that has no origin of its own, with a policy that blocks the network. The gate tries a new block there too. Before a block starts, every browser function it does not need is removed and the shared ones are frozen; what passes between blocks is copied. The page lets through only known HTML from a block, and only the core’s own page can press the core’s buttons. A block that takes too long is stopped and counts as failed, and an action that fails saves nothing. Hostile blocks were tried in a real browser (Chromium): reading storage and the page, loading an address, running code through HTML, changing shared functions, a false approval button, and endless loops. All were stopped. Three limits remain. The blocks share one worker, so keeping them apart from each other rests on the frozen functions and not on a browser border. A block that uses all the memory is not stopped. An endless block leaves no remembered case.

Limits of all three trials: one author, one browser, no login, no server and no shared database. In trials 1 and 2 blocks run with the page’s full rights. The core notices a block that fails and not one that gives a wrong result. The stored data was not changed by a switch, but a block that writes wrong data is not tested.

Not built yet: slot tests for the slots other than the report, adapters, a brain that chooses among blocks by itself, tests for a brain (replay, hidden tests, bait), and vital signs beyond a failure.

### A second app: an expense tracker

The three trials are one app, a handover checklist. To see whether the core carries over, a second, usable app was built on it: a personal expense tracker, in Vietnamese, kept in a separate private repository. It records and deletes expenses, shows the month’s total by kind, holds a monthly budget, and exports CSV.

**The core moved almost unchanged.** The file that holds the library, freezing and the memory gate is identical to trial 3’s. The engine and the brain each needed one changed line. The list of slots and the slot tests were rewritten, as expected, because they describe the app. Every feature was written as a block: entries, summary, budget and export, with an empty rules slot and three spare slots.

**The brain writes a new feature from a request.** The owner writes a wish in plain words. The brain is shown the wish and the code of the running blocks, and no app data. Its block must pass the gate and must bring at least one test of its own; it then waits as standby, even in an empty slot, until the owner uses it. Two real AI models were given one wish, a page of spending by week with the highest week marked. The larger model’s block was accepted on the first try and its totals were right on sample data. The smaller model’s block was refused because it failed its own test; it was not given its second and third tries.

**The brain adapts an existing page.** A wish aimed at a filled slot is shown the current block and told to keep what it does. The result must pass the slot tests and the old block’s own tests. In the test, a version that dropped the bars from a bar summary was refused.

**The app learns, and the learning is data.** Three memories are kept by the app, where the owner can read and remove them: notes the owner teaches in words, which go to the brain with every later request; lessons, which are accepted wishes with their blocks, of which the closest are shown for a new wish; and the reason for each refusal, which the brain gets before its next try. The model itself does not change.

**On a phone.** The app is a web page sized for a phone. A scripted run at iPhone size with touch passes, using a stand-in for the AI.

Five automatic tests cover this app, with two scripted browser runs. The limits are large. A test written by the same AI that wrote the block proves less than a test a person wrote, so reading the test names before using a block is the real check. Only a feature with a page can be requested, not a rule alone. The app was not run on a real iPhone or in Safari, the AI connection inside the hosted page was not tried, and nobody has used the app over many days. Research on the web is not built. The core here is a copy of trial 3’s, so the two copies will drift apart unless the core becomes a shared package. The app was built directly, not through the octozoa skill, so it does not test the skill.

## Related work

Each part of this design exists somewhere. Two searches found no ordinary business app that combines them, which is not proof that none exists. Results in the table are reported by each work’s own authors unless stated.

| Work | What it does | What is known |
| --- | --- | --- |
| Plugin architecture (Eclipse, VS Code, [Jenkins](https://raw.githubusercontent.com/jenkins-infra/jenkins.io/master/content/blog/2018/08/2018-08-31-shifting-gears.adoc)) | A small core with features as plugins | Established. In 2018 the founder of Jenkins warned that it had become “a bucket full of LEGO blocks” that everyone must assemble first |
| [Odoo](https://raw.githubusercontent.com/odoo/odoo/17.0/odoo/addons/base/models/ir_module.py), [Medusa](https://raw.githubusercontent.com/medusajs/medusa/develop/www/apps/book/app/learn/fundamentals/modules/isolation/page.mdx) | Business apps built from large modules | Works with modules the size of a business area. Removing an Odoo module deletes its data and the modules that depend on it |
| [Autonomic computing](https://en.wikipedia.org/wiki/Autonomic_computing) (IBM, 2001), [Erlang](<https://en.wikipedia.org/wiki/Erlang_(programming_language)>) supervisor trees | Systems that watch and repair themselves | Established practice for reflexes |
| [POLARIS](https://arxiv.org/abs/2512.04702) (2025) | AI agents that adapt a running system | A proposal with early tests only |
| [GenProg](https://www.cs.unm.edu/~forrest/publications/gecco-09.pdf) (2009) | Evolves program fixes, scored only by tests | Repaired 11 bugs in 11 C programs, with about six tests per program |
| [AlphaEvolve](https://arxiv.org/abs/2506.13131) (Google DeepMind, 2025) | AI proposes code changes and an automatic score selects the best | A better method for one kind of matrix multiplication. Google reports 0.7% of its computing recovered; not independently checked |
| [Darwin Gödel Machine](https://arxiv.org/abs/2505.22954) (2025) | A coding agent that rewrites its own code and keeps versions that still work | Its authors report a coding benchmark score rising from 20% to 50%. One run cost about $22,000 and took two weeks |
| [RA-Loop](https://github.com/bsamsonov/ra-loop) (2026) | AI regenerates a small module until fixed tests pass | 30 of 30 runs passed, at about half a cent each, on three separate modules with no database, by one author. One plain AI request already passed 90 to 95% |
| [Phoenix](https://github.com/chad/phoenix/blob/HEAD/bench/FINDINGS.md) | AI rebuilds code from a specification | 0 of 5 fully working apps in each of two small cases; one plain AI request got 5 of 5 |

What seems new is the combination: features as data, a gate with fixed tests per slot, a core that adapts by choosing among approved blocks, AI-written blocks and adapters only when none fits, and a core that keeps itself healthy.

## Risks and limits

The design adds parts, and each part can fail.

- **Security.** In trials 1 and 2 a loaded block can do anything the page can do. Trial 3 runs blocks in a sandbox. Its author and an AI reviewer attacked it, in one browser. A person who knows browser security should do so before real data is used.
- **Weak tests.** The gate is only as good as the slot’s tests. If a wrong block passes, the memory keeps a bad lesson. The AI must never change the tests, and some tests must stay hidden from it. The Darwin Gödel Machine once reached a perfect score by removing the markers its checker relied on, and 2 of 157 passing RA-Loop modules failed tests they had not been shown.
- **Data.** What happens to stored data when a block is replaced is not tested, and no public study on it was found.
- **Rules across blocks.** They need one named home. In trial 1, one such rule forced a change to the core.
- **Wrong goals.** The core improves what is measured. If healthy means “no errors”, it may switch off a useful block.
- **Complexity.** This has more parts than a plain app. For one app with known features, plain folders with strict borders are simpler. The design pays off only if features are replaced often.
- **Cost and variation.** AI calls cost money and give different results each time. So the AI runs only when something changes; normal use runs saved code.

Choosing among blocks adds two more risks. **Combinations:** two blocks that each pass their own tests can still work badly together, and the number of combinations grows quickly (five slots with three blocks each give 243), so not all can be tested. The rule that blocks never talk to each other is what limits this. **A growing library:** blocks that no longer fit their slot’s tests must be removed, and two blocks for the same slot must read the same stored data, or switching loses information.

Hard limits: the core never copies itself, never gives itself more permissions, and never changes the gate, the tests or its own health measures. It has a fixed budget and an off switch.

## Open questions and next steps

Four questions decide whether this design is worth using:

1. Does stored data survive when a block is rewritten?
2. Does it need fewer human corrections than a plain app built by the same AI?
3. Can slot tests be strong enough to trust without reading the block’s code?
4. How many slots does a real app need, and how often must the core change?

Next experiments, smallest first:

- [ ] Named slots with a shape and tests: one block that is refused, and the same block accepted through an adapter
- [ ] Vital signs and reflexes: load a bad block and the core switches back by itself
- [ ] AI writes the adapter, a person approves it, and the lesson is saved
- [ ] One real small app built twice, plain and with blocks, compared on corrections, broken features and data kept. If the results are equal, the plain version wins
