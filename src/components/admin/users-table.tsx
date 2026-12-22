"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { Ban, Check, ChevronLeft, ChevronRight, Eye, Loader2, Search, ShieldMinus, ShieldPlus, Trash2, UserCheck, X } from "lucide-react";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { cn, formatDuration } from "@/lib/utils";
import { adminFetch, type AdminUserDetails, type AdminUserList, type AdminUserRow, type Role, type Status } from "./admin-api";
import { RoleBadge, StatusBadge } from "./badges";

const PAGE_SIZE = 20;

type Pending =
  | { kind: "suspend" | "reactivate" | "promote" | "demote" | "delete"; user: AdminUserRow }
  | null;

const CONFIRM_COPY: Record<NonNullable<Pending>["kind"], { title: string; button: string; body: (name: string) => string }> = {
  suspend: {
    title: "Suspend this account?",
    button: "Suspend account",
    body: (n) => `${n} will be signed out and can't sign in. Their booking pages will show as unavailable until you reactivate the account. Nothing is deleted.`,
  },
  reactivate: {
    title: "Reactivate this account?",
    button: "Reactivate",
    body: (n) => `${n} will be able to sign in again and their booking pages will accept bookings.`,
  },
  promote: {
    title: "Make this user an admin?",
    button: "Make admin",
    body: (n) => `${n} will get full access to the admin area, including suspending and deleting other accounts.`,
  },
  demote: {
    title: "Remove admin access?",
    button: "Remove admin",
    body: (n) => `${n} will keep their account but lose access to the admin area.`,
  },
  delete: {
    title: "Delete this account permanently?",
    button: "Delete permanently",
    body: (n) => `${n}'s account, event types, availability and all their bookings will be permanently deleted. This can't be undone.`,
  },
};

