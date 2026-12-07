import "./env";
// npx tsx --env-file=.env scripts/steam-check.ts   (prints counts only, no secrets)
async function main() {
  const key = process.env.STEAM_API_KEY;
  const id = process.env.STEAM_ID;
  if (!key || !id) throw new Error("STEAM_API_KEY / STEAM_ID not set");
  const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?${new URLSearchParams({ key, steamid: id, include_appinfo: "1", include_played_free_games: "1", format: "json" })}`;
  const res = await fetch(url);
  console.log("http", res.status);
  const games = ((await res.json()) as { response: { games?: Record<string, number>[] } }).response.games ?? [];
  const played = games.filter((g) => g.playtime_forever > 0);
  const withRt = played.filter((g) => g.rtime_last_played > 0);
  const years: Record<string, number> = {};
  for (const g of withRt) {
    const y = new Date(g.rtime_last_played * 1000).getUTCFullYear();
    years[y] = (years[y] ?? 0) + 1;
  }
  console.log({
    games: games.length,
    withPlaytime: played.length,
    withLastPlayed: withRt.length,
    lastPlayedByYear: years,
    playedInLast2Weeks: games.filter((g) => g.playtime_2weeks > 0).length,
    fieldsOnFirstGame: games[0] ? Object.keys(games[0]) : [],
  });
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
