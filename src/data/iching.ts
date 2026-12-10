import { BRANCHES, CivilDate, canChiDay, mod, solarToLunar } from '../lib/calendar';
import { sexagenaryIndex } from './daoist-calendar';

export type TrigramInfo = {
  num: number; // 1=Càn .. 8=Khôn (Tiên Thiên Bát Quái)
  name: string;
  symbol: string;
  nature: string;
  mask: number; // bit0=bottom, bit1=mid, bit2=top (1=Dương, 0=Âm)
};

export const TRIGRAMS: TrigramInfo[] = [
  { num: 1, name: 'Càn', symbol: '☰', nature: 'Trời', mask: 0b111 },
  { num: 2, name: 'Đoài', symbol: '☱', nature: 'Đầm', mask: 0b011 },
  { num: 3, name: 'Ly', symbol: '☲', nature: 'Lửa', mask: 0b101 },
  { num: 4, name: 'Chấn', symbol: '☳', nature: 'Sấm', mask: 0b001 },
  { num: 5, name: 'Tốn', symbol: '☴', nature: 'Gió', mask: 0b110 },
  { num: 6, name: 'Khảm', symbol: '☵', nature: 'Nước', mask: 0b010 },
  { num: 7, name: 'Cấn', symbol: '☶', nature: 'Núi', mask: 0b100 },
  { num: 8, name: 'Khôn', symbol: '☷', nature: 'Đất', mask: 0b000 },
];

// Row = lower trigram (1..8), Col = upper trigram (1..8) -> King Wen # (1..64)
const KW_BY_LOWER_UPPER: number[][] = [
  [1, 43, 14, 34, 9, 5, 26, 11],
  [10, 58, 38, 54, 61, 60, 41, 19],
  [13, 49, 30, 55, 37, 63, 22, 36],
  [25, 17, 21, 51, 42, 3, 27, 24],
  [44, 28, 50, 32, 57, 48, 18, 46],
  [6, 47, 64, 40, 59, 29, 4, 7],
  [33, 31, 56, 62, 53, 39, 52, 15],
  [12, 45, 35, 16, 20, 8, 23, 2],
];

type RawHex = [name: string, title: string, advice: string];

