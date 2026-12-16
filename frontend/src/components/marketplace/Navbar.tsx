import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  ChevronRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";
import { Category } from "@/types";
import { Button } from "@/components/ui/Button";

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { settings, categories } = usePlatform();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [activeParentCat, setActiveParentCat] = useState<Category | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const exploreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
      if (exploreRef.current && !exploreRef.current.contains(e.target as Node)) {
        setExploreOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const { data: suggestions } = useQuery({
    queryKey: ["search-suggestions", searchQuery],
    queryFn: async () => (await api.get("/courses/suggestions/", { params: { q: searchQuery } })).data,
    enabled: suggestionsOpen,
  });

  const { data: cartData } = useQuery({
    queryKey: ["cart"],
    queryFn: async () => (await api.get("/cart/")).data,
    enabled: isAuthenticated,
  });

  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications/")).data,
    enabled: isAuthenticated,
  });

  const { data: wishlistCourses } = useQuery({
    queryKey: ["wishlist"],
    queryFn: async () => (await api.get("/learner/wishlist/")).data,
    enabled: isAuthenticated,
  });

  const unreadCount = (notifications || []).filter((n: { is_read: boolean }) => !n.is_read).length;
  const cartCount = cartData?.item_count || 0;
  const wishlistCount = (wishlistCourses || []).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestionsOpen(false);
    navigate(`/courses${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ""}`);
  };

  const handleMarkAllRead = async () => {
    await api.post("/notifications/mark_all_read/");
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const companyName = settings?.company_name || "folio.";

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#e6e2ee]">
      {settings?.announcement_active && !announcementDismissed && (
        <div className="bg-[#562bd7] text-white text-xs sm:text-sm py-2 px-4 flex items-center justify-center relative">
          <Link to={settings.announcement_link || "/courses"} className="font-medium hover:underline text-center pr-6">
            {settings.announcement_text}
          </Link>
          <button
            onClick={() => setAnnouncementDismissed(true)}
            className="absolute right-3 p-1 text-white/80 hover:text-white"
            aria-label="Dismiss announcement"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-3 sm:px-8 lg:px-[64px] h-[74px] flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="lg:hidden p-2 rounded-[8px] text-[#191631] hover:bg-[#faf9fd]"
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        {/* Folio Brand Mark */}
        <Link to="/" className="flex items-center gap-[8px] shrink-0">
          {settings?.logo_url ? (
            <img src={resolveMediaUrl(settings.logo_url)} alt={companyName} className="h-8 w-auto object-contain" />
          ) : (
            <div className="bg-[#562bd7] flex items-center justify-center px-[7px] py-[7px] rounded-[7px] shrink-0">
              <span className="font-bold leading-[21px] text-[16px] text-white">◈</span>
            </div>
          )}
          <span className="font-bold leading-[35px] text-[#191631] text-[27px] tracking-tight">{companyName}</span>
        </Link>

        {/* Explore courses dropdown */}
        <div ref={exploreRef} className="relative hidden lg:block shrink-0">
          <button
            onClick={() => {
              setExploreOpen(!exploreOpen);
              if (!activeParentCat && categories.length > 0) setActiveParentCat(categories[0]);
            }}
            className="flex items-center justify-center p-[9px] rounded-[9px] text-[14px] font-semibold leading-[18px] text-[#191631] hover:text-[#562bd7] hover:bg-[#faf9fd] transition-colors"
          >
            Explore courses
          </button>
          {exploreOpen && (
            <div className="absolute left-0 top-full mt-2 w-[560px] bg-white border border-[#e6e2ee] rounded-[14px] shadow-xl flex overflow-hidden z-50">
              <div className="w-1/2 border-r border-[#e6e2ee] py-2 max-h-[420px] overflow-y-auto">
                <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#625e77]">
                  Categories
                </div>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onMouseEnter={() => setActiveParentCat(cat)}
                    onClick={() => {
                      setExploreOpen(false);
                      navigate(`/courses?category=${cat.slug}`);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-2 text-sm text-left transition-colors ${
                      activeParentCat?.id === cat.id
                        ? "bg-[#f1eaff] text-[#562bd7] font-semibold"
                        : "text-[#191631] hover:bg-[#faf9fd]"
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#625e77]" />
                  </button>
                ))}
              </div>
              <div className="w-1/2 py-2 bg-[#faf9fd] max-h-[420px] overflow-y-auto">
                <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#625e77]">
                  {activeParentCat?.name || "Subtopics"}
                </div>
                {(activeParentCat?.subcategories || []).map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => {
                      setExploreOpen(false);
                      navigate(`/courses?category=${sub.slug}`);
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-[#191631] hover:bg-white hover:text-[#562bd7]"
                  >
                    {sub.name}
                  </button>
                ))}
                {activeParentCat && (
                  <button
                    onClick={() => {
                      setExploreOpen(false);
                      navigate(`/courses?category=${activeParentCat.slug}`);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#562bd7] hover:underline mt-2"
                  >
                    View all {activeParentCat.name} courses →
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Search courses */}
        <div ref={searchRef} className="relative hidden md:block flex-1 min-w-0">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="h-4 w-4 text-[#625e77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSuggestionsOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSuggestionsOpen(true);
              }}
              placeholder="Search skills, courses and topics"
              className="w-full h-[42px] pl-10 pr-4 rounded-[8px] bg-[#faf9fd] text-[14px] text-[#191631] placeholder:text-[#625e77] border border-transparent focus:bg-white focus:outline-none focus:border-[#562bd7]"
            />
          </form>

          {suggestionsOpen && suggestions && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[#e6e2ee] rounded-[12px] shadow-xl z-50 overflow-hidden">
              {suggestions.categories?.length > 0 && (
                <div className="p-2.5 border-b border-[#e6e2ee]">
                  <p className="px-2 py-1 text-[11px] font-bold uppercase text-[#625e77]">Categories</p>
                  <div className="flex flex-wrap gap-1.5 px-2 py-1">
                    {suggestions.categories.map((cat: { id: number; name: string; slug: string }) => (
                      <button
                        key={cat.id}
                        onClick={() => {
                          setSuggestionsOpen(false);
                          navigate(`/courses?category=${cat.slug}`);
                        }}
                        className="text-xs px-2.5 py-1 rounded-[6px] bg-[#f1eaff] text-[#562bd7] font-semibold hover:bg-[#e5d9ff]"
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="py-1">
                <p className="px-4 py-1 text-[11px] font-bold uppercase text-[#625e77]">Courses</p>
                {suggestions.courses?.length > 0 ? (
                  suggestions.courses.map((c: { id: number; title: string; slug: string; price: string }) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSuggestionsOpen(false);
                        navigate(`/courses/${c.slug}`);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#faf9fd] text-left"
                    >
                      <span className="text-sm font-semibold text-[#191631] truncate">{c.title}</span>
                      <span className="text-xs font-bold text-[#562bd7] shrink-0">${c.price}</span>
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-3 text-sm text-[#625e77]">No matching courses found.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Nav Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {isAuthenticated && (
            <Link
              to="/learner/my-learning"
              className="hidden md:inline-flex p-[9px] rounded-[9px] text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] hover:bg-[#faf9fd]"
            >
              My learning
            </Link>
          )}

          {isAuthenticated && user?.role === "SUPER_ADMIN" && (
            <Link to="/admin/dashboard" className="hidden lg:inline-flex">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Button>
            </Link>
          )}

          {isAuthenticated && (
            <Link
              to="/learner/wishlist"
              className="relative p-2 rounded-[9px] text-[#191631] hover:bg-[#faf9fd] hover:text-[#562bd7]"
              title="Saved courses"
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#562bd7] text-white text-[10px] font-bold flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </Link>
          )}

          <Link
            to="/cart"
            className="relative p-[9px] rounded-[9px] text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] hover:bg-[#faf9fd] flex items-center gap-1.5"
          >
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-[5px] bg-[#f1eaff] text-[#562bd7] text-[11px] font-bold">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuthenticated && (
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-[9px] text-[#191631] hover:bg-[#faf9fd] hover:text-[#562bd7]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 h-3.5 min-w-3.5 px-1 rounded-full bg-[#562bd7] text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#e6e2ee] rounded-[12px] shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#e6e2ee]">
                    <span className="text-sm font-bold text-[#191631]">Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllRead} className="text-xs font-semibold text-[#562bd7] hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#e6e2ee]">
                    {(notifications || []).length === 0 ? (
                      <p className="p-4 text-xs text-[#625e77] text-center">No notifications yet.</p>
                    ) : (
                      (notifications || []).slice(0, 8).map((n: { id: number; title: string; message: string; is_read: boolean; link: string }) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.is_read) {
                              await api.post(`/notifications/${n.id}/mark_read/`);
                              queryClient.invalidateQueries({ queryKey: ["notifications"] });
                            }
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#faf9fd] ${!n.is_read ? "bg-[#f1eaff]/40" : ""}`}
                        >
                          <p className="text-xs font-semibold text-[#191631]">{n.title}</p>
                          <p className="text-xs text-[#625e77] mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {!isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/login"
                className="p-[9px] rounded-[9px] text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] hover:bg-[#faf9fd]"
              >
                Sign in
              </Link>
              <Link to="/register">
                <Button size="lg" className="h-[44px] px-[14px]">Get started</Button>
              </Link>
            </div>
          ) : (
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                }}
                className="bg-[#f1eaff] text-[#562bd7] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-[8px] text-[13px] sm:text-[14px] font-semibold hover:bg-[#e5d9ff] transition-colors flex items-center gap-1.5 shrink-0"
                aria-label="User menu"
              >
                <span className="sm:hidden h-6 w-6 rounded-full bg-[#562bd7] text-white text-xs font-bold flex items-center justify-center">
                  {(user?.first_name?.[0] || user?.full_name?.[0] || "A").toUpperCase()}
                </span>
                <span className="hidden sm:inline">{user?.full_name || "Account"}</span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-60 bg-white border border-[#e6e2ee] rounded-[12px] shadow-xl z-50 py-2">
                  <div className="px-4 py-2 border-b border-[#e6e2ee]">
                    <p className="text-sm font-bold text-[#191631] truncate">{user?.full_name}</p>
                    <p className="text-xs text-[#625e77] truncate">{user?.email}</p>
                  </div>
                  {user?.role === "SUPER_ADMIN" && (
                    <Link
                      to="/admin/dashboard"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#191631] hover:bg-[#f1eaff] hover:text-[#562bd7]"
                    >
                      <ShieldCheck className="h-4 w-4" /> Super Admin Portal
                    </Link>
                  )}
                  <Link
                    to="/learner/dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#191631] hover:bg-[#f1eaff] hover:text-[#562bd7]"
                  >
                    <LayoutDashboard className="h-4 w-4" /> Learner Dashboard
                  </Link>
                  <Link
                    to="/learner/my-learning"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#191631] hover:bg-[#f1eaff] hover:text-[#562bd7]"
                  >
                    <BookOpen className="h-4 w-4" /> My Learning
                  </Link>
                  <Link
                    to="/learner/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#191631] hover:bg-[#f1eaff] hover:text-[#562bd7]"
                  >
                    <UserIcon className="h-4 w-4" /> Account &amp; Orders
                  </Link>
                  <div className="border-t border-[#e6e2ee] mt-1 pt-1">
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        logout();
                        navigate("/");
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#e6e2ee] bg-white px-4 py-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {!isAuthenticated ? (
              <>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                  <Button variant="outline" className="w-full">Sign in</Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                  <Button className="w-full">Get started</Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/learner/my-learning" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                  <Button variant="secondary" className="w-full">My learning</Button>
                </Link>
                {user?.role === "SUPER_ADMIN" && (
                  <Link to="/admin/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                    <Button className="w-full">Super Admin</Button>
                  </Link>
                )}
              </>
            )}
          </div>
          <div className="pt-2 border-t border-[#e6e2ee]">
            <p className="text-xs font-bold uppercase text-[#625e77] mb-2">Explore Topics</p>
            <div className="grid grid-cols-2 gap-1.5">
              {categories.slice(0, 10).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/courses?category=${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs py-1.5 px-2.5 rounded-[6px] bg-[#f1eaff] text-[#562bd7] font-semibold truncate"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
