# そらもよう（天気アプリ）

## 概要
都市名を入力すると、現在の天気と今後3日間の予報を表示するWebアプリです。

## 機能
- 都市名（日本語可）で検索
  - 「札幌」「渋谷区」のような省略形・区名でも、該当する都市を見つける
- 現在の天気（気温・天気・湿度・風速）を表示
  - データの時点（現地時刻）を表示
- 今後3日間の予報（天気・最高/最低気温・降水確率）を表示
- 読み込み中の表示
- エラー表示（都市が見つからない／通信に失敗した）

## 使用技術
- Next.js（App Router / 静的書き出し）
- JavaScript
- Tailwind CSS
- Open-Meteo API（Geocoding API / Forecast API）
- Cloudflare Pages

Weather data by [Open-Meteo.com](https://open-meteo.com/)
