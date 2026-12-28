#!/usr/bin/env node
/**
 * Tạo dữ liệu demo cho Worklify. Hồ sơ, CV, đơn ứng tuyển đi qua API của backend-core, đúng logic nghiệp vụ như khi
 * người dùng tự nhập. Tài khoản và các công ty làm đầy thị trường ghi thẳng vào DB: API chỉ cho đăng ký 30 tài khoản
 * mỗi giờ, đi qua đó thì không nạp đủ và không nạp lại được.
 *
 * Tạo: danh mục kỹ năng, 20 công ty + 105 tin tuyển dụng đang mở, 25 ứng viên có hồ sơ đầy đủ + 102 CV
 * (phần làm đầy thị trường ở demo-market-data.mjs),
 * các đơn ứng tuyển (cố ý có ứng viên hợp và không hợp để thử xếp hạng AI) ở nhiều trạng thái, gói dịch vụ,
 * tin đã lưu, lượt thích công ty, tình huống kiểm duyệt cho admin và ngày tạo rải trong 30 ngày gần đây.
 * Kịch bản demo dùng dữ liệu này: DEMO.md ở gốc repo.
 * Mọi tài khoản demo có email đuôi @demo.worklify.test.
 *
 * Yêu cầu: backend-core đang chạy, MySQL chạy trong container `worklify-mysql`, Node 18+.
 * Chạy (trong thư mục backend-core):
 *   node scripts/seed-demo-data.mjs                     # backend ở http://localhost:8080
 *   node scripts/seed-demo-data.mjs http://localhost:8082
 *   node scripts/seed-demo-data.mjs --logos             # chỉ thêm logo cho công ty demo chưa có, giữ nguyên dữ liệu khác
 *   node scripts/seed-demo-data.mjs --reset             # xoá dữ liệu demo cũ (clean-demo-data.sql) rồi tạo lại
 * Biến môi trường tuỳ chọn: MYSQL_CONTAINER (mặc định worklify-mysql), MYSQL_DB (worklify_db),
 * MYSQL_ROOT_PASSWORD (root123).
 *
 * Xem scripts/README.md để biết mật khẩu chung và cách xoá dữ liệu demo.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { EXTRA_CANDIDATES, EXTRA_COMPANIES, EXTRA_SKILLS, marketJob } from './demo-market-data.mjs';
import { renderLogo } from './demo-logos.mjs';

const ARGS = process.argv.slice(2);
const RESET = ARGS.includes('--reset');
const LOGOS_ONLY = ARGS.includes('--logos');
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
  'HTML/CSS', 'Node.js', 'Express', 'MongoDB', 'Python', 'SQL', 'Pandas', 'Power BI', 'Excel', 'Statistics',
  'CI/CD', 'Jenkins', 'Terraform', 'Nginx', 'MISA', 'General Accounting', 'Tax Reporting', 'Sales Consulting',
  'Negotiation', 'CRM', 'Customer Care', 'Agile', 'Scrum',
  'SEO', 'Content Marketing', 'Google Ads', 'Facebook Ads', 'Google Analytics', 'Email Marketing', 'Social Media',
  'Copywriting', 'Canva', 'Photoshop', 'Figma',
  ...EXTRA_SKILLS,
];

// Tên tiếng Việt mà bản seed cũ đã ghi vào danh mục dùng chung (không bị xoá khi --reset): đổi tên tại chỗ để hồ sơ đang
// dùng vẫn giữ kỹ năng / ngôn ngữ đó.
const RENAMED_REFERENCE_VALUES = {
  SKILL: {
    'Thống kê': 'Statistics', 'Kế toán tổng hợp': 'General Accounting', 'Báo cáo thuế': 'Tax Reporting',
    'Tư vấn bán hàng': 'Sales Consulting', 'Đàm phán': 'Negotiation', 'Chăm sóc khách hàng': 'Customer Care',
  },
  LANGUAGE: {
    'Tiếng Anh': 'English', 'Tiếng Nhật': 'Japanese', 'Tiếng Hàn': 'Korean', 'Tiếng Trung': 'Chinese',
    'Tiếng Pháp': 'French', 'Tiếng Đức': 'German',
  },
};

// Nội dung demo viết bằng tiếng Anh. Riêng các giá trị chọn từ danh sách cố định (industry của tin, gender, mức độ kỹ
// năng / ngoại ngữ) phải giữ tiếng Việt vì code lọc và so khớp theo chúng; giao diện dịch lúc hiển thị.
/**
 * Tin mẫu làm đầy thị trường: Bản đồ kỹ năng (/candidate/skill-map) cần nhiều tin cùng ngành để "học X thì mở thêm mấy
 * việc" có ý nghĩa. Chỉ ứng viên trong demo-market-data.mjs ứng tuyển vào các tin này. Đặt trước 3 công ty của kịch bản để
 * 7 tin kịch bản vẫn mới nhất; các công ty khác ngành đứng đầu vì bản đồ chỉ lấy 100 tin mới nhất.
 */
