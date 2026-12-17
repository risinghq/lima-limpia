import LimaKit
import SwiftUI

@main
struct LimaLimpiaApp: App {
  @State private var app = AppState()

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(app.citizen)
        .environment(app.account)
        .environment(app.report)
        .environment(app.quiz)
        .tint(Palette.primary)
    }
  }
}

/// Builds the services once and wires each model to the ones it needs.
@MainActor
final class AppState {
  let citizen: CitizenModel
  let account: AccountModel
  let report: ReportModel
  let quiz = QuizModel()

  init() {
    let sessions = SessionStore()
    let api = LimaApi(baseURL: Self.apiBaseURL, token: sessions.tokenReader)
    let locator = Locator()
    citizen = CitizenModel(api: api, locator: locator)
    account = AccountModel(api: api, store: sessions)
    report = ReportModel(api: api, locator: locator, account: account)
  }

  /// A debug build reads `LIMA_API_URL` from the scheme's environment, so the simulator can
  /// call a local API. ATS lets plain http through to localhost and bare IP addresses.
  private static var apiBaseURL: URL {
    #if DEBUG
      if let value = ProcessInfo.processInfo.environment["LIMA_API_URL"], let url = URL(string: value) {
        return url
      }
    #endif
    return LimaApi.production
  }
}

struct RootView: View {
  @Environment(QuizModel.self) private var quiz
  @State private var quizOpen = false

  var body: some View {
    TabView {
      MapScreen()
        .tabItem { Label("Mapa", systemImage: "map") }
      ReportScreen()
        .tabItem { Label("Reportar", systemImage: "flag") }
      ProfileScreen(onQuiz: {
        quiz.restart()
        quizOpen = true
      })
      .tabItem { Label("Perfil", systemImage: "person") }
    }
    .fullScreenCover(isPresented: $quizOpen) {
      QuizScreen(onClose: { quizOpen = false })
    }
  }
}
