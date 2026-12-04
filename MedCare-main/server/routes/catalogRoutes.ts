import { Router } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import type { ActiveStatus } from '../../src/types/clinic.js';
import { getPool, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import {
  fetchDoctors,
  fetchRooms,
  fetchSpecialties,
} from '../services/clinicDataService.js';
import { mapAppDoctorStatus } from '../utils/mappers.js';
import { computeNextPrefixedCode } from '../utils/scheduleRules.js';

export const catalogRouter = Router();

// ================= CHUYÊN KHOA =================

catalogRouter.get(
  '/specialties',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const specialties = await fetchSpecialties(getPool());
    res.json({ ok: true, specialties });
  })
);

catalogRouter.post(
  '/specialties',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const { code, name, description, icon, status } = req.body as {
      code?: string;
      name?: string;
      description?: string;
      icon?: string;
      status?: ActiveStatus;
    };
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(name || '').trim();
    if (!cleanCode || !cleanName) {
      throw new HttpError(400, 'Mã và tên chuyên khoa không được để trống.');
    }
    if (cleanCode.length > 10) {
      throw new HttpError(400, 'Mã chuyên khoa tối đa 10 ký tự.');
    }

    await withTransaction(async (conn) => {
      const [dup] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaChuyênKhoa\` FROM \`chuyênkhoa\` WHERE UPPER(\`MaChuyênKhoa\`) = ?`,
        [cleanCode]
      );
      if (dup.length > 0) {
        throw new HttpError(409, `Mã chuyên khoa ${cleanCode} đã tồn tại.`);
      }

      await conn.query(
        `INSERT INTO \`chuyênkhoa\` (\`MaChuyênKhoa\`, \`Tên chuyên khoa\`, \`Mô tả\`) VALUES (?, ?, ?)`,
        [
          cleanCode,
          cleanName,
          String(description || '').trim() || 'Chuyên khoa tiếp nhận khám và điều trị tại MedCare.',
        ]
      );
      await conn.query(
        `INSERT INTO \`chuyenkhoa_meta\` (\`MaChuyênKhoa\`, \`icon\`, \`status\`)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`icon\` = VALUES(\`icon\`), \`status\` = VALUES(\`status\`)`,
        [cleanCode, icon || 'medical_services', status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE']
      );
    });

    const specialties = await fetchSpecialties(getPool());
    res.status(201).json({ ok: true, specialties });
  })
);

catalogRouter.put(
  '/specialties/:id',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { name, description, icon, status } = req.body as {
      name?: string;
      description?: string;
      icon?: string;
      status?: ActiveStatus;
    };
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      throw new HttpError(400, 'Tên chuyên khoa không được để trống.');
    }

    await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaChuyênKhoa\` FROM \`chuyênkhoa\` WHERE \`MaChuyênKhoa\` = ?`,
        [id]
      );
      if (existing.length === 0) {
        throw new HttpError(404, 'Không tìm thấy chuyên khoa.');
      }

      await conn.query(
        `UPDATE \`chuyênkhoa\` SET \`Tên chuyên khoa\` = ?, \`Mô tả\` = ? WHERE \`MaChuyênKhoa\` = ?`,
        [cleanName, String(description || '').trim(), id]
      );
      await conn.query(
        `INSERT INTO \`chuyenkhoa_meta\` (\`MaChuyênKhoa\`, \`icon\`, \`status\`)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`icon\` = VALUES(\`icon\`), \`status\` = VALUES(\`status\`)`,
        [id, icon || 'medical_services', status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE']
      );
    });

    const specialties = await fetchSpecialties(getPool());
    res.json({ ok: true, specialties });
  })
);

