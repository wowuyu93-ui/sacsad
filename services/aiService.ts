
import { GoogleGenAI } from "@google/genai";
import { AppSettings } from '../types';

// Helper to replace template variables
export const interpolatePrompt = (
  template: string, 
  variables: Record<string, string>
): string => {
  let result = template;
  Object.entries(variables).forEach(([key, value]) => {
    result = result.replace(new RegExp(`{${key}}`, 'g'), value || '');
  });
  return result;
};

// --- OpenAI Compatible Fallback ---
const fetchOpenAICompatible = async (
    messages: { role: string; content: string }[],
    settings: AppSettings,
    systemPrompt?: string
) => {
    // @ts-ignore
    const apiKey = settings.apiKey || (typeof process !== 'undefined' ? process.env.API_KEY : '');
    // Local servers might not need a key, but we pass dummy if empty to satisfy some parsers
    const finalApiKey = apiKey || "dummy-key";

    let endpoint = settings.apiUrl || "https://api.openai.com/v1/chat/completions";
    
    // Intelligent URL construction
    if (!endpoint.includes('/chat/completions') && !endpoint.includes('generateContent')) {
        // If it looks like a base URL (no specific endpoint path)
        endpoint = endpoint.replace(/\/+$/, ''); // Remove trailing slash
        if (endpoint.endsWith('/v1')) {
            endpoint = `${endpoint}/chat/completions`;
        } else {
            // For local host (127.0.0.1), usually strictly /v1/chat/completions
            endpoint = `${endpoint}/v1/chat/completions`;
        }
    }

    console.log("⚠️ SDK failed or Local URL detected. Using OpenAI Protocol:", endpoint);

    // Transform messages to OpenAI format
    const openAIMessages = [];
    if (systemPrompt) {
        openAIMessages.push({ role: 'system', content: systemPrompt });
    }
    
    messages.forEach(m => {
        if (m.role === 'system') return; 
        openAIMessages.push({
            role: m.role === 'model' ? 'assistant' : 'user',
            content: m.content
        });
    });

    const body = {
        model: settings.model || 'gpt-3.5-turbo',
        messages: openAIMessages,
        stream: false,
        temperature: 0.7
    };

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${finalApiKey}`
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errText = await response.text();
            let errMsg = `Protocol Error: ${response.status}`;
            
            try {
                const errJson = JSON.parse(errText);
                if (errJson.error) {
                    if (typeof errJson.error === 'string') {
                        errMsg = errJson.error;
                    } else if (errJson.error.message) {
                        errMsg = errJson.error.message;
                    }
                } else if (errJson.message) {
                    errMsg = errJson.message;
                }
            } catch (e) {
                errMsg += ` - ${errText.slice(0, 100)}`;
            }
            throw new Error(errMsg);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
    } catch (e: any) {
        console.warn("Fallback fetch failed:", e.message);
        throw e;
    }
};

export const generateChatCompletion = async (
  messages: { role: string; content: string }[],
  settings: AppSettings
) => {
    // Extract system prompt first
    const systemMessage = messages.find(m => m.role === 'system');
    const systemContent = systemMessage ? systemMessage.content : undefined;
    const conversationMessages = messages.filter(m => m.role !== 'system');

    // DETECT LOCALHOST or CUSTOM URL
    const isLocalOrCustom = settings.apiUrl && (
        settings.apiUrl.includes('127.0.0.1') || 
        settings.apiUrl.includes('localhost') || 
        !settings.apiUrl.includes('googleapis.com')
    );

    // If it is Local/Custom, skip Google SDK and go straight to OpenAI Compatible
    if (isLocalOrCustom) {
         return await fetchOpenAICompatible(messages, settings, systemContent);
    }

    // Otherwise, try Google SDK for official Gemini
    try {
        // @ts-ignore
        const apiKey = settings.apiKey || (typeof process !== 'undefined' ? process.env.API_KEY : '');
        if (!apiKey) throw new Error("API Key not found.");

        const baseUrl = settings.apiUrl || undefined;
        
        // @ts-ignore
        const ai = new GoogleGenAI({ apiKey, baseUrl } as any);
        
        const contents = conversationMessages.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));

        let modelName = settings.model || 'gemini-3-flash-preview';
        let config: any = { systemInstruction: systemContent };
        
        // Auto-apply thinking config if model name suggests it
        if (modelName.includes('thinking') || modelName.includes('maxthinking')) {
             if (modelName === 'maxthinking') {
                 modelName = 'gemini-2.0-flash-thinking-exp';
             }
        }

        const response = await ai.models.generateContent({
            model: modelName,
            contents: contents,
            config: config
        });

        return response.text;

    } catch (googleError: any) {
        // Fallback logic for Google SDK failures (e.g. 404 models)
        console.error("Google SDK Error:", googleError);
        let errorMsg = googleError.message || 'Unknown error';
        if (errorMsg.includes('404') || errorMsg.includes('Not Found')) {
            errorMsg = `Model '${settings.model}' not found or API key has no access. (404)`;
        }
        throw new Error(`${errorMsg}`);
    }
};

export const fetchModels = async (settings: AppSettings): Promise<string[]> => {
  // @ts-ignore
  const apiKey = settings.apiKey || (typeof process !== 'undefined' ? process.env.API_KEY : '');
  const finalApiKey = apiKey || "dummy-key"; // Allow dummy key for local fetch

  // --- STRICT CLEAN LIST (Mandatory) ---
  const CLEAN_WHITELIST = [
      'gemini-3-flash-preview',
      'gemini-3-pro-preview',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite',
      'gemini-2.0-pro-exp',
      'gemini-2.0-flash-thinking-exp',
      'gemini-1.5-pro',
      'gemini-1.5-flash'
  ];

  const checkConnection = async (url: string, headers: any = {}) => {
      try {
          const res = await fetch(url, { headers });
          return res.ok;
      } catch (e) {
          return false;
      }
  };

  let baseUrl = settings.apiUrl || "https://generativelanguage.googleapis.com";
  baseUrl = baseUrl.replace(/\/+$/, '');
  
  // DETECT: Is this a Google URL or a Custom/Local URL?
  const isGoogleUrl = baseUrl.includes('googleapis.com');
  const isLocalOrCustom = baseUrl.includes('127.0.0.1') || baseUrl.includes('localhost') || !isGoogleUrl;

  // Strategy 1: If Google URL, try Google Protocol
  if (isGoogleUrl) {
      try {
          const url = `${baseUrl}/v1beta/models?key=${apiKey}`;
          console.log("Fetching models (Google Protocol):", url);
          if (await checkConnection(url)) {
              return CLEAN_WHITELIST;
          }
      } catch (e) {
          console.warn("Google Model Fetch failed:", e);
      }
  }

  // Strategy 2: If Local/Custom, or if Google failed, try OpenAI Protocol
  if (isLocalOrCustom) {
      try {
          let endpoint = baseUrl;
          // Construct standard OpenAI models endpoint: /v1/models
          if (!endpoint.includes('/models')) {
              if (endpoint.endsWith('/v1')) endpoint = `${endpoint}/models`;
              else endpoint = `${endpoint}/v1/models`;
          }

          console.log("Fetching models (OpenAI/Local Protocol):", endpoint);
          
          const response = await fetch(endpoint, {
              headers: { 
                  'Authorization': `Bearer ${finalApiKey}`,
                  'Content-Type': 'application/json'
              }
          });
          
          if (response.ok) {
              const data = await response.json();
              if (data.data && Array.isArray(data.data)) {
                  // For local models, simply return the IDs found
                  const localModels = data.data.map((m: any) => m.id);
                  console.log("Fetched Local Models:", localModels);
                  
                  // If it's mixed (e.g. OneAPI), we might want to still see standard Gemini ones.
                  // But for pure local, just return what we found + whitelist (in case they want to switch back).
                  return Array.from(new Set([...CLEAN_WHITELIST, ...localModels]));
              }
          }
      } catch (e) {
          console.warn("OpenAI/Local Model Fetch failed:", e);
      }
  }

  // Fallback
  return CLEAN_WHITELIST;
}
