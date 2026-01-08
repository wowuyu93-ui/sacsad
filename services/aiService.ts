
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

// --- Helper: Detect if string is Base64 Image ---
const isBase64Image = (str: string) => {
    return typeof str === 'string' && str.startsWith('data:image');
};

// --- OpenAI Compatible Fallback ---
const fetchOpenAICompatible = async (
    messages: { role: string; content: string }[],
    settings: AppSettings,
    systemPrompt?: string
) => {
    // @ts-ignore
    const apiKey = settings.apiKey || (typeof process !== 'undefined' ? process.env.API_KEY : '');
    const finalApiKey = apiKey || "dummy-key";

    let endpoint = settings.apiUrl || "https://api.openai.com/v1/chat/completions";
    
    // Intelligent URL construction
    if (!endpoint.includes('/chat/completions') && !endpoint.includes('generateContent')) {
        endpoint = endpoint.replace(/\/+$/, '');
        if (endpoint.endsWith('/v1')) {
            endpoint = `${endpoint}/chat/completions`;
        } else {
            endpoint = `${endpoint}/v1/chat/completions`;
        }
    }

    console.log("⚠️ SDK failed or Local URL detected. Using OpenAI Protocol:", endpoint);

    const openAIMessages: any[] = [];
    if (systemPrompt) {
        openAIMessages.push({ role: 'system', content: systemPrompt });
    }
    
    let pendingSystemInstruction = "";

    messages.forEach((m, idx) => {
        if (m.role === 'system') {
            if (idx > 0) {
                pendingSystemInstruction += "\n\n" + m.content;
            }
            return; 
        }
        
        let contentPayload: any = m.content;

        // VISION SUPPORT: If content is Base64 image, convert to GPT-4-Vision format
        if (isBase64Image(m.content)) {
            contentPayload = [
                { type: "image_url", image_url: { url: m.content } } // OpenAI supports base64 in url field
            ];
        } 
        
        // Append pending instructions to USER messages
        if (m.role === 'user' && pendingSystemInstruction) {
             if (Array.isArray(contentPayload)) {
                 contentPayload.push({ type: "text", text: pendingSystemInstruction });
             } else {
                 contentPayload += pendingSystemInstruction;
             }
             pendingSystemInstruction = "";
        }

        openAIMessages.push({
            role: m.role === 'model' ? 'assistant' : 'user',
            content: contentPayload
        });
    });

    if (pendingSystemInstruction) {
         openAIMessages.push({ role: 'system', content: pendingSystemInstruction });
    }

    const body = {
        model: settings.model || 'gpt-3.5-turbo',
        messages: openAIMessages,
        stream: false,
        temperature: 0.7,
        max_tokens: 4000 // Ensure enough tokens for image analysis response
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
            throw new Error(`Protocol Error: ${response.status} - ${errText.slice(0, 100)}`);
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
    const systemMessage = messages.length > 0 && messages[0].role === 'system' ? messages[0] : undefined;
    const systemContent = systemMessage ? systemMessage.content : undefined;
    
    const isLocalOrCustom = settings.apiUrl && (
        settings.apiUrl.includes('127.0.0.1') || 
        settings.apiUrl.includes('localhost') || 
        !settings.apiUrl.includes('googleapis.com')
    );

    if (isLocalOrCustom) {
         return await fetchOpenAICompatible(messages, settings, systemContent);
    }

    try {
        // @ts-ignore
        const apiKey = settings.apiKey || (typeof process !== 'undefined' ? process.env.API_KEY : '');
        if (!apiKey) throw new Error("API Key not found.");

        const baseUrl = settings.apiUrl || undefined;
        // @ts-ignore
        const ai = new GoogleGenAI({ apiKey, baseUrl } as any);
        
        const contents: any[] = [];
        let pendingTailInstructions = "";

        const startIndex = (messages.length > 0 && messages[0].role === 'system') ? 1 : 0;

        for (let i = startIndex; i < messages.length; i++) {
            const msg = messages[i];
            if (msg.role === 'system') {
                pendingTailInstructions += "\n\n" + msg.content;
            } else {
                // VISION SUPPORT FOR GEMINI
                let parts: any[] = [];
                
                if (isBase64Image(msg.content)) {
                    // Extract MIME type and Base64 data
                    // Format: "data:image/jpeg;base64,....."
                    const match = msg.content.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
                    if (match) {
                        parts.push({
                            inlineData: {
                                mimeType: match[1],
                                data: match[2]
                            }
                        });
                        // Add a text hint so model knows what this is
                        parts.push({ text: "[用户发送了一张图片]" }); 
                    }
                } else {
                    let text = msg.content;
                    if (msg.role === 'user' && pendingTailInstructions) {
                        text += pendingTailInstructions;
                        pendingTailInstructions = ""; 
                    }
                    parts.push({ text: text });
                }

                contents.push({
                    role: msg.role === 'user' ? 'user' : 'model',
                    parts: parts
                });
            }
        }

        if (pendingTailInstructions && contents.length > 0) {
            const lastMsg = contents[contents.length - 1];
            if (lastMsg.role === 'user') {
                lastMsg.parts.push({ text: pendingTailInstructions });
            } else {
                contents.push({
                    role: 'user',
                    parts: [{ text: pendingTailInstructions }]
                });
            }
        }

        let modelName = settings.model || 'gemini-3-flash-preview';
        let config: any = { systemInstruction: systemContent };
        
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
  const finalApiKey = apiKey || "dummy-key"; 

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
  
  const isGoogleUrl = baseUrl.includes('googleapis.com');
  const isLocalOrCustom = baseUrl.includes('127.0.0.1') || baseUrl.includes('localhost') || !isGoogleUrl;

  if (isGoogleUrl) {
      try {
          const url = `${baseUrl}/v1beta/models?key=${apiKey}`;
          if (await checkConnection(url)) {
              return CLEAN_WHITELIST;
          }
      } catch (e) {
          console.warn("Google Model Fetch failed:", e);
      }
  }

  if (isLocalOrCustom) {
      try {
          let endpoint = baseUrl;
          if (!endpoint.includes('/models')) {
              if (endpoint.endsWith('/v1')) endpoint = `${endpoint}/models`;
              else endpoint = `${endpoint}/v1/models`;
          }
          
          const response = await fetch(endpoint, {
              headers: { 
                  'Authorization': `Bearer ${finalApiKey}`,
                  'Content-Type': 'application/json'
              }
          });
          
          if (response.ok) {
              const data = await response.json();
              if (data.data && Array.isArray(data.data)) {
                  const localModels = data.data.map((m: any) => m.id);
                  return Array.from(new Set([...CLEAN_WHITELIST, ...localModels]));
              }
          }
      } catch (e) {
          console.warn("OpenAI/Local Model Fetch failed:", e);
      }
  }

  return CLEAN_WHITELIST;
}
