import { questions } from "./questions.js";

import { quizApi, japanTime } from "./api.js";

const join = document.querySelector("#guest-join");
const guestMessage = document.querySelector("#guest-message");
let guest;
let saving = false;
let requestVersion = 0;
let pendingRefresh;

function renderGuest() {
  const phase = guest?.event.phase;
  const open = phase === "open";
  const status = {waiting:"受付開始前", open:"回答受付中", closed:"受付終了"}[phase] || "受付状況を確認中";
  const details = [status];
  if (open && guest.event.deadline) details.push("締切 " + japanTime(guest.event.deadline));
  if (guest?.name) details.push(guest.name + "さん　" + Object.keys(guest.answers).length + " / " + questions.length + "問回答済み");
  document.querySelector("#guest-status").textContent = details.join("　·　");
  join.hidden = !open || !!guest?.name;
  join.querySelector("button").disabled = saving;
  for (const button of choicesList.querySelectorAll("button")) {
    const selected = guest?.answers[activeId] === Number(button.value);
    button.disabled = saving || !open || !guest.name;
    button.setAttribute("aria-pressed",String(selected));
    button.closest("li").classList.toggle("answered", selected);
  }
}
async function refreshGuest() {
  if (saving || document.hidden || pendingRefresh === requestVersion) return;
  const version = requestVersion;
  pendingRefresh = version;
  try {
    const current = await quizApi("me");
    if (version !== requestVersion) return;
    if (guest && guest.event.round !== current.event.round) guestMessage.textContent = "";
    guest = current;
    if (guestMessage.dataset.error === "load") { guestMessage.textContent = ""; delete guestMessage.dataset.error; }
    renderGuest();
  } catch (err) {
    if (version !== requestVersion) return;
    guestMessage.dataset.error = "load";
    guestMessage.textContent = err.message;
  } finally {
    if (pendingRefresh === version) pendingRefresh = undefined;
  }
}
async function saveGuest(path, data) {
  if (saving) return;
  saving = true;
  ++requestVersion;
  delete guestMessage.dataset.error;
  guestMessage.textContent = "保存中…";
  renderGuest();
  try {
    guest = await quizApi(path,{...data,round:guest?.event.round ?? 0});
    guestMessage.textContent = path === "join" ? "参加しました。選択肢をタップして回答してください。" : "回答を保存しました。";
  } catch (err) {
    guestMessage.textContent = err.message;
    try { guest = await quizApi("me"); } catch {}
  } finally { saving = false; renderGuest(); }
}
join.addEventListener("submit",e => {
  e.preventDefault();
  saveGuest("join",{name:document.querySelector("#guest-name").value.trim()});
});
const albumTitle = document.title;
const listPage = document.querySelector("#questions");
const detailPage = document.querySelector("#question");
const list = document.querySelector("#question-list");
const heading = document.querySelector("#question-title");
const introduction = document.querySelector("#question-introduction");
const prompt = document.querySelector("#question-prompt");
const hint = document.querySelector("#question-hint");
const choicesCaption = document.querySelector("#choices-caption");
const number = document.querySelector("#question-number");
const frame = document.querySelector("#question-media");
const choicesSection = document.querySelector("#question-choices");
const choicesList = choicesSection.querySelector("ol");
const nextLink = document.querySelector("#question-next");
const cards = new Map();
let activeId;

function placeholder(question, message) {
  const artwork = document.createElement("span");
  artwork.className = "artwork";
  artwork.dataset.art = question.art;
  const shape = document.createElement("span");
  shape.className = "art-shape";
  shape.setAttribute("aria-hidden", "true");
  artwork.append(shape);
  if (message) {
    const label = document.createElement("span");
    label.className = "media-label";
    label.textContent = message;
    artwork.append(label);
  }
  return artwork;
}

function image(src, alt) {
  const element = document.createElement("img");
  element.src = src;
  element.alt = alt;
  element.decoding = "async";
  return element;
}