const HEX_DATA: Record<number, RawHex> = {
  1: ['Càn', 'Thuần Càn · Trời vận hành', 'Tự cường không nghỉ mà vẫn giữ đức khiêm hạ, tránh nóng vội.'],
  2: ['Khôn', 'Thuần Khôn · Đất dày nâng đỡ', 'Lấy nhu thắng cương, bao dung nhẫn nại và giữ nếp thuận hòa.'],
  3: ['Truân', 'Thủy Lôi Truân · Khởi đầu gian nan', 'Vạn sự khởi đầu còn rối, nên kiên nhẫn gây dựng nền móng vững.'],
  4: ['Mông', 'Sơn Thủy Mông · Khai mở trí tuệ', 'Gặp điều chưa tỏ hãy khiêm tốn học hỏi, giữ tâm chân thành.'],
  5: ['Nhu', 'Thủy Thiên Nhu · Chờ thời chín muồi', 'Chưa tới lúc vội tiến, giữ lòng bình tĩnh ăn ngủ điều độ để dưỡng lực.'],
  6: ['Tụng', 'Thiên Thủy Tụng · Tránh tranh biện', 'Biết dừng đúng lúc, nhường một bước để giữ hòa khí dài lâu.'],
  7: ['Sư', 'Địa Thủy Sư · Kỷ luật chính trực', 'Làm việc có kỷ cương và lòng nhân, dùng sự điềm tĩnh dẫn dắt.'],
  8: ['Tỷ', 'Thủy Địa Tỷ · Thân ái gắn kết', 'Lấy lòng thành kết giao người hiền, đối xử công bằng không thiên vị.'],
  9: ['Tiểu Súc', 'Phong Thiên Tiểu Súc · Tích lũy nhỏ', 'Gom góp từng việc nhỏ mỗi ngày, chớ mong kết quả tức thì.'],
  10: ['Lý', 'Thiên Trạch Lý · Cẩn trọng từng bước', 'Bước đi cẩn trọng giữa đời nhiều va chạm, lễ độ giữ an toàn.'],
  11: ['Thái', 'Địa Thiên Thái · Âm dương giao hòa', 'Thiên thời hanh thông, biết nghĩ xa giữ sự giản dị để phúc bền lâu.'],
  12: ['Bĩ', 'Thiên Địa Bĩ · Tạm lắng chờ thông', 'Khi ngoài đời bế tắc, thu mình giữ đức và trau dồi nội lực bên trong.'],
  13: ['Đồng Nhân', 'Thiên Hỏa Đồng Nhân · Đồng tâm hiệp lực', 'Mở lòng rộng rãi tìm điểm chung, đặt lợi ích chung lên trên.'],
  14: ['Đại Hữu', 'Hỏa Thiên Đại Hữu · Sung túc sáng suốt', 'Được lộc nhiều càng nên khiêm nhường chia sẻ và tránh phô trương.'],
  15: ['Khiêm', 'Địa Sơn Khiêm · Núi ẩn trong đất', 'Cao mà chịu thấp, có công không kể — đạo khiêm giúp mọi sự hanh thông.'],
  16: ['Dự', 'Lôi Địa Dự · An vui có chừng mực', 'Biết vui cùng người mà vẫn giữ tỉnh táo, phòng xa khi còn thuận lợi.'],
  17: ['Tùy', 'Trạch Lôi Tùy · Thuận thời linh hoạt', 'Tùy duyên ứng biến theo lẽ chính, không cố chấp giữ lối cũ.'],
  18: ['Cổ', 'Sơn Phong Cổ · Sửa sang đổi mới', 'Nhìn thẳng chỗ cũ hỏng để bình tĩnh chỉnh sửa, khơi thông trì trệ.'],
  19: ['Lâm', 'Địa Trạch Lâm · Dương khí lớn dần', 'Ân cần gần gũi chăm lo người dưới, giữ nếp kỷ luật ôn hòa.'],
  20: ['Quan', 'Phong Địa Quan · Tĩnh lặng quan sát', 'Lùi một nhịp lặng ngắm toàn cục trước khi quyết định việc lớn.'],
  21: ['Phệ Hạp', 'Hỏa Lôi Phệ Hạp · Gỡ nút thắt', 'Dứt khoát bỏ thói quen vướng mắc, xử lý rõ ràng rành mạch.'],
  22: ['Bí', 'Sơn Hỏa Bí · Vẻ đẹp giản dị', 'Chỉnh trang hình thức vừa phải, lấy thực chất bên trong làm gốc.'],
  23: ['Bác', 'Sơn Địa Bác · Tiết giảm thu tàng', 'Âm thịnh bên ngoài: nên nghỉ ngơi, giữ gìn gốc rễ thay vì mở rộng.'],
  24: ['Phục', 'Địa Lôi Phục · Nhất dương trở lại', 'Ánh sáng mới vừa nhóm lại sau quãng lặng, hãy nâng niu giữ gìn.'],
  25: ['Vô Vọng', 'Thiên Lôi Vô Vọng · Chân thành tự nhiên', 'Giữ lòng ngay thẳng thuận tự nhiên, không tính toán mưu cầu sằng bậy.'],
  26: ['Đại Súc', 'Sơn Thiên Đại Súc · Dưỡng đức dày', 'Tích trữ kiến thức và sức bền sâu dày trước khi bước ra việc lớn.'],
  27: ['Di', 'Sơn Lôi Di · Nuôi dưỡng thân tâm', 'Giữ miệng nói lời lành và ăn uống tiết độ để nuôi dưỡng tinh thần.'],
  28: ['Đại Quá', 'Trạch Phong Đại Quá · Gánh vác vững vàng', 'Áp lực lớn đòi hỏi trụ vững bên trong, biết lúc nào cần san sẻ bớt.'],
  29: ['Khảm', 'Thuần Khảm · Nước chảy qua ghềnh', 'Gặp thử thách chồng chất vẫn giữ lòng thành tín như nước chảy không ngừng.'],
  30: ['Ly', 'Thuần Ly · Lửa sáng nương tựa', 'Giữ trí sáng suốt mà biết nương tựa lẽ phải, chớ nóng nảy quá độ.'],
  31: ['Hàm', 'Trạch Sơn Hàm · Cảm ứng chân thành', 'Lắng nghe bằng tấm lòng rộng mở không thành kiến, mọi người tự gần.'],
  32: ['Hằng', 'Lôi Phong Hằng · Bền bỉ giữ nếp', 'Giữ nhịp sinh hoạt đều đặn mỗi ngày, chậm mà bền còn hơn nhanh mà đứt.'],
  33: ['Độn', 'Thiên Sơn Độn · Biết lùi giữ sức', 'Thấy thời chưa hợp nên thong dong lùi một bước để bảo toàn khí lực.'],
  34: ['Đại Tráng', 'Lôi Thiên Đại Tráng · Sức mạnh có lễ', 'Có sức mạnh càng phải giữ chừng mực, không lấy thế lấn át người khác.'],
  35: ['Tấn', 'Hỏa Địa Tấn · Mặt trời mọc lên', 'Việc thuận lợi tiến tới: dùng sự sáng rõ và ôn hòa để lan tỏa điều hay.'],
  36: ['Minh Di', 'Địa Hỏa Minh Di · Giấu sáng giữ mình', 'Khi hoàn cảnh chưa thuận, thu ánh sáng vào trong mà vẫn giữ chí ngay.'],
  37: ['Gia Nhân', 'Phong Hỏa Gia Nhân · Ấm êm nếp nhà', 'Lấy lời nói chân thật và phép nhà hòa nhã làm gốc cho mọi việc ngoài.'],
  38: ['Khuê', 'Hỏa Trạch Khuê · Hiểu khác biệt', 'Khác góc nhìn chưa hẳn trái lòng: tìm việc nhỏ làm chung trước khi bàn lớn.'],
  39: ['Kiển', 'Thủy Sơn Kiển · Thấy núi dừng bước', 'Phía trước còn trở ngại: dừng lại soi xét mình và tìm bạn hiền trợ giúp.'],
  40: ['Giải', 'Lôi Thủy Giải · Mở nút nhẹ lòng', 'Khó khăn dần tan: buông bớt hiềm khích cũ, xử lý gọn việc cần làm.'],
  41: ['Tổn', 'Sơn Trạch Tổn · Bớt thừa thêm gốc', 'Giảm bớt dục vọng và tiêu pha thừa thãi để nuôi dưỡng phần cốt lõi.'],
  42: ['Ích', 'Phong Lôi Ích · Tăng ích chia sẻ', 'Thấy điều thiện thì nhanh chóng làm, sẵn lòng nâng đỡ lúc người cần.'],
  43: ['Quải', 'Trạch Thiên Quải · Quyết đoán ôn hòa', 'Giải quyết dứt điểm điều bất ổn bằng lẽ phải, không dùng lời gay gắt.'],
  44: ['Cấu', 'Thiên Phong Cấu · Gặp gỡ tỉnh táo', 'Đề phòng điều nhỏ tưởng vô hại nảy mầm lớn dần, giữ mình điềm đạm.'],
  45: ['Tụy', 'Trạch Địa Tụy · Sum họp tụ hội', 'Dịp sum vầy gia đình, tưởng nhớ cội nguồn và chuẩn bị chu đáo từ sớm.'],
  46: ['Thăng', 'Địa Phong Thăng · Cây vươn từng tấc', 'Tiến từng bước chắc chắn như mầm cây vươn từ lòng đất, chớ đốt giai đoạn.'],
  47: ['Khốn', 'Trạch Thủy Khốn · Tĩnh tại giữa thiếu thốn', 'Lúc eo hẹp càng giữ lời nói kiệm ước và niềm tin bền bỉ vào tương lai.'],
  48: ['Tỉnh', 'Thủy Phong Tỉnh · Giếng nước không cạn', 'Gìn giữ giá trị bền vững như giếng trong nuôi cả xóm, chăm bảo dưỡng nền gốc.'],
  49: ['Cách', 'Trạch Hỏa Cách · Đổi mới đúng lúc', 'Thời điểm chín muồi để bỏ thói cũ lỗi thời, thay đổi rõ ràng minh bạch.'],
  50: ['Đỉnh', 'Hỏa Phong Đỉnh · Vững chãi nuôi dưỡng', 'Điều hòa năm vị giữ lòng điềm đạm, trọng người hiền và nếp tốt lâu dài.'],
  51: ['Chấn', 'Thuần Chấn · Sấm động tỉnh thức', 'Bất ngờ xảy đến vẫn giữ tâm không loạn, biến động hóa dịp rà lại mình.'],
  52: ['Cấn', 'Thuần Cấn · Núi lặng dừng đúng lúc', 'Biết dừng đúng chỗ tâm mới an, không để tạp niệm kéo đi khắp nơi.'],
  53: ['Tiệm', 'Phong Sơn Tiệm · Tuần tự từng bước', 'Chậm rãi theo đúng trình tự như chim nhạn bay theo đàn, bền lâu không vấp.'],
  54: ['Quy Muội', 'Lôi Trạch Quy Muội · Xét kỹ nhân duyên', 'Chớ vội chạy theo cảm hứng nhất thời, cân nhắc dài lâu trước khi cam kết.'],
  55: ['Phong', 'Lôi Hỏa Phong · Rực rỡ giữa trưa', 'Giữa lúc thịnh vượng sáng rực, giữ tâm bình thản đề phòng lúc xế chiều.'],
  56: ['Lữ', 'Hỏa Sơn Lữ · Lữ khách khiêm hòa', 'Đi xa hay làm khách đều giữ thái độ mềm mỏng, cẩn trọng nơi đất lạ.'],
  57: ['Tốn', 'Thuần Tốn · Gió thấm nhuần nhẹ nhàng', 'Thuyết phục bằng sự bền bỉ dịu dàng như gió thổi đều, tránh áp đặt.'],
  58: ['Đoài', 'Thuần Đoài · Niềm vui hiền hòa', 'Trao đổi cởi mở chân thành với người thân bạn hữu, chia vui lành mạnh.'],
  59: ['Hoán', 'Phong Thủy Hoán · Tan băng gắn kết', 'Lấy lòng bao dung làm tan hiểu lầm chia cách, nối lại tình cảm gia đình.'],
  60: ['Tiết', 'Thủy Trạch Tiết · Tiết độ vừa phải', 'Đặt giới hạn chi tiêu và làm việc hợp lý; tiết chế vừa đủ mới bền vui.'],
  61: ['Trung Phu', 'Phong Trạch Trung Phu · Thành tín bên trong', 'Lòng chân thật không màu mè tự nhiên cảm hóa được cả người khó tính.'],
  62: ['Tiểu Quá', 'Lôi Sơn Tiểu Quá · Nết khiêm việc nhỏ', 'Làm việc nhỏ cẩn thận hơn mức bình thường, ăn nói nhún nhường nhẹ nhàng.'],
  63: ['Ký Tế', 'Thủy Hỏa Ký Tế · Việc đã thành nên giữ', 'Mọi việc vừa khéo hoàn thành càng phải cẩn thận giữ gìn, chớ chủ quan.'],
  64: ['Vị Tế', 'Hỏa Thủy Vị Tế · Chu kỳ mới sắp mở', 'Chưa xong hẳn nhưng đã thấy ánh sáng phía trước: sắp xếp gọn rồi bước tiếp.'],
};

