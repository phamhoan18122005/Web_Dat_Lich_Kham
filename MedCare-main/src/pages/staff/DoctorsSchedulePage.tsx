import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { TODAY_DATE } from '../../data/seedData';
import {
  addMinutesToTime,
  DEFAULT_SLOT_CAPACITY,
  FIXED_SLOT_DURATION_MINUTES,
  MAX_SLOT_CAPACITY,
} from '../../services/scheduleRules';
import { ActiveStatus, Doctor } from '../../types/clinic';

export const DoctorsSchedulePage: React.FC = () => {
  const {
    doctors,
    specialties,
    rooms,
    slots,
    conflictingSlotIds,
    upsertDoctor,
    createSlot,
    deleteSlot,
    navigate,
    showToast,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<'doctors' | 'schedule'>('doctors');
  const [searchQuery, setSearchQuery] = useState('');
  const [specFilter, setSpecFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ActiveStatus>('ALL');

  // Doctor Modal State
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [docCode, setDocCode] = useState('');
  const [docName, setDocName] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docSpecId, setDocSpecId] = useState(specialties[0]?.id || '');
  const [docRoomId, setDocRoomId] = useState(rooms[0]?.id || '');
  const [docStatus, setDocStatus] = useState<ActiveStatus>('ACTIVE');

  // Inline Schedule Form (cố định 30 phút, tối đa 3 bệnh nhân)
  const [slotDocId, setSlotDocId] = useState(doctors[0]?.id || '');
  const [slotDate, setSlotDate] = useState(TODAY_DATE);
  const [slotCapacity, setSlotCapacity] = useState(DEFAULT_SLOT_CAPACITY);
  const [slotStart, setSlotStart] = useState('08:30');
  const slotEnd = addMinutesToTime(slotStart, FIXED_SLOT_DURATION_MINUTES);
  const [slotError, setSlotError] = useState('');

  const activeDoctorsCount = doctors.filter((d) => d.status === 'ACTIVE').length;
  const openSlotsCount = slots.filter((s) => s.status === 'OPEN').length;
  const conflictCount = conflictingSlotIds.size;

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((d) => {
      if (specFilter !== 'all' && d.specialtyId !== specFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.fullName.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q)
      );
    });
  }, [doctors, specFilter, statusFilter, searchQuery]);

  const openAddDoctor = () => {
    setEditingDoctor(null);
    setDocCode(`BS0${doctors.length + 25}`);
    setDocName('');
    setDocTitle('Bác sĩ chuyên khoa');
    setDocSpecId(specialties[0]?.id || '');
    setDocRoomId(rooms[0]?.id || '');
    setDocStatus('ACTIVE');
    setDoctorModalOpen(true);
  };

  const openEditDoctor = (doc: Doctor) => {
    setEditingDoctor(doc);
    setDocCode(doc.code);
    setDocName(doc.fullName);
    setDocTitle(doc.title);
    setDocSpecId(doc.specialtyId);
    setDocRoomId(doc.roomId);
    setDocStatus(doc.status);
    setDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await upsertDoctor({
      id: editingDoctor?.id,
      code: docCode,
      fullName: docName,
      title: docTitle,
      specialtyId: docSpecId,
      roomId: docRoomId,
      experience: editingDoctor?.experience || '10 năm kinh nghiệm',
      status: docStatus,
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể lưu thông tin bác sĩ.', 'error');
      return;
    }
    setDoctorModalOpen(false);
  };

  const handleCreateScheduleSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSlotError('');
    const res = await createSlot({
      doctorId: slotDocId,
      date: slotDate,
      startTime: slotStart,
      endTime: slotEnd,
      capacity: slotCapacity,
    });
    if (!res.ok) {
      setSlotError(res.error || 'Không thể tạo khung giờ.');
      showToast(res.error || 'Không thể tạo khung giờ.', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Top Banner + Conflict Warning */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div>
            <span className="font-label-sm uppercase tracking-wider text-primary font-semibold">
              Điều hành nhân sự &amp; Ca khám
            </span>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
              Quản lý Bác sĩ &amp; Lập lịch làm việc
            </h1>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 font-label-md font-semibold self-start lg:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            <span>Tự động rà soát trùng lịch: Đang bật</span>
          </div>
        </div>

        {conflictCount > 0 && (
          <div className="p-space-md rounded-xl bg-tertiary-fixed/40 border border-tertiary-container/30 flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-tertiary mt-0.5">warning</span>
              <div>
                <p className="font-title-md text-on-tertiary-fixed font-bold">
                  Phát hiện {conflictCount} khung giờ đang bị trùng ca trực của cùng một bác sĩ
                </p>
                <p className="font-body-sm text-on-surface-variant">
                  Cần xử lý tại màn hình Khung khám chi tiết để đảm bảo không trùng giờ tiếp nhận.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('slot-management')}
              className="px-3.5 py-2 rounded-lg bg-tertiary-container text-on-tertiary font-label-md font-semibold hover:opacity-90 shrink-0"
            >
              Xem chi tiết trùng ca
            </button>
          </div>
        )}

        {/* Segmented Tabs */}
        <div className="inline-flex p-1 rounded-xl bg-surface-container-low self-start">
          <button
            type="button"
            onClick={() => setActiveTab('doctors')}
            className={`px-space-md py-2 rounded-lg font-label-lg transition-all ${
              activeTab === 'doctors'
                ? 'bg-primary text-on-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Danh mục Bác sĩ &amp; Chuyên khoa
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-space-md py-2 rounded-lg font-label-lg transition-all ${
              activeTab === 'schedule'
                ? 'bg-primary text-on-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Lập lịch làm việc (Khung giờ)
          </button>
        </div>
      </section>

      {/* 3 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label-md text-on-surface-variant">Bác sĩ hoạt động</span>
            <p className="font-headline-lg text-primary font-bold tabular-nums">
              {activeDoctorsCount}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-primary-fixed/40 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined">stethoscope</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label-md text-on-surface-variant">Khung giờ đang mở</span>
            <p className="font-headline-lg text-secondary font-bold tabular-nums">
              {openSlotsCount}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-secondary-fixed/50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined">event_available</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label-md text-on-surface-variant">Cảnh báo trùng lịch</span>
            <p className="font-headline-lg text-tertiary font-bold tabular-nums">
              {conflictCount}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-tertiary-fixed/60 text-tertiary flex items-center justify-center">
            <span className="material-symbols-outlined">crisis_alert</span>
          </div>
        </div>
      </section>

      {activeTab === 'doctors' ? (
        <>
          {/* Filter & Actions Toolbar */}
          <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-space-sm">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-space-sm flex-1">
              <div className="relative flex-1 max-w-xs">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                  search
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã BS, họ tên..."
                  className="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <select
                value={specFilter}
                onChange={(e) => setSpecFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm"
              >
                <option value="all">Tất cả chuyên khoa</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ActiveStatus)}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">ACTIVE (Đang làm việc)</option>
                <option value="INACTIVE">INACTIVE (Tạm nghỉ)</option>
              </select>
            </div>

            <div className="flex items-center gap-space-sm flex-wrap">
              <button
                type="button"
                onClick={() => navigate('specialties-rooms')}
                className="px-3.5 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md font-semibold flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[18px]">domain</span>
                <span>Quản lý chuyên khoa</span>
              </button>
              <button
                type="button"
                onClick={openAddDoctor}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold flex items-center gap-1.5 shadow-sm"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                <span>Thêm bác sĩ</span>
              </button>
            </div>
          </section>

          {/* Doctors Table */}
          <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left font-body-md text-body-md">
                <thead className="bg-surface-container-low text-on-surface-variant font-label-md uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-space-md font-semibold">Mã BS</th>
                    <th className="py-3.5 px-space-md font-semibold">Bác sĩ</th>
                    <th className="py-3.5 px-space-md font-semibold">Chuyên khoa</th>
                    <th className="py-3.5 px-space-md font-semibold">Phòng khám</th>
                    <th className="py-3.5 px-space-md font-semibold">Trạng thái</th>
                    <th className="py-3.5 px-space-md font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-low">
                  {filteredDoctors.map((doc) => {
                    const spec = specialties.find((s) => s.id === doc.specialtyId);
                    const room = rooms.find((r) => r.id === doc.roomId);
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-surface-container-low/50 transition-colors"
                      >
                        <td className="py-3.5 px-space-md font-mono font-bold text-primary">
                          {doc.code}
                        </td>
                        <td className="py-3.5 px-space-md">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={doc.avatarUrl}
                              name={doc.fullName}
                              sizeClass="w-10 h-10"
                            />
                            <div>
                              <p className="font-semibold text-on-surface">{doc.fullName}</p>
                              <p className="font-body-sm text-on-surface-variant">
                                {doc.title}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-space-md font-medium text-on-surface">
                          {spec?.name}
                        </td>
                        <td className="py-3.5 px-space-md">
                          <span className="px-2.5 py-1 rounded bg-secondary-fixed/50 text-on-secondary-fixed font-mono font-bold text-label-md">
                            {room?.code}
                          </span>
                        </td>
                        <td className="py-3.5 px-space-md">
                          {doc.status === 'ACTIVE' ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-label-sm font-bold">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm font-bold">
                              INACTIVE
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-space-md text-right">
                          <button
                            type="button"
                            onClick={() => openEditDoctor(doc)}
                            className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md font-semibold inline-flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                            <span>Sửa</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        /* Tab 2: Inline Schedule Creator + List */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <form
            onSubmit={handleCreateScheduleSlot}
            className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
          >
            <div>
              <h2 className="font-title-lg text-title-lg text-on-surface font-bold">
                Tạo khung giờ làm việc mới
              </h2>
              <p className="font-body-sm text-on-surface-variant mt-0.5">
                Chuẩn 30 phút/khung • Tối đa {MAX_SLOT_CAPACITY} bệnh nhân • Tự kiểm tra trùng giờ, thời gian đệm 15 phút &amp; thời điểm quá khứ.
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-label-md font-semibold text-on-surface">
                Bác sĩ phụ trách
              </label>
              <select
                value={slotDocId}
                onChange={(e) => {
                  setSlotDocId(e.target.value);
                  setSlotError('');
                }}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md"
              >
                {doctors
                  .filter((d) => d.status === 'ACTIVE')
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.code})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-space-sm">
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold text-on-surface">
                  Ngày làm việc
                </label>
                <input
                  type="date"
                  min={TODAY_DATE}
                  value={slotDate}
                  onChange={(e) => {
                    setSlotDate(e.target.value);
                    setSlotError('');
                  }}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold text-on-surface">
                  Sức chứa (1–{MAX_SLOT_CAPACITY})
                </label>
                <input
                  type="number"
                  min={1}
                  max={MAX_SLOT_CAPACITY}
                  value={slotCapacity}
                  onChange={(e) =>
                    setSlotCapacity(
                      Math.max(1, Math.min(MAX_SLOT_CAPACITY, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-space-sm">
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold text-on-surface">
                  Giờ bắt đầu
                </label>
                <input
                  type="time"
                  value={slotStart}
                  onChange={(e) => {
                    setSlotStart(e.target.value);
                    setSlotError('');
                  }}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold text-on-surface">
                  Giờ kết thúc (+30 phút)
                </label>
                <input
                  type="time"
                  readOnly
                  value={slotEnd}
                  className="h-10 px-3 rounded-lg bg-surface-container text-on-surface-variant font-body-md tabular-nums cursor-not-allowed"
                />
              </div>
            </div>

            {slotError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  crisis_alert
                </span>
                <span>{slotError}</span>
              </div>
            )}

            <button
              type="submit"
              className="h-11 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[20px]">add_circle</span>
              <span>Lưu khung giờ làm việc</span>
            </button>
          </form>

          <section className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title-lg text-title-lg text-on-surface font-bold">
                Danh sách khung giờ đã tạo ({slots.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('slot-management')}
                className="text-primary font-label-md font-semibold hover:underline"
              >
                Mở ma trận quản lý chi tiết →
              </button>
            </div>

            <div className="flex flex-col gap-space-sm max-h-[520px] overflow-y-auto pr-1">
              {slots.map((slot) => {
                const doc = doctors.find((d) => d.id === slot.doctorId);
                const room = rooms.find((r) => r.id === slot.roomId);
                const isConflict = conflictingSlotIds.has(slot.id);
                const pct = Math.min(
                  100,
                  Math.round((slot.bookedCount / Math.max(1, slot.capacity)) * 100)
                );

                return (
                  <div
                    key={slot.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm ${
                      isConflict
                        ? 'bg-tertiary-fixed/25 border-tertiary-container/50'
                        : 'bg-surface-container-low border-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-title-md font-bold text-on-surface tabular-nums">
                          {slot.startTime} - {slot.endTime}
                        </span>
                        <span className="text-body-sm text-on-surface-variant tabular-nums">
                          {slot.date}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono text-xs font-bold">
                          {room?.code}
                        </span>
                        {isConflict && (
                          <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-[11px] font-bold">
                            TRÙNG GIỜ
                          </span>
                        )}
                        {slot.pendingRescheduleRequestId && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                            Tạm ngừng • Chờ đổi lịch
                          </span>
                        )}
                        {slot.bookedCount >= slot.capacity && (
                          <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-bold">
                            ĐÃ ĐẦY
                          </span>
                        )}
                      </div>
                      <p className="font-body-sm text-on-surface mt-0.5 font-medium">
                        {doc?.fullName}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-surface-container-highest rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-error' : 'bg-primary'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-label-sm text-on-surface-variant tabular-nums">
                          {slot.bookedCount}/{slot.capacity} BN (Còn{' '}
                          {Math.max(0, slot.capacity - slot.bookedCount)})
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await deleteSlot(slot.id);
                        if (!res.ok) {
                          showToast(res.error || 'Không thể xóa khung giờ.', 'error');
                        }
                      }}
                      title="Xóa khung giờ"
                      className="self-end sm:self-center p-2 rounded-lg text-error hover:bg-error-container/50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Doctor Create/Edit Modal */}
      {doctorModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-space-lg py-space-md bg-surface-container-low flex items-center justify-between">
              <h3 className="font-title-lg text-title-lg font-bold text-on-surface">
                {editingDoctor ? 'Cập nhật hồ sơ Bác sĩ' : 'Thêm Bác sĩ mới'}
              </h3>
              <button
                type="button"
                onClick={() => setDoctorModalOpen(false)}
                className="p-1 rounded-full hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveDoctor} className="p-space-lg flex flex-col gap-space-md">
              <div className="grid grid-cols-3 gap-space-sm">
                <div className="col-span-1 flex flex-col gap-1">
                  <label className="font-label-md font-semibold">Mã BS *</label>
                  <input
                    type="text"
                    required
                    readOnly={Boolean(editingDoctor)}
                    value={docCode}
                    onChange={(e) => setDocCode(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low font-mono text-on-surface"
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1">
                  <label className="font-label-md font-semibold">Họ và tên *</label>
                  <input
                    type="text"
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="BS. CKI Nguyễn Văn B"
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold">Chức danh / Học vị</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface"
                />
              </div>

              <div className="grid grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md font-semibold">Chuyên khoa</label>
                  <select
                    value={docSpecId}
                    onChange={(e) => setDocSpecId(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface"
                  >
                    {specialties.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md font-semibold">Phòng khám</label>
                  <select
                    value={docRoomId}
                    onChange={(e) => setDocRoomId(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} - {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <span className="font-label-md font-semibold">Trạng thái làm việc</span>
                <select
                  value={docStatus}
                  onChange={(e) => setDocStatus(e.target.value as ActiveStatus)}
                  className="h-9 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-semibold"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-space-sm pt-2">
                <button
                  type="button"
                  onClick={() => setDoctorModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-surface-container-low text-on-surface font-label-lg"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-lg font-semibold"
                >
                  Lưu bác sĩ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
