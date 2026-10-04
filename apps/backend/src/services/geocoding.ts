/**
 * Housing Geocoding
 *
 * Turns the location a housing post names into coordinates, so its distance
 * to Rand can be computed. Posts name street addresses ("2517 Fairfax Ave")
 * and buildings ("The Broadview", "Twenty and Grand") about equally, so two
 * Google APIs are used:
 * 1. Geocoding API, which is precise for addresses and streets.
 * 2. Places Text Search (New), which finds buildings and complexes by name,
 *    used when geocoding only matched the whole city or nothing.
 *
 * Results, including misses, are cached in MongoDB by normalized query.
 * Reposts and popular buildings repeat constantly, so most posts never reach
 * Google.
 */

import type { Collection, Db } from 'mongodb';
import type { Logger } from 'pino';

import { config } from '../config/env.js';
import {
    RAND_DINING_HALL,
    isNearCampus,
    type LatLng,
} from '../utils/campusDistance.js';

export const GEOCODE_CACHE_COLLECTION = 'housing_geocodes';

const GEOCODING_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';

/**
 * Rough box around Nashville that biases geocoding toward local matches.
 */
const NASHVILLE_BOUNDS = '35.95,-87.05|36.40,-86.50';

/**
 * Radius around Rand that biases Places search, in meters.
 */
const PLACES_BIAS_RADIUS_METERS = 20000;

/**
 * Geocoding result types that only place a query somewhere in a city or
 * region. Too coarse to rank by distance, so Places is tried instead.
 */
const TOO_BROAD_TYPES = new Set([
    'locality',
    'administrative_area_level_1',
    'administrative_area_level_2',
    'administrative_area_level_3',
    'country',
    'postal_code',
    'colloquial_area',
]);

export type GeocodeProvider = 'geocoding' | 'places';

export interface GeocodeResult {
    point: LatLng;
    formatted_address: string;
    provider: GeocodeProvider;
}

export interface GeocodeCacheDocument {
    _id: string; // normalized query
    query: string;
    result: GeocodeResult | null;
    created_at: string; // ISO timestamp
}

/**
 * Raised when Google refuses a request (bad key, quota), as opposed to
 * finding nothing. Such failures are not cached.
 */
export class GeocodingError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'GeocodingError';
    }
}

interface GeocodingApiResponse {
    status: string;
    error_message?: string;
    results: Array<{
        formatted_address: string;
        types: string[];
        geometry: { location: { lat: number; lng: number } };
    }>;
}

interface PlacesApiResponse {
    places?: Array<{
        formattedAddress?: string;
        location?: { latitude: number; longitude: number };
    }>;
    error?: { message?: string };
}

/**
 * Normalizes a location query into a cache key.
 *
 * @param {string} query - Location text from a post.
 * @returns {string} Lower-cased query with punctuation and spacing collapsed.
 */
