import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Eye, PlusCircle, Search, ShieldOff, UserCheck, UserX } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { Course, User } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";

const fieldCls =
  "h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";

export const AdminLearnersPage: React.FC = () => {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [selectedLearnerId, setSelectedLearnerId] = useState<number | null>(null);
  const [manualCourseId, setManualCourseId] = useState<number | "">("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data } = useQuery({
    queryKey: ["admin-learners", search, activeFilter],
    queryFn: async () =>
      (await api.get("/admin/learners/", { params: { search: search || undefined, is_active: activeFilter || undefined, page_size: 50 } })).data,
  });

  const { data: learnerDetail, refetch: refetchDetail } = useQuery({
    queryKey: ["admin-learner-detail", selectedLearnerId],
    queryFn: async () => (await api.get(`/admin/learners/${selectedLearnerId}/`)).data,
    enabled: !!selectedLearnerId,
  });

  const { data: coursesList } = useQuery({
    queryKey: ["admin-courses-all-select"],
    queryFn: async () => (await api.get("/admin/courses/", { params: { page_size: 100 } })).data.results as Course[],
  });

  const learners: User[] = data?.results || [];

  const handleToggleActive = async (id: number) => {
    await api.post(`/admin/learners/${id}/toggle_active/`);
    queryClient.invalidateQueries({ queryKey: ["admin-learners"] });
    toast({ title: "Learner account status updated", type: "success" });
  };

  const handleManualEnroll = async () => {
    if (!selectedLearnerId || !manualCourseId) return;
    try {
      await api.post(`/admin/learners/${selectedLearnerId}/enroll/`, { course_id: manualCourseId });
      refetchDetail();
      toast({ title: "Learner enrolled successfully", type: "success" });
    } catch (err) {
      toast({ title: "Enrollment failed", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleRevoke = async (courseId: number) => {
    if (!selectedLearnerId) return;
    await api.post(`/admin/learners/${selectedLearnerId}/revoke_enrollment/`, { course_id: courseId });
    refetchDetail();
    toast({ title: "Course access revoked", type: "info" });
  };

  const handleExportCsv = async () => {
    const res = await api.get("/admin/learners/export/", { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "learners_export.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / LEARNERS</p>
          <h1 className="text-[32px] sm:text-[36px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Learners</h1>
          <p className="text-sm text-[#625e77]">Manage learner accounts, manual enrollments, course access, and records</p>
        </div>
        <Button variant="outline" onClick={handleExportCsv}>
          <Download className="h-4 w-4" /> Export Learners CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, organization..." className={`${fieldCls} w-full pl-9`} />
        </div>
        <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} className={fieldCls}>
          <option value="">All Accounts</option>
          <option value="true">Active Only</option>
          <option value="false">Deactivated</option>
        </select>
      </div>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Learner</th>
              <th className="py-3 px-4">Organization</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Joined</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {learners.map((u, idx) => (
              <tr key={u.id} className={`${idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"} hover:bg-[#f1eaff]/30`}>
                <td className="py-3.5 px-5">
                  <div className="flex items-center gap-3">
                    <span className="h-8 w-8 rounded-full bg-[#f1eaff] text-[#562bd7] text-xs font-bold flex items-center justify-center shrink-0">
                      {(u.first_name?.[0] || u.full_name?.[0] || "L").toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-[#191631]">{u.full_name}</p>
                      <p className="text-xs text-[#625e77]">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#625e77] font-medium">{u.organization || "-"}</td>
                <td className="py-3.5 px-4">
                  <Badge variant={u.is_active ? "success" : "danger"}>{u.is_active ? "Active" : "Deactivated"}</Badge>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#625e77]">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="py-3.5 px-5">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedLearnerId(u.id)}>
                      <Eye className="h-3.5 w-3.5" /> View Profile
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggleActive(u.id)}>
                      {u.is_active ? <UserX className="h-4 w-4 text-red-600" /> : <UserCheck className="h-4 w-4 text-[#176348]" />}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!selectedLearnerId}
        onClose={() => setSelectedLearnerId(null)}
        title={learnerDetail?.learner?.full_name || "Learner Profile"}
        subtitle={learnerDetail?.learner?.email}
        maxWidth="max-w-3xl"
      >
        {learnerDetail && (
          <div className="space-y-5 text-sm">
            <div className="rounded-[12px] bg-[#faf9fd] border border-[#e6e2ee] p-4 flex flex-wrap items-center gap-3">
              <select
                value={manualCourseId}
                onChange={(e) => setManualCourseId(Number(e.target.value))}
                className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-xs text-[#191631]"
              >
                <option value="">Select course for manual enrollment...</option>
                {(coursesList || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <Button size="sm" onClick={handleManualEnroll}>
                <PlusCircle className="h-3.5 w-3.5" /> Grant Access
              </Button>
            </div>

            <div>
              <h4 className="font-bold text-[#191631] mb-2">Enrolled Courses ({learnerDetail.enrollments.length})</h4>
              <div className="divide-y divide-[#e6e2ee] border border-[#e6e2ee] rounded-[12px]">
                {learnerDetail.enrollments.map((e: { id: number; course_id: number; course_title: string; status: string; progress_pct: number }) => (
                  <div key={e.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#191631]">{e.course_title}</p>
                      <p className="text-[#625e77]">Progress: {Math.round(e.progress_pct)}% • Status: {e.status}</p>
                    </div>
                    {e.status !== "revoked" && (
                      <Button size="sm" variant="outline" onClick={() => handleRevoke(e.course_id)}>
                        <ShieldOff className="h-3.5 w-3.5 text-red-600" /> Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="font-bold text-[#191631] mb-2">Orders ({learnerDetail.orders.length})</h4>
                <div className="space-y-1.5 text-xs">
                  {learnerDetail.orders.map((o: { id: number; order_number: string; total_amount: string; status: string }) => (
                    <div key={o.id} className="p-2.5 rounded-[8px] border border-[#e6e2ee] flex justify-between">
                      <span className="font-mono font-semibold text-[#191631]">{o.order_number}</span>
                      <span>${o.total_amount} ({o.status})</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="font-bold text-[#191631] mb-2">Assessments ({learnerDetail.quiz_attempts.length})</h4>
                <div className="space-y-1.5 text-xs">
                  {learnerDetail.quiz_attempts.map((a: { id: number; quiz_title: string; percentage: number; passed: boolean }) => (
                    <div key={a.id} className="p-2.5 rounded-[8px] border border-[#e6e2ee] flex justify-between">
                      <span className="truncate pr-2 text-[#191631]">{a.quiz_title}</span>
                      <Badge variant={a.passed ? "success" : "danger"}>{a.percentage}%</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const AdminEnrollmentsProgressPage: React.FC<{ mode: "enrollments" | "progress" }> = ({ mode }) => {
  const { data } = useQuery({
    queryKey: ["admin-report-enrollments"],
    queryFn: async () => (await api.get("/admin/reports/enrollments/")).data,
  });

  const rows = data?.rows || [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / PROGRESS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">
          {mode === "enrollments" ? "All enrollments" : "Learner progress tracking"}
        </h1>
        <p className="text-sm text-[#625e77]">
          Total Enrollments: {data?.summary?.total_enrollments ?? 0} • Average Progress: {data?.summary?.avg_progress_pct ?? 0}%
        </p>
      </div>
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Learner</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Progress</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5">Enrolled Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {rows.map((r: Record<string, string | number>, idx: number) => (
              <tr key={idx} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5">
                  <p className="font-bold text-[#191631]">{r.Learner}</p>
                  <p className="text-xs text-[#625e77]">{r.Email}</p>
                </td>
                <td className="py-3.5 px-4 text-xs font-medium text-[#191631]">{r.Course}</td>
                <td className="py-3.5 px-4 w-44">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-[#f1eff7] rounded-full overflow-hidden">
                      <div className="h-full bg-[#562bd7]" style={{ width: `${Math.min(100, Number(r["Progress %"]))}%` }} />
                    </div>
                    <span className="text-xs font-bold text-[#191631]">{Math.round(Number(r["Progress %"]))}%</span>
                  </div>
                </td>
                <td className="py-3.5 px-4"><Badge variant={r.Status === "completed" ? "success" : "default"}>{String(r.Status).toUpperCase()}</Badge></td>
                <td className="py-3.5 px-5 text-xs text-[#625e77]">{r.Enrolled}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminAttendancePage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ["admin-attendance"],
    queryFn: async () => (await api.get("/admin/attendance/")).data,
  });

  const summary = data?.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ENGAGEMENT</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Attendance &amp; learning activity</h1>
        <p className="text-sm text-[#625e77]">Real-time lesson access, watch duration, and study sessions from the platform</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#625e77]">Learning Sessions</p>
          <p className="text-2xl font-bold text-[#191631] mt-1.5">{summary.total_sessions ?? 0}</p>
        </div>
        <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#625e77]">Watch Hours</p>
          <p className="text-2xl font-bold text-[#191631] mt-1.5">{summary.total_watch_hours ?? 0}h</p>
        </div>
        <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#625e77]">Active Learners</p>
          <p className="text-2xl font-bold text-[#191631] mt-1.5">{summary.active_learners ?? 0}</p>
        </div>
        <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#625e77]">Lessons Completed</p>
          <p className="text-2xl font-bold text-[#191631] mt-1.5">{summary.completed_lessons ?? 0}</p>
        </div>
      </div>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6">
        <h2 className="text-base font-bold text-[#191631] mb-4">Daily Learning Activity (Minutes)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.daily_trend || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#625e77" }} />
              <YAxis tick={{ fontSize: 11, fill: "#625e77" }} />
              <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }} />
              <Bar dataKey="minutes" fill="#562bd7" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Learner</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Activity</th>
              <th className="py-3 px-4">Duration</th>
              <th className="py-3 px-5">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {(data?.recent_activities || []).map((a: { id: number; user_name: string; user_email: string; course_title: string; activity_type: string; duration_seconds: number; created_at: string }, idx: number) => (
              <tr key={a.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3 px-5 text-xs">
                  <p className="font-bold text-[#191631]">{a.user_name}</p>
                  <p className="text-[#625e77]">{a.user_email}</p>
                </td>
                <td className="py-3 px-4 text-xs text-[#191631]">{a.course_title}</td>
                <td className="py-3 px-4"><Badge variant="neutral">{a.activity_type}</Badge></td>
                <td className="py-3 px-4 text-xs font-semibold text-[#191631]">{Math.round(a.duration_seconds / 60)}m</td>
                <td className="py-3 px-5 text-xs text-[#625e77]">{new Date(a.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
