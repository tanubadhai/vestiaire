# Explaining Vestiaire

## First pass in everyday language

Imagine an archive of paper dolls. The wardrobe keeps one original of each piece. The studio is a table where you can position copies. The lookbook keeps instructions for laying them out again. The calendar points to a page of that book. Insights counts which originals the pages mention. A page cannot tell you whether someone actually wore an outfit.

Think of React as the person arranging the display, Express as the desk receiving requests, Zod as the form checker, Mongoose as the filing system and MongoDB as durable storage. A garment ID is a catalogue number. The desk checks other pages before letting you discard an original. The undo stack is a short pile of previous arrangements on the table. It goes away when you leave.

## Reading order

Start with the [file map](ARCHITECTURE.md). Open frontend/index.html and follow main.jsx into workspace.js. Read Wardrobe.jsx alongside ui.jsx. Keep Studio.jsx open next to Collections.jsx to see why one renderer is important. Then trace app.js into models.js, services.js and database.js. Review seed.js, stats.js and both files under tests. Use [API](API.md) and [database](DATABASE.md) to compare the wire format to stored documents.

## Second pass at interview depth

### Startup and rendering

Node runs backend/start.js as an ES module. Top-level await establishes a database connection before listen. A seed run writes sample records and closes. Development mounts Vite middleware. Production serves the compiled frontend and returns index.html for client routes. React mounts App under BrowserRouter, which matches the current URL and subscribes to navigation.

useWorkspace starts with null data. Its effect starts three GETs together. Promise.all returns results in input order even if the database finishes them in another order. Context provides the arrays, save and warn. A setter schedules a React render. React reconciles the next element tree with the current DOM. Keys identify individual gallery records. A changed Composer key intentionally starts a fresh editor.

Props are parent inputs, like the items passed to Board. State is component memory, like the active index. A ref stores a stable handle, like the dialog node. An event handler closes over the values of its render. The workspace uses a functional state update to merge a completed request with the latest collection. Initial reads fail together, so the UI offers retry.

### Add a piece from click to next reload

1. Add piece sets the selected row to an empty object. Editor mounts a native dialog. Fields supplies matching name attributes for FormData.
2. The photo handler checks type and byte length. FileReader asynchronously builds a data URL, so the preview can appear before the upload. The save handler prevents normal form navigation and converts the optional price to a number.
3. save selects POST for a new record and PUT when an ID exists. fetch serializes JSON. An HTTP failure still resolves the fetch promise, so api tests response.ok and throws a meaningful Error.
4. The local host and origin middleware runs first. express.json parses a bounded body. A resource-specific closure captures the Mongoose model and Zod schema. enqueue serializes writes. Zod strips unrecognised fields, and photo handles the raw image separately.
5. Sharp checks the decoded format and dimensions, applies orientation, scales the image and encodes WebP. Mongoose creates the garment. The response omits its Buffer. React prepends the returned record and closes the editor. The image element uses /api/photo/:id with an updatedAt query string.
6. A reload repeats the list query. The server sorts ascending, so a new piece can move from the top to the end. A failed save keeps the form open. Editing without a new photo leaves the old bytes untouched.

### Compose, save and reconstruct

Think of a square sheet divided into 100 units along each axis. Positions measure the centre of a layer from the top left. The square image box has a single size. The photo fits inside without stretching. Rotation occurs around the centre.

For a pointer drop, x = 100 × (clientX − boardLeft) / boardWidth. For an existing layer moving 60 pixels right on a 600-pixel board, the change is 10 units. Starting at 35 gives 45. On a 320-pixel board that centre is now at 144 pixels. A size of 40 occupies 128 pixels there. A rotated corner may be clipped.

The tray gives native drag-and-drop a garment ID. A click adds a layer at the centre. useDrag handles existing layers. During movement the element receives a temporary CSS translate, avoiding a React update per pointer event. Release removes the preview translation and stores the clamped percentage. Arrow keys change one unit. Toolbar buttons change two. Native range inputs edit size and angle.

commit records the old array and selection, then installs the next immutable array. Earlier siblings paint behind later siblings. Moving a layer to the front appends it. Undo restores a snapshot. Reset commits an empty array. Up to 60 previous states survive, and slider changes can consume several entries.

Save look combines form metadata and items. Express validates 1–40 items and checks that each distinct garment exists. Mongoose casts IDs to ObjectIds and embeds the transforms in a single outfit. The response updates context. Lookbook and Studio share Board, which resolves IDs against the garment list and reapplies the same styles. Opening Edit look navigates to /studio/:id. The current look supplies initial values. Saving again updates the existing document.

