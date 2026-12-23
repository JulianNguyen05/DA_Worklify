#!/usr/bin/env node
/**
 * Tạo dữ liệu demo cho Worklify qua API của backend-core (mật khẩu được mã hoá, dữ liệu đi qua
 * đúng logic nghiệp vụ như khi người dùng tự nhập).
 *
 * Tạo: danh mục kỹ năng, 3 công ty + 7 tin tuyển dụng đang mở, 8 ứng viên có hồ sơ đầy đủ + CV,
 * các đơn ứng tuyển (cố ý có ứng viên hợp và không hợp để thử xếp hạng AI) ở nhiều trạng thái, gói dịch vụ,
 * tin đã lưu, lượt thích công ty, tình huống kiểm duyệt cho admin và ngày tạo rải trong 30 ngày gần đây.
 * Kịch bản demo dùng dữ liệu này: DEMO.md ở gốc repo.
 * Mọi tài khoản demo có email đuôi @demo.worklify.test.
 *
 * Yêu cầu: backend-core đang chạy, MySQL chạy trong container `worklify-mysql`, Node 18+.
 * Chạy (trong thư mục backend-core):
 *   node scripts/seed-demo-data.mjs                     # backend ở http://localhost:8080
 *   node scripts/seed-demo-data.mjs http://localhost:8082
 *   node scripts/seed-demo-data.mjs --reset             # xoá dữ liệu demo cũ (clean-demo-data.sql) rồi tạo lại
 * Biến môi trường tuỳ chọn: MYSQL_CONTAINER (mặc định worklify-mysql), MYSQL_DB (worklify_db),
 * MYSQL_ROOT_PASSWORD (root123).
 *
 * Xem scripts/README.md để biết mật khẩu chung và cách xoá dữ liệu demo.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ARGS = process.argv.slice(2);
const RESET = ARGS.includes('--reset');
const API = `${(ARGS.find((a) => !a.startsWith('--')) || 'http://localhost:8080').replace(/\/$/, '')}/api/v1`;
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
const DEMO_PASSWORD = 'Demo@123456';
const DOMAIN = 'demo.worklify.test';
const MYSQL = {
  container: process.env.MYSQL_CONTAINER || 'worklify-mysql',
  db: process.env.MYSQL_DB || 'worklify_db',
  password: process.env.MYSQL_ROOT_PASSWORD || 'root123',
};

// ---------------------------------------------------------------------------
// Dữ liệu
// ---------------------------------------------------------------------------

const SKILLS = [
  'Java', 'Spring Boot', 'Hibernate', 'MySQL', 'PostgreSQL', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'Linux',
  'Git', 'RESTful API', 'Microservices', 'JUnit', 'JavaScript', 'TypeScript', 'ReactJS', 'Redux', 'TailwindCSS',
  'HTML/CSS', 'Node.js', 'Express', 'MongoDB', 'Python', 'SQL', 'Pandas', 'Power BI', 'Excel', 'Thống kê',
  'CI/CD', 'Jenkins', 'Terraform', 'Nginx', 'MISA', 'Kế toán tổng hợp', 'Báo cáo thuế', 'Tư vấn bán hàng',
  'Đàm phán', 'CRM', 'Chăm sóc khách hàng', 'Agile', 'Scrum',
];

const COMPANIES = [
  {
    key: 'finnova', email: `hr.finnova@${DOMAIN}`, name: 'Công ty CP Công nghệ FinNova',
    website: 'https://finnova.example',
    description: 'Công ty fintech phát triển ví điện tử và nền tảng thanh toán cho doanh nghiệp vừa và nhỏ. Sản phẩm của FinNova xử lý hơn 2 triệu giao dịch mỗi tháng cho hơn 5.000 cửa hàng bán lẻ, chuỗi F&B và doanh nghiệp dịch vụ trên toàn quốc. Đội ngũ kỹ thuật làm việc theo Scrum, review code chéo và được cấp ngân sách học tập hằng năm.',
    industry: 'Fintech', companySize: '100-499', foundedYear: 2016, address: 'Tầng 8, 12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    jobs: [
      {
        key: 'backend', title: 'Backend Developer (Java Spring Boot)', salaryRange: '20 - 30 triệu', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Phát triển và vận hành các dịch vụ thanh toán: xây dựng REST API, xử lý giao dịch, tối ưu hiệu năng truy vấn cơ sở dữ liệu.</p><p>Làm việc theo Scrum cùng đội sản phẩm và QA.</p>',
        requirements: '<ul><li>Tối thiểu 2 năm kinh nghiệm Java, Spring Boot</li><li>Thành thạo MySQL hoặc PostgreSQL, hiểu về transaction</li><li>Có kinh nghiệm Docker, Git</li><li>Biết Redis, Microservices là lợi thế</li></ul>',
      },
      {
        key: 'frontend', title: 'Frontend Developer (ReactJS)', salaryRange: '15 - 25 triệu', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Xây dựng giao diện ví điện tử và trang quản trị cho doanh nghiệp, phối hợp với backend để tích hợp API.</p>',
        requirements: '<ul><li>Tối thiểu 1 năm kinh nghiệm ReactJS, JavaScript/TypeScript</li><li>Thành thạo HTML/CSS, TailwindCSS</li><li>Biết Redux, làm việc với RESTful API</li></ul>',
      },
      {
        // Tin dành cho phần demo trực tiếp: chưa ai ứng tuyển, Minh hợp một phần (thiếu Microservices, Kubernetes, PostgreSQL)
        key: 'senior', title: 'Senior Java Developer (Microservices)', salaryRange: '30 - 45 triệu', salaryMin: 30, salaryMax: 45,
        location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Thiết kế và phát triển hệ thống thanh toán theo kiến trúc Microservices, xử lý hàng triệu giao dịch mỗi ngày.</p><p>Hướng dẫn kỹ thuật cho các bạn junior, review code và tham gia thiết kế hệ thống.</p>',
        requirements: '<ul><li>Tối thiểu 3 năm kinh nghiệm Java, Spring Boot</li><li>Kinh nghiệm thiết kế Microservices, RESTful API</li><li>Thành thạo PostgreSQL, Redis; hiểu về transaction và khoá</li><li>Đã triển khai ứng dụng trên Docker, Kubernetes</li><li>Biết CI/CD, AWS là lợi thế</li></ul>',
      },
    ],
  },
  {
    key: 'dataviet', email: `talent.dataviet@${DOMAIN}`, name: 'Công ty TNHH Giải pháp Dữ liệu DataViet',
    website: 'https://dataviet.example',
    description: 'Cung cấp giải pháp phân tích dữ liệu và hạ tầng đám mây cho ngành bán lẻ. DataViet xây dựng kho dữ liệu, dashboard doanh thu và mô hình dự báo nhu cầu cho các chuỗi siêu thị, nhà thuốc và thương hiệu thời trang. Nhân viên được làm việc hybrid 2 ngày/tuần và tham gia dự án với khách hàng quốc tế.',
    industry: 'Công nghệ thông tin', companySize: '50-99', foundedYear: 2019, address: '25 Duy Tân, Quận Cầu Giấy, Hà Nội',
    jobs: [
      {
        key: 'data', title: 'Data Analyst', salaryRange: '15 - 22 triệu', location: 'Hà Nội', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Phân tích dữ liệu bán hàng, xây dựng dashboard báo cáo cho khách hàng bán lẻ, đề xuất cải thiện doanh thu.</p>',
        requirements: '<ul><li>Tối thiểu 1 năm kinh nghiệm SQL, Python (Pandas)</li><li>Thành thạo Power BI hoặc công cụ BI tương đương</li><li>Nắm vững thống kê cơ bản, Excel nâng cao</li></ul>',
      },
      {
        key: 'devops', title: 'DevOps Engineer', salaryRange: '25 - 35 triệu', location: 'Hà Nội', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Vận hành hạ tầng AWS, xây dựng pipeline CI/CD, giám sát và tối ưu chi phí hệ thống.</p>',
        requirements: '<ul><li>Tối thiểu 2 năm kinh nghiệm Docker, Kubernetes</li><li>Kinh nghiệm AWS, Linux, Nginx</li><li>Biết Terraform, Jenkins là lợi thế</li></ul>',
      },
    ],
  },
  {
    key: 'saomai', email: `tuyendung.saomai@${DOMAIN}`, name: 'Công ty TNHH Thương mại Sao Mai',
    website: 'https://saomai.example',
    description: 'Doanh nghiệp phân phối thiết bị văn phòng tại khu vực phía Nam. Sao Mai là đại lý chính thức của nhiều hãng máy in, máy photocopy và nội thất văn phòng, phục vụ hơn 1.200 khách hàng doanh nghiệp. Công ty có chế độ hoa hồng theo doanh số, du lịch hằng năm và lộ trình thăng tiến rõ ràng.',
    industry: 'Bán lẻ', companySize: '50-99', foundedYear: 2008, address: '88 Cộng Hoà, Quận Tân Bình, TP. Hồ Chí Minh',
    jobs: [
      {
        key: 'accountant', title: 'Kế toán tổng hợp', salaryRange: '12 - 16 triệu', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Kế toán - Kiểm toán',
        description: '<p>Hạch toán sổ sách, lập báo cáo tài chính và báo cáo thuế hằng tháng, quản lý công nợ.</p>',
        requirements: '<ul><li>Tối thiểu 2 năm kinh nghiệm kế toán tổng hợp</li><li>Thành thạo MISA, Excel</li><li>Nắm vững quy định về báo cáo thuế</li></ul>',
      },
      {
        key: 'sales', title: 'Nhân viên kinh doanh B2B', salaryRange: '10 - 20 triệu + hoa hồng', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Kinh doanh - Bán hàng',
        description: '<p>Tìm kiếm khách hàng doanh nghiệp, tư vấn giải pháp thiết bị văn phòng, chăm sóc khách hàng sau bán.</p>',
        requirements: '<ul><li>Tối thiểu 1 năm kinh nghiệm tư vấn bán hàng</li><li>Kỹ năng đàm phán, sử dụng CRM</li><li>Chủ động, chịu được áp lực doanh số</li></ul>',
      },
    ],
  },
];

const CANDIDATES = [
  {
    key: 'minh', email: `minh.nguyen@${DOMAIN}`, fullName: 'Nguyễn Văn Minh', headline: 'Backend Developer - Java Spring Boot',
    gender: 'Nam', dob: '1999-03-14', phone: '0901000001', address: 'TP. Thủ Đức, Hồ Chí Minh',
    summary: 'Backend Developer 3 năm kinh nghiệm xây dựng REST API bằng Java Spring Boot cho hệ thống thương mại điện tử. Có kinh nghiệm tối ưu truy vấn MySQL và triển khai bằng Docker.',
    skills: ['Java', 'Spring Boot', 'MySQL', 'Docker', 'Git', 'Redis', 'RESTful API'],
    experiences: [
      { companyName: 'Công ty Phần mềm TechWave', position: 'Backend Developer', startDate: '2022-08-01', description: '- Phát triển REST API quản lý đơn hàng và thanh toán bằng Java Spring Boot\n- Tối ưu truy vấn MySQL, giảm 40% thời gian phản hồi API báo cáo\n- Đóng gói dịch vụ bằng Docker, dùng Redis làm cache' },
      { companyName: 'Công ty Giải pháp Số ABC', position: 'Thực tập sinh Java', startDate: '2021-06-01', endDate: '2022-07-31', description: '- Viết API CRUD với Spring Boot, Hibernate\n- Viết unit test với JUnit' },
    ],
    projects: [{ projectName: 'Hệ thống đặt vé xe khách', role: 'Backend', techStack: 'Java, Spring Boot, MySQL', description: 'Xây dựng API đặt vé, giữ chỗ và thanh toán; xử lý tranh chấp ghế bằng khoá lạc quan.' }],
    education: { schoolName: 'Đại học Bách khoa TP.HCM', major: 'Khoa học Máy tính', degree: 'Kỹ sư', startDate: '2017-09-01', endDate: '2021-09-01' },
    applyTo: ['backend', 'devops', 'data'],
  },
  {
    key: 'lan', email: `lan.tran@${DOMAIN}`, fullName: 'Trần Thị Lan', headline: 'Fresher Java Developer',
    gender: 'Nữ', dob: '2002-11-02', phone: '0901000002', address: 'Quận 7, Hồ Chí Minh',
    summary: 'Sinh viên mới tốt nghiệp ngành Công nghệ Thông tin, có 6 tháng thực tập phát triển backend Java. Mong muốn phát triển lâu dài ở vị trí Backend Developer.',
    skills: ['Java', 'Spring Boot', 'MySQL', 'Git'],
    experiences: [
      { companyName: 'Công ty Phần mềm Sóng Việt', position: 'Thực tập sinh Backend', startDate: '2024-01-01', endDate: '2024-06-30', description: '- Viết API quản lý sản phẩm bằng Spring Boot\n- Thiết kế bảng MySQL cho module kho' },
    ],
    projects: [{ projectName: 'Website quản lý thư viện', role: 'Fullstack (đồ án tốt nghiệp)', techStack: 'Java, Spring Boot, MySQL', description: 'Quản lý mượn trả sách, nhắc hạn qua email, phân quyền thủ thư và bạn đọc.' }],
    education: { schoolName: 'Đại học Công nghệ Thông tin', major: 'Kỹ thuật Phần mềm', degree: 'Cử nhân', startDate: '2020-09-01', endDate: '2024-09-01' },
    applyTo: ['backend', 'frontend'],
  },
  {
    key: 'huy', email: `huy.le@${DOMAIN}`, fullName: 'Lê Quang Huy', headline: 'Frontend Developer - ReactJS',
    gender: 'Nam', dob: '2000-07-21', phone: '0901000003', address: 'Quận Bình Thạnh, Hồ Chí Minh',
    summary: 'Frontend Developer 2 năm kinh nghiệm ReactJS và TypeScript, chú trọng trải nghiệm người dùng và hiệu năng giao diện.',
    skills: ['ReactJS', 'TypeScript', 'JavaScript', 'TailwindCSS', 'Redux', 'HTML/CSS', 'Git'],
    experiences: [
      { companyName: 'Công ty Sáng tạo Số Pixel', position: 'Frontend Developer', startDate: '2023-02-01', description: '- Xây dựng trang quản trị bán hàng bằng ReactJS, TypeScript, Redux\n- Chuyển giao diện sang TailwindCSS, giảm 30% dung lượng CSS\n- Tích hợp RESTful API, xử lý phân trang và lọc dữ liệu' },
    ],
    projects: [{ projectName: 'Ứng dụng quản lý chi tiêu', role: 'Frontend', techStack: 'ReactJS, TypeScript, TailwindCSS', description: 'Biểu đồ thu chi theo tháng, hỗ trợ chế độ tối, chạy tốt trên di động.' }],
    education: { schoolName: 'Đại học Khoa học Tự nhiên TP.HCM', major: 'Công nghệ Thông tin', degree: 'Cử nhân', startDate: '2018-09-01', endDate: '2022-09-01' },
    applyTo: ['frontend', 'backend'],
  },
  {
    key: 'thao', email: `thao.pham@${DOMAIN}`, fullName: 'Phạm Thu Thảo', headline: 'Fullstack Developer - Node.js, ReactJS',
    gender: 'Nữ', dob: '1998-12-05', phone: '0901000004', address: 'Quận 3, Hồ Chí Minh',
    summary: 'Fullstack Developer 3 năm kinh nghiệm với Node.js, Express và ReactJS, từng xây dựng nhiều hệ thống quản lý cho doanh nghiệp vừa và nhỏ.',
    skills: ['Node.js', 'Express', 'ReactJS', 'JavaScript', 'MongoDB', 'MySQL', 'Docker', 'Git'],
    experiences: [
      { companyName: 'Công ty Phần mềm Mekong Soft', position: 'Fullstack Developer', startDate: '2021-09-01', description: '- Phát triển REST API bằng Node.js, Express, MongoDB\n- Xây dựng giao diện quản trị bằng ReactJS\n- Triển khai ứng dụng bằng Docker lên server Linux' },
    ],
    projects: [{ projectName: 'Hệ thống đặt lịch phòng khám', role: 'Fullstack', techStack: 'Node.js, ReactJS, MySQL', description: 'Đặt lịch khám trực tuyến, nhắc lịch qua SMS, quản lý hồ sơ bệnh nhân.' }],
    education: { schoolName: 'Đại học Cần Thơ', major: 'Hệ thống Thông tin', degree: 'Kỹ sư', startDate: '2016-09-01', endDate: '2021-06-01' },
    applyTo: ['backend', 'frontend'],
  },
  {
    key: 'nam', email: `nam.vo@${DOMAIN}`, fullName: 'Võ Hoàng Nam', headline: 'Data Analyst',
    gender: 'Nam', dob: '2000-04-18', phone: '0901000005', address: 'Quận Cầu Giấy, Hà Nội',
    summary: 'Data Analyst 2 năm kinh nghiệm phân tích dữ liệu bán lẻ bằng SQL, Python và Power BI, giúp đội kinh doanh ra quyết định dựa trên số liệu.',
    skills: ['SQL', 'Python', 'Pandas', 'Power BI', 'Excel', 'Thống kê'],
    experiences: [
      { companyName: 'Chuỗi Siêu thị Xanh', position: 'Data Analyst', startDate: '2023-01-01', description: '- Viết truy vấn SQL tổng hợp doanh thu theo cửa hàng và ngành hàng\n- Làm sạch dữ liệu bằng Python, Pandas\n- Xây dựng dashboard Power BI theo dõi tồn kho hằng ngày' },
    ],
    projects: [{ projectName: 'Phân tích giỏ hàng', role: 'Cá nhân', techStack: 'Python, Pandas, SQL', description: 'Tìm các nhóm sản phẩm hay được mua cùng nhau để gợi ý trưng bày.' }],
    education: { schoolName: 'Đại học Kinh tế Quốc dân', major: 'Toán Kinh tế', degree: 'Cử nhân', startDate: '2018-09-01', endDate: '2022-06-01' },
    applyTo: ['data'],
  },
  {
    key: 'tuan', email: `tuan.dang@${DOMAIN}`, fullName: 'Đặng Minh Tuấn', headline: 'DevOps Engineer',
    gender: 'Nam', dob: '1997-09-09', phone: '0901000006', address: 'Quận Đống Đa, Hà Nội',
    summary: 'DevOps Engineer 4 năm kinh nghiệm vận hành hạ tầng AWS và Kubernetes, xây dựng pipeline CI/CD tự động cho nhiều đội phát triển.',
    skills: ['Docker', 'Kubernetes', 'AWS', 'Linux', 'Terraform', 'Jenkins', 'CI/CD', 'Nginx'],
    experiences: [
      { companyName: 'Công ty Dịch vụ Đám mây CloudX', position: 'DevOps Engineer', startDate: '2021-03-01', description: '- Vận hành cụm Kubernetes trên AWS cho hơn 30 dịch vụ\n- Viết Terraform quản lý hạ tầng, dựng pipeline CI/CD bằng Jenkins\n- Cấu hình Nginx, giám sát hệ thống và xử lý sự cố' },
    ],
    projects: [{ projectName: 'Chuyển hạ tầng lên Kubernetes', role: 'DevOps', techStack: 'Docker, Kubernetes, AWS', description: 'Chuyển 12 dịch vụ từ máy ảo sang Kubernetes, giảm 25% chi phí hạ tầng.' }],
    education: { schoolName: 'Học viện Công nghệ Bưu chính Viễn thông', major: 'Mạng máy tính', degree: 'Kỹ sư', startDate: '2015-09-01', endDate: '2020-06-01' },
    applyTo: ['devops', 'backend'],
  },
  {
    key: 'mai', email: `mai.bui@${DOMAIN}`, fullName: 'Bùi Ngọc Mai', headline: 'Kế toán tổng hợp',
    gender: 'Nữ', dob: '1996-02-27', phone: '0901000007', address: 'Quận Tân Bình, Hồ Chí Minh',
    summary: 'Kế toán tổng hợp 5 năm kinh nghiệm, thành thạo MISA và Excel, nắm vững quy trình lập báo cáo tài chính và báo cáo thuế.',
    skills: ['Kế toán tổng hợp', 'Báo cáo thuế', 'MISA', 'Excel'],
    experiences: [
      { companyName: 'Công ty CP Xây dựng Hưng Thịnh', position: 'Kế toán tổng hợp', startDate: '2020-05-01', description: '- Hạch toán sổ sách, lập báo cáo tài chính quý và năm\n- Lập và nộp báo cáo thuế GTGT, TNDN hằng tháng\n- Quản lý công nợ phải thu, phải trả' },
    ],
    projects: [],
    education: { schoolName: 'Đại học Kinh tế TP.HCM', major: 'Kế toán', degree: 'Cử nhân', startDate: '2014-09-01', endDate: '2018-06-01' },
    applyTo: ['accountant', 'data', 'backend'],
  },
  {
    key: 'khoa', email: `khoa.ho@${DOMAIN}`, fullName: 'Hồ Đăng Khoa', headline: 'Nhân viên kinh doanh',
    gender: 'Nam', dob: '1998-06-30', phone: '0901000008', address: 'Quận 10, Hồ Chí Minh',
    summary: 'Nhân viên kinh doanh 3 năm kinh nghiệm bán hàng B2B, giỏi đàm phán và chăm sóc khách hàng doanh nghiệp.',
    skills: ['Tư vấn bán hàng', 'Đàm phán', 'CRM', 'Chăm sóc khách hàng'],
    experiences: [
      { companyName: 'Công ty TNHH Thiết bị Văn phòng Á Châu', position: 'Nhân viên kinh doanh', startDate: '2021-07-01', description: '- Tìm kiếm và tư vấn khách hàng doanh nghiệp về máy in, máy photocopy\n- Đàm phán hợp đồng, đạt 120% chỉ tiêu doanh số năm 2023\n- Quản lý khách hàng trên CRM, chăm sóc sau bán' },
    ],
    projects: [],
    education: { schoolName: 'Đại học Tài chính - Marketing', major: 'Quản trị Kinh doanh', degree: 'Cử nhân', startDate: '2016-09-01', endDate: '2020-06-01' },
    applyTo: ['sales', 'accountant'],
  },
];

const LANGUAGES = ['Tiếng Anh', 'Tiếng Nhật', 'Tiếng Hàn', 'Tiếng Trung', 'Tiếng Pháp', 'Tiếng Đức'];

// Ngoại ngữ của ứng viên (mặc định Tiếng Anh trung cấp), để trang Quản lý danh mục có số hồ sơ đang dùng
const CANDIDATE_LANGUAGES = {
  minh: [['Tiếng Anh', 'Thành thạo'], ['Tiếng Nhật', 'Cơ bản']],
  huy: [['Tiếng Anh', 'Thành thạo'], ['Tiếng Hàn', 'Trung cấp']],
  nam: [['Tiếng Anh', 'Trung cấp'], ['Tiếng Trung', 'Cơ bản']],
  tuan: [['Tiếng Anh', 'Thành thạo']],
};
for (const c of CANDIDATES) c.languages = CANDIDATE_LANGUAGES[c.key];

// --- Dữ liệu cho trang quản trị -------------------------------------------

/** Công ty mới đăng ký: chờ duyệt, hoặc đã bị từ chối (có lý do). */
const MODERATION_COMPANIES = [
  {
    email: `hr.xanhviet@${DOMAIN}`, name: 'Công ty TNHH Nông sản Xanh Việt', website: 'https://xanhviet.example',
    description: 'Thu mua và xuất khẩu nông sản sạch (cà phê, hồ tiêu, điều) sang thị trường châu Âu và Nhật Bản.',
    industry: 'Sản xuất', companySize: '10-49', foundedYear: 2020, address: '45 Lê Duẩn, TP. Buôn Ma Thuột, Đắk Lắk',
  },
  {
    email: `tuyendung.edustar@${DOMAIN}`, name: 'Công ty CP Giáo dục EduStar', website: 'https://edustar.example',
    description: 'Hệ thống trung tâm tiếng Anh và kỹ năng cho học sinh tại Hà Nội, Đà Nẵng và TP.HCM.',
    industry: 'Giáo dục - Đào tạo', companySize: '100-499', foundedYear: 2014, address: '120 Nguyễn Văn Linh, Quận Hải Châu, Đà Nẵng',
  },
  {
    email: `lienhe.nhanh24h@${DOMAIN}`, name: 'Dịch vụ Nhanh 24h', website: '',
    description: 'Việc nhẹ lương cao, làm tại nhà.',
    rejectionReason: 'Thông tin doanh nghiệp chưa đầy đủ: thiếu tên pháp lý, website và mô tả hoạt động kinh doanh rõ ràng. Vui lòng bổ sung rồi gửi duyệt lại.',
  },
];

