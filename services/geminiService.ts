
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { buildSystemInstruction } from "../promptBuilder";
import { buildSystemInstructionGPT } from "../promptBuilderGPT";
import { ChatDraft, OperatorProfile, Message } from "../types";

export const generateDraft = async (
  input: string, 
  profile: OperatorProfile, 
  history: Message[] = [],
  abortSignal?: AbortSignal
): Promise<ChatDraft> => {
  // 优先使用用户配置的 API Key，其次使用构建时的环境变量
  let apiKey = (profile.apiKey || '').trim() || process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("缺少 API Key，请在设置中填写或配置环境变量。");
  }

  // 获取 API 地址（如果配置了自定义地址，使用 OpenAI 兼容格式）
  const apiBaseUrl = (profile.apiBaseUrl || '').trim();
  const useOpenAIFormat = apiBaseUrl && apiBaseUrl.length > 0;
  
  // 如果 API Key 是 sk- 开头但没有配置 apiBaseUrl，提示用户需要配置
  if (!useOpenAIFormat && apiKey.startsWith('sk-')) {
    throw new Error("检测到 sk- 开头的 API Key，请在设置中填写对应的 API 地址（第三方平台的 API 地址）。");
  }

  // 如果使用 OpenAI 兼容格式
  if (useOpenAIFormat) {
    return await generateDraftWithOpenAI(input, profile, history, apiKey, apiBaseUrl, abortSignal);
  }

  // 使用 Gemini 原生格式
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

    // 添加超时控制（30秒）
    const timeoutMs = 30000;
    const timeoutPromise = new Promise<never>((_, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error("请求超时，请检查网络连接或稍后再试"));
      }, timeoutMs);
      
      // 如果提供了 abortSignal，监听取消事件
      if (abortSignal) {
        abortSignal.addEventListener('abort', () => {
          clearTimeout(timeoutId);
          reject(new Error("请求已取消"));
        });
      }
    });

    // 使用用户配置的模型，如果没有则使用默认值
    const model = (profile.model || '').trim() || "gemini-3-flash-preview";
    
    const apiPromise = ai.models.generateContent({
      model: model,
      contents: contents,
      config: {
        systemInstruction: buildSystemInstruction(profile),
        temperature: 0.7,
      }
    });

    // 使用 Promise.race 实现超时控制
    const response = await Promise.race([apiPromise, timeoutPromise]);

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
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    
    // 如果是取消或超时错误，直接抛出
    if (error?.message?.includes("取消") || error?.message?.includes("超时")) {
      throw error;
    }
    
    // 其他错误返回友好提示
    const errorMsg = error?.message || "未知错误";
    return {
      analysis: `API 调用出错: ${errorMsg}`,
      reply: "对不起，暂时无法生成回复，请稍后再试。"
    };
  }
};

// OpenAI 兼容格式的 API 调用
async function generateDraftWithOpenAI(
  input: string,
  profile: OperatorProfile,
  history: Message[],
  apiKey: string,
  apiBaseUrl: string,
  abortSignal?: AbortSignal
): Promise<ChatDraft> {
  // 确保 API 地址以 /v1 结尾（根据文档说明）
  const baseUrl = apiBaseUrl.endsWith('/v1') || apiBaseUrl.endsWith('/v1/') 
    ? apiBaseUrl 
    : `${apiBaseUrl.replace(/\/$/, '')}/v1`;

  const openai = new OpenAI({
    apiKey: apiKey,
    baseURL: baseUrl,
    dangerouslyAllowBrowser: true, // 允许在 Electron 渲染进程中使用
  });

  try {
    // 使用用户配置的模型，如果没有则使用默认值
    // 注意：第三方平台可能调用 Gemini，所以默认使用 gemini-3-flash-preview
    // 如果用户明确想用 GPT，可以填写 gpt-3.5-turbo 或 gpt-4
    const model = (profile.model || '').trim() || 'gemini-3-flash-preview';
    const isGPTModel = model.startsWith('gpt-') || model.includes('gpt');
    
    // 根据模型类型选择不同的策略
    const systemInstruction = isGPTModel 
      ? buildSystemInstructionGPT(profile)
      : buildSystemInstruction(profile);
    
    // 将历史消息转换为 OpenAI 格式
    // 注意：某些第三方平台可能不支持 system 角色，需要将系统指令合并到第一条用户消息中
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
    
    // 过滤并转换历史消息，确保所有消息都有有效的内容
    const validHistory = history
      .filter(msg => msg && msg.role && msg.content && typeof msg.content === 'string' && msg.content.trim().length > 0)
      .map(msg => {
        // 确保角色是有效的
        const role = msg.role === 'user' ? 'user' : 'assistant';
        const content = msg.role === 'assistant' 
          ? `Analysis:\n${msg.draft?.analysis || ''}\n\nReply:\n${msg.content}` 
          : msg.content;
        
        return {
          role: role as 'user' | 'assistant',
          content: content.trim(),
        };
      })
      .filter(msg => msg.content.length > 0); // 再次过滤，确保内容不为空
    
    // 某些第三方平台不支持 system 角色，将系统指令合并到第一条用户消息
    // 如果没有历史消息，将系统指令作为第一条用户消息
    if (validHistory.length === 0) {
      // 没有历史消息，将系统指令和当前输入合并
      messages.push({
        role: 'user',
        content: `${systemInstruction}\n\n用户输入：${input}`,
      });
    } else if (validHistory[0].role === 'user') {
      // 第一条是用户消息，将系统指令合并进去
      messages.push({
        role: 'user',
        content: `${systemInstruction}\n\n${validHistory[0].content}`,
      });
      messages.push(...validHistory.slice(1));
      // 添加当前用户输入
      messages.push({
        role: 'user',
        content: input,
      });
    } else {
      // 第一条是助手消息，先添加系统指令作为用户消息
      messages.push({
        role: 'user',
        content: systemInstruction,
      });
      messages.push(...validHistory);
      // 添加当前用户输入
      messages.push({
        role: 'user',
        content: input,
      });
    }

    // 添加超时控制（30秒）
    const timeoutMs = 30000;
    const timeoutPromise = new Promise<never>((_, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error("请求超时，请检查网络连接或稍后再试"));
      }, timeoutMs);
      
      if (abortSignal) {
        abortSignal.addEventListener('abort', () => {
          clearTimeout(timeoutId);
          reject(new Error("请求已取消"));
        });
      }
    });

    // GPT 模型使用更低的 temperature 以提升格式遵循度
    const temperature = isGPTModel ? 0.5 : 0.7;
    
    const apiPromise = openai.chat.completions.create({
      model: model, // 兼容 OpenAI 的模型名称，实际由 API 服务决定
      messages: messages,
      temperature: temperature,
    }, {
      signal: abortSignal,
    });

    const response = await Promise.race([apiPromise, timeoutPromise]);
    const text = response.choices[0]?.message?.content || "";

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
  } catch (error: any) {
    console.error("OpenAI Compatible API Error:", error);
    
    if (error?.message?.includes("取消") || error?.message?.includes("超时")) {
      throw error;
    }
    
    const errorMsg = error?.message || "未知错误";
    return {
      analysis: `API 调用出错: ${errorMsg}`,
      reply: "对不起，暂时无法生成回复，请稍后再试。"
    };
  }
}
