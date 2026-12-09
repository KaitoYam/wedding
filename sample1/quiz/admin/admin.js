import {quizApi,japanTime} from "../api.js";
import {questions} from "../questions.js";
const get = id => document.getElementById(id);
const api = (path,data) => quizApi("admin/" + path,data);
const notice = get("notice");
let busy = false;
let revision = 0;
let pendingRefresh;
let deadlineEdited = false;
let keyEdited = false;
let closedAtShown;
let responseCounts;
let resetSnapshot;
const resetDialog = get("reset-dialog");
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
    if (resetDialog.open) resetDialog.close();
    resetSnapshot = responseCounts = null;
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
  responseCounts = {
    phase, round:data.event.round ?? 0, participants:data.participants,
    answers:Object.values(data.counts).flat().reduce((sum,n)=>sum+n,0)
  };
  get("reset-ranking").hidden = phase !== "closed" || !data.ranking?.length;
  get("recalculate-ranking").hidden = !data.rankingCleared;
  get("ranking-table").hidden = !data.ranking?.length;
  get("ranking-title").textContent = {waiting:"順位",open:"現在の順位（暫定）",closed:"確定順位"}[phase];
  let rankingMessage;
  if (data.rankingCleared) rankingMessage = "順位をリセットしました。保存済みの回答から再集計できます。";
  else if (phase === "waiting") rankingMessage = "受付開始後、ここに現在の順位が表示されます。";
  else if (!data.ranking) rankingMessage = "「採点用の正解を設定」で全5問の正解を登録してください。";
  else if (!data.ranking.length) rankingMessage = "参加者はまだいません。";
  else rankingMessage = phase === "open" ? "回答途中の方も含め、正解数で5秒ごとに更新します。同点は同順位です。" : "全5問・同点は同順位";
  get("ranking-status").textContent = rankingMessage;
  get("ranking").replaceChildren(...(data.ranking || []).map(r=>row([r.rank+"位",r.name,r.score+"問",r.answered+" / "+questions.length])));
  if (!keyEdited) for (const q of questions) get("key-form").elements[q.id].value = data.key[q.id] ?? "";
  get("updated").textContent = new Date().toLocaleTimeString("ja-JP") + " 更新（5秒ごとに自動更新）";
}
async function refresh() {
  if (busy || document.hidden || pendingRefresh === revision) return;
  const id = revision;
  pendingRefresh = id;
  try { const data = await api("summary"); if (id === revision) { render(data); if (notice.dataset.refresh) {notice.textContent=""; delete notice.dataset.refresh;} } }
  catch (err) {
    if (id !== revision) return;
    if (err.status === 401) signedIn(false);
    else { notice.textContent = err.message; notice.dataset.refresh = "1"; }
  } finally {
    if (pendingRefresh === id) pendingRefresh = undefined;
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
get("reset-ranking").onclick = () => {
  if (confirm("順位だけをリセットしますか？ 参加者・回答・正解は保存され、いつでも再集計できます。")) {
    action(async () => {
      render(await api("reset-ranking",{closedAt:closedAtShown}));
      return "順位をリセットしました。";
    });
  }
};
get("recalculate-ranking").onclick = () => action(async () => {
  render(await api("recalculate-ranking",{closedAt:closedAtShown}));
  return "保存済みの回答から順位を再集計しました。";
});
get("reset-responses").onclick = () => {
  resetSnapshot = {...responseCounts};
  get("reset-counts").textContent = "参加登録 " + resetSnapshot.participants + "人分、回答 " + resetSnapshot.answers + "件、および順位を消去します。";
  resetDialog.showModal();
};
get("cancel-reset").onclick = () => resetDialog.close();
get("confirm-reset").onclick = () => {
  const target = resetSnapshot;
  resetDialog.close();
  action(async () => {
    const summary = await api("reset-responses",target);
    deadlineEdited = false;
    render(summary);
    return "回答状況をリセットし、受付開始前に戻しました。";
  });
};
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
