import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";

export const Footer: React.FC = () => {
  const { settings, demoMode } = usePlatform();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post("/public/newsletter/", { email: email.trim() });
      toast({ title: "Newsletter", description: res.data.detail, type: "success" });
      setEmail("");
    } catch (err) {
      toast({ title: "Subscription failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const companyName = settings?.company_name || "folio.";
  const tagline = settings?.tagline || "The skills studio";

  return (
    <footer className="bg-[#24134d] text-[#dad0f6]">
      {/* Primary Figma Footer Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[28px] py-[28px] flex flex-col sm:flex-row items-center justify-between gap-4">
        <Link to="/" className="font-bold text-[17px] leading-[22px] text-white whitespace-nowrap">
          {companyName} &nbsp;/&nbsp; {tagline}
        </Link>

        <p className="text-[13px] leading-[17px] text-[#dad0f6] text-center">
          Built by Folio Studio &nbsp;·&nbsp; © {new Date().getFullYear()} {companyName}
        </p>

        {demoMode ? (
          <Link
            to="/admin/login"
            className="text-[13px] font-semibold leading-[17px] text-[#dad0f6] hover:text-white px-2 py-2 whitespace-nowrap"
          >
            Super Admin demo ↗
          </Link>
        ) : (
          <Link
            to="/about"
            className="text-[13px] font-semibold leading-[17px] text-[#dad0f6] hover:text-white px-2 py-2 whitespace-nowrap"
          >
            Enterprise learning ↗
          </Link>
        )}
      </div>

      {/* Subtle Utility Links & Newsletter Strip */}
      <div className="border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[64px] py-4 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#dad0f6]/80">
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/courses" className="hover:text-white">Catalog</Link>
            <Link to="/about" className="hover:text-white">About</Link>
            <Link to="/verify-certificate" className="hover:text-white">Verify Certificate</Link>
            <Link to="/terms" className="hover:text-white">Terms</Link>
            <Link to="/privacy" className="hover:text-white">Privacy</Link>
            <Link to="/learner/support" className="hover:text-white">Support</Link>
          </div>

          <form onSubmit={handleSubscribe} className="flex items-center gap-2 w-full md:w-auto">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Subscribe for studio releases..."
              className="h-8 px-3 rounded-[7px] bg-white/10 border border-white/15 text-xs text-white placeholder:text-[#dad0f6]/60 focus:outline-none focus:border-white/40 flex-1 md:w-56"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-8 px-3 rounded-[7px] bg-[#562bd7] hover:bg-[#6a3df0] text-white text-xs font-semibold shrink-0"
            >
              {submitting ? "..." : "Subscribe"}
            </button>
          </form>
        </div>
      </div>
    </footer>
  );
};
