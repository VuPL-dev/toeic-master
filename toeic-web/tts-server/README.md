# Chatterbox TTS Server (cho TOEIC Master)

Server Python chạy mã nguồn mở `resemble-ai/chatterbox` để tạo giọng nói AI tự nhiên và hỗ trợ **Voice Cloning** (nhái giọng từ file `.wav` mẫu).

## 1. Yêu cầu
- Python `>= 3.10` (khuyên dùng Python 3.11)
- GPU NVIDIA CUDA (VRAM 6GB+ để chạy nhanh)

## 2. Cài đặt & Chạy
```bash
cd toeic-web/tts-server
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8000
```

## 3. Tùy chỉnh giọng nữ (Lạnh lùng / Ngự tỷ / Loli...)
Bỏ file audio mẫu (`.wav`, dài khoảng 5–15 giây, giọng sạch không tạp âm) vào thư mục `tts-server/voices/` với tên tương ứng:
- `voices/cool.wav` — Giọng lạnh lùng
- `voices/oneesan.wav` — Giọng ngự tỷ
- `voices/loli.wav` — Giọng loli dễ thương
- `voices/gentle.wav` — Giọng dịu dàng
- `voices/energetic.wav` — Giọng năng động
- (Hoặc `voices/default.wav` dùng chung cho mọi kiểu)

## 4. Kết nối vào Web
1. Nếu chạy cùng máy: nhập `http://localhost:8000` vào ô **Chatterbox URL** trong tab **Nói chuyện với Master AI**.
2. Nếu chạy trên máy khác / Google Colab / VPS: mở tunnel (vd Cloudflare Tunnel / ngrok) rồi dán URL `https://...` vào ô **Chatterbox URL** trên web.
