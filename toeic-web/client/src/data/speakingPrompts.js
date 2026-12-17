export const SPEAKING_READ_ALOUD = [
  {
    id: 'ra-1',
    title: 'Thông báo tại sân bay (Airport Announcement)',
    text: 'Attention passengers on Flight 204 to Singapore. Boarding will begin in fifteen minutes at Gate 12. Please have your boarding pass and passport ready for inspection.',
    vi: 'Quý hành khách trên chuyến bay 204 đi Singapore xin lưu ý. Quá trình lên máy bay sẽ bắt đầu trong 15 phút nữa tại Cổng 12. Vui lòng chuẩn bị sẵn thẻ lên máy bay và hộ chiếu để kiểm tra.',
  },
  {
    id: 'ra-2',
    title: 'Tin nhắn thoại văn phòng (Office Voicemail)',
    text: 'Hello, this is Sarah from the Human Resources department. I am calling to confirm your interview appointment for Tuesday morning at ten o clock in Conference Room B.',
    vi: 'Xin chào, tôi là Sarah từ phòng Nhân sự. Tôi gọi để xác nhận lịch hẹn phỏng vấn của bạn vào sáng thứ Ba lúc 10 giờ tại Phòng họp B.',
  },
  {
    id: 'ra-3',
    title: 'Quảng cáo sự kiện (Event Promotion)',
    text: 'Welcome to our annual technology conference. Today, industry leaders will share practical strategies for improving workplace productivity and customer satisfaction.',
    vi: 'Chào mừng đến với hội nghị công nghệ thường niên của chúng tôi. Hôm nay, các chuyên gia đầu ngành sẽ chia sẻ những chiến lược thực tế để nâng cao năng suất làm việc và sự hài lòng của khách hàng.',
  },
  {
    id: 'ra-4',
    title: 'Thông báo bảo trì hệ thống (IT Maintenance)',
    text: 'Please be advised that the company email server will undergo scheduled maintenance this Saturday from midnight until four in the morning. Save your work before logging out.',
    vi: 'Xin lưu ý máy chủ email công ty sẽ bảo trì định kỳ vào thứ Bảy tuần này từ nửa đêm đến 4 giờ sáng. Vui lòng lưu công việc trước khi đăng xuất.',
  },
  {
    id: 'ra-5',
    title: 'Giới thiệu sản phẩm mới (Product Launch)',
    text: 'Thank you for visiting our booth today. Our latest wireless headphones offer thirty hours of battery life and superior noise cancellation for frequent travelers.',
    vi: 'Cảm ơn bạn đã ghé thăm gian hàng của chúng tôi hôm nay. Mẫu tai nghe không dây mới nhất có thời lượng pin 30 giờ và khả năng chống ồn vượt trội cho người thường xuyên đi công tác.',
  },
];

export const SPEAKING_QA_PROMPTS = [
  {
    id: 'qa-1',
    topic: 'Thói quen làm việc (Work Routine)',
    question: 'What is the first thing you usually do when you arrive at your office or start studying?',
    questionVi: 'Việc đầu tiên bạn thường làm khi đến văn phòng hoặc bắt đầu học là gì?',
    sample: 'When I start my day, I usually check my emails and make a quick to-do list so I can focus on my most important tasks first.',
    tips: 'Gợi ý: Dùng "When I start my day, I usually..." + 1-2 hành động cụ thể.',
  },
  {
    id: 'qa-2',
    topic: 'Mua sắm & Dịch vụ (Shopping)',
    question: 'Do you prefer shopping online or in a physical store, and why?',
    questionVi: 'Bạn thích mua sắm trực tuyến hay tại cửa hàng truyền thống hơn, và tại sao?',
    sample: 'I prefer shopping online because it saves me a lot of time and I can easily compare prices and customer reviews before buying.',
    tips: 'Gợi ý: Chọn 1 phương án ("I prefer...") + đưa 2 lý do ngắn với "because...".',
  },
  {
    id: 'qa-3',
    topic: 'Công tác & Du lịch (Business Travel)',
    question: 'What items do you always pack when you go on a business trip or vacation?',
    questionVi: 'Bạn luôn mang theo những món đồ gì khi đi công tác hoặc đi du lịch?',
    sample: 'Whenever I travel, I always pack my laptop, a portable charger, comfortable shoes, and all my travel documents in a small carry-on bag.',
    tips: 'Gợi ý: Liệt kê 3-4 đồ vật quen thuộc ("I always pack...").',
  },
  {
    id: 'qa-4',
    topic: 'Giao tiếp công sở (Communication)',
    question: 'How do you usually communicate with your colleagues or classmates during a group project?',
    questionVi: 'Bạn thường trao đổi với đồng nghiệp hoặc bạn học như thế nào khi làm việc nhóm?',
    sample: 'We usually use a group chat app for quick updates and schedule a short video meeting once a week to review our progress.',
    tips: 'Gợi ý: Nhắc đến công cụ (email, chat app, video call) + tần suất (every day, once a week).',
  },
];
