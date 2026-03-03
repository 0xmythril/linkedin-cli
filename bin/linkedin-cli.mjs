#!/usr/bin/env node

import { program } from "commander";
import {
  requireCredentials,
  apiGet,
  apiPost,
  apiDelete,
  parsePostId,
  postUrl,
  handleError,
} from "../lib/client.mjs";
import { runAuthFlow } from "../lib/auth.mjs";

program
  .name("linkedin-cli")
  .description("Post to LinkedIn using the official API v2.")
  .version("1.0.0");

// ---- auth ----------------------------------------------------------------

program
  .command("auth")
  .description("Authenticate with LinkedIn (opens browser for OAuth)")
  .action(async () => {
    try {
      const tokens = await runAuthFlow();
      const expiresIn = tokens.expires_in;
      const days = Math.round(expiresIn / 86400);
      console.log(`Authenticated successfully. Token expires in ${days} days.`);
    } catch (err) {
      handleError(err);
    }
  });

// ---- whoami --------------------------------------------------------------

program
  .command("whoami")
  .description("Show authenticated user profile")
  .action(async () => {
    try {
      requireCredentials();
      const profile = await apiGet("/v2/userinfo");

      const name = profile.name || "Unknown";
      const email = profile.email || "";
      const sub = profile.sub || "";

      console.log(`${name}`);
      if (email) console.log(`  Email: ${email}`);
      if (sub) console.log(`  Member ID: ${sub}`);
      if (profile.picture) console.log(`  Picture: ${profile.picture}`);
    } catch (err) {
      handleError(err);
    }
  });

// ---- post ----------------------------------------------------------------

program
  .command("post <text>")
  .description("Create a text post on LinkedIn")
  .action(async (text) => {
    try {
      requireCredentials();

      if (!text.trim()) {
        console.error("Error: Post text cannot be empty.");
        process.exit(1);
      }

      // Get the user's member ID for the author field
      const profile = await apiGet("/v2/userinfo");
      const authorUrn = `urn:li:person:${profile.sub}`;

      const body = {
        author: authorUrn,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text },
            shareMediaCategory: "NONE",
          },
        },
        visibility: {
          "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
        },
      };

      const result = await apiPost("/v2/ugcPosts", body);
      const urn = result.id || result.value || "";
      console.log(`Posted: ${postUrl(urn)}`);
    } catch (err) {
      handleError(err);
    }
  });

// ---- share ---------------------------------------------------------------

program
  .command("share <url> <text>")
  .description("Share a URL/article with commentary")
  .action(async (url, text) => {
    try {
      requireCredentials();

      const profile = await apiGet("/v2/userinfo");
      const authorUrn = `urn:li:person:${profile.sub}`;

      const body = {
        author: authorUrn,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text },
            shareMediaCategory: "ARTICLE",
            media: [
              {
                status: "READY",
                originalUrl: url,
              },
            ],
          },
        },
        visibility: {
          "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
        },
      };

      const result = await apiPost("/v2/ugcPosts", body);
      const urn = result.id || result.value || "";
      console.log(`Shared: ${postUrl(urn)}`);
    } catch (err) {
      handleError(err);
    }
  });

// ---- delete --------------------------------------------------------------

program
  .command("delete <id>")
  .description("Delete a post (accepts post ID, URN, or LinkedIn URL)")
  .action(async (id) => {
    try {
      requireCredentials();

      const urn = parsePostId(id);
      const encodedUrn = encodeURIComponent(urn);
      await apiDelete(`/v2/ugcPosts/${encodedUrn}`);
      console.log(`Deleted: ${urn}`);
    } catch (err) {
      handleError(err);
    }
  });

program.parse();
