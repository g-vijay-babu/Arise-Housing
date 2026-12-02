import crypto from "node:crypto";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function normalizeIdentifier(channel, rawValue, defaultDialCode = "+91") {
  const trimmed = String(rawValue || "").trim();

  if (channel === "gmail" || channel === "email") {
    const normalized = trimmed.toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(normalized)) {
      return { ok: false, error: "Please enter a valid Gmail or email address." };
    }
    return { ok: true, value: normalized };
  }

  const stripped = trimmed.replace(/[\s\-().]/g, "");
  let withPrefix = stripped;

  if (!withPrefix.startsWith("+")) {
    const cleanLocal = withPrefix.replace(/^0+/, "");
    const cleanDial = String(defaultDialCode || "+1").replace(/[^\d+]/g, "");
    withPrefix = `${cleanDial.startsWith("+") ? cleanDial : `+${cleanDial}`}${cleanLocal}`;
  }

  if (!/^\+\d{8,15}$/.test(withPrefix)) {
    return {
      ok: false,
      error: "Please enter a valid phone number (8–15 digits with country code).",
    };
  }

  return { ok: true, value: withPrefix };
}

export function generateOtpCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function createSalt() {
  return crypto.randomBytes(16).toString("hex");
}

export function hashOtp(code, salt) {
  return crypto.createHash("sha256").update(`${salt}:${code}`).digest("hex");
}

export function verifyOtpHash(code, salt, expectedHash) {
  const computed = hashOtp(code, salt);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function maskIdentifier(channel, value) {
  if (channel === "gmail" || channel === "email") {
    const [local, domain] = value.split("@");
    if (!local || !domain) return value;
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  if (value.length <= 6) return value;
  return `${value.slice(0, 4)} •••• ${value.slice(-3)}`;
}

export async function deliverOtp({ channel, identifier, code }) {
  const isEmailLike = channel === "gmail" || channel === "email";

  // 1. Real Email delivery via Resend (https://resend.com)
  if (isEmailLike && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [identifier],
        subject: "Your Arise Global Homes Verification Code",
        html: `<p>Your Arise Global Homes OTP code is <strong>${code}</strong>. It expires in 5 minutes.</p>`,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Email OTP delivery failed (${res.status}): ${errBody}`);
    }
    return { deliveredVia: "email" };
  }

  // 2. Real SMS delivery via Twilio REST API
  if (
    !isEmailLike &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const params = new URLSearchParams({
      To: identifier,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: `Your Arise Global Homes verification code is ${code}. Valid for 5 minutes.`,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`SMS OTP delivery failed (${res.status}): ${errBody}`);
    }
    return { deliveredVia: "sms" };
  }

  // 3. Local / Demo preview fallback
  const allowDemoPreview =
    process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_OTP === "true";

  if (allowDemoPreview) {
    console.info(`[Arise OTP][${channel.toUpperCase()}] ${identifier} -> ${code}`);
    return {
      deliveredVia: "dev_preview",
      devOtpPreview: code,
    };
  }

  throw new Error(
    isEmailLike
      ? "Email OTP provider not configured. Set RESEND_API_KEY and EMAIL_FROM, or ALLOW_DEMO_OTP=true."
      : "SMS OTP provider not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER, or ALLOW_DEMO_OTP=true."
  );
}
