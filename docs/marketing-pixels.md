# Marketing pixels

Optional. Each pixel runs only when its ID is configured.

- **Meta** loads only after the visitor accepts cookies.
- **TikTok** uses TikTok's consent mode: the base code is on every page (so TikTok's
  setup checker can detect it) but calls `ttq.holdConsent()` and sends no events or
  cookies until the visitor accepts (`ttq.grantConsent()`). Declining calls `ttq.revokeConsent()`.

Payloads never include phone, email, names or amounts.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta (Facebook/Instagram) Pixel ID. Defaults to `1220657440517463` (set empty to disable) |
| `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | TikTok Pixel ID. Defaults to `DCR3K7BC77U8PGS3FNVG` (set empty to disable) |

Set them in the production frontend environment (not in `.env.example`; the deploy
pipeline does not ship that file).
