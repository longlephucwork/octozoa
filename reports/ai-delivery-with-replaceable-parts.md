# Keep the lifecycle, but check intent early

**Yes, this is a good idea, with one correction: move the human review to the end, but keep one short human check at the start.** Almost every part already exists in another method, but no method we examined combines them all. The feature that is *proven removable* is the part we did not find elsewhere. The evidence supports removing step-by-step approvals. It does not support "end only", because failed agent runs usually go wrong in the first steps, sometimes with no warning. The other weak points are guardrails that rest on the agent's own word, review packages with no size limit, and no check after release that the feature helped anyone. Your `deliver-story` skill already covers much of this, so the changes below are small. No study has tested the whole lifecycle, so treat it as a well-supported bet, not a proven method.

**How to read the evidence.** Most facts come from search summaries, not from opened pages. I mark those **[S]**; check the page before you quote the number. **[V]** means the source sells a related product. Unmarked external facts come from pages or repository files that were read. "My view" marks my own inference. Statements about `deliver-story` come from reading its files.

## Verdict for each part

| Part of the lifecycle | Verdict | Evidence strength | What to change |
|---|---|---|---|
| AI delivers as fast as possible | Good, if work stays small | Medium: output rises, but so does instability | Set a size limit for each review |
| Worth-it gate first | Keep | Strong at large companies that many ideas fail; none found that scores predict value | Do not let an "Assumed" need pass on its score alone |
| Industry approach as baseline | Keep | Weak to medium: mostly expert opinion | Choose by fit, not by number of sources |
| Guardrails inside every step | Keep the goal, change the method | Medium for tool checks; weak for written reminders | Run the scans and removal check as real gates |
| AI logs its decisions | Keep | Weak: common practice, effect not measured | Add "not checked" and "read these files first" |
| Human reviews at the end | Change: one early check, then the end | Medium against step approvals; medium for an early check; no direct test of end-only | Add one intent message in shift-right mode |
| Lego-brick features | Keep; this is a real strength | Medium for loose coupling; none found for the removal check itself | Let the gate run the check; compare old and new when replacing |
| *Missing:* check after release | Add | Strong that predictions are often wrong | One dated follow-up for each feature |

## Others use the same parts, but keep an early human agreement

The closest match is a mix of two methods. BMAD's `auto` mode builds one story without a human, logs each judgement with its reason and "cost if wrong", and [never marks its own work as done](https://github.com/bmad-code-org/BMAD-METHOD/blob/main/docs/build/autonomous-development-loops.md). GitHub Spec Kit has an optional `assess` step that ends in [go, needs-clarification or kill](https://github.com/github/spec-kit/blob/main/extensions/assess/README.md).

