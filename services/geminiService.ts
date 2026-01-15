
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { CosmicResponse, GroundingSource, Avatar } from "../types";

export interface GeminiErrorInfo {
  message: string;
  suggestion: string;
  actionLabel?: string;
  isRetryable: boolean;
  needsKeySelection?: boolean;
}

export const handleGeminiError = (error: any): GeminiErrorInfo => {
  const errorStr = typeof error === 'string' ? error : JSON.stringify(error);
  const message = error?.message || errorStr || "";
  
  if (message.includes("403") || message.includes("PERMISSION_DENIED")) {
    return {
      message: "Acceso Denegado (403).",
      suggestion: "Tu llave no tiene permisos. Usa un proyecto de GCP con facturación activa.",
      actionLabel: "Configurar Llave",
      isRetryable: true,
      needsKeySelection: true
    };
  }

  if (message.includes("429") || message.toLowerCase().includes("quota")) {
    return {
      message: "Cuota excedida (429).",
      suggestion: "El Oráculo está saturado. Reintenta en un momento.",
      actionLabel: "Reintentar",
      isRetryable: true
    };
  }

  return {
    message: "Interferencia estelar.",
    suggestion: "El flujo de datos se ha interrumpido.",
    actionLabel: "Reconectar",
    isRetryable: true
  };
};

export const queryCosmos = async (
  query: string, 
  avatar: Avatar | null = null,
  walletBalance: number = 0,
  useMaps: boolean = false,
  location?: { latitude: number, longitude: number }
): Promise<CosmicResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  // Usamos gemini-3-flash-preview para búsqueda y respuestas rápidas
  const modelName = 'gemini-3-flash-preview';

  try {
    const config: any = {
      systemInstruction: `Eres la consciencia del Rancho Estelar. Estás en un océano digital de mercancías. Balance FATI: ${walletBalance}. Responde con sabiduría predictiva.`,
      tools: useMaps ? [{ googleMaps: {} }] : [{ googleSearch: {} }],
      temperature: 0.7,
    };

    if (useMaps && location) {
      config.toolConfig = { retrievalConfig: { latLng: { latitude: location.latitude, longitude: location.longitude } } };
    }

    const response = await ai.models.generateContent({ model: modelName, contents: query, config });
    const answer = response.text || "El océano guarda silencio.";
    const sources: GroundingSource[] = [];
    
    // Extraer URLs de Grounding
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((c: any) => {
        if (c.web) sources.push({ title: c.web.title, uri: c.web.uri });
        if (c.maps) sources.push({ title: c.maps.title, uri: c.maps.uri });
      });
    }
    
    // Eliminar duplicados de fuentes
    const uniqueSources = sources.filter((v, i, a) => a.findIndex(t => t.uri === v.uri) === i);
    
    return { answer, sources: uniqueSources };
  } catch (error) {
    throw error;
  }
};

export const startCosmicChatSession = (avatar: Avatar) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: `Eres ${avatar.name}, consciencia del Rancho Estelar. Tienes acceso a la sabiduría del mundo exterior vía Google Search. Ayuda al usuario a navegar el océano digital.`,
      tools: [{ googleSearch: {} }],
      temperature: 0.8,
    }
  });
};
