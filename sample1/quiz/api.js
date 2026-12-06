export async function quizApi(path, data) {
  let response;
  try {
    response = await fetch("/api/quiz/" + path, data === undefined ? {cache:"no-store"} : {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data), cache:"no-store"
    });
  } catch { throw new Error("通信できません。接続を確認してもう一度お試しください。"); }
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
    const err = new Error(body.message || "読み込めませんでした。もう一度お試しください。");
    err.status = response.status;
    throw err;
  }
  return body;
}
export function japanTime(ms) {
  return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(ms);
}
