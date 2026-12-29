import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import Modal from "../../../components/common/Modal";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import {
  Palette,
  Eye,
  LayoutList,
  LayoutTemplate,
  Loader,
  CheckCircle2,
  ArrowLeft,
  FileUp,
} from "lucide-react";
import { DndContext, closestCenter, DragOverlay } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { captureCvThumbnailAsFile } from "../../../components/cv-builder/shared/captureCvThumbnail";
import mapParsedCvToCvData, {
  buildParsedCvNotice,
} from "../../../components/cv-builder/shared/mapParsedCvToCvData";
import ImportNoticeBanner from "../../../components/cv-builder/shared/ImportNoticeBanner";

import TabPanel from "../../../components/cv-builder/sidebar/TabPanel";
import DraggableItem from "../../../components/cv-builder/sidebar/DraggableItem";
import authService from "../../../features/auth/authService";
import candidateService from "../../../features/candidate/candidateService";

import SimpleTemplate from "../../../components/cv-builder/templates/SimpleTemplate";
import {
  CV_PAGE_WIDTH_PX,
  CV_PAGE_HEIGHT_PX,
  applyCvPageBreaks,
} from "../../../components/cv-builder/templates/cvTemplateCore";
// Danh sách mẫu dùng chung toàn ứng dụng (thêm mẫu mới ở registry.js)
import { TEMPLATE_REGISTRY } from "../../../components/cv-builder/templates/registry";
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';

const wlBuilderStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

  .wl-builder, .wl-builder * { font-family: 'Inter', sans-serif; box-sizing: border-box; }

  /* Không cho font UI (Inter) của khung xây dựng "rò" vào vùng nội dung CV bên trong.
     Nếu không có dòng này, mọi phần tử trong CV (h1, h2, span...) đều bị ép cứng về Inter
     (vì selector .wl-builder * áp trực tiếp lên từng phần tử con, thắng cả inheritance),
     khiến việc đổi "Font chữ toàn CV" (settings.font) không có tác dụng gì trên màn hình live.
     unset -> quay về kế thừa bình thường từ style inline (fontFamily: settings.font). */
  .wl-builder .cv-paper-root, .wl-builder .cv-paper-root * { font-family: unset; }

  .wl-builder-root { background: var(--color-brand-50); }

  .wl-builder-header {
    background: color-mix(in oklab, var(--color-surface) 85%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--color-slate-200);
  }

  .wl-back-btn { color: var(--color-slate-500); transition: all 0.2s ease; }
  .wl-back-btn:hover { color: var(--color-brand-700); background: var(--color-brand-50); transform: translateX(-2px); }

  .wl-title-input {
    color: var(--color-slate-900);
    border-bottom: 2px solid transparent;
    transition: border-color 0.2s ease;
  }
  .wl-title-input:hover { border-bottom-color: var(--color-slate-200); }
  .wl-title-input:focus { border-bottom-color: var(--color-brand-600); outline: none; }

  .wl-dirty-badge { color: var(--color-amber-700); background: var(--color-amber-50); border: 1px solid var(--color-amber-200); }

  .wl-save-btn {
    background: var(--color-brand-600);
    color: #fff;
    box-shadow: 0 4px 14px rgba(31,69,245,0.28);
    transition: all 0.2s ease;
  }
  .wl-save-btn:hover:not(:disabled) {
    box-shadow: 0 6px 18px rgba(31,69,245,0.38);
    transform: translateY(-1px);
  }
  .wl-save-btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

  .wl-sidebar { background: var(--color-surface); border-right: 1px solid var(--color-slate-200); }

  .wl-tab-btn { color: var(--color-slate-500); transition: all 0.2s ease; position: relative; }
  .wl-tab-btn:hover { background: var(--color-slate-50); color: var(--color-brand-700); }
  .wl-tab-btn.active {
    background: linear-gradient(135deg, var(--color-brand-50) 0%, var(--color-emerald-50) 100%);
    color: var(--color-brand-700);
    box-shadow: inset 0 0 0 1px var(--color-brand-200);
  }
  /* Giao diện tối: brand-700 (đã đổi thành tông 500) vẫn hơi tối trên nền pha xanh, dùng tông 400. */
  .dark .wl-back-btn:hover,
  .dark .wl-tab-btn:hover,
  .dark .wl-tab-btn.active { color: var(--color-brand-400); }
  .wl-tab-dot {
    position: absolute; left: 4px; width: 3px; height: 22px; border-radius: 4px;
    background: var(--color-brand-600);
    opacity: 0; transition: opacity 0.2s ease;
  }
  .wl-tab-btn.active .wl-tab-dot { opacity: 1; }

  .wl-canvas { background: linear-gradient(160deg, var(--color-brand-100) 0%, var(--color-brand-100) 100%); }

  .wl-page-tag {
    background: var(--color-brand-600);
    color: #fff;
    box-shadow: 0 4px 10px rgba(31,69,245,0.3);
  }

  .wl-toast { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); border-radius: 12px; }

  /* Dùng khi chụp thumbnail: tắt hẳn mọi transition để dom-to-image-more
     không bao giờ bắt phải khung hình đang chuyển động dở dang. */
  .wl-no-transition, .wl-no-transition * { transition: none !important; }
