"use client";

import Link from "next/link";
import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleAlert, GraduationCap, LockKeyhole, ShieldCheck, UsersRound } from "lucide-react";
import { getApiUrl, readApiError } from "../../lib/api-config";
import "./onboarding.css";

interface University { id: string; name: string; shortName?: string | null }
interface Program { id: string; name: string; code?: string | null }
interface Level { id: string; name: string }
type CatalogStatus = "idle" | "loading" | "ready" | "error";

async function loadCatalog<T>(url: string, fallback: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(await readApiError(response, fallback));
  const items = await response.json() as unknown;
  if (!Array.isArray(items)) throw new Error(fallback);
  return items as T[];
}

export default function OnboardingPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [accountStatus, setAccountStatus] = useState<"checking" | "ready" | "error">("checking");
  const [accountRetry, setAccountRetry] = useState(0);
  const [universities, setUniversities] = useState<University[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [universityStatus, setUniversityStatus] = useState<CatalogStatus>("loading");
  const [programStatus, setProgramStatus] = useState<CatalogStatus>("idle");
  const [levelStatus, setLevelStatus] = useState<CatalogStatus>("idle");
  const [universityError, setUniversityError] = useState("");
  const [programError, setProgramError] = useState("");
  const [levelError, setLevelError] = useState("");
  const [universityRetry, setUniversityRetry] = useState(0);
  const [programRetry, setProgramRetry] = useState(0);
  const [levelRetry, setLevelRetry] = useState(0);
  const [universityId, setUniversityId] = useState("");
  const [programId, setProgramId] = useState("");
  const [academicLevelId, setAcademicLevelId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [matricNumber, setMatricNumber] = useState("");
  const [error, setError] = useState("");
  const [accountError, setAccountError] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (user?.fullName) setDisplayName((value) => value || user.fullName || "");
  }, [user?.fullName]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      window.location.replace("/login");
      return;
    }
    let cancelled = false;

    async function checkExistingEnrollment() {
      setAccountStatus("checking");
      setAccountError("");
      try {
        const apiUrl = getApiUrl();
        const token = await getToken();
        if (!token) throw new Error("Your sign-in session could not be verified.");
        const response = await fetch(`${apiUrl}/users/provision`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error(await readApiError(response, "We couldn't verify your student account."));
        const account = (await response.json()) as { enrollment?: { status?: string } | null };
        if (!cancelled && account.enrollment?.status === "ACTIVE") window.location.replace("/home");
        else if (!cancelled) setAccountStatus("ready");
      } catch (caught) {
        if (!cancelled) {
          setAccountError(caught instanceof TypeError
            ? "We couldn't reach Visóra right now. Check your connection and try again."
            : caught instanceof Error ? caught.message : "We couldn't verify your account. Try again.");
          setAccountStatus("error");
        }
      }
    }

    void checkExistingEnrollment();
    return () => {
      cancelled = true;
    };
  }, [accountRetry, getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    const controller = new AbortController();
    setUniversityStatus("loading");
    setUniversityError("");
    loadCatalog<University>(`${getApiUrl()}/academic/universities`, "We couldn't load universities.", controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setUniversities(items);
        setUniversityStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setUniversityError(caught instanceof Error ? caught.message : "We couldn't load universities.");
        setUniversityStatus("error");
      });
    return () => controller.abort();
  }, [universityRetry]);

  useEffect(() => {
    setProgramId("");
    setAcademicLevelId("");
    setPrograms([]);
    setLevels([]);
    setProgramError("");
    setLevelError("");
    if (!universityId) {
      setProgramStatus("idle");
      setLevelStatus("idle");
      return;
    }
    const controller = new AbortController();
    setProgramStatus("loading");
    setLevelStatus("idle");
    loadCatalog<Program>(`${getApiUrl()}/academic/universities/${universityId}/programs`, "We couldn't load programmes.", controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setPrograms(items);
        setProgramStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setProgramError(caught instanceof Error ? caught.message : "We couldn't load programmes.");
        setProgramStatus("error");
      });
    return () => controller.abort();
  }, [programRetry, universityId]);

  useEffect(() => {
    setAcademicLevelId("");
    setLevels([]);
    setLevelError("");
    if (!programId) {
      setLevelStatus("idle");
      return;
    }
    const controller = new AbortController();
    setLevelStatus("loading");
    loadCatalog<Level>(`${getApiUrl()}/academic/programs/${programId}/levels`, "We couldn't load academic levels.", controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setLevels(items);
        setLevelStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setLevelError(caught instanceof Error ? caught.message : "We couldn't load academic levels.");
        setLevelStatus("error");
      });
    return () => controller.abort();
  }, [levelRetry, programId]);

  async function completeSetup() {
    setError("");
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Your sign-in session expired. Sign in again to finish setting up.");
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/users/onboarding`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ universityId, programId, academicLevelId, displayName: displayName || user?.fullName || undefined, phoneNumber, matricNumber }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "We couldn't save your profile. Please try again."));
      window.location.assign("/home");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn't finish setting up your account.");
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (step === 1) {
      setStep(2);
      return;
    }
    void completeSetup();
  }

  const programHint = !universityId
    ? "Choose your university first."
    : programStatus === "loading" ? "Loading programmes…"
      : programStatus === "error" ? programError
        : programs.length === 0 && programStatus === "ready" ? "No programmes are available for this university yet."
          : "Choose the programme you are currently studying.";
  const levelHint = !programId
    ? "Choose your programme first."
    : levelStatus === "loading" ? "Loading academic levels…"
      : levelStatus === "error" ? levelError
        : levels.length === 0 && levelStatus === "ready" ? "No levels are available for this programme yet."
          : "Choose your current year or level.";

  return (
    <div className="onboarding-page">
      <header className="onboarding-topbar">
        <Link href="/" className="onboarding-brand" aria-label="Visóra home">
          <img src="/assets/images/visora.png" alt="" />
          <span>Visóra</span>
        </Link>
        <span className="onboarding-secure-note"><ShieldCheck size={16} aria-hidden="true" /> Your details stay private</span>
      </header>

      <main className="onboarding-main">
        {accountStatus === "checking" ? (
          <section className="onboarding-status-panel" aria-live="polite" aria-busy="true">
            <span className="onboarding-status-mark"><span className="onboarding-spinner" aria-hidden="true" /></span>
            <h1>Getting your space ready</h1>
            <p>We’re securely checking your student account. This should only take a moment.</p>
          </section>
        ) : null}

        {accountStatus === "error" ? (
          <section className="onboarding-status-panel" aria-labelledby="account-check-title">
            <span className="onboarding-status-mark"><CircleAlert size={22} aria-hidden="true" /></span>
            <h1 id="account-check-title">We couldn’t verify your account</h1>
            <p role="alert">{accountError}</p>
            <button className="button button-primary" type="button" onClick={() => setAccountRetry((value) => value + 1)}>Try again <ArrowRight size={15} /></button>
          </section>
        ) : null}

        {accountStatus === "ready" ? (
          <div className="onboarding-layout">
            <aside className="onboarding-aside">
              <div className="onboarding-aside-content">
                <span className="onboarding-eyebrow">YOUR VISÓRA SPACE</span>
                <h1>A better study space starts with you.</h1>
                <p className="onboarding-aside-copy">A few details help us bring the right courses, practice, and student community together for you.</p>
              </div>
              <ul className="onboarding-benefits">
                <li><span className="onboarding-benefit-icon"><BookOpen size={16} aria-hidden="true" /></span>Course resources that fit your programme</li>
                <li><span className="onboarding-benefit-icon"><GraduationCap size={16} aria-hidden="true" /></span>Practice for your level of study</li>
                <li><span className="onboarding-benefit-icon"><UsersRound size={16} aria-hidden="true" /></span>A community in your academic space</li>
              </ul>
              <div className="onboarding-aside-note"><LockKeyhole size={15} aria-hidden="true" /><span>Your academic details are used to personalise Visóra, never to clutter your experience.</span></div>
            </aside>

            <section key={step} className="onboarding-panel" aria-labelledby="onboarding-title">
              <div className="onboarding-progress-row">
                <span className="onboarding-progress-label">Student setup</span>
                <span className="onboarding-progress-count">STEP {step} OF 2</span>
              </div>
              <ol className="onboarding-stepper" aria-label={`Step ${step} of 2: ${step === 1 ? "Academic profile" : "Your details"}`}>
                <li className={`onboarding-step${step === 1 ? " is-current" : " is-complete"}`} aria-label="Academic profile" aria-current={step === 1 ? "step" : undefined} />
                <li className={`onboarding-step${step === 2 ? " is-current" : ""}`} aria-label="Your details" aria-current={step === 2 ? "step" : undefined} />
              </ol>

              <span className="onboarding-step-kicker">{step === 1 ? "ACADEMIC PROFILE" : "MAKE IT YOURS"}</span>
              <h2 id="onboarding-title">{step === 1 ? "Where do you study?" : "How should we set up your profile?"}</h2>
              <p className="onboarding-panel-intro">
                {step === 1
                  ? "Choose your school, programme, and current level so we can tailor your study space."
                  : "Add a name and any optional details. You can update these later in your profile."}
              </p>

              <form onSubmit={handleSubmit} noValidate={false}>
                {step === 1 ? (
                  <div className="onboarding-form-grid">
                    <div className="field onboarding-field onboarding-field-wide">
                      <label className="field-label" htmlFor="onboarding-university">University</label>
                      <select id="onboarding-university" className="field-select" value={universityId} onChange={(event) => { setUniversityId(event.target.value); setProgramId(""); setAcademicLevelId(""); }} required disabled={universityStatus !== "ready"} aria-describedby="university-hint">
                        <option value="">{universityStatus === "loading" ? "Loading universities…" : "Choose your university"}</option>
                        {universities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <span id="university-hint" className={`onboarding-field-hint${universityStatus === "error" ? " is-error" : universityStatus === "loading" ? " is-loading" : ""}`}>
                        {universityStatus === "loading" ? "Loading available universities…" : null}
                        {universityStatus === "error" ? <>{universityError} <button type="button" className="onboarding-inline-retry" onClick={() => setUniversityRetry((value) => value + 1)}>Try again</button></> : null}
                        {universityStatus === "ready" && universities.length === 0 ? "No universities are available right now. Please try again later." : null}
                      </span>
                    </div>

                    <div className="field onboarding-field">
                      <label className="field-label" htmlFor="onboarding-program">Programme</label>
                      <select id="onboarding-program" className="field-select" value={programId} onChange={(event) => { setProgramId(event.target.value); setAcademicLevelId(""); }} required disabled={!universityId || programStatus !== "ready"} aria-describedby="program-hint">
                        <option value="">{programStatus === "loading" ? "Loading programmes…" : "Choose your programme"}</option>
                        {programs.map((item) => <option key={item.id} value={item.id}>{item.name}{item.code ? ` (${item.code})` : ""}</option>)}
                      </select>
                      <span id="program-hint" className={`onboarding-field-hint${programStatus === "error" ? " is-error" : programStatus === "loading" ? " is-loading" : ""}`}>
                        {programHint}{programStatus === "error" ? <> <button type="button" className="onboarding-inline-retry" onClick={() => setProgramRetry((value) => value + 1)}>Retry</button></> : null}
                      </span>
                    </div>

                    <div className="field onboarding-field">
                      <label className="field-label" htmlFor="onboarding-level">Current level</label>
                      <select id="onboarding-level" className="field-select" value={academicLevelId} onChange={(event) => setAcademicLevelId(event.target.value)} required disabled={!programId || levelStatus !== "ready"} aria-describedby="level-hint">
                        <option value="">{levelStatus === "loading" ? "Loading levels…" : "Choose your level"}</option>
                        {levels.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <span id="level-hint" className={`onboarding-field-hint${levelStatus === "error" ? " is-error" : levelStatus === "loading" ? " is-loading" : ""}`}>
                        {levelHint}{levelStatus === "error" ? <> <button type="button" className="onboarding-inline-retry" onClick={() => setLevelRetry((value) => value + 1)}>Retry</button></> : null}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="onboarding-form-grid">
                    <div className="field onboarding-field onboarding-field-wide">
                      <label className="field-label" htmlFor="onboarding-display-name">Display name <em>(optional)</em></label>
                      <input id="onboarding-display-name" className="field-input" autoComplete="name" maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" />
                      <span className="onboarding-field-hint">This is how your name will appear around Visóra.</span>
                    </div>
                    <div className="field onboarding-field">
                      <label className="field-label" htmlFor="onboarding-phone">Phone number <em>(optional)</em></label>
                      <input id="onboarding-phone" className="field-input" type="tel" autoComplete="tel" maxLength={30} value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="e.g. +234 800 000 0000" />
                      <span className="onboarding-field-hint">Only used for important account updates.</span>
                    </div>
                    <div className="field onboarding-field">
                      <label className="field-label" htmlFor="onboarding-matric">Matriculation number <em>(optional)</em></label>
                      <input id="onboarding-matric" className="field-input" autoComplete="off" maxLength={50} value={matricNumber} onChange={(event) => setMatricNumber(event.target.value)} placeholder="Your school ID" />
                      <span className="onboarding-field-hint">You can leave this blank and add it later.</span>
                    </div>
                  </div>
                )}

                {error ? <div className="alert alert-danger onboarding-error" role="alert"><CircleAlert size={17} aria-hidden="true" /><span>{error}</span></div> : null}

                <div className="onboarding-form-actions">
                  {step === 2
                    ? <button className="button button-secondary onboarding-back-button" type="button" disabled={loading} onClick={() => { setError(""); setStep(1); }}><ArrowLeft size={16} /> Back</button>
                    : <span />}
                  <button className="button button-primary onboarding-next-button" type="submit" disabled={loading || (step === 1 && (!universityId || !programId || !academicLevelId || universityStatus !== "ready" || programStatus !== "ready" || levelStatus !== "ready"))}>
                    {loading ? <><span className="onboarding-spinner" aria-hidden="true" /> Saving…</> : step === 1 ? <>Continue <ArrowRight size={16} /></> : <>Finish setup <Check size={16} /></>}
                  </button>
                </div>
                <p className="onboarding-privacy-note"><ShieldCheck size={14} aria-hidden="true" /><span>Your information stays private. You can edit your profile details any time.</span></p>
              </form>
            </section>
          </div>
        ) : null}
      </main>
      <footer className="onboarding-footer">© {new Date().getFullYear()} Visóra · A clearer space to learn and grow</footer>
    </div>
  );
}
