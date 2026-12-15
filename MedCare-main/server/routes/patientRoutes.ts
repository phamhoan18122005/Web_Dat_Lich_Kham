import { Router } from 'express';
import { getPool } from '../config/db.js';
import { asyncHandler, HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { fetchPatients } from '../services/clinicDataService.js';

export const patientRouter = Router();

// Cap nhat ho so benh nhan qua endpoint PUT /patients/me.
patientRouter.put(
  '/patients/me',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { fullName, birthYear, phone, email } = req.body as {
      fullName?: string;
      birthYear?: number;
      phone?: string;
      email?: string;
    };

    const cleanName = String(fullName || '').trim();
    const cleanPhone = String(phone || '').replace(/\s+/g, '');
    const cleanEmail = String(email || '').trim();
    const year = Number(birthYear);

    if (!cleanName) {
      throw new HttpError(400, 'Họ và tên không được để trống.');
    }
    if (!Number.isInteger(year) || year < 1900 || year > 2025) {
      throw new HttpError(400, 'Năm sinh phải nằm trong khoảng 1900 – 2025.');
    }
    if (!/^0\d{9}$/.test(cleanPhone)) {
      throw new HttpError(400, 'Số điện thoại phải gồm đúng 10 chữ số bắt đầu bằng 0.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new HttpError(400, 'Địa chỉ email không đúng định dạng.');
    }

    const pool = getPool();
    await pool.query(
      `UPDATE \`người đặt lịch\`
       SET \`Họ tên\` = ?, \`Năm sinh\` = ?, \`SĐT\` = ?, \`Email\` = ?
       WHERE \`MaND\` = ?`,
      [cleanName, year, cleanPhone, cleanEmail, user.profileId]
    );

    const [patient] = await fetchPatients(pool, user.profileId);
    res.json({ ok: true, patient });
  })
);
