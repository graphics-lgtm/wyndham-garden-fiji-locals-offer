const PDFDocument = require("pdfkit");
const { defineSecret } = require("firebase-functions/params");
const { HttpsError, onCall } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");

const RESEND_API_KEY = defineSecret("RESEND_API_KEY");
const RESEND_FROM_EMAIL = defineSecret("RESEND_FROM_EMAIL");
const ENQUIRY_RECIPIENTS = defineSecret("ENQUIRY_RECIPIENTS");

const acceptedIdTypes = new Set([
  "",
  "Fiji passport",
  "Fiji driving licence",
  "TIN card",
  "Other Fiji ID"
]);

function textValue(value, label, maxLength, required = false) {
  if (typeof value !== "string") {
    if (required) throw new HttpsError("invalid-argument", `${label} is required.`);
    return "";
  }

  const text = value.trim();
  if (required && !text) {
    throw new HttpsError("invalid-argument", `${label} is required.`);
  }
  if (text.length > maxLength) {
    throw new HttpsError("invalid-argument", `${label} is too long.`);
  }
  return text;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizeEnquiry(data) {
  if (!data || typeof data !== "object") {
    throw new HttpsError("invalid-argument", "Enquiry details are required.");
  }

  const enquiry = {
    name: textValue(data.name, "Full name", 120, true),
    email: textValue(data.email, "Email", 254, true),
    phone: textValue(data.phone, "Phone", 40, true),
    checkin: textValue(data.checkin, "Check-in date", 10, true),
    checkout: textValue(data.checkout, "Check-out date", 10, true),
    adults: Number(data.adults),
    children: Number(data.children),
    message: textValue(data.message, "Message", 2000),
    idType: textValue(data.idType, "ID type", 40),
    resident: data.resident === true,
    idUploadAcknowledged: data.idUploadAcknowledged === true
  };

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) {
    throw new HttpsError("invalid-argument", "Enter a valid email address.");
  }
  if (!/^[+()\d.\-\s]{6,40}$/.test(enquiry.phone)) {
    throw new HttpsError("invalid-argument", "Enter a valid phone number.");
  }
  if (!validDate(enquiry.checkin) || !validDate(enquiry.checkout)) {
    throw new HttpsError("invalid-argument", "Enter valid check-in and check-out dates.");
  }
  if (enquiry.checkin < new Date().toISOString().slice(0, 10) || enquiry.checkout <= enquiry.checkin) {
    throw new HttpsError("invalid-argument", "Check-out must be after check-in and dates cannot be in the past.");
  }
  if (!Number.isInteger(enquiry.adults) || enquiry.adults < 1 || enquiry.adults > 20) {
    throw new HttpsError("invalid-argument", "Adult count must be between 1 and 20.");
  }
  if (!Number.isInteger(enquiry.children) || enquiry.children < 0 || enquiry.children > 20) {
    throw new HttpsError("invalid-argument", "Child count must be between 0 and 20.");
  }
  if (!acceptedIdTypes.has(enquiry.idType)) {
    throw new HttpsError("invalid-argument", "Select a valid ID type.");
  }
  if (!enquiry.resident || !enquiry.idUploadAcknowledged) {
    throw new HttpsError("failed-precondition", "Confirm the residency and document notices to continue.");
  }

  return enquiry;
}

function createPdf(enquiry) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ size: "A4", margin: 48 });
    const chunks = [];

    document.on("data", chunk => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    document
      .fillColor("#54B948")
      .font("Helvetica-Bold")
      .fontSize(18)
      .text("Wyndham Garden Wailoaloa Beach Fiji", { align: "center" });
    document
      .moveDown(0.35)
      .fillColor("#54585A")
      .font("Helvetica")
      .fontSize(12)
      .text("Fiji locals exclusive 50% offer enquiry", { align: "center" });
    document.moveDown();

    const fields = [
      ["Full name", enquiry.name],
      ["Email", enquiry.email],
      ["Phone", enquiry.phone],
      ["Check-in", enquiry.checkin],
      ["Check-out", enquiry.checkout],
      ["Adults (13+)", String(enquiry.adults)],
      ["Children (2-12)", String(enquiry.children)],
      ["Fiji resident", "Confirmed"],
      ["ID type", enquiry.idType || "Not selected"],
      ["Message", enquiry.message || "None"]
    ];

    for (const [label, value] of fields) {
      document
        .fillColor("#54B948")
        .font("Helvetica-Bold")
        .fontSize(10)
        .text(label);
      document
        .fillColor("#54585A")
        .font("Helvetica")
        .fontSize(11)
        .text(value);
      document.moveDown(0.6);
    }

    document.end();
  });
}

function createEmailBody(enquiry) {
  return [
    "A new Fiji locals 50% offer enquiry has been received.",
    "",
    `Name: ${enquiry.name}`,
    `Email: ${enquiry.email}`,
    `Phone: ${enquiry.phone}`,
    `Check-in: ${enquiry.checkin}`,
    `Check-out: ${enquiry.checkout}`,
    `Adults: ${enquiry.adults}`,
    `Children: ${enquiry.children}`,
    `Fiji resident: Yes`,
    `ID type: ${enquiry.idType || "Not selected"}`,
    `Message: ${enquiry.message || "None"}`,
    "",
    "The full enquiry is attached as a PDF. No ID document is attached."
  ].join("\n");
}

exports.submitEnquiry = onCall(
  {
    region: "us-central1",
    enforceAppCheck: true,
    secrets: [RESEND_API_KEY, RESEND_FROM_EMAIL, ENQUIRY_RECIPIENTS],
    timeoutSeconds: 60,
    maxInstances: 5
  },
  async request => {
    const enquiry = normalizeEnquiry(request.data);

    try {
      const recipients = ENQUIRY_RECIPIENTS.value()
        .split(",")
        .map(address => address.trim())
        .filter(Boolean);
      if (recipients.length === 0) {
        throw new HttpsError("failed-precondition", "Email recipients are not configured.");
      }

      const pdf = await createPdf(enquiry);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY.value()}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: RESEND_FROM_EMAIL.value(),
          to: recipients,
          subject: "Fiji locals 50% offer enquiry",
          text: createEmailBody(enquiry),
          attachments: [
            {
              filename: `fiji-locals-enquiry-${enquiry.checkin}.pdf`,
              content: pdf.toString("base64"),
              content_type: "application/pdf"
            }
          ]
        })
      });

      if (!response.ok) {
        logger.error("Resend rejected enquiry email", { status: response.status });
        throw new HttpsError("internal", "Email delivery failed.");
      }

      return { success: true };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      logger.error("Enquiry email delivery failed", { message: error.message });
      throw new HttpsError("internal", "Unable to send the enquiry. Please try again or call the hotel.");
    }
  }
);
