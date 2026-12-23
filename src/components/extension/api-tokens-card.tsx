"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { formatDistanceToNow } from "date-fns";
import { KeyRound, Loader2, Trash2 } from "lucide-react";
import { request } from "@/lib/data/api-source";
import { CopyButton } from "@/components/dashboard/copy-button";
import { Modal } from "@/components/ui/modal";

interface ApiTokenInfo {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Generate and revoke personal tokens for the browser extension. */
export function ApiTokensCard() {
  const [tokens, setTokens] = useState<ApiTokenInfo[] | null>(null);
  const [name, setName] = useState("Chrome on my laptop");
  const [created, setCreated] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiTokenInfo | null>(null);

  const load = useCallback(async () => {
    try {
      setTokens((await request<{ tokens: ApiTokenInfo[] }>("/api/tokens")).tokens);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load tokens.");
      setTokens([]);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await request<{ token: string; apiToken: ApiTokenInfo }>("/api/tokens", { method: "POST", json: { name } });
      setCreated(res.token);
      setTokens((t) => [res.apiToken, ...(t ?? [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a token.");
    } finally {
      setPending(false);
    }
  }

  async function revoke(t: ApiTokenInfo) {
    setPending(true);
    try {
      await request(`/api/tokens/${t.id}`, { method: "DELETE" });
      setTokens((list) => (list ?? []).filter((x) => x.id !== t.id));
      setRevoking(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke the token.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card p-6">
      <h2 className="flex items-center gap-2 text-base font-bold"><KeyRound className="size-4" /> Browser Extension API Token</h2>
      <p className="mt-1 text-sm text-muted">
        Paste a token into the extension once. It can only read your active event types, and you can revoke it any time.
      </p>

      <form onSubmit={create} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="token-name" className="sr-only">Token name</label>
        <input id="token-name" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Token name" />
        <button type="submit" className="btn btn-primary shrink-0" disabled={pending || !name.trim()}>
          {pending && !revoking && <Loader2 className="size-4 animate-spin" />} Generate token
        </button>
      </form>

      {created && (
        <div className="mt-4 rounded-xl border border-[#bfe0ca] bg-success-soft p-4" role="status">
          <p className="text-sm font-semibold text-success">Copy your new token now. It won&apos;t be shown again.</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-card px-3 py-2 text-xs text-ink-strong">{created}</code>
            <CopyButton text={created} label="Copy" />
          </div>
          <button type="button" className="mt-2 text-xs text-muted underline underline-offset-4" onClick={() => setCreated(null)}>
            I&apos;ve saved it
          </button>
        </div>
      )}

      {error && <p role="alert" className="mt-3 rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {tokens === null ? (
          <li className="flex items-center gap-2 px-4 py-3 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Loading tokens…</li>
        ) : tokens.length === 0 ? (
          <li className="px-4 py-3 text-sm text-muted">No tokens yet.</li>
        ) : (
          tokens.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-strong">{t.name}</p>
                <p className="text-xs text-muted">
                  <code>{t.prefix}</code> · created {formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })} ·{" "}
                  {t.lastUsedAt ? `last used ${formatDistanceToNow(new Date(t.lastUsedAt), { addSuffix: true })}` : "never used"}
                </p>
              </div>
              <button type="button" className="btn btn-ghost p-2 text-danger" aria-label={`Revoke ${t.name}`} onClick={() => setRevoking(t)}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))
        )}
      </ul>

      <Modal
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title="Revoke this token?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRevoking(null)}>Keep it</button>
            <button type="button" className="btn btn-danger" disabled={pending} onClick={() => revoking && revoke(revoking)}>
              {pending && <Loader2 className="size-4 animate-spin" />} Revoke
            </button>
          </>
        }
      >
        <p className="text-sm text-ink">
          The extension using <strong>{revoking?.name}</strong> will stop working until you paste a new token.
        </p>
      </Modal>
    </div>
  );
}
