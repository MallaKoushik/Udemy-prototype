import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Building2, CheckCircle2, Clock, CreditCard, Download, Smartphone, Tag } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { CartData, Course, Order } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const buyNowCourseId = searchParams.get("buyNow");
  const initialCoupon = searchParams.get("coupon") || "";

  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi" | "netbanking">("card");
  const [scenario, setScenario] = useState<"success" | "failed" | "pending">("success");
  const [couponCode, setCouponCode] = useState(initialCoupon);
  const [billingName, setBillingName] = useState(user?.full_name || "");
  const [billingEmail, setBillingEmail] = useState(user?.email || "");
  const [billingCountry, setBillingCountry] = useState("United States");
  const [billingOrg, setBillingOrg] = useState(user?.organization || "");
  const [submitting, setSubmitting] = useState(false);

  const [checkoutResult, setCheckoutResult] = useState<{
    success: boolean;
    payment_status: string;
    message: string;
    transaction_ref: string;
    order: Order;
  } | null>(null);

  const { data: cart } = useQuery<CartData>({
    queryKey: ["cart"],
    queryFn: async () => (await api.get("/cart/")).data,
    enabled: isAuthenticated && !buyNowCourseId,
  });

  const { data: buyNowCourse } = useQuery<Course>({
    queryKey: ["buy-now-course", buyNowCourseId],
    queryFn: async () => {
      const list = (await api.get("/courses/", { params: { page_size: 100 } })).data.results as Course[];
      const found = list.find((c) => String(c.id) === String(buyNowCourseId));
      if (!found) throw new Error("Course not found");
      return found;
    },
    enabled: !!buyNowCourseId && isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="bg-[#f9f9fc] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-10 text-center space-y-4">
          <h1 className="text-2xl font-bold text-[#191631]">Sign in to complete checkout</h1>
          <Link to="/login"><Button>Sign in</Button></Link>
        </div>
      </div>
    );
  }

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      await api.post("/cart/apply-coupon/", {
        code: couponCode.trim(),
        course_id: buyNowCourseId ? Number(buyNowCourseId) : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast({ title: "Coupon validated", description: `${couponCode.toUpperCase()} ready for checkout.`, type: "success" });
    } catch (err) {
      toast({ title: "Coupon invalid", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleDownloadReceipt = async (orderId: number, orderNumber: string) => {
    const res = await api.get(`/learner/orders/${orderId}/receipt/`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `receipt-${orderNumber}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post("/checkout/", {
        buy_now_course_id: buyNowCourseId ? Number(buyNowCourseId) : undefined,
        payment_method: paymentMethod,
        scenario,
        coupon_code: couponCode.trim() || cart?.coupon?.code || "",
        billing_name: billingName || user?.full_name,
        billing_email: billingEmail || user?.email,
        billing_country: billingCountry,
        billing_organization: billingOrg,
      });
      setCheckoutResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["learner-enrollments"] });
      if (res.data.success) {
        toast({ title: "Order confirmed", description: "You are now enrolled!", type: "success" });
      } else {
        toast({ title: `Payment ${res.data.payment_status}`, description: res.data.message, type: "error" });
      }
    } catch (err) {
      toast({ title: "Checkout failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  if (checkoutResult) {
    const { success, payment_status, message, transaction_ref, order } = checkoutResult;
    return (
      <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
        <div className="max-w-[780px] mx-auto px-4 py-12">
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-8 space-y-6">
            <div className="space-y-2">
              {success ? (
                <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ddf5e8] px-3 py-1 text-[11px] font-bold uppercase text-[#176348]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> ORDER CONFIRMED
                </span>
              ) : payment_status === "pending" ? (
                <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase text-[#9a530a]">
                  <Clock className="h-3.5 w-3.5" /> PAYMENT PENDING
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-red-50 px-3 py-1 text-[11px] font-bold uppercase text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> PAYMENT DECLINED
                </span>
              )}
              <h1 className="text-[36px] font-bold tracking-[-0.03em] text-[#191631]">
                {success ? "You’re enrolled." : payment_status === "pending" ? "Awaiting confirmation" : "Simulated payment declined"}
              </h1>
              <p className="text-[15px] text-[#625e77]">{message}</p>
            </div>

            <div className="rounded-[10px] bg-[#faf9fd] border border-[#e6e2ee] p-5 text-sm space-y-2.5">
              <div className="flex justify-between">
                <span className="text-[#625e77]">Order ID</span>
                <span className="font-bold text-[#191631]">{order.order_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#625e77]">Simulated Transaction Reference</span>
                <span className="font-mono text-xs font-semibold text-[#191631]">{transaction_ref}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#625e77]">Total Amount</span>
                <span className="font-bold text-[#191631]">${order.total_amount}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {success ? (
                <>
                  <Button onClick={() => navigate("/learner/my-learning")}>Start learning →</Button>
                  <Button variant="secondary" onClick={() => handleDownloadReceipt(order.id, order.order_number)}>
                    <Download className="h-4 w-4" /> Download demo receipt
                  </Button>
                </>
              ) : (
                <Button onClick={() => setCheckoutResult(null)}>Try another payment scenario</Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayItems = buyNowCourse
    ? [{ id: buyNowCourse.id, course: buyNowCourse }]
    : cart?.items || [];

  const subtotal = buyNowCourse ? buyNowCourse.price : cart?.subtotal || "0.00";
  const discount = buyNowCourse ? "0.00" : cart?.discount_amount || "0.00";
  const total = buyNowCourse ? buyNowCourse.price : cart?.total_amount || "0.00";

  return (
    <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[42px] pb-[48px] space-y-[26px]">
        <div className="space-y-[8px]">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">MARKETPLACE / PAYMENT</p>
          <h1 className="text-[36px] sm:text-[46px] font-bold leading-[1.08] tracking-[-0.04em] text-[#191631]">
            Checkout
          </h1>
          <p className="text-[16px] text-[#625e77]">Review your details and complete your enrollment.</p>
        </div>

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-[24px] items-start">
          {/* Left Form (Matches Figma 2:708) */}
          <div className="lg:col-span-8 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
            <h2 className="text-[22px] font-bold text-[#191631]">Contact details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Email address</label>
                <input
                  type="email"
                  required
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px] text-[#191631]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Full name</label>
                <input
                  type="text"
                  required
                  value={billingName}
                  onChange={(e) => setBillingName(e.target.value)}
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px] text-[#191631]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Country / Region</label>
                <select
                  value={billingCountry}
                  onChange={(e) => setBillingCountry(e.target.value)}
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] bg-white text-[15px] text-[#191631]"
                >
                  <option>United States</option>
                  <option>India</option>
                  <option>United Kingdom</option>
                  <option>Canada</option>
                  <option>Germany</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Organization (Optional)</label>
                <input
                  type="text"
                  value={billingOrg}
                  onChange={(e) => setBillingOrg(e.target.value)}
                  placeholder="Company name"
                  className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] text-[15px] text-[#191631]"
                />
              </div>
            </div>

            <h2 className="text-[22px] font-bold text-[#191631] pt-2">Payment method</h2>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "card", label: "Card Demo", icon: <CreditCard className="h-4 w-4" /> },
                { id: "upi", label: "UPI Demo", icon: <Smartphone className="h-4 w-4" /> },
                { id: "netbanking", label: "Net Banking", icon: <Building2 className="h-4 w-4" /> },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id as "card" | "upi" | "netbanking")}
                  className={`flex items-center justify-center gap-2 rounded-[8px] border py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors ${
                    paymentMethod === m.id
                      ? "border-[#562bd7] bg-[#f1eaff] text-[#562bd7]"
                      : "border-[#e6e2ee] bg-white text-[#625e77] hover:bg-[#faf9fd]"
                  }`}
                >
                  {m.icon} {m.label}
                </button>
              ))}
            </div>

            {paymentMethod === "card" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Name on card (Demo)</label>
                  <input readOnly value={billingName || "Demo Learner"} className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] bg-[#faf9fd] text-[15px] text-[#625e77]" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Card number (Simulated)</label>
                  <input readOnly value="••••  ••••  ••••  4242" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] bg-[#faf9fd] text-[15px] text-[#625e77]" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Expiration</label>
                    <input readOnly value="12 / 29" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] bg-[#faf9fd] text-[15px] text-[#625e77]" />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#191631] mb-1.5">Security code</label>
                    <input readOnly value="•••" className="w-full h-[46px] px-[13px] rounded-[8px] border border-[#e6e2ee] bg-[#faf9fd] text-[15px] text-[#625e77]" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[8px] bg-[#faf9fd] border border-[#e6e2ee] p-4 text-xs text-[#625e77]">
                {paymentMethod === "upi"
                  ? "Simulated UPI Demo VPA: learner@demobank (No real payment occurs)"
                  : "Simulated Net Banking Portal: Enterprise Demo Bank (Test Mode)"}
              </div>
            )}

            <div className="pt-2 border-t border-[#e6e2ee]">
              <label className="block text-xs font-bold text-[#191631] mb-2">
                Demo Gateway Scenario
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { val: "success", label: "Simulate Success" },
                  { val: "failed", label: "Simulate Failed" },
                  { val: "pending", label: "Simulate Pending" },
                ].map((s) => (
                  <button
                    type="button"
                    key={s.val}
                    onClick={() => setScenario(s.val as "success" | "failed" | "pending")}
                    className={`py-2 px-3 rounded-[8px] text-xs font-semibold transition-colors ${
                      scenario === s.val
                        ? "bg-[#562bd7] text-white"
                        : "bg-[#f1eaff] text-[#562bd7]"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[13px] text-[#625e77]">Demo checkout — no charge is made.</p>
          </div>

          {/* Right Order Summary (Matches Figma 2:733) */}
          <div className="lg:col-span-4 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
            <h2 className="text-[23px] font-bold text-[#191631]">Order summary</h2>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {displayItems.map(({ id, course }) => (
                <div key={id} className="flex items-center justify-between text-xs py-1.5 border-b border-[#e6e2ee] last:border-b-0">
                  <span className="font-semibold text-[#191631] truncate pr-2">{course.title}</span>
                  <span className="font-bold text-[#191631] shrink-0">${course.price}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="h-3.5 w-3.5 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Coupon (WELCOME20)"
                  className="w-full h-9 pl-8 pr-3 rounded-[8px] border border-[#e6e2ee] text-xs uppercase"
                />
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleApplyCoupon}>Apply</Button>
            </div>

            <div className="space-y-2.5 text-[15px] pt-2 border-t border-[#e6e2ee]">
              <div className="flex justify-between font-semibold text-[#191631]">
                <span>Subtotal</span>
                <span className="font-bold text-[18px]">${subtotal}</span>
              </div>
              {parseFloat(discount) > 0 && (
                <div className="flex justify-between font-semibold text-[#176348]">
                  <span>Discount</span>
                  <span>-${discount}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-[#191631]">
                <span>Tax</span>
                <span className="font-bold text-[18px]">$0.00</span>
              </div>
              <div className="pt-2 border-t border-[#e6e2ee] flex justify-between font-semibold text-[#191631]">
                <span>Total</span>
                <span className="font-bold text-[18px]">${total}</span>
              </div>
            </div>

            <Button type="submit" className="w-full h-[44px]" disabled={submitting || displayItems.length === 0}>
              {submitting ? "Processing..." : `Pay $${total}  →`}
            </Button>

            <Link to="/cart" className="inline-flex items-center justify-center w-full p-2 text-[14px] font-semibold text-[#191631] hover:text-[#562bd7]">
              ← &nbsp;Return to cart
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
