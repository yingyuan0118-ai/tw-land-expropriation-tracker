# 台灣區段徵收農地追蹤

靜態網站(Leaflet 地圖 + Chart.js),部署於 GitHub Pages;GitHub Actions 每日台灣時間 00:00 更新。

## 功能
- 地圖點選/文字搜尋計畫
- 區段徵收十階段流程表,標示目前進度
- 農地實價登錄:中位數、平均數、眾數,可調時間區間、單位、月/季/年
- 都市計畫書與政府資料連結
- 每日更新;有變動時自動開 Issue(GitHub 會寄信通知),可選 Telegram

## 啟用
1. Settings → Pages → Source 選 **GitHub Actions**
2. Actions → Daily update → Run workflow 測試
3. (選用)Settings → Secrets 新增 `TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID`

## 新增計畫
編輯 `data/projects.json`:`stage` 為 0–9 的流程索引;`price_filter` 的 `city_code` 為實價登錄縣市代碼(A臺北、B臺中、E高雄、F新北、H桃園…),`keywords` 比對地段/門牌;`watch_urls` 為要監測變動的公告網頁。

## 注意
`demo: true` 的項目為示範資料,尚未核實。進度需人工或另寫爬蟲對照官方公告。
