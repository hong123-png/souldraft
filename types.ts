
export interface CustomOpener {
  id: string;
  label: string;
  content: string;
}

export interface OperatorProfile {
  displayName: string;
  codename: string;
  identityBrief: string;
  apiKey?: string; // 可选：用户自定义 Gemini API Key
  work: string;
  origin: string;
  edu: string;
  backgroundHighlights: string;
  persona: string;
  coreVibe: string;
  targetAudience: string;
  testimonyBrief: string;
  gospelCore: string;
  boundaries: string;
  chatStyle: string;
  nextStepPolicy: string;
  wechat: string;
  customOpeners: CustomOpener[];
  knowledgeBase: string; // 新增：知识库/参考案例
}

export interface ChatDraft {
  analysis: string;
  reply: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  draft?: ChatDraft;
}
