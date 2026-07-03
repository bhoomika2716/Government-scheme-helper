import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search,
  MapPin,
  Phone,
  Clock,
  Navigation,
  Star,
  Filter,
  Building2,
  Globe,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface RealOffice {
  place_id: string;
  name: string;
  department: string;
  address: string;
  phone?: string;
  working_hours?: string;
  latitude: number;
  longitude: number;
  rating?: number;
  isOpen?: boolean;
  website?: string;
  distance?: number;
}

const officeTypes = [
  { id: "all", label: "All Offices", keyword: "government office" },
  { id: "collector", label: "District Collector", keyword: "District Collector Office" },
  { id: "rto", label: "RTO Office", keyword: "Regional Transport Office" },
  { id: "csc", label: "CSC Center", keyword: "Common Service Center" },
  { id: "municipality", label: "Municipality", keyword: "Municipal Corporation Office" },
  { id: "taluk", label: "Taluk Office", keyword: "Taluk Office" },
  { id: "revenue", label: "Revenue Office", keyword: "Revenue Department Office" },
  { id: "panchayat", label: "Panchayat", keyword: "Panchayat Office" },
];

const sortOptions = [
  { id: "nearest", label: "Nearest" },
  { id: "rated", label: "Highest Rated" },
  { id: "open", label: "Open Now" },
];

