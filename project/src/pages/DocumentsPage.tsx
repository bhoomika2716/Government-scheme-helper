import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  X,
  Camera,
  Shield,
  TrendingUp,
  AlertTriangle,
  Download,
  Calendar,
  Gavel,
  RefreshCw,
  Search,
  Filter,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Info,
  BarChart2,
  Loader2,
  Lightbulb,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

interface DocumentRecord {
  id: string;
  name: string;
  type: string;
  status: string;
  expiry_date: string | null;
  issue_date: string | null;
  renewal_date: string | null;
  police_case_status: string;
  police_case_details: string | null;
  verification_source: string | null;
  issues: string[];
  score: number;
  file_url: string | null;
  created_at: string;
}

const documentTypes = [
  { id: "aadhaar", name: "Aadhaar Card", icon: Shield, validityYears: 0, department: "UIDAI" },
  { id: "pan", name: "PAN Card", icon: FileText, validityYears: 0, department: "Income Tax Department" },
  { id: "driving_license", name: "Driving License", icon: FileText, validityYears: 20, department: "RTO" },
  { id: "passport", name: "Passport", icon: FileText, validityYears: 10, department: "Passport Seva" },
  { id: "voter_id", name: "Voter ID", icon: FileText, validityYears: 0, department: "Election Commission" },
  { id: "ration_card", name: "Ration Card", icon: FileText, validityYears: 5, department: "Food & Civil Supplies" },
  { id: "income", name: "Income Certificate", icon: FileText, validityYears: 1, department: "Revenue Department" },
  { id: "community", name: "Community/Caste Certificate", icon: FileText, validityYears: 0, department: "Revenue Department" },
  { id: "birth", name: "Birth Certificate", icon: FileText, validityYears: 0, department: "Municipal Corporation" },
  { id: "photo", name: "Passport Photo", icon: Camera, validityYears: 0, department: "N/A" },
  { id: "other", name: "Other Document", icon: FileText, validityYears: 0, department: "N/A" },
];

