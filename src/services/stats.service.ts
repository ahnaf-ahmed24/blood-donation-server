import DonationRequest from "../models/DonationRequest";
import Funding from "../models/Funding";
import User from "../models/User";

export interface AdminStats {
  totals: {
    users: number;
    donors: number;
    volunteers: number;
    admins: number;
    blockedUsers: number;
    funding: number;
    donationRequests: number;
    pending: number;
    inprogress: number;
    done: number;
    canceled: number;
  };
  charts: {
    /** Daily / weekly / monthly donation-request volume for the admin chart. */
    requestsDaily: { label: string; count: number }[];
    requestsWeekly: { label: string; count: number }[];
    requestsMonthly: { label: string; count: number }[];
    statusDistribution: { name: string; value: number }[];
    bloodGroupDistribution: { name: string; count: number }[];
    fundingMonthly: { label: string; amount: number }[];
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayLabel(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function monthLabel(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Monday of the week that contains `date`. */
function mondayOf(date: Date): Date {
  const d = startOfDay(date);
  const weekday = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - weekday + 1);
  return d;
}

/**
 * Groups donation requests created in the last `days` days into
 * day / week / month buckets. Done in JS (not aggregation) so it works on any
 * MongoDB version without relying on `$dateSubtract`.
 */
async function requestBuckets(days: number) {
  const since = startOfDay(new Date());
  since.setDate(since.getDate() - days);

  const rows = await DonationRequest.find({ createdAt: { $gte: since } })
    .select("createdAt")
    .lean()
    .exec();

  const now = new Date();

  // --- daily (last 7 days, inclusive of today) ---
  const daily: { label: string; count: number }[] = [];
  const dailyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = startOfDay(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, 0);
    daily.push({ label: dayLabel(d), count: 0 });
  }

  // --- weekly (last 8 weeks) ---
  const weekly: { label: string; count: number }[] = [];
  const weeklyMap = new Map<string, number>();
  for (let i = 7; i >= 0; i--) {
    const d = mondayOf(now);
    d.setDate(d.getDate() - i * 7);
    const key = d.toISOString().slice(0, 10);
    weeklyMap.set(key, 0);
    weekly.push({ label: dayLabel(d), count: 0 });
  }

  // --- monthly (last 6 months) ---
  const monthly: { label: string; count: number }[] = [];
  const monthlyMap = new Map<string, number>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthKey(d);
    monthlyMap.set(key, 0);
    monthly.push({ label: monthLabel(d), count: 0 });
  }

  for (const row of rows) {
    const created = new Date(row.createdAt as unknown as string);
    if (Number.isNaN(created.getTime())) continue;

    const dayKey = startOfDay(created).toISOString().slice(0, 10);
    if (dailyMap.has(dayKey)) dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + 1);

    const weekKey = mondayOf(created).toISOString().slice(0, 10);
    if (weeklyMap.has(weekKey)) weeklyMap.set(weekKey, (weeklyMap.get(weekKey) ?? 0) + 1);

    const mKey = monthKey(created);
    if (monthlyMap.has(mKey)) monthlyMap.set(mKey, (monthlyMap.get(mKey) ?? 0) + 1);
  }

  const dailyCounts = [...dailyMap.values()];
  const weeklyCounts = [...weeklyMap.values()];
  const monthlyCounts = [...monthlyMap.values()];

  return {
    daily: daily.map((b, i) => ({ label: b.label, count: dailyCounts[i] ?? 0 })),
    weekly: weekly.map((b, i) => ({ label: b.label, count: weeklyCounts[i] ?? 0 })),
    monthly: monthly.map((b, i) => ({ label: b.label, count: monthlyCounts[i] ?? 0 })),
  };
}

export async function getAdminStats(): Promise<AdminStats> {
  const since6Months = new Date();
  since6Months.setMonth(since6Months.getMonth() - 5);
  since6Months.setDate(1);
  since6Months.setHours(0, 0, 0, 0);

  const [userAgg, statusRows, bloodRows, fundingMonthly, fundingTotal, buckets] =
    await Promise.all([
      User.aggregate<{ _id: { role?: string; status?: string } | null; count: number }>([
        { $group: { _id: { role: "$role", status: "$status" }, count: { $sum: 1 } } },
      ]).exec(),
      DonationRequest.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]).exec(),
      DonationRequest.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$bloodGroup", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).exec(),
      Funding.aggregate<{ _id: string; amount: number }>([
        { $match: { fundingDate: { $gte: since6Months } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$fundingDate" } },
            amount: { $sum: "$amount" },
          },
        },
        { $sort: { _id: 1 } },
      ]).exec(),
      Funding.aggregate<{ total: number }>([
        { $match: { status: "succeeded" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]).exec(),
      requestBuckets(30),
    ]);

  const totals = {
    users: 0,
    donors: 0,
    volunteers: 0,
    admins: 0,
    blockedUsers: 0,
    funding: fundingTotal[0]?.total ?? 0,
    donationRequests: 0,
    pending: 0,
    inprogress: 0,
    done: 0,
    canceled: 0,
  };

  for (const row of userAgg) {
    const count = row.count;
    const role = row._id?.role ?? "donor";
    const status = row._id?.status ?? "active";
    totals.users += count;
    if (role === "donor") totals.donors += count;
    if (role === "volunteer") totals.volunteers += count;
    if (role === "admin") totals.admins += count;
    if (status === "blocked") totals.blockedUsers += count;
  }

  for (const row of statusRows) {
    totals.donationRequests += row.count;
    if (row._id === "pending") totals.pending = row.count;
    if (row._id === "inprogress") totals.inprogress = row.count;
    if (row._id === "done") totals.done = row.count;
    if (row._id === "canceled") totals.canceled = row.count;
  }

  const statusOrder = ["pending", "inprogress", "done", "canceled"] as const;
  const statusNames: Record<string, string> = {
    pending: "Pending",
    inprogress: "In Progress",
    done: "Done",
    canceled: "Canceled",
  };
  const statusMap = new Map(statusRows.map((r) => [r._id, r.count]));

  const fundingMap = new Map(fundingMonthly.map((r) => [r._id, r.amount]));
  const fundingSeries: { label: string; amount: number }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    fundingSeries.push({ label: monthLabel(d), amount: fundingMap.get(monthKey(d)) ?? 0 });
  }

  return {
    totals,
    charts: {
      requestsDaily: buckets.daily,
      requestsWeekly: buckets.weekly,
      requestsMonthly: buckets.monthly,
      statusDistribution: statusOrder.map((key) => ({
        name: statusNames[key],
        value: statusMap.get(key) ?? 0,
      })),
      bloodGroupDistribution: bloodRows.map((r) => ({ name: r._id || "—", count: r.count })),
      fundingMonthly: fundingSeries,
    },
  };
}

export default { getAdminStats };
