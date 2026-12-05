import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import type { UserRole } from '../../src/types/clinic.js';
import { getPool, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError, requireAuth, signAuthToken } from '../middleware/auth.js';
import { mapAppRoleToDbRole, mapDbRoleToAppRole } from '../utils/mappers.js';
import { computeNextPrefixedCode } from '../utils/scheduleRules.js';

export const authRouter = Router();

const DEMO_USERNAME_ALIASES: Record<UserRole, Record<string, string>> = {
  PATIENT: {
    leminhtuan92: 'nguoidung01',
  },
  STAFF: {
    'letan.linh': 'nhanvien01',
    admin: 'nhanvien01',
  },
  DOCTOR: {
    'bs.nguyenvanan': 'bs01',
    'bs.lananh': 'bs02',
  },
};

async function resolveProfileForAccount(
  maTK: string,
  role: UserRole
): Promise<{ profileId: string; fullName: string }> {
  const pool = getPool();
  if (role === 'PATIENT') {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT \`MaND\`, \`Họ tên\` FROM \`người đặt lịch\` WHERE \`Mã Tài khoản\` = ? LIMIT 1`,
      [maTK]
    );
    if (rows.length === 0) throw new HttpError(404, 'Không tìm thấy hồ sơ người đặt lịch.');
    return { profileId: String(rows[0]['MaND']), fullName: String(rows[0]['Họ tên']) };
  }

  if (role === 'STAFF') {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT \`MaNV\`, \`Họ tên\` FROM \`nhân viên\` WHERE \`Mã Tài khoản\` = ? LIMIT 1`,
      [maTK]
    );
    if (rows.length === 0) throw new HttpError(404, 'Không tìm thấy hồ sơ nhân viên.');
    return { profileId: String(rows[0]['MaNV']), fullName: String(rows[0]['Họ tên']) };
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT b.\`MaBacsi\`, b.\`Họ tên\`
     FROM \`tai_khoan_bac_si\` tkbs
     JOIN \`bác sĩ\` b ON b.\`MaBacsi\` = tkbs.\`MaBacsi\`
     WHERE tkbs.\`Mã Tài khoản\` = ? LIMIT 1`,
    [maTK]
  );
  if (rows.length === 0) throw new HttpError(404, 'Không tìm thấy hồ sơ bác sĩ.');
  return { profileId: String(rows[0]['MaBacsi']), fullName: String(rows[0]['Họ tên']) };
}

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { role, username, password } = req.body as {
      role?: UserRole;
      username?: string;
      password?: string;
    };

    const cleanUser = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '').trim();
    if (!cleanUser || !rawPassword) {
      throw new HttpError(400, 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
    }

    const expectedRole: UserRole | undefined =
      role === 'STAFF' || role === 'DOCTOR' || role === 'PATIENT' ? role : undefined;
    if (role && !expectedRole) {
      throw new HttpError(400, 'Vai trò đăng nhập không hợp lệ.');
    }

    const pool = getPool();
    let [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM \`tài khoản\` WHERE LOWER(\`Tên đăng nhập\`) = ? LIMIT 1`,
      [cleanUser]
    );

    if (rows.length === 0 && env.allowDemoLogin) {
      const alias = Object.values(DEMO_USERNAME_ALIASES)
        .map((roleAliases) => roleAliases[cleanUser])
        .find(Boolean);
      if (alias) {
        [rows] = await pool.query<RowDataPacket[]>(
          `SELECT * FROM \`tài khoản\` WHERE LOWER(\`Tên đăng nhập\`) = ? LIMIT 1`,
          [alias]
        );
      }
    }

    if (rows.length === 0) {
      throw new HttpError(
        401,
        !expectedRole || expectedRole === 'PATIENT'
          ? 'Không tìm thấy tài khoản người bệnh (thử nguoidung01 hoặc leminhtuan92).'
          : expectedRole === 'DOCTOR'
            ? 'Không tìm thấy tài khoản bác sĩ (thử bs01 hoặc bs.nguyenvanan).'
            : 'Không tìm thấy tài khoản nhân viên (thử nhanvien01 hoặc letan.linh).'
      );
    }

    const account = rows[0];
    const actualRole = mapDbRoleToAppRole(String(account['Vai trò']));
    if (expectedRole && actualRole !== expectedRole) {
      throw new HttpError(
        403,
        `Tài khoản "${account['Tên đăng nhập']}" thuộc vai trò ${actualRole}, không khớp vai trò ${expectedRole} đã chọn.`
      );
    }

    const storedHash = String(account['Mật khẩu']);
    let passwordValid = false;
    if (storedHash === 'DEMO_HASH_NOT_FOR_LOGIN') {
      passwordValid = env.allowDemoLogin && rawPassword === '123456';
    } else if (storedHash.startsWith('$2')) {
      passwordValid = await bcrypt.compare(rawPassword, storedHash);
    } else {
      passwordValid = rawPassword === storedHash;
    }

    if (!passwordValid) {
      throw new HttpError(
        401,
        storedHash === 'DEMO_HASH_NOT_FOR_LOGIN'
          ? 'Mật khẩu không đúng (tài khoản mẫu dùng mật khẩu: 123456).'
          : 'Mật khẩu không chính xác.'
      );
    }

    const { profileId, fullName } = await resolveProfileForAccount(
      String(account['MaTK']),
      actualRole
    );

    const payload = {
      accountId: String(account['MaTK']),
      username: String(account['Tên đăng nhập']),
      role: actualRole,
      profileId,
      fullName,
    };

    const token = signAuthToken(payload);
    res.json({ ok: true, token, user: payload });
  })
);

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { fullName, birthYear, phone, email, username, password } = req.body as {
      fullName?: string;
      birthYear?: number;
      phone?: string;
      email?: string;
      username?: string;
      password?: string;
    };

    const cleanName = String(fullName || '').trim();
    const cleanPhone = String(phone || '').replace(/\s+/g, '');
    const cleanEmail = String(email || '').trim();
    const cleanUser = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    const parsedYear = Number(birthYear);

    if (!cleanName || !cleanUser || !rawPassword || !cleanPhone) {
      throw new HttpError(400, 'Vui lòng điền đầy đủ họ tên, SĐT, tên đăng nhập và mật khẩu.');
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2025) {
      throw new HttpError(400, 'Năm sinh không hợp lệ (1900 – 2025).');
    }
    if (!/^0\d{9}$/.test(cleanPhone)) {
      throw new HttpError(400, 'Số điện thoại phải gồm đúng 10 chữ số bắt đầu bằng 0.');
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new HttpError(400, 'Địa chỉ email không đúng định dạng.');
    }
    if (rawPassword.length < 4) {
      throw new HttpError(400, 'Mật khẩu cần ít nhất 4 ký tự.');
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const result = await withTransaction(async (conn) => {
      const [dup] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaTK\` FROM \`tài khoản\` WHERE LOWER(\`Tên đăng nhập\`) = ? FOR UPDATE`,
        [cleanUser]
      );
      if (dup.length > 0) {
        throw new HttpError(409, 'Tên đăng nhập này đã tồn tại trên hệ thống.');
      }

      const [tkRows] = await conn.query<RowDataPacket[]>(`SELECT \`MaTK\` FROM \`tài khoản\``);
      const [ndRows] = await conn.query<RowDataPacket[]>(`SELECT \`MaND\` FROM \`người đặt lịch\``);

      const newMaTK = computeNextPrefixedCode(
        tkRows.map((r) => String(r['MaTK'])),
        'TK',
        2,
        10
      );
      const newMaND = computeNextPrefixedCode(
        ndRows.map((r) => String(r['MaND'])),
        'ND',
        2,
        10
      );

      await conn.query(
        `INSERT INTO \`tài khoản\` (\`MaTK\`, \`Tên đăng nhập\`, \`Mật khẩu\`, \`Vai trò\`)
         VALUES (?, ?, ?, ?)`,
        [newMaTK, cleanUser, passwordHash, mapAppRoleToDbRole('PATIENT')]
      );

      await conn.query(
        `INSERT INTO \`người đặt lịch\` (\`MaND\`, \`Mã Tài khoản\`, \`Họ tên\`, \`Năm sinh\`, \`SĐT\`, \`Email\`)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [newMaND, newMaTK, cleanName, parsedYear, cleanPhone, cleanEmail || null]
      );

      return { newMaTK, newMaND };
    });

    const payload = {
      accountId: result.newMaTK,
      username: cleanUser,
      role: 'PATIENT' as const,
      profileId: result.newMaND,
      fullName: cleanName,
    };
    const token = signAuthToken(payload);

    res.status(201).json({ ok: true, token, user: payload });
  })
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { profileId, fullName } = await resolveProfileForAccount(user.accountId, user.role);
    res.json({
      ok: true,
      user: {
        ...user,
        profileId,
        fullName,
      },
    });
  })
);

authRouter.post(
  '/switch-role',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!env.allowDemoLogin) {
      throw new HttpError(403, 'Chức năng chuyển vai trò nhanh chỉ khả dụng ở chế độ Demo.');
    }
    const { role, doctorId } = req.body as { role?: UserRole; doctorId?: string };
    if (role !== 'PATIENT' && role !== 'STAFF' && role !== 'DOCTOR') {
      throw new HttpError(400, 'Vai trò không hợp lệ.');
    }

    const pool = getPool();
    let row: RowDataPacket | undefined;

    if (role === 'PATIENT') {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT tk.\`MaTK\`, tk.\`Tên đăng nhập\`, nd.\`MaND\` AS profileId, nd.\`Họ tên\` AS fullName
         FROM \`người đặt lịch\` nd
         JOIN \`tài khoản\` tk ON tk.\`MaTK\` = nd.\`Mã Tài khoản\`
         ORDER BY nd.\`MaND\` ASC LIMIT 1`
      );
      row = rows[0];
    } else if (role === 'STAFF') {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT tk.\`MaTK\`, tk.\`Tên đăng nhập\`, nv.\`MaNV\` AS profileId, nv.\`Họ tên\` AS fullName
         FROM \`nhân viên\` nv
         JOIN \`tài khoản\` tk ON tk.\`MaTK\` = nv.\`Mã Tài khoản\`
         ORDER BY nv.\`MaNV\` ASC LIMIT 1`
      );
      row = rows[0];
    } else {
      const whereDoc = doctorId ? 'WHERE b.`MaBacsi` = ?' : '';
      const params = doctorId ? [doctorId] : [];
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT tk.\`MaTK\`, tk.\`Tên đăng nhập\`, b.\`MaBacsi\` AS profileId, b.\`Họ tên\` AS fullName
         FROM \`tai_khoan_bac_si\` tkbs
         JOIN \`tài khoản\` tk ON tk.\`MaTK\` = tkbs.\`Mã Tài khoản\`
         JOIN \`bác sĩ\` b ON b.\`MaBacsi\` = tkbs.\`MaBacsi\`
         ${whereDoc}
         ORDER BY b.\`MaBacsi\` ASC LIMIT 1`,
        params
      );
      row = rows[0];
    }

    if (!row) {
      throw new HttpError(404, `Không tìm thấy tài khoản mẫu cho vai trò ${role}.`);
    }

    const payload = {
      accountId: String(row['MaTK']),
      username: String(row['Tên đăng nhập']),
      role,
      profileId: String(row.profileId),
      fullName: String(row.fullName),
    };
    const token = signAuthToken(payload);
    res.json({ ok: true, token, user: payload });
  })
);
