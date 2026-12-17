# Android apps

`apps/android` is one Gradle build for the native Android apps, written in
Kotlin with Jetpack Compose.

| Module   | Contents                                                                                      |
| -------- | --------------------------------------------------------------------------------------------- |
| `core`   | `LimaApi`, the HTTP client, and `SessionStore`, which keeps the bearer token in DataStore.    |
| `driver` | The driver app: sign in, today's route, start and finish, and location sharing while it runs. |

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
