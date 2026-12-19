import { LandingPage, landingMetadata } from "@/components/public/LandingPage";

export const dynamic = "force-dynamic";
export const generateMetadata = async ({ params }: { params: Promise<{ grade: string }> }) => landingMetadata("classes", (await params).grade);
export default async function Page({ params }: { params: Promise<{ grade: string }> }) {
  return <LandingPage kind="classes" slug={(await params).grade} />;
}
