import React, { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FolderTree,
  Globe,
  HelpCircle,
  History,
  Image,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareWarning,
  Percent,
  PieChart,
  PlusCircle,
  RefreshCcw,
  Search,
  Settings,
  ShoppingBag,
  Star,
  TrendingUp,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";

const ADMIN_GROUPS = [
  {
    title: "Workspace",
    items: [{ label: "Overview", to: "/admin/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Course Management",
    items: [
      { label: "Courses", to: "/admin/courses", icon: BookOpen },
      { label: "New Course", to: "/admin/courses/new", icon: PlusCircle },
      { label: "Categories", to: "/admin/categories", icon: FolderTree },
      { label: "Curriculum Builder", to: "/admin/curriculum", icon: Layers },
      { label: "Media Library", to: "/admin/media", icon: Image },
    ],
  },
  {
    title: "Learner Management",
    items: [
      { label: "Learners", to: "/admin/learners", icon: Users },
      { label: "Enrollments", to: "/admin/enrollments", icon: ListChecks },
      { label: "Attendance", to: "/admin/attendance", icon: Activity },
      { label: "Learning Progress", to: "/admin/progress", icon: TrendingUp },
    ],
  },
  {
    title: "Sales & Finance",
    items: [
      { label: "Orders", to: "/admin/orders", icon: ShoppingBag },
      { label: "Payments", to: "/admin/payments", icon: CreditCard },
      { label: "Refunds", to: "/admin/refunds", icon: RefreshCcw },
      { label: "Coupons & Offers", to: "/admin/coupons", icon: Percent },
    ],
  },
  {
    title: "Learning Management",
    items: [
      { label: "Assessments", to: "/admin/assessments", icon: ClipboardCheck },
      { label: "Question Bank", to: "/admin/question-bank", icon: HelpCircle },
      { label: "Assignments", to: "/admin/assignments", icon: FileCheck2 },
      { label: "Certificates", to: "/admin/certificates", icon: Award },
      { label: "Reviews & Ratings", to: "/admin/reviews", icon: Star },
    ],
  },
  {
    title: "Communication",
    items: [
      { label: "Notifications", to: "/admin/notifications", icon: Bell },
      { label: "Support Tickets", to: "/admin/support", icon: MessageSquareWarning },
    ],
  },
  {
    title: "Analytics",
    items: [
      { label: "Reports", to: "/admin/reports", icon: BarChart3 },
      { label: "Revenue Analytics", to: "/admin/analytics/revenue", icon: TrendingUp },
      { label: "Course Analytics", to: "/admin/analytics/courses", icon: PieChart },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Website Management", to: "/admin/website", icon: Globe },
      { label: "Platform Settings", to: "/admin/settings", icon: Settings },
      { label: "Audit Logs", to: "/admin/audit-logs", icon: History },
      { label: "My Profile", to: "/admin/profile", icon: UserIcon },
    ],
  },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { settings } = usePlatform();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
  });

  const unreadCount = (notifications || []).filter((n: { is_read: boolean }) => !n.is_read).length;

  const breadcrumbs = location.pathname
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, " "));

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    navigate(`/admin/courses?q=${encodeURIComponent(globalSearch.trim())}`);
  };

  const brandName = settings?.company_name || "folio.";

  const SidebarBody = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex flex-col h-full bg-[#241a38] text-[#e3d9f0] border-r border-[#33264c]">
      <div className="h-[68px] px-4 border-b border-[#33264c] flex items-center justify-between">
        {(!collapsed || isMobile) ? (
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#cebce8]">Folio Studio</p>
            <p className="text-xs font-semibold text-white truncate">Super Admin workspace</p>
          </div>
        ) : (
          <span className="h-6 w-6 rounded-[5px] bg-[#562bd7] text-white text-[11px] font-bold flex items-center justify-center mx-auto">
            ◈
          </span>
        )}
        {isMobile ? (
          <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded text-[#cebce8] hover:text-white hover:bg-[#493269]/60">
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded hover:bg-[#493269]/60 text-[#cebce8] hover:text-white transition-colors"
            aria-label="Collapse sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_GROUPS.map((grp) => (
          <div key={grp.title}>
            {(!collapsed || isMobile) && (
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#cebce8]/80">
                {grp.title}
              </p>
            )}
            <div className="space-y-0.5">
              {grp.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/admin/courses" || item.to === "/admin/dashboard"}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-[7px] text-[13px] font-medium transition-colors ${
                        isActive
                          ? "bg-[#493269] text-white font-semibold"
                          : "text-[#e3d9f0] hover:bg-[#493269]/50 hover:text-white"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#33264c]">
        <button
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[7px] text-xs font-semibold text-[#fca5a5] hover:bg-red-500/15 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f9f9fc] flex flex-col">
      {/* Top Studio Header Bar matching Figma 2:50 */}
      <header className="h-[68px] bg-white border-b border-[#e6e2ee] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-40">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-[8px] text-[#191631] hover:bg-[#f1eaff]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/admin/dashboard" className="flex items-center gap-2.5 shrink-0">
            <span className="h-7 w-7 rounded-[5px] bg-[#562bd7] text-white text-[12px] font-bold flex items-center justify-center">
              ◈
            </span>
            <span className="text-[22px] sm:text-[24px] font-bold tracking-[-0.04em] text-[#191631] leading-none">
              {brandName}
            </span>
            <span className="bg-[#f1eaff] text-[#562bd7] text-[10px] font-bold uppercase tracking-[0.06em] px-2 py-1 rounded-[5px]">
              ADMIN
            </span>
          </Link>

          <span className="hidden md:inline-block h-5 w-px bg-[#e6e2ee] mx-1" />

          <div className="hidden md:flex items-center gap-1.5 text-[13px] font-semibold text-[#625e77] capitalize truncate">
            <span>Folio Studio</span>
            {breadcrumbs.slice(1).map((b, i) => (
              <React.Fragment key={i}>
                <span>/</span>
                <span className={i === breadcrumbs.length - 2 ? "text-[#191631] font-semibold" : ""}>{b}</span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <form onSubmit={handleGlobalSearch} className="hidden xl:block relative w-72">
          <Search className="h-3.5 w-3.5 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search courses or learners..."
            className="w-full h-9 pl-8 pr-3 rounded-[8px] border border-[#e6e2ee] bg-[#faf9fd] text-xs text-[#191631] placeholder:text-[#625e77] focus:bg-white focus:outline-none focus:border-[#562bd7]"
          />
        </form>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1 bg-[#f1eaff] text-[#562bd7] hover:bg-[#eee7fe] rounded-[8px] px-3.5 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap"
          >
            Open marketplace <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <div className="relative">
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-[8px] hover:bg-[#f1eaff] text-[#191631] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#562bd7] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#e6e2ee] rounded-[12px] shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-[#e6e2ee] flex justify-between items-center">
                  <span className="text-xs font-bold text-[#191631]">Notifications</span>
                  <button
                    onClick={async () => {
                      await api.post("/notifications/mark_all_read/");
                      queryClient.invalidateQueries({ queryKey: ["notifications"] });
                    }}
                    className="text-xs text-[#562bd7] font-semibold hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-[#e6e2ee]">
                  {(notifications || []).length === 0 ? (
                    <p className="p-4 text-xs text-[#625e77] text-center">No notifications yet.</p>
                  ) : (
                    (notifications || []).slice(0, 6).map((n: { id: number; title: string; message: string; link: string }) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.link) navigate(n.link);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#faf9fc]"
                      >
                        <p className="text-xs font-bold text-[#191631]">{n.title}</p>
                        <p className="text-[11px] text-[#625e77] line-clamp-2">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/admin/profile"
            className="flex items-center gap-2 bg-[#f1eaff] text-[#562bd7] px-2.5 py-1.5 rounded-[7px] hover:bg-[#eee7fe] transition-colors"
          >
            <span className="h-5 w-5 rounded-[4px] bg-[#562bd7] text-white text-[10px] font-bold flex items-center justify-center">
              {(user?.first_name?.[0] || "A").toUpperCase()}
            </span>
            <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-[0.04em]">
              {user?.first_name || "Admin"} · Super Admin
            </span>
          </Link>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <aside className={`hidden lg:block shrink-0 sticky top-[68px] h-[calc(100vh-68px)] transition-all ${collapsed ? "w-16" : "w-[228px]"}`}>
          <SidebarBody />
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 lg:hidden flex">
            <div className="w-[240px] h-full">
              <SidebarBody isMobile />
            </div>
            <div className="flex-1" onClick={() => setMobileOpen(false)} />
          </div>
        )}

        <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-9 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
