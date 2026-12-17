# Data model

MongoDB provides an ObjectId and Mongoose timestamps per parent. The demo uses a real mongod with WiredTiger. The memory-server package manages the process. The default non-test path persists in .local/db. Tests omit the path, ignore the application URI and request cleanup.

## Garments

One document owns metadata and either an asset path or a normalized WebP Buffer. Projection excludes the buffer from routine reads. This keeps an upload and its metadata together. The trade-off is larger database backups and the BSON document size ceiling. Sharp re-encodes inside a 1,000-pixel square without enlarging. Standard list responses supply updatedAt for photo cache invalidation.

## Outfits

An outfit owns its ordered items. Each embeds garment ObjectId, x, y, size and angle with no independent subdocument ID. The array travels as one atomic document update. Its first item paints behind the last. A square layer uses one size for width and height and contains the image proportionally. Replacing a garment photo updates every composition referencing it. Historical snapshots would need versioned assets.

## Plans

Each document references an outfit and stores a unique ISO calendar date. A string avoids UTC midnight shifts. Date uniqueness permits a look on several days while limiting a day to one look. There is no wear collection.

## Integrity

The API deduplicates garment IDs and compares countDocuments against the unique set. It refuses to remove a garment found under items.garment and an outfit found under a plan. MongoDB references alone do not enforce these rules. The API queue cannot protect direct database edits. Index items.garment and plans.outfit if collections grow. Keep date uniqueness scoped to user ID if accounts are added.

Writes request acknowledgement and journalling. The local helper also flushes before shutdown. Stop the server before moving database files. Use a supported database backup tool for real collections.
