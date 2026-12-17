import json
import re
from pathlib import Path
from docx import Document

ROOT = Path(__file__).resolve().parents[2]  # f:\learnToeic
OUT_FILE = Path(__file__).resolve().parent / "seed_data.json"

TOPICS = [
    {
        "slug": "office-workplace",
        "name_vi": "Văn phòng & Công sở",
        "name_en": "Office & Workplace",
        "description": "Từ vựng cốt lõi về môi trường làm việc, nhân sự, hồ sơ, lịch trình và điều hành.",
        "icon": "Briefcase",
        "color": "#b8f53d",
        "sort_order": 1,
    },
    {
        "slug": "business-finance",
        "name_vi": "Kinh doanh & Tài chính",
        "name_en": "Business & Finance",
        "description": "Ngân sách, doanh thu, đầu tư, hợp đồng, thuế và tăng trưởng doanh nghiệp.",
        "icon": "TrendingUp",
        "color": "#34d399",
        "sort_order": 2,
    },
    {
        "slug": "communication-meetings",
        "name_vi": "Giao tiếp & Hội họp",
        "name_en": "Communication & Meetings",
        "description": "Thảo luận, thuyết trình, phản hồi, thương lượng và thư tín doanh nghiệp.",
        "icon": "MessageSquare",
        "color": "#38bdf8",
        "sort_order": 3,
    },
    {
        "slug": "shopping-services",
        "name_vi": "Mua sắm & Dịch vụ",
        "name_en": "Shopping & Services",
        "description": "Bán lẻ, chăm sóc khách hàng, bảo hành, hoàn tiền và khuyến mãi.",
        "icon": "ShoppingBag",
        "color": "#fbbf24",
        "sort_order": 4,
    },
    {
        "slug": "travel-transport",
        "name_vi": "Du lịch & Vận tải",
        "name_en": "Travel & Transportation",
        "description": "Đặt vé, khách sạn, chuyến bay, lịch trình công tác và phương tiện.",
        "icon": "Plane",
        "color": "#a78bfa",
        "sort_order": 5,
    },
    {
        "slug": "logistics-shipping",
        "name_vi": "Logistics & Kho vận",
        "name_en": "Logistics & Shipping",
        "description": "Giao nhận, đóng gói, tồn kho, chuỗi cung ứng và vận chuyển hàng hóa.",
        "icon": "Package",
        "color": "#fb7185",
        "sort_order": 6,
    },
    {
        "slug": "health-daily",
        "name_vi": "Sức khỏe & Đời sống",
        "name_en": "Health & Daily Life",
        "description": "Y tế, an toàn lao động, phúc lợi, sinh hoạt và sự kiện thường ngày.",
        "icon": "HeartPulse",
        "color": "#2dd4bf",
        "sort_order": 7,
    },
    {
        "slug": "general-academic",
        "name_vi": "Học thuật & Tổng quát",
        "name_en": "General & Academic",
        "description": "Từ vựng tổng hợp, nghiên cứu, phân tích, báo cáo và đánh giá.",
        "icon": "BookOpen",
        "color": "#60a5fa",
        "sort_order": 8,
    },
    {
        "slug": "collocations-toeic",
        "name_vi": "Collocations TOEIC",
        "name_en": "TOEIC Collocations",
        "description": "Các cụm danh từ & tính từ ghép xuất hiện dày đặc trong bài đọc Part 5–7.",
        "icon": "Layers",
        "color": "#f472b6",
        "sort_order": 9,
    },
    {
        "slug": "verb-phrases",
        "name_vi": "Cụm động từ (Part 5–7)",
        "name_en": "Verb Phrases",
        "description": "Cụm động từ hành động gắn liền ngữ cảnh công việc và giao dịch TOEIC.",
        "icon": "Zap",
        "color": "#facc15",
        "sort_order": 10,
    },
]