/** Tin của các công ty đã duyệt: mặc định chờ duyệt (PENDING). */
const MODERATION_JOBS = [
  {
    company: 'finnova', title: 'QA/Tester (Manual & Automation)', salaryRange: '12 - 18 triệu', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Kiểm thử ví điện tử trên web và di động, viết test case, xây dựng bộ kiểm thử tự động cho các luồng thanh toán.</p>',
    requirements: '<ul><li>Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm</li><li>Biết Selenium hoặc Playwright là lợi thế</li></ul>',
  },
  {
    company: 'dataviet', title: 'Data Engineer', salaryRange: '22 - 32 triệu', location: 'Hà Nội', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Xây dựng pipeline thu thập và xử lý dữ liệu bán lẻ, quản lý kho dữ liệu cho đội phân tích.</p>',
    requirements: '<ul><li>Thành thạo SQL, Python</li><li>Kinh nghiệm Airflow, Spark là lợi thế</li></ul>',
  },
  {
    company: 'saomai', title: 'Thực tập sinh Marketing', salaryRange: '3 - 5 triệu', location: 'Hồ Chí Minh', workType: 'INTERNSHIP', industry: 'Marketing - Truyền thông',
    description: '<p>Hỗ trợ lên nội dung fanpage, chạy quảng cáo và tổ chức sự kiện giới thiệu sản phẩm.</p>',
    requirements: '<ul><li>Sinh viên năm 3, 4 ngành Marketing, Truyền thông</li><li>Làm việc tối thiểu 4 buổi/tuần</li></ul>',
  },
  {
    // Lương theo giờ: không quy ra triệu/tháng nên không có salaryMin/salaryMax (không lọt vào bộ lọc lương)
    company: 'saomai', title: 'Nhân viên giao hàng bán thời gian', salaryRange: '25.000đ/giờ', location: 'Hồ Chí Minh', workType: 'PART_TIME', industry: 'Logistics - Vận tải',
    description: '<p>Giao thiết bị văn phòng cho khách hàng trong nội thành, ca sáng hoặc ca chiều.</p>',
    requirements: '<ul><li>Có xe máy, bằng lái A1</li><li>Thông thạo đường TP.HCM</li></ul>',
  },
  {
    company: 'saomai', title: 'CỘNG TÁC VIÊN ONLINE - THU NHẬP 50 TRIỆU/THÁNG', salaryRange: 'Thoả thuận', location: 'Toàn quốc', workType: 'PART_TIME', industry: 'Kinh doanh - Bán hàng',
    description: '<p>Làm tại nhà, không cần kinh nghiệm, chỉ cần điện thoại. Đóng phí giữ chỗ 500.000đ.</p>',
    requirements: '<ul><li>Không yêu cầu</li></ul>',
    status: 'REJECTED',
    rejectionReason: 'Nội dung tin có dấu hiệu lừa đảo (thu phí giữ chỗ, thu nhập phi thực tế) và không khớp với lĩnh vực của công ty.',
  },
  {
    company: 'finnova', title: 'Business Analyst (đã tuyển đủ)', salaryRange: '18 - 25 triệu', location: 'Hồ Chí Minh', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Phân tích yêu cầu nghiệp vụ thanh toán, viết tài liệu đặc tả cho đội phát triển.</p>',
    requirements: '<ul><li>Tối thiểu 2 năm kinh nghiệm BA mảng tài chính</li></ul>',
    status: 'CLOSED',
  },
];

