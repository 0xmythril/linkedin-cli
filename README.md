# linkedin-cli

A lightweight Node.js CLI for posting to LinkedIn using the official API v2. No scraping, no cookies, no anti-automation blocks.

Built for use with [OpenClaw](https://github.com/openclaw/openclaw) and other AI agents that need reliable LinkedIn posting.

## Features

- Post text updates and share articles/URLs
- Delete your own posts
- Official LinkedIn API v2 with OAuth 2.0 (no cookie auth, no anti-automation blocks)
- Accepts both LinkedIn post URLs and raw IDs/URNs
- Clear error messages with actionable fix hints
- Zero-config for OpenClaw (just install and add your API keys)

## Install

```bash
# From GitHub
npm install -g github:0xmythril/linkedin-cli

# From source
git clone https://github.com/0xmythril/linkedin-cli.git
cd linkedin-cli
npm install
npm link
```

**Requirements:** Node.js 18+

## Auth

You need a LinkedIn app from the [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps):

1. Create an app (or use an existing one)
2. Under **Products**, enable:
   - *Sign In with LinkedIn using OpenID Connect*
   - *Share on LinkedIn*
3. Under **Auth**, add `http://localhost:8585/callback` to **Authorized redirect URLs**
4. Note your **Client ID** and **Client Secret**

Create `~/.config/linkedin-cli/.env`:

```bash
mkdir -p ~/.config/linkedin-cli
cp .env.example ~/.config/linkedin-cli/.env
# Edit with your Client ID and Secret
chmod 600 ~/.config/linkedin-cli/.env
```

Required variables:

```
LINKEDIN_CLIENT_ID=your_client_id
LINKEDIN_CLIENT_SECRET=your_client_secret
```

Then run the OAuth flow to obtain your access token:

```bash
linkedin-cli auth
```

This opens your browser to authorize the app. Tokens are saved automatically to `~/.config/linkedin-cli/.env`.

linkedin-cli also checks for a `.env` in the current directory and accepts standard environment variables.

## Usage

### Verify auth

```bash
linkedin-cli whoami
# John Doe
#   Email: john@example.com
#   Member ID: abc123
```

### Post a text update

```bash
linkedin-cli post "Hello from linkedin-cli!"
# Posted: https://www.linkedin.com/feed/update/urn:li:share:7654321/
```

### Share a URL with commentary

```bash
linkedin-cli share "https://example.com/article" "Great read on API design"
# Shared: https://www.linkedin.com/feed/update/urn:li:share:7654321/
```

### Delete a post

```bash
linkedin-cli delete urn:li:share:7654321
linkedin-cli delete https://www.linkedin.com/feed/update/urn:li:activity:7654321/
# Deleted: urn:li:share:7654321
```

## URL and ID support

All commands that take a post reference accept multiple formats:

- Raw numeric ID: `7654321`
- Full URN: `urn:li:share:7654321`
- LinkedIn URL: `https://www.linkedin.com/feed/update/urn:li:activity:7654321/`

## Exit codes

- `0` — Success
- `1` — Error (details printed to stderr)

## Error handling

linkedin-cli provides clear error messages with hints:

- **401 Unauthorized** — Token expired or invalid. Run `linkedin-cli auth` to re-authenticate.
- **403 Forbidden** — Insufficient permissions. Ensure your LinkedIn app has the required products enabled.
- **429 Rate Limited** — Too many requests. Wait a moment and try again.

## OpenClaw Integration

linkedin-cli works as an [OpenClaw](https://github.com/openclaw/openclaw) skill for AI agents that need to post on LinkedIn.

### Install the skill

Copy the `SKILL.md` file to your OpenClaw workspace skills directory:

```bash
mkdir -p ~/.openclaw/workspace/skills/linkedin-cli
cp SKILL.md ~/.openclaw/workspace/skills/linkedin-cli/SKILL.md
```

Or install directly from this repo:

```bash
mkdir -p ~/.openclaw/workspace/skills/linkedin-cli
curl -o ~/.openclaw/workspace/skills/linkedin-cli/SKILL.md \
  https://raw.githubusercontent.com/0xmythril/linkedin-cli/main/SKILL.md
```

### How it works with OpenClaw

The skill instructs OpenClaw to:
- Only post when explicitly asked by the user or triggered by a cron job
- Always confirm post content with the user before publishing
- Report token expiry errors clearly and ask the user to re-authenticate

### Configure credentials for OpenClaw

Set up `~/.config/linkedin-cli/.env` with your credentials (see [Auth](#auth) above). The credentials will be available to OpenClaw when it runs `linkedin-cli` commands.

## Security

- Official LinkedIn API v2 — no scraping or anti-automation concerns
- Credentials stored in `~/.config/linkedin-cli/.env` with `chmod 600`
- No postinstall scripts
- No telemetry or network calls except to `api.linkedin.com` and `www.linkedin.com` (OAuth)
- Only 3 direct dependencies: `commander`, `dotenv`, `open`
- Pinned releases for auditable installations

## License

MIT
