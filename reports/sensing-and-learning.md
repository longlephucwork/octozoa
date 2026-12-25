# Sensing and learning

Checked research, December 2026. Each claim below was verified by three independent checks against its sources; a claim was dropped when two of three refuted it.

## Question

How should a self-adapting software system receive signals from its environment and learn from them? Context: our design is an application with a small fixed core, feature blocks kept in a library (several approved versions per slot), a gate that tests blocks, fast fixed reflexes (freeze a failing block, switch to a standby), and an AI sub-core that mostly chooses among existing blocks and only rarely writes a new one. The AI model's weights do not change; the system learns by keeping a memory of what worked. Research questions: (1) SENSING: which signals do real self-adaptive and self-healing systems collect (errors, latency, health checks, usage, user feedback), how do they turn raw signals into a decision, and what is established practice (MAPE-K monitor/analyse phases, Erlang supervisors, Kubernetes liveness/readiness probes and reconcile loops, canary analysis such as Netflix Kayenta, SRE golden signals, circuit breakers)? (2) CHOOSING: how do systems learn which variant to run from feedback without retraining a model (multi-armed bandits, contextual bandits, A/B testing, progressive delivery, automatic rollback), with measured results? (3) LEARNING WITHOUT WEIGHT CHANGES: how do LLM agents learn from experience through memory (Reflexion, Generative Agents memory, Voyager skill library, ExpeL, MemGPT, retrieval of past cases, case-based reasoning), what was measured, and how do they handle stale or wrong memories and forgetting? (4) BIOLOGY: how do living cells and organisms sense and adapt within a lifetime (homeostasis and negative feedback, bacterial chemotaxis, gene regulation switching genes on and off, adaptive immune memory and clonal selection), and which of these map to software? (5) FAILURES: what goes wrong when a system learns from its environment (Goodhart's law and metric gaming, concept drift, feedback loops, noisy or delayed signals, alert fatigue and false positives, poisoned or manipulated feedback, prompt injection through logs)? Separate established practice from proposals, and vendor claims from independent evidence; give numbers where sources report them. IMPORTANT network limit: this machine can open pages ONLY on these hosts: arxiv.org, en.wikipedia.org, deepmind.google, chadfowler.com, tangled.org, queue.acm.org, www.cs.unm.edu, www.theregister.com, www.odoo.com, www.infoq.com, github.com and raw.githubusercontent.com. Every other host is blocked. Strongly prefer source URLs on these hosts (arXiv abstract or HTML pages for papers, Wikipedia for established concepts and biology, GitHub READMEs and raw docs files for projects such as kubernetes/website, spinnaker/kayenta, erlang/otp), and do not choose sources on other hosts when an allowed one covers the same fact.

## Summary

The surviving evidence supports the design's split between fast fixed reflexes and a slower choosing layer, but it covers only three of the five research questions: no claims on biology survived, and none on Goodhart's law, concept drift, alert fatigue, poisoned feedback or prompt injection through logs. Established practice (Kubernetes probes, Erlang/OTP supervisors) reduces raw signals to a binary verdict with simple fixed rules, debounces before acting, and caps restart loops by escalating upward; canary analysis (Kayenta) adds a statistical comparison of a new version against a control. For choosing among existing variants, bandits learn from feedback without retraining and beat uniform A/B allocation on power and regret, but a naive bandit declared a false winner 26.5% of the time against a nominal 10% in an eBay replay. For learning by memory with fixed weights, one 2025 study found that storing every experience was worse than a fixed memory on all four agents tested, and that only records passed by a reliable evaluator helped. An LLM placed in the sensing loop is the weak point: in a small benchmark its pass rate fell from 0.74 for detection to 0.25 for mitigation.

## Findings

1. **(high confidence)** SENSING, established practice: Kubernetes turns raw signals into a binary healthy/unhealthy verdict with fixed rules, and maps each probe type to a different fixed response. Success is exec exit code 0, HTTP status 200-399, or a TCP connection that opens; anything else, including a timeout, is failure. A failed liveness probe restarts the container; a failed readiness probe only removes the Pod from Service load balancers; a startup probe holds back the other two until it succeeds. This maps directly to the design's reflexes: 'freeze and restart' and 'take out of rotation' are separate responses to separate signals.

   - <https://github.com/kubernetes/website/blob/3f0103cd26f1b2cab0f1b7f972ddce7959c66389/content/en/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes.md>

