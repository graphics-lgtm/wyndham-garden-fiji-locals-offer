# Wyndham Garden Fiji booking and ID uploads

GitHub Pages serves the landing page. Its booking button opens a Google Apps Script web app. Guests can submit an enquiry without a file or attach a JPG, PNG, or PDF up to 5 MB with consent. The script saves the ID to a private Drive folder, emails the enquiry PDF, and puts a restricted Drive link in the email. A daily cleanup permanently deletes uploaded IDs once they reach 90 days.

## Deploy the booking form

1. Sign in to the hotel-managed Google Workspace account that should own the folder and run the booking app. Create or open the hotel's standalone Apps Script project.
2. Copy the contents of `apps-script/Code.gs` to the script's `Code.gs`. Create an HTML file named `Booking` and copy `apps-script/Booking.html` into it. In **Project Settings**, enable the manifest display and copy `apps-script/appsscript.json` into the manifest. The manifest enables the advanced Drive service. Projects attached to a standard Google Cloud project also require the Drive API to be enabled in that project.
3. Confirm the enquiry recipients and residency reviewers in `Code.gs`. Run `setup_` once from the Apps Script editor under the deploying account and authorize the requested permissions. Confirm that the created Drive folder's general access is **Restricted** and that only the intended Reservations and Sales accounts have viewer access.
4. Deploy a version as a **Web app**, set **Execute as** to **Me**, and allow **Anyone** so guests can open it without signing in. Use the public URL ending in `/exec`. If the Workspace account does not allow anonymous web apps or cannot share with the chosen reviewers, ask the hotel's Workspace administrator to review those settings.
5. Open the deployed form in a signed-out browser. Submit test enquiries with and without a synthetic sample ID. Confirm the enquiry email arrives, the reviewer can open the Drive link while signed in, and the file is inaccessible in the signed-out browser. Check that the daily cleanup trigger is installed.

See [Apps Script web app deployments](https://developers.google.com/apps-script/guides/web) and [advanced Google services](https://developers.google.com/apps-script/guides/services/advanced).

## Connect the landing page

Set the link in the booking section of `index.html` to the public Apps Script `/exec` URL and publish through the Pages workflow on `main`. Confirm the booking link opens and the optional ID field is enabled in a signed-out browser.

The Apps Script source is kept in the local `apps-script` folder. Deploy those files through Apps Script before publishing the landing page change.
