# WebSocket deployment

The production listener is independent of the static game. Run Node 20 or later with the locked production dependency under a supervised, unprivileged account. Use a separate hostname, TLS key and certificate. Keep all private files outside the website. The LAN server needs none of these settings.

| Setting | Pages deployment |
| --- | --- |
| BIND, PORT | 0.0.0.0, 8443 |
| PUBLIC_HOST | kart.vibedit.app |
| ORIGINS | https://h0bb3.github.io |
| TLS_CERT, TLS_KEY | Absolute paths to a matching PEM chain and private key |
| STATIC, LAN | 0, 0 |
| MAX_ROOMS, MAX_PADS | 32, 4 |
| CLOUDFLARE | 1 |

Use a proxied DNS record with [Full (strict) and Origin CA](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/). Before enabling CLOUDFLARE, restrict ingress on this port to Cloudflare and loopback. The server trusts the edge visitor address for in-memory rate limits. Cloudflare terminates TLS and can see signalling and relayed data. Direct RTC input stays between browsers. No public UDP listener is required.

Enable [WebSockets](https://developers.cloudflare.com/network/websockets/) for the zone. Allow HTTPS on [8443](https://developers.cloudflare.com/fundamentals/reference/network-ports/). Check /health for a 200 response with body `ok`, then pair the real host and pad through /ws. A browser outside the allowed origins must receive 403 on upgrade. The Origin check is a browser control, not authentication. Keep room codes private.

Reload matching TLS files with SIGHUP. Restarting the process drops all rooms. Keep a working release available for rollback and do not log player payloads.
