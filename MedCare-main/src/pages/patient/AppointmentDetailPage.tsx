import React, { useMemo, useState } from 'react';
import {
  CancelAppointmentModal,
  RescheduleModal,
} from '../../components/AppointmentModals';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { formatDateVN, isPastDateTime } from '../../services/scheduleRules';
import { AppointmentStatus } from '../../types/clinic';
import { renderStatusBadge } from './MyAppointmentsPage';

const STATUS_LABEL_VN: Record<AppointmentStatus, string> = {
  BOOKED: 'Đã đặt',
  ARRIVED: 'Đã đến',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

/** Chuyen ma hanh dong lich su thanh noi dung tieng Viet de doc. */
function formatAuditActionVN(action: string): string {
  return action
    .replace('Check-in (ARRIVED)', 'Tiếp nhận khám')
    .replace(/\s*\((BOOKED|ARRIVED|COMPLETED|CANCELLED|PENDING|REJECTED)\)/g, '')
    .replace(/Check-in/gi, 'Tiếp nhận');
}

/** Trang chi tiet lich hen va lich su lien quan. */
export const AppointmentDetailPage: React.FC = () => {
  const {
    appointments,
    selectedAppointmentId,
    currentPatient,
    doctors,
    specialties,
    rooms,
    navigate,
  } = useClinic();

  const [showReschedule, setShowReschedule] = useState(false);
  const [showCancel, setShowCancel] = useState(false);

  const patientAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === currentPatient.id),
    [appointments, currentPatient.id]
  );

  const appointment = useMemo(
    () =>
      appointments.find((a) => a.id === selectedAppointmentId) ||
      patientAppointments[0] ||
      appointments[0],
    [appointments, selectedAppointmentId, patientAppointments]
  );

  if (!appointment) {
    return (
      <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm">
        <p className="font-title-lg text-on-surface">Chưa có dữ liệu lịch hẹn.</p>
      </div>
    );
  }

  const doctor = doctors.find((d) => d.id === appointment.doctorId);
  const specialty = specialties.find((s) => s.id === appointment.specialtyId);
  const room = rooms.find((r) => r.id === appointment.roomId);
  const canModify =
    appointment.status === 'BOOKED' &&
    !isPastDateTime(appointment.date, appointment.startTime);

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div className="flex items-center gap-space-sm flex-wrap">
          <button
            type="button"
            onClick={() => navigate('my-appointments')}
            className="px-3 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label-lg text-label-lg flex items-center gap-1 shadow-2xs"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Quay lại</span>
          </button>
          <div className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
            <button
              type="button"
              onClick={() => navigate('my-appointments')}
              className="hover:text-primary hover:underline"
            >
              Lịch hẹn của tôi
            </button>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="font-semibold text-on-surface">
              Chi tiết {appointment.code}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-space-sm flex-wrap">
          {patientAppointments.length > 1 && (
            <select
              value={appointment.id}
              onChange={(e) => navigate('appointment-detail', e.target.value)}
              className="h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-on-surface font-label-md"
              aria-label="Chọn lịch hẹn để xem"
            >
              {patientAppointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} • {formatDateVN(a.date)} ({STATUS_LABEL_VN[a.status]})
                </option>
              ))}
            </select>
          )}

          {canModify && (
            <>
              <button
                type="button"
                onClick={() => setShowReschedule(true)}
                className="px-space-md py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  schedule
                </span>
                <span>Đổi khung giờ khám</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCancel(true)}
                className="px-space-md py-2 rounded-lg bg-error-container hover:bg-error text-on-error-container hover:text-on-error font-label-lg text-label-lg flex items-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">event_busy</span>
                <span>Hủy lịch hẹn</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Banner Card */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-container text-primary font-mono font-bold text-label-md">
                <span className="material-symbols-outlined text-[16px]">
                  medical_information
                </span>
                <span>Mã lịch hẹn: {appointment.code}</span>
              </span>
              <span className="font-body-sm text-on-surface-variant">
                {specialty?.name} • Tạo lúc {formatDateVN(appointment.createdAt)}
              </span>
            </div>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-2">
              Chi tiết Lịch hẹn Khám Chuyên khoa
            </h1>
          </div>
          <div>{renderStatusBadge(appointment.status)}</div>
        </div>

        {/* 4-Column Quick Metrics Strip */}
        <div className={`grid grid-cols-2 ${appointment.queueNumber != null ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-space-md`}>
          <div className="p-space-md rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              Ngày khám
            </span>
            <span className="font-title-lg text-title-lg text-on-surface font-bold tabular-nums mt-0.5 block">
              {formatDateVN(appointment.date)}
            </span>
          </div>
          {appointment.queueNumber != null && (
            <div className="p-space-md rounded-xl bg-primary-fixed/50">
              <span className="font-label-sm text-on-surface-variant block">Số tiếp nhận</span>
              <span className="font-title-lg text-primary font-bold tabular-nums mt-0.5 block">
                {appointment.queueNumber}
              </span>
            </div>
          )}
          <div className="p-space-md rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              Giờ khám
            </span>
            <span className="font-title-lg text-title-lg text-primary font-bold tabular-nums mt-0.5 block">
              {appointment.startTime} - {appointment.endTime}
            </span>
          </div>
          <div className="p-space-md rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              Phòng khám
            </span>
            <span className="font-title-lg text-title-lg text-on-surface font-bold mt-0.5 block">
              {room?.code} ({room?.location.split('•')[0].trim()})
            </span>
          </div>
          <div className="p-space-md rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              Thời điểm đặt
            </span>
            <span className="font-title-md text-title-md text-on-surface font-bold tabular-nums mt-0.5 block">
              {formatDateVN(appointment.createdAt)}
            </span>
          </div>
        </div>
      </section>

      {/* 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* Left 8 Cols */}
        <div className="lg:col-span-8 flex flex-col gap-space-lg">
          {/* Doctor & Specialty Card */}
          <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">stethoscope</span>
              <h2 className="font-title-lg text-title-lg text-on-surface font-bold">
                Thông tin Bác sĩ &amp; Chuyên khoa
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start gap-space-md p-space-md rounded-xl bg-surface-container-low">
              <Avatar
                src={doctor?.avatarUrl}
                name={doctor?.fullName || 'Bác sĩ'}
                sizeClass="w-16 h-16"
                className="ring-2 ring-primary/20 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                    {doctor?.fullName}
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono text-label-sm font-bold">
                    {doctor?.code}
                  </span>
                </div>
                <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
                  {doctor?.title} • {doctor?.experience}
                </p>
                <p className="font-body-sm text-body-sm text-primary font-medium mt-1 inline-flex items-start gap-1.5">
                  <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                    domain
                  </span>
                  <span>
                    Chuyên khoa: {specialty?.name} • {room?.name} ({room?.location})
                  </span>
                </p>
                {specialty?.description && (
                  <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed mt-2 pt-2 border-t border-surface-container-high/70">
                    {specialty.description}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Patient & Request Card */}
          <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                person
              </span>
              <h2 className="font-title-lg text-title-lg text-on-surface font-bold">
                Thông tin Người bệnh &amp; Yêu cầu khám
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div className="p-3.5 rounded-lg bg-surface-container-low">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  Họ và tên người bệnh
                </span>
                <span className="font-title-md text-title-md text-on-surface font-semibold">
                  {appointment.patientName}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-container-low">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  Mã người bệnh
                </span>
                <span className="font-mono font-bold text-primary">
                  {appointment.patientCode}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-container-low">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  Năm sinh
                </span>
                <span className="font-title-md text-title-md text-on-surface tabular-nums">
                  {appointment.patientBirthYear}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface-container-low">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  Số điện thoại liên hệ
                </span>
                <span className="font-title-md text-title-md text-on-surface tabular-nums">
                  {appointment.patientPhone}
                </span>
              </div>
            </div>

            <div className="p-space-md rounded-xl bg-surface-container-low">
              <span className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                Lý do khám / Ghi chú lâm sàng
              </span>
              <p className="font-body-md text-body-md text-on-surface">
                {appointment.reason || 'Khám chuyên khoa theo lịch hẹn.'}
              </p>
              {appointment.cancelReason && (
                <p className="font-body-sm text-error font-semibold mt-2">
                  Lý do hủy lịch: {appointment.cancelReason}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Right 4 Cols: Audit Trail */}
        <aside className="lg:col-span-4 flex flex-col gap-space-lg">
          {/* Audit Trail */}
          <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                history_toggle_off
              </span>
              <h2 className="font-title-lg text-title-lg text-on-surface font-bold">
                Lịch sử thay đổi
              </h2>
            </div>

            <div className="relative pl-5 border-l-2 border-surface-container-high flex flex-col gap-space-md">
              {appointment.auditTrail.map((ev) => {
                const dotColor =
                  ev.tone === 'error'
                    ? 'bg-error'
                    : ev.tone === 'warning'
                      ? 'bg-tertiary-container'
                      : ev.tone === 'secondary'
                        ? 'bg-secondary'
                        : 'bg-primary';
                return (
                  <div key={ev.id} className="relative">
                    <span
                      className={`absolute -left-[25px] top-1 w-3 h-3 rounded-full ring-4 ring-surface-container-lowest ${dotColor}`}
                    />
                    <p className="font-label-lg text-label-lg font-bold text-on-surface">
                      {formatAuditActionVN(ev.action)}
                    </p>
                    <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {formatDateVN(ev.detail)}
                    </p>
                    <p className="font-label-sm text-label-sm text-outline mt-1 tabular-nums">
                      {formatDateVN(ev.timestamp)} • {ev.actor}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      <RescheduleModal
        appointment={showReschedule ? appointment : null}
        onClose={() => setShowReschedule(false)}
      />
      <CancelAppointmentModal
        appointment={showCancel ? appointment : null}
        onClose={() => setShowCancel(false)}
      />
    </div>
  );
};