const IT = 'Công nghệ thông tin';
const MARKET_COMPANIES = [
  ...EXTRA_COMPANIES.map((c) => ({ ...c, email: `${c.email}@${DOMAIN}` })),
  {
    key: 'cloudpeak', email: `careers.cloudpeak@${DOMAIN}`, name: 'CloudPeak Software JSC', website: 'https://cloudpeak.example',
    description: 'A software outsourcing company building e-commerce, booking and logistics platforms for clients in Japan, Singapore and Australia. Teams of six to ten people own a product from design to operation.',
    industry: 'Information Technology', companySize: '100-499', foundedYear: 2014, address: '35 Ton Duc Thang, District 1, Ho Chi Minh City',
    jobs: [
      marketJob('cp-java', 'Java Developer (E-commerce)', '22 - 32', 'HCM', 'FULL_TIME', IT,
        'Build REST APIs in Java Spring Boot for order management, inventory and payments of an e-commerce platform.',
        ['At least 2 years of experience with Java and Spring Boot', 'Proficient in MySQL and Redis', 'Has deployed services with Docker and Kubernetes', 'Experience with Microservices']),
      marketJob('cp-cloud', 'Backend Engineer (Java, Cloud)', '28 - 40', 'HCM', 'FULL_TIME', IT,
        'Develop backend services in Java Spring Boot running on AWS for a booking platform, and tune queries and response time.',
        ['At least 3 years of experience with Java and Spring Boot', 'Experience with AWS or Azure', 'Docker, Kubernetes and CI/CD', 'PostgreSQL or MySQL']),
      marketJob('cp-junior', 'Junior Java Developer', '10 - 15', 'HCM', 'FULL_TIME', IT,
        'Write REST APIs with Spring Boot, fix bugs and write tests together with a senior backend developer.',
        ['6 months of internship or 1 year of experience with Java and Spring Boot', 'Knows MySQL and Git', 'Docker and JUnit are a plus']),
      marketJob('cp-react', 'Frontend Developer (ReactJS, Next.js)', '18 - 28', 'HCM', 'FULL_TIME', IT,
        'Build storefront and admin interfaces with ReactJS and TypeScript, focused on user experience and performance.',
        ['At least 2 years of experience with ReactJS and TypeScript', 'Experience with Next.js', 'Writes a Unit Test for each component', 'TailwindCSS and Git']),
      marketJob('cp-fullstack', 'Fullstack Developer (Node.js, ReactJS)', '22 - 35', 'HCM', 'FULL_TIME', IT,
        'Develop REST APIs with Node.js and build the admin interface with ReactJS for a logistics platform.',
        ['At least 2 years of experience with Node.js and ReactJS', 'Proficient in TypeScript', 'MongoDB or PostgreSQL', 'Docker and AWS']),
      marketJob('cp-node', 'Node.js Backend Developer', '18 - 28', 'HCM', 'REMOTE', IT,
        'Build REST APIs and background jobs with Node.js for a booking platform used in three countries.',
        ['At least 2 years of experience with Node.js', 'NestJS or Express', 'TypeScript and PostgreSQL', 'Docker and Redis']),
      marketJob('cp-sre', 'Site Reliability Engineer', '35 - 50', 'HN', 'FULL_TIME', IT,
        'Operate Kubernetes clusters on AWS, automate infrastructure and improve monitoring and incident response.',
        ['At least 3 years of experience with Kubernetes and Docker', 'AWS, Linux and Terraform', 'Builds CI/CD pipelines with Jenkins', 'Python for automation']),
      marketJob('cp-marketing', 'Digital Marketing Specialist', '15 - 25', 'HCM', 'FULL_TIME', 'Marketing - Truyền thông',
        'Plan and run online campaigns that bring new clients to our software services, and report the results every month.',
        ['At least 2 years of experience in digital marketing', 'Google Ads and Facebook Ads', 'SEO and Google Analytics', 'Email Marketing is a plus']),
    ],
  },
  {
    key: 'medlink', email: `jobs.medlink@${DOMAIN}`, name: 'MedLink Health Technology Co., Ltd.', website: 'https://medlink.example',
    description: 'We build hospital management, appointment booking and electronic medical record software used by more than 80 clinics. Our products handle patient data, so quality and security come first.',
    industry: 'Healthcare', companySize: '50-99', foundedYear: 2018, address: '102 Tran Phu, Ha Dong District, Ha Noi',
    jobs: [
      marketJob('ml-java', 'Java Backend Developer (Medical Records)', '20 - 30', 'HN', 'FULL_TIME', IT,
        'Design REST APIs and database tables for electronic medical records with Java Spring Boot.',
        ['At least 2 years of experience with Java and Spring Boot', 'Proficient in PostgreSQL and Hibernate', 'RESTful API design', 'Docker and Kubernetes are a plus']),
      marketJob('ml-platform', 'Platform Engineer (Java, Kubernetes)', '30 - 45', 'HN', 'FULL_TIME', IT,
        'Build shared Java Spring Boot libraries and run Microservices for hospital software on Kubernetes.',
        ['At least 3 years of experience with Java', 'Microservices, Docker and Kubernetes', 'CI/CD with Jenkins', 'Redis']),
      marketJob('ml-fresher', 'Fresher Backend Developer', '8 - 12', 'HN', 'FULL_TIME', IT,
        'Learn from a mentor and write REST APIs with Java Spring Boot for the clinic appointment system.',
        ['Recent graduate in Information Technology who knows Java', 'Spring Boot and MySQL basics', 'Git', 'Docker is a plus']),
      marketJob('ml-react', 'ReactJS Developer', '15 - 24', 'HN', 'FULL_TIME', IT,
        'Build the doctor portal and patient app interface with ReactJS and integrate REST APIs.',
        ['At least 1 year of experience with ReactJS', 'TypeScript and Redux', 'Unit Test for the main screens', 'HTML/CSS']),
      marketJob('ml-data', 'Healthcare Data Analyst', '16 - 25', 'HN', 'FULL_TIME', IT,
        'Analyse clinic operation data, build Power BI dashboards and explain the findings to doctors and managers.',
        ['At least 1 year of experience with SQL and Power BI', 'Python (Pandas)', 'Statistics', 'Machine Learning is a plus']),
      marketJob('ml-care', 'Clinic Customer Success Executive', '11 - 18', 'HN', 'FULL_TIME', 'Kinh doanh - Bán hàng',
        'Advise clinics on using the software, renew contracts and take care of business customers.',
        ['At least 1 year of experience in Customer Care', 'Uses a CRM every day', 'Negotiation skills', 'Excel']),
      marketJob('ml-content', 'Content Marketing Executive', '11 - 17', 'HN', 'FULL_TIME', 'Marketing - Truyền thông',
        'Write health articles and social posts that help clinics reach patients, together with doctors who check every fact.',
        ['At least 1 year of experience in Content Marketing', 'Copywriting and SEO', 'Social Media', 'Canva or Photoshop']),
    ],
  },
  {
    key: 'greenroute', email: `hr.greenroute@${DOMAIN}`, name: 'GreenRoute Logistics JSC', website: 'https://greenroute.example',
    description: 'A delivery and warehousing company with its own technology team. GreenRoute moves 60,000 parcels a day across 40 provinces and is moving its fleet to electric vehicles.',
    industry: 'Logistics', companySize: '500-999', foundedYear: 2012, address: '210 Vo Van Kiet, Binh Tan District, Ho Chi Minh City',
    jobs: [
      marketJob('gr-java', 'Backend Developer (Java, Order Tracking)', '20 - 30', 'HCM', 'FULL_TIME', IT,
        'Build REST APIs for order tracking and route planning with Java Spring Boot, handling peak traffic in sale seasons.',
        ['At least 2 years of experience with Java and Spring Boot', 'MySQL, Redis and Docker', 'Microservices', 'AWS']),
      marketJob('gr-devops', 'DevOps Engineer', '25 - 38', 'HCM', 'FULL_TIME', IT,
        'Run the infrastructure of the tracking system, build CI/CD pipelines and reduce cloud cost.',
        ['At least 2 years of experience with Docker and Linux', 'Kubernetes and AWS', 'CI/CD with Jenkins', 'Nginx']),
      marketJob('gr-bi', 'BI Analyst (Operations)', '15 - 23', 'HCM', 'FULL_TIME', IT,
        'Build Power BI dashboards on delivery time and warehouse performance, and write SQL queries for the operations team.',
        ['At least 1 year of experience with SQL and Power BI', 'Advanced Excel', 'Python and AWS are a plus']),
      marketJob('gr-frontend', 'Frontend Developer (Customer Portal)', '15 - 25', 'HCM', 'FULL_TIME', IT,
        'Build the parcel tracking portal with ReactJS so that customers can follow an order in real time.',
        ['At least 1 year of experience with ReactJS or Vue', 'JavaScript or TypeScript', 'TailwindCSS and HTML/CSS', 'Next.js']),
      marketJob('gr-accountant', 'Accountant (Receivables)', '11 - 15', 'HCM', 'FULL_TIME', 'Kế toán - Kiểm toán',
        'Track receivables of business customers, reconcile cash on delivery and support monthly tax reports.',
        ['At least 1 year of experience in General Accounting', 'MISA and Excel', 'Tax Reporting', 'Power BI is a plus']),
      marketJob('gr-sales', 'Logistics Sales Executive', '12 - 22', 'HCM', 'FULL_TIME', 'Kinh doanh - Bán hàng',
        'Find business customers that ship every day, advise them on delivery packages and negotiate contracts.',
        ['At least 1 year of experience in Sales Consulting', 'Negotiation', 'CRM and Excel', 'Customer Care']),
      marketJob('gr-marketing', 'Marketing Executive (Brand)', '12 - 18', 'HCM', 'FULL_TIME', 'Marketing - Truyền thông',
        'Promote the delivery brand to online shops, run promotions and work with the sales team on customer events.',
        ['At least 1 year of experience in marketing', 'Facebook Ads and Social Media', 'Content Marketing', 'Canva', 'Google Analytics is a plus']),
      marketJob('gr-intern', 'Java Backend Intern', '4 - 6', 'HCM', 'INTERNSHIP', IT,
        'Join the backend team, write simple REST APIs with Spring Boot and learn how orders are processed.',
        ['Final-year student who knows Java', 'SQL basics and Git', 'Spring Boot is a plus']),
    ],
  },
];