`;

const CVBuilderPage = () => {
  const { id: routeCvId } = useParams();
  // Id của CV vừa được tạo ở lần lưu đầu (trang không đổi URL). Ghi ngay sau khi createCv thành công
  // để lỗi ở bước sau (đổi tên, ảnh thu nhỏ) không khiến lần lưu tiếp theo tạo thêm một CV mới.
  const [createdCvId, setCreatedCvId] = useState(null);
  // CV đã dùng để ứng tuyển: NTD đang xem đúng bản này, nên lưu thay đổi thành CV mới (backend chặn sửa, 409)
  const [usedInApplications, setUsedInApplications] = useState(false);
  // CV vừa tạo ở trang này (kể cả bản sao từ CV đã nộp đơn) được ưu tiên hơn id trên URL
  const cvId = createdCvId || routeCvId;
  // Khoá đồng bộ: setState không có hiệu lực ngay, bấm Lưu 2 lần liên tiếp vẫn lọt qua isSaving.
  const savingRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("layout");
  // Màn hình hẹp: bảng tuỳ chỉnh nằm đè lên trang CV nên lúc đầu đóng lại
  const [isPanelOpen, setIsPanelOpen] = useState(() => window.innerWidth >= 768);
  const [activeDragId, setActiveDragId] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);

  const [uiState, setUiState] = useState({
    isLoading: false,
    isSaving: false,
    isExtracting: false,
  });
  const [totalPages, setTotalPages] = useState(1);
  const paperRef = useRef(null);
  const cvUploadInputRef = useRef(null);
  // Thông báo "nội dung do máy đọc, hãy kiểm tra lại" sau khi nhập CV từ file; ẩn khi đóng hoặc lưu CV
  const [importNotice, setImportNotice] = useState(null);

  const [cvTitle, setCvTitle] = useState(tx("CV chưa có tên"));
  const [initialDataStr, setInitialDataStr] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    message: "",
    type: "success",
  });

  const defaultTemplateConfig = TEMPLATE_REGISTRY.simple.config;

  const [cvData, setCvData] = useState({
    settings: defaultTemplateConfig.defaultSettings,
    layout: defaultTemplateConfig.defaultLayout,
    data: defaultTemplateConfig.defaultData,
  });

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewPageCount, setPreviewPageCount] = useState(1);
  const previewContentRefs = useRef([]);

  useEffect(() => {
    if (!paperRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const height = entry.contentRect.height;
        const pages = Math.max(1, Math.ceil((height - 5) / CV_PAGE_HEIGHT_PX));
        setTotalPages(pages);
      }
    });
    observer.observe(paperRef.current);
    return () => observer.disconnect();
  }, [uiState.isLoading]);

  useEffect(() => {
    if (isPreviewOpen) setPreviewPageCount(totalPages);
  }, [isPreviewOpen, totalPages]);

  useLayoutEffect(() => {
    if (!isPreviewOpen) return;

    const raf = requestAnimationFrame(() => {
      let measuredHeight = 0;
      previewContentRefs.current.forEach((el, idx) => {
        if (!el) return;
        const { height } = applyCvPageBreaks(el, {
          pageHeight: CV_PAGE_HEIGHT_PX,
        });
        if (idx === 0) measuredHeight = height;
      });
      if (measuredHeight > 0) {
        const correctedCount = Math.max(
          1,
          Math.ceil(measuredHeight / CV_PAGE_HEIGHT_PX),
        );
        setPreviewPageCount((prev) =>
          prev === correctedCount ? prev : correctedCount,
        );
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [isPreviewOpen, cvData, previewPageCount]);

  useEffect(() => {
    // Chỉ tải theo id trên URL: CV vừa tạo ở trang này (createdCvId) đã có sẵn dữ liệu trên màn hình
    const fetchCvData = async () => {
      if (!routeCvId) {
        const prefillData = location.state?.prefillData;
        const prefillTemplate = location.state?.prefillTemplate || "simple";

        let initialCvData = {
          settings: defaultTemplateConfig.defaultSettings,
          layout: defaultTemplateConfig.defaultLayout,
          data: defaultTemplateConfig.defaultData,
        };

        if (prefillData) {
          const tplConfig =
            TEMPLATE_REGISTRY[prefillTemplate]?.config || defaultTemplateConfig;
          initialCvData = {
            settings: {
              ...tplConfig.defaultSettings,
              template: prefillTemplate,
            },
            layout: tplConfig.defaultLayout,
            // prefillData đã spread lên defaultData rỗng ở ProfileToCvPicker, nên merge
            // lại với defaultData THẬT của template đã chọn để không thiếu field nào
            // (vd sectionTitles, references...) mà prefillData không đụng tới.
            data: { ...tplConfig.defaultData, ...prefillData },
          };
          setCvData(initialCvData);
          // Nhập từ JSON của trình tạo CV khác: trang trước gửi kèm thông báo cần kiểm tra lại
          setImportNotice(location.state?.importNotice || null);
          // Xóa location.state để F5 lại trang không bị điền lại dữ liệu cũ ngoài ý muốn
          window.history.replaceState({}, document.title);
        }

        const initialStr = JSON.stringify({
          title: tx("CV chưa có tên"),
          data: initialCvData,
        });
        setInitialDataStr(initialStr);
        return;
      }

      const currentUser = authService.getCurrentUser();
      if (!currentUser?.userId) return;

      setUiState((prev) => ({ ...prev, isLoading: true }));
      try {
        const response = await candidateService.getCvDetail(
          currentUser.userId,
          routeCvId,
        );
        const fetchedCv = response.data;
        setUsedInApplications(!!fetchedCv?.usedInApplications);

        if (fetchedCv && fetchedCv.rawText) {
          const parsedData = JSON.parse(fetchedCv.rawText);
          const templateName = parsedData.settings?.template || "simple";
          const tplConfig =
            TEMPLATE_REGISTRY[templateName]?.config ||
            TEMPLATE_REGISTRY.simple.config;

          const loadedData = {
            settings: {
              ...tplConfig.defaultSettings,
              ...(parsedData.settings || {}),
            },
            layout: parsedData.layout || tplConfig.defaultLayout,
            data: {
              ...tplConfig.defaultData,
              ...(parsedData.data || parsedData),
            },
          };

          const actualTitle =
            fetchedCv.title ||
            fetchedCv.name ||
            fetchedCv.fileName ||
            "CV_Tu_Tao";

          setCvData(loadedData);
          setCvTitle(actualTitle);

          setInitialDataStr(
            JSON.stringify({ title: actualTitle, data: loadedData }),
          );
        }
      } catch (error) {
        console.error("Lỗi khi tải CV:", error);
        showToastMsg(tx("Không thể tải thông tin CV này."), "error");
      } finally {
        setUiState((prev) => ({ ...prev, isLoading: false }));
      }
    };
    fetchCvData();
  }, [routeCvId]);

  useEffect(() => {
    if (initialDataStr) {
      const currentDataStr = JSON.stringify({ title: cvTitle, data: cvData });
      setIsDirty(currentDataStr !== initialDataStr);
    }
  }, [cvTitle, cvData, initialDataStr]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue =
          tx("Bạn có thay đổi chưa lưu. Bạn có chắc chắn muốn thoát?");
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const showToastMsg = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(
      () => setToast({ visible: false, message: "", type: "success" }),
      3000,
    );
  };

  const handleUploadCvImage = async (file) => {
    const currentUser = authService.getCurrentUser();
    if (!currentUser?.userId) {
      showToastMsg(tx("Vui lòng đăng nhập để dùng tính năng này."), "error");
      return;
    }

    if (isDirty) {
      const confirmOverwrite = await confirmDialog({
        title: tx("Thay nội dung CV"),
        message: tx("Dữ liệu đọc từ file CV sẽ THAY THẾ toàn bộ nội dung đang chỉnh sửa. Tiếp tục?"),
        confirmText: tx("Tiếp tục"),
        danger: true,
      });
      if (!confirmOverwrite) return;
    }

    setUiState((prev) => ({ ...prev, isExtracting: true }));
    try {
      const apiResponse = await candidateService.extractCv(
        currentUser.userId,
        file,
      );
      const parsedCv = apiResponse.data; // bóc payload khỏi ApiResponse wrapper

      const prefillData = mapParsedCvToCvData(parsedCv);
      // Giữ các trường của mẫu đang dùng (sectionTitles, ảnh đại diện...) mà dữ liệu đọc được không có
      setCvData((prev) => ({
        ...prev,
        data: { ...prev.data, ...prefillData },
      }));
      setIsDirty(true);
      setImportNotice(buildParsedCvNotice(parsedCv));
      showToastMsg(tx("Đã điền dữ liệu từ CV, hãy kiểm tra lại."), "warning");
    } catch (error) {
      console.error("Lỗi khi trích xuất CV:", error);
      const message =
        error?.response?.data?.message ||
        tx("Không thể phân tích ảnh/CV này, vui lòng thử file khác.");
      showToastMsg(message, "error");
    } finally {
      setUiState((prev) => ({ ...prev, isExtracting: false }));
      if (cvUploadInputRef.current) cvUploadInputRef.current.value = "";
    }
  };

  const handleGoBack = async () => {
    if (isDirty) {
      const confirmLeave = await confirmDialog({
        title: tx("Thoát trình tạo CV"),
        message: tx("Bạn có thay đổi chưa lưu. Bạn có chắc chắn muốn thoát?"),
        confirmText: tx("Thoát"),
        danger: true,
      });
      if (!confirmLeave) return;
    }
    navigate("/candidate/cv-manager");
  };

  const handleSaveCv = async () => {
    if (savingRef.current) return;
    const currentUser = authService.getCurrentUser();
    if (!currentUser?.userId) {
      showToastMsg(tx("Vui lòng đăng nhập để lưu CV."), "error");
      return;
    }

    savingRef.current = true;
    setUiState((prev) => ({ ...prev, isSaving: true }));
    try {
      setSelectedSection(null);
      // Chờ bỏ viền chọn mục trước khi chụp ảnh thu nhỏ
      await new Promise((resolve) => setTimeout(resolve, 150));

      const payload = {
        title: cvTitle,
        rawText: JSON.stringify(cvData),
      };

      let savedCvId = usedInApplications ? null : cvId;

      if (savedCvId) {
        await candidateService.updateCv(currentUser.userId, savedCvId, payload);
      } else {
        const res = await candidateService.createCv(
          currentUser.userId,
          payload,
        );
        savedCvId = res.data.id;
        setCreatedCvId(savedCvId);
        setUsedInApplications(false);
      }

      await candidateService.renameCv(currentUser.userId, savedCvId, cvTitle);

      let thumbnailOk = true;
      try {
        const thumbnailFile = await captureCvThumbnailAsFile(
          paperRef.current,
          `cv_thumbnail_${savedCvId}.jpg`,
        );
        await candidateService.uploadCvThumbnail(
          currentUser.userId,
          savedCvId,
          thumbnailFile,
        );
      } catch (imageError) {
        thumbnailOk = false;
        console.error("Lỗi khi chụp ảnh CV:", imageError);
      }

      // PDF số giờ được backend-core tự render bất đồng bộ ngay sau khi
      // rawText được lưu (xem CvDigitalPdfExportRunnerImpl bên backend) —
      // không còn cần client tự tạo/upload PDF ở đây nữa.
      setInitialDataStr(JSON.stringify({ title: cvTitle, data: cvData }));
      setIsDirty(false);
      setImportNotice(null);

      if (thumbnailOk) {
        showToastMsg(tx("Lưu CV và tạo ảnh thu nhỏ thành công!"));
      } else {
        showToastMsg(tx("Đã lưu CV, nhưng không tạo được ảnh thu nhỏ."), "warning");
      }

      setTimeout(() => {
        navigate("/candidate/cv-manager");
      }, 500);
    } catch (error) {
      console.error("Lỗi khi kết nối với máy chủ:", error);
      showToastMsg(
        error?.response?.data?.message || tx("Đã xảy ra lỗi khi lưu CV. Vui lòng thử lại!"),
        "error",
      );
    } finally {
      savingRef.current = false;
      setUiState((prev) => ({ ...prev, isSaving: false }));
    }
  };

  const updateLayout = (newLayout) =>
    setCvData((prev) => ({ ...prev, layout: newLayout }));

  const handleSettingChange = (key, value) => {
    setCvData((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }));
  };

  const handleTemplateChange = (templateName) => {
    const entry = TEMPLATE_REGISTRY[templateName];
    if (!entry) return;

    setCvData((prev) => ({
      settings: {
        ...entry.config.defaultSettings,
        ...prev.settings,
        template: templateName,
      },
      layout: entry.config.defaultLayout,
      data: prev.data,
    }));
  };

  const getSectionSortIndex = (id) => {
    const currentTemplate = cvData.settings.template;
    const orderArray =
      TEMPLATE_REGISTRY[currentTemplate]?.config.sectionOrder ||
      TEMPLATE_REGISTRY.simple.config.sectionOrder;
    const idx = orderArray.indexOf(id);
    return idx === -1 ? 99 : idx;
  };

  const handleAddRow = () => {
    let newLayout = JSON.parse(JSON.stringify(cvData.layout));
    newLayout.activeRows.push({
      id: `row-${Date.now()}`,
      ratio: "10-0",
      leftItems: [],
      rightItems: [],
    });
    updateLayout(newLayout);
  };

  const handleDeleteRow = (rowId) => {
    let newLayout = JSON.parse(JSON.stringify(cvData.layout));
    const rowToDelete = newLayout.activeRows.find((r) => r.id === rowId);
    if (!rowToDelete) return;
    const itemsToRecover = [
      ...rowToDelete.leftItems,
      ...rowToDelete.rightItems,
    ];
    newLayout.unusedItems = [...newLayout.unusedItems, ...itemsToRecover];
    newLayout.unusedItems.sort(
      (a, b) => getSectionSortIndex(a) - getSectionSortIndex(b),
    );
    newLayout.activeRows = newLayout.activeRows.filter((r) => r.id !== rowId);
    updateLayout(newLayout);
  };

  const handleMoveRow = (index, direction) => {
    let newLayout = JSON.parse(JSON.stringify(cvData.layout));
    const rows = newLayout.activeRows;
    if (direction === "up" && index > 0)
      [rows[index - 1], rows[index]] = [rows[index], rows[index - 1]];
    else if (direction === "down" && index < rows.length - 1)
      [rows[index + 1], rows[index]] = [rows[index], rows[index + 1]];
    updateLayout(newLayout);
  };

  const handleFontChange = (font) => handleSettingChange("font", font);

  const handleColorChange = (primaryColor, accentColor) => {
    handleSettingChange("primaryColor", primaryColor);
    handleSettingChange("accentColor", accentColor);
  };

  const handleUpdateSectionData = (sectionId, updatedData) =>
    setCvData((prevCvData) => ({
      ...prevCvData,
      data: { ...prevCvData.data, [sectionId]: updatedData },
    }));

  const handleDragStart = (event) => setActiveDragId(event.active.id);

  const handleDragEnd = (event) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const getRawId = (str) => str.replace("item-", "").replace("unused-", "");
    const rawActiveId = getRawId(activeId);
    const rawOverId = getRawId(overId);

    let newLayout = JSON.parse(JSON.stringify(cvData.layout));

    let source = { type: null, list: null, index: -1, rowId: null, col: null };
    if (activeId.startsWith("unused-"))
      source = {
        type: "unused",
        list: newLayout.unusedItems,
        index: newLayout.unusedItems.indexOf(rawActiveId),
      };
    else
      newLayout.activeRows.forEach((row) => {
        if (row.leftItems.includes(rawActiveId))
          source = {
            type: "active",
            list: row.leftItems,
            index: row.leftItems.indexOf(rawActiveId),
            rowId: row.id,
            col: "left",
          };
        if (row.rightItems.includes(rawActiveId))
          source = {
            type: "active",
            list: row.rightItems,
            index: row.rightItems.indexOf(rawActiveId),
            rowId: row.id,
            col: "right",
          };
      });

    let dest = { type: null, list: null, index: -1, rowId: null, col: null };
    if (overId.startsWith("unused-") || overId === "unused-pool")
      dest = {
        type: "unused",
        list: newLayout.unusedItems,
        index:
          overId === "unused-pool"
            ? newLayout.unusedItems.length
            : newLayout.unusedItems.indexOf(rawOverId),
      };
    else if (overId.startsWith("droppable-")) {
      const parts = overId.split("-");
      const rId = `row-${parts[2]}`;
      const cId = parts[3];
      const row = newLayout.activeRows.find((r) => r.id === rId);
      dest = {
        type: "active",
        list: cId === "left" ? row.leftItems : row.rightItems,
        index: -1,
        rowId: rId,
        col: cId,
      };
    } else
      newLayout.activeRows.forEach((row) => {
        if (row.leftItems.includes(rawOverId))
          dest = {
            type: "active",
            list: row.leftItems,
            index: row.leftItems.indexOf(rawOverId),
            rowId: row.id,
            col: "left",
          };
        if (row.rightItems.includes(rawOverId))
          dest = {
            type: "active",
            list: row.rightItems,
            index: row.rightItems.indexOf(rawOverId),
            rowId: row.id,
            col: "right",
          };
      });

    if (!source.type || !dest.type) return;

    if (source.list === dest.list) {
      const updatedList = arrayMove(
        source.list,
        source.index,
        dest.index !== -1 ? dest.index : dest.list.length - 1,
      );
      if (source.type === "unused") newLayout.unusedItems = updatedList;
      else {
        const row = newLayout.activeRows.find((r) => r.id === source.rowId);
        if (source.col === "left") row.leftItems = updatedList;
        else row.rightItems = updatedList;
      }
      return updateLayout(newLayout);
    }

    if (
      source.type === "unused" &&
      rawActiveId === "customSection" &&
      dest.type === "active"
    ) {
      const newCustomId = `customSection_${Date.now()}`;
      if (dest.index === -1) dest.list.push(newCustomId);
      else dest.list.splice(dest.index, 0, newCustomId);
      return setCvData((prev) => ({
        ...prev,
        layout: newLayout,
        data: {
          ...prev.data,
          [newCustomId]: { title: tx("Thông tin thêm"), content: "" },
        },
      }));
    }

    const itemToMove = rawActiveId;
    source.list.splice(source.index, 1);

    if (dest.type === "unused" && itemToMove.startsWith("customSection_")) {
      return setCvData((prev) => {
        const newData = { ...prev.data };
        delete newData[itemToMove];
        return { ...prev, layout: newLayout, data: newData };
      });
    }

    if (dest.index === -1) dest.list.push(itemToMove);
    else dest.list.splice(dest.index, 0, itemToMove);

    newLayout.unusedItems.sort(
      (a, b) => getSectionSortIndex(a) - getSectionSortIndex(b),
    );
    updateLayout(newLayout);
  };

  const handleChangeRatio = (rowId, newRatio) => {
    let newLayout = JSON.parse(JSON.stringify(cvData.layout));
    newLayout.activeRows = newLayout.activeRows.map((row) => {
      if (row.id === rowId) {
        const oldIsOneCol = row.ratio === "10-0" || row.ratio === "100-0";
        const newIsOneCol = newRatio === "10-0" || newRatio === "100-0";
        let newLeft = [...row.leftItems];
        let newRight = [...row.rightItems];

        if (!oldIsOneCol && newIsOneCol) {
          newLeft = [...newLeft, ...newRight];
          newRight = [];
        } else if (oldIsOneCol && !newIsOneCol) {
          const mid = Math.ceil(newLeft.length / 2);
          newRight = newLeft.splice(mid);
        }
        return {
          ...row,
          ratio: newRatio,
          leftItems: newLeft,
          rightItems: newRight,
        };
      }
      return row;
    });
    updateLayout(newLayout);
  };

  const SelectedTemplate =
    TEMPLATE_REGISTRY[cvData.settings.template]?.component ?? SimpleTemplate;

  const renderDragOverlay = () => {
    if (!activeDragId) return null;
    const rawId = activeDragId.replace("item-", "").replace("unused-", "");
    return (
      <DraggableItem
        id="overlay"
        itemId={rawId}
        primaryColor={cvData.settings.primaryColor}
        isOverlay={true}
      />
    );
  };

  if (uiState.isLoading) {
    return (
      <>
        <style>{wlBuilderStyles}</style>
        <div className="wl-builder wl-builder-root flex h-screen items-center justify-center gap-3">
          <Loader className="w-8 h-8 text-brand-600 animate-spin" />
          <span className="text-slate-600 font-medium">
            {tx("Đang tải CV của bạn...")}
          </span>
        </div>
      </>
    );
  }

  return (
    <div className="wl-builder wl-builder-root flex flex-col h-screen">
      <style>{wlBuilderStyles}</style>
      {toast.visible && (
        <div
          className={`wl-toast fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 shadow-lg text-white transition-opacity duration-300 ${
            toast.type === "error"
              ? "bg-red-500/95"
              : toast.type === "warning"
                ? "bg-amber-500/95"
                : "bg-emerald-600"
          }`}
        >
          {toast.type === "success" && <CheckCircle2 size={20} />}
          <span className="font-medium text-sm">{toast.message}</span>
        </div>
      )}

      <header className="wl-builder-header h-14 flex items-center justify-between gap-2 px-2 sm:px-4 shadow-sm z-20">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
          <button
            onClick={handleGoBack}
            className="wl-back-btn flex shrink-0 items-center justify-center w-9 h-9 rounded-full"
            title={tx("Quay lại danh sách CV")}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="hidden h-6 w-px bg-slate-200 sm:block"></div>
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <input
              type="text"
              value={cvTitle}
              onChange={(e) => setCvTitle(e.target.value)}
              className="wl-title-input font-bold text-lg bg-transparent px-1 py-1 w-64 min-w-0 shrink"
              placeholder={tx("Nhập tên CV...")}
              title={tx("Nhấn để đổi tên CV")}
            />
            {isDirty && (
              <span className="wl-dirty-badge hidden shrink-0 whitespace-nowrap text-xs font-medium italic px-2 py-1 rounded-full lg:inline">
                {tx("*Chưa lưu")}
              </span>
            )}
          </div>
        </div>

        {/* Màn hình hẹp chỉ hiện biểu tượng cho hai nút phụ để nút Lưu luôn nằm trong màn hình */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Đọc CV có sẵn (PDF hoặc ảnh) bằng backend-ml rồi điền vào trình tạo CV để người dùng sửa lại */}
          <input
            ref={cvUploadInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadCvImage(file);
            }}
          />
          <button
            onClick={() => cvUploadInputRef.current?.click()}
            disabled={uiState.isExtracting}
            title={tx("Đọc CV có sẵn (PDF hoặc ảnh) và điền vào mẫu này")}
            aria-label={tx("Nhập từ CV có sẵn")}
            className="flex items-center gap-2 px-2.5 py-2 lg:px-4 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {uiState.isExtracting ? (
              <Loader size={18} className="animate-spin" />
            ) : (
              <FileUp size={18} />
            )}
            <span className="hidden lg:inline">{uiState.isExtracting ? tx("Đang đọc CV...") : tx("Nhập từ CV có sẵn")}</span>
          </button>

          <button
            onClick={() => setIsPreviewOpen(true)}
            aria-label={tx("Xem trước")}
            className="flex items-center gap-2 px-2.5 py-2 lg:px-4 text-brand-600 bg-brand-50 hover:bg-brand-100 rounded-lg text-sm font-semibold transition-colors"
          >
            <Eye size={18} />
            <span className="hidden lg:inline">{tx("Xem trước")}</span>
          </button>

          <button
            onClick={handleSaveCv}
            disabled={uiState.isSaving || (!isDirty && !!cvId)}
            className="wl-save-btn whitespace-nowrap px-3 py-2 sm:px-5 rounded-lg text-sm font-semibold flex items-center gap-2"
          >
            {uiState.isSaving && <Loader className="w-4 h-4 animate-spin" />}
            {uiState.isSaving
              ? tx("Đang lưu...")
              : // CV chưa có cvId nghĩa là CHƯA từng được lưu lên server dù local
                // state trùng với baseline khởi tạo (isDirty=false) — không được
                // hiển thị "Đã lưu" trong trường hợp này, kẻo gây hiểu lầm là đã
                // lưu thành công. Chỉ coi là "Đã lưu" khi CV đã có cvId (tức đã lưu
                // ít nhất 1 lần) và hiện không còn thay đổi nào chưa lưu.
                isDirty || !cvId
                ? (usedInApplications ? tx("Lưu thành CV mới") : tx("Lưu thay đổi"))
                : tx("Đã lưu")}
          </button>
        </div>
      </header>

      <ImportNoticeBanner notice={importNotice} onClose={() => setImportNotice(null)} />
      {usedInApplications && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          {tx("CV này đã được dùng để ứng tuyển, nhà tuyển dụng đang xem đúng bản đã nộp. Thay đổi của bạn sẽ được lưu thành một CV mới.")}
        </div>
      )}

      <div className="flex flex-1 overflow-hidden relative">
        <div className="wl-sidebar w-[72px] shrink-0 md:w-[150px] z-20 shadow-sm flex flex-col items-center py-4 gap-3">
          <button
            onClick={() => {
              setActiveTab("design");
              setIsPanelOpen(true);
            }}
            className={`wl-tab-btn p-3 rounded-lg flex flex-col items-center w-16 md:w-[110px] ${activeTab === "design" && isPanelOpen ? "active" : ""}`}
          >
            <span className="wl-tab-dot" />
            <Palette size={20} />
            <span className="text-[10px] mt-1 font-medium text-center">
              {tx("Thiết kế")}
            </span>
          </button>
          <button
            onClick={() => {
              setActiveTab("layout");
              setIsPanelOpen(true);
            }}
            className={`wl-tab-btn p-3 rounded-lg flex flex-col items-center w-16 md:w-[110px] ${activeTab === "layout" && isPanelOpen ? "active" : ""}`}
          >
            <span className="wl-tab-dot" />
            <LayoutList size={20} />
            <span className="text-[10px] mt-1 font-medium">{tx("Bố cục")}</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("template");
              setIsPanelOpen(true);
            }}
            className={`wl-tab-btn p-3 rounded-lg flex flex-col items-center w-16 md:w-[110px] ${activeTab === "template" && isPanelOpen ? "active" : ""}`}
          >
            <span className="wl-tab-dot" />
            <LayoutTemplate size={20} />
            <span className="text-[10px] mt-1 font-medium text-center">
              {tx("Mẫu CV")}
            </span>
          </button>
        </div>

        <DndContext
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <TabPanel
            activeTab={activeTab}
            isPanelOpen={isPanelOpen}
            setIsPanelOpen={setIsPanelOpen}
            cvData={cvData}
            setCvData={setCvData}
            handleFontChange={handleFontChange}
            handleColorChange={handleColorChange}
            handleTemplateChange={handleTemplateChange}
            handleDragEnd={handleDragEnd}
            handleChangeRatio={handleChangeRatio}
            handleAddRow={handleAddRow}
            handleDeleteRow={handleDeleteRow}
            handleMoveRow={handleMoveRow}
            handleSettingChange={handleSettingChange}
            selectedSection={selectedSection}
          />
          <DragOverlay>{renderDragOverlay()}</DragOverlay>
        </DndContext>

        <div
          className="wl-canvas min-w-0 flex-1 overflow-auto relative flex justify-center py-10 transition-all"
          // "safe": trang CV rộng hơn màn hình thì bắt đầu từ mép trái, không thì phần bên trái không cuộn tới được
          style={{ marginLeft: isPanelOpen ? "10px" : "0", justifyContent: "safe center" }}
          onClick={() => {
            setSelectedSection(null);
          }}
        >
          <div
            ref={paperRef}
            className="cv-paper-root h-fit bg-surface shadow-xl relative rounded-sm"
            style={{
              width: `${CV_PAGE_WIDTH_PX}px`,
              minHeight: `${CV_PAGE_HEIGHT_PX}px`,
              backgroundImage: `repeating-linear-gradient(to bottom, transparent, transparent ${CV_PAGE_HEIGHT_PX - 1}px, #2563EB ${CV_PAGE_HEIGHT_PX - 1}px, #2563EB ${CV_PAGE_HEIGHT_PX + 1}px)`,
              backgroundSize: `100% ${CV_PAGE_HEIGHT_PX}px`,
            }}
          >
            {totalPages > 1 &&
              Array.from({ length: totalPages - 1 }).map((_, i) => {
                const pageIndex = i + 1;
                return (
                  <div
                    key={pageIndex}
                    className="wl-page-tag absolute left-[-55px] text-[10px] px-2 py-1 rounded shadow-sm z-50 font-medium"
                    style={{
                      top: `${pageIndex * CV_PAGE_HEIGHT_PX}px`,
                      transform: "translateY(-50%)",
                    }}
                  >
                    Trang {pageIndex + 1}
                  </div>
                );
              })}

            <SelectedTemplate
              cvData={cvData}
              selectedSection={selectedSection}
              onUpdateSectionData={handleUpdateSectionData}
              onSectionClick={(id) => {
                setSelectedSection(id);
                setActiveTab("design");
                setIsPanelOpen(true);
              }}
            />
          </div>
        </div>
      </div>
      <Modal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title={tx("Bản xem trước CV")}
      >
        <div
          className="bg-slate-200 overflow-y-auto flex flex-col items-center gap-8 p-4 sm:p-8"
          style={{
            maxHeight: "85vh",
            width: "100%",
            minWidth: "min(850px, 95vw)",
          }}
        >
          {Array.from({ length: previewPageCount }).map((_, pageIndex) => (
            <div
              key={pageIndex}
              className="relative bg-surface shadow-2xl rounded-sm overflow-hidden shrink-0"
              style={{
                width: `${CV_PAGE_WIDTH_PX}px`,
                maxWidth: "100%",
                height: `${CV_PAGE_HEIGHT_PX}px`,
              }}
            >
              <div
                ref={(el) => {
                  previewContentRefs.current[pageIndex] = el;
                }}
                className="absolute top-0 left-0 w-full pointer-events-none select-none"
                style={{
                  transform: `translateY(-${pageIndex * CV_PAGE_HEIGHT_PX}px)`,
                }}
              >
                <SelectedTemplate
                  cvData={cvData}
                  selectedSection={null}
                  onSectionClick={() => {}}
                  onUpdateSectionData={() => {}}
                />
              </div>

              <span className="absolute bottom-2 right-3 text-[11px] text-slate-400 font-medium bg-surface/80 px-1.5 py-0.5 rounded">
                Trang {pageIndex + 1}/{previewPageCount}
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default CVBuilderPage;
