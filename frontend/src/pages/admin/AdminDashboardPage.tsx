import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  DollarSign,
  FileEdit,
  Globe,
  MessageSquareWarning,
  Plus,
  RefreshCcw,
  ShoppingBag,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { Order } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const PIE_COLORS = ["#562bd7", "#7c5cf0", "#9c82f7", "#3b82f6", "#176348", "#d97706", "#c47144", "#625e77"];

export const AdminDashboardPage: React.FC = () => {
  const [range, setRange] = useState("30d");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-dashboard", range],
    queryFn: async () => (await api.get("/admin/dashboard/", { params: { range } })).data,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 rounded-[12px] bg-[#e6e2ee]/60 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-[12px] bg-[#e6e2ee]/50 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-[14px] bg-[#e6e2ee]/50 animate-pulse" />
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};

  const primaryCards = [
    {
      eyebrow: "REVENUE (DEMO)",
      value: `$${Number(kpis.demo_revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      delta: `${kpis.total_orders ?? 0} total orders`,
      deltaPositive: true,
      icon: DollarSign,
    },
    {
      eyebrow: "ACTIVE LEARNERS",
      value: (kpis.total_learners ?? 0).toLocaleString(),
      delta: `${kpis.total_enrollments ?? 0} course enrollments`,
      deltaPositive: true,
      icon: Users,
    },
    {
      eyebrow: "PUBLISHED COURSES",
      value: kpis.published_courses ?? 0,
      delta: `${kpis.draft_courses ?? 0} drafts in studio`,
      deltaPositive: true,
      icon: BookOpen,
    },
    {
      eyebrow: "AVG COMPLETION",
      value: `${kpis.completion_rate ?? 0}%`,
      delta: `${kpis.certificates_issued ?? 0} certificates issued`,
      deltaPositive: true,
      icon: Award,
    },
  ];

  const secondaryMetrics = [
    { label: "Total Courses", value: kpis.total_courses ?? 0, icon: BookOpen },
    { label: "Draft Courses", value: kpis.draft_courses ?? 0, icon: FileEdit },
    { label: "Enrollments", value: kpis.total_enrollments ?? 0, icon: CheckCircle2 },
    { label: "Total Orders", value: kpis.total_orders ?? 0, icon: ShoppingBag },
    { label: "Certificates", value: kpis.certificates_issued ?? 0, icon: Award },
    { label: "Pending Refunds", value: kpis.pending_refunds ?? 0, icon: RefreshCcw, warn: (kpis.pending_refunds ?? 0) > 0 },
    { label: "Open Tickets", value: kpis.open_tickets ?? 0, icon: MessageSquareWarning, warn: (kpis.open_tickets ?? 0) > 0 },
  ];

  const topCourses: Array<{ name: string; enrollments: number }> = charts.course_popularity || [];

  return (
    <div className="space-y-6">
      {/* Page Header matching Figma 2:50 */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / OVERVIEW</p>
          <h1 className="text-[32px] sm:text-[38px] font-bold tracking-[-0.03em] text-[#191631] leading-tight mt-1">
            Overview
          </h1>
          <p className="text-[14px] text-[#625e77] mt-1">
            Live enterprise metrics across enrollment, demonstration revenue, and completion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="h-9 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-xs font-semibold text-[#191631] focus:outline-none focus:border-[#562bd7]"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
          <Link to="/admin/refunds">
            <Button size="sm" variant="outline"><RefreshCcw className="h-3.5 w-3.5" /> Refunds</Button>
          </Link>
          <Link to="/admin/reports">
            <Button size="sm" variant="outline"><BarChart3 className="h-3.5 w-3.5" /> Reports</Button>
          </Link>
          <Link to="/admin/website">
            <Button size="sm" variant="outline"><Globe className="h-3.5 w-3.5" /> Website</Button>
          </Link>
          <Link to="/admin/courses/new">
            <Button size="sm"><Plus className="h-3.5 w-3.5" /> New course</Button>
          </Link>
        </div>
      </div>

      {/* 4 Primary Hero KPI Cards matching Figma 2:50 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {primaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.eyebrow} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#625e77]">{c.eyebrow}</span>
                <span className="h-7 w-7 rounded-[7px] bg-[#f1eaff] text-[#562bd7] flex items-center justify-center">
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="text-[28px] font-bold tracking-[-0.02em] text-[#191631] mt-2">{c.value}</p>
              <p className="text-xs font-medium text-[#176348] mt-1">{c.delta}</p>
            </div>
          );
        })}
      </div>

      {/* Compact Secondary KPI Strip (all 11 metrics preserved) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {secondaryMetrics.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="rounded-[10px] border border-[#e6e2ee] bg-white px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-[#625e77] truncate">{m.label}</p>
                <p className={`text-base font-bold ${m.warn ? "text-[#b45309]" : "text-[#191631]"}`}>{m.value}</p>
              </div>
              <Icon className={`h-4 w-4 shrink-0 ${m.warn ? "text-[#b45309]" : "text-[#562bd7]/70"}`} />
            </div>
          );
        })}
      </div>

      {/* Main Split Row: Revenue Performance + Top Courses (Figma 2:50) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-[14px] border border-[#e6e2ee] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[18px] font-bold text-[#191631]">Revenue performance</h2>
              <p className="text-xs text-[#625e77] mt-0.5">Daily simulated order revenue ($) for selected window</p>
            </div>
            <Link to="/admin/analytics/revenue" className="text-xs font-semibold text-[#562bd7] hover:underline">
              Full revenue analytics →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.revenue_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#625e77" }} axisLine={{ stroke: "#e6e2ee" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#625e77" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }}
                  formatter={(v: unknown) => [`$${Number(v).toFixed(2)}`, "Revenue"]}
                />
                <Bar dataKey="revenue" radius={[5, 5, 0, 0]}>
                  {(charts.revenue_trend || []).map((_: unknown, idx: number, arr: unknown[]) => (
                    <Cell key={idx} fill={idx === arr.length - 1 ? "#562bd7" : "#c9b8f7"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-bold text-[#191631]">Top courses</h2>
              <Link to="/admin/courses" className="text-xs font-semibold text-[#562bd7] hover:underline">All courses</Link>
            </div>
            <div className="divide-y divide-[#e6e2ee]">
              {topCourses.slice(0, 5).map((c, idx) => (
                <div key={c.name} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-bold text-[#562bd7] bg-[#f1eaff] w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#191631] truncate">{c.name}</p>
                      <p className="text-xs text-[#625e77]">{c.enrollments} enrollments</p>
                    </div>
                  </div>
                </div>
              ))}
              {topCourses.length === 0 && <p className="text-xs text-[#625e77] py-4">No enrollment data yet.</p>}
            </div>
          </div>
          <Link to="/admin/analytics/courses" className="mt-4 text-xs font-semibold text-[#562bd7] hover:underline">
            Explore course analytics →
          </Link>
        </div>
      </div>

      {/* Secondary Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5">
          <h2 className="text-sm font-bold text-[#191631]">Enrollment Growth</h2>
          <p className="text-xs text-[#625e77] mb-4">New learner enrollments over time</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.enrollment_growth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#625e77" }} />
                <YAxis tick={{ fontSize: 10, fill: "#625e77" }} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }} />
                <Area type="monotone" dataKey="enrollments" stroke="#562bd7" fill="#eee7fe" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5">
          <h2 className="text-sm font-bold text-[#191631]">Category Distribution</h2>
          <p className="text-xs text-[#625e77] mb-4">Published courses per category</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.category_distribution || []} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={76} paddingAngle={2}>
                  {(charts.category_distribution || []).map((_: unknown, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5">
          <h2 className="text-sm font-bold text-[#191631]">Learning Engagement</h2>
          <p className="text-xs text-[#625e77] mb-4">Study minutes recorded daily</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.learning_engagement || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#625e77" }} />
                <YAxis tick={{ fontSize: 10, fill: "#625e77" }} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#e6e2ee", fontSize: 12 }} />
                <Bar dataKey="minutes" fill="#176348" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Orders Table (Figma 2:50) */}
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e6e2ee] flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-[#191631]">Recent orders</h2>
            <p className="text-xs text-[#625e77]">Latest simulated marketplace checkouts</p>
          </div>
          <Link to="/admin/orders" className="text-xs font-semibold text-[#562bd7] hover:underline">View all orders →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#f1eff7] text-[#625e77] text-[11px] font-semibold uppercase tracking-[0.04em]">
                <th className="py-3 px-6">Order</th>
                <th className="py-3 px-4">Learner</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e2ee]">
              {(data?.recent_transactions || []).map((o: Order, idx: number) => (
                <tr key={o.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                  <td className="py-3.5 px-6 font-mono text-xs font-semibold text-[#191631]">{o.order_number}</td>
                  <td className="py-3.5 px-4 text-sm text-[#191631] font-medium">{o.billing_name}</td>
                  <td className="py-3.5 px-4 text-sm font-bold text-[#191631]">${o.total_amount}</td>
                  <td className="py-3.5 px-6">
                    <Badge variant={o.status === "completed" ? "success" : "warning"}>
                      {o.status === "completed" ? "Paid" : o.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registrations & Audit Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-base font-bold text-[#191631]">Recent Learner Registrations</h3>
            <Link to="/admin/learners" className="text-xs font-semibold text-[#562bd7] hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-[#e6e2ee]">
            {(data?.recent_learners || []).map((u: { id: number; full_name: string; email: string; organization: string }) => (
              <div key={u.id} className="py-3 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#191631]">{u.full_name}</p>
                  <p className="text-[#625e77] truncate">{u.email}{u.organization ? ` • ${u.organization}` : ""}</p>
                </div>
                <Badge variant="default">Learner</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-base font-bold text-[#191631]">Recent Admin Activity</h3>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#562bd7] hover:underline">Audit Logs</Link>
          </div>
          <div className="divide-y divide-[#e6e2ee]">
            {(data?.recent_activities || []).map((a: { id: number; action: string; entity_label: string; user_email: string; created_at: string }) => (
              <div key={a.id} className="py-3 text-xs">
                <p className="font-bold text-[#191631]">{a.action}</p>
                <p className="text-[#625e77] truncate">{a.entity_label} • {a.user_email}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
