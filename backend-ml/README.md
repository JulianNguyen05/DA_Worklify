# Worklify ML Service (backend-ml)

Dịch vụ FastAPI chạy các model AI cho Worklify. Chỉ backend-core gọi vào service này
(xác thực bằng header `X-Internal-Api-Key`); service không kết nối thẳng vào database.

```
Frontend ──► backend-core (Spring, :8080) ──HTTP──► backend-ml (FastAPI, :8000)
```

## Endpoint

| Method | Path | Mô tả |
|---|---|---|
| GET | `/health` | Trạng thái và model đang dùng |
| POST | `/scoring/cv-jd` | Chấm điểm mức độ phù hợp CV–JD (cần API key) |
| POST | `/scoring/cv-jd/batch` | Chấm nhiều CV với cùng một JD, JD chỉ embed một lần (cần API key) |
| POST | `/scoring/skill-map` | Chấm một CV với nhiều JD, kèm từng yêu cầu kỹ năng đã đạt hay chưa (cần API key) |
| POST | `/agent/cv-advice` | Agent gợi ý viết lại CV cho sát JD, dùng LLM qua Ollama (cần API key) |
| POST | `/agent/chat/analyze` | Chatbot bước 1: đọc ý định và bộ lọc tìm việc từ câu hỏi, theo luật, không gọi LLM (cần API key) |
| POST | `/agent/chat/reply` | Chatbot bước 2: LLM viết câu trả lời, trả về dần dạng NDJSON (cần API key) |
| POST | `/parser/extract` | Đọc CV từ file PDF hoặc ảnh, trả dữ liệu có cấu trúc để điền vào CV Builder (cần API key) |
| POST | `/parser/extract-jd` | Đọc mô tả công việc từ chữ (`text`) hoặc file Word/PDF/ảnh (`file`) để điền sẵn form đăng tin (cần API key) |

Tài liệu tương tác: http://localhost:8000/docs

Ví dụ `POST /scoring/cv-jd`:

```json
{
  "cv": { "text": "Backend 3 năm Java, Spring Boot...", "skills": ["Docker"], "yearsOfExperience": 3 },
  "jd": { "text": "Tuyển Java Developer, tối thiểu 2 năm kinh nghiệm..." }
}
```

Kết quả gồm điểm tổng (0–100), điểm thành phần (`semantic`, `skills`, `experience`),
kỹ năng khớp/còn thiếu và câu giải thích. Cách tính nằm trong `app/services/scorer.py`.

Kỹ năng nối bằng "hoặc" / "or" / "/" (vd "MySQL hoặc PostgreSQL", "Vue/React") được tính là **một** yêu cầu, ứng viên
chỉ cần có một trong số đó; khi thiếu, `missingSkills` ghi "MySQL hoặc PostgreSQL". Dấu phẩy vẫn là các yêu cầu riêng
(`find_skill_groups` trong `app/services/skills.py`).

## Agent gợi ý sửa CV (`/agent/cv-advice`)

Code: `app/services/cv_advisor.py`. Quy trình:

1. **Đánh giá**: chấm hồ sơ hiện tại bằng scorer (điểm, kỹ năng khớp/thiếu).
2. **Đề xuất**: LLM viết lại phần giới thiệu, mô tả kinh nghiệm/dự án theo từng ý (giữ đủ số ý và thứ tự).
   Prompt liệt kê rõ kỹ năng được phép nhắc tới, kỹ năng bị cấm (ứng viên chưa có), kèm một ví dụ mẫu.
3. **Tự sửa**: gợi ý có thông tin bịa thì cắt câu chứa thông tin đó (tối đa 1/3 số câu; nếu LLM viết lại
   đúng 1-1 theo dòng thì thay dòng bịa bằng dòng gốc). "Bịa" gồm: kỹ năng ứng viên không có, cụm từ chép từ JD mà
   hồ sơ không có (vd "hệ thống thanh toán"; từ chuyên môn chung như "tối ưu hiệu năng", "REST API" vẫn được dùng),
   con số hồ sơ không có. Gợi ý làm mất ý chính (giữ < 40% từ ngữ nội dung của bản gốc) hoặc cắt không được thì gửi lại LLM kèm
   phản hồi cụ thể, tối đa 1 lần.
