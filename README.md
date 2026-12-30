# Balance Star

Static company site for [balance-star.com](https://balance-star.com), served by GitHub Pages from the root of `main`.

Contact links are set in `assets/js/config.js`.

The homepage keeps Taichung as factual location copy. Landscape scenery is no longer used as a site backdrop. Collaboration photographs on the homepage are illustrative scenes, not portraits of named staff.

Hiring applications are submitted by the careers app at `/careers` and `/careers/apply`. That form posts to `/api/apply` on the Cloudflare Worker that currently serves balance-star.com. The Worker source is not in this repository. `/apply` redirects to `/careers/apply` so old apply links do not 404.

The Supabase project `balance-star-interview` has a separate `submit_application` RPC used by an earlier interview portal. The live careers form does not call that RPC. Duplicate blocking for current `/careers` submissions has to be enforced on the Worker `/api/apply` path.
