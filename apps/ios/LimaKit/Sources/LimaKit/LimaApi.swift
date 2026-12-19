import Foundation
import HTTPTypes
import LimaAPI
import OpenAPIRuntime
import OpenAPIURLSession

/// The app's view of the backend. It maps the generated client's types to the domain models, so
/// nothing outside this file touches `Components` or `Operations`.
public struct LimaApi: Sendable {
  public static let production = URL(string: "https://lima-api.vercel.app")!

  private let client: Client

  /// `token` is read on every request, so signing in or out takes effect at once.
  public init(baseURL: URL = production, transport: any ClientTransport = URLSessionTransport(), token: @escaping @Sendable () -> String?) {
    client = Client(
      serverURL: baseURL,
      configuration: Configuration(dateTranscoder: JavaScriptDates()),
      transport: transport,
      middlewares: [BearerAuth(token: token)]
    )
  }

  public func routes() async throws -> [Route] {
    switch try await client.listPublicRoutes() {
    case .ok(let ok): try ok.body.json.data.map(Route.init)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  /// Returns nil when the route no longer exists.
  public func route(id: String) async throws -> RouteDetail? {
    switch try await client.getPublicRoute(path: .init(id: id)) {
    case .ok(let ok): try RouteDetail(ok.body.json.data)
    case .notFound: nil
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func positions() async throws -> [TruckPosition] {
    switch try await client.listPublicPositions() {
    case .ok(let ok): try ok.body.json.data.map(TruckPosition.init)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func arrivals(at point: LatLng) async throws -> [Arrival] {
    switch try await client.listArrivals(query: .init(lat: point.lat, lng: point.lng)) {
    case .ok(let ok): try ok.body.json.data.map(Arrival.init)
    case .badRequest: throw ApiError(status: 400)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func myIssues() async throws -> [IssueReport] {
    switch try await client.listCitizenIssues() {
    case .ok(let ok): try ok.body.json.data.map(IssueReport.init)
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  /// `photoUrl` is the url `uploadPhoto` returned for this report's photo.
  public func report(_ type: IssueType, description: String?, at point: LatLng, photoUrl: String? = nil) async throws {
    let body = Operations.ReportCitizenIssue.Input.Body.JsonPayload(
      _type: .init(rawValue: type.rawValue)!,
      description: description,
      photoUrl: photoUrl,
      lat: point.lat,
      lng: point.lng
    )
    switch try await client.reportCitizenIssue(body: .json(body)) {
    case .created: return
    case .badRequest: throw ApiError(status: 400)
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  /// Stores a JPEG of at most 1 MB and returns the url to put in the report. A 400 means the server
  /// could not read the image; a 413 means it was too large.
  public func uploadPhoto(_ jpeg: Data) async throws -> String {
    switch try await client.uploadCitizenPhoto(body: .jpeg(HTTPBody(jpeg))) {
    case .created(let created): try created.body.json.data.url
    case .badRequest: throw ApiError(status: 400)
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .contentTooLarge: throw ApiError(status: 413)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  /// Saves the citizen's pickup point on the account; the server checks it for arrival alerts.
  public func updateHomeLocation(_ point: LatLng) async throws {
    switch try await client.updateCitizenLocation(body: .json(.init(lat: point.lat, lng: point.lng))) {
    case .ok: return
    case .badRequest: throw ApiError(status: 400)
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func registerPushToken(_ token: String) async throws {
    switch try await client.registerCitizenPushToken(body: .json(.init(token: token, deviceType: .ios))) {
    case .ok: return
    case .badRequest: throw ApiError(status: 400)
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func removePushToken(_ token: String) async throws {
    switch try await client.removeCitizenPushToken(path: .init(token: token)) {
    case .ok: return
    case .unauthorized: throw ApiError(status: 401)
    case .forbidden: throw ApiError(status: 403)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func signIn(email: String, password: String) async throws -> Session {
    switch try await client.signInEmail(body: .json(.init(email: email, password: password))) {
    case .ok(let ok): try Self.session(token: ok.headers.setAuthToken, user: ok.body.json.user)
    case .unauthorized: throw ApiError(status: 401)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  public func signUp(name: String, email: String, password: String) async throws -> Session {
    switch try await client.signUpEmail(body: .json(.init(name: name, email: email, password: password))) {
    case .ok(let ok): try Self.session(token: ok.headers.setAuthToken, user: ok.body.json.user)
    case .unprocessableContent: throw ApiError(status: 422)
    case .undocumented(let status, _): throw ApiError(status: status)
    }
  }

  /// Ends the session on the server. The caller forgets the token either way, so failures are ignored.
  public func signOut() async {
    _ = try? await client.signOut()
  }

  private static func session(token: String?, user: Components.Schemas.AuthUser) throws -> Session {
    // Better Auth's bearer plugin sends the token in this header; without it the account is unusable.
    guard let token, !token.isEmpty else { throw ApiError(status: 500) }
    return Session(token: token, name: user.name, email: user.email)
  }
}

/// The API writes dates with JavaScript's `toISOString`, which always has milliseconds
/// ("2026-12-17T12:00:00.000Z"). The generator's default transcoder rejects those, so this one
/// reads both forms.
private struct JavaScriptDates: DateTranscoder {
  private static let withMillis = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
  private static let plain = Date.ISO8601FormatStyle()

  func encode(_ date: Date) throws -> String { Self.withMillis.format(date) }

  func decode(_ text: String) throws -> Date {
    if let date = try? Self.withMillis.parse(text) { return date }
    return try Self.plain.parse(text)
  }
}

private struct BearerAuth: ClientMiddleware {
  let token: @Sendable () -> String?

  func intercept(
    _ request: HTTPRequest,
    body: HTTPBody?,
    baseURL: URL,
    operationID: String,
    next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?)
  ) async throws -> (HTTPResponse, HTTPBody?) {
    var request = request
    if let token = token() {
      request.headerFields[.authorization] = "Bearer \(token)"
    }
    return try await next(request, body, baseURL)
  }
}

extension Route {
  init(_ dto: Components.Schemas.PublicRoute) {
    self.init(
      id: dto.id,
      name: dto.name,
      durationMinutes: dto.estimatedDurationMinutes,
      municipalityName: dto.municipalityName,
      schedules: dto.schedules.map { Schedule(dayOfWeek: $0.dayOfWeek, startTime: $0.startTime) }
    )
  }
}

extension RouteDetail {
  init(_ dto: Components.Schemas.PublicRouteDetail) {
    self.init(
      route: Route(dto.value1),
      stops: dto.value2.stops.map {
        Stop(order: $0.sequenceOrder, point: LatLng($0.lat, $0.lng), name: $0.name, arrivalOffsetMinutes: $0.arrivalOffsetMinutes, windowMinutes: $0.windowMinutes)
      }
    )
  }
}

extension TruckPosition {
  init(_ dto: Components.Schemas.PublicPosition) {
    self.init(
      routeId: dto.routeId,
      truckId: dto.truckId,
      truckName: dto.truckName,
      point: LatLng(dto.lat, dto.lng),
      heading: dto.heading,
      recordedAt: dto.recordedAt,
      progress: dto.progress
    )
  }
}

extension Arrival {
  init(_ dto: Components.Schemas.Arrival) {
    switch dto {
    case .case1(let a):
      self.init(routeId: a.routeId, routeName: a.routeName, municipalityName: a.municipalityName, distanceM: a.distanceM,
                status: .approaching(truckId: a.truckId, truckName: a.truckName, etaMinutes: a.etaMinutes))
    case .case2(let a):
      self.init(routeId: a.routeId, routeName: a.routeName, municipalityName: a.municipalityName, distanceM: a.distanceM, status: .passed)
    case .case3(let a):
      self.init(routeId: a.routeId, routeName: a.routeName, municipalityName: a.municipalityName, distanceM: a.distanceM,
                status: .scheduled(nextPassAt: a.nextPassAt))
    case .case4(let a):
      self.init(routeId: a.routeId, routeName: a.routeName, municipalityName: a.municipalityName, distanceM: a.distanceM, status: .unscheduled)
    }
  }
}

extension IssueReport {
  init(_ dto: Components.Schemas.CitizenIssueReport) {
    self.init(
      id: dto.id,
      type: IssueType(rawValue: dto._type.rawValue)!,
      status: IssueStatus(rawValue: dto.status.rawValue)!,
      description: dto.description,
      point: LatLng(dto.lat, dto.lng),
      createdAt: dto.createdAt
    )
  }
}
