// GitHub device-flow login: real "sign in" instead of pasting a PAT.
// Needs a GitHub OAuth App client id (create one at
// github.com/settings/developers, enable Device Flow) in
// ~/.paios/env/github.env → GITHUB_CLIENT_ID.
import fs from "node:fs"; import path from "node:path";
import { ENV_DIR, loadEnv } from "./envfiles.js";

const post = (url, params) => fetch(url, {
  method: "POST", headers: { accept: "application/json", "content-type": "application/json" },
  body: JSON.stringify(params) }).then(r => r.json());

export async function githubDeviceLogin() {
  const clientId = loadEnv("github.env").GITHUB_CLIENT_ID;
  if (!clientId) { console.error("Set GITHUB_CLIENT_ID in ~/.paios/env/github.env first (OAuth app with Device Flow enabled)."); process.exit(1); }
  const d = await post("https://github.com/login/device/code", { client_id: clientId, scope: "repo read:user notifications" });
  console.log(`\nOpen  ${d.verification_uri}  and enter code:  ${d.user_code}\nWaiting for authorization…`);
  const deadline = Date.now() + d.expires_in * 1000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, (d.interval + 1) * 1000));
    const t = await post("https://github.com/login/oauth/access_token",
      { client_id: clientId, device_code: d.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" });
    if (t.access_token) {
      const p = path.join(ENV_DIR, "github.env");
      const body = fs.readFileSync(p, "utf8").replace(/^GITHUB_TOKEN=.*$/m, `GITHUB_TOKEN=${t.access_token}`);
      fs.writeFileSync(p, body, { mode: 0o600 });
      console.log("✓ Signed in — token saved to env/github.env.");
      return;
    }
    if (t.error && t.error !== "authorization_pending" && t.error !== "slow_down") {
      console.error("Login failed:", t.error); process.exit(1);
    }
  }
  console.error("Login timed out."); process.exit(1);
}