const COMPANIES = [
  {
    key: 'finnova', email: `hr.finnova@${DOMAIN}`, name: 'FinNova Technology JSC',
    website: 'https://finnova.example',
    description: 'A fintech company building an e-wallet and a payment platform for small and medium-sized businesses. FinNova processes over 2 million transactions a month for more than 5,000 retail stores, F&B chains and service businesses nationwide. Our engineering team works in Scrum, reviews each other\'s code and has a yearly learning budget.',
    industry: 'Fintech', companySize: '100-499', foundedYear: 2016, address: '8th Floor, 12 Nguyen Hue, District 1, Ho Chi Minh City',
    jobs: [
      {
        key: 'backend', title: 'Backend Developer (Java Spring Boot)', salaryRange: '20 - 30 million VND', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Build and operate payment services: design REST APIs, process transactions and tune database query performance.</p><p>Work in Scrum with the product and QA teams.</p>',
        requirements: '<ul><li>At least 2 years of experience with Java and Spring Boot</li><li>Proficient in MySQL or PostgreSQL, solid understanding of transactions</li><li>Hands-on experience with Docker and Git</li><li>Redis and Microservices are a plus</li></ul>',
      },
      {
        key: 'frontend', title: 'Frontend Developer (ReactJS)', salaryRange: '15 - 25 million VND', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Build the e-wallet interface and the business admin portal, and work with the backend team on API integration.</p>',
        requirements: '<ul><li>At least 1 year of experience with ReactJS and JavaScript/TypeScript</li><li>Proficient in HTML/CSS and TailwindCSS</li><li>Familiar with Redux and RESTful API integration</li></ul>',
      },
      {
        // Tin dành cho phần demo trực tiếp: chưa ai ứng tuyển, Minh hợp một phần (thiếu Microservices, Kubernetes, PostgreSQL)
        key: 'senior', title: 'Senior Java Developer (Microservices)', salaryRange: '30 - 45 million VND',
        location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Design and develop a Microservices payment system that handles millions of transactions a day.</p><p>Mentor junior developers, review code and take part in system design.</p>',
        requirements: '<ul><li>At least 3 years of experience with Java and Spring Boot</li><li>Experience designing Microservices and RESTful API</li><li>Proficient in PostgreSQL and Redis; understands transactions and locking</li><li>Has deployed applications on Docker and Kubernetes</li><li>CI/CD and AWS are a plus</li></ul>',
      },
    ],
  },
  {
    key: 'dataviet', email: `talent.dataviet@${DOMAIN}`, name: 'DataViet Data Solutions Co., Ltd.',
    website: 'https://dataviet.example',
    description: 'We provide data analytics and cloud infrastructure for the retail industry. DataViet builds data warehouses, revenue dashboards and demand forecasting models for supermarket chains, pharmacies and fashion brands. Employees work hybrid two days a week and join projects with international clients.',
    industry: 'Information Technology', companySize: '50-99', foundedYear: 2019, address: '25 Duy Tan, Cau Giay District, Ha Noi',
    jobs: [
      {
        key: 'data', title: 'Data Analyst', salaryRange: '15 - 22 million VND', location: 'Ha Noi', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Analyse sales data, build reporting dashboards for retail clients and recommend ways to grow revenue.</p>',
        requirements: '<ul><li>At least 1 year of experience with SQL and Python (Pandas)</li><li>Proficient in Power BI or an equivalent BI tool</li><li>Good grasp of basic Statistics and advanced Excel</li></ul>',
      },
      {
        key: 'devops', title: 'DevOps Engineer', salaryRange: '25 - 35 million VND', location: 'Ha Noi', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
        description: '<p>Operate AWS infrastructure, build CI/CD pipelines, monitor systems and optimise their cost.</p>',
        requirements: '<ul><li>At least 2 years of experience with Docker and Kubernetes</li><li>Experience with AWS, Linux and Nginx</li><li>Terraform and Jenkins are a plus</li></ul>',
      },
    ],
  },
  {
    key: 'saomai', email: `tuyendung.saomai@${DOMAIN}`, name: 'Sao Mai Trading Co., Ltd.',
    website: 'https://saomai.example',
    description: 'A distributor of office equipment in southern Vietnam. Sao Mai is an authorised dealer for many printer, photocopier and office furniture brands, serving more than 1,200 business customers. We offer sales commission, a yearly company trip and a clear career path.',
    industry: 'Retail', companySize: '50-99', foundedYear: 2008, address: '88 Cong Hoa, Tan Binh District, Ho Chi Minh City',
    jobs: [
      {
        key: 'accountant', title: 'General Accountant', salaryRange: '12 - 16 million VND', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Kế toán - Kiểm toán',
        description: '<p>Keep the books, prepare financial statements and monthly tax reports, and manage receivables and payables.</p>',
        requirements: '<ul><li>At least 2 years of experience in General Accounting</li><li>Proficient in MISA and Excel</li><li>Solid knowledge of Tax Reporting regulations</li></ul>',
      },
      {
        key: 'sales', title: 'B2B Sales Executive', salaryRange: '10 - 20 million VND + commission', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Kinh doanh - Bán hàng',
        description: '<p>Find business customers, advise them on office equipment solutions and provide after-sales Customer Care.</p>',
        requirements: '<ul><li>At least 1 year of experience in Sales Consulting</li><li>Negotiation skills and experience using a CRM</li><li>Proactive and comfortable with sales targets</li></ul>',
      },
    ],
  },
];

