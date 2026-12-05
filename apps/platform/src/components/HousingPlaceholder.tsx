import type { HousingListing } from '@reusevu/shared-types';
import {
    formatDateRange,
    formatLayout,
    formatListingType,
} from '@/lib/utils/housing';

/**
 * Map colors: pale "map paper", walking rings, Rand in Vanderbilt gold, and
 * the listing in near-black so it reads first.
 */
const PAPER = '#EDF0EA';
const RING = '#CBD3C6';
const RING_LABEL = '#7B8776';
const RAND = '#967028';
const PLACE = '#161513';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 300;
const CENTER_X = VIEW_WIDTH / 2;
const CENTER_Y = VIEW_HEIGHT / 2;

/** Map pixels per walking minute. */
const PX_PER_MINUTE = 4.5;

/** Walking-time rings drawn around Rand, in minutes. */
const RINGS = [10, 20, 30];

/** Gap kept between a pinned dot and the edge of the map. */
const EDGE_MARGIN = 24;

/** Rough half-width of a listing label, for keeping ring labels clear of it. */
const LABEL_HALF_WIDTH = 48;

/** Tile headline for a seeker, by what they are looking for. */
const SEEKING_HEADLINES: Record<
    NonNullable<HousingListing['listing_type']> | 'none',
    string
> = {
    entire_place: 'Looking for a whole place',
    private_room: 'Looking for a room',
    shared_room: 'Looking for a shared room',
    roommate_search: 'Looking for a roommate',
    none: 'Looking for a place',
};

interface Point {
    x: number;
    y: number;
}

interface HousingPlaceholderProps {
    listing: HousingListing;
    /** Show the place label over the map. Off where the card already shows it. */
    showCaption?: boolean;
}

/**
 * Converts a walking time and compass bearing into map coordinates. A place
 * too far to fit is pinned just inside the edge along its real direction.
 *
 * @param {number} minutes - Walking minutes from Rand.
 * @param {number} bearing - Degrees clockwise from north.
 * @returns {Point} Position on the map.
 */
function plot(minutes: number, bearing: number): Point {
    const radians = (bearing * Math.PI) / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);

    // Distance along the bearing to the inner edge of the map.
    const toEdgeX =
        dx === 0
            ? Infinity
            : (dx > 0
                  ? VIEW_WIDTH - EDGE_MARGIN - CENTER_X
                  : CENTER_X - EDGE_MARGIN) / Math.abs(dx);
    const toEdgeY =
        dy === 0
            ? Infinity
            : (dy > 0
                  ? VIEW_HEIGHT - EDGE_MARGIN - CENTER_Y
                  : CENTER_Y - EDGE_MARGIN) / Math.abs(dy);
    const radius = Math.min(minutes * PX_PER_MINUTE, toEdgeX, toEdgeY);

    return { x: CENTER_X + radius * dx, y: CENTER_Y + radius * dy };
}

/**
 * Rings around Rand with their minute labels. A ring label that would sit
 * under the listing's own label is left out.
 *
 * @param {{ avoid: Point | null }} props - Where the listing label is centred.
 * @returns {JSX.Element} The rings and the Rand marker.
 */
function WalkingRings({ avoid }: { avoid: Point | null }) {
    return (
        <>
            {RINGS.map((minutes) => {
                const labelX = CENTER_X + 4;
                const labelY = CENTER_Y - minutes * PX_PER_MINUTE - 4;
                const collides =
                    avoid !== null &&
                    Math.abs(avoid.x - (labelX + 18)) < LABEL_HALF_WIDTH + 18 &&
                    Math.abs(avoid.y - labelY) < 16;
                return (
                    <g key={minutes}>
                        <circle
                            cx={CENTER_X}
                            cy={CENTER_Y}
                            r={minutes * PX_PER_MINUTE}
                            fill="none"
                            stroke={RING}
                            strokeWidth={1.5}
                        />
                        {!collides && (
                            <text
                                x={labelX}
                                y={labelY}
                                fontSize={11}
                                fill={RING_LABEL}
                            >
                                {minutes} min
                            </text>
                        )}
                    </g>
                );
            })}
            <circle cx={CENTER_X} cy={CENTER_Y} r={7} fill={RAND} />
            <text
                x={CENTER_X}
                y={CENTER_Y + 22}
                fontSize={12}
                fontWeight={600}
                fill={RAND}
                textAnchor="middle"
            >
                Rand
            </text>
        </>
    );
}

/**
 * Stand-in artwork for a housing listing without photos.
 *
 * Most housing posts have no photos, so this is the usual card image. It
 * shows what renters weigh first: how far the place is from Rand. A geocoded
 * listing sits at its real direction and walking distance; a poster's own
 * estimate is a dashed ring, since the direction is unknown. Seekers and
 * listings with no distance get a type tile instead.
 *
 * @param {HousingPlaceholderProps} props - Component props.
 * @returns {JSX.Element} The placeholder, filling its positioned parent.
 */
