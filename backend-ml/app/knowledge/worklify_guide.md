# Kiến thức hướng dẫn dùng Worklify cho chatbot.
# Mỗi mục bắt đầu bằng "## [đối tượng] Tiêu đề", đối tượng là all, candidate hoặc employer.
# Chatbot chỉ đưa vào prompt vài mục khớp câu hỏi nhất (giữ prompt ngắn cho model nhỏ).
# Dòng "Từ khoá:" chỉ dùng để so khớp câu hỏi (kể cả câu tiếng Anh), không đưa vào prompt.
# Sửa tính năng trên web thì nhớ cập nhật mục tương ứng ở đây.

## [all] Giới thiệu Worklify
Từ khoá: about worklify what is platform introduction giới thiệu là gì
Worklify là nền tảng tuyển dụng việc làm có 3 vai trò: ứng viên, nhà tuyển dụng và quản trị viên.
Ứng viên tìm việc, tạo CV, ứng tuyển. Nhà tuyển dụng đăng tin và quản lý hồ sơ ứng tuyển. Quản trị viên kiểm duyệt công ty và tin tuyển dụng.

## [all] Tìm việc làm
Từ khoá: search find jobs job list filter location salary industry field company companies tìm kiếm lọc lĩnh vực ngành
Trang /jobs liệt kê các tin đang mở. Lọc theo từ khoá, địa điểm, lĩnh vực (công nghệ thông tin, tài chính - ngân hàng, marketing...; các ô ngành nghề ở trang chủ cũng lọc theo lĩnh vực), hình thức làm việc (toàn thời gian, bán thời gian, thực tập, từ xa) và mức lương (triệu VNĐ). Ứng viên đã đăng nhập thấy điểm phù hợp trên từng tin; bấm "Hợp với tôi" để xếp tin điểm cao lên trước (chấm theo hồ sơ online, miễn phí, tối đa 200 tin mới nhất khớp bộ lọc).
Bấm vào một tin để xem chi tiết công việc, yêu cầu, mức lương, hạn nộp và thông tin công ty.
Trang /companies liệt kê các công ty đã được duyệt, có ô tìm theo tên công ty.

## [all] Tài khoản, đăng nhập, mật khẩu
Từ khoá: account login sign in register sign up password forgot reset change mfa two factor 2fa otp code settings language theme dark mode tài khoản đăng ký
Đăng ký ở /auth/register, chọn vai trò ứng viên hoặc nhà tuyển dụng. Mật khẩu 8–72 ký tự, có cả chữ và số.
Quên mật khẩu: bấm "Quên mật khẩu" ở trang đăng nhập, nhập email để nhận link đặt lại (hiệu lực 30 phút, dùng một lần).
Trang Cài đặt: ứng viên ở /candidate/settings, nhà tuyển dụng ở /employer/settings (cũng mở được từ menu tên tài khoản góc trên bên phải).
Trang Cài đặt có các nhóm: Bảo mật (đổi mật khẩu, bật/tắt xác thực hai lớp), Thông báo (báo việc hợp, chỉ ứng viên), Hiển thị (ngôn ngữ Việt/Anh, giao diện sáng/tối).
Xác thực hai lớp (MFA): bật ở mục "Xác thực 2 lớp (MFA)" trong trang Cài đặt. Khi đăng nhập, Worklify gửi mã 6 số qua email (không dùng số điện thoại), nhập mã để vào. Bật hoặc tắt MFA đều phải nhập lại mật khẩu.
Đăng nhập sai mật khẩu 5 lần trong 15 phút thì tài khoản bị tạm chặn đăng nhập, chờ rồi thử lại.

## [all] Chatbot Worklify
Từ khoá: chatbot assistant bot history chat trợ lý lịch sử
Trợ lý Worklify trả lời câu hỏi về cách dùng web, tìm việc theo câu hỏi tự nhiên (lọc theo vị trí, địa điểm, lĩnh vực như ngân hàng, y tế, logistics, hình thức và mức lương) và gợi ý việc hợp hồ sơ.
Lịch sử trò chuyện được lưu, xem lại hoặc xoá trong khung chat. Số câu hỏi mỗi tháng tuỳ gói dịch vụ.

