import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { DateInput } from '../../components/DateInput';
import { useClinic } from '../../context/ClinicContext';
import { TODAY_DATE } from '../../data/seedData';
import { formatDateVN } from '../../services/scheduleRules';
import { AppointmentStatus } from '../../types/clinic';
import { renderStatusBadge } from '../patient/MyAppointmentsPage';

/** Trang tiep nhan va check-in benh nhan. */
export const ReceptionCheckInPage: React.FC = () => {
  const {
    appointments,
    doctors,
    specialties,
    rooms,
    pendingRescheduleCount,
    navigate,
    updateAppointmentStatus,
  } = useClinic();

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<string>(TODAY_DATE);
  const [statusFilter, setStatusFilter] = useState<'ALL' | AppointmentStatus>('ALL');

  const dateScopedAppointments = useMemo(() => {
    if (!dateFilter) return appointments;
    return appointments.filter((a) => a.date === dateFilter);
  }, [appointments, dateFilter]);

  const counts = useMemo(() => {
    return {
      BOOKED: dateScopedAppointments.filter((a) => a.status === 'BOOKED').length,
      ARRIVED: dateScopedAppointments.filter((a) => a.status === 'ARRIVED').length,
      COMPLETED: dateScopedAppointments.filter((a) => a.status === 'COMPLETED').length,
      CANCELLED: dateScopedAppointments.filter((a) => a.status === 'CANCELLED').length,
    };
  }, [dateScopedAppointments]);

  const activeTotal = counts.BOOKED + counts.ARRIVED + counts.COMPLETED;
  const checkedInTotal = counts.ARRIVED + counts.COMPLETED;
  const receptionRate =
    activeTotal > 0 ? Math.round((checkedInTotal / activeTotal) * 100) : 0;
  const circumference = 2 * Math.PI * 28;
  const strokeOffset = circumference - (receptionRate / 100) * circumference;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateScopedAppointments.filter((apt) => {
      if (statusFilter !== 'ALL' && apt.status !== statusFilter) return false;
      if (!q) return true;
      const doc = doctors.find((d) => d.id === apt.doctorId);
      return (
        apt.code.toLowerCase().includes(q) ||
        apt.patientName.toLowerCase().includes(q) ||
        apt.patientCode.toLowerCase().includes(q) ||
        (doc?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [dateScopedAppointments, statusFilter, searchQuery, doctors]);

  const toggleKpiFilter = (status: AppointmentStatus) => {
    setStatusFilter((prev) => (prev === status ? 'ALL' : status));
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Operational Header */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div>
          <div className="flex items-center gap-2 text-primary font-label-md font-semibold">
            <span className="material-symbols-outlined text-[18px]">
              admin_panel_settings
            </span>
            <span className="uppercase tracking-wider">Quầy Lễ tân 01 • Ca sáng</span>
          </div>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-1">
            Bàn tiếp nhận người bệnh
          </h1>
        </div>

        <div className="flex items-center gap-space-md bg-surface-container-low px-space-md py-space-sm rounded-xl self-start md:self-auto">
          <div>
            <span className="font-label-sm text-label-sm text-on-surface-variant block">
              Tỷ lệ tiếp nhận
            </span>
            <span className="font-headline-sm text-headline-sm text-primary font-bold tabular-nums">
              {receptionRate}%
            </span>
            <span className="font-label-sm text-label-sm text-on-surface-variant block tabular-nums">
              {checkedInTotal}/{activeTotal} lượt
            </span>
          </div>
          <div className="relative w-16 h-16 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 68 68">
              <circle
                cx="34"
                cy="34"
                r="28"
                stroke="#dce9ff"
                strokeWidth="6"
                fill="none"
              />
              <circle
                cx="34"
                cy="34"
                r="28"
                stroke="#00647c"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <span className="absolute font-label-sm font-bold text-primary tabular-nums">
              {receptionRate}%
            </span>
          </div>
        </div>
      </section>

      {pendingRescheduleCount > 0 && (
        <section className="bg-tertiary-fixed/45 border border-tertiary-container/35 rounded-xl px-space-lg py-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-tertiary-container text-on-tertiary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">swap_horiz</span>
            </div>
            <div>
              <p className="font-title-md font-bold text-on-tertiary-fixed">
                Có {pendingRescheduleCount} đề xuất thay đổi lịch từ Bác sĩ đang chờ xử lý
              </p>
              <p className="font-body-sm text-on-surface-variant">
                Cần liên hệ các người bệnh bị ảnh hưởng để xác nhận đổi khung hoặc hủy lịch theo yêu cầu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('reschedule-requests')}
            className="px-4 py-2 rounded-lg bg-tertiary-container text-on-tertiary font-label-md font-semibold hover:opacity-90 shrink-0 self-start sm:self-auto"
          >
            Xử lý yêu cầu đổi lịch →
          </button>
        </section>
      )}

      {/* 4 Clickable KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-space-md">
        <button
          type="button"
          onClick={() => toggleKpiFilter('BOOKED')}
          className={`text-left bg-surface-container-lowest rounded-xl p-space-md shadow-sm border transition-all ${
            statusFilter === 'BOOKED'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-transparent hover:bg-surface-container-low'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-label-md text-on-surface-variant">Chờ tiếp nhận</span>
            <span className="material-symbols-outlined text-emerald-700">schedule</span>
          </div>
          <p className="font-headline-lg text-headline-lg text-on-surface font-bold mt-1 tabular-nums">
            {counts.BOOKED}
          </p>
          <span className="font-label-sm text-emerald-700 font-semibold">Đã đặt</span>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter('ARRIVED')}
          className={`text-left bg-surface-container-lowest rounded-xl p-space-md shadow-sm border transition-all ${
            statusFilter === 'ARRIVED'
              ? 'border-primary ring-2 ring-primary/20'
              : 'border-transparent hover:bg-surface-container-low'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-label-md text-on-surface-variant">Đã đến / Đang khám</span>
            <span className="material-symbols-outlined text-primary">how_to_reg</span>
          </div>
          <p className="font-headline-lg text-headline-lg text-primary font-bold mt-1 tabular-nums">
            {counts.ARRIVED}
          </p>
          <span className="font-label-sm text-primary font-semibold">Đã đến</span>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter('COMPLETED')}
          className={`text-left bg-surface-container-lowest rounded-xl p-space-md shadow-sm border transition-all ${
            statusFilter === 'COMPLETED'
              ? 'border-secondary ring-2 ring-secondary/20'
              : 'border-transparent hover:bg-surface-container-low'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-label-md text-on-surface-variant">Hoàn thành</span>
            <span className="material-symbols-outlined text-secondary">task_alt</span>
          </div>
          <p className="font-headline-lg text-headline-lg text-secondary font-bold mt-1 tabular-nums">
            {counts.COMPLETED}
          </p>
          <span className="font-label-sm text-secondary font-semibold">Hoàn thành</span>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter('CANCELLED')}
          className={`text-left bg-surface-container-lowest rounded-xl p-space-md shadow-sm border transition-all ${
            statusFilter === 'CANCELLED'
              ? 'border-error ring-2 ring-error/20'
              : 'border-transparent hover:bg-surface-container-low'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-label-md text-on-surface-variant">Đã hủy</span>
            <span className="material-symbols-outlined text-error">cancel</span>
          </div>
          <p className="font-headline-lg text-headline-lg text-error font-bold mt-1 tabular-nums">
            {counts.CANCELLED}
          </p>
          <span className="font-label-sm text-error font-semibold">Đã hủy</span>
        </button>
      </section>

      {/* Search & Filter Bar */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-space-sm flex-1">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã hẹn (LH000101), tên người bệnh, bác sĩ..."
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <DateInput
              value={dateFilter}
              onChange={(val) => setDateFilter(val)}
              className="h-10 min-w-[165px] px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus-within:ring-2 focus-within:ring-primary tabular-nums"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="h-10 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md font-medium whitespace-nowrap"
              >
                Tất cả ngày
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'BOOKED', label: 'Đã đặt' },
              { id: 'ARRIVED', label: 'Đã đến' },
              { id: 'COMPLETED', label: 'Hoàn thành' },
              { id: 'CANCELLED', label: 'Đã hủy' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-label-md font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Check-in Queue Table */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="py-space-xl px-space-md flex flex-col items-center justify-center text-center gap-space-sm">
            <span className="material-symbols-outlined text-[42px] text-on-surface-variant">
              search_off
            </span>
            <span className="font-title-md text-title-md text-on-surface">
              Không tìm thấy lịch hẹn phù hợp
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Vui lòng thử lại với mã hẹn, tên người bệnh, ngày khám hoặc bộ lọc trạng thái khác.
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body-md text-body-md">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-md uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-space-md font-semibold">Mã hẹn</th>
                  <th className="py-3.5 px-space-md font-semibold">Người bệnh</th>
                  <th className="py-3.5 px-space-md font-semibold">Bác sĩ &amp; Phòng khám</th>
                  <th className="py-3.5 px-space-md font-semibold">Khung giờ</th>
                  <th className="py-3.5 px-space-md font-semibold">Số tiếp nhận</th>
                  <th className="py-3.5 px-space-md font-semibold">Trạng thái</th>
                  <th className="py-3.5 px-space-md font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filteredRows.map((apt) => {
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
                        <p className="font-semibold text-on-surface">{apt.patientName}</p>
                        <p className="font-body-sm text-on-surface-variant tabular-nums">
                          {apt.patientCode} • {apt.patientPhone}
                        </p>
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
                              {spec?.name} •{' '}
                              <span className="font-semibold text-primary">
                                {room?.code}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-space-md tabular-nums">
                        <p className="font-semibold text-on-surface">
                          {apt.startTime} - {apt.endTime}
                        </p>
                        <p className="font-body-sm text-on-surface-variant">{formatDateVN(apt.date)}</p>
                      </td>
                      <td className="py-3.5 px-space-md">
                        {apt.queueNumber != null ? (
                          <span className="inline-flex items-center justify-center min-w-9 h-9 rounded-full bg-primary-fixed text-on-primary-fixed font-mono font-bold">
                            {apt.queueNumber}
                          </span>
                        ) : <span className="text-on-surface-variant">—</span>}
                      </td>
                      <td className="py-3.5 px-space-md">{renderStatusBadge(apt.status)}</td>
                      <td className="py-3.5 px-space-md text-right">
                        {apt.status === 'BOOKED' ? (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'ARRIVED')}
                            className="inline-flex items-center gap-1.5 px-space-md py-space-sm rounded-lg font-label-lg bg-primary text-on-primary hover:bg-primary-container transition-colors shadow-xs"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              how_to_reg
                            </span>
                            <span>Xác nhận đến</span>
                          </button>
                        ) : apt.status === 'ARRIVED' ? (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'COMPLETED')}
                            className="inline-flex items-center gap-1.5 px-space-md py-space-sm rounded-lg font-label-lg bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant transition-colors shadow-xs"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              task_alt
                            </span>
                            <span>Hoàn thành khám</span>
                          </button>
                        ) : apt.status === 'COMPLETED' ? (
                          <span className="inline-flex items-center gap-1 font-label-md text-on-surface-variant">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              check_circle
                            </span>
                            <span>Đã hoàn tất</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-label-md text-error">
                            <span className="material-symbols-outlined text-[18px]">
                              cancel
                            </span>
                            <span>Đã hủy</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
