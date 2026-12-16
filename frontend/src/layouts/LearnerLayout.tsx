import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Award,
  Bell,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";

const PRIMARY_TABS = [
  { label: "My learning", to: "/learner/my-learning" },
  { label: "Saved courses", to: "/learner/wishlist" },
  { label: "Certificates", to: "/learner/certificates" },
];

const MORE_ITEMS = [
  { label: "Dashboard", to: "/learner/dashboard", icon: LayoutDashboard },
  { label: "Assessments", to: "/learner/assessments", icon: ClipboardCheck },
  { label: "Learning progress", to: "/learner/progress", icon: TrendingUp },
  { label: "Notes & bookmarks", to: "/learner/notes", icon: Bookmark },
  { label: "Account & orders", to: "/learner/purchases", icon: Receipt },
  { label: "Notifications", to: "/learner/notifications", icon: Bell },
  { label: "Support", to: "/learner/support", icon: HelpCircle },
  { label: "Profile & settings", to: "/learner/profile", icon: Settings },
];

export const LearnerLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { settings } = usePlatform();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const brandName = settings?.company_name || "folio.";

  return (
    <div className="min-h-screen bg-[#f9f9fc] flex flex-col">
      {/* Top Learner Navigation (Matches Figma 2:30 / 2:33 / 2:42) */}
      <header className="h-[72px] bg-white border-b border-[#e6e2ee] px-4 sm:px-8 lg:px-[54px] flex items-center gap-[14px] sticky top-0 z-40">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="lg:hidden p-2 rounded-[8px] text-[#191631] hover:bg-[#faf9fd]"
          aria-label="Toggle learner menu"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <Link to="/" className="flex items-center gap-[9px] shrink-0">
          <div className="bg-[#562bd7] flex items-center justify-center p-[7px] rounded-[6px]">
            <span className="font-bold text-[11px] leading-[15px] text-white">◈</span>
          </div>
          <span className="font-bold text-[26px] leading-[35px] text-[#191631]">{brandName}</span>
        </Link>

        <nav className="hidden lg:flex items-center gap-[6px] flex-1 min-w-0">
          {PRIMARY_TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `px-3.5 py-2.5 rounded-[8px] text-[14px] font-semibold leading-[19px] transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#f1eaff] text-[#562bd7]"
                    : "text-[#191631] hover:bg-[#faf9fd] hover:text-[#562bd7]"
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}

          {MORE_ITEMS.slice(0, 4).map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              className={({ isActive }) =>
                `hidden xl:inline-flex px-3 py-2.5 rounded-[8px] text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#f1eaff] text-[#562bd7]"
                    : "text-[#625e77] hover:bg-[#faf9fd] hover:text-[#191631]"
                }`
              }
            >
              {m.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <Link
            to="/courses"
            className="hidden sm:inline-flex items-center px-3 py-2 rounded-[8px] text-[14px] font-semibold text-[#191631] hover:bg-[#faf9fd] hover:text-[#562bd7]"
          >
            Explore marketplace &nbsp;↗
          </Link>

          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="bg-[#f1eaff] text-[#562bd7] px-3.5 py-2.5 rounded-[8px] text-[14px] font-semibold hover:bg-[#e5d9ff] transition-colors"
            >
              {user?.full_name || "Learner"}
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-60 bg-white border border-[#e6e2ee] rounded-[12px] shadow-xl z-50 py-2">
                <div className="px-4 py-2 border-b border-[#e6e2ee]">
                  <p className="text-sm font-bold text-[#191631] truncate">{user?.full_name}</p>
                  <p className="text-xs text-[#625e77] truncate">{user?.email}</p>
                </div>
                {MORE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#191631] hover:bg-[#f1eaff] hover:text-[#562bd7]"
                    >
                      <Icon className="h-3.5 w-3.5" /> {item.label}
                    </Link>
                  );
                })}
                {user?.role === "SUPER_ADMIN" && (
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#562bd7] hover:bg-[#f1eaff]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Super Admin Portal
                  </Link>
                )}
                <div className="border-t border-[#e6e2ee] mt-1 pt-1">
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                      navigate("/");
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Secondary Quick Sub-bar for Learner Workspace Modules */}
      <div className="bg-white/70 border-b border-[#e6e2ee] px-4 sm:px-8 lg:px-[104px] py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { label: "Overview", to: "/learner/dashboard", icon: LayoutDashboard },
          { label: "My learning", to: "/learner/my-learning", icon: BookOpen },
          { label: "Assessments", to: "/learner/assessments", icon: ClipboardCheck },
          { label: "Progress", to: "/learner/progress", icon: TrendingUp },
          { label: "Notes & bookmarks", to: "/learner/notes", icon: Bookmark },
          { label: "Certificates", to: "/learner/certificates", icon: Award },
          { label: "Account & orders", to: "/learner/purchases", icon: Receipt },
          { label: "Notifications", to: "/learner/notifications", icon: Bell },
          { label: "Support", to: "/learner/support", icon: HelpCircle },
          { label: "Settings", to: "/learner/profile", icon: Settings },
        ].map((sub) => {
          const Icon = sub.icon;
          return (
            <NavLink
              key={sub.to}
              to={sub.to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-semibold shrink-0 transition-colors ${
                  isActive
                    ? "bg-[#f1eaff] text-[#562bd7]"
                    : "text-[#625e77] hover:text-[#191631] hover:bg-white"
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{sub.label}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="lg:hidden bg-white border-b border-[#e6e2ee] px-4 py-3 space-y-1">
          {[...PRIMARY_TABS, ...MORE_ITEMS].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-[8px] text-sm font-semibold ${
                  isActive ? "bg-[#f1eaff] text-[#562bd7]" : "text-[#191631]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-[104px] pt-[38px] pb-[48px]">
        <Outlet />
      </main>
    </div>
  );
};
