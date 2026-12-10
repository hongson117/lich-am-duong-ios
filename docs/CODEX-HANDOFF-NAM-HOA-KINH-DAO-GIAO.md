# Bản Thiết Kế & Bàn Giao Cho Codex/Astra — Nâng Cấp *Lịch Âm Dương* Lên *Nam Hoa Kinh (Trang Tử)* & Lịch Văn Hóa Đạo Giáo (`v1.1.0`)

> **Tài liệu này dùng làm chuẩn kỹ thuật & nội dung** để giao cho Codex/Astra (hoặc nhóm phát triển) mở rộng ứng dụng **Lịch Âm Dương (`vn.lichamduong.app`)** đang chạy ổn định ở bản **`v1.0.2` (`versionCode 4`)** trên Google Play Production sang bản **`v1.1.0` (`versionCode 5`)**, tích hợp trọn bộ **Nam Hoa Kinh (Trang Tử) — 7 Nội thiên + 15 Ngoại thiên (22 thiên)** theo đúng cấu trúc **Thơ · Trích yếu Hán Việt · Dịch nghĩa · Điển tích · Tranh minh họa · Audio Offline**, cùng **ngày lễ đặc biệt & yếu tố dưỡng sinh – văn hóa Đạo gia / Đạo giáo**.

---

## 1. Hiện Trạng Dự Án Tham Chiếu (`Lịch Âm Dương v1.0.2`)

### 1.1. Đường dẫn làm việc & ràng buộc build Windows
- **Kho mã nguồn chính (Git/Source of truth):** `D:\công việc\Lich van nien`
- **Thư mục staging Android thuần ASCII (BẮT BUỘC khi chạy Gradle/NDK trên Windows):** `D:\APK\LichAmDuong\src`
  - *Cảnh báo:* Đường dẫn có dấu tiếng Việt và khoảng trắng (`D:\công việc\...`) làm gãy NDK/CMake khi biên dịch C++. Mọi lệnh `npx expo prebuild --platform android` và `gradlew.bat` luôn chạy tại `D:\APK\LichAmDuong\src`.
