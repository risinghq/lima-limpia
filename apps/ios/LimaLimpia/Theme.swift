import SwiftUI
import UIKit

/// The web tokens in apps/web/src/app/globals.css as sRGB. Each colour has a light and a dark value.
enum Palette {
  static let primary = dynamic(0x1F53B8, 0x87B1FD)
  static let onPrimary = dynamic(0xFCFCF9, 0x060F21)
  static let primaryContainer = dynamic(0xD6E5FF, 0x1A3363)
  static let onPrimaryContainer = dynamic(0x0A2559, 0xD0DFF9)
  static let secondaryContainer = dynamic(0xDCE5F6, 0x232E42)
  static let background = dynamic(0xF6F4EF, 0x0D0C09)
  static let onSurface = dynamic(0x1C1B14, 0xF0EEEA)
  static let onSurfaceVariant = dynamic(0x5A584F, 0xA19E96)
  static let surfaceHigh = dynamic(0xE5E3DC, 0x1D1C18)
  static let outlineVariant = dynamic(0xD3D1CA, 0x2F2E29)
  static let error = dynamic(0xC92F33, 0xEA6A64)
  static let errorContainer = dynamic(0xFFDEDB, 0x65201E)
  static let onErrorContainer = dynamic(0x551112, 0xFEDBD7)
  static let inProgress = dynamic(0xFAE2B0, 0x3B2B0D)
  static let onInProgress = dynamic(0x513308, 0xF7DBA1)

  /// The map draws on a light basemap in both themes, so its colours do not switch.
  static let brand = UIColor(hex: 0x1F53B8)
  static let pickup = UIColor(hex: 0xA06604)
  static let mutedTruck = UIColor(hex: 0x7C9EDD)

  private static func dynamic(_ light: UInt32, _ dark: UInt32) -> Color {
    Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
  }
}

extension UIColor {
  convenience init(hex: UInt32) {
    self.init(
      red: CGFloat((hex >> 16) & 0xFF) / 255,
      green: CGFloat((hex >> 8) & 0xFF) / 255,
      blue: CGFloat(hex & 0xFF) / 255,
      alpha: 1
    )
  }
}

/// A full-width filled button in the brand colour.
struct PrimaryButtonStyle: ButtonStyle {
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.body.weight(.semibold))
      .frame(maxWidth: .infinity, minHeight: 48)
      .foregroundStyle(Palette.onPrimary)
      .background(enabled ? Palette.primary : Palette.onSurfaceVariant.opacity(0.4), in: Capsule())
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
  }
}

/// A full-width outlined button for the secondary action next to a primary one.
struct OutlinedButtonStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.body.weight(.semibold))
      .frame(maxWidth: .infinity, minHeight: 48)
      .foregroundStyle(Palette.primary)
      .overlay(Capsule().stroke(Palette.outlineVariant, lineWidth: 1))
      .contentShape(Capsule())
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
  }
}

/// A selectable capsule, like Material's filter chip.
struct Chip: View {
  let label: String
  let selected: Bool
  var enabled = true
  let action: @MainActor () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        if selected { Image(systemName: "checkmark").font(.caption.weight(.bold)) }
        Text(label)
      }
      .font(.subheadline.weight(.medium))
      .padding(.horizontal, 14)
      .frame(minHeight: 36)
      .foregroundStyle(selected ? Palette.onPrimaryContainer : Palette.onSurface)
      .background(selected ? Palette.secondaryContainer : Color.clear, in: Capsule())
      .overlay(Capsule().stroke(selected ? Color.clear : Palette.outlineVariant, lineWidth: 1))
    }
    .buttonStyle(.plain)
    .disabled(!enabled)
    .opacity(enabled ? 1 : 0.4)
    .accessibilityAddTraits(selected ? .isSelected : [])
  }
}

/// "En ruta": the route has a truck on it now.
struct LiveBadge: View {
  var body: some View {
    Text("En ruta")
      .font(.caption.weight(.semibold))
      .padding(.horizontal, 10)
      .padding(.vertical, 4)
      .foregroundStyle(Palette.onPrimary)
      .background(Palette.primary, in: Capsule())
  }
}

/// A muted line in a list: loading, empty or failed.
struct Hint: View {
  let text: String

  init(_ text: String) { self.text = text }

  var body: some View {
    Text(text)
      .font(.subheadline)
      .foregroundStyle(Palette.onSurfaceVariant)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 20)
      .padding(.vertical, 16)
  }
}

/// A short message that slides in at the bottom and leaves on its own.
struct Toast: ViewModifier {
  @Binding var message: String?

  func body(content: Content) -> some View {
    content.overlay(alignment: .bottom) {
      if let message {
        Text(message)
          .font(.subheadline)
          .foregroundStyle(Color(UIColor.systemBackground))
          .padding(.horizontal, 16)
          .padding(.vertical, 12)
          .background(Color(UIColor.label).opacity(0.9), in: RoundedRectangle(cornerRadius: 12))
          .padding(16)
          .transition(.move(edge: .bottom).combined(with: .opacity))
          .task(id: message) {
            try? await Task.sleep(for: .seconds(4))
            withAnimation(.easeOut(duration: 0.2)) { self.message = nil }
          }
          .accessibilityAddTraits(.updatesFrequently)
      }
    }
    .animation(.spring(duration: 0.3, bounce: 0), value: message)
  }
}

extension View {
  func toast(_ message: Binding<String?>) -> some View { modifier(Toast(message: message)) }
}
