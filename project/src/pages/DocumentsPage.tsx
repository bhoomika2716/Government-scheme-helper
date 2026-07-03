import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileText,
  CheckCircle,
  X,
  Camera,
  Shield,
  AlertTriangle,
  Download,
  Calendar,
  RefreshCw,
  Search,
  ShieldCheck,
  Info,
  BarChart2,
  Loader2,
  Lightbulb,
  Landmark,
  MapPin,
  Accessibility,
  Users,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Check,
  ClipboardList,
  HelpCircle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Document as DocxDocument,
  Packer,
  Paragraph,
  TextRun,
  Table as DocxTable,
  TableRow as DocxTableRow,
  TableCell as DocxTableCell,
  HeadingLevel,
  WidthType,
} from "docx";

interface DocumentRecord {
  id: string;
  name: string;
  type: string;
  status: string; // 'valid' | 'expired' | 'needs_renewal' | 'pending_info' | 'invalid'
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

// ---------------------------------------------------------------------------
// Document type catalogue
// ---------------------------------------------------------------------------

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
  { id: "bank_passbook", name: "Bank Passbook", icon: Landmark, validityYears: 0, department: "Bank" },
  { id: "domicile", name: "Domicile Certificate", icon: MapPin, validityYears: 0, department: "Revenue Department" },
  { id: "disability_certificate", name: "Disability Certificate", icon: Accessibility, validityYears: 0, department: "Medical Board" },
  { id: "marriage_certificate", name: "Marriage Certificate", icon: Users, validityYears: 0, department: "Registrar of Marriages" },
  { id: "photo", name: "Passport Photo", icon: Camera, validityYears: 0, department: "N/A" },
  { id: "other", name: "Other Supporting Document", icon: FileText, validityYears: 0, department: "N/A" },
] as const;

type DocTypeId = (typeof documentTypes)[number]["id"];

const getDocType = (id: string) => documentTypes.find((d) => d.id === id);

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Unable to read file"));
    reader.readAsDataURL(file);
  });

/**
 * Analyzes an uploaded file using only real, verifiable inputs:
 * - the file itself (size/type)
 * - an issue date the user provides (for documents that expire)
 *
 * It never fabricates issue dates, "common issues," or police-case status.
 */
function analyzeDocument(
  file: File,
  type: string,
  providedIssueDate: string | null
): Omit<DocumentRecord, "id" | "created_at" | "file_url"> {
  const docType = getDocType(type);
  const issues: string[] = [];
  let score = 100;
  let status: DocumentRecord["status"] = "valid";
  let expiryDate: string | null = null;

  // Real, checkable file validation
  if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "application/pdf") {
    issues.push("Unsupported file format — please upload JPG, PNG, or PDF.");
    score -= 20;
  }
  if (file.size > 5 * 1024 * 1024) {
    issues.push("File exceeds 5MB — please compress before uploading.");
    score -= 10;
  }
  if (file.size < 20 * 1024) {
    issues.push("File is very small — double-check the scan is legible before submitting.");
    score -= 10;
  }

  // Real expiry calculation, based only on a date the user supplied
  if (docType && docType.validityYears > 0) {
    if (providedIssueDate) {
      const issue = new Date(providedIssueDate);
      const expiry = new Date(issue);
      expiry.setFullYear(expiry.getFullYear() + docType.validityYears);
      expiryDate = expiry.toISOString().split("T")[0];

      const now = new Date();
      if (expiry < now) {
        issues.push(`Expired on ${expiry.toLocaleDateString("en-IN")} — renewal required before use.`);
        status = "expired";
        score -= 40;
      } else if (expiry.getTime() - now.getTime() < 90 * 24 * 60 * 60 * 1000) {
        issues.push(`Expiring on ${expiry.toLocaleDateString("en-IN")} — renew soon.`);
        status = "needs_renewal";
        score -= 20;
      }
    } else {
      issues.push("Issue date not provided — expiry could not be checked.");
      status = "pending_info";
      score -= 10;
    }
  }

  score = Math.max(0, Math.min(100, score));
  if (status === "valid" && score < 70) status = "invalid";

  return {
    name: file.name,
    type,
    status,
    expiry_date: expiryDate,
    issue_date: providedIssueDate,
    renewal_date: null,
    police_case_status: "none",
    police_case_details: null,
    verification_source: docType?.department || "Government Database",
    issues,
    score,
  };
}

// Static, factual reference info per document type (not per-upload guesses).
const documentVerificationData: Record<
  string,
  { expiryRules: string; renewalProcess: string; verificationUrl: string }
> = {
  aadhaar: {
    expiryRules: "Aadhaar does not expire. UIDAI recommends updating details every 10 years.",
    renewalProcess: "Update via UIDAI website or an Aadhaar Seva Kendra.",
    verificationUrl: "https://resident.uidai.gov.in/verify",
  },
  pan: {
    expiryRules: "PAN does not expire but must be linked with Aadhaar.",
    renewalProcess: "Apply for a reprint via NSDL/UTIITSL if lost or damaged.",
    verificationUrl: "https://www.incometax.gov.in",
  },
  driving_license: {
    expiryRules: "Valid for 20 years from issue, or until age 50 (whichever is earlier). Renew every 5 years after 50.",
    renewalProcess: "Renew online via Parivahan Sewa or at your RTO.",
    verificationUrl: "https://parivahan.gov.in",
  },
  passport: {
    expiryRules: "10 years for adults, 5 years for minors. Most travel requires 6 months' remaining validity.",
    renewalProcess: "Apply for reissue via Passport Seva Online.",
    verificationUrl: "https://www.passportindia.gov.in",
  },
  voter_id: {
    expiryRules: "No expiry. Must be updated if your address changes.",
    renewalProcess: "Update via the NVSP/Voter Services portal.",
    verificationUrl: "https://voters.eci.gov.in",
  },
  ration_card: {
    expiryRules: "Typically valid for 5 years, depending on state rules.",
    renewalProcess: "Renew at your local Food & Civil Supplies office.",
    verificationUrl: "https://nfsa.gov.in",
  },
  income: {
    expiryRules: "Usually valid for 1 year from issue date.",
    renewalProcess: "Reapply at your Taluk/Tehsil office or state e-District portal.",
    verificationUrl: "",
  },
  community: {
    expiryRules: "Generally permanent once issued by a competent authority.",
    renewalProcess: "Apply at your Revenue Department if you don't already have one.",
    verificationUrl: "",
  },
  birth: {
    expiryRules: "No expiry.",
    renewalProcess: "Corrections can be requested at your Municipal Corporation.",
    verificationUrl: "",
  },
  bank_passbook: {
    expiryRules: "No expiry, but entries should be recent/updated.",
    renewalProcess: "Get it updated or reprinted at your bank branch.",
    verificationUrl: "",
  },
  domicile: {
    expiryRules: "Generally permanent, subject to state rules.",
    renewalProcess: "Apply at your Revenue Department / Tehsildar office.",
    verificationUrl: "",
  },
  disability_certificate: {
    expiryRules: "Validity depends on the medical board's assessment — some are permanent, some need reassessment.",
    renewalProcess: "Reassessment via a government medical board / UDID portal.",
    verificationUrl: "https://www.swavlambancard.gov.in",
  },
  marriage_certificate: {
    expiryRules: "No expiry.",
    renewalProcess: "Apply at your local Registrar of Marriages if not already registered.",
    verificationUrl: "",
  },
};

