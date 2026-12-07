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
  { name: "Steam", how: "Set STEAM_API_KEY, then Connect Steam above (or set STEAM_ID). The daily cron snapshots playtime for every connected user" },
  { name: "Last.fm", how: "Set LASTFM_USER and LASTFM_API_KEY, then npm run import music" },
  { name: "Everything at once", how: "npm run import all (skips anything not configured)" },
];

// Shown under each connection on /admin: exactly what is read, kept, and what the limits are.
export type ConnectionInfo = { import: string; reads: string; keeps: string; limits: string[] };

export const connectionInfo: Record<string, ConnectionInfo> = {
  github: {
    import: "github",
    reads:
      "Your contribution calendar, commit, pull request, issue and review counts, and which repositories you committed to (including private and organisation repos). Read-only. Code, commit messages and file contents are never read.",
    keeps:
      "Contributions per day, commits per repository, languages and totals. Private repository names are not stored for friends, they show as “Private repo 1”, “Private repo 2”. Public repo names do appear on your page.",
    limits: [
      "Imports run once when you connect and then daily.",
      "Organisations that restrict third-party apps need an owner to approve this app, or their commits will be missing.",
      "You can disconnect at any time here, and revoke access in GitHub → Settings → Applications.",
    ],
  },
  spotify: {
    import: "music",
    reads:
      "Your last 50 played tracks (Spotify never gives more than that), checked every 30 minutes. Read-only, it cannot play, skip or change anything.",
    keeps: "Track, artist, album, how long you played it, and when. Nothing else from your account.",
    limits: [
      "Connecting only collects plays from the day you connect onwards. It cannot see earlier history.",
      "For your whole year, also upload your Extended streaming history in “Upload an export” below. It takes Spotify up to 30 days to send.",
      "This app is in Spotify's development mode, so your Spotify email must be added by Brandon first. If you see “User not registered in the Developer Dashboard”, send him your Spotify email.",
      "Your page states exactly which dates the music data covers.",
    ],
  },
  steam: {
    import: "steam",
    reads:
      "Using Steam's own sign-in, we only receive your public SteamID. Steam never gives us a password or token. We then read your public games, playtime and achievements through Steam's web API.",
    keeps: "Total playtime per game (a snapshot once a day), achievement unlock times and library size.",
    limits: [
      "Your Steam profile must be public: Steam → Profile → Edit Profile → Privacy Settings → set both “My profile” and “Game details” to Public. Otherwise nothing can be read.",
      "Steam only reports lifetime playtime, so hours for the year are counted from the day you connect. Before then you only get achievement dates and games played.",
      "Snapshots run once a day.",
    ],
  },
};
