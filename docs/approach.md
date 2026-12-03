# Approach note

Rosterly treats a roster as a constrained allocation of people to brand-process shifts, rather than a coloured calendar. A deterministic matching engine assigns only qualified, available, authorised employees, while an independent validator checks coverage, overlaps, leave, rest, and preferences before publication.

The React interface exposes company, pod, brand, process, and employee views. Changes are saved in an isolated Cloudflare D1 workspace through revision-checked server commands. A leave change immediately invalidates affected duties; repair recomputes affected dates without rewriting the rest of the month. Extras include backup recommendations, comparison snapshots, a demo approval workflow, change history, and safe CSV export.

I chose explicit half-day capacity and deterministic explanations so that every staffing result can be traced and tested without an API key. The main trade-offs are heuristic off-day planning, two fixed shifts, and an aggregate persistence model suited to this assessment. Production priorities would be joint month-level optimisation, authenticated approvals, normalised storage, and immutable publication history.