const CANDIDATES = [
  {
    key: 'minh', email: `minh.nguyen@${DOMAIN}`, fullName: 'Minh Nguyen', headline: 'Backend Developer - Java Spring Boot',
    gender: 'Nam', dob: '1999-03-14', phone: '0901000001', address: 'Thu Duc City, Ho Chi Minh City',
    summary: 'Backend Developer with 3 years of experience building REST APIs in Java Spring Boot for e-commerce systems. Experienced in tuning MySQL queries and deploying with Docker.',
    skills: ['Java', 'Spring Boot', 'MySQL', 'Docker', 'Git', 'Redis', 'RESTful API'],
    experiences: [
      { companyName: 'TechWave Software', position: 'Backend Developer', startDate: '2022-08-01', description: '- Built REST APIs for order management and payments with Java Spring Boot\n- Tuned MySQL queries, cutting reporting API response time by 40%\n- Packaged services with Docker and used Redis for caching' },
      { companyName: 'ABC Digital Solutions', position: 'Java Intern', startDate: '2021-06-01', endDate: '2022-07-31', description: '- Wrote CRUD APIs with Spring Boot and Hibernate\n- Wrote unit tests with JUnit' },
    ],
    projects: [{ projectName: 'Bus ticket booking system', role: 'Backend', techStack: 'Java, Spring Boot, MySQL', description: 'Built APIs for booking, seat holding and payment; resolved seat conflicts with optimistic locking.' }],
    education: { schoolName: 'Ho Chi Minh City University of Technology', major: 'Computer Science', degree: 'Engineer', startDate: '2017-09-01', endDate: '2021-09-01' },
    applyTo: ['backend', 'devops', 'data'],
  },
  {
    key: 'lan', email: `lan.tran@${DOMAIN}`, fullName: 'Lan Tran', headline: 'Fresher Java Developer',
    gender: 'Nữ', dob: '2002-11-02', phone: '0901000002', address: 'District 7, Ho Chi Minh City',
    summary: 'Recent Information Technology graduate with a 6-month Java backend internship. Looking to grow long term as a Backend Developer.',
    skills: ['Java', 'Spring Boot', 'MySQL', 'Git'],
    experiences: [
      { companyName: 'Song Viet Software', position: 'Backend Intern', startDate: '2024-01-01', endDate: '2024-06-30', description: '- Wrote product management APIs with Spring Boot\n- Designed MySQL tables for the inventory module' },
    ],
    projects: [{ projectName: 'Library management website', role: 'Fullstack (graduation project)', techStack: 'Java, Spring Boot, MySQL', description: 'Manages book loans and returns, sends due-date reminders by email and separates librarian and reader permissions.' }],
    education: { schoolName: 'University of Information Technology', major: 'Software Engineering', degree: 'Bachelor', startDate: '2020-09-01', endDate: '2024-09-01' },
    applyTo: ['backend', 'frontend'],
  },
  {
    key: 'huy', email: `huy.le@${DOMAIN}`, fullName: 'Huy Le', headline: 'Frontend Developer - ReactJS',
    gender: 'Nam', dob: '2000-07-21', phone: '0901000003', address: 'Binh Thanh District, Ho Chi Minh City',
    summary: 'Frontend Developer with 2 years of experience in ReactJS and TypeScript, focused on user experience and interface performance.',
    skills: ['ReactJS', 'TypeScript', 'JavaScript', 'TailwindCSS', 'Redux', 'HTML/CSS', 'Git'],
    experiences: [
      { companyName: 'Pixel Digital Creative', position: 'Frontend Developer', startDate: '2023-02-01', description: '- Built a sales admin portal with ReactJS, TypeScript and Redux\n- Migrated the interface to TailwindCSS, reducing CSS size by 30%\n- Integrated RESTful API endpoints with pagination and filtering' },
    ],
    projects: [{ projectName: 'Expense tracking app', role: 'Frontend', techStack: 'ReactJS, TypeScript, TailwindCSS', description: 'Monthly income and expense charts, dark mode support, works well on mobile.' }],
    education: { schoolName: 'Ho Chi Minh City University of Science', major: 'Information Technology', degree: 'Bachelor', startDate: '2018-09-01', endDate: '2022-09-01' },
    applyTo: ['frontend', 'backend'],
  },
  {
    key: 'thao', email: `thao.pham@${DOMAIN}`, fullName: 'Thao Pham', headline: 'Fullstack Developer - Node.js, ReactJS',
    gender: 'Nữ', dob: '1998-12-05', phone: '0901000004', address: 'District 3, Ho Chi Minh City',
    summary: 'Fullstack Developer with 3 years of experience in Node.js, Express and ReactJS, having built several management systems for small and medium-sized businesses.',
    skills: ['Node.js', 'Express', 'ReactJS', 'JavaScript', 'MongoDB', 'MySQL', 'Docker', 'Git'],
    experiences: [
      { companyName: 'Mekong Soft', position: 'Fullstack Developer', startDate: '2021-09-01', description: '- Developed REST APIs with Node.js, Express and MongoDB\n- Built the admin interface with ReactJS\n- Deployed applications with Docker on Linux servers' },
    ],
    projects: [{ projectName: 'Clinic appointment system', role: 'Fullstack', techStack: 'Node.js, ReactJS, MySQL', description: 'Online appointment booking, SMS reminders and patient record management.' }],
    education: { schoolName: 'Can Tho University', major: 'Information Systems', degree: 'Engineer', startDate: '2016-09-01', endDate: '2021-06-01' },
    applyTo: ['backend', 'frontend'],
  },
  {
    key: 'nam', email: `nam.vo@${DOMAIN}`, fullName: 'Nam Vo', headline: 'Data Analyst',
    gender: 'Nam', dob: '2000-04-18', phone: '0901000005', address: 'Cau Giay District, Ha Noi',
    summary: 'Data Analyst with 2 years of experience analysing retail data with SQL, Python and Power BI, helping sales teams make data-driven decisions.',
    skills: ['SQL', 'Python', 'Pandas', 'Power BI', 'Excel', 'Statistics'],
    experiences: [
      { companyName: 'Green Supermarket Chain', position: 'Data Analyst', startDate: '2023-01-01', description: '- Wrote SQL queries to aggregate revenue by store and category\n- Cleaned data with Python and Pandas\n- Built Power BI dashboards to track inventory daily' },
    ],
    projects: [{ projectName: 'Market basket analysis', role: 'Individual', techStack: 'Python, Pandas, SQL', description: 'Found groups of products often bought together to suggest shelf placement.' }],
    education: { schoolName: 'National Economics University', major: 'Mathematical Economics', degree: 'Bachelor', startDate: '2018-09-01', endDate: '2022-06-01' },
    applyTo: ['data'],
  },
  {
    key: 'tuan', email: `tuan.dang@${DOMAIN}`, fullName: 'Tuan Dang', headline: 'DevOps Engineer',
    gender: 'Nam', dob: '1997-09-09', phone: '0901000006', address: 'Dong Da District, Ha Noi',
    summary: 'DevOps Engineer with 4 years of experience operating AWS and Kubernetes infrastructure and building automated CI/CD pipelines for multiple development teams.',
    skills: ['Docker', 'Kubernetes', 'AWS', 'Linux', 'Terraform', 'Jenkins', 'CI/CD', 'Nginx'],
    experiences: [
      { companyName: 'CloudX Cloud Services', position: 'DevOps Engineer', startDate: '2021-03-01', description: '- Operated a Kubernetes cluster on AWS for more than 30 services\n- Managed infrastructure with Terraform and built CI/CD pipelines with Jenkins\n- Configured Nginx, monitored systems and handled incidents' },
    ],
    projects: [{ projectName: 'Kubernetes migration', role: 'DevOps', techStack: 'Docker, Kubernetes, AWS', description: 'Moved 12 services from virtual machines to Kubernetes, reducing infrastructure cost by 25%.' }],
    education: { schoolName: 'Posts and Telecommunications Institute of Technology', major: 'Computer Networks', degree: 'Engineer', startDate: '2015-09-01', endDate: '2020-06-01' },
    applyTo: ['devops', 'backend'],
  },
  {
    key: 'mai', email: `mai.bui@${DOMAIN}`, fullName: 'Mai Bui', headline: 'General Accountant',
    gender: 'Nữ', dob: '1996-02-27', phone: '0901000007', address: 'Tan Binh District, Ho Chi Minh City',
    summary: 'General Accountant with 5 years of experience, proficient in MISA and Excel, with a solid command of financial statements and tax reporting.',
    skills: ['General Accounting', 'Tax Reporting', 'MISA', 'Excel'],
    experiences: [
      { companyName: 'Hung Thinh Construction JSC', position: 'General Accountant', startDate: '2020-05-01', description: '- Kept the books and prepared quarterly and annual financial statements\n- Prepared and filed monthly VAT and corporate income tax reports\n- Managed receivables and payables' },
    ],
    projects: [],
    education: { schoolName: 'University of Economics Ho Chi Minh City', major: 'Accounting', degree: 'Bachelor', startDate: '2014-09-01', endDate: '2018-06-01' },
    applyTo: ['accountant', 'data', 'backend'],
  },
  {
    key: 'khoa', email: `khoa.ho@${DOMAIN}`, fullName: 'Khoa Ho', headline: 'Sales Executive',
    gender: 'Nam', dob: '1998-06-30', phone: '0901000008', address: 'District 10, Ho Chi Minh City',
    summary: 'Sales Executive with 3 years of B2B sales experience, skilled in negotiation and business customer care.',
    skills: ['Sales Consulting', 'Negotiation', 'CRM', 'Customer Care'],
    experiences: [
      { companyName: 'Asia Office Equipment Co., Ltd.', position: 'Sales Executive', startDate: '2021-07-01', description: '- Found and advised business customers on printers and photocopiers\n- Negotiated contracts, reaching 120% of the 2023 sales target\n- Managed customers in a CRM and provided after-sales care' },
    ],
    projects: [],
    education: { schoolName: 'University of Finance - Marketing', major: 'Business Administration', degree: 'Bachelor', startDate: '2016-09-01', endDate: '2020-06-01' },
    applyTo: ['sales', 'accountant'],
  },
];

const LANGUAGES = ['English', 'Japanese', 'Korean', 'Chinese', 'French', 'German'];

// Ngoại ngữ của ứng viên (mặc định English trung cấp), để trang Quản lý danh mục có số hồ sơ đang dùng
const CANDIDATE_LANGUAGES = {
  minh: [['English', 'Thành thạo'], ['Japanese', 'Cơ bản']],
  huy: [['English', 'Thành thạo'], ['Korean', 'Trung cấp']],
  nam: [['English', 'Trung cấp'], ['Chinese', 'Cơ bản']],
  tuan: [['English', 'Thành thạo']],
};
for (const c of CANDIDATES) c.languages = CANDIDATE_LANGUAGES[c.key];

/** CV thứ hai (và thứ ba) của ứng viên kịch bản, viết cho một tin chưa nộp. Gói Miễn phí giữ 3 CV nên vẫn còn chỗ tạo thêm. */
const EXTRA_CVS = {
  minh: ['cp-cloud', 'gr-java'], lan: ['ml-fresher'], huy: ['cp-react'], thao: ['cp-fullstack'],
  nam: ['ml-data'], tuan: ['cp-sre'], mai: ['tw-service'], khoa: ['se-key'],
};

// --- Dữ liệu cho trang quản trị -------------------------------------------

/** Công ty mới đăng ký: chờ duyệt, hoặc đã bị từ chối (có lý do). */
const MODERATION_COMPANIES = [
  {
    email: `hr.xanhviet@${DOMAIN}`, name: 'Xanh Viet Agricultural Products Co., Ltd.', website: 'https://xanhviet.example',
    description: 'Sources and exports clean agricultural products (coffee, pepper, cashew) to Europe and Japan.',
    industry: 'Manufacturing', companySize: '10-49', foundedYear: 2020, address: '45 Le Duan, Buon Ma Thuot City, Dak Lak',
  },
  {
    email: `tuyendung.edustar@${DOMAIN}`, name: 'EduStar Education JSC', website: 'https://edustar.example',
    description: 'A network of English and life-skills centres for school students in Ha Noi, Da Nang and Ho Chi Minh City.',
    industry: 'Education & Training', companySize: '100-499', foundedYear: 2014, address: '120 Nguyen Van Linh, Hai Chau District, Da Nang',
  },
  {
    email: `lienhe.nhanh24h@${DOMAIN}`, name: 'Nhanh 24h Services', website: '',
    description: 'Easy work, high pay, work from home.',
    rejectionReason: 'Business information is incomplete: the legal name, website and a clear description of business activities are missing. Please add them and submit again.',
  },
];