- **Thư mục bàn giao phát hành:** `D:\APK\LichAmDuong\APK\` và `D:\công việc\Lich van nien\google-play\`
- **Khóa ký Google Play Upload Keystore (KHÔNG ĐƯA LÊN GIT):** `C:\Users\ASUS\Documents\Codex\secure-signing\lich-am-duong\lich-am-duong-upload.p12` (alias `lichamduong`, SHA-256 `B6:AE:74:F8:...`, hạn đến `2054-04-08`).
- **Quy tắc Git:** Không tự ý push `main` hay đẩy tệp bản dịch chưa cấp phép, khóa ký hoặc MP3/PNG dung lượng lớn trái cấu hình lên GitHub công khai.

### 1.2. Bản đồ tệp cốt lõi đang vận hành
| Nhóm | Tệp chính | Vai trò hiện tại |
|---|---|---|
| Điều hướng & App | `App.tsx`, `app.json`, `package.json` | 5 tab (`Hôm nay`, `Lịch tháng`, `Ngày giỗ`, `Tĩnh tâm`, `Tiện ích`); `vn.lichamduong.app`, `v1.0.2`, `versionCode 4`. |
| Lịch & Phong tục | `src/lib/calendar.ts`, `src/lib/almanac.ts`, `src/data/lunar-months.json` | Quy đổi Âm–Dương 1900–2100 UTC+7 (`astronomy-engine`), Can Chi, 24 tiết khí, ngày Hoàng Đạo (Đạo–Viễn–Thông–Đạt), 12 Trực, Giờ hoàng đạo, ngày lễ VN. |
| Ngày giỗ & Nhắc lịch | `src/lib/memorials.ts`, `src/lib/reminders.ts`, `src/native/notifications.native.ts` | Lưu ngày giỗ âm lịch, sổ chuẩn bị từng năm, tối đa 50 thông báo cục bộ UTC+7 (`memorials`, `lunarDays`, kênh Android `lich-am-duong-reminders`). |
| Nội dung Đạo Đức Kinh | `src/data/tao-chapters-editorial.json`, `src/data/tao-phonetics.json`, `src/data/tao-illustration-notes.json`, `src/data/quotes.ts` | 81 chương Vương Bật: Thơ lục bát, Hán Việt, Dịch nghĩa, Điển tích (`allusion`), Chú giải Ngô Tất Tố – Nguyễn Đức Tịnh (1942), ghi chú tranh 3 cảnh. |
| Giao diện Đọc & Audio | `src/components/MindfulnessScreen.tsx`, `src/components/TaoChapterContent.tsx`, `src/components/ChapterAudioPlayer.tsx`, `src/lib/speech.ts` | Tìm kiếm không dấu, lọc 6 chủ đề, bookmark, ghi chú riêng, tô sáng câu đang đọc qua `ExpoDomWebView` + 1.100 MP3 offline trong `assets/nam-minh/`. |
| Dữ liệu cá nhân & Backup | `src/lib/personal.ts` | `PersonalData` (`favorites`, `notes`, `reminders`), `encodeFullBackup` / `decodeFullBackup` (JSON v1/v2 ≤ 2 MB). |
| Tranh minh họa & Script | `assets/tao/`, `assets/tao-details/`, `assets/village/`, `scripts/optimize-artwork.mjs`, `scripts/check-artwork.mjs` | `162` file trong `tao/` (7.50 MB), `81` file trong `tao-details/` (11.48 MB, `1024×576` WebP), `31` file trong `village/` (1.82 MB); tổng `21,817,004` bytes. |
| Audio & Build Plugin | `build/generate_nam_minh_audio.mjs`, `plugins/withAndroidReleaseConfig.js` | `1,100` MP3 (`28.21 MB`) từ `vi-VN-NamMinhNeural` (`32k`, `24 kHz`, mono); R8 `minifyEnabled + shrinkResources`, `proguard-android-optimize.txt`, giữ `@JavascriptInterface` & `expo.modules.webview.**`. |
| Kiểm thử | `tests/calendar.test.ts`, `tests/personal.test.ts`, `tests/tao-content.test.ts` | 18 unit test (`npm test`), `npm run typecheck`, `npm run lint`, `npm run assets:check`. |

### 1.3. Thông số kỹ thuật & Ngân sách dung lượng (`v1.0.2` đã kiểm định)
- **Bundle `.aab` hiện tại:** `101,240,871` bytes (~`96.55 MB`); kích thước cài mới Play Store báo: **`59.6 MB`** (trần cơ bản Google Play cho base app bundle là `200 MB` — còn dư ~`140 MB` rất thoải mái).
- **DEX với R8:** `6,017,304` bytes (`1` tệp `classes.dex`, `84.8%` lớp obfuscated, kèm `proguard.map`).
- **Chuẩn Android bắt buộc giữ nguyên:** `targetSdkVersion 36`, `minSdkVersion 24`, `zipalign -P 16 4`, 100% thư viện `.so` 64-bit căn trang 16 KB, không `AD_ID`, không xin quyền bộ nhớ (`READ_MEDIA_*` bị loại bỏ), không khóa `screenOrientation`, **Android Audio 100% Offline** (không gọi `api.msedgeservices.com` trực tiếp từ app).

---

## 2. Phân Tích Đặt Tên Ứng Dụng & Thương Hiệu Google Play

| Phương án | Độ dài | Ưu điểm | Nhược điểm / Rủi ro ASO & Văn hóa |
|---|---|---|---|
| **1. `Lịch Âm Dương - Đạo Giáo`** | 24 / 30 ký tự | Giữ nguyên cụm tìm kiếm mạnh nhất (`Lịch Âm Dương`) ở đầu; người dùng phổ thông hiểu ngay app kết hợp Lịch + Đạo giáo. | Chữ *"Đạo Giáo"* thiên về tôn giáo/nghi lễ dân gian hơn là triết học Lão–Trang (*Đạo Gia*). |
| **2. `Lịch Âm Dương – Đạo Gia`** *(hoặc `Lịch Âm Dương – Lão Trang`)* | 23 / 25 ký tự | Giữ trọn từ khóa `Lịch Âm Dương`; chính xác về mặt học thuật khi trọng tâm sách là **Lão Tử (Đạo Đức Kinh)** và **Trang Tử (Nam Hoa Kinh)** kèm ngày tiết – dưỡng sinh. | Từ *"Đạo Gia"* ít người gõ tìm bằng *"Đạo Giáo"* trên CH Play. |
| **3. `Lịch Đạo Giáo`** | 13 / 30 ký tự | Ngắn gọn, cá tính riêng biệt. | **Bất lợi lớn về ASO:** bỏ mất cụm **`Lịch Âm Dương`** và làm người dùng cũ trên CH Play dễ nhầm tưởng thành app thuần tôn giáo, mất lượt tìm lịch âm / ngày giỗ truyền thống. |

### Quyết định đã chốt về tên ứng dụng
1. **Tên chính thức trên Google Play Store (`Main store listing → App name`):**  
   **ĐÃ CHỐT:** **`Lịch Âm Dương – Đạo Gia`** *(23 / 30 ký tự — giữ từ khóa tìm kiếm chủ lực `Lịch Âm Dương`, chuẩn học thuật Lão–Trang)*. Phần **Mô tả ngắn (80 ký tự)** bổ sung đủ từ khóa: `Lịch Âm Dương, ngày giỗ, Đạo Đức Kinh Lão Tử & Nam Hoa Kinh Trang Tử`.
2. **Tên ngắn dưới icon ngoài màn hình điện thoại (`app.json → expo.name`):**  
   Giữ nguyên **`Lịch Âm Dương`** *(13 ký tự, không bị cắt dấu `...` trên launcher Android/iOS)*.
3. **Package ID & Tài khoản:** Giữ nguyên **`vn.lichamduong.app`** — **tuyệt đối không đổi `package`** để cập nhật thẳng cho người dùng đang cài `v1.0.2`.

---

## 3. Thiết Kế Nội Dung *Nam Hoa Kinh* (Trang Tử) — 22 Thiên (Nội & Ngoại Thiên) — Kiến Trúc 2 Tầng

Khác với *Đạo Đức Kinh* (81 chương ngắn), *Nam Hoa Kinh* dài hơn nhiều nhưng nổi tiếng nhờ hệ thống **ngụ ngôn đặc sắc**. Để vừa giữ màn hình đọc gọn đẹp theo ngôn ngữ `TaoChapterContent.tsx`, vừa hỗ trợ **đọc nguyên văn trọn bộ** bằng mô hình AI TTS `nam-minh-daogia-v1`, dữ liệu được tách thành **2 tầng tệp rõ ràng** (bản tóm tắt tải nhanh + nguyên văn lazy-load theo thiên, 100% dịch mới từ nguyên tác chữ Hán Quách Tượng *public domain* để sạch bản quyền toàn cầu kể cả Mỹ):

### 3.1. Danh mục đủ 22 thiên bắt buộc

#### A. Phần Nội Thiên (7 thiên cốt lõi triết lý Trang Tử)
1. **Tiêu Dao Du (Thiên 1)** · *Tự tại & Tầm nhìn*: Cá Côn hóa chim Bằng; Con ve và chim sẻ; Cây chư lớn mà "vô dụng".
2. **Tề Vật Luận (Thiên 2)** · *Nhìn đa chiều*: Sáo trời – sáo đất – sáo người; Sáng ba chiều bốn (Triêu tam mộ tứ); Trang Chu mộng hóa bướm.
3. **Dưỡng Sinh Chủ (Thiên 3)** · *Thuận nếp sống*: Bào Đinh giải ngưu (lách khe hở không mòn dao); Lão Đam mất – Tần Thất than khóc; Chim trĩ trong lồng vs ngoài đồng.
4. **Nhân Gian Thế (Thiên 4)** · *Ứng xử cõi người*: Tâm trai của Nhan Hồi; Nuôi hổ phải hiểu tính hổ; Cây sồi lớn nơi xã thần (vô dụng mà sống trọn đời).
5. **Đức Sung Phù (Thiên 5)** · *Vẻ đẹp bên trong*: Vương Đài mất chân mà môn đồ đông ngang Khổng Tử; Thân Tủ Gia và Tử Sản; Nước lặng soi được mặt người.
6. **Đại Tông Sư (Thiên 6)** · *An nhiên trước sinh tử*: Chân nhân thuở xưa; Cá quên nhau nơi sông hồ (Tương vong ư giang hồ); Tọa vong (ngồi quên); Ba người bạn Tử Tang Hộ bàn chuyện sống chết.
7. **Ứng Đế Vương (Thiên 7)** · *Trị thế vô vi*: Bồ Y Tử bàn đạo vua Thuấn; Vô Danh Nhân dạy Thiên Căn; Thục – Hốt đục bảy khiếu cho Hỗn Độn.

#### B. Phần Ngoại Thiên (15 thiên mở rộng & ngụ ngôn dân gian)
8. **Biền Mẫu (Thiên 8)** — Ngón chân thừa ngón tay dính: giữ bản tính tự nhiên.
9. **Mã Đề (Thiên 9)** — Vó ngựa trên đồng tuyết: cái khổ của việc uốn nắn quá mức.
10. **Khư Khiếp (Thiên 10)** — Mở hòm cạy tráp: giữ mình giữa trí xảo & danh lợi.
11. **Tại Hựu (Thiên 11)** — Rộng lòng buông thư & Hoàng Đế hỏi đạo Quảng Thành Tử.
12. **Thiên Địa (Thiên 12)** — Đánh mất hạt minh châu (Tượng Võng tìm châu); Ông lão vườn rau từ chối cần vọt lấy nước.
13. **Thiên Đạo (Thiên 13)** — Tĩnh lặng là tấm gương của trời đất; Thợ bánh xe Luân Biển bàn đọc sách cổ nhân.
14. **Thiên Vận (Thiên 14)** — Nhạc hàm trì; Khổng Tử gặp Lão Đam bàn về Nhân Nghĩa.
15. **Khắc Ý (Thiên 15)** — Gọt giũa tâm ý vs Dưỡng thần thanh tĩnh thuần nhất.
16. **Thiện Tính (Thiên 16)** — Sửa tính quay về gốc: thời cổ hòa hợp trước khi tách lìa.
17. **Thu Thủy (Thiên 17)** — Hà Bá ra biển Bắc Hải; Ếch ngồi đáy giếng; Cười Trang Tử câu cá sông Bộc; Cá vui trên cầu Hào Lương (Trang Tử & Huệ Tử).
18. **Chí Lạc (Thiên 18)** — Trang Tử gõ bồn hát khi vợ mất; Cái đầu lâu trên đường sang Sở; Chuyện chim biển Lỗ Hầu.
19. **Đạt Sinh (Thiên 19)** — Kẻ say ngã xe không chết; Ông già lặn thác Lữ Lương; Gà chọi gỗ (Mộc kê); Thợ mộc Tử Khánh gọt giá treo chuông.
20. **Sơn Mộc (Thiên 20)** — Cây lớn vì không có tài, ngỗng bị thịt vì không biết kêu; Bọ ngựa bắt ve không thấy chim sẻ phía sau.
21. **Điền Tử Phương (Thiên 21)** — Học giả chân thật không ở vẻ ngoài; Nhà vẽ tranh cởi trần ngồi yên.
22. **Tri Bắc Du (Thiên 22)** — Tri đi phương Bắc hỏi Vô Vi Vị, Cuồng Khuất và Hoàng Đế; Đạo ở trong kiến, cỏ lác, gạch ngói, phân bùn.

### 3.2. Cấu trúc dữ liệu 2 tầng (`zhuangzi-chapters.json` + `zhuangzi-fulltext.json`)

#### Tầng 1 — Bản tóm tắt tinh gọn: `src/data/zhuangzi-chapters.json`
Mỗi bản ghi tương thích hoàn toàn với tư duy dữ liệu hiện có của `tao-chapters-editorial.json` và `tao-phonetics.json`:
```ts
export type ClassicAllusion = {
  id: string;        // vd: "zz-01-a1"
  title: string;     // vd: "Cá Côn hóa chim Bằng"
  source: string;    // vd: "Nam Hoa Kinh · Tiêu Dao Du"
  story: string;     // Kể lại súc tích, giàu hình ảnh (biên soạn mới)
  connection: string;// Liên hệ đời sống hiện đại
};

