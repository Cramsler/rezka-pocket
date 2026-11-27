import { createHmac } from "node:crypto";

export function accountIdentity(jar, key, fallback) {
  const user = jar
    .getCookiesSync("https://rezka.fi/")
    .find((cookie) => cookie.key === "dle_user_id")?.value;
  const identity =
    user && /^[1-9]\d*$/.test(user) ? `rezka-user:${user}` : fallback;
  return identity
    ? createHmac("sha256", key).update(identity).digest("hex")
    : null;
}
