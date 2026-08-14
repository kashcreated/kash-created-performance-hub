/**
 * GA4 (Google Analytics 4) integration — NOT implemented yet.
 *
 * TODO (when ready to connect GA4):
 * 1. Set up a GA4 service account with Data API access for each client's
 *    property, store the property ID in `integrations.metadata`.
 * 2. Implement a client using the GA4 Data API
 *    (https://developers.google.com/analytics/devguides/reporting/data/v1)
 *    to pull sessions/conversions data useful for cross-checking ad-platform
 *    attribution.
 * 3. Decide how GA4 data maps onto this schema before writing the client —
 *    GA4 measures sessions/events, not leads directly, so this likely feeds
 *    a supplementary reporting view rather than the `leads` table itself.
 */
export {};
