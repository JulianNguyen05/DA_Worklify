// src/components/cv-builder/shared/mapParsedCvToCvData.js
/**
 * Map ParsedCvResponse (JSON trả về từ backend-ml POST /parser/extract, đi
 * qua proxy endpoint của backend-core) sang đúng shape mà CV Builder dùng
 * (SIMPLE_TEMPLATE_CONFIG.defaultData trong SimpleTemplate.jsx).
 *
 * Dùng làm `prefillData` khi navigate sang CVBuilderPage — CÙNG CƠ CHẾ với
 * ProfileToCvPicker, không phải pipeline mới.
 *
 * Vì kết quả đọc tự động có thể sai/thiếu (confidence thấp), hàm này CHỈ điền
 * dữ liệu vào CV Builder để người dùng REVIEW/SỬA trước khi bấm Save — không
 * có bước nào ở đây ghi thẳng vào DB.
 */

import { toSafeText } from "./safeText";
import { tx } from "@/i18n";

// Chữ đọc từ file người dùng tải lên -> bỏ HTML + escape (template render bằng innerHTML)
const safeValue = (extractedField) => toSafeText(extractedField?.value);

/** Ghép start_date/end_date thành 1 chuỗi duration, bỏ qua phần rỗng. */
const formatDuration = (startDate, endDate) => {
  const start = safeValue(startDate);
  const end = safeValue(endDate);
  if (start && end) return `${start} - ${end}`;
  return start || end || "";
};

/**
 * Mô tả: mỗi dòng một ý, hiển thị dạng gạch đầu dòng như CV nhập từ JSON (mapExternalCvJson).
 * backend-ml cũ chưa có trường description thì dùng raw_text như trước.
 */
const formatDescription = (item) => {
  const text = item?.description ?? item?.raw_text ?? "";
  if (item?.description == null) return toSafeText(text);
  return String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `- ${toSafeText(line)}`)
    .join("\n");
};

const mapEducations = (educations = []) =>
  educations.map((edu) => ({
    duration: formatDuration(edu.start_date, edu.end_date),
    school: safeValue(edu.school),
    // Template không có field "degree" riêng, "major" là chỗ gần nghĩa nhất
    // để hiển thị bằng cấp/chuyên ngành trích xuất được.
    major: safeValue(edu.degree),
    gpa: safeValue(edu.gpa),
    description: formatDescription(edu),
  }));

const mapExperiences = (experiences = []) =>
  experiences.map((exp) => ({
    duration: formatDuration(exp.start_date, exp.end_date),
    company: safeValue(exp.company),
    role: safeValue(exp.job_title),
    description: formatDescription(exp),
  }));

const mapSkills = (skills = []) =>
  skills.map((skill) => ({
    name: toSafeText(skill.name),
    description: "",
  }));

// Mẫu Worklify không có mục ngoại ngữ riêng -> đưa vào Kỹ năng (giống mapExternalCvJson)
const mapLanguages = (languages = []) =>
  languages.map((lang) => ({
    name: safeValue(lang.name),
    description: ["Ngoại ngữ", safeValue(lang.level)].filter(Boolean).join(" — "),
  }));

const mapProjects = (projects = []) =>
  projects.map((p) => ({
    duration: formatDuration(p.start_date, p.end_date),
    name: safeValue(p.name),
    role: safeValue(p.role),
    description: formatDescription(p),
  }));

const mapActivities = (activities = []) =>
  activities.map((a) => ({
    duration: formatDuration(a.start_date, a.end_date),
    organization: safeValue(a.organization),
    role: safeValue(a.role),
    description: formatDescription(a),
  }));

const mapCertifications = (certifications = []) =>
  certifications.map((c) => ({
    date: safeValue(c.date),
    name: safeValue(c.name),
    issuer: safeValue(c.issuer),
  }));

const mapAwards = (awards = []) =>
  awards.map((a) => ({
    date: safeValue(a.date),
    title: safeValue(a.title),
    issuer: safeValue(a.issuer),
  }));

