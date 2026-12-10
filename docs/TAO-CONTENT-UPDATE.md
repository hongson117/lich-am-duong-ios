# Đạo Đức Kinh — Hán Việt và 81 tranh chi tiết

Đã hoàn thành 81/81 tranh chi tiết, mỗi tranh có ba cảnh, tổng cộng 243 cảnh. Tranh được tạo bằng công cụ image_gen tích hợp, dựa trên ý riêng của từng chương. Không dùng lại một tệp ảnh cho nhiều chương. Bộ tranh nền lịch ngày và tranh minh họa các tab được giữ riêng.

## Nội dung trong app

- Phiên âm Hán Việt đủ 81 chương; bỏ chữ Hán khỏi phần đọc và câu kinh trên lịch ngày/widget.
- Bản dịch xuôi và thơ đủ 81 chương của Nhân Tử Nguyễn Văn Thọ, nhập từ PDF 329 trang do người dùng cung cấp.
- Khi mở chi tiết từ lịch ngày hay Tĩnh tâm, mỗi chương có tranh ba cảnh riêng, ba lời dẫn tiếng Việt, phần chiêm nghiệm và thực hành do ứng dụng biên soạn, cùng đánh dấu và ghi chú cá nhân.
- Phiên âm mở đầu chương 1 theo tài liệu: “Đạo khả đạo phi thường Đạo”.

## Tệp và dung lượng

- PNG gốc đủ 81 tranh: `art-originals/tao-details/tao-01.png` đến `tao-81.png`.
- WebP dùng trong app: `assets/tao-details/tao-01.webp` đến `tao-81.webp`.
- Kích thước mỗi WebP: 640 × 960. Tổng bộ mới: 12,448,608 byte (12.45 MB). Chất lượng được chọn 38–46, effort 6; giữ đủ ba cảnh, không cắt ảnh.
- Manifest kích thước, dung lượng và SHA256: `docs/TAO-DETAIL-ARTWORK.json`.
- Toàn bộ prompt và kế hoạch cảnh: `docs/TAO-DETAIL-PROMPTS.json`.
- Lời dẫn ba cảnh: `src/data/tao-detail-captions.json`.

## Phạm vi cục bộ

Người dùng xác nhận chưa có giấy phép phân phối bản dịch và yêu cầu giữ cục bộ. PDF, bản dịch tại `src/data/tao-translations.local.json` và ảnh chụp chứa bản dịch nằm ngoài Git. `npm ci` tạo tệp bản dịch rỗng khi checkout công khai không có tệp cục bộ, giữ nguyên tệp đã có. Không ghi nhận bản dịch là đã hết hạn bảo hộ. Không tải bản dịch/PDF hoặc IPA chứa chúng lên GitHub công khai.

Công cụ nhập lại PDF: `python -X utf8 scripts/import-local-tao-pdf.py PATH_TO_PDF` (cần pypdf). Công cụ xác nhận đủ 81 chương trước khi ghi.

## Kiểm tra

TypeScript, Expo lint, 18 kiểm tra dữ liệu, 9 luồng giao diện bằng Edge headless ở kích thước iPhone 13, xuất web và kiểm tra ảnh thành công. Một luồng đã mở đủ 81 chương, xác nhận đúng tệp WebP và giải mã đủ 640×960 cho từng ảnh. Đã duyệt trực quan cả 9 trang tổng hợp, mỗi trang 9 chương. Đây là kiểm tra giao diện trình duyệt; chưa thử bản thay đổi trên iPhone thật hay build IPA mới.
