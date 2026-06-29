import { useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  FileText,
  TrendingUp,
  BarChart3,
  Shield,
  Plus,
  Edit2,
  Trash2,
  Search,
  ChevronRight,
} from "lucide-react";
import { sampleSchemes } from "@/data/schemes";
import { cn } from "@/lib/utils";

const adminStats = [
  { label: "Total Users", value: "12,456", icon: Users, color: "from-blue-500 to-blue-600", change: "+12%" },
  { label: "Active Applications", value: "3,892", icon: FileText, color: "from-gold-500 to-gold-600", change: "+8%" },
  { label: "Schemes Listed", value: "524", icon: Shield, color: "from-green-500 to-green-600", change: "+5%" },
  { label: "Success Rate", value: "87%", icon: TrendingUp, color: "from-purple-500 to-purple-600", change: "+3%" },
];

const recentUsers = [
  { id: "1", name: "Rahul Kumar", email: "rahul@example.com", state: "Bihar", joined: "2 hours ago" },
  { id: "2", name: "Priya Sharma", email: "priya@example.com", state: "Maharashtra", joined: "5 hours ago" },
  { id: "3", name: "Amit Singh", email: "amit@example.com", state: "Uttar Pradesh", joined: "1 day ago" },
  { id: "4", name: "Sneha Patel", email: "sneha@example.com", state: "Gujarat", joined: "2 days ago" },
];

const stateWiseUsage = [
  { state: "Uttar Pradesh", users: 2456, applications: 892 },
  { state: "Maharashtra", users: 1892, applications: 654 },
  { state: "Bihar", users: 1654, applications: 543 },
  { state: "Tamil Nadu", users: 1432, applications: 487 },
  { state: "Karnataka", users: 1234, applications: 398 },
];

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [searchQuery, setSearchQuery] = useState("");

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "schemes", label: "Schemes", icon: Shield },
    { id: "users", label: "Users", icon: Users },
    { id: "analytics", label: "Analytics", icon: TrendingUp },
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
              <h1 className="text-3xl font-bold text-navy-900">Admin Dashboard</h1>
              <p className="text-gray-600 mt-1">Manage schemes, users, and analytics</p>
            </div>
            <button
              onClick={() => {}}
              className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg transition-all flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>Add Scheme</span>
            </button>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-8 bg-gray-100 p-1 rounded-xl w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center space-x-2",
                activeTab === tab.id
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              )}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {activeTab === "dashboard" && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {adminStats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div className="glass rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                        <stat.icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-lg">
                        {stat.change}
                      </span>
                    </div>
                    <div className="text-2xl font-bold text-navy-900">{stat.value}</div>
                    <div className="text-sm text-gray-500">{stat.label}</div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Recent Users */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <div className="glass rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-navy-900 mb-4">Recent Users</h2>
                  <div className="space-y-3">
                    {recentUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-gold-500 flex items-center justify-center text-white text-sm font-medium">
                            {user.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-medium text-navy-900 text-sm">{user.name}</div>
                            <div className="text-xs text-gray-500">{user.email}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-500">{user.state}</div>
                          <div className="text-xs text-gray-400">{user.joined}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>

              {/* State-wise Usage */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <div className="glass rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-navy-900 mb-4">State-wise Usage</h2>
                  <div className="space-y-4">
                    {stateWiseUsage.map((item) => (
                      <div key={item.state}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-navy-900">{item.state}</span>
                          <span className="text-sm text-gray-500">{item.users} users</span>
                        </div>
                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(item.users / 2500) * 100}%` }}
                            transition={{ duration: 1, ease: "easeOut" }}
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-gold-500"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          </>
        )}

        {activeTab === "schemes" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="glass rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search schemes..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Name</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Category</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Department</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sampleSchemes
                      .filter((s) => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((scheme) => (
                        <tr key={scheme.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-3 px-4">
                            <div className="font-medium text-navy-900">{scheme.name}</div>
                            <div className="text-xs text-gray-500">{scheme.state}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-600 text-xs font-medium">
                              {scheme.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-600">{scheme.department}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-1 rounded-md bg-green-50 text-green-600 text-xs font-medium">
                              Active
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end space-x-2">
                              <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button className="p-2 rounded-lg hover:bg-gray-100 text-red-500">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "users" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="glass rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-navy-900 mb-4">All Users</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">User</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">State</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Occupation</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Joined</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentUsers.map((user) => (
                      <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-gold-500 flex items-center justify-center text-white text-xs font-medium">
                              {user.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-medium text-navy-900 text-sm">{user.name}</div>
                              <div className="text-xs text-gray-500">{user.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-600">{user.state}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">Farmer</td>
                        <td className="py-3 px-4 text-sm text-gray-600">{user.joined}</td>
                        <td className="py-3 px-4 text-right">
                          <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "analytics" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="glass rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-navy-900 mb-4">Analytics Overview</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded-xl bg-gray-50">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Popular Schemes</h3>
                  <div className="space-y-3">
                    {sampleSchemes.slice(0, 4).map((scheme, i) => (
                      <div key={scheme.id} className="flex items-center justify-between">
                        <span className="text-sm text-navy-900">{scheme.name}</span>
                        <div className="flex items-center space-x-2">
                          <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-blue-500"
                              style={{ width: `${90 - i * 15}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500">{90 - i * 15}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-gray-50">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Daily Active Users</h3>
                  <div className="flex items-end space-x-2 h-32">
                    {[65, 78, 52, 89, 95, 72, 88].map((val, i) => (
                      <div
                        key={i}
                        className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded-t-lg"
                        style={{ height: `${val}%` }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between mt-2 text-xs text-gray-500">
                    <span>Mon</span>
                    <span>Tue</span>
                    <span>Wed</span>
                    <span>Thu</span>
                    <span>Fri</span>
                    <span>Sat</span>
                    <span>Sun</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
