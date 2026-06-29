export interface UserProfile {
  id: string;
  email: string;
  name: string;
  mobile: string;
  state: string;
  district: string;
  occupation: string;
  age?: number;
  gender?: string;
  income?: number;
  education?: string;
  category?: string;
  disability_status?: boolean;
  farmer_status?: boolean;
  student_status?: boolean;
  entrepreneur_status?: boolean;
  created_at: string;
}

export interface Scheme {
  id: string;
  name: string;
  description: string;
  department: string;
  category: string;
  state: string;
  eligibility_criteria: Record<string, any>;
  benefits: string[];
  required_documents: string[];
  last_date: string;
  application_link: string;
  approval_probability?: number;
  created_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  scheme_id: string;
  scheme_name: string;
  status: "submitted" | "under_verification" | "document_review" | "approval_pending" | "approved" | "rejected";
  progress: number;
  submitted_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  user_id: string;
  name: string;
  type: string;
  url: string;
  status: "valid" | "invalid" | "pending";
  issues: string[];
  uploaded_at: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface GovernmentOffice {
  id: string;
  name: string;
  department: string;
  address: string;
  phone: string;
  working_hours: string;
  latitude: number;
  longitude: number;
  rating: number;
  distance?: number;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "scheme" | "deadline" | "document" | "update" | "announcement";
  read: boolean;
  created_at: string;
}
