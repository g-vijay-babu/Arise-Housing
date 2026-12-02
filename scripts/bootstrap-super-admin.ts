import dotenv from "dotenv";
import { bootstrapSuperAdmin } from "../src/lib/store/platform-store";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  const bootstrapSecret = process.env.BOOTSTRAP_SUPER_ADMIN_SECRET;
  const providedSecret = process.argv[2] || process.env.BOOTSTRAP_SECRET_CONFIRM;

  if (!bootstrapSecret || bootstrapSecret.startsWith("replace-with-")) {
    console.error("Error: BOOTSTRAP_SUPER_ADMIN_SECRET must be set to a strong secret before bootstrapping.");
    process.exit(1);
  }
  if (providedSecret !== bootstrapSecret) {
    console.error("Error: Bootstrap confirmation secret mismatch.");
    process.exit(1);
  }

  const email = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL || "superadmin@ariseproperties.in";
  const fullName = process.env.BOOTSTRAP_SUPER_ADMIN_NAME || "Arise Super Administrator";
  const password = process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD;

  if (!password || password.length < 14) {
    console.error("Error: BOOTSTRAP_SUPER_ADMIN_PASSWORD must be at least 14 characters.");
    process.exit(1);
  }

  const result = await bootstrapSuperAdmin({ email, fullName, password });
  if (!result.ok) {
    console.error("Bootstrap blocked:", result.error);
    process.exit(1);
  }

  console.log("=== ARISE GLOBAL PROPERTIES — SUPER ADMINISTRATOR BOOTSTRAPPED ===");
  console.log("User ID:", result.userId);
  console.log("Email:", result.email);
  console.log("Portal:", "/secure-super-admin-access");
  console.log("TOTP Provisioning URI (scan once, never store in repo):", result.otpAuthUri);
  console.log("Single-Use Recovery Codes (save offline securely):");
  for (const code of result.recoveryCodes) {
    console.log(" -", code);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
