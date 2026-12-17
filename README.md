# Duel Vault – Yu-Gi-Oh! Collection PWA

A mobile-first, installable web app for scanning, cataloguing and manually confirming Yu-Gi-Oh! card values.

## Included
- iPhone camera/photo capture
- Live camera mode with simultaneous card-shaped region detection and OCR-assisted identification
- Green overlay for cards matched to saved collection entries; red for recognised cards not in the collection; amber while reading
- OCR-assisted name/card-number recognition using Tesseract.js
- YGOPRODeck v7 card lookup, artwork, set/rarity/printing details
- Local IndexedDB collection database
- Printing selection and condition/edition notes
- Market search links for Cardmarket, eBay UK and PriceCharting
- Manual GBP valuation confirmation and checked status
- JSON export/import backup
- PWA manifest and service worker

## Important limitations
- This is a first working prototype, not an App Store-native application.
- Live vision is a prototype using OpenCV quadrilateral/card-shape detection plus OCR of the card title area; it is not a trained end-to-end object-recognition model. It works best with separated, upright, well-lit cards. Overlapping, angled, sleeved/glare-heavy, distant or partially hidden cards may be missed or misidentified. Verify each result before adding.
- YGOPRODeck card/set prices are indicative. The API's card-level Cardmarket price is in EUR and is not a condition-specific sold-price valuation. TCGplayer data was removed from API v7.
- Marketplace links open searches; they do not scrape websites or guarantee sold-price access. Automated marketplace price ingestion requires approved APIs/partner access and may need server-side credentials.
- Data is local to this browser installation. Use Export regularly. This version does not synchronise across devices.
- A selected GBP valuation is your confirmed estimate, not an appraisal or grade.

## Publish it so your iPhone can install it
The site must be served over HTTPS for camera access and reliable PWA installation.

### Easiest free route: GitHub Pages
1. Create/sign in to a GitHub account.
2. Create a new public repository named `duel-vault`.
3. Upload the contents of this folder (not the containing folder) to the repository root.
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish. Your URL will look like `https://YOUR-USERNAME.github.io/duel-vault/`.

### Install on iPhone
1. Open that HTTPS URL in **Safari** on your iPhone.
2. Tap **Share** (the square with the upward arrow).
3. Choose **Add to Home Screen**.
4. Leave **Open as Web App** enabled if shown, then tap **Add**.
5. Launch **Duel Vault** from the new Home Screen icon and allow camera/photo access when prompted.

## Local development
Serve this folder using any static HTTPS-capable host. For desktop testing, `python -m http.server 8000` serves it locally, but camera access on iPhone requires HTTPS (or localhost on the same device).

## Data and privacy
Collection entries and uploaded scan photos are stored in IndexedDB on the device. Card data is requested from YGOPRODeck. OCR is performed in the browser via the Tesseract.js CDN. Do not store sensitive information in the collection.