4. **Kiểm chứng**: chấm lại hồ sơ với từng gợi ý, loại gợi ý làm điểm giảm; tính điểm dự kiến.

**LLM**: chạy trên máy bằng Ollama (mặc định `qwen2.5:3b`), dữ liệu hồ sơ không rời khỏi máy. Code: `app/services/llm.py`.

Hạn chế: bộ lọc dựa trên từ ngữ, nên không bắt được chi tiết bịa mà cả hồ sơ lẫn JD đều không có (vd tự nghĩ ra
"hệ thống CRM"), và không hiểu đồng nghĩa. Giao diện vẫn yêu cầu ứng viên đọc kỹ trước khi áp dụng. Model 3B hay bị
bộ lọc cắt/viết lại (thể hiện ở `discardedSuggestions` và log `tự thêm thông tin`); `qwen2.5:7b` (khoảng 4,7GB) ít bị
hơn nhưng chậm gấp đôi trên CPU — đổi bằng `OLLAMA_MODEL` trong `.env`.

## Chatbot (`/agent/chat/*`)

Code: `app/services/chat_agent.py`. backend-core gọi hai bước cho mỗi câu hỏi:

1. **`/agent/chat/analyze`** (nhanh, không dùng LLM): đọc ý định `GUIDE` (hỏi cách dùng web), `JOB_SEARCH` (tìm việc)
   hoặc `PROFILE_MATCH` (ứng viên xin việc hợp hồ sơ) và bộ lọc: từ khoá (chức danh trong `JOB_TITLES` + kỹ năng theo
   danh mục), địa điểm, hình thức, lương (triệu). So khớp trên chữ đã bỏ dấu nên gõ không dấu vẫn nhận ra.
   backend-core tự tra tin thật theo bộ lọc này, nên LLM không tự nghĩ ra tin tuyển dụng.
2. **`/agent/chat/reply`**: prompt gồm tối đa 3 mục kiến thức khớp câu hỏi nhất trong `app/knowledge/worklify_guide.md`
   (theo vai trò), danh sách tin backend-core đã tra, tóm tắt hồ sơ (nếu có) và 6 lượt hội thoại gần nhất.
   Ollama chạy `stream: true`; mỗi dòng trả về là `{"delta": "..."}`, kết thúc bằng `{"done": true}`, lỗi giữa chừng
   là `{"error": "..."}`. Ollama chưa chạy / thiếu model thì trả 503 ngay (trước khi stream).

Sửa tính năng trên web thì cập nhật mục tương ứng trong `worklify_guide.md` (mỗi mục `## [all|candidate|employer] Tiêu đề`).

## Đọc JD (`/parser/extract-jd`)

Gửi multipart với `text` hoặc `file` (.docx, PDF, PNG, JPG, WEBP, tối đa 10MB). `app/services/jd_parser.py` nhận nhãn
("Mức lương: ...") và tiêu đề mục ("Yêu cầu ứng viên"), trả tiêu đề, địa điểm, hình thức, lĩnh vực, lương (triệu đồng/tháng),
hạn nộp, mô tả, yêu cầu và danh sách cảnh báo. Trường không đọc được để trống, không đoán.

JD không có tiêu đề mục thì hỏi LLM mỗi mục bắt đầu ở dòng số mấy; LLM chỉ trả số dòng nên không thêm được nội dung.
Ollama tắt thì giữ kết quả bộ luật kèm cảnh báo. File Word cũ (.doc) không hỗ trợ.

## Đọc CV từ file (`/parser/extract`)

Code: `app/services/cv_parser.py` (bộ luật) và `app/services/cv_llm_extractor.py` (LLM). Nhận multipart `file`
(PDF hoặc PNG/JPG/WEBP, tối đa 10MB) và tham số `llm` = `auto` (mặc định) | `on` | `off`:

