/**
 * End-to-end API smoke test.
 *   npm run dev            (in one terminal)
 *   npm run test:api       (in another)
 *
 * Creates a throw-away BetterAuth-shaped user, signs a real JWT with the
 * server secret and walks through every role-based flow. Exits non-zero on the
 * first failed assertion so it can be used in CI.
 */
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import env from "../config/env";
import { connectDB, disconnectDB } from "../config/db";
import User from "../models/User";
import DonationRequest from "../models/DonationRequest";
import Funding from "../models/Funding";

const API = process.env.API_URL ?? `http://localhost:${env.port}/api`;
const stamp = Date.now();
// BetterAuth's mongo adapter mints 24-char hex ids; store it as a real
// ObjectId (the harder of the two shapes the API has to resolve).
const TEST_ID = new mongoose.Types.ObjectId().toString();
const TEST_EMAIL = `smoke.${stamp}@example.com`;
const STRING_ID = `smokestr_${stamp}`;
const STRING_EMAIL = `smokestr.${stamp}@example.com`;
const TARGET_ID = new mongoose.Types.ObjectId().toString();
const TARGET_EMAIL = `smoketarget.${stamp}@example.com`;

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ✅ ${label}`);
  } else {
    failed += 1;
    console.log(`  ❌ ${label}${detail ? ` → ${detail}` : ""}`);
  }
}

function signToken(role: "donor" | "volunteer" | "admin"): string {
  return jwt.sign({ sub: TEST_ID, email: TEST_EMAIL, role }, env.jwtSecret, {
    expiresIn: "1h",
    issuer: "lifelink-api",
    audience: "lifelink-client",
  });
}

async function call(
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {}
) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: response.status, body: json };
}

async function main() {
  console.log(`\n🧪 LifeLink API smoke test → ${API}\n`);

  await connectDB();

  // --- fixture -----------------------------------------------------------
  await User.deleteMany({ email: { $in: [TEST_EMAIL, STRING_EMAIL, TARGET_EMAIL] } });
  await User.create({
    _id: new mongoose.Types.ObjectId(TEST_ID),
    name: "Smoke Tester",
    email: TEST_EMAIL,
    image: "",
    avatar: "",
    emailVerified: false,
    role: "donor",
    status: "active",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Savar",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  // Some adapter versions persist the id as a plain string – cover both shapes.
  await User.create({
    _id: STRING_ID,
    name: "String Id User",
    email: STRING_EMAIL,
    role: "donor",
    status: "active",
    bloodGroup: "B-",
    district: "Chattogram",
    upazila: "Pahartali",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // A second account is used for the block/unblock flow – the API refuses to
  // let an admin block themselves, which is exactly what we want.
  await User.create({
    _id: new mongoose.Types.ObjectId(TARGET_ID),
    name: "Blockable User",
    email: TARGET_EMAIL,
    role: "donor",
    status: "active",
    bloodGroup: "AB-",
    district: "Sylhet",
    upazila: "Beanibazar",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const donorToken = signToken("donor");

  // --- 1. auth -----------------------------------------------------------
  console.log("1. Authentication & profile");
  let res = await call("GET", "/users/me");
  check("private API rejects a missing token (401)", res.status === 401, String(res.status));

  res = await call("GET", "/users/me", { token: donorToken });
  check("private API accepts a signed JWT", res.status === 200 && res.body.success === true);
  check("profile returns role 'donor'", (res.body.data as { role?: string })?.role === "donor");

  res = await call("GET", "/users/me", {
    token: jwt.sign({ sub: TEST_ID, email: TEST_EMAIL }, "wrong-secret"),
  });
  check("tampered token is rejected (401)", res.status === 401, String(res.status));

  res = await call("PATCH", "/users/me", {
    token: donorToken,
    body: { name: "Smoke Tester Updated", bloodGroup: "A+" },
  });
  check("profile update succeeds", res.status === 200, JSON.stringify(res.body));

  res = await call("PATCH", "/users/me", { token: donorToken, body: { email: "hijack@x.com" } });
  check("email can never be edited", res.status === 400, String(res.status));

  res = await call("GET", "/users/me", {
    token: jwt.sign({ sub: STRING_ID, email: STRING_EMAIL, role: "donor" }, env.jwtSecret, {
      expiresIn: "1h",
      issuer: "lifelink-api",
      audience: "lifelink-client",
    }),
  });
  check("string-shaped user ids resolve as well", res.status === 200, JSON.stringify(res.body));

  // --- 2. donation requests --------------------------------------------
  console.log("\n2. Donation request lifecycle (donor)");
  res = await call("POST", "/donation-requests", {
    token: donorToken,
    body: {
      recipientName: "Smoke Recipient",
      recipientDistrict: "Dhaka",
      recipientUpazila: "Dhamrai",
      hospitalName: "Dhaka Medical College Hospital",
      fullAddressLine: "Zahir Raihan Rd, Dhaka",
      bloodGroup: "A+",
      donationDate: "2026-12-31",
      donationTime: "10:30",
      requestMessage: "Urgent need for A+ blood, please help.",
    },
  });
  check("active donor can create a request", res.status === 201, JSON.stringify(res.body));
  const requestId = (res.body.data as { id?: string })?.id ?? "";
  check("created request defaults to pending", (res.body.data as { status?: string })?.status === "pending");

  res = await call("GET", "/donation-requests/mine?limit=5", { token: donorToken });
  check("own requests are listed", res.status === 200 && res.body.success === true);
  check(
    "own list only contains own requests",
    (res.body.data as { createdBy?: string }[]).every((r) => r.createdBy === TEST_ID)
  );

  res = await call("GET", "/donation-requests/recent", { token: donorToken });
  check("dashboard recent list returns at most 3", Array.isArray(res.body.data) && (res.body.data as unknown[]).length <= 3);

  res = await call("PATCH", `/donation-requests/${requestId}`, {
    token: donorToken,
    body: { hospitalName: "National Heart Foundation Hospital" },
  });
  check("owner can edit their request", res.status === 200, JSON.stringify(res.body));

  res = await call("PATCH", `/donation-requests/${requestId}/status`, {
    token: donorToken,
    body: { status: "done" },
  });
  check("donor cannot jump pending → done", res.status === 400, String(res.status));

  res = await call("POST", `/donation-requests/${requestId}/donate`, { token: donorToken });
  check("confirm donation moves pending → inprogress", res.status === 200 && (res.body.data as { status?: string })?.status === "inprogress");

  res = await call("POST", `/donation-requests/${requestId}/donate`, { token: donorToken });
  check("second donation attempt is refused", res.status === 409, String(res.status));

  res = await call("PATCH", `/donation-requests/${requestId}/status`, {
    token: donorToken,
    body: { status: "done" },
  });
  check("donor can mark an inprogress request done", res.status === 200 && (res.body.data as { status?: string })?.status === "done");

  // --- 3. permissions ----------------------------------------------------
  console.log("\n3. Role based permissions");
  res = await call("GET", "/users", { token: donorToken });
  check("donor cannot open the admin user list (403)", res.status === 403, String(res.status));

  res = await call("GET", "/donation-requests/all", { token: donorToken });
  check("donor cannot list every request (403)", res.status === 403, String(res.status));

  res = await call("GET", "/stats/overview", { token: donorToken });
  check("donor cannot read admin statistics (403)", res.status === 403, String(res.status));

  await User.updateOne({ _id: new mongoose.Types.ObjectId(TEST_ID) }, { $set: { role: "admin" } });
  const adminToken = signToken("admin");

  res = await call("GET", "/users?limit=5", { token: adminToken });
  check("admin can list users", res.status === 200 && res.body.success === true);

  res = await call("GET", "/donation-requests/all?limit=5", { token: adminToken });
  check("admin can list all donation requests", res.status === 200);

  res = await call("GET", "/stats/overview", { token: adminToken });
  check(
    "admin dashboard stats include chart buckets",
    res.status === 200 &&
      Array.isArray((res.body.data as { charts?: { requestsDaily?: unknown[] } })?.charts?.requestsDaily)
  );

  res = await call("PATCH", `/users/${TEST_ID}`, {
    token: adminToken,
    body: { status: "blocked" },
  });
  check("admin cannot block their own account", res.status === 400, String(res.status));

  res = await call("PATCH", `/users/${TARGET_ID}`, {
    token: adminToken,
    body: { status: "blocked" },
  });
  check("admin can block a user", res.status === 200 && (res.body.data as { status?: string })?.status === "blocked");

  const targetToken = jwt.sign({ sub: TARGET_ID, email: TARGET_EMAIL, role: "donor" }, env.jwtSecret, {
    expiresIn: "1h",
    issuer: "lifelink-api",
    audience: "lifelink-client",
  });

  res = await call("POST", "/donation-requests", {
    token: targetToken,
    body: {
      recipientName: "Blocked Recipient",
      recipientDistrict: "Dhaka",
      recipientUpazila: "Savar",
      hospitalName: "Islamia Hospital",
      fullAddressLine: "Mirpur Rd, Dhaka",
      bloodGroup: "B+",
      donationDate: "2027-01-05",
      donationTime: "09:00",
      requestMessage: "Blocked users must not be able to create requests.",
    },
  });
  check("blocked user cannot create a donation request (403)", res.status === 403, String(res.status));

  res = await call("PATCH", `/users/${TARGET_ID}`, {
    token: adminToken,
    body: { status: "active" },
  });
  check("admin can unblock a user", res.status === 200 && (res.body.data as { status?: string })?.status === "active");

  res = await call("POST", "/donation-requests", {
    token: targetToken,
    body: {
      recipientName: "Unblocked Recipient",
      recipientDistrict: "Dhaka",
      recipientUpazila: "Savar",
      hospitalName: "Islamia Hospital",
      fullAddressLine: "Mirpur Rd, Dhaka",
      bloodGroup: "B+",
      donationDate: "2027-01-05",
      donationTime: "09:00",
      requestMessage: "Unblocked users can create requests again.",
    },
  });
  check("unblocked user can create a request again", res.status === 201, String(res.status));

  res = await call("PATCH", `/users/${TARGET_ID}`, {
    token: adminToken,
    body: { role: "volunteer" },
  });
  check("admin can promote a donor to volunteer", res.status === 200 && (res.body.data as { role?: string })?.role === "volunteer");

  await User.updateOne({ _id: new mongoose.Types.ObjectId(TEST_ID) }, { $set: { status: "active", role: "volunteer" } });
  const volunteerToken = signToken("volunteer");

  res = await call("GET", "/donation-requests/all?limit=5", { token: volunteerToken });
  check("volunteer can list all requests", res.status === 200);

  res = await call("PATCH", `/users/${TEST_ID}`, { token: volunteerToken, body: { role: "admin" } });
  check("volunteer cannot change roles (403)", res.status === 403, String(res.status));

  // --- 4. public endpoints ----------------------------------------------
  console.log("\n4. Public endpoints");
  res = await call("GET", "/donation-requests/public?limit=5");
  const publicRows = (res.body.data ?? []) as { status?: string }[];
  check("public list only exposes pending requests", res.status === 200 && publicRows.every((r) => r.status === "pending"));

  res = await call("GET", "/users/search?bloodGroup=O%2B&district=Dhaka");
  check("public donor search works without a token", res.status === 200, JSON.stringify(res.body).slice(0, 160));

  res = await call("POST", "/contact", { body: { name: "A", email: "a@b.com", message: "hello there friend" } });
  check("contact form accepts a valid message", res.status === 201, String(res.status));

  res = await call("POST", "/chatbot/chat", { body: { message: "How long does a donation take?" } });
  check("chatbot answers blood donation questions", res.status === 200 && Boolean((res.body.data as { reply?: string })?.reply));

  // --- 5. funding --------------------------------------------------------
  console.log("\n5. Funding");
  await User.updateOne({ _id: new mongoose.Types.ObjectId(TEST_ID) }, { $set: { role: "admin", status: "active" } });
  res = await call("POST", "/fundings/checkout", { token: donorToken, body: { amount: 25 } });
  check("checkout session is created", res.status === 200, JSON.stringify(res.body));

  const checkout = (res.body.data ?? {}) as {
    mode?: string;
    clientSecret?: string;
    paymentIntentId?: string;
  };
  res = await call("POST", "/fundings", {
    token: donorToken,
    body: { amount: 25, paymentIntentId: checkout.paymentIntentId ?? "" },
  });
  check("funding is recorded after checkout", res.status === 201, JSON.stringify(res.body));

  res = await call("GET", "/fundings", { token: donorToken });
  const fundingMeta = res.body.meta as { total?: number } | undefined;
  check("funding history is readable", res.status === 200 && Number(fundingMeta?.total) > 0);

  res = await call("GET", "/fundings/summary", { token: adminToken });
  check("funding total is exposed to admin", res.status === 200 && typeof (res.body.data as { totalAmount?: number })?.totalAmount === "number");

  // --- 6. 404 ------------------------------------------------------------
  console.log("\n6. Error handling");
  res = await call("GET", "/does-not-exist");
  check("unknown route returns JSON 404 (no HTML page)", res.status === 404 && res.body.success === false);

  res = await call("GET", "/donation-requests/000000000000000000000000", { token: donorToken });
  check("missing resource returns 404", res.status === 404, String(res.status));

  // --- cleanup -----------------------------------------------------------
  await User.deleteMany({ email: { $in: [TEST_EMAIL, STRING_EMAIL, TARGET_EMAIL] } });
  await DonationRequest.deleteMany({ requesterEmail: { $in: [TEST_EMAIL, TARGET_EMAIL] } });
  await Funding.deleteMany({ userEmail: TEST_EMAIL });
  await disconnectDB();

  console.log(`\n──────────────────────────────`);
  console.log(`✅ ${passed} passed   ❌ ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch(async (error) => {
  console.error("Smoke test crashed:", error);
  await mongoose.connection.close().catch(() => undefined);
  process.exit(1);
});
