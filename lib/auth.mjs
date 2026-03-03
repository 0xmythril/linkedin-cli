import { createServer } from "node:http";
import { URL } from "node:url";
import open from "open";
import {
  loadEnv,
  requireAuthVars,
  saveTokens,
  getConfigPath,
} from "./client.mjs";

const REDIRECT_PORT = 8585;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;
const SCOPES = "openid profile w_member_social";

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";

export async function runAuthFlow() {
  requireAuthVars();

  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;

  const state = Math.random().toString(36).slice(2);

  const authUrl = new URL(AUTHORIZE_URL);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("scope", SCOPES);
  authUrl.searchParams.set("state", state);

  return new Promise((resolve, reject) => {
    let timer;

    function cleanup() {
      clearTimeout(timer);
      server.close();
    }

    const server = createServer(async (req, res) => {
      const url = new URL(req.url, `http://localhost:${REDIRECT_PORT}`);

      if (url.pathname !== "/callback") {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const error = url.searchParams.get("error");
      if (error) {
        const desc = url.searchParams.get("error_description") || error;
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(errorPage(desc));
        cleanup();
        reject(new Error(`LinkedIn authorization failed: ${desc}`));
        return;
      }

      const code = url.searchParams.get("code");
      const returnedState = url.searchParams.get("state");

      if (returnedState !== state) {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(errorPage("State mismatch — possible CSRF. Try again."));
        cleanup();
        reject(new Error("OAuth state mismatch"));
        return;
      }

      try {
        const tokens = await exchangeCode(code, clientId, clientSecret);

        saveTokens({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
        });

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(successPage());
        cleanup();

        resolve(tokens);
      } catch (err) {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(errorPage(err.message));
        cleanup();
        reject(err);
      }
    });

    server.listen(REDIRECT_PORT, () => {
      console.log(
        `Opening browser for LinkedIn authorization...\n` +
          `If the browser doesn't open, visit:\n${authUrl.toString()}\n`
      );
      open(authUrl.toString());
    });

    // Timeout after 2 minutes
    timer = setTimeout(() => {
      server.close();
      reject(new Error("Authorization timed out (2 minutes). Try again."));
    }, 120_000);
  });
}

async function exchangeCode(code, clientId, clientSecret) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
  });

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      `Token exchange failed (HTTP ${res.status}): ${data.error_description || data.error || JSON.stringify(data)}`
    );
  }

  return data;
}

function successPage() {
  return `<!DOCTYPE html>
<html>
<head><title>linkedin-cli</title></head>
<body style="font-family:system-ui;text-align:center;padding:60px">
  <h1>Authenticated!</h1>
  <p>Tokens saved to <code>${getConfigPath()}</code></p>
  <p>You can close this tab and return to the terminal.</p>
</body>
</html>`;
}

function errorPage(message) {
  return `<!DOCTYPE html>
<html>
<head><title>linkedin-cli</title></head>
<body style="font-family:system-ui;text-align:center;padding:60px">
  <h1>Authorization Failed</h1>
  <p>${message}</p>
  <p>Return to the terminal and try again.</p>
</body>
</html>`;
}