export type ZhuangziChapter = {
  chapter: number;   // 1..22
  section: 'noi-thien' | 'ngoai-thien';
  sectionLabel: 'Nội thiên' | 'Ngoại thiên';
  title: string;     // vd: "Tiêu Dao Du"
  subtitle: string;  // vd: "Rong chơi tự tại vượt ngoài khuôn nhỏ"
  topic: string;     // Tự tại | Nhìn đa chiều | Dưỡng sinh | Ứng xử | Vô dụng hữu dụng | Thuận tự nhiên
  poem: string;      // Đúng 8 câu thơ lục bát (4 cặp lục bát) kể trọn mạch mỗi thiên dài (danh sách ngoài preview 2 câu đầu; màn chi tiết hiện đủ 8 câu)
  phonetic: string;  // Trích yếu Hán Việt kinh điển (bản Quách Tượng - public domain)
  translation: string; // Dịch nghĩa & giảng giải cô đọng (biên soạn mới)
  allusions: ClassicAllusion[]; // 2–3 điển tích kinh điển của thiên
  illustrationCaption: string;  // Giải thích chi tiết ý tranh
  notes: string[];   // Chú giải từ vựng (Tiêu dao, Hỗn độn, Tâm trai, Tọa vong...)
  keywords: string[];// Hỗ trợ tìm kiếm không dấu theo tên ngụ ngôn (ca con, bao dinh, ho diep...)
  source: string;    // Wikisource public domain URL (Quách Tượng / Nam Hoa Chân Kinh)
};
```

#### Tầng 2 — Nguyên văn dịch mới trọn vẹn: `src/data/zhuangzi-fulltext.json`
Tách riêng để không làm nặng danh sách chính khi khởi động và phục vụ chế độ **Đọc / Nghe nguyên văn bằng `nam-minh-daogia-v1`**:
```ts
export type ZhuangziFullTextSection = {
  id: string;            // vd: "zz-01-s1"
  heading: string;       // Tiêu đề đoạn ngụ ngôn / luận bàn (vd: "Cá Côn hóa chim Bằng")
  hanVietSnippet?: string; // Câu Hán Việt đầu đoạn (tùy chọn)
  text: string;          // Văn xuôi dịch trọn vẹn từ nguyên tác chữ Hán; câu dài vừa phải, ngắt dấu phẩy/chấm rõ để TTS đọc tự nhiên
};

