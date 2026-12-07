// src/components/cv-builder/shared/mapExternalCvJson.js
/**
 * Chuyển JSON CV nhúng trong PDF sang dữ liệu CV Builder của Worklify (cvData.data).
 *
 * - JSON của chính Worklify ({settings, layout, data}) -> dùng nguyên `data`.
 * - JSON của trình tạo CV khác -> đọc theo TÊN TRƯỜNG, không phụ thuộc bố cục:
 *     + JSON Resume (jsonresume.org): basics, work, education, skills, projects, awards, certificates...
 *     + Reactive Resume: basics + sections.{experience, education, skills...}.items
 *     + Định dạng khác: tìm các mảng có tên giống "experience", "education", "skills"... (cả tiếng Việt
 *       không dấu như "kinhNghiem", "hocVan") và các trường có tên quen thuộc (company, position, startDate...).
 *   Bố cục / màu sắc của trình tạo kia không chuyển được: CV dùng mẫu Worklify người dùng đã chọn.
 *
 * Mọi chữ đều qua toSafeText (bỏ HTML + escape) vì dữ liệu đến từ file người dùng tải lên.
 */
import { sanitizeDeep, toSafeText } from "./safeText";
import { tx } from "@/i18n";

export class UnrecognizedCvJsonError extends Error {}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** "Kinh_Nghiệm-Làm việc" -> "kinhnghiemlamviec" để so tên trường */
const normKey = (key) =>
  String(key)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");

/** Giá trị chữ đầu tiên khác rỗng trong các key (so không phân biệt hoa thường / gạch dưới). */
const pickRaw = (obj, keys) => {
  if (!isObj(obj)) return undefined;
  const byNorm = Object.fromEntries(Object.keys(obj).map((k) => [normKey(k), obj[k]]));
  for (const key of keys) {
    let v = byNorm[normKey(key)];
    if (isObj(v) && typeof v.href === "string") v = v.href; // Reactive Resume: url: {label, href}
    if ((typeof v === "string" && v.trim()) || typeof v === "number") return v;
  }
  return undefined;
};
const pick = (obj, keys) => toSafeText(pickRaw(obj, keys));

// ---------------------------------------------------------------- ngày tháng

/** "2020-03-15" / "2020-03" -> "03/2020"; "2020" giữ nguyên; chuỗi khác giữ nguyên. */
const formatDate = (raw) => {
  const s = String(raw ?? "").trim();
  const m = s.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?(?:T.*)?$/);
  if (m) return `${m[2].padStart(2, "0")}/${m[1]}`;
  return s;
};

const START_KEYS = ["startDate", "start_date", "start", "from", "dateFrom", "begin"];
const END_KEYS = ["endDate", "end_date", "end", "to", "dateTo", "until"];

const durationOf = (item) => {
  const single = pickRaw(item, ["date", "duration", "period", "dates", "time"]);
  const rangeObj = isObj(item.date) ? item.date : isObj(item.period) ? item.period : null;
  const src = rangeObj || item;
  const start = pickRaw(src, START_KEYS);
  let end = pickRaw(src, END_KEYS);
  if (!end && (item.current === true || item.isCurrent === true)) end = "Hiện tại";
  if (start || end) {
    return toSafeText([start, end].filter(Boolean).map(formatDate).join(" - "));
  }
  return toSafeText(single ? formatDate(single) : "");
};

// ---------------------------------------------------------------- mô tả

const listOfStrings = (v) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];

/** Mô tả + các ý nhỏ (highlights/keywords/courses) thành nhiều dòng "- ...". */
const descriptionOf = (item, extraListKeys = ["highlights", "achievements", "responsibilities", "bullets"]) => {
  const parts = [];
  const main = pickRaw(item, ["summary", "description", "details", "content", "responsibilities", "text"]);
  if (main) parts.push(toSafeText(main));
  for (const key of extraListKeys) {
    const items = listOfStrings(item[key]);
    if (items.length) parts.push(items.map((x) => `- ${toSafeText(x)}`).join("\n"));
  }
  return parts.filter(Boolean).join("\n");
};

