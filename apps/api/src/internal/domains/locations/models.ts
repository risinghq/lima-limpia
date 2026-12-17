export interface Location {
  lat: number;
  lng: number;
}

/** One position the driver's phone recorded, with the time the device took it. */
export interface LocationFix extends Location {
  speed?: number;
  heading?: number;
  recorded_at: string;
}

export interface TruckStatusResponse {
  status: 'LOCATION_NOT_SET' | 'NEARBY' | 'ON_THE_WAY' | 'NOT_SCHEDULED';
  message?: string;
  etaMinutes?: number;
  truck?: string;
}
