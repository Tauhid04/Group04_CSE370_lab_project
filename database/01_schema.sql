-- IMPORT ONCE. This intentionally stops if the database already exists.
-- No DROP DATABASE and no changes to any existing project database.
CREATE DATABASE `cse370_website` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `cse370_website`;
SET NAMES utf8mb4;
SET SESSION sql_mode = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
-- All stored DATETIME values use UTC. PHP displays campus time (Asia/Dhaka).
-- Option 8A: User + Student/Admin, and Report + LostReport/FoundReport.
-- No procedures or triggers: the clearly commented PHP files contain the rules.

CREATE TABLE `User` (
  `user_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`user_id`),
  `full_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  UNIQUE KEY `uq_User_email` (`email`),
  `password_hash` VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE `Student` (
  `user_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_Student_user_id` FOREIGN KEY (`user_id`) REFERENCES `User` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `student_no` VARCHAR(30) NOT NULL,
  UNIQUE KEY `uq_Student_student_no` (`student_no`)
) ENGINE=InnoDB;

CREATE TABLE `Admin` (
  `user_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_Admin_user_id` FOREIGN KEY (`user_id`) REFERENCES `User` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE `Report` (
  `report_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`report_id`),
  `reporter_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_Report_reporter_id` FOREIGN KEY (`reporter_id`) REFERENCES `Student` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `item_name` VARCHAR(100) NOT NULL,
  `description` TEXT NOT NULL,
  `category` VARCHAR(50) NOT NULL,
  `campus_location` VARCHAR(100) NOT NULL,
  `color` VARCHAR(40) NULL,
  `brand` VARCHAR(60) NULL,
  `status` ENUM('OPEN','CLOSED','RETURNED','DONATED') NOT NULL,
  `submitted_at` DATETIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE `LostReport` (
  `report_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`report_id`),
  CONSTRAINT `fk_LostReport_report_id` FOREIGN KEY (`report_id`) REFERENCES `Report` (`report_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `last_seen_at` DATETIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE `FoundReport` (
  `report_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`report_id`),
  CONSTRAINT `fk_FoundReport_report_id` FOREIGN KEY (`report_id`) REFERENCES `Report` (`report_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `found_at` DATETIME NOT NULL,
  `custody_note` VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE `Claim` (
  `claim_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`claim_id`),
  `claimant_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_Claim_claimant_id` FOREIGN KEY (`claimant_id`) REFERENCES `Student` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `found_report_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_Claim_found_report_id` FOREIGN KEY (`found_report_id`) REFERENCES `FoundReport` (`report_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `ownership_evidence` TEXT NOT NULL,
  `status` ENUM('PENDING','APPROVED','REJECTED','FULFILLED') NOT NULL,
  `submitted_at` DATETIME NOT NULL,
  KEY `ix_claim_item_status` (`found_report_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE `ClaimReview` (
  `review_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`review_id`),
  `claim_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_ClaimReview_claim_id` FOREIGN KEY (`claim_id`) REFERENCES `Claim` (`claim_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `admin_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_ClaimReview_admin_id` FOREIGN KEY (`admin_id`) REFERENCES `Admin` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `decision` ENUM('APPROVE','REJECT') NOT NULL,
  `review_note` TEXT NOT NULL,
  `reviewed_at` DATETIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE `Handover` (
  `handover_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`handover_id`),
  `claim_id` INT UNSIGNED NOT NULL,
  UNIQUE KEY `uq_Handover_claim_id` (`claim_id`),
  CONSTRAINT `fk_Handover_claim_id` FOREIGN KEY (`claim_id`) REFERENCES `Claim` (`claim_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `admin_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_Handover_admin_id` FOREIGN KEY (`admin_id`) REFERENCES `Admin` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `handed_over_at` DATETIME NOT NULL,
  `handover_location` VARCHAR(100) NOT NULL,
  `receipt_note` TEXT NULL
) ENGINE=InnoDB;

CREATE TABLE `Donation` (
  `donation_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`donation_id`),
  `found_report_id` INT UNSIGNED NOT NULL,
  UNIQUE KEY `uq_Donation_found_report_id` (`found_report_id`),
  CONSTRAINT `fk_Donation_found_report_id` FOREIGN KEY (`found_report_id`) REFERENCES `FoundReport` (`report_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `admin_id` INT UNSIGNED NOT NULL,
  CONSTRAINT `fk_Donation_admin_id` FOREIGN KEY (`admin_id`) REFERENCES `Admin` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `recipient` VARCHAR(150) NOT NULL,
  `donated_at` DATETIME NOT NULL,
  `note` TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE `AuditLog` (
  `audit_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`audit_id`),
  `actor_user_id` INT UNSIGNED NULL,
  CONSTRAINT `fk_AuditLog_actor_user_id` FOREIGN KEY (`actor_user_id`) REFERENCES `User` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  `action` VARCHAR(50) NOT NULL,
  `occurred_at` DATETIME NOT NULL,
  `details` TEXT NOT NULL
) ENGINE=InnoDB;
