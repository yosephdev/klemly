const NEGATIVE_WORDS = [
  "terrible","awful","hate","annoying","frustrated","broken","useless","ridiculous",
  "stupid","worst","give up","waste","disappointing","unhappy","angry","upset",
  "horrible","pathetic","unacceptable","absurd","trash","garbage","scam",
  "rip off","not working","keeps breaking","wasted","fed up","sick of",
  "so bad","very bad","really bad","never works","doesnt work","dont work"
];
const POSITIVE_WORDS = [
  "great","love","excellent","amazing","perfect","helpful","thank","wonderful",
  "fantastic","awesome","brilliant","superb","outstanding","impressive",
  "happy","pleased","satisfied","appreciate","easy","quick","fast","recommend"
];

function scoreSentiment(messages) {
  const text = messages.map(m => m.content.toLowerCase()).join(" ");
  let score = 0;
  for (const w of NEGATIVE_WORDS) if (text.includes(w)) score += 12;
  for (const w of POSITIVE_WORDS) if (text.includes(w)) score -= 8;
  return Math.max(0, Math.min(100, 50 + score));
}

function sentimentLabel(score) {
  if (score >= 70) return { label: "frustrated", color: "#ef4444", emoji: "😤" };
  if (score >= 40) return { label: "neutral",    color: "#f59e0b", emoji: "😐" };
  return               { label: "happy",       color: "#22c55e", emoji: "😊" };
}

module.exports = { scoreSentiment, sentimentLabel };
