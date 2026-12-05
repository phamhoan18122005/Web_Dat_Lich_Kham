CREATE DATABASE IF NOT EXISTS `quanlydatlichkham_thuctheyeu` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `quanlydatlichkham_thuctheyeu`;

SET NAMES utf8mb4;

DROP TABLE IF EXISTS `lịch hẹn`;
DROP TABLE IF EXISTS `khung khám`;
DROP TABLE IF EXISTS `bác sĩ`;
DROP TABLE IF EXISTS `người đặt lịch`;
DROP TABLE IF EXISTS `nhân viên`;
DROP TABLE IF EXISTS `chuyênkhoa`;
DROP TABLE IF EXISTS `phòng khám`;
DROP TABLE IF EXISTS `tài khoản`;

CREATE TABLE `tài khoản` (
  `MaTK` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Tên đăng nhập` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mật khẩu` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Vai trò` enum('NGUOI_DAT_LICH','NHAN_VIEN') COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaTK`),
  UNIQUE KEY `Tên đăng nhập` (`Tên đăng nhập`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `tài khoản` VALUES
('TK01','nguoidung01','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK02','nguoidung02','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK03','nguoidung03','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK04','nguoidung04','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK05','nguoidung05','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK06','nguoidung06','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK07','nguoidung07','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK08','nguoidung08','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK09','nguoidung09','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK10','nguoidung10','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK11','nguoidung11','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK12','nguoidung12','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK13','nguoidung13','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK14','nguoidung14','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK15','nguoidung15','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK16','nguoidung16','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK17','nguoidung17','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK18','nguoidung18','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK19','nguoidung19','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK20','nguoidung20','DEMO_HASH_NOT_FOR_LOGIN','NGUOI_DAT_LICH'),
('TK21','nhanvien01','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK22','nhanvien02','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK23','nhanvien03','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK24','nhanvien04','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK25','nhanvien05','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK26','nhanvien06','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK27','nhanvien07','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK28','nhanvien08','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK29','nhanvien09','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK30','nhanvien10','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK31','nhanvien11','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK32','nhanvien12','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK33','nhanvien13','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK34','nhanvien14','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK35','nhanvien15','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK36','nhanvien16','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK37','nhanvien17','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK38','nhanvien18','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK39','nhanvien19','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN'),
('TK40','nhanvien20','DEMO_HASH_NOT_FOR_LOGIN','NHAN_VIEN');

CREATE TABLE `chuyênkhoa` (
  `MaChuyênKhoa` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Tên chuyên khoa` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mô tả` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`MaChuyênKhoa`),
  UNIQUE KEY `Tên chuyên khoa` (`Tên chuyên khoa`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `chuyênkhoa` VALUES
('CK01','Nội tổng quát','Khám và tư vấn nội tổng quát'),
('CK02','Tim mạch','Khám và tư vấn tim mạch'),
('CK03','Da liễu','Khám và tư vấn da liễu'),
('CK04','Tai Mũi Họng','Khám và tư vấn tai mũi họng'),
('CK05','Sản phụ khoa','Khám và tư vấn sản phụ khoa'),
('CK06','Nhi khoa','Khám và tư vấn nhi khoa'),
('CK07','Mắt','Khám và tư vấn mắt'),
('CK08','Răng Hàm Mặt','Khám và tư vấn răng hàm mặt'),
('CK09','Thần kinh','Khám và tư vấn thần kinh'),
('CK10','Cơ xương khớp','Khám và tư vấn cơ xương khớp'),
('CK11','Tiêu hóa','Khám và tư vấn tiêu hóa'),
('CK12','Hô hấp','Khám và tư vấn hô hấp'),
('CK13','Nội tiết','Khám và tư vấn nội tiết'),
('CK14','Thận tiết niệu','Khám và tư vấn thận tiết niệu'),
('CK15','Dị ứng miễn dịch','Khám và tư vấn dị ứng miễn dịch'),
('CK16','Dinh dưỡng','Khám và tư vấn dinh dưỡng'),
('CK17','Phục hồi chức năng','Khám và tư vấn phục hồi chức năng'),
('CK18','Y học cổ truyền','Khám và tư vấn y học cổ truyền'),
('CK19','Tâm thần','Khám và tư vấn tâm thần'),
('CK20','Ngoại tổng quát','Khám và tư vấn ngoại tổng quát');

CREATE TABLE `phòng khám` (
  `MaPK` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Tên Phòng khám` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Vị trí` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaPK`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `phòng khám` VALUES
('PK01','Phòng 101','Tầng 1'),('PK02','Phòng 102','Tầng 1'),('PK03','Phòng 103','Tầng 1'),('PK04','Phòng 104','Tầng 1'),('PK05','Phòng 105','Tầng 1'),
('PK06','Phòng 106','Tầng 2'),('PK07','Phòng 107','Tầng 2'),('PK08','Phòng 108','Tầng 2'),('PK09','Phòng 109','Tầng 2'),('PK10','Phòng 110','Tầng 2'),
('PK11','Phòng 111','Tầng 3'),('PK12','Phòng 112','Tầng 3'),('PK13','Phòng 113','Tầng 3'),('PK14','Phòng 114','Tầng 3'),('PK15','Phòng 115','Tầng 3'),
('PK16','Phòng 116','Tầng 4'),('PK17','Phòng 117','Tầng 4'),('PK18','Phòng 118','Tầng 4'),('PK19','Phòng 119','Tầng 4'),('PK20','Phòng 120','Tầng 4');

CREATE TABLE `người đặt lịch` (
  `MaND` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mã Tài khoản` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Họ tên` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Năm sinh` smallint NOT NULL,
  `SĐT` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`MaND`),
  UNIQUE KEY `Mã Tài khoản` (`Mã Tài khoản`),
  CONSTRAINT `người đặt lịch_ibfk_1` FOREIGN KEY (`Mã Tài khoản`) REFERENCES `tài khoản` (`MaTK`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `người đặt lịch` VALUES
('ND01','TK01','Nguyễn Văn An',1986,'0910000001','nd1@example.com'),
('ND02','TK02','Trần Thị Bình',1987,'0910000002','nd2@example.com'),
('ND03','TK03','Lê Minh Cường',1988,'0910000003','nd3@example.com'),
('ND04','TK04','Phạm Thu Dung',1989,'0910000004','nd4@example.com'),
('ND05','TK05','Hoàng Văn Đức',1990,'0910000005','nd5@example.com'),
('ND06','TK06','Vũ Thị Hà',1991,'0910000006','nd6@example.com'),
('ND07','TK07','Đỗ Minh Hùng',1992,'0910000007','nd7@example.com'),
('ND08','TK08','Bùi Ngọc Lan',1993,'0910000008','nd8@example.com'),
('ND09','TK09','Đặng Văn Long',1994,'0910000009','nd9@example.com'),
('ND10','TK10','Ngô Thu Mai',1995,'0910000010','nd10@example.com'),
('ND11','TK11','Nguyễn Hải Nam',1996,'0910000011','nd11@example.com'),
('ND12','TK12','Trần Thanh Nga',1997,'0910000012','nd12@example.com'),
('ND13','TK13','Lê Văn Phúc',1998,'0910000013','nd13@example.com'),
('ND14','TK14','Phạm Minh Quân',1999,'0910000014','nd14@example.com'),
('ND15','TK15','Hoàng Thu Trang',2000,'0910000015','nd15@example.com'),
('ND16','TK16','Vũ Anh Tuấn',2001,'0910000016','nd16@example.com'),
('ND17','TK17','Đỗ Thị Vân',2002,'0910000017','nd17@example.com'),
('ND18','TK18','Bùi Đức Việt',2003,'0910000018','nd18@example.com'),
('ND19','TK19','Đặng Minh Yến',2004,'0910000019','nd19@example.com'),
('ND20','TK20','Ngô Văn Sơn',2005,'0910000020','nd20@example.com');

CREATE TABLE `nhân viên` (
  `MaNV` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mã Tài khoản` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Họ tên` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Năm sinh` smallint NOT NULL,
  `SĐT` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaNV`),
  UNIQUE KEY `Mã Tài khoản` (`Mã Tài khoản`),
  CONSTRAINT `nhân viên_ibfk_1` FOREIGN KEY (`Mã Tài khoản`) REFERENCES `tài khoản` (`MaTK`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `nhân viên` VALUES
('NV01','TK21','Bùi Ngọc Lan',1981,'0900000001'),('NV02','TK22','Đặng Văn Long',1982,'0900000002'),
('NV03','TK23','Ngô Thu Mai',1983,'0900000003'),('NV04','TK24','Nguyễn Hải Nam',1984,'0900000004'),
('NV05','TK25','Trần Thanh Nga',1985,'0900000005'),('NV06','TK26','Lê Văn Phúc',1986,'0900000006'),
('NV07','TK27','Phạm Minh Quân',1987,'0900000007'),('NV08','TK28','Hoàng Thu Trang',1988,'0900000008'),
('NV09','TK29','Vũ Anh Tuấn',1989,'0900000009'),('NV10','TK30','Đỗ Thị Vân',1990,'0900000010'),
('NV11','TK31','Bùi Đức Việt',1991,'0900000011'),('NV12','TK32','Đặng Minh Yến',1992,'0900000012'),
('NV13','TK33','Ngô Văn Sơn',1993,'0900000013'),('NV14','TK34','Nguyễn Văn An',1994,'0900000014'),
('NV15','TK35','Trần Thị Bình',1995,'0900000015'),('NV16','TK36','Lê Minh Cường',1996,'0900000016'),
('NV17','TK37','Phạm Thu Dung',1997,'0900000017'),('NV18','TK38','Hoàng Văn Đức',1998,'0900000018'),
('NV19','TK39','Vũ Thị Hà',1999,'0900000019'),('NV20','TK40','Đỗ Minh Hùng',2000,'0900000020');

CREATE TABLE `bác sĩ` (
  `MaBacsi` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MaChuyenKhoa` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MãPK` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Họ tên` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Năm sinh` smallint NOT NULL,
  `Trạng thái làm việc` enum('DANG_LAM_VIEC','TAM_NGHI','NGUNG_LAM_VIEC') COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaBacsi`),
  KEY `MaChuyenKhoa` (`MaChuyenKhoa`),
  KEY `MãPK` (`MãPK`),
  CONSTRAINT `bác sĩ_ibfk_1` FOREIGN KEY (`MaChuyenKhoa`) REFERENCES `chuyênkhoa` (`MaChuyênKhoa`),
  CONSTRAINT `bác sĩ_ibfk_2` FOREIGN KEY (`MãPK`) REFERENCES `phòng khám` (`MaPK`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `bác sĩ` VALUES
('BS01','CK01','PK01','Trần Thanh Nga',1971,'DANG_LAM_VIEC'),('BS02','CK02','PK02','Lê Văn Phúc',1972,'DANG_LAM_VIEC'),
('BS03','CK03','PK03','Phạm Minh Quân',1973,'DANG_LAM_VIEC'),('BS04','CK04','PK04','Hoàng Thu Trang',1974,'DANG_LAM_VIEC'),
('BS05','CK05','PK05','Vũ Anh Tuấn',1975,'DANG_LAM_VIEC'),('BS06','CK06','PK06','Đỗ Thị Vân',1976,'DANG_LAM_VIEC'),
('BS07','CK07','PK07','Bùi Đức Việt',1977,'DANG_LAM_VIEC'),('BS08','CK08','PK08','Đặng Minh Yến',1978,'DANG_LAM_VIEC'),
('BS09','CK09','PK09','Ngô Văn Sơn',1979,'DANG_LAM_VIEC'),('BS10','CK10','PK10','Nguyễn Văn An',1980,'DANG_LAM_VIEC'),
('BS11','CK11','PK11','Trần Thị Bình',1981,'DANG_LAM_VIEC'),('BS12','CK12','PK12','Lê Minh Cường',1982,'DANG_LAM_VIEC'),
('BS13','CK13','PK13','Phạm Thu Dung',1983,'DANG_LAM_VIEC'),('BS14','CK14','PK14','Hoàng Văn Đức',1984,'DANG_LAM_VIEC'),
('BS15','CK15','PK15','Vũ Thị Hà',1985,'DANG_LAM_VIEC'),('BS16','CK16','PK16','Đỗ Minh Hùng',1986,'DANG_LAM_VIEC'),
('BS17','CK17','PK17','Bùi Ngọc Lan',1987,'DANG_LAM_VIEC'),('BS18','CK18','PK18','Đặng Văn Long',1988,'DANG_LAM_VIEC'),
('BS19','CK19','PK19','Ngô Thu Mai',1989,'DANG_LAM_VIEC'),('BS20','CK20','PK20','Nguyễn Hải Nam',1990,'TAM_NGHI');

CREATE TABLE `khung khám` (
  `MaKhung` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MãBacsi` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Ngày khám` date NOT NULL,
  `Giờ bắt đầu` time NOT NULL,
  `Giờ kết thúc` time NOT NULL,
  `Số lượt nhận` int NOT NULL,
  `MãNV` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaKhung`,`MãBacsi`),
  UNIQUE KEY `MãBacsi` (`MãBacsi`,`Ngày khám`,`Giờ bắt đầu`),
  KEY `MãNV` (`MãNV`),
  CONSTRAINT `khung khám_ibfk_1` FOREIGN KEY (`MãNV`) REFERENCES `nhân viên` (`MaNV`),
  CONSTRAINT `khung khám_ibfk_2` FOREIGN KEY (`MãBacsi`) REFERENCES `bác sĩ` (`MaBacsi`),
  CONSTRAINT `khung khám_chk_1` CHECK ((`Giờ bắt đầu` < `Giờ kết thúc`)),
  CONSTRAINT `khung khám_chk_2` CHECK ((`Số lượt nhận` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `khung khám` VALUES
('K01','BS01','2026-12-01','08:00:00','09:00:00',3,'NV01'),('K01','BS02','2026-12-01','08:00:00','09:00:00',3,'NV02'),
('K01','BS03','2026-12-01','08:00:00','09:00:00',3,'NV03'),('K01','BS04','2026-12-01','08:00:00','09:00:00',3,'NV04'),
('K01','BS05','2026-12-01','08:00:00','09:00:00',3,'NV05'),('K01','BS06','2026-12-01','08:00:00','09:00:00',3,'NV06'),
('K01','BS07','2026-12-01','08:00:00','09:00:00',3,'NV07'),('K01','BS08','2026-12-01','08:00:00','09:00:00',3,'NV08'),
('K01','BS09','2026-12-05','08:00:00','09:00:00',1,'NV09'),('K01','BS10','2026-12-05','08:00:00','09:00:00',1,'NV10'),
('K01','BS11','2026-12-05','08:00:00','09:00:00',3,'NV11'),('K01','BS12','2026-12-05','08:00:00','09:00:00',3,'NV12'),
('K01','BS13','2026-12-05','08:00:00','09:00:00',3,'NV13'),('K01','BS14','2026-12-05','08:00:00','09:00:00',3,'NV14'),
('K01','BS15','2026-12-05','08:00:00','09:00:00',3,'NV15'),('K01','BS16','2026-12-05','08:00:00','09:00:00',3,'NV16'),
('K01','BS17','2026-12-05','08:00:00','09:00:00',3,'NV17'),('K01','BS18','2026-12-05','08:00:00','09:00:00',3,'NV18'),
('K01','BS19','2026-12-05','08:00:00','09:00:00',3,'NV19'),('K02','BS01','2026-12-05','08:00:00','09:00:00',3,'NV20');

CREATE TABLE `lịch hẹn` (
  `MaLich` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MãNDL` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MãNV` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `MãKhung` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MãBacsi` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Ngày đặt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Trạng thái` enum('DA_DAT','DA_HUY','DA_DEN','HOAN_THANH','VANG_MAT') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DA_DAT',
  `Thời gian đến khám` datetime DEFAULT NULL,
  `Thời gian huỷ` datetime DEFAULT NULL,
  `Thời gian hoàn thành` datetime DEFAULT NULL,
  PRIMARY KEY (`MaLich`),
  KEY `MãNV` (`MãNV`),
  KEY `MãKhung` (`MãKhung`,`MãBacsi`,`Trạng thái`),
  KEY `MãNDL` (`MãNDL`,`Trạng thái`),
  CONSTRAINT `lịch hẹn_ibfk_1` FOREIGN KEY (`MãNDL`) REFERENCES `người đặt lịch` (`MaND`),
  CONSTRAINT `lịch hẹn_ibfk_2` FOREIGN KEY (`MãNV`) REFERENCES `nhân viên` (`MaNV`),
  CONSTRAINT `lịch hẹn_ibfk_3` FOREIGN KEY (`MãKhung`, `MãBacsi`) REFERENCES `khung khám` (`MaKhung`, `MãBacsi`),
  CONSTRAINT `lịch hẹn_chk_1` CHECK ((((`Trạng thái` in (_utf8mb4'DA_DAT',_utf8mb4'VANG_MAT')) and (`MãNV` is null) and (`Thời gian đến khám` is null) and (`Thời gian huỷ` is null) and (`Thời gian hoàn thành` is null)) or ((`Trạng thái` = _utf8mb4'DA_HUY') and (`MãNV` is null) and (`Thời gian huỷ` is not null) and (`Thời gian đến khám` is null) and (`Thời gian hoàn thành` is null)) or ((`Trạng thái` = _utf8mb4'DA_DEN') and (`MãNV` is not null) and (`Thời gian đến khám` is not null) and (`Thời gian huỷ` is null) and (`Thời gian hoàn thành` is null)) or ((`Trạng thái` = _utf8mb4'HOAN_THANH') and (`MãNV` is not null) and (`Thời gian đến khám` is not null) and (`Thời gian huỷ` is null) and (`Thời gian hoàn thành` is not null)))),
  CONSTRAINT `lịch hẹn_chk_2` CHECK (((`Thời gian đến khám` is null) or (`Thời gian đến khám` >= `Ngày đặt`))),
  CONSTRAINT `lịch hẹn_chk_3` CHECK (((`Thời gian huỷ` is null) or (`Thời gian huỷ` >= `Ngày đặt`))),
  CONSTRAINT `lịch hẹn_chk_4` CHECK (((`Thời gian hoàn thành` is null) or (`Thời gian hoàn thành` >= `Thời gian đến khám`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `lịch hẹn` VALUES
('LH01','ND01','NV01','K01','BS01','2026-11-28 07:00:00','HOAN_THANH','2026-12-01 08:00:00',NULL,'2026-12-01 08:30:00'),
('LH02','ND02','NV02','K01','BS02','2026-11-28 07:00:00','HOAN_THANH','2026-12-01 08:00:00',NULL,'2026-12-01 08:30:00'),
('LH03','ND03','NV03','K01','BS03','2026-11-28 07:00:00','HOAN_THANH','2026-12-01 08:00:00',NULL,'2026-12-01 08:30:00'),
('LH04','ND04','NV04','K01','BS04','2026-11-28 07:00:00','HOAN_THANH','2026-12-01 08:00:00',NULL,'2026-12-01 08:30:00'),
('LH05','ND05','NV05','K01','BS05','2026-11-28 07:00:00','DA_DEN','2026-12-01 08:00:00',NULL,NULL),
('LH06','ND06','NV06','K01','BS06','2026-11-28 07:00:00','DA_DEN','2026-12-01 08:00:00',NULL,NULL),
('LH07','ND07',NULL,'K01','BS07','2026-11-28 07:00:00','VANG_MAT',NULL,NULL,NULL),
('LH08','ND08',NULL,'K01','BS08','2026-11-28 07:00:00','VANG_MAT',NULL,NULL,NULL),
('LH09','ND09',NULL,'K01','BS09','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH10','ND10',NULL,'K01','BS10','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH11','ND11',NULL,'K01','BS11','2026-11-28 07:00:00','DA_HUY',NULL,'2026-12-02 10:00:00',NULL),
('LH12','ND12',NULL,'K01','BS12','2026-11-28 07:00:00','DA_HUY',NULL,'2026-12-02 10:00:00',NULL),
('LH13','ND13',NULL,'K01','BS13','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH14','ND14',NULL,'K01','BS14','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH15','ND15',NULL,'K01','BS15','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH16','ND16',NULL,'K01','BS16','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH17','ND17',NULL,'K01','BS17','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH18','ND18',NULL,'K01','BS18','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH19','ND19',NULL,'K01','BS19','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL),
('LH20','ND20',NULL,'K02','BS01','2026-11-28 07:00:00','DA_DAT',NULL,NULL,NULL);

DROP VIEW IF EXISTS `v_chi_tiet_lich_hen`;
CREATE VIEW `v_chi_tiet_lich_hen` AS
SELECT
  `l`.`MaLich`, `l`.`MãNDL`, `l`.`MãNV`, `l`.`MãKhung`, `l`.`MãBacsi`,
  `l`.`Ngày đặt`, `l`.`Trạng thái`, `l`.`Thời gian đến khám`, `l`.`Thời gian huỷ`, `l`.`Thời gian hoàn thành`,
  `n`.`Họ tên` AS `Tên người đặt`,
  `b`.`Họ tên` AS `Tên bác sĩ`,
  `c`.`Tên chuyên khoa` AS `Tên chuyên khoa`,
  `p`.`Tên Phòng khám` AS `Tên Phòng khám`,
  `k`.`Ngày khám`, `k`.`Giờ bắt đầu`, `k`.`Giờ kết thúc`
FROM `lịch hẹn` `l`
JOIN `người đặt lịch` `n` ON `n`.`MaND` = `l`.`MãNDL`
JOIN `khung khám` `k` ON `k`.`MaKhung` = `l`.`MãKhung` AND `k`.`MãBacsi` = `l`.`MãBacsi`
JOIN `bác sĩ` `b` ON `b`.`MaBacsi` = `k`.`MãBacsi`
JOIN `chuyênkhoa` `c` ON `c`.`MaChuyênKhoa` = `b`.`MaChuyenKhoa`
JOIN `phòng khám` `p` ON `p`.`MaPK` = `b`.`MãPK`;

DROP VIEW IF EXISTS `v_khung_kham`;
CREATE VIEW `v_khung_kham` AS
SELECT
  `k`.`MaKhung`, `k`.`MãBacsi`, `k`.`Ngày khám`, `k`.`Giờ bắt đầu`, `k`.`Giờ kết thúc`,
  `k`.`Số lượt nhận`, `k`.`MãNV`,
  COUNT(`l`.`MaLich`) AS `Số lượt đã nhận`,
  (`k`.`Số lượt nhận` - COUNT(`l`.`MaLich`)) AS `Số lượt còn lại`
FROM `khung khám` `k`
LEFT JOIN `lịch hẹn` `l`
  ON `k`.`MaKhung` = `l`.`MãKhung`
  AND `k`.`MãBacsi` = `l`.`MãBacsi`
  AND `l`.`Trạng thái` <> 'DA_HUY'
GROUP BY `k`.`MaKhung`, `k`.`MãBacsi`, `k`.`Ngày khám`, `k`.`Giờ bắt đầu`, `k`.`Giờ kết thúc`, `k`.`Số lượt nhận`, `k`.`MãNV`;

-- Catalog display fields are part of the owning entity tables.
ALTER TABLE `chuyênkhoa`
  ADD COLUMN `icon` varchar(50) NOT NULL DEFAULT 'medical_services',
  ADD COLUMN `status` ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE `phòng khám`
  ADD COLUMN `specialtyId` varchar(10) DEFAULT NULL,
  ADD COLUMN `status` ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE `bác sĩ`
  ADD COLUMN `title` varchar(100) NOT NULL DEFAULT 'Bác sĩ chuyên khoa',
  ADD COLUMN `experience` varchar(200) NOT NULL DEFAULT '10 năm kinh nghiệm lâm sàng',
  ADD COLUMN `avatarUrl` varchar(500) NOT NULL DEFAULT '';
ALTER TABLE `lịch hẹn`
  ADD COLUMN `reason` varchar(500) DEFAULT NULL,
  ADD COLUMN `cancelReason` varchar(500) DEFAULT NULL;
