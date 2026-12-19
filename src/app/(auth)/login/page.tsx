import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { AuthForm } from "@/components/forms/AuthForm";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-5 py-10">
      <Logo />
      <h1 className="text-3xl font-black text-navy-800">Welcome back</h1>
      <AuthForm mode="login" next={next} />
      <p>New here? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold underline">Create a parent account</Link></p>
    </main>
  );
}
