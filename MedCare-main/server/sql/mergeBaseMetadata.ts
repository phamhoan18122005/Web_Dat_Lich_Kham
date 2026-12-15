import { Pool } from 'mysql2/promise';
import { env } from '../config/env.js';

/** Tao cot trong bang neu cot chua ton tai. */
async function ensureColumn(
  pool: Pool,
  table: string,
  column: string,
  definition: string
): Promise<void> {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [env.db.database, table, column]
  );
  if ((rows as unknown[]).length === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

/** Kiem tra bang co ton tai trong database khong. */
async function tableExists(pool: Pool, table: string): Promise<boolean> {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? LIMIT 1`,
    [env.db.database, table]
  );
  return (rows as unknown[]).length > 0;
}

/** Move one-to-one catalog and appointment metadata into base tables without discarding values. */
export async function mergeBaseMetadata(pool: Pool): Promise<void> {
  await ensureColumn(pool, 'chuyênkhoa', 'icon', "varchar(50) NOT NULL DEFAULT 'medical_services'");
  await ensureColumn(pool, 'chuyênkhoa', 'status', "ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE'");
  await ensureColumn(pool, 'phòng khám', 'specialtyId', 'varchar(10) DEFAULT NULL');
  await ensureColumn(pool, 'phòng khám', 'status', "ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE'");
  await ensureColumn(pool, 'bác sĩ', 'title', "varchar(100) NOT NULL DEFAULT 'Bác sĩ chuyên khoa'");
  await ensureColumn(pool, 'bác sĩ', 'experience', "varchar(200) NOT NULL DEFAULT '10 năm kinh nghiệm lâm sàng'");
  await ensureColumn(pool, 'bác sĩ', 'avatarUrl', "varchar(500) NOT NULL DEFAULT ''");
  await ensureColumn(pool, 'lịch hẹn', 'reason', 'varchar(500) DEFAULT NULL');
  await ensureColumn(pool, 'lịch hẹn', 'cancelReason', 'varchar(500) DEFAULT NULL');

  if (await tableExists(pool, 'chuyenkhoa_meta')) {
    await pool.query(
      `UPDATE \`chuyênkhoa\` c JOIN \`chuyenkhoa_meta\` m
       ON m.\`MaChuyênKhoa\` = c.\`MaChuyênKhoa\`
       SET c.\`icon\` = m.\`icon\`, c.\`status\` = m.\`status\``
    );
    await pool.query('DROP TABLE `chuyenkhoa_meta`');
  }

  if (await tableExists(pool, 'phongkham_meta')) {
    await pool.query(
      `UPDATE \`phòng khám\` p JOIN \`phongkham_meta\` m ON m.\`MaPK\` = p.\`MaPK\`
       SET p.\`specialtyId\` = m.\`specialtyId\`, p.\`status\` = m.\`status\``
    );
    await pool.query('DROP TABLE `phongkham_meta`');
  }

  if (await tableExists(pool, 'bacsi_meta')) {
    await pool.query(
      `UPDATE \`bác sĩ\` b JOIN \`bacsi_meta\` m ON m.\`MaBacsi\` = b.\`MaBacsi\`
       SET b.\`title\` = m.\`title\`, b.\`experience\` = m.\`experience\`,
           b.\`avatarUrl\` = m.\`avatarUrl\``
    );
    await pool.query('DROP TABLE `bacsi_meta`');
  }

  if (await tableExists(pool, 'lichhen_meta')) {
    await pool.query(
      `UPDATE \`lịch hẹn\` l JOIN \`lichhen_meta\` m ON m.\`MaLich\` = l.\`MaLich\`
       SET l.reason = m.reason, l.cancelReason = m.cancelReason`
    );
    await pool.query('DROP TABLE `lichhen_meta`');
  }
}
