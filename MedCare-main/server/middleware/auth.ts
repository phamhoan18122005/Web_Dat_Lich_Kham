import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '../../src/types/clinic.js';
import { env } from '../config/env.js';

export interface AuthTokenPayload {
  accountId: string; // MaTK
  username: string;
  role: UserRole;
  profileId: string; // MaND | MaNV | MaBacsi
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Tao JWT xac thuc tu thong tin tai khoan va vai tro. */
export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

/** Middleware xac minh JWT va gan nguoi dung vao request. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return next(new HttpError(401, 'Vui lòng đăng nhập để thực hiện thao tác này.'));
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    req.user = decoded;
    next();
  } catch {
    next(new HttpError(401, 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.'));
  }
}

/** Tao middleware chi cho phep cac vai tro duoc chi dinh. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new HttpError(401, 'Chưa xác thực người dùng.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new HttpError(403, 'Bạn không có quyền thực hiện thao tác này với vai trò hiện tại.')
      );
    }
    next();
  };
}

/** Bao ham route bat dong bo de chuyen loi vao bo xu ly loi Express. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** Chuyen loi ung dung thanh phan hoi HTTP JSON. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ ok: false, error: err.message });
    return;
  }

  const mysqlErr = err as { code?: string; errno?: number; sqlMessage?: string; message?: string };
  if (mysqlErr?.code === 'ER_DUP_ENTRY') {
    res.status(409).json({
      ok: false,
      error: 'Dữ liệu bị trùng lặp (mã, tên đăng nhập hoặc khung giờ đã tồn tại).',
    });
    return;
  }
  if (mysqlErr?.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    res.status(400).json({
      ok: false,
      error: 'Dữ liệu không thỏa mãn ràng buộc hợp lệ của cơ sở dữ liệu.',
    });
    return;
  }
  if (mysqlErr?.code === 'ER_NO_REFERENCED_ROW_2') {
    res.status(400).json({
      ok: false,
      error: 'Tham chiếu dữ liệu không tồn tại (chuyên khoa, phòng khám, bác sĩ hoặc nhân viên).',
    });
    return;
  }

  console.error('[API Error]', err);
  res.status(500).json({
    ok: false,
    error: mysqlErr?.message || 'Lỗi máy chủ nội bộ.',
  });
}