### Plan, delete and measure

Choosing an outfit for a date creates a plan or updates the current plan. The unique date index rejects duplicate days. A guarded delete first checks references and returns 409 while a dependency exists. A successful 204 has no JSON body. The client removes the corresponding row. The safe deletion order is plan, look, garment.

stats counts garments per category and colour. For each garment it counts outfits whose items include that ID using some. Two copies on one board count once. The worst case visits G × O × L items for G garments, O outfits and L layers per look. An alternative builds a Set per look and increments a Map once per distinct ID. That reduces counting to roughly O(G + total layers) before sorting.

### What to demonstrate independently

Use DevTools Network to inspect one POST and PUT. Compare their IDs with the next GET. Use a breakpoint in references and predict the count for duplicate IDs. In the Studio, calculate the expected percentage before dragging. In tests/api.test.js find the assertion that proves layer order survives. Explain why a successful build alone cannot prove any of that.

## Interview practice

1. **What user problem did you choose?** Forgotten clothes and scattered references. A visible collection and reusable compositions help people recombine existing pieces.

2. **Why MERN here?** React handles local interaction, Express and Node share JavaScript with the client, and MongoDB embeds a variable length composition naturally.

3. **What is Vite doing?** It transforms browser modules in development and creates the production assets in frontend/dist.

4. **Why a single root package?** One lockfile and one command set simplify a local assessment. The client and server still have distinct entry points.

5. **What happens on direct navigation to /lookbook?** Express returns the SPA shell. BrowserRouter reads the path and renders Lookbook after the initial requests resolve.

6. **Why wait for MongoDB before listening?** It avoids accepting writes while storage is unavailable at startup.

7. **What does asynchronous mean in this app?** Node can process other events while waiting for database I/O. The awaiting function resumes when its promise settles.

8. **What can still block progress?** Long synchronous JavaScript blocks the event loop. The write queue also intentionally makes later writes wait for an earlier decode.

9. **Why Promise.all?** The three initial reads are independent. Starting them together reduces waiting, with the trade-off of a shared error state.

10. **What does Context solve?** Components can access the current records and mutations without forwarding them through every routing component.

11. **What belongs in local state?** The current filters, modal selection, draft layers and undo history belong to their screen. Saved records are shared.

12. **Which fields are uncontrolled?** Most metadata inputs use defaultValue and are read via FormData on submit. The sliders are controlled by active layer state.

13. **Why immutable updates?** New arrays signal changes to React and avoid changing arrays held by undo snapshots.

14. **What does useRef do here?** Modal stores the native dialog reference and calls showModal after mounting.

15. **Why use an effect for loading?** Rendering should compute UI. Fetching is synchronization with an external system after mounting.

16. **How are favourites updated?** HeartButton sends PATCH with a boolean, waits for success and replaces the corresponding record through save.

17. **What is a REST resource here?** A garment, outfit or plan has a collection URL and an individual URL containing its ID.

18. **How does PUT differ from PATCH here?** PUT requires the core resource fields again. PATCH is a narrow favourite toggle. PUT uses $set so some omitted optional values survive.

19. **When does fetch reject?** A network failure rejects. HTTP 400 or 500 still produces a Response and needs an explicit ok check.

20. **Why check status 204?** There is no response body. Calling json on it would fail after a successful delete.

21. **What does middleware order change?** Parsing must precede controllers. API errors and unknown endpoints must be handled before the SPA fallback.

22. **Why validate IDs?** A malformed ID should yield a clear 400 before Mongoose tries to cast it. A well-formed absent ID yields 404.

23. **Why both Zod and Mongoose?** Zod defines the accepted request shape. Mongoose handles storage types, references, indexes and timestamps. Direct writes bypass Zod.

24. **How is arbitrary query input limited?** The client cannot supply a raw database filter. Routes parse scalar IDs and construct updates from accepted fields.

25. **How is a disguised file caught?** The decoder verifies the actual format against the declared data URL and must successfully encode a new image.

26. **Why 7 MiB JSON for 5 MiB files?** Base64 grows by about one third, plus JSON metadata. The decoded size is checked independently.

27. **Why restrict pixels too?** Small compressed files can expand to large memory allocations. The decoder limits input pixels.

