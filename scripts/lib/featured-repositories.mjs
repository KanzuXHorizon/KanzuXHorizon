// Positive allowlist of featured repositories.
// Public entries require a live public repository; missing, private or fork
// entries are dropped without substitution. Private entries are owner-authored
// text and are shown as plain text only, with no API request and no metrics.
export const FEATURED_REPOSITORY_ALLOWLIST = [
  {
    name: "Fca-Horizon-Remastered",
    blurb: "Facebook chat API.",
  },
  {
    name: "Simple-Youtube-Presence",
    blurb: "YouTube presence integration.",
  },
  {
    name: "MyInterview",
    blurb: "Private repository.",
    isPrivate: true,
  },
];
