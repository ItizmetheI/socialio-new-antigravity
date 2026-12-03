import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import NavBar from "../components/NavBar";
import RequireRole from "../lib/auth/RequireRole";
import { supabase } from "../lib/supabase";
import { readFunctionError } from "../lib/functionError";
import { useAuth } from "../lib/auth/AuthContext";
import { TEST_MODE } from "../lib/testMode/flag";
import { FREE_CHECKUP } from "../data/services";
import { clearCheckupIntent } from "../lib/checkupIntent";

const STEPS = [
  ["Tell us which listing", "Your business name and where to find it on Google."],
  ["We go through it", "Photos, reviews, hours, categories, services: what's missing or holding you back."],
  ["Your report lands here", "In your dashboard, with an email when it's ready. Usually within 3 business days."],
];

function FreeCheckupForm() {
  const [business, setBusiness] = useState("");
  const [listing, setListing] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const { profile } = useAuth();
  const navigate = useNavigate();
  // They made it here; don't bounce them back on later visits.
  useEffect(() => clearCheckupIntent(), []);
  // Already asked for one (one per business): show it instead of the form.
  useEffect(() => {
    if (!profile?.org_id) return;
    supabase.from("requests").select("id").eq("org_id", profile.org_id).eq("title", FREE_CHECKUP.title).limit(1).maybeSingle()
      .then(({ data }) => {
        if (data) window.location.replace(`/app?item=${data.id}`);
      });
  }, [profile?.org_id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business.trim() || !listing.trim()) {
      setError("Fill in your business name and where to find it on Google.");
      return;
    }
    setError("");
    setIsSending(true);
    const { data, error: invokeError } = await supabase.functions.invoke<{ requestId?: string; error?: string }>("free-checkup", {
      body: { action: "request", business, listing, phone },
    });
    if (invokeError || !data?.requestId) {
      setIsSending(false);
      setError((await readFunctionError(invokeError, data, "Couldn't send your check-up. Please try again.")).message);
      return;
    }
    // Full load: the account may have just been given its dashboard, which
    // the signed-in profile only picks up on a fresh load. (Demo data lives
    // in memory, so the demo navigates instead.)
    if (TEST_MODE) navigate(`/app?item=${data.requestId}`);
    else window.location.assign(`/app?item=${data.requestId}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <NavBar />
      <main className="max-w-5xl mx-auto px-5 pt-36 pb-20 grid lg:grid-cols-2 gap-12 lg:gap-16 items-start">
        <div>
          <div className="font-mono text-xs text-primary uppercase tracking-widest font-bold mb-4">Free profile check-up</div>
          <h1 className="hero-display font-bold text-4xl md:text-5xl tracking-tight text-white mb-5 text-balance">
            Which listing should we look at?
          </h1>
          <p className="text-on-surface-variant text-lg leading-relaxed mb-10">
            Free, no card. You'll follow it in your dashboard and we'll email you when it's done.
          </p>
          <ol className="flex flex-col gap-6">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="w-7 h-7 shrink-0 rounded-full border border-white/15 flex items-center justify-center text-xs font-bold text-white">{i + 1}</span>
                <div>
                  <div className="font-bold text-white">{title}</div>
                  <p className="text-sm text-on-surface-variant leading-relaxed">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <form onSubmit={submit} className="bg-surface-container border border-white/10 rounded-3xl p-6 md:p-8 flex flex-col gap-5">
          <div>
            <label htmlFor="checkup-business" className="field-label">Business name</label>
            <input id="checkup-business" className="field" value={business} maxLength={120} autoComplete="organization"
              onChange={(e) => setBusiness(e.target.value)} placeholder="Corner Barbershop" />
          </div>
          <div>
            <label htmlFor="checkup-listing" className="field-label">Google Maps link or business address</label>
            <input id="checkup-listing" className="field" value={listing} maxLength={500}
              onChange={(e) => setListing(e.target.value)} placeholder="maps.app.goo.gl/… or 12 Main St, Bensalem PA" />
            <p className="text-xs text-on-surface-variant mt-1.5">No listing yet? Put your address and we'll tell you how to set one up.</p>
          </div>
          <div>
            <label htmlFor="checkup-phone" className="field-label">Phone on the listing <span className="normal-case tracking-normal font-normal">(optional)</span></label>
            <input id="checkup-phone" className="field" value={phone} maxLength={40} type="tel" autoComplete="tel"
              onChange={(e) => setPhone(e.target.value)} placeholder="(215) 555-0123" />
          </div>
          {error && <div className="text-error text-sm" role="alert">{error}</div>}
          <button type="submit" disabled={isSending} className="btn-primary w-full py-3.5">
            {isSending ? "Sending…" : "Start my free check-up"}
          </button>
          <p className="text-xs text-on-surface-variant text-center">
            One free check-up per business. Want the work done too?{" "}
            <Link to="/service/google-business-profile" className="underline hover:text-white">See the $99/month plan</Link>.
          </p>
        </form>
      </main>
    </div>
  );
}

export default function FreeCheckup() {
  return (
    <RequireRole roles={["client"]} redirectTo={`/app/signup?offer=free-checkup`}>
      <FreeCheckupForm />
    </RequireRole>
  );
}

