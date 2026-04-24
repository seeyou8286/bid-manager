# Bid Manager

An automated ad bidding management system for Dianping (大众点评) CPC advertising. It automatically adjusts bids and budgets based on predefined schedules and pricing strategies, with a web-based admin dashboard for configuration and monitoring.

## Features

- **Automated Bidding** — Adjusts ad bids every few minutes based on competitor pricing and configurable thresholds
- **Schedule-Based Budgets** — Different budget allocations by hour and day of week (weekday vs. Sunday)
- **Dual Platform Support** — Manages both Dianping (大众) and Meituan (美团) ad campaigns simultaneously
- **Admin Dashboard** — Web UI for real-time configuration, process control, and log viewing
- **PM2 Process Management** — Start, stop, and restart the bidding engine from the dashboard
- **Auto Config Reload** — Bidding engine watches for config changes and reloads without restart
- **Push Notifications** — Sends alerts via PushPlus on bidding events

## Tech Stack

- **Runtime**: Node.js
- **Web Framework**: Express.js
- **Scheduler**: node-cron
- **Process Manager**: PM2
- **Frontend**: React (via CDN, single HTML file)

## Project Structure

```
bid-manager/
├── bid.js              # Core bidding engine (cron-driven)
├── server.js           # Express API server + admin dashboard backend
├── config.json         # Central configuration (prices, schedule, cookie)
├── ecosystem.config.js # PM2 process configuration
├── deploy.sh           # One-command deployment script
├── price-monitor.js    # Price monitoring utility
└── web/
    └── index.html      # Admin dashboard frontend
```

## Getting Started

### Prerequisites

- Node.js 16+
- PM2 (`npm install -g pm2`)

### Installation

```bash
git clone https://github.com/seeyou8286/bid-manager.git
cd bid-manager
npm install
```

### Configuration

Edit `config.json` to set your parameters:

```json
{
  "mtFixPrice": "3.41",
  "dzFixPrice": "4.55",
  "lowestPrice": "2.55",
  "mtBidThreshold": "4",
  "dzBidThreshold": "5",
  "cronSchedule": "5,15,25,35,45,55 12-22 * * *",
  "cookie": "your_dianping_session_cookie",
  "shopId": "your_shop_id",
  "campaignId": "your_campaign_id",
  "schedule": {
    "weekday": { "h14": 2, "h17": 3, "h19": 4, "h20": 5, "h21": 6 },
    "sunday":  { "h14": 2, "h16": 3, "h17": 4, "h19": 5, "h20": 6 }
  }
}
```

### Bidding Logic

| Time | Dianping (大众) | Meituan (美团) |
|------|-----------------|----------------|
| After 14:00 | Use lowest price | If competitor bid ≥ threshold → use fixed price, else bid +0.11 |
| Before 14:00 | If competitor bid > threshold → use fixed price, else bid +0.11 | Use lowest price |

### Running

**One-command deploy with PM2:**
```bash
bash deploy.sh
```

**Manual start:**
```bash
# Start bidding engine
pm2 start bid.js --name bid

# Start admin server
pm2 start server.js --name server

# Or use ecosystem config
pm2 start ecosystem.config.js
```

### Admin Dashboard

Once the server is running, open:
```
http://your-server-ip:3002/manager
```

Default password: configured in `server.js` (`ADMIN_PASSWORD`)

The dashboard allows you to:
- View PM2 process status (PID, uptime, restarts, memory)
- Start / Stop / Restart the bidding engine
- Edit pricing config and schedules
- Update your session cookie
- View live logs

## iOS App

A native iOS companion app (SwiftUI) is available in the `ios/` directory, providing the same admin functionality on mobile.

## License

MIT
