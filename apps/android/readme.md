# Android apps

`apps/android` is one Gradle build for the native Android apps, written in
Kotlin with Jetpack Compose.

| Module    | Contents                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| `core`    | `LimaApi`, the HTTP client, and `SessionStore`, which keeps the bearer token in DataStore.                   |
| `driver`  | The driver app: sign in, today's route, start and finish, and location sharing while it runs.                |
| `citizen` | The resident app: a live map of the trucks, when one reaches your street, and each route's streets and week. |

The `core` models are generated from
[`apps/api/openapi.json`](../api/openapi.json) at build time, so a contract
change that breaks the app fails the build.

## Setup

The `mise.toml` here pins Java and the `android` CLI. Install the Android SDK
and set `ANDROID_HOME` to its path, or write `sdk.dir` in `local.properties`.
The build needs platform `android-37.2`:

```sh
mise x android-cli -- android sdk install platforms/android-37.2
```

A release build calls `https://lima-api.vercel.app`. A debug build calls
`http://10.0.2.2:4000`, the host's API as an emulator sees it. Point it
elsewhere with a Gradle property:

```sh
./gradlew :driver:assembleDebug -PapiBaseUrl=http://192.168.1.20:4000
```

## Commands

Run from `apps/android`:

```sh
mise run check                  # unit tests and debug builds, as CI runs them
./gradlew :driver:installDebug  # install on the connected device or emulator
```

Sign in with `driver@example.com` and `password123` after `db:seed`
([Setup](../../docs/setup.md)).

## Driver app

The driver signs in with the account the municipality created. With one
municipality the app selects it; with several, the driver picks one.

"Iniciar ruta" asks for the location and notification permissions, then starts a
foreground service that records a fix every 5 seconds into a local queue. Every
10 seconds the uploader sends the queue in batches of up to 100 points. It keeps
the points when the network fails. "Terminar ruta" sends what is left before it
completes the assignment, so the last stretch of the route reaches the map.

<img src="docs/screenshots/driver-route.webp" width="270" alt="Driver app sharing its location during a route">

## Citizen app

The map needs no account. The app opens on a map of Lima with every truck on a
route, drawn from `/api/public/positions` every 10 seconds while the screen is
visible. The map is MapLibre with OpenFreeMap's Positron tiles, which need no
key.

The sheet over the map asks where the resident lives, from the phone's location
or a tap on the map. The app keeps that point on the phone and asks
`/api/public/arrivals` which routes pass within 200 m and when: a truck on its
way gives minutes, otherwise the next scheduled pass. Below that is the list of
routes, filtered by route or district name.

<img src="docs/screenshots/citizen-home.webp" width="270" alt="Citizen app map of Lima with a truck on its route"> <img src="docs/screenshots/citizen-pickup.webp" width="270" alt="Pickup sheet with the next truck in 6 minutes and the route list">

A route, opened from the list, an arrival or a truck on the map, shows three
tabs. "Llegadas" holds its arrival at the resident's point and its trucks.
"Calles" lists its streets in the order the truck covers them and marks the ones
behind the furthest truck. "Horarios" shows its week.

<img src="docs/screenshots/citizen-route.webp" width="270" alt="Route page with the route line, the truck and the Llegadas tab">

Reporting a problem needs an account. "Reportar" takes a kind, an optional note,
an optional photo from the gallery or the camera, and the resident's point or
current location. The app shrinks the photo to 1280 px on the long side and
re-encodes it as a JPEG under 1 MB, which also drops its EXIF block, so the
upload carries no GPS position.

"Perfil" holds the switch "Avísame cuando el camión esté a 10 min". Turning it
on saves the resident's point to the account and registers the phone for push.
The switch shows only in a build that has a Firebase configuration: put the
deployment's `google-services.json` in `citizen/`. The file is gitignored, and
the build reads its app ID, API key, project ID and sender ID into
`BuildConfig`. [Push alerts](../../docs/self-hosting.md#push-alerts) covers the
Firebase project.
