// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "LimaKit",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "LimaKit", targets: ["LimaKit"])],
  dependencies: [
    .package(url: "https://github.com/apple/swift-openapi-generator", from: "1.14.4"),
    .package(url: "https://github.com/apple/swift-openapi-runtime", from: "1.13.4"),
    .package(url: "https://github.com/apple/swift-openapi-urlsession", from: "1.4.0"),
    .package(url: "https://github.com/apple/swift-http-types", from: "1.9.0"),
  ],
  targets: [
    // The client generated from apps/api/openapi.json at build time.
    .target(
      name: "LimaAPI",
      dependencies: [.product(name: "OpenAPIRuntime", package: "swift-openapi-runtime")],
      plugins: [.plugin(name: "OpenAPIGenerator", package: "swift-openapi-generator")]
    ),
    .target(
      name: "LimaKit",
      dependencies: [
        "LimaAPI",
        .product(name: "OpenAPIRuntime", package: "swift-openapi-runtime"),
        .product(name: "OpenAPIURLSession", package: "swift-openapi-urlsession"),
        .product(name: "HTTPTypes", package: "swift-http-types"),
      ]
    ),
    .testTarget(
      name: "LimaKitTests",
      dependencies: [
        "LimaKit",
        .product(name: "OpenAPIRuntime", package: "swift-openapi-runtime"),
        .product(name: "HTTPTypes", package: "swift-http-types"),
      ]
    ),
  ]
)