export function HousingPlaceholder({
    listing,
    showCaption = true,
}: HousingPlaceholderProps) {
    const minutes = listing.walk_minutes_to_rand;
    const caption = listing.location_label;

    if (listing.kind === 'offering' && minutes !== null) {
        const point =
            listing.distance_source === 'geocoded' &&
            listing.bearing_from_rand !== null
                ? plot(minutes, listing.bearing_from_rand)
                : null;
        const statedRadius = Math.min(
            minutes * PX_PER_MINUTE,
            CENTER_Y - EDGE_MARGIN
        );
        const label =
            minutes > 45
                ? `~${(minutes / 20).toFixed(1)} mi`
                : `${minutes} min walk`;

        // Place label cleanly clear of the pin and dotted line, kept inside map bounds.
        const labelPoint: Point = point
            ? {
                  x: Math.min(
                      Math.max(point.x, LABEL_HALF_WIDTH + 10),
                      VIEW_WIDTH - LABEL_HALF_WIDTH - 10
                  ),
                  y: Math.min(
                      Math.max(
                          point.y > CENTER_Y ? point.y + 24 : point.y - 16,
                          24
                      ),
                      VIEW_HEIGHT - 14
                  ),
              }
            : { x: CENTER_X, y: CENTER_Y - statedRadius - 8 };

        return (
            <div
                className="absolute inset-0"
                style={{ backgroundColor: PAPER }}
            >
                <svg
                    viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                    preserveAspectRatio="xMidYMid slice"
                    className="w-full h-full"
                    role="img"
                    aria-label={
                        caption
                            ? `${label} to Rand from ${caption}`
                            : `${label} to Rand`
                    }
                >
                    <WalkingRings avoid={labelPoint} />
                    {point ? (
                        <>
                            <line
                                x1={CENTER_X}
                                y1={CENTER_Y}
                                x2={point.x}
                                y2={point.y}
                                stroke={PLACE}
                                strokeWidth={1.5}
                                strokeDasharray="2 5"
                                strokeLinecap="round"
                            />
                            <circle
                                cx={point.x}
                                cy={point.y}
                                r={9}
                                fill={PLACE}
                                stroke={PAPER}
                                strokeWidth={3}
                            />
                        </>
                    ) : (
                        <circle
                            cx={CENTER_X}
                            cy={CENTER_Y}
                            r={statedRadius}
                            fill="none"
                            stroke={PLACE}
                            strokeWidth={2}
                            strokeDasharray="6 6"
                        />
                    )}
                    <text
                        x={labelPoint.x}
                        y={labelPoint.y}
                        fontSize={14}
                        fontWeight={700}
                        fill={PLACE}
                        textAnchor="middle"
                        stroke={PAPER}
                        strokeWidth={4}
                        paintOrder="stroke"
                    >
                        {point ? label : `About ${label}`}
                    </text>
                </svg>
                {showCaption && caption && (
                    <span className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-md bg-white/85 px-2 py-0.5 text-xs font-medium text-gray-800">
                        {caption}
                    </span>
                )}
            </div>
        );
    }

    // No distance to draw: lead with what the place or the request is, over
    // the corner of the same walking rings.
    const layout = formatLayout(listing);
    const type = formatListingType(listing.listing_type);
    const dates = formatDateRange(listing);
    const headline =
        listing.kind === 'seeking'
            ? SEEKING_HEADLINES[listing.listing_type ?? 'none']
            : (type ?? 'Place available');
    const detail = [layout, caption].filter(Boolean).join(', ');

    return (
        <div
            className="absolute inset-0 flex flex-col justify-end p-4"
            style={{ backgroundColor: PAPER }}
        >
            <svg
                viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                preserveAspectRatio="xMaxYMin slice"
                className="absolute inset-0 w-full h-full"
                aria-hidden="true"
            >
                {RINGS.map((ringMinutes) => (
                    <circle
                        key={ringMinutes}
                        cx={VIEW_WIDTH - 56}
                        cy={56}
                        r={ringMinutes * PX_PER_MINUTE * 1.15}
                        fill="none"
                        stroke={RING}
                        strokeWidth={1.5}
                    />
                ))}
                <circle cx={VIEW_WIDTH - 56} cy={56} r={7} fill={RAND} />
            </svg>
            <div className="relative">
                <p className="text-xl font-semibold leading-tight text-gray-900">
                    {headline}
                </p>
                {detail && (
                    <p className="mt-1 text-sm text-gray-600">{detail}</p>
                )}
                {dates && (
                    <p className="mt-0.5 text-sm text-gray-600">{dates}</p>
                )}
            </div>
        </div>
    );
}
