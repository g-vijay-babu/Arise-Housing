# ARISE GLOBAL PROPERTIES — Frontend Page Inventory & User Journeys

> **Demonstration Rule:** Interactive mock buttons in demonstration views use isolated fixtures in [frontend-demo-data.ts](file:///v:/Project/Arise-Housing/src/modules/demo/frontend-demo-data.ts) and display explicit `DEMO PREVIEW` notices via [DemoBanner.tsx](file:///v:/Project/Arise-Housing/src/components/ui/DemoBanner.tsx). They never pretend that real registrations, payments, or approvals have occurred.

---

## 1. Complete Frontend Page Inventory

### A. Public Website
| Route | File | Purpose | Data Mode |
| :--- | :--- | :--- | :--- |
| `/` | [page.tsx](file:///v:/Project/Arise-Housing/src/app/page.tsx) | Public India Marketplace homepage | Live Store + Seed |
| `/search` | [search/page.tsx](file:///v:/Project/Arise-Housing/src/app/search/page.tsx) | Dedicated property search & 4-category filter view | Live Store + Seed |
| `/buy` | [buy/page.tsx](file:///v:/Project/Arise-Housing/src/app/buy/page.tsx) | Properties for Sale (`SALE`) | Live Store + Seed |
| `/rent` | [rent/page.tsx](file:///v:/Project/Arise-Housing/src/app/rent/page.tsx) | Properties for Rent / Lease (`RENT`) | Live Store + Seed |
| `/residential` | [residential/page.tsx](file:///v:/Project/Arise-Housing/src/app/residential/page.tsx) | Residential homes, apartments, villas | Live Store + Seed |
| `/commercial` | [commercial/page.tsx](file:///v:/Project/Arise-Housing/src/app/commercial/page.tsx) | Commercial offices, retail, showrooms | Live Store + Seed |
| `/cities` | [cities/page.tsx](file:///v:/Project/Arise-Housing/src/app/cities/page.tsx) | Indian cities & regional market directory | Live Store + Seed |
| `/listings/[id]` | [listings/[id]/page.tsx](file:///v:/Project/Arise-Housing/src/app/listings/%5Bid%5D/page.tsx) | Property detail page, signed gallery, 3-tier badges, contact unlock, chat, visit & agreement draft | Live Store + Option C |
| `/about` | [about/page.tsx](file:///v:/Project/Arise-Housing/src/app/about/page.tsx) | About Arise, Option C gate & India launch governance | Static |
| `/contact` | [contact/page.tsx](file:///v:/Project/Arise-Housing/src/app/contact/page.tsx) | Validated contact & support enquiry form | Demo Preview |
| `/help` | [help/page.tsx](file:///v:/Project/Arise-Housing/src/app/help/page.tsx) | Searchable Help Center & FAQ | Static / Demo FAQ |

### B. Login & Registration
| Route | File | Purpose |
| :--- | :--- | :--- |
| `/auth/login` | [auth/login/page.tsx](file:///v:/Project/Arise-Housing/src/app/auth/login/page.tsx) | Public Login (OTP or Password mode, links to Forgot Password, Register, and Admin 2FA) |
| `/auth/register` | [auth/register/page.tsx](file:///v:/Project/Arise-Housing/src/app/auth/register/page.tsx) | Account category selection + two separate customer journeys (Buyer/Tenant vs Seller/Owner/Landlord) + Representative + OTP verification step |
| `/auth/forgot-password` | [auth/forgot-password/page.tsx](file:///v:/Project/Arise-Housing/src/app/auth/forgot-password/page.tsx) | Email / +91 Phone password recovery request |
| `/auth/reset-password` | [auth/reset-password/page.tsx](file:///v:/Project/Arise-Housing/src/app/auth/reset-password/page.tsx) | Password reset form with length & match validation |
| `/auth/verify` | [auth/verify/page.tsx](file:///v:/Project/Arise-Housing/src/app/auth/verify/page.tsx) | Email / Mobile 6-digit OTP verification screen |

### C–H. Role-Specific Portals
| Section & Role | Route | File | Included Tabs / Screens |
| :--- | :--- | :--- | :--- |
| **C. Buyer / Tenant** | `/buyer` | [buyer/page.tsx](file:///v:/Project/Arise-Housing/src/app/buyer/page.tsx) | Dashboard, Search & Saved, Recently Viewed, Enquiries, Credit Balance, Visits & Tours, Offers & Applications, Messages & Agreements, Profile & KYC |
| **D. Seller / Owner / Landlord** | `/owner` | [owner/page.tsx](file:///v:/Project/Arise-Housing/src/app/owner/page.tsx) | Seller Dashboard & Live Listings (4-category creation, lifecycle, private media), Verification Progress, Ownership Documents, Enquiries & Messages, Visit Management, Offers & Transactions, Agent Authorisation, Subscriptions & Boosts |
| **E. Professional Representative** | `/representative` | [representative/page.tsx](file:///v:/Project/Arise-Housing/src/app/representative/page.tsx) | Broker/Agent Dashboard, Assigned Properties, Authorisation Status, Enquiries & Visits, Scoped Listing Edit |
| **F. Staff (Verification & Support)** | `/staff` | [staff/page.tsx](file:///v:/Project/Arise-Housing/src/app/staff/page.tsx) | Support & Review Dashboard, Assigned Cases, Document Review, Support Tickets, Escalation & Recommendations |
| **G. Administrator** | `/secure-admin-access` | [secure-admin-access/page.tsx](file:///v:/Project/Arise-Housing/src/app/secure-admin-access/page.tsx) | Mandatory 2FA + Platform Overview, Live Listing Approvals, Ownership Verification, Customer Management, Staff Assignments, Complaints, Payments & Promotions, Reports & Audit Views |
| **H. Super Administrator** | `/secure-super-admin-access` | [secure-super-admin-access/page.tsx](file:///v:/Project/Arise-Housing/src/app/secure-super-admin-access/page.tsx) | Mandatory 2FA + Super Admin Dashboard, Admin Management, Country Activation, Security Controls, Platform Configuration, Privileged Audit Logs, System Settings |

---

## 2. Reusable Design System Components
- [SiteNavbar.tsx](file:///v:/Project/Arise-Housing/src/components/ui/SiteNavbar.tsx): Responsive desktop/tablet/mobile top navigation with Role Portals dropdown.
- [SiteFooter.tsx](file:///v:/Project/Arise-Housing/src/components/ui/SiteFooter.tsx): Global footer with India-only disclosure and verification disclaimer.
- [PortalShell.tsx](file:///v:/Project/Arise-Housing/src/components/ui/PortalShell.tsx): Shared responsive SaaS sidebar + mobile drawer + header shell for portals C–H.
- [DemoBanner.tsx](file:///v:/Project/Arise-Housing/src/components/ui/DemoBanner.tsx): Persistent demonstration disclaimer and `aria-live` mock-action feedback banner.
- [AuthFrame.tsx](file:///v:/Project/Arise-Housing/src/components/auth/AuthFrame.tsx): Split-screen authentication layout for Section B.
- [PropertyCategorySpecs.tsx](file:///v:/Project/Arise-Housing/src/components/marketplace/PropertyCategorySpecs.tsx): Category-specific spec chips for Residential, Commercial, Industrial, and Land.

---

## 3. Primary User Journeys
1. **Buyer / Tenant Discovery Journey:** `/` or `/search` (or `/buy`, `/rent`, `/residential`, `/commercial`, `/cities`) → Filter by city & category specs → `/listings/[id]` → Unlock owner contact / schedule visit / prepare agreement draft → Manage in `/buyer`.
2. **Customer Registration Journeys (`/auth/register`):**
   - **Journey 1 (Buyer / Tenant):** Select `Buyer / Tenant` → Enter name, India city, email, `+91` phone, buy/rent intent, and budget → Email/Mobile OTP verification.
   - **Journey 2 (Seller / Owner / Landlord):** Select `Seller / Owner / Landlord` → Enter name, India city, email, `+91` phone, ownership capacity, asset category, and Option C evidence acknowledgment → Email/Mobile OTP verification.
3. **Owner Listing Lifecycle (`/owner`):** Sign in via OTP → Create private `DRAFT` or `VERIFICATION_PENDING` listing across 4 categories → Upload private media/floor plans → Track 3-tier verification → Manage visits, offers, and agent authorisations.
4. **Representative & Staff Review Flow (`/representative` → `/staff`):** Representatives act strictly within owner-granted scopes; Staff Verification Officers review document checklists and escalate or recommend approval.
5. **Privileged Admin & Super Admin Governance (`/secure-admin-access` & `/secure-super-admin-access`):** Mandatory fresh 2FA → Admin approves/rejects Option C listings → Super Admin manages Admin accounts, India-only country launch lock, security controls, and audit logs.
