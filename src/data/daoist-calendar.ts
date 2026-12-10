import {
  BRANCHES,
  CivilDate,
  STEMS,
  addDays,
  canChiDay,
  isValidDate,
  mod,
  solarToLunar,
} from '../lib/calendar';
import { almanac } from '../lib/almanac';

export type NapAmInfo = {
  name: string;
  element: 'Kim' | 'Mộc' | 'Thủy' | 'Hỏa' | 'Thổ';
  meaning: string;
};

const NAP_AM_PAIRS: NapAmInfo[] = [
  { name: 'Hải Trung Kim', element: 'Kim', meaning: 'Vàng ẩn dưới lòng biển' },
  { name: 'Lư Trung Hỏa', element: 'Hỏa', meaning: 'Lửa ủ trong lò luyện' },
  { name: 'Đại Lâm Mộc', element: 'Mộc', meaning: 'Cây cổ thụ rừng sâu' },
  { name: 'Lộ Bàng Thổ', element: 'Thổ', meaning: 'Đất ven đường cái' },
  { name: 'Kiếm Phong Kim', element: 'Kim', meaning: 'Vàng mũi kiếm sắc' },
  { name: 'Sơn Đầu Hỏa', element: 'Hỏa', meaning: 'Lửa rực trên đỉnh núi' },
  { name: 'Giản Hạ Thủy', element: 'Thủy', meaning: 'Nước suối khe ngầm' },
  { name: 'Thành Đầu Thổ', element: 'Thổ', meaning: 'Đất đắp tường thành' },
  { name: 'Bạch Lạp Kim', element: 'Kim', meaning: 'Vàng trong sáp ong' },
  { name: 'Dương Liễu Mộc', element: 'Mộc', meaning: 'Cành liễu mềm ven hồ' },
  { name: 'Tuyền Trung Thủy', element: 'Thủy', meaning: 'Nước giếng trong mát' },
  { name: 'Ốc Thượng Thổ', element: 'Thổ', meaning: 'Đất ngói trên mái nhà' },
  { name: 'Tích Lịch Hỏa', element: 'Hỏa', meaning: 'Lửa sấm sét giữa mây' },
  { name: 'Tùng Bách Mộc', element: 'Mộc', meaning: 'Gỗ tùng bách bền bỉ' },
  { name: 'Trường Lưu Thủy', element: 'Thủy', meaning: 'Dòng sông chảy dài' },
  { name: 'Sa Trung Kim', element: 'Kim', meaning: 'Vàng lẫn trong bãi cát' },
  { name: 'Sơn Hạ Hỏa', element: 'Hỏa', meaning: 'Ánh lửa dưới chân núi' },
  { name: 'Bình Địa Mộc', element: 'Mộc', meaning: 'Cây xanh đồng bằng' },
  { name: 'Bích Thượng Thổ', element: 'Thổ', meaning: 'Đất vách nhà vững chãi' },
  { name: 'Kim Bạch Kim', element: 'Kim', meaning: 'Vàng lá tinh luyện' },
  { name: 'Phú Đăng Hỏa', element: 'Hỏa', meaning: 'Ngọn đèn thắp sáng đêm' },
  { name: 'Thiên Hà Thủy', element: 'Thủy', meaning: 'Nước sông Ngân mưa rơi' },
  { name: 'Đại Trạch Thổ', element: 'Thổ', meaning: 'Đất nền rộng lớn' },
  { name: 'Thoa Xuyến Kim', element: 'Kim', meaning: 'Vàng trang sức tinh xảo' },
  { name: 'Tang Đố Mộc', element: 'Mộc', meaning: 'Gỗ dâu nuôi tằm' },
  { name: 'Đại Khê Thủy', element: 'Thủy', meaning: 'Nước khe suối lớn' },
  { name: 'Sa Trung Thổ', element: 'Thổ', meaning: 'Đất phù sa pha cát' },
  { name: 'Thiên Thượng Hỏa', element: 'Hỏa', meaning: 'Ánh mặt trời trên cao' },
  { name: 'Thạch Lựu Mộc', element: 'Mộc', meaning: 'Cây lựu mọc trên đá' },
  { name: 'Đại Hải Thủy', element: 'Thủy', meaning: 'Nước biển lớn bao la' },
];

export function sexagenaryIndex(canChi: string): number | null {
  const parts = canChi.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const s = STEMS.indexOf(parts[0]);
  const b = BRANCHES.indexOf(parts[1]);
  if (s < 0 || b < 0 || (s % 2) !== (b % 2)) return null;
  for (let i = 0; i < 60; i++) {
    if (i % 10 === s && i % 12 === b) return i;
  }
  return null;
}