catalogRouter.patch(
  '/specialties/:id/toggle-status',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const pool = getPool();

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.\`MaChuyênKhoa\`, COALESCE(m.\`status\`, 'ACTIVE') AS status
       FROM \`chuyênkhoa\` c
       LEFT JOIN \`chuyenkhoa_meta\` m ON m.\`MaChuyênKhoa\` = c.\`MaChuyênKhoa\`
       WHERE c.\`MaChuyênKhoa\` = ?`,
      [id]
    );
    if (rows.length === 0) {
      throw new HttpError(404, 'Không tìm thấy chuyên khoa.');
    }
    const nextStatus = rows[0].status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    await pool.query(
      `INSERT INTO \`chuyenkhoa_meta\` (\`MaChuyênKhoa\`, \`status\`)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`)`,
      [id, nextStatus]
    );

    const specialties = await fetchSpecialties(pool);
    res.json({ ok: true, status: nextStatus, specialties });
  })
);

// ================= PHÒNG KHÁM =================

catalogRouter.get(
  '/rooms',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const rooms = await fetchRooms(getPool());
    res.json({ ok: true, rooms });
  })
);

catalogRouter.post(
  '/rooms',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const { code, name, location, specialtyId, status } = req.body as {
      code?: string;
      name?: string;
      location?: string;
      specialtyId?: string;
      status?: ActiveStatus;
    };
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(name || '').trim();
    if (!cleanCode || !cleanName) {
      throw new HttpError(400, 'Mã và tên phòng khám không được để trống.');
    }
    if (cleanCode.length > 10) {
      throw new HttpError(400, 'Mã phòng khám tối đa 10 ký tự.');
    }

    await withTransaction(async (conn) => {
      const [dup] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaPK\` FROM \`phòng khám\` WHERE UPPER(\`MaPK\`) = ?`,
        [cleanCode]
      );
      if (dup.length > 0) {
        throw new HttpError(409, `Mã phòng ${cleanCode} đã tồn tại.`);
      }

      await conn.query(
        `INSERT INTO \`phòng khám\` (\`MaPK\`, \`Tên Phòng khám\`, \`Vị trí\`) VALUES (?, ?, ?)`,
        [cleanCode, cleanName, String(location || '').trim() || 'Tầng 1 • Khu Khám bệnh']
      );
      await conn.query(
        `INSERT INTO \`phongkham_meta\` (\`MaPK\`, \`specialtyId\`, \`status\`)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`specialtyId\` = VALUES(\`specialtyId\`), \`status\` = VALUES(\`status\`)`,
        [cleanCode, specialtyId || null, status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE']
      );
    });

    const rooms = await fetchRooms(getPool());
    res.status(201).json({ ok: true, rooms });
  })
);

catalogRouter.put(
  '/rooms/:id',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { name, location, specialtyId, status } = req.body as {
      name?: string;
      location?: string;
      specialtyId?: string;
      status?: ActiveStatus;
    };
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      throw new HttpError(400, 'Tên phòng khám không được để trống.');
    }

    await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaPK\` FROM \`phòng khám\` WHERE \`MaPK\` = ?`,
        [id]
      );
      if (existing.length === 0) {
        throw new HttpError(404, 'Không tìm thấy phòng khám.');
      }

      await conn.query(
        `UPDATE \`phòng khám\` SET \`Tên Phòng khám\` = ?, \`Vị trí\` = ? WHERE \`MaPK\` = ?`,
        [cleanName, String(location || '').trim() || 'Tầng 1', id]
      );
      await conn.query(
        `INSERT INTO \`phongkham_meta\` (\`MaPK\`, \`specialtyId\`, \`status\`)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE \`specialtyId\` = VALUES(\`specialtyId\`), \`status\` = VALUES(\`status\`)`,
        [id, specialtyId || null, status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE']
      );
    });

    const rooms = await fetchRooms(getPool());
    res.json({ ok: true, rooms });
  })
);