export type ZhuangziFullTextChapter = {
  chapter: number;       // 1..22
  title: string;         // Khớp title trong zhuangzi-chapters.json
  intro: string;         // Mở thiên ngắn gọn giới thiệu bối cảnh
  sections: ZhuangziFullTextSection[];
};
```

### 3.3. Bàn giao phần việc chi tiết cho Codex / Astra
1. **`src/data/zhuangzi-chapters.json` (22 thiên Tầng 1 — Dùng Astra):** Soạn đủ 7 Nội + 15 Ngoại thiên gồm **thơ minh họa đúng 8 câu lục bát (4 cặp) cho mỗi thiên** (vì *Nam Hoa Kinh* mỗi thiên dài và chứa nhiều ngụ ngôn hơn *Đạo Đức Kinh* 4 câu/chương), trích yếu Hán Việt, dịch nghĩa cô đọng, 2–3 điển tích mỗi thiên và chú giải từ vựng.
2. **`src/data/zhuangzi-fulltext.json` (22 thiên Tầng 2 — Dùng Astra):** Dịch mới trọn vẹn từng đoạn theo bản Quách Tượng (*public domain* toàn cầu), giữ chất văn học cổ điển nhưng câu gãy gọn, dấu câu rõ ràng để đọc trôi chảy qua AI TTS `nam-minh-daogia-v1`, tuyệt đối không sao chép chú giải hiện đại có bản quyền.
3. **Bộ 22 tranh minh họa + manifest (`assets/zhuangzi/`, `assets/zhuangzi-details/`, `docs/ZHUANGZI-ARTWORK-MANIFEST.json`):** Đúng quy chuẩn kỹ thuật mục 5.1 và vượt qua `npm run assets:check`.

### 3.4. Mở rộng giao diện & Sao lưu không làm mất dữ liệu người dùng cũ
1. **`MindfulnessScreen.tsx`:**
   - Thanh chuyển đổi đầu màn hình: **`Đạo Đức Kinh · Lão Tử (81)`** | **`Nam Hoa Kinh · Trang Tử (22)`**.
   - Trong phần *Nam Hoa Kinh*: hàng chip lọc nhanh **`Tất cả (22)` / `Nội thiên (7)` / `Ngoại thiên (15)`** + chip chủ đề + ô tìm kiếm hỗ trợ tra theo tên ngụ ngôn (ví dụ gõ `bao dinh`, `ho diep`, `ech day gieng`) + lọc `Đã đánh dấu`.
   - Hiển thị thẻ mỗi thiên kèm thumbnail tranh, nhãn **`NỘI THIÊN 01 · TIÊU DAO DU`**, thơ mở đầu và số điển tích (`3 điển tích`).
2. **`ZhuangziChapterContent.tsx` + `ZhuangziReader` (trong `MindfulnessScreen.tsx`):**
   - Tái sử dụng layout thẻ giấy dó của `TaoChapterContent.tsx` (`THƠ MINH HỌA` → `TRÍCH YẾU HÁN VIỆT` → `ChapterAudioPlayer` → `DỊCH NGHĨA & GIẢNG GIẢI` → các thẻ `ĐIỂN TÍCH MINH HỌA` với badge `Điển tích 1/3`, `2/3` → thẻ chuyển sang **Đọc / Nghe Nguyên văn trọn thiên** lấy từ `zhuangzi-fulltext.json` → `HIỂU THIÊN QUA TRANH` → `CHÚ GIẢI KHÁI NIỆM` → `Ghi chú chiêm nghiệm cá nhân` + Nút `Trước / Sau` xuyên 22 thiên).
3. **`PersonalData` & Sao lưu JSON (`src/lib/personal.ts`):**
   - Mở rộng không phá vỡ cấu trúc cũ (`version: 3`):
     ```ts
     export type PersonalData = {
       favorites: number[];                 // Đạo Đức Kinh 1..81
       notes: Record<string, string>;
       zhuangziFavorites?: number[];        // Nam Hoa Kinh 1..22
       zhuangziNotes?: Record<string, string>;
       reminders: ReminderSettings;         // thêm tùy chọn daoistDays?: boolean
     };
     ```
   - `validatePersonal()` và `decodeFullBackup()` chấp nhận **cả bản v1, v2 lẫn v3** — người dùng từ `1.0.2` nâng cấp lên giữ nguyên 100% ngày giỗ, sổ chuẩn bị và ghi chú cũ.

---

## 4. Bổ Sung Các Ngày Đặc Biệt & Yếu Tố Văn Hóa Đạo Giáo

> **Nguyên tắc tuân thủ Google Play Policy:** Giữ văn phong **văn hóa – lịch sử – triết lý sống – dưỡng sinh điều độ**, có nhãn chú thích tham khảo văn hóa dân gian rõ ràng (tránh tuyên bố mê tín dị đoan hay khẳng định chữa bệnh y khoa).

### 4.1. Ngày lễ & Tiết lệ Đạo Giáo trong `src/lib/almanac.ts` & `src/data/daoist-calendar.ts`
Tất cả tính hoàn toàn xác định (deterministic) từ `solarToLunar(d)`, `canChiDay(d)` và `solarLongitude(d)` đã có sẵn:

1. **Tam Nguyên (Ba tiết lớn trong năm âm lịch):**
   - **15/1 Âm lịch:** Thượng Nguyên *(cầu an đầu năm — đi kèm Tết Nguyên Tiêu)*.
   - **15/7 Âm lịch:** Trung Nguyên *(tưởng nhớ tổ tiên & xá tội — đi kèm Vu Lan)*.
   - **15/10 Âm lịch:** Hạ Nguyên *(tạ ơn thu hoạch & tổng kết cuối năm)*.
2. **Ngũ Lạp (Năm ngày lễ tưởng nhớ gia tiên trong Đạo Giáo — khớp tự nhiên với chức năng Ngày giỗ của app):**
   - **1/1 Âm lịch:** Thiên Lạp *(gắn Tết Nguyên Đán)*.
   - **5/5 Âm lịch:** Địa Lạp *(gắn Đoan Ngọ)*.
   - **7/7 Âm lịch:** Đạo Đức Lạp *(ngày Đạo Đức & tưởng nhớ tổ tiên mùa thu)*.
   - **1/10 Âm lịch:** Dân Tuế Lạp.
   - **8/12 Âm lịch:** Vương Hầu Lạp *(gắn lễ Lạp tháng Chạp)*.
3. **Các ngày Thánh Đản / Ngày Vía tiêu biểu trong truyền thống Đạo Giáo:**
   - **1/1 Âm lịch:** Nguyên Thủy Thiên Tôn Đản *(mở đầu Ngọc Thanh)*.
   - **9/1 Âm lịch:** Vía Ngọc Hoàng Thượng Đế *(Ngọc Hoàng Đản)*.
   - **15/2 Âm lịch:** **Thánh Đản Thái Thượng Lão Quân (Lão Tử)** *(ngày trọng tâm liên kết trực tiếp với Đạo Đức Kinh trong app)*.
   - **3/3 Âm lịch:** Vía Huyền Thiên Thượng Đế *(Trùng Tam / Thượng Tỵ)*.
   - **14/4 Âm lịch:** Vía Lữ Tổ Thuần Dương *(Lữ Động Tân)*.
   - **18/5 Âm lịch:** Vía Trương Đạo Lăng Thiên Sư.
   - **9/9 Âm lịch:** Tết Trùng Cửu & Vía Đấu Mẫu Nguyên Quân.
   - **Hạ chí & Đông chí (theo `solarLongitude`):** Ngày Hạ chí *(Linh Bảo Thiên Tôn — âm dương chuyển hóa)* và Ngày Đông chí *(Nhất Dương Lai Phục — dương khí bắt đầu sinh trở lại)*.
4. **Ngày chu kỳ Lục Thập Hoa Giáp (60 ngày) & Mặt trăng:**
   - **Ngày Canh Thân** (`canChiDay(d) === 'Canh Thân'`): theo truyền thống Đạo gia dùng để tĩnh tâm, giữ mình thanh lọc nếp sống (*thủ Canh Thân*).
   - **Ngày Giáp Tý** (`canChiDay(d) === 'Giáp Tý'`): ngày khởi đầu chu kỳ 60 ngày Lục Thập Hoa Giáp mới.
   - **Ngày Sóc (Mùng 1) & Ngày Vọng (Rằm 15)** + **Bát Tiết** *(Lập xuân, Xuân phân, Lập hạ, Hạ chí, Lập thu, Thu phân, Lập đông, Đông chí)*.

### 4.2. Các yếu tố Đạo gia / Đạo giáo hiển thị tinh tế trên Lịch ngày (`HomeScreen`, `DayDetails`, `MonthScreen`)
1. **Ngũ Hành Nạp Âm của ngày (60 Hoa Giáp):** Hiển thị gọn ngay dưới Can Chi ngày (ví dụ: `Ngày Ất Dậu · Tuyền Trung Thủy (Nước giếng trong)`) từ bảng tra 60 Nạp Âm cố định trong `src/data/daoist-calendar.ts`.
2. **Nhịp Dưỡng Sinh theo 12 Canh giờ (`vietnamHour`) & Tiết khí:**
   - Trong `DayDetails.tsx`: bổ sung một thẻ nhẹ nhàng **"Nhịp dưỡng sinh Đạo gia hôm nay"** gợi ý theo tiết khí hiện tại (vd: *Đại tuyết – mùa Đông: giữ ấm, ngủ sớm dậy khi có nắng, bớt lao tâm*) và theo canh giờ hiện tại trong 12 giờ Tý Ngọ Lưu Chú *(chỉ mang tính văn hóa – dưỡng sinh đời thường)*.
3. **Thập Nhị Tích Quái (12 quẻ Âm–Dương tiêu trưởng theo tháng âm):** Thanh hiển thị nhẹ trên Lịch tháng (`MonthScreen.tsx`) giải thích sự chuyển hóa Âm–Dương của từng tháng *(Tháng 11 Phục · Nhất Dương sinh → Tháng 4 Càn · Thuần Dương → Tháng 5 Cấu · Nhất Âm sinh → Tháng 10 Khôn · Thuần Âm)*.
4. **Bật/tắt nhắc lịch Ngày Đạo Giáo (`reminders.ts` & `NativeSettings.tsx`):**
   - Thêm tùy chọn `daoistDays?: boolean` (mặc định `false` để không tự làm phiền người dùng cũ) cho **Tam Nguyên, Ngũ Lạp, Vía Thái Thượng Lão Quân (15/2) và Bát Tiết**, chia sẻ chung giới hạn 50 slot thông báo cục bộ UTC+7 của Android/iOS.
5. **Câu chiêm nghiệm hằng ngày trên `HomeScreen` (`quotes.ts`):**
   - Thêm nhãn nguồn rõ ràng **`ĐẠO ĐỨC KINH MỖI NGÀY`** hoặc **`NAM HOA KINH MỖI NGÀY`**, cho phép người dùng chọn trong **Tiện ích**: *Chỉ Đạo Đức Kinh* | *Chỉ Nam Hoa Kinh* | *Xen kẽ Lão – Trang* (tổng 103 bài đọc xoay vòng nếu chọn xen kẽ).

---

## 5. Quy Trình Sản Xuất Tranh & Audio Theo Chuẩn Codex / Dự Án Gốc

### 5.1. Bộ 22 tranh minh họa *Nam Hoa Kinh* (đồng bộ tuyệt đối với 81 tranh *Đạo Đức Kinh*)
- **Tư liệu chuẩn mực cần tham khảo:** `docs/DESIGN-PROMPTS.json`, `docs/TAO-DETAIL-PROMPTS.json`, `art-originals/generation-progress.json` và tệp mẫu thực tế `assets/tao-details/tao-01.webp`.
- **Thông số phong cách & prompt chuẩn:**
  - *Bút pháp & bảng màu:* Tranh minh họa biên tập Á Đông tinh tế (`painterly editorial illustration`, nét thủy mặc mềm mại trên nền giấy dó ấm `#FAF7EF`, xanh ngọc bích – xanh rêu `#2E6B50`, nắng mai màu mơ dịu `#F4D7A1`, điểm xuyết cam đất `#C56B43`, **tuyệt đối không chữ Hán, không chữ Latinh, không số, không watermark, không khung UI**).
  - *Ảnh chi tiết chương (`zhuangzi-details/zz-01.webp` .. `zz-22.webp`):* Tỉ lệ `16:9` (`1024 × 576`), bố cục **kể chuyện 1 khung toàn cảnh hoặc đa lớp** khắc họa đúng ngụ ngôn đặc trưng của thiên (vd: Thiên 1 = cá Côn hóa Bằng bay giữa mây & con ve trên cành nhỏ dưới cây đại thụ; Thiên 2 = Trang Chu nằm yên bên khóm cỏ & cánh bướm vàng bay lên trong sương; Thiên 17 = ếch dưới giếng đá & biển lớn Đông Hải / hai người đứng trên cầu gỗ ngắm cá bơi…).
  - *Ảnh vuông & Thumbnail (`zhuangzi/zz-01.webp` + `.thumb.webp`):* Tỉ lệ `1:1` (`800 × 800`, góc trên bên trái thoáng sáng để hiển thị số ngày lịch trên `HomeScreen` mà không bị rối chữ!) + thumbnail `160 × 160`.