// ---------------------------------------------------------------------------
// Scheme catalogue
//
// NOTE: This is a starting reference set of common central government
// schemes and their typically-required documents. Requirements can vary by
// state and are updated periodically by the issuing department, so we
// always link out to the official portal and label this as indicative
// rather than authoritative.
// ---------------------------------------------------------------------------

interface Scheme {
  id: string;
  name: string;
  category: string;
  department: string;
  description: string;
  requiredDocuments: DocTypeId[];
  optionalDocuments?: DocTypeId[];
  officialUrl: string;
}

const schemesDatabase: Scheme[] = [
  {
    id: "pm-kisan",
    name: "PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)",
    category: "Agriculture",
    department: "Ministry of Agriculture & Farmers Welfare",
    description: "Income support for eligible landholding farmer families, paid in installments.",
    requiredDocuments: ["aadhaar", "bank_passbook", "other"],
    officialUrl: "https://pmkisan.gov.in",
  },
  {
    id: "ayushman-bharat",
    name: "Ayushman Bharat – PM-JAY",
    category: "Health",
    department: "National Health Authority",
    description: "Health insurance cover for hospitalization for eligible families.",
    requiredDocuments: ["aadhaar", "ration_card", "income"],
    optionalDocuments: ["community"],
    officialUrl: "https://pmjay.gov.in",
  },
  {
    id: "pmay",
    name: "Pradhan Mantri Awas Yojana (PMAY)",
    category: "Housing",
    department: "Ministry of Housing & Urban Affairs",
    description: "Assistance for construction/purchase of a house for eligible beneficiaries.",
    requiredDocuments: ["aadhaar", "income", "bank_passbook", "voter_id"],
    officialUrl: "https://pmaymis.gov.in",
  },
  {
    id: "nsp-scholarship",
    name: "National Scholarship Portal (Pre/Post-Matric)",
    category: "Education",
    department: "Ministry of Education",
    description: "Scholarships for students from eligible categories and income groups.",
    requiredDocuments: ["aadhaar", "income", "bank_passbook", "other"],
    optionalDocuments: ["community", "domicile"],
    officialUrl: "https://scholarships.gov.in",
  },
  {
    id: "sukanya-samriddhi",
    name: "Sukanya Samriddhi Yojana",
    category: "Savings (Girl Child)",
    department: "Ministry of Finance",
    description: "Savings scheme for the welfare of a girl child, opened by a parent/guardian.",
    requiredDocuments: ["birth", "aadhaar", "bank_passbook"],
    officialUrl: "https://www.nsiindia.gov.in",
  },
  {
    id: "old-age-pension",
    name: "National Old Age Pension Scheme (IGNOAPS)",
    category: "Social Security",
    department: "Ministry of Rural Development",
    description: "Monthly pension for eligible elderly citizens below the poverty line.",
    requiredDocuments: ["aadhaar", "birth", "income", "bank_passbook"],
    officialUrl: "https://nsap.nic.in",
  },
  {
    id: "widow-pension",
    name: "National Family Benefit / Widow Pension Scheme",
    category: "Social Security",
    department: "Ministry of Rural Development",
    description: "Monthly pension support for eligible widows.",
    requiredDocuments: ["aadhaar", "income", "bank_passbook", "other"],
    officialUrl: "https://nsap.nic.in",
  },
  {
    id: "disability-pension",
    name: "National Disability Pension Scheme",
    category: "Social Security",
    department: "Ministry of Rural Development",
    description: "Monthly pension for persons with eligible disability status.",
    requiredDocuments: ["aadhaar", "disability_certificate", "income", "bank_passbook"],
    officialUrl: "https://nsap.nic.in",
  },
  {
    id: "ujjwala",
    name: "Pradhan Mantri Ujjwala Yojana (LPG Connection)",
    category: "Welfare",
    department: "Ministry of Petroleum & Natural Gas",
    description: "Free LPG connection for eligible below-poverty-line households.",
    requiredDocuments: ["aadhaar", "ration_card", "bank_passbook"],
    officialUrl: "https://www.pmuy.gov.in",
  },
  {
    id: "kisan-credit-card",
    name: "Kisan Credit Card (KCC)",
    category: "Agriculture / Finance",
    department: "Ministry of Agriculture & Farmers Welfare",
    description: "Credit facility for farmers' cultivation and other needs.",
    requiredDocuments: ["aadhaar", "pan", "bank_passbook", "other"],
    officialUrl: "https://www.myscheme.gov.in",
  },
  {
    id: "passport-fresh",
    name: "Passport – Fresh Application",
    category: "Identity / Travel",
    department: "Ministry of External Affairs",
    description: "First-time passport application for Indian citizens.",
    requiredDocuments: ["aadhaar", "birth", "photo"],
    optionalDocuments: ["other"],
    officialUrl: "https://www.passportindia.gov.in",
  },
  {
    id: "driving-license-new",
    name: "Driving License – New / Learner's",
    category: "Identity / Transport",
    department: "Regional Transport Office (RTO)",
    description: "New learner's or permanent driving license application.",
    requiredDocuments: ["aadhaar", "birth", "photo"],
    officialUrl: "https://parivahan.gov.in",
  },
  {
    id: "voter-registration",
    name: "Voter ID Registration (Form 6)",
    category: "Identity / Civic",
    department: "Election Commission of India",
    description: "New voter registration for first-time voters or address change.",
    requiredDocuments: ["aadhaar", "birth", "photo"],
    officialUrl: "https://voters.eci.gov.in",
  },
  {
    id: "pm-svanidhi",
    name: "PM SVANidhi (Street Vendor Micro-credit)",
    category: "Livelihood",
    department: "Ministry of Housing & Urban Affairs",
    description: "Working-capital micro-loans for eligible street vendors.",
    requiredDocuments: ["aadhaar", "bank_passbook", "other"],
    officialUrl: "https://pmsvanidhi.mohua.gov.in",
  },
];

