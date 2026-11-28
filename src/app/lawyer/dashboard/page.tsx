"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { LoreCase } from "@/lib/caseStore";
import { fetchSharedCases } from "@/lib/supabase/caseService";

export default function LawyerDashboardPage() {
  const [cases, setCases] = useState<LoreCase[]>([]);

  useEffect(() => {
    fetchSharedCases().then(setCases);
  }, []);

  const newArrivals = cases.filter((c) => c.status === "new" || c.isNewArrival);
  const existingCases = cases.filter((c) => c.status !== "new" && !c.isNewArrival);

  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <Navbar portal="Lawyer Portal" />

      <main className="flex-1 px-8 py-10">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Newly Arrived Cases Section */}
          <section>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h1 className="text-2xl font-semibold text-ink-black">
                  Newly Arrived Cases
                </h1>
                <p className="text-sm text-ink-muted mt-1">
                  Incoming client matters ready for initial review.
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-beige text-ink-brown border border-border-warm">
                {newArrivals.length} New
              </span>
            </div>

            {newArrivals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-8 text-center text-sm text-ink-muted">
                No newly submitted cases yet. Submit a case from the Client
                Portal to see it appear here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {newArrivals.map((c) => (
                  <Link
                    key={c.id}
                    href={`/lawyer/cases/${c.id}`}
                    className="group rounded-xl border border-ink-brown/30 bg-surface-white p-6 shadow-sm hover:border-ink-brown hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <StatusBadge status={c.status} />
                        <span className="text-xs text-ink-muted">
                          {c.createdAt}
                        </span>
                      </div>
                      <div className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-1">
                        {c.clientName} &bull; {c.category}
                      </div>
                      <h2 className="text-lg font-semibold text-ink-black group-hover:text-ink-brown transition-colors">
                        {c.title}
                      </h2>
                    </div>

                    <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between text-xs font-medium text-ink-brown">
                      <span>{c.documents.length} attached document(s)</span>
                      <span className="group-hover:translate-x-1 transition-transform">
                        Open Workspace &rarr;
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Existing Demo Cases Section */}
          <section>
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-ink-black">
                Active &amp; Recent Cases
              </h2>
              <p className="text-sm text-ink-muted mt-1">
                Select any case to open its three-column workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {existingCases.map((c) => (
                <Link
                  key={c.id}
                  href={`/lawyer/cases/${c.id}`}
                  className="group rounded-xl border border-border-warm bg-surface-white p-6 shadow-sm hover:border-ink-brown hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <StatusBadge status={c.status} />
                      <span className="text-xs text-ink-muted">
                        {c.createdAt}
                      </span>
                    </div>
                    <div className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-1">
                      {c.clientName}
                    </div>
                    <h3 className="text-base font-semibold text-ink-black group-hover:text-ink-brown transition-colors">
                      {c.title}
                    </h3>
                  </div>

                  <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between text-xs font-medium text-ink-brown">
                    <span>{c.category}</span>
                    <span className="group-hover:translate-x-1 transition-transform">
                      Open &rarr;
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
