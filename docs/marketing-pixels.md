# Marketing pixels

Optional. Each pixel loads only when its env var is set **and** the visitor accepts cookies.
Payloads never include phone, email, names or amounts.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta (Facebook/Instagram) Pixel ID. Defaults to `4733685683570239` (set empty to disable) |
| `NEXT_PUBLIC_TIKTOK_PIXEL_ID` | TikTok Pixel ID. Defaults to `DCR3K7BC77U8PGS3FNVG` (set empty to disable) |

Set them in the production frontend environment (not in `.env.example`; the deploy
pipeline does not ship that file).
