import React from "react";
import {
  X,
  Square,
  Circle,
  List,
  Clock,
  LayoutGrid,
  AlignLeft, Lock } from "lucide-react";
import LayoutSidebar from "./LayoutSidebar";
import TextFormatToolbar from "./TextFormatToolbar";
import { CV_FONT_SIZES } from "../templates/cvTemplateCore";
import { TEMPLATE_LIST } from "../templates/registry";
import { usePlan, hasFeature } from "@/features/subscription/planMeta";
import { showUpgradePrompt } from "@/features/subscription/upgradePrompt";
import { tx } from "@/i18n";

const FONT_OPTIONS = [
  "Roboto",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Courier New",
];
// Mỗi theme giờ là 1 CỤM MÀU (màu chính + màu phụ thật sự, không còn là màu chính +
// 1 bản nhạt của chính nó) — primary dùng cho tiêu đề/viền/nền đậm, accent dùng cho
// các điểm nhấn phụ (icon danh thiếp, viền ảnh đại diện, đường kẻ nối tiêu đề...).
// Đã bỏ 2 theme "Đỏ" / "Cam" vì trùng ngữ nghĩa màu cảnh báo (warning) và nguy hiểm
// (danger/error) thường dùng cho thông báo lỗi trong hệ thống, dễ gây hiểu lầm khi
// dùng làm màu thương hiệu trên CV.
const COLOR_THEMES = [
  { name: tx("Xanh dương Worklify"), primary: "#2563EB", accent: "#38BDF8" },
  { name: tx("Xanh ngọc"),           primary: "#0F766E", accent: "#5EEAD4" },
  { name: tx("Tím"),                 primary: "#7C3AED", accent: "#C4B5FD" },
];

const SECTION_NAMES = {
  avatar: tx("Ảnh đại diện"),
  contactInfo: tx("Danh thiếp"),
  personalInfo: tx("Thông tin cá nhân"),
  objective: tx("Mục tiêu nghề nghiệp"),
  education: tx("Học vấn"),
  experience: tx("Kinh nghiệm làm việc"),
  activities: tx("Hoạt động"),
  certifications: tx("Chứng chỉ"),
  awards: tx("Giải thưởng"),
  skills: tx("Kỹ năng"),
  references: tx("Người tham chiếu"),
  hobbies: tx("Sở thích"),
  projects: tx("Dự án"),
  customSection: tx("Thông tin thêm"),
};

