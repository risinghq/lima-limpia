@file:OptIn(ExperimentalSerializationApi::class)

package sh.rising.limalimpia.core

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonClassDiscriminator

/**
 * When a truck reaches a point on one route, from GET /api/public/arrivals.
 * Written by hand: the generator turns the `status` oneOf into one class
 * with every field required.
 */
@Serializable
@JsonClassDiscriminator("status")
sealed interface Arrival {
  val routeId: String
  val routeName: String
  val municipalityName: String

  /** Distance from the point to the route path. */
  val distanceM: Int

  /** A truck on this route has not reached the point yet. */
  @Serializable
  @SerialName("approaching")
  data class Approaching(
    @SerialName("route_id") override val routeId: String,
    @SerialName("route_name") override val routeName: String,
    @SerialName("municipality_name") override val municipalityName: String,
    @SerialName("distance_m") override val distanceM: Int,
    @SerialName("truck_id") val truckId: String,
    @SerialName("truck_name") val truckName: String,
    @SerialName("eta_minutes") val etaMinutes: Int,
  ) : Arrival

  /** Today's truck already went past the point. */
  @Serializable
  @SerialName("passed")
  data class Passed(
    @SerialName("route_id") override val routeId: String,
    @SerialName("route_name") override val routeName: String,
    @SerialName("municipality_name") override val municipalityName: String,
    @SerialName("distance_m") override val distanceM: Int,
  ) : Arrival

  /** No truck is out; [nextPassAt] is the planned pass at the point, an ISO instant within a week. */
  @Serializable
  @SerialName("scheduled")
  data class Scheduled(
    @SerialName("route_id") override val routeId: String,
    @SerialName("route_name") override val routeName: String,
    @SerialName("municipality_name") override val municipalityName: String,
    @SerialName("distance_m") override val distanceM: Int,
    @SerialName("next_pass_at") val nextPassAt: String,
  ) : Arrival

  /** The route has no schedule. */
  @Serializable
  @SerialName("unscheduled")
  data class Unscheduled(
    @SerialName("route_id") override val routeId: String,
    @SerialName("route_name") override val routeName: String,
    @SerialName("municipality_name") override val municipalityName: String,
    @SerialName("distance_m") override val distanceM: Int,
  ) : Arrival
}

@Serializable
internal data class ArrivalsResponse(val data: List<Arrival>)
