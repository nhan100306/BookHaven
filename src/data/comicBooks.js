import comicTextPages from './comicTextPages';

const comics = [
  {
    id: 'den-dom-dom',
    title: 'Đèn đom đóm',
    color: '#355A63',
    description: 'Linh muốn thắp sáng lối về làng mà vẫn để đom đóm bay tự do.',
    cover: require('../../assets/comics/den-dom-dom-cover.jpg'),
    pages: [
      [require('../../assets/comics/den-dom-dom-1.jpg'), 'Chiếc lọ rỗng', 'Lối về làng tối quá. Linh cầm chiếc lọ ra bờ cỏ, định mượn vài đốm sáng của đom đóm.'],
      [require('../../assets/comics/den-dom-dom-2.jpg'), 'Dấu sỏi trắng', 'Linh nhìn những đốm sáng đuổi nhau qua đám lau. “Cứ bay đi nhé.” Cô cất lọ và xếp sỏi trắng dọc lối mòn.'],
      [require('../../assets/comics/den-dom-dom-3.jpg'), 'Thử đường', 'Sau cơn mưa, Linh hạ thấp chiếc đèn. Sỏi ướt bắt ánh sáng, dẫn cả cô lẫn chú chó nhỏ qua chỗ đường trơn.'],
      [require('../../assets/comics/den-dom-dom-4.jpg'), 'Ai cũng có đường về', 'Tối hôm sau, cả xóm mang đèn ra đi cùng nhau. Bên kia lối sỏi, đom đóm vẫn nhấp nháy trong lau.'],
    ],
  },
  {
    id: 'meo-tiem-sach',
    title: 'Chú mèo ở tiệm sách',
    color: '#9F4D39',
    description: 'Mèo Mực phải tìm lại chiếc thẻ đánh dấu trang do chính mình làm rơi.',
    cover: require('../../assets/comics/meo-tiem-sach-cover.jpg'),
    pages: [
      [require('../../assets/comics/meo-tiem-sach-1.jpg'), 'Cú vờn của Mực', 'Chiếc thẻ đỏ ló ra khỏi cuốn sách. Mực chạm nhẹ một cái. Vèo! Chiếc thẻ trượt xuống gầm ghế.'],
      [require('../../assets/comics/meo-tiem-sach-2.jpg'), 'Trang đọc dở', 'Cậu bạn đeo kính quay lại và lục tìm khắp kệ. Mực ngó sau chân ghế, thấy một góc giấy đỏ nhô ra.'],
      [require('../../assets/comics/meo-tiem-sach-3.jpg'), 'Một cái móc chân', 'Mực nằm bẹp xuống sàn, thò chân vào khe hẹp rồi kéo chiếc thẻ ra. Lần này cậu giữ thật chặt.'],
      [require('../../assets/comics/meo-tiem-sach-4.jpg'), 'Chỗ ấm nhất tiệm', '“Tìm được rồi!” Cậu bạn mở sách đọc tiếp. Mực cuộn tròn dưới chân ghế, ngủ ngon như chưa từng gây chuyện.'],
    ],
  },
  {
    id: 'chuyen-tau-tren-may',
    title: 'Chuyến tàu trên mây',
    color: '#526D9A',
    description: 'Trên chuyến tàu băng qua mây, Mai giúp một em nhỏ tìm lại chiếc diều.',
    cover: require('../../assets/comics/chuyen-tau-tren-may-cover.jpg'),
    pages: [
      [require('../../assets/comics/chuyen-tau-tren-may-1.jpg'), 'Ga trên trời', 'Mai đeo ba lô tím bước lên toa đỏ. Tàu rời ga, bánh lăn êm như chạy trên bông.'],
      [require('../../assets/comics/chuyen-tau-tren-may-2.jpg'), 'Chiếc diều mắc lại', 'Tàu dừng giữa tầng mây. Một em nhỏ chỉ ra cửa sổ. “Chị ơi, diều của em mắc ở kia!”'],
      [require('../../assets/comics/chuyen-tau-tren-may-3.jpg'), 'Nắm lấy dây', 'Đầu dây vừa tầm với qua cửa sổ. Mai kéo sợi dây vào trong rồi trao cho em, cả hai vẫn đứng yên trong toa.'],
      [require('../../assets/comics/chuyen-tau-tren-may-4.jpg'), 'Ngọn đồi đầy gió', 'Đến ga cuối, hai chị em trèo lên đồi. Lần này em giữ chắc cuộn dây, còn Mai chạy theo dưới bóng diều xanh.'],
    ],
  },
  {
    id: 'hai-than-chua-mua',
    title: 'Một chiếc ô cho hai',
    color: '#416E61',
    description: 'An và Bình tìm cách đi chung dưới một chiếc ô nhỏ trong cơn mưa tan học.',
    cover: require('../../assets/comics/hai-than-chua-mua-cover.jpg'),
    pages: [
      [require('../../assets/comics/hai-than-chua-mua-1.jpg'), 'Mưa tan học', 'Mưa rơi ngay khi hai bạn ra khỏi cổng trường. An bật chiếc ô cam. “Đi chung với tớ!”'],
      [require('../../assets/comics/hai-than-chua-mua-2.jpg'), 'Vai ai bị ướt?', 'Bình nghiêng ô về phía An. An đẩy lại về phía Bình. Xoay qua xoay lại, mỗi bạn đều ướt một bên vai.'],
      [require('../../assets/comics/hai-than-chua-mua-3.jpg'), 'Đếm đến ba', '“Cùng bước nhé. Một, hai, ba!” Hai bạn giữ ô thẳng, né qua vũng nước rồi bật cười vì suýt va đầu.'],
      [require('../../assets/comics/hai-than-chua-mua-4.jpg'), 'Cốc ca cao nóng', 'Về đến hiên nhà, hai bạn treo ô cho ráo. An đặt hai cốc ca cao lên bàn. “Cái này thì mỗi đứa một cốc!”'],
    ],
  },
  {
    id: 'ban-do-trieu',
    title: 'Bản đồ lúc triều rút',
    color: '#986738',
    description: 'Hai chị em vẽ bản đồ bãi biển rồi phát hiện một chú cua cần giúp.',
    cover: require('../../assets/comics/ban-do-trieu-cover.jpg'),
    pages: [
      [require('../../assets/comics/ban-do-trieu-1.jpg'), 'Những hồ nước tí hon', 'Khi thủy triều rút, Vy và Su ngồi trên bãi vẽ những vũng nước còn lại giữa các hòn đá.'],
      [require('../../assets/comics/ban-do-trieu-2.jpg'), 'Lối ra bị chắn', 'Su thấy một chú cua cứ lùi tới lùi lui trong vũng cạn. Một mảnh nhựa lớn chặn mất lối ra.'],
      [require('../../assets/comics/ban-do-trieu-3.jpg'), 'Gỡ mảnh nhựa', 'Vy đeo găng rồi nhấc mảnh nhựa khỏi mặt nước. Chú cua lách qua khe đá và biến mất trong một cái chớp mắt.'],
      [require('../../assets/comics/ban-do-trieu-4.jpg'), 'Dấu cua trên bản đồ', 'Hai chị em nhặt thêm rác dọc bãi. Về nhà, Su vẽ một chú cua lên bản đồ để nhớ nơi mình đã gặp bạn ấy.'],
    ],
  },
  {
    id: 'vuon-tren-mai',
    title: 'Vườn nhỏ trên mái',
    color: '#7C503F',
    description: 'Nam và bà hàng xóm chăm một chậu cà chua để chia quả cho cả khu nhà.',
    cover: require('../../assets/comics/vuon-tren-mai-cover.jpg'),
    pages: [
      [require('../../assets/comics/vuon-tren-mai-1.jpg'), 'Chậu cây đầu tiên', 'Nam trồng cà chua bi trong một chiếc chậu trên sân thượng. Cậu tính bụng sẽ để dành những quả đầu tiên cho hàng xóm.'],
      [require('../../assets/comics/vuon-tren-mai-2.jpg'), 'Lá rũ xuống', 'Sau một ngày nắng, lá cây rũ xuống. Bà hàng xóm chỉ vào mặt đất khô. “Cháu thử xem đất trong chậu còn ẩm không.”'],
      [require('../../assets/comics/vuon-tren-mai-3.jpg'), 'Đổi chỗ cho cây', 'Hai bà cháu dịch chậu ra khỏi chỗ nắng gắt. Nam tưới chậm quanh gốc rồi đợi nước thấm xuống.'],
      [require('../../assets/comics/vuon-tren-mai-4.jpg'), 'Đĩa cà chua đỏ', 'Vài tuần sau, Nam đem đĩa cà chua đỏ lên bàn chung. Bà hàng xóm cười. “Chậu nhỏ mà đủ chia cả tầng!”'],
    ],
  },
];

export default comics.map(({ id, title, color, description, cover, pages }) => {
  const readingPages = [
    ...pages.map(([comicImage, title, caption]) => ({ comicImage, title, caption })),
    ...comicTextPages[id].map(([title, caption]) => ({ title, caption })),
  ];
  return {
    id: `comic-${id}`,
    title,
    author: 'BookHaven',
    category: 'Truyện tranh',
    description,
    total_pages: readingPages.length,
    age_groups: ['Trẻ em', 'Thanh thiếu niên', 'Người trưởng thành', 'Trung niên'],
    spine_color: color,
    cover_color: color,
    cover_image: cover,
    content_kind: 'comic',
    chapters: readingPages.map((page, index) => ({
      ...page,
      id: `${id}-${index + 1}`,
      chapter_number: index + 1,
      part_label: `TRANG ${index + 1}`,
    })),
  };
});
