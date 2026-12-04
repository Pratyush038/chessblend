import Link from "next/link";
import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center px-4">
      <Logo />
      <h1 className="display mt-8 text-[2.6rem] font-normal leading-none">This blend has expired or never existed</h1>
      <p className="mt-4 text-fg-muted">Results are kept for 90 days. Make a new one, it only takes a few seconds.</p>
      <Link href="/" className="mt-8 self-start rounded-[14px] bg-accent px-6 py-3.5 font-bold text-white shadow-[0_4px_0_#5d8a3a] hover:bg-accent-hover">New blend</Link>
    </main>
  );
}
