import { useEffect, useState, useCallback } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarX2,
  Crown,
  Database,
  Eye,
  Heart,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CATEGORIES } from "../constants/events";
import { useAuth } from "../contexts/AuthContext";
import { useRouter } from "../contexts/RouterContext";
import { adminService } from "../services/adminService";
import { formatEventDateTime } from "../utils/date";
import {
  getEventStatus,
  getStatusBadgeClasses,
  getStatusLabel,
} from "../utils/eventStatus";
import AuthSection from "./AuthSection";

function toLocalInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const EMPTY_ADMIN_FORM = {
  title: "",
  category: "Community",
  venue_name: "",
  address_text: "",
  lat: "18.5204",
  lng: "73.8567",
  start_at: "",
  end_at: "",
  status: "published",
  visibility: "public",
  description: "",
  cover_image_url: "",
};

export default function AdminPanelPage({ onToast }) {
  const { user, isAdmin } = useAuth();
  const { navigate } = useRouter();

  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");

  // Monthly Bulk Delete State
  const [bulkMonth, setBulkMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [bulkBasis, setBulkBasis] = useState("start_at");
  const [bulkPreview, setBulkPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirmMonthInput, setConfirmMonthInput] = useState("");
  const [deletingMonth, setDeletingMonth] = useState(false);

  // CRUD Modal State
  const [editingEvent, setEditingEvent] = useState(null); // null | "new" | event object
  const [crudForm, setCrudForm] = useState(EMPTY_ADMIN_FORM);
  const [savingCrud, setSavingCrud] = useState(false);
  const [crudError, setCrudError] = useState("");

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const [statsRes, eventsRes] = await Promise.all([
        adminService.getStats(),
        adminService.listEvents({
          search: search || undefined,
          category: categoryFilter !== "All categories" ? categoryFilter : undefined,
          status: statusFilter,
          month: monthFilter !== "all" ? monthFilter : undefined,
        }),
      ]);
      setStats(statsRes);
      setEvents(eventsRes || []);
    } catch (err) {
      setErrorMsg(err.message || "Failed to load admin dataset.");
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, search, categoryFilter, statusFilter, monthFilter]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  function openCreateModal() {
    setCrudForm(EMPTY_ADMIN_FORM);
    setCrudError("");
    setEditingEvent("new");
  }

  function openEditModal(ev) {
    setCrudForm({
      title: ev.title || "",
      category: ev.category || "Community",
      venue_name: ev.venue_name || "",
      address_text: ev.address_text || "",
      lat: String(ev.location?.lat ?? 18.5204),
      lng: String(ev.location?.lng ?? 73.8567),
      start_at: toLocalInputValue(ev.start_at),
      end_at: toLocalInputValue(ev.end_at),
      status: ev.status || "published",
      visibility: ev.visibility || "public",
      description: ev.description || "",
      cover_image_url: ev.cover_image_url || "",
    });
    setCrudError("");
    setEditingEvent(ev);
  }

  async function handleSaveCrud(e) {
    e.preventDefault();
    setCrudError("");
    setSavingCrud(true);
    try {
      const payload = {
        title: crudForm.title.trim(),
        category: crudForm.category,
        venue_name: crudForm.venue_name.trim(),
        address_text: crudForm.address_text.trim(),
        location: {
          lat: parseFloat(crudForm.lat),
          lng: parseFloat(crudForm.lng),
        },
        start_at: new Date(crudForm.start_at).toISOString(),
        end_at: new Date(crudForm.end_at).toISOString(),
        visibility: crudForm.visibility,
        description: crudForm.description,
        cover_image_url: crudForm.cover_image_url.trim() || null,
      };

      if (editingEvent === "new") {
        await adminService.createEvent(payload);
        onToast?.("Event created in Firestore.");
      } else {
        await adminService.updateEvent(editingEvent.id, {
          ...payload,
          status: crudForm.status,
        });
        onToast?.("Event updated in Firestore.");
      }

      setEditingEvent(null);
      await loadAdminData();
    } catch (err) {
      setCrudError(err.message || "Could not save event.");
    } finally {
      setSavingCrud(false);
    }
  }

  async function handleDeleteSingle(ev) {
    if (
      !window.confirm(
        `Permanently delete "${ev.title}" from Firestore (and its ImageKit banner if any)?`
      )
    )
      return;
    try {
      await adminService.deleteEvent(ev.id);
      onToast?.(`Deleted "${ev.title}".`);
      await loadAdminData();
    } catch (err) {
      onToast?.(err.message || "Failed to delete event.");
    }
  }

  async function handlePreviewBulkMonth(targetMonth = bulkMonth, targetBasis = bulkBasis) {
    setLoadingPreview(true);
    setConfirmMonthInput("");
    try {
      const preview = await adminService.previewMonthlyDelete(targetMonth, targetBasis);
      setBulkPreview(preview);
    } catch (err) {
      onToast?.(err.message || "Invalid month format (use YYYY-MM).");
      setBulkPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleExecuteBulkMonthDelete() {
    if (!bulkPreview || confirmMonthInput.trim() !== bulkPreview.month) return;
    setDeletingMonth(true);
    try {
      const res = await adminService.deleteMonthlyEvents(
        bulkPreview.month,
        bulkPreview.basis
      );
      onToast?.(
        `Deleted ${res.deleted_events} events & ${res.deleted_banners} ImageKit banners for ${res.month}.`
      );
      setBulkPreview(null);
      setConfirmMonthInput("");
      await loadAdminData();
    } catch (err) {
      onToast?.(err.message || "Bulk deletion failed.");
    } finally {
      setDeletingMonth(false);
    }
  }

  // Case 1: Not signed in -> show dedicated Admin Sign In
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 space-y-4">
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17324d] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ffc46f]">
            <ShieldCheck className="size-3.5" /> Restricted Admin Route
          </span>
          <h1 className="text-2xl font-bold text-[#17324d]">AttendMyEvent Admin</h1>
          <p className="text-xs text-[#657384]">
            Sign in with an account holding Firebase Admin Custom Claims.
          </p>
        </div>
        <AuthSection
          compact
          titleOverride="Admin Authentication"
          onAuthSuccess={() => onToast?.("Signed in. Verifying admin claims...")}
        />
      </div>
    );
  }

  // Case 2: Signed in, but not an admin
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center space-y-4">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-[#17324d]">
              You are not an admin
            </h1>
            <p className="mt-1.5 text-xs text-[#657384] leading-relaxed">
              You don’t have permission to access this page.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-xl bg-[#2f6f96] px-5 py-2 text-xs font-semibold text-white hover:bg-[#24577a] transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const availableMonths = Object.entries(
    bulkBasis === "start_at"
      ? stats?.months_by_start || {}
      : stats?.months_by_created || {}
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dce3ea] pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#556575] hover:text-[#17324d] cursor-pointer"
            >
              <ArrowLeft className="size-3.5" /> Dashboard
            </button>
            <span className="text-[#cbd5e1]">/</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#17324d] px-2.5 py-0.5 text-[10px] font-bold text-[#ffc46f]">
              <ShieldCheck className="size-3" /> Firebase Admin Verified
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#17324d] tracking-tight">
            Admin Dataset Console
          </h1>
          <p className="text-xs text-[#657384]">
            Direct Firestore CRUD for all events and one-click monthly dataset cleanup.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dce3ea] bg-white px-3 text-xs font-semibold text-[#556575] hover:bg-[#f3f8fb] cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2f6f96] px-4 text-xs font-bold text-white hover:bg-[#24577a] shadow-xs cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>Create Event</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          {
            label: "Total Events",
            value: stats?.total_events ?? "-",
            icon: Database,
            accent: "text-[#2f6f96] bg-[#e8f2f8]",
          },
          {
            label: "Live / Upcoming",
            value:
              stats !== null
                ? `${stats.live_events} / ${stats.upcoming_events}`
                : "-",
            icon: Calendar,
            accent: "text-emerald-700 bg-emerald-50",
          },
          {
            label: "Ended / Cancelled",
            value:
              stats !== null
                ? `${stats.ended_events} / ${stats.cancelled_events}`
                : "-",
            icon: CalendarX2,
            accent: "text-slate-600 bg-slate-100",
          },
          {
            label: "Users (Pro)",
            value:
              stats !== null
                ? `${stats.total_users} (${stats.paid_users})`
                : "-",
            icon: Users,
            accent: "text-[#17324d] bg-[#eef2f6]",
          },
          {
            label: "Total Views",
            value: stats?.total_views ?? "-",
            icon: Eye,
            accent: "text-[#2f6f96] bg-[#e8f2f8]",
          },
          {
            label: "Interested / Shares",
            value:
              stats !== null
                ? `${stats.total_interested} / ${stats.total_shares}`
                : "-",
            icon: Heart,
            accent: "text-rose-600 bg-rose-50",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-[#dce3ea] bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#657384]">
                  {kpi.label}
                </span>
                <span className={`grid size-7 place-items-center rounded-lg ${kpi.accent}`}>
                  <Icon className="size-3.5" />
                </span>
              </div>
              <p className="text-lg font-extrabold text-[#17324d]">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* MONTHLY DATA BULK CLEANUP PANEL */}
      <section className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
              <Trash2 className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#17324d]">
                Monthly Dataset Cleanup (Delete Month in One Go)
              </h2>
              <p className="text-xs text-[#657384]">
                Select any month (<code className="bg-slate-100 px-1 rounded">YYYY-MM</code>) to
                preview and permanently delete all matching events, interest records, and
                ImageKit banners in one batch.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-[#dce3ea] bg-[#f8fafc] p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => {
                setBulkBasis("start_at");
                setBulkPreview(null);
              }}
              className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                bulkBasis === "start_at"
                  ? "bg-[#17324d] text-white"
                  : "text-[#556575] hover:text-[#17324d]"
              }`}
            >
              By Event Date
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkBasis("created_at");
                setBulkPreview(null);
              }}
              className={`rounded-md px-3 py-1 font-semibold cursor-pointer ${
                bulkBasis === "created_at"
                  ? "bg-[#17324d] text-white"
                  : "text-[#556575] hover:text-[#17324d]"
              }`}
            >
              By Created Date
            </button>
          </div>
        </div>

        {/* Clickable Month Breakdown Chips */}
        {availableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-[#657384]">
              Months in dataset:
            </span>
            {availableMonths.map(([m, count]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setBulkMonth(m);
                  handlePreviewBulkMonth(m, bulkBasis);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  bulkMonth === m
                    ? "border-rose-400 bg-rose-50 text-rose-800"
                    : "border-[#dce3ea] bg-[#f8fafc] text-[#17324d] hover:border-rose-300"
                }`}
              >
                <span>{m}</span>
                <span className="rounded-full bg-white px-1.5 py-0.2 text-[10px] font-bold text-[#657384] border border-[#e5ecf2]">
                  {count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Month Input & Preview Trigger */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={bulkMonth}
            onChange={(e) => {
              setBulkMonth(e.target.value);
              setBulkPreview(null);
            }}
            className="h-9 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-3 text-xs font-semibold text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handlePreviewBulkMonth(bulkMonth, bulkBasis)}
            disabled={loadingPreview || !bulkMonth}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17324d] px-4 text-xs font-semibold text-white hover:bg-[#24577a] cursor-pointer disabled:opacity-50"
          >
            {loadingPreview && <Loader2 className="size-3.5 animate-spin" />}
            <span>Preview Month ({bulkMonth})</span>
          </button>
        </div>

        {/* Dry-Run Preview & Confirmation Box */}
        {bulkPreview && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-rose-800">
                <AlertTriangle className="size-4 shrink-0" />
                <p className="text-xs font-bold">
                  Found {bulkPreview.count}{" "}
                  {bulkPreview.count === 1 ? "event" : "events"} for {bulkPreview.month} (
                  {bulkPreview.basis === "start_at" ? "event date" : "created date"}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkPreview(null)}
                className="text-rose-600 hover:text-rose-900 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {bulkPreview.count > 0 ? (
              <>
                <div className="no-scrollbar max-h-32 overflow-y-auto rounded-lg bg-white border border-rose-100 divide-y divide-rose-50 text-[11px]">
                  {bulkPreview.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between px-3 py-1.5 text-[#17324d]"
                    >
                      <span className="font-semibold truncate max-w-[60%]">{ev.title}</span>
                      <span className="text-[#657384]">
                        {formatEventDateTime(ev.start_at)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  <input
                    type="text"
                    placeholder={`Type "${bulkPreview.month}" to confirm permanent delete`}
                    value={confirmMonthInput}
                    onChange={(e) => setConfirmMonthInput(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-rose-300 bg-white px-3 text-xs text-[#17324d] focus:outline-none focus:ring-2 focus:ring-rose-300"
                  />
                  <button
                    type="button"
                    disabled={
                      deletingMonth || confirmMonthInput.trim() !== bulkPreview.month
                    }
                    onClick={handleExecuteBulkMonthDelete}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#c43d4b] px-4 text-xs font-bold text-white hover:bg-rose-800 transition-colors cursor-pointer disabled:opacity-45"
                  >
                    {deletingMonth ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                    <span>Delete All {bulkPreview.count} Events</span>
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#556575]">
                Nothing to delete for {bulkPreview.month}.
              </p>
            )}
          </div>
        )}
      </section>

      {/* FULL EVENTS DATASET CRUD TABLE */}
      <section className="rounded-2xl border border-[#dce3ea] bg-white shadow-2xs overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#eef2f6] p-4">
          <label className="flex h-9 flex-1 min-w-[200px] items-center gap-2 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-3 text-[#718094] focus-within:bg-white focus-within:border-[#2f6f96]">
            <Search className="size-3.5" />
            <input
              type="search"
              placeholder="Search by ID, title, venue, host..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-xs text-[#17324d] outline-none"
            />
          </label>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-2.5 text-xs text-[#17324d]"
          >
            <option>All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-2.5 text-xs text-[#17324d]"
          >
            <option value="all">All lifecycle states</option>
            <option value="published">Published</option>
            <option value="cancelled">Cancelled</option>
            <option value="draft">Draft</option>
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-2.5 text-xs text-[#17324d]"
          >
            <option value="all">All months</option>
            {Object.keys(stats?.months_by_start || {}).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f8fb] border-b border-[#dce3ea] text-[10px] font-bold uppercase tracking-wider text-[#556575]">
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-3">Schedule</th>
                <th className="py-3 px-3">Venue & Pin</th>
                <th className="py-3 px-3">Host</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Engagement</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#657384]">
                    <Loader2 className="size-5 animate-spin mx-auto mb-2 text-[#2f6f96]" />
                    Loading Firestore dataset...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#657384]">
                    No events match the current filters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => {
                  const st = getEventStatus(ev);
                  return (
                    <tr key={ev.id} className="hover:bg-[#fafcfe]">
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="flex items-center gap-2.5">
                          {ev.cover_image_url ? (
                            <img
                              src={ev.cover_image_url}
                              alt=""
                              className="size-9 shrink-0 rounded-lg object-cover border border-[#dce3ea]"
                            />
                          ) : (
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f2f8] text-[10px] font-bold text-[#2f6f96]">
                              {(ev.category || "E").slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#17324d] truncate">{ev.title}</p>
                            <p className="text-[10px] text-[#657384]">
                              {ev.category} · <span className="font-mono">{ev.id.slice(0, 8)}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#3e5368]">
                        <p className="font-medium">{formatEventDateTime(ev.start_at)}</p>
                        <p className="text-[10px] text-[#8996a3]">
                          Month: {ev.start_month || ev.start_at?.slice(0, 7)}
                        </p>
                      </td>
                      <td className="py-3 px-3 max-w-[200px]">
                        <p className="font-medium text-[#17324d] truncate">{ev.venue_name}</p>
                        {ev.location && (
                          <p className="text-[10px] font-mono text-[#8996a3]">
                            {Number(ev.location.lat).toFixed(4)}, {Number(ev.location.lng).toFixed(4)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <span className="font-medium text-[#17324d] truncate max-w-[110px]">
                            {ev.host_name || "Host"}
                          </span>
                          {ev.host_tier === "paid" && (
                            <Crown className="size-3 text-[#f4a340] shrink-0" />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border ${getStatusBadgeClasses(
                            st
                          )}`}
                        >
                          {getStatusLabel(ev)}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[11px] font-semibold text-[#556575]">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-0.5" title="Views">
                            <Eye className="size-3 text-[#2f6f96]" /> {ev.views_count || 0}
                          </span>
                          <span className="inline-flex items-center gap-0.5" title="Interested">
                            <Heart className="size-3 text-rose-500" /> {ev.interested_count || 0}
                          </span>
                          <span className="inline-flex items-center gap-0.5" title="Shares">
                            <Share2 className="size-3 text-[#f4a340]" /> {ev.shares_count || 0}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ea] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#17324d] hover:bg-[#e8f2f8] hover:border-[#2f6f96] cursor-pointer"
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSingle(ev)}
                            className="grid size-7 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            title="Delete event"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Admin Create / Edit Event Modal (hidden scrollbar) */}
      {editingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17324d]/55 backdrop-blur-xs p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingCrud) setEditingEvent(null);
          }}
        >
          <div className="no-scrollbar relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eef2f6] bg-white px-5 py-3.5">
              <h3 className="text-base font-bold text-[#17324d]">
                {editingEvent === "new" ? "Admin: Create Event" : "Admin: Edit Event"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="grid size-8 place-items-center rounded-lg text-[#657384] hover:bg-[#f3f8fb] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCrud} className="p-5 space-y-3.5 text-xs">
              {crudError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {crudError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#3e5368] mb-1">Title</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={crudForm.title}
                    onChange={(e) => setCrudForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Category</label>
                  <select
                    value={crudForm.category}
                    onChange={(e) => setCrudForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Starts At</label>
                  <input
                    type="datetime-local"
                    required
                    value={crudForm.start_at}
                    onChange={(e) => setCrudForm((f) => ({ ...f, start_at: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Ends At</label>
                  <input
                    type="datetime-local"
                    required
                    value={crudForm.end_at}
                    onChange={(e) => setCrudForm((f) => ({ ...f, end_at: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Venue Name</label>
                  <input
                    type="text"
                    required
                    value={crudForm.venue_name}
                    onChange={(e) => setCrudForm((f) => ({ ...f, venue_name: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Address</label>
                  <input
                    type="text"
                    value={crudForm.address_text}
                    onChange={(e) => setCrudForm((f) => ({ ...f, address_text: e.target.value }))}
                    className="w-full h-9 px-3 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={crudForm.lat}
                    onChange={(e) => setCrudForm((f) => ({ ...f, lat: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={crudForm.lng}
                    onChange={(e) => setCrudForm((f) => ({ ...f, lng: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Status</label>
                  <select
                    value={crudForm.status}
                    onChange={(e) => setCrudForm((f) => ({ ...f, status: e.target.value }))}
                    className="w-full h-9 px-2 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  >
                    <option value="published">Published</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#3e5368] mb-1">Visibility</label>
                  <select
                    value={crudForm.visibility}
                    onChange={(e) => setCrudForm((f) => ({ ...f, visibility: e.target.value }))}
                    className="w-full h-9 px-2 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#3e5368] mb-1">
                  Cover Image URL (ImageKit)
                </label>
                <input
                  type="url"
                  placeholder="https://ik.imagekit.io/..."
                  value={crudForm.cover_image_url}
                  onChange={(e) =>
                    setCrudForm((f) => ({ ...f, cover_image_url: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#3e5368] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={crudForm.description}
                  onChange={(e) => setCrudForm((f) => ({ ...f, description: e.target.value }))}
                  className="no-scrollbar w-full p-2.5 rounded-lg border border-[#dce3ea] bg-white text-[#17324d]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#eef2f6]">
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="rounded-lg border border-[#dce3ea] px-4 py-2 font-semibold text-[#556575] hover:bg-[#f6f8fb] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCrud}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2f6f96] px-4 py-2 font-bold text-white hover:bg-[#24577a] cursor-pointer disabled:opacity-50"
                >
                  {savingCrud && <Loader2 className="size-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
