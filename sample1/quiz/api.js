export async function quizApi(path, data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response;
  let body;
  try {
    const options = {cache: "no-store", signal: controller.signal};
    if (data !== undefined) {
      options.method = "POST";
      options.headers = {"Content-Type": "application/json"};
      options.body = JSON.stringify(data);
    }
    response = await fetch("/api/quiz/" + path, options);
    if (response.headers.get("content-type")?.includes("application/json")) {
      body = await response.json();
    }
  } catch {
    if (data !== undefined) throw new Error("通信が途切れました。処理結果を画面で確認してください。");
    throw new Error("通信できません。接続を確認してもう一度お試しください。");
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok || !body) {
    const err = new Error(body?.message || "読み込めませんでした。もう一度お試しください。");
    err.status = response.status;
    throw err;
  }
  return body;
}
export function japanTime(ms) {
  return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(ms);
}
