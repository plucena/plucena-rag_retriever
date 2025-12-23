import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface ReformattedContent {
  headline: string;
  description: string;
  article: string;
}

export async function reformatNewsContent(
  header: string,
  article: string
): Promise<ReformattedContent> {
  try {
    const systemPrompt = `You are a professional newsletter editor. Your task is to:
1. Create a catchy, single-sentence headline that captures the main story
2. Write a brief description (1-2 sentences) that provides context
3. Reformat the article content to be clear, well-organized, and without duplicate information

Guidelines:
- The headline must be ONE sentence only, punchy and engaging
- Remove any duplicate information between header and article
- Keep the article content informative but concise
- Maintain the original facts and key points
- Use proper paragraph structure

Return the response as JSON with these fields:
{
  "headline": "catchy single sentence",
  "description": "brief context 1-2 sentences",
  "article": "reformatted article content"
}`;

    const userPrompt = `Original Header: ${header}

Original Article: ${article}

Please reformat this content following the guidelines.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            headline: { type: "string" },
            description: { type: "string" },
            article: { type: "string" },
          },
          required: ["headline", "description", "article"],
        },
      },
      contents: userPrompt,
    });

    const rawJson = response.text;
    
    if (rawJson) {
      const data: ReformattedContent = JSON.parse(rawJson);
      return data;
    } else {
      throw new Error("Empty response from Gemini");
    }
  } catch (error) {
    console.error("Gemini reformatting error:", error);
    // Fallback to original content if Gemini fails
    const firstSentenceMatch = article.match(/^[^.!?]+[.!?]/);
    const headline = firstSentenceMatch ? firstSentenceMatch[0].trim() : header.split(/Description:/i)[0].trim();
    
    return {
      headline,
      description: header.split(/Description:/i)[1]?.trim() || "",
      article: article.trim(),
    };
  }
}

export async function formatRAGSources(rawSourceText: string): Promise<string> {
  try {
    const systemPrompt = `You are a data formatter that organizes messy source information into a clean, readable format.

Your task:
1. Parse the raw source data (which may contain URLs, titles, IDs, timestamps, and other metadata)
2. Extract and organize the key information
3. Format it in a clear, structured way with proper headings and bullet points

Guidelines:
- Identify different types of sources (YouTube videos, tweets, podcasts, articles, etc.)
- Group similar sources together
- For each source, show: title, type, and URL (if available)
- Use clear formatting with markdown headers (##) and bullet points (-)
- Remove duplicate information
- Keep URLs clickable and readable
- If there are timestamps or dates, format them nicely

Return clean, well-formatted markdown text.`;

    const userPrompt = `Raw source data to format:

${rawSourceText}

Please organize this into a clean, readable format.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
      },
      contents: userPrompt,
    });

    const formattedText = response.text;
    
    if (formattedText) {
      return formattedText.trim();
    } else {
      throw new Error("Empty response from Gemini");
    }
  } catch (error) {
    console.error("Gemini RAG formatting error:", error);
    // Fallback to original content if Gemini fails
    return rawSourceText;
  }
}
