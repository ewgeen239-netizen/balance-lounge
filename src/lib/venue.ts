// BALANCE's Google Maps listing. Directions and the map pin search for the
// place by name + address, so Maps opens the bar's own card (photos, reviews,
// hours) instead of a bare coordinate.

export const VENUE_NAME = "BALANCE Coctails & Shisha";
export const VENUE_ADDRESS = "Księcia Bogusława X 1, 70-440 Szczecin";
export const VENUE_INSTAGRAM = "https://www.instagram.com/balance.lounge.bar";

const place = (address?: string) => encodeURIComponent(`${VENUE_NAME}, ${address?.trim() || VENUE_ADDRESS}`);

/** Google Maps directions to the bar. */
export const routeUrl = (address?: string) => `https://www.google.com/maps/dir/?api=1&destination=${place(address)}`;

/** Embeddable Google map with the bar's pin. */
export const mapEmbedUrl = (address?: string) => `https://maps.google.com/maps?q=${place(address)}&z=17&output=embed`;
