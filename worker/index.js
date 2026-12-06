import { DurableObject } from "cloudflare:workers";
import { initialFingerprint } from "./initial-password.js";
import { questions } from "../sample1/quiz/questions.js";

const ROOT = "/api/quiz/";
const ADMIN = "__Host-wedding-admin";
const GUEST = "__Host-wedding-guest";
const DAY = 86400;
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async text => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
function cookie(request, name) {
  return request.headers.get("cookie")?.split(/; */).find(part => part.startsWith(name + "="))?.slice(name.length + 1) || "";
}
function setCookie(name, value, seconds) {
  return name + "=" + value + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" + seconds;
}
function json(body, status = 200, cookieValue) {
  const headers = {"cache-control":"no-store", "x-content-type-options":"nosniff"};
  if (cookieValue) headers["set-cookie"] = cookieValue;
  return Response.json(body, {status, headers});
}
const error = (message, status) => json({message}, status);
const closed = () => error("回答受付は終了しました。", 409);
function futureDeadline(value) {
  return Number.isSafeInteger(value) && value > Date.now() && value <= 8640000000000000;
}
function validChoice(id, choice) {
  const question = questions.find(q => q.id === id);
  return !!question && Number.isInteger(choice) && choice >= 0 && choice < question.choices.length;
}
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:encoder.encode(salt), iterations:100000}, key, 256));
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(ROOT)) return env.ASSETS.fetch(request);
    if (request.method !== "GET" && (request.headers.get("origin") !== url.origin ||
        !request.headers.get("content-type")?.startsWith("application/json"))) return error("送信元を確認できません。", 403);
    return env.QUIZ.getByName("wedding-2026-12-12").fetch(request);
  }
};

