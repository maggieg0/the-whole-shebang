// What each kind of insurance can cover. Each plan is checked against this list
// (Covered / Partly / Not covered / Not sure), so gaps are easy to see.
export const KINDS: { key: string; title: string; blurb: string }[] = [
  { key: "HEALTH", title: "Health", blurb: "Medical plan: doctors, hospital, prescriptions" },
  { key: "DENTAL", title: "Dental", blurb: "Cleanings, fillings, crowns, orthodontics" },
  { key: "VISION", title: "Vision", blurb: "Eye exams, glasses and contacts" },
  { key: "GAP", title: "Gap / Supplemental", blurb: "Pays cash toward what the health plan doesn't: accident, hospital, critical illness" },
  { key: "CAR", title: "Car", blurb: "Liability, collision, comprehensive and extras" },
  { key: "RENTERS", title: "Renters / Home", blurb: "Your belongings, liability and a place to stay" },
  { key: "LIFE", title: "Life", blurb: "Term or whole life" },
  { key: "DISABILITY", title: "Disability", blurb: "Income if you can't work" },
  { key: "PET", title: "Pet", blurb: "Maisy's vet bills: accidents, illness and wellness" },
  { key: "OTHER", title: "Other", blurb: "Travel, umbrella, phone…" },
];

export const COVERAGE: Record<string, { group: string; items: string[] }[]> = {
  HEALTH: [
    { group: "Everyday care", items: ["Preventive care & annual physical (usually $0)", "Primary care visits", "Specialist visits", "Telehealth / virtual visits", "Urgent care", "Well-woman exam & Pap smear", "Mammogram", "Lab work & blood tests", "X-rays & imaging (MRI, CT, ultrasound)", "Allergy testing & shots"] },
    { group: "Emergencies & hospital", items: ["Emergency room", "Ambulance (ground)", "Air ambulance", "Inpatient hospital stay", "Outpatient surgery", "Observation stays", "Anesthesia"] },
    { group: "Prescriptions", items: ["Generic drugs", "Preferred brand drugs", "Non-preferred brand drugs", "Specialty drugs", "Mail-order pharmacy", "Birth control (usually $0)"] },
    { group: "Women's & family health", items: ["Prenatal & maternity care", "Labor & delivery", "Breast pump & lactation support", "Fertility testing & treatment", "Family planning"] },
    { group: "Mental health", items: ["Therapy / counseling", "Psychiatry & medication management", "Inpatient mental health", "Substance use treatment"] },
    { group: "Therapy & recovery", items: ["Physical therapy", "Occupational therapy", "Speech therapy", "Chiropractic care", "Acupuncture", "Home health care", "Skilled nursing / rehab facility", "Hospice"] },
    { group: "Specific conditions", items: ["Migraine & headache treatment (incl. preventive meds)", "Dermatology (medical)", "Allergy & asthma care", "Diabetes supplies", "Durable medical equipment (braces, CPAP…)", "Hearing exams & hearing aids", "Sleep studies", "Gastroenterology (incl. colonoscopy)", "Nutrition counseling"] },
    { group: "Money & extras", items: ["HSA eligible (high-deductible plan)", "FSA available", "Out-of-network coverage", "Care while traveling (in the U.S.)", "Care while abroad", "Gym or wellness reimbursement", "Second opinion service", "24/7 nurse line"] },
  ],
  DENTAL: [
    { group: "Preventive", items: ["Cleanings (usually 2 a year)", "Exams", "Bitewing & full-mouth X-rays", "Fluoride", "Sealants"] },
    { group: "Basic", items: ["Fillings", "Simple extractions", "Root canals", "Gum (periodontal) treatment", "Emergency / pain visits"] },
    { group: "Major", items: ["Crowns", "Bridges", "Dentures", "Implants", "Wisdom tooth removal (surgical)", "Inlays & onlays"] },
    { group: "Other", items: ["Orthodontics / Invisalign (adult)", "Night guard", "Teeth whitening", "Waiting periods for major work", "Yearly maximum", "Missing tooth clause"] },
  ],
  VISION: [
    { group: "Exams", items: ["Annual eye exam", "Contact lens fitting", "Retinal imaging", "Medical eye visits (infections, injuries)"] },
    { group: "Eyewear", items: ["Frames allowance", "Lenses (single vision / progressive)", "Contact lenses allowance", "Anti-glare & blue-light coatings", "Prescription sunglasses", "Second pair discount"] },
    { group: "Other", items: ["LASIK discount", "Online retailers in network (Warby Parker, Zenni…)"] },
  ],
  GAP: [
    { group: "Pays you cash for", items: ["Hospital admission", "Each day in the hospital", "ICU stay", "Outpatient surgery", "Emergency room visit", "Ambulance", "Accidents (fractures, dislocations, burns, concussion)", "Physical therapy after an accident", "Critical illness diagnosis (cancer, heart attack, stroke)", "Cancer treatment", "Childbirth / hospital stay for delivery", "Deductible & out-of-pocket gap", "Wellness / health screening benefit"] },
    { group: "Details to know", items: ["Pre-existing condition limits", "Waiting periods", "Max paid per year", "Pays you directly (not the doctor)", "Portable if you change jobs"] },
  ],
  CAR: [
    { group: "Core", items: ["Bodily injury liability", "Property damage liability", "Uninsured / underinsured motorist", "Personal injury protection / medical payments", "Collision", "Comprehensive (theft, hail, flood, deer, trees)"] },
    { group: "Extras", items: ["Rental car reimbursement", "Roadside assistance & towing", "Glass / windshield (zero deductible)", "Gap coverage (loan or lease)", "New car replacement", "Accident forgiveness", "Rideshare coverage", "Custom parts & equipment", "Personal items in the car"] },
    { group: "Discounts", items: ["Safe driver", "Bundled with renters", "Low mileage", "Paperless / paid in full", "Good student / alumni", "Driving tracker app"] },
  ],
  RENTERS: [
    { group: "Coverage", items: ["Personal property (everything you own)", "Replacement cost (not depreciated value)", "Personal liability", "Medical payments to others", "Loss of use / temporary housing", "Theft away from home (car, travel)", "Water backup", "Flood (usually separate)", "Earthquake (usually separate)", "Scheduled jewelry & valuables", "Electronics & camera gear", "Identity theft", "Pet liability", "Food spoilage"] },
  ],
  LIFE: [
    { group: "Coverage", items: ["Death benefit amount", "Term length", "Beneficiaries up to date", "Accelerated benefit for terminal illness", "Accidental death add-on", "Through work (ends if you leave)", "Convertible to permanent"] },
  ],
  DISABILITY: [
    { group: "Coverage", items: ["Short-term disability", "Long-term disability", "Percent of income paid", "Waiting (elimination) period", "Own-occupation definition", "Maternity leave pay", "Through work or your own"] },
  ],
  PET: [
    { group: "Accidents & illness", items: ["Accidents & injuries", "Illnesses (infections, ear and skin issues)", "Emergency & after-hours vet", "Surgery & hospital stays", "Cancer treatment", "Chronic conditions (allergies, arthritis, diabetes)", "Hereditary & breed-specific conditions", "Diagnostics (bloodwork, X-rays, ultrasound, MRI)", "Prescription medications", "Prescription food", "Dental illness & extractions", "Specialist & referral visits"] },
    { group: "Wellness add-on", items: ["Annual exam", "Vaccines", "Flea, tick & heartworm prevention", "Routine dental cleaning", "Spay / neuter", "Microchip", "Wellness bloodwork & fecal test"] },
    { group: "Extras", items: ["Behavioral therapy", "Alternative therapy (acupuncture, rehab)", "Exam fees on sick visits", "Lost pet advertising & reward", "Boarding if you're hospitalized", "Death & euthanasia costs"] },
    { group: "Details to know", items: ["Deductible (yearly or per condition)", "Reimbursement % (70 / 80 / 90)", "Yearly payout limit", "Pre-existing condition exclusions", "Waiting periods (illness, orthopedic)", "Age limits or price increases with age", "Use any licensed vet"] },
  ],
  OTHER: [
    { group: "Coverage", items: ["Travel medical", "Trip cancellation", "Phone / device protection", "Umbrella liability", "Identity theft protection", "Legal plan"] },
  ],
};

export const STATUS: Record<string, { label: string; cls: string }> = {
  YES: { label: "Covered", cls: "bg-mist text-olive" },
  PARTIAL: { label: "Partly", cls: "bg-champagne text-mocha" },
  NO: { label: "Not covered", cls: "bg-blush text-burgundy" },
  UNKNOWN: { label: "Not sure", cls: "bg-linen text-taupe" },
};

export const kindTitle = (k: string) => KINDS.find((x) => x.key === k)?.title ?? k;
export type Coverage = Record<string, { status: string; note?: string }>;
