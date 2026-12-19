/**
 * SYNTHETIC DEVELOPMENT DATA. Every person, quote and figure below is invented.
 * Refuses to run in production.
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed production.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const PASSWORD = process.env.SEED_PASSWORD ?? "ChangeMe-Dev-Only-1!";
const day = 86_400_000;
const at = (days: number, hour = 10) => {
  const d = new Date(Date.now() + days * day);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};

async function main() {
  const passwordHash = await hash(PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const user = (email: string, name: string, role: Parameters<typeof db.user.create>[0]["data"]["role"]) =>
    db.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash } });

  const [superAdmin, , editor, instrUser, parentUser, studentUser] = await Promise.all([
    user("superadmin@example.test", "Sample Super Admin", "SUPER_ADMIN"),
    user("admin@example.test", "Sample Admin", "ADMIN"),
    user("editor@example.test", "Sample Editor", "CONTENT_EDITOR"),
    user("instructor@example.test", "Sample Instructor", "INSTRUCTOR"),
    user("parent@example.test", "Sample Parent", "PARENT"),
    user("student@example.test", "Sample Student", "STUDENT"),
  ]);
  void superAdmin; void editor;

  const grades = await Promise.all(
    [["grade-1-3", "Grades 1 to 3"], ["grade-4-6", "Grades 4 to 6"], ["grade-7-8", "Grades 7 to 8"], ["grade-9-10", "Grades 9 to 10"]].map(([slug, name], i) =>
      db.gradeLevel.upsert({ where: { slug }, update: {}, create: { slug, name, sortOrder: i } })),
  );
  const subjects = Object.fromEntries(
    await Promise.all(
      [["coding", "Coding", "Scratch, Python, web basics"], ["maths", "Maths", "Concepts, speed, olympiad prep"], ["english", "English", "Reading, writing, public speaking"], ["science", "Science", "Experiments, robotics, nature"]].map(async ([slug, name, summary]) =>
        [slug, await db.subject.upsert({ where: { slug }, update: {}, create: { slug, name, summary } })] as const),
    ),
  );

  const instructor = await db.instructorProfile.upsert({
    where: { userId: instrUser.id },
    update: {},
    create: { userId: instrUser.id, slug: "sample-instructor", headline: "Coding and maths · synthetic profile", bio: "This is a synthetic instructor profile for development.", expertise: ["Python", "Scratch", "Maths"], verified: true, featured: true },
  });

  const parent = await db.parentProfile.upsert({ where: { userId: parentUser.id }, update: {}, create: { userId: parentUser.id } });
  const student = await db.studentProfile.upsert({
    where: { userId: studentUser.id },
    update: {},
    create: { userId: studentUser.id, displayName: "Sample Student", gradeLevelId: grades[1].id, consentGivenAt: new Date() },
  });
  await db.parentStudent.upsert({ where: { parentId_studentId: { parentId: parent.id, studentId: student.id } }, update: {}, create: { parentId: parent.id, studentId: student.id } });

  const defs = [
    { slug: "young-coders-scratch-to-python", title: "Young Coders: Scratch to Python", subject: "coding", price: "6999.00", min: 8, max: 12, weeks: 12, featured: true },
    { slug: "maths-explorers-number-sense", title: "Maths Explorers: Number Sense", subject: "maths", price: "4999.00", min: 6, max: 9, weeks: 10, featured: true },
    { slug: "story-studio-creative-writing", title: "Story Studio: Creative Writing", subject: "english", price: "3999.00", min: 9, max: 13, weeks: 8, featured: true },
  ];
  for (const [i, d] of defs.entries()) {
    const course = await db.course.upsert({
      where: { slug: d.slug },
      update: {},
      create: {
        slug: d.slug, title: d.title, summary: `${d.title}: a friendly live course (synthetic sample content).`,
        description: "Sample description for development. Replace with real course copy in the admin portal.",
        outcomes: ["Build confidence step by step", "Finish a project to show family"], prerequisites: ["No prior experience needed"],
        subjectId: subjects[d.subject].id, minAge: d.min, maxAge: d.max, durationWeeks: d.weeks, price: d.price, status: "PUBLISHED", featured: d.featured,
        grades: { create: [{ gradeId: grades[1].id }] },
        instructors: { create: { instructorId: instructor.id } },
        modules: { create: [{ title: "Getting started", position: 1, status: "PUBLISHED", lessons: { create: [{ title: "Welcome and set-up", type: "RICH_TEXT", position: 1, status: "PUBLISHED", body: "Welcome!" }, { title: "Your first project", type: "RICH_TEXT", position: 2, status: "PUBLISHED", body: "Let's build." }] } }] },
      },
    });
    const existing = await db.cohort.findFirst({ where: { courseId: course.id } });
    const cohort = existing ?? (await db.cohort.create({
      data: { courseId: course.id, name: `Batch ${i + 1}`, startsOn: at(14 + i * 3), capacity: 12, instructors: { create: { instructorId: instructor.id } } },
    }));
    if (i === 0 && !existing) {
      await db.enrollment.create({ data: { studentId: student.id, cohortId: cohort.id, status: "ACTIVE", accessStartsAt: new Date() } });
      await db.liveSession.create({ data: { cohortId: cohort.id, instructorId: instructor.id, title: "Class 1: Welcome", startsAt: at(14), endsAt: at(14, 11), joinUrl: "https://example.test/meet/sample", provider: "manual" } });
      await db.assignment.create({ data: { cohortId: cohort.id, title: "Sample assignment", instructions: "Write three sentences about what you want to build.", dueAt: at(21), maxMarks: 10, status: "OPEN", allowResubmit: true } });
    }
  }

  await db.faq.createMany({
    data: [
      { question: "How does the free demo class work?", answer: "Sample answer. Replace in the admin portal.", position: 1 },
      { question: "What if my child misses a class?", answer: "Sample answer. Recordings are available to enrolled students.", position: 2 },
    ],
    skipDuplicates: true,
  });
  if ((await db.testimonial.count()) === 0) {
    await db.testimonial.create({ data: { quote: "Sample testimonial (synthetic seed data, not a real parent).", parentName: "Sample parent", consentGiven: true, published: true } });
  }
  await db.event.upsert({ where: { slug: "sample-workshop" }, update: {}, create: { slug: "sample-workshop", title: "Sample free workshop", summary: "Synthetic event for development.", startsAt: at(10, 12), status: "PUBLISHED" } });
  // Synthetic, clearly fake payee details so the offline-payment screens are testable in development.
  await db.siteSetting.upsert({
    where: { key: "offlinePayment" }, update: {},
    create: { key: "offlinePayment", value: { upiId: "coalescexjr@example", upiPayeeName: "CoalesceX Jr (sample)", bankName: "Sample Bank", accountName: "CoalesceX Jr (sample)", accountNumber: "000000000000", ifsc: "SAMP0000001", instructions: "Sample details for development only. Replace in Admin before launch." } },
  });
  await db.coupon.upsert({ where: { code: "WELCOME10" }, update: {}, create: { code: "WELCOME10", percentOff: 10 } });

  const policy = (slug: string, title: string) =>
    db.cmsPage.upsert({
      where: { slug }, update: {},
      create: { slug, title, status: "PUBLISHED", blocks: [{ type: "richText", html: "<p>Placeholder text. Replace with your reviewed policy before launch. This text has not been legally reviewed.</p>" }] },
    });
  await Promise.all([policy("privacy-policy", "Privacy policy"), policy("terms", "Terms of use"), policy("refund-policy", "Refund policy"), policy("cookie-policy", "Cookie policy"), policy("about", "About CoalesceX Jr"), policy("faq", "Frequently asked questions")]);

  await db.consentPolicyVersion.upsert({ where: { version: "2026-12-01" }, update: {}, create: { version: "2026-12-01" } });
  console.log(`Seeded synthetic data. Dev logins use password from SEED_PASSWORD (default in prisma/seed.ts): superadmin@, admin@, editor@, instructor@, parent@, student@example.test`);
}

main().finally(() => db.$disconnect());
