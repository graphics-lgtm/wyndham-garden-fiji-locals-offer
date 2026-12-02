# Cloud Functions

Install dependencies from this directory with `npm install`. The `submitEnquiry` callable requires Firebase App Check and the `RESEND_API_KEY` and `RESEND_FROM_EMAIL` secrets. It validates form data, generates a PDF, and emails the body plus PDF attachment to the configured Wyndham recipients.

Deploy from the project root with `firebase deploy --only functions` after selecting a Firebase project and configuring the secrets. See `../SETUP.md` for the full setup steps.