/** Tin của các công ty đã duyệt: mặc định chờ duyệt (PENDING). */
const MODERATION_JOBS = [
  {
    company: 'finnova', title: 'QA/Tester (Manual & Automation)', salaryRange: '12 - 18 million VND', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Test the e-wallet on web and mobile, write test cases and build an automated test suite for payment flows.</p>',
    requirements: '<ul><li>At least 1 year of software testing experience</li><li>Selenium or Playwright is a plus</li></ul>',
  },
  {
    company: 'dataviet', title: 'Data Engineer', salaryRange: '22 - 32 million VND', location: 'Ha Noi', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Build pipelines to collect and process retail data and manage the data warehouse for the analytics team.</p>',
    requirements: '<ul><li>Proficient in SQL and Python</li><li>Experience with Airflow or Spark is a plus</li></ul>',
  },
  {
    company: 'saomai', title: 'Marketing Intern', salaryRange: '3 - 5 million VND', location: 'Ho Chi Minh City', workType: 'INTERNSHIP', industry: 'Marketing - Truyền thông',
    description: '<p>Help plan fanpage content, run ads and organise product launch events.</p>',
    requirements: '<ul><li>Third- or fourth-year student in Marketing or Communications</li><li>Available at least 4 half-days a week</li></ul>',
  },
  {
    // Lương theo giờ: không quy ra triệu/tháng nên không có salaryMin/salaryMax (không lọt vào bộ lọc lương)
    company: 'saomai', title: 'Part-time Delivery Staff', salaryRange: '25,000 VND/hour', location: 'Ho Chi Minh City', workType: 'PART_TIME', industry: 'Logistics - Vận tải',
    description: '<p>Deliver office equipment to customers in the inner city, morning or afternoon shift.</p>',
    requirements: '<ul><li>Own a motorbike and hold an A1 licence</li><li>Know the streets of Ho Chi Minh City well</li></ul>',
  },
  {
    company: 'saomai', title: 'ONLINE COLLABORATOR - EARN 50 MILLION VND/MONTH', salaryRange: 'Negotiable', location: 'Nationwide', workType: 'PART_TIME', industry: 'Kinh doanh - Bán hàng',
    description: '<p>Work from home, no experience needed, just a phone. Pay a 500,000 VND deposit to hold your place.</p>',
    requirements: '<ul><li>None</li></ul>',
    status: 'REJECTED',
    rejectionReason: 'The posting shows signs of a scam (deposit fee, unrealistic income) and does not match the company\'s line of business.',
  },
  {
    company: 'finnova', title: 'Business Analyst (position filled)', salaryRange: '18 - 25 million VND', location: 'Ho Chi Minh City', workType: 'FULL_TIME', industry: 'Công nghệ thông tin',
    description: '<p>Analyse payment business requirements and write specifications for the development team.</p>',
    requirements: '<ul><li>At least 2 years of BA experience in finance</li></ul>',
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
  { by: 'nam', type: 'LANGUAGE', name: 'Spanish' },
  { by: 'tuan', type: 'SKILL', name: 'Ansible', status: 'APPROVED' },
  { by: 'khoa', type: 'SKILL', name: 'Good at selling', status: 'REJECTED', note: "Too generic; the skill 'Sales Consulting' already exists." },
];

const BANNED = { email: `spam.account@${DOMAIN}`, fullName: 'Spam Account' };

/** Admin của bộ demo (API không cho đăng ký ADMIN: đăng ký ứng viên rồi đổi vai trò trong DB). */
const DEMO_ADMIN = { email: `admin@${DOMAIN}`, fullName: 'Demo Administrator' };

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
  { app: 'thao:backend', steps: [['REVIEWED', 'Our engineering team has reviewed your application and will contact you this week.']] },
  { app: 'lan:backend', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 4, time: '09:00', durationMinutes: 90, mode: 'ONSITE', location: 'FinNova office, 12 Nguyen Hue, District 1, Ho Chi Minh City', note: 'Technical interview with the backend team lead. Please bring your laptop.' }]], reply: 'CONFIRM' },
  { app: 'huy:backend', steps: [['REJECTED', 'Thank you for your interest. This role needs Java backend experience; we will keep your profile for a more suitable Frontend position.']] },
  { app: 'minh:devops', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 5, time: '14:00', durationMinutes: 60, mode: 'ONLINE', location: 'https://meet.google.com/', note: 'Interview with the infrastructure team lead about Docker and CI/CD.' }]] },
  { app: 'minh:data', steps: [['REJECTED', 'Unfortunately, this role requires experience with Power BI and retail data analysis.']] },
  { app: 'nam:data', steps: [['REVIEWED', ''], ['ACCEPTED', 'Congratulations, you got the job! HR will send your offer letter; the expected start date is 5 January.']] },
  { app: 'tuan:devops', steps: [['REVIEWED', 'A very strong match; waiting for the infrastructure team lead to review it.']] },
  { app: 'mai:accountant', steps: [['REVIEWED', ''], ['ACCEPTED', 'Congratulations! Please bring your original documents to the office on Monday morning.']] },
  { app: 'khoa:sales', steps: [['REVIEWED', ''], ['INTERVIEW', { days: 3, time: '10:00', durationMinutes: 45, mode: 'PHONE', note: 'The sales manager will call you.' }]], reply: 'REQUEST_CHANGE', message: 'I have an exam that morning. Could we move the interview to the afternoon?' },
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

/** Giá tháng theo PlanCatalog, cho giao dịch của các tài khoản làm đầy thị trường (ghi thẳng vào DB, không qua checkout). */
const MONTHLY_PRICE = { EMPLOYER: { PRO: 499_000, PREMIUM: 1_490_000 }, CANDIDATE: { PRO: 49_000, PREMIUM: 99_000 } };
const MONTHS_DISCOUNT = { 1: 0, 3: 10, 12: 20 };

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Chạy `worker` cho từng phần tử, tối đa `limit` việc cùng lúc. */
async function pool(items, limit, worker) {
  const queue = [...items];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) await worker(queue.shift());
  }));
}

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 429 && path === '/auth/login') {
    // Giới hạn đăng nhập 30 lần / 5 phút theo IP: script dùng 28, người dùng vừa đăng nhập vài lần là chạm
    const seconds = Number(res.headers.get('Retry-After')) || 60;
    console.log(`… Chạm giới hạn đăng nhập, chờ ${seconds} giây`);
    await sleep(seconds * 1000);
    return call(method, path, body, token);
  }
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

// Hạn nộp 23:59 ngày 30/06/2027 giờ Việt Nam; DB lưu UTC
const JOB_DEADLINE = '2027-06-30T23:59:00';
const JOB_DEADLINE_UTC = '2027-06-30 16:59:00';

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "''");

/** Hồ sơ công ty gửi lên API (lĩnh vực, quy mô, năm thành lập, địa chỉ hiện ở trang công ty và thẻ danh sách). */
const companyPayload = (co) => ({
  companyName: co.name, website: co.website, description: co.description,
  industry: co.industry, companySize: co.companySize, foundedYear: co.foundedYear, address: co.address,
});

/** '20 - 30 million VND' → { salaryMin: 20, salaryMax: 30 } để tin lọc được theo lương; dạng khác (theo giờ, thoả thuận) → {}. */
function salaryBounds(salaryRange) {
  const m = salaryRange.match(/^(\d+) - (\d+) million VND/);
  return m ? { salaryMin: Number(m[1]), salaryMax: Number(m[2]) } : {};
}

/** Mã băm mật khẩu demo do backend tạo ra (đăng ký một tài khoản thật), dùng chung cho mọi tài khoản demo. */
let passwordHash;

/** Tạo tài khoản kèm hồ sơ trống như AuthServiceImpl.register. Trả về id người dùng. */
function createAccount(email, role, name) {
  const profile = role === 'EMPLOYER'
    ? `INSERT INTO company_profiles (user_id, company_name, verification_status) VALUES (@user, '${esc(name)}', 'PENDING');`
    : `INSERT INTO candidate_profiles (user_id, full_name) VALUES (@user, '${esc(name)}');`;
  return Number(sql(`INSERT INTO users (email, password_hash, role, status, is_mfa_enabled, created_at, updated_at) `
    + `VALUES ('${esc(email)}', '${esc(passwordHash)}', '${role}', 'ACTIVE', b'0', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)); `
    + `SET @user = LAST_INSERT_ID(); ${profile} SELECT @user;`).trim());
}

async function createAndLogin(email, role, name) {
  const userId = createAccount(email, role, name);
  const auth = await call('POST', '/auth/login', { email, password: DEMO_PASSWORD });
  return { token: auth.accessToken, userId };
}

const text = (value) => (value === undefined || value === null || value === '' ? 'NULL' : `'${esc(String(value))}'`);

