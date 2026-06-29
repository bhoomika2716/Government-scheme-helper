import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Filter,
  MapPin,
  Calendar,
  FileText,
  ChevronRight,
  Bookmark,
  BookmarkCheck,
  Percent,
  Building2,
  X,
} from "lucide-react";
import { sampleSchemes } from "@/data/schemes";
import { Scheme } from "@/types";
import { cn } from "@/lib/utils";

// Dynamically generate categories from schemes
const generateCategories = () => {
  const categories = new Set(["All"]);
  sampleSchemes.forEach((scheme) => {
    categories.add(scheme.category);
  });
  return Array.from(categories).sort();
};

const categories = generateCategories();

export default function SchemesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedState, setSelectedState] = useState("All India");
  const [showFilters, setShowFilters] = useState(false);
  const [bookmarkedSchemes, setBookmarkedSchemes] = useState<Set<string>>(new Set());
  const [selectedScheme, setSelectedScheme] = useState<Scheme | null>(null);

  const filteredSchemes = useMemo(() => {
    return sampleSchemes.filter((scheme) => {
      const matchesSearch =
        searchQuery === "" ||
        scheme.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        scheme.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        scheme.department.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory = selectedCategory === "All" || scheme.category === selectedCategory;
      const matchesState = selectedState === "All India" || scheme.state === selectedState || scheme.state === "All India";

      return matchesSearch && matchesCategory && matchesState;
    });
  }, [searchQuery, selectedCategory, selectedState]);

  const toggleBookmark = (schemeId: string) => {
    setBookmarkedSchemes((prev) => {
      const next = new Set(prev);
      if (next.has(schemeId)) {
        next.delete(schemeId);
      } else {
        next.add(schemeId);
      }
      return next;
    });
  };

  const getApprovalColor = (probability: number) => {
    if (probability >= 95) return "text-green-600 bg-green-50";
    if (probability >= 80) return "text-blue-600 bg-blue-50";
    if (probability >= 60) return "text-gold-600 bg-gold-50";
    return "text-red-600 bg-red-50";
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
          <h1 className="text-3xl font-bold text-navy-900 dark:text-white mb-2">Government Schemes</h1>
          <p className="text-gray-600 dark:text-gray-400">Discover and apply for schemes tailored for you</p>
        </motion.div>

        {/* Search & Filters */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search schemes, departments, benefits..."
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm dark:bg-slate-800 dark:border-slate-600 dark:text-white"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "px-6 py-3 rounded-xl border flex items-center space-x-2 transition-colors",
                showFilters
                  ? "bg-blue-50 border-blue-200 text-blue-600"
                  : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700"
              )}
            >
              <Filter className="w-5 h-5" />
              <span>Filters</span>
            </button>
          </div>

          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 p-4 glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-xl"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Category</label>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setSelectedCategory(cat)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                            selectedCategory === cat
                              ? "bg-blue-500 text-white"
                              : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600"
                          )}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">State</label>
                    <div className="flex flex-wrap gap-2">
                      {states.map((s) => (
                        <button
                          key={s}
                          onClick={() => setSelectedState(s)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                            selectedState === s
                              ? "bg-blue-500 text-white"
                              : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600"
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Results Count */}
        <div className="mb-6 text-sm text-gray-600 dark:text-gray-400">
          Showing {filteredSchemes.length} scheme{filteredSchemes.length !== 1 ? "s" : ""}
        </div>

        {/* Schemes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSchemes.map((scheme, index) => (
            <motion.div
              key={scheme.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 group">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-600 text-xs font-medium">
                        {scheme.category}
                      </span>
                      <span className="px-2 py-1 rounded-md bg-gray-100 text-gray-600 text-xs font-medium">
                        {scheme.state}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-navy-900 dark:text-white group-hover:text-blue-600 transition-colors">
                      {scheme.name}
                    </h3>
                  </div>
                  <button
                    onClick={() => toggleBookmark(scheme.id)}
                    className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    {bookmarkedSchemes.has(scheme.id) ? (
                      <BookmarkCheck className="w-5 h-5 text-blue-500" />
                    ) : (
                      <Bookmark className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>

                {/* Description */}
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">{scheme.description}</p>

                {/* Department */}
                <div className="flex items-center text-sm text-gray-500 mb-3">
                  <Building2 className="w-4 h-4 mr-2" />
                  <span className="truncate">{scheme.department}</span>
                </div>

                {/* Meta Info */}
                <div className="flex items-center space-x-4 mb-4 text-sm">
                  <div className="flex items-center text-gray-500">
                    <Calendar className="w-4 h-4 mr-1" />
                    <span>{scheme.last_date}</span>
                  </div>
                  <div className="flex items-center text-gray-500">
                    <FileText className="w-4 h-4 mr-1" />
                    <span>{scheme.required_documents.length} docs</span>
                  </div>
                </div>

                {/* Approval Probability */}
                {scheme.approval_probability && (
                  <div className={cn("flex items-center px-3 py-2 rounded-lg mb-4", getApprovalColor(scheme.approval_probability))}>
                    <Percent className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">
                      {scheme.approval_probability}% Approval Chance
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setSelectedScheme(scheme)}
                    className="text-blue-600 text-sm font-medium hover:text-blue-700 flex items-center"
                  >
                    View Details
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </button>
                  <a
                    href={scheme.application_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white text-sm rounded-lg hover:shadow-md transition-all"
                  >
                    Apply Now
                  </a>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Empty State */}
        {filteredSchemes.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No schemes found</h3>
            <p className="text-gray-500">Try adjusting your search or filters</p>
          </motion.div>
        )}
      </div>

      {/* Scheme Detail Modal */}
      <AnimatePresence>
        {selectedScheme && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setSelectedScheme(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-600 text-xs font-medium">
                        {selectedScheme.category}
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold text-navy-900 dark:text-white">{selectedScheme.name}</h2>
                  </div>
                  <button
                    onClick={() => setSelectedScheme(null)}
                    className="p-2 rounded-lg hover:bg-gray-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-gray-600 mb-6">{selectedScheme.description}</p>

                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-navy-900 dark:text-white mb-3">Benefits</h3>
                    <ul className="space-y-2">
                      {selectedScheme.benefits.map((benefit, i) => (
                        <li key={i} className="flex items-start space-x-2">
                          <div className="w-2 h-2 rounded-full bg-green-500 mt-2" />
                          <span className="text-gray-600 dark:text-gray-400">{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-navy-900 dark:text-white mb-3">Required Documents</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedScheme.required_documents.map((doc, i) => (
                        <span
                          key={i}
                          className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 text-sm"
                        >
                          {doc}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-navy-900 dark:text-white mb-3">Eligibility Criteria</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Object.entries(selectedScheme.eligibility_criteria).map(([key, value]) => (
                        <div key={key} className="p-3 rounded-lg bg-gray-50 dark:bg-slate-700">
                          <div className="text-xs text-gray-500 capitalize">{key}</div>
                          <div className="text-sm font-medium text-gray-700 dark:text-gray-300">{value as string}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="flex items-center text-sm text-gray-500">
                      <Calendar className="w-4 h-4 mr-2" />
                      Last Date: {selectedScheme.last_date}
                    </div>
                    <a
                      href={selectedScheme.application_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg transition-all"
                    >
                      Apply Now
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