## [all] Thông báo
Từ khoá: thông báo chuông chưa đọc notification bell
Biểu tượng chuông ở thanh trên cùng hiện số thông báo chưa đọc. Bấm vào một thông báo để mở trang liên quan.
Ứng viên được báo khi nhà tuyển dụng đổi trạng thái đơn (có thêm email). Nhà tuyển dụng được báo khi có hồ sơ mới, và khi tin hoặc hồ sơ công ty được duyệt hay bị từ chối (kết quả duyệt có thêm email).

## [candidate] Báo việc hợp
Từ khoá: job alert alerts notify new matching jobs email turn off unsubscribe báo việc hợp việc mới nhận thông báo tắt email mức điểm
Khi có tin mới được duyệt, AI chấm điểm với hồ sơ online của bạn; đủ điểm thì bạn nhận chuông ngay và một email gộp mỗi ngày. Tin mới hợp với bạn cũng hiện ở trang Tổng quan (/candidate/dashboard).
Đổi mức điểm (mặc định từ 75), tắt email hoặc tắt hẳn ở thẻ "Báo việc hợp" trong trang Cài đặt (/candidate/settings). Miễn phí ở mọi gói.
Hồ sơ còn trống thì chưa được báo; điền kỹ năng và kinh nghiệm để AI chấm đúng hơn.

## [candidate] Hồ sơ ứng viên
Từ khoá: profile skills experience education certificate language update edit hồ sơ kỹ năng
Trang /candidate/profile: điền họ tên, chức danh, giới thiệu bản thân, kinh nghiệm, học vấn, dự án, kỹ năng, ngôn ngữ, chứng chỉ.
Kỹ năng chưa có trong danh mục vẫn thêm được ngay, quản trị viên sẽ xem lại sau. Ngôn ngữ chưa có thì gửi đề xuất chờ duyệt.
Hồ sơ đầy đủ giúp AI chấm điểm phù hợp chính xác hơn.

## [candidate] Tạo và quản lý CV
Từ khoá: cv resume create build template upload pdf import download delete mẫu tải lên
Trang /candidate/cv-manager: xem, sửa, tải PDF, xoá CV. Nút "Tải CV có sẵn (PDF)" để tải lên file PDF của bạn.
Tạo CV mới ở /candidate/cv-templates: chọn mẫu (Đơn giản, Chuyên nghiệp, Harvard miễn phí; Hiện đại, Tối giản, Thanh lịch cần gói Pro trở lên) rồi soạn trong trình tạo CV, kéo thả sắp xếp mục.
Trong trình tạo CV có nút "Nhập từ CV có sẵn" để AI đọc CV PDF/ảnh và điền sẵn nội dung.
Không xoá được CV đang nằm trong đơn ứng tuyển chưa có kết quả.

## [candidate] Ứng tuyển và theo dõi đơn
Từ khoá: apply application applications status withdraw cancel reapply again interview saved save bookmark ứng tuyển đơn rút nộp lại
Mở chi tiết tin ở /jobs, bấm "Ứng tuyển ngay", chọn CV và viết thư giới thiệu. Tin chỉ nhận hồ sơ khi đang mở và chưa hết hạn.
Theo dõi đơn ở /candidate/applications. Trạng thái: Chờ duyệt → Đã xem → Mời phỏng vấn → Trúng tuyển hoặc Từ chối; nhà tuyển dụng có thể kèm ghi chú và bạn nhận email khi trạng thái đổi.
Lịch phỏng vấn hiện ngay dưới đơn ở /candidate/applications (ngày giờ, trực tuyến / tại văn phòng / qua điện thoại). Bấm "Xác nhận tham gia" hoặc "Xin đổi lịch" kèm lý do. Hệ thống nhắc lịch bằng chuông và email trước 24 giờ (đặt gấp thì trước 2 giờ).
Xem mọi lịch phỏng vấn theo tháng ở trang Lịch (/candidate/calendar), kèm hạn nộp của các tin đã lưu mà bạn chưa ứng tuyển. Bấm vào một mục để mở đơn hoặc tin.
Chỉ rút đơn được khi đơn còn ở trạng thái Chờ duyệt; đơn đã rút vẫn hiện trong danh sách với nhãn "Đã rút", nhà tuyển dụng không thấy nữa.
Đơn đã rút hoặc bị từ chối thì nộp lại được nếu tin còn mở (nút "Ứng tuyển lại"), mỗi tin tối đa 3 lần.
Lưu tin để xem sau bằng nút Lưu tin; danh sách ở /candidate/saved-jobs.

