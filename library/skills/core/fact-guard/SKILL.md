---
name: fact-guard
description: Keep every factual line in a script tied to a verified fact id from facts.json. Use when writing or checking a script, captions or post copy.
---

# Fact guard

1. Every sentence that states a number, name, date, ranking, quote or "first/biggest/only" claim must carry a fact id from `facts.json` in `beats.json` (`"facts": ["F03"]`).
2. Only facts with status `verified` may be stated as facts. `single-source` facts need a softener ("reportedly", "according to <source>"). `unverified` facts are not used.
3. Round numbers honestly: "about 2 billion" for 1.96B is fine; "over 2 billion" is not.
4. Opinions are framed as opinions ("I think", "my take").
5. Before finishing, list any line without a fact id that sounds factual, and fix it or cut it.
6. On-screen numbers must match the VO exactly.
