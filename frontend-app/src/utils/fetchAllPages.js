/**
 * Gọi lần lượt các trang của một API phân trang (PageResponse: content, totalPages) cho tới hết,
 * gộp content lại. Dùng cho danh sách ngắn cần lọc/thống kê ở client (vd đơn ứng tuyển của ứng viên).
 *
 * fetchPage(page, size) trả về PageResponse (page bắt đầu từ 0). maxPages chặn vòng lặp vô hạn
 * nếu backend trả totalPages sai.
 */
export async function fetchAllPages(fetchPage, { size = 100, maxPages = 50 } = {}) {
  const all = [];
  for (let page = 0; page < maxPages; page += 1) {
    const res = await fetchPage(page, size);
    const content = Array.isArray(res?.content) ? res.content : [];
    all.push(...content);
    const totalPages = Number(res?.totalPages) || 0;
    if (content.length === 0 || page + 1 >= totalPages) break;
  }
  return all;
}

export default fetchAllPages;
