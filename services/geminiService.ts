
import { GoogleGenAI } from "@google/genai";
import { buildSystemInstruction } from "../promptBuilder";
import { ChatDraft, OperatorProfile, Message } from "../types";

export const generateDraft = async (
  input: string, 
  profile: OperatorProfile, 
  history: Message[] = []
): Promise<ChatDraft> => {
  // 优先使用用户配置的 API Key，其次使用构建时的环境变量
  const apiKey = (profile.apiKey || '').trim() || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("缺少 Gemini API Key，请在设置中填写或配置环境变量。");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  try {
    // 将历史消息转换为 Gemini 的 contents 格式
    // 注意：Gemini 要求 contents 数组交替出现 user 和 model 角色
    const contents = history.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.role === 'assistant' ? `Analysis:\n${msg.draft?.analysis}\n\nReply:\n${msg.content}` : msg.content }]
    }));

    // 加入当前最新的输入
    contents.push({
      role: 'user',
      parts: [{ text: input }]
    });

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: contents,
      config: {
        systemInstruction: buildSystemInstruction(profile),
        temperature: 0.7,
      }
    });

    const text = response.text || "";
    
    // 解析 Analysis 和 Reply
    const parts = text.split(/\n\s*Reply:\s*\n/i);
    let analysis = "";
    let reply = "";

    if (parts.length >= 2) {
      analysis = parts[0].replace(/Analysis:\s*/i, "").trim();
      reply = parts[1].trim();
    } else {
      const analysisMatch = text.match(/Analysis:\s*([\s\S]*?)\s*\n\s*\n\s*Reply:/i) || text.match(/Analysis:\s*([\s\S]*?)\s*Reply:/i);
      const replyMatch = text.match(/Reply:\s*([\s\S]*)/i);
      analysis = analysisMatch ? analysisMatch[1].trim() : "继续对话中...";
      reply = replyMatch ? replyMatch[1].trim() : text;
    }

    return {
      analysis,
      reply
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return {
      analysis: "API 调用出错",
      reply: "对不起，暂时无法生成回复，请稍后再试。"
    };
  }
};
