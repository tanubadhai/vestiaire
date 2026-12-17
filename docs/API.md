# Local REST contract

Base path `/api`. Use JSON with same-origin requests. Replace R with garments, outfits or plans. IDs are 24 lowercase hex digits.

| Request | Result |
|---|---|
| GET /R | 200 array in ascending creation order |
| GET /R/:id | 200 single document |
| POST /R | 201 saved document |
| PUT /R/:id | 200 updated document. Requires core fields again. Omitted optional fields generally persist. Omitted price clears it |
| PATCH /garments/:id or /outfits/:id | 200 after sending {"favorite":true} or false |
| DELETE /R/:id | 204 empty body |
| GET /photo/:garmentId | 200 image/webp for uploaded photos. Seed images use the returned asset path |

Garments require name, category, colour and an image on creation. Category accepts Tops, Bottoms, Outerwear, Dresses, Shoes or Accessories. Optional subcategory, brand, season, nonnegative numeric price and shared metadata. Image is a base64 data URL with image/jpeg, image/png or image/webp. Keep decoded bytes at or below 5 MiB and pixels at or below 24 million. JSON parser limit is 7 MiB. Omit image on edit to retain it.

Garments and outfits accept occasion, aesthetic, notes and boolean favorite. Short fields have a 100-character limit. Notes allow 2,000. Outfits need a name and 1–40 items. Replace the example ID with a real garment ID.

```json
{"name":"Late lunch","occasion":"Weekend","items":[{"garment":"0123456789abcdef01234567","x":40,"y":60,"size":45,"angle":-12}]}
```

Plans require date as YYYY-MM-DD and outfit as an existing outfit ID. PUT changes the assigned look or date.

Errors use an error string. 400 means malformed input or invalid ID, 403 rejected host or origin, 404 missing record, 409 dependency conflict or occupied date, 413 excessive payload, 500 unexpected failure. The client should display the message and retain drafts. No pagination or server-side search.