export type HexagramInfo = {
  number: number; // King Wen 1..64
  name: string;
  title: string;
  symbol: string;
  upper: TrigramInfo;
  lower: TrigramInfo;
  mask: number; // 6-bit mask (bit0 bottom .. bit5 top)
  advice: string;
};

const ALL_HEXAGRAMS: HexagramInfo[] = [];
const HEX_BY_NUM = new Map<number, HexagramInfo>();
const HEX_BY_MASK = new Map<number, HexagramInfo>();

for (let lower = 1; lower <= 8; lower++) {
  for (let upper = 1; upper <= 8; upper++) {
    const number = KW_BY_LOWER_UPPER[lower - 1][upper - 1];
    const [name, title, advice] = HEX_DATA[number];
    const upperT = TRIGRAMS[upper - 1];
    const lowerT = TRIGRAMS[lower - 1];
    const mask = (upperT.mask << 3) | lowerT.mask;
    const info: HexagramInfo = {
      number,
      name,
      title,
      symbol: String.fromCodePoint(0x4dbf + number),
      upper: upperT,
      lower: lowerT,
      mask,
      advice,
    };
    ALL_HEXAGRAMS.push(info);
    HEX_BY_NUM.set(number, info);
    HEX_BY_MASK.set(mask, info);
  }
}

