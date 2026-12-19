import Link from "next/link";
import { CookieSettingsButton } from "@/components/consent/CookieBanner";

const COLS = [
  { title: "Learn", links: [["/courses", "Courses"], ["/programs/coding", "Programs"], ["/events", "Events"]] },
  { title: "Company", links: [["/about", "About"], ["/blogs", "Blog"], ["/contact", "Contact"], ["/faq", "FAQ"], ["/site-map", "Site map"]] },
  { title: "Legal", links: [["/privacy-policy", "Privacy policy"], ["/terms", "Terms"], ["/refund-policy", "Refund policy"], ["/cookie-policy", "Cookie policy"]] },
];

export function SiteFooter() {
  return (
    <footer className="bg-navy-900 text-[#D5DAF5]">
      <div className="container-x flex flex-col gap-8 pb-8 pt-14">
        <div className="flex flex-wrap justify-between gap-10">
          <div className="flex max-w-xs flex-col gap-2.5">
            <span className="text-2xl font-black text-white">CoalesceX <span className="rounded-full bg-sun-400 px-2.5 py-0.5 text-sm text-navy-800">Jr</span></span>
            <p>Live learning for curious kids, Grades 1 to 10.</p>
            <span>coalescexjr.com</span>
          </div>
          {COLS.map((c) => (
            <div key={c.title} className="flex flex-col gap-2">
              <strong className="text-white">{c.title}</strong>
              {c.links.map(([href, label]) => (
                <Link key={href} href={href} className="text-[#D5DAF5] hover:text-white">{label}</Link>
              ))}
              {c.title === "Legal" && <CookieSettingsButton />}
            </div>
          ))}
        </div>
        <div className="border-t border-[#3A4290] pt-5 text-sm">© {new Date().getFullYear()} CoalesceX Jr. All rights reserved.</div>
      </div>
    </footer>
  );
}
