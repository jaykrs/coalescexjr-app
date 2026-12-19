import { db } from "@/lib/db";
import type { CourseCardData } from "@/components/public/CourseCard";

const cardInclude = {
  subject: { select: { name: true } },
  instructors: { include: { instructor: { include: { user: { select: { name: true } } } } }, take: 1 },
  cohorts: { where: { startsOn: { gte: new Date() } }, orderBy: { startsOn: "asc" as const }, take: 1, select: { startsOn: true } },
};

type Row = Awaited<ReturnType<typeof listRows>>[number];

async function listRows(where: object, orderBy: object, take?: number) {
  return db.course.findMany({ where: { status: "PUBLISHED", ...where }, orderBy, take, include: cardInclude });
}

function toCard(c: Row): CourseCardData {
  return {
    slug: c.slug,
    title: c.title,
    minAge: c.minAge,
    maxAge: c.maxAge,
    level: c.level,
    deliveryMode: c.deliveryMode,
    durationWeeks: c.durationWeeks,
    price: c.price.toString(),
    currency: c.currency,
    subject: c.subject,
    nextBatch: c.cohorts[0]?.startsOn ?? null,
    instructorName: c.instructors[0]?.instructor.user.name ?? null,
  };
}

export async function featuredCourses(limit = 3): Promise<CourseCardData[]> {
  return (await listRows({ featured: true }, { createdAt: "desc" }, limit)).map(toCard);
}

export type CatalogueFilters = { q?: string; subject?: string; level?: string; grade?: string; sort?: string };

export async function searchCourses(f: CatalogueFilters): Promise<CourseCardData[]> {
  const where: Record<string, unknown> = {};
  if (f.q) where.OR = [{ title: { contains: f.q, mode: "insensitive" } }, { summary: { contains: f.q, mode: "insensitive" } }];
  if (f.subject) where.subject = { slug: f.subject };
  if (f.level && ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(f.level)) where.level = f.level;
  if (f.grade) where.grades = { some: { grade: { slug: f.grade } } };
  const orderBy = f.sort === "price_asc" ? { price: "asc" } : f.sort === "price_desc" ? { price: "desc" } : { createdAt: "desc" };
  return (await listRows(where, orderBy)).map(toCard);
}