/** Công ty làm đầy thị trường: ghi thẳng công ty đã duyệt và các tin đang mở. Trả về { userId, companyId, jobIds }. */
function insertMarketCompany(co) {
  const userId = createAccount(co.email, 'EMPLOYER', co.name);
  const p = companyPayload(co);
  const rows = co.jobs.map((j) => {
    const { salaryMin, salaryMax } = salaryBounds(j.salaryRange);
    return `(@company, ${[j.title, j.description, j.requirements, j.salaryRange].map(text).join(', ')}, ${salaryMin}, ${salaryMax}, `
      + `${[j.location, j.workType, j.industry].map(text).join(', ')}, 'ACTIVE', '${JOB_DEADLINE_UTC}', UTC_TIMESTAMP(6))`;
  });
  const [companyId, ...jobIds] = sql(`SET @company = (SELECT id FROM company_profiles WHERE user_id = ${userId});
    UPDATE company_profiles SET website=${text(p.website)}, description=${text(p.description)}, industry=${text(p.industry)},
      company_size=${text(p.companySize)}, founded_year=${p.foundedYear}, address=${text(p.address)}, verification_status='APPROVED'
      WHERE id = @company;
    INSERT INTO job_postings (company_id, title, description, requirements, salary_range, salary_min, salary_max, location,
      work_type, industry, status, expires_at, created_at) VALUES ${rows.join(',\n')};
    SELECT @company; SELECT id FROM job_postings WHERE company_id = @company ORDER BY id;`).trim().split('\n').map(Number);
  return { userId, companyId, jobIds };
}

/** Gói đã mua cách đây `daysAgo` ngày kèm giao dịch PAID. Mua đủ lâu thì gói đã hết hạn (tài khoản về Miễn phí). */
function insertPlan(userId, role, tier, months, daysAgo) {
  const paidAt = `DATE_SUB(UTC_TIMESTAMP(6), INTERVAL ${daysAgo * 24 + (userId % 9)} HOUR)`;
  const amount = Math.round((MONTHLY_PRICE[role][tier] * months * (100 - MONTHS_DISCOUNT[months])) / 100 / 1000) * 1000;
  sql(`SET @paid = ${paidAt}; DELETE FROM subscriptions WHERE user_id = ${userId};
    INSERT INTO subscriptions (user_id, tier, started_at, expires_at, updated_at)
      VALUES (${userId}, '${tier}', @paid, DATE_ADD(@paid, INTERVAL ${months} MONTH), @paid);
    INSERT INTO payment_transactions (user_id, tier, months, amount, status, provider, provider_ref, created_at, paid_at)
      VALUES (${userId}, '${tier}', ${months}, ${amount}, 'PAID', 'SIMULATED', 'SIM-DEMO-${userId}', @paid, @paid);`);
}

const pendingPdfs = () => Number(sql(`SELECT COUNT(*) FROM cv_documents d JOIN candidate_profiles p ON p.id = d.candidate_id `
  + `JOIN users u ON u.id = p.user_id WHERE u.email LIKE '%@${DOMAIN}' AND d.is_generated AND d.digital_pdf_path IS NULL;`).trim());

/** Backend xuất PDF nền, hàng chờ chứa 50 CV rồi từ chối: chờ khi còn hơn `max` CV chưa có file. */
async function waitForPdfs(max, timeoutMs = 600_000) {
  const deadline = Date.now() + timeoutMs;
  let left = pendingPdfs();
  while (left > max && Date.now() < deadline) {
    await sleep(2000);
    left = pendingPdfs();
  }
  return left;
}

/** Màu và bố cục của từng mẫu CV, theo defaultSettings/defaultLayout trong registry.js của frontend. */
const CV_STYLES = {
  simple: { font: 'Roboto', primaryColor: '#2563EB', accentColor: '#06B6D4' },
  professional: { font: 'Roboto', primaryColor: '#7C2D12', accentColor: '#F2C185', side: ['personalInfo', 'contactInfo', 'education'] },
  harvard: { font: 'Times New Roman', primaryColor: '#111827', accentColor: '#111827' },
  modern: { font: 'Roboto', primaryColor: '#0F766E', accentColor: '#14B8A6', side: ['skills', 'education'] },
  minimal: { font: 'Arial', primaryColor: '#1F2937', accentColor: '#9CA3AF' },
  elegant: { font: 'Times New Roman', primaryColor: '#7F1D1D', accentColor: '#B45309', side: ['skills', 'education'] },
};
const FREE_TEMPLATES = ['simple', 'professional', 'harvard'];

/** Mẫu "simple" giữ nguyên bố cục có ảnh; các mẫu khác chỉ đặt những mục có nội dung. */
function cvLayout(template, c) {
  const main = ['objective', 'experience', ...(c.projects.length ? ['projects'] : [])];
  const unused = ['activities', 'certifications', 'awards', 'references', 'hobbies', 'customSection'];
  if (template === 'simple') {
    return {
      activeRows: [
        { id: 'row-1', ratio: '30-70', leftItems: ['avatar'], rightItems: ['personalInfo', 'contactInfo'] },
        { id: 'row-2', ratio: '10-0', leftItems: [...main, 'skills', 'education'], rightItems: [] },
      ],
      unusedItems: c.projects.length ? unused : ['projects', ...unused],
    };
  }
  const { side } = CV_STYLES[template];
  const header = { id: 'row-1', ratio: '10-0', leftItems: ['personalInfo', 'contactInfo'], rightItems: [] };
  const rows = !side ? [header, { id: 'row-2', ratio: '10-0', leftItems: [...main, 'skills', 'education'], rightItems: [] }]
    : side.includes('personalInfo') // Kỹ năng đặt ở cột phải: cột trái hẹp, thẻ dài phải xuống dòng nhiều
      ? [{ id: 'row-1', ratio: '30-70', leftItems: side, rightItems: ['objective', 'experience', 'skills', ...main.slice(2)] }]
      : [header, { id: 'row-2', ratio: '30-70', leftItems: side, rightItems: main }];
  return { activeRows: rows, unusedItems: ['avatar', ...(c.projects.length ? [] : ['projects']), ...unused] };
}

/** Bản CV viết cho một tin: mục tiêu nhắc tên vị trí, kỹ năng tin cần xếp lên đầu. */
function tailorTo(c, job) {
  const wanted = `${job.title} ${job.requirements}`.toLowerCase();
  const matches = (skill) => wanted.includes(skill.toLowerCase());
  return {
    ...c,
    summary: `${c.summary} Applying for the ${job.title} position, ready to contribute from the first month.`,
    skills: [...c.skills.filter(matches), ...c.skills.filter((s) => !matches(s))],
  };
}

/** CV theo đúng cấu trúc JSON của trình tạo CV. */
function buildCvJson(c, template = 'simple') {
  const { font, primaryColor, accentColor } = CV_STYLES[template];
  return JSON.stringify({
    data: {
      avatar: { url: '' },
      personalInfo: { fullName: c.fullName, jobTitle: c.headline },
      contactInfo: [
        { label: 'Date of birth', value: c.dob.split('-').reverse().join('/') },
        { label: 'Gender', value: c.gender === 'Nam' ? 'Male' : 'Female' },
        { label: 'Phone', value: c.phone },
        { label: 'Email', value: c.email },
        { label: 'Address', value: c.address },
      ],
      sectionTitles: {
        objective: 'CAREER OBJECTIVE', experience: 'WORK EXPERIENCE', projects: 'PROJECTS', skills: 'SKILLS', education: 'EDUCATION',
      },
      objective: [{ description: c.summary }],
      education: [{
        school: c.education.schoolName, major: c.education.major, gpa: '',
        duration: `${c.education.startDate.slice(0, 4)} - ${c.education.endDate.slice(0, 4)}`, description: c.education.degree,
      }],
      experience: c.experiences.map((e) => ({
        company: e.companyName, role: e.position, description: e.description,
        duration: `${e.startDate.slice(5, 7)}/${e.startDate.slice(0, 4)} - ${e.endDate ? `${e.endDate.slice(5, 7)}/${e.endDate.slice(0, 4)}` : 'Present'}`,
      })),
      projects: c.projects.map((p) => ({ name: p.projectName, role: p.role, duration: c.experiences[0].startDate.slice(0, 4), description: p.description })),
      skills: c.skills.map((s) => ({ name: s, description: '' })),
      activities: [], certifications: [], awards: [], references: [], hobbies: [],
    },
    layout: cvLayout(template, c),
    settings: { font, fontSize: 'medium', template, avatarSize: 120, accentColor, avatarShape: 'square', primaryColor, sectionLayouts: { skills: 'tags' } },
  });
}

// ---------------------------------------------------------------------------
// Chạy
// ---------------------------------------------------------------------------