// ---------------------------------------------------------------- các mục

const mapExperience = (item) => ({
  duration: durationOf(item),
  company: pick(item, ["company", "companyName", "employer", "organization", "organisation", "name", "congTy"]),
  role: pick(item, ["position", "role", "title", "jobTitle", "chucDanh", "viTri"]),
  description: descriptionOf(item),
});

const mapEducation = (item) => {
  const studyType = pick(item, ["studyType", "degree", "bangCap"]);
  const area = pick(item, ["area", "major", "fieldOfStudy", "field", "chuyenNganh"]);
  const courses = listOfStrings(item.courses);
  return {
    duration: durationOf(item),
    school: pick(item, ["institution", "school", "schoolName", "university", "college", "truong", "name"]),
    major: [studyType, area].filter(Boolean).join(" - "),
    gpa: pick(item, ["gpa", "score", "grade", "diem"]),
    description: [descriptionOf(item, []), courses.length ? `Môn học: ${courses.map(toSafeText).join(", ")}` : ""]
      .filter(Boolean).join("\n"),
  };
};

const mapActivity = (item) => ({
  duration: durationOf(item),
  organization: pick(item, ["organization", "organisation", "company", "name", "toChuc"]),
  role: pick(item, ["position", "role", "title"]),
  description: descriptionOf(item),
});

const mapProject = (item) => {
  const tech = [...listOfStrings(item.keywords), ...listOfStrings(item.technologies), ...listOfStrings(item.techStack)];
  const roles = listOfStrings(item.roles);
  return {
    duration: durationOf(item),
    name: pick(item, ["name", "title", "projectName", "tenDuAn"]),
    role: roles.length ? roles.map(toSafeText).join(", ") : pick(item, ["role", "position"]),
    description: [descriptionOf(item), tech.length ? `Công nghệ: ${tech.map(toSafeText).join(", ")}` : ""]
      .filter(Boolean).join("\n"),
  };
};

const mapCertification = (item) => ({
  date: durationOf(item) || toSafeText(formatDate(pickRaw(item, ["issueDate", "issued"]) || "")),
  name: pick(item, ["name", "title", "certificate"]),
  issuer: pick(item, ["issuer", "organization", "authority", "awarder"]),
});

const mapAward = (item) => ({
  date: durationOf(item),
  title: pick(item, ["title", "name", "award"]),
  issuer: pick(item, ["awarder", "issuer", "organization"]),
});

const mapSkill = (item) => {
  const keywords = listOfStrings(item.keywords).map(toSafeText).join(", ");
  return {
    name: pick(item, ["name", "skill", "title"]),
    description: [pick(item, ["level", "proficiency"]), keywords, pick(item, ["description"])]
      .filter(Boolean).join(" — "),
  };
};

// Worklify không có mục ngoại ngữ riêng -> đưa vào Kỹ năng
const mapLanguage = (item) => ({
  name: pick(item, ["language", "name"]),
  description: ["Ngoại ngữ", pick(item, ["fluency", "level", "description"])].filter(Boolean).join(" — "),
});

const mapHobby = (item) => ({ name: pick(item, ["name", "title", "hobby"]) });

const mapReference = (item) => ({
  name: pick(item, ["name"]),
  position: pick(item, ["position", "title"]),
  company: pick(item, ["company", "organization", "reference", "description", "contact"]),
});

// Thứ tự quan trọng: "volunteerWork" phải vào Hoạt động trước khi bị "work" bắt thành Kinh nghiệm
const SECTION_RULES = [
  ["references", /reference|thamchieu/, mapReference],
  ["activities", /volunteer|activit|extracurricular|hoatdong/, mapActivity],
  ["hobbies", /hobb|interest|sothich/, mapHobby],
  ["certifications", /certif|license|chungchi/, mapCertification],
  ["awards", /award|honou?r|achievement|prize|giaithuong/, mapAward],
  ["projects", /project|duan/, mapProject],
  ["languages", /language|ngoaingu/, mapLanguage],
  ["skills", /skill|competenc|kynang/, mapSkill],
  ["education", /educat|school|academic|qualification|hocvan/, mapEducation],
  ["experience", /experience|work|employ|job|career|kinhnghiem/, mapExperience],
];