export class WeddingQuiz extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.kv = ctx.storage.kv;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS answers(guest TEXT NOT NULL, question TEXT NOT NULL, choice INTEGER NOT NULL, PRIMARY KEY(guest, question));
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY, count INTEGER NOT NULL, until_ms INTEGER NOT NULL);`);
  }
  event() {
    const event = this.kv.get("event") ?? {phase:"waiting", deadline:null};
    if (event.phase === "open" && event.deadline !== null && Date.now() >= event.deadline) {
      event.phase = "closed";
      event.closedAt = event.deadline;
      this.kv.put("event", event);
    }
    return event;
  }
  personal(id) {
    const guest = this.sql.exec("SELECT name FROM guests WHERE id=?", id).toArray()[0];
    const answers = Object.fromEntries(this.sql.exec("SELECT question, choice FROM answers WHERE guest=?", id).toArray().map(a => [a.question, a.choice]));
    return {event:this.event(), name:guest?.name || "", answers};
  }
  summary() {
    const event = this.event();
    const key = this.kv.get("key") ?? {};
    const counts = Object.fromEntries(questions.map(q => [q.id, Array(q.choices.length).fill(0)]));
    const people = this.sql.exec("SELECT guests.id, name, question, choice FROM guests LEFT JOIN answers ON answers.guest=guests.id ORDER BY guests.rowid").toArray();
    const results = new Map();
    for (const {id,name,question,choice} of people) {
      if (!results.has(id)) results.set(id, {name, answered:0, score:0});
      if (!question) continue;
      counts[question][choice]++;
      const row = results.get(id);
      row.answered++;
      if (key[question] === choice) row.score++;
    }
    const rows = [...results.values()].sort((a,b) => b.score-a.score);
    const rankingCleared = event.phase === "closed" && this.kv.get("rankingClearedAt") === event.closedAt;
    const ranked = !rankingCleared && event.phase !== "waiting" && questions.every(q => validChoice(q.id,key[q.id]));
    let rank = 0;
    const ranking = ranked ? rows.map((row,i) => {
      if (!i || rows[i-1].score !== row.score) rank = i+1;
      return {...row, rank};
    }) : null;
    return {event, key, counts, rankingCleared, participants:rows.length, complete:rows.filter(r=>r.answered === questions.length).length, ranking};
  }
  async fetch(request) {
    const path = new URL(request.url).pathname.slice(ROOT.length);
    const read = request.method === "GET";
    if (!read && request.method !== "POST") return error("対象外の操作です。",405);
    let data = {};
    if (!read) {
      if (Number(request.headers.get("content-length")) > 4096) return error("入力が長すぎます。",413);
      try { const raw = await request.text(); if (raw.length > 4096) return error("入力が長すぎます。",413); data = JSON.parse(raw); }
      catch { return error("入力を確認してください。",400); }
      if (!data || typeof data !== "object" || Array.isArray(data)) return error("入力を確認してください。",400);
    }
    if (path.startsWith("admin/")) return this.admin(path.slice(6), read, data, request);
    let id = cookie(request, GUEST);
    if (path === "me" && read) {
      let created;
      if (!/^[0-9a-f]{64}$/.test(id)) { id = token(); created = setCookie(GUEST,id,30*DAY); }
      return json(this.personal(id),200,created);
    }
    if (read || !["join","answer"].includes(path)) return error("ページが見つかりません。",404);
    if (!/^[0-9a-f]{64}$/.test(id)) return error("Cookieを有効にしてページを開き直してください。",401);
    return this.ctx.storage.transactionSync(() => {
      const event = this.event();
      if (event.phase === "closed") return closed();
      if (event.phase !== "open") return error("受付開始をお待ちください。",409);
      if ((data.round ?? 0) !== (event.round ?? 0)) return error("受付が新しくなりました。ページを更新してからご参加ください。",409);
      if (path === "join") {
        const name = typeof data.name === "string" && data.name.trim();
        if (!name || name.length > 30) return error("お名前を30文字以内で入力してください。",400);
        this.sql.exec("INSERT INTO guests VALUES(?,?) ON CONFLICT(id) DO NOTHING",id,name);
      } else {
        if (!this.sql.exec("SELECT 1 FROM guests WHERE id=?",id).toArray().length) return error("参加名を登録してください。",401);
        if (!validChoice(data.question,data.choice)) return error("選択肢をご確認ください。",400);
        this.sql.exec("INSERT INTO answers VALUES(?,?,?) ON CONFLICT(guest,question) DO UPDATE SET choice=excluded.choice",id,data.question,data.choice);
      }
      return json(this.personal(id));
    });
  }
  async admin(path, read, data, request) {
    if (path === "login" && !read) {
      const ip = request.headers.get("CF-Connecting-IP") || "local";
      const now = Date.now();
      this.sql.exec("DELETE FROM attempts WHERE until_ms<=?",now);
      const attempt = this.sql.exec("SELECT count FROM attempts WHERE ip=?",ip).toArray()[0];
      if (attempt?.count >= 10) return error("しばらく時間をおいてお試しください。",429);
      this.sql.exec("INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET count=count+1",ip,now+300000);
      if (typeof data.password !== "string" || data.password.length > 256) return error("パスワードをご確認ください。",401);
      const saved = this.kv.get("password");
      const hash = saved ? await passwordHash(data.password,saved.salt) : await digest(data.password);
      const session = token();
      const sessionId = await digest(session);
      if (hash !== (saved?.hash ?? initialFingerprint) || this.kv.get("password")?.hash !== saved?.hash) return error("パスワードをご確認ください。",401);
      this.sql.exec("DELETE FROM attempts WHERE ip=?",ip);
      this.sql.exec("DELETE FROM sessions WHERE expires<=?",now);
      this.sql.exec("INSERT INTO sessions VALUES(?,?)",sessionId,now+12*3600000);
      return json({ok:true},200,setCookie(ADMIN,session,12*3600));
    }
    const sessionId = await digest(cookie(request,ADMIN));
    const authenticated = () => this.sql.exec("SELECT 1 FROM sessions WHERE id=? AND expires>?",sessionId,Date.now()).toArray().length > 0;
    if (!authenticated()) return error("ログインしてください。",401);
    if (path === "summary" && read) return json(this.summary());
    if (read) return error("対象外の操作です。",405);
    if (path === "logout") {
      this.sql.exec("DELETE FROM sessions WHERE id=?",sessionId);
      return json({ok:true},200,setCookie(ADMIN,"",0));
    }
    if (path === "password") {
      if (typeof data.password !== "string" || data.password.length < 12 || data.password.length > 256) return error("12〜256文字で入力してください。",400);
      const salt = token();
      const hash = await passwordHash(data.password,salt);
      if (!authenticated()) return error("再度ログインしてください。",401);
      this.ctx.storage.transactionSync(() => { this.kv.put("password",{salt,hash}); this.sql.exec("DELETE FROM sessions"); });
      return json({ok:true},200,setCookie(ADMIN,"",0));
    }
    if (path === "key") {
      if (!questions.every(q => validChoice(q.id,data.key?.[q.id]))) return error("全問の正解を選択してください。",400);
      this.kv.put("key",Object.fromEntries(questions.map(q=>[q.id,data.key[q.id]])));
      return json(this.summary());
    }
    const event = this.event();
    if (path === "reset-ranking" || path === "recalculate-ranking") {
      if (event.phase !== "closed" || data.closedAt !== event.closedAt) {
        return error("受付状態が変わりました。最新の順位を確認してください。",409);
      }
      if (path === "reset-ranking") this.kv.put("rankingClearedAt",event.closedAt);
      else this.kv.delete("rankingClearedAt");
      return json(this.summary());
    }
    if (path === "reset-responses") {
      return this.ctx.storage.transactionSync(() => {
        const participants = this.sql.exec("SELECT COUNT(*) AS n FROM guests").one().n;
        const answers = this.sql.exec("SELECT COUNT(*) AS n FROM answers").one().n;
        if (data.round !== (event.round ?? 0) || data.phase !== event.phase ||
            data.participants !== participants || data.answers !== answers) {
          return error("回答状況が変わりました。最新の件数を確認してからもう一度お試しください。",409);
        }
        this.sql.exec("DELETE FROM answers");
        this.sql.exec("DELETE FROM guests");
        this.kv.delete("rankingClearedAt");
        this.kv.put("event",{phase:"waiting",deadline:null,round:data.round+1});
        return json(this.summary());
      });
    }
    if (path === "reopen") {
      if (event.phase !== "closed" || data.closedAt !== event.closedAt) {
        return error("受付状態が変わりました。最新の状態を確認してください。",409);
      }
      let deadline;
      switch (data.mode) {
        case "five-minutes": deadline = Date.now() + 5 * 60000; break;
        case "manual": deadline = null; break;
        case "scheduled":
          if (!futureDeadline(data.deadline)) return error("未来の締切日時を指定してください。",400);
          deadline = data.deadline;
          break;
        default: return error("再開後の締切方法を選んでください。",400);
      }
      this.kv.put("event",{phase:"open",deadline,round:event.round ?? 0});
      this.kv.delete("rankingClearedAt");
      return json(this.summary());
    }
    if (event.phase === "closed") return closed();
    if (path === "deadline") {
      if (data.deadline !== null && !futureDeadline(data.deadline)) return error("未来の締切日時を指定してください。",400);
      event.deadline = data.deadline;
    } else if (path === "open" && event.phase === "waiting") {
      if (event.deadline !== null && event.deadline <= Date.now()) return error("締切日時を更新してください。",400);
      event.phase = "open";
    } else if (path === "close" && event.phase === "open") {
      event.phase = "closed";
      event.closedAt = Date.now();
    } else return error("現在この操作はできません。",409);
    this.kv.put("event",event);
    return json(this.summary());
  }
}
