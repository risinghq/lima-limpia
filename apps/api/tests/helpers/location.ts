interface Fix {
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  recorded_at?: string;
}

/** The body of POST /driver/location. A fix without a time was taken now. */
export function locationBatch(...fixes: Fix[]) {
  return { points: fixes.map((fix) => ({ recorded_at: new Date().toISOString(), ...fix })) };
}