/** Mảng mục con của một section: [] trực tiếp, hoặc {items: []} (Reactive Resume). Bỏ mục bị ẩn. */
const itemsOf = (value) => {
  const list = Array.isArray(value) ? value : isObj(value) && Array.isArray(value.items) ? value.items : null;
  if (!list) return null;
  return list
    .map((x) => (typeof x === "string" ? { name: x } : x))
    .filter((x) => isObj(x) && x.visible !== false);
};

const nonEmpty = (obj) => Object.values(obj).some((v) => typeof v === "string" && v.trim());

const findSections = (root) => {
  const scopes = [root, root.sections, root.data, root.resume, root.cv].filter(isObj);
  const found = {};
  for (const scope of scopes) {
    for (const [key, value] of Object.entries(scope)) {
      const items = itemsOf(value);
      if (!items) continue;
      const nk = normKey(key);
      const rule = SECTION_RULES.find(([, re]) => re.test(nk));
      if (!rule || found[rule[0]]) continue;
      const mapped = items.map(rule[2]).filter(nonEmpty);
      if (mapped.length) found[rule[0]] = mapped;
    }
  }
  return found;
};

// ---------------------------------------------------------------- thông tin cá nhân

// Nơi thường chứa thông tin cá nhân: basics (JSON Resume), personalInfo, thongTinCaNhan... rồi tới gốc JSON
const PERSONAL_KEY = /basic|personal|info|profile|contact|thongtin|canhan|lienhe/;
const personalScopes = (root) => [
  ...Object.entries(root).filter(([k, v]) => isObj(v) && PERSONAL_KEY.test(normKey(k))).map(([, v]) => v),
  root,
];

const pickPersonal = (root, keys) => {
  for (const scope of personalScopes(root)) {
    const v = pick(scope, keys);
    if (v) return v;
  }
  return "";
};

const locationOf = (root) => {
  for (const scope of personalScopes(root)) {
    const loc = scope.location ?? scope.address;
    if (typeof loc === "string" && loc.trim()) return toSafeText(loc);
    if (isObj(loc)) {
      const parts = ["address", "city", "region", "countryCode", "country"].map((k) => pick(loc, [k]));
      const text = parts.filter(Boolean).join(", ");
      if (text) return text;
    }
  }
  return "";
};

const fullNameOf = (root) => {
  const name = pickPersonal(root, ["name", "fullName", "full_name", "hoTen"]);
  if (name) return name;
  for (const scope of personalScopes(root)) {
    const first = pick(scope, ["firstName", "givenName"]);
    const last = pick(scope, ["lastName", "familyName"]);
    if (first || last) return [last, first].filter(Boolean).join(" ");
  }
  return "";
};

const summaryOf = (root) => {
  const sectionSummary = isObj(root.sections?.summary) ? pick(root.sections.summary, ["content"]) : "";
  return sectionSummary || pickPersonal(root, ["summary", "objective", "about", "aboutMe", "mucTieu", "gioiThieu"]);
};

/** Mạng xã hội (basics.profiles / sections.profiles.items) -> dòng liên hệ LinkedIn, GitHub... */
const profileContacts = (root) => {
  const list = itemsOf(root.basics?.profiles) || itemsOf(root.sections?.profiles) || itemsOf(root.profiles) || [];
  return list
    .map((p) => ({ label: pick(p, ["network", "label"]) || "Website", value: pick(p, ["url", "username"]) }))
    .filter((c) => c.value);
};

const detectFormat = (root) => {
  if (isObj(root.basics) && isObj(root.sections)) return "Reactive Resume";
  if (isObj(root.basics) && (Array.isArray(root.work) || Array.isArray(root.education))) return "JSON Resume";
  return null;
};

// ---------------------------------------------------------------- hàm chính

const isWorklifyCv = (json) => isObj(json) && isObj(json.data) && isObj(json.settings) && isObj(json.layout);

