import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { AuthForm } from "@/components/forms/AuthForm";

export const metadata: Metadata = { title: "Create parent account", robots: { index: false } };

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-5 py-10">
      <Logo />
      <h1 className="text-3xl font-black text-navy-800">Create a parent account</h1>
      <p className="text-navy-600">Accounts for children are created by a parent or guardian after sign-up.</p>
      <AuthForm mode="register" next={next} />
      <p>Already registered? <Link href="/login" className="font-bold underline">Log in</Link></p>
    </main>
  );
}
