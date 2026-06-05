// Single shared OpenAI client. Imported by services/openai.js and services/embeddings.js
// so we don't construct duplicate clients (each one opens its own keep-alive pool).
const OpenAI = require("openai");

let _client;

function client() {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set");
    }
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

module.exports = { client };
