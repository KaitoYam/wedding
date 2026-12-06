import {quizApi,japanTime} from "../api.js";
import {questions} from "../questions.js";
const get = id => document.getElementById(id);
const api = (path,data) => quizApi("admin/" + path,data);
const notice = get("notice");
let busy = false;
let revision = 0;
let deadlineEdited = false;
let keyEdited = false;
let closedAtShown;
const reopenDialog = get("reopen-dialog");
const reopenForm = get("reopen-form");

function updateReopenDate() {
  const scheduled = reopenForm.elements.mode.value === "scheduled";
  get("reopen-date-label").hidden = !scheduled;
  reopenForm.elements.deadline.disabled = !scheduled;
}
for (const [i,q] of questions.entries()) {
  const label = document.createElement("label");
  label.textContent = "第" + (i+1) + "問　" + q.title;
  const select = document.createElement("select");
  select.name = q.id; select.required = true;
  select.add(new Option("正解を選択",""));
  q.choices.forEach((choice,j) => select.add(new Option(String.fromCharCode(65+j) + "　" + choice.replace(/\s+/g," "),String(j))));
  label.append(select); get("key-fields").append(label);
}
function signedIn(active) {
  get("login").hidden = active;
  get("dashboard").hidden = !active;
  if (!active) {
    if (reopenDialog.open) reopenDialog.close();
    closedAtShown = undefined;
    deadlineEdited = keyEdited = false;
    get("key-form").reset();
    get("password-form").reset();
    get("ranking").replaceChildren();
  }
}
function row(values) {
  const tr = document.createElement("tr");
  for (const value of values) { const td = document.createElement("td"); td.textContent = value; tr.append(td); }
  return tr;
}
function render(data) {
  signedIn(true);
  const {phase,deadline,closedAt} = data.event;
  get("phase").textContent = {waiting:"受付開始前",open:"受付中",closed:"受付終了"}[phase];
  get("deadline").textContent = phase === "closed" ? japanTime(closedAt) + " 締切済み" : deadline ? japanTime(deadline) : "日時指定なし";
  get("deadline-form").hidden = phase === "closed";
  if (!deadlineEdited) get("deadline-form").elements.deadline.value = deadline ? new Date(deadline+9*3600000).toISOString().slice(0,16) : "";
  get("open").hidden = phase !== "waiting"; get("close").hidden = phase !== "open";
  if (reopenDialog.open && (phase !== "closed" || closedAtShown !== closedAt)) reopenDialog.close();
  closedAtShown = closedAt;
  get("reopen").hidden = phase !== "closed";
  get("participants").textContent = data.participants + "人"; get("complete").textContent = data.complete + "人";
  get("counts").replaceChildren(...questions.map((q,i) => {
    const votes = data.counts[q.id];
    return row(["第" + (i+1) + "問",votes.reduce((a,b)=>a+b,0),...votes]);
  }));
  get("ranking-table").hidden = !data.ranking?.length;
  get("ranking-status").textContent = phase !== "closed" ? "受付を締め切ると順位が確定します。" : !data.ranking ? "全問の正解を登録すると順位が表示されます。" : data.ranking.length ? "全5問・同点は同順位" : "参加者はまだいません。";
  get("ranking").replaceChildren(...(data.ranking || []).map(r=>row([r.rank+"位",r.name,r.score+"問"])));
  if (!keyEdited) for (const q of questions) get("key-form").elements[q.id].value = data.key[q.id] ?? "";
  get("updated").textContent = new Date().toLocaleTimeString("ja-JP") + " 更新（5秒ごとに自動更新）";
}
async function refresh() {
  if (busy || document.hidden) return;
  const id = ++revision;
  try { const data = await api("summary"); if (id === revision) { render(data); if (notice.dataset.refresh) {notice.textContent=""; delete notice.dataset.refresh;} } }
  catch (err) {
    if (id !== revision) return;
    if (err.status === 401) signedIn(false);
    else { notice.textContent = err.message; notice.dataset.refresh = "1"; }
  }
}
async function action(work) {
  if (busy) return;
  busy = true; ++revision;
  delete notice.dataset.refresh;
  notice.textContent = "処理中…";
  try { notice.textContent = await work(); }
  catch (err) { notice.textContent = err.message; if (err.status === 401) signedIn(false); }
  finally { busy = false; }
  await refresh();
}
function form(id,handler) {
  get(id).addEventListener("submit",e => { e.preventDefault(); action(()=>handler(e.target)); });
}
form("login-form",async f => { await api("login",{password:f.elements.password.value}); f.reset(); return ""; });
get("deadline-form").oninput = () => { deadlineEdited = true; };
get("key-form").onchange = () => { keyEdited = true; };
form("deadline-form",async f => {
  await api("deadline",{deadline:Date.parse(f.elements.deadline.value + ":00+09:00")});
  deadlineEdited = false; return "締切日時を保存しました。";
});
get("clear").onclick = () => action(async()=>{ await api("deadline",{deadline:null}); deadlineEdited=false; return "日時指定を解除しました。"; });
get("open").onclick = () => action(async()=>{ await api("open",{}); return "回答受付を開始しました。"; });
get("close").onclick = () => {
  if (confirm("全5問の受付を終了します。再開するまで回答の追加・変更はできません。締め切りますか？"))
    action(async()=>{ await api("close",{}); return "全問を締め切りました。答え合わせを始められます。"; });
};
get("reopen").onclick = () => {
  reopenForm.reset();
  updateReopenDate();
  reopenDialog.showModal();
};
get("cancel-reopen").onclick = () => reopenDialog.close();
reopenForm.elements.mode.onchange = updateReopenDate;
form("reopen-form",async f => {
  const mode = f.elements.mode.value;
  const payload = {mode, closedAt:closedAtShown};
  if (mode === "scheduled") {
    payload.deadline = Date.parse(f.elements.deadline.value + ":00+09:00");
    if (!Number.isFinite(payload.deadline) || payload.deadline <= Date.now()) {
      f.elements.deadline.setCustomValidity("未来の締切日時を指定してください。");
      f.elements.deadline.reportValidity();
      f.elements.deadline.setCustomValidity("");
      return "";
    }
  }
  reopenDialog.close();
  const summary = await api("reopen",payload);
  deadlineEdited = false;
  render(summary);
  return "これまでの回答を引き継いで、受付を再開しました。";
});
form("key-form",async f=>{
  const key = Object.fromEntries(questions.map(q=>[q.id,Number(f.elements[q.id].value)]));
  await api("key",{key}); keyEdited=false; return "全問の正解を保存しました。";
});
form("password-form",async f=>{
  if (f.elements.password.value !== f.elements.confirmation.value) throw new Error("確認用パスワードが一致しません。");
  await api("password",{password:f.elements.password.value}); signedIn(false); return "変更しました。新しいパスワードでログインしてください。";
});
get("logout").onclick = () => action(async()=>{ await api("logout",{}); signedIn(false); return "ログアウトしました。"; });
refresh();
setInterval(()=>{ if (!get("dashboard").hidden || get("login").hidden) refresh(); },5000);
document.addEventListener("visibilitychange",refresh);