export function normalizeGeocodeQuery(query: string): string {
    return query
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

/**
 * Geocodes housing locations through Google, with a MongoDB cache.
 */
export class GeocodingService {
    private apiKey: string | undefined;
    private cache: Collection<GeocodeCacheDocument>;
    private logger: Logger;

    /**
     * @param {Db} db - Database holding the geocode cache.
     * @param {Logger} logger - Parent logger.
     */
    constructor(db: Db, logger: Logger) {
        this.apiKey = config.GOOGLE_MAPS_API_KEY;
        this.cache = db.collection<GeocodeCacheDocument>(
            GEOCODE_CACHE_COLLECTION
        );
        this.logger = logger.child({ service: 'geocoding' });

        if (!this.apiKey) {
            this.logger.warn(
                'GOOGLE_MAPS_API_KEY not configured - housing distance will use stated times only'
            );
        }
    }

    /**
     * Reports whether lookups can reach Google.
     *
     * @returns {boolean} True when an API key is configured.
     */
    isEnabled(): boolean {
        return !!this.apiKey;
    }

    /**
     * Finds the coordinates of a location named in a housing post.
     *
     * @param {string} query - Location text, e.g. "The Broadview, Nashville, TN".
     * @returns {Promise<GeocodeResult | null>} The location, or null when it
     *   cannot be placed near campus or geocoding is not configured.
     * @throws {GeocodingError} When Google rejects the request.
     */
    async geocode(query: string): Promise<GeocodeResult | null> {
        const key = normalizeGeocodeQuery(query);
        if (!key) return null;

        const cached = await this.cache.findOne({ _id: key });
        if (cached) return cached.result;

        if (!this.apiKey) return null;

        const result =
            (await this.lookUpAddress(query)) ??
            (await this.searchPlace(query));

        await this.cache.updateOne(
            { _id: key },
            {
                $setOnInsert: {
                    _id: key,
                    query,
                    result,
                    created_at: new Date().toISOString(),
                },
            },
            { upsert: true }
        );

        this.logger.info(
            { query, provider: result?.provider ?? null },
            'geocoded'
        );
        return result;
    }

    /**
     * Looks a query up with the Geocoding API.
     *
     * @param {string} query - Location text.
     * @returns {Promise<GeocodeResult | null>} A specific match near campus,
     *   or null when the best match is only a city or region.
     * @throws {GeocodingError} When Google rejects the request.
     */
    private async lookUpAddress(query: string): Promise<GeocodeResult | null> {
        const url = new URL(GEOCODING_URL);
        url.searchParams.set('address', query);
        url.searchParams.set('bounds', NASHVILLE_BOUNDS);
        url.searchParams.set('components', 'country:US');
        url.searchParams.set('key', this.apiKey!);

        let data: GeocodingApiResponse;
        try {
            const response = await fetch(url.toString());
            data = (await response.json()) as GeocodingApiResponse;
        } catch (error) {
            throw new GeocodingError(
                `Geocoding request failed: ${(error as Error).message}`
            );
        }

        if (data.status === 'ZERO_RESULTS') return null;
        if (data.status !== 'OK') {
            throw new GeocodingError(
                `Geocoding API returned ${data.status}: ${data.error_message ?? ''}`
            );
        }

        const best = data.results[0];
        if (!best || best.types.some((type) => TOO_BROAD_TYPES.has(type))) {
            return null;
        }

        const point = best.geometry.location;
        if (!isNearCampus(point)) return null;

        return {
            point: { lat: point.lat, lng: point.lng },
            formatted_address: best.formatted_address,
            provider: 'geocoding',
        };
    }

    /**
     * Searches for a building or complex by name with Places Text Search.
     *
     * @param {string} query - Location text.
     * @returns {Promise<GeocodeResult | null>} The top match near campus, or null.
     * @throws {GeocodingError} When Google rejects the request.
     */
    private async searchPlace(query: string): Promise<GeocodeResult | null> {
        let data: PlacesApiResponse;
        let ok: boolean;
        try {
            const response = await fetch(PLACES_SEARCH_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': this.apiKey!,
                    'X-Goog-FieldMask':
                        'places.location,places.formattedAddress',
                },
                body: JSON.stringify({
                    textQuery: query,
                    maxResultCount: 1,
                    locationBias: {
                        circle: {
                            center: {
                                latitude: RAND_DINING_HALL.lat,
                                longitude: RAND_DINING_HALL.lng,
                            },
                            radius: PLACES_BIAS_RADIUS_METERS,
                        },
                    },
                }),
            });
            ok = response.ok;
            data = (await response.json()) as PlacesApiResponse;
        } catch (error) {
            throw new GeocodingError(
                `Places request failed: ${(error as Error).message}`
            );
        }

        if (!ok) {
            throw new GeocodingError(
                `Places API error: ${data.error?.message ?? 'unknown'}`
            );
        }

        const place = data.places?.[0];
        if (!place?.location) return null;

        const point = {
            lat: place.location.latitude,
            lng: place.location.longitude,
        };
        if (!isNearCampus(point)) return null;

        return {
            point,
            formatted_address: place.formattedAddress ?? query,
            provider: 'places',
        };
    }
}
