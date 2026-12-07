const fs = require('node:fs');
const path = require('node:path');
const book = require('./src/data/chi-pheo.json');

const sourceUrl = 'https://vi.wikisource.org/w/index.php?title=Ch%C3%AD_Ph%C3%A8o&oldid=181637';
const fullText = book.chapters.map(({ content }) => content).join('\n\n');
const sections = fullText.split(/^[ \t]*⁂[ \t]*$/m).map((section) => section.trim());

if (sections.length !== 8 || sections.some((section) => !section) || fullText.length < 50_000) {
  throw new Error('Dữ liệu Chí Phèo không khớp với bản toàn văn dự kiến.');
}

const parts = [
  ['Tiếng chửi đầu làng Vũ Đại', sections.slice(0, 1)],
  ['Quá khứ lương thiện và án tù oan nghiệt', sections.slice(1, 2)],
  ['Con quỷ dữ của làng Vũ Đại', sections.slice(2, 5)],
  ['Đêm trăng vườn chuối và bát cháo hành của Thị Nở', sections.slice(5, 6)],
  ['Bi kịch bị cự tuyệt quyền làm người', sections.slice(6)],
];

function sqlText(value) {
  return "E'" + value.replace(/\\/g, '\\\\').replace(/'/g, "''") + "'";
}

const bookTitle = sqlText(book.title + ' (Toàn văn)');
const author = sqlText(book.author);
const values = parts.map(([title, passages], index) => {
  const partNumber = index + 1;
  return [
    partNumber,
    sqlText('PHẦN ' + partNumber),
    sqlText(title),
    sqlText(passages.join('\n\n⁂\n\n')),
  ].join(', ');
});

const blockTag = '$chi_pheo_import$';
const sqlBody = [
  'DECLARE',
  '  target_book_id uuid;',
  '  part record;',
  'BEGIN',
  "  PERFORM pg_advisory_xact_lock(hashtext('bookhaven:chi-pheo-full'));",
  '',
  '  SELECT id INTO target_book_id',
  '  FROM public.books',
  '  WHERE title = ' + bookTitle + ' AND author = ' + author,
  '  ORDER BY id',
  '  LIMIT 1;',
  '',
  '  IF target_book_id IS NULL THEN',
  '    INSERT INTO public.books (title, author, category, age_rating, cover_color, spine_color, badge_text, has_ai_voice, total_pages, description)',
  '    VALUES (' + [
    bookTitle, author, sqlText(book.category), "'all'", sqlText(book.cover_color),
    sqlText(book.spine_color), sqlText(book.badge_text), 'false',
    book.total_pages, sqlText(book.description),
  ].join(', ') + ')',
  '    RETURNING id INTO target_book_id;',
  '  END IF;',
  '',
  '  FOR part IN',
  '    SELECT * FROM (VALUES',
  '      ' + values.map((row) => '(' + row + ')').join(',\n      '),
  '    ) AS incoming(chapter_number, part_label, title, content)',
  '  LOOP',
  '    UPDATE public.chapters',
  '    SET part_label = part.part_label, title = part.title, content = part.content',
  '    WHERE book_id = target_book_id AND chapter_number = part.chapter_number;',
  '',
  '    IF NOT FOUND THEN',
  '      INSERT INTO public.chapters (book_id, chapter_number, part_label, title, content, audio_url, duration_seconds)',
  '      VALUES (target_book_id, part.chapter_number, part.part_label, part.title, part.content, NULL, 0);',
  '    END IF;',
  '  END LOOP;',
  'END;',
].join('\n');

if (sqlBody.includes(blockTag)) {
  throw new Error('Dấu giới hạn khối SQL bị trùng với nội dung sách.');
}

const txt = [
  'CHÍ PHÈO',
  'Tác giả: Nam Cao (1941)',
  'Nguồn đối chiếu: ' + sourceUrl,
  '',
  fullText,
  '',
].join('\n');

const sql = [
  '-- Chí Phèo (Toàn văn), Nam Cao (1941).',
  '-- Nguồn đối chiếu: ' + sourceUrl,
  '-- Chia thành 5 phần; không đính kèm audio.',
  'DO ' + blockTag,
  sqlBody,
  blockTag + ';',
  '',
].join('\n');

fs.writeFileSync(path.join(__dirname, 'chi-pheo-full.txt'), txt, 'utf8');
fs.writeFileSync(path.join(__dirname, 'chi-pheo-supabase.sql'), sql, 'utf8');
console.log('Đã xuất chi-pheo-full.txt và chi-pheo-supabase.sql (' + parts.length + ' phần cho Supabase).');
