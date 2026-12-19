import Link from "next/link";
import { db } from "@/lib/db";
import { CourseCard } from "@/components/public/CourseCard";
import { NewsletterForm } from "@/components/forms/LeadForm";
import { featuredCourses } from "@/modules/courses/queries";

export const dynamic = "force-dynamic";

const HOW = [
  ["Discover", "Pick a course and try a free demo.", "bg-navy-800 text-white"],
  ["Enroll", "Parents set up a profile and pay securely.", "bg-teal-600 text-white"],
  ["Attend", "Join live classes with a small group.", "bg-sun-400 text-navy-800"],
  ["Practice", "Assignments and quizzes after each class.", "bg-coral-500 text-navy-800"],
  ["Improve", "Feedback, grades and badges you can track.", "bg-navy-800 text-white"],
];

const BENEFITS = [
  ["Live interactive classes", "Real conversations, not passive videos."],
  ["Recorded lessons", "Missed a class? Catch up on your own time."],
  ["Instructor support", "Doubts answered, feedback on every assignment."],
  ["Projects to be proud of", "Build a game, write a story, run an experiment."],
  ["Practice that sticks", "Short quizzes and assignments after each class."],
  ["Progress parents can see", "Attendance, grades and reports in one place."],
];

export default async function HomePage() {
  const [courses, subjects, grades, instructors, events, testimonials, faqs] = await Promise.all([
    featuredCourses(3),
    db.subject.findMany({ orderBy: { name: "asc" }, take: 4 }),
    db.gradeLevel.findMany({ orderBy: { sortOrder: "asc" } }),
    db.instructorProfile.findMany({ where: { featured: true, verified: true }, include: { user: { select: { name: true } } }, take: 4 }),
    db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 2 }),
    db.testimonial.findMany({ where: { published: true, consentGiven: true }, take: 3 }),
    db.faq.findMany({ where: { published: true }, orderBy: { position: "asc" }, take: 4 }),
  ]);

  return (
    <>
      <section className="bg-navy-50">
        <div className="container-x flex flex-wrap items-center gap-12 py-16 md:py-20">
          <div className="flex min-w-[min(100%,420px)] flex-1 flex-col gap-6">
            <span className="self-start rounded-full bg-sun-100 px-3.5 py-1.5 text-sm font-extrabold text-[#5B4300]">Live classes for ages 5 to 16</span>
            <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-navy-800 sm:text-5xl lg:text-[56px]">
              Curiosity grows best <span className="text-teal-600">together</span>
            </h1>
            <p className="max-w-xl text-xl leading-relaxed text-navy-600">
              Small live classes, friendly instructors and projects your child will want to show off. Maths, coding, English and science, with progress parents can see.
            </p>
            <div className="flex flex-wrap gap-3.5">
              <Link href="/book-demo" className="btn-primary min-h-[56px] text-lg">Book a free demo</Link>
              <Link href="/courses" className="btn-outline min-h-[56px] text-lg">Explore courses</Link>
            </div>
          </div>
          <div className="flex min-w-[min(100%,320px)] flex-1 justify-center">
            <HeroArt />
          </div>
        </div>
      </section>

      <section className="container-x flex flex-col gap-7 py-16">
        <div>
          <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">Find the right class</h2>
          <p className="mt-2 text-lg text-navy-600">Browse by grade, subject or skill.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {grades.map((g) => (
            <Link key={g.id} href={`/classes/${g.slug}`} className="chip no-underline">{g.name}</Link>
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {subjects.map((s, i) => (
            <Link key={s.id} href={`/subjects/${s.slug}`} className={`flex flex-col gap-2 rounded-3xl p-7 no-underline ${["bg-teal-50", "bg-sun-100", "bg-coral-100", "bg-[#EDEBFF]"][i % 4]}`}>
              <span className="text-2xl font-black text-navy-800">{s.name}</span>
              <span className="text-navy-600">{s.summary}</span>
            </Link>
          ))}
        </div>
      </section>

      {courses.length > 0 && (
        <section className="bg-navy-50">
          <div className="container-x flex flex-col gap-8 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">Featured courses</h2>
              <Link href="/courses" className="text-lg font-extrabold">See all courses</Link>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {courses.map((c, i) => <CourseCard key={c.slug} c={c} index={i} />)}
            </div>
          </div>
        </section>
      )}

      <section className="container-x flex flex-col gap-9 py-16">
        <h2 className="text-center text-3xl font-black text-navy-800 sm:text-4xl">How learning works</h2>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {HOW.map(([t, d, tone], i) => (
            <li key={t} className="flex flex-col items-center gap-2.5 text-center">
              <span className={`flex h-14 w-14 items-center justify-center rounded-full text-[22px] font-black ${tone}`}>{i + 1}</span>
              <strong className="text-xl text-navy-800">{t}</strong>
              <span className="text-navy-600">{d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-teal-50">
        <div className="container-x flex flex-col gap-8 py-16">
          <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">Why families choose CoalesceX Jr</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(([t, d]) => (
              <div key={t} className="flex flex-col gap-2 rounded-3xl bg-white p-7">
                <strong className="text-xl text-navy-800">{t}</strong>
                <span className="text-lg leading-relaxed text-navy-600">{d}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {instructors.length > 0 && (
        <section className="container-x flex flex-col gap-8 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">Meet your instructors</h2>
            <Link href="/instructors" className="text-lg font-extrabold">All instructors</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {instructors.map((i) => (
              <Link key={i.id} href={`/instructors/${i.slug}`} className="flex flex-col items-center gap-2.5 rounded-3xl bg-navy-50 p-7 text-center no-underline">
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-teal-500 text-3xl font-black text-navy-800" aria-hidden="true">
                  {i.user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </span>
                <strong className="text-xl text-navy-800">{i.user.name}</strong>
                <span className="text-navy-600">{i.headline}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section className="bg-sun-100">
          <div className="container-x flex flex-col gap-7 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">Upcoming workshops</h2>
              <Link href="/events" className="text-lg font-extrabold text-navy-800">All events</Link>
            </div>
            {events.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-5 rounded-2xl bg-white p-5">
                <div className="w-[72px] rounded-xl bg-navy-800 py-2 text-center text-white">
                  <div className="text-sm font-bold">{e.startsAt.toLocaleDateString("en-IN", { month: "short", timeZone: e.timezone })}</div>
                  <div className="text-2xl font-black">{e.startsAt.toLocaleDateString("en-IN", { day: "numeric", timeZone: e.timezone })}</div>
                </div>
                <div className="min-w-[240px] flex-1"><strong className="text-xl text-navy-800">{e.title}</strong><div className="text-navy-600">{e.summary}</div></div>
                <Link href={`/events/${e.slug}`} className="btn-sun min-h-[44px]">Reserve a seat</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="container-x flex flex-col gap-8 py-16">
          <h2 className="text-3xl font-black text-navy-800 sm:text-4xl">What parents say</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="flex flex-col gap-3.5 rounded-3xl bg-navy-50 p-7">
                <blockquote className="text-lg leading-relaxed">{t.quote}</blockquote>
                <figcaption className="font-extrabold text-navy-800">{t.parentName}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="bg-navy-50">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-16">
            <h2 className="text-center text-3xl font-black text-navy-800 sm:text-4xl">Questions parents ask</h2>
            {faqs.map((f) => (
              <details key={f.id} className="rounded-2xl bg-white px-6 py-5">
                <summary className="cursor-pointer text-lg font-extrabold text-navy-800">{f.question}</summary>
                <p className="mt-3 text-lg leading-relaxed text-navy-600">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="bg-navy-800">
        <div className="container-x flex flex-wrap items-center justify-between gap-8 py-14">
          <div className="max-w-md">
            <h2 className="text-3xl font-black text-white">Learning tips, once a month</h2>
            <p className="mt-2 text-lg text-[#D5DAF5]">Free activities and new batch announcements. Unsubscribe anytime.</p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

function HeroArt() {
  return (
    <svg viewBox="0 0 520 440" className="w-full max-w-[520px]" role="img" aria-label="Illustration of an open book with a rocket, stars and a pencil">
      <circle cx="260" cy="220" r="200" fill="#E6F7F5" />
      <circle cx="420" cy="80" r="46" fill="#FFC83D" />
      <path d="M90 300 L260 340 L430 300 L430 150 L260 190 L90 150 Z" fill="#fff" stroke="#1E2A78" strokeWidth="6" strokeLinejoin="round" />
      <path d="M260 190 L260 340" stroke="#1E2A78" strokeWidth="6" />
      <path d="M120 190 L235 216 M120 222 L235 248 M120 254 L235 280" stroke="#14B8A6" strokeWidth="7" strokeLinecap="round" />
      <path d="M285 216 L400 190 M285 248 L400 222" stroke="#FF7A6B" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(260 96) rotate(-12)">
        <path d="M0 -70 C26 -44 26 8 12 40 L-12 40 C-26 8 -26 -44 0 -70Z" fill="#1E2A78" />
        <circle cx="0" cy="-20" r="11" fill="#FFC83D" />
        <path d="M-12 28 L-34 54 L-12 46Z M12 28 L34 54 L12 46Z" fill="#FF7A6B" />
        <path d="M-8 44 Q0 78 8 44Z" fill="#FFC83D" />
      </g>
      <path d="M80 90 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6z" fill="#FF7A6B" />
      <path d="M440 250 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" fill="#14B8A6" />
    </svg>
  );
}
