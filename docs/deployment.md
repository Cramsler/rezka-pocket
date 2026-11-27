# Production deployment and CI/CD

Private repository: https://github.com/Cramsler/rezka-pocket

The existing VPS runs Xray on TCP 443. Pocket uses `https://rezka.cramsler.com:8443`, with `https://nl.cramsler.com:8443` as an immediate-access alias while DNS caches refresh. HTTP 80 handles ACME certificate validation. Its deployment configuration does not bind TCP 443 or manage the VPN service.

## Server layout

`/opt/rezka-pocket` contains:

- `compose.yaml`: installed from `deploy/compose.production.yaml`.
- `Caddyfile`: installed from `deploy/Caddyfile.production`.
- `deploy-receive.sh`: installed from `deploy/receive-image.sh`, owned by the administrator and executable only by the owner.
- `.env`: `POCKET_DOMAIN`; never committed or uploaded to GitHub.

Docker volumes preserve the app session and Caddy certificates. Node binds only to loopback port 5173 on the host; Caddy forwards requests to the container on its internal network. App and proxy memory limits are 192 MB and 96 MB, respectively, for this small VPS.

## GitHub Actions

Every push to `main`, pull request, and manual dispatch runs installation, the production build, tests, Compose and shell validation, a Docker build, and a container HTTP smoke test. Official actions are pinned to verified commit SHAs.

On `main`, a successful run also deploys when the repository variable `DEPLOY_ENABLED` is `true`. CI builds the image; the small VPS does not compile the application. Deployment uploads a compressed Docker image over SSH, checks the archive's image tag, replaces only the Pocket container and waits for its health check. On an unsuccessful replacement, the previous application image is restored. The Caddy proxy and VPN are not restarted by this step.

Repository variables:

| Name             | Value                     |
| ---------------- | ------------------------- |
| `DEPLOY_HOST`    | `194.147.33.235`          |
| `DEPLOY_PORT`    | `22`                      |
| `DEPLOY_USER`    | `root`                    |
| `DEPLOY_ENABLED` | `true` after server setup |

Repository secrets:

- `DEPLOY_SSH_KEY`: a separate key used only by this repository's deployment.
- `DEPLOY_HOST_KEY`: a known-hosts line obtained over the authenticated setup connection; strict host verification stays enabled.

The server's authorized-key entry has `restrict,command="/opt/rezka-pocket/deploy-receive.sh"`. It allows this deployment receiver instead of an interactive root shell, port forwarding or arbitrary SSH commands. Application code changes still run on this server, so only trusted owners should have write access to the repository.

Updating server-side Compose, Caddy or the receiver script requires an administrator's SSH connection; the CI key cannot overwrite those files. Never put VPN credentials, `.data`, `.env` or SSH keys in the repository.

## Operations

Run on the server:

```bash
cd /opt/rezka-pocket
docker compose ps
docker compose logs --tail=80 pocket caddy
```

To redeploy the current source, use **Actions → CI and deploy → Run workflow → main**. To roll back intentionally, revert the application commit and push `main`, or have an administrator retag the previous image and run Compose. The script also keeps `rezka-pocket:previous` for an immediate server-side rollback.

Avoid `docker compose down -v`: it deletes stored sessions and certificates. Do not use global Docker cleanup commands on a shared server. The deployment script does not prune unrelated images or containers.

Adding DNS for this app does not change `nl.cramsler.com`. The port must remain in the app URL while Xray owns 443. Moving both services to the same standard HTTPS port requires a separate, deliberate proxy/VPN routing design.

Users sign in with their own Rezka accounts. Each browser receives its own session cookie; upstream cookies are stored separately on the server. Logout revokes only that session. Local bookmarks and viewing history remain on each device.

Device libraries are scoped by an opaque account ID derived from the Rezka user ID. On login with an empty library, the app imports `/continue/` once; manual imports merge without replacing PWA progress. The source list supplies episodes and voice names, but no exact playback position. Legacy unscoped libraries require an explicit transfer to the current account. Existing sessions without an identifiable source user require a new login.