const mapHobbies = (hobbies = []) =>
  hobbies.map((h) => ({ name: toSafeText(h) })).filter((h) => h.name);

/**
 * contactInfo trong template là MẢNG CỐ ĐỊNH 6 phần tử theo label tiếng Việt
 * (không phải object keyed) — phải giữ đúng thứ tự/label này, chỉ đổi value.
 *
 * Website/GitHub/LinkedIn trong ParsedCvResponse là 3 field riêng nhưng
 * template chỉ có 1 ô "Website" — ưu tiên website_url, sau đó GitHub, cuối
 * cùng LinkedIn (đây là lossy do giới hạn của template, không phải bug).
 */
const mapContactInfo = (parsedCv) => {
  const contact = parsedCv.contact || {};
  const websiteValue =
    safeValue(contact.website_url) ||
    safeValue(contact.github_url) ||
    safeValue(contact.linkedin_url) ||
    "";

  return [
    { label: "Ngày sinh", value: safeValue(parsedCv.date_of_birth) },
    // Giá trị lưu giữ nguyên tiếng Việt ("Nam"/"Nữ"), không dịch
    { label: "Giới tính", value: safeValue(parsedCv.gender) },
    { label: "Số điện thoại", value: safeValue(contact.phone) },
    { label: "Email", value: safeValue(contact.email) },
    { label: "Website", value: websiteValue },
    { label: "Địa chỉ", value: safeValue(parsedCv.location) },
  ];
};

/**
 * @param {object} parsedCv - ParsedCvResponse JSON từ backend-ml
 * @returns {object} data object khớp shape defaultData, dùng làm prefillData
 */
export const mapParsedCvToCvData = (parsedCv) => {
  if (!parsedCv) return {};

  return {
    personalInfo: {
      fullName: safeValue(parsedCv.full_name),
      jobTitle: safeValue(parsedCv.job_title),
    },
    contactInfo: mapContactInfo(parsedCv),
    objective: toSafeText(parsedCv.summary_text),
    education: mapEducations(parsedCv.educations),
    experience: mapExperiences(parsedCv.experiences),
    skills: [...mapSkills(parsedCv.skills), ...mapLanguages(parsedCv.languages)],
    activities: mapActivities(parsedCv.activities),
    hobbies: mapHobbies(parsedCv.hobbies),
    awards: mapAwards(parsedCv.awards),
    certifications: mapCertifications(parsedCv.certifications),
    projects: mapProjects(parsedCv.projects),
    // Người tham chiếu không đọc tự động (thông tin của người khác)
    references: [],
  };
};

export default mapParsedCvToCvData;

/**
 * Thông báo hiển thị cố định trong CV Builder sau khi đọc CV trơn: nhắc người dùng kiểm tra lại,
 * kèm MỌI cảnh báo của backend-ml (OCR, thiếu họ tên, AI đọc thêm...), các mục chưa đọc được và
 * ghi chú ngoại ngữ được đưa vào Kỹ năng.
 */
export const buildParsedCvNotice = (parsedCv) => {
  const sections = [
    [parsedCv?.languages, tx("ngoại ngữ")],
    [parsedCv?.certifications, tx("chứng chỉ")],
    [parsedCv?.projects, tx("dự án")],
    [parsedCv?.activities, tx("hoạt động")],
    [parsedCv?.awards, tx("giải thưởng")],
  ];
  const missing = sections.filter(([list]) => !list?.length).map(([, label]) => label);
  const items = [...(parsedCv?.warnings || [])];
  if (parsedCv?.languages?.length) {
    items.push(tx("Ngoại ngữ được đưa vào mục Kỹ năng vì mẫu Worklify không có mục riêng."));
  }
  if (missing.length) {
    items.push(tx("Không tìm thấy {{sections}} trong file, bạn cần tự thêm nếu có.", { sections: missing.join(", ") }));
  }
  return {
    title:
      tx("Nội dung được hệ thống tự đọc từ file CV nên có thể sai hoặc thiếu. Hãy kiểm tra lại từng mục trước khi lưu."),
    items,
  };
};
