import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  FileText,
  Heart,
  Play,
  PlayCircle,
  Star,
  Tag,
} from "lucide-react";
import { api, getErrorMessage, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course, Lesson } from "@/types";
import { formatDuration } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CourseCard } from "@/components/marketplace/CourseCard";
import { EditorialCourseCover, makeCourseCode, pickCoverTheme } from "@/components/EditorialCourseCover";

export const CourseDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({});
  const [previewLesson, setPreviewLesson] = useState<{ title: string; videoUrl: string } | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponDiscount, setCouponDiscount] = useState<{ code: string; total: string; discount: string } | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const { data: course, isLoading } = useQuery<Course>({
    queryKey: ["course-detail", slug],
    queryFn: async () => (await api.get(`/courses/${slug}/`)).data,
    enabled: !!slug,
  });

  if (isLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] py-10 space-y-4">
        <div className="h-40 rounded-[14px] bg-[#eee7fe]/60 animate-pulse" />
        <div className="h-96 rounded-[14px] bg-white border border-[#e6e2ee] animate-pulse" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#191631]">Course not found</h1>
        <Link to="/courses" className="mt-4 inline-block">
          <Button>Browse catalog</Button>
        </Link>
      </div>
    );
  }

  const toggleSection = (id: number) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      await api.post("/cart/add/", { course_id: course.id });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["course-detail", slug] });
      toast({ title: "Added to cart", description: course.title, type: "success" });
    } catch (err) {
      toast({ title: "Notice", description: getErrorMessage(err), type: "info" });
    }
  };

  const handleBuyNow = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    navigate(`/checkout?buyNow=${course.id}${couponDiscount ? `&coupon=${couponDiscount.code}` : ""}`);
  };

  const handleToggleWishlist = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post("/learner/wishlist/toggle/", { course_id: course.id });
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      queryClient.invalidateQueries({ queryKey: ["course-detail", slug] });
      toast({ title: res.data.detail, type: "success" });
    } catch (err) {
      toast({ title: "Wishlist", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post("/cart/apply-coupon/", {
        code: couponInput.trim(),
        course_id: course.id,
      });
      const preview = res.data.preview_totals || res.data;
      setCouponDiscount({
        code: couponInput.trim().toUpperCase(),
        total: preview.total_amount,
        discount: preview.discount_amount,
      });
      toast({ title: "Coupon Applied", description: `Code ${couponInput.toUpperCase()} applied!`, type: "success" });
    } catch (err) {
      toast({ title: "Invalid Coupon", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await api.post(`/courses/${course.slug}/reviews/`, {
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle("");
      setReviewComment("");
      queryClient.invalidateQueries({ queryKey: ["course-detail", slug] });
      toast({ title: "Review Submitted", description: "Thank you for rating this course.", type: "success" });
    } catch (err) {
      toast({ title: "Review error", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmittingReview(false);
    }
  };

  const ratingNum = parseFloat(course.rating_avg || "0");
  const totalLessons = (course.sections || []).reduce((acc, s) => acc + s.lessons.length, 0);
  const coverTheme = pickCoverTheme(course.category_name, course.id);
  const coverCode = makeCourseCode(course.title, course.category_name, course.id);

  return (
    <div className="bg-[#f9f9fc]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[36px] pb-[56px] space-y-[26px]">
        {/* Back to catalog (Matches Figma 2:412) */}
        <Link
          to="/courses"
          className="inline-flex items-center gap-2 p-[9px] rounded-[9px] text-[14px] font-semibold text-[#191631] hover:bg-white"
        >
          ← &nbsp;Back to catalog
        </Link>

        {/* Two-column Split (Matches Figma 2:414) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[32px] items-start">
          {/* Left Course Overview */}
          <div className="lg:col-span-8 space-y-[18px]">
            <div className="space-y-[14px]">
              <span className="inline-flex items-center rounded-[6px] bg-[#f1eaff] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#562bd7]">
                {course.is_bestseller ? `BESTSELLER  /  ${course.category_name.toUpperCase()}` : course.category_name.toUpperCase()}
              </span>
              <h1 className="text-[36px] sm:text-[50px] lg:text-[54px] font-bold leading-[1.08] tracking-[-0.04em] text-[#191631]">
                {course.title}
              </h1>
              <p className="text-[17px] sm:text-[18px] leading-[24px] text-[#625e77] max-w-[730px]">
                {course.subtitle}
              </p>
              <p className="text-[14px] font-semibold text-[#625e77]">
                ★ {ratingNum.toFixed(1)} ({course.review_count.toLocaleString()} reviews) &nbsp;·&nbsp; {course.provider_name} &nbsp;·&nbsp; Updated {new Date(course.updated_at).toLocaleDateString()} &nbsp;·&nbsp; {course.language}
              </p>
            </div>

            {/* What you'll learn card (Matches Figma 2:421) */}
            <section className="rounded-[12px] border border-[#e6e2ee] bg-white p-[24px] space-y-[13px]">
              <h2 className="text-[25px] font-bold leading-[33px] text-[#191631]">What you’ll learn</h2>
              <div className="space-y-2.5">
                {(course.learning_objectives || []).map((obj, idx) => (
                  <p key={idx} className="flex items-start gap-2.5 text-[15px] leading-[20px] text-[#625e77]">
                    <Check className="h-4 w-4 text-[#562bd7] shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </p>
                ))}
              </div>
            </section>

            {/* Curriculum Card (Matches Figma 2:426) */}
            <section className="rounded-[12px] border border-[#e6e2ee] bg-white p-[24px] space-y-[14px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[25px] font-bold leading-[33px] text-[#191631]">Curriculum</h2>
                  <p className="text-[13px] text-[#625e77] mt-1">
                    {course.section_count} modules &nbsp;·&nbsp; {totalLessons} lessons &nbsp;·&nbsp; {formatDuration(course.duration_minutes)}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const allOpen = (course.sections || []).every((s) => expandedSections[s.id]);
                    const next: Record<number, boolean> = {};
                    (course.sections || []).forEach((s) => {
                      next[s.id] = !allOpen;
                    });
                    setExpandedSections(next);
                  }}
                  className="text-xs font-semibold text-[#562bd7] hover:underline"
                >
                  Expand / Collapse all
                </button>
              </div>

              <div className="divide-y divide-[#e6e2ee] border border-[#e6e2ee] rounded-[10px] overflow-hidden">
                {(course.sections || []).map((sec, idx) => {
                  const isOpen = expandedSections[sec.id] ?? idx === 0;
                  return (
                    <div key={sec.id}>
                      <button
                        onClick={() => toggleSection(sec.id)}
                        className="w-full flex items-center justify-between px-4 py-3.5 bg-[#faf9fd] hover:bg-[#f1eaff]/40 text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <ChevronDown className={`h-4 w-4 text-[#625e77] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                          <span className="text-[15px] font-semibold text-[#191631]">{sec.title}</span>
                        </div>
                        <span className="text-xs text-[#625e77]">{sec.lessons.length} lessons</span>
                      </button>
                      {isOpen && (
                        <div className="divide-y divide-[#e6e2ee] bg-white">
                          {sec.lessons.map((lesson: Lesson) => (
                            <div key={lesson.id} className="flex items-center justify-between px-5 py-3 text-sm">
                              <div className="flex items-center gap-3 min-w-0">
                                {lesson.lesson_type === "video" ? (
                                  <PlayCircle className="h-4 w-4 text-[#562bd7] shrink-0" />
                                ) : (
                                  <FileText className="h-4 w-4 text-[#625e77] shrink-0" />
                                )}
                                <span className="text-[#191631] truncate">{lesson.title}</span>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                {lesson.is_free_preview && lesson.video_url && (
                                  <button
                                    onClick={() => setPreviewLesson({ title: lesson.title, videoUrl: lesson.video_url })}
                                    className="text-xs font-semibold text-[#562bd7] hover:underline"
                                  >
                                    Preview
                                  </button>
                                )}
                                <span className="text-xs text-[#625e77]">{lesson.duration_minutes}m</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Requirements, Description, Target Audience */}
            <section className="rounded-[12px] border border-[#e6e2ee] bg-white p-[24px] space-y-5">
              <div>
                <h3 className="text-[19px] font-bold text-[#191631] mb-2">About this course</h3>
                <p className="text-sm text-[#625e77] leading-relaxed whitespace-pre-line">{course.description}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-[#e6e2ee]">
                <div>
                  <h4 className="text-sm font-bold text-[#191631] mb-2">Requirements</h4>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-[#625e77]">
                    {(course.requirements || []).map((req, idx) => <li key={idx}>{req}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#191631] mb-2">Target audience</h4>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-[#625e77]">
                    {(course.target_audience || []).map((aud, idx) => <li key={idx}>{aud}</li>)}
                  </ul>
                </div>
              </div>
            </section>

            {/* Reviews */}
            <section className="rounded-[12px] border border-[#e6e2ee] bg-white p-[24px] space-y-5">
              <div className="flex items-center gap-2.5">
                <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                <h2 className="text-[22px] font-bold text-[#191631]">
                  {ratingNum.toFixed(1)} Course Rating · {course.review_count} Reviews
                </h2>
              </div>

              {isAuthenticated && course.is_enrolled && (
                <form onSubmit={handleSubmitReview} className="rounded-[10px] border border-[#e6e2ee] bg-[#faf9fd] p-4 space-y-3">
                  <h3 className="text-sm font-bold text-[#191631]">Leave a review</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#625e77]">Rating:</span>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button type="button" key={n} onClick={() => setReviewRating(n)}>
                        <Star className={`h-5 w-5 ${n <= reviewRating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Headline (optional)"
                    className="w-full h-9 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your learning experience..."
                    className="w-full p-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm"
                  />
                  <Button type="submit" size="sm" disabled={submittingReview}>
                    {submittingReview ? "Submitting..." : "Submit review"}
                  </Button>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(course.reviews || []).map((rev) => (
                  <div key={rev.id} className="rounded-[10px] border border-[#e6e2ee] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-[#191631]">{rev.user_name}</p>
                      {rev.is_demo && <Badge variant="neutral">Demo Review</Badge>}
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className={`h-3.5 w-3.5 ${n <= rev.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                      ))}
                    </div>
                    {rev.title && <p className="text-xs font-semibold text-[#191631]">{rev.title}</p>}
                    <p className="text-xs text-[#625e77] leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Sticky Enrollment Card (Matches Figma 2:433) */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-[16px]">
              <div
                onClick={() =>
                  course.preview_video_url &&
                  setPreviewLesson({ title: `${course.title} — Preview`, videoUrl: course.preview_video_url })
                }
                className="relative h-[166px] w-full rounded-[10px] overflow-hidden cursor-pointer group"
              >
                <EditorialCourseCover
                  eyebrow={course.category_name || "STUDIO"}
                  headline={coverCode}
                  theme={coverTheme}
                  customImageUrl={course.thumbnail_url}
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="h-11 w-11 rounded-full bg-white text-[#562bd7] flex items-center justify-center shadow-lg">
                    <Play className="h-5 w-5 fill-current ml-0.5" />
                  </div>
                </div>
              </div>

              {course.preview_video_url && (
                <Button
                  variant="secondary"
                  className="w-full justify-start"
                  onClick={() => setPreviewLesson({ title: `${course.title} — Free Preview`, videoUrl: course.preview_video_url })}
                >
                  ▶ &nbsp;Watch free preview
                </Button>
              )}

              {!course.is_enrolled ? (
                <>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-[36px] font-bold leading-[47px] tracking-[-0.04em] text-[#191631]">
                      {course.is_free ? "Free" : couponDiscount ? `$${couponDiscount.total}` : `$${course.price}`}
                    </span>
                    {!course.is_free && parseFloat(course.original_price) > parseFloat(course.price) && (
                      <span className="text-sm text-[#625e77] line-through">${course.original_price}</span>
                    )}
                    {couponDiscount && (
                      <Badge variant="success">{couponDiscount.code} (-${couponDiscount.discount})</Badge>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {course.in_cart ? (
                      <Button className="w-full h-[44px]" onClick={() => navigate("/cart")}>
                        Go to cart
                      </Button>
                    ) : (
                      <Button className="w-full h-[44px]" onClick={handleAddToCart}>
                        Add to cart
                      </Button>
                    )}
                    <Button variant="secondary" className="w-full h-[44px]" onClick={handleBuyNow}>
                      Buy now
                    </Button>
                    <Button variant="outline" className="w-full" onClick={handleToggleWishlist}>
                      <Heart className={`h-4 w-4 ${course.in_wishlist ? "fill-red-500 text-red-500" : ""}`} />
                      {course.in_wishlist ? "Saved in wishlist" : "Save course"}
                    </Button>
                  </div>

                  {!course.is_free && (
                    <form onSubmit={handleApplyCoupon} className="pt-2 border-t border-[#e6e2ee]">
                      <label className="text-xs font-semibold text-[#625e77] flex items-center gap-1 mb-1.5">
                        <Tag className="h-3.5 w-3.5" /> Apply coupon (e.g. WELCOME20)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Coupon code"
                          className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs uppercase"
                        />
                        <Button type="submit" variant="outline" size="sm">Apply</Button>
                      </div>
                    </form>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <Badge variant="success">Enrolled</Badge>
                  <p className="text-sm text-[#625e77]">Full lifetime access to all modules and assessments.</p>
                  <Button className="w-full h-[44px]" onClick={() => navigate(`/learn/${course.slug}`)}>
                    <PlayCircle className="h-4 w-4" /> Go to course
                  </Button>
                </div>
              )}

              <div className="pt-2 space-y-2 text-[14px] text-[#625e77]">
                <p className="text-[13px] pb-1">One-time purchase · Lifetime access</p>
                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-[#562bd7]" /> {formatDuration(course.duration_minutes)} on-demand lessons</p>
                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-[#562bd7]" /> {(course.resources || []).length} practice files and guides</p>
                {course.certificate_enabled && (
                  <p className="flex items-center gap-2"><Check className="h-4 w-4 text-[#562bd7]" /> Certificate of completion</p>
                )}
              </div>
            </div>
          </aside>
        </div>

        {(course.related_courses || []).length > 0 && (
          <section className="pt-6 border-t border-[#e6e2ee]">
            <h2 className="text-[24px] font-bold text-[#191631] mb-4">Related courses</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[18px]">
              {(course.related_courses || []).slice(0, 4).map((rc) => (
                <CourseCard key={rc.id} course={rc} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Preview Lesson Modal (Matches Figma 2:11 Preview lesson) */}
      <Modal
        open={!!previewLesson}
        onClose={() => setPreviewLesson(null)}
        title={previewLesson?.title || "Free lesson preview"}
        subtitle="Preview lesson · Folio Studio"
        maxWidth="max-w-3xl"
      >
        {previewLesson && (
          <video
            src={resolveMediaUrl(previewLesson.videoUrl)}
            controls
            autoPlay
            className="w-full rounded-[10px] bg-[#24134d] aspect-video"
          />
        )}
      </Modal>
    </div>
  );
};
