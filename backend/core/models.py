from django.conf import settings
from django.db import models


def default_hero_slides():
    return [
        {
            "id": "slide-1",
            "badge": "ENTERPRISE LEARNING",
            "title": "Skills that drive your career forward",
            "subtitle": "Master AI, Cloud, Full-Stack Engineering, and Business Leadership with curated courses built for modern teams.",
            "cta_text": "Explore Courses",
            "cta_link": "/courses",
            "secondary_cta_text": "View Learning Paths",
            "secondary_cta_link": "/courses?featured=true",
            "accent": "#6D28D9",
        },
        {
            "id": "slide-2",
            "badge": "NEW RELEASES",
            "title": "Build production AI & Python systems",
            "subtitle": "Hands-on curricula with real assessments, downloadable guides, and verified completion certificates.",
            "cta_text": "Browse AI & Data",
            "cta_link": "/courses?category=artificial-intelligence",
            "secondary_cta_text": "Start Learning",
            "secondary_cta_link": "/register",
            "accent": "#5B21B6",
        },
        {
            "id": "slide-3",
            "badge": "LIMITED PROTOTYPE OFFER",
            "title": "Save up to 30% with demo coupon WELCOME20",
            "subtitle": "Try our interactive cart, simulated checkout, and instant course enrollment workflow end-to-end.",
            "cta_text": "Shop Bestsellers",
            "cta_link": "/courses?sort=bestseller",
            "secondary_cta_text": "Learn More",
            "secondary_cta_link": "/about",
            "accent": "#4C1D95",
        },
    ]


def default_learning_benefits():
    return [
        {
            "title": "Structured Enterprise Curricula",
            "description": "Every course is authored in-house with clear objectives, practical labs, and downloadable study guides.",
            "icon": "BookOpen",
        },
        {
            "title": "Interactive Assessments & Scoring",
            "description": "Validate mastery with timed quizzes, practice tests, detailed answer explanations, and graded assignments.",
            "icon": "CheckCircle2",
        },
        {
            "title": "Verifiable Digital Certificates",
            "description": "Earn branded PDF certificates with unique verification IDs as soon as you meet course completion criteria.",
            "icon": "Award",
        },
        {
            "title": "Learn at Your Own Pace",
            "description": "Resume video lessons from your exact timestamp, save personal notes, and track weekly study goals.",
            "icon": "Clock",
        },
    ]


def default_testimonials():
    return [
        {
            "id": "demo-1",
            "name": "Aarav Mehta (Demo Learner)",
            "role": "Senior Backend Engineer",
            "quote": "The Django REST Framework and PostgreSQL tracks helped our engineering cohort ship production APIs twice as fast.",
            "course": "Django REST Framework",
            "is_demo": True,
        },
        {
            "id": "demo-2",
            "name": "Sophia Lin (Demo Learner)",
            "role": "Product Designer",
            "quote": "Structured lessons, downloadable Figma checklists, and immediate quiz feedback make complex topics approachable.",
            "course": "UI/UX Design with Figma",
            "is_demo": True,
        },
        {
            "id": "demo-3",
            "name": "Marcus Vance (Demo Learner)",
            "role": "Cloud Architect",
            "quote": "Tracking progress across AWS and Cybersecurity modules with verifiable certificates streamlined our quarterly upskilling.",
            "course": "AWS Cloud Practitioner",
            "is_demo": True,
        },
    ]


def default_footer_links():
    return {
        "company": [
            {"label": "About Us", "path": "/about"},
            {"label": "Contact Support", "path": "/learner/support"},
            {"label": "Certificate Verification", "path": "/verify-certificate"},
        ],
        "marketplace": [
            {"label": "All Courses", "path": "/courses"},
            {"label": "Web Development", "path": "/courses?category=web-development"},
            {"label": "Artificial Intelligence", "path": "/courses?category=artificial-intelligence"},
            {"label": "Cloud Computing", "path": "/courses?category=cloud-computing"},
        ],
        "legal": [
            {"label": "Terms & Conditions", "path": "/terms"},
            {"label": "Privacy Policy", "path": "/privacy"},
            {"label": "FAQs", "path": "/#faq"},
        ],
    }


