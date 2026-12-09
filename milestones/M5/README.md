# Milestone 5: Final Delivery and Demo Day

**SpatialOS** · SW Engineering CSC 648/848 · Section 06, Team 02 · Demo Day December 8, 2026

> **Status: delivered.** Demo Day was held on December 8, 2026 in SEIC 210. Release v1.0 is on `main` (PR #144 and #146). The numbers below were read from the live site and the test suite on the night of December 8.

| Item | Link |
|---|---|
| **Production site** | <https://sfsu-csc648-06-fall26-team02.vercel.app> (deployed from `main`, kept live for grading) |
| **Presentation slides** | [CSC648-848 Section 06 Milestone5 Team02 Slides.pdf](CSC648-848%20Section%2006%20Milestone5%20Team02%20Slides.pdf) (18 slides, as presented; results slide is the 11:40 AM snapshot) |
| **Health data (live)** | [`/health`](https://sfsu-csc648-06-fall26-team02.vercel.app/health) and `GET /api/health?map_version_id=c2000000-0000-4000-8000-000000000001` |
| **Robot command API** | [ROBOT_COMMAND_API.md](ROBOT_COMMAND_API.md) |
| **Previous milestone** | [Milestone 4](../M4) |

## What we showed

After the December 1 rehearsal the instructor set the main goal as a **pilot test**.

One-liner: *We pilot-test where Niantic VPS can be trusted indoors, so a future delivery robot knows where it can rely on its position.*

| Step | Page | What the audience saw |
|---|---|---|
| 1 | iPhone app | The robot proxy phone localizes with Niantic VPS at a corner test point |
| 2 | `/operator` | The operator sends **Go to** the next test point; the phone shows the target (R5.6) |
| 3 | `/live` | Start run, then the phone walks to the next point: live trail, off route distance, delay |
| 4 | `/live` | At the test point: arrival error against the taped floor mark |
| 5 | `/health` | Health color, success rate, time and error charts, then **Explain with AI** |

The person route was left out of the demo on purpose and is described as future use.

## Pilot room: SEIC 210

| Item | Value |
|---|---|
| Room | SFSU SEIC 210, scanned with Niantic Scaniverse on December 1, 2026 |
| Map version | `SEIC210-v1` (`c2000000-0000-4000-8000-000000000001`) |
| Test points | 4 taped corner marks: **A** Front right, **B** Front left, **C** Back left, **D** Door |
| Changed on Demo Day | TP2 Back middle and TP6 Center stopped being test points (migration `202612080001_seic210_corner_points.sql`); their tries stay in the database |
| Phone | `iphone-daksh` as the robot proxy; no physical robot |

## Results

Live data from `/api/health` at 10:31 PM on December 8, 2026. Health rules: at least 10 attempts and 5 verified errors per point; green needs 80% success and at most 1.0 m error; red is below 60% success or above 1.5 m error.

| Test point | Attempts | Localized | Success rate | Median time to localize | Median error (verified tries) | Health |
|---|---|---|---|---|---|---|
| A Front right | 13 | 2 | 15% | 7.4 s | 6.25 m (2) | Red |
| B Front left | 12 | 2 | 17% | 8.8 s | 5.07 m (2) | Red |
| C Back left | 8 | 1 | 13% | 12.4 s | 1.43 m (1) | Gray (8 of 10 attempts) |
| D Door | 12 | 2 | 17% | 12.7 s | 1.32 m (2) | Red |
| **Total** | **45** | **7** | **16%** | | | |

What the pilot found:

- **VPS rarely localized in this room.** 7 of 45 tries succeeded. Every point with enough data is red because of the success rate.
- **Successful fixes near C and D were about 1.3 to 1.4 m off.** That is close to the red line, not good enough for a robot to trust without a second check.
- **A and B show 5 to 6 m errors from only 2 tries each.** At least one A try was likely saved at the wrong mark, so these two numbers need more data before anyone relies on them.
- **No point reached 5 verified errors**, so the next step is more tries per corner, at different times of day, before calling any point safe.

## Priority 1 gaps from M4

| Feature | After M4 | After M5 | Pull requests |
|---|---|---|---|
| R12.1, R12.2 Live attempt logging | Database and API only | **Done**: phone records each attempt, offline queue | #121 |
| R11.1 Data collection runs | Database and API only | **Done**: Start and Stop run on `/live` save runs | #124, #142 |
| R13.1, R13.2 Health charts | Not built | **Done**: success rate, time and error charts on `/health` | #122, #145 |
| R5.6 Robot destination | Picked on `/live` only | **Done**: Go to command from `/operator` to the phone | #139, #140, #142 |
| R3.1 Both phones localize | Not tested | **Done**: `iphone-sumit` in HSS 349, `iphone-daksh` in SEIC 210 | (data) |
| R10.1 Robot mode | Recognized by device ID | **Partial**: robot only view on `/live` | #127 |
| R12.4 Failure list | API only | **Partial**: failure reasons listed on the home page data explorer; no separate operator page | (API from M4) |

## Testing updates since M4

Run on `main` (release v1.0) on December 8, 2026 with `npm run test:coverage` and `npx vitest run lib/routing`.

| Measure | M4 (Nov 22) | M5 (Dec 8) |
|---|---|---|
| Unit tests passing | 184 (171 Node, 13 Vitest) | **231** (218 Node, 13 Vitest), 0 failures |
| Line coverage | 95.55% | **96.28%** |
| Branch coverage | not reported | **89.93%** |
| Function coverage | 93.85% | **95.20%** |
| ESLint and typecheck | pass | pass |

New unit test files: `active-map`, `health-charts`, `home-pilot`, `moving-accuracy`, `robot-commands`, `robot-go-to`, `robot-only-view`, `robot-trail`, `run-messages`. New SQL test: `app/backend/tests/m5_robot_commands.sql`.

**Integration tests:** the M4 cases stand (37 of 38 run, 0 failures). The new M5 features were tested end to end in SEIC 210 during the data collection runs and the Demo Day run.

**CI:** no change from M4. [`ci.yml`](../../.github/workflows/ci.yml) runs ESLint, typecheck and all tests on every pull request into `dev` or `main`.

## Keeping the site live for grading

- Supabase stays awake through the daily [keep-alive workflow](../../.github/workflows/keep-supabase-alive.yml).
- The Gemini key, the Vercel project and `DEVICE_TOKEN` stay unchanged until grading is done (at least December 15, 2026).

## Revised milestone documents

The M5 rubric does not list revised M1 to M4 documents. The team lead confirms with the instructor whether they are still needed.
