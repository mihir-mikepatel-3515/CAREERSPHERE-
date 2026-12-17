import { z } from "zod";
import { connectMongo } from "@/lib/server/mongo";
import Job from "@/models/Job";
import { jobsData } from "@/data/jobsData";

const querySchema = z.object({
  q: z.string().trim().max(160).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  location: z.string().trim().max(100).optional(),
  remote: z.enum(["true", "false"]).optional(),
  jobType: z.enum(["full-time", "part-time", "contract", "freelance", "internship"]).optional(),
  category: z.string().trim().max(100).optional(),
  source: z.string().trim().max(60).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  skills: z.string().trim().max(200).optional(),
  salaryMin: z.coerce.number().nonnegative().optional(),
  salaryMax: z.coerce.number().nonnegative().optional(),
  sort: z.enum(["newest", "relevance", "salary"]).default("newest"),
});

function querySampleCatalog(q) {
  let rows = jobsData.map((item, index) => ({
    _id: item.id,
    id: item.id,
    title: item.title,
    company: item.company,
    companyLogo: "",
    location: item.location,
    country: item.country || "India",
    remote: /remote/i.test(String(item.workMode || "")),
    jobType: String(item.employmentType || "full-time").toLowerCase().includes("intern")
      ? "internship"
      : String(item.employmentType || "").toLowerCase().includes("part")
        ? "part-time"
        : String(item.employmentType || "").toLowerCase().includes("contract")
          ? "contract"
          : "full-time",
    category: item.category || "Other",
    skills: Array.isArray(item.skills) ? item.skills : [],
    description: item.description || "",
    salaryMin: item.salaryLakhsPerYear ? item.salaryLakhsPerYear * 100000 : null,
    salaryMax: item.salaryLakhsPerYear ? item.salaryLakhsPerYear * 100000 : null,
    currency: item.salaryLakhsPerYear ? "INR" : "",
    salary: item.salary || "",
    postedAt: new Date(Date.now() - index * 86400000).toISOString(),
    source: "careersphere",
    sourceName: "CareerSphere Catalog",
    sourceUrl: "",
    status: "active",
  }));

  if (q.q) {
    const term = q.q.toLowerCase();
    rows = rows.filter((r) =>
      `${r.title} ${r.company} ${r.skills.join(" ")} ${r.category}`.toLowerCase().includes(term)
    );
  }
  if (q.location) {
    const loc = q.location.toLowerCase();
    rows = rows.filter((r) => r.location.toLowerCase().includes(loc));
  }
  if (q.remote) rows = rows.filter((r) => r.remote === (q.remote === "true"));
  if (q.jobType) rows = rows.filter((r) => r.jobType === q.jobType);
  if (q.category) {
    const cat = q.category.toLowerCase();
    rows = rows.filter((r) => r.category.toLowerCase().includes(cat));
  }
  if (q.source) rows = rows.filter((r) => r.source === q.source.toLowerCase());
  if (q.skills) {
    const reqSkills = q.skills.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (reqSkills.length) {
      rows = rows.filter((r) =>
        reqSkills.some((sk) => r.skills.some((js) => js.toLowerCase().includes(sk)))
      );
    }
  }
  if (q.salaryMin !== undefined) {
    rows = rows.filter((r) => (r.salaryMax ?? 0) >= q.salaryMin);
  }
  if (q.salaryMax !== undefined) {
    rows = rows.filter((r) => (r.salaryMin ?? 0) <= q.salaryMax);
  }
  if (q.sort === "salary") {
    rows.sort((a, b) => (b.salaryMax || 0) - (a.salaryMax || 0));
  }

  const total = rows.length;
  const pageSize = 20;
  const start = (q.page - 1) * pageSize;
  return {
    success: true,
    jobs: rows.slice(start, start + pageSize),
    total,
    page: q.page,
    pageSize,
    pages: Math.ceil(total / pageSize),
    mode: "sample",
  };
}

export async function GET(request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = querySchema.safeParse(params);
    if (!parsed.success) {
      return Response.json(
        { success: false, message: "Invalid job search filters." },
        { status: 400 }
      );
    }

    const q = parsed.data;
    if (!process.env.MONGODB_URI) {
      return Response.json(querySampleCatalog(q));
    }

    await connectMongo();
    const filter = { status: "active" };
    if (q.q) filter.$text = { $search: q.q };
    if (q.location) {
      filter.location = {
        $regex: q.location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }
    if (q.remote) filter.remote = q.remote === "true";
    for (const key of ["jobType", "category", "source"]) {
      if (q[key]) filter[key] = q[key];
    }
    if (q.days) filter.postedAt = { $gte: new Date(Date.now() - q.days * 86400000) };
    if (q.salaryMin !== undefined || q.salaryMax !== undefined) {
      if (q.salaryMin !== undefined) filter.salaryMax = { $gte: q.salaryMin };
      if (q.salaryMax !== undefined) {
        filter.salaryMin = { ...(filter.salaryMin || {}), $lte: q.salaryMax };
      }
    }
    if (q.skills) {
      filter.skills = {
        $in: q.skills.split(",").map((s) => s.trim()).filter(Boolean),
      };
    }

    const sort =
      q.sort === "salary"
        ? { salaryMax: -1, postedAt: -1 }
        : q.sort === "relevance" && q.q
          ? { score: { $meta: "textScore" }, postedAt: -1 }
          : { postedAt: -1 };

    const [jobs, total] = await Promise.all([
      Job.find(filter, q.sort === "relevance" && q.q ? { score: { $meta: "textScore" } } : {})
        .sort(sort)
        .skip((q.page - 1) * 20)
        .limit(20)
        .lean(),
      Job.countDocuments(filter),
    ]);

    return Response.json({
      success: true,
      jobs: jobs.map((item) => ({ ...item, _id: String(item._id) })),
      total,
      page: q.page,
      pageSize: 20,
      pages: Math.ceil(total / 20),
      mode: "database",
    });
  } catch (error) {
    console.error("Job board query failed:", error);
    return Response.json(
      { success: false, message: "Job listings are temporarily unavailable." },
      { status: 503 }
    );
  }
}
