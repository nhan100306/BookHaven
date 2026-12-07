-- BookHaven: cấu trúc cơ sở dữ liệu SQLite trên Android và iOS.
-- Mỗi sách có một bản ghi lưu vị trí đọc dở và một dấu trang.
-- Chỉ số chương hoặc trang bắt đầu từ 0. NULL biểu thị vị trí chưa được lưu.
-- Nội dung sách được đóng gói cùng ứng dụng trong src/data.

CREATE TABLE IF NOT EXISTS reading_positions (
  book_id TEXT PRIMARY KEY NOT NULL,
  chapter_index INTEGER,
  scroll_offset REAL NOT NULL DEFAULT 0,
  bookmark_chapter_index INTEGER,
  bookmark_scroll_offset REAL NOT NULL DEFAULT 0
);
