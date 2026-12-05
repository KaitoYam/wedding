import { questions } from "./questions.js";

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
  choicesList.replaceChildren(...choices.map((choice) => {
    const item = document.createElement("li");
    item.textContent = choice;
    return item;
  }));
  choicesSection.hidden = choices.length === 0;
  activeId = question.id;
  listPage.hidden = true;
  detailPage.hidden = false;
  document.title = question.title + "｜" + albumTitle;
  if (focus) heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", () => showPage(true));
showPage(false);