export function napAmForCanChi(canChi: string): NapAmInfo {
  const idx = sexagenaryIndex(canChi);
  if (idx === null) return NAP_AM_PAIRS[0];
  return NAP_AM_PAIRS[Math.floor(idx / 2)];
}

export type DaoistEventCategory = 'tam-nguyen' | 'ngu-lap' | 'thanh-dan' | 'hoa-giap' | 'bat-tiet';

export type DaoistEvent = {
  id: string;
  title: string;
  category: DaoistEventCategory;
  description: string;
  remindable: boolean;
};

const LUNAR_DAOIST_EVENTS: Record<string, Omit<DaoistEvent, 'id'>[]> = {
  '1/1': [
    {
      title: 'Thiên Lạp & Nguyên Thủy Thiên Tôn Đản',
      category: 'ngu-lap',
      description: 'Ngày đầu Ngũ Lạp trong truyền thống Đạo giáo — tưởng nhớ gia tiên và khởi đầu năm mới thanh tịnh.',
      remindable: true,
    },
  ],
  '9/1': [
    {
      title: 'Vía Ngọc Hoàng Thượng Đế',
      category: 'thanh-dan',
      description: 'Ngày Ngọc Hoàng Đản theo tín ngưỡng Đạo giáo dân gian, giữ tâm sáng và làm việc thiện lành.',
      remindable: false,
    },
  ],
  '15/1': [
    {
      title: 'Thượng Nguyên (Rằm tháng Giêng)',
      category: 'tam-nguyen',
      description: 'Tiết đầu trong Tam Nguyên, gửi gắm mong ước bình an, thuận hòa cho gia đình đầu năm.',
      remindable: true,
    },
  ],
  '15/2': [
    {
      title: 'Thánh Đản Thái Thượng Lão Quân',
      category: 'thanh-dan',
      description: 'Ngày tưởng nhớ Lão Tử — bậc tổ sư truyền lại Đạo Đức Kinh với tinh thần vô vi và khiêm nhu.',
      remindable: true,
    },
  ],
  '3/3': [
    {
      title: 'Vía Huyền Thiên Thượng Đế (Thượng Tỵ)',
      category: 'thanh-dan',
      description: 'Dịp gột rửa bụi trần, chăm chút nếp sống giản dị và điều độ thân tâm.',
      remindable: false,
    },
  ],
  '14/4': [
    {
      title: 'Vía Lữ Tổ Thuần Dương (Lữ Động Tân)',
      category: 'thanh-dan',
      description: 'Ngày tưởng nhớ vị tổ sư Đạo gia nổi tiếng về lòng nhân hậu và tu dưỡng tinh thần.',
      remindable: false,
    },
  ],
  '5/5': [
    {
      title: 'Địa Lạp (Ngũ Lạp)',
      category: 'ngu-lap',
      description: 'Một trong năm ngày Lạp Đạo giáo, gắn với Tết Đoan Ngọ giữa hạ để tưởng nhớ cội nguồn.',
      remindable: true,
    },
  ],
  '18/5': [
    {
      title: 'Vía Trương Đạo Lăng Thiên Sư',
      category: 'thanh-dan',
      description: 'Ngày kỷ niệm bậc Thiên Sư khai sáng truyền thống Chính Nhất Đạo giáo.',
      remindable: false,
    },
  ],
  '7/7': [
    {
      title: 'Đạo Đức Lạp (Ngũ Lạp)',
      category: 'ngu-lap',
      description: 'Ngày Đạo Đức Lạp tưởng nhớ tổ tiên mùa thu, giữ lòng hiếu kính và hòa thuận.',
      remindable: true,
    },
  ],
  '15/7': [
    {
      title: 'Trung Nguyên (Rằm tháng Bảy)',
      category: 'tam-nguyen',
      description: 'Tiết giữa trong Tam Nguyên — dịp tri ân ông bà tổ tiên, buông bớt chấp niệm.',
      remindable: true,
    },
  ],
  '9/9': [
    {
      title: 'Tết Trùng Cửu & Vía Đấu Mẫu Nguyên Quân',
      category: 'thanh-dan',
      description: 'Ngày lên cao ngắm cảnh thu, kính lão trọng thọ và giữ thân tâm khoáng đạt.',
      remindable: false,
    },
  ],
  '1/10': [
    {
      title: 'Dân Tuế Lạp (Ngũ Lạp)',
      category: 'ngu-lap',
      description: 'Ngày Lạp đầu đông trong Ngũ Lạp, chăm lo việc nhà và nhớ ơn gia tiên.',
      remindable: true,
    },
  ],
  '15/10': [
    {
      title: 'Hạ Nguyên (Rằm tháng Mười)',
      category: 'tam-nguyen',
      description: 'Tiết cuối trong Tam Nguyên — tạ ơn mùa màng, nhìn lại một năm sống ngay thẳng.',
      remindable: true,
    },
  ],
  '8/12': [
    {
      title: 'Vương Hầu Lạp (Lạp Bát)',
      category: 'ngu-lap',
      description: 'Ngày Lạp cuối năm trong Ngũ Lạp, thu vén gia đình đón mùa xuân sắp tới.',
      remindable: true,
    },
  ],
};

