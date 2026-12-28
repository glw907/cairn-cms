# Setup looks the address up over HTTPS before it waits for the site

## Status

Accepted.

## Context

After the first deploy, setup waits until the site's address answers over HTTPS. The old tool polled through the
system resolver. A lookup made before the record existed cached "no such name" for 30 minutes, and one run waited
11 minutes for a site that already answered. Asked directly on 2026-12-25, the zone's nameserver returned no
address for a record that existed.

## Decision

Options: (1) poll through the system resolver, the plainest; (2) ask the zone's nameserver, then dial; (3) look
the host up at `https://1.1.1.1/dns-query`, then dial that address over TLS with the host as the server name. We pick 3. The wait proves the certificate and the Worker and leaves the owner's resolver cache
alone. When the lookup service can't be reached, setup falls back to 1 and says so. After 15 minutes the wait
stops, and a rerun continues it.

## Consequences

One request goes to a second Cloudflare host and carries only the site's name. To undo, replace `https-wait.ts`.
`live-https` tests both paths. The time from deploy to HTTPS is unmeasured, and `live-run` records it.
