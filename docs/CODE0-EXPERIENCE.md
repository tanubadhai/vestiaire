# Vestiaire · CodeZero review record

17 December 2026 · [Project baseline](code0-evidence/baseline.txt) · CodeZero 2.3.4 in VS Code

**Five activities completed in one CodeZero chat using OpenRouter Auto (free).** Codex operated VS Code for the user and supplied short descriptions from the local project. The replies are based on those prompts. CodeZero did not independently index the repository. The screenshots document assisted use and do not establish personal candidate operation.

[Free tier before the session](code0-evidence/00-free-tier.jpg) · [Architecture](code0-evidence/01-codezero.jpg) · [API](code0-evidence/02-codezero.jpg) · [Studio](code0-evidence/03-codezero.jpg) · [Restart](code0-evidence/04-codezero.jpg) · [Security](code0-evidence/05-codezero.jpg)

CodeZero showed [7 of 50 daily free-model requests used](code0-evidence/06-usage.png) at the [final status check](code0-evidence/06-free-status.jpg). The counter measures daily requests, not completed activities or account charges. No paid model was selected and no credits were purchased.

The first API turn ended without a visible answer. The same prompt was retried on the free route after the studio question. This accounts for the order in the screenshots. The five reviews informed the decisions below. The regression test and Git Tree checks preceded these replies.

[Extension setup](code0-evidence/00-setup.jpg) · [Submitted prompt](code0-evidence/01-prompt.jpg) · [Provider error](code0-evidence/01-provider-error.jpg)

CodeZero's Copilot option was selected for the attempted chat. The installed executable was a launcher and reported the CLI was missing. [Graph](code0-evidence/01-graph.jpg) returned zero nodes. [Functions](code0-evidence/03-functions.jpg) reported no recognised remote. The repository remained unpublished. The approved prompts went to OpenRouter. CodeZero's Git Tree showed commit 8167ad3 and the diffs for the five investigations. The Git Tree diff screenshots omit the right-hand commit metadata panel for privacy. A green line in a diff can reflect formatting alone.

## 1. Architecture and controller planning

**[CodeZero reply 1](code0-evidence/01-codezero.jpg)**

> 1. Vestiaire architecture review. backend/start.js awaits connect() then Express listens on loopback. React useWorkspace() calls Promise.all for /api/garments, /api/outfits and /api/plans before setting shared Context. Explain the failure trade-off and propose a controller split that preserves shared CRUD. 90 words max. Use only these facts, no tools, edits or web.

**Review and decision.** CodeZero identified that one rejected request blocks the combined state update. It suggested separate controllers for each resource. The source confirms that useWorkspace waits for all three requests. They can finish at different times. Splitting Express controllers alone would leave Promise.all unchanged, so partial loading would also require separate React loading and error states. Keep the shared CRUD implementation for now.

**Investigation.** Compared the [startup diff](code0-evidence/01-startup.png) with [workspace.js](code0-evidence/01-workspace.png). Express waits for connect(), then serves the production bundle or Vite middleware. In React, useWorkspace() launches GETs for garments, outfits and plans together. One rejected request prevents the combined set call. Context passes the result to the [gallery](code0-evidence/wardrobe1440.png).

**Decision.** Keep the shared routes while there are only three resource types. If validation policies diverge, extract a controller factory parameterised by model and schema. This preserves shared status handling while allowing resource-specific hooks. No production change was necessary.

## 2. MongoDB integrity and deletion

**Local activity.** Inspected [references, remove and enqueue](code0-evidence/02-references.png) in CodeZero. Garment IDs are deduplicated before counting matching documents. The server checks items.garment before deleting a garment and checks plans before deleting an outfit. The promise queue serialises cooperating mutations only within one process.

**Verification.** In an isolated browser run, attempting to remove Leather Bomber returned [HTTP 409](code0-evidence/browser.txt) and displayed the [dependency message](code0-evidence/02-conflict.png). [API tests](code0-evidence/tests.txt) also confirmed date uniqueness, scheduled outfit protection and missing references. Keep these safeguards for the local demo. Multiple writers would require coordinated database operations.

**[CodeZero reply 2](code0-evidence/02-codezero.jpg)**

> 2. Vestiaire API integrity. In backend/services.js, remove checks Outfit.exists({'items.garment': id}) and Plan.exists({outfit:id}) before deletion. enqueue serializes writes within a Node process. Explain HTTP 409 versus 404, why ObjectId refs alone are insufficient, and one multi-process race fix. 90 words max, facts provided only, no tools or edits.

**Review and decision.** CodeZero correctly distinguished a dependency conflict (409) from a missing record (404). It proposed using $pull in a transaction with majority acknowledgement. That could remove items from saved looks, contrary to the preservation requirement. Keep the guards. With multiple writers, require both reference creation and deletion to coordinate on the same parent document and retry write conflicts. Acknowledgement alone cannot enforce that invariant.

## 3. Studio tracing and responsive layout