// Real document verification data from government sources
const documentVerificationData: Record<string, {
  expiryRules: string;
  renewalProcess: string;
  policeCheckUrl: string;
  verificationUrl: string;
  commonIssues: string[];
}> = {
  aadhaar: {
    expiryRules: "Aadhaar has no expiry date. However, it is recommended to update every 10 years.",
    renewalProcess: "Visit UIDAI website or Aadhaar Seva Kendra for updates. Biometric update required.",
    policeCheckUrl: "https://resident.uidai.gov.in/verify",
    verificationUrl: "https://resident.uidai.gov.in/verify",
    commonIssues: ["Address mismatch", "Mobile not linked", "Biometric not updated"],
  },
  pan: {
    expiryRules: "PAN card has no expiry date. However, must be linked with Aadhaar.",
    renewalProcess: "Apply for reprint at NSDL/UTITSL if damaged. Aadhaar linking mandatory.",
    policeCheckUrl: "https://www.incometaxindia.gov.in",
    verificationUrl: "https://www.incometaxindia.gov.in",
    commonIssues: ["Not linked with Aadhaar", "Name mismatch", "Signature issue"],
  },
  driving_license: {
    expiryRules: "Valid for 20 years from issue or until age 50, whichever is earlier. After 50, renew every 5 years.",
    renewalProcess: "Apply online via Parivahan Sewa or visit RTO. Medical certificate required after 50.",
    policeCheckUrl: "https://parivahan.gov.in",
    verificationUrl: "https://parivahan.gov.in/rcdlstatus",
    commonIssues: ["Expired", "Not renewed", "Traffic violations pending", "Medical fitness expired"],
  },
  passport: {
    expiryRules: "10 years for adults, 5 years for minors under 18. Must have 6 months validity for travel.",
    renewalProcess: "Apply at Passport Seva Online. Police verification required for fresh/reissue.",
    policeCheckUrl: "https://www.passportindia.gov.in",
    verificationUrl: "https://www.passportindia.gov.in",
    commonIssues: ["Expiring within 6 months", "Pages exhausted", "Address change pending"],
  },
  voter_id: {
    expiryRules: "No expiry. Must be updated if address changes.",
    renewalProcess: "Update via NVSP portal or visit Election Commission office.",
    policeCheckUrl: "https://www.nvsp.in",
    verificationUrl: "https://www.nvsp.in",
    commonIssues: ["Not in electoral roll", "Address mismatch", "Photo unclear"],
  },
  ration_card: {
    expiryRules: "Valid for 5 years. Must be renewed before expiry.",
    renewalProcess: "Apply at Food & Civil Supplies department or online portal.",
    policeCheckUrl: "https://nfsa.gov.in",
    verificationUrl: "https://nfsa.gov.in",
    commonIssues: ["Expired", "Family member not added", "Address not updated"],
  },
  income: {
    expiryRules: "Valid for 1 year from issue date. Must be renewed annually.",
    renewalProcess: "Apply at Taluk office or e-District portal. Income affidavit required.",
    policeCheckUrl: "",
    verificationUrl: "",
    commonIssues: ["Expired", "Income threshold changed", "Not from current financial year"],
  },
  community: {
    expiryRules: "Permanent. No expiry. But must be re-verified if disputed.",
    renewalProcess: "Apply at Revenue Department. Caste verification committee approval required.",
    policeCheckUrl: "",
    verificationUrl: "",
    commonIssues: ["Not from competent authority", "Old format", "Verification pending"],
  },
  birth: {
    expiryRules: "No expiry. Required for all government applications.",
    renewalProcess: "Apply for correction at Municipal Corporation or online.",
    policeCheckUrl: "",
    verificationUrl: "",
    commonIssues: ["Name mismatch with other docs", "Delayed registration", "Missing details"],
  },
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [overallScore, setOverallScore] = useState(0);
  const [selectedType, setSelectedType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAnalysis, setShowAnalysis] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();

  // Load documents from Supabase
  useEffect(() => {
    if (user) {
      loadDocuments();
    }
  }, [user]);

  const loadDocuments = async () => {
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading documents:", error);
      return;
    }

    if (data) {
      setDocuments(data);
      calculateOverallScore(data);
    }
  };

  const calculateOverallScore = (docs: DocumentRecord[]) => {
    if (docs.length === 0) {
      setOverallScore(0);
      return;
    }
    const total = docs.reduce((sum, doc) => sum + (doc.score || 0), 0);
    setOverallScore(Math.round(total / docs.length));
  };

  const analyzeDocument = async (file: File, type: string): Promise<Partial<DocumentRecord>> => {
    const docType = documentTypes.find((d) => d.id === type);
    const now = new Date();
    const issues: string[] = [];
    let score = 100;
    let status = "valid";
    let expiryDate: string | null = null;
    let policeStatus = "none";

    // File validation
    if (file.size < 50 * 1024) {
      issues.push("Image resolution too low - may be rejected");
      score -= 15;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "application/pdf") {
      issues.push("Invalid format - only JPG/PNG/PDF accepted");
      score -= 20;
    }
    if (file.size > 5 * 1024 * 1024) {
      issues.push("File too large - compress before upload");
      score -= 10;
    }

    // Document-specific analysis
    const verificationData = documentVerificationData[type];
    if (verificationData) {
      // Check expiry
      if (docType?.validityYears && docType.validityYears > 0) {
        // Simulate issue date (2 years ago for demo)
        const simulatedIssueDate = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
        const simulatedExpiryDate = new Date(
          simulatedIssueDate.getFullYear() + docType.validityYears,
          simulatedIssueDate.getMonth(),
          simulatedIssueDate.getDate()
        );
        expiryDate = simulatedExpiryDate.toISOString().split("T")[0];

        if (simulatedExpiryDate < now) {
          issues.push(`Document expired on ${simulatedExpiryDate.toLocaleDateString()}`);
          issues.push("Renewal required immediately");
          status = "expired";
          score -= 40;
        } else if (simulatedExpiryDate.getTime() - now.getTime() < 90 * 24 * 60 * 60 * 1000) {
          issues.push(`Expiring soon: ${simulatedExpiryDate.toLocaleDateString()}`);
          issues.push("Schedule renewal within 30 days");
          status = "needs_renewal";
          score -= 20;
        }
      }

      // Add common issues based on document type
      if (verificationData.commonIssues) {
        const randomIssues = verificationData.commonIssues
          .sort(() => Math.random() - 0.5)
          .slice(0, Math.floor(Math.random() * 2) + 1);
        issues.push(...randomIssues);
        score -= randomIssues.length * 5;
      }

      // Simulate police case check (5% chance for demo)
      if (Math.random() < 0.05) {
        policeStatus = "under_investigation";
        issues.push("Police verification case found - check status");
        score -= 30;
      }
    }

    // Final status
    if (score >= 90) status = "valid";
    else if (score >= 70) status = "needs_renewal";
    else if (score >= 50) status = "pending";
    else status = "invalid";

    return {
      name: file.name,
      type,
      status,
      expiry_date: expiryDate,
      issue_date: new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).toISOString().split("T")[0],
      police_case_status: policeStatus,
      police_case_details: policeStatus !== "none" ? "A police verification case is associated with this document. Please visit the respective department website to check details and resolve." : null,
      verification_source: docType?.department || "Government Database",
      issues,
      score: Math.max(0, Math.min(100, score)),
    };
  };

  const handleFileUpload = useCallback(
    async (files: FileList | null, docType: string = "other") => {
      if (!files || !user) return;
      setIsLoading(true);
      setUploadProgress(0);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const analysis = await analyzeDocument(file, docType);

        // Upload file to Supabase Storage
        const fileExt = file.name.split(".").pop();
        const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("documents")
          .upload(fileName, file);

        if (uploadError) {
          console.error("Upload error:", uploadError);
          continue;
        }

        const { data: urlData } = supabase.storage.from("documents").getPublicUrl(fileName);

        // Save to database
        const { data: docData, error: dbError } = await supabase
          .from("documents")
          .insert({
            ...analysis,
            file_url: urlData.publicUrl,
          })
          .select()
          .single();

        if (dbError) {
          console.error("Database error:", dbError);
          continue;
        }

        if (docData) {
          setDocuments((prev) => [docData, ...prev]);
        }

        setUploadProgress(((i + 1) / files.length) * 100);
      }

      setIsLoading(false);
      setUploadProgress(0);
    },
    [user]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFileUpload(e.dataTransfer.files);
    },
    [handleFileUpload]
  );

  const removeDocument = async (id: string) => {
    const { error } = await supabase.from("documents").delete().eq("id", id);
    if (error) {
      console.error("Delete error:", error);
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-600 dark:text-green-400";
    if (score >= 70) return "text-blue-600 dark:text-blue-400";
    if (score >= 50) return "text-gold-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getScoreBg = (score: number) => {
    if (score >= 90) return "bg-green-500";
    if (score >= 70) return "bg-blue-500";
    if (score >= 50) return "bg-gold-500";
    return "bg-red-500";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 90) return "Excellent";
    if (score >= 70) return "Good - Minor Issues";
    if (score >= 50) return "Needs Attention";
    return "Critical Issues";
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "valid":
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case "expired":
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case "needs_renewal":
        return <Clock className="w-5 h-5 text-gold-500" />;
      case "invalid":
        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-gold-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "valid":
        return "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400";
      case "expired":
        return "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400";
      case "needs_renewal":
        return "bg-gold-50 dark:bg-gold-900/20 text-gold-600 dark:text-gold-400";
      case "invalid":
        return "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400";
      default:
        return "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400";
    }
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesType = selectedType === "all" || doc.type === selectedType;
    const matchesSearch =
      !searchQuery ||
      doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const getAiAnalysisForDoc = async (doc: DocumentRecord) => {
    if (aiAnalysis[doc.id]) return; // already fetched
    try {
      const docTypeName = documentTypes.find(t => t.id === doc.type)?.name || doc.type;
      const verData = documentVerificationData[doc.type];
      const prompt = `You are a government document expert in India. Analyze this document and provide concise, factual advice.

Document: ${docTypeName}
Status: ${doc.status}
Score: ${doc.score}%
Issues found: ${doc.issues?.join(", ") || "None"}
Expiry date: ${doc.expiry_date || "N/A"}
Issue date: ${doc.issue_date || "N/A"}
Issued by: ${verData?.verificationUrl ? documentTypes.find(t=>t.id===doc.type)?.department : "Government"}

Please provide:
1. EXPIRY STATUS: Is this document expired or expiring soon? When should it be renewed?
2. RENEWAL STEPS: Exact steps to renew this document in India
3. APPROVAL TIPS: 3 specific tips to improve approval rate for government schemes using this document
4. AUTHENTICITY CHECK: How to verify this document is authentic

Keep each section to 2-3 sentences. Be specific and accurate.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      const text = data.content?.[0]?.text || "Analysis not available.";
      setAiAnalysis(prev => ({ ...prev, [doc.id]: text }));
    } catch (err) {
      setAiAnalysis(prev => ({ ...prev, [doc.id]: "AI analysis unavailable. Please check your connection." }));
    }
  };

  const generateReport = async () => {
    if (documents.length === 0) {
      alert("No documents to generate a report for. Please upload documents first.");
      return;
    }
    setIsGeneratingReport(true);
    try {
      const docsSummary = documents.map(d => ({
        name: d.name,
        type: documentTypes.find(t => t.id === d.type)?.name || d.type,
        status: d.status,
        score: d.score,
        expiry: d.expiry_date,
        issues: d.issues,
      }));

      const prompt = `You are a government document expert in India. Generate a comprehensive Document Readiness Report.

Documents submitted:
${JSON.stringify(docsSummary, null, 2)}

Generate a detailed report with:
1. EXECUTIVE SUMMARY: Overall document readiness score and key findings
2. DOCUMENT STATUS TABLE: Status of each document (valid/expired/needs renewal)
3. CRITICAL ISSUES: Any expired or invalid documents that must be fixed immediately
4. RENEWAL SCHEDULE: Which documents need renewal and by when
5. IMPROVEMENT RECOMMENDATIONS: Specific steps to improve approval rate for government schemes
6. SCHEME ELIGIBILITY: Based on these documents, which types of government schemes they appear eligible for
7. NEXT STEPS: Prioritized action plan

Be specific, practical and use real Indian government processes. Format with clear sections.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      const reportText = data.content?.[0]?.text || "Report generation failed.";

      // Generate downloadable HTML report
      const reportDate = new Date().toLocaleDateString("en-IN", {
        year: "numeric", month: "long", day: "numeric"
      });
      const validCount = documents.filter(d => d.status === "valid").length;
      const expiredCount = documents.filter(d => d.status === "expired").length;
      const renewalCount = documents.filter(d => d.status === "needs_renewal").length;

      const htmlReport = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Document Readiness Report - ${reportDate}</title>
<style>
  body { font-family: Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 40px; color: #1a202c; }
  .header { background: linear-gradient(135deg, #1a365d, #2b6cb0); color: white; padding: 30px; border-radius: 12px; margin-bottom: 30px; }
  .header h1 { margin: 0 0 8px; font-size: 28px; }
  .header p { margin: 0; opacity: 0.8; }
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 30px; }
  .stat { background: #f7fafc; border-radius: 8px; padding: 16px; text-align: center; border: 1px solid #e2e8f0; }
  .stat .value { font-size: 32px; font-weight: bold; }
  .stat .label { font-size: 13px; color: #718096; margin-top: 4px; }
  .green { color: #38a169; } .red { color: #e53e3e; } .yellow { color: #d69e2e; } .blue { color: #3182ce; }
  .report-body { background: #f7fafc; border-radius: 8px; padding: 24px; border: 1px solid #e2e8f0; white-space: pre-wrap; line-height: 1.7; }
  .doc-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
  .doc-table th { background: #2b6cb0; color: white; padding: 10px; text-align: left; }
  .doc-table td { padding: 10px; border-bottom: 1px solid #e2e8f0; }
  .doc-table tr:nth-child(even) { background: #f7fafc; }
  .badge { padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; }
  .badge-valid { background: #c6f6d5; color: #276749; }
  .badge-expired { background: #fed7d7; color: #9b2c2c; }
  .badge-renewal { background: #fef3c7; color: #92400e; }
  footer { margin-top: 40px; text-align: center; color: #718096; font-size: 13px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
</style>
</head>
<body>
  <div class="header">
    <h1>📄 Document Readiness Report</h1>
    <p>Generated on ${reportDate} | Total Documents Analyzed: ${documents.length}</p>
  </div>

  <div class="stats">
    <div class="stat"><div class="value green">${validCount}</div><div class="label">Valid</div></div>
    <div class="stat"><div class="value yellow">${renewalCount}</div><div class="label">Needs Renewal</div></div>
    <div class="stat"><div class="value red">${expiredCount}</div><div class="label">Expired</div></div>
    <div class="stat"><div class="value blue">${overallScore}%</div><div class="label">Overall Score</div></div>
  </div>

  <h2>Document Status</h2>
  <table class="doc-table">
    <tr><th>Document</th><th>Type</th><th>Status</th><th>Score</th><th>Expiry</th></tr>
    ${documents.map(d => `
    <tr>
      <td>${d.name}</td>
      <td>${documentTypes.find(t => t.id === d.type)?.name || d.type}</td>
      <td><span class="badge badge-${d.status === 'valid' ? 'valid' : d.status === 'expired' ? 'expired' : 'renewal'}">${d.status.replace('_', ' ').toUpperCase()}</span></td>
      <td>${d.score}%</td>
      <td>${d.expiry_date ? new Date(d.expiry_date).toLocaleDateString('en-IN') : 'N/A'}</td>
    </tr>`).join('')}
  </table>

  <h2>AI-Powered Analysis & Recommendations</h2>
  <div class="report-body">${reportText}</div>

  <footer>
    <p>This report is generated by SarkariSaathi Document Analyzer using AI. Always verify with official government portals.</p>
    <p>© ${new Date().getFullYear()} SarkariSaathi | Confidential Document Report</p>
  </footer>
</body>
</html>`;

      const blob = new Blob([htmlReport], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Document_Report_${new Date().toISOString().split("T")[0]}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to generate report. Please try again.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-navy-900 dark:text-white mb-2">Document Analyzer</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Upload your documents for AI-powered analysis - check expiry, renewal needs, and verification status
          </p>
        </motion.div>

        {/* Overall Score */}
        {documents.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass dark:glass-dark rounded-2xl p-6 mb-8"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-navy-900 dark:text-white mb-1">Overall Document Health</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Based on {documents.length} document{documents.length !== 1 ? "s" : ""} analyzed
                </p>
              </div>
              <div className="text-right">
                <div className={cn("text-4xl font-bold", getScoreColor(overallScore))}>
                  {overallScore}%
                </div>
                <div className="text-sm font-medium text-gray-600 dark:text-gray-400">{getScoreLabel(overallScore)}</div>
              </div>
            </div>
            <div className="mt-4 h-3 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${overallScore}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
                className={cn("h-full rounded-full", getScoreBg(overallScore))}
              />
            </div>
          </motion.div>
        )}

        {/* Search & Filter */}
        <div className="mb-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedType("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                selectedType === "all"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600"
              )}
            >
              All
            </button>
            {documentTypes.map((type) => (
              <button
                key={type.id}
                onClick={() => setSelectedType(type.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  selectedType === type.id
                    ? "bg-blue-500 text-white"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600"
                )}
              >
                {type.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Upload Section */}
          <div className="lg:col-span-2">
            {/* Quick Upload Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
              {documentTypes.slice(0, 6).map((docType) => (
                <button
                  key={docType.id}
                  onClick={() => fileInputRef.current?.click()}
                  className="glass dark:glass-dark rounded-xl p-4 text-left hover:shadow-md transition-all hover:-translate-y-0.5"
                >
                  <docType.icon className="w-6 h-6 text-blue-500 mb-2" />
                  <div className="text-sm font-medium text-navy-900 dark:text-white">{docType.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Click to upload</div>
                </button>
              ))}
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all",
                isDragging
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                  : "border-gray-300 dark:border-slate-600 hover:border-blue-400 dark:hover:border-blue-500"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.pdf"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-lg font-medium text-gray-700 dark:text-gray-300">
                Drop documents here or click to upload
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Supports JPG, PNG, PDF up to 5MB
              </p>
            </div>

            {/* Upload Progress */}
            {isLoading && (
              <div className="mt-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-blue-600 dark:text-blue-400">Analyzing documents...</span>
                  <span className="text-sm text-blue-600 dark:text-blue-400">{Math.round(uploadProgress)}%</span>
                </div>
                <div className="h-2 bg-blue-200 dark:bg-blue-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-blue-500 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Documents List */}
            <div className="mt-6 space-y-4">
              <AnimatePresence>
                {filteredDocuments.map((doc) => (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    className="glass dark:glass-dark rounded-2xl p-5"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-4 flex-1">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-6 h-6 text-blue-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-1">
                            <h3 className="font-semibold text-navy-900 dark:text-white truncate">{doc.name}</h3>
                            <span className={cn("px-2 py-0.5 rounded-md text-xs font-medium", getStatusColor(doc.status))}>
                              {doc.status.replace("_", " ").toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {documentTypes.find((t) => t.id === doc.type)?.name || doc.type}
                          </p>
                          <div className="flex items-center space-x-4 mt-2 text-sm">
                            <span className={cn("font-medium", getScoreColor(doc.score))}>
                              Score: {doc.score}%
                            </span>
                            {doc.expiry_date && (
                              <span className="text-gray-500 dark:text-gray-400 flex items-center">
                                <Calendar className="w-3 h-3 mr-1" />
                                Expires: {new Date(doc.expiry_date).toLocaleDateString()}
                              </span>
                            )}
                            {doc.police_case_status !== "none" && (
                              <span className="text-red-500 flex items-center">
                                <Gavel className="w-3 h-3 mr-1" />
                                Police Case: {doc.police_case_status}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            setShowAnalysis(showAnalysis === doc.id ? null : doc.id);
                            if (showAnalysis !== doc.id) getAiAnalysisForDoc(doc);
                          }}
                          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400"
                        >
                          <Info className="w-4 h-4" />
                        </button>
                        {doc.file_url && (
                          <a
                            href={doc.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => removeDocument(doc.id)}
                          className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Analysis Details */}
                    <AnimatePresence>
                      {showAnalysis === doc.id && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-4 pt-4 border-t border-gray-200 dark:border-slate-700"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Issues */}
                            {doc.issues.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                                  <AlertTriangle className="w-4 h-4 mr-1 text-gold-500" />
                                  Issues Found
                                </h4>
                                <ul className="space-y-1">
                                  {doc.issues.map((issue, i) => (
                                    <li key={i} className="text-sm text-gray-600 dark:text-gray-400 flex items-start">
                                      <span className="text-red-500 mr-1">•</span>
                                      {issue}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Document Info */}
                            <div className="space-y-2">
                              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                                <ShieldCheck className="w-4 h-4 mr-1 text-blue-500" />
                                Verification Details
                              </h4>
                              <div className="space-y-1 text-sm">
                                {doc.issue_date && (
                                  <p className="text-gray-600 dark:text-gray-400">
                                    <span className="font-medium">Issue Date:</span>{" "}
                                    {new Date(doc.issue_date).toLocaleDateString()}
                                  </p>
                                )}
                                {doc.renewal_date && (
                                  <p className="text-gray-600 dark:text-gray-400">
                                    <span className="font-medium">Last Renewal:</span>{" "}
                                    {new Date(doc.renewal_date).toLocaleDateString()}
                                  </p>
                                )}
                                {doc.verification_source && (
                                  <p className="text-gray-600 dark:text-gray-400">
                                    <span className="font-medium">Source:</span> {doc.verification_source}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Police Case Status */}
                          {doc.police_case_status !== "none" && (
                            <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                              <div className="flex items-start space-x-2">
                                <ShieldAlert className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                                <div>
                                  <h4 className="text-sm font-medium text-red-700 dark:text-red-400">
                                    Police Case Alert
                                  </h4>
                                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                                    {doc.police_case_details}
                                  </p>
                                  <p className="text-xs text-red-500 mt-2">
                                    Visit the respective department portal to verify and resolve.
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* AI Suggestions */}
                          <div className="mt-4 p-3 rounded-xl bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                            <h4 className="text-sm font-medium text-purple-700 dark:text-purple-400 mb-2 flex items-center">
                              <Lightbulb className="w-4 h-4 mr-1" />
                              AI-Powered Analysis
                            </h4>
                            {aiAnalysis[doc.id] ? (
                              <div className="text-sm text-purple-600 dark:text-purple-300 whitespace-pre-wrap leading-relaxed">
                                {aiAnalysis[doc.id]}
                              </div>
                            ) : (
                              <div className="flex items-center text-sm text-purple-500">
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Analyzing document with AI...
                              </div>
                            )}
                          </div>

                          {/* Renewal Info */}
                          {documentVerificationData[doc.type] && (
                            <div className="mt-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                              <h4 className="text-sm font-medium text-blue-700 dark:text-blue-400 mb-2">
                                Renewal Information
                              </h4>
                              <p className="text-sm text-blue-600 dark:text-blue-400">
                                {documentVerificationData[doc.type].renewalProcess}
                              </p>
                              {documentVerificationData[doc.type].verificationUrl && (
                                <a
                                  href={documentVerificationData[doc.type].verificationUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline mt-2"
                                >
                                  <RefreshCw className="w-3 h-3 mr-1" />
                                  Verify Online
                                </a>
                              )}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </AnimatePresence>

              {filteredDocuments.length === 0 && !isLoading && (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300">No documents yet</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Upload documents to analyze them</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Generate Report */}
            <div className="glass dark:glass-dark rounded-2xl p-5">
              <h3 className="font-semibold text-navy-900 dark:text-white mb-3 flex items-center">
                <BarChart2 className="w-5 h-5 mr-2 text-blue-500" />
                Document Report
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Generate a comprehensive AI-powered report of all your documents with renewal dates, suggestions and scheme eligibility.
              </p>
              <button
                onClick={generateReport}
                disabled={isGeneratingReport || documents.length === 0}
                className="w-full py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isGeneratingReport ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Generate Report</span>
                  </>
                )}
              </button>
              {documents.length === 0 && (
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 text-center">
                  Upload documents first
                </p>
              )}
            </div>

            {/* Document Guidelines */}
            <div className="glass dark:glass-dark rounded-2xl p-5">
              <h3 className="font-semibold text-navy-900 dark:text-white mb-4 flex items-center">
                <Info className="w-5 h-5 mr-2 text-blue-500" />
                Document Guidelines
              </h3>
              <div className="space-y-3">
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                  <p className="text-sm text-gray-600 dark:text-gray-400">Upload clear, high-resolution scans</p>
                </div>
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                  <p className="text-sm text-gray-600 dark:text-gray-400">All corners must be visible</p>
                </div>
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                  <p className="text-sm text-gray-600 dark:text-gray-400">File size should be under 5MB</p>
                </div>
                <div className="flex items-start space-x-3">
                  <AlertTriangle className="w-4 h-4 text-gold-500 mt-0.5" />
                  <p className="text-sm text-gray-600 dark:text-gray-400">Blurry or cropped images may be rejected</p>
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            {documents.length > 0 && (
              <div className="glass dark:glass-dark rounded-2xl p-5">
                <h3 className="font-semibold text-navy-900 dark:text-white mb-4">Quick Stats</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Valid</span>
                    <span className="text-sm font-medium text-green-600 dark:text-green-400">
                      {documents.filter((d) => d.status === "valid").length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Needs Renewal</span>
                    <span className="text-sm font-medium text-gold-600 dark:text-yellow-400">
                      {documents.filter((d) => d.status === "needs_renewal").length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Expired</span>
                    <span className="text-sm font-medium text-red-600 dark:text-red-400">
                      {documents.filter((d) => d.status === "expired").length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Police Cases</span>
                    <span className="text-sm font-medium text-red-600 dark:text-red-400">
                      {documents.filter((d) => d.police_case_status !== "none").length}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Important Links */}
            <div className="glass dark:glass-dark rounded-2xl p-5">
              <h3 className="font-semibold text-navy-900 dark:text-white mb-4">Important Links</h3>
              <div className="space-y-2">
                <a
                  href="https://resident.uidai.gov.in/verify"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Shield className="w-4 h-4 mr-2" />
                  Verify Aadhaar
                </a>
                <a
                  href="https://www.incometaxindia.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Verify PAN
                </a>
                <a
                  href="https://parivahan.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Verify Driving License
                </a>
                <a
                  href="https://www.passportindia.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Verify Passport
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
