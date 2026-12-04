import { RowDataPacket } from 'mysql2/promise';
import { getPool } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Đảm bảo các bảng mở rộng (Phase 2) tồn tại trên CSDL `quanlydatlichkham_thuctheyeu`
 * mà không ảnh hưởng tới 8 bảng gốc hay 2 VIEW gốc.
 */
export async function ensureExtensionSchema(): Promise<void> {
  const pool = getPool();

  // 1. Kiểm tra cột `Vai trò` của bảng `tài khoản` xem đã có 'BAC_SI' chưa
  const [colRows] = await pool.query<RowDataPacket[]>(
    `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'tài khoản' AND COLUMN_NAME = 'Vai trò'`,
    [env.db.database]
  );

  if (colRows.length > 0) {
    const colType = String(colRows[0].COLUMN_TYPE || '');
    if (!colType.includes('BAC_SI')) {
      await pool.query(
        `ALTER TABLE \`tài khoản\`
         MODIFY COLUMN \`Vai trò\` ENUM('NGUOI_DAT_LICH','NHAN_VIEN','BAC_SI')
         COLLATE utf8mb4_unicode_ci NOT NULL`
      );
    }
  }

  // 2. Tạo các bảng mở rộng nếu chưa tồn tại
  await pool.query(`
    CREATE TABLE IF NOT EXISTS \`tai_khoan_bac_si\` (
      \`MaBacsi\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`Mã Tài khoản\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`roleTitle\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Bác sĩ điều trị',
      PRIMARY KEY (\`MaBacsi\`),
      UNIQUE KEY \`uq_tkbs_matk\` (\`Mã Tài khoản\`),
      CONSTRAINT \`fk_tkbs_bacsi\` FOREIGN KEY (\`MaBacsi\`) REFERENCES \`bác sĩ\` (\`MaBacsi\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_tkbs_taikhoan\` FOREIGN KEY (\`Mã Tài khoản\`) REFERENCES \`tài khoản\` (\`MaTK\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`chuyenkhoa_meta\` (
      \`MaChuyênKhoa\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`icon\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'medical_services',
      \`status\` ENUM('ACTIVE', 'INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
      PRIMARY KEY (\`MaChuyênKhoa\`),
      CONSTRAINT \`fk_ckmeta_ck\` FOREIGN KEY (\`MaChuyênKhoa\`) REFERENCES \`chuyênkhoa\` (\`MaChuyênKhoa\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`phongkham_meta\` (
      \`MaPK\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`specialtyId\` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`status\` ENUM('ACTIVE', 'INACTIVE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
      PRIMARY KEY (\`MaPK\`),
      CONSTRAINT \`fk_pkmeta_pk\` FOREIGN KEY (\`MaPK\`) REFERENCES \`phòng khám\` (\`MaPK\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`bacsi_meta\` (
      \`MaBacsi\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`title\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Bác sĩ chuyên khoa',
      \`experience\` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '10 năm kinh nghiệm lâm sàng',
      \`avatarUrl\` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
      PRIMARY KEY (\`MaBacsi\`),
      CONSTRAINT \`fk_bsmeta_bs\` FOREIGN KEY (\`MaBacsi\`) REFERENCES \`bác sĩ\` (\`MaBacsi\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`khungkham_meta\` (
      \`MaKhung\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`MãBacsi\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`status\` ENUM('OPEN', 'CLOSED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPEN',
      \`bufferMinutes\` TINYINT NOT NULL DEFAULT 15,
      \`pendingRescheduleRequestId\` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      PRIMARY KEY (\`MaKhung\`, \`MãBacsi\`),
      CONSTRAINT \`fk_kkmeta_kk\` FOREIGN KEY (\`MaKhung\`, \`MãBacsi\`) REFERENCES \`khung khám\` (\`MaKhung\`, \`MãBacsi\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`lichhen_meta\` (
      \`MaLich\` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`reason\` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`cancelReason\` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      PRIMARY KEY (\`MaLich\`),
      CONSTRAINT \`fk_lhmeta_lh\` FOREIGN KEY (\`MaLich\`) REFERENCES \`lịch hẹn\` (\`MaLich\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`lichhen_audit_trail\` (
      \`id\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`MaLich\` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`timestamp\` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`actor\` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`action\` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`detail\` text COLLATE utf8mb4_unicode_ci NOT NULL,
      \`tone\` ENUM('primary', 'secondary', 'warning', 'error') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'primary',
      PRIMARY KEY (\`id\`),
      KEY \`idx_lhaudit_malich\` (\`MaLich\`),
      CONSTRAINT \`fk_lhaudit_lh\` FOREIGN KEY (\`MaLich\`) REFERENCES \`lịch hẹn\` (\`MaLich\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`doctor_reschedule_requests\` (
      \`id\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`code\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`doctorId\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`sourceMaKhung\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`sourceDoctorId\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`oldDate\` date NOT NULL,
      \`oldStartTime\` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`oldEndTime\` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`roomId\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`proposedDate\` date NOT NULL,
      \`proposedStartTime\` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`proposedEndTime\` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`reason\` text COLLATE utf8mb4_unicode_ci NOT NULL,
      \`status\` ENUM('PENDING', 'COMPLETED', 'REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
      \`rejectionReason\` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`createdAt\` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`updatedAt\` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uq_drr_code\` (\`code\`),
      KEY \`idx_drr_doctor_status\` (\`doctorId\`, \`status\`),
      CONSTRAINT \`fk_drr_doctor\` FOREIGN KEY (\`doctorId\`) REFERENCES \`bác sĩ\` (\`MaBacsi\`),
      CONSTRAINT \`fk_drr_room\` FOREIGN KEY (\`roomId\`) REFERENCES \`phòng khám\` (\`MaPK\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`reschedule_affected_patients\` (
      \`requestId\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`appointmentId\` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`contactStatus\` ENUM('NOT_CONTACTED', 'AGREED_MOVE', 'DECLINED_OTHER_SLOT', 'CANCEL_REQUESTED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NOT_CONTACTED',
      \`contactNote\` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`resolvedSlotId\` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`resolvedSlotSummary\` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`updatedAt\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`updatedBy\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      PRIMARY KEY (\`requestId\`, \`appointmentId\`),
      CONSTRAINT \`fk_rap_req\` FOREIGN KEY (\`requestId\`) REFERENCES \`doctor_reschedule_requests\` (\`id\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_rap_apt\` FOREIGN KEY (\`appointmentId\`) REFERENCES \`lịch hẹn\` (\`MaLich\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`reschedule_request_histories\` (
      \`id\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`requestId\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`timestamp\` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`actorRole\` ENUM('PATIENT', 'STAFF', 'DOCTOR', 'SYSTEM') COLLATE utf8mb4_unicode_ci NOT NULL,
      \`actorName\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`action\` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`detail\` text COLLATE utf8mb4_unicode_ci NOT NULL,
      PRIMARY KEY (\`id\`),
      KEY \`idx_rrh_req\` (\`requestId\`),
      CONSTRAINT \`fk_rrh_req\` FOREIGN KEY (\`requestId\`) REFERENCES \`doctor_reschedule_requests\` (\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    CREATE TABLE IF NOT EXISTS \`notifications\` (
      \`id\` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`title\` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`message\` text COLLATE utf8mb4_unicode_ci NOT NULL,
      \`timeLabel\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Vừa xong',
      \`isRead\` tinyint(1) NOT NULL DEFAULT 0,
      \`tone\` ENUM('primary', 'warning', 'success') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'primary',
      \`targetRole\` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`targetDoctorId\` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`targetRoute\` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      \`createdAt\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 3. Đảm bảo các bác sĩ hiện có đều có tài khoản đăng nhập bác sĩ (bs01..bs20)
  await pool.query(`
    INSERT IGNORE INTO \`tài khoản\` (\`MaTK\`, \`Tên đăng nhập\`, \`Mật khẩu\`, \`Vai trò\`)
    SELECT
      CONCAT('TK', LPAD(40 + CAST(SUBSTRING(\`MaBacsi\`, 3) AS UNSIGNED), 2, '0')),
      LOWER(\`MaBacsi\`),
      'DEMO_HASH_NOT_FOR_LOGIN',
      'BAC_SI'
    FROM \`bác sĩ\`
    WHERE \`MaBacsi\` REGEXP '^BS[0-9]+$';

    INSERT IGNORE INTO \`tai_khoan_bac_si\` (\`MaBacsi\`, \`Mã Tài khoản\`, \`roleTitle\`)
    SELECT
      \`MaBacsi\`,
      CONCAT('TK', LPAD(40 + CAST(SUBSTRING(\`MaBacsi\`, 3) AS UNSIGNED), 2, '0')),
      'Bác sĩ chuyên khoa'
    FROM \`bác sĩ\`
    WHERE \`MaBacsi\` REGEXP '^BS[0-9]+$';
  `);
}
