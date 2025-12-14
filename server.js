import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ES module dirname fix
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve frontend
app.use(express.static(path.join(__dirname, "../frontend")));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.post("/generate-questions", async (req, res) => {
  try {
    const { level, position } = req.body;

    const prompt = `
Generate 7 interview questions for a ${level} level ${position}.
Return ONLY valid JSON array in this exact format:
[
  { "text": "question here", "keywords": ["keyword1", "keyword2"] }
]
NO explanations. NO extra text.
`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7
    });

    const raw = response.choices[0].message.content;

    console.log("RAW AI RESPONSE 👇");
    console.log(raw);

    // TRY parsing
    const parsed = JSON.parse(raw);

    res.json(parsed);

  } catch (error) {
    console.error("❌ GENERATE QUESTIONS ERROR:");
    console.error(error);
    res.status(500).json({ error: "Failed to generate questions" });
  }
});


app.post("/evaluate-answer", async (req, res) => {
  const { question, answer, level, position } = req.body;

  if (!answer || answer.trim().length < 10) {
    return res.json({
      score: 10,
      strengths: [],
      improvements: ["Answer is too short. Provide more explanation."],
      verdict: "Insufficient answer"
    });
  }

  const prompt = `
You are a senior technical interviewer.

Evaluate the candidate's answer strictly.

Position: ${position}
Experience Level: ${level}

Question:
"${question}"

Candidate Answer:
"${answer}"

Evaluation rules:
- Score between 0 and 100
- Beginner answers can be basic
- Intermediate answers should include concepts
- Experienced answers should include depth & examples

Return ONLY valid JSON in this exact format:
{
  "score": number,
  "strengths": ["point 1", "point 2"],
  "improvements": ["point 1", "point 2"],
  "verdict": "Short professional verdict"
}
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2
    });

    const raw = response.choices[0].message.content.trim();

    const jsonStart = raw.indexOf("{");
    const jsonEnd = raw.lastIndexOf("}") + 1;
    const cleanJson = raw.substring(jsonStart, jsonEnd);

    res.json(JSON.parse(cleanJson));
  } catch (err) {
    console.error("❌ EVALUATION ERROR:", err);
    res.status(500).json({
      score: 0,
      strengths: [],
      improvements: ["Evaluation failed due to system error"],
      verdict: "Evaluation error"
    });
  }
});


app.listen(5000, () =>
  console.log("Server running → http://localhost:5000")
);
