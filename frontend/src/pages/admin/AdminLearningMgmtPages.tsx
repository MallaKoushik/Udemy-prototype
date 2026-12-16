import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, CheckCircle2, Download, Eye, EyeOff, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { api, getErrorMessage, resolveApiUrl } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { Certificate, Course, CourseReview, User } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const fieldCls =
  "w-full h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";

export const AdminAssessmentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [courseId, setCourseId] = useState<number | "">("");
  const [title, setTitle] = useState("");
  const [quizType, setQuizType] = useState<"quiz" | "practice_test">("quiz");
  const [passingPct, setPassingPct] = useState(70);
  const [timeLimit, setTimeLimit] = useState(15);

  const { data: quizzesRes } = useQuery({
    queryKey: ["admin-quizzes"],
    queryFn: async () => (await api.get("/admin/quizzes/", { params: { page_size: 50 } })).data,
  });

  const { data: coursesList } = useQuery({
    queryKey: ["admin-courses-select"],
    queryFn: async () => (await api.get("/admin/courses/", { params: { page_size: 100 } })).data.results as Course[],
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !title.trim()) return;
    try {
      await api.post("/admin/quizzes/", {
        course: courseId,
        title: title.trim(),
        quiz_type: quizType,
        passing_score_pct: passingPct,
        time_limit_minutes: timeLimit,
        max_attempts: 5,
      });
      setTitle("");
      queryClient.invalidateQueries({ queryKey: ["admin-quizzes"] });
      toast({ title: "Quiz created", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ASSESSMENTS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Assessments &amp; quizzes</h1>
        <p className="text-sm text-[#625e77]">Create quizzes and practice tests with configurable pass scores and timers</p>
      </div>

      <form onSubmit={handleCreate} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Course</label>
          <select required value={courseId} onChange={(e) => setCourseId(Number(e.target.value))} className={fieldCls}>
            <option value="">Select course</option>
            {(coursesList || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Quiz Title</label>
          <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={fieldCls} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Type</label>
          <select value={quizType} onChange={(e) => setQuizType(e.target.value as "quiz" | "practice_test")} className={fieldCls}>
            <option value="quiz">Graded Quiz</option>
            <option value="practice_test">Practice Test</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Pass % / Mins</label>
          <div className="flex gap-1.5">
            <input type="number" value={passingPct} onChange={(e) => setPassingPct(Number(e.target.value))} className="w-1/2 h-10 px-2 rounded-[9px] border border-[#e6e2ee] text-sm" />
            <input type="number" value={timeLimit} onChange={(e) => setTimeLimit(Number(e.target.value))} className="w-1/2 h-10 px-2 rounded-[9px] border border-[#e6e2ee] text-sm" />
          </div>
        </div>
        <Button type="submit"><Plus className="h-4 w-4" /> Add Quiz</Button>
      </form>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Quiz Title</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Questions</th>
              <th className="py-3 px-5">Pass / Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {(quizzesRes?.results || []).map((q: { id: number; title: string; course_title: string; quiz_type: string; question_count: number; passing_score_pct: number; time_limit_minutes: number }, idx: number) => (
              <tr key={q.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5 font-bold text-[#191631]">{q.title}</td>
                <td className="py-3.5 px-4 text-xs text-[#625e77]">{q.course_title}</td>
                <td className="py-3.5 px-4"><Badge variant="neutral">{q.quiz_type}</Badge></td>
                <td className="py-3.5 px-4 text-xs font-semibold text-[#191631]">{q.question_count}</td>
                <td className="py-3.5 px-5 text-xs text-[#625e77]">{q.passing_score_pct}% • {q.time_limit_minutes}m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminQuestionBankPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [quizId, setQuizId] = useState<number | "">("");
  const [qText, setQText] = useState("");
  const [qType, setQType] = useState<"mcq" | "true_false">("mcq");
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [explanation, setExplanation] = useState("");

  const { data: quizzesRes } = useQuery({
    queryKey: ["admin-quizzes-all"],
    queryFn: async () => (await api.get("/admin/quizzes/", { params: { page_size: 100 } })).data.results,
  });

  const { data: questionsRes } = useQuery({
    queryKey: ["admin-questions", quizId],
    queryFn: async () => (await api.get("/admin/questions/", { params: { quiz: quizId || undefined, page_size: 50 } })).data,
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizId || !qText.trim()) return;
    const options =
      qType === "true_false"
        ? [
            { option_text: "True", is_correct: true },
            { option_text: "False", is_correct: false },
          ]
        : [
            { option_text: opt1.trim(), is_correct: true },
            { option_text: opt2.trim(), is_correct: false },
          ];
    await api.post("/admin/questions/", {
      quiz: quizId,
      question_text: qText.trim(),
      question_type: qType,
      marks: 2,
      explanation,
      options,
    });
    setQText("");
    setOpt1("");
    setOpt2("");
    setExplanation("");
    queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
    toast({ title: "Question added to bank", type: "success" });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / QUESTION BANK</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Question bank</h1>
        <p className="text-sm text-[#625e77]">Add and manage MCQ and True/False questions across all quizzes</p>
      </div>

      <form onSubmit={handleAdd} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select required value={quizId} onChange={(e) => setQuizId(Number(e.target.value))} className={fieldCls}>
            <option value="">Select Quiz</option>
            {(quizzesRes || []).map((qz: { id: number; title: string }) => <option key={qz.id} value={qz.id}>{qz.title}</option>)}
          </select>
          <select value={qType} onChange={(e) => setQType(e.target.value as "mcq" | "true_false")} className={fieldCls}>
            <option value="mcq">Multiple Choice</option>
            <option value="true_false">True / False</option>
          </select>
          <input type="text" value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Answer explanation" className={fieldCls} />
        </div>
        <input type="text" required value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Question text..." className={fieldCls} />
        {qType === "mcq" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" required value={opt1} onChange={(e) => setOpt1(e.target.value)} placeholder="Correct option" className={fieldCls} />
            <input type="text" required value={opt2} onChange={(e) => setOpt2(e.target.value)} placeholder="Distractor option" className={fieldCls} />
          </div>
        )}
        <Button type="submit" size="sm"><Plus className="h-4 w-4" /> Save Question</Button>
      </form>

      <div className="space-y-3">
        {(questionsRes?.results || []).map((q: { id: number; question_text: string; question_type: string; marks: number; options: Array<{ id: number; option_text: string; is_correct: boolean }> }) => (
          <div key={q.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 space-y-2.5">
            <div className="flex justify-between items-start gap-2">
              <p className="text-sm font-bold text-[#191631]">{q.question_text}</p>
              <button
                onClick={async () => {
                  await api.delete(`/admin/questions/${q.id}/`);
                  queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
                }}
                className="text-red-500 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {q.options.map((o) => (
                <span key={o.id} className={`text-xs px-2.5 py-1 rounded-[7px] border ${o.is_correct ? "bg-[#ddf5e8] border-[#176348]/25 text-[#176348] font-semibold" : "bg-[#faf9fc] border-[#e6e2ee] text-[#625e77]"}`}>
                  {o.option_text}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminAssignmentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [scores, setScores] = useState<Record<number, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<number, string>>({});

  const { data: subsRes } = useQuery({
    queryKey: ["admin-submissions"],
    queryFn: async () => (await api.get("/admin/submissions/", { params: { page_size: 50 } })).data,
  });

  const handleGrade = async (id: number) => {
    await api.post(`/admin/submissions/${id}/grade/`, {
      score: Number(scores[id] || 85),
      feedback: feedbacks[id] || "Well-structured implementation brief.",
      status: "graded",
    });
    queryClient.invalidateQueries({ queryKey: ["admin-submissions"] });
    toast({ title: "Submission graded & learner notified", type: "success" });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ASSIGNMENTS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Assignments &amp; grading</h1>
        <p className="text-sm text-[#625e77]">Review learner capstone submissions and publish grades with feedback</p>
      </div>
      <div className="space-y-4">
        {(subsRes?.results || []).length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-10 text-center text-sm text-[#625e77]">No assignment submissions yet.</div>
        ) : (
          (subsRes?.results || []).map((s: { id: number; assignment_title: string; course_title: string; user_name: string; user_email: string; submission_text: string; status: string; score: number | null; max_marks: number }) => (
            <div key={s.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-bold text-[#191631]">{s.assignment_title}</p>
                  <p className="text-xs text-[#625e77]">{s.course_title} • {s.user_name} ({s.user_email})</p>
                </div>
                <Badge variant={s.status === "graded" ? "success" : "warning"}>
                  {s.status.toUpperCase()} {s.score !== null ? `(${s.score}/${s.max_marks})` : ""}
                </Badge>
              </div>
              <p className="text-sm bg-[#faf9fd] p-3.5 rounded-[8px] border border-[#e6e2ee] text-[#191631]">{s.submission_text}</p>
              <div className="flex flex-wrap gap-2">
                <input type="number" placeholder="Score" value={scores[s.id] ?? (s.score ?? "")} onChange={(e) => setScores((p) => ({ ...p, [s.id]: e.target.value }))} className="w-24 h-9 px-2.5 rounded-[8px] border border-[#e6e2ee] text-xs" />
                <input type="text" placeholder="Feedback for learner..." value={feedbacks[s.id] || ""} onChange={(e) => setFeedbacks((p) => ({ ...p, [s.id]: e.target.value }))} className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs min-w-[200px]" />
                <Button size="sm" onClick={() => handleGrade(s.id)}><CheckCircle2 className="h-3.5 w-3.5" /> Publish Grade</Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AdminCertificatesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [userId, setUserId] = useState<number | "">("");
  const [courseId, setCourseId] = useState<number | "">("");

  const { data: certsRes } = useQuery({
    queryKey: ["admin-certificates"],
    queryFn: async () => (await api.get("/admin/certificates/", { params: { page_size: 50 } })).data,
  });

  const { data: learnersRes } = useQuery({
    queryKey: ["admin-learners-select"],
    queryFn: async () => (await api.get("/admin/learners/", { params: { page_size: 100 } })).data.results as User[],
  });

  const { data: coursesRes } = useQuery({
    queryKey: ["admin-courses-select"],
    queryFn: async () => (await api.get("/admin/courses/", { params: { page_size: 100 } })).data.results as Course[],
  });

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !courseId) return;
    await api.post("/admin/certificates/issue/", { user_id: userId, course_id: courseId });
    queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
    toast({ title: "Certificate issued", type: "success" });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / CREDENTIALS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Certificates management</h1>
        <p className="text-sm text-[#625e77]">Issue, download, verify, or revoke learner completion certificates</p>
      </div>

      <form onSubmit={handleIssue} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-wrap gap-3 items-end">
        <select required value={userId} onChange={(e) => setUserId(Number(e.target.value))} className="flex-1 h-10 px-3 rounded-[9px] border border-[#e6e2ee] text-sm bg-white min-w-[200px]">
          <option value="">Select Learner</option>
          {(learnersRes || []).map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.email})</option>)}
        </select>
        <select required value={courseId} onChange={(e) => setCourseId(Number(e.target.value))} className="flex-1 h-10 px-3 rounded-[9px] border border-[#e6e2ee] text-sm bg-white min-w-[200px]">
          <option value="">Select Course</option>
          {(coursesRes || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <Button type="submit"><Award className="h-4 w-4" /> Issue Certificate</Button>
      </form>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Certificate ID</th>
              <th className="py-3 px-4">Learner</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {(certsRes?.results || []).map((c: Certificate, idx: number) => (
              <tr key={c.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#191631]">{c.certificate_id}</td>
                <td className="py-3.5 px-4 text-xs">
                  <p className="font-bold text-[#191631]">{c.learner_name}</p>
                  <p className="text-[#625e77]">{c.user_email}</p>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#191631]">{c.course_title}</td>
                <td className="py-3.5 px-4"><Badge variant={c.is_revoked ? "danger" : "success"}>{c.is_revoked ? "Revoked" : "Valid"}</Badge></td>
                <td className="py-3.5 px-5 text-right space-x-2">
                  <a href={resolveApiUrl(`/api/certificates/${c.certificate_id}/pdf/`)} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5" /> PDF</Button>
                  </a>
                  <Button
                    size="sm"
                    variant={c.is_revoked ? "secondary" : "destructive"}
                    onClick={async () => {
                      await api.post(`/admin/certificates/${c.id}/revoke/`);
                      queryClient.invalidateQueries({ queryKey: ["admin-certificates"] });
                    }}
                  >
                    {c.is_revoked ? "Restore" : "Revoke"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminReviewsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data } = useQuery({
    queryKey: ["admin-reviews"],
    queryFn: async () => (await api.get("/admin/reviews/", { params: { page_size: 50 } })).data,
  });

  const reviews: CourseReview[] = data?.results || [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / REVIEWS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Reviews &amp; ratings moderation</h1>
        <p className="text-sm text-[#625e77]">Control review visibility and automatically recalculate course ratings</p>
      </div>
      <div className="space-y-3">
        {reviews.map((r) => (
          <div key={r.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#191631]">{r.course_title}</span>
                <Badge variant={r.is_visible ? "success" : "neutral"}>{r.is_visible ? "Visible" : "Hidden"}</Badge>
                {r.is_demo && <Badge variant="neutral">Demo Review</Badge>}
                {r.is_reported && <Badge variant="danger"><ShieldAlert className="h-3 w-3 mr-1" /> Reported</Badge>}
              </div>
              <p className="text-xs text-[#625e77]">By {r.user_name} • Rating: <span className="font-semibold text-[#9a530a]">{r.rating}/5</span></p>
              <p className="text-sm text-[#191631]">{r.comment}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await api.post(`/admin/reviews/${r.id}/toggle_visibility/`);
                  queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
                  toast({ title: "Review visibility updated", type: "success" });
                }}
              >
                {r.is_visible ? <><EyeOff className="h-3.5 w-3.5" /> Hide</> : <><Eye className="h-3.5 w-3.5" /> Show</>}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
