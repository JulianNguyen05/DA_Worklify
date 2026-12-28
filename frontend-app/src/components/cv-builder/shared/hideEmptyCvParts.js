/**
 * Ẩn những chỗ ứng viên để trống trước khi xuất PDF hoặc chụp ảnh xem trước. Trong trình tạo CV
 * các ô này hiện chữ gợi ý ("Thời gian...", "Mô tả chi tiết...") để người dùng biết chỗ gõ; nhà
 * tuyển dụng thì không được thấy.
 *
 * Mọi ô sửa được đều có data-placeholder, nên làm trên DOM một lần là đúng cho mọi mẫu CV:
 *  - ô trống: ẩn ô đó;
 *  - dòng liên hệ thiếu giá trị (chỉ còn nhãn "Số điện thoại:"): ẩn cả dòng và dấu ngăn cách thừa;
 *  - mục trống trong danh sách: ẩn cả mục;
 *  - phần chỉ có tiêu đề: ẩn cả phần (gồm nút "Thêm mục mới").
 *
 * @returns {{ restore: () => void }} trả lại như cũ (dùng khi chụp từ trang đang sửa)
 */
const FIELD = '[data-placeholder]';

const isFilled = (field) => field.textContent.trim() !== '' || !!field.querySelector('img');

export const hideEmptyCvParts = (root) => {
  const changed = [];
  const hide = (el) => {
    if (!el || el.style.display === 'none') return;
    changed.push([el, el.style.display]);
    el.style.display = 'none';
  };
  if (!root) return { restore: () => {} };

  root.querySelectorAll(FIELD).forEach((field) => { if (!isFilled(field)) hide(field); });

  root.querySelectorAll('[class~="group/item"]').forEach((row) => {
    const fields = [...row.querySelectorAll(FIELD)];
    if (fields.length === 0) return;
    const isContact = row.hasAttribute('data-cv-contact');
    if (isContact ? !isFilled(fields[fields.length - 1]) : !fields.some(isFilled)) hide(row);
  });

  // Dấu "•" / "·" chỉ giữ khi hai bên đều còn dòng liên hệ
  root.querySelectorAll('[data-cv-contact-separator]').forEach((separator) => {
    let next = separator.nextElementSibling;
    while (next && (next.style.display === 'none' || !next.hasAttribute('data-cv-contact'))) next = next.nextElementSibling;
    if (separator.previousElementSibling?.style.display === 'none' || !next) hide(separator);
  });

  root.querySelectorAll('.cv-section').forEach((section) => {
    const fields = [...section.querySelectorAll(FIELD)];
    if (fields.length === 0) return; // ảnh đại diện
    const rowHidden = (field) => field.closest('[class~="group/item"]')?.style.display === 'none';
    if (!fields.some((field) => field.tagName !== 'H3' && isFilled(field) && !rowHidden(field))) hide(section);
  });

  return { restore: () => changed.forEach(([el, display]) => { el.style.display = display; }) };
};
