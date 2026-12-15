// useState やクリックなどのイベントはブラウザ側でしか動かないので、
// このファイルを「クライアントコンポーネント」として宣言する
"use client";

import { useState } from "react";
import {
  getWeather,
  describeWeather,
  formatDate,
  formatUpdatedAt,
  ERROR_NOT_FOUND,
} from "@/lib/weather";

export default function Home() {
  const [query, setQuery] = useState("");
  const [weather, setWeather] = useState(null); // 取得した天気データ
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // async を付けると、この関数の中で await が使える
  async function handleSubmit(event) {
    event.preventDefault(); // フォーム送信によるページ再読み込みを止める
    const cityName = query.trim();
    if (!cityName || isLoading) return;

    setIsLoading(true);
    setError("");

    // try の中で起きたエラー（getWeather内の throw も含む）は catch に飛ぶ
    try {
      // getWeather の通信がすべて終わるまで待ってから、次の行へ進む
      const result = await getWeather(cityName);
      setWeather(result);
    } catch (e) {
      setWeather(null);
      setError(
        e.message === ERROR_NOT_FOUND
          ? `「${cityName}」が見つかりませんでした。別の名前で試してください。`
          : "通信に失敗しました。時間をおいてもう一度お試しください。"
      );
    } finally {
      // 成功しても失敗しても、最後に必ず読み込み中を解除する
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-400 via-sky-200 to-amber-50 text-slate-800">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="mb-6 text-center text-3xl font-bold tracking-wide text-white drop-shadow">
          そらもよう
        </h1>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="都市名（例: 札幌）"
            aria-label="都市名"
            // スマホのキーボードの決定キーを「検索」表示にする
            enterKeyHint="search"
            className="min-w-0 flex-1 rounded-full bg-white/80 px-5 py-3 shadow-inner outline-none ring-sky-500 placeholder:text-slate-400 focus:ring-2"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-full bg-sky-600 px-6 py-3 font-semibold text-white shadow transition hover:bg-sky-700 disabled:opacity-50"
          >
            検索
          </button>
        </form>

        <div className="mt-8" aria-live="polite">
          {isLoading && (
            <div className="flex flex-col items-center gap-3 py-10 text-white">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/40 border-t-white" />
              <p>読み込み中…</p>
            </div>
          )}

          {!isLoading && error && (
            <p className="rounded-2xl bg-rose-50 px-5 py-4 text-rose-700 shadow">
              {error}
            </p>
          )}

          {!isLoading && weather && <WeatherView weather={weather} />}
        </div>
      </main>

      <footer className="space-y-1 py-6 text-center text-sm text-slate-500">
        <p>
          Weather data by{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-sky-700"
          >
            Open-Meteo.com
          </a>
        </p>
        <p>
          by <span className="brand font-semibold text-sky-700">さんべい</span>
        </p>
      </footer>
    </div>
  );
}

// 天気の表示部分（現在の天気＋3日間予報）
function WeatherView({ weather }) {
  const { city, current, daily } = weather;
  const now = describeWeather(current.weatherCode, current.isDay);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white/70 p-6 text-center shadow-lg backdrop-blur">
        <h2 className="text-2xl font-bold">{city.name}</h2>
        <p className="text-sm text-slate-500">{city.region}</p>
        <div className="my-4 text-7xl">{now.icon}</div>
        <p className="text-5xl font-light">
          {Math.round(current.temperature)}
          <span className="text-2xl">℃</span>
        </p>
        <p className="mt-1 text-lg">{now.label}</p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-sky-50 py-3">
            <p className="text-slate-500">湿度</p>
            <p className="text-lg font-semibold">{current.humidity}%</p>
          </div>
          <div className="rounded-2xl bg-sky-50 py-3">
            <p className="text-slate-500">風速</p>
            {/* toFixed(1) で小数第1位までに丸める（3.41 → "3.4"） */}
            <p className="text-lg font-semibold">
              {current.windSpeed.toFixed(1)} m/s
            </p>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          {formatUpdatedAt(current.time)} 時点（現地時刻）
        </p>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {daily.map((day) => {
          const info = describeWeather(day.weatherCode);
          return (
            <div
              key={day.date}
              className="rounded-2xl bg-white/60 p-3 text-center shadow backdrop-blur"
            >
              <p className="text-sm font-semibold">{formatDate(day.date)}</p>
              <p className="my-2 text-3xl">{info.icon}</p>
              <p className="text-xs text-slate-500">{info.label}</p>
              <p className="mt-1 text-sm">
                <span className="text-rose-500">{Math.round(day.max)}°</span>
                {" / "}
                <span className="text-sky-600">{Math.round(day.min)}°</span>
              </p>
              {/* ?? は「左が null / undefined なら右を使う」演算子。データがない日は「-」 */}
              <p className="mt-1 text-xs text-sky-700">
                ☔ {day.rainChance ?? "-"}
                {day.rainChance != null && "%"}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