const TabPanel = ({
  activeTab,
  isPanelOpen,
  setIsPanelOpen,
  cvData,
  setCvData,
  handleFontChange,
  handleColorChange,
  handleTemplateChange,
  handleChangeRatio,
  handleAddRow,
  handleDeleteRow,
  handleMoveRow,
  handleSettingChange,
  selectedSection,
}) => {
  const { plan } = usePlan(); // khoá mẫu cao cấp với gói Miễn phí
  const handleSectionLayoutChange = (layoutType) => {
    const currentLayouts = cvData.settings.sectionLayouts || {};
    handleSettingChange("sectionLayouts", {
      ...currentLayouts,
      [selectedSection]: layoutType,
    });
  };

  const getCurrentLayoutType = (sectionId) => {
    if (cvData.settings.sectionLayouts?.[sectionId]) {
      return cvData.settings.sectionLayouts[sectionId];
    }
    if (["skills", "hobbies"].includes(sectionId)) return "tags";
    if (["experience", "education"].includes(sectionId)) return "timeline";
    return "row";
  };

  const supportsDynamicLayout = [
    "experience",
    "education",
    "activities",
    "projects",
    "certifications",
    "awards",
    "references",
    "skills",
    "hobbies",
    "objective",
  ];

  return (
    <div
      className={`transition-all duration-300 ${isPanelOpen ? "absolute inset-y-0 left-[72px] right-0 z-30 m-2 md:static md:z-auto md:m-4 md:w-[320px]" : "w-0 overflow-hidden"}`}
    >
      <div className="w-full md:w-[320px] h-full bg-surface rounded-2xl shadow-lg border border-slate-100 flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 sticky top-0 bg-surface/90 backdrop-blur-sm z-10">
          <h3 className="font-bold text-[15px] text-slate-800">
            {activeTab === "design" && tx("Thiết kế & Bố cục")}
            {activeTab === "layout" && tx("Tùy chỉnh Bố cục CV")}
            {activeTab === "template" && tx("Thay Đổi Mẫu CV")}
          </h3>
          <button
            onClick={() => setIsPanelOpen(false)}
            aria-label={tx("Đóng")}
            className="p-1.5 hover:bg-brand-50 hover:text-brand-600 rounded-full text-slate-400 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {activeTab === "design" && (
            <div className="animate-fadeIn">
              <TextFormatToolbar />

              {selectedSection &&
                supportsDynamicLayout.includes(selectedSection) && (
                  <div className="mb-6 pt-5 border-t border-slate-100 animate-fadeIn">
                    <label className="block font-semibold text-sm text-slate-700 mb-3">
                      {tx("Bố cục:")}{" "}
                      <span className="text-brand-600 uppercase">
                        {SECTION_NAMES[selectedSection] || selectedSection}
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleSectionLayoutChange("timeline")}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2 border rounded-lg transition-all ${getCurrentLayoutType(selectedSection) === "timeline" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                      >
                        <Clock size={16} />{" "}
                        <span className="text-[10px] font-medium">{tx("Dòng TG")}</span>
                      </button>

                      <button
                        onClick={() => handleSectionLayoutChange("row")}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2 border rounded-lg transition-all ${getCurrentLayoutType(selectedSection) === "row" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                      >
                        <List size={16} />{" "}
                        <span className="text-[10px] font-medium">
                          {tx("Danh sách")}
                        </span>
                      </button>

                      <button
                        onClick={() => handleSectionLayoutChange("tags")}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2 border rounded-lg transition-all ${getCurrentLayoutType(selectedSection) === "tags" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                      >
                        <LayoutGrid size={16} />{" "}
                        <span className="text-[10px] font-medium">
                          {tx("Dạng Thẻ")}
                        </span>
                      </button>

                      <button
                        onClick={() => handleSectionLayoutChange("paragraph")}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2 border rounded-lg transition-all ${getCurrentLayoutType(selectedSection) === "paragraph" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                      >
                        <AlignLeft size={16} />{" "}
                        <span className="text-[10px] font-medium">
                          {tx("Đoạn văn")}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

              {selectedSection === "avatar" && (
                <div className="mb-6 pt-5 border-t border-slate-100 animate-fadeIn">
                  <label className="block font-semibold text-sm text-slate-700 mb-3">
                    {tx("Tùy chỉnh Ảnh đại diện")}
                  </label>
                  <div className="flex gap-2 mb-3">
                    <button
                      onClick={() =>
                        handleSettingChange("avatarShape", "square")
                      }
                      className={`flex-1 flex items-center justify-center gap-2 p-2 border rounded-lg transition-all ${cvData.settings.avatarShape === "square" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                    >
                      {" "}
                      <Square size={16} /> {tx("Vuông")}{" "}
                    </button>
                    <button
                      onClick={() =>
                        handleSettingChange("avatarShape", "circle")
                      }
                      className={`flex-1 flex items-center justify-center gap-2 p-2 border rounded-lg transition-all ${cvData.settings.avatarShape === "circle" ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"}`}
                    >
                      {" "}
                      <Circle size={16} /> {tx("Tròn")}{" "}
                    </button>
                  </div>
                </div>
              )}

              {/* Phần Font chữ và Kích cỡ toàn CV */}
              <div className="mb-6 pt-5 border-t border-slate-100">
                <label className="block font-semibold text-sm text-slate-700 mb-3">
                  {tx("Font chữ toàn CV")}
                </label>
                <select
                  value={cvData.settings.font}
                  aria-label={tx("Font chữ toàn CV")}
                  onChange={(e) => handleFontChange(e.target.value)}
                  className="w-full p-2.5 border rounded-lg bg-surface text-sm focus:ring-1 focus:ring-brand-600 outline-none mb-4"
                >
                  {FONT_OPTIONS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>

                <label className="block font-semibold text-sm text-slate-700 mb-3">
                  {tx("Kích cỡ toàn CV")}
                </label>
                <div className="flex gap-2">
                  {CV_FONT_SIZES.map((size) => {
                    // Fallback mặc định là 'medium' nếu chưa có dữ liệu lưu
                    const currentSize = cvData.settings.fontSize || "medium";
                    const isActive = currentSize === size.value;

                    return (
                      <button
                        key={size.value}
                        onClick={() =>
                          handleSettingChange("fontSize", size.value)
                        }
                        className={`flex-1 py-1.5 text-[11px] font-medium border rounded transition-all ${
                          isActive
                            ? "border-brand-600 bg-brand-50 text-brand-600"
                            : "border-slate-200 text-slate-600 bg-surface hover:bg-slate-50"
                        }`}
                      >
                        {size.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-sm text-slate-700 mb-3">
                  {tx("Chủ đề màu sắc")}
                </label>
                <div className="space-y-2">
                  {COLOR_THEMES.map((theme) => (
                    <button
                      key={theme.name}
                      onClick={() =>
                        handleColorChange(theme.primary, theme.accent)
                      }
                      className={`w-full flex items-center gap-3 p-2.5 border rounded-xl transition-all hover:shadow-sm ${cvData.settings.primaryColor === theme.primary ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-slate-200 hover:border-slate-300 bg-surface"}`}
                    >
                      <div
                        className="w-5 h-5 rounded-full shadow-sm overflow-hidden flex"
                        title={`${theme.primary} + ${theme.accent}`}
                      >
                        <div className="w-1/2 h-full" style={{ backgroundColor: theme.primary }} />
                        <div className="w-1/2 h-full" style={{ backgroundColor: theme.accent }} />
                      </div>
                      <span className="text-sm font-medium text-slate-700">
                        {theme.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "layout" && (
            <div className="animate-fadeIn -m-5">
              <LayoutSidebar
                layout={cvData.layout}
                onChangeRatio={handleChangeRatio}
                primaryColor={cvData.settings.primaryColor}
                onAddRow={handleAddRow}
                onDeleteRow={handleDeleteRow}
                onMoveRow={handleMoveRow}
              />
            </div>
          )}

          {activeTab === "template" && (
            <div className="animate-fadeIn space-y-3">
              {/* Danh sách mẫu lấy từ templates/registry.js */}
              {TEMPLATE_LIST.map((tpl) => {
                const active = cvData.settings.template === tpl.id;
                const locked = tpl.premium && plan && !hasFeature(plan, "PREMIUM_TEMPLATES") && !active;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => (locked
                      ? showUpgradePrompt(tx("Mẫu \"{{name}}\" dành cho gói Pro trở lên.", { name: tpl.name }))
                      : handleTemplateChange(tpl.id))}
                    className={`block w-full p-4 rounded-xl font-medium border-2 transition-all text-left hover:shadow-sm ${active ? "border-brand-600 bg-brand-50 text-brand-600" : "border-slate-200 text-slate-700 hover:border-brand-600"}`}
                  >
                    <div className="font-bold mb-1 text-sm flex items-center gap-2">
                      {tpl.name}
                      {tpl.premium && (
                        <span className="theme-light inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                          {locked && <Lock className="h-2.5 w-2.5" aria-hidden />}PRO
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 font-normal">{tpl.description}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TabPanel;
