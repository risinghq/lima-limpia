import LimaKit
import MapLibre
import SwiftUI

/// The map under the panel: the selected route's line and stops, every truck on a route, and the
/// citizen's pickup point. A tap picks the pickup point while `picking`, and otherwise opens the
/// route of the truck tapped.
struct MapView: UIViewRepresentable {
  let positions: [TruckPosition]
  let route: RouteDetail?
  let pickup: LatLng?
  let approachingTruckIds: Set<String>
  let picking: Bool
  let bottomInset: CGFloat
  let onPick: @MainActor (LatLng) -> Void
  let onTruck: @MainActor (String) -> Void

  func makeCoordinator() -> MapCoordinator { MapCoordinator(self) }

  func makeUIView(context: Context) -> MLNMapView {
    // OpenFreeMap serves OpenStreetMap tiles with no key or quota. Positron is a quiet grey
    // base, so the route and the trucks carry the colour.
    let map = MLNMapView(frame: .zero, styleURL: URL(string: "https://tiles.openfreemap.org/styles/positron"))
    map.setCenter(CLLocationCoordinate2D(latitude: -12.0464, longitude: -77.0428), zoomLevel: 11, animated: false)
    map.isRotateEnabled = false
    map.isPitchEnabled = false
    map.automaticallyAdjustsContentInset = false
    map.delegate = context.coordinator

    let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(MapCoordinator.tapped(_:)))
    // The map's double-tap zoom wins over a single tap.
    for recognizer in map.gestureRecognizers ?? [] {
      if let other = recognizer as? UITapGestureRecognizer, other.numberOfTapsRequired == 2 {
        tap.require(toFail: other)
      }
    }
    map.addGestureRecognizer(tap)
    return map
  }

  func updateUIView(_ map: MLNMapView, context: Context) {
    context.coordinator.parent = self
    context.coordinator.render(map)
  }
}

@MainActor
final class MapCoordinator: NSObject {
  var parent: MapView
  private var sources: Sources?
  private var framed: Frame?

  private struct Sources {
    let route: MLNShapeSource
    let stops: MLNShapeSource
    let trucks: MLNShapeSource
    let pickup: MLNShapeSource
  }

  /// What the camera last framed. Truck ids, not positions, so a poll does not undo the
  /// user's panning.
  private struct Frame: Equatable {
    let path: [LatLng]?
    let pickup: LatLng?
    let trucks: Set<String>
    let inset: CGFloat
  }

  init(_ parent: MapView) {
    self.parent = parent
  }

  func render(_ map: MLNMapView) {
    guard let sources else { return }
    let route = parent.route
    sources.route.shape = Self.line(route?.path ?? [])
    sources.stops.shape = MLNShapeCollectionFeature(shapes: (route?.stops ?? []).map { Self.point($0.point) })
    sources.pickup.shape = MLNShapeCollectionFeature(shapes: parent.pickup.map { [Self.point($0)] } ?? [])
    sources.trucks.shape = MLNShapeCollectionFeature(shapes: parent.positions.map { position in
      let feature = Self.point(position.point)
      feature.attributes = [
        "routeId": position.routeId,
        "muted": route != nil && position.routeId != route?.route.id,
      ]
      return feature
    })
    reframe(map)
  }

  /// Frames the selected route; with none, the pickup point and the trucks heading to it.
  private func reframe(_ map: MLNMapView) {
    let frame = Frame(
      path: parent.route?.path,
      pickup: parent.pickup,
      trucks: parent.approachingTruckIds,
      inset: parent.bottomInset
    )
    guard frame != framed else { return }
    framed = frame
    let points: [LatLng] = if let path = frame.path {
      path
    } else if let pickup = frame.pickup {
      [pickup] + parent.positions.filter { frame.trucks.contains($0.truckId) }.map(\.point)
    } else {
      []
    }
    // The content inset keeps the centre above the panel; the edge padding comes on top of it.
    map.contentInset = UIEdgeInsets(top: map.safeAreaInsets.top, left: 0, bottom: frame.inset, right: 0)
    switch points.count {
    case 0:
      return
    case 1:
      map.setCenter(Self.coordinate(points[0]), zoomLevel: 15, animated: true)
    default:
      var coordinates = points.map(Self.coordinate)
      let padding = UIEdgeInsets(top: 48, left: 48, bottom: 48, right: 48)
      map.setVisibleCoordinates(&coordinates, count: UInt(coordinates.count), edgePadding: padding, animated: true)
    }
  }

