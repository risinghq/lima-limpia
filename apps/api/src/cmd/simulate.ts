import { parseArgs } from 'node:util';

import { DriverClient, MAX_FIXES_PER_REQUEST } from '@/simulator/driver-client';
import { type Fix, planTrip } from '@/simulator/trip';

const KMH_PER_METRE_PER_SECOND = 3.6;
const MILLISECONDS_PER_SECOND = 1000;

const { values } = parseArgs({
  options: {
    'base-url': { type: 'string', default: 'http://localhost:4000/api' },
    email: { type: 'string', default: 'driver@example.com' },
    password: { type: 'string', default: 'password123' },
    'speed-kmh': { type: 'string', default: '20' },
    interval: { type: 'string', default: '10' },
    replay: { type: 'boolean', default: false },
    complete: { type: 'boolean', default: false },
  },
});

const speedMetresPerSecond = Number(values['speed-kmh']) / KMH_PER_METRE_PER_SECOND;
const intervalSeconds = Number(values.interval);
if (!(speedMetresPerSecond > 0) || !(intervalSeconds > 0)) {
  throw new Error('--speed-kmh and --interval must be positive numbers.');
}

const driver = await DriverClient.signIn(values['base-url'], values.email, values.password);
const route = await driver.currentRoute();
if (route.status === 'scheduled') {
  await driver.start(route.id);
}

// A replay backdates the whole trip so it ends now; the API stores a future fix at server time.
const draft = planTrip(route.stops, { speedMetresPerSecond, intervalSeconds, startAt: new Date() });
const durationMs = (draft.length - 1) * intervalSeconds * MILLISECONDS_PER_SECOND;
const fixes = values.replay
  ? planTrip(route.stops, { speedMetresPerSecond, intervalSeconds, startAt: new Date(Date.now() - durationMs) })
  : draft;

console.log(
  `${route.truck_name} on ${route.route_name}: ${fixes.length} fixes, ${durationMs / MILLISECONDS_PER_SECOND} s.`,
);

async function replay(points: Fix[]): Promise<void> {
  for (let index = 0; index < points.length; index += MAX_FIXES_PER_REQUEST) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- batches keep their order.
    await driver.sendLocations(points.slice(index, index + MAX_FIXES_PER_REQUEST));
  }
}

async function drive(points: Fix[]): Promise<void> {
  for (const [index, point] of points.entries()) {
    if (index > 0) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one fix per interval, like a phone.
      await Bun.sleep(intervalSeconds * MILLISECONDS_PER_SECOND);
    }
    // oxlint-disable-next-line eslint/no-await-in-loop -- each fix is sent when it is taken.
    await driver.sendLocations([{ ...point, recorded_at: new Date().toISOString() }]);
    console.log(`${index + 1}/${points.length} ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
  }
}

await (values.replay ? replay(fixes) : drive(fixes));

if (values.complete) {
  await driver.complete(route.id);
  console.log('Assignment completed.');
}
