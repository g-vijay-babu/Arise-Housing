// ==============================================================================
// ARISE GLOBAL PROPERTIES — Isolated Frontend Demonstration Data
// Strictly separated from real customer/platform-store records.
// Never represents real registrations, payments, or approvals.
// ==============================================================================

export const DEMO_DATA_DISCLAIMER =
  "Demonstration Preview: Actions in this view use isolated mock data and do not submit real registrations, payments, or approvals.";

export interface DemoFaqItem {
  id: string;
  category: "BUYER" | "OWNER" | "VERIFICATION" | "CREDITS";
  question: string;
  answer: string;
}

export const DEMO_FAQ_ITEMS: DemoFaqItem[] = [
  {
    id: "faq-1",
    category: "VERIFICATION",
    question: "What does the Option C Publication Gate mean for property listings?",
    answer:
      "Every new property is created as a private draft. It remains invisible to public search and guessed URLs until identity, document authenticity, and ownership authority checks are reviewed by an independent Administrator.",
  },
  {
    id: "faq-2",
    category: "VERIFICATION",
    question: "Do verification badges guarantee a legally clear title?",
    answer:
      "No. The 3-tier indicators (Identity Verified, Docs Checked, Authority Verified) reflect reviewed evidence only and do not replace independent legal due diligence or sub-registrar title search.",
  },
  {
    id: "faq-3",
    category: "CREDITS",
    question: "How do Buyer Contact Credits work?",
    answer:
      "Browsing verified listings and viewing public specs is free. Spending 1 Contact Credit unlocks direct verified owner contact and private messaging for that specific property.",
  },
  {
    id: "faq-4",
    category: "OWNER",
    question: "Can an Owner authorise a Broker or Representative?",
    answer:
      "Yes. Owners can grant property-specific scoped permissions (such as managing site visits or responding to enquiries) and revoke access at any time from the Owner Dashboard.",
  },
  {
    id: "faq-5",
    category: "BUYER",
    question: "Which regions are currently active at launch?",
    answer:
      "Arise Global Properties operates exclusively in India (IN — ₹ INR) at launch. International markets remain locked until full legal, tax, and compliance checklists are approved by the Super Administrator.",
  },
];

export const DEMO_BUYER_STATE = {
  profile: {
    id: "demo-buyer-01",
    fullName: "Ananya Deshmukh (Demo Buyer)",
    email: "ananya.demo@example.in",
    phone: "+91 98201 00001",
    cityName: "Bengaluru",
    kycStatus: "OTP Verified · PAN Pending",
    contactCredits: 4,
  },
  recentlyViewedIds: ["prop_in_res_01", "prop_in_com_01", "prop_in_land_01"],
  savedIds: ["prop_in_res_01", "prop_in_ind_01"],
  enquiries: [
    {
      id: "enq-demo-1",
      listingRef: "AGP-IN-BLR01",
      title: "Skyline 3 BHK Corner Residence in Indiranagar",
      city: "Bengaluru",
      status: "OWNER_REPLIED",
      lastMessage: "Available for an in-person tour this Saturday at 11:00 AM.",
      updatedAt: "2026-12-10",
    },
    {
      id: "enq-demo-2",
      listingRef: "AGP-IN-BLR02",
      title: "MG Road Grade-A Plug & Play Office Floor",
      city: "Bengaluru",
      status: "AWAITING_REPLY",
      lastMessage: "Requested Fire NOC & floor plate PDF.",
      updatedAt: "2026-12-09",
    },
  ],
  creditLedger: [
    { id: "cl-1", date: "2026-12-01", reason: "Signup Welcome Credits (Demo)", delta: +3, balance: 3 },
    { id: "cl-2", date: "2026-12-05", reason: "Starter 5-Credit Pack (Demo)", delta: +5, balance: 8 },
    { id: "cl-3", date: "2026-12-08", reason: "Unlocked AGP-IN-BLR01", delta: -1, balance: 7 },
    { id: "cl-4", date: "2026-12-09", reason: "Unlocked AGP-IN-MUM01", delta: -1, balance: 6 },
  ],
  visits: [
    {
      id: "vis-demo-1",
      listingRef: "AGP-IN-BLR01",
      title: "Skyline 3 BHK Corner Residence in Indiranagar",
      date: "2026-12-14",
      slot: "11:00 AM - 12:00 PM",
      type: "IN_PERSON" as const,
      status: "CONFIRMED" as const,
    },
    {
      id: "vis-demo-2",
      listingRef: "AGP-IN-PUN01",
      title: "Chakan Industrial Logistics Park Unit",
      date: "2026-12-16",
      slot: "04:00 PM - 05:00 PM",
      type: "VIDEO_TOUR" as const,
      status: "PENDING" as const,
    },
  ],
  offers: [
    {
      id: "off-demo-1",
      listingRef: "AGP-IN-BLR01",
      title: "Skyline 3 BHK Corner Residence in Indiranagar",
      offerAmountInr: 23500000,
      type: "SALE" as const,
      status: "UNDER_OWNER_REVIEW" as const,
      submittedAt: "2026-12-09",
    },
  ],
  agreements: [
    {
      id: "agr-demo-1",
      listingRef: "AGP-IN-BLR02",
      title: "MG Road Grade-A Plug & Play Office Floor",
      type: "RENT" as const,
      moveInDate: "2027-01-01",
      durationMonths: 36,
      status: "DRAFT_READY" as const,
    },
  ],
};

