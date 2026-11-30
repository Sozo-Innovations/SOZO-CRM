import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Calendar, Gift, Globe, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { adminApi, configApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

const emptyForm = { title: "", description: "", countryTarget: "", isActive: true, expiresAt: "" };

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

export function PartnerOffersPage() {
  const reduceMotion = useReducedMotion();
  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const role = localStorage.getItem("userRole");
  const canCreate = role === "ADMIN";

  useEffect(() => {
    fetchOffers();
  }, []);

  // Escape closes whichever dialog is open
  useEffect(() => {
    if (!showCreateModal && !deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTarget && !deleting) setDeleteTarget(null);
      else if (showCreateModal && !isSubmitting) setShowCreateModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCreateModal, deleteTarget, deleting, isSubmitting]);

  const fetchOffers = async () => {
    setLoading(true);
    try {
      const res = await adminApi.system.getOffers();
      setOffers(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      console.error("Failed to fetch partner offers:", err);
      toast.error(err?.message || "We couldn't load partner offers. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (offerId: string, isActive: boolean) => {
    setTogglingId(offerId);
    try {
      await adminApi.system.toggleOfferStatus(offerId, isActive);
      setOffers((prev) => prev.map((o) => (o._id === offerId ? { ...o, isActive } : o)));
      toast.success(isActive ? "Offer activated." : "Offer deactivated.");
    } catch (err: any) {
      console.error("Failed to toggle offer status:", err);
      toast.error(err.message || "We couldn't update this offer. Please try again.");
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.system.deleteOffer(deleteTarget._id);
      toast.success("Offer deleted.");
      setDeleteTarget(null);
      fetchOffers();
    } catch (err: any) {
      console.error("Failed to delete offer:", err);
      toast.error(err.message || "We couldn't delete this offer. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const openCreate = () => {
    setErrorMsg("");
    setFormData(emptyForm);
    setShowCreateModal(true);
  };

  const handleCreateOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) {
      setErrorMsg("Add a title and a description to post this offer.");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const payload: any = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        isActive: formData.isActive,
      };
      if (formData.countryTarget.trim()) payload.countryTarget = formData.countryTarget.trim();
      if (formData.expiresAt) payload.expiresAt = new Date(formData.expiresAt).toISOString();

      await configApi.createOffer(payload);
      toast.success("Offer posted.");
      setShowCreateModal(false);
      setFormData(emptyForm);
      fetchOffers();
    } catch (err: any) {
      console.error("Failed to create offer:", err);
      setErrorMsg(err.message || "We couldn't post this offer. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const backdrop = "fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5";

  return (
    <div className="gx-app min-h-full bg-[var(--paper)] p-4 text-[var(--ink)] antialiased sm:p-6 lg:p-8">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
      `}</style>

      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Partner offers</h1>
            <p className="mt-2 max-w-xl text-[15px] leading-7 text-[var(--ink-soft)]">Manage exclusive offers from your loan, flight, and accommodation partners.</p>
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B5C56]"
            >
              <Plus className="h-4 w-4" />
              Post offer
            </button>
          )}
        </div>

        {/* Offers */}
        <div className="mt-8 flex flex-col gap-4" aria-busy={loading}>
          {loading &&
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-3xl border border-[var(--line)] bg-white p-6">
                <div className="flex gap-5">
                  <div className="h-12 w-12 animate-pulse rounded-2xl bg-[var(--paper)]" />
                  <div className="flex-1 space-y-3">
                    <div className="h-5 w-1/3 animate-pulse rounded-full bg-[var(--paper)]" />
                    <div className="h-4 w-3/4 animate-pulse rounded-full bg-[var(--paper)]" />
                  </div>
                </div>
              </div>
            ))}

          {!loading && offers.length === 0 && (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-[var(--line)] bg-white px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <Gift className="h-6 w-6" />
              </span>
              <h3 className="gx-display mt-5 text-2xl font-medium">No partner offers yet</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">{canCreate ? "Post your first offer to share a partner benefit with your team and students." : "Offers posted by your administrator will appear here."}</p>
              {canCreate && (
                <button type="button" onClick={openCreate} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56]">
                  <Plus className="h-4 w-4" />
                  Post offer
                </button>
              )}
            </div>
          )}

          {!loading &&
            offers.map((offer, i) => {
              const expiryDate = offer.expiresAt ? new Date(offer.expiresAt) : null;
              const isExpired = !!expiryDate && expiryDate < new Date();
              const isActive = !!offer.isActive && !isExpired;
              const daysLeft = expiryDate ? Math.max(0, Math.ceil((expiryDate.getTime() - Date.now()) / 86400000)) : null;
              const statusLabel = isActive ? "Active" : isExpired ? "Expired" : "Inactive";

              return (
                <article key={offer._id || i} className="flex flex-col gap-5 rounded-3xl border border-[var(--line)] bg-white p-5 sm:flex-row sm:items-start sm:p-6">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${isActive ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[var(--paper)] text-slate-400"}`}>
                    <Gift className="h-6 w-6" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-lg font-semibold">{offer.title}</h3>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isActive ? "bg-[var(--teal-tint)] text-[var(--teal)]" : isExpired ? "bg-rose-50 text-rose-700" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>{statusLabel}</span>
                    </div>
                    <p className="mt-2 text-[15px] leading-7 text-[var(--ink-soft)]">{offer.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--ink-soft)]">
                      <span className="inline-flex items-center gap-2">
                        <Globe className="h-4 w-4 text-[var(--teal)]" />
                        {offer.countryTarget || "Global"}
                      </span>
                      {expiryDate && (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <Calendar className="h-4 w-4 text-[var(--teal)]" />
                          Expires {expiryDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          {isActive && daysLeft !== null && (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${daysLeft <= 3 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
                              {daysLeft === 0 ? "Expires today" : `${daysLeft}d left`}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <span className="text-[var(--ink-soft)]">{offer.isActive ? "On" : "Off"}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!!offer.isActive}
                        aria-label={`${offer.isActive ? "Deactivate" : "Activate"} ${offer.title}`}
                        disabled={togglingId === offer._id}
                        onClick={() => handleToggleStatus(offer._id, !offer.isActive)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${offer.isActive ? "bg-[var(--teal)]" : "bg-slate-300"}`}
                      >
                        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${offer.isActive ? "translate-x-[22px]" : "translate-x-0.5"}`} />
                      </button>
                    </label>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(offer)}
                        aria-label={`Delete ${offer.title}`}
                        className="grid h-9 w-9 place-items-center rounded-full text-[var(--ink-soft)] transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
        </div>
      </div>

      {/* Create offer dialog */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            className={backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !isSubmitting) setShowCreateModal(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="offer-dialog-title"
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="my-auto w-full max-w-xl overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
            >
              <div className="relative overflow-hidden bg-[var(--ink)] px-6 py-6 text-white sm:px-8">
                <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" />
                <button type="button" onClick={() => setShowCreateModal(false)} disabled={isSubmitting} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
                <h2 id="offer-dialog-title" className="gx-display relative pr-10 text-3xl font-medium">Post partner offer</h2>
                <p className="relative mt-2 max-w-md text-sm leading-6 text-white/70">Share a new partner benefit with your team and students.</p>
              </div>

              <form onSubmit={handleCreateOffer} className="max-h-[70vh] space-y-5 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
                {errorMsg && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {errorMsg}
                  </p>
                )}

                <label className="block text-sm font-semibold">
                  Offer title <span className="text-rose-600">*</span>
                  <SmoothInput
                    required
                    type="text"
                    className={fieldClass}
                    placeholder="e.g. Canada fall intake 2026 bonus"
                    value={formData.title}
                    onChange={(e: any) => setFormData({ ...formData, title: e.target.value })}
                  />
                </label>

                <label className="block text-sm font-semibold">
                  Description <span className="text-rose-600">*</span>
                  <textarea
                    required
                    rows={4}
                    className={`${fieldClass} resize-none`}
                    placeholder="Describe the benefit, who it's for, and any requirements"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Country
                    <SmoothInput
                      type="text"
                      className={fieldClass}
                      placeholder="Leave blank for Global"
                      value={formData.countryTarget}
                      onChange={(e: any) => setFormData({ ...formData, countryTarget: e.target.value })}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Expires on
                    <SmoothInput
                      type="datetime-local"
                      className={fieldClass}
                      value={formData.expiresAt}
                      onChange={(e: any) => setFormData({ ...formData, expiresAt: e.target.value })}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--paper)] p-4">
                  <div>
                    <p id="active-label" className="text-sm font-semibold">Make it live right away</p>
                    <p className="mt-0.5 text-xs text-[var(--ink-soft)]">Turn this off to save the offer as inactive.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.isActive}
                    aria-labelledby="active-label"
                    onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${formData.isActive ? "bg-[var(--teal)]" : "bg-slate-300"}`}
                  >
                    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${formData.isActive ? "translate-x-[22px]" : "translate-x-0.5"}`} />
                  </button>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
                  <button type="button" disabled={isSubmitting} onClick={() => setShowCreateModal(false)} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSubmitting} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60">
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSubmitting ? "Posting…" : "Post offer"}
                  </button>
                </div>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete confirmation (replaces window.confirm) */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            className={`${backdrop} z-[60]`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
            }}
          >
            <motion.section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-offer-title"
              initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="w-full max-w-md rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-8"
            >
              <h2 id="delete-offer-title" className="gx-display text-2xl font-medium">Delete this offer?</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                <span className="font-semibold text-[var(--ink)]">{deleteTarget.title}</span> will be removed permanently. This can't be undone.
              </p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                  Cancel
                </button>
                <button type="button" onClick={confirmDelete} disabled={deleting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70">
                  {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Delete offer
                </button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}