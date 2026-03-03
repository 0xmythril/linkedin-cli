---
name: linkedin-cli
description: Post to LinkedIn using the official API v2. Use this for creating posts and sharing articles. Only post when explicitly asked or scheduled.
homepage: https://github.com/0xmythril/linkedin-cli
metadata: {
  "openclaw": {
    "emoji": "💼",
    "requires": {
      "bins": ["linkedin-cli"],
      "env": ["LINKEDIN_CLIENT_ID","LINKEDIN_CLIENT_SECRET","LINKEDIN_ACCESS_TOKEN"]
    },
    "install": [{
      "id": "npm",
      "kind": "shell",
      "command": "npm install -g github:0xmythril/linkedin-cli#v1.0.0",
      "bins": ["linkedin-cli"],
      "label": "Install linkedin-cli v1.0.0 (npm)"
    }]
  }
}
---

# linkedin-cli

Post to LinkedIn from the command line using the official API v2 with OAuth 2.0.

## Commands

| Command | Description |
|---------|-------------|
| `linkedin-cli whoami` | Show authenticated user profile |
| `linkedin-cli post "text"` | Create a text post |
| `linkedin-cli share <url> "text"` | Share an article/URL with commentary |
| `linkedin-cli delete <id>` | Delete a post (accepts ID, URN, or URL) |
| `linkedin-cli auth` | Run OAuth flow to obtain/refresh tokens |

## Guidelines for AI agents

1. **Only post when explicitly asked** — each API call is rate-limited by LinkedIn.
2. **Always confirm with the user first** — show the full post text before publishing.
3. **Keep posts professional** — LinkedIn is a professional network.
4. **Token expiry** — access tokens expire after ~60 days. If you get a 401 error, ask the user to run `linkedin-cli auth` to re-authenticate.
5. **No reading capabilities** — this tool is for posting only. It cannot read feeds, search profiles, or send messages.

## Exit codes

- `0` — success
- `1` — error (details on stderr)

## Security

- Uses official LinkedIn API v2 (no scraping, no cookie auth)
- Credentials stored in `~/.config/linkedin-cli/.env` with `chmod 600`
- No postinstall scripts
- No telemetry or network calls except to `api.linkedin.com` and `www.linkedin.com` (OAuth)
- Only 3 direct dependencies: `commander`, `dotenv`, `open`
- Pinned releases for auditable installations
