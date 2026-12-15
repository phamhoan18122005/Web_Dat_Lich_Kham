import React, { useMemo, useState } from 'react';
import { useClinic } from '../../context/ClinicContext';
import { ActiveStatus, ClinicRoom, Specialty } from '../../types/clinic';

/** Trang quan ly chuyen khoa va phong kham. */
export const SpecialtiesRoomsPage: React.FC = () => {
  const {
    specialties,
    rooms,
    upsertSpecialty,
    toggleSpecialtyStatus,
    upsertRoom,
    toggleRoomStatus,
    showToast,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<'departments' | 'rooms'>('departments');
  const [query, setQuery] = useState('');

  // Department Modal
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Specialty | null>(null);
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptActive, setDeptActive] = useState(true);

  // Room Modal
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<ClinicRoom | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomLocation, setRoomLocation] = useState('');
  const [roomActive, setRoomActive] = useState(true);

  const filteredSpecialties = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return specialties;
    return specialties.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }, [specialties, query]);

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
    );
  }, [rooms, query]);

  const openCreateModal = () => {
    if (activeTab === 'departments') {
      setEditingDept(null);
      setDeptCode(`CK0${specialties.length + 1}`);
      setDeptName('');
      setDeptDesc('');
      setDeptActive(true);
      setDeptModalOpen(true);
    } else {
      setEditingRoom(null);
      setRoomCode(`P.${105 + rooms.length}`);
      setRoomName('');
      setRoomLocation('');
      setRoomActive(true);
      setRoomModalOpen(true);
    }
  };

  const openEditDepartment = (dept: Specialty) => {
    setEditingDept(dept);
    setDeptCode(dept.code);
    setDeptName(dept.name);
    setDeptDesc(dept.description);
    setDeptActive(dept.status === 'ACTIVE');
    setDeptModalOpen(true);
  };

  const openEditRoom = (room: ClinicRoom) => {
    setEditingRoom(room);
    setRoomCode(room.code);
    setRoomName(room.name);
    setRoomLocation(room.location);
    setRoomActive(room.status === 'ACTIVE');
    setRoomModalOpen(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const status: ActiveStatus = deptActive ? 'ACTIVE' : 'INACTIVE';
    const res = await upsertSpecialty({
      id: editingDept?.id,
      code: deptCode,
      name: deptName,
      description: deptDesc,
      icon: editingDept?.icon || 'medical_services',
      status,
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể lưu chuyên khoa.', 'error');
      return;
    }
    setDeptModalOpen(false);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const status: ActiveStatus = roomActive ? 'ACTIVE' : 'INACTIVE';
    const res = await upsertRoom({
      id: editingRoom?.id,
      code: roomCode,
      name: roomName,
      location: roomLocation,
      status,
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể lưu phòng khám.', 'error');
      return;
    }
    setRoomModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Header + Stats */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <span className="font-label-sm uppercase tracking-wider text-primary font-semibold">
            Hạ tầng cơ sở y tế
          </span>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
            Quản lý danh mục chuyên khoa &amp; phòng khám
          </h1>
        </div>

        <div className="flex items-center gap-space-sm">
          <div className="bg-surface-container-lowest px-space-md py-space-sm rounded-xl shadow-2xs">
            <span className="font-label-sm text-on-surface-variant block">Chuyên khoa</span>
            <span className="font-headline-sm text-primary font-bold tabular-nums">
              {specialties.filter((s) => s.status === 'ACTIVE').length}/{specialties.length}
            </span>
          </div>
          <div className="bg-surface-container-lowest px-space-md py-space-sm rounded-xl shadow-2xs">
            <span className="font-label-sm text-on-surface-variant block">Phòng tiếp nhận</span>
            <span className="font-headline-sm text-secondary font-bold tabular-nums">
              {rooms.filter((r) => r.status === 'ACTIVE').length}/{rooms.length}
            </span>
          </div>
        </div>
      </section>

      {/* Tabs + Search + Contextual Add Button */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div className="inline-flex p-1 rounded-lg bg-surface-container-low self-start">
          <button
            type="button"
            onClick={() => setActiveTab('departments')}
            className={`px-space-md py-space-sm rounded-md font-label-lg transition-all flex items-center gap-space-xs ${
              activeTab === 'departments'
                ? 'bg-surface-container-lowest text-primary font-semibold shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">medical_services</span>
            <span>Quản lý chuyên khoa</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`px-space-md py-space-sm rounded-md font-label-lg transition-all flex items-center gap-space-xs ${
              activeTab === 'rooms'
                ? 'bg-surface-container-lowest text-secondary font-semibold shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">meeting_room</span>
            <span>Quản lý phòng khám</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-space-sm">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                activeTab === 'departments'
                  ? 'Tìm mã hoặc tên chuyên khoa...'
                  : 'Tìm mã phòng, vị trí tầng...'
              }
              className="h-10 pl-10 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary w-full sm:w-64"
            />
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className={`px-space-md py-2 rounded-lg font-label-lg font-semibold text-white shadow-sm flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'departments'
                ? 'bg-primary hover:bg-primary-container'
                : 'bg-secondary hover:bg-on-secondary-fixed-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>
              {activeTab === 'departments'
                ? 'Thêm chuyên khoa mới'
                : 'Thêm phòng khám mới'}
            </span>
          </button>
        </div>
      </section>

      {/* Tables */}
      {activeTab === 'departments' ? (
        <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body-md text-body-md">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-md uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-space-md font-semibold">Mã chuyên khoa</th>
                  <th className="py-3 px-space-md font-semibold">Tên chuyên khoa</th>
                  <th className="py-3 px-space-md font-semibold">Mô tả lâm sàng</th>
                  <th className="py-3 px-space-md font-semibold text-center">Trạng thái</th>
                  <th className="py-3 px-space-md font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filteredSpecialties.map((dept) => {
                  const isActive = dept.status === 'ACTIVE';
                  return (
                    <tr
                      key={dept.id}
                      className={`hover:bg-surface-container-low/60 transition-colors ${
                        !isActive ? 'opacity-80' : ''
                      }`}
                    >
                      <td className="py-3.5 px-space-md">
                        <span
                          className={`px-2.5 py-1 rounded font-mono text-label-md font-bold ${
                            isActive
                              ? 'bg-surface-container text-primary'
                              : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {dept.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-space-md">
                        <div className="flex items-center gap-space-sm">
                          <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-primary">
                            <span className="material-symbols-outlined text-body-lg">
                              {!dept.icon || dept.icon === 'orthopedics'
                                ? 'medical_services'
                                : dept.icon}
                            </span>
                          </div>
                          <span className="font-title-md font-semibold text-on-surface">
                            {dept.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-space-md max-w-md text-on-surface-variant font-body-sm">
                        {dept.description}
                      </td>
                      <td className="py-3.5 px-space-md text-center">
                        <div className="inline-flex items-center gap-2">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isActive}
                              onChange={() => toggleSpecialtyStatus(dept.id)}
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                          </label>
                          <span
                            className={`px-2 py-0.5 rounded text-label-sm font-semibold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-surface-container-highest text-on-surface-variant'
                            }`}
                          >
                            {isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-space-md text-right">
                        <button
                          type="button"
                          onClick={() => openEditDepartment(dept)}
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md font-semibold inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                          <span>Sửa</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-space-md py-space-sm bg-surface-container-low/40 text-on-surface-variant font-label-md">
            Hiển thị {filteredSpecialties.length} chuyên khoa
          </div>
        </section>
      ) : (
        <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body-md text-body-md">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-md uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-space-md font-semibold">Mã phòng</th>
                  <th className="py-3 px-space-md font-semibold">Tên phòng khám</th>
                  <th className="py-3 px-space-md font-semibold">Vị trí tầng / khu</th>
                  <th className="py-3 px-space-md font-semibold text-center">Trạng thái</th>
                  <th className="py-3 px-space-md font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filteredRooms.map((room) => {
                  const isActive = room.status === 'ACTIVE';
                  return (
                    <tr
                      key={room.id}
                      className="hover:bg-surface-container-low/60 transition-colors"
                    >
                      <td className="py-3.5 px-space-md">
                        <span
                          className={`px-2.5 py-1 rounded font-mono font-bold text-label-md ${
                            isActive
                              ? 'bg-secondary-fixed/50 text-on-secondary-fixed'
                              : 'bg-surface-container-high text-on-surface'
                          }`}
                        >
                          {room.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-space-md font-semibold text-on-surface">
                        {room.name}
                      </td>
                      <td className="py-3.5 px-space-md">
                        <span className="inline-flex items-center gap-1 text-on-surface font-medium text-body-sm">
                          <span className="material-symbols-outlined text-sm text-outline">
                            stairs
                          </span>
                          <span>{room.location}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-space-md text-center">
                        <div className="inline-flex items-center gap-2">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isActive}
                              onChange={() => toggleRoomStatus(room.id)}
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary" />
                          </label>
                          <span
                            className={`px-2.5 py-0.5 rounded text-label-sm font-semibold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-surface-container-highest text-on-surface-variant'
                            }`}
                          >
                            {isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-space-md text-right">
                        <button
                          type="button"
                          onClick={() => openEditRoom(room)}
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md font-semibold inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                          <span>Sửa</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-space-md py-space-sm bg-surface-container-low/40 text-on-surface-variant font-label-md">
            Hiển thị {filteredRooms.length} phòng khám
          </div>
        </section>
      )}

      {/* Modal: Create / Edit Department */}
      {deptModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-space-lg py-space-md bg-surface-container-low flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <span className="material-symbols-outlined text-primary text-headline-sm">
                  medical_services
                </span>
                <span className="font-title-lg font-bold text-on-surface">
                  {editingDept ? 'Chỉnh Sửa Chuyên Khoa' : 'Thêm Chuyên Khoa Mới'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDeptModalOpen(false)}
                className="p-1 rounded-full text-on-surface-variant hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form
              onSubmit={handleSaveDepartment}
              className="p-space-lg flex flex-col gap-space-md"
            >
              <div className="grid grid-cols-3 gap-space-md">
                <div className="col-span-1 flex flex-col gap-1.5">
                  <label className="font-label-md font-semibold text-on-surface">
                    Mã Chuyên Khoa *
                  </label>
                  <input
                    type="text"
                    required
                    readOnly={Boolean(editingDept)}
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-mono text-on-surface"
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1.5">
                  <label className="font-label-md font-semibold text-on-surface">
                    Tên Chuyên Khoa *
                  </label>
                  <input
                    type="text"
                    required
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    placeholder="Ví dụ: Răng Hàm Mặt"
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-on-surface"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md font-semibold text-on-surface">
                  Mô Tả Lâm Sàng
                </label>
                <textarea
                  rows={3}
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder="Nhập tóm tắt mô tả phạm vi chuyên môn lâm sàng..."
                  className="w-full bg-surface-container-low rounded-lg p-3 text-on-surface"
                />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <div>
                  <span className="font-label-md font-semibold text-on-surface block">
                    Trạng Thái Vận Hành
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    Kích hoạt trạng thái hoạt động để mở tiếp nhận
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deptActive}
                    onChange={(e) => setDeptActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>
              <div className="flex items-center justify-end gap-space-sm pt-space-xs">
                <button
                  type="button"
                  onClick={() => setDeptModalOpen(false)}
                  className="px-space-md py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-space-md py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-sm"
                >
                  Lưu Chuyên Khoa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Room */}
      {roomModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-space-lg py-space-md bg-surface-container-low flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <span className="material-symbols-outlined text-secondary text-headline-sm">
                  meeting_room
                </span>
                <span className="font-title-lg font-bold text-on-surface">
                  {editingRoom ? 'Cập Nhật Cấu Hình Phòng Khám' : 'Thêm Phòng Khám Mới'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="p-1 rounded-full text-on-surface-variant hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveRoom} className="p-space-lg flex flex-col gap-space-md">
              <div className="grid grid-cols-3 gap-space-md">
                <div className="col-span-1 flex flex-col gap-1.5">
                  <label className="font-label-md font-semibold text-on-surface">
                    Mã Phòng *
                  </label>
                  <input
                    type="text"
                    required
                    readOnly={Boolean(editingRoom)}
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 font-mono text-on-surface"
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1.5">
                  <label className="font-label-md font-semibold text-on-surface">
                    Tên Phòng Khám *
                  </label>
                  <input
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Ví dụ: Phòng Khám Nhi 2"
                    className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-on-surface"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md font-semibold text-on-surface">
                  Vị Trí Tầng / Khu
                </label>
                <input
                  type="text"
                  value={roomLocation}
                  onChange={(e) => setRoomLocation(e.target.value)}
                  placeholder="Ví dụ: Tầng 1 • Cánh Đông"
                  className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-on-surface"
                />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <div>
                  <span className="font-label-md font-semibold text-on-surface block">
                    Trạng Thái Hoạt Động
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    Đang hoạt động (sẵn sàng tiếp nhận) / Tạm ngưng
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomActive}
                    onChange={(e) => setRoomActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary" />
                </label>
              </div>
              <div className="flex items-center justify-end gap-space-sm pt-space-xs">
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(false)}
                  className="px-space-md py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-space-md py-2 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-lg font-semibold shadow-sm"
                >
                  Lưu Phòng Khám
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
