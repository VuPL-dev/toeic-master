# TOEIC Master — 2,500 Words, Grammar & Exam Dashboard

Full-stack TOEIC learning web app built with **React + Vite + Tailwind CSS + GSAP + Framer Motion**, backed by **PostgreSQL** (local) and **Cloudflare Workers + D1** (production).

- **Live Demo:** https://toeic-master.toeic-web.workers.dev

## Features
- **2,500 TOEIC Vocabulary Words** across 3 stages and 10 topic groups (`Văn phòng & Công sở`, `Kinh doanh & Tài chính`, `Collocations`, `Cụm động từ`, etc.)
- **Word Detail & Word Family Variants** (`n`, `v`, `adj`, `adv`) + Web Speech API audio pronunciation (`1x` & `0.65x`)
- **250-Day Study Schedule** (`10 / 15 / 20` words/day) with instant in-place progress tracking
- **Daily Exam & Full-Stage Exam** (`Anh → Việt`, `Việt → Anh`, `Trộn Anh ↔ Việt`), 3D Flashcards, and persistent **Exam History**
- **31 Grammar & Formula Modules**: 12 Tenses, Wish, Conditionals, Passive Voice, Subjunctive, Inversion, Word Forms, Prepositions & Collocations
- **Layered Dreamy Glassmorphism UI** with Mouse Spotlight, 3D Tilt, and GSAP chart animations

## Local Development
```bash
# 1. Start PostgreSQL
cd toeic-web
docker compose up -d

# 2. Seed local PostgreSQL
cd server
npm install
node seed.js
node index.js

# 3. Start Vite frontend
cd ../client
npm install
npm run dev
```

## Deploy to Cloudflare Workers + D1
```bash
cd toeic-web/client
npm run build
cd ..
npx wrangler deploy
```