# Curated Word Families (term_lower -> list of {word, pos, meaning_vi})
WORD_FAMILIES = {
    "accept": [
        {"word": "accept", "pos": "v", "meaning_vi": "chấp nhận"},
        {"word": "acceptance", "pos": "n", "meaning_vi": "sự chấp nhận"},
        {"word": "acceptable", "pos": "adj", "meaning_vi": "có thể chấp nhận được"},
        {"word": "acceptably", "pos": "adv", "meaning_vi": "một cách chấp nhận được"},
    ],
    "access": [
        {"word": "access", "pos": "n/v", "meaning_vi": "quyền truy cập; truy cập"},
        {"word": "accessible", "pos": "adj", "meaning_vi": "có thể tiếp cận / sử dụng"},
        {"word": "accessibility", "pos": "n", "meaning_vi": "khả năng tiếp cận"},
    ],
    "account": [
        {"word": "account", "pos": "n/v", "meaning_vi": "tài khoản; giải thích"},
        {"word": "accountant", "pos": "n", "meaning_vi": "kế toán viên"},
        {"word": "accounting", "pos": "n", "meaning_vi": "nghiệp vụ kế toán"},
        {"word": "accountable", "pos": "adj", "meaning_vi": "chịu trách nhiệm"},
    ],
    "accurate": [
        {"word": "accurate", "pos": "adj", "meaning_vi": "chính xác"},
        {"word": "accuracy", "pos": "n", "meaning_vi": "độ chính xác"},
        {"word": "accurately", "pos": "adv", "meaning_vi": "một cách chính xác"},
    ],
    "achieve": [
        {"word": "achieve", "pos": "v", "meaning_vi": "đạt được"},
        {"word": "achievement", "pos": "n", "meaning_vi": "thành tựu"},
        {"word": "achievable", "pos": "adj", "meaning_vi": "có thể đạt được"},
    ],
    "acquire": [
        {"word": "acquire", "pos": "v", "meaning_vi": "có được; mua lại"},
        {"word": "acquisition", "pos": "n", "meaning_vi": "sự thâu tóm; việc tiếp thu"},
    ],
    "adjust": [
        {"word": "adjust", "pos": "v", "meaning_vi": "điều chỉnh"},
        {"word": "adjustment", "pos": "n", "meaning_vi": "sự điều chỉnh"},
        {"word": "adjustable", "pos": "adj", "meaning_vi": "có thể điều chỉnh"},
    ],
    "advertise": [
        {"word": "advertise", "pos": "v", "meaning_vi": "quảng cáo"},
        {"word": "advertisement", "pos": "n", "meaning_vi": "mẫu quảng cáo"},
        {"word": "advertising", "pos": "n", "meaning_vi": "ngành quảng cáo"},
        {"word": "advertiser", "pos": "n", "meaning_vi": "nhà quảng cáo"},
    ],
    "afford": [
        {"word": "afford", "pos": "v", "meaning_vi": "có khả năng chi trả"},
        {"word": "affordable", "pos": "adj", "meaning_vi": "giá cả phải chăng"},
        {"word": "affordability", "pos": "n", "meaning_vi": "khả năng chi trả"},
    ],
    "agreement": [
        {"word": "agree", "pos": "v", "meaning_vi": "đồng ý"},
        {"word": "agreement", "pos": "n", "meaning_vi": "thỏa thuận; hợp đồng"},
        {"word": "agreeable", "pos": "adj", "meaning_vi": "dễ chịu; tán thành"},
    ],
    "allocate": [
        {"word": "allocate", "pos": "v", "meaning_vi": "phân bổ"},
        {"word": "allocation", "pos": "n", "meaning_vi": "sự phân bổ"},
    ],
    "annual": [
        {"word": "annual", "pos": "adj", "meaning_vi": "hàng năm"},
        {"word": "annually", "pos": "adv", "meaning_vi": "mỗi năm một lần"},
    ],
    "apologize": [
        {"word": "apologize", "pos": "v", "meaning_vi": "xin lỗi"},
        {"word": "apology", "pos": "n", "meaning_vi": "lời xin lỗi"},
        {"word": "apologetic", "pos": "adj", "meaning_vi": "tỏ ý hối lỗi"},
    ],
    "application": [
        {"word": "apply", "pos": "v", "meaning_vi": "nộp đơn; áp dụng"},
        {"word": "application", "pos": "n", "meaning_vi": "đơn xin; ứng dụng"},
        {"word": "applicant", "pos": "n", "meaning_vi": "ứng viên / người nộp đơn"},
        {"word": "applicable", "pos": "adj", "meaning_vi": "có thể áp dụng"},
    ],
    "appoint": [
        {"word": "appoint", "pos": "v", "meaning_vi": "bổ nhiệm; chỉ định"},
        {"word": "appointment", "pos": "n", "meaning_vi": "cuộc hẹn; sự bổ nhiệm"},
        {"word": "appointee", "pos": "n", "meaning_vi": "người được bổ nhiệm"},
    ],
    "appointment": [
        {"word": "appoint", "pos": "v", "meaning_vi": "bổ nhiệm; chỉ định"},
        {"word": "appointment", "pos": "n", "meaning_vi": "cuộc hẹn; sự bổ nhiệm"},
    ],
    "approve": [
        {"word": "approve", "pos": "v", "meaning_vi": "phê duyệt"},
        {"word": "approval", "pos": "n", "meaning_vi": "sự phê duyệt"},
        {"word": "approved", "pos": "adj", "meaning_vi": "đã được duyệt"},
    ],
    "arrange": [
        {"word": "arrange", "pos": "v", "meaning_vi": "sắp xếp"},
        {"word": "arrangement", "pos": "n", "meaning_vi": "sự sắp xếp"},
    ],
    "available": [
        {"word": "available", "pos": "adj", "meaning_vi": "có sẵn; rảnh"},
        {"word": "availability", "pos": "n", "meaning_vi": "tính khả dụng; sự có sẵn"},
    ],
    "assistant": [
        {"word": "assist", "pos": "v", "meaning_vi": "hỗ trợ"},
        {"word": "assistance", "pos": "n", "meaning_vi": "sự hỗ trợ"},
        {"word": "assistant", "pos": "n/adj", "meaning_vi": "trợ lý; phụ tá"},
    ],
    "assignment": [
        {"word": "assign", "pos": "v", "meaning_vi": "phân công; giao việc"},
        {"word": "assignment", "pos": "n", "meaning_vi": "nhiệm vụ được giao"},
    ],
    "attend": [
        {"word": "attend", "pos": "v", "meaning_vi": "tham dự"},
        {"word": "attendance", "pos": "n", "meaning_vi": "sự có mặt / tham dự"},
        {"word": "attendee", "pos": "n", "meaning_vi": "người tham dự"},
        {"word": "attentive", "pos": "adj", "meaning_vi": "chăm chú; chu đáo"},
    ],
    "authority": [
        {"word": "authority", "pos": "n", "meaning_vi": "quyền hạn; cơ quan chức năng"},
        {"word": "authorize", "pos": "v", "meaning_vi": "ủy quyền; cấp phép"},
        {"word": "authorization", "pos": "n", "meaning_vi": "sự ủy quyền"},
        {"word": "authoritative", "pos": "adj", "meaning_vi": "có thẩm quyền"},
    ],
    "benefit": [
        {"word": "benefit", "pos": "n/v", "meaning_vi": "lợi ích; hưởng lợi"},
        {"word": "beneficial", "pos": "adj", "meaning_vi": "có lợi"},
        {"word": "beneficiary", "pos": "n", "meaning_vi": "người thụ hưởng"},
    ],
    "budget": [
        {"word": "budget", "pos": "n/v", "meaning_vi": "ngân sách; lập ngân sách"},
        {"word": "budgetary", "pos": "adj", "meaning_vi": "thuộc về ngân sách"},
    ],
    "communicate": [
        {"word": "communicate", "pos": "v", "meaning_vi": "giao tiếp; truyền đạt"},
        {"word": "communication", "pos": "n", "meaning_vi": "sự giao tiếp; thông tin liên lạc"},
        {"word": "communicative", "pos": "adj", "meaning_vi": "cởi mở; dễ trao đổi"},
    ],
    "complete": [
        {"word": "complete", "pos": "v/adj", "meaning_vi": "hoàn thành; đầy đủ"},
        {"word": "completion", "pos": "n", "meaning_vi": "sự hoàn thành"},
        {"word": "completely", "pos": "adv", "meaning_vi": "hoàn toàn"},
    ],
    "confirm": [
        {"word": "confirm", "pos": "v", "meaning_vi": "xác nhận"},
        {"word": "confirmation", "pos": "n", "meaning_vi": "thư/sự xác nhận"},
        {"word": "confirmed", "pos": "adj", "meaning_vi": "đã được xác nhận"},
    ],
    "consider": [
        {"word": "consider", "pos": "v", "meaning_vi": "cân nhắc; xem xét"},
        {"word": "consideration", "pos": "n", "meaning_vi": "sự cân nhắc"},
        {"word": "considerable", "pos": "adj", "meaning_vi": "đáng kể"},
        {"word": "considerably", "pos": "adv", "meaning_vi": "một cách đáng kể"},
    ],
    "contribute": [
        {"word": "contribute", "pos": "v", "meaning_vi": "đóng góp"},
        {"word": "contribution", "pos": "n", "meaning_vi": "sự đóng góp"},
        {"word": "contributor", "pos": "n", "meaning_vi": "người đóng góp"},
    ],
    "convenient": [
        {"word": "convenient", "pos": "adj", "meaning_vi": "thuận tiện"},
        {"word": "convenience", "pos": "n", "meaning_vi": "sự tiện lợi"},
        {"word": "conveniently", "pos": "adv", "meaning_vi": "một cách thuận tiện"},
    ],
    "create": [
        {"word": "create", "pos": "v", "meaning_vi": "tạo ra"},
        {"word": "creation", "pos": "n", "meaning_vi": "sự sáng tạo; tác phẩm"},
        {"word": "creative", "pos": "adj", "meaning_vi": "sáng tạo"},
        {"word": "creativity", "pos": "n", "meaning_vi": "tính sáng tạo"},
    ],
    "decision": [
        {"word": "decide", "pos": "v", "meaning_vi": "quyết định"},
        {"word": "decision", "pos": "n", "meaning_vi": "quyết định"},
        {"word": "decisive", "pos": "adj", "meaning_vi": "mang tính quyết định; dứt khoát"},
    ],
    "deliver": [
        {"word": "deliver", "pos": "v", "meaning_vi": "giao hàng; truyền tải"},
        {"word": "delivery", "pos": "n", "meaning_vi": "việc giao hàng"},
        {"word": "deliverable", "pos": "n/adj", "meaning_vi": "sản phẩm bàn giao"},
    ],
    "develop": [
        {"word": "develop", "pos": "v", "meaning_vi": "phát triển"},
        {"word": "development", "pos": "n", "meaning_vi": "sự phát triển"},
        {"word": "developer", "pos": "n", "meaning_vi": "nhà phát triển"},
        {"word": "developmental", "pos": "adj", "meaning_vi": "thuộc sự phát triển"},
    ],
    "director": [
        {"word": "direct", "pos": "v/adj", "meaning_vi": "chỉ đạo; trực tiếp"},
        {"word": "direction", "pos": "n", "meaning_vi": "phương hướng; chỉ dẫn"},
        {"word": "director", "pos": "n", "meaning_vi": "giám đốc"},
        {"word": "directly", "pos": "adv", "meaning_vi": "trực tiếp"},
    ],
    "discuss": [
        {"word": "discuss", "pos": "v", "meaning_vi": "thảo luận"},
        {"word": "discussion", "pos": "n", "meaning_vi": "cuộc thảo luận"},
    ],
    "effective": [
        {"word": "effect", "pos": "n", "meaning_vi": "hiệu quả; tác động"},
        {"word": "effective", "pos": "adj", "meaning_vi": "hiệu quả; có hiệu lực"},
        {"word": "effectively", "pos": "adv", "meaning_vi": "một cách hiệu quả"},
        {"word": "effectiveness", "pos": "n", "meaning_vi": "tính hiệu quả"},
    ],
    "efficient": [
        {"word": "efficient", "pos": "adj", "meaning_vi": "hiệu quả (năng suất cao)"},
        {"word": "efficiency", "pos": "n", "meaning_vi": "hiệu suất"},
        {"word": "efficiently", "pos": "adv", "meaning_vi": "một cách hiệu quả"},
    ],
    "employee": [
        {"word": "employ", "pos": "v", "meaning_vi": "tuyển dụng; thuê"},
        {"word": "employee", "pos": "n", "meaning_vi": "nhân viên"},
        {"word": "employer", "pos": "n", "meaning_vi": "nhà tuyển dụng"},
        {"word": "employment", "pos": "n", "meaning_vi": "việc làm"},
    ],
    "employer": [
        {"word": "employ", "pos": "v", "meaning_vi": "tuyển dụng; thuê"},
        {"word": "employer", "pos": "n", "meaning_vi": "nhà tuyển dụng"},
        {"word": "employee", "pos": "n", "meaning_vi": "nhân viên"},
        {"word": "employment", "pos": "n", "meaning_vi": "việc làm"},
    ],
    "encourage": [
        {"word": "encourage", "pos": "v", "meaning_vi": "khuyến khích"},
        {"word": "encouragement", "pos": "n", "meaning_vi": "sự khích lệ"},
        {"word": "encouraging", "pos": "adj", "meaning_vi": "đầy khích lệ"},
    ],
    "establish": [
        {"word": "establish", "pos": "v", "meaning_vi": "thành lập; thiết lập"},
        {"word": "establishment", "pos": "n", "meaning_vi": "sự thành lập; cơ sở"},
        {"word": "established", "pos": "adj", "meaning_vi": "đã có uy tín / lâu đời"},
    ],
    "estimate": [
        {"word": "estimate", "pos": "n/v", "meaning_vi": "ước tính; bản dự toán"},
        {"word": "estimation", "pos": "n", "meaning_vi": "sự ước lượng"},
        {"word": "estimated", "pos": "adj", "meaning_vi": "ước tính"},
    ],
    "evaluate": [
        {"word": "evaluate", "pos": "v", "meaning_vi": "đánh giá"},
        {"word": "evaluation", "pos": "n", "meaning_vi": "sự đánh giá"},
        {"word": "evaluative", "pos": "adj", "meaning_vi": "mang tính đánh giá"},
    ],
    "examine": [
        {"word": "examine", "pos": "v", "meaning_vi": "kiểm tra; xem xét"},
        {"word": "examination", "pos": "n", "meaning_vi": "cuộc kiểm tra / kỳ thi"},
        {"word": "examiner", "pos": "n", "meaning_vi": "người kiểm tra"},
    ],
    "excellent": [
        {"word": "excel", "pos": "v", "meaning_vi": "vượt trội"},
        {"word": "excellent", "pos": "adj", "meaning_vi": "xuất sắc"},
        {"word": "excellence", "pos": "n", "meaning_vi": "sự xuất sắc"},
        {"word": "excellently", "pos": "adv", "meaning_vi": "một cách xuất sắc"},
    ],
    "expand": [
        {"word": "expand", "pos": "v", "meaning_vi": "mở rộng"},
        {"word": "expansion", "pos": "n", "meaning_vi": "sự mở rộng"},
        {"word": "expansive", "pos": "adj", "meaning_vi": "rộng lớn; bao quát"},
    ],
    "expect": [
        {"word": "expect", "pos": "v", "meaning_vi": "mong đợi; dự kiến"},
        {"word": "expectation", "pos": "n", "meaning_vi": "kỳ vọng"},
        {"word": "expected", "pos": "adj", "meaning_vi": "được dự kiến"},
        {"word": "unexpectedly", "pos": "adv", "meaning_vi": "bất ngờ"},
    ],
    "expense": [
        {"word": "expense", "pos": "n", "meaning_vi": "chi phí"},
        {"word": "expensive", "pos": "adj", "meaning_vi": "đắt đỏ"},
        {"word": "expenditure", "pos": "n", "meaning_vi": "khoản chi tiêu"},
    ],
    "experience": [
        {"word": "experience", "pos": "n/v", "meaning_vi": "kinh nghiệm; trải qua"},
        {"word": "experienced", "pos": "adj", "meaning_vi": "có kinh nghiệm"},
        {"word": "inexperienced", "pos": "adj", "meaning_vi": "thiếu kinh nghiệm"},
    ],
    "finance": [
        {"word": "finance", "pos": "n/v", "meaning_vi": "tài chính; cấp vốn"},
        {"word": "financial", "pos": "adj", "meaning_vi": "thuộc tài chính"},
        {"word": "financially", "pos": "adv", "meaning_vi": "về mặt tài chính"},
    ],
    "frequent": [
        {"word": "frequent", "pos": "adj", "meaning_vi": "thường xuyên"},
        {"word": "frequency", "pos": "n", "meaning_vi": "tần suất"},
        {"word": "frequently", "pos": "adv", "meaning_vi": "một cách thường xuyên"},
    ],
    "generate": [
        {"word": "generate", "pos": "v", "meaning_vi": "tạo ra; phát sinh"},
        {"word": "generation", "pos": "n", "meaning_vi": "thế hệ; sự tạo ra"},
        {"word": "generator", "pos": "n", "meaning_vi": "máy phát điện"},
    ],
    "growth": [
        {"word": "grow", "pos": "v", "meaning_vi": "tăng trưởng; phát triển"},
        {"word": "growth", "pos": "n", "meaning_vi": "sự tăng trưởng"},
        {"word": "growing", "pos": "adj", "meaning_vi": "đang phát triển"},
    ],
    "identify": [
        {"word": "identify", "pos": "v", "meaning_vi": "xác định; nhận dạng"},
        {"word": "identification", "pos": "n", "meaning_vi": "sự nhận dạng; giấy tờ tùy thân"},
        {"word": "identifiable", "pos": "adj", "meaning_vi": "có thể nhận diện"},
    ],
    "implement": [
        {"word": "implement", "pos": "v", "meaning_vi": "triển khai; thực thi"},
        {"word": "implementation", "pos": "n", "meaning_vi": "sự triển khai"},
    ],
    "improve": [
        {"word": "improve", "pos": "v", "meaning_vi": "cải thiện"},
        {"word": "improvement", "pos": "n", "meaning_vi": "sự cải thiện"},
        {"word": "improved", "pos": "adj", "meaning_vi": "được cải tiến"},
    ],
    "increase": [
        {"word": "increase", "pos": "n/v", "meaning_vi": "sự tăng; tăng lên"},
        {"word": "increasing", "pos": "adj", "meaning_vi": "ngày càng tăng"},
        {"word": "increasingly", "pos": "adv", "meaning_vi": "ngày càng"},
    ],
    "indicate": [
        {"word": "indicate", "pos": "v", "meaning_vi": "chỉ ra; biểu thị"},
        {"word": "indication", "pos": "n", "meaning_vi": "dấu hiệu"},
        {"word": "indicator", "pos": "n", "meaning_vi": "chỉ số"},
    ],
    "industry": [
        {"word": "industry", "pos": "n", "meaning_vi": "ngành công nghiệp"},
        {"word": "industrial", "pos": "adj", "meaning_vi": "thuộc công nghiệp"},
        {"word": "industrialize", "pos": "v", "meaning_vi": "công nghiệp hóa"},
    ],
    "inform": [
        {"word": "inform", "pos": "v", "meaning_vi": "thông báo"},
        {"word": "information", "pos": "n", "meaning_vi": "thông tin"},
        {"word": "informative", "pos": "adj", "meaning_vi": "nhiều thông tin hữu ích"},
    ],
    "inspect": [
        {"word": "inspect", "pos": "v", "meaning_vi": "kiểm tra; thanh tra"},
        {"word": "inspection", "pos": "n", "meaning_vi": "cuộc thanh tra"},
        {"word": "inspector", "pos": "n", "meaning_vi": "thanh tra viên"},
    ],
    "install": [
        {"word": "install", "pos": "v", "meaning_vi": "lắp đặt; cài đặt"},
        {"word": "installation", "pos": "n", "meaning_vi": "sự lắp đặt"},
    ],
    "insurance": [
        {"word": "insure", "pos": "v", "meaning_vi": "bảo hiểm"},
        {"word": "insurance", "pos": "n", "meaning_vi": "bảo hiểm"},
        {"word": "insured", "pos": "adj", "meaning_vi": "được bảo hiểm"},
    ],
    "introduce": [
        {"word": "introduce", "pos": "v", "meaning_vi": "giới thiệu; ra mắt"},
        {"word": "introduction", "pos": "n", "meaning_vi": "sự giới thiệu; lời mở đầu"},
        {"word": "introductory", "pos": "adj", "meaning_vi": "mở đầu; giới thiệu"},
    ],
    "invest": [
        {"word": "invest", "pos": "v", "meaning_vi": "đầu tư"},
        {"word": "investment", "pos": "n", "meaning_vi": "khoản đầu tư"},
        {"word": "investor", "pos": "n", "meaning_vi": "nhà đầu tư"},
    ],
    "manage": [
        {"word": "manage", "pos": "v", "meaning_vi": "quản lý; xoay xở"},
        {"word": "management", "pos": "n", "meaning_vi": "ban quản lý; sự quản lý"},
        {"word": "manager", "pos": "n", "meaning_vi": "quản lý"},
        {"word": "manageable", "pos": "adj", "meaning_vi": "có thể kiểm soát"},
    ],
    "negotiate": [
        {"word": "negotiate", "pos": "v", "meaning_vi": "đàm phán; thương lượng"},
        {"word": "negotiation", "pos": "n", "meaning_vi": "cuộc đàm phán"},
        {"word": "negotiator", "pos": "n", "meaning_vi": "người đàm phán"},
    ],
    "operate": [
        {"word": "operate", "pos": "v", "meaning_vi": "vận hành; hoạt động"},
        {"word": "operation", "pos": "n", "meaning_vi": "sự vận hành; hoạt động"},
        {"word": "operator", "pos": "n", "meaning_vi": "người vận hành"},
        {"word": "operational", "pos": "adj", "meaning_vi": "đang hoạt động; thuộc vận hành"},
    ],
    "organize": [
        {"word": "organize", "pos": "v", "meaning_vi": "tổ chức; sắp xếp"},
        {"word": "organization", "pos": "n", "meaning_vi": "tổ chức; sự sắp xếp"},
        {"word": "organizer", "pos": "n", "meaning_vi": "người tổ chức"},
        {"word": "organizational", "pos": "adj", "meaning_vi": "thuộc tổ chức"},
    ],
    "participate": [
        {"word": "participate", "pos": "v", "meaning_vi": "tham gia"},
        {"word": "participation", "pos": "n", "meaning_vi": "sự tham gia"},
        {"word": "participant", "pos": "n", "meaning_vi": "người tham gia"},
    ],
    "perform": [
        {"word": "perform", "pos": "v", "meaning_vi": "thực hiện; biểu diễn"},
        {"word": "performance", "pos": "n", "meaning_vi": "hiệu suất; màn trình diễn"},
        {"word": "performer", "pos": "n", "meaning_vi": "người biểu diễn"},
    ],
    "produce": [
        {"word": "produce", "pos": "v", "meaning_vi": "sản xuất"},
        {"word": "product", "pos": "n", "meaning_vi": "sản phẩm"},
        {"word": "production", "pos": "n", "meaning_vi": "sự sản xuất"},
        {"word": "productive", "pos": "adj", "meaning_vi": "năng suất cao"},
        {"word": "productivity", "pos": "n", "meaning_vi": "năng suất"},
    ],
    "profit": [
        {"word": "profit", "pos": "n/v", "meaning_vi": "lợi nhuận; thu lợi"},
        {"word": "profitable", "pos": "adj", "meaning_vi": "có lãi"},
        {"word": "profitability", "pos": "n", "meaning_vi": "khả năng sinh lời"},
    ],
    "promote": [
        {"word": "promote", "pos": "v", "meaning_vi": "thăng chức; quảng bá"},
        {"word": "promotion", "pos": "n", "meaning_vi": "sự thăng chức; khuyến mãi"},
        {"word": "promotional", "pos": "adj", "meaning_vi": "mang tính quảng bá"},
    ],
    "provide": [
        {"word": "provide", "pos": "v", "meaning_vi": "cung cấp"},
        {"word": "provision", "pos": "n", "meaning_vi": "sự cung cấp; điều khoản"},
        {"word": "provider", "pos": "n", "meaning_vi": "nhà cung cấp"},
    ],
    "qualify": [
        {"word": "qualify", "pos": "v", "meaning_vi": "đủ điều kiện"},
        {"word": "qualification", "pos": "n", "meaning_vi": "bằng cấp; trình độ chuyên môn"},
        {"word": "qualified", "pos": "adj", "meaning_vi": "đủ năng lực / trình độ"},
    ],
    "recommend": [
        {"word": "recommend", "pos": "v", "meaning_vi": "đề xuất; giới thiệu"},
        {"word": "recommendation", "pos": "n", "meaning_vi": "sự đề xuất; thư giới thiệu"},
    ],
    "reduce": [
        {"word": "reduce", "pos": "v", "meaning_vi": "cắt giảm"},
        {"word": "reduction", "pos": "n", "meaning_vi": "sự cắt giảm"},
    ],
    "register": [
        {"word": "register", "pos": "n/v", "meaning_vi": "đăng ký; sổ đăng ký"},
        {"word": "registration", "pos": "n", "meaning_vi": "sự đăng ký"},
    ],
    "regulate": [
        {"word": "regulate", "pos": "v", "meaning_vi": "điều chỉnh; quy định"},
        {"word": "regulation", "pos": "n", "meaning_vi": "quy định"},
        {"word": "regulatory", "pos": "adj", "meaning_vi": "thuộc quy định"},
    ],
    "reimburse": [
        {"word": "reimburse", "pos": "v", "meaning_vi": "hoàn trả chi phí"},
        {"word": "reimbursement", "pos": "n", "meaning_vi": "khoản hoàn trả"},
    ],
    "replace": [
        {"word": "replace", "pos": "v", "meaning_vi": "thay thế"},
        {"word": "replacement", "pos": "n", "meaning_vi": "sự thay thế; vật/người thay thế"},
        {"word": "replaceable", "pos": "adj", "meaning_vi": "có thể thay thế"},
    ],
    "require": [
        {"word": "require", "pos": "v", "meaning_vi": "yêu cầu; đòi hỏi"},
        {"word": "requirement", "pos": "n", "meaning_vi": "yêu cầu bắt buộc"},
        {"word": "required", "pos": "adj", "meaning_vi": "bắt buộc"},
    ],
    "reserve": [
        {"word": "reserve", "pos": "v/n", "meaning_vi": "đặt trước; dự trữ"},
        {"word": "reservation", "pos": "n", "meaning_vi": "sự đặt chỗ trước"},
    ],
    "respond": [
        {"word": "respond", "pos": "v", "meaning_vi": "phản hồi; trả lời"},
        {"word": "response", "pos": "n", "meaning_vi": "câu trả lời; phản hồi"},
        {"word": "responsive", "pos": "adj", "meaning_vi": "phản hồi nhanh nhạy"},
    ],
    "retire": [
        {"word": "retire", "pos": "v", "meaning_vi": "nghỉ hưu"},
        {"word": "retirement", "pos": "n", "meaning_vi": "sự nghỉ hưu"},
        {"word": "retired", "pos": "adj", "meaning_vi": "đã nghỉ hưu"},
    ],
    "satisfy": [
        {"word": "satisfy", "pos": "v", "meaning_vi": "làm hài lòng; đáp ứng"},
        {"word": "satisfaction", "pos": "n", "meaning_vi": "sự hài lòng"},
        {"word": "satisfactory", "pos": "adj", "meaning_vi": "đạt yêu cầu"},
        {"word": "satisfied", "pos": "adj", "meaning_vi": "cảm thấy hài lòng"},
    ],
    "submit": [
        {"word": "submit", "pos": "v", "meaning_vi": "nộp; đệ trình"},
        {"word": "submission", "pos": "n", "meaning_vi": "việc nộp; bài nộp"},
    ],
    "succeed": [
        {"word": "succeed", "pos": "v", "meaning_vi": "thành công; kế nhiệm"},
        {"word": "success", "pos": "n", "meaning_vi": "thành công"},
        {"word": "successful", "pos": "adj", "meaning_vi": "thành công"},
        {"word": "successfully", "pos": "adv", "meaning_vi": "một cách thành công"},
    ],
    "supervise": [
        {"word": "supervise", "pos": "v", "meaning_vi": "giám sát"},
        {"word": "supervision", "pos": "n", "meaning_vi": "sự giám sát"},
        {"word": "supervisor", "pos": "n", "meaning_vi": "người giám sát"},
    ],
    "train": [
        {"word": "train", "pos": "v/n", "meaning_vi": "đào tạo; tàu hỏa"},
        {"word": "training", "pos": "n", "meaning_vi": "khóa đào tạo"},
        {"word": "trainer", "pos": "n", "meaning_vi": "người hướng dẫn"},
        {"word": "trainee", "pos": "n", "meaning_vi": "thực tập sinh"},
    ],
}

