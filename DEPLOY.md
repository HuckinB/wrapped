# Deploying with Dock

Project settings
- Repo: HuckinB/wrapped (branch main)
- Root path: /home/devops/wrapped
- Install: `npm ci`
- Build: `npm run build`
- Start: `npm start`
- Domain: wrapped.huckinb.com (Cloudflare DNS, Nginx + SSL via Dock)

Environment (Dock env)
```
DATABASE_URL=mysql://USER:PASS@127.0.0.1:3306/wrapped
APP_URL=https://wrapped.huckinb.com
IMPORT_SECRET=<long random>
TOKEN_ENCRYPTION_KEY=<openssl rand -base64 32>
WRAPPED_GITHUB_CLIENT_ID= / WRAPPED_GITHUB_CLIENT_SECRET=     (separate prod OAuth app)
WRAPPED_SPOTIFY_CLIENT_ID=
STEAM_API_KEY= / STEAM_ID=
WRAPPED_HIDE_DOMAINS=
```

First deploy
1. Create the database: `CREATE DATABASE wrapped CHARACTER SET utf8mb4;`
2. In the project folder on the VPS: `npm run db:init`
3. GitHub: new OAuth App, callback `https://wrapped.huckinb.com/api/oauth/github/callback`
4. Spotify: add redirect URI `https://wrapped.huckinb.com/api/oauth/spotify/callback`
5. Open https://wrapped.huckinb.com/admin, enter the import secret, Connect GitHub and Spotify, upload ZIPs.

Cron (crontab -e as devops). Put the secret in a file: `echo 'SECRET' > /home/devops/.wrapped-secret && chmod 600 /home/devops/.wrapped-secret`
```
*/30 * * * * curl -fsS -m 120 -X POST -H "x-import-secret: $(cat /home/devops/.wrapped-secret)" https://wrapped.huckinb.com/api/import/music >/dev/null
15 4 * * *   curl -fsS -m 300 -X POST -H "x-import-secret: $(cat /home/devops/.wrapped-secret)" https://wrapped.huckinb.com/api/import/steam >/dev/null
30 4 * * *   curl -fsS -m 300 -X POST -H "x-import-secret: $(cat /home/devops/.wrapped-secret)" https://wrapped.huckinb.com/api/import/github >/dev/null
```