**Local activity.** Inspected [Layer in the Studio diff](code0-evidence/03-studio.png). Pointer movement temporarily updates translate. Release divides pixel movement by board width divided by 100. Moving 60 px right on a 600 px board adds 10 percentage points. Starting at 35% yields 45%, or 144 px at 320 px width. This calculation is a worked example.

**Verification.** In the actual [desktop composition](code0-evidence/03-composition.png), the test dragged a garment, nudged it by keyboard, added another, reordered, removed and restored a layer and changed the sliders. It captured the [actual POST](code0-evidence/browser.txt), reloaded the editor, switched to [390 px](code0-evidence/03-reopened.png) and compared rendered transforms in array order. Both layers matched. A potential usability improvement is merging consecutive slider updates into one undo step.

**[CodeZero reply 3](code0-evidence/03-codezero.jpg)**

> 3. Vestiaire Studio trace. Layer previews drag using CSS translate, then adds dx/(boardWidth/100) to x on release. Board renders ordered items with x, y, size, angle and garment ID. Trace 60px right from x=35 on a 600px board, then reopen on 320px. Explain array stacking and improving slider undo. 90 words max, no tools or edits.

**Review and decision.** CodeZero calculated x = 45 correctly but misread the stored value as pixels on reopen. Studio.jsx sets left to x + '%'. The centre is at 144 px on a 320 px board. The stacking explanation holds for ordered siblings, but translation alone does not promote a layer. The suggested x-only snapshot would miss size and angle. A better improvement would record one complete pre-slider snapshot per gesture.

[Chrome measurement](code0-evidence/03-position.txt) on the built application with temporary MongoDB data showed the effect of the gesture library’s 3 px tap threshold. On a 600 px board starting at 35%, 60 px pointer travel produced 57 px of movement and saved 44.5%. Reopening on a 320 px board placed the centre at 142.39 px. With 63 px pointer travel the effective movement was 60 px, the saved value was 45% and the reopened centre was exactly 144 px.

## 4. Restart debugging and test improvement

**Local activity.** Reviewed the [database.js diff](code0-evidence/04-database.png). The earlier missing-look incident prompted journalled acknowledgement and a managed shutdown flush. These changes and a passing restart do not identify the original cause conclusively.

**Change and verification.** The [initial check](code0-evidence/restart.txt) compared counts and IDs. Codex added [a Vitest regression](../tests/persistence.test.js) and [snapshot helper](../tests/fixtures/snapshot.js). Two child processes reuse a newly created temporary directory, with the application's MongoDB URI removed. Only the first seeds. The test verifies nine garments, three looks, valid references, finite transformations, then exact equality of garment IDs, outfit IDs and ordered layers after a clean restart. It removes its temporary directory after use. [All six tests passed](code0-evidence/expanded-tests.txt). Abrupt power loss remains untested.

**[CodeZero reply 4](code0-evidence/04-codezero.jpg)**

> 4. Vestiaire debugging. A historical restart found 9 garments and 0 of 3 looks. Now w:1, j:true and fsync before shutdown are used. A Vitest test seeds only once, starts two successive processes against one temporary WiredTiger directory and compares IDs and ordered transforms. What does this prove, what is uncertain, what next test? 90 words max, no tools or edits.

**Review and decision.** CodeZero recognised that successive clean restarts exercise a narrower case than simultaneous writes or abrupt shutdown. It suggested interrupting concurrent writes. That experiment was deferred. A safer follow-up would use two clients against one disposable server with controlled failure injection. The test verifies this fixture and shutdown path. It cannot establish the original cause or guarantee survival of every crash.

## 5. Defensive review and maintainability

**Local activity.** Reviewed [photo validation](code0-evidence/05-upload.png) in the services diff and compared it with the client upload checks. The server checks the declared type, decoded bytes, decoded format and pixel limit before WebP conversion. The byte ceiling is 5 MiB and the pixel limit is 24 million. Re-encoding fits within 1,000 × 1,000 pixels.

**Verification.** [The test run](code0-evidence/expanded-tests.txt) covered malformed, oversized and mismatched uploads, rejected a foreign origin and checked a generic database error. Git ignore checks matched .env and .local/db. [Lint passed](code0-evidence/lint.txt) after adding an explicit URL import to the new test. [The build passed](code0-evidence/build.txt) with ignored use-client directive warnings.

**Decision.** Keep the app on loopback. Before public deployment add authentication, server-side ownership checks, owner-scoped date uniqueness, upload rate limits and separate managed database storage. A host check alone cannot identify a user.

**[CodeZero reply 5](code0-evidence/05-codezero.jpg)**

> 5. Vestiaire defensive review. Express binds loopback and checks host and origin. No accounts. Sharp checks decoded image type, 5 MiB and 24 million pixels, then re-encodes WebP. Rank the most important remaining local and public release risks. Explain ownership and one maintainability improvement. 90 words max, no tools or edits.

**Review and decision.** CodeZero prioritised unauthenticated access and image processing load and recommended centralising upload rules. The loopback listener limits reachability but does not establish user identity or ownership. The size and pixel caps reduce resource use. No successful resource exhaustion or decoder exploit was demonstrated. Keep the app local, centralise the duplicated limits in a future change and require authentication and owner-scoped queries before public release.
