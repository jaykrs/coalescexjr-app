/**
 * SYNTHETIC DEMO DATA for development and stakeholder demos. Run AFTER `npm run db:seed`:
 *   npm run db:seed:demo
 * Every person, email, UTR, order and amount here is invented. Safe to re-run (idempotent).
 * Orders and payments are inserted directly in their final states to demo the dashboards: nothing here
 * touches PayU or any real bank. Refuses to run in production.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "@node-rs/argon2";
import { financialYear, formatInvoiceNumber } from "../src/modules/payments/invoice-rules";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const PASSWORD = process.env.SEED_PASSWORD ?? "ChangeMe-Dev-Only-1!";
const day = 86_400_000;
const ago = (days: number, hour = 10) => { const d = new Date(Date.now() - days * day); d.setUTCHours(hour, 0, 0, 0); return d; };
const ahead = (days: number, hour = 10) => ago(-days, hour);
const p = (t: string) => `<p>${t}</p>`;

// ───────── People ─────────
const INSTRUCTORS = [
  { email: "ananya.rao@example.test", name: "Ananya Rao", slug: "ananya-rao", headline: "Maths and olympiad coach", bio: "Synthetic profile. Ananya makes number puzzles feel like games.", expertise: ["Maths", "Olympiad prep"] },
  { email: "kabir.sethi@example.test", name: "Kabir Sethi", slug: "kabir-sethi", headline: "Robotics and science projects", bio: "Synthetic profile. Kabir runs hands-on experiment sessions.", expertise: ["Science", "Robotics", "Electronics"] },
  { email: "isha.menon@example.test", name: "Isha Menon", slug: "isha-menon", headline: "English, reading and public speaking", bio: "Synthetic profile. Isha helps shy speakers find their voice.", expertise: ["English", "Creative writing", "Public speaking"] },
];
const PARENTS = [
  { email: "meera.iyer@example.test", name: "Meera Iyer", kids: ["Aarav Iyer", "Diya Iyer"] },
  { email: "rahul.verma@example.test", name: "Rahul Verma", kids: ["Kiaan Verma"] },
  { email: "sneha.kulkarni@example.test", name: "Sneha Kulkarni", kids: ["Anvi Kulkarni"] },
  { email: "farhan.sheikh@example.test", name: "Farhan Sheikh", kids: ["Zoya Sheikh", "Ayaan Sheikh"] },
];

// ───────── Courses (modules and lessons are short, original sample text) ─────────
type L = [title: string, text: string];
type C = { slug: string; title: string; subject: string; price: string; min: number; max: number; weeks: number; level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"; status: "PUBLISHED" | "REVIEW" | "DRAFT"; featured?: boolean; by: number; summary: string; modules: [string, L[]][] };
const COURSES: C[] = [
  { slug: "web-builders-html-css", title: "Web Builders: HTML and CSS", subject: "coding", price: "5999.00", min: 11, max: 15, weeks: 8, level: "BEGINNER", status: "PUBLISHED", featured: true, by: 0, summary: "Build and publish a real personal web page.",
    modules: [["Your first page", [["What is a web page?", "A web page is a text file that a browser turns into pictures and words. We write headings and paragraphs using tags."], ["Headings, text and links", "Use h1 for the main title and p for paragraphs. A link needs an address and some words to click."]]], ["Making it pretty", [["Colours and fonts", "CSS tells the browser how things should look. Try changing the colour of your heading."], ["Layout with boxes", "Every element is a box. We can put boxes side by side to make a layout."]]]] },
  { slug: "robotics-lab-sensors-motors", title: "Robotics Lab: Sensors and Motors", subject: "science", price: "7499.00", min: 10, max: 14, weeks: 10, level: "INTERMEDIATE", status: "PUBLISHED", featured: true, by: 1, summary: "Wire, program and test a simple robot.",
    modules: [["How robots sense", [["Sensors around us", "Doors that open by themselves use a sensor. We list sensors we meet at home and school."], ["Light and distance", "A light sensor measures brightness. A distance sensor times an echo."]]], ["How robots move", [["Motors and wheels", "A motor spins when electricity flows. Gears change speed and strength."], ["Drive in a square", "We combine forward moves and turns to drive in a square."]]]] },
  { slug: "olympiad-warm-up-logic-puzzles", title: "Olympiad Warm-up: Logic Puzzles", subject: "maths", price: "4499.00", min: 9, max: 12, weeks: 8, level: "INTERMEDIATE", status: "PUBLISHED", by: 0, summary: "Pattern spotting and clear reasoning for contests.",
    modules: [["Spot the pattern", [["Number sequences", "Look at the gaps between numbers. Do they grow, shrink or repeat?"], ["Shape patterns", "Turn, flip and slide shapes to find what comes next."]]]] },
  { slug: "public-speaking-for-juniors", title: "Public Speaking for Juniors", subject: "english", price: "3499.00", min: 8, max: 12, weeks: 6, level: "BEGINNER", status: "PUBLISHED", by: 2, summary: "Speak clearly and confidently in front of others.",
    modules: [["Finding your voice", [["Breathing and pace", "Slow breaths make a steady voice. We practise reading one sentence slowly."], ["Telling a short story", "A story has a start, a problem and an ending. We tell a two-minute story."]]]] },
  { slug: "scratch-game-makers", title: "Scratch Game Makers", subject: "coding", price: "4999.00", min: 7, max: 10, weeks: 8, level: "BEGINNER", status: "PUBLISHED", featured: true, by: 0, summary: "Design and share your own simple games.",
    modules: [["Move the sprite", [["Meet the stage", "The stage is where the action happens. Sprites are the characters."], ["Keys and movement", "When an arrow key is pressed, change the sprite's position."]]]] },
  { slug: "ai-curious-kids-intro", title: "AI Curious: Introduction for Kids", subject: "coding", price: "5499.00", min: 11, max: 15, weeks: 6, level: "BEGINNER", status: "REVIEW", by: 1, summary: "Awaiting admin review: what AI is and is not.",
    modules: [["What is AI?", [["Computers that learn from examples", "We teach a toy model to tell cats from dogs using examples."]]]] },
  { slug: "creative-comics-and-storyboards", title: "Creative Comics and Storyboards", subject: "english", price: "3999.00", min: 8, max: 13, weeks: 6, level: "BEGINNER", status: "DRAFT", by: 2, summary: "Draft: work in progress by the instructor.",
    modules: [["Panels and speech", [["Planning a page", "Divide a page into panels and decide what happens in each."]]]] },
];

async function main() {
  const passwordHash = await hash(PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const upUser = (email: string, name: string, role: "PARENT" | "INSTRUCTOR" | "STUDENT") => db.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash } });

  const grades = await db.gradeLevel.findMany({ orderBy: { sortOrder: "asc" } });
  const subjects = Object.fromEntries((await db.subject.findMany()).map((s) => [s.slug, s]));
  if (grades.length === 0 || !subjects.coding) throw new Error("Run `npm run db:seed` first.");
  const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@example.test" } });

  // Instructors
  const instr = [];
  for (const i of INSTRUCTORS) {
    const u = await upUser(i.email, i.name, "INSTRUCTOR");
    instr.push(await db.instructorProfile.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id, slug: i.slug, headline: i.headline, bio: i.bio, expertise: i.expertise, verified: true, featured: true } }));
  }

  // Parents and children. Younger children have no login (a parent manages them); one child has a student login.
  const parentProfiles = new Map<string, string>();
  const kids = new Map<string, string>();
  for (const [pi, par] of PARENTS.entries()) {
    const u = await upUser(par.email, par.name, "PARENT");
    const pp = await db.parentProfile.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id } });
    parentProfiles.set(par.email, pp.id);
    for (const [ki, kid] of par.kids.entries()) {
      let sp = await db.studentProfile.findFirst({ where: { displayName: kid, parents: { some: { parentId: pp.id } } } });
      if (!sp) {
        const login = pi === 1 && ki === 0 ? await upUser("kiaan.verma@example.test", kid, "STUDENT") : null;
        sp = await db.studentProfile.create({ data: { displayName: kid, userId: login?.id, gradeLevelId: grades[(pi + ki) % grades.length].id, consentGivenAt: ago(60) } });
        await db.parentStudent.create({ data: { parentId: pp.id, studentId: sp.id } });
      }
      kids.set(kid, sp.id);
    }
  }
  // Give the base `parent@example.test` login a second child so the multi-child flows can be tried.
  const baseParentUser = await db.user.findUnique({ where: { email: "parent@example.test" } });
  const baseParent = baseParentUser && (await db.parentProfile.findUnique({ where: { userId: baseParentUser.id } }));
  const baseKid = await db.studentProfile.findFirst({ where: { displayName: "Sample Student" } });
  if (baseParent) {
    let sib = await db.studentProfile.findFirst({ where: { displayName: "Sample Sibling" } });
    if (!sib) { sib = await db.studentProfile.create({ data: { displayName: "Sample Sibling", gradeLevelId: grades[0].id, consentGivenAt: ago(40) } }); await db.parentStudent.create({ data: { parentId: baseParent.id, studentId: sib.id } }); }
    kids.set("Sample Sibling", sib.id);
    parentProfiles.set("parent@example.test", baseParent.id);
  }
  if (baseKid) kids.set("Sample Student", baseKid.id);

  // Courses, each with one cohort
  const cohorts = new Map<string, { id: string; price: string; currency: string }>();
  for (const [ci, c] of COURSES.entries()) {
    const course = await db.course.upsert({
      where: { slug: c.slug }, update: {},
      create: {
        slug: c.slug, title: c.title, summary: c.summary, description: `${c.summary} Sample description for demo purposes. Replace with real copy in the admin portal.`,
        outcomes: ["Finish a project you can show family", "Build confidence step by step"], prerequisites: ["No prior experience needed"],
        subjectId: subjects[c.subject].id, level: c.level, minAge: c.min, maxAge: c.max, durationWeeks: c.weeks, price: c.price, status: c.status, featured: !!c.featured,
        grades: { create: grades.slice(1, 3).map((g) => ({ gradeId: g.id })) },
        instructors: { create: { instructorId: instr[c.by].id } },
        modules: { create: c.modules.map(([title, lessons], mi) => ({
          title, position: mi + 1, status: c.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          lessons: { create: lessons.map(([lt, text], li) => ({ title: lt, type: "RICH_TEXT" as const, position: li + 1, status: c.status === "PUBLISHED" ? ("PUBLISHED" as const) : ("DRAFT" as const), durationSec: 600, body: p(text) })) },
        })) },
      },
    });
    const cohort = (await db.cohort.findFirst({ where: { courseId: course.id } })) ?? (await db.cohort.create({
      data: { courseId: course.id, name: `Batch ${ci + 1} (weekend)`, startsOn: ahead(7 + ci * 4), capacity: 10 + ci, instructors: { create: { instructorId: instr[c.by].id } } },
    }));
    cohorts.set(c.slug, { id: cohort.id, price: c.price, currency: course.currency });
    if (c.status === "PUBLISHED" && (await db.liveSession.count({ where: { cohortId: cohort.id } })) === 0) {
      await db.liveSession.create({ data: { cohortId: cohort.id, instructorId: instr[c.by].id, title: "Class 1: Welcome and set-up", startsAt: ahead(7 + ci * 4, 12), endsAt: ahead(7 + ci * 4, 13), joinUrl: "https://example.test/meet/demo", provider: "manual" } });
      await db.assignment.create({ data: { cohortId: cohort.id, title: "Week 1 task", instructions: "Do the short task from class 1 and upload a photo or a few lines.", dueAt: ahead(14 + ci * 4), maxMarks: 10, status: "OPEN", allowResubmit: true } });
    }
  }

  // ───────── Orders in every state, back-dated over the last month so the dashboards have a trend ─────────
  let n = 0;
  async function invoiceFor(orderId: string, total: string, issuedAt: Date) {
    if (await db.invoice.findUnique({ where: { orderId } })) return;
    const fy = financialYear(issuedAt);
    const seq = await db.invoiceSequence.upsert({ where: { fy }, create: { fy, last: 1 }, update: { last: { increment: 1 } } });
    await db.invoice.create({ data: { orderId, total, issuedAt, number: formatInvoiceNumber("CXJ", fy, seq.last) } });
  }
  type Scenario = "PAYU_PAID" | "UPI_WAITING" | "BANK_CONFIRMED" | "UPI_REJECTED" | "PAYU_PARTIAL_REFUND" | "BANK_NO_PROOF" | "UPI_FULL_REFUND_REQUESTED";
  async function order(parentEmail: string, kid: string, courseSlug: string, s: Scenario, daysAgo: number) {
    n += 1;
    const reference = `DEMO-ORD-${String(n).padStart(3, "0")}`;
    const parentId = parentProfiles.get(parentEmail), studentId = kids.get(kid), co = cohorts.get(courseSlug);
    if (!parentId || !studentId || !co || (await db.order.findUnique({ where: { reference } }))) return;
    const created = ago(daysAgo);
    const method = s.startsWith("PAYU") ? "PAYU" : s.startsWith("UPI") ? "UPI" : "BANK_TRANSFER";
    const paid = ["PAYU_PAID", "BANK_CONFIRMED", "PAYU_PARTIAL_REFUND", "UPI_FULL_REFUND_REQUESTED"].includes(s);
    const orderStatus = paid ? (s === "PAYU_PARTIAL_REFUND" ? "PARTIALLY_REFUNDED" : "PAID") : s === "UPI_REJECTED" ? "FAILED" : "PENDING";
    const enrollStatus = paid ? "ACTIVE" : s === "UPI_REJECTED" ? "CANCELLED" : "PENDING_PAYMENT";
    await db.enrollment.upsert({ where: { studentId_cohortId: { studentId, cohortId: co.id } }, update: {}, create: { studentId, cohortId: co.id, status: enrollStatus, accessStartsAt: paid ? created : null } });
    const o = await db.order.create({ data: { reference, parentId, status: orderStatus, subtotal: co.price, total: co.price, createdAt: created, paidAt: paid ? created : null, items: { create: { cohortId: co.id, studentId, unitPrice: co.price } } } });
    const utr = String(400000000000 + n * 7919).padStart(12, "0");
    const payStatus = paid ? "SUCCESS" : s === "UPI_REJECTED" ? "REJECTED" : s === "BANK_NO_PROOF" ? "INITIATED" : s === "UPI_WAITING" ? "AWAITING_CONFIRMATION" : "INITIATED";
    const hasProof = method !== "PAYU" && s !== "BANK_NO_PROOF";
    const pay = await db.payment.create({ data: {
      orderId: o.id, txnId: `DEMO-TXN-${n}`, method, amount: co.price, status: payStatus, createdAt: created,
      providerRef: method === "PAYU" ? `demo-mihpayid-${n}` : null, reference: hasProof ? utr : null, paidOn: hasProof ? created : null,
      payerNote: hasProof ? "Paid from sample bank app (demo)" : null,
      verifiedAt: paid ? created : null, reviewedBy: method !== "PAYU" && (paid || s === "UPI_REJECTED") ? admin.id : null, reviewedAt: method !== "PAYU" && (paid || s === "UPI_REJECTED") ? created : null,
      rejectReason: s === "UPI_REJECTED" ? "Amount did not reach our account (demo reason)" : null,
    } });
    if (paid) await invoiceFor(o.id, co.price, created);
    const parentUser = await db.parentProfile.findUniqueOrThrow({ where: { id: parentId }, select: { userId: true } });
    if (s === "PAYU_PARTIAL_REFUND") await db.refund.create({ data: { orderId: o.id, paymentId: pay.id, amount: "1000.00", reason: "Child could not attend the first two classes (demo)", status: "PROCESSED", requestedBy: parentUser.userId, processedBy: admin.id, processedAt: ago(daysAgo - 2), reference: `demo-refund-${n}` } });
    if (s === "UPI_FULL_REFUND_REQUESTED") await db.refund.create({ data: { orderId: o.id, paymentId: pay.id, amount: co.price, reason: "Schedule clash, requesting a full refund (demo)", status: "REQUESTED", requestedBy: parentUser.userId } });
  }
  await order("parent@example.test", "Sample Sibling", "scratch-game-makers", "PAYU_PAID", 26);
  await order("parent@example.test", "Sample Student", "web-builders-html-css", "UPI_WAITING", 1);
  await order("parent@example.test", "Sample Sibling", "public-speaking-for-juniors", "BANK_CONFIRMED", 9);
  await order("meera.iyer@example.test", "Aarav Iyer", "robotics-lab-sensors-motors", "PAYU_PARTIAL_REFUND", 20);
  await order("meera.iyer@example.test", "Diya Iyer", "olympiad-warm-up-logic-puzzles", "UPI_REJECTED", 12);
  await order("rahul.verma@example.test", "Kiaan Verma", "web-builders-html-css", "PAYU_PAID", 15);
  await order("sneha.kulkarni@example.test", "Anvi Kulkarni", "scratch-game-makers", "BANK_NO_PROOF", 2);
  await order("farhan.sheikh@example.test", "Zoya Sheikh", "public-speaking-for-juniors", "UPI_FULL_REFUND_REQUESTED", 6);
  await order("farhan.sheikh@example.test", "Ayaan Sheikh", "scratch-game-makers", "PAYU_PAID", 3);

  // ───────── Website content ─────────
  const page = (slug: string, title: string, blocks: Prisma.InputJsonValue, seoDescription: string) =>
    db.cmsPage.upsert({ where: { slug }, update: {}, create: { slug, title, status: "PUBLISHED", blocks, seoTitle: `${title} | CoalesceX Jr`, seoDescription } });
  await page("how-it-works", "How it works", [
    { type: "hero", heading: "Learning that fits your family", subheading: "Small live online batches, friendly instructors and simple progress updates.", primary: { label: "Book a free demo", href: "/book-demo" }, secondary: { label: "See courses", href: "/courses" } },
    { type: "stats", items: [{ label: "Students per batch (max)", value: "12" }, { label: "Live classes each week", value: "2" }, { label: "Subjects", value: "4" }] },
    { type: "richText", html: p("Pick a course, choose a batch, and pay online, by UPI or by bank transfer. After payment is confirmed your child can join classes from their own dashboard.") + p("This is demo copy. Replace it with your own text in the admin portal.") },
    { type: "faq", heading: "Common questions" }, { type: "cta", heading: "Not sure which course fits?", body: "Book a free demo and we will help you choose.", button: { label: "Book a demo", href: "/book-demo" } },
  ], "How CoalesceX Jr online classes work for children and parents.");
  await page("for-parents", "For parents", [
    { type: "richText", html: "<h2>What parents can do</h2>" + p("See each child's timetable, released grades and fees in one place.") + p("Download receipts and invoices for every payment you make.") },
    { type: "testimonials", heading: "What families say" }, { type: "courseGrid", heading: "Popular right now", limit: 3 },
  ], "A parent's guide to using the CoalesceX Jr portal.");
  await page("our-teachers", "Our teachers", [{ type: "instructorGrid", heading: "Meet the instructors", limit: 6 }, { type: "eventList", heading: "Upcoming free sessions" }], "Meet the instructors at CoalesceX Jr.");

  const blog = (slug: string, title: string, excerpt: string, category: string, d: number) =>
    db.blogPost.upsert({ where: { slug }, update: {}, create: { slug, title, excerpt, body: p(excerpt) + p("Demo article body. Replace with real content."), category, tags: [category.toLowerCase()], authorName: "CoalesceX Jr team", status: "PUBLISHED", publishedAt: ago(d) } });
  await blog("3-ways-to-make-maths-fun", "3 ways to make maths fun at home", "Everyday games that build number sense without worksheets.", "Maths", 20);
  await blog("first-coding-project-ideas", "First coding project ideas for 8 to 12 year olds", "Small projects a child can finish in a weekend.", "Coding", 11);
  await blog("helping-shy-children-speak-up", "Helping a shy child speak up", "Gentle practice routines that build confidence over time.", "English", 4);
  await db.event.upsert({ where: { slug: "free-robotics-demo" }, update: {}, create: { slug: "free-robotics-demo", title: "Free robotics demo class", summary: "Try a 45 minute hands-on session. Demo event.", startsAt: ahead(5, 12), status: "PUBLISHED" } });
  await db.event.upsert({ where: { slug: "parent-q-and-a" }, update: {}, create: { slug: "parent-q-and-a", title: "Parent question and answer evening", summary: "Ask us anything about courses and schedules. Demo event.", startsAt: ahead(12, 13), status: "PUBLISHED" } });

  // Leads for the admin pipeline (consent recorded, as the real form requires)
  const leads: [string, string, "NEW" | "CONTACTED" | "DEMO_SCHEDULED" | "CONVERTED" | "LOST", string][] = [
    ["Priya Nair", "priya.nair@example.test", "NEW", "Grade 5"], ["Vikram Shah", "vikram.shah@example.test", "CONTACTED", "Grade 7"],
    ["Tanvi Joshi", "tanvi.joshi@example.test", "DEMO_SCHEDULED", "Grade 3"], ["Omar Khan", "omar.khan@example.test", "CONVERTED", "Grade 6"], ["Neha Bhatt", "neha.bhatt@example.test", "LOST", "Grade 9"],
  ];
  for (const [i, [name, email, status, childGrade]] of leads.entries()) {
    if (await db.lead.findFirst({ where: { email } })) continue;
    await db.lead.create({ data: { name, email, status, childGrade, consent: true, consentAt: ago(10 - i), sourcePage: "/book-demo", message: "Demo enquiry (synthetic).", createdAt: ago(10 - i) } });
  }
  console.log("Demo data ready. See DEMO_DATA.md for logins and scenarios.");
}

main().finally(() => db.$disconnect());
