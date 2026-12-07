import React, { useState } from "react";
import Button from "../../../components/common/Button";
import Input from "../../../components/common/Input";
import Toast from "../../../components/common/Toast";
import { tx } from "@/i18n";

export default function CategoryManagementPage() {
  const [activeTab, setActiveTab] = useState("skills");
  const [newItemName, setNewItemName] = useState("");
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });

  // Dữ liệu giả lập
  const [categories, setCategories] = useState({
    skills: [
      { id: 1, name: "ReactJS" },
      { id: 2, name: "Spring Boot" },
    ],
    industries: [
      { id: 1, name: tx("Phần mềm") },
      { id: 2, name: tx("Tài chính") },
    ],
  });

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    // Giả lập lưu API thành công
    const newItem = { id: Date.now(), name: newItemName };
    setCategories({
      ...categories,
      [activeTab]: [...categories[activeTab], newItem],
    });
    setNewItemName("");
    setStatusMsg({
      type: "success",
      message: tx("Đã thêm danh mục mới thành công."),
    });
  };

  const handleDeleteItem = (id) => {
    if (
      !window.confirm(
        tx("Xóa danh mục này có thể ảnh hưởng đến dữ liệu tìm kiếm. Bạn có chắc không?"),
      )
    )
      return;

    setCategories({
      ...categories,
      [activeTab]: categories[activeTab].filter((item) => item.id !== id),
    });
    setStatusMsg({ type: "success", message: tx("Đã xóa danh mục.") });
  };

  return (
    <div className="card p-6">
      <h2 className="text-xl font-bold text-slate-800 mb-6">
        {tx("Quản lý Danh mục Hệ thống")}
      </h2>

      {statusMsg.type && (
        <div className="mb-4">
          <Toast type={statusMsg.type} message={statusMsg.message} />
        </div>
      )}

      {/* Tabs Menu */}
      <div className="flex gap-4 border-b border-slate-200 mb-6 pb-2">
        <button
          className={`font-medium text-sm ${activeTab === "skills" ? "text-brand-600 border-b-2 border-brand-600" : "text-slate-500 hover:text-slate-700"}`}
          onClick={() => setActiveTab("skills")}
        >
          {tx("Danh sách Kỹ năng (Skills)")}
        </button>
        <button
          className={`font-medium text-sm ${activeTab === "industries" ? "text-brand-600 border-b-2 border-brand-600" : "text-slate-500 hover:text-slate-700"}`}
          onClick={() => setActiveTab("industries")}
        >
          {tx("Ngành nghề")}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Thêm Mới */}
        <div className="lg:col-span-1 bg-slate-50 p-4 rounded-md border border-slate-100 h-fit">
          <h3 className="font-semibold text-slate-700 mb-4">{tx("Thêm mục mới")}</h3>
          <form onSubmit={handleAddItem} className="flex flex-col gap-3">
            <Input
              label={tx("Tên {{v0}}", { v0: activeTab === "skills" ? tx("Kỹ năng") : tx("Ngành nghề") })}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder={tx("Nhập tên...")}
              required
            />
            <Button type="submit" className="w-full">
              {tx("Thêm mới")}
            </Button>
          </form>
        </div>

        {/* Danh sách */}
        <div className="lg:col-span-2">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-3 font-medium text-slate-600 w-16">ID</th>
                <th className="p-3 font-medium text-slate-600">{tx("Tên danh mục")}</th>
                <th className="p-3 font-medium text-slate-600 text-right">
                  {tx("Hành động")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories[activeTab].map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="p-3 text-slate-500">{item.id}</td>
                  <td className="p-3 font-medium text-slate-800">{item.name}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-red-500 hover:text-red-700 font-medium text-xs"
                    >
                      {tx("Xóa")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
