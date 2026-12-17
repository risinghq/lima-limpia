import LimaKit
import SwiftUI

/// The report form and the citizen's past reports. Both need an account.
struct ReportScreen: View {
  @Environment(AccountModel.self) private var account
  @Environment(CitizenModel.self) private var citizen
  @Environment(ReportModel.self) private var model

  var body: some View {
    @Bindable var model = model
    NavigationStack {
      ScrollView {
        if let session = account.session {
          ReportContent()
            .task(id: session.token) {
              model.reset()
              await model.load()
            }
        } else {
          AuthForm(reason: "Para avisar a la municipalidad de un problema necesitas una cuenta. Así podemos seguir tu reporte.")
        }
      }
      .scrollDismissesKeyboard(.interactively)
      .background(Palette.background)
      .navigationTitle("Reportar")
      .toast($model.notice)
    }
    .onChange(of: citizen.pickup, initial: true) { model.setPickup(citizen.pickup) }
  }
}

private struct ReportContent: View {
  @Environment(ReportModel.self) private var model
  @FocusState private var editing: Bool

  var body: some View {
    @Bindable var model = model
    let draft = model.draft
    VStack(alignment: .leading, spacing: 12) {
      Text("¿Qué pasó?").font(.headline)
      HStack(spacing: 8) {
        ForEach(IssueType.allCases, id: \.self) { type in
          Chip(label: type.label, selected: draft.type == type) { model.draft.type = type }
        }
      }
      LabeledField(
        label: draft.type == .other ? "Cuéntanos qué pasó" : "Detalles (opcional)",
        error: draft.description.count > ReportDraft.maxDescription ? "Usa como máximo \(ReportDraft.maxDescription) caracteres." : nil,
        helper: "\(draft.description.count)/\(ReportDraft.maxDescription)"
      ) {
        TextField("", text: $model.draft.description, axis: .vertical)
          .lineLimit(3...6)
          .focused($editing)
          .padding(.vertical, 12)
      }

      Text("¿Dónde?").font(.headline).padding(.top, 4)
      HStack(spacing: 8) {
        Chip(label: "Mi punto de recojo", selected: draft.place == .pickup, enabled: draft.pickup != nil) { model.usePickup() }
        Chip(label: model.locating ? "Ubicando..." : "Dónde estoy ahora", selected: draft.place == .here) { model.useHere() }
      }
      if draft.pickup == nil {
        Text("Marca tu punto de recojo en el Mapa para usarlo aquí.")
          .font(.caption)
          .foregroundStyle(Palette.onSurfaceVariant)
      }

      if let error = model.error {
        Label(error, systemImage: "exclamationmark.circle")
          .font(.subheadline)
          .foregroundStyle(Palette.error)
      }
      Button {
        editing = false
        model.send()
      } label: {
        if model.sending {
          ProgressView().tint(Palette.onPrimary)
        } else {
          Text("Enviar reporte")
        }
      }
      .buttonStyle(PrimaryButtonStyle())
      .disabled(model.sending || model.locating || draft.problem != nil)
      // The hint shows only once the citizen has started, so an empty form does not open on an error.
      if let problem = draft.problem, !model.locating, !draft.description.isEmpty || draft.place == .here {
        Text(problem)
          .font(.caption)
          .foregroundStyle(Palette.onSurfaceVariant)
      }
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 8)

    Divider().padding(.top, 8)
    Text("Mis reportes")
      .font(.headline)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 16)
      .padding(.top, 16)
      .padding(.bottom, 4)
    if let reports = model.reports {
      if reports.isEmpty {
        Hint("Aún no enviaste reportes.")
      } else {
        LazyVStack(spacing: 0) {
          ForEach(reports) { ReportRow(report: $0) }
        }
      }
    } else {
      Hint(model.loadFailed ? "No pudimos cargar tus reportes." : "Cargando...")
    }
    Spacer(minLength: 16)
  }
}

private struct ReportRow: View {
  let report: IssueReport

  var body: some View {
    HStack(alignment: .top, spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        Text(report.type.label).font(.body.weight(.medium))
        if let description = report.description {
          Text(description).font(.subheadline).lineLimit(2)
        }
        Text(Format.dateAndTime(report.createdAt))
          .font(.caption)
          .foregroundStyle(Palette.onSurfaceVariant)
      }
      Spacer()
      StatusBadge(status: report.status)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
    .accessibilityElement(children: .combine)
  }
}

private struct StatusBadge: View {
  let status: IssueStatus

  var body: some View {
    let (background, foreground): (Color, Color) = switch status {
    case .open: (Palette.secondaryContainer, Palette.onSurface)
    case .inProgress: (Palette.inProgress, Palette.onInProgress)
    case .resolved: (Palette.primary, Palette.onPrimary)
    }
    Text(status.label)
      .font(.caption.weight(.medium))
      .padding(.horizontal, 10)
      .padding(.vertical, 4)
      .foregroundStyle(foreground)
      .background(background, in: Capsule())
  }
}