def infer_variants(term: str, pos: str, meaning_vi: str):
    key = term.lower().strip()
    if key in WORD_FAMILIES:
        return WORD_FAMILIES[key]
    # Base entry
    variants = [{"word": term, "pos": pos, "meaning_vi": meaning_vi}]
    # Simple morphological derivatives for single words
    if " " not in key and len(key) > 3:
        if pos == "v":
            variants.append({"word": f"{term}ing" if not key.endswith("e") else f"{term[:-1]}ing", "pos": "n/adj", "meaning_vi": f"việc {meaning_vi}"})
            variants.append({"word": f"{term}ed" if not key.endswith("e") else f"{term}d", "pos": "adj", "meaning_vi": f"đã được {meaning_vi}"})
        elif pos == "adj":
            if not key.endswith("ly"):
                adv = f"{term[:-1]}ily" if key.endswith("y") else (f"{term[:-1]}ly" if key.endswith("le") else f"{term}ly")
                variants.append({"word": adv, "pos": "adv", "meaning_vi": f"một cách {meaning_vi}"})
        elif pos == "n":
            if key.endswith("tion"):
                variants.append({"word": key[:-4] + "tive", "pos": "adj", "meaning_vi": f"thuộc về {meaning_vi}"})
            elif key.endswith("ment"):
                variants.append({"word": key[:-4], "pos": "v", "meaning_vi": f"thực hiện {meaning_vi}"})
    return variants