const BAT_TIET_NOTES: Record<string, string> = {
  'Lập xuân': 'Bát Tiết · Khởi đầu mùa xuân, vạn vật sinh sôi.',
  'Xuân phân': 'Bát Tiết · Ngày và đêm cân bằng giữa mùa xuân.',
  'Lập hạ': 'Bát Tiết · Khởi đầu mùa hạ, dương khí thịnh.',
  'Hạ chí': 'Bát Tiết · Ngày dài nhất năm, âm dương giao chuyển (Linh Bảo Thiên Tôn).',
  'Lập thu': 'Bát Tiết · Khởi đầu mùa thu, khí trời dần mát.',
  'Thu phân': 'Bát Tiết · Ngày và đêm cân bằng giữa mùa thu.',
  'Lập đông': 'Bát Tiết · Khởi đầu mùa đông, thích hợp nghỉ ngơi tàng dưỡng.',
  'Đông chí': 'Bát Tiết · Nhất Dương Lai Phục — dương khí bắt đầu nảy nở trở lại.',
};

export function daoistEventsForDate(d: CivilDate): DaoistEvent[] {
  const out: DaoistEvent[] = [];
  const l = solarToLunar(d);
  if (!l.leap) {
    const entries = LUNAR_DAOIST_EVENTS[`${l.day}/${l.month}`];
    if (entries) {
      entries.forEach((item, idx) => {
        out.push({ id: `lunar-${l.month}-${l.day}-${idx}`, ...item });
      });
    }
  }

  const cc = canChiDay(d);
  if (cc === 'Canh Thân') {
    out.push({
      id: 'hoa-giap-canh-than',
      title: 'Ngày Canh Thân · Tĩnh tâm giữ mình',
      category: 'hoa-giap',
      description: 'Theo nếp cổ Đạo gia, ngày Canh Thân thích hợp ăn thanh đạm, giảm lo nghĩ và giữ tâm yên tĩnh.',
      remindable: false,
    });
  } else if (cc === 'Giáp Tý') {
    out.push({
      id: 'hoa-giap-giap-ty',
      title: 'Ngày Giáp Tý · Khởi đầu 60 Hoa Giáp',
      category: 'hoa-giap',
      description: 'Ngày mở đầu chu kỳ 60 ngày Lục Thập Hoa Giáp mới, thuận lợi sắp xếp lại nếp sinh hoạt.',
      remindable: false,
    });
  }

  const prev = addDays(d, -1);
  if (isValidDate(prev)) {
    const termNow = almanac(d).term;
    const termPrev = almanac(prev).term;
    if (termNow !== termPrev && BAT_TIET_NOTES[termNow]) {
      out.push({
        id: `bat-tiet-${termNow}`,
        title: `Tiết ${termNow}`,
        category: 'bat-tiet',
        description: BAT_TIET_NOTES[termNow],
        remindable: true,
      });
    }
  }
  return out;
}

