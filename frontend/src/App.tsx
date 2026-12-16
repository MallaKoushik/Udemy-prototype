import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/context/AuthContext";
import { PlatformProvider } from "@/context/PlatformContext";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ProtectedRoute } from "@/components/ProtectedRoute";

import { PublicLayout } from "@/layouts/PublicLayout";
import { LearnerLayout } from "@/layouts/LearnerLayout";
import { AdminLayout } from "@/layouts/AdminLayout";

import { HomePage } from "@/pages/public/HomePage";
import { CoursesCatalogPage } from "@/pages/public/CoursesCatalogPage";
import { CourseDetailsPage } from "@/pages/public/CourseDetailsPage";
import { CartPage } from "@/pages/public/CartPage";
import { CheckoutPage } from "@/pages/public/CheckoutPage";
import { AboutPage, PrivacyPage, TermsPage, VerifyCertificatePage } from "@/pages/public/InfoPages";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "@/pages/auth/AuthPages";

import { LearnerDashboardPage } from "@/pages/learner/LearnerDashboardPage";
import { MyLearningPage } from "@/pages/learner/MyLearningPage";
import { CoursePlayerPage } from "@/pages/learner/CoursePlayerPage";
import { LearnerAssessmentsPage } from "@/pages/learner/LearnerAssessmentsPage";
import {
  LearnerCertificatesPage,
  LearnerNotesBookmarksPage,
  LearnerNotificationsPage,
  LearnerProfilePage,
  LearnerProgressPage,
  LearnerPurchasesPage,
  LearnerSupportPage,
  LearnerWishlistPage,
} from "@/pages/learner/LearnerPages";

import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import {
  AdminAllCoursesPage,
  AdminCategoriesPage,
  AdminCourseWizardPage,
  AdminCurriculumBuilderPage,
  AdminMediaLibraryPage,
} from "@/pages/admin/AdminCoursesPages";
import {
  AdminAttendancePage,
  AdminEnrollmentsProgressPage,
  AdminLearnersPage,
} from "@/pages/admin/AdminLearnerPages";
import {
  AdminCouponsPage,
  AdminOrdersPage,
  AdminPaymentsPage,
  AdminRefundsPage,
} from "@/pages/admin/AdminFinancePages";
import {
  AdminAssessmentsPage,
  AdminAssignmentsPage,
  AdminCertificatesPage,
  AdminQuestionBankPage,
  AdminReviewsPage,
} from "@/pages/admin/AdminLearningMgmtPages";
import {
  AdminAuditLogsPage,
  AdminReportsPage,
  AdminSupportTicketsPage,
  AdminWebsiteSettingsPage,
} from "@/pages/admin/AdminOpsAnalyticsPages";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <PlatformProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Marketplace */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/courses" element={<CoursesCatalogPage />} />
                  <Route path="/courses/:slug" element={<CourseDetailsPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/verify-certificate" element={<VerifyCertificatePage />} />

                  {/* Auth */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/admin/login" element={<LoginPage isAdminPortal />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                </Route>

                {/* Course Learning Player (Full Screen Authenticated) */}
                <Route
                  path="/learn/:slug"
                  element={
                    <ProtectedRoute allowedRoles={["LEARNER", "SUPER_ADMIN"]}>
                      <CoursePlayerPage />
                    </ProtectedRoute>
                  }
                />

                {/* Learner Portal */}
                <Route
                  path="/learner"
                  element={
                    <ProtectedRoute allowedRoles={["LEARNER", "SUPER_ADMIN"]}>
                      <LearnerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/learner/dashboard" replace />} />
                  <Route path="dashboard" element={<LearnerDashboardPage />} />
                  <Route path="my-learning" element={<MyLearningPage />} />
                  <Route path="wishlist" element={<LearnerWishlistPage />} />
                  <Route path="assessments" element={<LearnerAssessmentsPage />} />
                  <Route path="progress" element={<LearnerProgressPage />} />
                  <Route path="notes" element={<LearnerNotesBookmarksPage />} />
                  <Route path="certificates" element={<LearnerCertificatesPage />} />
                  <Route path="purchases" element={<LearnerPurchasesPage />} />
                  <Route path="notifications" element={<LearnerNotificationsPage />} />
                  <Route path="support" element={<LearnerSupportPage />} />
                  <Route path="profile" element={<LearnerProfilePage />} />
                </Route>

                {/* Super Admin Portal */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboardPage />} />
                  <Route path="courses" element={<AdminAllCoursesPage />} />
                  <Route path="courses/new" element={<AdminCourseWizardPage />} />
                  <Route path="courses/:id/edit" element={<AdminCourseWizardPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="curriculum" element={<AdminCurriculumBuilderPage />} />
                  <Route path="media" element={<AdminMediaLibraryPage />} />
                  <Route path="learners" element={<AdminLearnersPage />} />
                  <Route path="enrollments" element={<AdminEnrollmentsProgressPage mode="enrollments" />} />
                  <Route path="progress" element={<AdminEnrollmentsProgressPage mode="progress" />} />
                  <Route path="attendance" element={<AdminAttendancePage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="refunds" element={<AdminRefundsPage />} />
                  <Route path="coupons" element={<AdminCouponsPage />} />
                  <Route path="assessments" element={<AdminAssessmentsPage />} />
                  <Route path="question-bank" element={<AdminQuestionBankPage />} />
                  <Route path="assignments" element={<AdminAssignmentsPage />} />
                  <Route path="certificates" element={<AdminCertificatesPage />} />
                  <Route path="reviews" element={<AdminReviewsPage />} />
                  <Route path="notifications" element={<LearnerNotificationsPage />} />
                  <Route path="support" element={<AdminSupportTicketsPage />} />
                  <Route path="reports" element={<AdminReportsPage defaultType="revenue" />} />
                  <Route path="analytics/revenue" element={<AdminReportsPage defaultType="revenue" />} />
                  <Route path="analytics/courses" element={<AdminReportsPage defaultType="courses" />} />
                  <Route path="website" element={<AdminWebsiteSettingsPage />} />
                  <Route path="settings" element={<AdminWebsiteSettingsPage />} />
                  <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                  <Route path="profile" element={<LearnerProfilePage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </PlatformProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