// Cụm từ trong thông báo của backend, xếp cụm dài trước. Đổi câu chữ ở backend thì cập nhật ở đây.
const NOTIFICATION_PHRASES = [
  ['Hồ sơ mới cho tin "', 'New application for "'],
  ['Mời phỏng vấn "', 'Interview invitation for "'],
  ['Hồ sơ "', 'Your application for "'],
  ['" đã được nhà tuyển dụng xem', '" has been viewed'],
  ['" chưa phù hợp lần này', '" was not selected this time'],
  ['" đã được chấp nhận', '" has been accepted'],
  [' đã xác nhận phỏng vấn', ' confirmed the interview'],
  [' xin đổi lịch phỏng vấn', ' asked to reschedule the interview'],
  [' vừa ứng tuyển.', ' just applied.'],
  ['Lời nhắn: ', 'Message: '],
  ['Vị trí "', 'Position "'],
  [', tại văn phòng: ', ', on-site: '],
  [', trực tuyến: ', ', online: '],
  [', qua điện thoại', ', by phone'],
  ['Thứ Hai', 'Monday'], ['Thứ Ba', 'Tuesday'], ['Thứ Tư', 'Wednesday'], ['Thứ Năm', 'Thursday'], ['Thứ Sáu', 'Friday'],
];

/**
 * Thêm logo cho công ty demo chưa có logo. Tải mọi ảnh lên bằng một tài khoản (FinNova) rồi gán đường dẫn cho từng công ty:
 * đăng nhập đủ 20 tài khoản thì vượt giới hạn 30 lượt / 5 phút. Tải logo làm công ty về chờ duyệt nên trả lại trạng thái cũ.
 */