const HOUR_WELLNESS: { branchName: string; timeRange: string; hourTip: string }[] = [
  { branchName: 'Giờ Tý', timeRange: '23:00–01:00', hourTip: 'Giờ Tý âm cực dương sinh: nên ngủ yên sâu giấc để dưỡng tinh thần.' },
  { branchName: 'Giờ Sửu', timeRange: '01:00–03:00', hourTip: 'Giờ Sửu: ngủ say giúp cơ thể tự điều hòa, tránh thức khuya xem màn hình.' },
  { branchName: 'Giờ Dần', timeRange: '03:00–05:00', hourTip: 'Giờ Dần: giữ ấm vùng ngực bụng khi gần sáng, thở chậm đều.' },
  { branchName: 'Giờ Mão', timeRange: '05:00–07:00', hourTip: 'Giờ Mão bình minh: vươn vai hít thở khí trời sáng và uống ngụm nước ấm.' },
  { branchName: 'Giờ Thìn', timeRange: '07:00–09:00', hourTip: 'Giờ Thìn: dùng bữa sáng ấm vừa đủ, bắt đầu việc cần sự minh mẫn.' },
  { branchName: 'Giờ Tỵ', timeRange: '09:00–11:00', hourTip: 'Giờ Tỵ: làm việc tập trung điều độ, thỉnh thoảng đứng dậy thả lỏng vai gáy.' },
  { branchName: 'Giờ Ngọ', timeRange: '11:00–13:00', hourTip: 'Giờ Ngọ dương cực âm sinh: ăn trưa nhẹ nhàng và chợp mắt ngắn chừng mười lăm phút.' },
  { branchName: 'Giờ Mùi', timeRange: '13:00–15:00', hourTip: 'Giờ Mùi: uống nước lọc ấm, xử lý công việc nhịp nhàng không vội vã.' },
  { branchName: 'Giờ Thân', timeRange: '15:00–17:00', hourTip: 'Giờ Thân: thích hợp đọc sách, học tập và vận động nhẹ buổi xế.' },
  { branchName: 'Giờ Dậu', timeRange: '17:00–19:00', hourTip: 'Giờ Dậu hoàng hôn: thu xếp xong việc trong ngày, quây quần bữa cơm gia đình.' },
  { branchName: 'Giờ Tuất', timeRange: '19:00–21:00', hourTip: 'Giờ Tuất: tản bộ nhẹ, nghe một đoạn kinh điển hoặc trò chuyện êm ấm.' },
  { branchName: 'Giờ Hợi', timeRange: '21:00–23:00', hourTip: 'Giờ Hợi: buông bớt việc trong ngày, giữ phòng yên ánh sáng dịu để chuẩn bị nghỉ.' },
];

const SEASON_BY_TERM: Record<string, string> = {
  'Lập xuân': 'Đầu xuân ấm dần: đi bộ ngoài trời sáng sớm, mở lòng đón khởi đầu mới.',
  'Vũ thủy': 'Mưa xuân ẩm nhẹ: ăn uống thanh đạm ấm bụng, tránh nơi gió lùa ẩm lạnh.',
  'Kinh trập': 'Khí xuân vươn dậy: co duỗi gân cốt nhẹ nhàng, giữ tâm hòa dịu.',
  'Xuân phân': 'Xuân phân quân bình: giữ nhịp ăn ngủ đều đặn giữa ngày và đêm.',
  'Thanh minh': 'Tiết Thanh minh trong sáng: tảo mộ tưởng nhớ tổ tiên và hít thở khí đồng.',
  'Cốc vũ': 'Cuối xuân mưa nhuần: giảm đồ quá cay nóng, giữ tâm bình thản.',
  'Lập hạ': 'Đầu hạ dương vượng: uống đủ nước, giữ lòng bình tĩnh giữa tiết nóng.',
  'Tiểu mãn': 'Nắng đầu hè lên: ngủ trưa ngắn dưỡng tinh thần, tránh làm quá sức giữa trưa.',
  'Mang chủng': 'Mùa bận rộn: xen kẽ nghỉ ngắn, giữ sự thảnh thơi trong tâm trí.',
  'Hạ chí': 'Giữa hạ ngày dài: thức dậy sớm khi mát trời, ăn nhiều rau quả thanh mát.',
  'Tiểu thử': 'Nắng gắt tăng dần: tránh nắng gắt buổi trưa, giữ tâm không nóng nảy.',
  'Đại thử': 'Đỉnh điểm mùa hạ: uống nước từng ngụm nhỏ đều đặn, nghỉ ngơi nơi thoáng mát.',
  'Lập thu': 'Gió thu chớm về: sáng sớm tập thở sâu khoan thai, buông bớt phiền lo.',
  'Xử thử': 'Hơi nóng lui dần: đi ngủ sớm hơn mùa hạ để dưỡng sức.',
  'Bạch lộ': 'Sương sớm bắt đầu se: giữ ấm cổ và bàn chân vào lúc sáng sớm.',
  'Thu phân': 'Thu phân cân bằng: đọc sách, đi dạo công viên và giữ nếp sống điều độ.',
  'Hàn lộ': 'Khí thu se lạnh: mặc thêm áo mỏng lúc tối, uống trà ấm nhẹ.',
  'Sương giáng': 'Cuối thu sương nhiều: ăn cơm ấm nóng dễ tiêu, giữ thân tâm an ổn.',
  'Lập đông': 'Đầu đông thu liễm: ngủ sớm hơn một chút, tránh thức khuya mất sức.',
  'Tiểu tuyết': 'Trời lạnh dần: giữ ấm lưng và bàn chân, ngâm chân nước ấm buổi tối.',
  'Đại tuyết': 'Giữa đông khí lạnh sâu: giữ ấm cơ thể, ngủ đủ giấc, bớt lao tâm quá độ.',
  'Đông chí': 'Nhất Dương Lai Phục: giữ lòng an tĩnh, nuôi dưỡng năng lượng cho chu kỳ mới.',
  'Tiểu hàn': 'Rét đậm đầu tháng chạp: ăn thức ăn ấm vừa, tránh gió lùa sáng sớm.',
  'Đại hàn': 'Cuối đông lạnh nhất: thu vén công việc gọn gàng, giữ nếp nhà ấm êm.',
};

