"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui";
import { browserClient } from "@/lib/supabase/browser";

/**
 * The screen between the right account and /admin.
 *
 * Installs the authenticator app the first time, then asks for its code. The
 * exchange is between this browser and Supabase; our server only checks,
 * afterwards, that the session says the code was given.
 */
export function AdminSecondFactor({ state }: { state: "to_install" | "to_confirm" }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrolment, setEnrolment] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const client = browserClient();
      if (!client) return;
      const { data: list, error: listError } = await client.auth.mfa.listFactors();
      if (!alive) return;
      if (listError) return setError(listError.message);
      if (state === "to_confirm") return setFactorId(list.totp[0]?.id ?? null);
      // An installation begun and abandoned leaves a factor nobody can use: start clean.
      for (const factor of list.all.filter((f) => f.status === "unverified")) await client.auth.mfa.unenroll({ factorId: factor.id });
      const { data, error: enrolError } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "Tools.cm", friendlyName: `Admin ${new Date().toISOString().slice(0, 16)}` });
      if (!alive) return;
      if (enrolError) return setError(enrolError.message);
      setFactorId(data.id);
      setEnrolment({ qr: data.totp.qr_code, secret: data.totp.secret });
    })();
    return () => {
      alive = false;
    };
  }, [state]);

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    const client = browserClient();
    if (!client || !factorId || busy) return;
    setBusy(true);
    setError(null);
    const { error: verifyError } = await client.auth.mfa.challengeAndVerify({ factorId, code });
    if (verifyError) {
      setBusy(false);
      setCode("");
      return setError("Code incorrect ou expiré. Prenez celui qui s'affiche maintenant.");
    }
    window.location.reload();
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">{state === "to_install" ? "Reliez votre téléphone" : "Code de votre téléphone"}</h1>
      <p className="mt-2 text-sm text-ink-soft">
        {state === "to_install"
          ? "L'administration valide des paiements et montre tous les comptes : votre adresse e-mail seule ne suffit plus à l'ouvrir. Deux minutes, une seule fois."
          : "Ouvrez Google Authenticator et tapez le code de Tools.cm. Il est demandé toutes les douze heures."}
      </p>
      {enrolment && (
        <ol className="mt-6 space-y-4 text-sm">
          <li><b>1.</b> Installez <b>Google Authenticator</b> (Play Store ou App Store).</li>
          <li>
            <b>2.</b> Dans l&apos;application : <b>+</b>, puis <b>Scanner un code QR</b>.
            {/* An image Supabase returns inline, for this screen only. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enrolment.qr} alt="Code QR à scanner" width={176} height={176} className="mt-3 rounded-xl p-2" style={{ background: "#fff" }} />
            <span className="mt-2 block text-xs text-ink-soft">Déjà sur ce téléphone ? « Saisir une clé » : <code className="break-all font-mono">{enrolment.secret}</code></span>
          </li>
          <li><b>3.</b> Tapez le code affiché.</li>
        </ol>
      )}
      <form onSubmit={confirm} className="mt-6 space-y-3">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Code à 6 chiffres"
          placeholder="000000"
          className="w-full rounded-xl border border-line bg-surface-alt px-4 py-3 text-center font-mono text-2xl tracking-[0.25em]"
        />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" disabled={busy || !factorId || code.length !== 6} className="w-full">
          {busy ? "…" : "Entrer"}
        </Button>
      </form>
      <p className="mt-6 text-xs text-ink-soft">
        Téléphone perdu ? Dans Supabase : Authentication, Users, votre compte, puis supprimez le facteur. Il se réinstalle ici.
      </p>
    </main>
  );
}
