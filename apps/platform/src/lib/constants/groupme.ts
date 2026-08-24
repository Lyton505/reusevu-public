/**
 * GroupMe constants shared across the platform app.
 */

/**
 * Public join link for the ReUseVU Marketplace GroupMe group.
 *
 * This is the group we steer everyone towards. Listings themselves are
 * ingested from the wider Reuse, Vandy! groups, so a buyer still has to join
 * whichever group holds the item they want, but the Marketplace group is the
 * one we want them in first.
 *
 * Kept in sync with the backend email copy in
 * apps/backend/src/services/zeptomail.ts.
 */
export const MARKETPLACE_GROUP_JOIN_URL =
    'https://groupme.com/join_group/113035525/jTaRZkdk';

/**
 * Display name for the ReUseVU Marketplace GroupMe group.
 */
export const MARKETPLACE_GROUP_NAME = 'ReUseVU Marketplace';
