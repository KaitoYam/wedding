export function rankByScore(participants) {
  const sorted = [...participants].sort((a, b) => b.score - a.score);
  let rank = 0;
  return sorted.map((person, index) => {
    if (index === 0 || person.score !== sorted[index - 1].score) rank = index + 1;
    return {...person, rank};
  });
}