1. **Lấy chữ**: PDF có lớp chữ đọc thẳng bằng pypdfium2; PDF scan và ảnh dùng OCR Tesseract (`vie+eng`,
   Dockerfile đã cài sẵn). Chạy ngoài Docker thì phải tự cài Tesseract + gói tiếng Việt, nếu không ảnh trả 503.
2. **Tách cấu trúc bằng luật** (nhanh, không cần AI): email, số điện thoại, LinkedIn/GitHub/website, ngày sinh,
   giới tính (regex); họ tên (dòng trông như tên người, ưu tiên họ phổ biến vì CV hai cột đưa tên xuống giữa văn
   bản) và chức danh ngay dưới tên; địa chỉ (có nhãn, hoặc cụm có tên tỉnh/thành, quận/huyện ở phần đầu / mục liên
   hệ, bỏ qua tên trường và công ty); các mục theo tiêu đề (so không dấu vì OCR hay sai dấu): giới thiệu, kinh
   nghiệm, học vấn (kèm GPA), kỹ năng, ngoại ngữ, chứng chỉ, dự án, hoạt động, giải thưởng, sở thích. Mỗi kinh
   nghiệm / học vấn / dự án / hoạt động bắt đầu ở dòng có khoảng thời gian ("01/2022 - Hiện tại"), tiêu đề nằm ở
   dòng riêng phía trên cũng được nhận; `description` chỉ giữ các dòng mô tả sau phần tiêu đề. Kỹ năng theo danh
   mục kỹ năng của scorer.
3. **LLM (tuỳ chọn)**: `llm=auto` nhờ Ollama đọc thêm khi bộ luật đọc được ít (thiếu họ tên, không có kinh nghiệm
   lẫn học vấn, hoặc kinh nghiệm thiếu cả công ty và chức danh); `llm=on` luôn nhờ (chậm, 30–120 giây trên CPU).
   Mọi giá trị LLM trả về phải có nguyên văn trong chữ của CV, giá trị bịa bị bỏ (có cảnh báo kèm số lượng); giá trị
   bộ luật đã đọc được giữ nguyên, LLM chỉ điền chỗ trống. Ollama lỗi / quá `CV_PARSER_LLM_TIMEOUT_SECONDS` thì
   trả kết quả của bộ luật kèm cảnh báo. `extraction_method` là `RULE_BASED` hoặc `RULE_BASED+LLM`.

JSON trả về dạng **snake_case** (`full_name`, `job_title`...) vì `ParsedCvResponse` bên Java và
`mapParsedCvToCvData.js` đọc theo tên đó. Mỗi trường có `confidence`; `warnings` nhắc người dùng kiểm tra lại.
Trên giao diện: nút **"📥 Nhập CV từ file"** ở trang CV của tôi (chọn mẫu, có ô "Đọc kỹ bằng AI"), lựa chọn
**"Nhập từ file CV có sẵn"** khi chọn mẫu ở trang Mẫu CV, và nút **"Nhập từ CV có sẵn"** trong trình tạo CV.

Lỗi: 415 sai định dạng, 413 quá 10MB, 400 không đọc được chữ, 503 thiếu Tesseract.

**Chuẩn bị Ollama** (một lần, model khoảng 1,9GB):

```powershell
docker compose up -d ollama
docker compose exec ollama ollama pull qwen2.5:3b
```

Đổi model bằng biến `OLLAMA_MODEL` trong `backend-ml/.env` (nhớ `ollama pull` model đó trước).
Trên CPU i7-13700H: khoảng 16 token/giây, mỗi lượt gợi ý 25–40 giây.

## Chạy

**Bằng Docker** (khuyến nghị, máy không cần cài Python):

```powershell
cd backend-ml
docker compose up -d --build
```

`backend-core/docker-compose.yml` cũng include file `backend-ml/docker-compose.yml`, nên
chạy `docker compose up -d` trong `backend-core/` là có luôn MySQL, phpMyAdmin và backend-ml.
Biến môi trường (ngưỡng `SEMANTIC_SIM_*`, API key...) đặt trong file `backend-ml/.env`.

