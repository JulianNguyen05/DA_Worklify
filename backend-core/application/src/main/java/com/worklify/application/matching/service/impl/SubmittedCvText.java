package com.worklify.application.matching.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Đọc nội dung CV tạo trên Worklify (cột cv_data, dạng {settings, layout, data}) thành văn bản và danh sách
 * kỹ năng để AI xếp hạng chấm đúng CV ứng viên đã nộp, không phải hồ sơ online có thể đã sửa sau khi nộp.
 * Chỉ đọc các mục đang hiển thị trên CV (layout.activeRows); không đọc được thì trả rỗng để dùng hồ sơ online.
 */
final class SubmittedCvText {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    /** Văn bản CV và kỹ năng đọc được. */
    record Content(String fullName, String text, List<String> skills) {
    }

    private SubmittedCvText() {
    }

    static Optional<Content> read(String cvData) {
        if (cvData == null || cvData.isBlank()) {
            return Optional.empty();
        }
        JsonNode root;
        try {
            root = MAPPER.readTree(cvData);
        } catch (Exception e) {
            return Optional.empty();
        }
        JsonNode data = root == null ? null : root.path("data");
        if (data == null || !data.isObject()) {
            return Optional.empty();
        }
        Set<String> visible = visibleSections(root.path("layout"));

        List<String> lines = new ArrayList<>();
        String fullName = text(data.path("personalInfo").path("fullName"));
        add(lines, text(data.path("personalInfo").path("jobTitle")));
        if (shows(visible, "objective")) {
            for (JsonNode o : data.path("objective")) add(lines, text(o.path("description")));
        }
        List<String> skills = new ArrayList<>();
        if (shows(visible, "skills")) {
            Set<String> unique = new LinkedHashSet<>();
            for (JsonNode s : data.path("skills")) {
                String name = text(s.path("name"));
                if (!name.isEmpty()) unique.add(name);
            }
            skills.addAll(unique);
            if (!skills.isEmpty()) lines.add("Kỹ năng: " + String.join(", ", skills));
        }
        if (shows(visible, "experience")) {
            for (JsonNode e : data.path("experience")) {
                add(lines, labeled(join(text(e.path("role")), text(e.path("company"))), text(e.path("description"))));
            }
        }
        if (shows(visible, "projects")) {
            for (JsonNode p : data.path("projects")) {
                String head = join(text(p.path("name")), text(p.path("role")));
                add(lines, labeled(head.isEmpty() ? "" : "Dự án " + head, text(p.path("description"))));
            }
        }
        if (shows(visible, "education")) {
            for (JsonNode ed : data.path("education")) {
                add(lines, join(text(ed.path("description")), text(ed.path("major")), text(ed.path("school"))));
            }
        }
        for (String section : List.of("certifications", "activities", "awards")) {
            if (!shows(visible, section)) continue;
            for (JsonNode item : data.path(section)) {
                add(lines, join(text(item.path("name")), text(item.path("title")), text(item.path("description"))));
            }
        }

        String text = String.join("\n", lines).trim();
        if (text.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new Content(fullName, text, skills));
    }

    /** Các mục đang nằm trên CV; layout thiếu thì coi như mục nào cũng hiển thị. */
    private static Set<String> visibleSections(JsonNode layout) {
        JsonNode rows = layout.path("activeRows");
        if (!rows.isArray() || rows.isEmpty()) {
            return null;
        }
        Set<String> visible = new LinkedHashSet<>();
        for (JsonNode row : rows) {
            for (JsonNode item : row.path("leftItems")) visible.add(item.asText());
            for (JsonNode item : row.path("rightItems")) visible.add(item.asText());
        }
        return visible;
    }

    private static boolean shows(Set<String> visible, String section) {
        return visible == null || visible.contains(section);
    }

    /** Chuỗi của node, bỏ thẻ HTML do trình soạn thảo CV sinh ra. */
    private static String text(JsonNode node) {
        if (node == null || !node.isTextual()) {
            return "";
        }
        return node.asText()
                .replaceAll("(?i)<br\\s*/?>|</p>|</li>", "\n")
                .replaceAll("<[^>]*>", " ")
                .replace("&nbsp;", " ")
                .replace("\\n", "\n")
                .replaceAll("[ \\t]+", " ")
                .trim();
    }

    private static String join(String... parts) {
        List<String> kept = new ArrayList<>();
        for (String p : parts) {
            if (p != null && !p.isBlank()) kept.add(p.trim());
        }
        return String.join(" - ", kept);
    }

    /** "tiêu đề: nội dung", bỏ phần trống. */
    private static String labeled(String head, String body) {
        if (head.isEmpty()) return body;
        if (body.isEmpty()) return head;
        return head + ": " + body;
    }

    private static void add(List<String> lines, String line) {
        if (line != null && !line.isBlank()) {
            lines.add(line.trim());
        }
    }
}