async function addLogos(token) {
  const all = [...COMPANIES, ...MARKET_COMPANIES];
  const missing = new Map(sql(`SELECT u.email, c.id FROM company_profiles c JOIN users u ON u.id = c.user_id `
    + `WHERE u.email LIKE '%@${DOMAIN}' AND (c.logo_url IS NULL OR c.logo_url = '');`)
    .trim().split('\n').filter(Boolean).map((row) => row.split('\t')));
  const todo = all.filter((co) => missing.has(co.email));
  if (todo.length === 0) return 0;

  const uploader = COMPANIES.find((co) => co.key === 'finnova');
  const auth = token || (await call('POST', '/auth/login', { email: uploader.email, password: DEMO_PASSWORD })).accessToken;
  const [userId, companyId, logo, status, reason] = sql(`SELECT c.user_id, c.id, IFNULL(c.logo_url, ''), c.verification_status, IFNULL(c.rejection_reason, '') `
    + `FROM company_profiles c JOIN users u ON u.id = c.user_id WHERE u.email = '${uploader.email}';`).replace(/\n$/, '').split('\t');
  let ownLogo = logo;
  try {
    for (const co of todo) {
      // Bỏ trống trước mỗi lần tải: có logo cũ thì backend xoá file đó, tức là xoá logo vừa gán cho công ty khác
      sql(`UPDATE company_profiles SET logo_url = NULL WHERE id = ${companyId};`);
      const form = new FormData();
      form.append('file', new Blob([renderLogo(co.key)], { type: 'image/png' }), `${co.key}.png`);
      const res = await fetch(`${API}/employers/${userId}/logo`, { method: 'POST', headers: { Authorization: `Bearer ${auth}` }, body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(`Tải logo ${co.name}: ${json.message}`);
      if (co === uploader) ownLogo = json.data.logoUrl;
      else sql(`UPDATE company_profiles SET logo_url = ${text(json.data.logoUrl)} WHERE id = ${missing.get(co.email)};`);
    }
  } finally {
    sql(`UPDATE company_profiles SET logo_url = ${text(ownLogo)}, verification_status = '${status}', rejection_reason = ${text(reason)} WHERE id = ${companyId};`);
  }
  return todo.length;
}

async function main() {
  console.log(`API: ${API} | DB: ${MYSQL.container}/${MYSQL.db}`);

  if (LOGOS_ONLY) {
    console.log(`✓ Đã thêm logo cho ${await addLogos()} công ty demo`);
    return;
  }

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
  for (const [type, names] of Object.entries(RENAMED_REFERENCE_VALUES)) {
    for (const [from, to] of Object.entries(names)) {
      sql(`UPDATE IGNORE reference_values SET name = '${esc(to)}' WHERE type = '${type}' AND name = '${esc(from)}';`);
    }
  }
  sql(`INSERT IGNORE INTO reference_values (type, name) VALUES ${SKILLS.map((s) => `('SKILL','${esc(s)}')`).join(',')};`);
  sql(`INSERT IGNORE INTO reference_values (type, name) VALUES ${LANGUAGES.map((s) => `('LANGUAGE','${esc(s)}')`).join(',')};`);
  const languageIds = Object.fromEntries(sql(`SELECT name, id FROM reference_values WHERE type = 'LANGUAGE';`)
    .trim().split('\n').map((line) => line.split('\t')).map(([name, id]) => [name, Number(id)]));
  console.log(`✓ Danh mục: ${SKILLS.length} kỹ năng, ${LANGUAGES.length} ngôn ngữ`);

  // Admin demo tạo trước: đây là tài khoản duy nhất đăng ký qua API, để lấy mã băm mật khẩu cho các tài khoản còn lại
  const adminId = (await call('POST', '/auth/register', {
    email: DEMO_ADMIN.email, password: DEMO_PASSWORD, role: 'CANDIDATE', fullName: DEMO_ADMIN.fullName,
  })).id;
  passwordHash = sql(`SELECT password_hash FROM users WHERE id = ${adminId};`).trim();
  sql(`DELETE FROM candidate_profiles WHERE user_id = ${adminId}; UPDATE users SET role='ADMIN' WHERE id = ${adminId};`);
  console.log(`✓ Tài khoản admin demo: ${DEMO_ADMIN.email}`);

  // 2. Công ty + tin tuyển dụng
  const jobIds = {};
  const jobOwner = {};
  const companyIds = [];
  const companyAuth = {};
  const candidateAuth = {};
  const jobByKey = {};
  for (const co of [...MARKET_COMPANIES, ...COMPANIES]) for (const job of co.jobs) jobByKey[job.key] = job;

  MARKET_COMPANIES.forEach((co, i) => {
    const created = insertMarketCompany(co);
    companyIds.push(created.companyId);
    co.jobs.forEach((job, n) => { jobIds[job.key] = created.jobIds[n]; });
    insertPlan(created.userId, 'EMPLOYER', co.tier || 'PRO', co.months || 1, 1 + ((i * 5) % 27));
  });
  console.log(`✓ ${MARKET_COMPANIES.length} công ty làm đầy thị trường: ${MARKET_COMPANIES.reduce((n, c) => n + c.jobs.length, 0)} tin`);

  for (const co of COMPANIES) {
    const { token, userId } = await createAndLogin(co.email, 'EMPLOYER', co.name);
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
        ...salaryBounds(job.salaryRange),
        location: job.location, workType: job.workType, industry: job.industry, expiresAt: JOB_DEADLINE,
      }, token);
      jobIds[job.key] = created.id;
      jobOwner[job.key] = co.key;
    }
    console.log(`✓ ${co.name}: ${co.jobs.length} tin`);
  }

  // Mở các tin (thay cho bước admin duyệt trên giao diện)
  sql(`UPDATE job_postings SET status='ACTIVE', approved_at=created_at WHERE company_id IN (${companyIds.join(',')});`);
  console.log('✓ Đã duyệt công ty và mở các tin tuyển dụng');

  console.log(`✓ Logo: ${await addLogos(companyAuth.finnova.token)} công ty`);

  // 3. Ứng viên + hồ sơ + CV + đơn ứng tuyển
  let cvCount = 0;
  const applicationIds = {};
  const marketApplicationIds = [];

  const createCandidate = async (c) => {
    const { token, userId } = await createAndLogin(c.email, 'CANDIDATE', c.fullName);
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
    for (const [i, lang] of (c.languages || [['English', 'Trung cấp']]).entries()) {
      await call('POST', `/candidates/${userId}/languages`, { languageId: languageIds[lang[0]], proficiency: lang[1], displayOrder: i }, token);
    }
    candidateAuth[c.key] = { token, userId };
    return candidateAuth[c.key];
  };
  const createCv = async ({ token, userId }, name, rawText) => {
    if (++cvCount % 10 === 0) await waitForPdfs(25);
    const cv = await call('POST', `/candidates/${userId}/cvs/generated`, { rawText }, token);
    await call('PUT', `/candidates/${userId}/cvs/${cv.id}/rename?newName=${encodeURIComponent(name)}`, undefined, token);
    return cv.id;
  };
  const apply = async ({ token, userId }, c, jobKey, cvId) => (await call('POST', `/applications/candidates/${userId}`, {
    jobId: jobIds[jobKey], cvId,
    coverLetter: `Dear hiring manager, my name is ${c.fullName} and I would like to apply for this position.`,
  }, token)).id;
  const cvNameFor = (c, jobKey) => `${c.fullName} - CV for ${jobByKey[jobKey].title}`;

  // 3a. Ứng viên của kịch bản: một CV chung để nộp đơn, thêm CV viết riêng cho tin chưa nộp
  for (const c of CANDIDATES) {
    const auth = await createCandidate(c);
    const cvId = await createCv(auth, `${c.fullName} - CV`, buildCvJson(c));
    for (const jobKey of c.applyTo) applicationIds[`${c.key}:${jobKey}`] = await apply(auth, c, jobKey, cvId);
    for (const [i, jobKey] of EXTRA_CVS[c.key].entries()) {
      await createCv(auth, cvNameFor(c, jobKey), buildCvJson(tailorTo(c, jobByKey[jobKey]), FREE_TEMPLATES[i + 1]));
    }
    console.log(`✓ ${c.fullName}: hồ sơ, ${c.skills.length} kỹ năng, ${1 + EXTRA_CVS[c.key].length} CV, ứng tuyển ${c.applyTo.length} tin`);
  }

  // 3b. Ứng viên làm đầy thị trường: mỗi tin nộp một CV viết riêng. Gói tạm để đủ chỗ 5 CV và dùng được mẫu cao cấp
  const templates = Object.keys(CV_STYLES);
  await pool(EXTRA_CANDIDATES.map((c, i) => ({ ...c, i, email: `${c.email}@${DOMAIN}`, phone: `09010001${String(i + 1).padStart(2, '0')}` })), 4, async (c) => {
    const auth = await createCandidate(c);
    insertPlan(auth.userId, 'CANDIDATE', c.plan || 'PRO', 1, c.plan ? 1 + ((c.i * 4) % 25) : 0);
    for (const [n, jobKey] of c.applyTo.entries()) {
      const template = templates[(c.i + n) % templates.length];
      const cvId = await createCv(auth, cvNameFor(c, jobKey), buildCvJson(tailorTo(c, jobByKey[jobKey]), template));
      marketApplicationIds.push(await apply(auth, c, jobKey, cvId));
    }
    // Không ghi `plan`: gói Pro mua một tháng đã hết hạn, nay về Miễn phí
    if (!c.plan) {
      sql(`DELETE FROM payment_transactions WHERE user_id = ${auth.userId};`);
      insertPlan(auth.userId, 'CANDIDATE', 'PRO', 1, 32 + c.i);
    }
    console.log(`✓ ${c.fullName}: hồ sơ, ${c.skills.length} kỹ năng, ${c.applyTo.length} CV, ứng tuyển ${c.applyTo.length} tin`);
  });

  // 4. Tình huống cho trang quản trị (kiểm duyệt công ty, tin, đề xuất danh mục, khoá tài khoản)
  for (const co of MODERATION_COMPANIES) {
    const userId = createAccount(co.email, 'EMPLOYER', co.name);
    const p = companyPayload(co);
    sql(`UPDATE company_profiles SET website=${text(p.website)}, description=${text(p.description)}, industry=${text(p.industry)}, `
      + `company_size=${text(p.companySize)}, founded_year=${p.foundedYear ?? 'NULL'}, address=${text(p.address)}, `
      + `verification_status='${co.rejectionReason ? 'REJECTED' : 'PENDING'}', rejection_reason=${text(co.rejectionReason)} WHERE user_id = ${userId};`);
  }
  console.log(`✓ Kiểm duyệt công ty: ${MODERATION_COMPANIES.filter((c) => !c.rejectionReason).length} chờ duyệt, `
    + `${MODERATION_COMPANIES.filter((c) => c.rejectionReason).length} bị từ chối`);

  for (const job of MODERATION_JOBS) {
    const owner = companyAuth[job.company];
    const created = await call('POST', `/jobs/employers/${owner.companyId}`, {
      title: job.title, description: job.description, requirements: job.requirements, salaryRange: job.salaryRange,
      ...salaryBounds(job.salaryRange), location: job.location, workType: job.workType, industry: job.industry, expiresAt: JOB_DEADLINE,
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

  sql(`UPDATE users SET status='BANNED' WHERE id = ${createAccount(BANNED.email, 'CANDIDATE', BANNED.fullName)};`);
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
  demoUserIds.forEach((id, i) => sql(`UPDATE users SET created_at = ${daysAgo(30 - Math.round((i * 28) / demoUserIds.length), i % 9)} WHERE id = ${id};`));
  const demoJobIds = ids(sql(`SELECT id FROM job_postings WHERE company_id IN (${companyIds.join(',')}) ORDER BY id;`));
  const openJobs = Object.keys(jobIds).length;
  demoJobIds.forEach((id, i) => {
    const pending = Object.values(jobIds).includes(id) ? 0 : 1; // tin kiểm duyệt (tạo sau) đăng gần đây
    sql(`UPDATE job_postings SET created_at = ${pending ? daysAgo(i % 3, 1 + (i % 5)) : daysAgo(Math.max(1, 30 - Math.floor((i * 30) / openJobs)), i % 9)} WHERE id = ${id};`);
  });
  const demoAppIds = Object.values(applicationIds).sort((a, b) => a - b);
  demoAppIds.forEach((id, i) => sql(`UPDATE applications SET applied_at = ${daysAgo(6 - (i % 7), 1 + (i % 10))} WHERE id = ${id};`));
  // Đơn vào các tin khác: rải 25 ngày, một phần đã được nhà tuyển dụng xem hoặc có kết quả
  marketApplicationIds.sort((a, b) => a - b).forEach((id, i) => {
    const status = ['PENDING', 'REVIEWED', 'PENDING', 'ACCEPTED', 'PENDING', 'REVIEWED', 'REJECTED'][i % 7];
    sql(`UPDATE applications SET status='${status}', applied_at = ${daysAgo(i % 25, 1 + (i % 10))} WHERE id = ${id};`);
  });
  sql(`UPDATE job_postings SET approved_at = created_at WHERE approved_at IS NOT NULL AND company_id IN (${companyIds.join(',')});`);
  // Đơn chờ xử lý trực tiếp là đơn mới nhất của tin Backend
  sql(`UPDATE applications SET applied_at = ${daysAgo(0)} WHERE id = ${applicationIds['minh:backend']};`);
  console.log('✓ Ngày tạo tài khoản, tin, đơn rải trong 30 ngày gần đây');

  // 5e. Thông báo do backend sinh ra là tiếng Việt: đổi các thông báo vừa tạo sang tiếng Anh cho khớp nội dung demo
  // (thông báo phát sinh sau này vẫn theo ngôn ngữ của backend)
  const translate = (column) => NOTIFICATION_PHRASES.reduce((expr, [vi, en]) => `REPLACE(${expr}, '${esc(vi)}', '${esc(en)}')`, column);
  sql(`UPDATE notifications SET title = ${translate('title')}, message = ${translate('message')} WHERE user_id IN (${demoUserIds.join(',')});`);
  console.log('✓ Thông báo mẫu bằng tiếng Anh');

  const missingPdfs = await waitForPdfs(0);
  console.log(missingPdfs ? `! Còn ${missingPdfs} CV chưa có file PDF, backend sẽ xuất lại lần khởi động sau` : `✓ ${cvCount} CV đã có file PDF`);

  // 5f. Làm nóng AI: tải mô hình chấm điểm và LLM vào bộ nhớ để lần bấm đầu khi demo không phải chờ lâu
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

  console.log(`\nXong: ${companyIds.length + MODERATION_COMPANIES.length} công ty, ${Object.keys(jobIds).length + MODERATION_JOBS.length} tin, `
    + `${CANDIDATES.length + EXTRA_CANDIDATES.length + 1} ứng viên, ${cvCount} CV, ${Object.keys(applicationIds).length + marketApplicationIds.length} đơn ứng tuyển, ${SUGGESTIONS.length} đề xuất danh mục.`);
  console.log('Script vừa dùng gần hết 30 lượt đăng nhập / 5 phút của máy này: chờ 5 phút rồi hãy đăng nhập trên web.');
  console.log(`Demo trực tiếp: tin "Senior Java Developer" = /jobs/${jobIds.senior}; đơn chờ xử lý Minh → Backend (tin ${jobIds.backend}).`);
}

main().catch((err) => {
  console.error('\nLỗi:', err.message);
  process.exit(1);
});
