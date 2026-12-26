-- Optional fictional demonstration records. Import ONCE after 01_schema.sql.
USE `cse370_website`;
START TRANSACTION;
-- All four demo accounts use Campus123! (stored as bcrypt, never plain text).
INSERT INTO `User` (user_id,full_name,email,password_hash) VALUES
(1,'Ayan Finder','ayan@campus.test','$2y$10$72boyloyZfOJgmkPoLipdOGA9o.S81sA5hF0TnPp2efglTD2mulxe'),
(2,'Rafi Owner','rafi@campus.test','$2y$10$72boyloyZfOJgmkPoLipdOGA9o.S81sA5hF0TnPp2efglTD2mulxe'),
(3,'Nila Student','nila@campus.test','$2y$10$72boyloyZfOJgmkPoLipdOGA9o.S81sA5hF0TnPp2efglTD2mulxe'),
(10,'Campus Admin','admin@campus.test','$2y$10$72boyloyZfOJgmkPoLipdOGA9o.S81sA5hF0TnPp2efglTD2mulxe');
INSERT INTO Student VALUES (1,'ST-001'),(2,'ST-002'),(3,'ST-003');
INSERT INTO Admin VALUES (10);
-- FEATURE 01: text-only reports, with original submission time relative to import.
INSERT INTO Report VALUES
(101,1,'Database book','Blue cover with handwritten notes.','Book','Library','Blue',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 10 DAY),
(102,1,'Black umbrella','Plain black umbrella with a curved handle.','Accessory','Cafeteria','Black',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 21 DAY),
(103,1,'Scientific calculator','Grey calculator with a scratch beside the display.','Electronics','Computer lab','Grey','Casio','OPEN',UTC_TIMESTAMP()-INTERVAL 20 DAY),
(104,3,'Red water bottle','Red water bottle with a sticker on its side.','Accessory','Sports field','Red',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 21 DAY),
(105,3,'Green notebook','Green spiral notebook with a small white label on the cover.','Book','Library','Green',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 2 DAY),
(106,3,'Pencil box','Small transparent pencil box.','Stationery','Computer lab','Clear',NULL,'RETURNED',UTC_TIMESTAMP()-INTERVAL 5 DAY),
(107,1,'Metal key ring','Two keys on a round metal ring. One has a blue plastic top.','Accessory','Cafeteria','Silver',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 1 HOUR),
(201,2,'Database book','Blue database textbook, lost near the library.','Book','Library','Blue',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 11 DAY),
(202,1,'Green notebook','Green spiral notebook with my class notes.','Book','Library','Green',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 3 DAY),
(203,1,'USB drive','Small silver USB drive last seen in the lab.','Electronics','Computer lab','Silver',NULL,'OPEN',UTC_TIMESTAMP()-INTERVAL 1 DAY);
INSERT INTO FoundReport VALUES
(101,UTC_TIMESTAMP()-INTERVAL 11 DAY,'Held at the campus admin desk'),
(102,UTC_TIMESTAMP()-INTERVAL 22 DAY,'Held at the campus admin desk'),
(103,UTC_TIMESTAMP()-INTERVAL 21 DAY,'Held at the campus admin desk'),
(104,UTC_TIMESTAMP()-INTERVAL 22 DAY,'Held at the campus admin desk'),
(105,UTC_TIMESTAMP()-INTERVAL 3 DAY,'Held at the campus admin desk'),
(106,UTC_TIMESTAMP()-INTERVAL 6 DAY,'Collected by verified owner'),
(107,UTC_TIMESTAMP()-INTERVAL 2 HOUR,'Held at the campus admin desk');
INSERT INTO LostReport VALUES
(201,UTC_TIMESTAMP()-INTERVAL 12 DAY),(202,UTC_TIMESTAMP()-INTERVAL 4 DAY),(203,UTC_TIMESTAMP()-INTERVAL 2 DAY);
-- FEATURE 07: bottle claim deliberately blocks donation until an admin resolves it.
INSERT INTO `Claim` VALUES
(501,2,104,'I believe the sticker on this red bottle identifies it as mine.','PENDING',UTC_TIMESTAMP()-INTERVAL 1 DAY),
(502,2,106,'My initials are inside the pencil-box lid.','FULFILLED',UTC_TIMESTAMP()-INTERVAL 3 DAY);
INSERT INTO ClaimReview VALUES (1,502,10,'APPROVE','Initials verified against the owner evidence.',UTC_TIMESTAMP()-INTERVAL 2 DAY);
INSERT INTO Handover VALUES (1,502,10,UTC_TIMESTAMP()-INTERVAL 2 DAY,'Campus admin desk','Verified owner collected the pencil box.');
-- FEATURES 05 + 09: Nila starts with 10 derived points from the historical return.
INSERT INTO AuditLog(actor_user_id,action,occurred_at,details) VALUES
(10,'DEMO_DATA_LOADED',UTC_TIMESTAMP(),'Fictional accounts and demonstration cases loaded.'),
(10,'ITEM_RETURNED',UTC_TIMESTAMP()-INTERVAL 2 DAY,'Pencil box returned to verified owner.'),
(10,'REWARD_EARNED',UTC_TIMESTAMP()-INTERVAL 2 DAY,'Nila earned 10 points for the pencil-box return.');
COMMIT;