export function wellnessForHourAndTerm(hour: number, term: string) {
  const branchIndex = mod(Math.floor(mod(hour + 1, 24) / 2), 12);
  const slot = HOUR_WELLNESS[branchIndex];
  return {
    ...slot,
    seasonTip: SEASON_BY_TERM[term] ?? 'Giữ nhịp ăn ngủ điều độ, làm việc vừa sức và dành vài phút tĩnh tâm mỗi ngày.',
  };
}

export type TichQuaiInfo = {
  lunarMonth: number;
  hexagram: string;
  symbol: string;
  title: string;
  summary: string;
};

const TICH_QUAI_BY_MONTH: Record<number, Omit<TichQuaiInfo, 'lunarMonth'>> = {
  11: { hexagram: 'Phục', symbol: '䷗', title: 'Nhất Dương sinh', summary: 'Dưới lớp âm dày, một hào dương đầu tiên nảy mầm trở lại.' },
  12: { hexagram: 'Lâm', symbol: '䷒', title: 'Nhị Dương trưởng', summary: 'Dương khí tiếp tục lớn lên, chuẩn bị đón mùa xuân mới.' },
  1: { hexagram: 'Thái', symbol: '䷊', title: 'Tam Dương khai thái', summary: 'Âm dương giao hòa cân bằng, vạn vật thông suốt nảy nở.' },
  2: { hexagram: 'Đại Tráng', symbol: '䷡', title: 'Tứ Dương thịnh', summary: 'Khí xuân mạnh mẽ tiến lên, vẫn cần giữ tiết độ ngay thẳng.' },
  3: { hexagram: 'Quải', symbol: '䷪', title: 'Ngũ Dương quyết', summary: 'Dương khí tràn đầy, gạt bỏ bớt điều nặng nề cuối xuân.' },
  4: { hexagram: 'Càn', symbol: '䷀', title: 'Thuần Dương', summary: 'Sáu hào đều dương, biểu trưng cho sức sống sáng tỏ đầu hạ.' },
  5: { hexagram: 'Cấu', symbol: '䷫', title: 'Nhất Âm sinh', summary: 'Giữa đỉnh cao mùa hạ, một hào âm đầu tiên âm thầm xuất hiện.' },
  6: { hexagram: 'Độn', symbol: '䷠', title: 'Nhị Âm trưởng', summary: 'Khí âm lớn dần, nhắc người khéo biết lúc lui để giữ sức.' },
  7: { hexagram: 'Bĩ', symbol: '䷌', title: 'Tam Âm bế', summary: 'Âm dương tạm tách, thích hợp quay vào bên trong tu sửa mình.' },
  8: { hexagram: 'Quan', symbol: '䷓', title: 'Tứ Âm quan sát', summary: 'Khí trời thu lắng trong, dễ lặng lẽ quan sát và suy ngẫm.' },
  9: { hexagram: 'Bác', symbol: '䷖', title: 'Ngũ Âm thu tàng', summary: 'Lá rụng về cội, giữ lại tinh hoa cốt lõi trước khi sang đông.' },
  10: { hexagram: 'Khôn', symbol: '䷁', title: 'Thuần Âm', summary: 'Sáu hào đều âm, thuận theo đất dày mà nghỉ ngơi tàng dưỡng.' },
};

export function tichQuaiForLunarMonth(lunarMonth: number): TichQuaiInfo {
  const m = mod(lunarMonth - 1, 12) + 1;
  return { lunarMonth: m, ...TICH_QUAI_BY_MONTH[m] };
}
