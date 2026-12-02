# ARISE GLOBAL PROPERTIES — Design System Specification

**Brand:** ARISE GLOBAL PROPERTIES  
**Tagline:** Find · Connect · Move Forward  
**Launch Jurisdiction:** India (`IN` — ₹ INR)

---

## 1. Brand & Aesthetic Principles

- **Trustworthy & Institutional:** Real-estate decisions and Indian title verification require calm visual hierarchy, crisp typography, and unmistakable distinction between *verified* and *pending* states.
- **No Misleading Verification Claims:** Always render separate verification indicators (`Identity Verified`, `Document Authenticity Checked`, `Ownership / Authority Verified`) rather than a single vague "100% Guaranteed" badge.
- **Responsive Across Devices:** Mobile-first grid (`375px`+), Tablet (`768px`+), Desktop (`1280px`+ max container `1280px`).

---

## 2. Color Palette & Semantic Tokens

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--arise-navy` | `#0F172A` | Primary headings, navigation, institutional trust surfaces |
| `--arise-indigo` | `#3730A3` | Primary brand actions, active tabs, interactive focus |
| `--arise-indigo-hover` | `#312E81` | Hover state for primary CTAs |
| `--arise-emerald` | `#059669` | Verified badges, India launch status, positive states |
| `--arise-amber` | `#D97706` | Pending review, additional documents required, warnings |
| `--arise-crimson` | `#DC2626` | Rejected, suspended, MFA lockout, security alerts |
| `--arise-slate-50` | `#F8FAFC` | Page canvas background |
| `--arise-slate-200` | `#E2E8F0` | Card borders and dividers |
| `--arise-slate-600` | `#475569` | Secondary copy and metadata |

### Dedicated Admin Portal Differentiation
- **Public Marketplace:** Light editorial canvas (`#F8FAFC`), Indigo & Emerald trust accents.
- **Administrator Portal (`/secure-admin-access`):** Deep Slate header (`#0F172A`) with Amber security-gate indicator; clearly marked *MFA Required on Every Login*.
- **Super Administrator Portal (`/secure-super-admin-access`):** Charcoal/Crimson-accented high-privilege security shell; clearly marked *Hardware/TOTP MFA + Critical Action Re-Auth Required*.

---

## 3. Typography & Spacing

- **Primary Sans:** `Inter`, `system-ui`, `-apple-system`, `sans-serif`
- **Monospace (Refs, OTPs, Audit IDs, Coordinates):** `JetBrains Mono`, `ui-monospace`, `monospace`
- **Scale:** Display `text-3xl sm:text-5xl font-bold tracking-tight`, Section `text-2xl font-semibold`, Card Title `text-lg font-semibold`, Body `text-sm sm:text-base`, Micro `text-xs font-medium`.
- **Spacing:** `4px` base unit; standard card padding `p-5` or `p-6`, section rhythm `py-12 sm:py-16`.

---

## 4. Accessibility & UX Guardrails

- Minimum `4.5:1` contrast ratio on all text and status pills.
- Keyboard-navigable modals, focus rings (`focus-visible:ring-2 focus-visible:ring-indigo-600`), and `aria-live="polite"` regions for OTP timers and MFA feedback.
- Clear loading, empty, validation error, and success states on all forms.
- Disabled countries never appear in public selectors; India (`IN`) is clearly shown as the active launch region.
