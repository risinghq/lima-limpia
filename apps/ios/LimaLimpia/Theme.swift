import SwiftUI
import UIKit

/// The citizen palette, shared with the Android app. Each colour has a light and a dark value.
enum Palette {
  static let primary = dynamic(0x1B6B3A, 0x9CD4A9)
  static let onPrimary = dynamic(0xFFFFFF, 0x00391A)
  static let primaryContainer = dynamic(0xB7F0C4, 0x005228)
  static let onPrimaryContainer = dynamic(0x00210C, 0xB7F0C4)
  static let secondaryContainer = dynamic(0xD2E8D4, 0x384B3C)
  static let background = dynamic(0xF6FBF3, 0x0F1511)
  static let onSurface = dynamic(0x171D18, 0xDFE4DC)
  static let onSurfaceVariant = dynamic(0x414941, 0xC1C9BF)
  static let surfaceHigh = dynamic(0xE5EAE2, 0x262B26)
  static let outlineVariant = dynamic(0xC1C9BF, 0x414941)
  static let error = dynamic(0xBA1A1A, 0xFFB4AB)
  static let errorContainer = dynamic(0xFFDAD6, 0x93000A)
  static let onErrorContainer = dynamic(0x410002, 0xFFDAD6)

  /// The map draws on a light basemap in both themes, so its colours do not switch.
  static let brand = UIColor(hex: 0x1B6B3A)
  static let pickup = UIColor(hex: 0xE8730C)
  static let mutedTruck = UIColor(hex: 0x8A938C)

  static let inProgress = Color(UIColor(hex: 0xFFE08A))
  static let onInProgress = Color(UIColor(hex: 0x3D2E00))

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
