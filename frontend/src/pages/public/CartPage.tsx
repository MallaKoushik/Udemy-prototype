import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ShoppingCart, Tag, Trash2, X } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { CartData } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EditorialCourseCover, makeCourseCode, pickCoverTheme } from "@/components/EditorialCourseCover";

export const CartPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [couponCode, setCouponCode] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: cart, isLoading } = useQuery<CartData>({
    queryKey: ["cart"],
    queryFn: async () => (await api.get("/cart/")).data,
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="bg-[#f9f9fc] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-[14px] border border-[#e6e2ee] bg-white p-10 text-center space-y-4">
          <ShoppingCart className="h-10 w-10 text-[#562bd7] mx-auto" />
          <h1 className="text-2xl font-bold text-[#191631]">Sign in to view your cart</h1>
          <p className="text-sm text-[#625e77]">Add courses, apply promo codes, and complete demo checkout.</p>
          <div className="flex justify-center gap-3">
            <Link to="/login"><Button>Sign in</Button></Link>
            <Link to="/courses"><Button variant="secondary">Explore courses</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  const handleRemove = async (courseId: number) => {
    await api.delete(`/cart/remove/${courseId}/`);
    queryClient.invalidateQueries({ queryKey: ["cart"] });
    toast({ title: "Course removed from cart", type: "info" });
  };

  const handleMoveToWishlist = async (courseId: number) => {
    await api.post(`/cart/move-to-wishlist/${courseId}/`);
    queryClient.invalidateQueries({ queryKey: ["cart"] });
    queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    toast({ title: "Saved to wishlist", type: "success" });
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setBusy(true);
    try {
      await api.post("/cart/apply-coupon/", { code: couponCode.trim() });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      setCouponCode("");
      toast({ title: "Coupon applied", type: "success" });
    } catch (err) {
      toast({ title: "Coupon error", description: getErrorMessage(err), type: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveCoupon = async () => {
    await api.delete("/cart/remove-coupon/");
    queryClient.invalidateQueries({ queryKey: ["cart"] });
    toast({ title: "Coupon removed", type: "info" });
  };

  const items = cart?.items || [];

  return (
    <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[42px] pb-[48px] space-y-[26px]">
        <div className="space-y-[8px]">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">MARKETPLACE / CART</p>
          <h1 className="text-[36px] sm:text-[46px] font-bold leading-[1.08] tracking-[-0.04em] text-[#191631]">
            Your cart
          </h1>
          <p className="text-[16px] text-[#625e77]">
            {items.length} course{items.length === 1 ? "" : "s"}. Lifetime access. Learn at your own pace.
          </p>
        </div>

        {isLoading ? (
          <div className="h-48 rounded-[14px] bg-white border border-[#e6e2ee] animate-pulse" />
        ) : items.length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center space-y-4">
            <ShoppingCart className="h-10 w-10 text-[#625e77] mx-auto" />
            <p className="text-xl font-bold text-[#191631]">Your cart is empty</p>
            <p className="text-sm text-[#625e77]">Browse the course catalog to find your next studio course.</p>
            <Link to="/courses" className="inline-block">
              <Button>Explore courses →</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[24px] items-start">
            <div className="lg:col-span-8 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-5">
              {items.map(({ id, course }) => (
                <div key={id} className="flex flex-col sm:flex-row gap-[20px] items-start sm:items-center pb-5 border-b border-[#e6e2ee] last:border-b-0 last:pb-0">
                  <Link to={`/courses/${course.slug}`} className="shrink-0">
                    <EditorialCourseCover
                      eyebrow={course.category_name || "STUDIO"}
                      headline={makeCourseCode(course.title, course.category_name, course.id)}
                      theme={pickCoverTheme(course.category_name, course.id)}
                      customImageUrl={course.thumbnail_url}
                      size="sm"
                      className="w-full sm:w-[154px] h-[90px] rounded-[8px]"
                    />
                  </Link>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <Link to={`/courses/${course.slug}`} className="text-[20px] font-bold text-[#191631] hover:text-[#562bd7] line-clamp-1">
                      {course.title}
                    </Link>
                    <p className="text-[13px] text-[#625e77]">
                      {course.provider_name} &nbsp;·&nbsp; {course.lesson_count} lessons &nbsp;·&nbsp; Lifetime access
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-[13px] font-semibold">
                      <Link to={`/courses/${course.slug}`} className="text-[#191631] hover:text-[#562bd7]">
                        View course
                      </Link>
                      <button onClick={() => handleMoveToWishlist(course.id)} className="text-[#562bd7] hover:underline flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" /> Save for later
                      </button>
                      <button onClick={() => handleRemove(course.id)} className="text-[#625e77] hover:text-red-600 flex items-center gap-1">
                        <Trash2 className="h-3.5 w-3.5" /> Remove course
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[18px] font-bold text-[#191631]">
                      {course.is_free ? "Free" : `$${course.price}`}
                    </p>
                  </div>
                </div>
              ))}

              <Link to="/courses" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#191631] hover:text-[#562bd7] pt-1">
                ← &nbsp;Continue browsing
              </Link>
            </div>

            <div className="lg:col-span-4 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
              <h2 className="text-[23px] font-bold leading-[30px] text-[#191631]">Order summary</h2>

              <div className="space-y-3 text-[15px]">
                <div className="flex justify-between font-semibold text-[#191631]">
                  <span>Subtotal</span>
                  <span className="font-bold text-[18px]">${cart?.subtotal}</span>
                </div>
                {parseFloat(cart?.discount_amount || "0") > 0 && (
                  <div className="flex justify-between font-semibold text-[#176348]">
                    <span>Discount</span>
                    <span>-${cart?.discount_amount}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-[#191631]">
                  <span>Tax</span>
                  <span className="font-bold text-[18px]">$0.00</span>
                </div>
                <div className="pt-3 border-t border-[#e6e2ee] flex justify-between font-semibold text-[#191631]">
                  <span>Total</span>
                  <span className="font-bold text-[18px]">${cart?.total_amount}</span>
                </div>
              </div>

              {cart?.coupon ? (
                <div className="flex items-center justify-between rounded-[8px] bg-[#ddf5e8] px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-[#176348]">
                    <Tag className="h-3.5 w-3.5" /> {cart.coupon.code} applied
                  </span>
                  <button onClick={handleRemoveCoupon} className="text-[#176348] hover:text-red-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#625e77]">
                    Promo coupon (try <Badge variant="default">WELCOME20</Badge> or <Badge variant="default">FREEDEMO</Badge>)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Enter code"
                      className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm uppercase"
                    />
                    <Button type="submit" variant="outline" size="sm" disabled={busy}>Apply</Button>
                  </div>
                </form>
              )}

              <Button className="w-full h-[44px]" onClick={() => navigate("/checkout")}>
                Go to checkout &nbsp;→
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
