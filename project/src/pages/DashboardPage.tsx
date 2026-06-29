import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FileText,
  Bookmark,
  TrendingUp,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Clock3,
  Award,
  Search,
  Bell,
  Settings,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { sampleSchemes } from "@/data/schemes";
import { cn } from "@/lib/utils";

interface Application {
  id: string;
  scheme_name: string;
  status: string;
  progress: number;
  submitted_at: string;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case "approved":
      return <CheckCircle className="w-5 h-5 text-green-500" />;
    case "rejected":
      return <AlertCircle className="w-5 h-5 text-red-500" />;
    default:
      return <Clock3 className="w-5 h-5 text-gold-500" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "approved":
      return "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400";
    case "rejected":
      return "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400";
    case "under_verification":
      return "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400";
    case "document_review":
      return "bg-gold-50 dark:bg-yellow-900/20 text-gold-700 dark:text-yellow-400";
    default:
      return "bg-gray-50 dark:bg-slate-700 text-gray-700 dark:text-gray-300";
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case "submitted":
      return "Submitted";
    case "under_verification":
      return "Under Verification";
    case "document_review":
      return "Document Review";
    case "approval_pending":
      return "Approval Pending";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    default:
      return status;
  }
};

const getProgressFromStatus = (status: string): number => {
  switch (status) {
    case "submitted": return 20;
    case "document_review": return 50;
    case "under_verification": return 70;
    case "approval_pending": return 85;
    case "approved": return 100;
    case "rejected": return 100;
    default: return 30;
  }
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const savedSchemes = sampleSchemes.slice(0, 3);

  useEffect(() => {
    if (user) {
      loadRealData();
    }
  }, [user]);

  const loadRealData = async () => {
    setIsLoading(true);
    try {
      // Load real applications from Supabase
      const { data: appsData } = await supabase
        .from("applications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);

      if (appsData && appsData.length > 0) {
        setApplications(
          appsData.map((app: any) => ({
            id: app.id,
            scheme_name: app.scheme_name || app.scheme_id || "Scheme Application",
            status: app.status || "submitted",
            progress: getProgressFromStatus(app.status),
            submitted_at: app.created_at
              ? new Date(app.created_at).toLocaleDateString("en-IN")
              : new Date().toLocaleDateString("en-IN"),
          }))
        );
      } else {
        setApplications([]);
      }

      // Load real documents from Supabase
      const { data: docsData } = await supabase
        .from("documents")
        .select("*")
        .order("created_at", { ascending: false });

      if (docsData) {
        setDocuments(docsData);
      }

      // Build notifications based on real data
      const notifs: Notification[] = [];

      if (appsData && appsData.length > 0) {
        const pendingApps = appsData.filter((a: any) =>
          ["under_verification", "document_review"].includes(a.status)
        );
        if (pendingApps.length > 0) {
          notifs.push({
            id: "app-notif-1",
            title: "Application Update",
            message: `${pendingApps.length} application(s) are under review`,
            time: "Just now",
            read: false,
          });
        }
      }

      if (docsData && docsData.length > 0) {
        const expiringDocs = docsData.filter(
          (d: any) =>
            d.status === "needs_renewal" || d.status === "expired"
        );
        if (expiringDocs.length > 0) {
          notifs.push({
            id: "doc-notif-1",
            title: "Document Alert",
            message: `${expiringDocs.length} document(s) need renewal`,
            time: "Today",
            read: false,
          });
        }
      }

      notifs.push({
        id: "scheme-notif-1",
        title: "New Scheme Available",
        message: "PM SVANidhi scheme now open for street vendors",
        time: "1 day ago",
        read: true,
      });

      setNotifications(notifs);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const approvedCount = applications.filter((a) => a.status === "approved").length;
  const approvalRate =
    applications.length > 0
      ? Math.round((approvedCount / applications.length) * 100)
      : 0;

  const stats = [
    {
      label: "Applications",
      value: isLoading ? "..." : String(applications.length),
      icon: FileText,
      color: "from-blue-500 to-blue-600",
    },
    {
      label: "Saved Schemes",
      value: "5",
      icon: Bookmark,
      color: "from-gold-500 to-gold-600",
    },
    {
      label: "Documents",
      value: isLoading ? "..." : String(documents.length),
      icon: FileText,
      color: "from-green-500 to-green-600",
    },
    {
      label: "Approval Rate",
      value: isLoading ? "..." : applications.length > 0 ? `${approvalRate}%` : "N/A",
      icon: TrendingUp,
      color: "from-purple-500 to-purple-600",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-navy-900 dark:text-white">My Dashboard</h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Welcome back, {user?.name || "User"}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <button className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 relative">
                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                {notifications.filter((n) => !n.read).length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                )}
              </button>
              <button className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800">
                <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-5">
                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center mb-3`}
                >
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
                <div className="text-2xl font-bold text-navy-900 dark:text-white">
                  {stat.value}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-8">
            {/* Applications */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-navy-900 dark:text-white">
                    My Applications
                  </h2>
                  <Link
                    to="/schemes"
                    className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center"
                  >
                    View All <ChevronRight className="w-4 h-4 ml-1" />
                  </Link>
                </div>

                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-500 dark:text-gray-400">
                      Loading your applications...
                    </span>
                  </div>
                ) : applications.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      No applications yet.{" "}
                      <Link to="/schemes" className="text-blue-600 dark:text-blue-400 hover:underline">
                        Browse schemes
                      </Link>{" "}
                      to get started.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {applications.map((app) => (
                      <div
                        key={app.id}
                        className="p-4 rounded-xl bg-gray-50 dark:bg-slate-700/50 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            {getStatusIcon(app.status)}
                            <div>
                              <div className="font-medium text-navy-900 dark:text-white">
                                {app.scheme_name}
                              </div>
                              <div className="text-sm text-gray-500 dark:text-gray-400">
                                Submitted on {app.submitted_at}
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "px-2 py-1 rounded-lg text-xs font-medium",
                              getStatusColor(app.status)
                            )}
                          >
                            {getStatusLabel(app.status)}
                          </span>
                        </div>
                        <div className="mt-2">
                          <div className="flex items-center justify-between text-sm mb-1">
                            <span className="text-gray-600 dark:text-gray-400">Progress</span>
                            <span className="font-medium text-navy-900 dark:text-white">
                              {app.progress}%
                            </span>
                          </div>
                          <div className="h-2 bg-gray-200 dark:bg-slate-600 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${app.progress}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={cn(
                                "h-full rounded-full",
                                app.progress === 100
                                  ? app.status === "rejected"
                                    ? "bg-red-500"
                                    : "bg-green-500"
                                  : "bg-blue-500"
                              )}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>

            {/* Saved Schemes */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-navy-900 dark:text-white">
                    Saved Schemes
                  </h2>
                  <Link
                    to="/schemes"
                    className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center"
                  >
                    Browse <ChevronRight className="w-4 h-4 ml-1" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {savedSchemes.map((scheme) => (
                    <Link
                      key={scheme.id}
                      to={`/schemes?q=${encodeURIComponent(scheme.name)}`}
                      className="p-4 rounded-xl bg-gray-50 dark:bg-slate-700/50 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors group"
                    >
                      <div className="flex items-center space-x-2 mb-2">
                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs">
                          {scheme.category}
                        </span>
                      </div>
                      <div className="font-medium text-navy-900 dark:text-white text-sm group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {scheme.name}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {scheme.department}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right Column */}
          <div className="space-y-8">
            {/* Profile Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6">
                <div className="flex items-center space-x-4 mb-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-gold-500 flex items-center justify-center text-white text-xl font-bold">
                    {user?.name?.charAt(0) || "U"}
                  </div>
                  <div>
                    <div className="font-semibold text-navy-900 dark:text-white">
                      {user?.name || "User"}
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      {user?.email || "user@example.com"}
                    </div>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500 dark:text-gray-400">State</span>
                    <span className="font-medium text-navy-900 dark:text-white">
                      {user?.state || "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500 dark:text-gray-400">District</span>
                    <span className="font-medium text-navy-900 dark:text-white">
                      {user?.district || "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Occupation</span>
                    <span className="font-medium text-navy-900 dark:text-white">
                      {user?.occupation || "Not set"}
                    </span>
                  </div>
                </div>
                <Link
                  to="/profile"
                  className="mt-4 w-full py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-center"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Edit Profile
                </Link>
              </div>
            </motion.div>

            {/* Notifications */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-navy-900 dark:text-white">
                    Notifications
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-medium">
                    {notifications.filter((n) => !n.read).length} new
                  </span>
                </div>
                <div className="space-y-3">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={cn(
                        "p-3 rounded-xl transition-colors",
                        notif.read
                          ? "bg-gray-50 dark:bg-slate-700/50"
                          : "bg-blue-50 dark:bg-blue-900/20"
                      )}
                    >
                      <div className="flex items-start space-x-3">
                        <div
                          className={cn(
                            "w-2 h-2 rounded-full mt-2 flex-shrink-0",
                            notif.read
                              ? "bg-gray-300 dark:bg-slate-500"
                              : "bg-blue-500"
                          )}
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-navy-900 dark:text-white">
                            {notif.title}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {notif.message}
                          </div>
                          <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            {notif.time}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Quick Actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-navy-900 dark:text-white mb-4">
                  Quick Actions
                </h2>
                <div className="space-y-2">
                  <Link
                    to="/schemes"
                    className="flex items-center space-x-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Search className="w-5 h-5 text-blue-500" />
                    <span className="text-sm font-medium text-navy-900 dark:text-white">
                      Find Schemes
                    </span>
                  </Link>
                  <Link
                    to="/documents"
                    className="flex items-center space-x-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <FileText className="w-5 h-5 text-gold-500" />
                    <span className="text-sm font-medium text-navy-900 dark:text-white">
                      Upload Documents
                    </span>
                  </Link>
                  <Link
                    to="/chat"
                    className="flex items-center space-x-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Award className="w-5 h-5 text-green-500" />
                    <span className="text-sm font-medium text-navy-900 dark:text-white">
                      Check Eligibility
                    </span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
