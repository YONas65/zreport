
import { GoogleGenAI } from "@google/genai";
import { ZReport } from "../types.ts";

export const getAIInsights = async (reports: ZReport[]) => {
  if (reports.length === 0) return "No data available for analysis.";

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const summary = reports.map(r => ({
    date: r.date,
    branch: r.branch,
    cash: r.cashAmount,
    bank: r.bankAmount,
    pos: r.posAmount,
    total: r.grandTotal,
    itemsCount: r.items.length
  }));

  const prompt = `
    Analyze the following daily Z-Report data for a business. 
    Provide a concise (3-4 bullet points) professional summary of performance:
    1. Overall liquidity (Cash vs Bank/POS ratios).
    2. Any notable branch performance or discrepancies.
    3. Suggested reconciliation checks.
    
    Data Summary:
    ${JSON.stringify(summary, null, 2)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
      },
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Insight Error:", error);
    return "Unable to generate AI insights at this time.";
  }
};
