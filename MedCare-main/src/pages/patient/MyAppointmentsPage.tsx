import React, { useMemo, useState } from 'react';
import {
  CancelAppointmentModal,
  RescheduleModal,
} from '../../components/AppointmentModals';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { isPastDateTime } from '../../services/scheduleRules';
import { Appointment, AppointmentStatus } from '../../types/clinic';

export function renderStatusBadge(status: AppointmentStatus) {
  switch (status) {
    case 'BOOKED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-label-sm font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          BOOKED (Đã đặt)
        </span>
      );
    case 'ARRIVED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-sm font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          ARRIVED (Đã đến)
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant font-label-sm font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          COMPLETED (Hoàn thành)
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-error" />
          CANCELLED (Đã hủy)
        </span>
      );
  }
}

export const MyAppointmentsPage: React.FC = () => {
  const {
    currentPatient,
    appointments,
    doctors,
    specialties,
    rooms,
    navigate,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<'upcoming' | 'history' | 'all'>('upcoming');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  const patientAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === currentPatient.id),
    [appointments, currentPatient.id]
  );

  const upcomingAppointments = useMemo(
    () =>
      patientAppointments.filter(
        (a) => a.status === 'BOOKED' || a.status === 'ARRIVED'
      ),
    [patientAppointments]
  );

  const historyAppointments = useMemo(
    () =>
      patientAppointments.filter(
        (a) => a.status === 'COMPLETED' || a.status === 'CANCELLED'
      ),
    [patientAppointments]
  );

  const nextUpcoming = upcomingAppointments[0] || null;
  const totalCount = patientAppointments.length;
  const upcomingRatio =
    totalCount > 0 ? Math.round((upcomingAppointments.length / totalCount) * 100) : 0;
  const circumference = 2 * Math.PI * 30;
  const strokeOffset = circumference - (upcomingRatio / 100) * circumference;

  const tableList =
    activeTab === 'history' ? historyAppointments : patientAppointments;

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Top Bento Summary Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
        {/* 8 Cols Patient Card */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-md">
            <Avatar
              src={currentPatient.avatarUrl}
              name={currentPatient.fullName}
              sizeClass="w-16 h-16"
              className="ring-4 ring-primary-fixed/60"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded bg-surface-container text-primary font-mono text-label-md font-bold">
                  {currentPatient.patientCode}
                </span>
                <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    verified
                  </span>
                  <span>Hồ sơ Người bệnh</span>
                </span>
              </div>
              <h1 className="font-headline-md text-headline-md text-on-surface mt-1">
                {currentPatient.fullName}
              </h1>
              <div className="flex items-center gap-space-md flex-wrap text-body-sm text-on-surface-variant mt-1 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    cake
                  </span>
                  Năm sinh: {currentPatient.birthYear}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    call
                  </span>
                  {currentPatient.phone}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="px-space-md py-2 rounded-lg bg-surface-container-low hover:bg-surface-container-high text-on-surface font-label-lg text-label-lg flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                edit_square
              </span>
              <span>Cập nhật hồ sơ</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('booking')}
              className="px-space-md py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Đặt lịch mới</span>
            </button>
          </div>
        </div>

        {/* 4 Cols Progress Ring Summary */}
        <div className="lg:col-span-4 bg-gradient-to-br from-primary to-primary-container text-on-primary rounded-xl p-space-lg shadow-sm flex items-center justify-between gap-space-md">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary-fixed font-semibold">
              Tổng quan lịch hẹn
            </span>
            <p className="font-headline-sm text-headline-sm text-white font-bold tabular-nums">
              {upcomingAppointments.length} lịch sắp tới
            </p>
            <p className="font-body-sm text-body-sm text-primary-fixed/90 truncate">
              {nextUpcoming
                ? `Kế tiếp: ${nextUpcoming.date} (${nextUpcoming.startTime})`
                : 'Chưa có lịch hẹn sắp tới'}
            </p>
          </div>

          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 72 72">
              <circle
                cx="36"
                cy="36"
                r="30"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="6"
                fill="none"
              />
              <circle
                cx="36"
                cy="36"
                r="30"
                stroke="#b7eaff"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <span className="absolute font-title-md text-title-md font-bold text-white tabular-nums">
              {upcomingAppointments.length}/{totalCount}
            </span>
          </div>
        </div>
      </section>

      {/* Tabs & Rule Note */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div className="inline-flex p-1 rounded-xl bg-surface-container-low self-start">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`px-space-md py-space-sm rounded-lg font-label-lg text-label-lg transition-all flex items-center gap-space-sm ${
              activeTab === 'upcoming'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">event_upcoming</span>
            <span>Lịch sắp tới</span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold tabular-nums">
              {upcomingAppointments.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-space-md py-space-sm rounded-lg font-label-lg text-label-lg transition-all flex items-center gap-space-sm ${
              activeTab === 'history'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">history</span>
            <span>Lịch sử khám</span>
            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface text-xs font-bold tabular-nums">
              {historyAppointments.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-space-md py-space-sm rounded-lg font-label-lg text-label-lg transition-all flex items-center gap-space-sm ${
              activeTab === 'all'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">list_alt</span>
            <span>Tất cả lịch hẹn</span>
            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface text-xs font-bold tabular-nums">
              {totalCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-body-sm text-on-surface-variant bg-surface-container-low px-3.5 py-2 rounded-lg">
          <span className="material-symbols-outlined text-[18px] text-primary">info</span>
          <span>
            Chỉ cho phép đổi lịch hoặc hủy lịch với trạng thái <strong>Đã đặt (BOOKED)</strong> trước thời điểm bắt đầu khám.
          </span>
        </div>
      </section>

      {/* Tab Panel: Upcoming Cards */}
      {activeTab === 'upcoming' ? (
        upcomingAppointments.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-[48px] text-outline">
              event_busy
            </span>
            <h3 className="font-title-lg text-title-lg text-on-surface">
              Bạn chưa có lịch hẹn sắp tới
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Hãy đặt lịch khám mới với các bác sĩ chuyên khoa tại MedCare.
            </p>
            <button
              type="button"
              onClick={() => navigate('booking')}
              className="mt-1 px-space-lg py-2.5 rounded-lg bg-primary text-on-primary font-label-lg font-semibold hover:bg-primary-container transition-colors"
            >
              Đặt lịch khám ngay
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
            {upcomingAppointments.map((apt) => {
              const doc = doctors.find((d) => d.id === apt.doctorId);
              const spec = specialties.find((s) => s.id === apt.specialtyId);
              const room = rooms.find((r) => r.id === apt.roomId);
              const isPast = isPastDateTime(apt.date, apt.startTime);
              const canModify = apt.status === 'BOOKED' && !isPast;

              return (
                <article
                  key={apt.id}
                  className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between gap-space-md border border-surface-container"
                >
                  <div className="flex flex-col gap-space-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-title-md text-primary bg-surface-container px-2.5 py-1 rounded-md">
                        {apt.code}
                      </span>
                      {renderStatusBadge(apt.status)}
                    </div>

                    <div className="flex items-center gap-space-md">
                      <Avatar
                        src={doc?.avatarUrl}
                        name={doc?.fullName || 'Bác sĩ'}
                        sizeClass="w-12 h-12"
                      />
                      <div className="min-w-0">
                        <h3 className="font-title-md text-title-md text-on-surface font-bold truncate">
                          {doc?.fullName}
                        </h3>
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          {spec?.name} • Phòng {room?.code}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-space-sm">
                      <div className="p-3 rounded-lg bg-surface-container-low">
                        <span className="font-label-sm text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-primary">
                            calendar_today
                          </span>
                          <span>Ngày khám</span>
                        </span>
                        <span className="font-title-md text-title-md text-on-surface font-bold tabular-nums block mt-0.5">
                          {apt.date}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-surface-container-low">
                        <span className="font-label-sm text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-primary">
                            schedule
                          </span>
                          <span>Khung giờ</span>
                        </span>
                        <span className="font-title-md text-title-md text-primary font-bold tabular-nums block mt-0.5">
                          {apt.startTime} - {apt.endTime}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-space-sm pt-space-sm border-t border-surface-container-low flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigate('appointment-detail', apt.id)}
                      className="px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container-high text-on-surface font-label-md font-semibold flex items-center gap-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        description
                      </span>
                      <span>Chi tiết</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!canModify}
                        onClick={() => setRescheduleTarget(apt)}
                        className="px-3 py-2 rounded-lg bg-primary-fixed/50 hover:bg-primary-fixed text-on-primary-fixed-variant font-label-md font-semibold flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          update
                        </span>
                        <span>Đổi lịch</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canModify}
                        onClick={() => setCancelTarget(apt)}
                        className="px-3 py-2 rounded-lg bg-error-container/70 hover:bg-error-container text-on-error-container font-label-md font-semibold flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span className="material-symbols-outlined text-[18px]">cancel</span>
                        <span>Hủy lịch</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* History & All Appointments Table */
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body-md text-body-md">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-md uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-space-md font-semibold">Mã lịch hẹn</th>
                  <th className="py-3.5 px-space-md font-semibold">Bác sĩ &amp; Chuyên khoa</th>
                  <th className="py-3.5 px-space-md font-semibold">Phòng khám</th>
                  <th className="py-3.5 px-space-md font-semibold">Ngày khám &amp; Giờ khám</th>
                  <th className="py-3.5 px-space-md font-semibold">Trạng thái</th>
                  <th className="py-3.5 px-space-md font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {tableList.map((apt) => {
                  const doc = doctors.find((d) => d.id === apt.doctorId);
                  const spec = specialties.find((s) => s.id === apt.specialtyId);
                  const room = rooms.find((r) => r.id === apt.roomId);
                  return (
                    <tr
                      key={apt.id}
                      className="hover:bg-surface-container-low/50 transition-colors"
                    >
                      <td className="py-3.5 px-space-md font-mono font-bold text-primary">
                        {apt.code}
                      </td>
                      <td className="py-3.5 px-space-md">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={doc?.avatarUrl}
                            name={doc?.fullName || 'BS'}
                            sizeClass="w-9 h-9"
                          />
                          <div>
                            <p className="font-semibold text-on-surface">{doc?.fullName}</p>
                            <p className="font-body-sm text-on-surface-variant">
                              {spec?.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-space-md">
                        <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-mono text-label-md font-semibold">
                          {room?.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-space-md tabular-nums">
                        <p className="font-semibold text-on-surface">{apt.date}</p>
                        <p className="font-body-sm text-primary">
                          {apt.startTime} - {apt.endTime}
                        </p>
                      </td>
                      <td className="py-3.5 px-space-md">{renderStatusBadge(apt.status)}</td>
                      <td className="py-3.5 px-space-md text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate('appointment-detail', apt.id)}
                            className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md font-semibold transition-colors"
                          >
                            Xem chi tiết
                          </button>
                          {apt.status === 'BOOKED' &&
                            !isPastDateTime(apt.date, apt.startTime) && (
                              <button
                                type="button"
                                onClick={() => setRescheduleTarget(apt)}
                                className="px-2.5 py-1.5 rounded-lg bg-primary-fixed/40 hover:bg-primary-fixed text-on-primary-fixed-variant font-label-md font-semibold transition-colors"
                              >
                                Đổi
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RescheduleModal
        appointment={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
      />
      <CancelAppointmentModal
        appointment={cancelTarget}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
};