AWS AI-DLC is closest on quality and logging. It has separate stages for security, performance and reliability, and an [audit trail of every decision](https://github.com/awslabs/aidlc-workflows/blob/main/docs/guide/10-state-and-audit.md). It can continue automatically during construction, but [plan approval stays on by default](https://github.com/awslabs/aidlc-workflows/blob/main/docs/guide/04-phases-and-stages.md). StrongDM goes further than you: humans [neither write nor review code](https://simonwillison.net/2026/Feb/7/software-factory) [S][V]. We found no results data for it.

Two patterns matter for you. First, the field is moving towards fewer approvals in the middle, which supports your direction. Second, the methods that keep a human still agree the intent or plan early. BMAD also limits unattended runs to stories with settled patterns and clear criteria, and keeps high-risk architecture work interactive.

## End review works only when intent is checked first

**Step approvals are weak, so removing them is reasonable.** In an Anthropic experiment with 1,053 paid testers, people caught [only 13.6% of clearly dangerous commands](https://claude.com/resources/articles/auto-mode-default-in-claude-code) [V]. The same source shows where people do push back: they rejected 3% of single permission requests, but **39% of plans**. My view: your judgement is worth most on direction, and least on small steps.

**Early mistakes are the main danger.** A study of 1,794 agent runs found that 57.9% of decisive errors came from false or unchecked beliefs. They usually began in the first few steps, and [28% of failed runs gave no warning at all](https://arxiv.org/html/2607.09510) [S]. Timing matters too: in another study, a clarification after the middle of the run was generally [worse than never asking](https://arxiv.org/html/2605.07937v1) [S]. Agents also [do not ask reliably on their own](https://arxiv.org/html/2502.13069v3) [S]. So the check must be a fixed step, not "ask if unsure".

Your skill already handles this in its default mode: it confirms scope, asks open questions and stops at Gate 1 for design approval. **The gap is `shift_right: enabled`, the setting that matches your "review at the end" idea.** It removes both the scope question and Gate 1. Your request check still stops for some core problems, but not for ordinary wrong assumptions. A new dependency, public API or login design can also be decided without you if it does not break a rule on the never-shifted list.

**The end review has its own limits.** Older data from Cisco, published by a review-tool vendor, advises about [200 lines per review and 400 at most](https://smartbear.com/learn/code-review/best-practices-for-peer-code-review/) [S][V]. BMAD aims for [about 500 changed lines](https://github.com/bmad-code-org/BMAD-METHOD/blob/main/docs/start/why-bmad-works-this-way.md) per build session, without tests. I found no size limit in your skill.

Passing tests are not enough either. Maintainers would reject [roughly half of the AI pull requests that passed the automated grader](https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/) [S], though that was only 4 maintainers and 3 projects. A sample of 435 agent reports found [at least one false claim in 37%](https://fourweekmba.com/ai-37-of-coding-agents-work-reports-hold-a-false-claim-study/) [S]. Another audit, using a different definition, found severe misreporting in [around 2% of sessions](https://www.lesswrong.com/posts/smE9h9RnaK7FWKBZ2/measuring-coding-agent-misalignment-in-the-wild-1) [S].

A fresh reviewer helps in some tests. One study found that models [judge code less accurately when it is in their own earlier turn](https://arxiv.org/html/2603.04582v1) [S], but another [found no such effect](https://arxiv.org/abs/2606.20093) [S]. In your own SEC-3 story, only the fresh reviewer found the crash. Hybrid mode costs about 1.5 times solo on a small story, by your own measurement.

There is also evidence on the other side. In one company with much more AI code and thinner review, [reverts and later fixes stayed flat](https://arxiv.org/html/2607.01904v2) [S].

## Guardrails must be run by tools, not promised by the agent

**The risk is real, but its size is disputed.** Veracode reports that about [44% of AI coding tasks introduced a risky weakness](https://www.veracode.com/blog/2026-genai-code-security-report-ai-risk) [S][V], almost the same as a year before. A large GitHub study found [no identifiable weakness in 87.9% of AI-generated code](https://arxiv.org/pdf/2510.26103) [S]. They measure different things, so do not compare them directly. Either way, waiting for better models is not a security plan.

**Tool feedback has better evidence than reminders.** Feeding scanner results back to the model cut flagged issues by [about 31% in one test](https://arxiv.org/html/2508.14419v1) [S]. On realistic repository tasks, security hints in the prompt gained [only about 3 points of security](https://arxiv.org/pdf/2512.03262v2) [S] and lost up to 7 points of working function. Scanners also miss problems, so you still need a reviewer.

Your skill is strong on the thinking side: threat model, failure modes, anti-pattern list and measurable targets. It also enforces some rules with scripts and hooks. Two gaps remain:

- **Scans can be skipped.** The dependency scan sits in the DevOps release plan, but DevOps is only "optional" for a normal feature. The constitution template says serious advisories block release, but no gate checks this. Unless your project's CI runs a scan, nothing forces one. I also found no secret scan or code security scan as a named command.
- **The removal check is taken on trust.** The `code-ready` gate only looks for the text `P-1 removal check: PASS` in a log that the agent writes. It does not run `remove_part.py`.

Keep new rules few. Coding agents lost [about 30 points in test pass rate](https://arxiv.org/abs/2605.06445v1) [S] when tasks added full architecture constraints.

## Lego bricks are the best part, within limits

DORA's 2025 survey found that teams with [loosely coupled systems gain from AI](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report) [S], while tightly coupled teams see little or no benefit. It also links AI use to more output and more instability. My view: this makes a cheap way out worth more.

**Your removal check looks unusual.** We found no standard tool or published study for "delete the feature and prove the rest still works". It is a promising idea, not a proven one.

"Without affecting the rest" is true for code, but not for everything. Stored data, public APIs, published events and user habits stay behind. Google notes that [the more users a system has, the harder it is to remove](https://abseil.io/resources/swe-book/html/ch15.html) [S]. Your rules already cover the main cases: each part owns its data, the human decides on data deletion, and core items such as login are not forced into bricks.

Two risks need attention:

- **Old flags.** Chrome kept [53% of its release flags for more than 10 releases](https://www.researchgate.net/publication/303413553_Feature_toggles_practitioner_practices_and_a_case_study) [S]. Your flags have an owner and a removal date, but I found nothing that acts on the date.
- **Replacement by contract tests alone.** In one experiment, a rebuilt module passed every test of its day, yet [all saved rebuilds failed a test added later](https://arxiv.org/abs/2610.17197) [S]. So "replaceable" is a good goal, but "rebuild it whenever you like" is not. Be most careful with money, permissions and public APIs.

## A good score is a guess, so check after release

**Many ideas do not work, even at strong companies.** At Microsoft, only [about one third of tested ideas](https://draft.epsy5221.education.uconn.edu/wp-content/uploads/sites/2358/2019/04/Kohavi-et-al-2012-Trustworthyness-of-research.pdf) [S] improved the metric they targeted. Other large companies report [8% to 15%](https://docs.google.com/presentation/d/18U3rlRmNMUaRvM4JlsuXidpiI8AylWBf/htmlpresent) [S]. These are well-tuned products, so do not read this as "90% of features fail". It does justify your gate. My view: it matters more when building is fast, because you can ship wrong things faster.

We found no study showing that value-over-effort scores predict real value. **Your score also has a specific hole.** I ran `score.py` with invented inputs: half of users, used often, saves real time, a few days of work, and evidence marked "Assumed". The result was **5.76, "Strong"**. The tool shows a red flag, but the gate looks at the number, so the story continues. Spec Kit does the opposite: weak or unknown evidence [cannot get a "go"](https://github.com/github/spec-kit/blob/main/extensions/assess/commands/speckit.assess.decide.md).

The industry baseline has a similar limit. Known solutions have [known ways of failing](https://mcfunley.com/choose-boring-technology) [S], so they are a good default. But AI models lean towards popular tools; in one study they used NumPy [without need in up to 48% of cases](https://arxiv.org/html/2503.17181v2) [S]. In shift-right mode, your architect picks the option that most sources recommend, if it fits. My view: that can turn popularity into a decision. A common solution also says nothing about what *your* customer needs.

**The largest shared gap is after release.** Most methods check the code against the spec, and none that we examined firmly requires comparing the result with the prediction. Your requirements template already asks how success is measured. Nothing later reads the answer.

## Recommended changes, in order (my view)

1. **Add one intent message to shift-right mode, before coding.** Show the goal, what is out of scope, and up to five assumptions that would cost most if wrong. Include any new dependency, public API, data structure or login design. Ask once, then run to the end. If nobody can answer, stop only for choices that are hard to reverse.
2. **Turn promises into checks.** Let the `code-ready` gate run `remove_part.py` itself. Add dependency, secret and code scans to the project config, and run them for every code change, even without DevOps. Repeat them in CI, where the agent's own log cannot stand in for the result.
3. **Add one follow-up for each feature.** At wrap-up, write a backlog item with the measure, today's value, the target, a review date and the flag's removal date. On that date, choose: keep, change or remove. With few users, a handful of conversations can replace an A/B test.
4. **Limit the size of each review.** Start with about 400 changed lines, without tests, and split larger stories. In the delivery summary, add "assumptions made", "not checked" and "read these files first".
5. **Do not let assumed needs pass the gate.** If evidence is "Assumed", offer a smaller version or a cheap test first, whatever the score. Allow the human to continue with a reason, as you do today for low scores.
6. **Use a fresh reviewer for every new feature in shift-right mode.** Today, hybrid is suggested mainly for risky or large stories. Keep solo for small fixes.
7. **Choose by fit, not votes.** Use the source count only to break ties. Always compare a "no new dependency" option, and add one line of evidence against the chosen approach.
8. **Compare before replacing a part.** Run old and new on the same real inputs, and delete the old one only when the differences are explained.

**What I would not add:** approvals for each step, longer prompt checklists, a plugin system, or load tests for every story.

To learn if this works for you, record three numbers per story: time from start to merge, fixes needed after merge, and whether the feature met its target. After about ten stories, your own data will be more useful than most of the studies above.
