# Strava Pixoo Dashboard

Displays your live Strava running stats on a **Divoom Pixoo 64** pixel display. Polls the Strava API every 5 minutes and renders a custom pixel UI directly to the 64×64 LED matrix.

## What it shows

- **Latest run** — distance, pace, elapsed time, elevation gain
- **Weekly summary** — total distance vs weekly goal with progress bar
- **Route preview** — decoded polyline rendered as a pixel map
- **Kudos animation** — celebratory animation when you receive new kudos

## Stack

- **Node.js** (ES modules)
- **Strava API** — activity data and OAuth token refresh
- **Canvas** — renders each frame as a 64×64 pixel image
- **Divoom Pixoo 64 HTTP API** — sends frames directly to the display over local WiFi
- Custom **3×5 pixel font** engine for crisp text at tiny sizes

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

```env
PIXOO_IP=192.168.x.x            # Local IP of your Pixoo 64
STRAVA_CLIENT_ID=your_id
STRAVA_CLIENT_SECRET=your_secret
TOKEN_FILE=../path/to/strava_token.json
```

### 3. Strava OAuth
- Create an app at [strava.com/settings/api](https://strava.com/settings/api)
- Complete the initial OAuth flow to generate a `strava_token.json` with `access_token`, `refresh_token`, and `expires_at`
- The app will automatically refresh the token when it expires

### 4. Run
```bash
npm start
```

## Finding your Pixoo IP

Open the Divoom app → Device Settings — the local IP is listed there, or check your router's DHCP table.
