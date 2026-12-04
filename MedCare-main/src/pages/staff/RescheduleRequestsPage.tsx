import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { BACKEND_PHASE2_NOTES } from '../../docs/backendIntegrationNotes';
import { isSlotAvailableForBooking, timesOverlap } from '../../services/scheduleRules';
import {
  AffectedPatientResolution,
  RescheduleRequest,
  RescheduleRequestStatus,
} from '../../types/clinic';

function renderRequestBadge(status: RescheduleRequestStatus) {
  switch (status) {
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">hourglass_top</span>
          PENDING • Cần xử lý
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">task_alt</span>
          COMPLETED
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">cancel</span>
          REJECTED
        </span>
      );
  }
}

export const RescheduleRequestsPage: React.FC = () => {
  const {
    rescheduleRequests,
    doctors,
    specialties,
    rooms,
    slots,
    appointments,
    logPatientContactNote,
    resolveAffectedPatient,
    completeZeroPatientReschedule,
    rejectRescheduleRequest,
    showToast,
  } = useClinic();

  const [statusFilter, setStatusFilter] = useState<'ALL' | RescheduleRequestStatus>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [showTechNotes, setShowTechNotes] = useState(false);

  // Confirm Agreed Move Modal
  const [confirmMoveTarget, setConfirmMoveTarget] = useState<{
    req: RescheduleRequest;
    patient: AffectedPatientResolution;
  } | null>(null);

  // Choose Alternative Slot Modal
  const [altSlotTarget, setAltSlotTarget] = useState<{
    req: RescheduleRequest;
    patient: AffectedPatientResolution;
  } | null>(null);
  const [selectedAltSlotId, setSelectedAltSlotId] = useState('');

  // Confirm Cancel By Patient Request Modal
  const [confirmCancelTarget, setConfirmCancelTarget] = useState<{
    req: RescheduleRequest;
    patient: AffectedPatientResolution;
  } | null>(null);

  // Reject Request Modal
  const [rejectTarget, setRejectTarget] = useState<RescheduleRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const counts = useMemo(() => {
    const pendingReqs = rescheduleRequests.filter((r) => r.status === 'PENDING');
    const uncontactedPatients = pendingReqs.reduce(
      (acc, r) =>
        acc + r.affectedPatients.filter((p) => p.contactStatus === 'NOT_CONTACTED').length,
      0
    );
    return {
      pending: pendingReqs.length,
      uncontactedPatients,
      completed: rescheduleRequests.filter((r) => r.status === 'COMPLETED').length,
      rejected: rescheduleRequests.filter((r) => r.status === 'REJECTED').length,
    };
  }, [rescheduleRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rescheduleRequests
      .filter((r) => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (!q) return true;
        const doc = doctors.find((d) => d.id === r.doctorId);
        return (
          r.code.toLowerCase().includes(q) ||
          (doc?.fullName.toLowerCase().includes(q) ?? false) ||
          r.affectedPatients.some(
            (p) =>
              p.patientName.toLowerCase().includes(q) ||
              p.patientPhone.includes(q) ||
              p.appointmentCode.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [rescheduleRequests, statusFilter, searchQuery, doctors]);

  const alternativeSlots = useMemo(() => {
    if (!altSlotTarget) return [];
    const { req, patient } = altSlotTarget;
    const doctor = doctors.find((d) => d.id === req.doctorId);
    const patientOtherApts = appointments.filter(
      (a) =>
        a.id !== patient.appointmentId &&
        a.patientId === patient.patientId &&
        (a.status === 'BOOKED' || a.status === 'ARRIVED')
    );

    return slots
      .filter((s) => {
        if (s.id === req.sourceSlotId) return false;
        if (!isSlotAvailableForBooking(s)) return false;
        const sDoc = doctors.find((d) => d.id === s.doctorId);
        if (!sDoc || sDoc.status !== 'ACTIVE') return false;
        if (doctor && sDoc.specialtyId !== doctor.specialtyId) return false;
        const overlapsPatient = patientOtherApts.some(
          (a) => a.date === s.date && timesOverlap(a.startTime, a.endTime, s.startTime, s.endTime)
        );
        return !overlapsPatient;
      })
      .sort((a, b) => {
        const aSameDoc = a.doctorId === req.doctorId ? 0 : 1;
        const bSameDoc = b.doctorId === req.doctorId ? 0 : 1;
        if (aSameDoc !== bSameDoc) return aSameDoc - bSameDoc;
        return `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`);
      });
  }, [altSlotTarget, slots, doctors, appointments]);

  const handleConfirmAgreedMove = async () => {
    if (!confirmMoveTarget) return;
    const { req, patient } = confirmMoveTarget;
    const res = await resolveAffectedPatient({
      requestId: req.id,
      appointmentId: patient.appointmentId,
      decision: 'AGREED_MOVE',
      note: noteDrafts[patient.appointmentId] || '',
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể chuyển lịch bệnh nhân.', 'error');
      return;
    }
    setConfirmMoveTarget(null);
  };

  const handleConfirmAltSlot = async () => {
    if (!altSlotTarget || !selectedAltSlotId) {
      showToast('Vui lòng chọn một khung giờ thay thế còn chỗ.', 'error');
      return;
    }
    const { req, patient } = altSlotTarget;
    const res = await resolveAffectedPatient({
      requestId: req.id,
      appointmentId: patient.appointmentId,
      decision: 'DECLINED_OTHER_SLOT',
      targetSlotId: selectedAltSlotId,
      note: noteDrafts[patient.appointmentId] || '',
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể chuyển sang khung thay thế.', 'error');
      return;
    }
    setAltSlotTarget(null);
    setSelectedAltSlotId('');
  };

  const handleConfirmCancelByPatient = async () => {
    if (!confirmCancelTarget) return;
    const { req, patient } = confirmCancelTarget;
    const res = await resolveAffectedPatient({
      requestId: req.id,
      appointmentId: patient.appointmentId,
      decision: 'CANCEL_REQUESTED',
      note: noteDrafts[patient.appointmentId] || '',
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể hủy lịch hẹn.', 'error');
      return;
    }
    setConfirmCancelTarget(null);
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const res = await rejectRescheduleRequest(rejectTarget.id, rejectReason);
    if (!res.ok) {
      showToast(res.error || 'Không thể từ chối yêu cầu.', 'error');
      return;
    }
    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Header Banner */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <span className="font-label-sm uppercase tracking-wider text-primary font-semibold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">
              notifications_active
            </span>
            Điều phối thay đổi lịch khám
          </span>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-1">
            Xử lý Yêu cầu Đổi lịch từ Bác sĩ
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Liên hệ trực tiếp từng bệnh nhân bị ảnh hưởng, chỉ chuyển lịch hoặc hủy khi bệnh nhân xác nhận, và lưu lại lịch sử xử lý.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTechNotes((v) => !v)}
          className="self-start lg:self-auto px-3.5 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md font-semibold flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">
            integration_instructions
          </span>
          <span>
            {showTechNotes ? 'Ẩn ghi chú API / CSDL' : 'Ghi chú API & CSDL (GĐ 2)'}
          </span>
        </button>
      </section>

      {showTechNotes && (
        <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-primary/20 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-title-md font-bold text-primary flex items-center gap-2">
              <span className="material-symbols-outlined">database</span>
              Ghi chú trường dữ liệu &amp; API mới cần bổ sung khi tích hợp Backend (Giai đoạn 2)
            </h2>
            <button
              type="button"
              onClick={() => setShowTechNotes(false)}
              className="text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {BACKEND_PHASE2_NOTES.map((item) => (
              <div
                key={item.name}
                className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1"
              >
                <span className="font-mono text-xs font-bold text-primary">
                  [{item.category}] {item.name}
                </span>
                <p className="font-body-sm text-on-surface-variant">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4 KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-on-surface-variant">Đang chờ xử lý (PENDING)</span>
          <p className="font-headline-lg text-tertiary font-bold tabular-nums mt-0.5">
            {counts.pending}
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-on-surface-variant">BN cần gọi điện liên hệ</span>
          <p className="font-headline-lg text-error font-bold tabular-nums mt-0.5">
            {counts.uncontactedPatients}
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-on-surface-variant">Đã hoàn tất (COMPLETED)</span>
          <p className="font-headline-lg text-emerald-700 font-bold tabular-nums mt-0.5">
            {counts.completed}
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-on-surface-variant">Đã từ chối (REJECTED)</span>
          <p className="font-headline-lg text-on-surface-variant font-bold tabular-nums mt-0.5">
            {counts.rejected}
          </p>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-space-sm">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'PENDING', label: `Chờ xử lý (${counts.pending})` },
              { id: 'COMPLETED', label: `Hoàn tất (${counts.completed})` },
              { id: 'REJECTED', label: `Từ chối (${counts.rejected})` },
              { id: 'ALL', label: `Tất cả (${rescheduleRequests.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-lg font-label-md font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã YC, tên BS, bệnh nhân, SĐT..."
            className="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </section>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[42px] text-outline">inbox</span>
          <p className="font-title-md text-on-surface">
            Không có yêu cầu đổi lịch nào trong mục này
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-space-lg">
          {filteredRequests.map((req) => {
            const doctor = doctors.find((d) => d.id === req.doctorId);
            const spec = specialties.find((s) => s.id === doctor?.specialtyId);
            const room = rooms.find((r) => r.id === req.roomId);
            const anyResolved = req.affectedPatients.some(
              (p) => p.contactStatus !== 'NOT_CONTACTED'
            );
            const resolvedCount = req.affectedPatients.filter(
              (p) => p.contactStatus !== 'NOT_CONTACTED'
            ).length;
            const proposedExistingSlot = slots.find(
              (s) =>
                s.id !== req.sourceSlotId &&
                s.doctorId === req.doctorId &&
                s.date === req.proposedDate &&
                s.startTime === req.proposedStartTime &&
                s.endTime === req.proposedEndTime
            );
            const proposedBooked = proposedExistingSlot?.bookedCount ?? 0;
            const proposedCap = proposedExistingSlot?.capacity ?? 3;

            return (
              <article
                key={req.id}
                className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-surface-container flex flex-col gap-space-md"
              >
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-sm pb-3 border-b border-surface-container-low">
                  <div className="flex items-center gap-space-md">
                    <Avatar
                      src={doctor?.avatarUrl}
                      name={doctor?.fullName || 'BS'}
                      sizeClass="w-12 h-12"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono font-bold text-label-md">
                          {req.code}
                        </span>
                        <h2 className="font-title-lg font-bold text-on-surface">
                          {doctor?.fullName}
                        </h2>
                        <span className="text-body-sm text-on-surface-variant">
                          ({spec?.name} • Phòng {room?.code})
                        </span>
                      </div>
                      <p className="font-body-sm text-on-surface-variant mt-0.5 tabular-nums">
                        Tạo lúc: {req.createdAt} • Cập nhật: {req.updatedAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {renderRequestBadge(req.status)}
                    {req.status === 'PENDING' && !anyResolved && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectReason('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-error-container hover:bg-error text-on-error-container hover:text-on-error font-label-md font-semibold transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                        <span>Từ chối yêu cầu</span>
                      </button>
                    )}
                    {req.status === 'PENDING' && req.affectedPatients.length === 0 && (
                      <button
                        type="button"
                        onClick={() => completeZeroPatientReschedule(req.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-label-md font-semibold flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">check</span>
                        <span>Hoàn tất áp dụng</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Slot Transition Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-stretch">
                  <div className="lg:col-span-4 p-3.5 rounded-xl bg-surface-container-low">
                    <span className="font-label-sm uppercase text-on-surface-variant font-bold block">
                      Khung cũ {req.status === 'PENDING' && '(Đang tạm ngừng nhận mới)'}
                    </span>
                    <p className="font-title-md font-bold text-on-surface tabular-nums mt-1">
                      {req.oldStartTime} - {req.oldEndTime}
                    </p>
                    <p className="font-body-sm text-on-surface-variant tabular-nums">
                      Ngày {req.oldDate}
                    </p>
                  </div>

                  <div className="lg:col-span-4 p-3.5 rounded-xl bg-primary-fixed/25 border border-primary/20">
                    <span className="font-label-sm uppercase text-primary font-bold block">
                      Thời gian đề xuất mới (30 phút)
                    </span>
                    <p className="font-title-md font-bold text-primary tabular-nums mt-1">
                      {req.proposedStartTime} - {req.proposedEndTime}
                    </p>
                    <p className="font-body-sm text-on-surface tabular-nums">
                      Ngày {req.proposedDate} • Chỗ hiện tại: {proposedBooked}/{proposedCap}
                    </p>
                  </div>

                  <div className="lg:col-span-4 p-3.5 rounded-xl bg-tertiary-fixed/30">
                    <span className="font-label-sm uppercase text-on-tertiary-fixed font-bold block">
                      Lý do bác sĩ đề xuất
                    </span>
                    <p className="font-body-sm text-on-surface mt-1">{req.reason}</p>
                    {req.rejectionReason && (
                      <p className="font-body-sm text-error font-semibold mt-1">
                        Lý do từ chối: {req.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Affected Patients Table */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="font-title-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[20px]">
                        groups
                      </span>
                      <span>
                        Danh sách bệnh nhân bị ảnh hưởng ({resolvedCount}/{req.affectedPatients.length} đã xử lý)
                      </span>
                    </h3>
                    {req.status === 'PENDING' && (
                      <span className="font-label-sm text-on-surface-variant">
                        Xử lý xong tất cả bệnh nhân sẽ tự động hoàn tất (COMPLETED)
                      </span>
                    )}
                  </div>

                  {req.affectedPatients.length === 0 ? (
                    <div className="p-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant">
                      Không có bệnh nhân nào bị ảnh hưởng ở khung giờ này.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {req.affectedPatients.map((p) => {
                        const isResolved = p.contactStatus !== 'NOT_CONTACTED';
                        const draft = noteDrafts[p.appointmentId] ?? p.contactNote ?? '';

                        return (
                          <div
                            key={p.appointmentId}
                            className={`p-space-md rounded-xl border flex flex-col gap-3 ${
                              isResolved
                                ? 'bg-surface-container-low/40 border-outline-variant/30'
                                : 'bg-surface-container-low border-primary/25'
                            }`}
                          >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono font-bold text-xs">
                                  {p.appointmentCode}
                                </span>
                                <div>
                                  <span className="font-title-md font-bold text-on-surface">
                                    {p.patientName}
                                  </span>
                                  <span className="text-body-sm text-on-surface-variant ml-2">
                                    ({p.patientCode})
                                  </span>
                                </div>
                                <a
                                  href={`tel:${p.patientPhone}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-fixed/40 text-on-primary-fixed font-mono text-xs font-bold tabular-nums hover:bg-primary-fixed"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    call
                                  </span>
                                  <span>{p.patientPhone}</span>
                                </a>
                              </div>

                              <div>
                                {p.contactStatus === 'NOT_CONTACTED' ? (
                                  <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm font-bold">
                                    Chưa liên hệ
                                  </span>
                                ) : p.contactStatus === 'AGREED_MOVE' ? (
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-label-sm font-bold">
                                    Đồng ý • {p.resolvedSlotSummary}
                                  </span>
                                ) : p.contactStatus === 'DECLINED_OTHER_SLOT' ? (
                                  <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm font-bold">
                                    Khung khác • {p.resolvedSlotSummary}
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm font-bold">
                                    Đã hủy theo yêu cầu
                                  </span>
                                )}
                              </div>
                            </div>

                            {req.status === 'PENDING' && !isResolved ? (
                              <div className="flex flex-col xl:flex-row xl:items-center gap-2 pt-2 border-t border-surface-container">
                                <div className="flex-1 flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={draft}
                                    onChange={(e) =>
                                      setNoteDrafts((prev) => ({
                                        ...prev,
                                        [p.appointmentId]: e.target.value,
                                      }))
                                    }
                                    placeholder="Ghi chú cuộc gọi (VD: Đã gọi lúc 08:45, BN xác nhận...)"
                                    className="flex-1 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      logPatientContactNote(req.id, p.appointmentId, draft)
                                    }
                                    className="h-9 px-3 rounded-lg bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/30 font-label-sm font-semibold text-on-surface whitespace-nowrap"
                                  >
                                    Lưu ghi chú
                                  </button>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmMoveTarget({ req, patient: p })}
                                    className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-label-md font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">
                                      check_circle
                                    </span>
                                    <span>Đồng ý chuyển khung đề xuất</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAltSlotTarget({ req, patient: p });
                                      setSelectedAltSlotId('');
                                    }}
                                    className="h-9 px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">
                                      swap_horiz
                                    </span>
                                    <span>Chọn khung khác</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelTarget({ req, patient: p })}
                                    className="h-9 px-3 rounded-lg bg-error-container hover:bg-error text-on-error-container hover:text-on-error font-label-md font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">
                                      event_busy
                                    </span>
                                    <span>Hủy lịch theo YC</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              (p.contactNote || p.updatedAt) && (
                                <p className="text-body-sm text-on-surface-variant">
                                  {p.contactNote && (
                                    <>
                                      <strong>Ghi chú:</strong> {p.contactNote}
                                    </>
                                  )}
                                  {p.updatedAt && (
                                    <span className="ml-2 text-xs text-outline">
                                      • Cập nhật {p.updatedAt} bởi {p.updatedBy}
                                    </span>
                                  )}
                                </p>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* History Timeline */}
                <div className="pt-2 border-t border-surface-container-low">
                  <span className="font-label-sm uppercase text-on-surface-variant font-semibold block mb-2">
                    Lịch sử xử lý yêu cầu ({req.history.length} sự kiện)
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {req.history.map((h) => (
                      <div key={h.id} className="text-body-sm flex items-start gap-2">
                        <span className="font-mono text-xs text-outline tabular-nums shrink-0 mt-0.5">
                          {h.timestamp}
                        </span>
                        <div>
                          <strong className="text-on-surface">{h.action}</strong>{' '}
                          <span className="text-on-surface-variant">({h.actorName}):</span>{' '}
                          <span className="text-on-surface-variant">{h.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirm Agreed Move Modal */}
      {confirmMoveTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl w-full max-w-md p-space-lg flex flex-col gap-space-md">
            <div className="flex items-center gap-2 text-emerald-800">
              <span className="material-symbols-outlined text-[26px]">check_circle</span>
              <h3 className="font-title-lg font-bold">
                Xác nhận chuyển sang khung đề xuất
              </h3>
            </div>
            <p className="font-body-md text-on-surface-variant">
              Xác nhận bệnh nhân <strong>{confirmMoveTarget.patient.patientName}</strong> (SĐT:{' '}
              <strong>{confirmMoveTarget.patient.patientPhone}</strong>, mã{' '}
              <strong>{confirmMoveTarget.patient.appointmentCode}</strong>) đã đồng ý chuyển từ{' '}
              <strong>
                {confirmMoveTarget.req.oldStartTime} - {confirmMoveTarget.req.oldEndTime} (
                {confirmMoveTarget.req.oldDate})
              </strong>{' '}
              sang khung mới{' '}
              <strong className="text-primary">
                {confirmMoveTarget.req.proposedStartTime} - {confirmMoveTarget.req.proposedEndTime} (
                {confirmMoveTarget.req.proposedDate})
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmMoveTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-md font-semibold"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleConfirmAgreedMove}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-label-md font-semibold"
              >
                Xác nhận chuyển lịch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alternative Slot Picker Modal */}
      {altSlotTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl w-full max-w-lg p-space-lg flex flex-col gap-space-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">swap_horiz</span>
                <h3 className="font-title-lg font-bold text-on-surface">
                  Chọn khung khám khác cho {altSlotTarget.patient.patientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAltSlotTarget(null)}
                className="p-1 rounded-full hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="font-body-sm text-on-surface-variant">
              Hiển thị các khung khám 30 phút còn chỗ thuộc chuyên khoa, chưa quá giờ và không trùng lịch cá nhân của bệnh nhân.
            </p>

            {alternativeSlots.length === 0 ? (
              <div className="p-4 rounded-xl bg-surface-container-low text-center text-body-sm text-on-surface-variant">
                Hiện không có khung thay thế phù hợp còn chỗ. Bạn có thể hủy lịch theo yêu cầu hoặc tạo thêm khung mới.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {alternativeSlots.map((slot) => {
                  const doc = doctors.find((d) => d.id === slot.doctorId);
                  const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                  const isSelected = selectedAltSlotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedAltSlotId(slot.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'bg-primary text-on-primary border-primary ring-2 ring-primary/30'
                          : 'bg-surface-container-low border-transparent hover:bg-surface-container-high text-on-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="font-title-md font-bold">
                          {slot.startTime} - {slot.endTime}
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          Còn {remaining}/{slot.capacity}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          isSelected ? 'text-primary-fixed' : 'text-on-surface-variant'
                        }`}
                      >
                        {slot.date} • {doc?.fullName}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAltSlotTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-md font-semibold"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!selectedAltSlotId}
                onClick={handleConfirmAltSlot}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md font-semibold disabled:opacity-50"
              >
                Xác nhận chuyển khung này
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Cancel By Request Modal */}
      {confirmCancelTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl w-full max-w-md p-space-lg flex flex-col gap-space-md">
            <div className="flex items-center gap-2 text-error">
              <span className="material-symbols-outlined text-[26px]">warning</span>
              <h3 className="font-title-lg font-bold text-on-surface">
                Xác nhận hủy lịch theo yêu cầu BN
              </h3>
            </div>
            <p className="font-body-md text-on-surface-variant">
              Bệnh nhân <strong>{confirmCancelTarget.patient.patientName}</strong> (SĐT{' '}
              <strong>{confirmCancelTarget.patient.patientPhone}</strong>) không đồng ý chuyển lịch và yêu cầu hủy mã{' '}
              <strong>{confirmCancelTarget.patient.appointmentCode}</strong>? Hệ thống sẽ cập nhật lại số chỗ còn nhận.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-md font-semibold"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelByPatient}
                className="px-4 py-2 rounded-lg bg-error text-on-error font-label-md font-semibold"
              >
                Xác nhận hủy lịch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Request Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-surface-container-lowest rounded-xl shadow-2xl w-full max-w-md p-space-lg flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-error">
                <span className="material-symbols-outlined">cancel</span>
                <h3 className="font-title-lg font-bold text-on-surface">
                  Từ chối yêu cầu {rejectTarget.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 rounded-full hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="font-body-sm text-on-surface-variant">
              Khi từ chối, toàn bộ lịch hẹn hiện tại của bệnh nhân vẫn được giữ nguyên và khung khám gốc sẽ mở lại tiếp nhận bình thường.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="font-label-md font-semibold text-on-surface">
                Lý do từ chối *
              </label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do từ chối yêu cầu đổi lịch của bác sĩ..."
                className="p-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-md font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-error text-on-error font-label-md font-semibold"
              >
                Xác nhận từ chối
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