/**
 * Kỹ năng ứng viên tự thêm (chưa có trong danh mục, chờ admin hậu kiểm) và đề xuất ngôn ngữ.
 * Không có status = đang chờ. Kỹ năng REJECTED được gỡ khỏi hồ sơ như khi admin bấm "Gộp / Gỡ".
 */
const SUGGESTIONS = [
  { by: 'minh', type: 'SKILL', name: 'Golang' },
  { by: 'huy', type: 'SKILL', name: 'Next.js' },
  { by: 'thao', type: 'SKILL', name: 'NestJS' },
  { by: 'nam', type: 'LANGUAGE', name: 'Tiếng Tây Ban Nha' },
  { by: 'tuan', type: 'SKILL', name: 'Ansible', status: 'APPROVED' },
  { by: 'khoa', type: 'SKILL', name: 'Bán hàng giỏi', status: 'REJECTED', note: "Tên quá chung chung, đã có kỹ năng 'Tư vấn bán hàng'." },
];

const BANNED = { email: `spam.account@${DOMAIN}`, fullName: 'Tài khoản Spam' };

/** Admin của bộ demo (API không cho đăng ký ADMIN: đăng ký ứng viên rồi đổi vai trò trong DB). */
const DEMO_ADMIN = { email: `admin@${DOMAIN}`, fullName: 'Quản trị viên Demo' };

