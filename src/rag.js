import OpenAI from "openai";
import dotenv from "dotenv";
import pdf from "pdf-parse";
import similarity from "compute-cosine-similarity";

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function extractTextFromPDFBuffer(buffer) {
    const data = await pdf(buffer);
    return data.text;
}

export function chunkText(text, chunkSize = 100) {
    const words = text.split(" ");
    const chunks = [];

    for (let i = 0; i < words.length; i += chunkSize) {
        chunks.push(words.slice(i, i + chunkSize).join(" "));
    }

    return chunks;
}

export async function createEmbedding(text) {
    const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
    });
    return response.data[0].embedding;
}

export async function generateAnswer(question, topChunks) {
    const context = topChunks.map((chunk) => `Context: ${chunk}`).join("\n");
    const prompt = `${context}\n\nQuestion: ${question}\nAnswer:`;
    
    const response = await openai.chat.completions.create({
        model: "gpt-4o-mini", // Updated to a valid model name
        messages: [
            {
                role: "system",
                content: "You are a helpful assistant. Use the provided context to answer the user's question accurately."
            },
            {
                role: "user",
                content: prompt,
            }
        ],
    });
    return response.choices[0].message.content;
}

export function findTopChunks(questionEmbedding, embeddings, limit = 3) {
    const scores = embeddings.map((chunk) => {
        const score = similarity(questionEmbedding, chunk.embedding);
        return {
            text: chunk.text,
            score: score,
        };
    });

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, limit).map((score) => score.text);
}
