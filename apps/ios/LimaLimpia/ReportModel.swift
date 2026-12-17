import Foundation
import LimaKit
import Observation
import UIKit

/// A photo ready to upload, with the image the form shows for it.
struct ReportPhoto {
  let jpeg: Data
  let preview: UIImage
}

/// The report form and the citizen's past reports.
@MainActor
@Observable
final class ReportModel {
  var draft = ReportDraft()
  private(set) var photo: ReportPhoto?
  private(set) var preparingPhoto = false
  private(set) var locating = false
  private(set) var sending = false
  /// Nil until loaded for the current account.
  private(set) var reports: [IssueReport]?
  private(set) var loadFailed = false
  private(set) var error: String?
  var notice: String?

  private let api: LimaApi
  private let locator: Locator
  private let account: AccountModel

  init(api: LimaApi, locator: Locator, account: AccountModel) {
    self.api = api
    self.locator = locator
    self.account = account
  }

  /// Follows the pickup saved on the map. With none, the report can only go where the citizen stands.
  func setPickup(_ pickup: LatLng?) {
    draft.pickup = pickup
    if pickup == nil { draft.place = .here }
  }

  func usePickup() {
    guard draft.pickup != nil else { return }
    draft.place = .pickup
    error = nil
  }

  func useHere() {
    guard !locating else { return }
    locating = true
    error = nil
    Task {
      defer { locating = false }
      do {
        draft.here = try await locator.locate()
        draft.place = .here
      } catch LocatorError.denied {
        error = "Sin permiso de ubicación. Usa tu punto de recojo o actívalo en Ajustes."
      } catch {
        self.error = "No pudimos ubicarte. Activa la ubicación e intenta de nuevo."
      }
    }
  }

  /// Loads the reports for a newly signed-in account, dropping the previous account's list.
  func reset() {
    reports = nil
    loadFailed = false
  }

  func load() async {
    error = nil
    do {
      reports = try await api.myIssues()
      loadFailed = false
    } catch {
      fail(error, fallback: "No pudimos cargar tus reportes.")
      loadFailed = reports == nil
    }
  }

  /// Shrinks the photo off the main actor. `loading` reads it from the picker, which can take a moment.
  func attachPhoto(loading: @escaping @Sendable () async throws -> Data?) {
    guard !preparingPhoto else { return }
    preparingPhoto = true
    error = nil
    Task {
      defer { preparingPhoto = false }
      let jpeg = await Task.detached(priority: .userInitiated) {
        (try? await loading()).flatMap(PhotoPrep.jpeg(from:))
      }.value
      guard let jpeg, let preview = UIImage(data: jpeg) else {
        error = Self.unreadablePhoto
        return
      }
      photo = ReportPhoto(jpeg: jpeg, preview: preview)
    }
  }

  func removePhoto() {
    photo = nil
  }

  func send() {
    guard !sending, !preparingPhoto, draft.problem == nil, let point = draft.point else { return }
    sending = true
    error = nil
    let type = draft.type
    let description = draft.description.trimmed
    let jpeg = photo?.jpeg
    Task {
      defer { sending = false }
      var photoUrl: String?
      if let jpeg {
        do {
          photoUrl = try await api.uploadPhoto(jpeg)
        } catch {
          // A 400 from the upload means the server could not read the JPEG.
          fail(error, fallback: Self.unreadablePhoto)
          return
        }
      }
      do {
        try await api.report(type, description: description.isEmpty ? nil : description, at: point, photoUrl: photoUrl)
        draft.type = .missedCollection
        draft.description = ""
        photo = nil
        notice = "Reporte enviado. Gracias por avisar."
        await load()
      } catch {
        fail(error, fallback: "No pudimos enviar tu reporte. Intenta de nuevo.")
      }
    }
  }

  private static let unreadablePhoto = "No pudimos leer la foto. Elige otra."

  private func fail(_ error: any Error, fallback: String) {
    let failure = Failure(error)
    self.error = failure.reportMessage(fallback: fallback)
    if failure.endsSession { account.end() }
  }
}