- **Nén & kiểm định tự động (`sharp` — giống `scripts/optimize-artwork.mjs` & `scripts/check-artwork.mjs`):**
  - Xuất từ PNG gốc (`art-originals/zhuangzi/` và `art-originals/zhuangzi-details/`) sang WebP `effort: 6`, `smartSubsample: true`:
    - Chi tiết thiên `1024×576`: dung lượng `≤ 320 KB/ảnh` (~`3.5 MB` cho 22 ảnh).
    - Ảnh vuông `800×800` Q58 + thumbnail `160×160` Q50 (~`2.2 MB` cho 44 tệp).
  - Lưu manifest `docs/ZHUANGZI-ARTWORK-MANIFEST.json` kèm SHA-256 và kiểm tra tự động trong `npm run assets:check`.

### 5.2. Kiến Trúc Audio Offline — Mô Hình `nam-minh-daogia-v1-fp16.onnx` (Kế Thừa TorrPlayer `TinyVoca-Vi`)

Thay vì dùng lại `minh-triet-v1` (trước đây luyện trên lời thoại phim ảnh của *TorrPlayer*), mô hình dành riêng cho ứng dụng này là **`nam-minh-daogia-v1-fp16.onnx`** (`~14.5 MB`), chưng cất trực tiếp từ giọng **`vi-VN-NamMinhNeural` (`pitch=-2Hz`, `rate=-4%`)** trên tập dữ liệu Đạo Đức Kinh, Nam Hoa Kinh, từ vựng Hán Việt và thơ lục bát (~3.5 giờ sạch) theo kiến trúc `TinyVoca-Vi v0.2.1 HN-Vocos`.