// --- Dữ liệu cho kịch bản demo (xem DEMO.md ở gốc repo) ---------------------

/**
 * Trạng thái đơn đi qua đúng quy trình bằng API (kèm lời nhắn, ứng viên thấy ở trang Việc đã ứng tuyển).
 * Đơn minh → backend cố ý để PENDING để nhà tuyển dụng xử lý trực tiếp khi demo.
 */
/** Ngày phỏng vấn mẫu: sau hôm nay `days` ngày, rơi vào cuối tuần thì dời sang thứ Hai (giờ Việt Nam). */
function interviewDate(days) {
  const d = new Date(Date.now() + 7 * 3600000 + days * 86400000);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const STATUS_FLOWS = [
  { app: 'thao:backend', steps: [['REVIEWED', 'Hồ sơ của bạn đã được bộ phận kỹ thuật xem, chúng tôi sẽ liên hệ trong tuần này.']] },
  { app: 'lan:backend', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 4, time: '09:00', durationMinutes: 90, mode: 'ONSITE', location: 'Văn phòng FinNova, 12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', note: 'Phỏng vấn kỹ thuật với trưởng nhóm backend. Vui lòng mang theo laptop.' }]], reply: 'CONFIRM' },
  { app: 'huy:backend', steps: [['REJECTED', 'Cảm ơn bạn đã quan tâm. Vị trí này cần kinh nghiệm Java backend, chúng tôi sẽ lưu hồ sơ cho vị trí Frontend phù hợp hơn.']] },
  { app: 'minh:devops', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 5, time: '14:00', durationMinutes: 60, mode: 'ONLINE', location: 'https://meet.google.com/', note: 'Phỏng vấn với trưởng nhóm hạ tầng, trao đổi về Docker và CI/CD.' }]] },
  { app: 'minh:data', steps: [['REJECTED', 'Rất tiếc, vị trí cần kinh nghiệm Power BI và phân tích dữ liệu bán lẻ.']] },
  { app: 'nam:data', steps: [['REVIEWED', ''], ['ACCEPTED', 'Chúc mừng bạn đã trúng tuyển! Phòng nhân sự sẽ gửi thư mời nhận việc, dự kiến bắt đầu từ ngày 05/01.']] },
  { app: 'tuan:devops', steps: [['REVIEWED', 'Hồ sơ rất phù hợp, đang chờ trưởng nhóm hạ tầng xem.']] },
  { app: 'mai:accountant', steps: [['REVIEWED', ''], ['ACCEPTED', 'Chúc mừng bạn! Vui lòng mang hồ sơ gốc tới văn phòng vào sáng thứ Hai.']] },
  { app: 'khoa:sales', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 3, time: '10:00', durationMinutes: 45, mode: 'PHONE', note: 'Trưởng phòng kinh doanh sẽ gọi cho bạn.' }]], reply: 'REQUEST_CHANGE', message: 'Buổi sáng hôm đó em có lịch thi, anh/chị cho em dời sang buổi chiều được không ạ?' },
];

