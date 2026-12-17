import Foundation
import HTTPTypes
import OpenAPIRuntime
import Testing
@testable import LimaKit

/// Answers every request with one canned response and remembers the last request.
private final class StubTransport: ClientTransport, @unchecked Sendable {
  let status: HTTPResponse.Status
  let json: String
  let headers: HTTPFields
  var request: HTTPRequest?
  var sent = Data()

  init(_ status: HTTPResponse.Status, _ json: String = "{}", headers: HTTPFields = [:]) {
    self.status = status
    self.json = json
    self.headers = headers
  }

  /// The last request body, decoded as a JSON object.
  var sentJSON: [String: Any] {
    (try? JSONSerialization.jsonObject(with: sent)) as? [String: Any] ?? [:]
  }

  func send(_ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String) async throws -> (HTTPResponse, HTTPBody?) {
    self.request = request
    sent = if let body { try await Data(collecting: body, upTo: 2_000_000) } else { Data() }
    var fields = headers
    fields[.contentType] = "application/json"
    return (HTTPResponse(status: status, headerFields: fields), HTTPBody(json))
  }
}

private func api(_ transport: StubTransport, token: String? = nil) -> LimaApi {
  LimaApi(baseURL: URL(string: "https://api.test")!, transport: transport, token: { token })
}

@Test func arrivalsDecodeEachStatus() async throws {
  let base = #""route_id":"r","route_name":"Ruta 4","municipality_name":"Miraflores","distance_m":80"#
  let transport = StubTransport(.ok, """
  {"data":[
    {\(base),"status":"approaching","truck_id":"t","truck_name":"Camión 2","eta_minutes":6},
    {\(base),"status":"passed"},
    {\(base),"status":"scheduled","next_pass_at":"2026-12-17T12:00:00.000Z"},
    {\(base),"status":"unscheduled"}
  ]}
  """)

  let statuses = try await api(transport).arrivals(at: LatLng(-12.1, -77.03)).map(\.status)

  #expect(statuses == [
    .approaching(truckId: "t", truckName: "Camión 2", etaMinutes: 6),
    .passed,
    .scheduled(nextPassAt: Date(timeIntervalSince1970: 1_797_508_800)),
    .unscheduled,
  ])
  #expect(transport.request?.path == "/api/public/arrivals?lat=-12.1&lng=-77.03")
}

