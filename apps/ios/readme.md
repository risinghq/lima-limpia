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
