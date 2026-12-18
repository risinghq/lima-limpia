# Push alerts

A citizen who saved a home location and allowed notifications gets one alert per
run, when the truck is about 10 minutes from their home:

> **El camión está cerca.** Llega a tu casa en unos 10 minutos.

The API sends it through Firebase Cloud Messaging. FCM reaches Android directly
and iOS through the APNs key in the Firebase project. Without
`FCM_SERVICE_ACCOUNT`, no alert is sent and everything else works.

## Enable

1. Create a Firebase project and add the Android and iOS apps to it.
2. Upload an APNs authentication key under Project settings, Cloud Messaging.
3. Create a service account key under Project settings, Service accounts.
4. Put the key's JSON on one line in `.env` as `FCM_SERVICE_ACCOUNT`.

The phone apps need the same project's `google-services.json` and
`GoogleService-Info.plist` at build time.

## When an alert is sent

Every location batch a driver uploads runs
[`ArrivalAlertService`](../apps/api/src/internal/domains/alerts/service.ts). A
citizen is due when all of these hold:

- The home is within 200 meters of the route's path. A farther home is not on
  the route, however close the truck gets.
- The truck has not passed the home. The remaining time is the stretch of the
  path between truck and home, scaled by the route's estimated duration, as the
  public [arrivals](api.md) endpoint computes it. It must be between 0 and 10
  minutes.
- The citizen has notifications on and at least one push token.

[`claimDueAlerts`](../apps/api/src/internal/domains/alerts/queries.ts) inserts
one `arrival_alert` row per citizen and run. The insert is the claim: two
batches that race for the same citizen send one alert.

FCM answers with the tokens it no longer accepts. The API deletes them.
