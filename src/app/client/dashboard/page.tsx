"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import {
  CaseDocument,
  CaseQA,
  LawyerProfile,
  LoreCase,
  detectCaseCategory,
  getFollowUpQuestions,
} from "@/lib/caseStore";
import {
  fetchRegisteredLawyers,
  fetchSharedCases,
  getDocumentSignedUrl,
  sendCaseMessage,
  submitCaseRecord,
} from "@/lib/supabase/caseService";

type ClientTab = "new" | "old";
type IntakeStage = "theory" | "lawyers" | "questions" | "review" | "submitted";

export default function ClientDashboardPage() {
  const [activeTab, setActiveTab] = useState<ClientTab>("old");
  const [cases, setCases] = useState<LoreCase[]>([]);

  // New Case Chatbot State
  const [stage, setStage] = useState<IntakeStage>("theory");
  const [theoryInput, setTheoryInput] = useState("");
  const [originalDescription, setOriginalDescription] = useState("");
  const [detectedCategory, setDetectedCategory] = useState("");
  const [suggestedLawyers, setSuggestedLawyers] = useState<LawyerProfile[]>([]);
  const [expandedLawyerId, setExpandedLawyerId] = useState<string | null>(null);
  const [selectedLawyer, setSelectedLawyer] = useState<LawyerProfile | null>(null);

  const [questions, setQuestions] = useState<string[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answerInput, setAnswerInput] = useState("");
  const [answers, setAnswers] = useState<CaseQA[]>([]);
  const [documents, setDocuments] = useState<CaseDocument[]>([]);
  const [rawFiles, setRawFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCaseId, setSubmittedCaseId] = useState<string | null>(null);
  const [selectedOldCaseId, setSelectedOldCaseId] = useState<string | null>(null);
  const [clientDmInput, setClientDmInput] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchSharedCases().then(setCases);
  }, []);

  const resetNewCase = () => {
    setStage("theory");
    setTheoryInput("");
    setOriginalDescription("");
    setDetectedCategory("");
    setSuggestedLawyers([]);
    setExpandedLawyerId(null);
    setSelectedLawyer(null);
    setQuestions([]);
    setCurrentQuestionIdx(0);
    setAnswerInput("");
    setAnswers([]);
    setDocuments([]);
    setRawFiles([]);
    setSubmitError(null);
    setSubmittedCaseId(null);
  };

  const handleTheorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = theoryInput.trim();
    if (!trimmed) return;

    const category = detectCaseCategory(trimmed);
    setOriginalDescription(trimmed);
    setDetectedCategory(category);
    try {
      const lawyers = await fetchRegisteredLawyers();
      setSuggestedLawyers(lawyers);
    } catch {
      setSuggestedLawyers([]);
    }
    setStage("lawyers");
  };

  const handleSelectLawyer = (lawyer: LawyerProfile) => {
    setSelectedLawyer(lawyer);
    const qs = getFollowUpQuestions(detectedCategory);
    setQuestions(qs);
    setCurrentQuestionIdx(0);
    setAnswers([]);
    setStage("questions");
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newDocs: CaseDocument[] = Array.from(files).map((file, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      title: file.name,
      type: file.name.split(".").pop()?.toUpperCase() || "FILE",
      size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
    }));

    setDocuments((prev) => [...prev, ...newDocs]);
    setRawFiles((prev) => [...prev, ...Array.from(files)]);
    e.target.value = "";
  };

  const handleAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = answerInput.trim();
    if (!trimmed || submitting) return;

    const currentQ = questions[currentQuestionIdx];
    const updatedAnswers = [...answers, { question: currentQ, answer: trimmed }];
    setAnswers(updatedAnswers);
    setAnswerInput("");

    if (currentQuestionIdx + 1 < questions.length) {
      setCurrentQuestionIdx((prev) => prev + 1);
    } else {
      setStage("review");
    }
  };

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const newId = `c-${Date.now().toString().slice(-4)}`;
      const shortTitle =
        originalDescription.length > 48
          ? `${originalDescription.slice(0, 48)}...`
          : originalDescription;

      const newCase: LoreCase = {
        id: newId,
        clientName: "Client",
        title: shortTitle,
        description: originalDescription,
        category: detectedCategory,
        status: "new",
        createdAt: "Just now",
        isNewArrival: true,
        selectedLawyer: selectedLawyer ?? undefined,
        answers,
        documents,
        directMessages: [],
      };

      const updatedList = await submitCaseRecord(newCase, rawFiles);
      setCases(updatedList);
      setSubmittedCaseId(updatedList[0]?.id ?? newId);
      setStage("submitted");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit case."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-offwhite overflow-hidden">
      <Navbar portal="Client Portal" />

      {/* Sub-header with the two main options: New Case and Old Cases */}
      <div className="border-b border-border-warm bg-surface-white px-8 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("new");
              if (stage === "submitted") resetNewCase();
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "new"
                ? "bg-ink-brown text-offwhite"
                : "bg-beige text-ink-brown hover:bg-beige-dark"
            }`}
          >
            + New Case
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("old")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "old"
                ? "bg-ink-brown text-offwhite"
                : "bg-beige text-ink-brown hover:bg-beige-dark"
            }`}
          >
            Old Cases
          </button>
          <Link
            href="/client/ask-ai"
            className="px-4 py-2 rounded-lg text-sm font-medium bg-beige text-ink-brown hover:bg-beige-dark transition-colors border border-border-warm"
          >
            Ask Lore AI
          </Link>
        </div>

        <span className="text-xs text-ink-muted">Demo Client Workspace</span>
      </div>

      {activeTab === "old" ? (
        <main className="flex-1 overflow-y-auto px-8 py-10">
          <div className="max-w-5xl mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl font-semibold text-ink-black">
                Your Cases
              </h1>
              <p className="text-sm text-ink-muted mt-1">
                Review your ongoing and completed legal matters.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {cases.map((item) => (
                <div
                  key={item.id}
                  onClick={() =>
                    setSelectedOldCaseId(
                      selectedOldCaseId === item.id ? null : item.id
                    )
                  }
                  className={`rounded-xl border bg-surface-white p-6 shadow-sm flex flex-col justify-between cursor-pointer transition-all ${
                    selectedOldCaseId === item.id
                      ? "border-ink-brown ring-1 ring-ink-brown"
                      : "border-border-warm hover:border-ink-brown/60"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <StatusBadge
                        status={item.status === "completed" ? "completed" : "ongoing"}
                        label={item.status === "completed" ? "Completed" : "Ongoing"}
                      />
                      <span className="text-xs text-ink-muted">
                        {item.createdAt}
                      </span>
                    </div>
                    <div className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-1">
                      {item.category}
                    </div>
                    <h2 className="text-base font-semibold text-ink-black mb-2">
                      {item.title}
                    </h2>
                    <p className="text-sm text-ink-muted leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between text-xs font-medium text-ink-brown">
                    <span>Case ID: {item.id.toUpperCase()}</span>
                    <span>{item.documents.length} docs</span>
                  </div>
                </div>
              ))}
            </div>

            {selectedOldCaseId &&
              (() => {
                const activeCase = cases.find((c) => c.id === selectedOldCaseId);
                if (!activeCase) return null;
                return (
                  <div className="mt-8 rounded-xl border border-border-warm bg-surface-white p-6 space-y-6">
                    <div className="flex items-center justify-between border-b border-border-warm pb-4">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          {activeCase.category}
                        </span>
                        <h3 className="text-lg font-semibold text-ink-black">
                          {activeCase.title}
                        </h3>
                      </div>
                      <StatusBadge
                        status={
                          activeCase.status === "completed"
                            ? "completed"
                            : "ongoing"
                        }
                        label={
                          activeCase.status === "completed"
                            ? "Completed"
                            : "Ongoing"
                        }
                      />
                    </div>

                    {activeCase.answers.length > 0 && (
                      <div className="rounded-lg border border-border-warm bg-offwhite p-4 space-y-2">
                        <div className="text-xs font-semibold text-ink-brown">
                          Submitted Intake Answers
                        </div>
                        {activeCase.answers.map((qa, i) => (
                          <div key={i} className="text-xs space-y-0.5">
                            <div className="font-medium text-ink-black">
                              Q: {qa.question}
                            </div>
                            <div className="text-ink-muted">A: {qa.answer}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeCase.documents.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-ink-black mb-2">
                          Uploaded Documents
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {activeCase.documents.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={async () => {
                                if (!doc.storagePath) return;
                                const url = await getDocumentSignedUrl(
                                  doc.storagePath
                                );
                                if (url) {
                                  window.open(url, "_blank", "noopener,noreferrer");
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg border border-border-warm bg-offwhite text-xs font-medium text-ink-brown hover:bg-beige"
                            >
                              {doc.title} ({doc.type})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeCase.appointment && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                        <div className="font-semibold mb-1">
                          Scheduled Appointment
                        </div>
                        <div>
                          {activeCase.appointment.date} at{" "}
                          {activeCase.appointment.time}
                        </div>
                        {activeCase.appointment.notes && (
                          <div className="mt-1 opacity-80">
                            {activeCase.appointment.notes}
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <h4 className="text-sm font-semibold text-ink-black mb-3">
                        Messages with Lawyer
                      </h4>
                      <div className="space-y-2 max-h-60 overflow-y-auto mb-3">
                        {activeCase.directMessages.length === 0 ? (
                          <p className="text-xs text-ink-muted">
                            No messages yet.
                          </p>
                        ) : (
                          activeCase.directMessages.map((dm) => (
                            <div
                              key={dm.id}
                              className={`rounded-lg p-3 text-xs ${
                                dm.sender === "client"
                                  ? "bg-ink-brown text-offwhite ml-8"
                                  : "bg-offwhite border border-border-warm text-ink-black mr-8"
                              }`}
                            >
                              <div className="opacity-75 text-[10px] mb-1">
                                {dm.sender === "client" ? "You" : "Lawyer"} &bull;{" "}
                                {dm.timestamp}
                              </div>
                              {dm.text}
                            </div>
                          ))
                        )}
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const trimmed = clientDmInput.trim();
                          if (!trimmed) return;
                          const msg = await sendCaseMessage(
                            activeCase.id,
                            "client",
                            trimmed
                          );
                          if (msg) {
                            setCases((prev) =>
                              prev.map((c) =>
                                c.id === activeCase.id
                                  ? {
                                      ...c,
                                      directMessages: [
                                        ...c.directMessages,
                                        msg,
                                      ],
                                    }
                                  : c
                              )
                            );
                          }
                          setClientDmInput("");
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={clientDmInput}
                          onChange={(e) => setClientDmInput(e.target.value)}
                          placeholder="Send a message to your lawyer..."
                          className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black focus:outline-none focus:border-ink-brown"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                        >
                          Send
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })()}
          </div>
        </main>
      ) : (
        /* New Case: Chatbot Workspace + Right-side Resources Panel */
        <div className="flex-1 flex overflow-hidden">
          <section className="flex-1 flex flex-col bg-offwhite overflow-hidden">
            <div className="flex-1 overflow-y-auto p-8">
              <div className="max-w-3xl mx-auto space-y-6">
                {/* Stage 1: Enter basic theory */}
                {stage === "theory" && (
                  <div className="py-12 text-center">
                    <div className="w-12 h-12 rounded-xl bg-beige border border-border-warm text-ink-brown flex items-center justify-center mx-auto mb-4 font-serif font-bold text-xl">
                      L
                    </div>
                    <h2 className="text-2xl font-semibold text-ink-black mb-2">
                      Enter the basic theory of your case.
                    </h2>
                    <p className="text-sm text-ink-muted max-w-lg mx-auto">
                      Describe what happened in plain language. Lore AI will
                      categorize your matter and suggest three relevant
                      attorneys.
                    </p>
                  </div>
                )}

                {/* Preserved Original Case Description (shown in stages after theory) */}
                {stage !== "theory" && (
                  <div className="rounded-xl border border-border-warm bg-surface-white p-5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Your Case Theory
                      </span>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-beige text-ink-brown border border-border-warm">
                        {detectedCategory}
                      </span>
                    </div>
                    <p className="text-sm text-ink-black leading-relaxed">
                      {originalDescription}
                    </p>
                  </div>
                )}

                {/* Stage 2: Three Fictional Lawyer Suggestions */}
                {stage === "lawyers" && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-semibold text-ink-black">
                        Recommended Attorneys for {detectedCategory}
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Select an attorney to continue with follow-up intake
                        questions.
                      </p>
                    </div>

                    {suggestedLawyers.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-6 text-center text-sm text-ink-muted">
                        No registered lawyers are currently available. Please
                        register a Lawyer account via the Lawyer Portal first.
                      </div>
                    ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {suggestedLawyers.map((lawyer) => {
                        const isExpanded = expandedLawyerId === lawyer.id;
                        return (
                          <div
                            key={lawyer.id}
                            className="rounded-xl border border-border-warm bg-surface-white p-5 flex flex-col justify-between shadow-sm"
                          >
                            <div>
                              <h4 className="text-sm font-semibold text-ink-black">
                                {lawyer.name}
                              </h4>
                              <p className="text-xs text-ink-muted mt-0.5 mb-3">
                                {lawyer.specialty}
                              </p>

                              <div className="space-y-1.5 text-xs border-t border-border-warm pt-3">
                                <div className="flex justify-between">
                                  <span className="text-ink-muted">Fee:</span>
                                  <span className="font-medium text-ink-black">
                                    {lawyer.fee}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-ink-muted">
                                    Experience:
                                  </span>
                                  <span className="font-medium text-ink-black">
                                    {lawyer.experience}
                                  </span>
                                </div>
                              </div>

                              {isExpanded && (
                                <p className="mt-3 text-xs text-ink-muted leading-relaxed bg-offwhite p-2.5 rounded-lg border border-border-warm">
                                  {lawyer.bio}
                                </p>
                              )}
                            </div>

                            <div className="mt-4 pt-3 border-t border-border-warm flex flex-col gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLawyerId(
                                    isExpanded ? null : lawyer.id
                                  )
                                }
                                className="w-full py-1.5 px-3 rounded-lg border border-border-warm text-xs font-medium text-ink-brown hover:bg-beige transition-colors"
                              >
                                {isExpanded ? "Hide Info" : "View More Info"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectLawyer(lawyer)}
                                className="w-full py-2 px-3 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
                              >
                                Select Lawyer
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    )}
                  </div>
                )}

                {/* Stage 3: Follow-up Questions */}
                {stage === "questions" && selectedLawyer && (
                  <div className="space-y-4">
                    <div className="rounded-lg bg-beige/70 border border-border-warm px-4 py-3 text-xs text-ink-brown flex items-center justify-between">
                      <span>
                        Selected Attorney:{" "}
                        <strong>{selectedLawyer.name}</strong>
                      </span>
                      <span>
                        Question {currentQuestionIdx + 1} of {questions.length}
                      </span>
                    </div>

                    {/* Previous Q&A */}
                    {answers.map((qa, idx) => (
                      <div key={idx} className="space-y-2">
                        <div className="rounded-xl bg-surface-white border border-border-warm p-4 text-sm text-ink-black">
                          <span className="text-xs font-semibold text-ink-muted block mb-1">
                            Lore AI
                          </span>
                          {qa.question}
                        </div>
                        <div className="rounded-xl bg-ink-brown text-offwhite p-4 text-sm ml-10">
                          {qa.answer}
                        </div>
                      </div>
                    ))}

                    {/* Current Question */}
                    <div className="rounded-xl bg-surface-white border border-ink-brown/40 p-5 shadow-sm">
                      <span className="text-xs font-semibold text-ink-brown block mb-1">
                        Lore AI &bull; Follow-up Question{" "}
                        {currentQuestionIdx + 1}
                      </span>
                      <p className="text-sm font-medium text-ink-black">
                        {questions[currentQuestionIdx]}
                      </p>
                    </div>
                  </div>
                )}

                {/* Stage 4: Review Before Submission */}
                {stage === "review" && (
                  <div className="rounded-xl border border-border-warm bg-surface-white p-6 space-y-4">
                    <h3 className="text-base font-semibold text-ink-black">
                      Review Your Case Before Submission
                    </h3>
                    <div className="text-xs space-y-2 text-ink-black">
                      <div>
                        <span className="text-ink-muted">Category:</span>{" "}
                        <strong>{detectedCategory}</strong>
                      </div>
                      <div>
                        <span className="text-ink-muted">Selected Lawyer:</span>{" "}
                        <strong>{selectedLawyer?.name}</strong>
                      </div>
                      <div>
                        <span className="text-ink-muted">Answers:</span>{" "}
                        {answers.length} question(s) answered
                      </div>
                      <div>
                        <span className="text-ink-muted">Documents:</span>{" "}
                        {documents.length} file(s) attached
                      </div>
                    </div>
                    {submitError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {submitError}
                      </div>
                    )}
                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleConfirmSubmit}
                        className="px-5 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-60"
                      >
                        {submitting ? "Submitting..." : "Submit Case"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStage("questions")}
                        className="px-4 py-2.5 rounded-lg border border-border-warm text-xs font-medium text-ink-brown hover:bg-beige"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 5: Submission Confirmation */}
                {stage === "submitted" && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
                    <div className="flex items-center gap-2 text-emerald-800 font-semibold text-base">
                      <span>&#10003;</span>
                      <span>Case Submitted Successfully</span>
                    </div>
                    <p className="text-sm text-emerald-900 leading-relaxed">
                      Your case (ID:{" "}
                      <strong>{submittedCaseId?.toUpperCase()}</strong>) has been
                      routed to <strong>{selectedLawyer?.name}</strong>. They
                      can now review your theory, follow-up answers, and{" "}
                      {documents.length} attached document(s) in the Lawyer
                      Portal.
                    </p>
                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("old")}
                        className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
                      >
                        View in Old Cases
                      </button>
                      <button
                        type="button"
                        onClick={resetNewCase}
                        className="px-4 py-2 rounded-lg border border-border-warm bg-surface-white text-ink-brown text-xs font-medium hover:bg-beige transition-colors"
                      >
                        Start Another Case
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Input Bar */}
            {(stage === "theory" || stage === "questions") && (
              <div className="p-5 border-t border-border-warm bg-surface-white shrink-0">
                {submitError && (
                  <div className="max-w-3xl mx-auto mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {submitError}
                  </div>
                )}
                <form
                  onSubmit={
                    stage === "theory" ? handleTheorySubmit : handleAnswerSubmit
                  }
                  className="max-w-3xl mx-auto flex items-center gap-3"
                >
                  <input
                    type="text"
                    value={stage === "theory" ? theoryInput : answerInput}
                    onChange={(e) =>
                      stage === "theory"
                        ? setTheoryInput(e.target.value)
                        : setAnswerInput(e.target.value)
                    }
                    placeholder={
                      stage === "theory"
                        ? "Enter the basic theory of your case..."
                        : "Type your answer..."
                    }
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-4 py-3 text-sm text-ink-black placeholder:text-ink-muted focus:outline-none focus:border-ink-brown"
                  />
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-lg bg-ink-brown text-offwhite text-sm font-medium hover:bg-accent-brown-hover transition-colors shrink-0"
                  >
                    {stage === "theory"
                      ? "Analyze Case"
                      : currentQuestionIdx + 1 === questions.length
                      ? "Submit Case"
                      : "Next"}
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Right-side Resources Panel */}
          <aside className="w-80 border-l border-border-warm bg-surface-white flex flex-col shrink-0">
            <div className="px-5 py-4 border-b border-border-warm flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-black">
                Resources
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-beige text-ink-brown font-medium">
                {documents.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {documents.length === 0 ? (
                <p className="text-xs text-ink-muted text-center py-8">
                  No documents attached yet. Upload contracts, notices, or
                  evidence below.
                </p>
              ) : (
                documents.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-lg border border-border-warm bg-offwhite p-3.5"
                  >
                    <div className="text-sm font-medium text-ink-black truncate">
                      {res.title}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
                      <span>{res.type}</span>
                      <span>{res.size}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-border-warm">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileAttach}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 px-4 rounded-lg border border-border-warm bg-beige text-ink-brown text-xs font-medium hover:bg-beige-dark transition-colors"
              >
                + Attach Documents
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