export const DEMO_SELLER_EXTRA = {
  documents: [
    { id: "doc-1", name: "Registered Sale Deed (2021).pdf", category: "TITLE_INSTRUMENT", status: "VERIFIED" },
    { id: "doc-2", name: "Encumbrance Certificate (Form 15).pdf", category: "REGISTRY_ENCUMBRANCE", status: "VERIFIED" },
    { id: "doc-3", name: "BBMP A-Khata Extract & Tax Paid Receipt.pdf", category: "REVENUE_RECORD", status: "PENDING_REVIEW" },
  ],
  enquiries: [
    { id: "se-1", buyerName: "Ananya Deshmukh", listingRef: "AGP-IN-BLR01", message: "Can we schedule a family visit on Saturday?", status: "OPEN" },
    { id: "se-2", buyerName: "Karthik Nair", listingRef: "AGP-IN-BLR01", message: "Is covered EV parking included?", status: "REPLIED" },
  ],
  visits: [
    { id: "sv-1", visitor: "Ananya Deshmukh", listingRef: "AGP-IN-BLR01", date: "2026-12-14", slot: "11:00 AM", mode: "IN_PERSON", status: "CONFIRMED" },
    { id: "sv-2", visitor: "Meera Kapoor", listingRef: "AGP-IN-BLR01", date: "2026-12-15", slot: "03:00 PM", mode: "VIDEO_TOUR", status: "REQUESTED" },
  ],
  offers: [
    { id: "so-1", buyerName: "Ananya Deshmukh", listingRef: "AGP-IN-BLR01", amountInr: 23500000, status: "PENDING_DECISION" },
  ],
  authorisations: [
    {
      id: "auth-1",
      repName: "Suresh Kulkarni (RERA Agent)",
      repEmail: "suresh.rep@example.in",
      listingRef: "AGP-IN-BLR01",
      scopes: ["MANAGE_VISITS", "RESPOND_ENQUIRIES"],
      status: "ACTIVE",
      expiresAt: "2027-03-31",
    },
  ],
  subscriptions: [
    { id: "sub-1", plan: "Verified Owner Standard", status: "ACTIVE", listingsAllowed: 5, featuredBoostsLeft: 1, renewsAt: "2027-01-10" },
  ],
};

