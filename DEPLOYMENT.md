# Running and sharing Outreach

## Current local setup

The application serves frontend and backend together at http://127.0.0.1:3001. Keep these running in separate terminals:

```powershell
npm.cmd run ai:serve
```

```powershell
npm.cmd run build
npm.cmd start
```

Local AI is optional for the basic workflow; automatic mode clearly labels template fallback. It is required for strict AI mode and `npm.cmd run verify:product`.

## Temporary public preview

```powershell
npm.cmd run share
```

This uses the installed official `cloudflared` CLI to expose only the app's HTTP service. It does not expose the model server, the filesystem, or the SQLite file. Profiles/drafts require their anonymous session token. HTTPS terminates at Cloudflare. Keep the computer awake, online, and all three processes running. Closing the tunnel invalidates the URL; restarting creates a different one. Cloudflare Quick Tunnels have no uptime guarantee and are a development/demo option, not durable production hosting.

Official reference: https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/

## Container package

The included Dockerfile packages the UI and backend for a Linux container host. It excludes local environment files, SQLite data, model downloads and dependency/build folders from the build context. It runs as the unprivileged `node` user. Docker's daemon was unavailable on this machine, so this image has not been build-tested.

```powershell
docker build -t proofr-outreach .
docker run --rm -p 3001:3001 -v proofr-data:/app/data proofr-outreach
```

The default container uses template drafting (`AI_ENABLED=false`). To enable local AI on a host, provide a llama.cpp service sharing the app's loopback network and model alias `proofr-local`, then set `AI_ENABLED=true`. The current backend intentionally accepts only HTTP loopback inference endpoints. Merely setting a remote AI URL will fail validation; do not expose an unauthenticated inference port publicly.

Set `HOST=0.0.0.0`, the host's `PORT`, and a writable `DATABASE_PATH`. Mount persistent storage for SQLite. The frontend uses same-origin API paths, so no frontend URL is compiled into the bundle. A static-only host cannot run this backend. A host with ephemeral disk loses sessions/drafts on replacement; do not promise persistence there.

No hosting account, paid plan, repository publication or card transaction has been created by these files. Stable deployment requires an authenticated hosting destination. The configured GitHub CLI credential was invalid during preparation. Windows app scripts now use a project-local patched Node runtime after `npm.cmd run security:setup`; the system runtime is not replaced.

## Submission preparation

- `submission/assignment-document.txt`: complete prose under the nine required headings; review the first-person statements before submission.
- `research/README.md`: deeper source trail, email method and cost assumptions.
- `research/startups.json`: portable sourced catalog.
- `research/email-checks.json`: actual dated syntax/DNS results; zero verified mailboxes.
- `submission/verification.json`: in-memory real-model workflow result using a fictional candidate.

Run `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, and, with the model running, `npm.cmd run verify:product`.

Submit the product URL and a separate Google Doc URL. The Google Doc must be readable by anyone with the link. No submission form has been sent by these scripts.

Browser cookie security depends on the actual proxy trust boundary. The current share flow uses a single local Cloudflared hop; forwarding headers from other peers are ignored. Keep the origin loopback-bound for that setup. For a container host, configure only its known proxy CIDRs before enabling HTTPS cookie detection.
