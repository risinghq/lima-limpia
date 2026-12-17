import LimaKit
import SwiftUI

/// The map tab: the live map behind a bottom panel that holds either the home list or one route.
struct MapScreen: View {
  @Environment(CitizenModel.self) private var citizen
  @State private var expanded = false
  @State private var drag: CGFloat = 0

  private let peek: CGFloat = 280

  var body: some View {
    @Bindable var citizen = citizen
    GeometryReader { geometry in
      let full = geometry.size.height * 0.88
      let height = min(max((expanded ? full : peek) - drag, peek * 0.6), full)
      ZStack(alignment: .bottom) {
        MapView(
          positions: citizen.positions,
          route: citizen.route,
          pickup: citizen.pickup,
          approachingTruckIds: citizen.approachingTruckIds,
          picking: citizen.picking,
          bottomInset: citizen.picking ? 0 : min(height, geometry.size.height * 0.6),
          onPick: citizen.pick,
          onTruck: citizen.selectRoute
        )
        .ignoresSafeArea(edges: .top)

        if citizen.picking {
          PickingBanner(onCancel: citizen.cancelPicking)
            .frame(maxHeight: .infinity, alignment: .top)
            .padding(.top, 8)
            .transition(.move(edge: .top).combined(with: .opacity))
        } else {
          panel(height: height, full: full)
            .transition(.move(edge: .bottom))
        }
      }
    }
    .animation(.spring(duration: 0.35, bounce: 0), value: citizen.picking)
    .toast($citizen.notice)
    .task { await citizen.poll() }
    .onChange(of: citizen.selectedId) { if citizen.selectedId != nil { expanded = false } }
  }

  private func panel(height: CGFloat, full: CGFloat) -> some View {
    VStack(spacing: 0) {
      Capsule()
        .fill(Palette.outlineVariant)
        .frame(width: 36, height: 4)
        .frame(maxWidth: .infinity, minHeight: 24)
        .contentShape(Rectangle())
        .onTapGesture { setExpanded(!expanded) }
        .gesture(
          DragGesture()
            .onChanged { drag = $0.translation.height }
            .onEnded { value in
              let target = (expanded ? full : peek) - value.predictedEndTranslation.height
              drag = 0
              setExpanded(target > (peek + full) / 2)
            }
        )
        .accessibilityLabel(expanded ? "Reducir panel" : "Ampliar panel")
        .accessibilityAddTraits(.isButton)

      TimelineView(.periodic(from: .now, by: 5)) { context in
        ScrollView {
          if let id = citizen.selectedId {
            RouteSheet(routeId: id, now: context.date)
          } else {
            HomeSheet(now: context.date, onSearch: { setExpanded(true) })
          }
        }
        .scrollDismissesKeyboard(.interactively)
      }
    }
    .frame(height: height, alignment: .top)
    .frame(maxWidth: .infinity)
    .background(
      Palette.background,
      in: UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28)
    )
    .shadow(color: .black.opacity(0.12), radius: 12, y: -2)
  }

  private func setExpanded(_ value: Bool) {
    withAnimation(.spring(duration: 0.35, bounce: 0)) { expanded = value }
  }
}

private struct PickingBanner: View {
  let onCancel: @MainActor () -> Void

  var body: some View {
    HStack(spacing: 12) {
      Text("Toca tu calle en el mapa").font(.subheadline.weight(.medium))
      Button("Cancelar", action: onCancel)
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(Palette.primaryContainer)
    }
    .padding(.leading, 20)
    .padding(.trailing, 12)
    .frame(minHeight: 44)
    .foregroundStyle(Palette.background)
    .background(Palette.onSurface, in: Capsule())
  }
}

/// The panel with no route open: the pickup card, then every route with a search box.
private struct HomeSheet: View {
  @Environment(CitizenModel.self) private var citizen
  let now: Date
  let onSearch: @MainActor () -> Void
  @State private var query = ""
  @FocusState private var searching: Bool

