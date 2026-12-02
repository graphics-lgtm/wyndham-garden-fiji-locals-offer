# Firebase Enquiry Setup

This project uses Firebase Hosting for the landing page and a second-generation callable Cloud Function to validate enquiries, generate a PDF, and send both the email body and PDF attachment through Resend.

## Prerequisites

- A Firebase project on the Blaze plan, with billing enabled for Cloud Functions.
- Node.js 22 and the Firebase CLI.
- A Resend account with a verified sender domain.
- A reCAPTCHA Enterprise website site key registered for localhost and the deployed site domain.

## Configure the web app

1. Create a Firebase Web App in the Firebase console.
2. Copy its public web configuration into `firebase-config.js`.
3. Create a reCAPTCHA Enterprise website site key, then register it for the web app under Firebase App Check.
4. Put the key in `recaptchaEnterpriseSiteKey` in `firebase-config.js` and allow both the local development hostname and production hostname.
5. Review Google Cloud billing and quota requirements before enabling the reCAPTCHA Enterprise API.

The Firebase web configuration and reCAPTCHA site key are public client values. Do not put email-provider secrets in this file.

## Configure email delivery

1. Verify the sender domain in Resend and choose a sender address on that domain.
2. From the project root, set the secrets when prompted:

   ```powershell
   firebase functions:secrets:set RESEND_API_KEY
   firebase functions:secrets:set RESEND_FROM_EMAIL
   firebase functions:secrets:set ENQUIRY_RECIPIENTS
   ```

Set `ENQUIRY_RECIPIENTS` to the comma-separated list of approved recipients. The function generates a PDF from the enquiry data and includes it with the email. It does not attach ID documents.

## Install and deploy

From the project root:

```powershell
npm install -g firebase-tools
firebase login
firebase use --add
Push-Location functions
npm install
Pop-Location
firebase deploy --only functions,hosting
```

`firebase use --add` creates the local `.firebaserc` project mapping. Keep service-account files and local secrets out of source control.

## GitHub Pages

The repository includes `.github/workflows/pages.yml`. Create a GitHub repository, push the `main` branch, then in the repository open **Settings > Pages** and set the build source to **GitHub Actions**. Each push to `main` will publish the landing page and its assets; the deployment URL appears in the workflow run.

GitHub Pages publishes only the static page. It does not deploy the Cloud Function, send enquiry emails, or generate PDF attachments. Those features remain unavailable until the Firebase function, App Check key, and Resend secrets are configured and deployed.

## Residency documents

The page currently does not upload ID files. If a visitor selects a file, submission is blocked and the page explains that the file is neither sent nor stored. A secure upload flow requires a separate private-storage endpoint, access policy, retention period, and consent wording before it should be enabled.