def classify_topic(stage: int, stt: int, term: str, pos: str, meaning_vi: str) -> str:
    t = term.lower()
    m = meaning_vi.lower()
    if pos == "v. phr.":
        return "verb-phrases"
    if pos == "phr.":
        return "collocations-toeic"
    if stage == 1:
        if stt <= 80:
            return "office-workplace"
        if stt <= 160:
            return "business-finance"
        if stt <= 240:
            return "communication-meetings"
        if stt <= 340:
            return "shopping-services"
        if stt <= 440:
            return "travel-transport"
        if stt <= 540:
            return "logistics-shipping"
        if stt <= 640:
            return "health-daily"
        if stt <= 740:
            return "general-academic"
    # Keyword classification for remaining words in stage 1/2/3
    if any(k in t or k in m for k in ["budget", "tax", "bank", "invest", "profit", "revenue", "price", "cost", "fee", "salary", "audit", "fund", "account", "finance", "lương", "thuế", "giá", "tiền"]):
        return "business-finance"
    if any(k in t or k in m for k in ["ship", "cargo", "freight", "deliver", "warehouse", "supply", "package", "inventory", "giao hàng", "kho", "vận chuyển"]):
        return "logistics-shipping"
    if any(k in t or k in m for k in ["flight", "hotel", "ticket", "travel", "airport", "train", "luggage", "reserve", "vé", "khách sạn", "sân bay", "du lịch"]):
        return "travel-transport"
    if any(k in t or k in m for k in ["meet", "speak", "call", "email", "letter", "message", "announce", "present", "họp", "thư", "thông báo", "giao tiếp"]):
        return "communication-meetings"
    if any(k in t or k in m for k in ["shop", "store", "buy", "sell", "refund", "discount", "warranty", "customer", "khách hàng", "mua", "bán", "giảm giá"]):
        return "shopping-services"
    if any(k in t or k in m for k in ["health", "medical", "doctor", "safe", "clinic", "food", "sức khỏe", "y tế", "an toàn"]):
        return "health-daily"
    if any(k in t or k in m for k in ["office", "staff", "hire", "manager", "employee", "desk", "schedule", "nhân viên", "văn phòng", "quản lý"]):
        return "office-workplace"
    return "general-academic"

