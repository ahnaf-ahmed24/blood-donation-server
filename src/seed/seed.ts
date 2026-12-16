/**
 * Demo data seeder.
 *   npm run seed            → insert demo donation requests + fundings (idempotent)
 *   npm run seed -- --force → wipe previously seeded demo rows first
 *
 * Demo rows are tagged with `createdBy: "demo_seed"` so they are easy to spot
 * and never collide with real accounts created through the registration form.
 */
import { connectDB, disconnectDB } from "../config/db";
import DonationRequest from "../models/DonationRequest";
import Funding from "../models/Funding";
import logger from "../utils/logger";

const DEMO_OWNER = "demo_seed";

const LOCATIONS: { district: string; upazilas: string[] }[] = [
  { district: "Dhaka", upazilas: ["Savar", "Dhamrai", "Keraniganj", "Nawabganj", "Dohar"] },
  { district: "Chattogram", upazilas: ["Pahartali", "Hathazari", "Rangunia", "Sitakunda", "Mirsharai"] },
  { district: "Sylhet", upazilas: ["Beanibazar", "Golapganj", "Zakiganj", "Companiganj", "Bishwanath"] },
  { district: "Rajshahi", upazilas: ["Paba", "Godagari", "Tanore", "Mohanpur", "Bagha"] },
  { district: "Khulna", upazilas: ["Dacope", "Batiaghata", "Phultala", "Rupsha", "Terokhada"] },
  { district: "Barishal", upazilas: ["Banaripara", "Gournadi", "Agailjhara", "Babuganj", "Hizla"] },
  { district: "Rangpur", upazilas: ["Badarganj", "Gangachhara", "Mithapukur", "Pirganj", "Taraganj"] },
  { district: "Cumilla", upazilas: ["Debidwar", "Barura", "Brahmanpara", "Chandina", "Daudkandi"] },
  { district: "Gazipur", upazilas: ["Kaliakair", "Kapasia", "Sreepur", "Kaliganj", "Tongi"] },
  { district: "Mymensingh", upazilas: ["Bhaluka", "Trishal", "Muktagachha", "Fulbaria", "Gafargaon"] },
];

const HOSPITALS = [
  "Dhaka Medical College Hospital",
  "Bangabandhu Sheikh Mujib Medical University",
  "Chattogram Medical College Hospital",
  "Sylhet MAG Osmani Medical College Hospital",
  "Rajshahi Medical College Hospital",
  "Khulna Medical College Hospital",
  "National Heart Foundation Hospital",
  "Islamia Hospital, Dhaka",
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const RECIPIENTS = [
  "Rahim Uddin",
  "Fatema Akter",
  "Kamal Hossain",
  "Nusrat Jahan",
  "Sabbir Ahmed",
  "Mehnaz Rahman",
  "Ariful Islam",
  "Tasnim Begum",
  "Jahangir Alam",
  "Sumaiya Khatun",
  "Robin Chowdhury",
  "Lipi Rani Das",
];

const DONORS = [
  { name: "Tanvir Hasan", email: "tanvir.donor@example.com" },
  { name: "Sadia Islam", email: "sadia.donor@example.com" },
  { name: "Mahin Rahman", email: "mahin.donor@example.com" },
  { name: "Farhana Noor", email: "farhana.donor@example.com" },
];

const FUNDERS = [
  { name: "Ahnaf Rahman", email: "ahnaf.funder@example.com" },
  { name: "Sadia Karim", email: "sadia.funder@example.com" },
  { name: "Rafiul Islam", email: "rafiul.funder@example.com" },
  { name: "Nabila Ahmed", email: "nabila.funder@example.com" },
  { name: "Shakib Al Hasan", email: "shakib.funder@example.com" },
  { name: "Rumana Begum", email: "rumana.funder@example.com" },
];

function pick<T>(list: T[], index: number): T {
  return list[index % list.length];
}

async function seed() {
  await connectDB();
  const force = process.argv.includes("--force");

  const existingRequests = await DonationRequest.countDocuments({ createdBy: DEMO_OWNER });
  const existingFunds = await Funding.countDocuments({ userId: DEMO_OWNER });

  if (force) {
    await DonationRequest.deleteMany({ createdBy: DEMO_OWNER });
    await Funding.deleteMany({ userId: DEMO_OWNER });
    logger.info("Removed previous demo rows");
  } else if (existingRequests > 0 || existingFunds > 0) {
    logger.info(
      `Demo data already present (${existingRequests} requests, ${existingFunds} funds). Use --force to re-seed.`
    );
    await disconnectDB();
    return;
  }

  const now = new Date();
  const statuses = [
    "pending",
    "pending",
    "pending",
    "inprogress",
    "inprogress",
    "done",
    "done",
    "done",
    "canceled",
  ];

  const requests = Array.from({ length: 36 }, (_, i) => {
    const location = pick(LOCATIONS, i);
    const created = new Date(now);
    created.setDate(created.getDate() - (i % 26)); // spread across ~4 weeks
    created.setHours(9 + (i % 9), (i * 7) % 60, 0, 0);

    const status = pick(statuses, i);
    const donor = status === "pending" ? null : pick(DONORS, i);
    const donationDay = new Date(now);
    donationDay.setDate(donationDay.getDate() + ((i % 9) - 2));

    return {
      createdBy: DEMO_OWNER,
      requesterName: pick(RECIPIENTS, i),
      requesterEmail: `requester${i + 1}@example.com`,
      recipientName: pick(RECIPIENTS, i + 3),
      recipientDistrict: location.district,
      recipientUpazila: pick(location.upazilas, i),
      hospitalName: pick(HOSPITALS, i),
      fullAddressLine: `${10 + i} ${pick(["Zahir Raihan Rd", "Station Rd", "Hospital Rd", "Main Rd"], i)}, ${location.district}`,
      bloodGroup: pick(BLOOD_GROUPS, i),
      donationDate: donationDay.toISOString().slice(0, 10),
      donationTime: `${String(9 + (i % 9)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
      requestMessage: `We urgently need ${pick(BLOOD_GROUPS, i)} blood for our patient at ${pick(HOSPITALS, i)}. Your contribution will make a real difference – please contact us if you are available.`,
      status,
      donorName: donor?.name ?? "",
      donorEmail: donor?.email ?? "",
      createdAt: created,
      updatedAt: created,
    };
  });

  await DonationRequest.insertMany(requests);
  logger.info(`Seeded ${requests.length} demo donation requests`);

  const funds = Array.from({ length: 18 }, (_, i) => {
    const funder = pick(FUNDERS, i);
    const date = new Date(now);
    date.setMonth(date.getMonth() - (i % 6));
    date.setDate(1 + ((i * 3) % 27));
    date.setHours(10 + (i % 10), (i * 11) % 60, 0, 0);

    return {
      userId: DEMO_OWNER,
      userName: funder.name,
      userEmail: funder.email,
      amount: pick([5, 10, 20, 25, 50, 100], i),
      currency: "usd",
      paymentIntentId: "",
      status: "succeeded" as const,
      fundingDate: date,
      createdAt: date,
    };
  });

  await Funding.insertMany(funds);
  logger.info(`Seeded ${funds.length} demo funding records`);

  await disconnectDB();
  logger.info("Seeding complete ✅");
}

seed().catch(async (error) => {
  logger.error(`Seeding failed: ${error.message}`);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