class PlatformSettings(models.Model):
    company_name = models.CharField(max_length=120, default="folio.")
    tagline = models.CharField(max_length=255, default="The skills studio")
    logo_url = models.CharField(max_length=500, blank=True, default="")
    primary_color = models.CharField(max_length=20, default="#562bd7")
    primary_hover_color = models.CharField(max_length=20, default="#4620b8")
    secondary_bg_color = models.CharField(max_length=20, default="#f9f9fc")
    announcement_text = models.CharField(
        max_length=300,
        default="Demo Promotion: Use code WELCOME20 for 20% off or FREEDEMO for a free trial checkout.",
    )
    announcement_active = models.BooleanField(default=True)
    announcement_link = models.CharField(max_length=255, default="/courses")
    hero_slides = models.JSONField(default=default_hero_slides)
    learning_benefits = models.JSONField(default=default_learning_benefits)
    testimonials = models.JSONField(default=default_testimonials)
    about_us = models.TextField(
        default="VertexLearn is a unified enterprise Learning Management System delivering curated technology, data, cloud, and business mastery programs directly from a single authoritative provider."
    )
    contact_email = models.EmailField(default="support@vertexlearn.demo")
    contact_phone = models.CharField(max_length=50, default="+1 (800) 555-0199")
    contact_address = models.CharField(max_length=255, default="500 Enterprise Plaza, Suite 400, Austin, TX")
    terms_and_conditions = models.TextField(
        default="This prototype demonstrates enterprise LMS workflows. All payments, receipts, and certificates marked as simulated are for demonstration purposes only."
    )
    privacy_policy = models.TextField(
        default="VertexLearn collects only demonstration profile and learning progress records inside this local prototype environment."
    )
    footer_links = models.JSONField(default=default_footer_links)
    refund_policy_days = models.PositiveIntegerField(default=30)
    revoke_access_on_refund = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.company_name


class FAQ(models.Model):
    question = models.CharField(max_length=300)
    answer = models.TextField()
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.question


class NewsletterSubscriber(models.Model):
    email = models.EmailField(unique=True)
    subscribed_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.email


class MediaAsset(models.Model):
    TYPE_VIDEO = "video"
    TYPE_IMAGE = "image"
    TYPE_PDF = "pdf"
    TYPE_DOCUMENT = "document"
    TYPE_CHOICES = (
        (TYPE_VIDEO, "Video"),
        (TYPE_IMAGE, "Image"),
        (TYPE_PDF, "PDF"),
        (TYPE_DOCUMENT, "Document"),
    )

    title = models.CharField(max_length=255)
    file = models.FileField(upload_to="uploads/%Y/%m/", blank=True, null=True)
    file_url = models.CharField(max_length=500, blank=True, default="")
    file_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_DOCUMENT)
    mime_type = models.CharField(max_length=120, blank=True, default="")
    file_size = models.BigIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(default=0)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} ({self.file_type})"


class Notification(models.Model):
    CATEGORY_CHOICES = (
        ("order", "Order"),
        ("course", "Course"),
        ("refund", "Refund"),
        ("support", "Support"),
        ("certificate", "Certificate"),
        ("system", "System"),
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default="system")
    link = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SupportTicket(models.Model):
    PRIORITY_CHOICES = (
        ("low", "Low"),
        ("medium", "Medium"),
        ("high", "High"),
        ("urgent", "Urgent"),
    )
    STATUS_CHOICES = (
        ("open", "Open"),
        ("in_progress", "In Progress"),
        ("resolved", "Resolved"),
        ("closed", "Closed"),
    )

    ticket_number = models.CharField(max_length=30, unique=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="support_tickets"
    )
    subject = models.CharField(max_length=255)
    category = models.CharField(max_length=80, default="General")
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="medium")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="open")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]


class SupportMessage(models.Model):
    ticket = models.ForeignKey(
        SupportTicket, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True
    )
    message = models.TextField()
    is_admin_reply = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class AuditLog(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    action = models.CharField(max_length=120)
    entity_type = models.CharField(max_length=80)
    entity_id = models.CharField(max_length=80, blank=True, default="")
    entity_label = models.CharField(max_length=255, blank=True, default="")
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.CharField(max_length=64, blank=True, default="127.0.0.1")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