catalogRouter.patch(
  '/rooms/:id/toggle-status',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const pool = getPool();

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT p.\`MaPK\`, COALESCE(m.\`status\`, 'ACTIVE') AS status
       FROM \`phòng khám\` p
       LEFT JOIN \`phongkham_meta\` m ON m.\`MaPK\` = p.\`MaPK\`
       WHERE p.\`MaPK\` = ?`,
      [id]
    );
    if (rows.length === 0) {
      throw new HttpError(404, 'Không tìm thấy phòng khám.');
    }
    const nextStatus = rows[0].status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    await pool.query(
      `INSERT INTO \`phongkham_meta\` (\`MaPK\`, \`status\`)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`)`,
      [id, nextStatus]
    );

    const rooms = await fetchRooms(pool);
    res.json({ ok: true, status: nextStatus, rooms });
  })
);

// ================= BÁC SĨ =================

catalogRouter.get(
  '/doctors',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const doctors = await fetchDoctors(getPool());
    res.json({ ok: true, doctors });
  })
);

catalogRouter.post(
  '/doctors',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const {
      code,
      fullName,
      birthYear,
      title,
      specialtyId,
      roomId,
      experience,
      avatarUrl,
      status,
    } = req.body as {
      code?: string;
      fullName?: string;
      birthYear?: number;
      title?: string;
      specialtyId?: string;
      roomId?: string;
      experience?: string;
      avatarUrl?: string;
      status?: ActiveStatus;
    };

    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(fullName || '').trim();
    if (!cleanCode || !cleanName || !specialtyId || !roomId) {
      throw new HttpError(400, 'Vui lòng nhập đầy đủ mã bác sĩ, họ tên, chuyên khoa và phòng khám.');
    }
    if (cleanCode.length > 10) {
      throw new HttpError(400, 'Mã bác sĩ tối đa 10 ký tự.');
    }

    await withTransaction(async (conn) => {
      const [dup] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaBacsi\` FROM \`bác sĩ\` WHERE UPPER(\`MaBacsi\`) = ?`,
        [cleanCode]
      );
      if (dup.length > 0) {
        throw new HttpError(409, `Mã bác sĩ ${cleanCode} đã tồn tại.`);
      }

      await conn.query(
        `INSERT INTO \`bác sĩ\` (\`MaBacsi\`, \`MaChuyenKhoa\`, \`MãPK\`, \`Họ tên\`, \`Năm sinh\`, \`Trạng thái làm việc\`)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          cleanCode,
          specialtyId,
          roomId,
          cleanName,
          Number(birthYear) || 1985,
          mapAppDoctorStatus(status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'),
        ]
      );

      await conn.query(
        `INSERT INTO \`bacsi_meta\` (\`MaBacsi\`, \`title\`, \`experience\`, \`avatarUrl\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`title\` = VALUES(\`title\`), \`experience\` = VALUES(\`experience\`), \`avatarUrl\` = VALUES(\`avatarUrl\`)`,
        [
          cleanCode,
          String(title || '').trim() || 'Bác sĩ điều trị',
          String(experience || '').trim() || '10 năm kinh nghiệm',
          String(avatarUrl || '').trim(),
        ]
      );

      // Tạo tài khoản đăng nhập cho bác sĩ mới
      const [tkRows] = await conn.query<RowDataPacket[]>(`SELECT \`MaTK\` FROM \`tài khoản\``);
      const newMaTK = computeNextPrefixedCode(
        tkRows.map((r) => String(r['MaTK'])),
        'TK',
        2,
        10
      );
      const username = cleanCode.toLowerCase();
      await conn.query(
        `INSERT INTO \`tài khoản\` (\`MaTK\`, \`Tên đăng nhập\`, \`Mật khẩu\`, \`Vai trò\`)
         VALUES (?, ?, ?, 'BAC_SI')`,
        [newMaTK, username, env.allowDemoLogin ? 'DEMO_HASH_NOT_FOR_LOGIN' : '123456']
      );
      await conn.query(
        `INSERT INTO \`tai_khoan_bac_si\` (\`MaBacsi\`, \`Mã Tài khoản\`, \`roleTitle\`) VALUES (?, ?, ?)`,
        [cleanCode, newMaTK, String(title || '').trim() || 'Bác sĩ điều trị']
      );
    });

    const doctors = await fetchDoctors(getPool());
    res.status(201).json({ ok: true, doctors });
  })
);

catalogRouter.put(
  '/doctors/:id',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const {
      fullName,
      birthYear,
      title,
      specialtyId,
      roomId,
      experience,
      avatarUrl,
      status,
    } = req.body as {
      fullName?: string;
      birthYear?: number;
      title?: string;
      specialtyId?: string;
      roomId?: string;
      experience?: string;
      avatarUrl?: string;
      status?: ActiveStatus;
    };

    const cleanName = String(fullName || '').trim();
    if (!cleanName || !specialtyId || !roomId) {
      throw new HttpError(400, 'Họ tên, chuyên khoa và phòng khám không được để trống.');
    }

    await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaBacsi\`, \`Năm sinh\` FROM \`bác sĩ\` WHERE \`MaBacsi\` = ?`,
        [id]
      );
      if (existing.length === 0) {
        throw new HttpError(404, 'Không tìm thấy bác sĩ.');
      }

      await conn.query(
        `UPDATE \`bác sĩ\`
         SET \`MaChuyenKhoa\` = ?, \`MãPK\` = ?, \`Họ tên\` = ?, \`Năm sinh\` = ?, \`Trạng thái làm việc\` = ?
         WHERE \`MaBacsi\` = ?`,
        [
          specialtyId,
          roomId,
          cleanName,
          Number(birthYear) || Number(existing[0]['Năm sinh']),
          mapAppDoctorStatus(status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'),
          id,
        ]
      );

      await conn.query(
        `INSERT INTO \`bacsi_meta\` (\`MaBacsi\`, \`title\`, \`experience\`, \`avatarUrl\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`title\` = VALUES(\`title\`), \`experience\` = VALUES(\`experience\`), \`avatarUrl\` = VALUES(\`avatarUrl\`)`,
        [
          id,
          String(title || '').trim() || 'Bác sĩ điều trị',
          String(experience || '').trim() || '10 năm kinh nghiệm',
          String(avatarUrl || '').trim(),
        ]
      );
    });

    const doctors = await fetchDoctors(getPool());
    res.json({ ok: true, doctors });
  })
);
