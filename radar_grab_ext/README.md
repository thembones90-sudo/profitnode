# BLOODWORKS RADAR GRAB
Load this folder unpacked via brave://extensions (Developer mode). Pin it. Open a KP search, choose 1 to 10 pages (default 3) and click INITIATE SWEEP. It reads the results pages only and sends the sanitized listing HTML to the authenticated PROFITNODE tab, which runs the sweep.

KP opens ads without reloading the page, so the reader runs on every KP page and follows the address (1.6.5). It reads nothing but the ad on screen and makes no requests.

Click a RADAR verdict in the corner of KP to switch to RADAR in the existing PROFITNODE tab, or open that page if no tab exists. RADAR restores its saved sweep in place and opens that exact ad, temporarily showing it even when a filter hides its grade. Saved filters do not change. If there is no saved sweep, RADAR shows its empty state. The × only dismisses the verdict. The KP page stays open.

After files in this folder are updated, click **Reload RADAR GRAB** in the extension popup. You can also bind **Alt+Shift+R** at `brave://extensions/shortcuts`; Brave may leave the suggested key unassigned. The first update to version 1.6.4 needs one manual reload in `brave://extensions` so Brave loads the new popup and command. Later updates use the popup button. Reloading does not clear the extension's saved data or open any KP pages.

It never opens ads by itself. Versions 1.1 to 1.3 did, and KP answered with its "Nisam robot" check. When the owner opens an ad from the last sweep, ad_reader.js reads the page on screen, without any request, RADAR regrades that ad, and the verdict appears in the corner of the KP page. The verdict separates asking price, estimated postage, reference values, and the resulting gap. Serbian Latin and Cyrillic seller phrases are interpreted conservatively and quoted as seller words. Deal grade profit floors are €15/€25/€40 for A/S/GOD, with estimated postage included. It reads the title, description, and KP condition; it does not analyze photos. Seller-stated missing accessories are warnings, with no invented price deduction. If KP shows the robot check during a sweep, the sweep stops; do not retry, hide or work around it.

When the owner clicks a KP saved-search notification, the list that opens is read from the screen, without any request, and its ads are added to the last sweep. The result ("3 new, 1 good deal") appears in the corner of the KP page. Only lists opened that way (`/sacuvana-pretraga-obavestenje/` or `saved=true`) are read; the notifications page itself is never read or polled.

If delivery fails, the captured data remains available in the popup for retry or manual paste. No token access, no additional backend.

KP condition (1.6.7): each card carries KP's own condition (new, unused or used), read from the data KP already embeds in the results page and matched by ad number. Nothing extra is opened or fetched. RADAR still grades new and unused items, but never learns prices from them, because shops list new cards as "unused" at retail prices.
