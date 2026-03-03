import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import dotenv from "dotenv";

const CONFIG_DIR = join(homedir(), ".config", "linkedin-cli");
const CONFIG_PATH = join(CONFIG_DIR, ".env");

const API_BASE = "https://api.linkedin.com";
const API_VERSION = "202501";

const REQUIRED_VARS = ["LINKEDIN_ACCESS_TOKEN"];
const AUTH_VARS = ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"];

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

export function loadEnv() {
  // 1. Home config dir (primary)
  if (existsSync(CONFIG_PATH)) {
    dotenv.config({ path: CONFIG_PATH });
  }

  // 2. Local .env (override / dev convenience)
  const localPath = resolve(process.cwd(), ".env");
  if (existsSync(localPath)) {
    dotenv.config({ path: localPath });
  }
}

export function requireCredentials() {
  loadEnv();

  const missing = REQUIRED_VARS.filter((v) => !process.env[v]);
  if (missing.length > 0) {
    throw new Error(
      `Missing credentials: ${missing.join(", ")}\n` +
        `Run \`linkedin-cli auth\` or set them in ${CONFIG_PATH}`
    );
  }
}

export function requireAuthVars() {
  loadEnv();

  const missing = AUTH_VARS.filter((v) => !process.env[v]);
  if (missing.length > 0) {
    throw new Error(
      `Missing OAuth app credentials: ${missing.join(", ")}\n` +
        `Set them in ${CONFIG_PATH} or as environment variables.\n` +
        `Get them from https://www.linkedin.com/developers/apps`
    );
  }
}

export function getConfigDir() {
  return CONFIG_DIR;
}

export function getConfigPath() {
  return CONFIG_PATH;
}

// ---------------------------------------------------------------------------
// Token persistence
// ---------------------------------------------------------------------------

export function saveTokens({ accessToken, refreshToken }) {
  mkdirSync(CONFIG_DIR, { recursive: true });

  // Read existing config to preserve client ID/secret
  let existing = {};
  if (existsSync(CONFIG_PATH)) {
    const parsed = dotenv.parse(readFileSync(CONFIG_PATH));
    existing = parsed;
  }

  if (accessToken) existing.LINKEDIN_ACCESS_TOKEN = accessToken;
  if (refreshToken) existing.LINKEDIN_REFRESH_TOKEN = refreshToken;

  const lines = Object.entries(existing)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  writeFileSync(CONFIG_PATH, lines + "\n", { mode: 0o600 });
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

function headers() {
  return {
    Authorization: `Bearer ${process.env.LINKEDIN_ACCESS_TOKEN}`,
    "LinkedIn-Version": API_VERSION,
    "X-Restli-Protocol-Version": "2.0.0",
    "Content-Type": "application/json",
  };
}

export async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, { headers: headers() });
  return handleResponse(res);
}

export async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
}

export async function apiDelete(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers: headers(),
  });
  return handleResponse(res);
}

async function handleResponse(res) {
  if (res.status === 204) return null;

  let data;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  if (!res.ok) {
    const err = new Error(
      typeof data === "object" ? data.message || JSON.stringify(data) : data
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

// ---------------------------------------------------------------------------
// Post ID parsing
// ---------------------------------------------------------------------------

export function parsePostId(input) {
  const trimmed = input.trim();

  // Full URN: urn:li:share:123456 or urn:li:ugcPost:123456
  if (trimmed.startsWith("urn:li:")) {
    return trimmed;
  }

  // Raw numeric ID → assume share URN
  if (/^\d+$/.test(trimmed)) {
    return `urn:li:share:${trimmed}`;
  }

  // LinkedIn post URL: https://www.linkedin.com/feed/update/urn:li:activity:123456/
  const activityMatch = trimmed.match(
    /linkedin\.com\/feed\/update\/urn:li:activity:(\d+)/i
  );
  if (activityMatch) {
    return `urn:li:activity:${activityMatch[1]}`;
  }

  // LinkedIn post URL with share URN
  const shareMatch = trimmed.match(
    /linkedin\.com\/feed\/update\/urn:li:share:(\d+)/i
  );
  if (shareMatch) {
    return `urn:li:share:${shareMatch[1]}`;
  }

  throw new Error(
    `Invalid post ID or URL: "${trimmed}"\n` +
      `Accepted formats: numeric ID, URN, or LinkedIn post URL`
  );
}

export function postUrl(activityUrn) {
  return `https://www.linkedin.com/feed/update/${activityUrn}/`;
}

// ---------------------------------------------------------------------------
// Error formatting
// ---------------------------------------------------------------------------

export function handleError(err) {
  const status = err.status ?? "unknown";

  if (err.data && typeof err.data === "object") {
    const msg = err.data.message || err.data.error || err.message;
    console.error(`Error (HTTP ${status}): ${msg}`);

    if (err.data.serviceErrorCode) {
      console.error(`  Service error code: ${err.data.serviceErrorCode}`);
    }
  } else {
    console.error(`Error: ${err.message}`);
  }

  // Contextual hints
  if (status === 401) {
    console.error(
      `\nHint: Token expired or invalid. Run \`linkedin-cli auth\` to re-authenticate.`
    );
  } else if (status === 403) {
    console.error(
      `\nHint: Insufficient permissions. Ensure your LinkedIn app has "Sign In with LinkedIn" and "Share on LinkedIn" products enabled.`
    );
  } else if (status === 429) {
    console.error(`\nHint: Rate limited. Wait a moment and try again.`);
  }

  process.exit(1);
}
