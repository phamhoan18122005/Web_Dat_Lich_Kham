export type UserRole = 'PATIENT' | 'STAFF' | 'DOCTOR';

export type PatientRoute =
  | 'booking'
  | 'my-appointments'
  | 'appointment-detail'
  | 'profile';

export type StaffRoute =
  | 'reception'
  | 'reschedule-requests'
  | 'statistics'
  | 'doctors-schedule'
  | 'slot-management'
  | 'specialties-rooms'
  | 'profile';

export type DoctorRoute = 'doctor-schedule' | 'doctor-requests' | 'profile';

export type AppRoute = PatientRoute | StaffRoute | DoctorRoute;

export type ActiveStatus = 'ACTIVE' | 'INACTIVE';

export type AppointmentStatus = 'BOOKED' | 'ARRIVED' | 'COMPLETED' | 'CANCELLED';

export type SlotStatus = 'OPEN' | 'CLOSED';

export type BufferOptionMinutes = 10 | 15 | 30;

export type RescheduleRequestStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';

export type PatientContactStatus =
  | 'NOT_CONTACTED'
  | 'AGREED_MOVE'
  | 'DECLINED_OTHER_SLOT'
  | 'CANCEL_REQUESTED';

export interface Specialty {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  status: ActiveStatus;
}

export interface ClinicRoom {
  id: string;
  code: string;
  name: string;
  location: string;
  specialtyId?: string;
  status: ActiveStatus;
}

export interface Doctor {
  id: string;
  code: string;
  fullName: string;
  title: string;
  specialtyId: string;
  roomId: string;
  avatarUrl: string;
  experience: string;
  status: ActiveStatus;
}

export interface TimeSlot {
  id: string;
  doctorId: string;
  roomId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  capacity: number;
  bookedCount: number;
  status: SlotStatus;
  /** FE Phase 1 metadata (ghi chú đồng bộ Phase 2 DB) */
  bufferMinutes?: number;
  pendingRescheduleRequestId?: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  tone: 'primary' | 'secondary' | 'warning' | 'error';
}

export interface Appointment {
  id: string;
  code: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientBirthYear: number;
  patientPhone: string;
  patientEmail?: string;
  doctorId: string;
  specialtyId: string;
  roomId: string;
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  queueNumber?: number;
  reason?: string;
  cancelReason?: string;
  createdAt: string;
  auditTrail: AuditEvent[];
}

export interface PatientAccount {
  id: string;
  patientCode: string;
  username: string;
  password: string;
  fullName: string;
  birthYear: number;
  phone: string;
  email: string;
  avatarUrl: string;
}

export interface StaffAccount {
  id: string;
  staffCode: string;
  username: string;
  password: string;
  fullName: string;
  roleTitle: string;
  department: string;
  avatarUrl: string;
}

export interface DoctorAccount {
  id: string;
  doctorId: string;
  username: string;
  password: string;
  roleTitle: string;
}

export interface AffectedPatientResolution {
  appointmentId: string;
  appointmentCode: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientPhone: string;
  contactStatus: PatientContactStatus;
  contactNote?: string;
  resolvedSlotId?: string;
  resolvedSlotSummary?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RescheduleHistoryItem {
  id: string;
  timestamp: string;
  actorRole: UserRole | 'SYSTEM';
  actorName: string;
  action: string;
  detail: string;
}

export interface RescheduleRequest {
  id: string;
  code: string;
  doctorId: string;
  sourceSlotId: string;
  oldDate: string;
  oldStartTime: string;
  oldEndTime: string;
  roomId: string;
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  reason: string;
  status: RescheduleRequestStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  affectedPatients: AffectedPatientResolution[];
  history: RescheduleHistoryItem[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  tone: 'primary' | 'warning' | 'success';
  targetRole?: UserRole | 'ALL';
  targetDoctorId?: string;
  targetRoute?: AppRoute;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}