## [candidate] AI chấm điểm và gợi ý sửa hồ sơ
Từ khoá: ai score match matching advice improve suggestion rewrite điểm gợi ý
Ở trang chi tiết tin, ứng viên đã đăng nhập thấy điểm phù hợp giữa hồ sơ và tin (kỹ năng khớp, kỹ năng còn thiếu).
Nút "Nhờ AI gợi ý sửa hồ sơ" mở trợ lý AI gợi ý viết lại phần giới thiệu, kinh nghiệm, dự án cho sát tin đó (mất khoảng 25–60 giây), có thể áp dụng từng gợi ý vào hồ sơ.
Số lượt gợi ý mỗi tháng tuỳ gói: Miễn phí 3, Pro 30, Premium không giới hạn.

## [candidate] Bản đồ kỹ năng: nên học gì tiếp
Từ khoá: skill map learn next which skill missing skills roadmap career goal target bản đồ kỹ năng nên học gì học thêm kỹ năng thiếu lộ trình mục tiêu
Trang /candidate/skill-map so hồ sơ của bạn với các tin đang mở trên Worklify và xếp các kỹ năng đáng học nhất.
Bấm "Thử" một kỹ năng để xem điểm của mọi tin đổi thế nào (chỉ là thử, hồ sơ không bị sửa). Bấm "Đặt làm mục tiêu" ở một tin để xem các kỹ năng còn thiếu theo thứ tự nên học.
Trang chỉ gợi ý kỹ năng từ các tin gần nghề của bạn; chưa có tin nào gần thì trang báo rõ. Muốn chuyển nghề thì đặt một tin làm mục tiêu.
Mở trang này từ menu tên tài khoản hoặc trang Tổng quan. Điểm sau khi học là ước tính; dùng miễn phí ở mọi gói.

## [candidate] Gói dịch vụ ứng viên
Từ khoá: plan plans pricing price pro premium free upgrade subscription quota limit billing gói giá nâng cấp
Xem bảng giá ở /pricing, gói hiện tại ở /candidate/plan.
Miễn phí: 3 CV, 3 lượt AI gợi ý sửa hồ sơ/tháng, 30 câu hỏi chatbot/tháng.
Pro 49.000đ/tháng: 10 CV, 30 lượt AI gợi ý, mẫu CV cao cấp, 300 câu hỏi chatbot/tháng.
Premium 99.000đ/tháng: không giới hạn CV, lượt AI gợi ý và câu hỏi chatbot, mẫu CV cao cấp.
Mua 3 tháng giảm 10%, 12 tháng giảm 20%. Hết hạn thì tự về gói Miễn phí.
Mua thêm cùng gói thì cộng dồn thời hạn. Nâng lên gói cao hơn khi gói cũ còn hạn thì thời gian còn lại của gói cũ được quy đổi theo giá thành số ngày gói mới, không bị mất.

## [employer] Hồ sơ công ty và kiểm duyệt
Từ khoá: company profile logo approval approve rejected reject review moderation pending công ty duyệt từ chối
Trang /employer/profile: điền tên, logo, mô tả, địa chỉ công ty. Hồ sơ mới hoặc vừa sửa phải chờ quản trị viên duyệt.
Chỉ công ty đã được duyệt mới đăng tin và hiện ở danh sách công khai. Nếu bị từ chối, lý do hiện ở trang hồ sơ và được gửi qua email; sửa rồi gửi duyệt lại.
Trong lúc hồ sơ bị từ chối, các tin của công ty tạm ẩn khỏi trang công khai, không nhận hồ sơ và không sửa hay gia hạn được; công ty được duyệt lại thì tin hiện lại.

