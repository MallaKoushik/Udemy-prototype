import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Bell,
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  Heart,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { api, getErrorMessage, resolveApiUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Certificate, Course, Order } from "@/types";
import { formatSeconds } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CourseCard } from "@/components/marketplace/CourseCard";

export const LearnerWishlistPage: React.FC = () => {
  const { data: courses, isLoading } = useQuery<Course[]>({
    queryKey: ["wishlist"],
    queryFn: async () => (await api.get("/learner/wishlist/")).data,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / SAVED</p>
        <h1 className="text-[34px] sm:text-[43px] font-bold tracking-[-0.04em] text-[#191631]">Saved courses</h1>
        <p className="text-[16px] text-[#625e77]">Courses bookmarked for your upcoming learning sprints.</p>
      </div>
      {isLoading ? (
        <div className="h-48 bg-white border border-[#e6e2ee] rounded-[14px] animate-pulse" />
      ) : (courses || []).length === 0 ? (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center space-y-3">
          <Heart className="h-10 w-10 text-[#625e77] mx-auto" />
          <p className="text-base font-bold text-[#191631]">No saved courses yet</p>
          <Link to="/courses" className="inline-block"><Button>Explore catalog →</Button></Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[18px]">
          {(courses || []).map((c) => <CourseCard key={c.id} course={c} />)}
        </div>
      )}
    </div>
  );
};

export const LearnerProgressPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: enrollments } = useQuery({
    queryKey: ["learner-enrollments", "all"],
    queryFn: async () => (await api.get("/learner/enrollments/")).data,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / PROGRESS</p>
        <h1 className="text-[34px] sm:text-[43px] font-bold tracking-[-0.04em] text-[#191631]">Learning progress</h1>
        <p className="text-[16px] text-[#625e77]">Detailed completion metrics across every enrolled course.</p>
      </div>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white divide-y divide-[#e6e2ee]">
        {(enrollments || []).map((e: { id: number; status: string; progress_pct: number; last_accessed_at: string | null; course: Course }) => (
          <div key={e.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#191631] truncate">{e.course.title}</p>
              <p className="text-xs text-[#625e77]">
                {e.last_accessed_at ? `Last active ${new Date(e.last_accessed_at).toLocaleDateString()}` : "Not started yet"}
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className="w-40">
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-[#625e77]">{e.status === "completed" ? "Completed" : "In progress"}</span>
                  <span className="text-[#191631]">{Math.round(e.progress_pct)}%</span>
                </div>
                <div className="h-[6px] bg-[#f1eaff] rounded-[5px] overflow-hidden">
                  <div className="h-full bg-[#562bd7] rounded-[5px]" style={{ width: `${Math.min(100, e.progress_pct)}%` }} />
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/learn/${e.course.slug}`)}>
                Open
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const LearnerNotesBookmarksPage: React.FC = () => {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { data: notes } = useQuery({
    queryKey: ["learner-notes", search],
    queryFn: async () => (await api.get("/learner/notes/", { params: { q: search } })).data,
  });

  const { data: bookmarks } = useQuery({
    queryKey: ["learner-bookmarks"],
    queryFn: async () => (await api.get("/learner/bookmarks/")).data,
  });

  const handleDeleteNote = async (id: number) => {
    await api.delete(`/learner/notes/${id}/`);
    queryClient.invalidateQueries({ queryKey: ["learner-notes"] });
    toast({ title: "Note deleted", type: "info" });
  };

  const handleRemoveBookmark = async (lessonId: number) => {
    await api.post("/learner/bookmarks/", { lesson_id: lessonId });
    queryClient.invalidateQueries({ queryKey: ["learner-bookmarks"] });
    toast({ title: "Bookmark removed", type: "info" });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / NOTES</p>
          <h1 className="text-[34px] sm:text-[43px] font-bold tracking-[-0.04em] text-[#191631]">Notes &amp; bookmarks</h1>
          <p className="text-[16px] text-[#625e77]">Search timestamped video notes and jump straight back into bookmarked lessons.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved notes..."
            className="w-full h-10 pl-9 pr-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#191631]">Saved Timestamped Notes</h2>
          {(notes || []).length === 0 ? (
            <p className="text-sm text-[#625e77]">No notes found.</p>
          ) : (
            (notes || []).map((n: { id: number; course_slug: string; course_title: string; lesson_title: string; content: string; timestamp_seconds: number }) => (
              <div key={n.id} className="rounded-[10px] border border-[#e6e2ee] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => navigate(`/learn/${n.course_slug}`)}
                    className="text-xs font-bold text-[#562bd7] hover:underline text-left"
                  >
                    <span className="px-2 py-0.5 rounded-[5px] bg-[#f1eaff] mr-2">{formatSeconds(n.timestamp_seconds)}</span>
                    {n.course_title} — {n.lesson_title}
                  </button>
                  <button onClick={() => handleDeleteNote(n.id)} className="text-[#625e77] hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm text-[#191631]">{n.content}</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#191631]">Bookmarked Lessons</h2>
          {(bookmarks || []).length === 0 ? (
            <p className="text-sm text-[#625e77]">No bookmarked lessons yet.</p>
          ) : (
            (bookmarks || []).map((b: { id: number; lesson: number; course_slug: string; course_title: string; lesson_title: string }) => (
              <div key={b.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-[#e6e2ee] p-3">
                <button
                  onClick={() => navigate(`/learn/${b.course_slug}`)}
                  className="flex items-center gap-2 text-left min-w-0"
                >
                  <Bookmark className="h-4 w-4 text-[#562bd7] fill-[#562bd7] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#191631] truncate">{b.lesson_title}</p>
                    <p className="text-[11px] text-[#625e77] truncate">{b.course_title}</p>
                  </div>
                </button>
                <button onClick={() => handleRemoveBookmark(b.lesson)} className="text-[#625e77] hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* Certificates Page (Matches Figma 2:41 & 3:2053) */
export const LearnerCertificatesPage: React.FC = () => {
  const { settings } = usePlatform();
  const { data: certs, isLoading } = useQuery<Certificate[]>({
    queryKey: ["learner-certificates"],
    queryFn: async () => (await api.get("/learner/certificates/")).data,
  });

  const studioLabel = (settings?.company_name || "FOLIO STUDIO").toUpperCase();

  return (
    <div className="space-y-[24px]">
      <div className="space-y-[7px]">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / ACHIEVEMENTS</p>
        <h1 className="text-[34px] sm:text-[43px] font-bold leading-[1.12] tracking-[-0.04em] text-[#191631]">
          Certificates
        </h1>
        <p className="text-[16px] text-[#625e77]">A record of the skills you’ve put into practice.</p>
      </div>

      {isLoading ? (
        <div className="h-48 bg-white border border-[#e6e2ee] rounded-[14px] animate-pulse" />
      ) : (certs || []).length === 0 ? (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center space-y-3">
          <Award className="h-10 w-10 text-[#625e77] mx-auto" />
          <p className="text-base font-bold text-[#191631]">No certificates earned yet</p>
          <p className="text-sm text-[#625e77]">Complete required lessons and pass the course knowledge check to earn a certificate.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
          {(certs || []).map((c) => (
            <div key={c.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-[22px] space-y-[16px]">
              <div className="rounded-[9px] bg-[#eee7fe] p-[24px] sm:p-[28px] space-y-[14px]">
                <span className="inline-flex items-center rounded-[6px] bg-[#f1eaff] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#562bd7]">
                  ◈ &nbsp;{studioLabel}
                </span>
                <h2 className="text-[24px] sm:text-[25px] font-bold leading-[34px] text-[#191631]">
                  Certificate of completion
                </h2>
                <p className="text-[14px] text-[#625e77]">Awarded to {c.learner_name}</p>
                <p className="text-[19px] font-bold leading-[26px] text-[#191631]">{c.course_title}</p>
                <p className="text-[12px] font-semibold text-[#625e77]">
                  {new Date(c.issued_at).toLocaleDateString()} &nbsp;·&nbsp; {c.certificate_id}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className={`text-[14px] font-semibold ${c.is_revoked ? "text-red-600" : "text-[#16563d]"}`}>
                  {c.is_revoked ? "Certificate revoked" : "Verified completion"}
                </span>
                <div className="flex items-center gap-2">
                  <a href={resolveApiUrl(`/api/certificates/${c.certificate_id}/pdf/`)} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="secondary">
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                  </a>
                  <Link to={`/verify-certificate?id=${c.certificate_id}`}>
                    <Button size="sm" variant="outline">
                      <ExternalLink className="h-3.5 w-3.5" /> Verify
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const LearnerPurchasesPage: React.FC = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data: orders, isLoading } = useQuery<Order[]>({
    queryKey: ["learner-orders"],
    queryFn: async () => (await api.get("/learner/orders/")).data,
  });

  const handleDownloadReceipt = async (orderId: number, orderNumber: string) => {
    const res = await api.get(`/learner/orders/${orderId}/receipt/`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `receipt-${orderNumber}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleRequestRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder || !refundReason.trim()) return;
    setSubmitting(true);
    try {
      await api.post("/learner/refunds/", { order_id: refundOrder.id, reason: refundReason.trim() });
      toast({ title: "Refund Requested", description: "Your request has been sent to the Super Admin.", type: "success" });
      setRefundOrder(null);
      setRefundReason("");
      queryClient.invalidateQueries({ queryKey: ["learner-orders"] });
    } catch (err) {
      toast({ title: "Refund Error", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / BILLING</p>
        <h1 className="text-[34px] sm:text-[43px] font-bold tracking-[-0.04em] text-[#191631]">Account &amp; orders</h1>
        <p className="text-[16px] text-[#625e77]">View simulated orders, download PDF receipts, or submit refund requests.</p>
      </div>

      {isLoading ? (
        <div className="h-48 bg-white border border-[#e6e2ee] rounded-[14px] animate-pulse" />
      ) : (orders || []).length === 0 ? (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center space-y-3">
          <Receipt className="h-10 w-10 text-[#625e77] mx-auto" />
          <p className="text-base font-bold text-[#191631]">No orders yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {(orders || []).map((o) => (
            <div key={o.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e2ee] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#191631]">{o.order_number}</span>
                    <Badge variant={o.status === "completed" ? "success" : o.status === "refunded" ? "warning" : "danger"}>
                      {o.status.toUpperCase()}
                    </Badge>
                    {o.has_pending_refund && <Badge variant="warning">Refund Pending</Badge>}
                  </div>
                  <p className="text-xs text-[#625e77] mt-0.5">
                    {new Date(o.created_at).toLocaleString()} · Txn:{" "}
                    <span className="font-mono">{o.payments[0]?.transaction_ref || "N/A"}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-[#191631]">${o.total_amount}</p>
                  {parseFloat(o.discount_amount) > 0 && (
                    <p className="text-xs text-[#176348]">Saved ${o.discount_amount}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                {o.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="text-[#191631]">{item.course_title}</span>
                    <span className="font-semibold">${item.price_paid}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button size="sm" variant="secondary" onClick={() => handleDownloadReceipt(o.id, o.order_number)}>
                  <Download className="h-4 w-4" /> Download demo receipt
                </Button>
                {o.status === "completed" && !o.has_pending_refund && (
                  <Button size="sm" variant="outline" onClick={() => setRefundOrder(o)}>
                    <RefreshCcw className="h-4 w-4" /> Request refund
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!refundOrder}
        onClose={() => setRefundOrder(null)}
        title={`Request Refund — ${refundOrder?.order_number}`}
        subtitle="Submit a simulated refund request for Super Admin review"
      >
        <form onSubmit={handleRequestRefund} className="space-y-4">
          <p className="text-xs text-[#625e77]">
            Amount eligible: <strong>${refundOrder?.total_amount}</strong>
          </p>
          <textarea
            required
            rows={3}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Reason for requesting a refund..."
            className="w-full p-3 rounded-[8px] border border-[#e6e2ee] text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRefundOrder(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit refund request"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const LearnerNotificationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
  });

  const handleMarkAll = async () => {
    await api.post("/notifications/mark_all_read/");
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">WORKSPACE / ALERTS</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631]">Notifications</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={handleMarkAll}>Mark all as read</Button>
      </div>
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white divide-y divide-[#e6e2ee]">
        {(notifications || []).length === 0 ? (
          <p className="p-8 text-center text-sm text-[#625e77]">No notifications.</p>
        ) : (
          (notifications || []).map((n: { id: number; title: string; message: string; is_read: boolean; created_at: string; link: string }) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${!n.is_read ? "bg-[#f1eaff]/40" : ""}`}>
              <div className="flex items-start gap-3">
                <Bell className="h-4 w-4 text-[#562bd7] mt-1 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-[#191631]">{n.title}</p>
                  <p className="text-xs text-[#625e77] mt-0.5">{n.message}</p>
                  <p className="text-[11px] text-[#625e77]/70 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              </div>
              {n.link && <Link to={n.link}><Button size="sm" variant="outline">View</Button></Link>}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const LearnerSupportPage: React.FC = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newOpen, setNewOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("General");
  const [priority, setPriority] = useState("medium");
  const [message, setMessage] = useState("");
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});

  const { data: ticketsData } = useQuery({
    queryKey: ["support-tickets"],
    queryFn: async () => (await api.get("/support/tickets/")).data,
  });

  const tickets = ticketsData?.results || ticketsData || [];

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/support/tickets/", { subject, category, priority, message });
      setSubject("");
      setMessage("");
      setNewOpen(false);
      queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
      toast({ title: "Support Ticket Created", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleReply = async (ticketId: number) => {
    const txt = (replyTexts[ticketId] || "").trim();
    if (!txt) return;
    await api.post(`/support/tickets/${ticketId}/reply/`, { message: txt });
    setReplyTexts((p) => ({ ...p, [ticketId]: "" }));
    queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
    toast({ title: "Reply sent", type: "success" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / HELP</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631]">Support helpdesk</h1>
        </div>
        <Button onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> New support ticket</Button>
      </div>

      <div className="space-y-4">
        {tickets.length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-10 text-center text-sm text-[#625e77]">No support tickets yet.</div>
        ) : (
          tickets.map((t: { id: number; ticket_number: string; subject: string; category: string; priority: string; status: string; messages: Array<{ id: number; sender_name: string; is_admin_reply: boolean; message: string; created_at: string }> }) => (
            <div key={t.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#625e77] mr-2">{t.ticket_number}</span>
                  <span className="text-base font-bold text-[#191631]">{t.subject}</span>
                </div>
                <div className="flex gap-2">
                  <Badge variant="neutral">{t.category}</Badge>
                  <Badge variant={t.status === "resolved" ? "success" : "warning"}>{t.status.replace("_", " ").toUpperCase()}</Badge>
                </div>
              </div>

              <div className="space-y-2 bg-[#faf9fd] rounded-[10px] p-3.5 max-h-60 overflow-y-auto">
                {t.messages.map((m) => (
                  <div key={m.id} className={`p-2.5 rounded-[8px] text-xs ${m.is_admin_reply ? "bg-[#f1eaff]" : "bg-white border border-[#e6e2ee]"}`}>
                    <div className="flex justify-between font-semibold mb-1">
                      <span className="text-[#191631]">{m.sender_name} {m.is_admin_reply ? "(Support Admin)" : ""}</span>
                      <span className="text-[#625e77]">{new Date(m.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-[#191631]">{m.message}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyTexts[t.id] || ""}
                  onChange={(e) => setReplyTexts((p) => ({ ...p, [t.id]: e.target.value }))}
                  placeholder="Write a reply..."
                  className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-sm"
                />
                <Button size="sm" onClick={() => handleReply(t.id)}>
                  <MessageSquare className="h-3.5 w-3.5" /> Reply
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Create Support Ticket">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#625e77] mb-1">Subject</label>
            <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm bg-white">
                <option>General</option>
                <option>Course Access</option>
                <option>Billing &amp; Refunds</option>
                <option>Certificates</option>
                <option>Assessments</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#625e77] mb-1">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm bg-white">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#625e77] mb-1">Message</label>
            <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full p-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const LearnerProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState(user?.first_name || "");
  const [lastName, setLastName] = useState(user?.last_name || "");
  const [headline, setHeadline] = useState(user?.headline || "");
  const [organization, setOrganization] = useState(user?.organization || "");
  const [jobTitle, setJobTitle] = useState(user?.job_title || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [prefs, setPrefs] = useState<Record<string, boolean>>(
    user?.notification_preferences || { course_updates: true, promotions: true, support_replies: true, certificate_alerts: true }
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch("/auth/me/", {
        first_name: firstName,
        last_name: lastName,
        headline,
        organization,
        job_title: jobTitle,
        bio,
        notification_preferences: prefs,
      });
      await refreshUser();
      toast({ title: "Profile updated", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      await api.post("/auth/me/avatar/", fd, { headers: { "Content-Type": "multipart/form-data" } });
      await refreshUser();
      toast({ title: "Profile image updated", type: "success" });
    } catch (err) {
      toast({ title: "Upload failed", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/change-password/", { current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      toast({ title: "Password changed successfully", type: "success" });
    } catch (err) {
      toast({ title: "Password error", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">ACCOUNT / SETTINGS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631]">Profile &amp; settings</h1>
        <p className="text-sm text-[#625e77]">Manage your account details, avatar, password, and notification preferences.</p>
      </div>

      <form onSubmit={handleSaveProfile} className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-5">
        <div className="flex items-center gap-4">
          {user?.avatar_url ? (
            <img src={resolveMediaUrl(user.avatar_url)} alt="" className="h-16 w-16 rounded-full object-cover border border-[#e6e2ee]" />
          ) : (
            <div className="h-16 w-16 rounded-full bg-[#562bd7] text-white text-xl font-bold flex items-center justify-center">
              {(user?.first_name?.[0] || "U").toUpperCase()}
            </div>
          )}
          <div>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#f1eaff] text-[#562bd7] text-xs font-semibold cursor-pointer hover:bg-[#e5d9ff]">
              <Upload className="h-3.5 w-3.5" /> Upload Profile Image
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
            <p className="text-[11px] text-[#625e77] mt-1">
              Status: {user?.is_email_verified ? "Verified Account" : "Email Unverified"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#191631] mb-1">First name</label>
            <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#191631] mb-1">Last name</label>
            <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#191631] mb-1">Organization</label>
            <input type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#191631] mb-1">Job title</label>
            <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#191631] mb-1">Headline</label>
          <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#191631] mb-1">Bio</label>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
        </div>

        <div className="pt-2 border-t border-[#e6e2ee] space-y-2">
          <p className="text-xs font-bold uppercase text-[#625e77]">Notification Preferences</p>
          {Object.entries(prefs).map(([key, val]) => (
            <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={!!val}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="accent-[#562bd7]"
              />
              <span className="capitalize">{key.replace(/_/g, " ")}</span>
            </label>
          ))}
        </div>

        <Button type="submit"><CheckCircle2 className="h-4 w-4" /> Save profile changes</Button>
      </form>

      <form onSubmit={handleChangePassword} className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#191631]">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 6 chars)" className="h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
        </div>
        <Button type="submit" variant="secondary">Update password</Button>
      </form>
    </div>
  );
};
