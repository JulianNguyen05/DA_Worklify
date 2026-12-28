# Dữ liệu demo

## Tạo dữ liệu demo

`seed-demo-data.mjs` tạo dữ liệu demo, hồ sơ và CV đi qua API của backend-core (cần backend đang chạy, MySQL trong container
`worklify-mysql`, Node 18+):

```powershell
cd backend-core
node scripts/seed-demo-data.mjs                         # backend ở http://localhost:8080
node scripts/seed-demo-data.mjs http://localhost:8082   # backend ở cổng khác
node scripts/seed-demo-data.mjs --reset                 # xoá dữ liệu demo cũ rồi tạo lại (~2 phút)
node scripts/seed-demo-data.mjs --logos                 # chỉ thêm logo cho công ty demo chưa có logo, không đụng dữ liệu khác
```

Nội dung demo viết bằng tiếng Anh. Các giá trị chọn từ danh sách cố định (lĩnh vực của tin, giới tính, mức độ kỹ năng/ngoại ngữ)
vẫn lưu tiếng Việt vì code lọc theo chúng; giao diện EN tự dịch. Thông báo do backend sinh trong lúc seed được đổi sang tiếng Anh ở
cuối script. Kỹ năng/ngôn ngữ tiếng Việt của bản seed cũ được đổi tên tại chỗ.

Script tạo:

- Danh mục 122 kỹ năng (bảng `reference_values`, loại `SKILL`).
- 3 công ty đã được duyệt với 7 tin đang mở (Backend, Frontend, Data Analyst, DevOps, General Accountant, B2B Sales, và
  Senior Java Developer chưa ai ứng tuyển để demo trực tiếp).
- 3 công ty đã duyệt khác (CloudPeak, MedLink, GreenRoute; gói Pro) với 23 tin đang mở (IT, kế toán, bán hàng, marketing), để trang Bản đồ kỹ năng
  có đủ tin mà so sánh.
- Thêm 14 công ty với 75 tin ở khách sạn, xây dựng, giáo dục, dược, năng lượng, sản xuất, nhân sự, thiết kế, marketing,
  ngân hàng, kiểm toán, thương mại điện tử và IT (`demo-market-data.mjs`). Tổng cộng 20 công ty đã duyệt, 105 tin đang mở.
- 17 ứng viên nhiều ngành, mỗi người 5 CV viết riêng cho 5 tin và nộp luôn 5 đơn (`demo-market-data.mjs`), dùng đủ 6 mẫu CV.
- 8 ứng viên của kịch bản có hồ sơ đầy đủ (giới thiệu, kinh nghiệm, dự án, học vấn, kỹ năng) và 2–3 CV. Tổng cộng 25 ứng viên, 102 CV đều có file PDF.
- 17 đơn của ứng viên kịch bản, cố ý có cả ứng viên hợp và không hợp với tin để thử chức năng chấm điểm/xếp hạng AI.
- Danh mục 6 ngôn ngữ (loại `LANGUAGE`), ứng viên có khai báo ngoại ngữ.
- Dữ liệu cho trang quản trị:
  - 2 công ty chờ duyệt (Xanh Viet, EduStar) và 1 công ty bị từ chối có lý do (Nhanh 24h).
  - 4 tin chờ duyệt, 1 tin bị từ chối có lý do, 1 tin đã đóng (của các công ty đã duyệt).
  - Trang kiểm duyệt Kỹ năng/Ngôn ngữ: 3 kỹ năng ứng viên tự thêm đang chờ hậu kiểm (Golang, Next.js, NestJS),
    1 đề xuất ngôn ngữ chờ duyệt, 1 kỹ năng đã giữ lại, 1 kỹ năng đã bị gỡ.
  - 1 tài khoản bị khoá (`spam.account@demo.worklify.test`) và 1 admin demo (`admin@demo.worklify.test`).