// ---------------------------------------------------------------------------

type SchemeDocStatus = "available" | "not_available";
type WizardStep = "search" | "checklist" | "upload" | "report";

interface ReportData {
  title: string;
  subtitle: string;
  scoreLine: string;
  scoreDetail: string;
  disclaimer: string;
  tableHead: string[];
  rows: string[][];
  tips?: string;
  footer: string;
  filenameBase: string;
}

function downloadReportAsPDF(data: ReportData) {
  const doc = new jsPDF();
  const marginX = 14;
  let y = 18;

  doc.setFontSize(18);
  doc.setTextColor(26, 54, 93);
  doc.text(data.title, marginX, y);
  y += 7;

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  const subtitleLines = doc.splitTextToSize(data.subtitle, 180);
  doc.text(subtitleLines, marginX, y);
  y += subtitleLines.length * 5 + 5;

  doc.setFontSize(14);
  doc.setTextColor(26, 54, 93);
  doc.text(data.scoreLine, marginX, y);
  y += 6;

  doc.setFontSize(10);
  doc.setTextColor(74, 85, 104);
  const scoreDetailLines = doc.splitTextToSize(data.scoreDetail, 180);
  doc.text(scoreDetailLines, marginX, y);
  y += scoreDetailLines.length * 5 + 4;

  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  const disclaimerLines = doc.splitTextToSize(data.disclaimer, 180);
  doc.text(disclaimerLines, marginX, y);
  y += disclaimerLines.length * 4.5 + 6;

  autoTable(doc, {
    startY: y,
    head: [data.tableHead],
    body: data.rows,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [43, 108, 176], textColor: 255 },
    alternateRowStyles: { fillColor: [247, 250, 252] },
    margin: { left: marginX, right: marginX },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : y + 10;

  if (data.tips) {
    if (finalY > 250) {
      doc.addPage();
      finalY = 20;
    }
    doc.setFontSize(12);
    doc.setTextColor(147, 51, 234);
    doc.text("Preparation Guidance", marginX, finalY);
    finalY += 6;
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const tipLines = doc.splitTextToSize(data.tips, 180);
    doc.text(tipLines, marginX, finalY);
    finalY += tipLines.length * 4.5;
  }

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(data.footer, marginX, 289);
  }

  doc.save(`${data.filenameBase}.pdf`);
}