2. **(high confidence)** SENSING, established practice: a single bad reading does not trigger action. Kubernetes defaults are a probe every 10 seconds, a 1-second timeout, action after 3 failures, and recovery after 1 success. The verdict is debounced before the reflex fires.

   - <https://github.com/kubernetes/website/blob/3f0103cd26f1b2cab0f1b7f972ddce7959c66389/content/en/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes.md>

3. **(high confidence)** SENSING, established practice: an Erlang/OTP supervisor senses one event, a child process terminating, and reacts with statically configured rules. The default strategy one_for_one restarts only the terminated child. The rule uses the child's restart type and the exit reason: permanent (the default) is always restarted, temporary never, transient only on abnormal exit (any reason other than normal, shutdown or {shutdown,Term}). A rate limit stops restart loops: more than MaxR restarts within MaxT seconds (defaults 1 and 5) makes the supervisor terminate all its children and itself, which passes the failure up to its parent. For the design, this is the pattern for 'freeze a failing block' plus an escalation rule when the reflex itself keeps failing.

   - <https://github.com/erlang/otp/blob/OTP-28.0/lib/stdlib/src/supervisor.erl>

4. **(high confidence)** SENSING, established practice for the gate: Netflix/Spinnaker Kayenta's NetflixACAJudge-v1.0 judges a new version by comparing each metric from an experiment group against a control group, optionally transforming the data (NaN handling, outlier removal), and applying the Mann-Whitney U test. A metric is labelled High only when the lower end of the confidence interval exceeds a bound set at tolerance times the absolute Hodges-Lehmann estimate and the effect size meets its threshold; Low is the mirror case; otherwise Pass. Per-metric labels are then aggregated into a score. The judge instantiates the classifier with tolerance 0.25 and confidence level 0.98.

   - <https://github.com/spinnaker/kayenta/blob/master/docs/faq.md>
   - <https://github.com/spinnaker/kayenta/blob/master/kayenta-judge/src/main/scala/com/netflix/kayenta/judge/classifiers/metric/MannWhitneyClassifier.scala>

5. **(medium confidence)** SENSING, proposal and its limits: MAPE-K (Monitor, Analyze, Plan, Execute, Knowledge) is the reference model for self-adaptive systems, and frameworks extending it are often rule-based. Replacing the rules with an LLM is still unproven. In a small benchmark on the Sock Shop demo with GPT-4 Turbo agents and injected faults, pass rates fell from 0.74 for issue detection (20/27) to 0.5 for root cause analysis (6/12) and 0.25 for mitigation (3/12). Recorded failures include hallucination during numerical comparison (4 wrong detections), task omission, being misled by earlier action output, and a manager agent misassigning tasks because of incorrect low-level reports (5 cases). This supports keeping detection and first response in fixed code and giving the AI sub-core pre-digested verdicts, not raw numbers.

   - <https://arxiv.org/html/2407.14402>

6. **(medium confidence)** CHOOSING: a contextual bandit picks among existing items per request using context and updates its selection strategy online from feedback, with no offline retraining step. On a Yahoo! Front Page dataset of over 33 million events it gave a 12.5% click lift over a context-free bandit. This matches the AI sub-core's main job of choosing among approved blocks per slot.

   - <https://arxiv.org/abs/1003.0146>

7. **(medium confidence)** CHOOSING: for a two-variant choice, a short test followed by rolling out the winner is nearly as good as a bandit and far better than a classical hypothesis test sized for significance. In the paper's website example (100,000 visitors), the profit-maximizing test uses 2,284 users per arm against 18,468 for a standard hypothesis test (13,487 with finite population correction). Expected regret is 0.03% for Thompson sampling, 0.22% for test-then-roll, 0.91% for the hypothesis test and 2.43% for no test. The small test picks the worse variant 10.0% of the time against 3.6%, yet loses less overall, mainly because the long test keeps fewer users for the better variant, and because wrong picks mostly happen when variants differ little.

   - <https://arxiv.org/pdf/1811.00457>

8. **(medium confidence)** CHOOSING, failure mode: a naive bandit declares false winners. In a replay of 10 real eBay experiments (7 arms, nominal false positive rate 10%), naive batch Thompson sampling had a 26.5% false positive rate, against 12.8% for uniform A/B allocation, 10.4% for WB-TS and 12.6% for WB-TTTS. Adaptive allocation did beat uniform on the other measures: WB-TTTS reached 97.8% power and 53.5% regret against 66.1% power and 85.7% regret for uniform. Naive Thompson sampling had the lowest regret (28.2%) and the worst trustworthiness. The authors propose tracking false positive rate and precision alongside power and regret. For the design: when several approved blocks are equally good, a naive learner will still record one as 'what worked'.

   - <https://arxiv.org/pdf/2305.14704>