function setMedia(container, question, thumbnail = false) {
  const media = thumbnail && question.showMediaInThumbnail === false ? null : question.media;
  if (!thumbnail) container.style.aspectRatio = media?.aspectRatio ?? "";
  const previewSrc = media?.type === "video" ? media.poster : media?.src;
  const src = thumbnail ? previewSrc : media?.src;
  if (!src) {
    const label = thumbnail ? (media?.type === "video" ? "動画" : "") : "素材準備中";
    container.replaceChildren(placeholder(question, label));
    return;
  }

  let element;
  if (media.type === "video" && !thumbnail) {
    element = document.createElement("video");
    element.controls = true;
    element.playsInline = true;
    if (media.autoplayLoop) {
      element.defaultMuted = true;
      element.muted = true;
      element.loop = true;
      element.autoplay = true;
    }
    element.preload = media.autoplayLoop ? "auto" : "metadata";
    element.src = src;
    element.setAttribute("aria-label", media.alt || question.title + "の動画");
    if (media.poster) element.poster = media.poster;
  } else {
    element = image(src, thumbnail ? "" : (media.alt || question.title));
  }

  element.addEventListener("error", () => {
    if (element.parentElement !== container) return;
    const label = thumbnail ? "" : "素材を表示できませんでした";
    container.querySelector(".media-label")?.remove();
    element.replaceWith(placeholder(question, label));
  }, { once: true });
  container.replaceChildren(element);
  if (!thumbnail && media.caption) {
    const caption = document.createElement("span");
    caption.className = "media-label";
    caption.textContent = media.caption;
    container.append(caption);
  }
}

questions.forEach((question, index) => {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.className = "polaroid";
  link.href = "#" + question.id;
  const thumbnail = document.createElement("span");
  thumbnail.className = "media-frame";
  setMedia(thumbnail, question, true);

  const label = document.createElement("span");
  label.className = "card-number";
  label.textContent = String(index + 1).padStart(2, "0");
  label.setAttribute("aria-hidden", "true");
  thumbnail.append(label);

  const caption = document.createElement("span");
  caption.className = "caption";
  const captionText = question.cardTitle ?? question.title;
  const breakAfter = captionText.indexOf("＆") + 1;
  if (breakAfter) {
    caption.append(captionText.slice(0, breakAfter), document.createElement("wbr"), captionText.slice(breakAfter));
  } else {
    caption.textContent = captionText;
  }
  link.append(thumbnail, caption);
  item.append(link);
  list.append(item);
  cards.set(question.id, link);
});

function showPage(focus) {
  const index = questions.findIndex(({ id }) => "#" + id === location.hash);
  const question = questions[index];
  frame.querySelector("video")?.pause();
  if (!question) {
    detailPage.hidden = true;
    listPage.hidden = false;
    frame.replaceChildren();
    if (focus) (cards.get(activeId) || document.querySelector("#album-title")).focus();
    activeId = undefined;
    document.title = albumTitle;
    return;
  }

  const usesCards = question.choiceLayout === "cards";
  number.textContent = "第" + (index + 1) + "問" + (usesCards ? "" : "　" + question.title);
  heading.textContent = usesCards ? question.title : question.prompt;
  introduction.textContent = question.introduction ?? "";
  introduction.hidden = !question.introduction;
  prompt.textContent = usesCards ? question.prompt : "";
  prompt.hidden = !usesCards;
  hint.textContent = question.hint ? "ヒント　" + question.hint : "";
  hint.hidden = !question.hint;
  detailPage.dataset.choiceLayout = question.choiceLayout ?? "list";
  choicesCaption.textContent = question.choicesCaption ?? "";
  choicesCaption.hidden = !question.choicesCaption;
  choicesList.type = usesCards ? "A" : "1";
  setMedia(frame, question);
  const choices = question.choices ?? [];
  choicesList.replaceChildren(...choices.map((choice, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.value = String(index);
    button.textContent = choice;
    const letter = String.fromCharCode(65 + index);
    item.dataset.letter = letter;
    button.setAttribute("aria-label", letter + " " + choice);
    button.addEventListener("click", () => saveGuest("answer",{question:question.id, choice:index}));
    item.append(button);
    return item;
  }));
  choicesSection.hidden = choices.length === 0;
  const nextQuestion = questions[index + 1];
  nextLink.href = nextQuestion ? "#" + nextQuestion.id : "#questions";
  nextLink.textContent = nextQuestion ? "次の問題へ" : "問題一覧へ戻る";
  activeId = question.id;
  renderGuest();
  listPage.hidden = true;
  detailPage.hidden = false;
  document.title = question.title + "｜" + albumTitle;
  if (focus) heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", () => showPage(true));
showPage(false);
renderGuest();
refreshGuest();
setInterval(refreshGuest, 8000);
document.addEventListener("visibilitychange", refreshGuest);
window.addEventListener("pageshow", e => { if (e.persisted) refreshGuest(); });
