# Robot command API (R5.6)

The operator sends a target test point to the robot proxy iPhone. The phone
polls for its open command. A newly saved live localization attempt at that
test point closes the command, regardless of whether localization succeeded.

The command does not require an active data run. If one is active for the same
map and device, its `session_id` is recorded; otherwise that column is null.
This allows the operator to send "Go to TP2" before pressing Start run.

## Operator request

`POST /api/robot-commands` with `Authorization: Bearer <Supabase access token>`
and JSON `{ "device_id": "robot-phone-id", "test_point_id": "uuid" }`.
The device ID must exactly match the phone's configured `device_id`. The test
point must be real, on a published map, and have an active destination with
the same label on the current graph revision. An active operator or
administrator membership for that map's site is required; the database checks
this using the signed-in user, not a role sent by the page.

The response is 201 for a new command and 200 if the same command is already
pending. It includes `command_id`, `device_id`, `map_version_id`,
`test_point_id`, `test_point_label`, `destination_id`, `issued_at`, `status` and
`created`. A new target supersedes a pending command on the same map. A
pending command for the same device on a different map returns 409 until that
older command is cleared. Invalid input returns 422, missing login 401, wrong
role 403, and a database failure 500.

SEIC 210 has a matching destination for each of its six test points. For
example, TP2 uses test point `c6000000-0000-4000-8000-000000000002` on map
`c2000000-0000-4000-8000-000000000001`.

## Phone request

`GET /api/robot-commands/current?device_id=robot-phone-id` with the same
`x-device-token` header used for `POST /api/poses`. Poll about every two
seconds. The response is `{ "command": null }` when none is pending, or:

```json
{
  "command": {
    "command_id": "uuid",
    "device_id": "robot-phone-id",
    "map_version_id": "uuid",
    "test_point_id": "uuid",
    "test_point_label": "TP2 Back middle",
    "destination_id": "uuid",
    "issued_at": "ISO time",
    "status": "pending"
  }
}
```

The phone should display `Go to TP2 Back middle` while the command is pending.
It already sends attempts to `POST /api/localization-attempts`; no extra arrival
request is needed. A new live attempt with the same map, device and test point
and `started_at` at or after the command's `issued_at` changes its status to
`applied` in the database transaction that saves the attempt. Offline uploads
from before a command was issued cannot close it. The next GET then returns
`{ "command": null }`.

## Live map request

`GET /api/robot-commands?device_id=robot-phone-id&map_version_id=map-uuid`
returns the same `{ "command": ... }` shape for a published public demo map,
without the phone token. Private-site commands return `{ "command": null }`.
Ezeren's `/live` page can poll this route to show the current target; the
database function checks map visibility before returning a command.

The device token and Supabase service-role key remain server-side except for
the existing device token configured in the phone build. `GET` uses the service
role only after checking the phone token. The operator request uses the
signed-in person's access token and database role check.

## Local verification

On a disposable PostgreSQL database, the full migration chain through SEIC 210
and the robot command migration applied successfully. The M3, M4 account,
attempt-ingestion and run SQL suites passed after it. The M5 SQL suite checked
visitor denial, operator issuance before a run, phone and public-map reads,
duplicate and superseded commands, and arrival matching by device, point and
time. In `app/frontend`, lint and typecheck passed; 195 Node tests and 13
routing tests passed. Shared Supabase, Vercel and phone integration remain to
be verified after review and deployment.

## Integration

Apply `app/backend/migrations/202612040001_m5_robot_commands.sql` after the
SEIC 210 migration. The migration has not been applied to shared Supabase by
this branch. Ezeren can wire the `/operator` button to the POST route and show
the pending target on `/live`; Daksh can poll the GET route from the robot
phone. The end-to-end check is: send TP2, see it on the phone, record a new
attempt at TP2, then confirm the next phone and live-map polls have no command.
