import {
  ActiveStatus,
  Appointment,
  AppointmentStatus,
  BufferOptionMinutes,
  ClinicRoom,
  Doctor,
  DoctorAccount,
  NotificationItem,
  PatientAccount,
  RescheduleRequest,
  SlotStatus,
  Specialty,
  StaffAccount,
  TimeSlot,
  UserRole,
} from '../types/clinic';

const TOKEN_KEY = 'medcare_jwt_token_v1';

export interface AuthUser {
  accountId: string;
  username: string;
  role: UserRole;
  profileId: string;
  fullName: string;
}

export interface BootstrapPayload {
  user: AuthUser;
  patients: PatientAccount[];
  staffList: StaffAccount[];
  doctorAccounts: DoctorAccount[];
  specialties: Specialty[];
  rooms: ClinicRoom[];
  doctors: Doctor[];
  slots: TimeSlot[];
  appointments: Appointment[];
  rescheduleRequests: RescheduleRequest[];
  notifications: NotificationItem[];
}

/** Lấy JWT đã lưu trên trình duyệt; trả về null nếu chưa đăng nhập hoặc không đọc được bộ nhớ. */
export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Lưu JWT sau đăng nhập; truyền null để xóa token khi đăng xuất. */
export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

/** Gửi request tới backend, tự đính kèm JWT và chuẩn hóa lỗi thành kết quả có trường ok/error. */
export async function apiRequest<T extends { ok: boolean; error?: string }>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`/api${path}`, {
      ...options,
      headers,
    });
    const text = await res.text();
    let parsed: T;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      return {
        ok: false,
        error: res.ok
          ? 'Phản hồi máy chủ không hợp lệ.'
          : `Máy chủ trả về lỗi (${res.status}). Hãy đảm bảo backend Express đang chạy.`,
      } as T;
    }
    if (!res.ok && !parsed.error) {
      parsed.error = `Yêu cầu thất bại (${res.status}).`;
    }
    return parsed;
  } catch {
    return {
      ok: false,
      error: 'Không thể kết nối tới Backend Express (/api). Vui lòng khởi động server.',
    } as T;
  }
}