GRAMMAR_ITEMS = [
    # 12 Tenses
    {
        "category": "tense",
        "slug": "present-simple",
        "title": "1. Hiện tại đơn (Present Simple)",
        "subtitle": "Diễn tả sự thật, thói quen, lịch trình cố định",
        "formula": "(+) S + V(s/es)\n(-) S + do/does + not + V\n(?) Do/Does + S + V?",
        "usage_vi": "Dùng cho thói quen, sự thật hiển nhiên, lịch trình tàu xe/hội nghị cố định trong TOEIC.",
        "signals": "always, usually, often, every day, regularly, on Mondays",
        "examples": [
            {"en": "The annual conference starts at 9:00 a.m.", "vi": "Hội nghị thường niên bắt đầu lúc 9 giờ sáng."},
            {"en": "Our department submits reports every Friday.", "vi": "Phòng chúng tôi nộp báo cáo vào mỗi thứ Sáu."}
        ],
        "notes": "Chú ý chia động từ với chủ ngữ số ít (he/she/it/the company) và câu điều kiện loại 1.",
        "sort_order": 1,
    },
    {
        "category": "tense",
        "slug": "present-continuous",
        "title": "2. Hiện tại tiếp diễn (Present Continuous)",
        "subtitle": "Hành động đang diễn ra hoặc kế hoạch sắp tới",
        "formula": "(+) S + am/is/are + V-ing\n(-) S + am/is/are + not + V-ing\n(?) Am/Is/Are + S + V-ing?",
        "usage_vi": "Diễn tả việc đang xảy ra tại thời điểm nói, xu hướng đang thay đổi, hoặc kế hoạch chắc chắn trong tương lai gần.",
        "signals": "now, at the moment, currently, right now, this week",
        "examples": [
            {"en": "We are currently expanding our operations in Asia.", "vi": "Chúng tôi hiện đang mở rộng hoạt động tại châu Á."},
            {"en": "The manager is meeting with a client right now.", "vi": "Quản lý hiện đang họp với khách hàng."}
        ],
        "notes": "Không dùng với stative verbs (know, believe, own, belong...).",
        "sort_order": 2,
    },
    {
        "category": "tense",
        "slug": "present-perfect",
        "title": "3. Hiện tại hoàn thành (Present Perfect)",
        "subtitle": "Bắt đầu trong quá khứ, kéo dài đến hiện tại hoặc vừa mới xảy ra",
        "formula": "(+) S + have/has + V3/ed\n(-) S + have/has + not + V3/ed\n(?) Have/Has + S + V3/ed?",
        "usage_vi": "Rất hay ra trong TOEIC Part 5! Diễn tả kinh nghiệm, kết quả đến hiện tại, hoặc sự việc kéo dài từ quá khứ.",
        "signals": "since, for, already, yet, recently, lately, so far, over the past 5 years",
        "examples": [
            {"en": "Sales have increased by 20% since last quarter.", "vi": "Doanh số đã tăng 20% kể từ quý trước."},
            {"en": "She has worked for this firm for ten years.", "vi": "Cô ấy đã làm việc cho hãng này được 10 năm."}
        ],
        "notes": "Cấu trúc bẫy TOEIC: Since + mốc thời gian / QKĐ, mệnh đề chính chia HTHT.",
        "sort_order": 3,
    },
    {
        "category": "tense",
        "slug": "present-perfect-continuous",
        "title": "4. Hiện tại hoàn thành tiếp diễn",
        "subtitle": "Nhấn mạnh tính liên tục của hành động đến hiện tại",
        "formula": "(+) S + have/has + been + V-ing\n(-) S + have/has + not + been + V-ing",
        "usage_vi": "Nhấn mạnh hành động đã diễn ra liên tục suốt một khoảng thời gian và vẫn đang tiếp tục.",
        "signals": "all day, for hours, since morning, how long",
        "examples": [
            {"en": "The team has been working on this project since January.", "vi": "Nhóm đã làm dự án này liên tục từ tháng Giêng."}
        ],
        "notes": "Thường dùng với động từ chỉ hành động kéo dài (work, wait, study).",
        "sort_order": 4,
    },
    {
        "category": "tense",
        "slug": "past-simple",
        "title": "5. Quá khứ đơn (Past Simple)",
        "subtitle": "Hành động đã chấm dứt hoàn toàn trong quá khứ",
        "formula": "(+) S + V2/ed\n(-) S + did + not + V\n(?) Did + S + V?",
        "usage_vi": "Diễn tả sự việc đã xảy ra và kết thúc tại thời điểm xác định trong quá khứ.",
        "signals": "yesterday, last week/month/year, ago, in 2020, previously",
        "examples": [
            {"en": "The company launched its new product last month.", "vi": "Công ty đã ra mắt sản phẩm mới vào tháng trước."}
        ],
        "notes": "Nếu thấy mốc thời gian quá khứ cụ thể -> luôn chọn Quá khứ đơn, không chọn HTHT.",
        "sort_order": 5,
    },
    {
        "category": "tense",
        "slug": "past-continuous",
        "title": "6. Quá khứ tiếp diễn (Past Continuous)",
        "subtitle": "Đang diễn ra tại một thời điểm trong quá khứ",
        "formula": "(+) S + was/were + V-ing\n(-) S + was/were + not + V-ing",
        "usage_vi": "Diễn tả hành động đang xảy ra thì có hành động khác xen vào (when/while).",
        "signals": "at 9 a.m. yesterday, when, while, as",
        "examples": [
            {"en": "We were reviewing the contract when the client called.", "vi": "Chúng tôi đang xem lại hợp đồng thì khách hàng gọi."}
        ],
        "notes": "Hành động đang xảy ra: QKTD; hành động xen vào: QKĐ.",
        "sort_order": 6,
    },
    {
        "category": "tense",
        "slug": "past-perfect",
        "title": "7. Quá khứ hoàn thành (Past Perfect)",
        "subtitle": "Xảy ra trước một hành động khác trong quá khứ",
        "formula": "(+) S + had + V3/ed\n(-) S + had + not + V3/ed",
        "usage_vi": "Dùng cho hành động xảy ra trước một mốc hoặc hành động khác trong quá khứ.",
        "signals": "before, after, by the time, until, prior to",
        "examples": [
            {"en": "By the time he arrived, the meeting had already started.", "vi": "Lúc anh ấy đến thì cuộc họp đã bắt đầu rồi."}
        ],
        "notes": "By the time + S + V(QKĐ), S + had + V3/ed.",
        "sort_order": 7,
    },
    {
        "category": "tense",
        "slug": "past-perfect-continuous",
        "title": "8. Quá khứ hoàn thành tiếp diễn",
        "subtitle": "Diễn ra liên tục trước một mốc quá khứ",
        "formula": "(+) S + had + been + V-ing",
        "usage_vi": "Nhấn mạnh quá trình kéo dài của hành động trước một thời điểm trong quá khứ.",
        "signals": "for + khoảng thời gian + before/until + QKĐ",
        "examples": [
            {"en": "She had been waiting for two hours before the flight departed.", "vi": "Cô ấy đã đợi liên tục 2 tiếng trước khi chuyến bay cất cánh."}
        ],
        "notes": "Ít gặp hơn nhưng giúp hiểu rõ ngữ cảnh Part 7.",
        "sort_order": 8,
    },
    {
        "category": "tense",
        "slug": "future-simple",
        "title": "9. Tương lai đơn (Future Simple)",
        "subtitle": "Dự đoán, quyết định tức thời, lời hứa hoặc thông báo",
        "formula": "(+) S + will + V\n(-) S + will not (won't) + V\n(?) Will + S + V?",
        "usage_vi": "Rất phổ biến trong email/thông báo TOEIC về kế hoạch sắp tới hoặc lời đề nghị.",
        "signals": "tomorrow, next week/month, soon, in the future, shortly",
        "examples": [
            {"en": "Our representative will contact you shortly.", "vi": "Đại diện của chúng tôi sẽ liên hệ với bạn sớm."}
        ],
        "notes": "Sau will + V nguyên mẫu (không chia).",
        "sort_order": 9,
    },
    {
        "category": "tense",
        "slug": "future-continuous",
        "title": "10. Tương lai tiếp diễn (Future Continuous)",
        "subtitle": "Đang diễn ra tại một thời điểm xác định trong tương lai",
        "formula": "(+) S + will + be + V-ing",
        "usage_vi": "Diễn tả hành động sẽ đang xảy ra vào một giờ/ngày cụ thể trong tương lai.",
        "signals": "at this time tomorrow, at 10 a.m. next Monday",
        "examples": [
            {"en": "At 10 a.m. tomorrow, we will be interviewing candidates.", "vi": "Vào 10 giờ sáng mai, chúng tôi sẽ đang phỏng vấn ứng viên."}
        ],
        "notes": "Thường xuất hiện trong lịch trình công tác.",
        "sort_order": 10,
    },
    {
        "category": "tense",
        "slug": "future-perfect",
        "title": "11. Tương lai hoàn thành (Future Perfect)",
        "subtitle": "Hoàn tất trước một mốc thời gian trong tương lai",
        "formula": "(+) S + will + have + V3/ed",
        "usage_vi": "Cực kỳ hay gặp trong TOEIC khi có 'by + mốc tương lai' hoặc 'by the end of...'.",
        "signals": "by tomorrow, by next Friday, by the end of this year, by the time + HTĐ",
        "examples": [
            {"en": "We will have completed the renovation by next month.", "vi": "Chúng tôi sẽ hoàn tất việc cải tạo trước tháng tới."}
        ],
        "notes": "Mẹo TOEIC: Thấy 'By + mốc tương lai' -> chọn ngay 'will have + V3/ed'.",
        "sort_order": 11,
    },
    {
        "category": "tense",
        "slug": "future-perfect-continuous",
        "title": "12. Tương lai hoàn thành tiếp diễn",
        "subtitle": "Kéo dài liên tục tính đến một mốc tương lai",
        "formula": "(+) S + will + have + been + V-ing",
        "usage_vi": "Nhấn mạnh khoảng thời gian liên tục của hành động tính tới một mốc tương lai.",
        "signals": "by next year ... for 10 years",
        "examples": [
            {"en": "By next June, she will have been managing the branch for five years.", "vi": "Tính đến tháng 6 tới, cô ấy sẽ đã quản lý chi nhánh được 5 năm."}
        ],
        "notes": "Thường đi kèm cả 'by + mốc' và 'for + khoảng thời gian'.",
        "sort_order": 12,
    },
    # Sentence Formulas (Wish, Conditionals, Passive, Relative, Comparison, Subjunctive)
    {
        "category": "formula",
        "slug": "wish-sentences",
        "title": "Câu ước (Wish / If only)",
        "subtitle": "Ước cho hiện tại, quá khứ và tương lai",
        "formula": "• Hiện tại: S + wish(es) + S + V2/ed (to be: were)\n• Quá khứ: S + wish(es) + S + had + V3/ed\n• Tương lai: S + wish(es) + S + would/could + V",
        "usage_vi": "Diễn tả mong muốn trái ngược với thực tế ở hiện tại/quá khứ hoặc mong muốn thay đổi trong tương lai.",
        "signals": "wish, if only, I wish...",
        "examples": [
            {"en": "I wish I had more time to prepare for the presentation.", "vi": "Tôi ước mình có thêm thời gian chuẩn bị bài thuyết trình."},
            {"en": "She wishes she had accepted the job offer last year.", "vi": "Cô ấy ước năm ngoái mình đã nhận lời mời làm việc đó."}
        ],
        "notes": "Với động từ 'be' ở hiện tại, luôn ưu tiên dùng 'were' cho mọi ngôi trong văn phong chuẩn.",
        "sort_order": 1,
    },
    {
        "category": "formula",
        "slug": "conditionals",
        "title": "Câu điều kiện (Conditionals 0, 1, 2, 3 & Đảo ngữ)",
        "subtitle": "If, Unless, Provided that, As long as & Đảo ngữ TOEIC",
        "formula": "• Loại 1 (Có thật): If + S + V(HTĐ), S + will/can/may + V\n• Loại 2 (Trái HT): If + S + V2/ed (were), S + would/could + V\n• Loại 3 (Trái QK): If + S + had + V3/ed, S + would/could + have + V3/ed\n• Đảo ngữ L1: Should + S + V, S + will + V\n• Đảo ngữ L2: Were + S + (to V), S + would + V\n• Đảo ngữ L3: Had + S + V3/ed, S + would have V3/ed",
        "usage_vi": "Đảo ngữ câu điều kiện (Should / Were / Had) là câu ăn điểm kinh điển ở Part 5–6 TOEIC!",
        "signals": "if, unless (= if not), provided that, as long as, in case",
        "examples": [
            {"en": "Should you need further assistance, please contact our office.", "vi": "Nếu bạn cần hỗ trợ thêm, vui lòng liên hệ văn phòng chúng tôi."},
            {"en": "Had we known about the delay, we would have informed the client.", "vi": "Nếu biết trước về sự chậm trễ, chúng tôi đã thông báo cho khách hàng."}
        ],
        "notes": "Thấy chỗ trống đầu câu, sau đó là S + V nguyên mẫu -> 90% chọn 'Should'!",
        "sort_order": 2,
    },
    {
        "category": "formula",
        "slug": "passive-voice",
        "title": "Câu bị động (Passive Voice)",
        "subtitle": "Cấu trúc bị động chuẩn & bị động đặc biệt trong TOEIC",
        "formula": "• Chuẩn: S + be + V3/ed (+ by O)\n• Khiếm khuyết: S + modal (will/can/must/should) + be + V3/ed\n• Nhờ vả: have + O(vật) + V3/ed | get + O(vật) + V3/ed",
        "usage_vi": "Khi chủ ngữ là vật/tài liệu/dự án (the report, the equipment, the contract) -> thường chia bị động.",
        "signals": "be + V3/ed + giới từ (by/in/at/for/with)",
        "examples": [
            {"en": "All expense reports must be submitted by Friday.", "vi": "Mọi báo cáo chi phí phải được nộp trước thứ Sáu."},
            {"en": "We need to have the equipment inspected.", "vi": "Chúng tôi cần cho kiểm tra thiết bị."}
        ],
        "notes": "Mẹo Part 5: Sau chỗ trống có giới từ (by/to/for) mà không có tân ngữ trực tiếp -> chọn Bị động.",
        "sort_order": 3,
    },
    {
        "category": "formula",
        "slug": "subjunctive-mood",
        "title": "Thức giả định (Subjunctive)",
        "subtitle": "Đề nghị, yêu cầu, khẩn thiết (suggest, recommend, insist, essential...)",
        "formula": "• S + suggest/recommend/insist/request/demand + that + S + (should) + V(nguyên mẫu)\n• It is essential/important/imperative/vital + that + S + (should) + V(nguyên mẫu)",
        "usage_vi": "Dù chủ ngữ là he/she/it hay ở quá khứ, động từ sau 'that' vẫn giữ nguyên mẫu (hoặc 'be' / 'not V').",
        "signals": "recommend that, suggest that, request that, it is essential that",
        "examples": [
            {"en": "The supervisor recommended that he attend the workshop.", "vi": "Người giám sát đề xuất rằng anh ấy nên tham dự hội thảo."},
            {"en": "It is imperative that all staff arrive on time.", "vi": "Điều bắt buộc là toàn thể nhân viên phải đến đúng giờ."}
        ],
        "notes": "Rất dễ bẫy chia 'attends' -> SAI, phải dùng 'attend' nguyên mẫu!",
        "sort_order": 4,
    },
    {
        "category": "formula",
        "slug": "relative-clauses",
        "title": "Mệnh đề quan hệ & Rút gọn",
        "subtitle": "Who, Whom, Which, Whose, That, Where & V-ing / V3-ed",
        "formula": "• Người: who (S) / whom (O) / whose (+ N)\n• Vật: which / that\n• Rút gọn chủ động: V-ing | Bị động: V3/ed",
        "usage_vi": "Bổ sung thông tin cho danh từ đứng trước; rút gọn mệnh đề quan hệ xuất hiện cực nhiều trong Part 5.",
        "signals": "who, which, whose, that, where, when",
        "examples": [
            {"en": "The candidate whose resume we reviewed is very qualified.", "vi": "Ứng viên mà chúng tôi xem hồ sơ có trình độ rất tốt."},
            {"en": "Employees wishing to attend must register early.", "vi": "Nhân viên muốn tham dự phải đăng ký sớm."}
        ],
        "notes": "Sau dấu phẩy KHÔNG dùng 'that'. Sau 'whose' luôn là Danh từ.",
        "sort_order": 5,
    },
    {
        "category": "formula",
        "slug": "comparisons",
        "title": "So sánh (Bằng, Hơn, Nhất, Kép)",
        "subtitle": "Cấu trúc so sánh và từ nhấn mạnh (much, far, even)",
        "formula": "• Bằng: as + adj/adv + as\n• Hơn: adj-er / more + adj/adv + than\n• Nhất: the + adj-est / most + adj/adv\n• Kép: The + so sánh hơn + S + V, the + so sánh hơn + S + V",
        "usage_vi": "Chú ý phân biệt tính từ ngắn/dài và các từ nhấn mạnh trước so sánh hơn: much, far, even, significantly.",
        "signals": "than, as...as, the most, much more, by far",
        "examples": [
            {"en": "The new software is significantly faster than the old version.", "vi": "Phần mềm mới nhanh hơn đáng kể so với phiên bản cũ."},
            {"en": "The sooner we submit the proposal, the better.", "vi": "Chúng ta nộp đề xuất càng sớm thì càng tốt."}
        ],
        "notes": "Không dùng 'very' trước so sánh hơn; dùng 'much / far / even'.",
        "sort_order": 6,
    },
    # TOEIC Phrases & Connectors
    {
        "category": "phrase",
        "slug": "connectors-prepositions",
        "title": "Liên từ vs Giới từ (Although vs Despite...)",
        "subtitle": "Cặp từ dễ nhầm nhất TOEIC Part 5",
        "formula": "• Liên từ (+ S + V): although, even though, because, since, while\n• Giới từ (+ N/V-ing): despite, in spite of, because of, due to, during",
        "usage_vi": "Nhìn phía sau chỗ trống: có S + V thì chọn Liên từ; chỉ có Cụm danh từ / V-ing thì chọn Giới từ.",
        "signals": "although / despite, because / because of, while / during",
        "examples": [
            {"en": "Despite the heavy rain, the event was well attended.", "vi": "Mặc dù mưa lớn, sự kiện vẫn có rất đông người tham dự."},
            {"en": "Because of a scheduling conflict, the meeting was postponed.", "vi": "Do trùng lịch, cuộc họp đã bị hoãn."}
        ],
        "notes": "In spite of = Despite (không có 'despite of'!).",
        "sort_order": 1,
    },
    {
        "category": "phrase",
        "slug": "business-collocations",
        "title": "Cụm từ cố định hay gặp trong Email & Thông báo",
        "subtitle": "Các cụm ăn điểm nhanh Part 6 & Part 7",
        "formula": "• in accordance with + N: tuân theo\n• on behalf of + N: thay mặt cho\n• prior to + N/V-ing: trước khi\n• in addition to + N/V-ing: ngoài ra\n• with regard to / regarding: liên quan đến",
        "usage_vi": "Học thuộc nguyên cụm để đọc hiểu nhanh và chọn đáp án ngay không cần dịch cả câu.",
        "signals": "in accordance with, on behalf of, prior to, subject to",
        "examples": [
            {"en": "All procedures must be done in accordance with company policy.", "vi": "Mọi quy trình phải được thực hiện theo đúng chính sách công ty."},
            {"en": "Please complete the form prior to your arrival.", "vi": "Vui lòng hoàn thành biểu mẫu trước khi bạn đến."}
        ],
        "notes": "'Subject to + N' = tùy thuộc vào / có thể bị (chịu) cái gì (vd: subject to change/approval).",
        "sort_order": 2,
    },
    {
        "category": "phrase",
        "slug": "phrasal-verbs-toeic",
        "title": "Cụm động từ (Phrasal Verbs) kinh điển",
        "subtitle": "Call off, Put off, Carry out, Look into, Fill out...",
        "formula": "• call off = cancel (hủy)\n• put off = postpone (hoãn)\n• carry out = conduct (tiến hành)\n• look into = investigate (xem xét, điều tra)\n• fill out / in = complete (điền đơn)\n• turn down = reject (từ chối)\n• figure out = solve/understand (tìm ra)",
        "usage_vi": "Thường xuất hiện trong phần nghe Part 2–4 và đọc hiểu Part 7 dưới dạng paraphrase.",
        "signals": "call off, put off, carry out, turn down, run out of",
        "examples": [
            {"en": "Management decided to put off the launch until next quarter.", "vi": "Ban lãnh đạo quyết định hoãn buổi ra mắt đến quý sau."},
            {"en": "We are looking into the cause of the shipping delay.", "vi": "Chúng tôi đang xem xét nguyên nhân việc giao hàng chậm trễ."}
        ],
        "notes": "Ghi nhớ cặp đồng nghĩa để làm tốt câu hỏi Paraphrase trong Part 7!",
        "sort_order": 3,
    },
    {
        "category": "formula",
        "slug": "word-forms-part5",
        "title": "Từ loại & Quy tắc điền từ Part 5 (Word Forms)",
        "subtitle": "Vị trí & đuôi nhận biết Danh từ, Động từ, Tính từ, Trạng từ",
        "formula": "• Danh từ (N): sau a/an/the, tính từ sở hữu (my/our/their), giới từ, hoặc làm S/O (-tion, -ment, -ness, -ity, -er/-or, -ance)\n• Tính từ (Adj): trước N, sau be/become/seem/remain/look (-able, -ive, -ous, -ful, -al, -ic)\n• Trạng từ (Adv): bổ nghĩa V, Adj, Adv hoặc đứng đầu câu (-ly)\n• Động từ (V): sau chủ ngữ S, sau modal (will/can/must + V0) (-ize, -ate, -en, -ify)",
        "usage_vi": "Chiếm 25–30% số câu Part 5 TOEIC. Chỉ cần nhìn từ đứng ngay trước và ngay sau chỗ trống là chọn được đáp án trong 5 giây.",
        "signals": "the ___ of, a/an + Adj + N, Adv + Adj, Adv + V3/ed",
        "examples": [
            {"en": "We need a highly qualified candidate for this position.", "vi": "Chúng tôi cần một ứng viên có trình độ cao cho vị trí này."},
            {"en": "The company announced a significant expansion in Asia.", "vi": "Công ty đã công bố một sự mở rộng đáng kể tại châu Á."}
        ],
        "notes": "Cẩn thận các tính từ đuôi -ly dễ nhầm là trạng từ: friendly, costly, timely, likely, daily, monthly.",
        "sort_order": 7,
    },
    {
        "category": "formula",
        "slug": "subject-verb-agreement",
        "title": "Hòa hợp Chủ ngữ – Động từ (S-V Agreement)",
        "subtitle": "A number of vs The number of, Either/Neither, As well as...",
        "formula": "• A number of + N(số nhiều) + V(số nhiều)\n• The number of + N(số nhiều) + V(số ít)\n• Either A or B / Neither A nor B / Not only A but also B -> chia theo B\n• S1 + as well as / along with / together with + S2 -> chia theo S1\n• Each / Every + N(số ít) + V(số ít)\n• V-ing / Mệnh đề danh từ làm chủ ngữ -> V(số ít)",
        "usage_vi": "Xác định đúng danh từ chính làm chủ ngữ (bỏ qua cụm giới từ 'of/in/with...' ở giữa) để chia động từ số ít hay số nhiều.",
        "signals": "the number of, a number of, each of, neither...nor, as well as",
        "examples": [
            {"en": "The number of applicants has increased this year.", "vi": "Số lượng ứng viên đã tăng lên trong năm nay."},
            {"en": "Neither the manager nor the employees were informed.", "vi": "Cả người quản lý lẫn nhân viên đều không được thông báo."}
        ],
        "notes": "Bẫy kinh điển: 'One of the + N(số nhiều) + V(số ít)' — chủ ngữ là 'One', không phải danh từ số nhiều!",
        "sort_order": 8,
    },
    {
        "category": "formula",
        "slug": "gerunds-infinitives",
        "title": "Động từ To-V, V-ing & Phân từ (Participles)",
        "subtitle": "Nhóm To-V, nhóm V-ing, Used to vs Be used to, V-ing vs V3/ed",
        "formula": "• + To-V: decide, plan, agree, hope, expect, refuse, offer, promise, manage, afford\n• + V-ing: avoid, consider, suggest, enjoy, postpone, finish, admit, mind, look forward to, be used to\n• Phân từ chủ động (V-ing): mang nghĩa gây ra cảm giác / chủ động (interesting, exhausting)\n• Phân từ bị động (V3/ed): mang nghĩa bị tác động / cảm thấy (interested, exhausted)",
        "usage_vi": "Giúp chọn đúng dạng động từ theo sau một động từ khác hoặc phân biệt tính từ đuôi -ing và -ed.",
        "signals": "look forward to + V-ing, be committed to + V-ing, decide + to V, avoid + V-ing",
        "examples": [
            {"en": "We look forward to meeting you at the conference.", "vi": "Chúng tôi mong được gặp bạn tại hội nghị."},
            {"en": "Management decided to postpone the product launch.", "vi": "Ban lãnh đạo quyết định hoãn việc ra mắt sản phẩm."}
        ],
        "notes": "Chú ý cụm 'to' là giới từ nên đi với V-ing: look forward to, be dedicated to, be accustomed to, object to.",
        "sort_order": 9,
    },
    {
        "category": "formula",
        "slug": "reported-speech",
        "title": "Câu tường thuật (Reported Speech)",
        "subtitle": "Lùi thì, đổi trạng từ thời gian & tường thuật câu hỏi/mệnh lệnh",
        "formula": "• Câu kể: S + said/told + (O) + (that) + S + V(lùi 1 thì)\n• Câu hỏi Yes/No: S + asked + (O) + if/whether + S + V(lùi thì)\n• Câu hỏi Wh-: S + asked + (O) + Wh- + S + V(lùi thì)\n• Mệnh lệnh/Yêu cầu: S + told/asked/reminded + O + (not) + to V",
        "usage_vi": "Dùng để thuật lại lời nói, thông báo, hoặc yêu cầu trong email và biên bản cuộc họp TOEIC.",
        "signals": "said that, told us, asked whether, reminded staff to",
        "examples": [
            {"en": "The director told us that the budget had been approved.", "vi": "Giám đốc nói với chúng tôi rằng ngân sách đã được phê duyệt."},
            {"en": "She reminded all employees to submit their reports on time.", "vi": "Cô ấy nhắc nhở toàn bộ nhân viên nộp báo cáo đúng hạn."}
        ],
        "notes": "Trong câu hỏi gián tiếp, KHÔNG đảo trợ động từ lên trước chủ ngữ (asked where he lived, không dùng where did he live).",
        "sort_order": 10,
    },
    {
        "category": "formula",
        "slug": "inversion-advanced",
        "title": "Đảo ngữ nâng cao (Inversion)",
        "subtitle": "Not only...but also, Never, Rarely, No sooner...than, Hardly...when",
        "formula": "• Từ phủ định đầu câu (Never / Rarely / Seldom / Little) + Trợ động từ + S + V\n• Not only + Trợ động từ + S + V, but ... also ...\n• No sooner + had + S + V3/ed + than + S + V2/ed (Vừa mới... thì...)\n• Hardly / Scarcely + had + S + V3/ed + when + S + V2/ed\n• Only after / Only by / Only when + ... + Trợ động từ + S + V",
        "usage_vi": "Dùng để nhấn mạnh trong văn phong trang trọng, báo cáo và các câu phân loại điểm cao 750+.",
        "signals": "not only...but also, never, rarely, no sooner...than, hardly...when",
        "examples": [
            {"en": "Not only did sales increase, but costs also decreased.", "vi": "Không chỉ doanh số tăng mà chi phí cũng giảm."},
            {"en": "No sooner had we arrived than the meeting began.", "vi": "Chúng tôi vừa mới đến thì cuộc họp bắt đầu."}
        ],
        "notes": "Nhớ cặp cố định: No sooner ... THAN, còn Hardly/Scarcely ... WHEN.",
        "sort_order": 11,
    },
    {
        "category": "formula",
        "slug": "emphasis-result-structures",
        "title": "Cấu trúc Kết quả & Nhấn mạnh (So/Such, Too/Enough, Câu chẻ)",
        "subtitle": "So...that, Such...that, Too...to, Enough...to & It is...that",
        "formula": "• S + V + so + adj/adv + that + S + V (quá... đến nỗi mà)\n• S + V + such + (a/an) + adj + N + that + S + V\n• S + be + too + adj + (for O) + to V (quá... để làm gì)\n• S + be + adj + enough + (for O) + to V | enough + N + to V\n• Câu chẻ: It is/was + [thành phần nhấn mạnh] + that/who + ...",
        "usage_vi": "Phân biệt rõ 'so + adj/adv' với 'such + cụm danh từ', và vị trí của 'enough' (đứng SAU tính từ, TRƯỚC danh từ).",
        "signals": "so...that, such...that, too...to, enough to, it is...that",
        "examples": [
            {"en": "The instructions were so clear that everyone understood them.", "vi": "Hướng dẫn rõ ràng đến mức ai cũng hiểu."},
            {"en": "We have enough budget to hire two more assistants.", "vi": "Chúng tôi có đủ ngân sách để thuê thêm 2 trợ lý."}
        ],
        "notes": "Cấu trúc đặc biệt: 'so + many/much/few/little + N + that' vẫn dùng SO chứ không dùng SUCH.",
        "sort_order": 12,
    },
    {
        "category": "formula",
        "slug": "tag-questions",
        "title": "Câu hỏi đuôi (Tag Questions)",
        "subtitle": "Quy tắc khẳng định – phủ định & các trường hợp đặc biệt",
        "formula": "• Mệnh đề chính (+), trợ động từ (-) + đại từ S?\n• Mệnh đề chính (-), trợ động từ (+) + đại từ S?\n• Let's ..., shall we? | Mệnh lệnh ..., will you?\n• I am ..., aren't I?",
        "usage_vi": "Thường xuất hiện trong phần Nghe Part 2 để xác nhận thông tin.",
        "signals": "isn't it?, don't you?, haven't they?, will you?",
        "examples": [
            {"en": "You have confirmed the reservation, haven't you?", "vi": "Bạn đã xác nhận đặt chỗ rồi phải không?"},
            {"en": "The report isn't due until Friday, is it?", "vi": "Báo cáo chưa đến hạn trước thứ Sáu phải không?"}
        ],
        "notes": "Nếu mệnh đề chính có từ phủ định ngầm (never, rarely, seldom, hardly, nobody) -> phần đuôi phải ở dạng khẳng định!",
        "sort_order": 13,
    },
    {
        "category": "phrase",
        "slug": "prepositions-time-place",
        "title": "Giới từ Thời gian & Nơi chốn (In, On, At, By, Until, Within)",
        "subtitle": "Phân biệt chuẩn các giới từ hay bẫy nhất TOEIC",
        "formula": "• AT: giờ cụ thể (at 9 a.m.), địa điểm nhỏ (at the reception desk)\n• ON: ngày, thứ, ngày tháng (on Monday, on May 5th), bề mặt/tầng (on the 3rd floor)\n• IN: tháng, năm, mùa, khoảng thời gian tương lai (in June, in 2026, in two weeks)\n• BY + mốc thời gian: trước / chậm nhất là lúc đó (hoàn tất trước mốc)\n• UNTIL + mốc thời gian: kéo dài liên tục cho đến lúc đó\n• WITHIN + khoảng thời gian: trong vòng (within 5 business days)",
        "usage_vi": "Phân biệt 'by' (chỉ hành động hoàn thành trước hạn chót) và 'until' (hành động kéo dài liên tục tới mốc).",
        "signals": "by Friday, until 5 p.m., within 24 hours, on the second floor",
        "examples": [
            {"en": "Please submit your expense report by Friday.", "vi": "Vui lòng nộp báo cáo chi phí chậm nhất là thứ Sáu."},
            {"en": "You will receive a confirmation email within 24 hours.", "vi": "Bạn sẽ nhận được email xác nhận trong vòng 24 giờ."}
        ],
        "notes": "Mẹo nhanh: 'submit/finish/complete + BY + hạn chót'; 'stay/wait/last/be open + UNTIL + mốc'.",
        "sort_order": 4,
    },
    {
        "category": "phrase",
        "slug": "correlative-conjunctions",
        "title": "Cặp liên từ tương quan (Correlative Conjunctions)",
        "subtitle": "Both...and, Either...or, Neither...nor, Not only...but also, Whether...or",
        "formula": "• Both A and B (Cả A và B -> V số nhiều)\n• Either A or B (Hoặc A hoặc B)\n• Neither A nor B (Không phải A cũng không phải B)\n• Not only A but also B (Không những A mà còn B)\n• Whether A or B (Dù A hay B / Liệu A hay B)",
        "usage_vi": "A và B phải song song cùng từ loại với nhau (N với N, V với V, cụm giới từ với cụm giới từ).",
        "signals": "both...and, either...or, neither...nor, whether...or",
        "examples": [
            {"en": "Applicants must submit both a resume and a cover letter.", "vi": "Ứng viên phải nộp cả sơ yếu lý lịch và thư xin việc."},
            {"en": "You can contact us either by phone or by email.", "vi": "Bạn có thể liên hệ với chúng tôi qua điện thoại hoặc email."}
        ],
        "notes": "Trong Part 5, hễ thấy chữ 'neither' là tìm ngay 'nor', thấy 'either' tìm 'or', thấy 'both' tìm 'and'.",
        "sort_order": 5,
    },
    {
        "category": "phrase",
        "slug": "verb-adj-prepositions",
        "title": "Cụm Động từ / Tính từ + Giới từ cố định TOEIC",
        "subtitle": "Comply with, Eligible for, Participate in, Responsible for...",
        "formula": "• comply with + quy định: tuân thủ\n• participate in / take part in: tham gia\n• be responsible for / in charge of: chịu trách nhiệm về\n• be eligible for + quyền lợi: đủ điều kiện nhận\n• apologize for + lỗi: xin lỗi vì\n• subscribe to + dịch vụ: đăng ký theo dõi\n• depend on / rely on: phụ thuộc vào\n• be familiar with: quen thuộc với",
        "usage_vi": "Những cụm đi cặp giới từ cố định xuất hiện lặp đi lặp lại trong Part 5 và email công sở.",
        "signals": "comply with, eligible for, responsible for, participate in",
        "examples": [
            {"en": "All staff must comply with safety regulations.", "vi": "Toàn thể nhân viên phải tuân thủ các quy định an toàn."},
            {"en": "Full-time employees are eligible for health insurance.", "vi": "Nhân viên toàn thời gian đủ điều kiện hưởng bảo hiểm y tế."}
        ],
        "notes": "Học thuộc giới từ đi kèm để chọn ngay đáp án trong câu hỏi điền giới từ Part 5.",
        "sort_order": 6,
    },
]

