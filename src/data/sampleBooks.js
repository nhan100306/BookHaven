import truyenKieu from './truyen-kieu.json';
import cungOan from './cung-oan.json';
import chinhPhu from './chinh-phu.json';
import chiPheo from './chi-pheo.json';
import laoHac from './lao-hac.json';
import gioLanhDauMua from './gio-lanh-dau-mua.json';
import timeMachine from './time-machine.json';
import conChimGuide from './con-chim-guide';
import comicBooks from './comicBooks';
import doraemonVolume27 from './doraemonVolume27';
import shinVolume1 from './shinVolume1';
import bookSummaries from './bookSummaries';

const sampleBooks = [
  {
    id: 'full-truyen-kieu',
    title: 'Truyện Kiều',
    author: 'Nguyễn Du',
    category: 'Truyện thơ',
    description: 'Toàn văn truyện thơ Nôm, chia thành các phần theo số câu để dễ đọc trên điện thoại.',
    total_pages: 320,
    reading_level: 'Người trưởng thành',
    age_groups: ['Thanh thiếu niên', 'Người trưởng thành', 'Trung niên'],
    spine_color: '#8D352B',
    cover_color: '#8D352B',
    cover_image: require('../../assets/covers/truyen-kieu-1866.jpg'),
    badge_text: 'Toàn văn',
    content_kind: 'full_text',
    text_source: 'https://vi.wikisource.org/wiki/Truy%E1%BB%87n_Ki%E1%BB%81u',
    text_license: 'CC BY-SA 4.0 · Văn bản được chép từ Wikisource; cần ghi công và giữ cùng giấy phép khi chia sẻ bản chuyển thể.',
    cover_source: 'https://tuoitre.vn/truyen-kieu---ban-co-nhat---khac-in-nam-1866-55511.htm',
    cover_edition: 'Bìa bản tái bản NXB Nghệ An từ bản Liễu Văn Đường khắc in năm 1866',
    chapters: truyenKieu.chapters,
  },
  {
    id: 'full-cung-oan',
    title: 'Cung oán ngâm khúc',
    author: 'Nguyễn Gia Thiều',
    category: 'Khúc ngâm',
    description: 'Toàn văn khúc ngâm về thân phận người cung nữ; chia phần để tiếp tục đọc thuận tiện.',
    total_pages: 36,
    reading_level: 'Người trưởng thành',
    age_groups: ['Người trưởng thành', 'Trung niên'],
    spine_color: '#795A43',
    cover_color: '#795A43',
    cover_image: require('../../assets/covers/cung-oan-1905.jpg'),
    badge_text: 'Toàn văn',
    content_kind: 'full_text',
    text_source: 'https://vi.wikisource.org/wiki/Cung_o%C3%A1n_ng%C3%A2m_kh%C3%BAc_(b%E1%BA%A3n_ph%E1%BB%95_bi%E1%BA%BFn)',
    text_license: 'CC BY-SA 4.0 · Văn bản được chép từ Wikisource; cần ghi công và giữ cùng giấy phép khi chia sẻ bản chuyển thể.',
    cover_source: 'https://vi.wikisource.org/wiki/T%E1%BA%ADp_tin:Cung_oan_ngam_khuc_1905.pdf',
    cover_edition: 'Trang nhan đề bản Huế, 1905 (ảnh quét bản in)',
    chapters: cungOan.chapters,
  },
  {
    id: 'full-chinh-phu-ngam',
    title: 'Chinh phụ ngâm',
    author: 'Đặng Trần Côn · bản dịch thường gán cho Đoàn Thị Điểm',
    category: 'Khúc ngâm',
    description: 'Toàn văn bản diễn Nôm thường gán cho Đoàn Thị Điểm; chia thành các phần theo câu thơ.',
    total_pages: 48,
    reading_level: 'Người trưởng thành',
    age_groups: ['Thanh thiếu niên', 'Người trưởng thành', 'Trung niên'],
    spine_color: '#A26336',
    cover_color: '#A26336',
    cover_image: require('../../assets/covers/chinh-phu-ngam-user.png'),
    badge_text: 'Toàn văn',
    content_kind: 'full_text',
    text_source: 'https://vi.wikisource.org/wiki/Chinh_ph%E1%BB%A5_ng%C3%A2m_(%C4%90o%C3%A0n_Th%E1%BB%8B_%C4%90i%E1%BB%83m_d%E1%BB%8Bch)',
    text_license: 'CC BY-SA 4.0 · Văn bản được chép từ Wikisource; cần ghi công và giữ cùng giấy phép khi chia sẻ bản chuyển thể.',
    cover_source: 'https://hopsach.vn/chinh-phu-ngam-xb-1957',
    cover_edition: 'Bìa ấn bản Bộ Giáo Dục xuất bản, 1957',
    chapters: chinhPhu.chapters,
  },
  {
    id: 'book-con-chim-xanh-biec-bay-ve',
    title: 'Con chim xanh biếc bay về',
    author: 'Nguyễn Nhật Ánh',
    category: 'Tình cảm',
    description: 'Truyện dài về tình yêu, tình người và hành trình mưu sinh của người trẻ giữa Sài Gòn.',
    total_pages: 391,
    reading_level: 'Người trưởng thành',
    age_groups: ['Thanh thiếu niên', 'Người trưởng thành'],
    spine_color: '#39808A',
    cover_color: '#FBF8F0',
    cover_aspect_ratio: 319 / 483,
    cover_image: require('../../assets/covers/con-chim-xanh-biec-bay-ve.png'),
    badge_text: 'Cẩm nang đọc',
    content_kind: 'book_info',
    speech_language: 'vi-VN',
    chapters: conChimGuide,
  },
  ...[
    { ...chiPheo, cover_image: require('../../assets/covers/chi-pheo-nam-cao.jpg') },
    { ...laoHac, cover_image: require('../../assets/covers/lao-hac-nam-cao.jpg') },
    { ...gioLanhDauMua, cover_image: require('../../assets/covers/gio-lanh-dau-mua-thach-lam.jpg') },
    {
      ...timeMachine,
      cover_image: require('../../assets/covers/the-time-machine-1895.png'),
      chapters: timeMachine.chapters.map((chapter, index) => index === 0 ? {
        ...chapter,
        audioSource: require('../../assets/audiobooks/time-machine-chapter-1.mp3'),
        audioNarrator: 'Mark Nelson · LibriVox',
      } : chapter),
    },
  ],
  ...bookSummaries,
  ...comicBooks,
  doraemonVolume27,
  shinVolume1,
];

export const bookCategories = [
  'Tất cả',
  ...new Set([...comicBooks, ...sampleBooks].map((book) => book.category).filter(Boolean)),
];

export default sampleBooks;
