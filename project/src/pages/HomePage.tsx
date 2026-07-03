import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import {
  Search,
  FileText,
  MapPin,
  MessageSquare,
  Mic,
  Shield,
  ChevronRight,
  Sparkles,
  Users,
  Award,
  Clock,
  TrendingUp,
} from "lucide-react";

const features = [
  {
    icon: Search,
    title: "AI Scheme Finder",
    description: "Discover eligible government schemes with our AI-powered recommendation engine.",
    color: "from-blue-500 to-blue-600",
    link: "/schemes",
  },
  {
    icon: FileText,
    title: "Document Analyzer",
    description: "Upload documents and get approval readiness scores with improvement suggestions.",
    color: "from-gold-500 to-gold-600",
    link: "/documents",
  },
  {
    icon: MapPin,
    title: "Office Locator",
    description: "Find nearby government offices with maps, directions, and contact details.",
    color: "from-green-500 to-green-600",
    link: "/offices",
  },
  {
    icon: MessageSquare,
    title: "AI Chat Assistant",
    description: "Get instant answers about schemes, eligibility, and application processes.",
    color: "from-purple-500 to-purple-600",
    link: "/chat",
  },
  {
    icon: Mic,
    title: "Voice Assistant",
    description: "Speak in your language to find schemes and get information hands-free.",
    color: "from-red-500 to-red-600",
    link: "/voice",
  },
  {
    icon: Shield,
    title: "Application Tracker",
    description: "Track your application status in real-time with progress updates.",
    color: "from-teal-500 to-teal-600",
    link: "/dashboard",
  },
];

const stats = [
  { icon: Users, value: "10M+", label: "Citizens Helped" },
  { icon: Award, value: "500+", label: "Schemes Covered" },
  { icon: Clock, value: "24/7", label: "AI Support" },
  { icon: TrendingUp, value: "95%", label: "Success Rate" },
];

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 to-white dark:from-slate-900 dark:to-slate-950">
      {/* Hero Section */}
      <section className="relative pt-24 pb-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gold-500/10 rounded-full blur-3xl" />
        </div>

        <div className="max-w-7xl mx-auto relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-blue-500/10 text-blue-600 text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              <span>AI-Powered Government Scheme Assistant</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-navy-950 mb-6">
              Your Gateway to
              <span className="block text-gradient">Government Benefits</span>
            </h1>

            <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
              Discover, understand, and apply for government schemes with AI assistance.
              YojnaSetu makes it easy for every Indian citizen to access their rightful benefits.
            </p>

            {isAuthenticated && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="max-w-3xl mx-auto mb-10 rounded-3xl border border-blue-100 bg-white/80 p-6 shadow-lg backdrop-blur"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="text-left">
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">Welcome back</p>
                    <h2 className="text-2xl font-bold text-navy-950">{user?.name || "Citizen"}</h2>
                    <p className="text-gray-600 mt-1">{user?.email}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to="/dashboard"
                      className="rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:shadow-lg"
                    >
                      Go to Dashboard
                    </Link>
                    <Link
                      to="/schemes"
                      className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition-all hover:border-blue-500 hover:text-blue-600"
                    >
                      Find Schemes
                    </Link>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 text-left text-sm text-gray-600 md:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-medium text-gray-700">State</p>
                    <p>{user?.state || "—"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-medium text-gray-700">District</p>
                    <p>{user?.district || "—"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-medium text-gray-700">Occupation</p>
                    <p>{user?.occupation || "—"}</p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Search Bar */}
            <div className="max-w-xl mx-auto mb-12">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search schemes, departments, or benefits..."
                  className="w-full px-6 py-4 pl-14 pr-32 rounded-2xl border border-gray-200 shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
                />
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Link
                  to={`/schemes?q=${encodeURIComponent(searchQuery)}`}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg transition-all"
                >
                  Search
                </Link>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
              {stats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 + 0.3 }}
                  className="glass rounded-2xl p-4 text-center"
                >
                  <stat.icon className="w-6 h-6 text-blue-500 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-navy-900">{stat.value}</div>
                  <div className="text-sm text-gray-500">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-navy-900 mb-4">
              Everything You Need
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              From finding the right scheme to tracking your application, YojnaSetu provides
              all the tools you need in one place.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <Link
                  to={feature.link}
                  className="group block glass rounded-2xl p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}
                  >
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-navy-900 mb-2 group-hover:text-blue-600 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600 text-sm mb-4">{feature.description}</p>
                  <div className="flex items-center text-blue-600 text-sm font-medium">
                    <span>Explore</span>
                    <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white/50">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-navy-900 mb-4">How It Works</h2>
            <p className="text-gray-600">Get your benefits in 4 simple steps</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { step: "01", title: "Tell Us About You", desc: "Answer a few questions about your profile" },
              { step: "02", title: "Get AI Recommendations", desc: "Our AI finds schemes you are eligible for" },
              { step: "03", title: "Upload Documents", desc: "Submit documents and check approval readiness" },
              { step: "04", title: "Track Application", desc: "Monitor your application status in real-time" },
            ].map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.15 }}
                className="text-center"
              >
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500 to-gold-500 flex items-center justify-center text-white text-xl font-bold">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold text-navy-900 mb-2">{item.title}</h3>
                <p className="text-gray-600 text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass rounded-3xl p-8 md:p-12 text-center bg-gradient-to-br from-navy-900 to-navy-800"
        >
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Find Your Schemes?
          </h2>
          <p className="text-gray-300 mb-8 max-w-xl mx-auto">
            Join millions of citizens who have discovered and applied for government benefits
            through YojnaSetu.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/schemes"
              className="px-8 py-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all flex items-center space-x-2"
            >
              <Search className="w-5 h-5" />
              <span>Find Schemes</span>
            </Link>
            <Link
              to="/chat"
              className="px-8 py-4 bg-white/10 text-white rounded-xl font-semibold hover:bg-white/20 transition-all flex items-center space-x-2"
            >
              <MessageSquare className="w-5 h-5" />
              <span>Ask AI Assistant</span>
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