9. **(medium confidence)** LEARNING WITHOUT WEIGHT CHANGES, mechanism: ExpeL shows the pattern the design uses. It stores trajectories in an experience pool, extracts natural-language insights by comparing failures with successes, and at task time retrieves similar successful trajectories as in-context examples, with no parameter updates. Agents with such memory show an 'experience-following' property: when a new input is highly similar to a retrieved record's input, the output tends to be highly similar to that record's output. Memory therefore acts as a strong steer on behaviour, for good records and bad ones alike.

   - <https://arxiv.org/html/2308.10144v3>
   - <https://arxiv.org/html/2505.16067v2>

10. **(medium confidence)** LEARNING WITHOUT WEIGHT CHANGES, failure modes and fixes: self-written memory propagates errors. A wrong past execution that is retrieved gets replicated or amplified, and if the new result is stored it spreads to later tasks; some records that look correct still mislead when used as examples. Storing everything was worse than a fixed, never-growing memory on all four agents (for example EHRAgent 13.05 add-all, 16.75 fixed, 38.50 strict; CIC-IoT 59.90, 71.50, 85.40). Deleting records whose later retrievals went badly can raise performance further (EHRAgent 38.67 to 42.06; combined deletion 42.34 with 248 records instead of 1,012), but only with a reliable evaluator. For the design: the memory of 'what worked' needs an admission test at least as strict as the block gate, and a rule that retires records whose later uses fail.

   - <https://arxiv.org/html/2505.16067v2>

## Caveats

Coverage gaps. No claim survived on research question 4 (biology: homeostasis, chemotaxis, gene regulation, immune memory), so the report says nothing on it. Question 5 is covered only through three failure modes that surfaced in other sections (false winners from naive bandits, error propagation in memory, LLM misreading of signals); nothing survived on Goodhart's law, concept drift, alert fatigue, poisoned feedback or prompt injection through logs. Also absent: SRE golden signals, circuit breakers, the Kubernetes reconcile loop, automatic rollback and progressive delivery results, usage and user-feedback signals, and Reflexion, Voyager, Generative Agents, MemGPT and case-based reasoning.

Source strength. The Kubernetes, Erlang/OTP and Kayenta findings rest on primary documentation and source code and describe how the mechanisms work, not how well they perform. All measured results come from single papers with no independent replication checked: the LLM-agent benchmark (Microsoft authors, own framework, 12 to 27 runs), the eBay bandit replay (eBay authors, own algorithm, 10 experiments), the memory study (one 2025 preprint, oracle evaluator) and the Yahoo result (offline replay from 2010). The test-and-roll numbers are model-based expected values, not field measurements. No vendor marketing claims are among the surviving claims.

Method limits. Verifiers were restricted to an allowlist of hosts and mostly checked each claim against its own primary source without searching for contradicting work. One related claim (Kayenta defaulting to a 95% confidence level) was refuted 0-3 and is excluded.

Time sensitivity. The pinned Kubernetes doc revision is old, though current docs confirm the behaviour. LLM pass rates are for GPT-4 Turbo (2024) and GPT-4o-mini and will not hold for current models. Kayenta was read on the master branch with no commit date checked.

The mappings from each finding to the design (reflexes, gate, AI sub-core, memory) are my inference, not statements in the sources. I did no new fetching or checking in this synthesis step; it relies on the verifier evidence as given.

## Open questions

- What can serve as a reliable evaluator for admitting and retiring memory records in our system when no ground truth is available? The memory study's gains depend on an oracle, and its realistic evaluators sometimes did worse than a fixed memory.
- Which biological mechanisms (negative feedback, chemotaxis adaptation, gene switching, clonal selection and immune memory) map to the reflex, gate and memory layers? No claim on this survived verification.
- How should the system guard against the failure modes that went unverified here: metric gaming, concept drift making stored 'what worked' records stale, manipulated feedback, and prompt injection reaching the AI sub-core through logs?
- When several approved blocks in a slot perform equally, how should the chooser avoid recording a false winner, and is a short test-then-roll enough for two or three variants per slot or is a bandit with false-positive control needed?

## Refuted claims

- Kayenta's canary judge classifies each metric by comparing canary (experiment) and baseline (control) samples with a nonparametric Mann-Whitney U test, defaulting to a 95% confidence level and a 0.25 tolerance.

## How it was done

5 search angles, 24 sources read, 115 claims extracted, 25 verified, 10 findings after merging.
