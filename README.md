# 🎯 Coupon Hunter

AI-powered automated coupon & voucher collector for Chinese e-commerce platforms.

## Architecture

```
coupon-hunter/
├── frontend/          # Expo / React Native app (Web + Mobile)
│   ├── app/(tabs)/    # Tab screens (Coupons, Tasks, History, Settings)
│   ├── services/      # API & WebSocket client
│   └── constants/     # Colors, API config
│
├── backend/           # Node.js automation server
│   └── src/
│       ├── server.ts           # Express + WebSocket server
│       ├── services/
│       │   ├── browserManager.ts  # Playwright Stealth browser control
│       │   └── visionAgent.ts     # Vision AI (Gemini/OpenAI/Claude)
│       ├── workflows/
│       │   ├── baseWorkflow.ts    # Shared automation loop
│       │   ├── jdWorkflow.ts      # JD.com specific logic
│       │   ├── taobaoWorkflow.ts  # Taobao specific logic
│       │   └── pddWorkflow.ts     # Pinduoduo specific logic
│       └── utils/
│           └── taskManager.ts     # In-memory task state
```

## Supported Platforms

| Platform | Web Support | Status |
|----------|-------------|--------|
| 🔴 JD.com (京东) | ✅ Full | Primary target |
| 🟠 Taobao (淘宝) | ⚠️ Requires session | Supported |
| 🟡 PDD (拼多多) | ❌ Limited | Vision AI mode |

## How It Works

1. **Heuristic Layer**: CSS selectors target known coupon buttons, ad close buttons, and navigation tabs
2. **Vision AI Layer**: Screenshots are analyzed by VLMs (Gemini/GPT-4o/Claude) to detect and click elements that heuristics miss
3. **Stealth Browser**: Playwright with anti-detection measures to avoid bot blocking
4. **Real-time Updates**: WebSocket streams logs, screenshots, and coupon discoveries to the frontend

## Quick Start

### Backend

```bash
cd backend
npm install
npx playwright install chromium
cp .env.example .env  # Configure your API key
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run web    # Run on web for testing
npm run start  # Run on mobile with Expo Go
```

## Configuration

Set these environment variables in `backend/.env`:

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3001` |
| `VISION_AI_PROVIDER` | `gemini`, `openai`, or `anthropic` | `gemini` |
| `GEMINI_API_KEY` | Google Gemini API key | - |
| `HEADLESS` | Run browser without UI | `true` |

## Tech Stack

- **Frontend**: Expo / React Native (Web + iOS + Android)
- **Backend**: Node.js, Express, WebSocket
- **Automation**: Playwright with Stealth
- **AI**: Vision-Language Models (Gemini 2.0 Flash / GPT-4o / Claude Sonnet)

## License

MIT
