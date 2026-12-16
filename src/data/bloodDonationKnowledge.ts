/**
 * Curated blood-donation knowledge used as
 *  (a) retrieval source for the offline fallback answerer and
 *  (b) grounding context for the LLM when an API key is configured.
 */
export interface KnowledgeEntry {
  id: string;
  title: string;
  keywords: string[];
  answer: string;
}

export const DISCLAIMER =
  "This is general information only – please consult a qualified healthcare professional for personal medical advice.";

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: "eligibility",
    title: "Who can donate blood?",
    keywords: [
      "eligibility",
      "eligible",
      "who can donate",
      "can i donate",
      "criteria",
      "requirement",
      "age",
      "weight",
      "qualification",
    ],
    answer:
      "Most healthy adults can donate. Typical criteria: age 18–60 (some centres allow 16–17 with guardian consent), weight at least 50 kg (110 lb), feeling well and free of fever on the day, and not carrying certain conditions such as anemia, hepatitis, HIV or active cardiac illness. First-time donors are usually asked a few screening questions. The final decision always rests with the centre's medical staff.",
  },
  {
    id: "preparation",
    title: "How should I prepare before donating?",
    keywords: [
      "prepare",
      "preparation",
      "before donating",
      "before donation",
      "before hand",
      "how to prepare",
      "eat",
      "food",
      "sleep",
    ],
    answer:
      "Before donating: eat a normal, iron-rich meal (avoid fasting), drink plenty of water – aim for 500 ml extra fluid in the 24 hours before donating, sleep well the night before, avoid alcohol for 24 hours, and wear sleeves that roll up easily. Bring a valid photo ID.",
  },
  {
    id: "process",
    title: "What happens during the donation?",
    keywords: [
      "process",
      "how long",
      "duration",
      "during donation",
      "procedure",
      "hurt",
      "pain",
      "needle",
      "steps",
    ],
    answer:
      "A whole-blood donation usually takes 10–15 minutes of actual drawing, with the whole visit (screening, donation and rest) taking about 30–45 minutes. You'll answer a short health questionnaire, have a tiny finger-prick to check hemoglobin, then a sterile single-use needle collects blood into a bag. Most people feel only a brief pinch. Afterward you'll rest for 10–15 minutes with a snack and a drink.",
  },
  {
    id: "aftercare",
    title: "How do I look after myself afterwards?",
    keywords: [
      "aftercare",
      "after donation",
      "afterwards",
      "after",
      "recover",
      "recovery",
      "arm care",
      "bruise",
      "sore",
      "rest",
    ],
    answer:
      "Keep the plaster on for at least 30–60 minutes and avoid heavy lifting with that arm for the rest of the day. Rest for a few minutes, drink extra fluids, and eat normally. If you feel dizzy, sit or lie down until it passes. Avoid alcohol for 24 hours and skip strenuous exercise for the rest of the day. Light bruising is normal; see a doctor if bleeding won't stop or the area becomes hot, red and swollen.",
  },
  {
    id: "frequency",
    title: "How often can I donate?",
    keywords: [
      "how often",
      "frequency",
      "again",
      "interval",
      "next donation",
      "repeat",
      "twice",
    ],
    answer:
      "Whole blood can normally be donated once every 56 days (8 weeks) for men and every 84 days (12 weeks) for women – roughly 5–6 times a year. Plasma can be given as often as every 2 weeks and platelets about every 2 weeks. Your donor card or centre will tell you when you're next eligible.",
  },
  {
    id: "blood-types",
    title: "Which blood types are compatible?",
    keywords: [
      "blood group",
      "blood type",
      "compatible",
      "compatibility",
      "universal donor",
      "universal recipient",
      "o negative",
      "ab positive",
      "rh",
    ],
    answer:
      "O- is the universal red-cell donor (it can be given to anyone). AB+ is the universal recipient (can receive every type). A and B types can receive from their own group and from O. Rhesus negative recipients cannot receive Rhesus positive blood. In an emergency, centres usually give O- red cells first.",
  },
  {
    id: "benefits",
    title: "Why donate blood?",
    keywords: [
      "benefit",
      "why donate",
      "importance",
      "purpose",
      "help",
      "save lives",
      "need",
      "impact",
    ],
    answer:
      "One donation can save up to three lives. Blood is needed for surgeries, cancer treatment, trauma and childbirth complications, and for patients with blood disorders such as thalassaemia who need regular transfusions. Donating also gives you a free mini health check – pulse, blood pressure, hemoglobin and several infections are screened.",
  },
  {
    id: "side-effects",
    title: "Are there any side effects or risks?",
    keywords: [
      "side effect",
      "risk",
      "danger",
      "safe",
      "is it safe",
      "harmful",
      "dizzy",
      "faint",
      "tired",
    ],
    answer:
      "Donating is very safe: all equipment is sterile and single-use, so there is no risk of infection. The most common effects are brief dizziness, light-headedness, slight bruising at the needle site, or feeling tired afterwards – these pass quickly. Serious reactions are rare. Staying hydrated, eating beforehand and resting after donating greatly reduces any chance of feeling faint.",
  },
  {
    id: "who-needs-blood",
    title: "Who needs blood donations?",
    keywords: [
      "who needs",
      "patients",
      "transfusion",
      "recipient",
      "thalessemia",
      "thalassemia",
      "surgery",
      "accident",
      "cancer",
    ],
    answer:
      "Blood is required by patients undergoing surgery or organ transplants, victims of road accidents and burns, women with post-partum bleeding, cancer patients receiving chemotherapy, and people with blood disorders such as thalassaemia or sickle-cell disease who depend on regular lifelong transfusions.",
  },
  {
    id: "special-situations",
    title: "Tattoos, piercing, travel, pregnancy and medication",
    keywords: [
      "tattoo",
      "piercing",
      "travel",
      "malaria",
      "pregnant",
      "pregnancy",
      "medication",
      "antibiotic",
      "recent",
      "defer",
      "wait",
    ],
    answer:
      "After a tattoo, piercing or non-sterile injection you're usually asked to wait 4 months. Recent travel to malaria-risk areas can delay donation by up to 12 months. You cannot donate during pregnancy or while breastfeeding (wait about 6 months after birth). Most common medicines are fine – tell them about blood thinners, acne treatment or immunosuppressants, as those may require a short wait.",
  },
  {
    id: "after-donation-care-centre",
    title: "What if I feel unwell after donating?",
    keywords: [
      "unwell",
      "sick",
      "vomit",
      "bleeding",
      "won't stop",
      "call",
      "contact",
      "problem",
      "complication",
      "report",
    ],
    answer:
      "If bleeding continues after firm pressure, or you develop a swollen, red, hot arm, persistent dizziness, fever or fainting, contact the donation centre straight away. Keep the plaster on and rest. Centres have trained staff on hand for the rare occasion someone feels faint during or after donating.",
  },
  {
    id: "chatbot-limit",
    title: "Is this medical advice?",
    keywords: ["advice", "doctor", "professional", "diagnose", "diagnosis", "medical", "guarantee"],
    answer: DISCLAIMER,
  },
];

export default KNOWLEDGE_BASE;
