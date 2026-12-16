// Open-Meteo API とのやりとりをまとめたファイル
// 画面（page.js）から「データ取得」の責務を切り離しておくと、どちらも読みやすくなる

// ------------------------------------------------------------
// 【fetch と async/await のかんたん解説】
// - fetch(url) は「URLにリクエストを送る」関数。結果はすぐには返らず、
//   「あとで結果が入る箱（Promise）」を返す。
// - async を付けた関数の中では await が使える。
//   await は「Promiseの結果が届くまでここで待つ」という意味。
//   待っている間もブラウザは固まらない（他の処理は進む）。
// - async 関数自体も Promise を返すので、呼び出す側でも await して結果を受け取る。
// - 通信エラーや自分で throw したエラーは、呼び出し側の try/catch で受け取れる。
// ------------------------------------------------------------

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// 1回の通信を待つ最大時間（10秒）
const REQUEST_TIMEOUT_MS = 10000;

// 画面側で「都市が見つからない」と「通信失敗」を区別するための目印
export const ERROR_NOT_FOUND = "NOT_FOUND";
export const ERROR_NETWORK = "NETWORK";

// fetch してJSONを返す共通関数
async function fetchJson(url) {
  let response;
  try {
    // await で「サーバーから返事が来るまで」待つ
    // fetch には制限時間がないため、返事が来ないといつまでも待ち続けてしまう。
    // AbortSignal.timeout(ミリ秒) を渡すと、その時間を過ぎたら通信を中断（abort）し、
    // fetch がエラーになる → 下の catch に入り「通信に失敗」として扱える
    response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    // ネット未接続や時間切れで、通信が完了しなかった場合はここに来る
    throw new Error(ERROR_NETWORK);
  }

  // 注意: fetch は 404 や 500 でもエラーにならない（返事は来ているため）
  // なので response.ok（ステータスが200番台か）を自分で確認する
  if (!response.ok) {
    throw new Error(ERROR_NETWORK);
  }

  // 本文をJSONとして読み取る処理も時間がかかるので、これも await する
  return await response.json();
}

// 1つの名前で Geocoding API を検索し、候補の配列を返す
async function searchByName(name) {
  // URLSearchParams を使うと、日本語などを安全にURL用の文字へ変換（エンコード）してくれる
  const params = new URLSearchParams({
    name,
    count: "10",
    language: "ja",
    format: "json",
  });
  const data = await fetchJson(`${GEOCODING_URL}?${params}`);
  // 見つからないとき、Open-Meteo は results 自体を返さないので空配列にする
  return data.results ?? [];
}

// 検索する名前の一覧を作る（不要な語尾は足さず、リクエスト数を減らす）
function buildSearchNames(cityName) {
  // すでに「市」で終わっていれば、そのままで見つかるので1回だけ検索
  // 例: 札幌市 → ["札幌市"]（以前は「札幌市市」「札幌市都」も検索していた）
  if (cityName.endsWith("市")) {
    return [cityName];
  }
  // 「区」の場合、「中央区」はそのまま登録されているが、「渋谷区」は「渋谷」で登録されている。
  // そのため「区」ありと「区」なしの両方で検索する
  // slice(0, -1) は「最後の1文字を除いた文字列」を返す（渋谷区 → 渋谷）
  if (cityName.endsWith("区")) {
    return [cityName, cityName.slice(0, -1)];
  }
  // 「都」で終わる場合、「都」は足さないが「市」は足す。
  // 「京都」は「都」で終わるが、登録名は「京都市」なので、市を足さないと見つからない
  if (cityName.endsWith("都")) {
    return [cityName, `${cityName}市`];
  }
  return [cityName, `${cityName}市`, `${cityName}都`];
}

