export const SITE_NAME = "L’Esprit Bouillon";
export const EXTERNAL_SITE = "https://www.lespritbouillon.fr";
export const CONTACT_URL = `${EXTERNAL_SITE}/#contact`;
export const CONTACT_PHONE = "09 81 25 10 04";
export const PHONE_URL = "tel:+33981251004";
export const CONTACT_EMAIL = "contact@lespritbouillon.fr";
export const ADDRESS = "8, rue Majour 19100 Brive-la-Gaillarde";
export const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
export const RESTAURANT_ID = process.env.NEXT_PUBLIC_RESTAURANT_ID?.trim();
export const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
export const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();

export const NAV_LINKS = [
  ["Histoire", `${EXTERNAL_SITE}/histoire/`],
  ["Menu", `${EXTERNAL_SITE}/wp-content/uploads/2026/12/menu_esprit_bouillon_hiver_2026.pdf`],
  ["Galerie Photos", `${EXTERNAL_SITE}/galerie-photos/`],
  ["Partenaires", `${EXTERNAL_SITE}/partenaires/`],
  ["Contact", CONTACT_URL],
];
