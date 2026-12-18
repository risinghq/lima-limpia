package sh.rising.limalimpia.citizen.ui

import android.content.Context
import android.view.Gravity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.toBitmap
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import org.maplibre.android.camera.CameraPosition
import org.maplibre.android.camera.CameraUpdateFactory
import org.maplibre.android.geometry.LatLng
import org.maplibre.android.geometry.LatLngBounds
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import org.maplibre.android.maps.Style
import org.maplibre.android.style.expressions.Expression
import org.maplibre.android.style.layers.CircleLayer
import org.maplibre.android.style.layers.LineLayer
import org.maplibre.android.style.layers.Property
import org.maplibre.android.style.layers.PropertyFactory.circleColor
import org.maplibre.android.style.layers.PropertyFactory.circleRadius
import org.maplibre.android.style.layers.PropertyFactory.circleStrokeColor
import org.maplibre.android.style.layers.PropertyFactory.circleStrokeWidth
import org.maplibre.android.style.layers.PropertyFactory.iconAllowOverlap
import org.maplibre.android.style.layers.PropertyFactory.iconIgnorePlacement
import org.maplibre.android.style.layers.PropertyFactory.iconImage
import org.maplibre.android.style.layers.PropertyFactory.lineCap
import org.maplibre.android.style.layers.PropertyFactory.lineColor
import org.maplibre.android.style.layers.PropertyFactory.lineJoin
import org.maplibre.android.style.layers.PropertyFactory.lineWidth
import org.maplibre.android.style.layers.SymbolLayer
import org.maplibre.android.style.sources.GeoJsonSource
import org.maplibre.geojson.Feature
import org.maplibre.geojson.FeatureCollection
import org.maplibre.geojson.LineString
import org.maplibre.geojson.Point
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.citizen.R
import sh.rising.limalimpia.core.model.PublicPosition
import sh.rising.limalimpia.core.model.PublicRouteDetail

// OpenFreeMap serves OpenStreetMap tiles with no key or quota. Positron is
// a quiet grey base, so the route and the trucks carry the colour.
private const val STYLE_URL = "https://tiles.openfreemap.org/styles/positron"
private val LIMA_CENTER = LatLng(-12.0464, -77.0428)

private const val ROUTE = "route"
private const val STOPS = "stops"
private const val TRUCKS = "trucks"
private const val PICKUP = "pickup"
private const val TRUCK_ICON = "truck"

private val PickupColor = Color(0xFFA06604)
private val MutedColor = Color(0xFF7C9EDD)

/**
 * The map under the sheet: the selected route's line and stops, every truck
 * on a route, and the citizen's pickup point. A tap picks the pickup point
 * while [picking], and otherwise opens the route of the truck tapped.
 */
@Composable
fun CitizenMap(
  positions: List<PublicPosition>,
  route: PublicRouteDetail?,
  pickup: GeoPoint?,
  approachingTruckIds: Set<String>,
  picking: Boolean,
  routeColor: Color,
  topInset: Dp,
  bottomInset: Dp,
  onPick: (GeoPoint) -> Unit,
  onTruck: (routeId: String) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val density = LocalDensity.current
  val mapView = remember { MapView(context).apply { onCreate(null) } }
  var ready by remember { mutableStateOf<Pair<MapLibreMap, Style>?>(null) }
  val currentPicking by rememberUpdatedState(picking)
  val currentOnPick by rememberUpdatedState(onPick)
  val currentOnTruck by rememberUpdatedState(onTruck)
  val topPx = with(density) { topInset.roundToPx() }
  val bottomPx = with(density) { bottomInset.roundToPx() }

  MapViewLifecycle(mapView)

  LaunchedEffect(mapView) {
    mapView.getMapAsync { map ->
      map.cameraPosition = CameraPosition.Builder().target(LIMA_CENTER).zoom(11.0).build()
      map.uiSettings.apply {
        setRotateGesturesEnabled(false)
        setTiltGesturesEnabled(false)
        // The sheet covers the bottom of the map, so the credits move up.
        setAttributionGravity(Gravity.TOP or Gravity.END)
        setLogoGravity(Gravity.TOP or Gravity.START)
      }
      map.addOnMapClickListener { latLng ->
        if (currentPicking) {
          currentOnPick(GeoPoint(latLng.latitude, latLng.longitude))
          return@addOnMapClickListener true
        }
        val tapped = map.queryRenderedFeatures(map.projection.toScreenLocation(latLng), TRUCKS)
        val routeId = tapped.firstOrNull()?.getStringProperty("route_id") ?: return@addOnMapClickListener false
        currentOnTruck(routeId)
        true
      }
      map.setStyle(Style.Builder().fromUri(STYLE_URL)) { style ->
        addLayers(context, style, routeColor)
        ready = map to style
      }
    }
  }

  val (map, style) = ready ?: (null to null)

  // The status bar inset arrives after the first frame, so the margins follow it.
  LaunchedEffect(map, topPx) {
    map ?: return@LaunchedEffect
    val gap = with(density) { 8.dp.roundToPx() }
    map.uiSettings.apply {
      setAttributionMargins(0, topPx + gap, gap * 2, 0)
      setLogoMargins(gap * 2, topPx + gap, 0, 0)
    }
  }

  LaunchedEffect(style, route) {
    style ?: return@LaunchedEffect
    val path = route?.path.orEmpty().map { Point.fromLngLat(it.lng, it.lat) }
    val line = if (path.size >= 2) listOf(Feature.fromGeometry(LineString.fromLngLats(path))) else emptyList()
    style.source(ROUTE).setGeoJson(FeatureCollection.fromFeatures(line))
    val stops = route?.stops.orEmpty().map { Feature.fromGeometry(Point.fromLngLat(it.lng, it.lat)) }
    style.source(STOPS).setGeoJson(FeatureCollection.fromFeatures(stops))
  }

  LaunchedEffect(style, positions, route?.id) {
    style ?: return@LaunchedEffect
    val trucks = positions.map { position ->
      Feature.fromGeometry(Point.fromLngLat(position.lng, position.lat)).apply {
        addStringProperty("route_id", position.routeId)
        val muted = route != null && position.routeId != route.id
        addStringProperty("color", colorString(if (muted) MutedColor else routeColor))
      }
    }
    style.source(TRUCKS).setGeoJson(FeatureCollection.fromFeatures(trucks))
  }

  LaunchedEffect(style, pickup) {
    style ?: return@LaunchedEffect
    val point = pickup?.let { listOf(Feature.fromGeometry(Point.fromLngLat(it.lng, it.lat))) }.orEmpty()
    style.source(PICKUP).setGeoJson(FeatureCollection.fromFeatures(point))
  }

  // Frame the selected route; with none, the pickup point and the trucks
  // heading to it. Keyed on the truck ids, not their positions, so a poll
  // does not undo the user's panning; a settled sheet reframes.
  LaunchedEffect(map, route?.path, pickup, approachingTruckIds, bottomPx) {
    map ?: return@LaunchedEffect
    val frame = when {
      route != null -> route.path.map { LatLng(it.lat, it.lng) }
      pickup != null -> listOf(LatLng(pickup.lat, pickup.lng)) +
        positions.filter { it.truckId in approachingTruckIds }.map { LatLng(it.lat, it.lng) }
      else -> emptyList()
    }
    when (frame.size) {
      0 -> Unit
      1 -> map.animateCamera(CameraUpdateFactory.newLatLngZoom(frame.single(), 15.0))
      else -> {
        val bounds = LatLngBounds.Builder().includes(frame).build()
        map.animateCamera(CameraUpdateFactory.newLatLngBounds(bounds, 64, topPx + 64, 64, bottomPx + 64))
      }
    }
  }

  AndroidView(factory = { mapView }, modifier = modifier)
}

