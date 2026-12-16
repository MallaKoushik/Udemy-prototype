import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, CheckCircle2, ClipboardCheck, Clock, RotateCcw, XCircle } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";

interface QuizQuestion {
  id: number;
  question_text: string;
  question_type: "mcq" | "true_false";
  marks: number;
  options: Array<{ id: number; option_text: string }>;
}

interface QuizResultReview {
  question_id: number;
  question_text: string;
  selected_option_id: number | null;
  correct_option_id: number | null;
  correct_option_text: string;
  is_correct: boolean;
  marks: number;
  explanation: string;
}

export const LearnerAssessmentsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuizId = searchParams.get("quizId");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [activeQuizId, setActiveQuizId] = useState<number | null>(initialQuizId ? Number(initialQuizId) : null);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    attempt: { percentage: number; passed: boolean; score: number; total_marks: number };
    review: QuizResultReview[];
    certificate_issued: boolean;
    certificate_id: string | null;
  } | null>(null);

  const [assignTexts, setAssignTexts] = useState<Record<number, string>>({});

  const { data: overview, isLoading } = useQuery({
    queryKey: ["learner-assessments"],
    queryFn: async () => (await api.get("/learner/assessments/")).data,
  });

  const { data: quizDetail } = useQuery({
    queryKey: ["learner-quiz-detail", activeQuizId],
    queryFn: async () => (await api.get(`/learner/quizzes/${activeQuizId}/`)).data,
    enabled: !!activeQuizId,
  });

  useEffect(() => {
    if (quizDetail?.quiz && !submitResult) {
      setSecondsLeft((quizDetail.quiz.time_limit_minutes || 15) * 60);
      setStartTime(Date.now());
      setCurrentQIdx(0);
      setAnswers({});
    }
  }, [quizDetail?.quiz?.id]);

  useEffect(() => {
    if (!activeQuizId || submitResult || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [activeQuizId, submitResult, secondsLeft]);

  const handleOpenQuiz = (id: number) => {
    setSubmitResult(null);
    setActiveQuizId(id);
  };

  const handleCloseQuiz = () => {
    setActiveQuizId(null);
    setSubmitResult(null);
    setSearchParams(new URLSearchParams());
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuizId) return;
    setSubmitting(true);
    try {
      const elapsed = Math.max(1, Math.floor((Date.now() - startTime) / 1000));
      const res = await api.post(`/learner/quizzes/${activeQuizId}/submit/`, {
        answers,
        time_taken_seconds: elapsed,
      });
      setSubmitResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["learner-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["learner-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["learner-certificates"] });
      toast({
        title: res.data.attempt.passed ? "Knowledge check passed!" : "Try again",
        description: `Score: ${res.data.attempt.percentage}%`,
        type: res.data.attempt.passed ? "success" : "info",
      });
      if (res.data.certificate_issued) {
        toast({ title: "Certificate Generated!", description: `ID: ${res.data.certificate_id}`, type: "success" });
      }
    } catch (err) {
      toast({ title: "Submission failed", description: getErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitAssignment = async (assignmentId: number) => {
    const text = (assignTexts[assignmentId] || "").trim();
    if (!text) return;
    try {
      await api.post(`/learner/assignments/${assignmentId}/submit/`, { submission_text: text });
      queryClient.invalidateQueries({ queryKey: ["learner-assessments"] });
      toast({ title: "Assignment Submitted", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const questions: QuizQuestion[] = quizDetail?.quiz?.questions || [];
  const currentQ = questions[currentQIdx];
  const letters = ["A", "B", "C", "D", "E"];

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / PRACTICE</p>
        <h1 className="text-[34px] sm:text-[43px] font-bold tracking-[-0.04em] text-[#191631]">Knowledge checks</h1>
        <p className="text-[16px] text-[#625e77]">Complete timed quizzes, review explanations, and submit assignments.</p>
      </div>

      {isLoading ? (
        <div className="h-48 rounded-[14px] bg-white border border-[#e6e2ee] animate-pulse" />
      ) : (
        <>
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-4">
            <h2 className="text-[20px] font-bold text-[#191631]">Quizzes &amp; Practice Tests</h2>
            {(overview?.quizzes || []).length === 0 ? (
              <p className="text-sm text-[#625e77]">Enroll in a course to unlock quizzes and practice tests.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(overview?.quizzes || []).map((qz: { id: number; title: string; course_title: string; quiz_type: string; time_limit_minutes: number; passing_score_pct: number; question_count: number; attempts_used: number; max_attempts: number; best_score: number | null; passed: boolean }) => (
                  <div key={qz.id} className="rounded-[12px] border border-[#e6e2ee] p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <Badge variant="default">
                          {qz.quiz_type === "practice_test" ? "Practice test" : "Graded quiz"}
                        </Badge>
                        {qz.passed && <Badge variant="success">Passed ({qz.best_score}%)</Badge>}
                      </div>
                      <h3 className="text-[17px] font-bold text-[#191631] mt-1">{qz.title}</h3>
                      <p className="text-xs text-[#625e77] mt-0.5">{qz.course_title}</p>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs text-[#625e77]">
                        <span>{qz.question_count} questions</span>
                        <span>· {qz.time_limit_minutes} mins</span>
                        <span>· Pass: {qz.passing_score_pct}%</span>
                        <span>· Attempts: {qz.attempts_used}/{qz.max_attempts}</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={qz.attempts_used >= qz.max_attempts}
                      onClick={() => handleOpenQuiz(qz.id)}
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      {qz.attempts_used >= qz.max_attempts ? "Max attempts used" : qz.attempts_used > 0 ? "Retake quiz" : "Start quiz"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(overview?.assignments || []).length > 0 && (
            <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-4">
              <h2 className="text-[20px] font-bold text-[#191631]">Course Assignments</h2>
              <div className="space-y-4">
                {overview.assignments.map((asn: { id: number; title: string; course_title: string; instructions: string; max_marks: number; submission: { submission_text: string; status: string; score: number | null; feedback: string } | null }) => (
                  <div key={asn.id} className="rounded-[12px] border border-[#e6e2ee] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#191631]">{asn.title}</h3>
                        <p className="text-xs text-[#625e77]">{asn.course_title} · Max Marks: {asn.max_marks}</p>
                      </div>
                      {asn.submission && (
                        <Badge variant={asn.submission.status === "graded" ? "success" : "warning"}>
                          {asn.submission.status.toUpperCase()}
                          {asn.submission.score !== null ? ` (${asn.submission.score}/${asn.max_marks})` : ""}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-[#191631]">{asn.instructions}</p>
                    {asn.submission?.feedback && (
                      <div className="rounded-[8px] bg-[#f1eaff] p-3 text-xs text-[#562bd7]">
                        <strong>Feedback:</strong> {asn.submission.feedback}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={assignTexts[asn.id] ?? asn.submission?.submission_text ?? ""}
                      onChange={(e) => setAssignTexts((p) => ({ ...p, [asn.id]: e.target.value }))}
                      placeholder="Enter your assignment solution..."
                      className="w-full p-3 rounded-[8px] border border-[#e6e2ee] text-sm"
                    />
                    <Button size="sm" onClick={() => handleSubmitAssignment(asn.id)}>
                      {asn.submission ? "Update submission" : "Submit assignment"}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-[24px] space-y-3">
            <h2 className="text-[20px] font-bold text-[#191631]">Attempt History</h2>
            {(overview?.attempt_history || []).length === 0 ? (
              <p className="text-sm text-[#625e77]">No quiz attempts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f1eff7] text-[11px] font-semibold uppercase text-[#625e77]">
                    <tr>
                      <th className="py-2.5 px-3">Quiz</th>
                      <th className="py-2.5 px-3">Course</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">Result</th>
                      <th className="py-2.5 px-3">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6e2ee]">
                    {overview.attempt_history.map((a: { id: number; quiz_title: string; course_title: string; score: number; total_marks: number; percentage: number; passed: boolean; submitted_at: string }) => (
                      <tr key={a.id}>
                        <td className="py-3 px-3 font-semibold text-[#191631]">{a.quiz_title}</td>
                        <td className="py-3 px-3 text-[#625e77]">{a.course_title}</td>
                        <td className="py-3 px-3 font-bold">{a.score}/{a.total_marks} ({a.percentage}%)</td>
                        <td className="py-3 px-3"><Badge variant={a.passed ? "success" : "danger"}>{a.passed ? "Passed" : "Try again"}</Badge></td>
                        <td className="py-3 px-3 text-xs text-[#625e77]">{new Date(a.submitted_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Figma-styled Knowledge Check Modal (Matches 2:35, 3:2, 3:5) */}
      <Modal
        open={!!activeQuizId}
        onClose={handleCloseQuiz}
        title={quizDetail?.quiz?.title || "Knowledge check"}
        subtitle={quizDetail?.quiz?.course_title}
        maxWidth="max-w-2xl"
      >
        {!quizDetail ? (
          <p className="text-sm text-[#625e77] py-6 text-center">Loading questions...</p>
        ) : submitResult ? (
          <div className="space-y-5">
            <div className={`rounded-[12px] p-5 border ${submitResult.attempt.passed ? "bg-[#ddf5e8] border-[#b7e8cd]" : "bg-amber-50 border-amber-200"}`}>
              <div className="flex items-center gap-3">
                {submitResult.attempt.passed ? (
                  <CheckCircle2 className="h-8 w-8 text-[#176348] shrink-0" />
                ) : (
                  <XCircle className="h-8 w-8 text-[#9a530a] shrink-0" />
                )}
                <div>
                  <h3 className="text-xl font-bold text-[#191631]">
                    {submitResult.attempt.passed ? "Knowledge check passed" : "Almost there — try again"}
                  </h3>
                  <p className="text-sm text-[#191631]">
                    Score: <strong>{submitResult.attempt.score}/{submitResult.attempt.total_marks}</strong> ({submitResult.attempt.percentage}%)
                  </p>
                </div>
              </div>
              {submitResult.certificate_issued && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] bg-white text-xs font-bold text-[#176348]">
                  <Award className="h-4 w-4" /> Certificate Issued: {submitResult.certificate_id}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-[#191631]">Answer explanations</h4>
              {submitResult.review.map((r, idx) => (
                <div key={r.question_id} className="rounded-[10px] border border-[#e6e2ee] p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#191631]">Q{idx + 1}. {r.question_text}</p>
                    <Badge variant={r.is_correct ? "success" : "danger"}>{r.is_correct ? "Correct" : "Incorrect"}</Badge>
                  </div>
                  <p className="text-[#176348] font-semibold">Correct answer: {r.correct_option_text}</p>
                  {r.explanation && <p className="text-[#625e77]">{r.explanation}</p>}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSubmitResult(null)}>
                <RotateCcw className="h-4 w-4" /> Try again
              </Button>
              <Button onClick={handleCloseQuiz}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between bg-[#faf9fd] px-4 py-2.5 rounded-[8px] border border-[#e6e2ee] text-xs">
              <span className="font-bold text-[#562bd7]">
                QUESTION {currentQIdx + 1} OF {questions.length}
              </span>
              <span className="flex items-center gap-1.5 font-mono font-bold text-[#562bd7]">
                <Clock className="h-4 w-4" />
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  onClick={() => setCurrentQIdx(idx)}
                  className={`h-7 w-7 rounded-[6px] text-xs font-bold ${
                    idx === currentQIdx
                      ? "bg-[#562bd7] text-white"
                      : answers[q.id]
                      ? "bg-[#f1eaff] text-[#562bd7]"
                      : "bg-[#faf9fd] text-[#625e77] border border-[#e6e2ee]"
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            {currentQ && (
              <div className="space-y-3">
                <p className="text-[17px] font-semibold text-[#191631]">{currentQ.question_text}</p>
                <div className="space-y-2.5">
                  {currentQ.options.map((opt, optIdx) => {
                    const selected = answers[currentQ.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((p) => ({ ...p, [currentQ.id]: opt.id }))}
                        className={`w-full text-left p-[13px] rounded-[8px] text-[14px] font-semibold transition-colors flex items-center gap-3 ${
                          selected
                            ? "bg-[#562bd7] text-white"
                            : "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]"
                        }`}
                      >
                        <span className="font-bold w-4">{letters[optIdx] || "•"}</span>
                        <span>{opt.option_text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-[#e6e2ee]">
              <Button variant="outline" size="sm" disabled={currentQIdx === 0} onClick={() => setCurrentQIdx((i) => i - 1)}>
                Previous
              </Button>
              {currentQIdx < questions.length - 1 ? (
                <Button size="sm" onClick={() => setCurrentQIdx((i) => i + 1)}>Next question →</Button>
              ) : (
                <Button size="sm" onClick={handleSubmitQuiz} disabled={submitting}>
                  {submitting ? "Scoring..." : "Submit assessment →"}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