28. **Why store WebP?** One normalized browser format simplifies serving and can preserve transparency. Re-encoding is lossy.

29. **Why exclude image from ordinary queries?** Gallery JSON stays small. The browser requests the binary separately and can cache it.

30. **What is the data modelling trade-off for photos?** Embedding avoids orphaned files, but makes storage and backups heavier. Object storage is a future alternative.

31. **Why embed transformations?** They are owned by one look and normally change together. A single document update preserves their order.

32. **Why reference garments?** Multiple outfits reuse one record. Editing a photo affects each look without rewriting every document.

33. **Does ref enforce foreign keys?** No. references and remove explicitly query related collections.

34. **What does items.garment mean in a query?** MongoDB checks that path through the embedded array for a matching garment ID.

35. **Why deduplicate before countDocuments?** Two layers referencing one garment still match one garment document. Comparing against raw layer count would reject valid duplicates.

36. **Can the queue replace transactions?** Only cooperating writes in this process are sequenced. External writers need a different concurrency strategy.

37. **What if a queued operation rejects?** The caller receives its rejection. The stored tail catches it so future work can proceed.

38. **How does MongoDB persist locally?** The helper launches mongod with a stable WiredTiger path and journalled writes. Test runs use temporary paths.

39. **What bug did restart testing reveal?** A fresh connection saw pieces but no looks. Journalled acknowledgements and a local flush were followed by two successful count checks. The exact failure mechanism was not independently isolated.

40. **Why percentage centres?** The same saved composition can be rendered at different square sizes without saving screen pixels.

41. **What does translate(-50%,-50%) do?** It moves the box by half its own dimensions so left and top describe its centre.

42. **What if the layer is fully covered?** Choose it by number and name in the layer selector, then bring it forward or move it with buttons.

43. **Why avoid React state on every drag move?** Direct temporary translation keeps pointer tracking independent of rendering the whole tray and form.

44. **How do you avoid distorted photos?** The square box scales proportionally and object-fit contain preserves the photo aspect ratio.

45. **What determines stacking order?** The items array determines DOM order among positioned siblings. Front and back controls rewrite that array.

46. **What does Undo omit?** Metadata edits and database history. It only restores local layer snapshots and selection.

47. **Why store dates as strings?** A planned day is a calendar value. UTC conversion could shift a midnight timestamp to another day.

48. **How could two users plan the same date?** Add an owner to every document and a compound unique index on owner and date, then enforce ownership server-side.

49. **What does most styled measure?** The number of distinct saved outfits containing each garment, independent of calendar entries.

50. **How would you compute cost per wear?** First record actual dated wear events. Divide purchase price by confirmed wears and show unavailable for zero or missing price.

51. **How does testing avoid user data?** connect(true) ignores MONGODB_URI and creates a temporary MongoDB instance. The browser test starts its own Express listener.

52. **What does Supertest verify?** It issues HTTP requests to Express and asserts response codes and bodies with real Mongoose queries.

53. **What does Playwright add?** It checks rendered controls, pointer and keyboard behaviour, image loading, navigation and persistence after a browser reload.

54. **How was a database failure tested?** A Vitest spy makes Garment.find throw. The test checks that a generic 500 response hides the internal message.

55. **Why not expose this server publicly?** Loopback and origin checks provide no user identity. A client with access can read and change the full collection.

56. **What accessibility decisions matter most?** Every placement operation has a keyboard or button path. Native dialogs, labelled controls, visible focus and reduced motion support navigation.

57. **What design decision makes the gallery practical?** Consistent square image fields and restrained captions make garment silhouettes easy to compare.

58. **What would you build next?** Recover unsaved drafts, normalize tags and strengthen concurrent editing before adding optional creative features.

## Two-minute demo

- **0–20 seconds** Open Wardrobe. Filter Tops, clear the filter, search for jeans and star a piece.
- **20–45 seconds** Add a small photo. Name it, choose a category and colour, then open the piece to show retained information.
- **45–80 seconds** Open Studio. Drag two pieces, tap a third, rotate, resize, change order and undo. Explain percentage positions. Save with a name and occasion.
- **80–100 seconds** Find the saved look, open Edit look and refresh. Show that the arrangement survives. Schedule it on a date.
- **100–120 seconds** Show Insights and distinguish styling from wear. Explain why a scheduled look cannot be deleted and why the demo stays local.

Use this as a study aid. Demonstrate changes you understand and distinguish your own work, Codex assistance and actual Code0 sessions.