export function hexagramByNumber(num: number): HexagramInfo {
  return HEX_BY_NUM.get(num) ?? HEX_BY_NUM.get(1)!;
}

export function hexagramByMask(mask: number): HexagramInfo {
  return HEX_BY_MASK.get(mask & 0b111111) ?? HEX_BY_NUM.get(1)!;
}

// 60 Quẻ Trực Nhật (hệ Quái Khí Đạo gia - bỏ 4 quẻ Tứ Chính: 51 Chấn, 30 Ly, 58 Đoài, 29 Khảm)
const FOUR_CARDINAL = new Set([51, 30, 58, 29]);
export const SIXTY_DIRECT_HEXAGRAMS: HexagramInfo[] = Array.from({ length: 64 }, (_, i) => i + 1)
  .filter(n => !FOUR_CARDINAL.has(n))
  .map(n => hexagramByNumber(n));

export function dailyDirectHexagram(date: CivilDate): { canChi: string; hexagram: HexagramInfo } {
  const canChi = canChiDay(date);
  const idx = sexagenaryIndex(canChi) ?? 0;
  return {
    canChi,
    hexagram: SIXTY_DIRECT_HEXAGRAMS[mod(idx, SIXTY_DIRECT_HEXAGRAMS.length)],
  };
}

export type MaiHoaResult = {
  lunarDay: number;
  lunarMonth: number;
  lunarYear: number;
  yearBranchNum: number;
  yearBranchName: string;
  hourBranchNum: number;
  hourBranchName: string;
  movingLine: number; // 1..6 (from bottom to top)
  primary: HexagramInfo;
  nuclear: HexagramInfo;
  changed: HexagramInfo;
};

