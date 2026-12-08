export type Role = "ADMIN_DAPUR" | "STAFF_SEKOLAH" | "SISWA";

export interface ClassSummary {
  id: number;
  name: string;
  studentCapacity: number;
}

export interface User {
  id: number;
  name: string;
  username: string;
  email: string | null;
  role: Role;
  classId: number | null;
  class?: ClassSummary | null;
}

export interface Session {
  token: string;
  user: User;
}

export interface AuthResponse extends Session {}

export interface ErrorDetail {
  path: string;
  message: string;
}

export type LogisticsStatus =
  | "no_activity"
  | "cooking"
  | "in_transit"
  | "arrived"
  | "containers_returned";

/** Decimal nutrition fields arrive as strings; totalProduced is a number. */
export interface Menu {
  id: number;
  date: string;
  menuItems: string[];
  totalProduced: number;
  calories: string;
  protein: string;
  carbohydrates: string;
  fat: string;
  fiber: string;
  safeUntil: string;
  imageUrl: string | null;
  logisticsStatus: LogisticsStatus;
}

export type DistributionStatus =
  | "NOT_PICKED_UP"
  | "PARTIAL"
  | "FULFILLED"
  | "PARTIALLY_RETURNED"
  | "RETURNED"
  | "DISCREPANCY";

export interface DistributionPerson {
  id: number;
  name: string;
  username: string;
  email: string | null;
}

export interface Distribution {
  id: number;
  classId: number | null;
  userId: number | null;
  menuId: number;
  date: string;
  totalPickedUp: number;
  totalReturned: number;
  status: DistributionStatus;
  class?: ClassSummary | null;
  user?: DistributionPerson | null;
  logs?: unknown[];
}

export interface RecapSummary {
  count: number;
  picked_up: number;
  returned: number;
  missing: number;
}

export interface Recap {
  date: string;
  summary: RecapSummary;
  distributions: Distribution[];
}

export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type RequestType = "PICKUP" | "RETURN";

export interface Student {
  id: number;
  name: string;
  username: string;
  email: string | null;
  role: "SISWA";
  classId: number;
  class: ClassSummary;
  createdAt: string;
}

export interface StaffMember {
  id: number;
  name: string;
  username: string;
  email: string | null;
  role: "STAFF_SEKOLAH";
}

export interface QrSessionInfo {
  id: number;
  generatedBy: number;
  date: string;
  type: RequestType;
  expiresAt: string;
  /** Raw token, returned only when the session is generated. */
  token: string;
}

export interface RequestPerson {
  id: number;
  name: string;
  username: string;
  email: string | null;
  role: Role;
  classId?: number | null;
  class?: ClassSummary | null;
}

export interface DistributionRequest {
  id: number;
  qrSessionId: number;
  requesterId: number;
  classId: number | null;
  scannedById: number;
  quantity: number;
  status: RequestStatus;
  reviewedById: number | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  requester: RequestPerson;
  class: ClassSummary | null;
  scannedBy: RequestPerson;
  reviewedBy: RequestPerson | null;
  qrSession: { id: number; date: string; type: RequestType; generatedBy: number; expiresAt: string };
  log: { id: number; distributionId: number; actionType: RequestType; quantity: number; recordedAt: string } | null;
}

export interface CloseDayResult {
  date: string;
  discrepancies_marked: number;
}