  @objc func tapped(_ gesture: UITapGestureRecognizer) {
    guard gesture.state == .ended, let map = gesture.view as? MLNMapView else { return }
    let spot = gesture.location(in: map)
    if parent.picking {
      let coordinate = map.convert(spot, toCoordinateFrom: map)
      parent.onPick(LatLng(coordinate.latitude, coordinate.longitude))
      return
    }
    // A finger is wider than a truck disc, so the hit area is a 44 pt square.
    let area = CGRect(x: spot.x - 22, y: spot.y - 22, width: 44, height: 44)
    let hit = map.visibleFeatures(in: area, styleLayerIdentifiers: ["trucks-disc"]).first
    if let routeId = hit?.attribute(forKey: "routeId") as? String {
      parent.onTruck(routeId)
    }
  }

  private func addLayers(to style: MLNStyle) {
    let route = MLNShapeSource(identifier: "route", shape: nil, options: nil)
    let stops = MLNShapeSource(identifier: "stops", shape: nil, options: nil)
    let trucks = MLNShapeSource(identifier: "trucks", shape: nil, options: nil)
    let pickup = MLNShapeSource(identifier: "pickup", shape: nil, options: nil)
    [route, stops, trucks, pickup].forEach(style.addSource)

    let white = NSExpression(forConstantValue: UIColor.white)
    let brand = NSExpression(forConstantValue: Palette.brand)

    let casing = MLNLineStyleLayer(identifier: "route-casing", source: route)
    casing.lineColor = white
    casing.lineWidth = NSExpression(forConstantValue: 9)
    let line = MLNLineStyleLayer(identifier: "route-line", source: route)
    line.lineColor = brand
    line.lineWidth = NSExpression(forConstantValue: 5)
    for layer in [casing, line] {
      layer.lineCap = NSExpression(forConstantValue: "round")
      layer.lineJoin = NSExpression(forConstantValue: "round")
    }

    let stop = MLNCircleStyleLayer(identifier: "stops", source: stops)
    stop.circleRadius = NSExpression(forConstantValue: 3.5)
    stop.circleColor = white
    stop.circleStrokeColor = brand
    stop.circleStrokeWidth = NSExpression(forConstantValue: 2)

    let point = MLNCircleStyleLayer(identifier: "pickup", source: pickup)
    point.circleRadius = NSExpression(forConstantValue: 9)
    point.circleColor = NSExpression(forConstantValue: Palette.pickup)
    point.circleStrokeColor = white
    point.circleStrokeWidth = NSExpression(forConstantValue: 3)

    let disc = MLNCircleStyleLayer(identifier: "trucks-disc", source: trucks)
    disc.circleRadius = NSExpression(forConstantValue: 16)
    disc.circleColor = NSExpression(format: "TERNARY(muted == YES, %@, %@)", Palette.mutedTruck, Palette.brand)
    disc.circleStrokeColor = white
    disc.circleStrokeWidth = NSExpression(forConstantValue: 3)

    let icon = MLNSymbolStyleLayer(identifier: "trucks-icon", source: trucks)
    if let image = Self.truckImage() {
      style.setImage(image, forName: "truck")
      icon.iconImageName = NSExpression(forConstantValue: "truck")
      icon.iconAllowsOverlap = NSExpression(forConstantValue: true)
      icon.iconIgnoresPlacement = NSExpression(forConstantValue: true)
    }

    [casing, line, stop, point, disc, icon].forEach(style.addLayer)
    sources = Sources(route: route, stops: stops, trucks: trucks, pickup: pickup)
  }

  private static func truckImage() -> UIImage? {
    let config = UIImage.SymbolConfiguration(pointSize: 14, weight: .semibold)
    return UIImage(systemName: "truck.box.fill", withConfiguration: config)?
      .withTintColor(.white, renderingMode: .alwaysOriginal)
  }

  private static func coordinate(_ point: LatLng) -> CLLocationCoordinate2D {
    CLLocationCoordinate2D(latitude: point.lat, longitude: point.lng)
  }

  private static func point(_ at: LatLng) -> MLNPointFeature {
    let feature = MLNPointFeature()
    feature.coordinate = coordinate(at)
    return feature
  }

  private static func line(_ path: [LatLng]) -> MLNShape {
    guard path.count >= 2 else { return MLNShapeCollectionFeature(shapes: []) }
    var coordinates = path.map(coordinate)
    return MLNPolylineFeature(coordinates: &coordinates, count: UInt(coordinates.count))
  }
}

extension MapCoordinator: @preconcurrency MLNMapViewDelegate {
  func mapView(_ mapView: MLNMapView, didFinishLoading style: MLNStyle) {
    addLayers(to: style)
    render(mapView)
  }
}
