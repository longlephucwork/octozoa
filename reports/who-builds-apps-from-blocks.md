# Try replaceable blocks, but start plain

**Yes, people build apps from a small engine and blocks, but we found nobody who has proved your full idea.** Business products use a core with add-on modules, and some newer tools let AI write the add-ons. We found no ordinary business app where AI writes every feature and bad blocks are routinely rewritten. Results are mixed: adding blocks works, but shared data, shared rules and engine changes cause trouble. So yes, try it once on a new, small, real app, with a clear stop point. For normal work, use one folder per business area, with strict borders.

**Three terms.** The *engine* is the small fixed part that starts the app and connects the blocks. An *interface* is the agreed list of what a block must provide and may use. A *block* is one feature area behind that interface.

**How to read the evidence.** Links with no mark come from pages or files that were opened, though not always read in full. **[S]** means only a search summary was seen; check the page first. **[V]** means the product's maker is speaking. "Our view" means judgement.

## The parts exist, but the full mix was not found

**Business products have used modules for years.** Odoo, a business management system, is one. But its modules are not fully independent: Sales [depends on payment and sales team modules](https://raw.githubusercontent.com/odoo/odoo/17.0/addons/sale/__manifest__.py). Medusa, an online shop system, comes closer: its guide says you can [replace a module with your own](https://raw.githubusercontent.com/medusajs/medusa/develop/www/apps/book/app/learn/fundamentals/modules/isolation/page.mdx) [V].

**AI-written add-ons work today, mostly in tools for programmers.** Pi, a coding assistant, can [write and reload its own extensions](https://github.com/badlogic/pi-mono/blob/HEAD/packages/coding-agent/docs/extensions.md) [V]. Acpira, a very small project, can [restore older add-on versions](https://github.com/hotic/acpira) [V]. Twenty, a customer management system, [supports AI-written apps](https://github.com/twentyhq/twenty) [V], but we saw no report of routine rewriting.

**Chad Fowler both proposed and built "throw away and rebuild".** His essays say code should be [rebuilt from specifications and checks](https://chadfowler.com/regenerative-software/3mjfruwwuck2d/) [S]. His tool, Phoenix, is [early "alpha" software](https://github.com/chad/phoenix) with small demos.

**Others only proposed it.** A January 2026 post describes [a lasting core, fixed interfaces and disposable AI parts](https://tuananh.net/2026/01/15/architecture-for-disposable-systems/) [S]. We saw no results.

**Not found:** a real business app using the full idea, a study of replacing blocks that hold live data, or a controlled comparison with a plain design. Private systems and non-English sources were not checked, so "not found" does not mean "does not exist".

## AI rewrites small parts well, but whole apps less well

**The good result is RA-Loop.** AI wrote small modules, judged by fixed tests. With a repeat-until-it-passes loop, [30 of 30 runs succeeded](https://github.com/bsamsonov/ra-loop/blob/HEAD/docs/article.md). **Its limits are large:** one author, one AI model, and three separate modules with no database. In its separate repair test, nothing ever needed repair, so it does not show that rewriting beats repairing.

**The bad result is Phoenix's own test.** Phoenix made [0 working apps out of 5, while one plain request to the same AI made 5 out of 5](https://github.com/chad/phoenix/blob/HEAD/bench/FINDINGS.md) in each of two test cases. **Its limits:** five tries each, one AI model, very small apps and an early tool. It shows that extra machinery can hurt a small app, not that blocks always fail.

One Phoenix failure is a useful warning. The specification said `/tasks`, but the app used `/task`. The app still looked healthy. So test the running app, not only each block.

We also found no proof that modular design raises AI success. Our view: the real benefits are smaller damage and easier review.

## Blocks become expensive where they must meet

**Many blocks create work.** The founder of Jenkins, a tool with many plugins, called it ["a bucket full of LEGO blocks"](https://raw.githubusercontent.com/jenkins-infra/jenkins.io/master/content/blog/2018/08/2018-08-31-shifting-gears.adoc) that everyone must assemble first. MuleSoft, a software company, [dropped a strict module system because daily work became painful](https://blogs.mulesoft.com/dev/news-dev/osgi-no-thanks/) [S].

**Some rules need two blocks.** Odoo links sales and stock in [a third "glue" module](https://raw.githubusercontent.com/odoo/odoo/17.0/addons/sale_stock/__manifest__.py). Do the same: give each shared rule one home.

**Data outlives code.** Removing an Odoo module [deletes its tables and removes modules that depend on it](https://raw.githubusercontent.com/odoo/odoo/17.0/odoo/addons/base/models/ir_module.py). Frappe, a similar system, is safer: it [refuses if another app needs the module, and makes a backup by default](https://raw.githubusercontent.com/frappe/frappe/version-15/frappe/installer.py).

**Our own tiny trial agrees.** One author built a handover checklist app.

- **Easy:** swapping the report block, or deleting the photo block, needed one block file plus one line in the block list.
- **Harder:** an unplanned rule, "no closing an item without a photo", also changed the engine and the checklist block. Total: 4 files, 12 lines added, 3 removed.
- **Tested:** all 24 block combinations passed, but this mainly proves that each one starts and shows its pages.
- **Not tested:** login, a server, a shared database, or replacing a block that holds data.

The trial code also shows a data trap. Storage is linked to the block's name. A replacement with a new name would start empty, and a deleted block's photos would stay behind.

## Make each block one business area

This section is our view; we found no reliable ideal size.

**A good block is a job that a user can name**, such as bookings, invoices or photos. It owns its data and shares only a few functions. Start with about three. Join two blocks if they always change together. Keep login and permissions in the core.

**Use an engine** when customers need different features now, when other people will write blocks, or when you already have two versions of one block. **Use plain folders** for one app with known features. A tool can [stop features from importing each other](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-tutorial.md), without an engine.

## Test one real app against a plain version

The pass limits are our own judgement.

**Setup.** Choose a small app that a real person will use, with login, a server and one shared database. Use three areas, such as jobs, photos and invoices. Build it twice, with the same AI, requirements and tests. Version A uses plain folders. Version B uses blocks and a small engine. Write the tests first, do not let the AI change them, and hide a few from it. Use invented data.

**Run four tests on both versions:**

1. **Ordinary changes.** Make five realistic changes. Count files changed, AI cost, your corrections and broken features. *Pass:* at least four stay inside one area.
2. **Shared data.** Let invoices read jobs. *Pass:* only the jobs area writes job records, and others read them through its interface.
3. **Shared rule.** Add "no invoice before the job is finished". *Pass:* the rule lives in one place and the server always applies it.
4. **Replace a block with data.** Save 50 jobs with photos. Delete the photo code and let AI rewrite it, three times. *Pass:* every photo is still there and linked to the right job, all tests pass, and the old version can be restored.

**Before test 4, protect the data.** Give stored data a fixed name that does not depend on the block's version. Practise restoring a backup. Keep "turn off the block" and "delete its data" as separate actions. If the data shape must change, add the new one, copy and check the data, then remove the old one.

**Stop the block version** if it loses any data, or if two of the five changes need an engine change. **Keep it** only if it passes all four tests, needs clearly fewer corrections than version A, and breaks no more features. **If the results are equal, choose version A**, because it has less to maintain.

## Conclusion

**Our recommendation: run this experiment once, but do not make blocks your standard yet.** Until it passes, use plain folders, strict borders and good tests.

The key question is not "can AI rewrite this block?" It is **"does the customer's data survive the rewrite?"** We found no public study that answers it, so test 4 matters most. One small app gives a direction, not proof.