#### A. Hai phương án đóng gói để chốt sau khi nghe thử mẫu âm thanh (`docs/tts-audition/`)
| Tiêu chí | Lựa chọn A · 100% ONNX On-Device *(Bỏ sạch MP3 tĩnh)* | Lựa chọn B · Hybrid *(MP3 bản tóm tắt + ONNX nguyên văn)* |
|---|---|---|
| **Thành phần audio trong APK/AAB** | Thay toàn bộ 1.100 MP3 (`28.21 MB`) bằng `nam-minh-daogia-v1-fp16.onnx` (~`14.5 MB`) + `onnxruntime-android:1.32.0` (~`7 MB`/ABI) = **`~21.5 MB` cố định**. | Giữ MP3 cho phần tóm tắt Đạo Đức Kinh (`~28 MB`) + Nam Hoa Kinh (`~10–14 MB`) = **`~40 MB`**; dùng `nam-minh-daogia-v1-fp16.onnx` đọc **nguyên văn** `zhuangzi-fulltext.json` và các sách sau này. |
| **Dung lượng mỗi sách thêm mới** | **`+0 MB` audio** cho toàn bộ 22 thiên Nam Hoa Kinh (cả tóm tắt lẫn nguyên văn) và mọi sách mở rộng về sau. | `+0 MB` cho phần nguyên văn (ONNX lo); phần tóm tắt vẫn tăng `~10–14 MB`/sách nếu giữ MP3. |
| **Tổng dung lượng cài Play Store (`v1.1.0`)** | **`~56–59 MB`** *(bằng hoặc nhẹ hơn cả `v1.0.2` hiện tại `59.6 MB`!)*. | **`~90–95 MB`** *(vẫn dưới một nửa trần `200 MB` của Google Play)*. |
| **Chất âm & phát âm Hán Việt** | Giọng **Nam Minh** tổng hợp tại chỗ trên CPU (~24 kHz mono), có sẵn bộ chuẩn hóa từ Hán Việt Đạo gia và đã train thơ lục bát + ngụ ngôn. | Bản tóm tắt dùng 100% MP3 `vi-VN-NamMinhNeural` gốc mượt tối đa; bản nguyên văn dùng ONNX `nam-minh-daogia-v1` đọc không giới hạn độ dài. |