export function maiHoaHexagram(date: CivilDate, hour: number): MaiHoaResult {
  const lunar = solarToLunar(date);
  const yearBranchIdx = mod(lunar.year - 4, 12); // 0=Tý .. 11=Hợi
  const yearBranchNum = yearBranchIdx + 1;
  const hourBranchIdx = mod(Math.floor(mod(hour + 1, 24) / 2), 12);
  const hourBranchNum = hourBranchIdx + 1;

  const upperSum = yearBranchNum + lunar.month + lunar.day;
  const lowerSum = upperSum + hourBranchNum;
  const upperNum = mod(upperSum - 1, 8) + 1;
  const lowerNum = mod(lowerSum - 1, 8) + 1;
  const movingLine = mod(lowerSum - 1, 6) + 1;

  const primary = hexagramByNumber(KW_BY_LOWER_UPPER[lowerNum - 1][upperNum - 1]);
  const lowerNuclear = (primary.mask >> 1) & 0b111;
  const upperNuclear = (primary.mask >> 2) & 0b111;
  const nuclear = hexagramByMask((upperNuclear << 3) | lowerNuclear);
  const changed = hexagramByMask(primary.mask ^ (1 << (movingLine - 1)));

  return {
    lunarDay: lunar.day,
    lunarMonth: lunar.month,
    lunarYear: lunar.year,
    yearBranchNum,
    yearBranchName: BRANCHES[yearBranchIdx],
    hourBranchNum,
    hourBranchName: BRANCHES[hourBranchIdx],
    movingLine,
    primary,
    nuclear,
    changed,
  };
}
