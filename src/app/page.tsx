import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-8 py-16">
        <div className="w-full max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-beige border border-border-warm text-xs font-medium uppercase tracking-widest text-ink-brown mb-8">
            Legal Intelligence Platform
          </div>

          <h1 className="text-5xl font-semibold tracking-tight text-ink-black mb-5">
            Lore AI
          </h1>

          <p className="text-lg text-ink-muted max-w-2xl mx-auto mb-14 leading-relaxed">
            A unified legal intelligence platform connecting clients and lawyers
            through structured case intake, document management and an
            intelligent legal workspace.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto text-left">
            {/* CLIENT PORTAL */}
            <div className="rounded-xl border border-border-warm bg-surface-white p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-lg bg-beige border border-border-warm flex items-center justify-center text-ink-brown font-semibold text-sm mb-6">
                  CL
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Client Portal
                </span>
                <h2 className="text-xl font-semibold text-ink-black mt-1 mb-2">
                  For Clients
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  Submit a legal case, answer guided questions and manage your
                  cases.
                </p>
              </div>
              <Link
                href="/login?portal=client"
                className="mt-8 w-full py-3 px-4 rounded-lg bg-beige border border-border-warm text-ink-brown text-sm font-medium hover:bg-beige-dark transition-colors text-center"
              >
                Client Login / Signup &rarr;
              </Link>
            </div>

            {/* LAWYER PORTAL */}
            <div className="rounded-xl border border-ink-brown bg-ink-brown p-8 shadow-sm flex flex-col justify-between text-offwhite">
              <div>
                <div className="w-11 h-11 rounded-lg bg-offwhite/10 border border-offwhite/20 flex items-center justify-center text-offwhite font-semibold text-sm mb-6">
                  LW
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-beige/80">
                  Lawyer Portal
                </span>
                <h2 className="text-xl font-semibold text-offwhite mt-1 mb-2">
                  For Lawyers
                </h2>
                <p className="text-sm text-beige/80 leading-relaxed">
                  Review assigned cases, access documents and manage client
                  matters.
                </p>
              </div>
              <Link
                href="/login?portal=lawyer"
                className="mt-8 w-full py-3 px-4 rounded-lg bg-offwhite text-ink-brown text-sm font-medium hover:bg-beige transition-colors text-center"
              >
                Lawyer Login / Signup &rarr;
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
