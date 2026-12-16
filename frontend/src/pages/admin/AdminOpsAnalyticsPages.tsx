import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, MessageSquare, Plus, Save, Trash2, Upload } from "lucide-react";
import { api, getErrorMessage, resolveMediaUrl } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const fieldCls =
  "w-full h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";
const areaCls =
  "w-full p-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";

export const AdminSupportTicketsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});

  const { data } = useQuery({
    queryKey: ["admin-support-tickets"],
    queryFn: async () => (await api.get("/support/tickets/", { params: { page_size: 50 } })).data,
  });

  const tickets = data?.results || data || [];

  const handleReply = async (id: number) => {
    const txt = (replyTexts[id] || "").trim();
    if (!txt) return;
    await api.post(`/support/tickets/${id}/reply/`, { message: txt });
    setReplyTexts((p) => ({ ...p, [id]: "" }));
    queryClient.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    toast({ title: "Reply sent & learner notified", type: "success" });
  };

  const handleStatus = async (id: number, statusVal: string) => {
    await api.patch(`/support/tickets/${id}/update_status/`, { status: statusVal });
    queryClient.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    toast({ title: `Ticket marked ${statusVal}`, type: "success" });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / SUPPORT</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Support tickets</h1>
        <p className="text-sm text-[#625e77]">Respond to learner inquiries, manage priority, and resolve tickets</p>
      </div>
      <div className="space-y-4">
        {tickets.map((t: { id: number; ticket_number: string; subject: string; user_name: string; user_email: string; category: string; priority: string; status: string; messages: Array<{ id: number; sender_name: string; is_admin_reply: boolean; message: string; created_at: string }> }) => (
          <div key={t.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-[#562bd7] font-bold mr-2">{t.ticket_number}</span>
                <span className="text-base font-bold text-[#191631]">{t.subject}</span>
                <p className="text-xs text-[#625e77] mt-0.5">{t.user_name} ({t.user_email}) • {t.category}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={t.status}
                  onChange={(e) => handleStatus(t.id, e.target.value)}
                  className="h-9 px-2.5 rounded-[8px] border border-[#e6e2ee] text-xs font-semibold bg-white text-[#191631]"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
                <Badge variant={t.priority === "high" || t.priority === "urgent" ? "danger" : "neutral"}>{t.priority.toUpperCase()}</Badge>
              </div>
            </div>

            <div className="space-y-2 bg-[#faf9fd] p-3.5 rounded-[10px] border border-[#e6e2ee] max-h-52 overflow-y-auto">
              {t.messages.map((m) => (
                <div key={m.id} className={`p-3 rounded-[8px] text-xs ${m.is_admin_reply ? "bg-[#f1eaff] border border-[#ddd3f9] text-[#191631]" : "bg-white border border-[#e6e2ee] text-[#191631]"}`}>
                  <p className="font-bold mb-0.5">{m.sender_name} {m.is_admin_reply ? "(Studio Admin)" : ""}</p>
                  <p>{m.message}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={replyTexts[t.id] || ""}
                onChange={(e) => setReplyTexts((p) => ({ ...p, [t.id]: e.target.value }))}
                placeholder="Write admin response..."
                className="flex-1 h-10 px-3 rounded-[9px] border border-[#e6e2ee] text-sm text-[#191631]"
              />
              <Button size="sm" onClick={() => handleReply(t.id)}><MessageSquare className="h-3.5 w-3.5" /> Reply</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ------------------ REPORTS & ANALYTICS ------------------

const REPORT_TYPES = [
  { id: "revenue", label: "Revenue" },
  { id: "sales", label: "Sales" },
  { id: "learners", label: "Learners" },
  { id: "enrollments", label: "Enrollments" },
  { id: "courses", label: "Course Performance" },
  { id: "progress", label: "Learning Progress" },
  { id: "assessments", label: "Assessments" },
  { id: "certificates", label: "Certificates" },
  { id: "coupons", label: "Coupons" },
  { id: "refunds", label: "Refunds" },
];

export const AdminReportsPage: React.FC<{ defaultType?: string }> = ({ defaultType = "revenue" }) => {
  const [reportType, setReportType] = useState(defaultType);
  const [courseId, setCourseId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: coursesList } = useQuery({
    queryKey: ["admin-courses-report-select"],
    queryFn: async () => (await api.get("/admin/courses/", { params: { page_size: 100 } })).data.results as Course[],
  });

  const { data: reportData, isLoading } = useQuery({
    queryKey: ["admin-report", reportType, courseId, dateFrom, dateTo],
    queryFn: async () =>
      (await api.get(`/admin/reports/${reportType}/`, {
        params: {
          course_id: courseId || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        },
      })).data,
  });

  const rows: Array<Record<string, string | number>> = reportData?.rows || [];
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  const handleDownloadCsv = async () => {
    const res = await api.get(`/admin/reports/${reportType}/`, {
      params: { export: "csv", course_id: courseId || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}_report.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ANALYTICS</p>
          <h1 className="text-[32px] sm:text-[36px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Reports &amp; analytics</h1>
          <p className="text-sm text-[#625e77]">Interactive enterprise reports with date/course filters and CSV downloads</p>
        </div>
        <Button onClick={handleDownloadCsv}><Download className="h-4 w-4" /> Download CSV Report</Button>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            onClick={() => setReportType(rt.id)}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
              reportType === rt.id
                ? "bg-[#562bd7] text-white border-[#562bd7]"
                : "bg-white text-[#191631] border-[#e6e2ee] hover:bg-[#f1eaff] hover:text-[#562bd7]"
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Filter by Course</label>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs bg-white text-[#191631]">
            <option value="">All Courses</option>
            {(coursesList || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">From Date</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs text-[#191631]" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">To Date</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs text-[#191631]" />
        </div>
      </div>

      {/* Summary Cards */}
      {reportData?.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {Object.entries(reportData.summary).map(([k, v]) => (
            <div key={k} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
              <p className="text-[11px] uppercase tracking-[0.05em] text-[#625e77] font-bold">{k.replace(/_/g, " ")}</p>
              <p className="text-2xl font-bold text-[#191631] mt-1.5">{String(v)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Optional Chart for Revenue or Courses */}
      {rows.length > 0 && (reportType === "courses" || reportType === "revenue") && (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
                <XAxis dataKey={reportType === "courses" ? "Title" : "Order Number"} tick={{ fontSize: 10, fill: "#625e77" }} />
                <YAxis tick={{ fontSize: 11, fill: "#625e77" }} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }} />
                <Bar dataKey={reportType === "courses" ? "Enrollments" : "Total"} fill="#562bd7" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#625e77]">Loading report...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#625e77]">No records found for this report.</div>
        ) : (
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
                {headers.map((h) => <th key={h} className="py-3 px-4">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e2ee]">
              {rows.slice(0, 50).map((row, idx) => (
                <tr key={idx} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                  {headers.map((h) => <td key={h} className="py-3 px-4 text-[#191631]">{String(row[h])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ------------------ WEBSITE MANAGEMENT & PLATFORM SETTINGS (FOLIO 2:80) ------------------

export const AdminWebsiteSettingsPage: React.FC = () => {
  const { settings, faqs, refreshPlatform } = usePlatform();
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#562bd7");
  const [primaryHover, setPrimaryHover] = useState("#4620b8");
  const [announcementText, setAnnouncementText] = useState("");
  const [announcementActive, setAnnouncementActive] = useState(true);
  const [aboutUs, setAboutUs] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [terms, setTerms] = useState("");
  const [privacy, setPrivacy] = useState("");
  const [revokeOnRefund, setRevokeOnRefund] = useState(true);

  const [newFaqQ, setNewFaqQ] = useState("");
  const [newFaqA, setNewFaqA] = useState("");

  useEffect(() => {
    if (settings) {
      setCompanyName(settings.company_name);
      setTagline(settings.tagline);
      setLogoUrl(settings.logo_url || "");
      setPrimaryColor(settings.primary_color);
      setPrimaryHover(settings.primary_hover_color);
      setAnnouncementText(settings.announcement_text);
      setAnnouncementActive(settings.announcement_active);
      setAboutUs(settings.about_us);
      setContactEmail(settings.contact_email);
      setContactPhone(settings.contact_phone);
      setTerms(settings.terms_and_conditions);
      setPrivacy(settings.privacy_policy);
      setRevokeOnRefund(settings.revoke_access_on_refund);
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch("/admin/settings/", {
        company_name: companyName,
        tagline,
        logo_url: logoUrl,
        primary_color: primaryColor,
        primary_hover_color: primaryHover,
        announcement_text: announcementText,
        announcement_active: announcementActive,
        about_us: aboutUs,
        contact_email: contactEmail,
        contact_phone: contactPhone,
        terms_and_conditions: terms,
        privacy_policy: privacy,
        revoke_access_on_refund: revokeOnRefund,
      });
      refreshPlatform();
      toast({ title: "Website & Platform Settings Saved", description: "Public website updated immediately.", type: "success" });
    } catch (err) {
      toast({ title: "Save failed", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("file_type", "image");
    fd.append("title", "Company Logo");
    const res = await api.post("/admin/media/", fd, { headers: { "Content-Type": "multipart/form-data" } });
    setLogoUrl(res.data.file_url);
    toast({ title: "Logo uploaded — click Save Settings to apply", type: "info" });
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaqQ.trim() || !newFaqA.trim()) return;
    await api.post("/admin/faqs/", { question: newFaqQ, answer: newFaqA, is_active: true, order: faqs.length + 1 });
    setNewFaqQ("");
    setNewFaqA("");
    refreshPlatform();
    toast({ title: "FAQ added", type: "success" });
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / WORKSPACE</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Workspace settings</h1>
        <p className="text-sm text-[#625e77]">Configure branding, colors, announcements, legal policies, and FAQs reflected on the public site</p>
      </div>

      <form onSubmit={handleSave} className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-6">
        <div className="space-y-4">
          <h2 className="text-base font-bold text-[#191631]">Branding &amp; Theme</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Company / Platform Name</label>
              <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={fieldCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Tagline</label>
              <input type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} className={fieldCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Primary Brand Color</label>
              <div className="flex gap-2">
                <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-10 w-12 rounded-[8px] border border-[#e6e2ee] bg-white" />
                <input type="text" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className={`${fieldCls} flex-1 font-mono`} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Primary Hover Color</label>
              <div className="flex gap-2">
                <input type="color" value={primaryHover} onChange={(e) => setPrimaryHover(e.target.value)} className="h-10 w-12 rounded-[8px] border border-[#e6e2ee] bg-white" />
                <input type="text" value={primaryHover} onChange={(e) => setPrimaryHover(e.target.value)} className={`${fieldCls} flex-1 font-mono`} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            {logoUrl && <img src={resolveMediaUrl(logoUrl)} alt="Logo" className="h-10 w-auto border border-[#e6e2ee] rounded-[8px] p-1" />}
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] border border-[#e6e2ee] text-xs font-semibold text-[#191631] cursor-pointer hover:bg-[#faf9fd]">
              <Upload className="h-3.5 w-3.5 text-[#562bd7]" /> Upload Custom Logo
              <input type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
            </label>
            {logoUrl && <Button type="button" size="sm" variant="ghost" onClick={() => setLogoUrl("")}>Reset Default Icon</Button>}
          </div>
        </div>

        <div className="pt-5 border-t border-[#e6e2ee] space-y-3">
          <h2 className="text-base font-bold text-[#191631]">Promotional Announcement Bar</h2>
          <label className="flex items-center gap-2 text-sm text-[#191631]">
            <input type="checkbox" checked={announcementActive} onChange={(e) => setAnnouncementActive(e.target.checked)} className="accent-[#562bd7]" />
            Show promotional announcement bar on public website
          </label>
          <input type="text" value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} className={fieldCls} />
        </div>

        <div className="pt-5 border-t border-[#e6e2ee] space-y-3">
          <h2 className="text-base font-bold text-[#191631]">Company Info &amp; Policies</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Contact Email" className={fieldCls} />
            <input type="text" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Contact Phone" className={fieldCls} />
          </div>
          <textarea rows={3} value={aboutUs} onChange={(e) => setAboutUs(e.target.value)} placeholder="About Us" className={areaCls} />
          <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Terms & Conditions" className={areaCls} />
          <textarea rows={2} value={privacy} onChange={(e) => setPrivacy(e.target.value)} placeholder="Privacy Policy" className={areaCls} />
          <label className="flex items-center gap-2 text-sm text-[#191631]">
            <input type="checkbox" checked={revokeOnRefund} onChange={(e) => setRevokeOnRefund(e.target.checked)} className="accent-[#562bd7]" />
            Automatically revoke course access when refund is approved
          </label>
        </div>

        <Button type="submit" size="lg"><Save className="h-4 w-4" /> Save Workspace Settings</Button>
      </form>

      {/* FAQs CRUD */}
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#191631]">Manage Homepage FAQs</h2>
        <form onSubmit={handleAddFaq} className="space-y-3">
          <input type="text" required value={newFaqQ} onChange={(e) => setNewFaqQ(e.target.value)} placeholder="FAQ Question" className={fieldCls} />
          <textarea required rows={2} value={newFaqA} onChange={(e) => setNewFaqA(e.target.value)} placeholder="FAQ Answer" className={areaCls} />
          <Button type="submit" size="sm"><Plus className="h-4 w-4" /> Add FAQ</Button>
        </form>
        <div className="divide-y divide-[#e6e2ee]">
          {faqs.map((f) => (
            <div key={f.id} className="py-3.5 flex justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#191631]">{f.question}</p>
                <p className="text-xs text-[#625e77] mt-0.5">{f.answer}</p>
              </div>
              <button
                onClick={async () => {
                  await api.delete(`/admin/faqs/${f.id}/`);
                  refreshPlatform();
                }}
                className="text-red-500 hover:text-red-700 shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ------------------ AUDIT LOGS ------------------

export const AdminAuditLogsPage: React.FC = () => {
  const [search, setSearch] = useState("");
  const { data } = useQuery({
    queryKey: ["admin-audit-logs", search],
    queryFn: async () => (await api.get("/admin/audit-logs/", { params: { search: search || undefined, page_size: 50 } })).data,
  });

  const logs = data?.results || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / AUDIT</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Administrative audit logs</h1>
          <p className="text-sm text-[#625e77]">Immutable record of Super Admin actions across courses, refunds, learners, and settings</p>
        </div>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actions or entities..." className="h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] w-full sm:w-64 focus:outline-none focus:border-[#562bd7]" />
      </div>
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Timestamp</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Entity</th>
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-5">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {logs.map((l: { id: number; action: string; entity_type: string; entity_label: string; user_email: string; ip_address: string; created_at: string }, idx: number) => (
              <tr key={l.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3 px-5 text-[#625e77]">{new Date(l.created_at).toLocaleString()}</td>
                <td className="py-3 px-4"><Badge variant="default">{l.action}</Badge></td>
                <td className="py-3 px-4 font-semibold text-[#191631]">{l.entity_type}: {l.entity_label}</td>
                <td className="py-3 px-4 text-[#191631]">{l.user_email}</td>
                <td className="py-3 px-5 font-mono text-[#625e77]">{l.ip_address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
