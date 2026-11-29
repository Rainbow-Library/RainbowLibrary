# Rainbow Library Website

Static GitHub Pages-ready website.

## Deploy
1. Upload these files to a GitHub repository.
2. In GitHub, open Settings → Pages.
3. Choose Deploy from branch, select `main`, and use `/ (root)`.
4. After deployment, update `sitemap.xml` URLs if using a custom domain or a repository subpath.

The homepage is `index.html`; `.nojekyll` is included for GitHub Pages compatibility.

## Showing Patreon donations on the map

The “Recent donations” panel on `fundraiser-map.html` reads `data/donations.json` from your hosted site. The ZIP includes an empty feed. The map checks for updates every minute while its tab is visible. The link to the Rainbow Library Patreon works independently.

### Start with a manual feed

1. In Patreon on desktop, open **Creator studio → Payouts**, choose the months you need, then select **CSV → Member transaction history**. Download the report from the email Patreon sends.
2. Keep the downloaded CSV private. Check that each gift went through, belongs to the fundraiser, has permission for public display and has not been refunded.
3. Add one record per approved payment to `data/donations.json`. The following fictional record demonstrates the format. Replace it with an actual approved gift before publishing.

```json
{
  "donations": [
    {
      "id": "gift-001",
      "provider": "Patreon",
      "status": "paid",
      "public": true,
      "paidAt": "2026-11-28T14:15:00Z",
      "amountMinor": 500,
      "currency": "EUR",
      "publicName": null
    }
  ]
}
```

4. Use a unique public ID that you assign to the payment, its confirmed date and amount, and the matching currency. If you know only the date, `2026-11-28` is accepted. In this example, 500 euro cents displays as €5. For JPY, 500 minor units displays as ¥500. A null public name displays as “Anonymous”. Publish an alias only with permission. Leave emails, private names, IDs from Patreon and payment credentials out of the public file.
5. Upload the edited JSON with the website and open **Fundraiser map → Recent donations**. Remove entries that are refunded or whose publication permission is withdrawn. Opening the downloaded HTML directly from disk does not fetch the bundled JSON. Use the hosted website to see it.

[Patreon’s guide to the member transaction history report](https://support.patreon.com/hc/en-us/articles/50300672671245-Downloading-your-earnings-and-payout-reports)

### Automating updates

A private server or scheduled backend job can maintain the same JSON, or you can set `feedUrl` in `assets/atlas-directory.js` to a public HTTPS endpoint serving that format. For a separate domain, enable CORS for the website.

Patreon API v2 has a `members:update` webhook that includes membership and charging changes. Use the notification to trigger a check against payment history. Verify payment status, event type, amount and currency before publishing an approved gift. Deduplicate repeated notifications and reconcile refunds. Keep the creator token, webhook secret, raw events and permission records on the private server.

[Patreon API reference](https://docs.patreon.com/) · [Patreon webhook guide](https://www.patreon.com/portal/registration/register-webhooks)
