import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_DOCTOR_ACCOUNTS,
  INITIAL_DOCTORS,
  INITIAL_PATIENTS,
  INITIAL_ROOMS,
  INITIAL_SPECIALTIES,
  INITIAL_STAFF,
} from '../data/seedData';
import { api, BootstrapPayload, getAuthToken, setAuthToken } from '../services/api';
import {
  getDefaultRouteForRole,
  isRouteAllowedForRole,
  timesOverlap,
} from '../services/scheduleRules';
import {
  Appointment,
  AppointmentStatus,
  AppRoute,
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
  ToastMessage,
  UserRole,
} from '../types/clinic';

export { timesOverlap };

interface ClinicState {
  isAuthenticated: boolean;
  isLoading: boolean;
  activeRole: UserRole;
  activeRoute: AppRoute;
  selectedAppointmentId: string;
  currentPatientId: string;
  currentStaffId: string;
  currentDoctorId: string;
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

/** Tao trang thai ban dau cho ung dung. */
function getInitialState(): ClinicState {
  return {
    isAuthenticated: false,
    isLoading: Boolean(getAuthToken()),
    activeRole: 'PATIENT',
    activeRoute: 'booking',
    selectedAppointmentId: '',
    currentPatientId: '',
    currentStaffId: '',
    currentDoctorId: '',
    patients: [],
    staffList: [],
    doctorAccounts: [],
    specialties: [],
    rooms: [],
    doctors: [],
    slots: [],
    appointments: [],
    rescheduleRequests: [],
    notifications: [],
  };
}

/** Lay ngay gio hien tai theo dinh dang dung trong du lieu. */
export function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Tao chuoi thoi diem hien tai. */
export function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface BookAppointmentInput {
  slotId: string;
  patientName: string;
  birthYear: number;
  phone: string;
  reason?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  appointment?: Appointment;
  request?: RescheduleRequest;
}

interface ClinicContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  activeRole: UserRole;
  activeRoute: AppRoute;
  selectedAppointmentId: string;
  currentPatient: PatientAccount;
  currentStaff: StaffAccount;
  currentDoctor: Doctor;
  currentDoctorAccount: DoctorAccount;
  patients: PatientAccount[];
  specialties: Specialty[];
  rooms: ClinicRoom[];
  doctors: Doctor[];
  slots: TimeSlot[];
  appointments: Appointment[];
  rescheduleRequests: RescheduleRequest[];
  pendingRescheduleCount: number;
  notifications: NotificationItem[];
  toasts: ToastMessage[];
  conflictingSlotIds: Set<string>;
  navigate: (route: AppRoute, appointmentId?: string) => void;
  login: (username: string, password: string) => Promise<ActionResult>;
  registerPatient: (input: {
    fullName: string;
    birthYear: number;
    phone: string;
    email: string;
    username: string;
    password: string;
  }) => Promise<ActionResult>;
  logout: () => void;
  switchPortalRole: (role: UserRole, doctorId?: string) => Promise<void>;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  markAllNotificationsRead: () => Promise<void>;
  bookAppointment: (input: BookAppointmentInput) => Promise<ActionResult>;
  refreshSlots: () => Promise<void>;
  rescheduleAppointment: (appointmentId: string, newSlotId: string) => Promise<ActionResult>;
  cancelAppointment: (
    appointmentId: string,
    reason: string,
    note?: string
  ) => Promise<ActionResult>;
  updateAppointmentStatus: (
    appointmentId: string,
    status: AppointmentStatus
  ) => Promise<ActionResult>;
  updatePatientProfile: (updates: {
    fullName: string;
    birthYear: number;
    phone: string;
    email: string;
  }) => Promise<ActionResult>;
  upsertDoctor: (
    doctor: Omit<Doctor, 'id' | 'avatarUrl'> & { id?: string; avatarUrl?: string }
  ) => Promise<ActionResult>;
  createSlot: (input: {
    doctorId: string;
    date: string;
    startTime: string;
    endTime?: string;
    capacity?: number;
    roomId?: string;
    bufferMinutes?: BufferOptionMinutes;
  }) => Promise<ActionResult>;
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
  ) => Promise<ActionResult>;
  toggleSlotStatus: (slotId: string) => Promise<void>;
  deleteSlot: (slotId: string) => Promise<ActionResult>;
  autoGenerateSlots: (input: {
    doctorId: string;
    date: string;
    windowStart: string;
    windowEnd: string;
    bufferMinutes: BufferOptionMinutes;
    capacity: number;
  }) => Promise<{ ok: boolean; count: number; message: string }>;
  proposeReschedule: (input: {
    slotId: string;
    proposedDate: string;
    proposedStartTime: string;
    reason: string;
  }) => Promise<ActionResult>;
  logPatientContactNote: (
    requestId: string,
    appointmentId: string,
    note: string
  ) => Promise<ActionResult>;
  resolveAffectedPatient: (input: {
    requestId: string;
    appointmentId: string;
    decision: 'AGREED_MOVE' | 'DECLINED_OTHER_SLOT' | 'CANCEL_REQUESTED';
    targetSlotId?: string;
    note?: string;
  }) => Promise<ActionResult>;
  completeZeroPatientReschedule: (requestId: string) => Promise<ActionResult>;
  rejectRescheduleRequest: (
    requestId: string,
    rejectionReason: string
  ) => Promise<ActionResult>;
  upsertSpecialty: (input: Omit<Specialty, 'id'> & { id?: string }) => Promise<ActionResult>;
  toggleSpecialtyStatus: (id: string) => Promise<void>;
  upsertRoom: (input: Omit<ClinicRoom, 'id'> & { id?: string }) => Promise<ActionResult>;
  toggleRoomStatus: (id: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

/** Chia se du lieu phong kham va thao tac nghiep vu cho giao dien. */
export const ClinicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ClinicState>(() => getInitialState());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const applyBootstrap = (data: BootstrapPayload, preferredRoute?: AppRoute) => {
    const role = data.user.role;
    const nextRoute =
      preferredRoute && isRouteAllowedForRole(role, preferredRoute)
        ? preferredRoute
        : getDefaultRouteForRole(role);

    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      isLoading: false,
      activeRole: role,
      activeRoute: nextRoute,
      selectedAppointmentId:
        data.appointments.find((a) => a.id === prev.selectedAppointmentId)?.id ||
        data.appointments[0]?.id ||
        '',
      currentPatientId:
        role === 'PATIENT' ? data.user.profileId : data.patients[0]?.id || prev.currentPatientId,
      currentStaffId:
        role === 'STAFF' ? data.user.profileId : data.staffList[0]?.id || prev.currentStaffId,
      currentDoctorId:
        role === 'DOCTOR' ? data.user.profileId : data.doctors[0]?.id || prev.currentDoctorId,
      patients: data.patients,
      staffList: data.staffList,
      doctorAccounts: data.doctorAccounts,
      specialties: data.specialties,
      rooms: data.rooms,
      doctors: data.doctors,
      slots: data.slots,
      appointments: data.appointments,
      rescheduleRequests: data.rescheduleRequests,
      notifications: data.notifications,
    }));
  };

  const hydrateFromServer = async (preferredRoute?: AppRoute): Promise<boolean> => {
    const res = await api.getBootstrap();
    if (res.ok && res.data) {
      applyBootstrap(res.data, preferredRoute);
      return true;
    }
    setAuthToken(null);
    setState((prev) => ({ ...prev, isAuthenticated: false, isLoading: false }));
    return false;
  };

  useEffect(() => {
    if (getAuthToken()) {
      void hydrateFromServer();
    }
  }, []);

  const currentPatient = useMemo(
    () =>
      state.patients.find((p) => p.id === state.currentPatientId) ??
      state.patients[0] ??
      INITIAL_PATIENTS[0],
    [state.patients, state.currentPatientId]
  );

  const currentStaff = useMemo(
    () =>
      state.staffList.find((s) => s.id === state.currentStaffId) ??
      state.staffList[0] ??
      INITIAL_STAFF[0],
    [state.staffList, state.currentStaffId]
  );

  const currentDoctor = useMemo(
    () =>
      state.doctors.find((d) => d.id === state.currentDoctorId) ??
      state.doctors[0] ??
      INITIAL_DOCTORS[0],
    [state.doctors, state.currentDoctorId]
  );

  const currentDoctorAccount = useMemo(
    () =>
      state.doctorAccounts.find((da) => da.doctorId === currentDoctor.id) ??
      state.doctorAccounts[0] ??
      INITIAL_DOCTOR_ACCOUNTS[0],
    [state.doctorAccounts, currentDoctor.id]
  );

  const conflictingSlotIds = useMemo(() => {
    const conflicts = new Set<string>();
    for (let i = 0; i < state.slots.length; i++) {
      for (let j = i + 1; j < state.slots.length; j++) {
        const a = state.slots[i];
        const b = state.slots[j];
        if (
          a.doctorId === b.doctorId &&
          a.date === b.date &&
          timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)
        ) {
          conflicts.add(a.id);
          conflicts.add(b.id);
        }
      }
    }
    return conflicts;
  }, [state.slots]);

  const pendingRescheduleCount = useMemo(
    () => state.rescheduleRequests.filter((r) => r.status === 'PENDING').length,
    [state.rescheduleRequests]
  );

  const scopedNotifications = useMemo(() => {
    return state.notifications.filter((n) => {
      if (!n.targetRole || n.targetRole === 'ALL') return true;
      if (n.targetRole !== state.activeRole) return false;
      if (state.activeRole === 'DOCTOR' && n.targetDoctorId) {
        return n.targetDoctorId === currentDoctor.id;
      }
      return true;
    });
  }, [state.notifications, state.activeRole, currentDoctor.id]);

  const navigate = (route: AppRoute, appointmentId?: string) => {
    if (!isRouteAllowedForRole(state.activeRole, route)) {
      showToast(
        'Bạn không có quyền truy cập phân hệ chức năng này với vai trò hiện tại.',
        'error'
      );
      setState((prev) => ({
        ...prev,
        activeRoute: getDefaultRouteForRole(prev.activeRole),
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      activeRoute: route,
      selectedAppointmentId: appointmentId ?? prev.selectedAppointmentId,
    }));
  };

  const login: ClinicContextValue['login'] = async (username, password) => {
    const res = await api.login(username, password);
    if (!res.ok || !res.token || !res.user) {
      return { ok: false, error: res.error || 'Đăng nhập thất bại.' };
    }
    setAuthToken(res.token);
    const ok = await hydrateFromServer();
    if (!ok) {
      return { ok: false, error: 'Không thể tải dữ liệu từ máy chủ.' };
    }
    showToast(`Chào mừng ${res.user.fullName} đến với MedCare!`);
    return { ok: true };
  };

  const registerPatient: ClinicContextValue['registerPatient'] = async (input) => {
    const res = await api.register(input);
    if (!res.ok || !res.token || !res.user) {
      return { ok: false, error: res.error || 'Đăng ký thất bại.' };
    }
    setAuthToken(res.token);
    const ok = await hydrateFromServer();
    if (!ok) {
      return { ok: false, error: 'Không thể tải dữ liệu từ máy chủ.' };
    }
    showToast(`Đăng ký thành công! Mã bệnh nhân của bạn là ${res.user.profileId}.`);
    return { ok: true };
  };

  const logout = () => {
    setAuthToken(null);
    setState(getInitialState());
    showToast('Bạn đã đăng xuất khỏi hệ thống MedCare.', 'info');
  };

  const switchPortalRole: ClinicContextValue['switchPortalRole'] = async (role, doctorId) => {
    const res = await api.switchRole(role, doctorId);
    if (!res.ok || !res.token) {
      showToast(res.error || 'Không thể chuyển vai trò.', 'error');
      return;
    }
    setAuthToken(res.token);
    await hydrateFromServer();
    showToast(
      role === 'PATIENT'
        ? 'Đã chuyển sang Phân hệ Người bệnh (PATIENT)'
        : role === 'DOCTOR'
          ? 'Đã chuyển sang Phân hệ Bác sĩ (DOCTOR)'
          : 'Đã chuyển sang Phân hệ Nhân viên y tế (STAFF)',
      'info'
    );
  };

  const markAllNotificationsRead = async () => {
    await api.markNotificationsRead();
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const bookAppointment: ClinicContextValue['bookAppointment'] = async (input) => {
    const res = await api.bookAppointment(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể đặt lịch khám.' };
    }
    setState((prev) => ({
      ...prev,
      appointments: res.appointments ?? prev.appointments,
      slots: res.slots ?? prev.slots,
      selectedAppointmentId: res.appointment?.id ?? prev.selectedAppointmentId,
    }));
    if (res.appointment) {
      showToast(`Đặt lịch thành công! Mã lịch hẹn: ${res.appointment.code}`);
    }
    return { ok: true, appointment: res.appointment };
  };

  const rescheduleAppointment: ClinicContextValue['rescheduleAppointment'] = async (
    appointmentId,
    newSlotId
  ) => {
    const res = await api.rescheduleAppointment(appointmentId, newSlotId);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể đổi lịch hẹn.' };
    }
    setState((prev) => ({
      ...prev,
      appointments: res.appointments ?? prev.appointments,
      slots: res.slots ?? prev.slots,
    }));
    showToast(`Đã đổi lịch hẹn ${appointmentId} thành công!`);
    return { ok: true };
  };

  const cancelAppointment: ClinicContextValue['cancelAppointment'] = async (
    appointmentId,
    reason,
    note
  ) => {
    const res = await api.cancelAppointment(appointmentId, reason, note);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể hủy lịch hẹn.' };
    }
    setState((prev) => ({
      ...prev,
      appointments: res.appointments ?? prev.appointments,
      slots: res.slots ?? prev.slots,
    }));
    showToast(`Đã hủy lịch hẹn ${appointmentId} và cập nhật lại số chỗ còn nhận.`, 'info');
    return { ok: true };
  };

  const updateAppointmentStatus: ClinicContextValue['updateAppointmentStatus'] = async (
    appointmentId,
    status
  ) => {
    const res = await api.updateAppointmentStatus(appointmentId, status);
    if (!res.ok) {
      showToast(res.error || 'Không thể cập nhật trạng thái.', 'error');
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      appointments: res.appointments ?? prev.appointments,
      slots: res.slots ?? prev.slots,
    }));
    showToast(
      status === 'ARRIVED'
        ? `Đã check-in lịch hẹn ${appointmentId}`
        : `Đã hoàn thành khám cho lịch hẹn ${appointmentId}`
    );
    return { ok: true };
  };

  const updatePatientProfile: ClinicContextValue['updatePatientProfile'] = async (updates) => {
    const res = await api.updatePatientProfile(updates);
    if (!res.ok || !res.patient) {
      return { ok: false, error: res.error || 'Cập nhật hồ sơ thất bại.' };
    }
    const updated = res.patient;
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.id === updated.id ? updated : p)),
      appointments: prev.appointments.map((a) =>
        a.patientId === updated.id
          ? {
              ...a,
              patientName: updated.fullName,
              patientBirthYear: updated.birthYear,
              patientPhone: updated.phone,
              patientEmail: updated.email,
            }
          : a
      ),
    }));
    showToast('Đã lưu thay đổi hồ sơ cá nhân thành công!');
    return { ok: true };
  };

  const upsertDoctor: ClinicContextValue['upsertDoctor'] = async (input) => {
    const res = await api.upsertDoctor(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể lưu thông tin bác sĩ.' };
    }
    setState((prev) => ({
      ...prev,
      doctors: res.doctors ?? prev.doctors,
    }));
    showToast(`Đã lưu hồ sơ bác sĩ ${input.fullName}`);
    return { ok: true };
  };

  const createSlot: ClinicContextValue['createSlot'] = async (input) => {
    const res = await api.createSlot(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể tạo khung khám.' };
    }
    setState((prev) => ({ ...prev, slots: res.slots ?? prev.slots }));
    showToast(`Đã tạo khung khám 30 phút (${input.startTime}) thành công.`);
    return { ok: true };
  };

  const refreshSlots: ClinicContextValue['refreshSlots'] = async () => {
    const res = await api.getSlots();
    if (res.ok && res.slots) {
      setState((prev) => ({ ...prev, slots: res.slots! }));
    }
  };

  const updateSlot: ClinicContextValue['updateSlot'] = async (slotId, updates) => {
    const res = await api.updateSlot(slotId, updates);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể cập nhật khung khám.' };
    }
    setState((prev) => ({ ...prev, slots: res.slots ?? prev.slots }));
    showToast('Đã cập nhật cấu hình khung khám thành công!');
    return { ok: true };
  };

  const toggleSlotStatus = async (slotId: string) => {
    const res = await api.toggleSlotStatus(slotId);
    if (!res.ok) {
      showToast(res.error || 'Không thể thay đổi trạng thái khung khám.', 'error');
      return;
    }
    setState((prev) => ({ ...prev, slots: res.slots ?? prev.slots }));
    showToast(
      res.status === 'CLOSED'
        ? 'Đã đóng nhận khách cho khung khám'
        : 'Đã mở lại tiếp nhận cho khung khám',
      'info'
    );
  };

  const deleteSlot: ClinicContextValue['deleteSlot'] = async (slotId) => {
    const res = await api.deleteSlot(slotId);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể xóa khung giờ.' };
    }
    setState((prev) => ({ ...prev, slots: res.slots ?? prev.slots }));
    showToast('Đã xóa khung giờ thành công.', 'info');
    return { ok: true };
  };

  const autoGenerateSlots: ClinicContextValue['autoGenerateSlots'] = async (input) => {
    const res = await api.autoGenerateSlots(input);
    if (!res.ok) {
      const msg = res.error || 'Không thể phát sinh khung khám.';
      showToast(msg, 'error');
      return { ok: false, count: 0, message: msg };
    }
    setState((prev) => ({ ...prev, slots: res.slots ?? prev.slots }));
    const msg = res.message || `Đã phát sinh ${res.count || 0} khung khám.`;
    showToast(msg);
    return { ok: true, count: res.count || 0, message: msg };
  };

  const proposeReschedule: ClinicContextValue['proposeReschedule'] = async (input) => {
    const res = await api.proposeReschedule(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể gửi đề xuất đổi lịch.' };
    }
    setState((prev) => ({
      ...prev,
      rescheduleRequests: res.requests ?? prev.rescheduleRequests,
      slots: res.slots ?? prev.slots,
    }));
    showToast(
      `Đã gửi yêu cầu đổi lịch ${res.request?.code || ''} (PENDING). Khung cũ đã tạm ngừng nhận đặt mới.`
    );
    return { ok: true, request: res.request };
  };

  const logPatientContactNote: ClinicContextValue['logPatientContactNote'] = async (
    requestId,
    appointmentId,
    note
  ) => {
    const res = await api.logPatientContactNote(requestId, appointmentId, note);
    if (!res.ok) {
      showToast(res.error || 'Không thể lưu ghi chú.', 'error');
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      rescheduleRequests: res.requests ?? prev.rescheduleRequests,
    }));
    showToast('Đã lưu ghi chú liên hệ bệnh nhân.', 'info');
    return { ok: true };
  };

  const resolveAffectedPatient: ClinicContextValue['resolveAffectedPatient'] = async (input) => {
    const res = await api.resolveAffectedPatient(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể xử lý bệnh nhân.' };
    }
    setState((prev) => ({
      ...prev,
      rescheduleRequests: res.requests ?? prev.rescheduleRequests,
      appointments: res.appointments ?? prev.appointments,
      slots: res.slots ?? prev.slots,
    }));
    showToast('Đã cập nhật kết quả liên hệ bệnh nhân.');
    return { ok: true };
  };

  const completeZeroPatientReschedule: ClinicContextValue['completeZeroPatientReschedule'] = async (
    requestId
  ) => {
    const res = await api.completeZeroPatientReschedule(requestId);
    if (!res.ok) {
      showToast(res.error || 'Không thể hoàn tất yêu cầu.', 'error');
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      rescheduleRequests: res.requests ?? prev.rescheduleRequests,
      slots: res.slots ?? prev.slots,
    }));
    showToast('Đã hoàn tất yêu cầu đổi lịch (COMPLETED).');
    return { ok: true };
  };

  const rejectRescheduleRequest: ClinicContextValue['rejectRescheduleRequest'] = async (
    requestId,
    rejectionReason
  ) => {
    const res = await api.rejectRescheduleRequest(requestId, rejectionReason);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể từ chối yêu cầu.' };
    }
    setState((prev) => ({
      ...prev,
      rescheduleRequests: res.requests ?? prev.rescheduleRequests,
      slots: res.slots ?? prev.slots,
    }));
    showToast('Đã từ chối yêu cầu đổi lịch và mở lại khung khám gốc.', 'info');
    return { ok: true };
  };

  const upsertSpecialty: ClinicContextValue['upsertSpecialty'] = async (input) => {
    const res = await api.upsertSpecialty(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể lưu chuyên khoa.' };
    }
    setState((prev) => ({ ...prev, specialties: res.specialties ?? prev.specialties }));
    showToast(`Đã lưu thông tin chuyên khoa: ${input.name}`);
    return { ok: true };
  };

  const toggleSpecialtyStatus = async (id: string) => {
    const res = await api.toggleSpecialtyStatus(id);
    if (!res.ok) {
      showToast(res.error || 'Không thể thay đổi trạng thái chuyên khoa.', 'error');
      return;
    }
    setState((prev) => ({ ...prev, specialties: res.specialties ?? prev.specialties }));
    showToast(
      `Đã ${res.status === 'ACTIVE' ? 'kích hoạt' : 'tạm ngừng tiếp nhận'} chuyên khoa`,
      'info'
    );
  };

  const upsertRoom: ClinicContextValue['upsertRoom'] = async (input) => {
    const res = await api.upsertRoom(input);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Không thể lưu phòng khám.' };
    }
    setState((prev) => ({ ...prev, rooms: res.rooms ?? prev.rooms }));
    showToast(`Đã lưu cấu hình phòng khám: ${input.code}`);
    return { ok: true };
  };

  const toggleRoomStatus = async (id: string) => {
    const res = await api.toggleRoomStatus(id);
    if (!res.ok) {
      showToast(res.error || 'Không thể thay đổi trạng thái phòng khám.', 'error');
      return;
    }
    setState((prev) => ({ ...prev, rooms: res.rooms ?? prev.rooms }));
    showToast(
      `Đã ${res.status === 'ACTIVE' ? 'mở hoạt động' : 'tạm ngưng'} phòng khám`,
      'info'
    );
  };

  const resetDemoData = async () => {
    await hydrateFromServer(state.activeRoute);
    showToast('Đã đồng bộ lại dữ liệu mới nhất từ máy chủ', 'info');
  };

  return (
    <ClinicContext.Provider
      value={{
        isAuthenticated: state.isAuthenticated,
        isLoading: state.isLoading,
        activeRole: state.activeRole,
        activeRoute: state.activeRoute,
        selectedAppointmentId: state.selectedAppointmentId,
        currentPatient,
        currentStaff,
        currentDoctor,
        currentDoctorAccount,
        patients: state.patients,
        specialties: state.specialties,
        rooms: state.rooms,
        doctors: state.doctors,
        slots: state.slots,
        appointments: state.appointments,
        rescheduleRequests: state.rescheduleRequests,
        pendingRescheduleCount,
        notifications: scopedNotifications,
        toasts,
        conflictingSlotIds,
        navigate,
        login,
        registerPatient,
        logout,
        switchPortalRole,
        showToast,
        dismissToast,
        markAllNotificationsRead,
        bookAppointment,
        refreshSlots,
        rescheduleAppointment,
        cancelAppointment,
        updateAppointmentStatus,
        updatePatientProfile,
        upsertDoctor,
        createSlot,
        updateSlot,
        toggleSlotStatus,
        deleteSlot,
        autoGenerateSlots,
        proposeReschedule,
        logPatientContactNote,
        resolveAffectedPatient,
        completeZeroPatientReschedule,
        rejectRescheduleRequest,
        upsertSpecialty,
        toggleSpecialtyStatus,
        upsertRoom,
        toggleRoomStatus,
        resetDemoData,
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
};

/** Lay trang thai va cac thao tac duoc chia se boi ClinicProvider. */
export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic must be used within ClinicProvider');
  return ctx;
}