export const DEMO_REPRESENTATIVE_STATE = {
  profile: {
    name: "Suresh Kulkarni",
    reraRegNo: "PRM/KA/RERA/1251/446/AG/2024",
    city: "Bengaluru",
  },
  assignedProperties: [
    {
      id: "rep-prop-1",
      referenceNo: "AGP-IN-BLR01",
      title: "Skyline 3 BHK Corner Residence in Indiranagar",
      ownerName: "Rajeshwari Menon",
      city: "Bengaluru",
      priceInr: 24500000,
      status: "PUBLISHED",
      permittedScopes: ["MANAGE_VISITS", "RESPOND_ENQUIRIES", "EDIT_DESCRIPTION"],
      authorisationStatus: "ACTIVE",
      expiresAt: "2027-03-31",
    },
    {
      id: "rep-prop-2",
      referenceNo: "AGP-IN-BLR09",
      title: "Whitefield IT Corridor Grade-A Shell",
      ownerName: "Apex Estates Pvt Ltd",
      city: "Bengaluru",
      priceInr: 420000,
      status: "VERIFICATION_PENDING",
      permittedScopes: ["UPLOAD_MEDIA", "MANAGE_VISITS"],
      authorisationStatus: "PENDING_OWNER_CONFIRMATION",
      expiresAt: "2027-06-30",
    },
  ],
  visitsAndEnquiries: [
    { id: "rv-1", type: "VISIT", client: "Ananya Deshmukh", listingRef: "AGP-IN-BLR01", detail: "Saturday 11:00 AM · In-Person", status: "CONFIRMED" },
    { id: "rv-2", type: "ENQUIRY", client: "Rohan Verma", listingRef: "AGP-IN-BLR01", detail: "Asked for carpet vs super built-up split", status: "ACTION_NEEDED" },
  ],
};

export const DEMO_STAFF_STATE = {
  officerName: "Priya Sharma (Verification Officer)",
  assignedCases: [
    {
      id: "case-101",
      listingRef: "AGP-IN-MUM04",
      title: "Worli Sea-Facing 4 BHK Penthouse",
      category: "RESIDENTIAL",
      ownerName: "Siddharth Malhotra",
      submittedAt: "2026-12-09",
      priority: "HIGH",
      stage: "DOCUMENT_AUTHENTICITY",
      docsChecklist: [
        { label: "Owner PAN / Aadhaar Match", verified: true },
        { label: "Registered Sale Deed", verified: true },
        { label: "Society NOC & Share Certificate", verified: false },
      ],
    },
    {
      id: "case-102",
      listingRef: "AGP-IN-PUN07",
      title: "Hinjewadi Phase 2 Commercial Floor",
      category: "COMMERCIAL",
      ownerName: "Deccan Tech Parks",
      submittedAt: "2026-12-10",
      priority: "MEDIUM",
      stage: "OWNERSHIP_AUTHORITY",
      docsChecklist: [
        { label: "Board Resolution / POA", verified: true },
        { label: "Fire NOC & Occupancy Certificate", verified: true },
        { label: "MIDC Lease Renewal", verified: true },
      ],
    },
  ],
  supportTickets: [
    { id: "tkt-201", user: "Ananya Deshmukh", subject: "Unable to download floor plan PDF", priority: "MEDIUM", status: "OPEN" },
    { id: "tkt-202", user: "Vikram Industrial", subject: "Need help uploading Chakan MIDC map", priority: "HIGH", status: "IN_PROGRESS" },
  ],
};

export const DEMO_ADMIN_EXTRA = {
  customers: [
    { id: "cust-1", name: "Ananya Deshmukh", role: "BUYER_TENANT", city: "Bengaluru", channel: "gmail", status: "ACTIVE", credits: 6 },
    { id: "cust-2", name: "Rajeshwari Menon", role: "OWNER", city: "Bengaluru", channel: "phone", status: "ACTIVE", credits: 0 },
    { id: "cust-3", name: "Suresh Kulkarni", role: "REPRESENTATIVE", city: "Bengaluru", channel: "gmail", status: "ACTIVE", credits: 2 },
  ],
  staffAssignments: [
    { caseId: "case-101", listingRef: "AGP-IN-MUM04", officer: "Priya Sharma", legalReviewer: "Adv. Arvind Rao", status: "IN_REVIEW" },
    { caseId: "case-102", listingRef: "AGP-IN-PUN07", officer: "Priya Sharma", legalReviewer: "Unassigned", status: "READY_FOR_ADMIN" },
  ],
  complaints: [
    { id: "cmp-1", listingRef: "AGP-IN-DEL03", reporter: "Karan Gill", reason: "Outdated price mentioned in description", status: "UNDER_INVESTIGATION" },
  ],
  payments: [
    { id: "pay-1", user: "Ananya Deshmukh", pack: "Starter 5 Credits", amountInr: 499, gateway: "DEMO_MODE", status: "SIMULATED" },
    { id: "pay-2", user: "Apex Estates", pack: "Owner Featured Boost", amountInr: 2499, gateway: "DEMO_MODE", status: "SIMULATED" },
  ],
};
