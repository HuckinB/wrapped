// Shown on /admin under each source. How to get the export, how long it takes, what is kept.
export type Guide = { steps: string[]; wait: string; keeps: string };

export const guides: Record<string, Guide> = {
  spotify: {
    steps: [
      "Open spotify.com/account/privacy",
      "Tick “Extended streaming history” (not Account data) and request it",
      "Confirm via the email Spotify sends",
      "When the second email arrives, download the ZIP and upload it here",
    ],
    wait: "A few days up to 30 days",
    keeps: "Tracks, artists, timestamps, play time. No IPs.",
  },
  tiktok: {
    steps: [
      "TikTok → Profile → Menu → Settings and privacy → Account → Download your data",
      "Choose “All data” and the JSON file format, then request",
      "Come back to the Download data tab when it is ready and download the ZIP",
    ],
    wait: "Usually a few days",
    keeps: "Per-day counts of watches, likes, searches, shares, logins. No search text.",
  },
  snapchat: {
    steps: [
      "Go to accounts.snapchat.com → My Data",
      "Tick the data you want, pick JSON (not HTML) and All time",
      "Submit, then open the email link when it arrives and download the ZIP",
    ],
    wait: "Minutes to a few hours",
    keeps: "Per-day chat and snap counts per friend, story views, calls. No messages or location.",
  },
  discord: {
    steps: [
      "Discord → User Settings → Privacy & Safety → Request all of my Data",
      "Tick at least “Messages”, then request",
      "Download the ZIP from the email link and upload it here",
    ],
    wait: "Up to 30 days, often a day or two",
    keeps: "Message counts and word counts per day, server and DM. Never message text.",
  },
  google: {
    steps: [
      "Open takeout.google.com and press “Deselect all”",
      "Tick “YouTube and YouTube Music”, choose “All YouTube data included” → History only, and set the format to JSON",
      "Also tick “Chrome” (Browsing history)",
      "Create the export, download the ZIP and upload it here",
    ],
    wait: "Minutes to a few hours",
    keeps: "Per-day video counts per channel and page counts per site. No titles, search text or locations.",
  },
  claude: {
    steps: [
      "Claude → Settings → Privacy → Export data",
      "The email gives you a manifest with several download links (links expire after 24 hours)",
      "Download only conversations-000.zip (plus any other conversations-00N.zip) and upload it here",
    ],
    wait: "Minutes",
    keeps: "Message, word and conversation counts per day and hour. Never your messages or titles.",
  },
  chatgpt: {
    steps: ["ChatGPT → Profile → Settings → Data controls → Export data", "Open the emailed link and download the ZIP", "Upload it here"],
    wait: "Minutes to an hour",
    keeps: "Message, word and conversation counts per day, hour and model. Never your messages or titles.",
  },
};

// Sources that pull on their own. Run from the project folder (or the VPS cron).
export const automatic: { name: string; how: string }[] = [
  { name: "GitHub and Spotify (recent plays)", how: "Use Connect above, then: npm run import github · npm run import music" },
  { name: "Steam", how: "Set STEAM_API_KEY and STEAM_ID, then run npm run snapshot daily so playtime can be diffed" },
  { name: "Last.fm", how: "Set LASTFM_USER and LASTFM_API_KEY, then npm run import music" },
  { name: "Home Assistant", how: "Set HA_URL, HA_TOKEN and HA_ENTITIES, then npm run import home" },
  { name: "Everything at once", how: "npm run import all (skips anything not configured)" },
];