/**
 * @param {object} importResponse - CvDigitalImportResponse: { rawText, source, embeddedFileName }
 * @returns {{ data: object, notice: null | { title: string, items: string[] } }}
 *          data: dữ liệu để làm prefillData; notice: thông báo cho người dùng kiểm tra lại (null với CV Worklify)
 * @throws {UnrecognizedCvJsonError} khi JSON không giống dữ liệu CV
 */
export const mapImportedCvJson = (importResponse) => {
  let json;
  try {
    json = JSON.parse(importResponse?.rawText ?? "");
  } catch {
    throw new UnrecognizedCvJsonError(tx("Dữ liệu CV ẩn trong file PDF bị hỏng."));
  }
  if (isWorklifyCv(json)) {
    return { data: sanitizeDeep(json.data), notice: null };
  }
  if (!isObj(json)) {
    throw new UnrecognizedCvJsonError(tx("Dữ liệu ẩn trong file PDF không phải dữ liệu CV."));
  }

  const sections = findSections(json);
  const fullName = fullNameOf(json);
  if (!fullName && Object.keys(sections).length === 0) {
    throw new UnrecognizedCvJsonError(
      tx("Không nhận ra dữ liệu CV trong file PDF này. Hãy dùng nút \"Nhập từ CV có sẵn\" trong trình tạo CV để hệ thống đọc nội dung."),
    );
  }

  const contactInfo = [
    { label: "Ngày sinh", value: toSafeText(formatDate(pickPersonal(json, ["birthday", "dob", "dateOfBirth", "birthDate", "ngaySinh"]))) },
    { label: "Giới tính", value: pickPersonal(json, ["gender", "sex", "gioiTinh"]) },
    { label: "Số điện thoại", value: pickPersonal(json, ["phone", "phoneNumber", "mobile", "tel", "soDienThoai"]) },
    { label: "Email", value: pickPersonal(json, ["email", "mail"]) },
    { label: "Website", value: pickPersonal(json, ["url", "website", "websiteUrl", "homepage"]) },
    { label: "Địa chỉ", value: locationOf(json) },
    ...profileContacts(json),
  ];

  const { languages = [], ...rest } = sections;
  const skills = [...(rest.skills || []), ...languages];
  const data = {
    personalInfo: { fullName, jobTitle: pickPersonal(json, ["label", "headline", "jobTitle", "title", "position"]) },
    contactInfo,
    objective: summaryOf(json),
    experience: rest.experience || [],
    education: rest.education || [],
    activities: rest.activities || [],
    skills,
    hobbies: rest.hobbies || [],
    awards: rest.awards || [],
    certifications: rest.certifications || [],
    projects: rest.projects || [],
    references: rest.references || [],
  };

  const format = detectFormat(json);
  const items = [
    format
      ? tx("Định dạng nhận ra: {{format}}{{file}}.", { format, file: importResponse.embeddedFileName ? ` (file ${importResponse.embeddedFileName})` : "" })
      : tx("Định dạng không quen thuộc: hệ thống đọc theo tên các trường, có thể bỏ sót hoặc xếp nhầm mục."),
    tx("Bố cục, màu sắc và ảnh đại diện của trình tạo CV gốc không được chuyển; CV dùng mẫu Worklify bạn đã chọn."),
  ];
  if (languages.length) items.push(tx("Ngoại ngữ được đưa vào mục Kỹ năng vì mẫu Worklify không có mục riêng."));
  const empty = ["experience", "education", "skills"].filter((k) => !data[k].length);
  if (empty.length) {
    const labels = { experience: tx("Kinh nghiệm"), education: tx("Học vấn"), skills: tx("Kỹ năng") };
    items.push(tx("Không tìm thấy: {{v0}}.", { v0: empty.map((k) => labels[k]).join(", ") }));
  }

  return {
    data,
    notice: {
      title: tx("CV được chuyển từ dữ liệu của một trình tạo CV khác. Hãy kiểm tra lại từng mục trước khi lưu."),
      items,
    },
  };
};

export default mapImportedCvJson;
