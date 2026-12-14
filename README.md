# ReadyCheck: definition of ready for Jira, with a Rovo agent

Teams start work on tickets that aren't ready: no acceptance criteria, no estimate, hidden blockers,
zero context. That's how sprints slip. ReadyCheck scores every Jira issue against a definition of
ready, tells you exactly what's missing, and fixes the most common gap in one click.

## What it does
- **Issue panel**: readiness score (0-100), verdict (Ready / Almost ready / Not ready), and a fix list.
  One click adds an acceptance-criteria template (or repro template for bugs) to the description.
- **Project page (ReadyCheck board)**: every open issue ranked least-ready first, plus the team's
  most common gaps. Perfect for backlog refinement and sprint planning.
- **Rovo agent**: ask "Which issues in KAN aren't ready?" or "Is KAN-12 ready?". The agent calls
  ReadyCheck's actions and drafts Given/When/Then acceptance criteria.

## Checks
| Check | Weight |
|---|---|
| Testable acceptance criteria (bugs: repro steps + expected/actual) | 25 |
| Description explains the why (25+ words) | 20 |
| Clear, specific summary | 10 |
| Estimated (story points or original estimate) | 10 |
| Has an owner | 10 |
| Linked context (docs, designs, related issues, URLs) | 10 |
| No unresolved "is blocked by" links | 10 |
| Priority set deliberately | 5 |
| Big stories (13+ pts) split into sub-tasks | 5 |

Scoring is deterministic and runs entirely on Forge, so it works on any Jira Cloud site, with or
without Rovo. No data leaves Atlassian.

## Run it
1. Get a free Atlassian developer site: https://go.atlassian.com/cloud-dev
2. Run `deploy.bat` (Windows). It installs deps, logs in to Forge, registers, deploys and installs.
3. Open any issue: ReadyCheck is in the issue panel. Project sidebar: "ReadyCheck board".

Tests: `npm test`

## Built with
Atlassian Forge (UI Kit, Custom UI bridge, resolver), Jira REST API v3, Rovo agent + actions.
