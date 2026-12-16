/**
 * Promote an existing account to `admin` straight from the database –
 * exactly the workflow described in the assignment ("Make a user admin by
 * editing from database").
 *
 *   npm run make-admin -- --email=donor@example.com
 *   npm run make-admin -- --email=donor@example.com --role=volunteer
 *   npm run make-admin -- --list
 */
import { connectDB, disconnectDB } from "../config/db";
import User from "../models/User";
import logger from "../utils/logger";

function arg(name: string): string | undefined {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.split("=").slice(1).join("=") : undefined;
}

async function main() {
  await connectDB();

  if (process.argv.includes("--list")) {
    const users = await User.find()
      .select("email name role status")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();
    logger.info(`Found ${users.length} account(s):`);
    for (const u of users) {
      logger.info(`  • ${u.email}  |  ${u.name}  |  role=${u.role}  |  status=${u.status}`);
    }
    await disconnectDB();
    return;
  }

  const email = arg("email");
  const role = arg("role") ?? "admin";

  if (!email) {
    logger.error("Usage: npm run make-admin -- --email=you@example.com [--role=admin|volunteer|donor]");
    await disconnectDB();
    process.exitCode = 1;
    return;
  }

  if (!["admin", "volunteer", "donor"].includes(role)) {
    logger.error("--role must be admin, volunteer or donor");
    await disconnectDB();
    process.exitCode = 1;
    return;
  }

  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase().trim() },
    { $set: { role, updatedAt: new Date() } },
    { new: true }
  ).exec();

  if (!user) {
    logger.error(`No account found for ${email}. Register through the app first.`);
    await disconnectDB();
    process.exitCode = 1;
    return;
  }

  logger.info(`✅ ${user.email} is now a "${user.role}" (status: ${user.status})`);
  await disconnectDB();
}

main().catch(async (error) => {
  logger.error(`Failed: ${error.message}`);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