// 都市名 → 緯度経度・表示名
async function searchCity(cityName) {
  // Open-Meteo は2文字の名前だと完全一致しか返さないため、
  // 「札幌」は0件、「横浜」は青森の同名の町がヒットしてしまう。
  // そこで「札幌」「札幌市」「札幌都」のように語尾を足して検索し、人口が最も多い候補を選ぶ。
  // Promise.all は「複数の通信を同時に始めて、全部終わるまで待つ」書き方。
  // 1つずつ await するより速い。
  const resultLists = await Promise.all(
    buildSearchNames(cityName).map(searchByName)
  );
  const candidates = resultLists.flat();

  if (candidates.length === 0) {
    throw new Error(ERROR_NOT_FOUND);
  }

  // 人口の多い順に並べて先頭を採用（人口データがない地点は0扱い）
  candidates.sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
  const city = candidates[0];
  return {
    name: city.name,
    region: [city.admin1, city.country].filter(Boolean).join("・"),
    latitude: city.latitude,
    longitude: city.longitude,
  };
}

// 緯度経度 → 現在の天気＋日ごとの予報
async function fetchForecast(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    // is_day: その地点が今「昼」なら1、「夜」なら0
    current:
      "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    wind_speed_unit: "ms", // 日本でなじみのある m/s で受け取る
    timezone: "auto", // 現地の日付で日ごとの予報を区切る
    forecast_days: "4", // 今日＋今後3日間
  });
  return await fetchJson(`${FORECAST_URL}?${params}`);
}

// 画面から呼ぶのはこの関数だけ
export async function getWeather(cityName) {
  // 経度緯度がわからないと天気を取れないので、順番に await する
  const city = await searchCity(cityName);
  const forecast = await fetchForecast(city.latitude, city.longitude);

  const current = {
    temperature: forecast.current.temperature_2m,
    humidity: forecast.current.relative_humidity_2m,
    windSpeed: forecast.current.wind_speed_10m,
    weatherCode: forecast.current.weather_code,
    isDay: forecast.current.is_day === 1, // 1/0 を true/false に変換しておく
    // "2026-12-08T14:15" のような、その都市の現地時刻の文字列
    time: forecast.current.time,
  };

  // daily は「項目ごとの配列」で返ってくるので、「日ごとのオブジェクト」に組み替える
  // slice(1) で先頭（今日）を除き、明日からの3日分にする
  const daily = forecast.daily.time
    .map((date, i) => ({
      date,
      weatherCode: forecast.daily.weather_code[i],
      max: forecast.daily.temperature_2m_max[i],
      min: forecast.daily.temperature_2m_min[i],
      // 地点や日によってはデータがなく null が入ることがある
      rainChance: forecast.daily.precipitation_probability_max[i],
    }))
    .slice(1);

  return { city, current, daily };
}

// WMO天気コード → 日本語ラベルと絵文字
// https://open-meteo.com/en/docs の「WMO Weather interpretation codes」より
// isDay = true は「引数を省略したら true を使う」という意味（デフォルト引数）。
// 日ごとの予報は昼夜の区別がないので、省略して昼のアイコンを使う
export function describeWeather(code, isDay = true) {
  // 太陽が描かれているのは晴れ系だけなので、夜はそこだけ月に切り替える
  if (code === 0) return { label: "快晴", icon: isDay ? "☀️" : "🌙" };
  if (code <= 2) return { label: "晴れ", icon: isDay ? "🌤️" : "🌙" };
  if (code === 3) return { label: "くもり", icon: "☁️" };
  if (code <= 48) return { label: "霧", icon: "🌫️" };
  if (code <= 57) return { label: "霧雨", icon: "🌦️" };
  if (code <= 67) return { label: "雨", icon: "🌧️" };
  if (code <= 77) return { label: "雪", icon: "❄️" };
  if (code <= 82) return { label: "にわか雨", icon: "🌦️" };
  if (code <= 86) return { label: "にわか雪", icon: "🌨️" };
  return { label: "雷雨", icon: "⛈️" };
}

// "2026-12-08T14:15" → "12/8 14:15"
// new Date() に渡すと「ブラウザの」時刻として解釈されてしまうため、
// 文字列を切り出して、その都市の現地時刻のまま表示する
export function formatUpdatedAt(timeString) {
  const [date, time] = timeString.split("T");
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d} ${time}`;
}

// "2026-12-01" → "12/1（火）"
// new Date("2026-12-01") はUTC扱いになり日付がズレることがあるため、
// 年・月・日に分けてローカル時刻で組み立てる（7月ToDoのノウハウ）
export function formatDate(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];
  return `${m}/${d}（${weekday}）`;
}