/** Tin đã lưu và công ty đã thích (số lượt thích hiện ở trang công ty). */
const SAVED_JOBS = { minh: ['senior', 'frontend'], lan: ['senior'], huy: ['frontend'] };
const COMPANY_LIKES = { minh: ['finnova'], lan: ['finnova'], huy: ['finnova'], thao: ['finnova', 'dataviet'], nam: ['dataviet'], tuan: ['dataviet'], mai: ['saomai'] };

/**
 * Gói dịch vụ mua qua đúng luồng checkout (cổng thanh toán giả lập) để có lịch sử giao dịch.
 * DataViet để FREE: đang có 3 tin mở (vượt hạn mức 2) và chưa có AI xếp hạng → demo màn hình nâng cấp.
 * Lan để FREE và đã dùng hết 3 lượt AI gợi ý tháng này → demo thông báo hết lượt.
 */
const PURCHASES = [
  { who: 'finnova', tier: 'PRO', months: 3 },
  { who: 'saomai', tier: 'PREMIUM', months: 12 },
  { who: 'minh', tier: 'PRO', months: 1 },
  { who: 'thao', tier: 'PREMIUM', months: 3 },
];
const EXHAUSTED_AI_ADVICE = 'lan';

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { message: text }; }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${json.message || text}`.slice(0, 400));
  return json.data;
}

function sql(statement) {
  try {
    return execFileSync('docker', ['exec', '-i', MYSQL.container, 'mysql', '-uroot', `-p${MYSQL.password}`,
      '--default-character-set=utf8mb4', '-N', MYSQL.db], { input: statement, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    // Bỏ dòng cảnh báo mật khẩu của mysql CLI, giữ lại lỗi thật (bảng không tồn tại, sai cú pháp...)
    const detail = String(err.stderr || err.message).split('\n')
      .filter((line) => line && !line.includes('Using a password on the command line')).join('\n');
    throw new Error(`MySQL (${MYSQL.container}/${MYSQL.db}): ${detail}`);
  }
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "''");

/** Hồ sơ công ty gửi lên API (lĩnh vực, quy mô, năm thành lập, địa chỉ hiện ở trang công ty và thẻ danh sách). */
const companyPayload = (co) => ({
  companyName: co.name, website: co.website, description: co.description,
  industry: co.industry, companySize: co.companySize, foundedYear: co.foundedYear, address: co.address,
});

async function registerAndLogin(email, role, fullName, companyName) {
  await call('POST', '/auth/register', { email, password: DEMO_PASSWORD, role, fullName, companyName });
  const auth = await call('POST', '/auth/login', { email, password: DEMO_PASSWORD });
  return { token: auth.accessToken, userId: auth.userId };
}

/** CV theo đúng cấu trúc JSON của trình tạo CV (template "simple"). */
function buildCvJson(c) {
  return JSON.stringify({
    data: {
      avatar: { url: '' },
      personalInfo: { fullName: c.fullName, jobTitle: c.headline },
      contactInfo: [
        { label: 'Ngày sinh', value: c.dob.split('-').reverse().join('/') },
        { label: 'Giới tính', value: c.gender },
        { label: 'Số điện thoại', value: c.phone },
        { label: 'Email', value: c.email },
        { label: 'Địa chỉ', value: c.address },
      ],
      sectionTitles: { objective: 'MỤC TIÊU NGHỀ NGHIỆP' },
      objective: [{ description: c.summary }],
      education: [{
        school: c.education.schoolName, major: c.education.major, gpa: '',
        duration: `${c.education.startDate.slice(0, 4)} - ${c.education.endDate.slice(0, 4)}`, description: c.education.degree,
      }],
      experience: c.experiences.map((e) => ({
        company: e.companyName, role: e.position, description: e.description,
        duration: `${e.startDate.slice(5, 7)}/${e.startDate.slice(0, 4)} - ${e.endDate ? `${e.endDate.slice(5, 7)}/${e.endDate.slice(0, 4)}` : 'Hiện tại'}`,
      })),
      projects: c.projects.map((p) => ({ name: p.projectName, role: p.role, duration: '', description: p.description })),
      skills: c.skills.map((s) => ({ name: s, description: '' })),
      activities: [], certifications: [], awards: [], references: [], hobbies: [],
    },
    layout: {
      activeRows: [
        { id: 'row-1', ratio: '30-70', leftItems: ['avatar'], rightItems: ['personalInfo', 'contactInfo'] },
        { id: 'row-2', ratio: '10-0', leftItems: ['objective', 'experience', 'projects', 'skills', 'education'], rightItems: [] },
      ],
      unusedItems: ['activities', 'certifications', 'awards', 'references', 'hobbies', 'customSection'],
    },
    settings: { font: 'Roboto', fontSize: 'medium', template: 'simple', avatarSize: 120, accentColor: '#06B6D4', avatarShape: 'square', primaryColor: '#2563EB' },
  });
}

// ---------------------------------------------------------------------------
// Chạy
// ---------------------------------------------------------------------------

async function main() {
  console.log(`API: ${API} | DB: ${MYSQL.container}/${MYSQL.db}`);

  if (RESET) {
    sql(readFileSync(new URL('./clean-demo-data.sql', import.meta.url), 'utf8'));
    console.log('✓ Đã xoá dữ liệu demo cũ');
  }

  // Đã có dữ liệu demo thì dừng, tránh tạo trùng
  const existing = sql(`SELECT COUNT(*) FROM users WHERE email LIKE '%@${DOMAIN}';`).trim();
  if (existing !== '0') {
    console.log(`Đã có ${existing} tài khoản @${DOMAIN} — bỏ qua. Chạy lại với --reset để xoá và tạo lại (xem scripts/README.md).`);
    return;
  }

  // 1. Danh mục kỹ năng (ứng viên chỉ chọn được kỹ năng đã có trong danh mục)
  sql(`INSERT IGNORE INTO reference_values (type, name) VALUES ${SKILLS.map((s) => `('SKILL','${esc(s)}')`).join(',')};`);
  sql(`INSERT IGNORE INTO reference_values (type, name) VALUES ${LANGUAGES.map((s) => `('LANGUAGE','${esc(s)}')`).join(',')};`);
  const languageIds = Object.fromEntries(sql(`SELECT name, id FROM reference_values WHERE type = 'LANGUAGE';`)
    .trim().split('\n').map((line) => line.split('\t')).map(([name, id]) => [name, Number(id)]));
  console.log(`✓ Danh mục: ${SKILLS.length} kỹ năng, ${LANGUAGES.length} ngôn ngữ`);

  // 2. Công ty + tin tuyển dụng
  const jobIds = {};
  const jobOwner = {};
  const companyIds = [];
  const companyAuth = {};
  const candidateAuth = {};
  for (const co of COMPANIES) {
    const { token, userId } = await registerAndLogin(co.email, 'EMPLOYER', co.name, co.name);
    const profile = await call('GET', `/employers/${userId}/profile`, undefined, token);
    await call('PUT', `/employers/${userId}/profile`, companyPayload(co), token);
    companyIds.push(profile.id);
    companyAuth[co.key] = { token, userId, companyId: profile.id };
    // Chỉ công ty đã duyệt mới đăng tin được: duyệt thẳng trong DB (thay cho bước admin duyệt trên giao diện)
    sql(`UPDATE company_profiles SET verification_status='APPROVED', rejection_reason=NULL WHERE id = ${profile.id};`);
    // Gói tạm để đăng đủ tin khi nạp (FREE chỉ mở được 2 tin); gói thật được mua ở bước 5
    sql(`INSERT INTO subscriptions (user_id, tier, started_at, expires_at, updated_at) `
      + `VALUES (${userId}, 'PREMIUM', UTC_TIMESTAMP(6), DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 DAY), UTC_TIMESTAMP(6));`);
    for (const job of co.jobs) {
      const created = await call('POST', `/jobs/employers/${profile.id}`, {
        title: job.title, description: job.description, requirements: job.requirements, salaryRange: job.salaryRange,
        salaryMin: job.salaryMin, salaryMax: job.salaryMax,
        location: job.location, workType: job.workType, industry: job.industry, expiresAt: '2027-06-30T23:59:00',
      }, token);
      jobIds[job.key] = created.id;
      jobOwner[job.key] = co.key;
    }
    console.log(`✓ ${co.name}: ${co.jobs.length} tin`);
  }

  // Mở các tin (thay cho bước admin duyệt trên giao diện)
  sql(`UPDATE job_postings SET status='ACTIVE' WHERE company_id IN (${companyIds.join(',')});`);
  console.log('✓ Đã duyệt công ty và mở các tin tuyển dụng');

  // 3. Ứng viên + hồ sơ + CV + đơn ứng tuyển
  let applications = 0;
  const applicationIds = {};
  for (const c of CANDIDATES) {
    const { token, userId } = await registerAndLogin(c.email, 'CANDIDATE', c.fullName);
    await call('POST', `/candidates/${userId}/profile`, {
      fullName: c.fullName, headline: c.headline, phone: c.phone, emailContact: c.email, gender: c.gender,
      dob: c.dob, address: c.address, summary: c.summary,
    }, token);
    for (const [i, e] of c.experiences.entries()) {
      await call('POST', `/candidates/${userId}/experiences`, { ...e, isCurrent: !e.endDate, displayOrder: i }, token);
    }
    for (const [i, p] of c.projects.entries()) {
      await call('POST', `/candidates/${userId}/projects`, { ...p, displayOrder: i }, token);
    }
    await call('POST', `/candidates/${userId}/educations`, { ...c.education, displayOrder: 0 }, token);
    for (const skill of c.skills) {
      await call('POST', `/candidates/${userId}/skills`, { skillName: skill, level: 'Trung bình' }, token);
    }
    const cv = await call('POST', `/candidates/${userId}/cvs/generated`, { rawText: buildCvJson(c) }, token);
    for (const jobKey of c.applyTo) {
      const application = await call('POST', `/applications/candidates/${userId}`, {
        jobId: jobIds[jobKey], cvId: cv.id, coverLetter: `Kính gửi nhà tuyển dụng, tôi là ${c.fullName}, mong muốn ứng tuyển vị trí này.`,
      }, token);
      applicationIds[`${c.key}:${jobKey}`] = application.id;
      applications++;
    }
    for (const [i, lang] of (c.languages || [['Tiếng Anh', 'Trung cấp']]).entries()) {
      await call('POST', `/candidates/${userId}/languages`, { languageId: languageIds[lang[0]], proficiency: lang[1], displayOrder: i }, token);
    }
    candidateAuth[c.key] = { token, userId };
    console.log(`✓ ${c.fullName}: hồ sơ, ${c.skills.length} kỹ năng, CV, ứng tuyển ${c.applyTo.length} tin`);
  }

  // 4. Tình huống cho trang quản trị (kiểm duyệt công ty, tin, đề xuất danh mục, khoá tài khoản)
  const admin = await registerAndLogin(DEMO_ADMIN.email, 'CANDIDATE', DEMO_ADMIN.fullName);
  sql(`DELETE FROM candidate_profiles WHERE user_id = ${admin.userId}; UPDATE users SET role='ADMIN' WHERE id = ${admin.userId};`);
  const adminId = admin.userId;
  console.log(`✓ Tài khoản admin demo: ${DEMO_ADMIN.email}`);

  for (const co of MODERATION_COMPANIES) {
    const { token, userId } = await registerAndLogin(co.email, 'EMPLOYER', co.name, co.name);
    const profile = await call('GET', `/employers/${userId}/profile`, undefined, token);
    await call('PUT', `/employers/${userId}/profile`, companyPayload(co), token);
    if (co.rejectionReason) {
      sql(`UPDATE company_profiles SET verification_status='REJECTED', rejection_reason='${esc(co.rejectionReason)}' WHERE id = ${profile.id};`);
    }
  }
  console.log(`✓ Kiểm duyệt công ty: ${MODERATION_COMPANIES.filter((c) => !c.rejectionReason).length} chờ duyệt, `
    + `${MODERATION_COMPANIES.filter((c) => c.rejectionReason).length} bị từ chối`);

  for (const job of MODERATION_JOBS) {
    const owner = companyAuth[job.company];
    const created = await call('POST', `/jobs/employers/${owner.companyId}`, {
      title: job.title, description: job.description, requirements: job.requirements, salaryRange: job.salaryRange,
      location: job.location, workType: job.workType, industry: job.industry, expiresAt: '2027-06-30T23:59:00',
    }, owner.token);
    if (job.status === 'REJECTED') {
      sql(`UPDATE job_postings SET status='REJECTED', rejection_reason='${esc(job.rejectionReason)}' WHERE id = ${created.id};`);
    } else if (job.status === 'CLOSED') {
      sql(`UPDATE job_postings SET status='CLOSED' WHERE id = ${created.id};`);
    }
  }
  console.log(`✓ Kiểm duyệt tin: ${MODERATION_JOBS.filter((j) => !j.status).length} chờ duyệt, 1 bị từ chối, 1 đã đóng`);

  // Danh mục được giữ khi xoá dữ liệu demo. Kỹ năng hậu kiểm còn trong danh mục từ lần chạy trước thì ứng viên chọn được
  // luôn, không sinh mục chờ duyệt: gỡ các kỹ năng đó nếu chưa hồ sơ hay đề xuất nào khác dùng.
  const suggestedSkills = SUGGESTIONS.filter((s) => s.type === 'SKILL').map((s) => `'${esc(s.name)}'`).join(',');
  sql(`DELETE rv FROM reference_values rv WHERE rv.type = 'SKILL' AND rv.name IN (${suggestedSkills})`
    + ` AND NOT EXISTS (SELECT 1 FROM candidate_skills cs WHERE cs.skill_id = rv.id)`
    + ` AND NOT EXISTS (SELECT 1 FROM reference_value_suggestions s WHERE s.target_reference_value_id = rv.id);`);
  for (const s of SUGGESTIONS) {
    const { token, userId } = candidateAuth[s.by];
    let suggestionId;
    if (s.type === 'SKILL') {
      // Kỹ năng chưa có: thêm thẳng vào hồ sơ, backend tự thêm vào danh mục và ghi một mục chờ hậu kiểm
      await call('POST', `/candidates/${userId}/skills`, { skillName: s.name, level: 'Trung bình', description: '' }, token);
      suggestionId = sql(`SELECT MAX(id) FROM reference_value_suggestions WHERE requested_by_user_id = ${userId} AND name = '${esc(s.name)}';`).trim();
      if (!suggestionId || suggestionId === 'NULL') {
        console.log(`! Kỹ năng "${s.name}" đã có trong danh mục (đang được dùng) nên không có mục chờ hậu kiểm`);
        continue;
      }
    } else {
      suggestionId = (await call('POST', `/candidates/${userId}/reference-values/suggestions`, { type: s.type, name: s.name }, token)).id;
    }
    if (s.status) {
      // Lịch sử đã xử lý (thay cho bước admin xử lý trên giao diện)
      if (s.status === 'APPROVED' && s.type !== 'SKILL') sql(`INSERT IGNORE INTO reference_values (type, name) VALUES ('${s.type}','${esc(s.name)}');`);
      if (s.status === 'REJECTED' && s.type === 'SKILL') {
        sql(`DELETE cs FROM candidate_skills cs JOIN reference_values rv ON rv.id = cs.skill_id WHERE rv.type = 'SKILL' AND rv.name = '${esc(s.name)}';`
          + ` DELETE FROM reference_values WHERE type = 'SKILL' AND name = '${esc(s.name)}';`);
      }
      sql(`UPDATE reference_value_suggestions SET status='${s.status}', review_note=${s.note ? `'${esc(s.note)}'` : 'NULL'}, `
        + `reviewed_at=NOW(6), reviewed_by_admin_id=${adminId} WHERE id = ${suggestionId};`);
    }
  }
  console.log(`✓ Kỹ năng/ngôn ngữ chờ kiểm duyệt: ${SUGGESTIONS.filter((s) => !s.status).length} chờ duyệt, ${SUGGESTIONS.filter((s) => s.status).length} đã xử lý`);

  await registerAndLogin(BANNED.email, 'CANDIDATE', BANNED.fullName);
  sql(`UPDATE users SET status='BANNED' WHERE email = '${BANNED.email}';`);
  console.log(`✓ Tài khoản bị khoá: ${BANNED.email}`);

  // 5. Dữ liệu cho kịch bản demo
  // 5a. Trạng thái đơn (qua API: đúng quy trình, có lời nhắn; email báo ứng viên rơi vào Mailpit)
  for (const flow of STATUS_FLOWS) {
    const jobKey = flow.app.split(':')[1];
    const owner = companyAuth[jobOwner[jobKey]];
    for (const [status, note] of flow.steps) {
      if (status === 'INTERVIEW') {
        const { days, time, ...interview } = note;
        const app = await call('PUT', `/applications/employers/${owner.companyId}/${applicationIds[flow.app]}/interview`,
          { ...interview, scheduledAt: `${interviewDate(days)}T${time}` }, owner.token);
        if (flow.reply) {
          await call('POST', `/applications/${app.id}/interview/response`,
            { action: flow.reply, revision: app.interview.revision, message: flow.message ?? null }, candidateAuth[flow.app.split(':')[0]].token);
        }
        continue;
      }
      await call('PATCH', `/applications/employers/${owner.companyId}/${applicationIds[flow.app]}/status`, { status, note }, owner.token);
    }
  }
  console.log(`✓ Trạng thái đơn: ${STATUS_FLOWS.length} đơn đã xử lý, đơn Minh → Backend để chờ xử lý trực tiếp`);

  // 5b. Tin đã lưu, thích công ty
  for (const [who, jobs] of Object.entries(SAVED_JOBS)) {
    for (const jobKey of jobs) await call('POST', `/saved-jobs/${jobIds[jobKey]}`, undefined, candidateAuth[who].token);
  }
  for (const [who, companies] of Object.entries(COMPANY_LIKES)) {
    for (const co of companies) await call('POST', `/employers/${companyAuth[co].companyId}/like`, undefined, candidateAuth[who].token);
  }
  console.log('✓ Tin đã lưu và lượt thích công ty');

  // 5c. Gói dịch vụ: bỏ gói tạm rồi mua gói thật qua checkout (cổng giả lập)
  sql(`DELETE FROM subscriptions WHERE user_id IN (${Object.values(companyAuth).map((a) => a.userId).join(',')});`);
  for (const p of PURCHASES) {
    const auth = companyAuth[p.who] || candidateAuth[p.who];
    const checkout = await call('POST', '/subscriptions/checkout', { tier: p.tier, months: p.months }, auth.token);
    await call('POST', `/subscriptions/checkout/${checkout.id}/pay`, undefined, auth.token);
  }
  const period = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 7);
  sql(`INSERT INTO feature_usages (user_id, feature, period, used_count) `
    + `VALUES (${candidateAuth[EXHAUSTED_AI_ADVICE].userId}, 'AI_ADVICE_PER_MONTH', '${period}', 3);`);
  console.log(`✓ Gói: ${PURCHASES.map((p) => `${p.who} ${p.tier}`).join(', ')}; DataViet FREE; ${EXHAUSTED_AI_ADVICE} hết lượt AI tháng ${period}`);

  // 5d. Rải ngày tạo trong 30 ngày gần đây để biểu đồ 7 ngày và báo cáo của admin có số liệu
  // n ngày trước, lùi thêm h giờ (luôn ở quá khứ)
  const daysAgo = (n, h = 0) => `DATE_SUB(UTC_TIMESTAMP(6), INTERVAL ${n * 24 + h} HOUR)`;
  const ids = (rows) => rows.trim().split('\n').filter(Boolean).map(Number);
  const demoUserIds = ids(sql(`SELECT id FROM users WHERE email LIKE '%@${DOMAIN}' ORDER BY id;`));
  demoUserIds.forEach((id, i) => sql(`UPDATE users SET created_at = ${daysAgo(30 - Math.min(i * 2, 28), i % 9)} WHERE id = ${id};`));
  const demoJobIds = ids(sql(`SELECT id FROM job_postings WHERE company_id IN (${companyIds.join(',')}) ORDER BY id;`));
  demoJobIds.forEach((id, i) => {
    const pending = Object.values(jobIds).includes(id) ? 0 : 1; // tin kiểm duyệt (tạo sau) đăng gần đây
    sql(`UPDATE job_postings SET created_at = ${pending ? daysAgo(i % 3, 1 + (i % 5)) : daysAgo(20 - i * 2, i)} WHERE id = ${id};`);
  });
  const demoAppIds = Object.values(applicationIds).sort((a, b) => a - b);
  demoAppIds.forEach((id, i) => sql(`UPDATE applications SET applied_at = ${daysAgo(6 - (i % 7), 1 + (i % 10))} WHERE id = ${id};`));
  // Đơn chờ xử lý trực tiếp là đơn mới nhất của tin Backend
  sql(`UPDATE applications SET applied_at = ${daysAgo(0)} WHERE id = ${applicationIds['minh:backend']};`);
  console.log('✓ Ngày tạo tài khoản, tin, đơn rải trong 30 ngày gần đây');

  // 5e. Làm nóng AI: tải mô hình chấm điểm và LLM vào bộ nhớ để lần bấm đầu khi demo không phải chờ lâu
  try {
    await call('GET', `/matching/jobs/${jobIds.senior}/me`, undefined, candidateAuth.minh.token);
    console.log('✓ Đã làm nóng mô hình chấm điểm');
  } catch (err) {
    console.log(`! Chưa gọi được chấm điểm AI (backend-ml đang tắt?): ${err.message}`);
  }
  try {
    await fetch(`${OLLAMA_URL}/api/generate`, { method: 'POST', body: JSON.stringify({ model: OLLAMA_MODEL, keep_alive: '60m' }) });
    console.log(`✓ Đã nạp ${OLLAMA_MODEL} vào Ollama (giữ 60 phút)`);
  } catch {
    console.log(`! Không gọi được Ollama ở ${OLLAMA_URL}, lần gợi ý AI đầu tiên sẽ chậm hơn`);
  }

  console.log(`\nXong: ${COMPANIES.length + MODERATION_COMPANIES.length} công ty, ${Object.keys(jobIds).length + MODERATION_JOBS.length} tin, `
    + `${CANDIDATES.length + 1} ứng viên, ${applications} đơn ứng tuyển, ${SUGGESTIONS.length} đề xuất danh mục.`);
  console.log(`Demo trực tiếp: tin "Senior Java Developer" = /jobs/${jobIds.senior}; đơn chờ xử lý Minh → Backend (tin ${jobIds.backend}).`);
}

main().catch((err) => {
  console.error('\nLỗi:', err.message);
  process.exit(1);
});
