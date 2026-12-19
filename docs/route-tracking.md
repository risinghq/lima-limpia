# Route tracking

Each run has a scheduled start and end. The API compares where a truck is with
where the plan puts it, and flags a run that falls behind.

## The plan

The plan spreads the run's window evenly along the route path. At the scheduled
start the truck is at 0 on the path. At the scheduled end it is at 1. Between
them the expected progress is linear in time and clamped to 0 and 1.

Minutes behind is the expected progress minus the actual progress, times the
window length. A positive value means the truck is late. A negative value means
it is ahead. The SQL for both is in
[`delays/plan.ts`](../apps/api/src/internal/domains/delays/plan.ts). The delay
check and the public positions query both use it.

## Public positions

`GET /api/public/positions` adds three fields to each truck:

- `expected_lat` and `expected_lng`: where the plan puts the truck now.
- `minutes_behind`: how far it trails the plan.

The public map draws a hollow ring at the planned position and a dashed line to
the truck. It does so for the selected route when a truck is 15 or more minutes
late. The route panel then says how many minutes late it is.

## Delays

[`DelayTracker`](../apps/api/src/internal/domains/delays/service.ts) runs after
each location batch a driver uploads. It keeps one `route_delay` row per run:

- It opens a delay when the truck is 15 minutes behind or more.
- It closes the delay when the truck is within 5 minutes of the plan.
- Between 5 and 15 minutes it changes nothing, so a truck near the threshold
  does not open and close a delay on every fix.
- It keeps the worst lag in `peak_minutes_behind`.

A failure in the check is logged. The location batch is still saved.

## Staff view

The dashboard lists the live trucks that are 15 minutes behind or more under
"Retrasos", worst first. It reads the same public positions, so it needs no
extra endpoint. Nothing is pushed to staff. A staff member has no device app
that registers a push token.

A truck that stops sending fixes opens no delay, because the check runs on a
fix. Such a truck stays on the dashboard while its last fix is under 10 minutes
old, then leaves the live positions.
