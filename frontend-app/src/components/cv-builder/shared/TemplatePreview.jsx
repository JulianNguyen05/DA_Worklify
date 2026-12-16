// src/components/cv-builder/shared/TemplatePreview.jsx
import React, { useLayoutEffect, useRef, useState } from "react";
import { CV_PAGE_WIDTH_PX, CV_PAGE_HEIGHT_PX } from "../templates/cvTemplateCore";
import { SAMPLE_CV_DATA } from "./sampleCvData";

const NOOP = () => {};

/**
 * Ảnh xem trước một mẫu CV: vẽ chính component template (giống CV Builder và trang in PDF) với dữ liệu
 * mẫu, thu nhỏ vừa khung chứa. Không cần file ảnh tĩnh, và luôn khớp với giao diện thật của mẫu.
 *
 * @param {{ component: React.ComponentType, config: object, color?: string }} props
 *        component/config: lấy từ TEMPLATE_REGISTRY (vd SimpleTemplate + SIMPLE_TEMPLATE_CONFIG)
 */
export default function TemplatePreview({ component: Template, config, color }) {
  const boxRef = useRef(null);
  const [scale, setScale] = useState(0);

  // Tỉ lệ thu nhỏ = bề rộng khung / bề rộng trang A4 (794px); cập nhật khi khung đổi kích thước
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const update = () => setScale(box.clientWidth / CV_PAGE_WIDTH_PX);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const cvData = {
    settings: { ...config.defaultSettings, ...(color ? { primaryColor: color } : {}) },
    layout: config.defaultLayout,
    data: { ...config.defaultData, ...SAMPLE_CV_DATA },
  };

  return (
    <div ref={boxRef} className="theme-light relative w-full h-full overflow-hidden bg-surface" aria-hidden="true">
      {scale > 0 && (
        <div
          // inert + pointer-events-none: template có ô contentEditable, ở đây chỉ để xem
          inert=""
          className="pointer-events-none select-none origin-top-left absolute top-0 left-0"
          style={{
            width: `${CV_PAGE_WIDTH_PX}px`,
            minHeight: `${CV_PAGE_HEIGHT_PX}px`,
            transform: `scale(${scale})`,
          }}
        >
          <Template
            cvData={cvData}
            selectedSection={null}
            onSectionClick={NOOP}
            onUpdateSectionData={NOOP}
          />
        </div>
      )}
    </div>
  );
}