- Cho kịch bản demo (`DEMO.md` ở gốc repo):
  - 9 đơn đã qua các trạng thái (Đã xem, Mời phỏng vấn, Trúng tuyển, Từ chối) kèm lời nhắn; đơn Minh → Backend
    để PENDING cho nhà tuyển dụng xử lý trực tiếp.
  - Gói mua qua checkout giả lập: FinNova Pro, Sao Mai Premium, Minh Pro, Thao Premium. DataViet để Free (bị khoá
    AI xếp hạng); Lan Free và đã dùng hết lượt AI gợi ý tháng này.
  - Tin đã lưu, lượt thích công ty; ngày tạo tài khoản/tin/đơn rải trong 30 ngày để biểu đồ admin có số liệu.
  - Gọi chấm điểm một lần và nạp LLM vào Ollama (`OLLAMA_URL`, mặc định `http://localhost:11434`) để lần bấm
    đầu khi demo không phải chờ.

Script dùng 28 lượt đăng nhập, mà backend chỉ cho 30 lượt / 5 phút mỗi máy: nạp xong chờ 5 phút rồi hãy đăng nhập trên web. Nạp lại
liền nhau thì script tự chờ. Tài khoản tạo thẳng trong DB nên không vướng giới hạn 30 lượt đăng ký mỗi giờ.

Logo của 20 công ty demo vẽ bằng `demo-logos.mjs` (hình khối đơn giản, không dùng thương hiệu có thật).

Nếu đã có tài khoản demo, script dừng lại để không tạo trùng (dùng `--reset` để tạo lại).

## Tài khoản demo

Mật khẩu chung cho mọi tài khoản demo: **`Demo@123456`**

| Vai trò | Email | Ghi chú |
|---|---|---|
| Admin | `admin@demo.worklify.test` | Quản trị viên demo |
| Nhà tuyển dụng | `hr.finnova@demo.worklify.test` | FinNova: Backend, Frontend, Senior Java; gói Pro |
| Nhà tuyển dụng | `talent.dataviet@demo.worklify.test` | DataViet: Data Analyst, DevOps; gói Free |
| Nhà tuyển dụng | `tuyendung.saomai@demo.worklify.test` | Sao Mai: General Accountant, B2B Sales; gói Premium |
| Ứng viên | `minh.nguyen@demo.worklify.test` | Backend Java 3 năm; gói Pro |
| Ứng viên | `lan.tran@demo.worklify.test` | Fresher Java; hết lượt AI gợi ý |
| Ứng viên | `huy.le@demo.worklify.test` | Frontend ReactJS |
| Ứng viên | `thao.pham@demo.worklify.test` | Fullstack Node.js/ReactJS; gói Premium |
| Ứng viên | `nam.vo@demo.worklify.test` | Data Analyst |
| Ứng viên | `tuan.dang@demo.worklify.test` | DevOps |
| Ứng viên | `mai.bui@demo.worklify.test` | Kế toán |
| Ứng viên | `khoa.ho@demo.worklify.test` | Kinh doanh |
| Nhà tuyển dụng | `hr.xanhviet@demo.worklify.test` | Chờ duyệt, chưa đăng tin được |
| Nhà tuyển dụng | `tuyendung.edustar@demo.worklify.test` | Chờ duyệt |
| Nhà tuyển dụng | `lienhe.nhanh24h@demo.worklify.test` | Bị từ chối (thấy lý do ở trang hồ sơ công ty) |

Gợi ý thử: đăng nhập `hr.finnova@…`, vào **Hồ sơ ứng tuyển** → tin Backend → **Xếp hạng bằng AI**
(6 ứng viên từ rất hợp tới không hợp). Hoặc đăng nhập một ứng viên, mở tin → **Xem mức độ phù hợp** →
**Nhờ AI gợi ý sửa hồ sơ**.

## Xoá dữ liệu demo

```powershell
cd backend-core
Get-Content scripts/clean-demo-data.sql | docker exec -i worklify-mysql mysql -uroot -proot123 worklify_db
```

Chỉ xoá tài khoản `@demo.worklify.test` và dữ liệu của họ (kể cả đề xuất danh mục, gói, giao dịch); danh mục kỹ năng/ngôn ngữ
được giữ lại.
