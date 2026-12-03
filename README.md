# Rosterly — Smart Roster Management

Datastraw internship assessment by Harsh Bajania. A working full-stack roster planner focused on **valid coverage, explicit capacity, and explainable conflicts**.

- Candidate: [GitHub](https://github.com/HarshBajania) / [LinkedIn](https://www.linkedin.com/in/harsh-bajania-8565b1327/)
- Application: deployment details are recorded in `docs/submission.md` after verification.
- Architecture and trade-offs: [Approach note](docs/approach.md)
- Demo: [Four-minute walkthrough script](docs/demo-script.md)

## Try it

The application opens December 2026 with 36 fictional employees, 25 brands, 3 pods, and 4 processes. Twenty brands (80%) have one primary owner; five have two. Six additional relief employees have explicit backup allocations. Backup authorisation is distinct from primary ownership.

1. Inspect the monthly roster. Filter by pod, brand, process, or employee name; select a day for shift details.
2. Open Coverage. Bloom & Root operates every day; Moonlit Home closes on public holidays; Nourish Lab also closes on Sundays. Rules can differ within the same brand.
3. Save a baseline in Plans & activity.
4. Under Team & rules, choose Leave & availability. Add leave for Aarav Shah on December 3, 2026.
5. Open Conflicts. Both of his brand processes lose coverage. Publication is blocked.
6. Repair affected dates. A qualified, authorised backup fills the vacated responsibilities; other dates stay intact.
7. Compare the saved plan, record all three demo pod approvals, then publish. Export CSV or the workspace JSON.

Each browser receives an isolated database workspace. Reloading retains changes. Another reviewer starts with their own copy. This is an anonymous evaluation sandbox, not a production HR system; use fictional data only. Losing the cookie loses access to that workspace, so export a copy when needed.

## Run locally

Requires Node 22.13+ (Node 25 was used for validation), npm, and Git. No paid API key is required.

```powershell
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_rainy_black_bolt.sql
npm start -- --port 5174
```

Open `http://127.0.0.1:5174`. For editing with hot reload, use `npm run dev` after the migration. Local D1 state lives in `.wrangler/state`. Production and local databases are independent.

```powershell
npm test
npm run typecheck
npm run build
```

Tests cover realistic seed distribution, calendars, distinct headcount, conflicting duties, mandatory availability, rest, leap years, impossible staffing, publication gates, referential validation, draft restoration, and targeted change repair. Type checking includes the application and its imported kit components; unused catalog examples are outside the application type-check scope.

## Technology

React 19 + TypeScript, Vinext/Vite, Cloudflare Workers, Cloudflare D1 (SQLite), Drizzle migrations, Zod input validation, and the installed Precision design system. The API uses server-side commands, same-origin writes, an HttpOnly workspace cookie, and revision-checked updates to reject lost concurrent edits.

Logical entities use stable IDs and explicit relationships. The small evaluation workspace is stored as a versioned JSON aggregate in D1, so each command commits atomically. This is a deliberate simplicity trade-off, not a claim of a fully normalised relational deployment. A production version would normalise these entities, add accounts and roles, and retain immutable published versions.

## Tell us how you think

### 1. How are employees, brands, processes, and pods modelled?

Employees belong to pods and have process skills, availability rules, and off-day preferences. Pods reference a lead employee. Brands belong to pods. Each coverage rule links a brand and process to an operating calendar, a shift, and a minimum headcount. Allocations are many-to-many links between employees and coverage rules, labelled primary or backup. Leaves and holidays are separate records. A roster contains day statuses, actual duties, manual locks, approvals, and publication state.

### 2. How is a roster generated and validated?

Generation first respects approved absences, fixed offs, public-holiday entitlements, manual locks, preferred offs, and a maximum six-day work streak. For every day and half-day, it expands minimum headcount into staffing slots and uses augmenting-path bipartite matching. One employee can fill one slot per shift. Candidates must be active, skilled, available, and explicitly allocated. Primary owners are preferred, then lower accumulated load and a stable tie-breaker.

A separate validator recomputes coverage from the current rules and checks eligibility, distinct headcount, overlaps, closed-day duties, missing statuses, mandatory availability, rest, and preferences. The server runs this validator before approving or publishing. The heuristic is not a globally optimal month solver: it finds maximum matching for fixed daily availability and reports remaining gaps honestly.

### 3. How are single-resource and multi-resource brands different?

They use the same model. A single owner may handle two different processes in non-overlapping half-days. Multiple owners may handle different processes or share one process; Sunday Studio demonstrates a minimum of two employees in the same shift. Headcount counts distinct people. Relief staff are authorised explicitly and cannot be double-counted across brands in the same shift.

### 4. What if the only primary owner becomes unavailable?

The unchanged roster immediately becomes invalid against the new availability. The conflict list identifies each affected process and date. It recommends only qualified, authorised, free employees. Targeted repair recomputes affected dates and keeps other days intact. If no backup can cover the work, the gap remains visible and publication stays blocked. The application never cancels approved leave to achieve coverage.

### 5. How are conflicting requirements handled?

Coverage, qualifications, approved availability, fixed offs, and mandatory rest are hard constraints. Preferred days off are soft: managers can move them, with a preference notice, while the validator still enforces rest. A configuration with insufficient resources remains a draft. The generator does not claim infeasibility is mathematically proven; a different off-day plan might succeed. The UI points managers to allocations, availability, and operating requirements.

### 6. What is automated, and what stays human-controlled?

Generation, conflict detection, backup eligibility, affected-date repair, change history, and exports are automatic. Managers control staffing rules, skills, allocations, leave approval inputs, manual overrides, and publication. Pod approvals are an explicitly labelled demo workflow, not authenticated role enforcement. A deterministic explanation is appropriate here: inventing an LLM-generated staffing decision would add uncertainty to a problem that must be auditable.

### 7. What changes if the team and brand count double?

The matching model remains useful, but repeated linear lookups should become indexed maps. Persist normalised entities and duty rows, index workspace/date/employee/rule keys, and move generation to a background job with progress and idempotency. Add real roles, pagination/virtualisation, automated retention, and production rate limits. For richer fairness and arbitrary shifts, use CP-SAT or mixed-integer optimisation, with the current validator as an independent gate.

### 8. What would one additional week improve first?

First, a constraint solver that jointly chooses rest days and duties across adjacent months, with measurable fairness objectives and an explicit infeasibility explanation. Next, authenticated approvals, immutable published versions, and in-product notifications. Then arbitrary shift intervals, partial-day leave, import validation, and a richer what-if diff showing changed duties as well as changed statuses.

## Documented assumptions and limits

- Timezone is Asia/Kolkata. AM is 09:00–13:00; PM is 14:00–18:00. One duty consumes the entire half-day. Night shifts and arbitrary intervals are not modelled.
- A maximum of six consecutive working days represents mandatory weekly rest. Adjacent saved months are checked at the boundary; when no previous month exists, prior work history is unknown. This is a scheduling assumption, not jurisdiction-specific labour-law certification.
- Leave and comp-off records are already approved inputs. Comp-off accrual balances are not calculated.
- Holiday dates are fictional/sample configuration, not an authoritative holiday calendar. Date-specific staffing minimums override weekday defaults only on operating days.
- Manual day locks persist during generation. Changed hard availability overrides an incompatible Work lock during generation; conflicting saved schedules are flagged immediately.
- Work with no duty means available reserve capacity, not delivered client coverage.
- The monthly generator initially honours preferred offs. Managers can move preferences to prioritise required coverage; the tool reports any unresolved gaps.
- CSV exports neutralise leading spreadsheet formula characters. Workspace JSON is a download, not a supported import format.
- Public demo workspaces have random bearer cookies and isolated data. They are not a replacement for account authentication, role enforcement, quotas, or enterprise audit retention.
- Source was developed with AI assistance and tested against explicit invariants. No fabricated customer claims, model calls, or optimisation guarantees.

## Source map

`core/model.ts`: entities and calendars. `core/engine.ts`: generation and validation. `core/commands.ts`: validated mutations. `app/api/workspace/route.ts`: durable API and concurrency. `components/roster-app.tsx`: application views. `components/entity-editor.tsx`: configuration forms. `db/schema.ts` and `drizzle/`: persistence schema.

The design-system installer adjusted dependency ranges in the fresh starter to its registry requirements. The lockfile records the exact resolved dependencies. No pre-existing user application dependencies were present.
