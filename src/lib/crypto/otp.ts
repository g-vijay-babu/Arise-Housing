import crypto from "node:crypto";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function normalizeIdentifier(
  channel: "phone" | "gmail" | "email",
  rawValue: string,
  defaultDialCode = "+91"
): { ok: true; value: string } | { ok: false; error: string } {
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
    const cleanDial = String(defaultDialCode || "+91").replace(/[^\d+]/g, "");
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

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function createSalt(): string {
  return crypto.randomBytes(16).toString("hex");
}

export function hashOtp(code: string, salt: string): string {
  return crypto.createHash("sha256").update(`${salt}:${code}`).digest("hex");
}

export function verifyOtpHash(code: string, salt: string, expectedHash: string): boolean {
  const computed = hashOtp(code, salt);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateRecoveryCodes(count = 10): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    let raw = "";
    const bytes = crypto.randomBytes(12);
    for (let j = 0; j < 12; j++) {
      raw += alphabet[bytes[j]! % alphabet.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(code: string): string {
  return String(code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(code: string, salt: string): string {
  return hashOtp(normalizeRecoveryCode(code), salt);
}

export function verifyRecoveryCodeHash(code: string, salt: string, expectedHash: string): boolean {
  return verifyOtpHash(normalizeRecoveryCode(code), salt, expectedHash);
}

export function maskIdentifier(channel: string, value: string): string {
  if (channel === "gmail" || channel === "email") {
    const [local, domain] = value.split("@");
    if (!local || !domain) return value;
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  if (value.length <= 6) return value;
  return `${value.slice(0, 4)} •••• ${value.slice(-3)}`;
}

export function hashIpAddress(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const pepper = process.env.SESSION_SECRET || "arise-ip-hash-dev";
  return crypto.createHmac("sha256", pepper).update(ip).digest("hex");
}

export async function deliverOtp(params: {
  channel: "phone" | "gmail" | "email";
  identifier: string;
  code: string;
  purpose?: "PUBLIC_AUTH" | "ADMIN_MFA_FALLBACK";
}): Promise<{ deliveredVia: "email" | "sms" | "dev_preview"; devOtpPreview?: string }> {
  const { channel, identifier, code, purpose = "PUBLIC_AUTH" } = params;
  const isEmailLike = channel === "gmail" || channel === "email";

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
        subject: "Your Arise Global Properties Verification Code",
        html: `<p>Your Arise Global Properties verification code is <strong>${code}</strong>. It expires in 5 minutes.</p>`,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Email OTP delivery failed (${res.status}): ${errBody}`);
    }
    return { deliveredVia: "email" };
  }

  if (
    !isEmailLike &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
    const body = new URLSearchParams({
      To: identifier,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: `Your Arise Global Properties verification code is ${code}. Valid for 5 minutes.`,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      }
    );
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`SMS OTP delivery failed (${res.status}): ${errBody}`);
    }
    return { deliveredVia: "sms" };
  }

  const allowDemoPreview =
    process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_OTP === "true";

  if (allowDemoPreview) {
    // Never log admin MFA OTP codes in plaintext to stdout
    if (purpose === "PUBLIC_AUTH") {
      console.info(`[Arise OTP][${channel.toUpperCase()}] ${maskIdentifier(channel, identifier)} -> issued`);
    }
    return {
      deliveredVia: "dev_preview",
      ...(purpose === "PUBLIC_AUTH" ? { devOtpPreview: code } : {}),
    };
  }

  throw new Error(
    isEmailLike
      ? "Email OTP provider not configured. Set RESEND_API_KEY and EMAIL_FROM."
      : "SMS OTP provider not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER."
  );
}
