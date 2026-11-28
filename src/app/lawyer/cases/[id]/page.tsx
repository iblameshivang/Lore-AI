"use client";

import { Suspense, use, useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { LoreCase } from "@/lib/caseStore";
import {
  fetchSharedCases,
  getDocumentSignedUrl,
  saveCaseAppointment,
  sendCaseMessage,
} from "@/lib/supabase/caseService";

type ActionType = "query" | "talk" | "appointment" | "overview";

const ACTION_CARDS: { id: ActionType; title: string }[] = [
  { id: "query", title: "Query" },
  { id: "talk", title: "Talk Directly to User" },
  { id: "appointment", title: "Set an Appointment" },
  { id: "overview", title: "Case Overview" },
];

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export default function LawyerCaseWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-offwhite text-sm text-ink-muted">
          Loading case workspace...
        </div>
      }
    >
      <LawyerCaseWorkspaceContent params={params} />
    </Suspense>
  );
}

function LawyerCaseWorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [currentCase, setCurrentCase] = useState<LoreCase | null>(null);
  const [selectedAction, setSelectedAction] = useState<ActionType>("query");

  // Document intelligence state
  const [focusedDocName, setFocusedDocName] = useState<string | null>(null);
  const [extractingDocId, setExtractingDocId] = useState<string | null>(null);
  const [docStatusMsg, setDocStatusMsg] = useState<string | null>(null);

  // Middle Case Chat state (lawyer-client conversation)
  const [chatInput, setChatInput] = useState("");

  // AI Query state (private lawyer-only AI assistant)
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // AI Overview & Initial Analysis state
  const [overviewText, setOverviewText] = useState<string | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Direct message state
  const [dmInput, setDmInput] = useState("");

  // Appointment form state
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("");
  const [apptNotes, setApptNotes] = useState("");
  const [apptSaved, setApptSaved] = useState(false);

  useEffect(() => {
    fetchSharedCases().then((all) => {
      const found = all.find((c) => c.id === id) ?? all[0] ?? null;
      setCurrentCase(found);
      if (found?.appointment) {
        setApptDate(found.appointment.date);
        setApptTime(found.appointment.time);
        setApptNotes(found.appointment.notes);
      }
      if (found?.aiOverview) setOverviewText(found.aiOverview);
      if (found?.aiAnalysis) setAnalysisText(found.aiAnalysis);
    });

    // Load private AI Query history
    fetch(`/api/ai/query?caseId=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.messages) setAiMessages(data.messages);
      })
      .catch(() => {});
  }, [id]);

  if (!currentCase) {
    return (
      <div className="h-screen flex items-center justify-center bg-offwhite text-sm text-ink-muted">
        Case not found.
      </div>
    );
  }

  const handleExtractDocument = async (docId: string, fileName: string) => {
    setExtractingDocId(docId);
    setDocStatusMsg(null);
    try {
      const res = await fetch("/api/ai/extract-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed.");
      setFocusedDocName(fileName);
      setDocStatusMsg(`Extracted "${fileName}" for AI Query.`);
      setCurrentCase((prev) =>
        prev
          ? {
              ...prev,
              documents: prev.documents.map((d) =>
                d.id === docId ? { ...d, extractionStatus: "completed" } : d
              ),
            }
          : prev
      );
    } catch (err) {
      setDocStatusMsg(
        err instanceof Error ? err.message : "Failed to extract document."
      );
    } finally {
      setExtractingDocId(null);
    }
  };

  const handleAskGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiInput.trim();
    if (!q || aiLoading) return;

    setAiError(null);
    setAiLoading(true);
    setAiInput("");

    const tempUserMsg: AiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    setAiMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await fetch("/api/ai/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: currentCase.id,
          question: q,
          focusedDocumentName: focusedDocName ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI Query failed.");

      setAiMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: data.answer },
      ]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI Query failed.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateOverview = async (regenerate = false) => {
    setOverviewError(null);
    setOverviewLoading(true);
    try {
      const res = await fetch("/api/ai/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: currentCase.id, regenerate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate overview.");
      setOverviewText(data.overview);
    } catch (err) {
      setOverviewError(
        err instanceof Error ? err.message : "Failed to generate overview."
      );
    } finally {
      setOverviewLoading(false);
    }
  };

  const handleGenerateAnalysis = async (regenerate = false) => {
    setOverviewError(null);
    setAnalysisLoading(true);
    try {
      const res = await fetch("/api/ai/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: currentCase.id, regenerate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate analysis.");
      setAnalysisText(data.analysis);
    } catch (err) {
      setOverviewError(
        err instanceof Error ? err.message : "Failed to generate analysis."
      );
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleMiddleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    const msg = await sendCaseMessage(currentCase.id, "lawyer", trimmed);
    if (msg) {
      setCurrentCase((prev) =>
        prev ? { ...prev, directMessages: [...prev.directMessages, msg] } : prev
      );
    }
    setChatInput("");
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = dmInput.trim();
    if (!trimmed) return;

    const msg = await sendCaseMessage(currentCase.id, "lawyer", trimmed);
    if (msg) {
      setCurrentCase((prev) =>
        prev ? { ...prev, directMessages: [...prev.directMessages, msg] } : prev
      );
    }
    setDmInput("");
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptDate || !apptTime) return;

    const appointment = { date: apptDate, time: apptTime, notes: apptNotes };
    await saveCaseAppointment(currentCase.id, appointment);
    setCurrentCase((prev) => (prev ? { ...prev, appointment } : prev));
    setApptSaved(true);
    setTimeout(() => setApptSaved(false), 3000);
  };

  return (
    <div className="h-screen flex flex-col bg-offwhite overflow-hidden">
      <Navbar
        portal="Lawyer Portal"
        backHref="/lawyer/dashboard"
        backLabel="← Back to Cases"
      />

      {/* Case Context Strip */}
      <div className="border-b border-border-warm bg-surface-white px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            {currentCase.clientName}
          </span>
          <span className="text-border-warm">|</span>
          <h1 className="text-sm font-semibold text-ink-black">
            {currentCase.title}
          </h1>
        </div>
        <StatusBadge status={currentCase.status} />
      </div>

      {/* NotebookLM-inspired 3-Column Laptop-First Workspace */}
      <div className="flex-1 grid grid-cols-12 overflow-hidden">
        {/* Left Column: Resources and Documents */}
        <aside className="col-span-3 border-r border-border-warm bg-surface-white flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-border-warm flex items-center justify-between shrink-0">
            <h2 className="text-sm font-semibold text-ink-black">
              Resources &amp; Documents
            </h2>
            <span className="text-xs px-2 py-0.5 rounded bg-beige text-ink-brown font-medium">
              {currentCase.documents.length}
            </span>
          </div>

          {docStatusMsg && (
            <div className="mx-4 mt-3 rounded-lg bg-beige px-3 py-2 text-[11px] text-ink-brown">
              {docStatusMsg}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {currentCase.documents.length === 0 ? (
              <p className="text-xs text-ink-muted text-center py-8">
                No documents uploaded by the client.
              </p>
            ) : (
              currentCase.documents.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    focusedDocName === doc.title
                      ? "border-ink-brown bg-beige/60"
                      : "border-border-warm bg-offwhite"
                  }`}
                >
                  <div className="text-sm font-medium text-ink-black truncate">
                    {doc.title}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
                    <span>{doc.type} &bull; {doc.size}</span>
                    {doc.extractionStatus && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          doc.extractionStatus === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : doc.extractionStatus === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {doc.extractionStatus}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!doc.storagePath) return;
                        const url = await getDocumentSignedUrl(doc.storagePath);
                        if (url) window.open(url, "_blank", "noopener,noreferrer");
                      }}
                      className="text-[11px] font-medium px-2 py-1 rounded border border-border-warm bg-surface-white text-ink-brown hover:bg-beige"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      disabled={extractingDocId === doc.id}
                      onClick={() => handleExtractDocument(doc.id, doc.title)}
                      className="text-[11px] font-medium px-2 py-1 rounded bg-ink-brown text-offwhite hover:bg-accent-brown-hover disabled:opacity-60"
                    >
                      {extractingDocId === doc.id
                        ? "Extracting..."
                        : "Analyze with AI"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Middle Column: Case Chat (Lawyer-Client Conversation & Context) */}
        <main className="col-span-4 flex flex-col bg-offwhite overflow-hidden">
          <div className="px-6 py-4 border-b border-border-warm bg-surface-white/60 flex items-center justify-between shrink-0">
            <h2 className="text-sm font-semibold text-ink-black">Case Chat</h2>
            <span className="text-xs text-ink-muted">
              {currentCase.category}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-brown">
                Submitted Case Context
              </div>
              <p className="text-xs text-ink-black leading-relaxed">
                {currentCase.description}
              </p>

              {currentCase.answers.length > 0 && (
                <div className="pt-3 border-t border-border-warm space-y-2">
                  <div className="text-xs font-semibold text-ink-muted">
                    Client Intake Q&amp;A
                  </div>
                  {currentCase.answers.map((qa, i) => (
                    <div key={i} className="text-xs space-y-0.5">
                      <div className="font-medium text-ink-brown">
                        Q: {qa.question}
                      </div>
                      <div className="text-ink-black">A: {qa.answer}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {currentCase.directMessages.map((dm) => (
              <div
                key={dm.id}
                className={`rounded-xl p-3.5 text-xs ${
                  dm.sender === "lawyer"
                    ? "bg-ink-brown text-offwhite ml-8"
                    : "bg-surface-white border border-border-warm text-ink-black mr-8"
                }`}
              >
                <div className="opacity-75 text-[10px] mb-1">
                  {dm.sender === "lawyer" ? "You" : currentCase.clientName}{" "}
                  &bull; {dm.timestamp}
                </div>
                {dm.text}
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-border-warm bg-surface-white shrink-0">
            <form onSubmit={handleMiddleChatSend} className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Message client..."
                className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2 text-xs text-ink-black placeholder:text-ink-muted focus:outline-none focus:border-ink-brown"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </main>

        {/* Right Column: Four Action Cards + Active Panel */}
        <aside className="col-span-5 border-l border-border-warm bg-surface-white flex flex-col overflow-hidden">
          <div className="p-4 border-b border-border-warm grid grid-cols-2 gap-2 shrink-0">
            {ACTION_CARDS.map((card) => {
              const isSelected = selectedAction === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedAction(card.id)}
                  className={`text-left rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                    isSelected
                      ? "border-ink-brown bg-ink-brown text-offwhite"
                      : "border-border-warm bg-offwhite text-ink-black hover:border-ink-brown/60"
                  }`}
                >
                  {card.title}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-5 flex flex-col">
            {selectedAction === "query" && (
              <div className="flex-1 flex flex-col h-full">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-black">
                      AI Case Assistant (Private)
                    </h3>
                    <p className="text-[11px] text-ink-muted">
                      Powered by Gemini &bull; Not visible to the client
                    </p>
                  </div>
                  {focusedDocName && (
                    <button
                      type="button"
                      onClick={() => setFocusedDocName(null)}
                      className="text-[11px] px-2 py-0.5 rounded bg-beige text-ink-brown border border-border-warm"
                    >
                      Focus: {focusedDocName} &times;
                    </button>
                  )}
                </div>

                {aiError && (
                  <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    {aiError}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
                  {aiMessages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-warm bg-offwhite p-4 text-xs text-ink-muted space-y-2">
                      <p className="font-medium text-ink-black">
                        Ask Gemini about this case:
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>What is this case about?</li>
                        <li>What important information is missing?</li>
                        <li>Identify inconsistencies in the client&apos;s account.</li>
                        <li>Explain the uploaded documents.</li>
                      </ul>
                    </div>
                  ) : (
                    aiMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3.5 text-xs whitespace-pre-wrap leading-relaxed ${
                          m.role === "user"
                            ? "bg-ink-brown text-offwhite ml-8"
                            : "bg-offwhite border border-border-warm text-ink-black mr-4"
                        }`}
                      >
                        {m.content}
                      </div>
                    ))
                  )}
                  {aiLoading && (
                    <div className="rounded-xl bg-beige/60 border border-border-warm p-3 text-xs text-ink-brown">
                      Gemini is analyzing the case...
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleAskGemini}
                  className="flex gap-2 pt-2 border-t border-border-warm shrink-0"
                >
                  <input
                    type="text"
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder="Ask a question about this case..."
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60"
                  >
                    Ask AI
                  </button>
                </form>
              </div>
            )}

            {selectedAction === "overview" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-black">
                      AI Case Overview
                    </h3>
                    <p className="text-[11px] text-ink-muted">
                      AI-generated working summary for lawyer review
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={overviewLoading}
                      onClick={() => handleGenerateOverview(Boolean(overviewText))}
                      className="px-3 py-1.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60"
                    >
                      {overviewLoading
                        ? "Generating..."
                        : overviewText
                        ? "Regenerate"
                        : "Generate Overview"}
                    </button>
                    <button
                      type="button"
                      disabled={analysisLoading}
                      onClick={() => handleGenerateAnalysis(Boolean(analysisText))}
                      className="px-3 py-1.5 rounded-lg border border-border-warm bg-beige text-ink-brown text-xs font-medium hover:bg-beige-dark disabled:opacity-60"
                    >
                      {analysisLoading ? "Analyzing..." : "Initial Analysis"}
                    </button>
                  </div>
                </div>

                {overviewError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {overviewError}
                  </div>
                )}

                {overviewText && (
                  <div className="rounded-xl border border-border-warm bg-offwhite p-4 text-xs text-ink-black whitespace-pre-wrap leading-relaxed">
                    {overviewText}
                  </div>
                )}

                {analysisText && (
                  <div className="rounded-xl border border-ink-brown/30 bg-beige/40 p-4 text-xs text-ink-black whitespace-pre-wrap leading-relaxed">
                    <div className="font-semibold text-ink-brown mb-2">
                      Initial AI Case Analysis
                    </div>
                    {analysisText}
                  </div>
                )}

                {!overviewText && !analysisText && !overviewLoading && !analysisLoading && (
                  <p className="text-xs text-ink-muted py-6 text-center">
                    Click &ldquo;Generate Overview&rdquo; or &ldquo;Initial
                    Analysis&rdquo; to create a structured summary from the
                    case record.
                  </p>
                )}
              </div>
            )}

            {selectedAction === "talk" && (
              <div className="h-full flex flex-col">
                <h3 className="text-sm font-semibold text-ink-black mb-3">
                  Talk Directly to {currentCase.clientName}
                </h3>
                <div className="flex-1 space-y-2.5 overflow-y-auto mb-3">
                  {currentCase.directMessages.length === 0 ? (
                    <p className="text-xs text-ink-muted py-6 text-center">
                      No direct messages yet. Send a message to the client
                      below.
                    </p>
                  ) : (
                    currentCase.directMessages.map((dm) => (
                      <div
                        key={dm.id}
                        className={`rounded-lg p-3 text-xs ${
                          dm.sender === "lawyer"
                            ? "bg-ink-brown text-offwhite ml-6"
                            : "bg-offwhite border border-border-warm text-ink-black mr-6"
                        }`}
                      >
                        <div className="opacity-75 text-[10px] mb-1">
                          {dm.sender === "lawyer"
                            ? "You"
                            : currentCase.clientName}{" "}
                          &bull; {dm.timestamp}
                        </div>
                        {dm.text}
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={handleSendDirectMessage}
                  className="flex gap-2 pt-2 border-t border-border-warm"
                >
                  <input
                    type="text"
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    placeholder="Message client..."
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                  >
                    Send
                  </button>
                </form>
              </div>
            )}

            {selectedAction === "appointment" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-ink-black">
                  Set an Appointment
                </h3>
                <form onSubmit={handleSaveAppointment} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={apptDate}
                      onChange={(e) => setApptDate(e.target.value)}
                      required
                      className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Time
                    </label>
                    <input
                      type="time"
                      value={apptTime}
                      onChange={(e) => setApptTime(e.target.value)}
                      required
                      className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Notes
                    </label>
                    <textarea
                      rows={3}
                      value={apptNotes}
                      onChange={(e) => setApptNotes(e.target.value)}
                      placeholder="Consultation agenda or meeting link..."
                      className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
                  >
                    Save Appointment
                  </button>
                  {apptSaved && (
                    <p className="text-xs text-emerald-700 font-medium text-center">
                      Appointment saved to case record.
                    </p>
                  )}
                </form>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