@Test func signedInRequestsCarryTheBearerToken() async throws {
  let transport = StubTransport(.ok, #"{"data":[]}"#)

  _ = try await api(transport, token: "abc").myIssues()

  #expect(transport.request?.headerFields[.authorization] == "Bearer abc")
}

@Test func signInKeepsTheTokenFromTheResponseHeader() async throws {
  let transport = StubTransport(
    .ok,
    #"{"user":{"id":"u","name":"Rosa","email":"rosa@correo.pe","role":"citizen"}}"#,
    headers: [HTTPField.Name("set-auth-token")!: "tok"]
  )

  let session = try await api(transport).signIn(email: "rosa@correo.pe", password: "secreto123")

  #expect(session == Session(token: "tok", name: "Rosa", email: "rosa@correo.pe"))
}

@Test func aMissingRouteIsNilAndAnExpiredSessionIsA401() async throws {
  #expect(try await api(StubTransport(.notFound, #"{"error":"Not found"}"#)).route(id: "gone") == nil)

  await #expect(throws: ApiError(status: 401)) {
    try await api(StubTransport(.unauthorized, #"{"error":"Unauthorized"}"#)).myIssues()
  }
}

private struct OfflineTransport: ClientTransport {
  func send(_ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String) async throws -> (HTTPResponse, HTTPBody?) {
    throw URLError(.notConnectedToInternet)
  }
}

@Test func aDroppedConnectionReadsAsOffline() async {
  let api = LimaApi(baseURL: URL(string: "https://api.test")!, transport: OfflineTransport(), token: { nil })

  do {
    _ = try await api.signIn(email: "rosa@correo.pe", password: "secreto123")
    Issue.record("sign-in succeeded without a connection")
  } catch {
    #expect(Failure(error).authMessage(signingUp: false) == "Sin conexión. Revisa tu internet e intenta de nuevo.")
  }
}

@Test func failedCallsExplainThemselves() async {
  // The error bodies the API documents: Better Auth's for the auth routes, the app's own elsewhere.
  let appError = #"{"error":"x"}"#
  let authError = #"{"code":"X","message":"x"}"#
  func failure(_ status: HTTPResponse.Status, body: String = appError, _ call: (LimaApi) async throws -> Void) async -> Failure? {
    do {
      try await call(api(StubTransport(status, body), token: "abc"))
      return nil
    } catch {
      return Failure(error)
    }
  }
  let report: (LimaApi) async throws -> Void = { try await $0.report(.other, description: nil, at: LatLng(-12.1, -77.03)) }

  let forbidden = await failure(.forbidden, report)
  #expect(forbidden?.reportMessage(fallback: "") == "Esta cuenta no puede enviar reportes. Usa una cuenta de vecino.")
  #expect(forbidden?.endsSession == false)
  #expect(await failure(.unauthorized, report)?.endsSession == true)

  let taken = await failure(.unprocessableContent, body: authError) { _ = try await $0.signUp(name: "Rosa", email: "rosa@correo.pe", password: "secreto123") }
  #expect(taken?.authMessage(signingUp: true) == "Ya existe una cuenta con ese correo. Inicia sesión.")
  let wrong = await failure(.unauthorized, body: authError) { _ = try await $0.signIn(email: "rosa@correo.pe", password: "mal") }
  #expect(wrong?.authMessage(signingUp: false) == "Correo o contraseña incorrectos.")
}

@Test func aReportCarriesTheUploadedPhotoUrl() async throws {
  let upload = StubTransport(.created, #"{"data":{"id":"p1","url":"https://fotos.test/p1.jpg"}}"#)
  let jpeg = Data([0xFF, 0xD8, 0xFF, 0xD9])

  let url = try await api(upload, token: "abc").uploadPhoto(jpeg)

  #expect(url == "https://fotos.test/p1.jpg")
  #expect(upload.request?.headerFields[.contentType] == "image/jpeg")
  #expect(upload.sent == jpeg)

  let report = StubTransport(.created, #"{"data":{"message":"ok"}}"#)
  try await api(report, token: "abc").report(.other, description: nil, at: LatLng(-12.1, -77.03), photoUrl: url)
  #expect(report.sentJSON["photo_url"] as? String == url)
}

@Test func aPhotoTooLargeSaysSo() async {
  do {
    _ = try await api(StubTransport(.contentTooLarge, #"{"error":"Too large"}"#), token: "abc").uploadPhoto(Data([0xFF]))
    Issue.record("the upload succeeded on a 413")
  } catch {
    #expect(Failure(error).reportMessage(fallback: "") == "La foto pesa demasiado. Elige otra.")
  }
}

@Test func alertsRegisterTheDeviceAndItsHome() async throws {
  let ok = #"{"data":{"success":true}}"#
  let register = StubTransport(.ok, ok)
  try await api(register, token: "abc").registerPushToken("fcm-1")
  #expect(register.sentJSON["token"] as? String == "fcm-1")
  #expect(register.sentJSON["device_type"] as? String == "ios")

  let home = StubTransport(.ok, ok)
  try await api(home, token: "abc").updateHomeLocation(LatLng(-12.1, -77.03))
  #expect(home.request?.method == .put)
  #expect(home.sentJSON["lat"] as? Double == -12.1)

  let remove = StubTransport(.ok, ok)
  try await api(remove, token: "abc").removePushToken("fcm-1")
  #expect(remove.request?.method == .delete)
  #expect(remove.request?.path == "/api/citizen/push-token/fcm-1")
}
