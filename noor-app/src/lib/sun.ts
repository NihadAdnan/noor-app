const RAD = Math.PI / 180;
const MINUTE = 60_000;
const wrap180 = (deg: number) => ((deg % 360) + 540) % 360 - 180;

export interface SunPosition {
  /** Degrees clockwise from true north */
  azimuth: number;
  /** Degrees above the horizon, negative at night */
  altitude: number;
}

/** Where the sun is in the sky (Astronomical Almanac low-precision formula, good to a small fraction of a degree). */
export function getSunPosition(date: Date, lat: number, lng: number): SunPosition {
  const n = date.getTime() / 86_400_000 + 2440587.5 - 2451545;
  const g = (357.528 + 0.9856003 * n) * RAD;
  const lambda = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda));
  const sidereal = (18.697374558 + 24.06570982441908 * n) * 15;
  const h = (sidereal + lng) * RAD - ra;
  const phi = lat * RAD;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h)) / RAD;
  const azimuth = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(h)) / RAD;
  return { azimuth: (azimuth + 360) % 360, altitude };
}

export interface SunQiblaMoment {
  time: Date;
  /** The sun itself stands over the Qibla, or shadows fall towards it */
  by: 'sun' | 'shadow';
}

/** The next time within 24 hours when the sun, or the shadows it casts, line up with a direction. */
export function nextSunAlignment(from: Date, lat: number, lng: number, bearing: number): SunQiblaMoment | null {
  const start = Math.ceil(from.getTime() / MINUTE) * MINUTE;
  let prev: number | null = null;
  for (let i = 0; i <= 1440; i++) {
    const time = new Date(start + i * MINUTE);
    const { azimuth, altitude } = getSunPosition(time, lat, lng);
    // Too low is hidden by buildings, nearly overhead gives no usable direction
    if (altitude < 5 || altitude > 75) {
      prev = null;
      continue;
    }
    const off = wrap180(azimuth - bearing);
    if (prev !== null) {
      if (Math.abs(off) < 90 && prev * off <= 0) return { time, by: 'sun' };
      if (Math.abs(off) > 90 && prev * off < 0) return { time, by: 'shadow' };
    }
    prev = off;
  }
  return null;
}