Lần đầu khởi động sẽ tải model khoảng 470MB nên mất vài phút. Muốn chạy bản nhẹ
(không torch, chấm ngữ nghĩa bằng bag-of-words) thì build với `INSTALL_ML=false`
và đặt `EMBEDDING_BACKEND=bow`.

**Trực tiếp bằng Python 3.11+:**

```powershell
cd backend-ml
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-ml.txt
uvicorn app.main:app --reload --port 8000
```

Chạy test: `pytest`

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `EMBEDDING_BACKEND` | `sentence-transformers` | Hoặc `bow` để chạy không cần torch |
| `MODEL_PATH` | `models/cv-jd-scorer` | Model fine-tune từ Colab (xem `models/README.md`) |
| `MODEL_NAME` | `paraphrase-multilingual-MiniLM-L12-v2` | Model có sẵn, dùng khi chưa có `MODEL_PATH` |
| `CORE_BASE_URL` | `http://localhost:8080` | Để lấy danh mục kỹ năng; để trống thì dùng danh sách có sẵn |
| `INTERNAL_API_KEY` | `local-dev-only-change-me` | Phải trùng `worklify.internal.api-key` bên backend-core |
| `REQUIRE_API_KEY` | `true` | Tắt khi muốn thử nhanh qua `/docs` |
| `WEIGHT_SEMANTIC` / `WEIGHT_SKILLS` / `WEIGHT_EXPERIENCE` | `0.45` / `0.40` / `0.15` | Trọng số điểm |
| `SEMANTIC_SIM_LOW` / `SEMANTIC_SIM_HIGH` | `0.15` / `0.75` | Ngưỡng kéo giãn cosine similarity |
| `OLLAMA_BASE_URL` | `http://localhost:11434` (compose: `http://ollama:11434`) | Địa chỉ Ollama |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Model LLM cho agent gợi ý sửa CV |
| `OLLAMA_TIMEOUT_SECONDS` | `240` | Thời gian chờ tối đa một lượt sinh |
| `CV_PARSER_LLM` | `true` | `false` thì `/parser/extract` và `/parser/extract-jd` không bao giờ gọi LLM |
| `CV_PARSER_LLM_TIMEOUT_SECONDS` | `150` | Thời gian chờ LLM khi đọc CV (phải ngắn hơn read timeout 180 giây của backend-core) |

## Huấn luyện model trên Colab

- Dữ liệu: `data/README.md` (dataset gộp, tạo bằng `scripts/build_dataset.py`)
- Notebook: `notebooks/README.md`

## Cấu trúc

```
app/
├── main.py            # khởi tạo FastAPI, nạp model khi start
├── config.py          # biến môi trường
├── security.py        # kiểm tra X-Internal-Api-Key
├── schemas.py         # request/response (JSON camelCase)
├── knowledge/         # worklify_guide.md: kiến thức hướng dẫn dùng web cho chatbot
├── routers/           # scoring.py, agent.py, parser.py
└── services/
    ├── cv_advisor.py  # agent gợi ý sửa CV
    ├── chat_agent.py  # chatbot: đọc ý định câu hỏi, dựng prompt, stream câu trả lời
    ├── cv_parser.py   # đọc CV từ file PDF / ảnh (OCR) bằng bộ luật
    ├── cv_llm_extractor.py  # nhờ LLM đọc thêm CV, chỉ nhận giá trị có trong file
    ├── llm.py         # client Ollama
    ├── embedder.py    # model embedding (sentence-transformers / bag-of-words)
    ├── skills.py      # danh mục và trích xuất kỹ năng
    ├── scorer.py      # ghép điểm và sinh giải thích
    └── text_utils.py
data/                  # dataset CV–JD gộp (không commit file .csv.gz)
models/                # model fine-tune (không commit file trọng số)
notebooks/             # notebook huấn luyện trên Colab
scripts/               # build_dataset.py: tải và gộp dataset
tests/
```