  var body: some View {
    let live = Set(citizen.positions.map(\.routeId))
    VStack(alignment: .leading, spacing: 0) {
      VStack(alignment: .leading, spacing: 2) {
        Text("Lima Limpia").font(.title2.weight(.semibold))
        Text(truckCount(citizen.positions.count))
          .font(.subheadline)
          .foregroundStyle(Palette.onSurfaceVariant)
        if citizen.stale {
          Text("Sin conexión. Lo que ves puede estar desactualizado.")
            .font(.subheadline)
            .foregroundStyle(Palette.error)
        }
      }
      .padding(.horizontal, 20)
      .padding(.bottom, 12)

      PickupCard(now: now).padding(.horizontal, 16)

      HStack(spacing: 8) {
        Image(systemName: "magnifyingglass").foregroundStyle(Palette.onSurfaceVariant)
        TextField("Buscar ruta o distrito", text: $query)
          .focused($searching)
          .submitLabel(.search)
          .autocorrectionDisabled()
      }
      .padding(.horizontal, 16)
      .frame(minHeight: 48)
      .background(Palette.surfaceHigh, in: Capsule())
      .padding(.horizontal, 16)
      .padding(.top, 16)
      .padding(.bottom, 4)
      .onChange(of: searching) { if searching { onSearch() } }

      let routes = filterRoutes(citizen.routes, query: query)
      if citizen.routes.isEmpty {
        if citizen.stale {
          Hint("No pudimos cargar las rutas.")
        } else {
          ProgressView().frame(maxWidth: .infinity).padding(24)
        }
      } else if routes.isEmpty {
        Hint("Ninguna ruta coincide con “\(query)”.")
      } else {
        LazyVStack(spacing: 0) {
          ForEach(routes) { route in
            RouteRow(route: route, live: live.contains(route.id)) { citizen.selectRoute(route.id) }
          }
        }
      }
    }
    .padding(.bottom, 16)
  }

  private func truckCount(_ count: Int) -> String {
    switch count {
    case 0: "Ningún camión en ruta ahora"
    case 1: "1 camión en ruta"
    default: "\(count) camiones en ruta"
    }
  }
}

/// Answers the main question first: when does the truck reach my street?
private struct PickupCard: View {
  @Environment(CitizenModel.self) private var citizen
  let now: Date

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      if citizen.pickup == nil {
        Text("¿Cuándo pasa el camión por tu casa?").font(.headline)
        Text("Marca tu calle y te decimos cuándo llega.").font(.subheadline)
        Button(action: citizen.locate) {
          if citizen.locating {
            ProgressView().tint(Palette.onPrimary)
          } else {
            Text("Usar mi ubicación")
          }
        }
        .buttonStyle(PrimaryButtonStyle())
        .disabled(citizen.locating)
        .padding(.top, 4)
        Button("Elegir en el mapa", action: citizen.startPicking)
          .buttonStyle(OutlinedButtonStyle())
      } else {
        HStack {
          Text("Tu recojo").font(.subheadline.weight(.medium))
          Spacer()
          Button("Cambiar", action: citizen.startPicking)
            .font(.subheadline.weight(.semibold))
            .frame(minHeight: 44)
        }
        if let arrivals = citizen.arrivals {
          if arrivals.isEmpty {
            Text("Ningún camión pasa a menos de 200 m de tu punto.").font(.subheadline)
          } else {
            ForEach(Array(arrivals.prefix(3).enumerated()), id: \.element.id) { index, arrival in
              if index > 0 { Divider() }
              Button { citizen.selectRoute(arrival.routeId) } label: {
                ArrivalLine(arrival: arrival, now: now, prominent: index == 0)
                  .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }
        } else {
          ProgressView().progressViewStyle(.linear).tint(Palette.primary)
        }
      }
    }
    .foregroundStyle(Palette.onPrimaryContainer)
    .padding(16)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(Palette.primaryContainer, in: RoundedRectangle(cornerRadius: 20))
  }
}

private struct RouteRow: View {
  let route: Route
  let live: Bool
  let action: @MainActor () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text(route.name).foregroundStyle(Palette.onSurface)
          Text("\(route.municipalityName) · \(Format.scheduleSummary(route.schedules))")
            .font(.subheadline)
            .foregroundStyle(Palette.onSurfaceVariant)
            .lineLimit(1)
        }
        Spacer(minLength: 8)
        if live { LiveBadge() }
      }
      .padding(.horizontal, 20)
      .padding(.vertical, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}
