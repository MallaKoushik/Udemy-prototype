import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Award, CheckCircle2, Mail, MapPin, Phone, Search, XCircle } from "lucide-react";
import { api, getErrorMessage, resolveApiUrl } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { Certificate } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export const AboutPage: React.FC = () => {
  const { settings } = usePlatform();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">ABOUT STUDIO</p>
      <h1 className="text-3xl font-bold text-[#191631] tracking-[-0.03em]">About {settings?.company_name || "folio."}</h1>
      <p className="text-base text-[#191631] leading-relaxed whitespace-pre-line">{settings?.about_us}</p>
      <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-6 space-y-2 text-sm">
        <h2 className="font-bold text-[#191631]">Enterprise Contact Information</h2>
        <p className="flex items-center gap-2 text-[#625e77]"><Mail className="h-4 w-4 text-[#562bd7]" /> {settings?.contact_email}</p>
        <p className="flex items-center gap-2 text-[#625e77]"><Phone className="h-4 w-4 text-[#562bd7]" /> {settings?.contact_phone}</p>
        <p className="flex items-center gap-2 text-[#625e77]"><MapPin className="h-4 w-4 text-[#562bd7]" /> {settings?.contact_address}</p>
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => {
  const { settings } = usePlatform();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-4">
      <h1 className="text-3xl font-bold text-[#191631] tracking-[-0.03em]">Terms &amp; Conditions</h1>
      <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-6 text-sm text-[#191631] leading-relaxed whitespace-pre-line">
        {settings?.terms_and_conditions}
      </div>
    </div>
  );
};

export const PrivacyPage: React.FC = () => {
  const { settings } = usePlatform();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-4">
      <h1 className="text-3xl font-bold text-[#191631] tracking-[-0.03em]">Privacy Policy</h1>
      <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-6 text-sm text-[#191631] leading-relaxed whitespace-pre-line">
        {settings?.privacy_policy}
      </div>
    </div>
  );
};

export const VerifyCertificatePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [certId, setCertId] = useState(searchParams.get("id") || "CERT-VL-2026-DEMO0001");
  const [result, setResult] = useState<{ valid: boolean; certificate: Certificate } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!certId.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await api.get("/public/verify-certificate/", { params: { id: certId.trim() } });
      setResult(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Certificate could not be verified."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="text-center space-y-2">
        <div className="h-12 w-12 rounded-full bg-[#f1eaff] text-[#562bd7] flex items-center justify-center mx-auto">
          <Award className="h-6 w-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#191631] tracking-[-0.02em]">Certificate Verification</h1>
        <p className="text-sm text-[#625e77]">
          Enter a Certificate ID (e.g., <code className="font-mono text-[#562bd7]">CERT-VL-2026-DEMO0001</code>) to validate authenticity.
        </p>
      </div>

      <form onSubmit={handleVerify} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            placeholder="CERT-VL-2026-..."
            className="w-full h-11 pl-9 pr-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm font-mono text-[#191631]"
          />
        </div>
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "Checking..." : "Verify"}
        </Button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-center gap-3 text-sm text-red-700">
          <XCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="rounded-[12px] border border-[#e6e2ee] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-base text-[#191631]">
              {result.valid ? (
                <CheckCircle2 className="h-5 w-5 text-[#176348]" />
              ) : (
                <XCircle className="h-5 w-5 text-[#DC2626]" />
              )}
              {result.valid ? "Valid Enterprise Credential" : "Certificate Revoked"}
            </span>
            <Badge variant={result.valid ? "success" : "danger"}>
              {result.valid ? "VERIFIED" : "REVOKED"}
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-3 border-t border-[#e6e2ee]">
            <div>
              <p className="text-xs text-[#625e77]">Recipient</p>
              <p className="font-bold text-[#191631]">{result.certificate.learner_name}</p>
            </div>
            <div>
              <p className="text-xs text-[#625e77]">Certificate ID</p>
              <p className="font-mono font-semibold text-[#191631]">{result.certificate.certificate_id}</p>
            </div>
            <div>
              <p className="text-xs text-[#625e77]">Course Completed</p>
              <p className="font-semibold text-[#191631]">{result.certificate.course_title}</p>
            </div>
            <div>
              <p className="text-xs text-[#625e77]">Issued On</p>
              <p className="font-medium text-[#191631]">{new Date(result.certificate.issued_at).toLocaleDateString()}</p>
            </div>
          </div>
          <a
            href={resolveApiUrl(`/api/certificates/${result.certificate.certificate_id}/pdf/`)}
            target="_blank"
            rel="noreferrer"
            className="inline-block"
          >
            <Button variant="outline" size="sm">Download Official PDF</Button>
          </a>
        </div>
      )}
    </div>
  );
};