export function UsersTable() {
  const { data: session } = useSession();
  const myId = session?.user?.id;

  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [status, setStatus] = useState<Status | "">("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AdminUserList | null>(null);
  const [reload, setReload] = useState(0);
  /** Key of the request whose result (or error) is showing; loading while it differs. */
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [working, setWorking] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // Success messages fade on their own; errors stay until dismissed.
  useEffect(() => {
    if (toast?.tone !== "success") return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (debounced) params.set("q", debounced);
  if (role) params.set("role", role);
  if (status) params.set("status", status);
  const requestKey = `${params}#${reload}`;
  const loading = settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminFetch<AdminUserList>(`/api/admin/users?${requestKey.split("#")[0]}`).then(
      (r) => {
        if (cancelled) return;
        setList(r);
        setSettledKey(requestKey);
      },
      (e: Error) => {
        if (cancelled) return;
        setToast({ tone: "error", text: e.message });
        setSettledKey(requestKey);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const runAction = useCallback(async () => {
    if (!pending) return;
    const { kind, user } = pending;
    const name = user.name ?? user.email;
    setWorking(true);
    try {
      if (kind === "delete") {
        await adminFetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      } else {
        const json =
          kind === "suspend" ? { status: "SUSPENDED" } : kind === "reactivate" ? { status: "ACTIVE" } : kind === "promote" ? { role: "ADMIN" } : { role: "USER" };
        await adminFetch(`/api/admin/users/${user.id}`, { method: "PATCH", json });
      }
      const done = { suspend: "suspended", reactivate: "reactivated", promote: "is now an admin", demote: "is no longer an admin", delete: "deleted" }[kind];
      setToast({ tone: "success", text: kind === "promote" || kind === "demote" ? `${name} ${done}.` : `${name}'s account was ${done}.` });
      setPending(null);
      setReload((n) => n + 1);
    } catch (e) {
      setToast({ tone: "error", text: e instanceof Error ? e.message : "Something went wrong." });
      setPending(null);
    } finally {
      setWorking(false);
    }
  }, [pending]);

  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;
  const filtered = Boolean(debounced || role || status);

  return (
    <section className="space-y-6">
      <PageHeader title="Users" description="Search accounts, review their activity, and control access." />

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            className="input pl-9"
            placeholder="Search by name, email or username"
            aria-label="Search users"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-3">
          <select className="input w-auto" aria-label="Filter by role" value={role} onChange={(e) => { setRole(e.target.value as Role | ""); setPage(1); }}>
            <option value="">All roles</option>
            <option value="USER">Users</option>
            <option value="ADMIN">Admins</option>
          </select>
          <select className="input w-auto" aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as Status | ""); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="border-b border-line bg-cream text-xs font-semibold tracking-wide text-muted uppercase">
              <tr>
                <th scope="col" className="px-3 py-3">User</th>
                <th scope="col" className="px-3 py-3">Username</th>
                <th scope="col" className="px-3 py-3">Role</th>
                <th scope="col" className="w-20 px-3 py-3 text-right">Event Types</th>
                <th scope="col" className="px-3 py-3 text-right">Bookings</th>
                <th scope="col" className="px-3 py-3">Status</th>
                <th scope="col" className="px-3 py-3">Joined</th>
                <th scope="col" className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={cn("divide-y divide-line", loading && list && "opacity-60")}>
              {!list && loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    <Loader2 className="mx-auto size-5 animate-spin" aria-label="Loading" />
                  </td>
                </tr>
              )}
              {list?.users.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    {filtered ? "No users match these filters." : "No users yet."}
                  </td>
                </tr>
              )}
              {list?.users.map((u) => {
                const isMe = u.id === myId;
                return (
                  <tr key={u.id} className="align-middle hover:bg-cream/60">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name ?? u.email} src={u.avatarUrl ?? undefined} className="size-9 text-xs" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink-strong">
                            {u.name ?? "—"} {isMe && <span className="text-xs font-normal text-muted">(you)</span>}
                          </p>
                          <p className="truncate text-xs text-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-ink">{u.username ? `@${u.username}` : "—"}</td>
                    <td className="px-3 py-3"><RoleBadge role={u.role} /></td>
                    <td className="px-3 py-3 text-right tabular-nums">{u.eventTypesCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{u.bookingsCount}</td>
                    <td className="px-3 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-3 py-3 whitespace-nowrap text-muted">{format(new Date(u.createdAt), "d MMM yyyy")}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-0.5">
                        <IconAction label="View details" onClick={() => setDetailsId(u.id)} icon={Eye} />
                        {u.status === "ACTIVE" ? (
                          <IconAction label={isMe ? "You can't suspend yourself" : "Suspend"} disabled={isMe} onClick={() => setPending({ kind: "suspend", user: u })} icon={Ban} danger />
                        ) : (
                          <IconAction label="Reactivate" onClick={() => setPending({ kind: "reactivate", user: u })} icon={UserCheck} />
                        )}
                        {u.role === "USER" ? (
                          <IconAction label="Make admin" onClick={() => setPending({ kind: "promote", user: u })} icon={ShieldPlus} />
                        ) : (
                          <IconAction label={isMe ? "You can't remove your own admin access" : "Remove admin"} disabled={isMe} onClick={() => setPending({ kind: "demote", user: u })} icon={ShieldMinus} />
                        )}
                        <IconAction label={isMe ? "You can't delete yourself" : "Delete"} disabled={isMe} onClick={() => setPending({ kind: "delete", user: u })} icon={Trash2} danger />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {list && list.total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
            <span>
              {(list.page - 1) * list.pageSize + 1}–{Math.min(list.page * list.pageSize, list.total)} of {list.total}
            </span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary px-2 py-1" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" className="btn btn-secondary px-2 py-1" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {pending && (
        <Modal
          open
          onClose={() => !working && setPending(null)}
          title={CONFIRM_COPY[pending.kind].title}
          footer={
            <>
              <button type="button" className="btn btn-secondary" disabled={working} onClick={() => setPending(null)}>Cancel</button>
              <button
                type="button"
                className={cn("btn", pending.kind === "delete" || pending.kind === "suspend" ? "btn-danger" : "btn-primary")}
                disabled={working}
                onClick={() => void runAction()}
              >
                {working && <Loader2 className="size-4 animate-spin" />}
                {CONFIRM_COPY[pending.kind].button}
              </button>
            </>
          }
        >
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-cream px-3 py-2.5">
            <Avatar name={pending.user.name ?? pending.user.email} src={pending.user.avatarUrl ?? undefined} className="size-9 text-xs" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-strong">{pending.user.name ?? "—"}</p>
              <p className="truncate text-xs text-muted">{pending.user.email}</p>
            </div>
          </div>
          <p className="text-sm text-ink">{CONFIRM_COPY[pending.kind].body(pending.user.name ?? pending.user.email)}</p>
        </Modal>
      )}

      {detailsId && <UserDetailsModal id={detailsId} onClose={() => setDetailsId(null)} />}

      {toast && (
        <div
          role={toast.tone === "error" ? "alert" : "status"}
          className={cn(
            "fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg",
            toast.tone === "error" ? "border-[#ecc8bf] bg-danger-soft text-danger" : "border-[#c5e3cf] bg-success-soft text-success",
          )}
        >
          {toast.tone === "success" && <Check className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <p className="flex-1">{toast.text}</p>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
    </section>
  );
}

function IconAction({
  label,
  icon: Icon,
  onClick,
  disabled,
  danger,
}: {
  label: string;
  icon: typeof Eye;
  onClick(): void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg border border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        danger ? "text-danger hover:enabled:border-[#ecc8bf] hover:enabled:bg-danger-soft" : "text-ink hover:enabled:border-line hover:enabled:bg-cream-deep",
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

function UserDetailsModal({ id, onClose }: { id: string; onClose(): void }) {
  const [details, setDetails] = useState<AdminUserDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminFetch<AdminUserDetails>(`/api/admin/users/${id}`).then(
      (d) => !cancelled && setDetails(d),
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  const u = details?.user;
  return (
    <Modal open onClose={onClose} title="User details" footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>}>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!details && !error && <Loader2 className="mx-auto size-5 animate-spin text-muted" aria-label="Loading" />}
      {u && details && (
        <div className="space-y-6 text-left">
          <div className="flex items-start gap-3">
            <Avatar name={u.name ?? u.email} src={u.avatarUrl ?? undefined} className="size-12 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink-strong">{u.name ?? "—"}</p>
              <p className="truncate text-sm text-muted">{u.email}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <RoleBadge role={u.role} />
                <StatusBadge status={u.status} />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Detail label="Username" value={u.username ? `@${u.username}` : "—"} />
            <Detail label="Timezone" value={u.timezone} />
            <Detail label="Joined" value={format(new Date(u.createdAt), "d MMM yyyy")} />
            <Detail label="Sign-in" value={u.hasPassword ? "Email & password" : "Google"} />
          </dl>

          <div>
            <h3 className="mb-2 text-sm font-bold">Event types ({details.eventTypes.length})</h3>
            {details.eventTypes.length === 0 ? (
              <p className="text-sm text-muted">No event types.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {details.eventTypes.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium text-ink-strong">{e.title}</span> <span className="text-muted">/{e.slug}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                      {formatDuration(e.durationMinutes)}
                      {!e.active && <span className="badge py-0.5">Off</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold">
              Recent bookings ({details.recentBookings.length} of {details.bookingsCount})
            </h3>
            {details.recentBookings.length === 0 ? (
              <p className="text-sm text-muted">No bookings.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {details.recentBookings.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink-strong">{b.eventTitle}</span>
                      <span className="block truncate text-xs text-muted">with {b.inviteeName}</span>
                    </span>
                    <span className="shrink-0 text-right text-xs text-muted">
                      {format(new Date(b.startTime), "d MMM yyyy, HH:mm")}
                      {b.status === "cancelled" && <span className="mt-0.5 block text-danger">Cancelled</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate font-medium text-ink-strong">{value}</dd>
    </div>
  );
}
