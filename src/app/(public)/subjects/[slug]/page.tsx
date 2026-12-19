import { LandingPage, landingMetadata } from "@/components/public/LandingPage";

export const dynamic = "force-dynamic";
export const generateMetadata = async ({ params }: { params: Promise<{ slug: string }> }) => landingMetadata("subjects", (await params).slug);
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <LandingPage kind="subjects" slug={(await params).slug} />;
}
