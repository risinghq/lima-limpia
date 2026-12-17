# iOS app

`apps/ios` holds the citizen app for iPhone, written in Swift with SwiftUI. It
does what the [Android citizen app](../android/readme.md#citizen-app) does: the
live map, when a truck reaches your street, each route's streets and week,
reports to the municipality, the account, and the recycling quiz.

| Path          | Contents                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| `LimaKit`     | A Swift package: the API client, generated from `apps/api/openapi.json`, the models, and the text formats. |
| `LimaLimpia`  | The app: SwiftUI screens, the MapLibre map, and the stores for the session and the pickup point.           |
| `project.yml` | The XcodeGen spec. `LimaLimpia.xcodeproj` is generated from it and is not committed.                       |

`LimaKit` builds and tests on Linux too, so its logic is covered without a Mac.
The app itself needs macOS and Xcode.

## Photos and alerts

A report can carry a photo from the library or the camera. The app shrinks it to
1280 px on the long side and re-encodes it as a JPEG under 1 MB. The re-encode
drops the EXIF block, so the upload carries no GPS position.

"Perfil" holds the switch "Avísame cuando el camión esté a 10 min". Turning it
on asks for notification permission, saves the resident's point to the account
and registers the phone's FCM token. Signing out removes the token first. The
switch shows only in a build that has a Firebase configuration: put the
deployment's `GoogleService-Info.plist` in `LimaLimpia/` before
`xcodegen generate`. The file is gitignored. The Firebase project needs the
app's APNs key; [Push alerts](../../docs/self-hosting.md#push-alerts) covers the
rest. `LimaLimpia.entitlements` asks for the development APNs environment; a
release build signs with the production one.

## Commands

Run from `apps/ios`. The `mise.toml` here pins Swift and XcodeGen.

```sh
mise run test    # LimaKit tests, on Linux or macOS
mise run build   # generate the project and build for the iOS Simulator (macOS)
```

On macOS, Xcode supplies Swift: `mise install xcodegen` is enough. Open
`LimaLimpia.xcodeproj` after `xcodegen generate` to run the app.

The app calls `https://lima-api.vercel.app`. A debug build calls the URL in the
`LIMA_API_URL` environment variable instead, when the scheme sets it. Set it to
`http://localhost:4000` for an API running on the same Mac.
