import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { ActiveStatus, Doctor } from '../../types/clinic';

/** Trang xem lich lam viec bac si danh cho nhan vien. */
export const DoctorsSchedulePage: React.FC = () => {
  const {
    doctors,
    specialties,
    rooms,
    upsertDoctor,
    navigate,
    showToast,
  } = useClinic();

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

  return (
    <div className="flex flex-col gap-space-lg">
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
        <span className="font-label-sm uppercase tracking-wider text-primary font-semibold">
          Điều hành nhân sự &amp; ca khám
        </span>
        <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5 break-words">
          Quản lý bác sĩ và lịch khám
        </h1>
      </section>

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
                <option value="ACTIVE">Đang làm việc</option>
                <option value="INACTIVE">Tạm nghỉ</option>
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
                              Đang làm việc
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm font-bold">
                              Tạm nghỉ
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
                  <option value="ACTIVE">Đang làm việc</option>
                  <option value="INACTIVE">Tạm nghỉ</option>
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