def main():
    files = [
        (1, ROOT / "TOEIC_GiaiDoan1_1000Tu.docx"),
        (2, ROOT / "TOEIC_GiaiDoan2_1000Tu.docx"),
        (3, ROOT / "TOEIC_GiaiDoan3_500Tu.docx"),
    ]
    all_words = []
    global_stt = 0
    for stage, fpath in files:
        doc = Document(fpath)
        table = doc.tables[0]
        for row in table.rows[1:]:
            cells = [c.text.strip() for c in row.cells]
            if len(cells) < 6:
                continue
            stage_stt = int(cells[0])
            term, pos, meaning_vi, collocation, example_en = cells[1], cells[2], cells[3], cells[4], cells[5]
            global_stt += 1
            topic_slug = classify_topic(stage, stage_stt, term, pos, meaning_vi)
            variants = infer_variants(term, pos, meaning_vi)
            all_words.append({
                "stage": stage,
                "stage_stt": stage_stt,
                "global_stt": global_stt,
                "term": term,
                "pos": pos,
                "meaning_vi": meaning_vi,
                "collocation": collocation,
                "example_en": example_en,
                "topic_slug": topic_slug,
                "variants": variants,
            })

    payload = {
        "topics": TOPICS,
        "words": all_words,
        "grammar_items": GRAMMAR_ITEMS,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Prepared {len(all_words)} words, {len(TOPICS)} topics, {len(GRAMMAR_ITEMS)} grammar items -> {OUT_FILE}")

if __name__ == "__main__":
    main()
