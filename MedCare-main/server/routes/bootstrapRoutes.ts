import { Router } from 'express';
import { getPool } from '../config/db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import {
  fetchAppointments,
  fetchDoctorAccounts,
  fetchDoctors,
  fetchNotifications,
  fetchPatients,
  fetchRescheduleRequests,
  fetchRooms,
  fetchSlots,
  fetchSpecialties,
  fetchStaffList,
} from '../services/clinicDataService.js';

export const bootstrapRouter = Router();

// Doc du lieu du lieu khoi tao giao dien qua endpoint GET /clinic/bootstrap.
bootstrapRouter.get(
  '/clinic/bootstrap',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const pool = getPool();

    const [specialties, rooms, doctors, doctorAccounts, slots, staffList, notifications] =
      await Promise.all([
        fetchSpecialties(pool),
        fetchRooms(pool),
        fetchDoctors(pool),
        fetchDoctorAccounts(pool),
        fetchSlots(pool),
        fetchStaffList(pool),
        fetchNotifications(pool, user.role, user.role === 'DOCTOR' ? user.profileId : undefined),
      ]);

    const patients =
      user.role === 'PATIENT'
        ? await fetchPatients(pool, user.profileId)
        : await fetchPatients(pool);

    const appointments =
      user.role === 'PATIENT'
        ? await fetchAppointments(pool, { patientId: user.profileId })
        : user.role === 'DOCTOR'
          ? await fetchAppointments(pool, { doctorId: user.profileId })
          : await fetchAppointments(pool);

    const rescheduleRequests =
      user.role === 'PATIENT'
        ? []
        : user.role === 'DOCTOR'
          ? await fetchRescheduleRequests(pool, user.profileId)
          : await fetchRescheduleRequests(pool);

    res.json({
      ok: true,
      data: {
        user,
        patients,
        staffList,
        doctorAccounts,
        specialties,
        rooms,
        doctors,
        slots,
        appointments,
        rescheduleRequests,
        notifications,
      },
    });
  })
);

// Thay doi mot phan du lieu khoi tao giao dien qua endpoint PATCH /notifications/read-all.
bootstrapRouter.patch(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const pool = getPool();
    await pool.query(
      `UPDATE \`notifications\`
       SET \`isRead\` = 1
       WHERE (\`targetRole\` IS NULL OR \`targetRole\` = 'ALL' OR \`targetRole\` = ?)
         AND (? <> 'DOCTOR' OR \`targetDoctorId\` IS NULL OR \`targetDoctorId\` = ?)`,
      [user.role, user.role, user.role === 'DOCTOR' ? user.profileId : '']
    );
    res.json({ ok: true });
  })
);
