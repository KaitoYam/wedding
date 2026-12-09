import { questions } from "../../questions.js";
import { rankByScore } from "../../ranking.js";

const stage = document.querySelector("#stage");
const questionCount = questions.length;
const guests = Array.from({length: 50}, (_, index) => ({
  name: "テスト参加者 " + String(index + 1).padStart(2, "0"),
  finalScore: index === 49 ? 0 : 1 + index % questionCount
}));

function render() {
  const closed = stage.value === "closed";
  const participants = guests.map(({name, finalScore}, index) => {
    let answered = questionCount;
    if (!closed && index >= 40) answered = index === 49 ? 0 : 1 + index % (questionCount - 1);
    return {name, answered, score: Math.min(answered, finalScore)};
  });
  const complete = participants.filter(person => person.answered === questionCount).length;
  document.querySelector("#progress").textContent = "参加者50人のうち、全問回答済み " + complete + "人";
  document.querySelector("#title").textContent = closed ? "確定順位（テスト）" : "現在の順位（テスト・暫定）";
  const rows = rankByScore(participants).map(person => {
    const tr = document.createElement("tr");
    for (const label of [person.rank+"位", person.name, person.score+"問", person.answered+" / "+questionCount]) {
      tr.insertCell().textContent = label;
    }
    return tr;
  });
  document.querySelector("#ranking").replaceChildren(...rows);
}
stage.addEventListener("change", render);
render();
