import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../app.js';
import { signAuthToken } from '../middleware/auth.js';
import {
  mapAppAppointmentStatusToDb,
  mapDbAppointmentStatus,
  mapDbDoctorStatus,
  mapDbRoleToAppRole,
  mapSlotRow,
} from '../utils/mappers.js';
import {
  buildAutoSlotsPreview,
  computeNextPrefixedCode,
  decodeSlotId,
  encodeSlotId,
  findDoctorBufferViolation,
  findDoctorOverlapSlot,
  validateCapacityBound,
  validateFixedDuration30,
} from '../utils/scheduleRules.js';

test('Slot composite ID encode/decode respects varchar(10) bounds', () => {
  const encoded = encodeSlotId('K01', 'BS01');
  assert.equal(encoded, 'K01__BS01');
  assert.deepEqual(decodeSlotId(encoded), { maKhung: 'K01', maBacsi: 'BS01' });
  assert.equal(decodeSlotId('invalid-id'), null);
  assert.equal(decodeSlotId('TOOLONG12345__BS01'), null);
});

test('computeNextPrefixedCode increments numeric suffix safely within maxLen', () => {
  assert.equal(computeNextPrefixedCode(['TK01', 'TK20', 'TK40'], 'TK', 2, 10), 'TK41');
  assert.equal(computeNextPrefixedCode(['K01', 'K02'], 'K', 2, 10), 'K03');
  assert.equal(computeNextPrefixedCode([], 'LH', 2, 36), 'LH01');
});

test('validateFixedDuration30 and validateCapacityBound enforce clinic rules', () => {
  assert.equal(validateFixedDuration30('08:00', '08:30').ok, true);
  assert.equal(validateFixedDuration30('08:00', '09:00').ok, false);
  assert.equal(validateFixedDuration30('09:00', '08:30').ok, false);

  assert.equal(validateCapacityBound(3, 0).ok, true);
  assert.equal(validateCapacityBound(4, 0).ok, false);
  assert.equal(validateCapacityBound(1, 2).ok, false);
});

test('Overlap and buffer detection catch conflicts accurately', () => {
  const slots = [
    { id: 'K01__BS01', doctorId: 'BS01', date: '2026-12-20', startTime: '08:00', endTime: '08:30' },
  ];
  assert.ok(findDoctorOverlapSlot(slots, 'BS01', '2026-12-20', '08:15', '08:45'));
  assert.equal(findDoctorOverlapSlot(slots, 'BS01', '2026-12-20', '08:30', '09:00'), null);

  const buf = findDoctorBufferViolation(slots, 'BS01', '2026-12-20', '08:40', '09:10', 15);
  assert.ok(buf);
  assert.equal(buf.actualGap, 10);
  assert.equal(
    findDoctorBufferViolation(slots, 'BS01', '2026-12-20', '08:45', '09:15', 15),
    null
  );
});

test('buildAutoSlotsPreview generates 30-min slots with buffer spacing', () => {
  const preview = buildAutoSlotsPreview({
    slots: [],
    doctorId: 'BS01',
    date: '2026-12-20',
    windowStart: '08:00',
    windowEnd: '10:00',
    bufferMinutes: 15,
    now: new Date('2026-12-03T07:00:00'),
  });
  assert.equal(preview.validCount, 3);
  assert.deepEqual(
    preview.items.map((i) => `${i.startTime}-${i.endTime}`),
    ['08:00-08:30', '08:45-09:15', '09:30-10:00']
  );
});

test('Database row mappers translate Vietnamese enums and columns cleanly', () => {
  assert.equal(mapDbRoleToAppRole('NGUOI_DAT_LICH'), 'PATIENT');
  assert.equal(mapDbRoleToAppRole('NHAN_VIEN'), 'STAFF');
  assert.equal(mapDbRoleToAppRole('BAC_SI'), 'DOCTOR');

  assert.equal(mapDbDoctorStatus('DANG_LAM_VIEC'), 'ACTIVE');
  assert.equal(mapDbDoctorStatus('TAM_NGHI'), 'INACTIVE');

  assert.equal(mapDbAppointmentStatus('DA_DAT'), 'BOOKED');
  assert.equal(mapDbAppointmentStatus('DA_DEN'), 'ARRIVED');
  assert.equal(mapDbAppointmentStatus('HOAN_THANH'), 'COMPLETED');
  assert.equal(mapDbAppointmentStatus('DA_HUY'), 'CANCELLED');
  assert.equal(mapDbAppointmentStatus('VANG_MAT'), 'CANCELLED');
  assert.equal(mapAppAppointmentStatusToDb('ARRIVED'), 'DA_DEN');

  const slot = mapSlotRow({
    MaKhung: 'K01',
    MãBacsi: 'BS01',
    MãPK: 'PK01',
    'Ngày khám': '2026-12-20',
    'Giờ bắt đầu': '08:00:00',
    'Giờ kết thúc': '08:30:00',
    'Số lượt nhận': 3,
    'Số lượt đã nhận': 1,
    slotStatus: null,
    bufferMinutes: null,
    pendingRescheduleRequestId: null,
  } as never);
  assert.equal(slot.id, 'K01__BS01');
  assert.equal(slot.startTime, '08:00');
  assert.equal(slot.status, 'OPEN');
  assert.equal(slot.bufferMinutes, 15);
});

test('Express app enforces JWT auth and role-based access control', async () => {
  const app = createApp();
  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Unauthenticated request to protected endpoint -> 401
    const unauthRes = await fetch(`${baseUrl}/api/clinic/bootstrap`);
    assert.equal(unauthRes.status, 401);

    // Patient trying to call STAFF endpoint -> 403
    const patientToken = signAuthToken({
      accountId: 'TK01',
      username: 'nguoidung01',
      role: 'PATIENT',
      profileId: 'ND01',
      fullName: 'Nguyễn Văn An',
    });
    const forbiddenRes = await fetch(`${baseUrl}/api/slots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientToken}`,
      },
      body: JSON.stringify({ doctorId: 'BS01', date: '2026-12-20', startTime: '08:00' }),
    });
    assert.equal(forbiddenRes.status, 403);

    // Doctor trying to call STAFF reschedule reject endpoint -> 403
    const doctorToken = signAuthToken({
      accountId: 'TK41',
      username: 'bs01',
      role: 'DOCTOR',
      profileId: 'BS01',
      fullName: 'Trần Thanh Nga',
    });
    const docForbidden = await fetch(`${baseUrl}/api/staff/reschedule-requests/req-1/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`,
      },
      body: JSON.stringify({ rejectionReason: 'Test' }),
    });
    assert.equal(docForbidden.status, 403);
  } finally {
    server.close();
  }
});
