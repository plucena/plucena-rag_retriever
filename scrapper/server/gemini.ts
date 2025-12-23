import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY || "" });

export async function summarizeTranscription(transcription: string): Promise<string> {
  try {
    if (!transcription || transcription.trim().length === 0) {
      throw new Error("Transcription is empty");
    }

    const prompt = `Please create a concise 256-character summary of the following YouTube video transcription. Focus on the key points, main topics, and essential information. Keep it under 256 characters:

${transcription}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    let summary = response.text || "Unable to generate summary";
    
    // Ensure the summary is under 256 characters
    if (summary.length > 256) {
      summary = summary.substring(0, 253) + "...";
    }
    
    return summary;
  } catch (error) {
    console.error("Error generating summary:", error);
    throw new Error(`Failed to generate summary: ${error}`);
  }
}