#### B. Kết nối kỹ thuật từ `D:\APK\TorrPlayer`
- Pipeline tham chiếu: `D:\APK\TorrPlayer\rust\torrplayer-core\src\voiceover_g2p.rs` (G2P tiếng Việt + `en_lexicon.txt` `789 KB`), `VoiceoverController.kt` + `onnxruntime-android:1.32.0` (hỗ trợ 16 KB page alignment trên Android 15/16) và `AudioTrack` 24 kHz PCM16.
- Bổ sung từ điển chuẩn hóa âm đọc Hán Việt Đạo gia (`hanVietPronunciationMap`) ở tầng tiền xử lý trước G2P để mọi tên riêng kinh điển (*Tiêu Dao Du, Bào Đinh, Hỗn Độn, Nạp Âm, Thái Thượng Lão Quân*) phát âm đồng nhất ở cả Android lẫn iOS (Core ML).

---

## 6. Lộ Trình Thực Thi 6 Bước & Nghiệm Thu Cho Bản `v1.1.0` (`versionCode 5`)

1. **Bước 1 — Dữ liệu & Kiến trúc lõi:**
   - Tạo `src/data/zhuangzi-chapters.json` (đủ 22 thiên Nội & Ngoại thiên), `src/data/daoist-calendar.ts` (60 Nạp Âm, Tam Nguyên, Ngũ Lạp, Vía/Thánh Đản, Canh Thân/Giáp Tý, Tý Ngọ Lưu Chú, 12 Tích Quái).
   - Cập nhật `src/lib/almanac.ts`, `src/lib/personal.ts` (backup v3 tương thích ngược v1/v2), `src/lib/reminders.ts` (thêm `daoistDays`).
   - Viết unit test mới trong `tests/zhuangzi-content.test.ts` và mở rộng `tests/calendar.test.ts`, `tests/personal.test.ts`.
