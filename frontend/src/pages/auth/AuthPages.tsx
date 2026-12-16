import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, KeyRound } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { EditorialCourseCover } from "@/components/EditorialCourseCover";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  organization: z.string().optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const LoginPage: React.FC<{ isAdminPortal?: boolean }> = ({ isAdminPortal = false }) => {
  const { loginWithTokens, demoLogin } = useAuth();
  const { settings, demoMode } = usePlatform();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setSubmitting(true);
    try {
      const res = await api.post("/auth/login/", {
        ...values,
        expected_role: isAdminPortal ? "SUPER_ADMIN" : undefined,
      });
      loginWithTokens(res.data.access, res.data.refresh, res.data.user);
      toast({ title: "Welcome back!", description: `Signed in as ${res.data.user.full_name}`, type: "success" });
      navigate(res.data.user.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/learner/my-learning");
    } catch (err) {
      toast({ title: "Sign in failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuickLogin = async (role: "LEARNER" | "SUPER_ADMIN") => {
    setSubmitting(true);
    try {
      const u = await demoLogin(role);
      toast({ title: "Demo Login Active", description: `Signed in as ${u.full_name}`, type: "success" });
      navigate(role === "SUPER_ADMIN" ? "/admin/dashboard" : "/learner/my-learning");
    } catch (err) {
      toast({ title: "Demo login failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const brandName = settings?.company_name || "folio.";

  return (
    <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[42px] pb-[48px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[32px] items-start">
          {/* Left Editorial Split Panel (Matches Figma 2:580) */}
          <div className="lg:col-span-7 rounded-[16px] bg-[#eee7fe] p-[28px] sm:p-[36px] space-y-[18px]">
            <span className="inline-flex items-center rounded-[6px] bg-[#f1eaff] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#562bd7]">
              {brandName.toUpperCase()} / {isAdminPortal ? "SUPER ADMIN" : "THE SKILLS STUDIO"}
            </span>
            <h1 className="text-[40px] sm:text-[55px] font-bold leading-[1.07] tracking-[-0.04em] text-[#191631]">
              {isAdminPortal ? "Studio control." : "Welcome back."}
            </h1>
            <p className="text-[17px] leading-[22px] text-[#625e77] max-w-[480px]">
              {isAdminPortal
                ? "Manage courses, learners, orders, analytics, and studio settings from one workspace."
                : "Learn at your own pace and bring new skills to the work that matters to you."}
            </p>
            <EditorialCourseCover
              eyebrow="FIELDNOTES / 001"
              headline="Design systems"
              theme="purple"
              size="lg"
              className="h-[240px] sm:h-[275px] w-full rounded-[10px]"
            />
          </div>

          {/* Right Form Card (Matches Figma 2:608) */}
          <div className="lg:col-span-5 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
            <h2 className="text-[32px] font-bold leading-[42px] tracking-[-0.04em] text-[#191631]">
              {isAdminPortal ? "Super Admin sign in" : "Sign in"}
            </h2>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Email address</label>
                <input
                  type="email"
                  {...register("email")}
                  placeholder={demoMode ? (isAdminPortal ? "admin@vertexlearn.demo" : "learner@vertexlearn.demo") : "you@company.com"}
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px] text-[#191631] focus:outline-none focus:border-[#562bd7]"
                />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-semibold text-[#191631]">Password</label>
                  <Link to="/forgot-password" className="text-xs font-semibold text-[#562bd7] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  {...register("password")}
                  placeholder="••••••••••"
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px] text-[#191631] focus:outline-none focus:border-[#562bd7]"
                />
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
              </div>

              <Button type="submit" className="w-full h-[44px]" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in  →"}
              </Button>
            </form>

            {!isAdminPortal ? (
              <Link to="/register" className="inline-block text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] py-1">
                New to {brandName}? Create an account
              </Link>
            ) : (
              <Link to="/login" className="inline-block text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] py-1">
                Learner account? Sign in here
              </Link>
            )}

            {demoMode && (
              <div className="pt-2 border-t border-[#e6e2ee] space-y-2.5">
                <p className="text-[13px] text-[#625e77]">Demo accounts use sample details only.</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDemoQuickLogin("LEARNER")}
                    disabled={submitting}
                  >
                    Open Learner demo ↗
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDemoQuickLogin("SUPER_ADMIN")}
                    disabled={submitting}
                  >
                    Open Super Admin demo ↗
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { loginWithTokens } = useAuth();
  const { settings } = usePlatform();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [verifyToken, setVerifyToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setSubmitting(true);
    try {
      const res = await api.post("/auth/register/", values);
      loginWithTokens(res.data.access, res.data.refresh, res.data.user);
      if (res.data.demo_verification_token) {
        setVerifyToken(res.data.demo_verification_token);
        toast({ title: "Account created!", description: "Verify your email using the demo link below.", type: "success" });
      } else {
        navigate("/learner/my-learning");
      }
    } catch (err) {
      toast({ title: "Registration failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const brandName = settings?.company_name || "folio.";

  if (verifyToken) {
    return (
      <div className="bg-[#f9f9fc] min-h-[75vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-8 text-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-[#176348] mx-auto" />
          <h1 className="text-xl font-bold text-[#191631]">Account Created — Verify Email (Demo)</h1>
          <p className="text-sm text-[#625e77]">
            Your learner profile is ready. Complete simulated email verification or continue straight to your workspace.
          </p>
          <div className="flex flex-col gap-2">
            <Button onClick={() => navigate(`/verify-email?token=${verifyToken}`)}>Verify Email Now (Demo)</Button>
            <Button variant="secondary" onClick={() => navigate("/learner/my-learning")}>Continue to My Learning</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[42px] pb-[48px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[32px] items-start">
          <div className="lg:col-span-7 rounded-[16px] bg-[#eee7fe] p-[28px] sm:p-[36px] space-y-[18px]">
            <span className="inline-flex items-center rounded-[6px] bg-[#f1eaff] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#562bd7]">
              {brandName.toUpperCase()} / THE SKILLS STUDIO
            </span>
            <h1 className="text-[40px] sm:text-[55px] font-bold leading-[1.07] tracking-[-0.04em] text-[#191631]">
              Start learning today.
            </h1>
            <p className="text-[17px] leading-[22px] text-[#625e77] max-w-[480px]">
              Create a learner account to access studio-built courses, practice checks, and verifiable certificates.
            </p>
            <EditorialCourseCover
              eyebrow="DATA & ANALYTICS"
              headline="02 / SQL"
              theme="blue"
              size="lg"
              className="h-[240px] sm:h-[275px] w-full rounded-[10px]"
            />
          </div>

          <div className="lg:col-span-5 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
            <h2 className="text-[32px] font-bold leading-[42px] tracking-[-0.04em] text-[#191631]">Create account</h2>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Full name</label>
                <input type="text" {...register("full_name")} placeholder="Maya Chen" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px]" />
                {errors.full_name && <p className="text-xs text-red-600 mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Email address</label>
                <input type="email" {...register("email")} placeholder="maya@company.com" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px]" />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Organization (Optional)</label>
                <input type="text" {...register("organization")} placeholder="Folio Studio" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px]" />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Password</label>
                <input type="password" {...register("password")} placeholder="Minimum 6 characters" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px]" />
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
              </div>
              <Button type="submit" className="w-full h-[44px]" disabled={submitting}>
                {submitting ? "Creating account..." : "Create account  →"}
              </Button>
            </form>
            <p className="text-xs text-[#625e77]">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-[#562bd7] hover:underline">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [demoToken, setDemoToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/forgot-password/", { email });
      toast({ title: "Reset Link Generated", description: res.data.detail, type: "success" });
      if (res.data.demo_reset_token) setDemoToken(res.data.demo_reset_token);
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#f9f9fc] px-4">
      <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-7 space-y-4">
        <KeyRound className="h-9 w-9 text-[#562bd7]" />
        <h1 className="text-xl font-bold text-[#191631]">Reset your password</h1>
        <p className="text-xs text-[#625e77]">Enter your account email to generate a password reset token.</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm"
          />
          <Button type="submit" className="w-full">Send Reset Instructions</Button>
        </form>
        {demoToken && (
          <div className="rounded-[8px] bg-[#f1eaff] p-3 text-xs space-y-2">
            <p className="font-bold text-[#562bd7]">Demo Reset Token Generated</p>
            <Button size="sm" className="w-full" onClick={() => navigate(`/reset-password?token=${demoToken}`)}>
              Proceed to Reset Password
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/reset-password/", { token, new_password: newPassword });
      toast({ title: "Password Updated", description: res.data.detail, type: "success" });
      navigate("/login");
    } catch (err) {
      toast({ title: "Reset failed", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#f9f9fc] px-4">
      <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-7 space-y-4">
        <h1 className="text-xl font-bold text-[#191631]">Set New Password</h1>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#625e77] mb-1">Reset Token</label>
            <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#625e77] mb-1">New Password</label>
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm" />
          </div>
          <Button type="submit" className="w-full">Update Password</Button>
        </form>
      </div>
    </div>
  );
};

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [verified, setVerified] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/verify-email/", { token });
      await refreshUser();
      setVerified(true);
      toast({ title: "Email Verified", type: "success" });
    } catch (err) {
      toast({ title: "Verification failed", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#f9f9fc] px-4">
      <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-7 space-y-4 text-center">
        <h1 className="text-xl font-bold text-[#191631]">Email Verification (Demo)</h1>
        {verified ? (
          <>
            <CheckCircle2 className="h-12 w-12 text-[#176348] mx-auto" />
            <p className="text-sm text-[#625e77]">Your email has been verified successfully.</p>
            <Button className="w-full" onClick={() => navigate("/learner/my-learning")}>Go to My Learning</Button>
          </>
        ) : (
          <form onSubmit={handleVerify} className="space-y-3 text-left">
            <label className="block text-xs font-semibold text-[#625e77]">Verification Token</label>
            <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} className="w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm font-mono" />
            <Button type="submit" className="w-full">Verify Email</Button>
          </form>
        )}
      </div>
    </div>
  );
};