// MapView needs every lifecycle call from its host; the activity owns that lifecycle.
@Composable
private fun MapViewLifecycle(mapView: MapView) {
  val lifecycle = LocalLifecycleOwner.current.lifecycle
  DisposableEffect(lifecycle, mapView) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_START -> mapView.onStart()
        Lifecycle.Event.ON_RESUME -> mapView.onResume()
        Lifecycle.Event.ON_PAUSE -> mapView.onPause()
        Lifecycle.Event.ON_STOP -> mapView.onStop()
        else -> Unit
      }
    }
    lifecycle.addObserver(observer)
    onDispose {
      lifecycle.removeObserver(observer)
      if (lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) mapView.onPause()
      if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) mapView.onStop()
      mapView.onDestroy()
    }
  }
}

private fun addLayers(context: Context, style: Style, routeColor: Color) {
  val empty = FeatureCollection.fromFeatures(emptyList())
  listOf(ROUTE, STOPS, TRUCKS, PICKUP).forEach { style.addSource(GeoJsonSource(it, empty)) }
  ContextCompat.getDrawable(context, R.drawable.ic_truck)?.let { style.addImage(TRUCK_ICON, it.toBitmap()) }

  val brand = routeColor.toArgb()
  style.addLayer(
    LineLayer("route-casing", ROUTE).withProperties(
      lineColor(android.graphics.Color.WHITE),
      lineWidth(9f),
      lineCap(Property.LINE_CAP_ROUND),
      lineJoin(Property.LINE_JOIN_ROUND),
    ),
  )
  style.addLayer(
    LineLayer("route-line", ROUTE).withProperties(
      lineColor(brand),
      lineWidth(5f),
      lineCap(Property.LINE_CAP_ROUND),
      lineJoin(Property.LINE_JOIN_ROUND),
    ),
  )
  style.addLayer(
    CircleLayer("stops", STOPS).withProperties(
      circleRadius(3.5f),
      circleColor(android.graphics.Color.WHITE),
      circleStrokeColor(brand),
      circleStrokeWidth(2f),
    ),
  )
  style.addLayer(
    CircleLayer("pickup", PICKUP).withProperties(
      circleRadius(9f),
      circleColor(PickupColor.toArgb()),
      circleStrokeColor(android.graphics.Color.WHITE),
      circleStrokeWidth(3f),
    ),
  )
  style.addLayer(
    CircleLayer("trucks-disc", TRUCKS).withProperties(
      circleRadius(16f),
      circleColor(Expression.get("color")),
      circleStrokeColor(android.graphics.Color.WHITE),
      circleStrokeWidth(3f),
    ),
  )
  style.addLayer(
    SymbolLayer(TRUCKS, TRUCKS).withProperties(
      iconImage(TRUCK_ICON),
      iconAllowOverlap(true),
      iconIgnorePlacement(true),
    ),
  )
}

private fun Style.source(id: String): GeoJsonSource = getSourceAs(id)!!

private fun colorString(color: Color): String = "#%06X".format(color.toArgb() and 0xFFFFFF)