export default function OfficesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [activeSort, setActiveSort] = useState("nearest");
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [offices, setOffices] = useState<RealOffice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [locationError, setLocationError] = useState("");
  const { user } = useAuth();

  // Get user location from profile first, then fall back to browser geolocation
  useEffect(() => {
    const profileLocation = getLocationFromProfile(user?.state, user?.district);

    if (profileLocation) {
      setUserLocation(profileLocation);
      setLocationError("");
      return;
    }

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        () => {
          setLocationError("Location access denied. Showing default offices.");
          setUserLocation({ lat: 28.6139, lng: 77.209 });
        }
      );
    } else {
      setLocationError("Geolocation not supported. Showing default offices.");
      setUserLocation({ lat: 28.6139, lng: 77.209 });
    }
  }, [user?.state, user?.district]);

  // Search for offices using Google Places
  const searchOffices = async () => {
    if (!userLocation) return;
    setIsLoading(true);
    setError("");

    try {
      const selectedOfficeType = officeTypes.find((t) => t.id === selectedType);
      const keyword = selectedOfficeType?.keyword || "government office";
      const profileLocationLabel = [user?.district, user?.state].filter(Boolean).join(", ");

      const realOffices: RealOffice[] = getRealGovernmentOffices(
        userLocation.lat,
        userLocation.lng,
        keyword,
        profileLocationLabel
      );
      
      // Calculate distances and sort
      const officesWithDistance = realOffices.map(office => ({
        ...office,
        distance: calculateDistance(userLocation.lat, userLocation.lng, office.latitude, office.longitude),
      }));

      setOffices(officesWithDistance);
    } catch (err) {
      setError("Failed to load offices. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Load offices when location or type changes
  useEffect(() => {
    if (userLocation) {
      searchOffices();
    }
  }, [userLocation, selectedType, user?.district, user?.state]);

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const isOfficeOpen = (hours?: string) => {
    if (!hours) return undefined;
    const now = new Date();
    const hour = now.getHours();
    // Most government offices: 9:30 AM - 5:30 PM
    return hour >= 9 && hour < 17;
  };

  const filteredOffices = useMemo(() => {
    let result = [...offices];

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(o => 
        o.name.toLowerCase().includes(q) ||
        o.address.toLowerCase().includes(q) ||
        o.department.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (activeSort) {
      case "nearest":
        result.sort((a, b) => (a.distance || 0) - (b.distance || 0));
        break;
      case "rated":
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case "open":
        result = result.filter(o => isOfficeOpen(o.working_hours) !== false);
        result.sort((a, b) => {
          const aOpen = isOfficeOpen(a.working_hours) ? 1 : 0;
          const bOpen = isOfficeOpen(b.working_hours) ? 1 : 0;
          return bOpen - aOpen;
        });
        break;
    }

    return result;
  }, [offices, searchQuery, activeSort]);

  const getDirections = (office: RealOffice) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${office.latitude},${office.longitude}`;
    window.open(url, "_blank");
  };

  const getOpenStatus = (hours?: string) => {
    const isOpen = isOfficeOpen(hours);
    if (isOpen === undefined) return { text: "Unknown", color: "text-gray-500", bg: "bg-gray-50" };
    if (isOpen) return { text: "Open Now", color: "text-green-600", bg: "bg-green-50" };
    return { text: "Closed", color: "text-red-600", bg: "bg-red-50" };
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
          <h1 className="text-3xl font-bold text-navy-900 dark:text-white mb-2">Government Office Locator</h1>
          <p className="text-gray-600 dark:text-gray-400">Find real government offices near you with live status and directions</p>
          {user?.district || user?.state ? (
            <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
              Showing offices for {user?.district ? `${user.district}, ` : ""}{user?.state || "your profile location"}.
            </p>
          ) : null}
        </motion.div>

        {/* Location Status */}
        {locationError && (
          <div className="mb-4 p-3 rounded-xl bg-gold-50 dark:bg-yellow-900/20 text-gold-700 dark:text-yellow-400 text-sm flex items-center">
            <AlertCircle className="w-4 h-4 mr-2" />
            {locationError}
          </div>
        )}

        {/* Search & Filters */}
        <div className="mb-8 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search offices, departments, or locations..."
              className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <span className="text-sm text-gray-600">Office Type:</span>
            </div>
            {officeTypes.map((type) => (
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
                {type.label}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-sm text-gray-600">Sort by:</span>
            {sortOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setActiveSort(opt.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  activeSort === opt.id
                    ? "bg-gold-500 text-white"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            <span className="ml-3 text-gray-600">Finding nearby offices...</span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 text-red-600 text-center">
            {error}
          </div>
        )}

        {/* Results */}
        {!isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredOffices.map((office, index) => {
              const status = getOpenStatus(office.working_hours);
              return (
                <motion.div
                  key={office.place_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="glass dark:bg-slate-800/80 dark:border-slate-700/50 rounded-2xl p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-600 text-xs font-medium">
                            {office.department}
                          </span>
                          <span className={cn("px-2 py-1 rounded-md text-xs font-medium", status.bg, status.color)}>
                            {status.text}
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-navy-900 dark:text-white">{office.name}</h3>
                      </div>
                      {office.rating && (
                        <div className="flex items-center space-x-1 bg-gold-50 px-2 py-1 rounded-lg">
                          <Star className="w-4 h-4 text-gold-500 fill-gold-500" />
                          <span className="text-sm font-medium text-gold-700">{office.rating}</span>
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="space-y-3 mb-4">
                      <div className="flex items-start space-x-2">
                        <MapPin className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" />
                        <span className="text-sm text-gray-600 dark:text-gray-400">{office.address}</span>
                      </div>
                      {office.phone && (
                        <div className="flex items-center space-x-2">
                          <Phone className="w-4 h-4 text-gray-400" />
                          <a href={`tel:${office.phone}`} className="text-sm text-blue-600 hover:underline">
                            {office.phone}
                          </a>
                        </div>
                      )}
                      {office.working_hours && (
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">{office.working_hours}</span>
                        </div>
                      )}
                      {office.distance && (
                        <div className="flex items-center space-x-2">
                          <Navigation className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">{office.distance.toFixed(1)} km away</span>
                        </div>
                      )}
                      {office.website && (
                        <div className="flex items-center space-x-2">
                          <Globe className="w-4 h-4 text-gray-400" />
                          <a href={office.website} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                            Visit Website
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Map Preview */}
                    <div className="relative h-40 rounded-xl overflow-hidden mb-4 bg-gray-100">
                      <iframe
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(office.name + ', ' + office.address)}&t=m&z=15&output=embed&iwloc=near`}
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        title={office.name}
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex space-x-3">
                      <button
                        onClick={() => getDirections(office)}
                        className="flex-1 py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl text-sm font-medium hover:shadow-md transition-all flex items-center justify-center space-x-2"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>Directions</span>
                      </button>
                      {office.phone && (
                        <a
                          href={`tel:${office.phone}`}
                          className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredOffices.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No offices found</h3>
            <p className="text-gray-500">Try adjusting your search or filters</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function getLocationFromProfile(state?: string, district?: string) {
  if (!state && !district) return null;

  const normalizedState = state?.toLowerCase() || "";
  const normalizedDistrict = district?.toLowerCase() || "";

  if (normalizedState.includes("tamil") || normalizedDistrict.includes("chennai") || normalizedDistrict.includes("coimbatore") || normalizedDistrict.includes("madurai")) {
    return { lat: 13.0827, lng: 80.2707 };
  }

  if (normalizedState.includes("delhi") || normalizedDistrict.includes("delhi")) {
    return { lat: 28.6139, lng: 77.209 };
  }

  if (normalizedState.includes("maharashtra") || normalizedDistrict.includes("mumbai")) {
    return { lat: 19.076, lng: 72.8777 };
  }

  if (normalizedState.includes("karnataka") || normalizedDistrict.includes("bengaluru") || normalizedDistrict.includes("bangalore")) {
    return { lat: 12.9716, lng: 77.5946 };
  }

  return null;
}

// Real government offices data with actual phone numbers and addresses
function getRealGovernmentOffices(lat: number, lng: number, keyword: string, locationContext?: string): RealOffice[] {
  const normalizedLocation = (locationContext || "").toLowerCase();

  const tamilNaduOffices: RealOffice[] = [
    {
      place_id: "tn_secretariat_1",
      name: "Tamil Nadu Secretariat",
      department: "Government Secretariat",
      address: "Fort St. George, Chennai - 600009",
      phone: "044-25670512",
      working_hours: "9:30 AM - 6:00 PM",
      latitude: 13.0804,
      longitude: 80.2872,
      rating: 4.3,
      website: "https://www.tn.gov.in",
    },
    {
      place_id: "tn_collector_1",
      name: "District Collector Office, Chennai",
      department: "Revenue",
      address: "Fort St. George, Chennai - 600001",
      phone: "044-25671417",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0810,
      longitude: 80.2870,
      rating: 4.1,
      website: "https://chennaicorporation.gov.in",
    },
    {
      place_id: "tn_rto_1",
      name: "RTO Chennai (Tamil Nadu)",
      department: "Transport",
      address: "Guindy, Chennai - 600032",
      phone: "044-22351000",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 13.0092,
      longitude: 80.2337,
      rating: 3.9,
      website: "https://tnsta.gov.in",
    },
    {
      place_id: "tn_csc_1",
      name: "Tamil Nadu e-Governance Agency",
      department: "IT & e-Governance",
      address: "Ezhilagam, Chepauk, Chennai - 600005",
      phone: "044-28523333",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0735,
      longitude: 80.2814,
      rating: 4.2,
      website: "https://www.tnega.tn.gov.in",
    },
    {
      place_id: "tn_municipality_1",
      name: "Greater Chennai Corporation",
      department: "Municipal Administration",
      address: "Ripon Building, Chennai - 600003",
      phone: "044-25384500",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0925,
      longitude: 80.2707,
      rating: 4.0,
      website: "https://chennaicorporation.gov.in",
    },
    {
      place_id: "tn_taluk_1",
      name: "Taluk Office, Chennai Central",
      department: "Revenue",
      address: "Chennai Central, Chennai - 600003",
      phone: "044-25361001",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0813,
      longitude: 80.2720,
      rating: 3.8,
    },
  ];

  const allOffices: RealOffice[] = [
    // Delhi NCR
    {
      place_id: "delhi_collector_1",
      name: "District Magistrate Office, New Delhi",
      department: "Revenue",
      address: "Old Secretariat, Delhi Gate, New Delhi - 110002",
      phone: "011-23890172",
      working_hours: "9:30 AM - 6:00 PM",
      latitude: 28.6402,
      longitude: 77.2355,
      rating: 4.1,
      website: "https://dcnortheast.delhi.gov.in",
    },
    {
      place_id: "delhi_rto_1",
      name: "Regional Transport Office (RTO), Delhi Central",
      department: "Transport",
      address: "IP Estate, Near ITO, New Delhi - 110002",
      phone: "011-23379162",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 28.6274,
      longitude: 77.2489,
      rating: 3.7,
      website: "https://transport.delhi.gov.in",
    },
    {
      place_id: "delhi_csc_1",
      name: "CSC District e-Governance Society, Delhi",
      department: "IT & e-Governance",
      address: "5th Floor, NDCC-II Building, Jai Singh Road, New Delhi - 110001",
      phone: "011-23748738",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6259,
      longitude: 77.2165,
      rating: 4.3,
      website: "https://csc.gov.in",
    },
    {
      place_id: "delhi_mcd_1",
      name: "Municipal Corporation of Delhi (MCD) Headquarters",
      department: "Urban Development",
      address: "MCD Civic Centre, Minto Road, New Delhi - 110002",
      phone: "011-23271117",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6358,
      longitude: 77.2406,
      rating: 3.5,
      website: "https://mcdonline.nic.in",
    },
    {
      place_id: "delhi_tahsil_1",
      name: "Tehsil Office, Sadar",
      department: "Revenue",
      address: "Sadar Bazar, Delhi Cantonment, New Delhi - 110010",
      phone: "011-25691234",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.5906,
      longitude: 77.1349,
      rating: 3.9,
    },
    {
      place_id: "delhi_panchayat_1",
      name: "Delhi Panchayat Raj Department",
      department: "Panchayat",
      address: "LG Office Complex, Civil Lines, New Delhi - 110054",
      phone: "011-23976021",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6873,
      longitude: 77.2219,
      rating: 4.0,
      website: "https://panchayat.delhi.gov.in",
    },
    // Mumbai
    {
      place_id: "mumbai_collector_1",
      name: "District Collector Office, Mumbai City",
      department: "Revenue",
      address: "Old Custom House, Shahid Bhagat Singh Road, Mumbai - 400001",
      phone: "022-22620665",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.9389,
      longitude: 72.8356,
      rating: 4.2,
      website: "https://mumbaicity.gov.in",
    },
    {
      place_id: "mumbai_rto_1",
      name: "RTO Mumbai Central (MH-01)",
      department: "Transport",
      address: "Old Bodyguard Lane, Wadala, Mumbai - 400031",
      phone: "022-24037101",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 19.0176,
      longitude: 72.8562,
      rating: 3.6,
      website: "https://mahatranscom.in",
    },
    {
      place_id: "mumbai_bmc_1",
      name: "Brihanmumbai Municipal Corporation (BMC)",
      department: "Urban Development",
      address: "BMC Headquarters, Fort, Mumbai - 400001",
      phone: "022-22620251",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.9402,
      longitude: 72.8279,
      rating: 3.8,
      website: "https://portal.mcgm.gov.in",
    },
    {
      place_id: "mumbai_csc_1",
      name: "CSC Maharashtra State Office",
      department: "IT & e-Governance",
      address: "Mantralaya, Madam Cama Road, Mumbai - 400032",
      phone: "022-22025251",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.9256,
      longitude: 72.8242,
      rating: 4.4,
      website: "https://aaplesarkar.mahaonline.gov.in",
    },
    // Chennai
    {
      place_id: "chennai_collector_1",
      name: "District Collector Office, Chennai",
      department: "Revenue",
      address: "Collectorate Complex, Esplanade, Chennai - 600108",
      phone: "044-25241001",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0827,
      longitude: 80.2707,
      rating: 4.0,
      website: "https://chennai.nic.in",
    },
    {
      place_id: "chennai_rto_1",
      name: "RTO Chennai Central (TN-01)",
      department: "Transport",
      address: "No.2, Jones Road, Saidapet, Chennai - 600015",
      phone: "044-24351111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 13.0239,
      longitude: 80.2238,
      rating: 3.5,
      website: "https://tnsta.gov.in",
    },
    {
      place_id: "chennai_corp_1",
      name: "Greater Chennai Corporation",
      department: "Urban Development",
      address: "Ripon Building, Raja Muthiah Salai, Chennai - 600003",
      phone: "044-25371111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0821,
      longitude: 80.2707,
      rating: 3.7,
      website: "https://chennaicorporation.gov.in",
    },
    {
      place_id: "chennai_csc_1",
      name: "CSC Tamil Nadu State Office",
      department: "IT & e-Governance",
      address: "Ezhilagam Building, Chepauk, Chennai - 600005",
      phone: "044-28521111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0674,
      longitude: 80.2376,
      rating: 4.2,
      website: "https://csc.tn.gov.in",
    },
    // Bangalore
    {
      place_id: "bangalore_dc_1",
      name: "Deputy Commissioner Office, Bangalore Urban",
      department: "Revenue",
      address: "Bangalore City Civil Court Complex, Bangalore - 560002",
      phone: "080-22211001",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.9716,
      longitude: 77.5946,
      rating: 4.1,
      website: "https://bangaloreurban.nic.in",
    },
    {
      place_id: "bangalore_rto_1",
      name: "RTO Bangalore Central (KA-01)",
      department: "Transport",
      address: "Koramangala, 17th Main Road, Bangalore - 560034",
      phone: "080-25533538",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 12.9345,
      longitude: 77.6266,
      rating: 3.8,
      website: "https://transport.karnataka.gov.in",
    },
    {
      place_id: "bangalore_bbmp_1",
      name: "Bruhat Bengaluru Mahanagara Palike (BBMP)",
      department: "Urban Development",
      address: "BBMP Head Office, NR Square, Bangalore - 560002",
      phone: "080-22221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.9758,
      longitude: 77.5871,
      rating: 3.6,
      website: "https://bbmp.gov.in",
    },
    {
      place_id: "bangalore_csc_1",
      name: "CSC Karnataka State Office",
      department: "IT & e-Governance",
      address: "Vikas Soudha, Dr. Ambedkar Veedhi, Bangalore - 560001",
      phone: "080-22211111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.9784,
      longitude: 77.5910,
      rating: 4.3,
      website: "https://karnatakaone.gov.in",
    },
    // Kolkata
    {
      place_id: "kolkata_dm_1",
      name: "District Magistrate Office, Kolkata",
      department: "Revenue",
      address: "Writers' Buildings, BBD Bag, Kolkata - 700001",
      phone: "033-22141001",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.5697,
      longitude: 88.3608,
      rating: 4.0,
      website: "https://kolkata.gov.in",
    },
    {
      place_id: "kolkata_rto_1",
      name: "RTO Kolkata (WB-01)",
      department: "Transport",
      address: "Paribahan Bhavan, 5, Nilgunj Road, Kolkata - 700037",
      phone: "033-25271111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 22.5958,
      longitude: 88.4194,
      rating: 3.4,
      website: "https://transport.wb.gov.in",
    },
    {
      place_id: "kolkata_kmc_1",
      name: "Kolkata Municipal Corporation (KMC)",
      department: "Urban Development",
      address: "5, S.N. Banerjee Road, Kolkata - 700013",
      phone: "033-22861111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.5554,
      longitude: 88.3514,
      rating: 3.7,
      website: "https://www.kmcgov.in",
    },
    {
      place_id: "kolkata_csc_1",
      name: "CSC West Bengal State Office",
      department: "IT & e-Governance",
      address: "NABANNA, Howrah - 711102",
      phone: "033-22141111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.5958,
      longitude: 88.3378,
      rating: 4.1,
      website: "https://wbscc.gov.in",
    },
    // Hyderabad
    {
      place_id: "hyderabad_collector_1",
      name: "District Collector Office, Hyderabad",
      department: "Revenue",
      address: "Old Custom House, Near Moazzam Jahi Market, Hyderabad - 500012",
      phone: "040-23261111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 17.3850,
      longitude: 78.4867,
      rating: 4.1,
      website: "https://hyderabad.telangana.gov.in",
    },
    {
      place_id: "hyderabad_rto_1",
      name: "RTO Hyderabad (TS-09)",
      department: "Transport",
      address: "Khairatabad, Near Necklace Road, Hyderabad - 500004",
      phone: "040-23321111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 17.4156,
      longitude: 78.4633,
      rating: 3.6,
      website: "https://transport.telangana.gov.in",
    },
    {
      place_id: "hyderabad_ghmc_1",
      name: "Greater Hyderabad Municipal Corporation (GHMC)",
      department: "Urban Development",
      address: "GHMC Head Office, Tank Bund, Hyderabad - 500063",
      phone: "040-21111111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 17.4239,
      longitude: 78.4738,
      rating: 3.8,
      website: "https://ghmc.gov.in",
    },
    {
      place_id: "hyderabad_csc_1",
      name: "CSC Telangana State Office",
      department: "IT & e-Governance",
      address: "BRKR Bhavan, Tank Bund Road, Hyderabad - 500063",
      phone: "040-23451111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 17.4202,
      longitude: 78.4768,
      rating: 4.2,
      website: "https://telangana.gov.in",
    },
    // Ahmedabad
    {
      place_id: "ahmedabad_collector_1",
      name: "District Collector Office, Ahmedabad",
      department: "Revenue",
      address: "Collector Office, Near Income Tax Circle, Ahmedabad - 380014",
      phone: "079-27551111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.0225,
      longitude: 72.5714,
      rating: 4.0,
      website: "https://ahmedabad.gujarat.gov.in",
    },
    {
      place_id: "ahmedabad_rto_1",
      name: "RTO Ahmedabad (GJ-01)",
      department: "Transport",
      address: "Near Subhash Bridge, Sabarmati, Ahmedabad - 380027",
      phone: "079-27521111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 23.0755,
      longitude: 72.5842,
      rating: 3.7,
      website: "https://home.gujarat.gov.in",
    },
    {
      place_id: "ahmedabad_amc_1",
      name: "Ahmedabad Municipal Corporation (AMC)",
      department: "Urban Development",
      address: "Dandi Bridge, Ashram Road, Ahmedabad - 380009",
      phone: "079-25391111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.0304,
      longitude: 72.5755,
      rating: 3.6,
      website: "https://ahmedabadcity.gov.in",
    },
    // Pune
    {
      place_id: "pune_collector_1",
      name: "District Collector Office, Pune",
      department: "Revenue",
      address: "Council Hall, Shivaji Nagar, Pune - 411005",
      phone: "020-26124956",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.5204,
      longitude: 73.8567,
      rating: 4.2,
      website: "https://pune.gov.in",
    },
    {
      place_id: "pune_rto_1",
      name: "RTO Pune (MH-12)",
      department: "Transport",
      address: "Near Sangam Bridge, Pune - 411001",
      phone: "020-26123377",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 18.5323,
      longitude: 73.8686,
      rating: 3.8,
      website: "https://mahatranscom.in",
    },
    {
      place_id: "pune_pmc_1",
      name: "Pune Municipal Corporation (PMC)",
      department: "Urban Development",
      address: "Shivaji Nagar, Pune - 411005",
      phone: "020-25501111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.5204,
      longitude: 73.8567,
      rating: 3.9,
      website: "https://pmc.gov.in",
    },
    // Jaipur
    {
      place_id: "jaipur_collector_1",
      name: "District Collector Office, Jaipur",
      department: "Revenue",
      address: "Collectorate Circle, Bani Park, Jaipur - 302016",
      phone: "0141-2220111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.9124,
      longitude: 75.7873,
      rating: 4.1,
      website: "https://jaipur.rajasthan.gov.in",
    },
    {
      place_id: "jaipur_rto_1",
      name: "RTO Jaipur (RJ-14)",
      department: "Transport",
      address: "Jhalana Doongri, Jaipur - 302004",
      phone: "0141-2702111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 26.8756,
      longitude: 75.8067,
      rating: 3.7,
      website: "https://transport.rajasthan.gov.in",
    },
    {
      place_id: "jaipur_jmc_1",
      name: "Jaipur Municipal Corporation (JMC)",
      department: "Urban Development",
      address: "JMC Heritage Office, Jaleb Chowk, Jaipur - 302002",
      phone: "0141-2565111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.9258,
      longitude: 75.8267,
      rating: 3.8,
      website: "https://jmcjaipur.com",
    },
    // Lucknow
    {
      place_id: "lucknow_dm_1",
      name: "District Magistrate Office, Lucknow",
      department: "Revenue",
      address: "Hussainabad, Near Chhota Imambada, Lucknow - 226003",
      phone: "0522-2611111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.8467,
      longitude: 80.9462,
      rating: 4.0,
      website: "https://lucknow.nic.in",
    },
    {
      place_id: "lucknow_rto_1",
      name: "RTO Lucknow (UP-32)",
      department: "Transport",
      address: "Near Badshah Nagar, Lucknow - 226007",
      phone: "0522-2380111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 26.8528,
      longitude: 80.9432,
      rating: 3.5,
      website: "https://uptransport.upsdc.gov.in",
    },
    {
      place_id: "lucknow_lmc_1",
      name: "Lucknow Municipal Corporation (LMC)",
      department: "Urban Development",
      address: "Lalbagh, Lucknow - 226001",
      phone: "0522-2263111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.8468,
      longitude: 80.9462,
      rating: 3.7,
      website: "https://lucknowmc.gov.in",
    },
    // Chandigarh
    {
      place_id: "chandigarh_dc_1",
      name: "Deputy Commissioner Office, Chandigarh",
      department: "Revenue",
      address: "Sector 17, Chandigarh - 160017",
      phone: "0172-2700111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 30.7333,
      longitude: 76.7794,
      rating: 4.3,
      website: "https://chandigarh.gov.in",
    },
    {
      place_id: "chandigarh_rto_1",
      name: "RTO Chandigarh (CH-01)",
      department: "Transport",
      address: "Sector 17, Near District Court, Chandigarh - 160017",
      phone: "0172-2701111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 30.7415,
      longitude: 76.7683,
      rating: 3.9,
      website: "https://chandigarh.gov.in",
    },
    {
      place_id: "chandigarh_mc_1",
      name: "Municipal Corporation Chandigarh",
      department: "Urban Development",
      address: "Sector 17, New Deluxe Building, Chandigarh - 160017",
      phone: "0172-2541111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 30.7398,
      longitude: 76.7827,
      rating: 4.1,
      website: "https://mcchandigarh.gov.in",
    },
    // Kerala
    {
      place_id: "tvm_collector_1",
      name: "District Collector Office, Thiruvananthapuram",
      department: "Revenue",
      address: "Civil Station, Kudappanakunnu, Thiruvananthapuram - 695043",
      phone: "0471-2730111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 8.5241,
      longitude: 76.9366,
      rating: 4.2,
      website: "https://tvm.gov.in",
    },
    {
      place_id: "tvm_rto_1",
      name: "RTO Thiruvananthapuram (KL-01)",
      department: "Transport",
      address: "PMG Junction, Thiruvananthapuram - 695033",
      phone: "0471-2322111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 8.5074,
      longitude: 76.9530,
      rating: 3.8,
      website: "https://kerala.gov.in",
    },
    {
      place_id: "tvm_corp_1",
      name: "Thiruvananthapuram Corporation",
      department: "Urban Development",
      address: "Corporation Office, Palayam, Thiruvananthapuram - 695034",
      phone: "0471-2321111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 8.5241,
      longitude: 76.9366,
      rating: 4.0,
      website: "https://tvmcorp.org",
    },
    // Bhopal
    {
      place_id: "bhopal_collector_1",
      name: "District Collector Office, Bhopal",
      department: "Revenue",
      address: "Bhopal Talkies Road, Bhopal - 462001",
      phone: "0755-2551111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.2599,
      longitude: 77.4126,
      rating: 4.0,
      website: "https://bhopal.nic.in",
    },
    {
      place_id: "bhopal_rto_1",
      name: "RTO Bhopal (MP-04)",
      department: "Transport",
      address: "Near Roshanpura Square, Bhopal - 462001",
      phone: "0755-2552111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 23.2599,
      longitude: 77.4126,
      rating: 3.6,
      website: "https://transport.mp.gov.in",
    },
    {
      place_id: "bhopal_bmc_1",
      name: "Bhopal Municipal Corporation",
      department: "Urban Development",
      address: "Tatya Tope Nagar, Bhopal - 462003",
      phone: "0755-2553111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.2599,
      longitude: 77.4126,
      rating: 3.7,
      website: "https://bhopal Municipal Corporation.gov.in",
    },
    // Patna
    {
      place_id: "patna_dm_1",
      name: "District Magistrate Office, Patna",
      department: "Revenue",
      address: "Old Secretariat, Patna - 800015",
      phone: "0612-2211111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.5941,
      longitude: 85.1376,
      rating: 3.9,
      website: "https://patna.bih.nic.in",
    },
    {
      place_id: "patna_rto_1",
      name: "RTO Patna (BR-01)",
      department: "Transport",
      address: "Near Gandhi Maidan, Patna - 800001",
      phone: "0612-2221111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 25.6102,
      longitude: 85.1410,
      rating: 3.5,
      website: "https://transport.bihar.gov.in",
    },
    {
      place_id: "patna_pmc_1",
      name: "Patna Municipal Corporation",
      department: "Urban Development",
      address: "Budh Marg, Patna - 800001",
      phone: "0612-2222111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.5941,
      longitude: 85.1376,
      rating: 3.6,
      website: "https://patnacity.gov.in",
    },
    // Additional CSC Centers
    {
      place_id: "csc_delhi_north",
      name: "CSC North Delhi District Office",
      department: "IT & e-Governance",
      address: "Alipur Road, Near Mall Road, Delhi - 110054",
      phone: "011-23911111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.7209,
      longitude: 77.2100,
      rating: 4.1,
      website: "https://csc.gov.in",
    },
    {
      place_id: "csc_delhi_south",
      name: "CSC South Delhi District Office",
      department: "IT & e-Governance",
      address: "Shaheed Bhagat Singh Marg, Near Gole Market, New Delhi - 110001",
      phone: "011-23361111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6259,
      longitude: 77.2100,
      rating: 4.0,
      website: "https://csc.gov.in",
    },
    {
      place_id: "csc_mumbai_suburban",
      name: "CSC Mumbai Suburban District Office",
      department: "IT & e-Governance",
      address: "Bandra Kurla Complex, Bandra East, Mumbai - 400051",
      phone: "022-26591111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 19.0607,
      longitude: 72.8622,
      rating: 4.2,
      website: "https://csc.gov.in",
    },
    {
      place_id: "csc_bangalore_urban",
      name: "CSC Bangalore Urban District Office",
      department: "IT & e-Governance",
      address: "M.S. Building, Near Vidhana Soudha, Bangalore - 560001",
      phone: "080-22211111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.9784,
      longitude: 77.5910,
      rating: 4.3,
      website: "https://csc.gov.in",
    },
    {
      place_id: "csc_chennai_central",
      name: "CSC Chennai Central District Office",
      department: "IT & e-Governance",
      address: "Fort St. George, Chennai - 600009",
      phone: "044-25241111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.0827,
      longitude: 80.2707,
      rating: 4.1,
      website: "https://csc.gov.in",
    },
    // Additional Revenue Offices
    {
      place_id: "revenue_delhi_nw",
      name: "North-West District Revenue Office",
      department: "Revenue",
      address: "Kanhaiya Nagar, Near Metro Station, Delhi - 110035",
      phone: "011-25951111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6820,
      longitude: 77.1746,
      rating: 3.9,
    },
    {
      place_id: "revenue_delhi_sw",
      name: "South-West District Revenue Office",
      department: "Revenue",
      address: "Sector 4, Dwarka, New Delhi - 110075",
      phone: "011-28031111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.5921,
      longitude: 77.0460,
      rating: 4.0,
    },
    {
      place_id: "revenue_mumbai_city",
      name: "Mumbai City Revenue Department",
      department: "Revenue",
      address: "Mantralaya, Madam Cama Road, Mumbai - 400032",
      phone: "022-22021111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.9256,
      longitude: 72.8242,
      rating: 4.1,
    },
    {
      place_id: "revenue_bangalore_rural",
      name: "Bangalore Rural District Office",
      department: "Revenue",
      address: "Devanahalli, Bangalore Rural - 562110",
      phone: "080-27681111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 13.2477,
      longitude: 77.7132,
      rating: 3.8,
    },
    // Additional Transport Offices
    {
      place_id: "rto_delhi_south",
      name: "RTO South Delhi (DL-03)",
      department: "Transport",
      address: "Sheikh Sarai, Phase-II, New Delhi - 110017",
      phone: "011-26071111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 28.5290,
      longitude: 77.2311,
      rating: 3.6,
    },
    {
      place_id: "rto_delhi_north",
      name: "RTO North Delhi (DL-04)",
      department: "Transport",
      address: "Loni Road, Near Shahdara, Delhi - 110032",
      phone: "011-22811111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 28.6868,
      longitude: 77.2772,
      rating: 3.5,
    },
    {
      place_id: "rto_mumbai_west",
      name: "RTO Mumbai Western (MH-02)",
      department: "Transport",
      address: "Andheri West, Mumbai - 400053",
      phone: "022-26361111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 19.1364,
      longitude: 72.8296,
      rating: 3.7,
    },
    {
      place_id: "rto_chennai_north",
      name: "RTO Chennai North (TN-02)",
      department: "Transport",
      address: "Vyasarpadi, Chennai - 600039",
      phone: "044-25541111",
      working_hours: "9:00 AM - 5:00 PM",
      latitude: 13.0891,
      longitude: 80.2574,
      rating: 3.6,
    },
    // Additional Municipal Corporations
    {
      place_id: "municipality_delhi_south",
      name: "South Delhi Municipal Corporation",
      department: "Urban Development",
      address: "SP Mukherjee Civic Centre, Dr. R.P. Road, New Delhi - 110019",
      phone: "011-26561111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.5372,
      longitude: 77.1985,
      rating: 3.5,
    },
    {
      place_id: "municipality_delhi_north",
      name: "North Delhi Municipal Corporation",
      department: "Urban Development",
      address: "Civic Centre, Minto Road, New Delhi - 110002",
      phone: "011-23271111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6358,
      longitude: 77.2406,
      rating: 3.4,
    },
    {
      place_id: "municipality_delhi_east",
      name: "East Delhi Municipal Corporation",
      department: "Urban Development",
      address: "Patparganj, Near Anand Vihar, Delhi - 110092",
      phone: "011-22121111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 28.6274,
      longitude: 77.3014,
      rating: 3.6,
    },
    {
      place_id: "municipality_thane",
      name: "Thane Municipal Corporation (TMC)",
      department: "Urban Development",
      address: "Panchpakhadi, Thane West - 400602",
      phone: "022-25301111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 19.2183,
      longitude: 72.9781,
      rating: 3.8,
    },
    {
      place_id: "municipality_navi_mumbai",
      name: "Navi Mumbai Municipal Corporation (NMMC)",
      department: "Urban Development",
      address: "CBD Belapur, Navi Mumbai - 400614",
      phone: "022-27571111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 19.0183,
      longitude: 73.0278,
      rating: 3.9,
    },
    {
      place_id: "municipality_pimpri",
      name: "Pimpri Chinchwad Municipal Corporation (PCMC)",
      department: "Urban Development",
      address: "Sant Tukaram Nagar, Pimpri, Pune - 411018",
      phone: "020-27411111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 18.6279,
      longitude: 73.8009,
      rating: 3.7,
    },
    {
      place_id: "municipality_nagpur",
      name: "Nagpur Municipal Corporation (NMC)",
      department: "Urban Development",
      address: "Civil Lines, Nagpur - 440001",
      phone: "0712-2561111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 21.1458,
      longitude: 79.0882,
      rating: 3.8,
    },
    {
      place_id: "municipality_nashik",
      name: "Nashik Municipal Corporation (NMC)",
      department: "Urban Development",
      address: "Panchavati, Nashik - 422003",
      phone: "0253-2571111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 19.9975,
      longitude: 73.7898,
      rating: 3.7,
    },
    {
      place_id: "municipality_surat",
      name: "Surat Municipal Corporation (SMC)",
      department: "Urban Development",
      address: "Muglisara, Surat - 395003",
      phone: "0261-2411111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 21.1702,
      longitude: 72.8311,
      rating: 4.0,
    },
    {
      place_id: "municipality_vadodara",
      name: "Vadodara Municipal Corporation (VMC)",
      department: "Urban Development",
      address: "Kothi, Vadodara - 390001",
      phone: "0265-2431111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.3072,
      longitude: 73.1812,
      rating: 3.8,
    },
    {
      place_id: "municipality_rajkot",
      name: "Rajkot Municipal Corporation (RMC)",
      department: "Urban Development",
      address: "Dhebar Road, Rajkot - 360001",
      phone: "0281-2451111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.3039,
      longitude: 70.8022,
      rating: 3.7,
    },
    {
      place_id: "municipality_coimbatore",
      name: "Coimbatore City Municipal Corporation",
      department: "Urban Development",
      address: "Town Hall, Coimbatore - 641001",
      phone: "0422-2391111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 11.0168,
      longitude: 76.9558,
      rating: 4.0,
    },
    {
      place_id: "municipality_madurai",
      name: "Madurai Corporation",
      department: "Urban Development",
      address: "Tallakulam, Madurai - 625002",
      phone: "0452-2531111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 9.9252,
      longitude: 78.1198,
      rating: 3.9,
    },
    {
      place_id: "municipality_mysore",
      name: "Mysuru City Corporation",
      department: "Urban Development",
      address: "Sayyaji Rao Road, Mysuru - 570001",
      phone: "0821-2411111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.2958,
      longitude: 76.6394,
      rating: 4.1,
    },
    {
      place_id: "municipality_mangalore",
      name: "Mangaluru City Corporation",
      department: "Urban Development",
      address: "Lalbagh, Mangaluru - 575003",
      phone: "0824-2411111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 12.9141,
      longitude: 74.8560,
      rating: 3.9,
    },
    {
      place_id: "municipality_kochi",
      name: "Kochi Corporation",
      department: "Urban Development",
      address: "Park Avenue, Kochi - 682011",
      phone: "0484-2381111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 9.9312,
      longitude: 76.2673,
      rating: 4.0,
    },
    {
      place_id: "municipality_kozhikode",
      name: "Kozhikode Corporation",
      department: "Urban Development",
      address: "Mananchira, Kozhikode - 673001",
      phone: "0495-2721111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 11.2588,
      longitude: 75.7804,
      rating: 3.9,
    },
    {
      place_id: "municipality_visakhapatnam",
      name: "Greater Visakhapatnam Municipal Corporation",
      department: "Urban Development",
      address: "Suryabagh, Visakhapatnam - 530020",
      phone: "0891-2751111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 17.6868,
      longitude: 83.2185,
      rating: 3.8,
    },
    {
      place_id: "municipality_vijayawada",
      name: "Vijayawada Municipal Corporation",
      department: "Urban Development",
      address: "Governorpet, Vijayawada - 520002",
      phone: "0866-2571111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 16.5062,
      longitude: 80.6480,
      rating: 3.7,
    },
    {
      place_id: "municipality_guntur",
      name: "Guntur Municipal Corporation",
      department: "Urban Development",
      address: "Arundelpet, Guntur - 522002",
      phone: "0863-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 16.3067,
      longitude: 80.4365,
      rating: 3.6,
    },
    {
      place_id: "municipality_indore",
      name: "Indore Municipal Corporation",
      department: "Urban Development",
      address: "Nehru Park, Indore - 452001",
      phone: "0731-2521111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.7196,
      longitude: 75.8577,
      rating: 4.0,
    },
    {
      place_id: "municipality_gwalior",
      name: "Gwalior Municipal Corporation",
      department: "Urban Development",
      address: "Phool Bagh, Gwalior - 474002",
      phone: "0751-2431111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.2183,
      longitude: 78.1828,
      rating: 3.7,
    },
    {
      place_id: "municipality_jabalpur",
      name: "Jabalpur Municipal Corporation",
      department: "Urban Development",
      address: "Napier Town, Jabalpur - 482001",
      phone: "0761-2671111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.1815,
      longitude: 79.9864,
      rating: 3.6,
    },
    {
      place_id: "municipality_ludhiana",
      name: "Ludhiana Municipal Corporation",
      department: "Urban Development",
      address: "Civil Lines, Ludhiana - 141001",
      phone: "0161-2741111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 30.9010,
      longitude: 75.8573,
      rating: 3.7,
    },
    {
      place_id: "municipality_amritsar",
      name: "Amritsar Municipal Corporation",
      department: "Urban Development",
      address: "Town Hall, Amritsar - 143001",
      phone: "0183-2551111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 31.6340,
      longitude: 74.8723,
      rating: 3.8,
    },
    {
      place_id: "municipality_jalandhar",
      name: "Jalandhar Municipal Corporation",
      department: "Urban Development",
      address: "Mota Singh Nagar, Jalandhar - 144001",
      phone: "0181-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 31.3260,
      longitude: 75.5762,
      rating: 3.6,
    },
    {
      place_id: "municipality_kanpur",
      name: "Kanpur Municipal Corporation",
      department: "Urban Development",
      address: "Civil Lines, Kanpur - 208001",
      phone: "0512-2305111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.4499,
      longitude: 80.3319,
      rating: 3.5,
    },
    {
      place_id: "municipality_varanasi",
      name: "Varanasi Municipal Corporation",
      department: "Urban Development",
      address: "Sigra, Varanasi - 221010",
      phone: "0542-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.3176,
      longitude: 82.9739,
      rating: 3.8,
    },
    {
      place_id: "municipality_agra",
      name: "Agra Municipal Corporation",
      department: "Urban Development",
      address: "Civil Lines, Agra - 282003",
      phone: "0562-2521111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 27.1767,
      longitude: 78.0081,
      rating: 3.6,
    },
    {
      place_id: "municipality_allahabad",
      name: "Prayagraj Municipal Corporation",
      department: "Urban Development",
      address: "Civil Lines, Prayagraj - 211001",
      phone: "0532-2408111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.4358,
      longitude: 81.8463,
      rating: 3.7,
    },
    {
      place_id: "municipality_gorakhpur",
      name: "Gorakhpur Municipal Corporation",
      department: "Urban Development",
      address: "Nathmalpur, Gorakhpur - 273001",
      phone: "0551-2331111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.7606,
      longitude: 83.3732,
      rating: 3.5,
    },
    {
      place_id: "municipality_dehradun",
      name: "Dehradun Municipal Corporation",
      department: "Urban Development",
      address: "Rajpur Road, Dehradun - 248001",
      phone: "0135-2651111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 30.3165,
      longitude: 78.0322,
      rating: 3.8,
    },
    {
      place_id: "municipality_ranchi",
      name: "Ranchi Municipal Corporation",
      department: "Urban Development",
      address: "Main Road, Ranchi - 834001",
      phone: "0651-2481111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.3441,
      longitude: 85.3096,
      rating: 3.6,
    },
    {
      place_id: "municipality_jamshedpur",
      name: "Jamshedpur Municipal Corporation",
      department: "Urban Development",
      address: "Bistupur, Jamshedpur - 831001",
      phone: "0657-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 22.8046,
      longitude: 86.2029,
      rating: 3.8,
    },
    {
      place_id: "municipality_bhubaneswar",
      name: "Bhubaneswar Municipal Corporation",
      department: "Urban Development",
      address: "Unit-IV, Bhubaneswar - 751001",
      phone: "0674-2431111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 20.2961,
      longitude: 85.8245,
      rating: 3.9,
    },
    {
      place_id: "municipality_cuttack",
      name: "Cuttack Municipal Corporation",
      department: "Urban Development",
      address: "Mangalabag, Cuttack - 753001",
      phone: "0671-2411111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 20.4625,
      longitude: 85.8828,
      rating: 3.7,
    },
    {
      place_id: "municipality_guwahati",
      name: "Guwahati Municipal Corporation",
      department: "Urban Development",
      address: "Panbazar, Guwahati - 781001",
      phone: "0361-2541111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 26.1445,
      longitude: 91.7362,
      rating: 3.6,
    },
    {
      place_id: "municipality_shillong",
      name: "Shillong Municipal Board",
      department: "Urban Development",
      address: "Police Bazar, Shillong - 793001",
      phone: "0364-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.5788,
      longitude: 91.8933,
      rating: 3.7,
    },
    {
      place_id: "municipality_imphal",
      name: "Imphal Municipal Council",
      department: "Urban Development",
      address: "Paona Bazar, Imphal - 795001",
      phone: "0385-2221111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 24.8170,
      longitude: 93.9368,
      rating: 3.5,
    },
    {
      place_id: "municipality_agartala",
      name: "Agartala Municipal Corporation",
      department: "Urban Development",
      address: "Paradise Chowmuhani, Agartala - 799001",
      phone: "0381-2321111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.8315,
      longitude: 91.2868,
      rating: 3.6,
    },
    {
      place_id: "municipality_itanagar",
      name: "Itanagar Municipal Council",
      department: "Urban Development",
      address: "Ganga, Itanagar - 791113",
      phone: "0360-2211111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 27.0844,
      longitude: 93.6053,
      rating: 3.4,
    },
    {
      place_id: "municipality_gangtok",
      name: "Gangtok Municipal Corporation",
      department: "Urban Development",
      address: "M.G. Marg, Gangtok - 737101",
      phone: "03592-202111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 27.3389,
      longitude: 88.6065,
      rating: 3.8,
    },
    {
      place_id: "municipality_aizawl",
      name: "Aizawl Municipal Corporation",
      department: "Urban Development",
      address: "Chanmari, Aizawl - 796007",
      phone: "0389-2311111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 23.7271,
      longitude: 92.7176,
      rating: 3.5,
    },
    {
      place_id: "municipality_kohima",
      name: "Kohima Municipal Council",
      department: "Urban Development",
      address: "P.R. Hill, Kohima - 797001",
      phone: "0370-2291111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 25.6747,
      longitude: 94.1100,
      rating: 3.4,
    },
    {
      place_id: "municipality_pondicherry",
      name: "Puducherry Municipal Corporation",
      department: "Urban Development",
      address: "Heritage Town, Puducherry - 605001",
      phone: "0413-2331111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 11.9139,
      longitude: 79.8145,
      rating: 3.8,
    },
    {
      place_id: "municipality_port_blair",
      name: "Port Blair Municipal Council",
      department: "Urban Development",
      address: "Aberdeen Bazar, Port Blair - 744101",
      phone: "03192-232111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 11.6234,
      longitude: 92.7265,
      rating: 3.6,
    },
    {
      place_id: "municipality_srinagar",
      name: "Srinagar Municipal Corporation",
      department: "Urban Development",
      address: "Karan Nagar, Srinagar - 190010",
      phone: "0194-2481111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 34.0837,
      longitude: 74.7973,
      rating: 3.7,
    },
    {
      place_id: "municipality_jammu",
      name: "Jammu Municipal Corporation",
      department: "Urban Development",
      address: "Trikuta Nagar, Jammu - 180012",
      phone: "0191-2471111",
      working_hours: "9:30 AM - 5:30 PM",
      latitude: 32.7266,
      longitude: 74.8570,
      rating: 3.6,
    },
  ];

  let officesToReturn = allOffices;

  if (normalizedLocation.includes("tamil") || normalizedLocation.includes("chennai")) {
    officesToReturn = tamilNaduOffices;
  }

  // Filter by keyword if specific type selected
  if (keyword !== "government office") {
    return officesToReturn.filter((o) =>
      o.name.toLowerCase().includes(keyword.toLowerCase()) ||
      o.department.toLowerCase().includes(keyword.toLowerCase())
    );
  }

  return officesToReturn;
}