async function downloadReportAsDocx(data: ReportData) {
  const headerRow = new DocxTableRow({
    tableHeader: true,
    children: data.tableHead.map(
      (h) =>
        new DocxTableCell({
          shading: { fill: "2B6CB0" },
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: "FFFFFF" })] })],
        })
    ),
  });

  const bodyRows = data.rows.map(
    (row) =>
      new DocxTableRow({
        children: row.map(
          (cell) =>
            new DocxTableCell({
              children: [new Paragraph({ children: [new TextRun({ text: String(cell) })] })],
            })
        ),
      })
  );

  const children: Paragraph[] = [
    new Paragraph({ text: data.title, heading: HeadingLevel.HEADING_1 }),
    new Paragraph({ text: data.subtitle, spacing: { after: 200 } }),
    new Paragraph({
      children: [new TextRun({ text: data.scoreLine, bold: true, size: 28 })],
      spacing: { after: 100 },
    }),
    new Paragraph({ text: data.scoreDetail, spacing: { after: 200 } }),
    new Paragraph({
      children: [new TextRun({ text: data.disclaimer, italics: true, color: "2563EB" })],
      spacing: { after: 300 },
    }),
  ];

  const docxDoc = new DocxDocument({
    sections: [
      {
        children: [
          ...children,
          new DocxTable({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [headerRow, ...bodyRows] }),
          ...(data.tips
            ? [
                new Paragraph({ text: "Preparation Guidance", heading: HeadingLevel.HEADING_2, spacing: { before: 300 } }),
                new Paragraph({ text: data.tips, spacing: { after: 200 } }),
              ]
            : []),
          new Paragraph({
            children: [new TextRun({ text: data.footer, size: 18, color: "718096" })],
            spacing: { before: 300 },
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(docxDoc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${data.filenameBase}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function DocumentsPage() {
  // ---- General document vault state (unchanged purpose, cleaned up) ----
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [overallScore, setOverallScore] = useState(0);
  const [selectedType, setSelectedType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAnalysis, setShowAnalysis] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<Record<string, string>>({});
  const [selectedUploadType, setSelectedUploadType] = useState<DocTypeId>("aadhaar");
  const [vaultIssueDate, setVaultIssueDate] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();

  // ---- Scheme wizard state ----
  const [step, setStep] = useState<WizardStep>("search");
  const [schemeQuery, setSchemeQuery] = useState("");
  const [selectedScheme, setSelectedScheme] = useState<Scheme | null>(null);
  const [docStatus, setDocStatus] = useState<Record<string, SchemeDocStatus>>({});
  const [issueDateInputs, setIssueDateInputs] = useState<Record<string, string>>({});
  const [schemeUploads, setSchemeUploads] = useState<Record<string, DocumentRecord>>({});
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [schemeUploadErrors, setSchemeUploadErrors] = useState<Record<string, string>>({});
  const [aiTips, setAiTips] = useState<string>("");
  const [isFetchingTips, setIsFetchingTips] = useState(false);

  // -------------------------------------------------------------------
  // Data loading
  // -------------------------------------------------------------------

  const loadDocuments = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    if (user?.id) {
      loadDocuments();
    }
  }, [user?.id, loadDocuments]);

  const calculateOverallScore = (docs: DocumentRecord[]) => {
    if (docs.length === 0) {
      setOverallScore(0);
      return;
    }
    const total = docs.reduce((sum, doc) => sum + (doc.score || 0), 0);
    setOverallScore(Math.round(total / docs.length));
  };

  // -------------------------------------------------------------------
  // Deterministic document analysis — see analyzeDocument()/readFileAsDataUrl()
  // at module scope above. They're pure (no component state), so keeping
  // them outside the component avoids stale-closure/exhaustive-deps issues
  // in the callbacks below.
  // -------------------------------------------------------------------

  const persistDocument = useCallback(
    async (
      file: File,
      analysis: Omit<DocumentRecord, "id" | "created_at" | "file_url">
    ): Promise<DocumentRecord | null> => {
      let authUserId: string | null = user?.id ?? null;
      if (!authUserId) {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData?.user) {
          throw new Error("Unable to determine your authenticated user. Please sign in again.");
        }
        authUserId = userData.user.id;
      }

      const fileExt = file.name.split(".").pop() || "dat";
      const fileName = `${authUserId}/${Date.now()}_${Math.random().toString(36).substring(2, 11)}.${fileExt}`;
      let fileUrl: string | null = null;

      try {
        const { data: urlData } = supabase.storage.from("documents").getPublicUrl(fileName);
        fileUrl = urlData?.publicUrl || null;
      } catch (storageError) {
        console.warn("Supabase storage unavailable, falling back to inline preview:", storageError);
        fileUrl = await readFileAsDataUrl(file);
      }

      const { data: docData, error: dbError } = await supabase
        .from("documents")
        .insert({ user_id: authUserId, ...analysis, file_url: fileUrl })
        .select()
        .single();

      if (dbError) {
        throw new Error(dbError.message || "Database save failed.");
      }
      return docData;
    },
    [user]
  );

  // -------------------------------------------------------------------
  // General vault upload (unchanged flow, cleaned analysis logic)
  // -------------------------------------------------------------------

  const handleFileUpload = useCallback(
    async (files: FileList | null, docType: DocTypeId = selectedUploadType) => {
      if (!files) return;

      setUploadErrors([]);
      setUploadSuccessMessage(null);
      setIsLoading(true);
      setUploadProgress(0);

      const currentUploadErrors: string[] = [];
      let successCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const analysis = analyzeDocument(file, docType, vaultIssueDate || null);
        try {
          const docData = await persistDocument(file, analysis);
          if (docData) {
            setDocuments((prev) => {
              const newDocs = [docData, ...prev];
              calculateOverallScore(newDocs);
              return newDocs;
            });
            successCount += 1;
          }
        } catch (err) {
          currentUploadErrors.push(`${file.name}: ${err instanceof Error ? err.message : "Upload failed"}`);
        }
        setUploadProgress(((i + 1) / files.length) * 100);
      }

      setIsLoading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";

      if (successCount > 0) setUploadSuccessMessage(`${successCount} document(s) uploaded successfully.`);
      if (currentUploadErrors.length > 0) setUploadErrors(currentUploadErrors);
    },
    [selectedUploadType, vaultIssueDate, persistDocument]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFileUpload(e.dataTransfer.files, selectedUploadType);
    },
    [handleFileUpload, selectedUploadType]
  );

  const removeDocument = async (id: string) => {
    const { error } = await supabase.from("documents").delete().eq("id", id);
    if (error) {
      console.error("Delete error:", error);
      return;
    }
    setDocuments((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      calculateOverallScore(updated);
      return updated;
    });
  };

  // -------------------------------------------------------------------
  // Scheme wizard logic
  // -------------------------------------------------------------------

  const filteredSchemes = useMemo(() => {
    const q = schemeQuery.trim().toLowerCase();
    if (!q) return schemesDatabase;
    const words = q.split(/\s+/).filter(Boolean);
    return schemesDatabase.filter((s) => {
      const haystack = `${s.name} ${s.category} ${s.department}`.toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }, [schemeQuery]);

  const selectScheme = (scheme: Scheme) => {
    setSelectedScheme(scheme);
    setDocStatus({});
    setIssueDateInputs({});
    setSchemeUploads({});
    setSchemeUploadErrors({});
    setAiTips("");
    setStep("checklist");
  };

  const allSchemeDocs = useMemo(() => {
    if (!selectedScheme) return [];
    return [
      ...selectedScheme.requiredDocuments.map((id) => ({ id, required: true })),
      ...(selectedScheme.optionalDocuments || []).map((id) => ({ id, required: false })),
    ];
  }, [selectedScheme]);

  const answeredCount = Object.keys(docStatus).length;
  const allAnswered = allSchemeDocs.length > 0 && answeredCount === allSchemeDocs.length;

  const setDocAnswer = (docId: string, status: SchemeDocStatus) => {
    setDocStatus((prev) => ({ ...prev, [docId]: status }));
  };

  const handleSchemeFileUpload = async (docId: string, file: File) => {
    setUploadingType(docId);
    setSchemeUploadErrors((prev) => ({ ...prev, [docId]: "" }));
    try {
      const analysis = analyzeDocument(file, docId, issueDateInputs[docId] || null);
      const docData = await persistDocument(file, analysis);
      if (docData) {
        setSchemeUploads((prev) => ({ ...prev, [docId]: docData }));
        setDocuments((prev) => {
          const newDocs = [docData, ...prev];
          calculateOverallScore(newDocs);
          return newDocs;
        });
      }
    } catch (err) {
      setSchemeUploadErrors((prev) => ({
        ...prev,
        [docId]: err instanceof Error ? err.message : "Upload failed",
      }));
    } finally {
      setUploadingType(null);
    }
  };

  // Readiness score: purely arithmetic — (required docs that are uploaded
  // AND currently valid) / (total required docs). No randomness, no
  // fabricated approval percentage.
  const schemeReadiness = useMemo(() => {
    if (!selectedScheme) return null;
    const required = selectedScheme.requiredDocuments;
    let ready = 0;
    let expiredOrIssue = 0;
    let missing = 0;
    const rows = required.map((docId) => {
      const status = docStatus[docId];
      const uploaded = schemeUploads[docId];
      let state: "ready" | "issue" | "missing" | "unanswered";
      if (!status) {
        // Checklist question hasn't been answered yet
        state = "unanswered";
      } else if (status === "not_available") {
        state = "missing";
      } else if (uploaded) {
        // status === "available" and the file has been uploaded
        state = uploaded.status === "valid" ? "ready" : "issue";
      } else {
        // status === "available" but no file uploaded yet
        state = "unanswered";
      }
      if (state === "ready") ready += 1;
      else if (state === "issue") expiredOrIssue += 1;
      else if (state === "missing") missing += 1;
      return { docId, state, uploaded };
    });
    const score = required.length > 0 ? Math.round((ready / required.length) * 100) : 0;
    return { rows, ready, expiredOrIssue, missing, total: required.length, score };
  }, [selectedScheme, docStatus, schemeUploads]);

  const fetchSchemeTips = async () => {
    if (!selectedScheme || !schemeReadiness) return;
    setIsFetchingTips(true);
    try {
      const summary = schemeReadiness.rows
        .map((r) => `${getDocType(r.docId)?.name || r.docId}: ${r.state}${r.uploaded?.issues?.length ? ` (${r.uploaded.issues.join("; ")})` : ""}`)
        .join("\n");

      const prompt = `You are a factual assistant helping an Indian citizen prepare documents for a government scheme application.

Scheme: ${selectedScheme.name}
Department: ${selectedScheme.department}
Document status:
${summary}

Give short, practical, factual next-step guidance only:
1. What to fix or obtain first, in priority order.
2. Where to get any missing document (which office/portal).
3. Any deadline-sensitive advice for expiring documents.

IMPORTANT: Do not state or imply any numeric approval probability, approval percentage, or chance of scheme acceptance — that depends on eligibility criteria (income limits, category, land holding, etc.) this tool cannot verify. Only give guidance about document preparation. Keep it under 150 words.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 500,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      const text = data?.content?.[0]?.text;
      setAiTips(text || "Guidance unavailable right now — please review the checklist above manually.");
    } catch {
      setAiTips("Guidance unavailable right now — please review the checklist above manually.");
    } finally {
      setIsFetchingTips(false);
    }
  };

  useEffect(() => {
    if (step === "report" && selectedScheme) {
      fetchSchemeTips();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const buildSchemeReportData = () => {
    if (!selectedScheme || !schemeReadiness) return null;
    const reportDate = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
    const labelMap: Record<string, string> = {
      ready: "Ready",
      issue: "Needs attention",
      missing: "Missing",
      unanswered: "Not answered",
    };
    const rows = schemeReadiness.rows.map((r) => {
      const name = getDocType(r.docId)?.name || r.docId;
      const detail = r.uploaded?.issues?.length
        ? r.uploaded.issues.join("; ")
        : r.state === "missing"
        ? "Not currently available"
        : "-";
      return [name, labelMap[r.state], detail];
    });
    return {
      title: "Document Readiness Report",
      subtitle: `${selectedScheme.name}  |  Generated ${reportDate}`,
      scoreLine: `Document readiness score: ${schemeReadiness.score}%`,
      scoreDetail: `${schemeReadiness.ready} of ${schemeReadiness.total} required documents are uploaded and currently valid.`,
      disclaimer: `This score reflects document completeness and validity only. It is not a prediction of scheme approval - eligibility also depends on criteria such as income limits, category, and land holding, which this tool does not verify. Confirm final requirements at ${selectedScheme.officialUrl}`,
      tableHead: ["Document", "Status", "Detail"],
      rows,
      tips: aiTips,
      footer: "Generated by your Document Analyzer. Always verify with the official scheme portal before applying.",
      filenameBase: `${selectedScheme.id}_readiness_report_${new Date().toISOString().split("T")[0]}`,
    };
  };

  const downloadSchemeReportPDF = () => {
    const data = buildSchemeReportData();
    if (!data) return;
    downloadReportAsPDF(data);
  };

  const downloadSchemeReportDocx = () => {
    const data = buildSchemeReportData();
    if (!data) return;
    downloadReportAsDocx(data);
  };

  const resetWizard = () => {
    setStep("search");
    setSelectedScheme(null);
    setSchemeQuery("");
    setDocStatus({});
    setIssueDateInputs({});
    setSchemeUploads({});
    setAiTips("");
  };

  // -------------------------------------------------------------------
  // Shared display helpers
  // -------------------------------------------------------------------

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-600 dark:text-green-400";
    if (score >= 70) return "text-blue-600 dark:text-blue-400";
    if (score >= 50) return "text-amber-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getScoreBg = (score: number) => {
    if (score >= 90) return "bg-green-500";
    if (score >= 70) return "bg-blue-500";
    if (score >= 50) return "bg-amber-500";
    return "bg-red-500";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "valid":
        return "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400";
      case "expired":
      case "invalid":
        return "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400";
      case "needs_renewal":
      case "pending_info":
        return "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400";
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
    if (aiAnalysis[doc.id]) return;
    try {
      const docTypeName = getDocType(doc.type)?.name || doc.type;
      const prompt = `You are a factual assistant for Indian government document preparation.

Document: ${docTypeName}
Status: ${doc.status}
Score: ${doc.score}%
Issues found: ${doc.issues?.join(", ") || "None"}
Expiry date: ${doc.expiry_date || "N/A"}

Give brief, factual guidance in 3 short sections:
1. WHAT THIS STATUS MEANS
2. HOW TO RENEW OR FIX IT (if needed)
3. HOW TO VERIFY AUTHENTICITY (official portal/process)

Do not state or imply any approval probability. Keep each section to 1-2 sentences.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 500,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      const text = data.content?.[0]?.text || "Analysis not available.";
      setAiAnalysis((prev) => ({ ...prev, [doc.id]: text }));
    } catch {
      setAiAnalysis((prev) => ({ ...prev, [doc.id]: "AI analysis unavailable. Please check your connection." }));
    }
  };

  const buildVaultReportData = (): ReportData | null => {
    if (documents.length === 0) return null;
    const reportDate = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
    const validCount = documents.filter((d) => d.status === "valid").length;
    const expiredCount = documents.filter((d) => d.status === "expired").length;
    const renewalCount = documents.filter((d) => d.status === "needs_renewal").length;

    const rows = documents.map((d) => [
      d.name,
      getDocType(d.type)?.name || d.type,
      d.status.replace("_", " ").toUpperCase(),
      `${d.score}%`,
      d.expiry_date ? new Date(d.expiry_date).toLocaleDateString("en-IN") : "N/A",
    ]);

    return {
      title: "Document Vault Report",
      subtitle: `Generated ${reportDate}  |  ${documents.length} document(s)`,
      scoreLine: `Overall vault score: ${overallScore}%`,
      scoreDetail: `Valid: ${validCount}  |  Needs renewal: ${renewalCount}  |  Expired: ${expiredCount}`,
      disclaimer:
        "Scores reflect file quality and expiry checks only, based on the issue dates you provided. Always verify each document with its official government portal.",
      tableHead: ["Document", "Type", "Status", "Score", "Expiry"],
      rows,
      footer: "Generated by your Document Analyzer.",
      filenameBase: `Document_Vault_Report_${new Date().toISOString().split("T")[0]}`,
    };
  };

  const generateVaultReport = async (format: "pdf" | "docx") => {
    const data = buildVaultReportData();
    if (!data) {
      alert("No documents to generate a report for. Please upload documents first.");
      return;
    }
    setIsGeneratingReport(true);
    try {
      if (format === "pdf") {
        downloadReportAsPDF(data);
      } else {
        await downloadReportAsDocx(data);
      }
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // -------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950 pt-20 pb-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold text-navy-900 dark:text-white mb-2">Document Analyzer</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Find the right documents for a government scheme, check them for expiry, and get a readiness report.
          </p>
        </motion.div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-8 text-sm">
          {(["search", "checklist", "upload", "report"] as WizardStep[]).map((s, idx) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold",
                  step === s
                    ? "bg-blue-500 text-white"
                    : idx < (["search", "checklist", "upload", "report"] as WizardStep[]).indexOf(step)
                    ? "bg-green-500 text-white"
                    : "bg-gray-200 dark:bg-slate-700 text-gray-500"
                )}
              >
                {idx + 1}
              </div>
              <span className={cn("hidden sm:inline", step === s ? "font-semibold text-navy-900 dark:text-white" : "text-gray-500")}>
                {{ search: "Find scheme", checklist: "Checklist", upload: "Upload", report: "Report" }[s]}
              </span>
              {idx < 3 && <div className="w-6 h-px bg-gray-300 dark:bg-slate-600" />}
            </div>
          ))}
        </div>

        {/* STEP 1: Scheme search */}
        {step === "search" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass dark:glass-dark rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-navy-900 dark:text-white mb-1 flex items-center">
              <ClipboardList className="w-5 h-5 mr-2 text-blue-500" />
              Which scheme are you applying for?
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Start typing a scheme name — e.g. "PM Kisan", "Ayushman", "scholarship".
            </p>
            <div className="relative mb-4">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={schemeQuery}
                onChange={(e) => setSchemeQuery(e.target.value)}
                placeholder="Search schemes..."
                autoFocus
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
              />
            </div>

            <div className="space-y-2 max-h-[28rem] overflow-y-auto">
              {filteredSchemes.length === 0 && (
                <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">
                  No matching scheme in our reference list yet. Try a different term, or check{" "}
                  <a href="https://www.myscheme.gov.in" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
                    myscheme.gov.in
                  </a>
                  .
                </p>
              )}
              {filteredSchemes.map((scheme) => (
                <button
                  key={scheme.id}
                  onClick={() => selectScheme(scheme)}
                  className="w-full text-left p-4 rounded-xl border border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-navy-900 dark:text-white">{scheme.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                        {scheme.category}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{scheme.description}</p>
                    <p className="text-xs text-gray-400 mt-1">{scheme.department} • {scheme.requiredDocuments.length} required documents</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-400 flex-shrink-0 mt-1" />
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-start gap-2 text-xs text-gray-400">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>
                This is a reference list of common schemes and typically-required documents. Exact requirements can vary by
                state and change over time — always confirm on the scheme's official portal before applying.
              </span>
            </div>
          </motion.div>
        )}

        {/* STEP 2: Checklist */}
        {step === "checklist" && selectedScheme && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass dark:glass-dark rounded-2xl p-6">
            <button onClick={() => setStep("search")} className="flex items-center text-sm text-blue-600 dark:text-blue-400 mb-4 hover:underline">
              <ArrowLeft className="w-4 h-4 mr-1" /> Change scheme
            </button>
            <h2 className="text-lg font-semibold text-navy-900 dark:text-white mb-1">{selectedScheme.name}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{selectedScheme.description}</p>
            <a
              href={selectedScheme.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-xs text-blue-600 dark:text-blue-400 hover:underline mb-5"
            >
              Official portal <ExternalLink className="w-3 h-3 ml-1" />
            </a>

            <div className="mb-4 flex items-center justify-between text-sm">
              <span className="text-gray-500 dark:text-gray-400">Tell us which documents you currently have</span>
              <span className="font-medium text-navy-900 dark:text-white">{answeredCount}/{allSchemeDocs.length} answered</span>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden mb-6">
              <motion.div
                className="h-full bg-blue-500 rounded-full"
                animate={{ width: `${allSchemeDocs.length ? (answeredCount / allSchemeDocs.length) * 100 : 0}%` }}
              />
            </div>

            <div className="space-y-3">
              {allSchemeDocs.map(({ id, required }) => {
                const docType = getDocType(id);
                const Icon = docType?.icon || FileText;
                const current = docStatus[id];
                return (
                  <div key={id} className="flex items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-slate-700">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                        <Icon className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-navy-900 dark:text-white">{docType?.name || id}</div>
                        <div className="text-xs text-gray-400">{required ? "Required" : "Optional"}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDocAnswer(id, "available")}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1",
                          current === "available"
                            ? "bg-green-500 text-white"
                            : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 hover:bg-green-100"
                        )}
                      >
                        <Check className="w-3.5 h-3.5" /> I have it
                      </button>
                      <button
                        onClick={() => setDocAnswer(id, "not_available")}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1",
                          current === "not_available"
                            ? "bg-red-500 text-white"
                            : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 hover:bg-red-100"
                        )}
                      >
                        <X className="w-3.5 h-3.5" /> Don't have it
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setStep("upload")}
              disabled={!allAnswered}
              className="w-full mt-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* STEP 3: Upload */}
        {step === "upload" && selectedScheme && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass dark:glass-dark rounded-2xl p-6">
            <button onClick={() => setStep("checklist")} className="flex items-center text-sm text-blue-600 dark:text-blue-400 mb-4 hover:underline">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to checklist
            </button>
            <h2 className="text-lg font-semibold text-navy-900 dark:text-white mb-4">Upload your available documents</h2>

            <div className="space-y-4">
              {allSchemeDocs
                .filter(({ id }) => docStatus[id] === "available")
                .map(({ id }) => {
                  const docType = getDocType(id);
                  const Icon = docType?.icon || FileText;
                  const uploaded = schemeUploads[id];
                  const needsDate = (docType?.validityYears || 0) > 0;

                  return (
                    <div key={id} className="p-4 rounded-xl border border-gray-200 dark:border-slate-700">
                      <div className="flex items-center gap-3 mb-3">
                        <Icon className="w-5 h-5 text-blue-500" />
                        <span className="font-medium text-navy-900 dark:text-white">{docType?.name || id}</span>
                        {uploaded && (
                          <span className={cn("ml-auto px-2 py-0.5 rounded-md text-xs font-medium", getStatusColor(uploaded.status))}>
                            {uploaded.status.replace("_", " ").toUpperCase()}
                          </span>
                        )}
                      </div>

                      {!uploaded && (
                        <div className="space-y-3">
                          {needsDate && (
                            <div>
                              <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1">
                                Date this document was issued (used to check expiry)
                              </label>
                              <input
                                type="date"
                                value={issueDateInputs[id] || ""}
                                max={new Date().toISOString().split("T")[0]}
                                onChange={(e) => setIssueDateInputs((prev) => ({ ...prev, [id]: e.target.value }))}
                                className="w-full sm:w-64 px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                              />
                            </div>
                          )}
                          <div>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf"
                              className="hidden"
                              id={`upload-${id}`}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleSchemeFileUpload(id, file);
                              }}
                            />
                            <label
                              htmlFor={`upload-${id}`}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border-2 border-dashed border-gray-300 dark:border-slate-600 text-sm text-gray-600 dark:text-gray-300 cursor-pointer hover:border-blue-400"
                            >
                              {uploadingType === id ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4" /> Choose file (JPG, PNG, PDF — max 5MB)
                                </>
                              )}
                            </label>
                          </div>
                          {schemeUploadErrors[id] && <p className="text-xs text-red-500">{schemeUploadErrors[id]}</p>}
                        </div>
                      )}

                      {uploaded && uploaded.issues.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {uploaded.issues.map((issue, i) => (
                            <li key={i} className="text-xs text-amber-600 dark:text-amber-400 flex items-start">
                              <span className="mr-1">•</span> {issue}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}

              {allSchemeDocs.filter(({ id }) => docStatus[id] === "not_available").length > 0 && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800">
                  <h3 className="text-sm font-medium text-red-700 dark:text-red-400 mb-2 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-1.5" /> You're missing these documents
                  </h3>
                  <ul className="space-y-1.5">
                    {allSchemeDocs
                      .filter(({ id }) => docStatus[id] === "not_available")
                      .map(({ id, required }) => {
                        const docType = getDocType(id);
                        const info = documentVerificationData[id];
                        return (
                          <li key={id} className="text-sm text-red-600 dark:text-red-400">
                            <span className="font-medium">{docType?.name || id}</span>
                            {required ? " (required)" : " (optional)"}
                            {info?.renewalProcess && <span className="text-red-500/80"> — {info.renewalProcess}</span>}
                          </li>
                        );
                      })}
                  </ul>
                </div>
              )}
            </div>

            <button
              onClick={() => setStep("report")}
              className="w-full mt-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2"
            >
              View readiness report <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* STEP 4: Report */}
        {step === "report" && selectedScheme && schemeReadiness && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="glass dark:glass-dark rounded-2xl p-6">
              <button onClick={() => setStep("upload")} className="flex items-center text-sm text-blue-600 dark:text-blue-400 mb-4 hover:underline">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back to uploads
              </button>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="text-lg font-semibold text-navy-900 dark:text-white">{selectedScheme.name}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Document Readiness Report</p>
                </div>
                <div className="text-right">
                  <div className={cn("text-4xl font-bold", getScoreColor(schemeReadiness.score))}>{schemeReadiness.score}%</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {schemeReadiness.ready}/{schemeReadiness.total} required documents ready
                  </div>
                </div>
              </div>
              <div className="h-3 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden my-3">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${schemeReadiness.score}%` }}
                  className={cn("h-full rounded-full", getScoreBg(schemeReadiness.score))}
                />
              </div>

              <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-xs text-blue-700 dark:text-blue-300">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  This score reflects <strong>document completeness and validity only</strong>. It is not a prediction of scheme
                  approval — actual eligibility also depends on criteria (income limits, category, land holding, etc.) set by the
                  scheme, which this tool does not verify. Confirm final requirements on the{" "}
                  <a href={selectedScheme.officialUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    official portal
                  </a>
                  .
                </span>
              </div>
            </div>

            <div className="glass dark:glass-dark rounded-2xl p-6">
              <h3 className="font-semibold text-navy-900 dark:text-white mb-4">Document Breakdown</h3>
              <div className="space-y-2">
                {schemeReadiness.rows.map((r) => {
                  const docType = getDocType(r.docId);
                  const Icon = docType?.icon || FileText;
                  const labelMap = { ready: "Ready", issue: "Needs attention", missing: "Missing", unanswered: "Not answered" } as const;
                  const colorMap = {
                    ready: "text-green-600 dark:text-green-400",
                    issue: "text-amber-600 dark:text-amber-400",
                    missing: "text-red-600 dark:text-red-400",
                    unanswered: "text-gray-500",
                  } as const;
                  return (
                    <div key={r.docId} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-slate-800/50">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-navy-900 dark:text-white">{docType?.name || r.docId}</span>
                      </div>
                      <span className={cn("text-xs font-medium", colorMap[r.state])}>{labelMap[r.state]}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass dark:glass-dark rounded-2xl p-6">
              <h3 className="font-semibold text-navy-900 dark:text-white mb-3 flex items-center">
                <Lightbulb className="w-5 h-5 mr-2 text-purple-500" /> Preparation Guidance
              </h3>
              {isFetchingTips ? (
                <div className="flex items-center text-sm text-gray-500">
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Fetching guidance...
                </div>
              ) : (
                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">{aiTips}</p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={downloadSchemeReportPDF}
                className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
              <button
                onClick={downloadSchemeReportDocx}
                className="flex-1 py-3 bg-white dark:bg-slate-800 border-2 border-blue-500 text-blue-600 dark:text-blue-400 rounded-xl font-semibold hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Word
              </button>
              <button
                onClick={resetWizard}
                className="py-3 px-5 rounded-xl border border-gray-200 dark:border-slate-600 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800"
              >
                Start over
              </button>
            </div>
          </motion.div>
        )}

        {/* ---------------------------------------------------------- */}
        {/* Document vault (general, scheme-independent)                */}
        {/* ---------------------------------------------------------- */}
        <div className="mt-14 pt-10 border-t border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-bold text-navy-900 dark:text-white mb-1">Your Document Vault</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            All documents you've uploaded, independent of any specific scheme.
          </p>

          {documents.length > 0 && (
            <div className="glass dark:glass-dark rounded-2xl p-6 mb-6">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-base font-semibold text-navy-900 dark:text-white">Overall Vault Score</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Average validity score across {documents.length} document{documents.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <div className={cn("text-3xl font-bold", getScoreColor(overallScore))}>{overallScore}%</div>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden mt-3">
                <motion.div animate={{ width: `${overallScore}%` }} className={cn("h-full rounded-full", getScoreBg(overallScore))} />
              </div>
            </div>
          )}

          <div className="mb-6 space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search your uploaded documents..."
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedType("all")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  selectedType === "all" ? "bg-blue-500 text-white" : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300"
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
                    selectedType === type.id ? "bg-blue-500 text-white" : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300"
                  )}
                >
                  {type.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="mb-4 flex flex-col sm:flex-row gap-3">
                <select
                  value={selectedUploadType}
                  onChange={(e) => setSelectedUploadType(e.target.value as DocTypeId)}
                  className="px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                >
                  {documentTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {(getDocType(selectedUploadType)?.validityYears || 0) > 0 && (
                  <input
                    type="date"
                    value={vaultIssueDate}
                    max={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setVaultIssueDate(e.target.value)}
                    placeholder="Issue date"
                    className="px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
                  />
                )}
              </div>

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
                  onChange={(e) => handleFileUpload(e.target.files, selectedUploadType)}
                />
                <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-lg font-medium text-gray-700 dark:text-gray-300">Drop documents here or click to upload</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Supports JPG, PNG, PDF up to 5MB</p>
                <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mt-2">
                  Uploading as: {getDocType(selectedUploadType)?.name}
                </p>
              </div>

              {isLoading && (
                <div className="mt-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-blue-600 dark:text-blue-400">Checking documents...</span>
                    <span className="text-sm text-blue-600 dark:text-blue-400">{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="h-2 bg-blue-200 dark:bg-blue-800 rounded-full overflow-hidden">
                    <motion.div className="h-full bg-blue-500 rounded-full" animate={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              {uploadSuccessMessage && (
                <div className="mt-4 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700">
                  {uploadSuccessMessage}
                </div>
              )}

              {uploadErrors.length > 0 && (
                <div className="mt-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700">
                  <div className="font-semibold mb-2">Upload errors</div>
                  <ul className="list-disc list-inside text-sm space-y-1">
                    {uploadErrors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}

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
                        <div className="flex items-start space-x-4 flex-1 min-w-0">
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
                            <p className="text-sm text-gray-500 dark:text-gray-400">{getDocType(doc.type)?.name || doc.type}</p>
                            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
                              <span className={cn("font-medium", getScoreColor(doc.score))}>Score: {doc.score}%</span>
                              {doc.expiry_date && (
                                <span className="text-gray-500 dark:text-gray-400 flex items-center">
                                  <Calendar className="w-3 h-3 mr-1" />
                                  Expires: {new Date(doc.expiry_date).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2 flex-shrink-0">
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

                      <AnimatePresence>
                        {showAnalysis === doc.id && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-4 pt-4 border-t border-gray-200 dark:border-slate-700"
                          >
                            {doc.issues.length > 0 && (
                              <div className="mb-4">
                                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center mb-2">
                                  <AlertTriangle className="w-4 h-4 mr-1 text-amber-500" /> Issues Found
                                </h4>
                                <ul className="space-y-1">
                                  {doc.issues.map((issue, i) => (
                                    <li key={i} className="text-sm text-gray-600 dark:text-gray-400 flex items-start">
                                      <span className="text-red-500 mr-1">•</span> {issue}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                              <h4 className="text-sm font-medium text-purple-700 dark:text-purple-400 mb-2 flex items-center">
                                <Lightbulb className="w-4 h-4 mr-1" /> Guidance
                              </h4>
                              {aiAnalysis[doc.id] ? (
                                <div className="text-sm text-purple-600 dark:text-purple-300 whitespace-pre-wrap leading-relaxed">
                                  {aiAnalysis[doc.id]}
                                </div>
                              ) : (
                                <div className="flex items-center text-sm text-purple-500">
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Fetching guidance...
                                </div>
                              )}
                            </div>

                            {documentVerificationData[doc.type] && (
                              <div className="mt-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20">
                                <h4 className="text-sm font-medium text-blue-700 dark:text-blue-400 mb-2">Renewal Information</h4>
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
                                    <RefreshCw className="w-3 h-3 mr-1" /> Verify Online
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
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Upload documents to see them here</p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass dark:glass-dark rounded-2xl p-5">
                <h3 className="font-semibold text-navy-900 dark:text-white mb-3 flex items-center">
                  <BarChart2 className="w-5 h-5 mr-2 text-blue-500" /> Vault Report
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Download a summary of every document in your vault, with expiry and score details.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => generateVaultReport("pdf")}
                    disabled={isGeneratingReport || documents.length === 0}
                    className="flex-1 py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isGeneratingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>PDF</span>
                  </button>
                  <button
                    onClick={() => generateVaultReport("docx")}
                    disabled={isGeneratingReport || documents.length === 0}
                    className="flex-1 py-2.5 bg-white dark:bg-slate-800 border-2 border-blue-500 text-blue-600 dark:text-blue-400 rounded-xl text-sm font-semibold hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isGeneratingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>Word</span>
                  </button>
                </div>
              </div>

              <div className="glass dark:glass-dark rounded-2xl p-5">
                <h3 className="font-semibold text-navy-900 dark:text-white mb-4 flex items-center">
                  <ShieldCheck className="w-5 h-5 mr-2 text-blue-500" /> Guidelines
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
                    <HelpCircle className="w-4 h-4 text-blue-500 mt-0.5" />
                    <p className="text-sm text-gray-600 dark:text-gray-400">Enter the real issue date so expiry checks are accurate</p>
                  </div>
                </div>
              </div>

              <div className="glass dark:glass-dark rounded-2xl p-5">
                <h3 className="font-semibold text-navy-900 dark:text-white mb-4">Important Links</h3>
                <div className="space-y-2">
                  <a href="https://resident.uidai.gov.in/verify" target="_blank" rel="noopener noreferrer" className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    <Shield className="w-4 h-4 mr-2" /> Verify Aadhaar
                  </a>
                  <a href="https://www.incometax.gov.in" target="_blank" rel="noopener noreferrer" className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    <FileText className="w-4 h-4 mr-2" /> Verify PAN
                  </a>
                  <a href="https://parivahan.gov.in" target="_blank" rel="noopener noreferrer" className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    <FileText className="w-4 h-4 mr-2" /> Verify Driving License
                  </a>
                  <a href="https://www.passportindia.gov.in" target="_blank" rel="noopener noreferrer" className="flex items-center text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    <FileText className="w-4 h-4 mr-2" /> Verify Passport
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}