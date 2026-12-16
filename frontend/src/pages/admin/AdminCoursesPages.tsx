import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  Eye,
  FileText,
  Film,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { api, getErrorMessage, resolveMediaUrl } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Category, Course, CourseSection, Lesson } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EditorialCourseCover, makeCourseCode, pickCoverTheme } from "@/components/EditorialCourseCover";

const fieldCls =
  "w-full h-10 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";
const areaCls =
  "w-full p-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";

export const AdminAllCoursesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-courses", q, statusFilter],
    queryFn: async () =>
      (await api.get("/admin/courses/", { params: { search: q || undefined, status: statusFilter || undefined, page_size: 50 } })).data,
  });

  const courses: Course[] = data?.results || [];
  const firstDraft = courses.find((c) => c.status === "draft");

  const handleStatus = async (courseId: number, statusVal: string) => {
    try {
      await api.post(`/admin/courses/${courseId}/set_status/`, { status: statusVal });
      queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast({ title: `Course marked as ${statusVal}`, type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleDuplicate = async (courseId: number) => {
    await api.post(`/admin/courses/${courseId}/duplicate/`);
    queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
    toast({ title: "Course duplicated as draft", type: "success" });
  };

  const handleDelete = async (courseId: number) => {
    try {
      await api.delete(`/admin/courses/${courseId}/`);
      queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
      toast({ title: "Course deleted", type: "info" });
    } catch (err) {
      toast({ title: "Cannot delete", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / STUDIO CATALOG</p>
          <h1 className="text-[32px] sm:text-[36px] font-bold tracking-[-0.03em] text-[#191631] leading-tight mt-1">
            Manage courses
          </h1>
          <p className="text-sm text-[#625e77] mt-1">Create, edit, publish, duplicate, or archive studio courses</p>
        </div>
        <Link to="/admin/courses/new">
          <Button><Plus className="h-4 w-4" /> New course</Button>
        </Link>
      </div>

      {/* Continue Draft Callout matching Figma 2:53 */}
      {firstDraft && (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block bg-[#f1eaff] text-[#562bd7] text-[10px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded-[5px]">
              DRAFT IN PROGRESS
            </span>
            <p className="text-base font-bold text-[#191631]">Continue your draft: {firstDraft.title}</p>
            <p className="text-xs text-[#625e77]">
              {firstDraft.section_count || 0} sections • {firstDraft.lesson_count || 0} lessons configured • Ready for review
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/admin/courses/${firstDraft.id}/edit`)}>
            Resume editing →
          </Button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search studio courses..."
            className="w-full h-10 pl-9 pr-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm font-medium text-[#191631] focus:outline-none focus:border-[#562bd7]"
        >
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Courses Table matching Figma 2:53 */}
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#625e77]">Loading studio courses...</div>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
                <th className="py-3 px-5">Course</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Enrollments</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e2ee]">
              {courses.map((c, idx) => (
                <tr key={c.id} className={`${idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"} hover:bg-[#f1eaff]/30 transition-colors`}>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <EditorialCourseCover
                        theme={pickCoverTheme(c.category_name || "", c.id)}
                        eyebrow={makeCourseCode(c.title, c.category_name || "", c.id)}
                        headline={c.title}
                        size="xs"
                        className="w-16 h-11 rounded-[7px] shrink-0"
                        customImageUrl={c.thumbnail_url}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-[#191631] truncate max-w-xs">{c.title}</p>
                        <p className="text-xs text-[#625e77]">{c.level} • {c.lesson_count} lessons</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#625e77] font-medium">{c.category_name || "-"}</td>
                  <td className="py-3.5 px-4 font-bold text-[#191631]">{c.is_free ? "Free" : `$${c.price}`}</td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#191631]">{c.enrollment_count}</td>
                  <td className="py-3.5 px-4">
                    <Badge variant={c.status === "published" ? "success" : c.status === "draft" ? "default" : "neutral"}>
                      {c.status === "published" ? "Published" : c.status === "draft" ? "Draft" : "Archived"}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => navigate(`/admin/courses/${c.id}/edit`)} title="Edit Wizard" className="p-1.5 rounded-[7px] hover:bg-[#f1eaff] text-[#191631] hover:text-[#562bd7]">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button onClick={() => navigate(`/admin/curriculum?courseId=${c.id}`)} title="Curriculum Builder" className="p-1.5 rounded-[7px] hover:bg-[#f1eaff] text-[#562bd7]">
                        <Layers className="h-4 w-4" />
                      </button>
                      <button onClick={() => navigate(`/courses/${c.slug}`)} title="Preview" className="p-1.5 rounded-[7px] hover:bg-[#f1eaff] text-[#625e77] hover:text-[#562bd7]">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDuplicate(c.id)} title="Duplicate" className="p-1.5 rounded-[7px] hover:bg-[#f1eaff] text-[#625e77] hover:text-[#562bd7]">
                        <Copy className="h-4 w-4" />
                      </button>
                      {c.status !== "published" ? (
                        <Button size="sm" onClick={() => handleStatus(c.id, "published")}>Publish</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => handleStatus(c.id, "draft")}>Unpublish</Button>
                      )}
                      <button onClick={() => handleStatus(c.id, "archived")} title="Archive" className="p-1.5 rounded-[7px] hover:bg-[#f1eff7] text-[#625e77]">
                        <Archive className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(c.id)} title="Delete" className="p-1.5 rounded-[7px] hover:bg-red-50 text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ------------------ 8-STEP COURSE CREATION WIZARD (FOLIO 2:56) ------------------

const WIZARD_STEPS = [
  "01 Basic Info",
  "02 Objectives",
  "03 Curriculum",
  "04 Media & Docs",
  "05 Assessments",
  "06 Pricing",
  "07 Certificate",
  "08 Review & Publish",
];

export const AdminCourseWizardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { categories, settings } = usePlatform();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [courseId, setCourseId] = useState<number | null>(id ? Number(id) : null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [level, setLevel] = useState("Beginner");
  const [language, setLanguage] = useState("English");
  const [providerName, setProviderName] = useState(settings?.company_name || "folio.");
  const [thumbnailUrl, setThumbnailUrl] = useState("/media/thumbnails/complete-python-programming-bootcamp.svg");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("/media/videos/intro-engineering.webm");
  const [objectivesText, setObjectivesText] = useState("Master core concepts\nBuild production-ready workflows\nPass assessments and earn certificate");
  const [requirementsText, setRequirementsText] = useState("Basic computer literacy");
  const [audienceText, setAudienceText] = useState("Professionals and enterprise teams");
  const [skillsText, setSkillsText] = useState("Enterprise, Architecture");
  const [price, setPrice] = useState("49.99");
  const [originalPrice, setOriginalPrice] = useState("129.99");
  const [isFree, setIsFree] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [certificateEnabled, setCertificateEnabled] = useState(true);
  const [minCompletionPct, setMinCompletionPct] = useState(80);
  const [requireQuizPass, setRequireQuizPass] = useState(true);

  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonSectionId, setLessonSectionId] = useState<number | "">("");
  const [lessonType, setLessonType] = useState<"video" | "text">("video");
  const [lessonVideoUrl, setLessonVideoUrl] = useState("/media/videos/intro-engineering.webm");
  const [lessonTextContent, setLessonTextContent] = useState("");
  const [lessonFreePreview, setLessonFreePreview] = useState(true);

  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("/media/resources/enterprise-study-guide.pdf");

  const [quizTitle, setQuizTitle] = useState("");
  const [quizQuestion, setQuizQuestion] = useState("");
  const [quizCorrectOpt, setQuizCorrectOpt] = useState("");
  const [quizWrongOpt, setQuizWrongOpt] = useState("");

  const { data: existingCourse } = useQuery<Course>({
    queryKey: ["admin-course-detail", courseId],
    queryFn: async () => (await api.get(`/admin/courses/${courseId}/`)).data,
    enabled: !!courseId,
  });

  const { data: curriculumData, refetch: refetchCurriculum } = useQuery({
    queryKey: ["admin-course-curriculum", courseId],
    queryFn: async () => (await api.get(`/admin/courses/${courseId}/curriculum/`)).data,
    enabled: !!courseId,
  });

  const { data: mediaList } = useQuery({
    queryKey: ["admin-media-all"],
    queryFn: async () => (await api.get("/admin/media/", { params: { page_size: 50 } })).data.results,
  });

  useEffect(() => {
    if (existingCourse) {
      setTitle(existingCourse.title);
      setSubtitle(existingCourse.subtitle);
      setDescription(existingCourse.description || "");
      setCategoryId(existingCourse.category || "");
      setLevel(existingCourse.level);
      setLanguage(existingCourse.language);
      setProviderName(existingCourse.provider_name);
      setThumbnailUrl(existingCourse.thumbnail_url || "/media/thumbnails/complete-python-programming-bootcamp.svg");
      setPreviewVideoUrl(existingCourse.preview_video_url || "/media/videos/intro-engineering.webm");
      setObjectivesText((existingCourse.learning_objectives || []).join("\n"));
      setRequirementsText((existingCourse.requirements || []).join("\n"));
      setAudienceText((existingCourse.target_audience || []).join("\n"));
      setSkillsText((existingCourse.skills || []).join(", "));
      setPrice(existingCourse.price);
      setOriginalPrice(existingCourse.original_price);
      setIsFree(existingCourse.is_free);
      setIsFeatured(existingCourse.is_featured);
      setIsBestseller(existingCourse.is_bestseller);
      setCertificateEnabled(existingCourse.certificate_enabled);
      setMinCompletionPct(existingCourse.min_completion_pct ?? 80);
      setRequireQuizPass(existingCourse.require_quiz_pass ?? true);
    }
  }, [existingCourse]);

  const saveCourseRecord = async (targetStatus?: "draft" | "published") => {
    if (!title.trim()) {
      toast({ title: "Course title is required", type: "error" });
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim() || `Enterprise mastery program for ${title.trim()}`,
        description: description.trim() || `Comprehensive curriculum for ${title.trim()}.`,
        category: categoryId || (categories[0]?.id ?? null),
        level,
        language,
        provider_name: providerName,
        thumbnail_url: thumbnailUrl,
        preview_video_url: previewVideoUrl,
        learning_objectives: objectivesText.split("\n").map((s) => s.trim()).filter(Boolean),
        requirements: requirementsText.split("\n").map((s) => s.trim()).filter(Boolean),
        target_audience: audienceText.split("\n").map((s) => s.trim()).filter(Boolean),
        skills: skillsText.split(",").map((s) => s.trim()).filter(Boolean),
        price: isFree ? "0.00" : price,
        original_price: isFree ? "0.00" : originalPrice,
        is_free: isFree,
        is_featured: isFeatured,
        is_bestseller: isBestseller,
        certificate_enabled: certificateEnabled,
        min_completion_pct: minCompletionPct,
        require_quiz_pass: requireQuizPass,
        status: targetStatus || existingCourse?.status || "draft",
      };

      let savedId = courseId;
      if (courseId) {
        await api.patch(`/admin/courses/${courseId}/`, payload);
      } else {
        const res = await api.post("/admin/courses/", payload);
        savedId = res.data.id;
        setCourseId(savedId);
      }
      queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      if (targetStatus === "published") {
        toast({ title: "Course Published!", description: "Now live on the public marketplace.", type: "success" });
        navigate("/admin/courses");
      } else {
        toast({ title: "Draft Saved", type: "success" });
      }
      return savedId;
    } catch (err) {
      toast({ title: "Save failed", description: getErrorMessage(err), type: "error" });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (file: File, type: "image" | "video" | "pdf", onUrl: (url: string) => void) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("file_type", type);
    fd.append("title", file.name);
    try {
      const res = await api.post("/admin/media/", fd, { headers: { "Content-Type": "multipart/form-data" } });
      onUrl(res.data.file_url);
      queryClient.invalidateQueries({ queryKey: ["admin-media-all"] });
      toast({ title: "Uploaded", description: file.name, type: "success" });
    } catch (err) {
      toast({ title: "Upload error", description: getErrorMessage(err), type: "error" });
    }
  };

  const ensureCourseCreated = async () => {
    if (courseId) return courseId;
    return await saveCourseRecord("draft");
  };

  const handleAddSection = async () => {
    const cid = await ensureCourseCreated();
    if (!cid || !newSectionTitle.trim()) return;
    const secCount = (curriculumData?.sections || []).length;
    const res = await api.post("/admin/sections/", {
      course: cid,
      title: newSectionTitle.trim(),
      order: secCount + 1,
    });
    setNewSectionTitle("");
    setLessonSectionId(res.data.id);
    refetchCurriculum();
    toast({ title: "Section added", type: "success" });
  };

  const handleAddLesson = async () => {
    const secId = lessonSectionId || curriculumData?.sections?.[0]?.id;
    if (!secId || !lessonTitle.trim()) {
      toast({ title: "Create a section and enter a lesson title first", type: "error" });
      return;
    }
    await api.post("/admin/lessons/", {
      section: secId,
      title: lessonTitle.trim(),
      lesson_type: lessonType,
      video_url: lessonType === "video" ? lessonVideoUrl : "",
      text_content: lessonType === "text" ? lessonTextContent : "",
      duration_minutes: 10,
      duration_seconds: 12,
      is_free_preview: lessonFreePreview,
      order: 99,
    });
    setLessonTitle("");
    refetchCurriculum();
    toast({ title: "Lesson added", type: "success" });
  };

  const handleAddResource = async () => {
    const cid = await ensureCourseCreated();
    if (!cid || !resourceTitle.trim()) return;
    await api.post("/admin/resources/", {
      course: cid,
      title: resourceTitle.trim(),
      file_url: resourceUrl,
      file_type: "PDF",
      file_size_label: "250 KB",
    });
    setResourceTitle("");
    refetchCurriculum();
    toast({ title: "Resource attached", type: "success" });
  };

  const handleAddQuiz = async () => {
    const cid = await ensureCourseCreated();
    if (!cid || !quizTitle.trim()) return;
    const qzRes = await api.post("/admin/quizzes/", {
      course: cid,
      title: quizTitle.trim(),
      quiz_type: "quiz",
      time_limit_minutes: 15,
      passing_score_pct: 70,
      max_attempts: 5,
    });
    if (quizQuestion.trim() && quizCorrectOpt.trim()) {
      await api.post("/admin/questions/", {
        quiz: qzRes.data.id,
        question_text: quizQuestion.trim(),
        question_type: "mcq",
        marks: 2,
        explanation: "Verified enterprise standard.",
        order: 1,
        options: [
          { option_text: quizCorrectOpt.trim(), is_correct: true },
          { option_text: quizWrongOpt.trim() || "Alternative distractor", is_correct: false },
        ],
      });
    }
    setQuizTitle("");
    setQuizQuestion("");
    setQuizCorrectOpt("");
    setQuizWrongOpt("");
    toast({ title: "Quiz & Question created", type: "success" });
  };

  const checklist = [
    { label: "Course title & subtitle", done: !!title.trim() },
    { label: "Objectives & audience", done: objectivesText.trim().length > 10 },
    { label: "Curriculum sections", done: (curriculumData?.sections?.length || 0) > 0 },
    { label: "Pricing configured", done: isFree || Number(price) > 0 },
    { label: "Certificate rules", done: certificateEnabled },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / COURSE EDITOR</p>
          <h1 className="text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#191631] leading-tight mt-1">
            {courseId ? title || "Edit course" : "Create studio course"}
          </h1>
          <p className="text-sm text-[#625e77] mt-1">8-step guided workflow from course setup to public marketplace publishing</p>
        </div>
        <Button variant="outline" onClick={() => navigate("/admin/courses")}>← Back to courses</Button>
      </div>

      {/* Stepper matching Figma 2:56 */}
      <div className="flex flex-wrap gap-2">
        {WIZARD_STEPS.map((label, idx) => (
          <button
            key={label}
            onClick={() => setStep(idx)}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
              step === idx
                ? "bg-[#562bd7] text-white border-[#562bd7]"
                : idx < step
                ? "bg-[#f1eaff] text-[#562bd7] border-[#ddd3f9]"
                : "bg-white text-[#625e77] border-[#e6e2ee] hover:text-[#191631]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 2-Column Layout: Main Step Editor + Publishing Checklist Right Rail (Figma 2:56) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 rounded-[14px] border border-[#e6e2ee] bg-white p-6 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 1: Basic Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Course Title *</label>
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Enterprise Cloud Architecture" className={fieldCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Subtitle</label>
                  <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Short value proposition" className={fieldCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Category</label>
                  <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} className={fieldCls}>
                    <option value="">Select category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Difficulty Level</label>
                  <select value={level} onChange={(e) => setLevel(e.target.value)} className={fieldCls}>
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                    <option>All Levels</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Language</label>
                  <input type="text" value={language} onChange={(e) => setLanguage(e.target.value)} className={fieldCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Provider Name</label>
                  <input type="text" value={providerName} onChange={(e) => setProviderName(e.target.value)} className={fieldCls} />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-2">
                  <EditorialCourseCover
                    theme={pickCoverTheme("", courseId || 1)}
                    eyebrow={makeCourseCode(title || "Studio Course", "", courseId || 1)}
                    headline={title || "Studio Course"}
                    size="sm"
                    className="h-24 w-44 rounded-[10px] shrink-0"
                    customImageUrl={thumbnailUrl}
                  />
                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] border border-[#e6e2ee] text-xs font-semibold text-[#191631] cursor-pointer hover:bg-[#faf9fd]">
                      <Upload className="h-3.5 w-3.5 text-[#562bd7]" /> Upload Thumbnail Image
                      <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && handleUploadAsset(e.target.files[0], "image", setThumbnailUrl)} className="hidden" />
                    </label>
                    <p className="text-[11px] text-[#625e77]">Current asset: {thumbnailUrl}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 2: Description &amp; Learning Objectives</h2>
              <div>
                <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Full Description</label>
                <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className={areaCls} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Learning Objectives (one per line)</label>
                <textarea rows={3} value={objectivesText} onChange={(e) => setObjectivesText(e.target.value)} className={areaCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Requirements (one per line)</label>
                  <textarea rows={3} value={requirementsText} onChange={(e) => setRequirementsText(e.target.value)} className={areaCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Target Audience (one per line)</label>
                  <textarea rows={3} value={audienceText} onChange={(e) => setAudienceText(e.target.value)} className={areaCls} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Skills Tags (comma separated)</label>
                <input type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={fieldCls} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 3: Curriculum Builder</h2>
              <p className="text-xs text-[#625e77]">Add sections and lessons directly. For drag-and-drop reordering, use the dedicated Curriculum Builder.</p>
              <div className="flex gap-2">
                <input type="text" value={newSectionTitle} onChange={(e) => setNewSectionTitle(e.target.value)} placeholder="New section title (e.g. Module 1: Getting Started)" className={`${fieldCls} flex-1`} />
                <Button type="button" onClick={handleAddSection}>Add Section</Button>
              </div>
              <div className="rounded-[12px] border border-[#e6e2ee] p-4 bg-[#faf9fd] space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#562bd7]">Add Lesson to Section</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={lessonSectionId} onChange={(e) => setLessonSectionId(Number(e.target.value))} className={fieldCls}>
                    <option value="">Select Section</option>
                    {(curriculumData?.sections || []).map((s: CourseSection) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                  <input type="text" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="Lesson title" className={fieldCls} />
                  <select value={lessonType} onChange={(e) => setLessonType(e.target.value as "video" | "text")} className={fieldCls}>
                    <option value="video">Video Lesson</option>
                    <option value="text">Text / Article</option>
                  </select>
                </div>
                {lessonType === "text" && (
                  <textarea rows={2} value={lessonTextContent} onChange={(e) => setLessonTextContent(e.target.value)} placeholder="HTML or text article content..." className={areaCls} />
                )}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[#191631]">
                    <input type="checkbox" checked={lessonFreePreview} onChange={(e) => setLessonFreePreview(e.target.checked)} className="accent-[#562bd7]" />
                    Enable Free Preview for visitors
                  </label>
                  <Button type="button" size="sm" onClick={handleAddLesson}>Add Lesson</Button>
                </div>
              </div>
              <div className="space-y-2.5">
                {(curriculumData?.sections || []).map((s: CourseSection) => (
                  <div key={s.id} className="rounded-[10px] border border-[#e6e2ee] p-3.5 bg-white">
                    <p className="text-sm font-bold text-[#191631]">{s.title}</p>
                    <ul className="mt-1.5 space-y-1 pl-4 text-xs text-[#625e77]">
                      {s.lessons.map((l) => <li key={l.id}>• {l.title} ({l.lesson_type})</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 4: Videos &amp; Resources</h2>
              <div>
                <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Course Preview / Lesson Video</label>
                <div className="flex flex-wrap items-center gap-3">
                  <select value={lessonVideoUrl} onChange={(e) => { setLessonVideoUrl(e.target.value); setPreviewVideoUrl(e.target.value); }} className="h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm bg-white text-[#191631]">
                    <option value="/media/videos/intro-engineering.webm">intro-engineering.webm</option>
                    <option value="/media/videos/ai-data-science.webm">ai-data-science.webm</option>
                    <option value="/media/videos/cloud-security.webm">cloud-security.webm</option>
                    <option value="/media/videos/business-design.webm">business-design.webm</option>
                    {(mediaList || []).filter((m: { file_type: string }) => m.file_type === "video").map((m: { id: number; title: string; file_url: string }) => (
                      <option key={m.id} value={m.file_url}>{m.title}</option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] border border-[#e6e2ee] text-xs font-semibold text-[#191631] cursor-pointer hover:bg-[#faf9fd]">
                    <Upload className="h-3.5 w-3.5 text-[#562bd7]" /> Upload New Video
                    <input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && handleUploadAsset(e.target.files[0], "video", (u) => { setPreviewVideoUrl(u); setLessonVideoUrl(u); })} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="pt-4 border-t border-[#e6e2ee] space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#562bd7]">Attach Downloadable PDF Resource</p>
                <div className="flex flex-wrap gap-2">
                  <input type="text" value={resourceTitle} onChange={(e) => setResourceTitle(e.target.value)} placeholder="Resource title (e.g. Architecture Cheat Sheet)" className={`${fieldCls} flex-1 min-w-[200px]`} />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#e6e2ee] text-xs font-semibold cursor-pointer hover:bg-[#faf9fd]">
                    <Upload className="h-3.5 w-3.5 text-[#562bd7]" /> Upload PDF
                    <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => e.target.files?.[0] && handleUploadAsset(e.target.files[0], "pdf", setResourceUrl)} className="hidden" />
                  </label>
                  <Button type="button" size="sm" onClick={handleAddResource}>Attach</Button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 5: Assessments</h2>
              <p className="text-xs text-[#625e77]">Add a graded knowledge quiz with a sample question for this course.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="Quiz Title (e.g. Module 1 Assessment)" className={`${fieldCls} sm:col-span-2`} />
                <input type="text" value={quizQuestion} onChange={(e) => setQuizQuestion(e.target.value)} placeholder="First Question text" className={`${fieldCls} sm:col-span-2`} />
                <input type="text" value={quizCorrectOpt} onChange={(e) => setQuizCorrectOpt(e.target.value)} placeholder="Correct option" className={fieldCls} />
                <input type="text" value={quizWrongOpt} onChange={(e) => setQuizWrongOpt(e.target.value)} placeholder="Distractor option" className={fieldCls} />
              </div>
              <Button type="button" size="sm" onClick={handleAddQuiz}>Create Quiz</Button>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 6: Pricing &amp; Visibility Flags</h2>
              <label className="flex items-center gap-2 text-sm font-medium text-[#191631]">
                <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="accent-[#562bd7]" />
                Free Course ($0.00)
              </label>
              {!isFree && (
                <div className="grid grid-cols-2 gap-4 max-w-md">
                  <div>
                    <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Sale Price ($)</label>
                    <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={fieldCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Original Price ($)</label>
                    <input type="number" step="0.01" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} className={fieldCls} />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-6 pt-2 text-sm text-[#191631]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-[#562bd7]" />
                  Featured on Homepage
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isBestseller} onChange={(e) => setIsBestseller(e.target.checked)} className="accent-[#562bd7]" />
                  Bestseller Badge
                </label>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 7: Certificate Configuration</h2>
              <label className="flex items-center gap-2 text-sm font-medium text-[#191631]">
                <input type="checkbox" checked={certificateEnabled} onChange={(e) => setCertificateEnabled(e.target.checked)} className="accent-[#562bd7]" />
                Issue Verifiable PDF Certificate upon completion
              </label>
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-[#625e77] mb-1.5">Minimum Lesson Completion %</label>
                <input type="number" min={10} max={100} value={minCompletionPct} onChange={(e) => setMinCompletionPct(Number(e.target.value))} className={fieldCls} />
              </div>
              <label className="flex items-center gap-2 text-sm text-[#191631]">
                <input type="checkbox" checked={requireQuizPass} onChange={(e) => setRequireQuizPass(e.target.checked)} className="accent-[#562bd7]" />
                Require passing all graded quizzes before issuing certificate
              </label>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#191631]">Step 8: Preview &amp; Publish</h2>
              <div className="rounded-[12px] border border-[#e6e2ee] bg-[#faf9fd] p-5 space-y-2 text-sm text-[#191631]">
                <p><strong>Title:</strong> {title || "Untitled Course"}</p>
                <p><strong>Level:</strong> {level} • <strong>Language:</strong> {language}</p>
                <p><strong>Price:</strong> {isFree ? "Free" : `$${price}`}</p>
                <p><strong>Certificate:</strong> {certificateEnabled ? `Enabled (${minCompletionPct}% completion)` : "Disabled"}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => saveCourseRecord("draft")} disabled={saving}>
                  Save as Draft
                </Button>
                <Button onClick={() => saveCourseRecord("published")} disabled={saving}>
                  <CheckCircle2 className="h-4 w-4" /> Publish to Marketplace
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#e6e2ee]">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Previous Step</Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => saveCourseRecord()} disabled={saving}>Save Draft</Button>
              {step < WIZARD_STEPS.length - 1 && (
                <Button onClick={async () => { if (!courseId && step === 0) await saveCourseRecord("draft"); setStep((s) => s + 1); }}>
                  Next Step →
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Right Rail Publishing Checklist matching Figma 2:56 */}
        <aside className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#191631]">Publishing checklist</h3>
            <Badge variant={existingCourse?.status === "published" ? "success" : "default"}>
              {(existingCourse?.status || "draft").toUpperCase()}
            </Badge>
          </div>
          <div className="space-y-2.5 text-xs">
            {checklist.map((item) => (
              <div key={item.label} className="flex items-center gap-2.5">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-[#176348] shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-[#625e77]/50 shrink-0" />
                )}
                <span className={item.done ? "font-medium text-[#191631]" : "text-[#625e77]"}>{item.label}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-[#e6e2ee] space-y-2.5">
            <Button className="w-full" onClick={() => saveCourseRecord("published")} disabled={saving}>
              Publish course
            </Button>
            <p className="text-[11px] text-[#625e77] leading-relaxed">
              Only Super Admins can publish studio courses. Published courses appear immediately on the public catalog.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

// ------------------ CATEGORIES CRUD ------------------

export const AdminCategoriesPage: React.FC = () => {
  const { categories, refreshPlatform } = usePlatform();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parentId, setParentId] = useState<number | "">("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await api.post("/admin/categories/", {
        name: name.trim(),
        slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description,
        parent: parentId || null,
      });
      setName("");
      setDescription("");
      setParentId("");
      refreshPlatform();
      toast({ title: "Category created", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleDelete = async (id: number) => {
    await api.delete(`/admin/categories/${id}/`);
    refreshPlatform();
    toast({ title: "Category deleted", type: "info" });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / TAXONOMY</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Categories &amp; subtopics</h1>
        <p className="text-sm text-[#625e77]">Manage the multi-level course taxonomy shown in the marketplace</p>
      </div>

      <form onSubmit={handleCreate} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Category Name</label>
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Parent (Optional)</label>
          <select value={parentId} onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : "")} className={fieldCls}>
            <option value="">Top-Level Category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Description</label>
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={fieldCls} />
        </div>
        <Button type="submit"><Plus className="h-4 w-4" /> Add Category</Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat: Category) => (
          <div key={cat.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#191631]">{cat.name}</h3>
              <button onClick={() => handleDelete(cat.id)} className="text-[#625e77] hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#625e77]">{cat.course_count ?? 0} published courses</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(cat.subcategories || []).map((sub) => (
                <span key={sub.id} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#f1eff7] text-[#191631] text-[11px] font-medium">
                  {sub.name}
                  <button onClick={() => handleDelete(sub.id)} className="text-[#625e77] hover:text-red-600">×</button>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ------------------ CURRICULUM BUILDER (FOLIO 2:59) ------------------

export const AdminCurriculumBuilderPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [selectedCourseId, setSelectedCourseId] = useState<number | "">(
    searchParams.get("courseId") ? Number(searchParams.get("courseId")) : ""
  );
  const { toast } = useToast();
  const [dragSectionId, setDragSectionId] = useState<number | null>(null);
  const [newSecTitle, setNewSecTitle] = useState("");
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [targetSecId, setTargetSecId] = useState<number | "">("");

  const { data: coursesRes } = useQuery({
    queryKey: ["admin-courses-list"],
    queryFn: async () => (await api.get("/admin/courses/", { params: { page_size: 100 } })).data.results as Course[],
  });

  useEffect(() => {
    if (!selectedCourseId && coursesRes && coursesRes.length > 0) {
      setSelectedCourseId(coursesRes[0].id);
    }
  }, [coursesRes, selectedCourseId]);

  const { data: curriculum, refetch } = useQuery({
    queryKey: ["admin-curriculum", selectedCourseId],
    queryFn: async () => (await api.get(`/admin/courses/${selectedCourseId}/curriculum/`)).data,
    enabled: !!selectedCourseId,
  });

  const sections: CourseSection[] = curriculum?.sections || [];

  const handleReorderSections = async (newOrderIds: number[]) => {
    await api.post(`/admin/courses/${selectedCourseId}/reorder_sections/`, { section_ids: newOrderIds });
    refetch();
    toast({ title: "Sections reordered", type: "success" });
  };

  const handleReorderLessons = async (sectionId: number, lessonIds: number[]) => {
    await api.post(`/admin/courses/${selectedCourseId}/reorder_lessons/`, { section_id: sectionId, lesson_ids: lessonIds });
    refetch();
    toast({ title: "Lessons reordered", type: "success" });
  };

  const handleAddSection = async () => {
    if (!newSecTitle.trim() || !selectedCourseId) return;
    await api.post("/admin/sections/", { course: selectedCourseId, title: newSecTitle.trim(), order: sections.length + 1 });
    setNewSecTitle("");
    refetch();
    toast({ title: "Section added", type: "success" });
  };

  const handleAddLesson = async () => {
    const sid = targetSecId || sections[0]?.id;
    if (!sid || !newLessonTitle.trim()) return;
    await api.post("/admin/lessons/", {
      section: sid,
      title: newLessonTitle.trim(),
      lesson_type: "video",
      video_url: "/media/videos/intro-engineering.webm",
      duration_minutes: 10,
      duration_seconds: 12,
      order: 99,
    });
    setNewLessonTitle("");
    refetch();
    toast({ title: "Lesson added", type: "success" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / CURRICULUM</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Curriculum builder</h1>
          <p className="text-sm text-[#625e77]">Drag-and-drop sections, reorder lessons, and toggle free previews</p>
        </div>
        <select
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(Number(e.target.value))}
          className="h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm font-semibold text-[#191631] max-w-sm focus:outline-none focus:border-[#562bd7]"
        >
          {(coursesRes || []).map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-[14px] border border-[#e6e2ee] bg-white p-5">
        <div className="flex gap-2">
          <input type="text" value={newSecTitle} onChange={(e) => setNewSecTitle(e.target.value)} placeholder="New section title" className={`${fieldCls} flex-1`} />
          <Button size="sm" onClick={handleAddSection}>+ Section</Button>
        </div>
        <div className="flex gap-2">
          <select value={targetSecId} onChange={(e) => setTargetSecId(Number(e.target.value))} className="h-10 px-2.5 rounded-[8px] border border-[#e6e2ee] text-xs bg-white text-[#191631] max-w-[160px]">
            <option value="">First Section</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <input type="text" value={newLessonTitle} onChange={(e) => setNewLessonTitle(e.target.value)} placeholder="New video lesson title" className={`${fieldCls} flex-1`} />
          <Button size="sm" onClick={handleAddLesson}>+ Lesson</Button>
        </div>
      </div>

      <div className="space-y-4">
        {sections.map((sec, sIdx) => (
          <div
            key={sec.id}
            draggable
            onDragStart={() => setDragSectionId(sec.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragSectionId || dragSectionId === sec.id) return;
              const ids = sections.map((s) => s.id);
              const from = ids.indexOf(dragSectionId);
              const to = ids.indexOf(sec.id);
              ids.splice(from, 1);
              ids.splice(to, 0, dragSectionId);
              handleReorderSections(ids);
              setDragSectionId(null);
            }}
            className="rounded-[12px] border border-[#e6e2ee] bg-white overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#f1eff7] border-b border-[#e6e2ee] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GripVertical className="h-4 w-4 text-[#625e77] cursor-grab" />
                <span className="text-xs font-bold text-[#562bd7]">0{sIdx + 1}</span>
                <span className="text-sm font-bold text-[#191631]">{sec.title}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={sIdx === 0}
                  onClick={() => {
                    const ids = sections.map((s) => s.id);
                    [ids[sIdx - 1], ids[sIdx]] = [ids[sIdx], ids[sIdx - 1]];
                    handleReorderSections(ids);
                  }}
                  className="p-1.5 rounded hover:bg-white disabled:opacity-30 text-[#191631]"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  disabled={sIdx === sections.length - 1}
                  onClick={() => {
                    const ids = sections.map((s) => s.id);
                    [ids[sIdx + 1], ids[sIdx]] = [ids[sIdx], ids[sIdx + 1]];
                    handleReorderSections(ids);
                  }}
                  className="p-1.5 rounded hover:bg-white disabled:opacity-30 text-[#191631]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={async () => {
                    await api.delete(`/admin/sections/${sec.id}/`);
                    refetch();
                  }}
                  className="p-1.5 rounded hover:bg-red-50 text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#e6e2ee]">
              {sec.lessons.map((lsn: Lesson, lIdx: number) => (
                <div key={lsn.id} className="px-5 py-3 flex items-center justify-between text-xs hover:bg-[#faf9fc]">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-[#191631]">{lsn.title}</span>
                    <Badge variant="neutral">{lsn.lesson_type}</Badge>
                    {lsn.is_free_preview && <Badge variant="success">Free Preview</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await api.patch(`/admin/lessons/${lsn.id}/`, { is_free_preview: !lsn.is_free_preview });
                        refetch();
                      }}
                      className="text-[#562bd7] font-semibold hover:underline"
                    >
                      {lsn.is_free_preview ? "Disable Preview" : "Enable Preview"}
                    </button>
                    <button
                      disabled={lIdx === 0}
                      onClick={() => {
                        const ids = sec.lessons.map((l) => l.id);
                        [ids[lIdx - 1], ids[lIdx]] = [ids[lIdx], ids[lIdx - 1]];
                        handleReorderLessons(sec.id, ids);
                      }}
                      className="p-1 hover:bg-[#f1eaff] rounded disabled:opacity-30 text-[#191631]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={async () => {
                        await api.delete(`/admin/lessons/${lsn.id}/`);
                        refetch();
                      }}
                      className="p-1 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ------------------ MEDIA LIBRARY ------------------

export const AdminMediaLibraryPage: React.FC = () => {
  const [typeFilter, setTypeFilter] = useState("");
  const [q, setQ] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [previewAsset, setPreviewAsset] = useState<{ title: string; file_url: string; file_type: string } | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data } = useQuery({
    queryKey: ["admin-media", typeFilter, q],
    queryFn: async () =>
      (await api.get("/admin/media/", { params: { file_type: typeFilter || undefined, search: q || undefined, page_size: 50 } })).data,
  });

  const assets = data?.results || [];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", file.name);
    setProgress(10);
    try {
      await api.post("/admin/media/", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (ev) => {
          if (ev.total) setProgress(Math.round((ev.loaded / ev.total) * 100));
        },
      });
      queryClient.invalidateQueries({ queryKey: ["admin-media"] });
      toast({ title: "Media uploaded", description: file.name, type: "success" });
    } catch (err) {
      toast({ title: "Upload failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ASSETS</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Media library</h1>
          <p className="text-sm text-[#625e77]">Local prototype media storage for course videos, images, and PDF guides</p>
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[9px] bg-[#562bd7] text-white text-sm font-semibold cursor-pointer hover:bg-[#4620b8] transition-colors">
          <Upload className="h-4 w-4" /> Upload Media File
          <input type="file" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {progress !== null && (
        <div className="rounded-[10px] bg-white border border-[#e6e2ee] p-3.5">
          <div className="flex justify-between text-xs font-semibold text-[#191631] mb-1.5">
            <span>Uploading...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-[#f1eff7] rounded-full overflow-hidden">
            <div className="h-full bg-[#562bd7]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search media..." className={`${fieldCls} flex-1 min-w-[200px]`} />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-10 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm text-[#191631]">
          <option value="">All Types</option>
          <option value="video">Videos</option>
          <option value="image">Images</option>
          <option value="pdf">PDFs</option>
          <option value="document">Documents</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {assets.map((a: { id: number; title: string; file_url: string; file_type: string; file_size: number }) => (
          <div key={a.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-[8px] bg-[#f1eaff] flex items-center justify-center shrink-0">
                  {a.file_type === "video" ? <Film className="h-4 w-4 text-[#562bd7]" /> : a.file_type === "image" ? <ImageIcon className="h-4 w-4 text-[#176348]" /> : <FileText className="h-4 w-4 text-[#b45309]" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#191631] truncate">{a.title}</p>
                  <p className="text-xs text-[#625e77]">{a.file_type.toUpperCase()} • {Math.round(a.file_size / 1024)} KB</p>
                </div>
              </div>
              <button
                onClick={async () => {
                  await api.delete(`/admin/media/${a.id}/`);
                  queryClient.invalidateQueries({ queryKey: ["admin-media"] });
                  toast({ title: "Media deleted", type: "info" });
                }}
                className="text-[#625e77] hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => setPreviewAsset(a)}>
                <Eye className="h-3.5 w-3.5" /> Preview
              </Button>
              <a href={resolveMediaUrl(a.file_url)} target="_blank" rel="noreferrer" className="flex-1">
                <Button size="sm" variant="secondary" className="w-full">Open URL</Button>
              </a>
            </div>
          </div>
        ))}
      </div>

      <Modal open={!!previewAsset} onClose={() => setPreviewAsset(null)} title={previewAsset?.title || "Media Preview"} maxWidth="max-w-2xl">
        {previewAsset?.file_type === "video" ? (
          <video src={resolveMediaUrl(previewAsset.file_url)} controls className="w-full rounded-[10px] bg-[#24134d] aspect-video" />
        ) : previewAsset?.file_type === "image" ? (
          <img src={resolveMediaUrl(previewAsset.file_url)} alt={previewAsset.title} className="w-full rounded-[10px] max-h-96 object-contain" />
        ) : (
          <div className="p-6 text-center space-y-3">
            <FileText className="h-10 w-10 text-[#562bd7] mx-auto" />
            <a href={resolveMediaUrl(previewAsset?.file_url)} target="_blank" rel="noreferrer">
              <Button>Download / View Document</Button>
            </a>
          </div>
        )}
      </Modal>
    </div>
  );
};
