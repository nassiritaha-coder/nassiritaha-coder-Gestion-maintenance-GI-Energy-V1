
import { GoogleGenAI } from "@google/genai";
import { MaintenanceJob, Site } from "../types";
import { logger } from "./loggingService";

export interface WeatherData {
  temperature: string;
  condition: string;
  humidity: string;
  wind: string;
  sourceUrl: string;
}

// Function to initialize GoogleGenAI with the API key from environment variables.
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// Generates a summary for a maintenance job using gemini-3-flash-preview.
export const generateJobSummary = async (job: MaintenanceJob, site: Site): Promise<string> => {
  const ai = getAI();
  const checklistSummary = job.checklist
    .map(item => `- ${item.label}: ${item.status}${item.comment ? ` (${item.comment})` : ''}`)
    .join('\n');
  const techniciansList = job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', ');

  const prompt = `Génère un résumé de maintenance PV pour le site ${site.name}. Techniciens: ${techniciansList}. Points: ${checklistSummary}. Ton professionnel et concis.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Résumé indisponible.";
  } catch (error) {
    logger.error("Erreur résumé IA", error);
    return "Erreur résumé.";
  }
};

// Edits an image using gemini-2.5-flash-image based on a technical prompt.
export const editMaintenanceImage = async (base64Image: string, prompt: string): Promise<string | null> => {
  const ai = getAI();
  const mimeType = base64Image.split(';')[0].split(':')[1] || 'image/png';
  const data = base64Image.split(',')[1];

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: `Modifie cette image selon ce prompt technique : ${prompt}. Garde un aspect professionnel et réaliste.` }
        ]
      },
      config: {
        imageConfig: { aspectRatio: "4:3" }
      }
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    logger.error("Erreur édition image IA", error);
    return null;
  }
};

// Generates a professional background image using gemini-2.5-flash-image.
export const generateProfessionalBackground = async (style: string = "modern solar farm at sunrise"): Promise<string | null> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: `Une photo professionnelle et cinématographique de haute qualité pour un fond d'écran d'application mobile. Sujet : ${style}. Style : Architecture industrielle, énergie propre, technologique, couleurs vibrantes mais professionnelles.`,
      config: {
        imageConfig: { aspectRatio: "16:9" }
      }
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    logger.error("Erreur génération background IA", error);
    return null;
  }
};

// Transcribes audio recordings from technical maintenance using gemini-3-flash-preview.
export const transcribeAudio = async (base64Audio: string): Promise<string> => {
  const ai = getAI();
  const audioPart = {
    inlineData: {
      mimeType: 'audio/pcm;rate=16000',
      data: base64Audio,
    },
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [audioPart, { text: "Retranscris exactement ce qui est dit dans cet enregistrement technique de maintenance. Réponds uniquement avec le texte retranscrit." }] },
    });
    return response.text || "";
  } catch (error) {
    logger.error("Erreur transcription", error);
    return "";
  }
};

// Validates a GPS location against an address using googleMaps tool with a Gemini 2.5 series model.
export const validateLocation = async (lat: number, lng: number, address: string): Promise<boolean> => {
  const ai = getAI();
  const prompt = `L'utilisateur est aux coordonnées GPS ${lat}, ${lng}. Est-ce que cela correspond à l'adresse "${address}" ? Réponds par OUI ou NON suivi d'une brève explication.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite-latest',
      contents: prompt,
      config: { tools: [{ googleMaps: {} }] }
    });
    return response.text?.toUpperCase().includes('OUI') || false;
  } catch (error) {
    return true; 
  }
};

// Fetches current weather data for a site address using googleSearch tool.
export const getWeatherForSite = async (address: string): Promise<WeatherData | null> => {
  const ai = getAI();
  const prompt = `Météo actuelle à : "${address}". Température (°C), condition, humidité.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] },
    });
    const text = response.text || "";
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sourceUrl = groundingChunks.find(c => c.web?.uri)?.web?.uri || "https://google.com";
    const tempMatch = text.match(/(-?\d+)\s?°C/);
    return {
      temperature: tempMatch ? tempMatch[0] : "N/A",
      condition: text.split(/[.!?]/)[0] || "N/A",
      humidity: text.match(/\d+%/)?.[0] || "N/A",
      wind: "N/A",
      sourceUrl
    };
  } catch (error) { return null; }
};