2. **Bước 2 — Tranh minh họa & Kiểm định ảnh:**
   - Sinh đủ 22 tranh chi tiết (`1024×576`) + 22 tranh vuông (`800×800`) + 22 thumbnail (`160×160`) bằng công cụ tạo ảnh theo prompt chuẩn mục 5.1; nén WebP và cập nhật `scripts/check-artwork.mjs`.
3. **Bước 3 — Audio Offline 22 thiên:**
   - Sinh toàn bộ MP3 giọng Nam Minh `32k mono 24 kHz` vào `build/nam-minh-zhuangzi/`, cập nhật `plugins/withAndroidReleaseConfig.js` và `src/lib/speech.ts` / `ChapterAudioPlayer.tsx`.
4. **Bước 4 — Giao diện 5 tab & Cài đặt Đạo gia:**
   - Cập nhật `MindfulnessScreen.tsx`, `ZhuangziChapterContent.tsx`, `DayDetails.tsx`, `HomeScreen.tsx`, `MonthScreen.tsx`, `ExploreScreen.tsx`, `NativeSettings.tsx`.
5. **Bước 5 — Build & Kiểm thử nâng cấp thật trên Android 16 (`LichAmDuong_API36`):**
   - Chạy `npm run typecheck && npm test && npm run lint && npm run assets:check`.
   - Đồng bộ sang `D:\APK\LichAmDuong\src`, nâng `version: "1.1.0"`, `versionCode: 5`, prebuild & build signed R8 `.aab` + `.apk` bằng cùng khóa `lich-am-duong-upload.p12`.
   - Kiểm tra 16 KB alignment, R8 DEX optimization (`proguard.map`), và chạy E2E **kịch bản nâng cấp từ `1.0.2` lên `1.1.0`** trên máy ảo Android 16 (kiểm tra ngày giỗ/ghi chú `1.0.2` giữ nguyên vẹn, mở đủ Nội/Ngoại thiên *Nam Hoa Kinh*, nghe audio offline mượt, 0 crash logcat).
6. **Bước 6 — Cập nhật Google Play Store & Phát hành `v1.1.0`:**
   - Cập nhật mô tả cửa hàng trên Play Console (bổ sung *Nam Hoa Kinh – Trang Tử*, *Tam Nguyên – Ngũ Lạp – Dưỡng sinh Đạo gia*) và chụp bổ sung 1–2 ảnh màn hình *Nam Hoa Kinh* nếu cần; đẩy `v1.1.0 (5)` lên Production (đã mở sẵn) qua **Publishing overview**.

---

## 7. Trạng Thái Hiện Tại & Các Điểm Chốt Tiếp Theo
1. **Tên hiển thị chính thức trên Google Play:** **ĐÃ CHỐT `Lịch Âm Dương – Đạo Gia`** *(tên icon màn hình chính giữ `Lịch Âm Dương`, package `vn.lichamduong.app`)*.
2. **Dữ liệu *Nam Hoa Kinh* giao Codex (dùng Astra):** **ĐÃ CHỐT mô hình 2 tầng** — `src/data/zhuangzi-chapters.json` (bản tóm tắt tinh gọn kèm **8 câu thơ lục bát minh họa mỗi thiên**) + `src/data/zhuangzi-fulltext.json` (nguyên văn dịch mới 22 thiên từ nguyên tác chữ Hán, sạch bản quyền 100%).
3. **Huấn luyện giọng AI `nam-minh-daogia-v1`:** Mô hình đang được train cục bộ từ giọng `vi-VN-NamMinhNeural` (`pitch=-2Hz, rate=-4%`), kèm 5 file nghe thử (`docs/tts-audition/*.wav`) để chủ dự án nghe đánh giá và chốt **Lựa chọn A (100% ONNX, bỏ sạch MP3 tĩnh)** hay **Lựa chọn B (Hybrid: MP3 bản tóm tắt + ONNX nguyên văn)**.
4. **Câu trích dẫn đầu màn hình `Hôm nay`:** Xen kẽ **Lão Tử & Trang Tử** (có tùy chọn lọc trong Tiện ích) hay giữ mặc định chỉ Lão Tử?
