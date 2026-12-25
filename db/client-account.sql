-- Client read receipts. Import after messages.sql. No message content is duplicated.
CREATE TABLE IF NOT EXISTS client_reply_read (
  replyId varchar(36) NOT NULL,
  email varchar(255) NOT NULL,
  readAt datetime(3) NOT NULL,
  PRIMARY KEY (replyId, email),
  CONSTRAINT client_reply_read_reply_fk FOREIGN KEY (replyId) REFERENCES message_reply(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