/** Các hàm gọi API theo nghiệp vụ; mỗi hàm ánh xạ tham số sang endpoint và HTTP method tương ứng. */
export const api = {
  // Đăng nhập, đăng ký và chuyển vai trò người dùng.
  login: (username: string, password: string) =>
    apiRequest<{ ok: boolean; token?: string; user?: AuthUser; error?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  register: (input: {
    fullName: string;
    birthYear: number;
    phone: string;
    email: string;
    username: string;
    password: string;
  }) =>
    apiRequest<{ ok: boolean; token?: string; user?: AuthUser; error?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  switchRole: (role: UserRole, doctorId?: string) =>
    apiRequest<{ ok: boolean; token?: string; user?: AuthUser; error?: string }>(
      '/auth/switch-role',
      {
        method: 'POST',
        body: JSON.stringify({ role, doctorId }),
      }
    ),

  // Tải dữ liệu khởi tạo và thao tác thông báo.
  getBootstrap: () =>
    apiRequest<{ ok: boolean; data?: BootstrapPayload; error?: string }>('/clinic/bootstrap'),
  getSlots: () => apiRequest<{ ok: boolean; slots?: TimeSlot[]; error?: string }>('/slots'),

  markNotificationsRead: () =>
    apiRequest<{ ok: boolean; error?: string }>('/notifications/read-all', { method: 'PATCH' }),

  updatePatientProfile: (updates: {
    fullName: string;
    birthYear: number;
    phone: string;
    email: string;
  }) =>
    apiRequest<{ ok: boolean; patient?: PatientAccount; error?: string }>('/patients/me', {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  // Tạo, đổi lịch, hủy và cập nhật trạng thái lịch hẹn.
  bookAppointment: (input: {
    slotId: string;
    patientName: string;
    birthYear: number;
    phone: string;
    reason?: string;
  }) =>
    apiRequest<{
      ok: boolean;
      appointment?: Appointment;
      appointments?: Appointment[];
      slots?: TimeSlot[];
      error?: string;
    }>('/appointments', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  rescheduleAppointment: (appointmentId: string, newSlotId: string) =>
    apiRequest<{
      ok: boolean;
      appointments?: Appointment[];
      slots?: TimeSlot[];
      error?: string;
    }>(`/appointments/${encodeURIComponent(appointmentId)}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ newSlotId }),
    }),

  cancelAppointment: (appointmentId: string, reason: string, note?: string) =>
    apiRequest<{
      ok: boolean;
      appointments?: Appointment[];
      slots?: TimeSlot[];
      error?: string;
    }>(`/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason, note }),
    }),

  updateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) =>
    apiRequest<{
      ok: boolean;
      appointments?: Appointment[];
      slots?: TimeSlot[];
      error?: string;
    }>(`/appointments/${encodeURIComponent(appointmentId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Tạo hoặc cập nhật bác sĩ và các khung giờ khám.
  upsertDoctor: (
    doctor: Omit<Doctor, 'id' | 'avatarUrl'> & { id?: string; avatarUrl?: string }
  ) =>
    apiRequest<{ ok: boolean; doctors?: Doctor[]; error?: string }>(
      doctor.id ? `/doctors/${encodeURIComponent(doctor.id)}` : '/doctors',
      {
        method: doctor.id ? 'PUT' : 'POST',
        body: JSON.stringify(doctor),
      }
    ),

  createSlot: (input: {
    doctorId: string;
    date: string;
    startTime: string;
    endTime?: string;
    capacity?: number;
    roomId?: string;
    bufferMinutes?: BufferOptionMinutes;
  }) =>
    apiRequest<{ ok: boolean; slots?: TimeSlot[]; error?: string }>('/slots', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateSlot: (
    slotId: string,
    updates: {
      doctorId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      capacity: number;
      status?: SlotStatus;
    }
  ) =>
    apiRequest<{ ok: boolean; slots?: TimeSlot[]; error?: string }>(
      `/slots/${encodeURIComponent(slotId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(updates),
      }
    ),

  toggleSlotStatus: (slotId: string) =>
    apiRequest<{ ok: boolean; status?: SlotStatus; slots?: TimeSlot[]; error?: string }>(
      `/slots/${encodeURIComponent(slotId)}/toggle-status`,
      { method: 'PATCH' }
    ),

  deleteSlot: (slotId: string) =>
    apiRequest<{ ok: boolean; slots?: TimeSlot[]; error?: string }>(
      `/slots/${encodeURIComponent(slotId)}`,
      { method: 'DELETE' }
    ),

  // Sinh tự động khung giờ theo khoảng thời gian làm việc.
  autoGenerateSlots: (input: {
    doctorId: string;
    date: string;
    windowStart: string;
    windowEnd: string;
    bufferMinutes: BufferOptionMinutes;
    capacity: number;
  }) =>
    apiRequest<{
      ok: boolean;
      count?: number;
      message?: string;
      slots?: TimeSlot[];
      error?: string;
    }>('/slots/auto-generate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  proposeReschedule: (input: {
    slotId: string;
    proposedDate: string;
    proposedStartTime: string;
    reason: string;
  }) =>
    apiRequest<{
      ok: boolean;
      request?: RescheduleRequest;
      requests?: RescheduleRequest[];
      slots?: TimeSlot[];
      error?: string;
    }>('/doctor/reschedule-requests', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Ghi nhận liên hệ và xử lý phản hồi của bệnh nhân trong yêu cầu đổi lịch.
  logPatientContactNote: (requestId: string, appointmentId: string, note: string) =>
    apiRequest<{ ok: boolean; requests?: RescheduleRequest[]; error?: string }>(
      `/staff/reschedule-requests/${encodeURIComponent(requestId)}/patients/${encodeURIComponent(appointmentId)}/note`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),

  resolveAffectedPatient: (input: {
    requestId: string;
    appointmentId: string;
    decision: 'AGREED_MOVE' | 'DECLINED_OTHER_SLOT' | 'CANCEL_REQUESTED';
    targetSlotId?: string;
    note?: string;
  }) =>
    apiRequest<{
      ok: boolean;
      requests?: RescheduleRequest[];
      appointments?: Appointment[];
      slots?: TimeSlot[];
      error?: string;
    }>(
      `/staff/reschedule-requests/${encodeURIComponent(input.requestId)}/patients/${encodeURIComponent(input.appointmentId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          decision: input.decision,
          targetSlotId: input.targetSlotId,
          note: input.note,
        }),
      }
    ),

  completeZeroPatientReschedule: (requestId: string) =>
    apiRequest<{
      ok: boolean;
      requests?: RescheduleRequest[];
      slots?: TimeSlot[];
      error?: string;
    }>(`/staff/reschedule-requests/${encodeURIComponent(requestId)}/complete`, {
      method: 'POST',
    }),

  // Từ chối yêu cầu đổi lịch và quản lý danh mục chuyên khoa/phòng khám.
  rejectRescheduleRequest: (requestId: string, rejectionReason: string) =>
    apiRequest<{
      ok: boolean;
      requests?: RescheduleRequest[];
      slots?: TimeSlot[];
      error?: string;
    }>(`/staff/reschedule-requests/${encodeURIComponent(requestId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    }),

  upsertSpecialty: (input: Omit<Specialty, 'id'> & { id?: string }) =>
    apiRequest<{ ok: boolean; specialties?: Specialty[]; error?: string }>(
      input.id ? `/specialties/${encodeURIComponent(input.id)}` : '/specialties',
      {
        method: input.id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }
    ),

  toggleSpecialtyStatus: (id: string) =>
    apiRequest<{ ok: boolean; status?: ActiveStatus; specialties?: Specialty[]; error?: string }>(
      `/specialties/${encodeURIComponent(id)}/toggle-status`,
      { method: 'PATCH' }
    ),

  upsertRoom: (input: Omit<ClinicRoom, 'id'> & { id?: string }) =>
    apiRequest<{ ok: boolean; rooms?: ClinicRoom[]; error?: string }>(
      input.id ? `/rooms/${encodeURIComponent(input.id)}` : '/rooms',
      {
        method: input.id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }
    ),

  toggleRoomStatus: (id: string) =>
    apiRequest<{ ok: boolean; status?: ActiveStatus; rooms?: ClinicRoom[]; error?: string }>(
      `/rooms/${encodeURIComponent(id)}/toggle-status`,
      { method: 'PATCH' }
    ),
};
