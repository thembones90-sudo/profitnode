# BLOODWORKS RADAR GRAB
Load this folder unpacked via brave://extensions (Developer mode). Pin it. Open a KP search, choose 1 to 10 pages (default 3) and click INITIATE SWEEP. It reads the results pages only and sends the sanitized listing HTML to the authenticated PROFITNODE tab, which runs the sweep.

It never opens ads by itself. Versions 1.1 to 1.3 did, and KP answered with its "Nisam robot" check. When the owner opens an ad from the last sweep, ad_reader.js reads the page on screen, without any request, RADAR regrades that ad, and the verdict appears in the corner of the KP page. The verdict separates asking price, estimated postage, reference values, and the resulting gap. It reads the title, description, and KP condition; it does not analyze photos. Seller-stated missing accessories are warnings, with no invented price deduction. If KP shows the robot check during a sweep, the sweep stops; do not retry, hide or work around it.

When the owner clicks a KP saved-search notification, the list that opens is read from the screen, without any request, and its ads are added to the last sweep. The result ("3 new, 1 good deal") appears in the corner of the KP page. Only lists opened that way (`/sacuvana-pretraga-obavestenje/` or `saved=true`) are read; the notifications page itself is never read or polled.

If delivery fails, the captured data remains available in the popup for retry or manual paste. No token access, no additional backend.
