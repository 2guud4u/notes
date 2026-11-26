# Private hostnames resolve directly to Tailscale IPs

Services like `notes.<your-domain>` must be reachable only from devices on our Tailscale tailnet,
while keeping a public-facing hostname. We publish a public (unproxied) Cloudflare DNS A record
pointing at the host's 100.x Tailscale IP, and serve TLS from that host (Caddy, LE DNS-01). The
name resolves for the whole internet, but the address is CGNAT space unroutable outside the tailnet,
so outsiders cannot connect at all.

Considered and rejected: Cloudflare Access with an email-OTP policy on a proxied record
(identity gate instead of network gate; login UX on every device; the site is internet-visible)
and `tailscale serve` ts.net hostnames (no public-facing hostname). Consequence: the record must
never be proxied/oranged, and the server must bind only the tailscale interface — this is
deliberate, not a misconfigured A record.
