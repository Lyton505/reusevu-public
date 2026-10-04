/**
 * Distance To Campus
 *
 * Housing is ranked by how far it is from Rand Dining Hall, the middle of
 * main campus. Walking time is estimated from straight-line distance rather
 * than a routing API: posts are only precise to a building at best, so a
 * routed path would add cost without adding accuracy.
 */

import type { HousingDistanceSource } from '@reusevu/shared-types';
import type { HousingTravelMode } from '../services/housingPrompt.js';

/**
 * Rand Hall, from OpenStreetMap (way 1465205768).
 */
export const RAND_DINING_HALL = {
    lat: 36.1464702,
    lng: -86.8030907,
} as const;

/**
 * Streets add length over a straight line; 1.3 is a common urban grid factor.
 */
export const WALK_DETOUR_FACTOR = 1.3;

/**
 * Walking pace in meters per minute (about 3 mph).
 */
export const WALK_METERS_PER_MINUTE = 80;

/**
 * Rough walking minutes per stated minute of other travel, used only when a
 * post gives a drive, bus, or bike time and no place to geocode. Nashville
 * city driving near campus covers about a quarter mile a minute.
 */
const WALK_MINUTES_PER_TRAVEL_MINUTE: Record<HousingTravelMode, number> = {
    walk: 1,
    bike: 3,
    drive: 4,
    bus: 2.5,
};

/**
 * Geocoded results further than this from Rand are treated as mismatches,
 * such as a street of the same name in another city.
 */
export const MAX_PLAUSIBLE_KM_FROM_RAND = 60;

const EARTH_RADIUS_KM = 6371;
const KM_PER_MILE = 1.609344;

export interface LatLng {
    lat: number;
    lng: number;
}

export interface CampusDistance {
    walk_minutes_to_rand: number | null;
    miles_to_rand: number | null;
    distance_source: HousingDistanceSource | null;
    /**
     * Walking minutes used for sorting by closeness. Equals the walking time
     * when known, otherwise an estimate from a stated drive or bus time.
     */
    sort_minutes: number | null;
}

/**
 * Converts degrees to radians.
 *
 * @param {number} degrees - Angle in degrees.
 * @returns {number} Angle in radians.
 */
function toRadians(degrees: number): number {
    return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance between two points.
 *
 * @param {LatLng} a - First point.
 * @param {LatLng} b - Second point.
 * @returns {number} Distance in kilometers.
 */
export function haversineKm(a: LatLng, b: LatLng): number {
    const dLat = toRadians(b.lat - a.lat);
    const dLng = toRadians(b.lng - a.lng);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(a.lat)) *
            Math.cos(toRadians(b.lat)) *
            Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Compass direction from Rand to a point, used to place a listing on the
 * platform's walking map.
 *
 * @param {LatLng} point - The listing's location.
 * @returns {number} Initial bearing in whole degrees clockwise from north,
 *   from 0 to 359.
 */
export function bearingFromRand(point: LatLng): number {
    const lat1 = toRadians(RAND_DINING_HALL.lat);
    const lat2 = toRadians(point.lat);
    const dLng = toRadians(point.lng - RAND_DINING_HALL.lng);
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x =
        Math.cos(lat1) * Math.sin(lat2) -
        Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    const degrees = (Math.atan2(y, x) * 180) / Math.PI;
    return Math.round((degrees + 360) % 360) % 360;
}

/**
 * Works out how far a listing is from Rand.
 *
 * A geocoded point wins over the poster's claim, since posters measure to
 * different landmarks (the gym, Peabody, VUMC). Without a point, a stated
 * walking time is used as is; a stated drive or bus time only feeds the sort
 * key, because turning it into a displayed walking time would overstate how
 * precise it is.
 *
 * @param {LatLng | null} point - Geocoded location of the listing.
 * @param {number | null} statedMinutes - Poster's stated travel minutes.
 * @param {HousingTravelMode | null} statedMode - How the poster travels.
 * @returns {CampusDistance} Walking time, miles, and where they came from.
 */
export function computeCampusDistance(
    point: LatLng | null,
    statedMinutes: number | null,
    statedMode: HousingTravelMode | null
): CampusDistance {
    if (point) {
        const km = haversineKm(point, RAND_DINING_HALL);
        const walkMinutes = Math.max(
            1,
            Math.round(
                (km * 1000 * WALK_DETOUR_FACTOR) / WALK_METERS_PER_MINUTE
            )
        );
        return {
            walk_minutes_to_rand: walkMinutes,
            miles_to_rand: Math.round((km / KM_PER_MILE) * 10) / 10,
            distance_source: 'geocoded',
            sort_minutes: walkMinutes,
        };
    }

    if (statedMinutes !== null && statedMode !== null) {
        const sortMinutes = Math.round(
            statedMinutes * WALK_MINUTES_PER_TRAVEL_MINUTE[statedMode]
        );
        return {
            walk_minutes_to_rand: statedMode === 'walk' ? statedMinutes : null,
            miles_to_rand: null,
            distance_source: 'stated',
            sort_minutes: sortMinutes,
        };
    }

    return {
        walk_minutes_to_rand: null,
        miles_to_rand: null,
        distance_source: null,
        sort_minutes: null,
    };
}

/**
 * Reports whether a geocoded point is close enough to Vanderbilt to trust.
 *
 * @param {LatLng} point - Geocoded location.
 * @returns {boolean} True when within the plausible radius of Rand.
 */
export function isNearCampus(point: LatLng): boolean {
    return haversineKm(point, RAND_DINING_HALL) <= MAX_PLAUSIBLE_KM_FROM_RAND;
}