## [employer] Đăng và quản lý tin tuyển dụng
Từ khoá: import jd nhập jd có sẵn word pdf post job posting create edit close reopen extend deadline expire industry field rejected reject approval pending đăng tin từ chối gia hạn đóng mở lại lĩnh vực
Đăng tin ở /employer/jobs/create: tiêu đề, mô tả, yêu cầu, mức lương, địa điểm, lĩnh vực, hình thức, hạn nộp (tối đa 365 ngày kể từ hôm nay). Đã có bản mô tả công việc (JD) thì bấm "Nhập từ JD có sẵn" ở đầu trang, dán nội dung hoặc tải file Word (.docx), PDF, ảnh để điền sẵn form, xem lại rồi gửi. Tin mới chờ quản trị viên duyệt rồi mới hiện công khai.
Quản lý tin ở /employer/jobs: sửa tin (sửa nội dung thì tin quay về chờ duyệt), đóng tin, gia hạn tin đã duyệt (kể cả đã hết hạn, tối đa 365 ngày, không phải duyệt lại).
Tin đã đóng mở lại được bằng nút "Mở lại" kèm hạn nộp mới: tin từng được duyệt thì hiện lại ngay, chưa từng được duyệt thì chờ duyệt. Tin mở lại tính vào số tin đang mở của gói.
Tin bị từ chối hiện lý do ở trang quản lý tin.

## [employer] Xử lý hồ sơ ứng tuyển
Từ khoá: applications applicants candidates review status interview accept reject note ranking rank best match search dashboard ứng viên xếp hạng phù hợp nhất
Xem đơn ở /employer/applications, mở từng đơn để xem CV ngay trong trang và thư giới thiệu. Bấm "Bảng" để xem đơn theo cột Chờ duyệt, Đã xem, Phỏng vấn, Kết quả và kéo thẻ sang cột kế tiếp để đổi trạng thái.
Đổi trạng thái theo thứ tự Chờ duyệt → Đã xem → Mời phỏng vấn → Trúng tuyển hoặc Từ chối, kèm ghi chú tối đa 1000 ký tự; ứng viên nhận email báo.
Mời phỏng vấn: đánh dấu Đã xem, bấm "Mời phỏng vấn", chọn ngày giờ, thời lượng, hình thức và địa điểm hoặc link. Ứng viên xác nhận hoặc xin đổi lịch; đổi lịch bằng nút "Đổi lịch phỏng vấn" trong trang chi tiết đơn.
Xem lịch phỏng vấn của mọi tin và hạn nộp của các tin đang mở theo tháng ở trang Lịch (/employer/calendar); lịch ứng viên xin đổi được đánh dấu để bạn gửi giờ mới.
AI xếp hạng hồ sơ (gói Pro trở lên): vào /employer/applications, chọn tin tuyển dụng rồi bấm nút "Xếp hạng bằng AI"; mỗi hồ sơ có cột "Phù hợp AI" để biết ứng viên nào hợp tin nhất. AI chấm theo CV ứng viên đã nộp (CV tải lên dạng file thì chấm theo hồ sơ online), tối đa 200 hồ sơ mới nhất. Tìm ứng viên chủ động ở /employer/candidates/search (gói Premium).
Trang /employer/dashboard tổng hợp số tin, số đơn theo trạng thái và đơn mới nhất.

## [employer] Gói dịch vụ nhà tuyển dụng
Từ khoá: plan plans pricing price pro premium free upgrade subscription quota limit billing gói giá nâng cấp
Xem bảng giá ở /pricing, gói hiện tại ở /employer/plan.
Miễn phí: 2 tin đang mở, 30 câu hỏi chatbot/tháng.
Pro 499.000đ/tháng: 10 tin đang mở, AI xếp hạng hồ sơ, 300 câu hỏi chatbot/tháng.
Premium 1.490.000đ/tháng: không giới hạn tin và câu hỏi chatbot, AI xếp hạng, tìm kiếm ứng viên.
Mua 3 tháng giảm 10%, 12 tháng giảm 20%. Hết hạn thì tự về gói Miễn phí.
Mua thêm cùng gói thì cộng dồn thời hạn. Nâng lên gói cao hơn khi gói cũ còn hạn thì thời gian còn lại của gói cũ được quy đổi theo giá thành số ngày gói mới, không bị mất.
