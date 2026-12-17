# Gallery and passport data

The contact sheet follows the first 12 entries in the [public gallery feed](https://photography.mislavjc.com/api/photos). The gallery supplies a shot date but no publication timestamp or album ID. Each link uses the gallery’s own `/photo/<id>` route.

To refresh the passport trails, read the same feed in order. Test each public `(lon, lat)` point locally against [Natural Earth 1:10m Admin 0 countries](https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_0_countries.zip) (v5.1.1). Keep only points strictly inside a single polygon whose `ADM0_A3` appears in `public/foot/stamps.json`. Skip missing locations, boundaries and unmatched points. Never send locations to a geocoder or save them in the repo.

Write the first 12 matching IDs per stamp to `trails.json` and their country names to `countries.json`. The room loads the ID list only on demand, then filters the live feed so removed shots disappear.
