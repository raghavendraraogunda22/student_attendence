export type UserRole = "admin" | "faculty" | "student";
export type AttendanceStatus = "present" | "absent" | "late";
export type AttendanceSource = "manual" | "qr";

export interface UserSummary {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string | null;
  is_active: boolean;
  created_at: string;
  department_id?: number | null;
  department_name?: string | null;
  faculty_profile_id?: number | null;
  employee_id?: string | null;
  designation?: string | null;
  student_profile_id?: number | null;
  roll_number?: string | null;
  class_id?: number | null;
  class_name?: string | null;
  semester?: number | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserSummary;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  created_at: string;
  class_count: number;
  subject_count: number;
  faculty_count: number;
  student_count: number;
}

export interface ClassRoom {
  id: number;
  name: string;
  section: string;
  semester: number;
  academic_year: string;
  department_id: number;
  department_name?: string | null;
  student_count: number;
  subject_count: number;
  created_at: string;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  credits: number;
  semester: number;
  department_id: number;
  class_id?: number | null;
  department_name?: string | null;
  class_name?: string | null;
  assigned_faculty: string[];
  created_at: string;
}

export interface Faculty {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  employee_id: string;
  designation?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  is_active: boolean;
  assigned_subjects_count: number;
  created_at: string;
}

export interface Student {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  roll_number: string;
  semester: number;
  department_id?: number | null;
  department_name?: string | null;
  class_id?: number | null;
  class_name?: string | null;
  is_active: boolean;
  attendance_percentage: number;
  created_at: string;
}

export interface Assignment {
  id: number;
  faculty_id: number;
  faculty_name: string;
  faculty_employee_id: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  class_id?: number | null;
  class_name?: string | null;
  department_name?: string | null;
  assigned_at: string;
}

export interface AttendanceRecord {
  id: number;
  student_id: number;
  student_name: string;
  roll_number: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  class_id?: number | null;
  class_name?: string | null;
  date: string;
  status: AttendanceStatus;
  source: AttendanceSource;
  remarks?: string | null;
  marked_by_name?: string | null;
  marked_at: string;
}

export interface QRSession {
  id: number;
  token: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  class_id?: number | null;
  class_name?: string | null;
  faculty_name?: string | null;
  session_date: string;
  expires_at: string;
  is_active: boolean;
  qr_image_base64?: string | null;
  scanned_count: number;
  created_at: string;
}

export interface DailyTrendPoint {
  date: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  percentage: number;
}

export interface SubjectReportRow {
  subject_id: number;
  subject_code: string;
  subject_name: string;
  department_name?: string | null;
  class_name?: string | null;
  total_records: number;
  present: number;
  late: number;
  absent: number;
  percentage: number;
}

export interface StudentReportRow {
  student_id: number;
  roll_number: string;
  student_name: string;
  department_name?: string | null;
  class_name?: string | null;
  total_records: number;
  present: number;
  late: number;
  absent: number;
  percentage: number;
}

export interface ReportSummary {
  period: string;
  group_by: string;
  start_date: string;
  end_date: string;
  total_records: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  overall_percentage: number;
  trend: DailyTrendPoint[];
  student_rows: StudentReportRow[];
  subject_rows: SubjectReportRow[];
}

export interface FacultyAssignedSubject {
  assignment_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  credits: number;
  semester: number;
  department_name?: string | null;
  class_id?: number | null;
  class_name?: string | null;
  student_count: number;
}
