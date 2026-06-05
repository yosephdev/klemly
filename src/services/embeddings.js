const { client } = require("./openaiClient");

const EMBED_MODEL = "text-embedding-3-small";
const BATCH_SIZE  = 20;

async function embed(text) {
  const res = await client().embeddings.create({
    model: EMBED_MODEL,
    input: text.slice(0, 8000),
  });
  return res.data[0].embedding;
}

// Batch-embed an array of strings. OpenAI's embeddings API accepts arrays.
async function embedBatch(texts) {
  const trimmed = texts.map(t => t.slice(0, 8000));
  const out = new Array(trimmed.length);
  for (let i = 0; i < trimmed.length; i += BATCH_SIZE) {
    const batch = trimmed.slice(i, i + BATCH_SIZE);
    const res = await client().embeddings.create({ model: EMBED_MODEL, input: batch });
    for (let j = 0; j < res.data.length; j++) out[i + j] = res.data[j].embedding;
  }
  return out;
}

function cosineSim(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na  += a[i] * a[i];
    nb  += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10);
}

async function findRelevantChunks(db, websiteId, query, topK = 5) {
  const chunks = db.prepare(
    "SELECT id, content, embedding FROM knowledge_chunks WHERE website_id = ? AND embedding IS NOT NULL"
  ).all(websiteId);
  if (!chunks.length) return [];
  const qEmb = await embed(query);
  const scored = chunks.map(c => ({
    content: c.content,
    score:   cosineSim(qEmb, JSON.parse(c.embedding)),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).filter(c => c.score > 0.25).map(c => c.content);
}

function chunkText(text, maxChars = 1600) {
  const paragraphs = text.split(/\n{2,}/);
  const chunks = [];
  let buf = "";
  for (const para of paragraphs) {
    if ((buf + para).length > maxChars && buf) { chunks.push(buf.trim()); buf = ""; }
    buf += para + "\n\n";
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.filter(c => c.length > 50);
}

module.exports = { embed, embedBatch, findRelevantChunks, chunkText };
