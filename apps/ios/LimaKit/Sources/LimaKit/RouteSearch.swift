import Foundation

/// Routes whose name and district contain every word of `query`, ignoring case and accents.
/// A blank query keeps every route.
public func filterRoutes(_ routes: [Route], query: String) -> [Route] {
  let words = fold(query).split(separator: " ")
  if words.isEmpty { return routes }
  return routes.filter { route in
    let text = fold("\(route.name) \(route.municipalityName)")
    return words.allSatisfy { text.contains($0) }
  }
}

private func fold(_ text: String) -> String {
  text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).lowercased()
}
