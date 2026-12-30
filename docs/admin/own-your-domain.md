# Own your domain

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the commands on this page don't run until it ships.

A cairn site serves from a domain that is active on Cloudflare, and setup connects that domain for you. This page is for the person who is about to run setup, or already has, and wants to use a domain registered somewhere else. It gets the domain onto Cloudflare and states what the sign-in email does to the domain's mail. It leaves the run itself to [Create your site](./create-your-site.md), and a part that stalls to [Recover a setup that stopped](./setup-recovery.md).

## Prerequisites

- A domain that is already registered, at any registrar. This page connects a domain you own and doesn't sell you one. To buy one, [register it with Cloudflare](https://developers.cloudflare.com/registrar/get-started/register-domain/) and skip to [Choose the site's address](#choose-the-sites-address), because a domain registered there is active already.
- Access to the domain's DNS settings and its nameservers at your registrar. If you don't control the domain's DNS yourself, stop here and talk to whoever does: an agency, a previous developer, or an IT contact. Guessing or forcing past this risks your organization's existing mail.
- A domain that isn't already active under someone else's Cloudflare account. Such a domain doesn't appear in yours, and setup reports that your account has no domains. The fix is for that person to remove it from their account.

## Add your domain to Cloudflare

Cloudflare calls the settings and records it holds for your domain a zone. A nameserver is the server that answers questions about your domain. Your domain keeps using its old nameservers until you change them, and the change is the step that takes time. Setup needs a domain that is active on your account.

1. In the Cloudflare dashboard, add your domain, following [Cloudflare's guide to adding a domain](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/). Adding it creates the zone and gives you a pair of nameservers.
2. Review the DNS records Cloudflare lists for the zone. [Carry over existing DNS records](#carry-over-existing-dns-records) explains why.
3. If a record from your registrar is missing, add it in Cloudflare's DNS settings before you change nameservers.
4. At your registrar, the company where you bought the domain, replace the domain's nameservers with the pair Cloudflare gave you.
5. Wait until Cloudflare shows the domain as active.

The change spreads across the internet gradually, which is called propagation, and it can take hours. If you run setup before then, the domain isn't in its list. With no other active domain, setup stops before it creates anything. Run `npx cairn new` again once Cloudflare shows the domain as active.

### Carry over existing DNS records

DNS records are the entries that tell the internet where your domain's web traffic and mail go. Your domain probably carries records that have nothing to do with cairn, and mail records are the most common. Setup never edits or deletes a record your zone already holds. It refuses an address that already has an A, AAAA, or CNAME record, and it adds only the records the site needs. Mail records such as MX and TXT don't count, so a domain with live mail can still host the site on its bare address.

Cloudflare, not setup, brings records into a new zone when you add a domain, and its scan can miss a record. Compare the list with what you know before you switch nameservers. Mail that depends on a missing record stops working when the switch takes effect. An owner with live mail is the most exposed here, so read [Turn on sign-in email](#turn-on-sign-in-email) as well.

### You know it worked when

Cloudflare shows the domain as active, and setup finds it after you sign in to Cloudflare. A domain you registered through Cloudflare is active at once, with nothing to copy.

## Choose the site's address

Setup asks for the address right after you sign in to Cloudflare, before it creates anything:

1. If you have several Cloudflare accounts, choose the one that holds your domain.
2. Choose the domain. Setup lists the domains that are active in the account.
3. Enter the address. Setup suggests the domain itself, such as `example.com`. You can enter a name under it instead, such as `www.example.com` or `blog.example.com`.

The site answers at that one address. If you choose `example.com`, setup doesn't add `www.example.com`. Setup refuses an address that already has an A, AAAA, or CNAME record and asks for another. To use that address anyway, first delete the record in Cloudflare. Whatever the record points to, such as an existing website, then stops answering at that address.

When the site's HTTPS certificate is ready, setup confirms that your address answers over HTTPS. This can take up to 15 minutes. If it takes longer, setup stops with the work kept, and running it again resumes at that step.

## Turn on sign-in email

Setup turns on sign-in email during the run. It onboards your site's address for Cloudflare's email sending, and the admin sends each sign-in link from `no-reply@` that address. Everyone other than you signs in through such a link, so [Invite editors](./invite-editors.md) depends on it.

```mermaid
flowchart LR
  accTitle: Diagram of one Cloudflare zone carrying two unrelated record groups
  accDescr: One Cloudflare zone holds two unrelated groups of records. Your organization's existing mail records sit beside cairn's sending records. Only cairn's records carry the sign-in mail from no-reply@yourdomain.

  subgraph zone["Your domain's Cloudflare zone"]
    existing["Existing mail records<br/>left unchanged"]
    added["cairn's sending records<br/>added at email onboarding"]
  end

  added -->|sends| signin["no-reply@yourdomain<br/>sign-in mail"]
```

*One zone holds both groups of records. Setup leaves the existing mail records unchanged. For a site at the domain itself, Cloudflare adds a DMARC policy when the domain has none. That policy also governs mail your organization sends.*

Two different things share this one domain, and they are easy to conflate:

- The address your site sends sign-in mail from is `no-reply@yourdomain`. It uses Cloudflare's sending service.
- Your organization's existing mail on the domain stays as it is and has nothing to do with the site's sign-in mail.

A DMARC record is a mail-policy entry at `_dmarc.yourdomain`. When your domain has none, Cloudflare's onboarding adds one with the policy `p=reject`, and when it already has one, onboarding keeps it unchanged. A `p=reject` policy asks receivers to reject mail that claims to come from your domain without authenticating, and it covers every sender on the domain, not only cairn. Otherwise a receiver rejects mail from any service that doesn't authenticate. Before you run setup:

1. List the services that already send as your domain, such as a newsletter tool, a ticketing system, or a mailing list.
2. Follow each one's instructions for authenticating against your domain's mail records.
3. Do the same for any service you add afterward.

If the site's address is a name under your domain, such as `www.example.com`, Cloudflare adds the entry at `_dmarc.www.example.com`. It then covers mail from that name and leaves mail from `example.com` alone.

A new domain has no sending history, so mail providers can delay mail from it. If someone's first sign-in link doesn't arrive at once, this delay is the usual reason. It isn't a sign that anything is broken.

The running site reads none of your SPF, DKIM, or DMARC records, so a broken record never shows up as a site error. Only `cairn doctor` looks at them. It checks that a DMARC record with a real policy exists, that an SPF record names Cloudflare's mail servers, and that a DKIM record answers under one of a short list of common selector names. A DKIM record under any other name goes unseen, so a missing result there doesn't prove the record is absent.

### You know it worked when

The first email from your site arrives at the address you gave setup. If Cloudflare refuses the email, setup's last screen says so. Your first sign-in link opens in your browser and doesn't depend on that email. [Invite editors](./invite-editors.md) covers getting other people signed in.

## See also

- [Before you start](./before-you-start.md) covers the cost of a domain and of sign-in email.
- [Invite editors](./invite-editors.md) adds the people who sign in with the new email.
- [Recover a setup that stopped](./setup-recovery.md) covers a domain step that stalls.
