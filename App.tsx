
import React, { useState, useRef, useEffect, useMemo } from 'react';
import PersonaSidebar from './components/PersonaSidebar';
import SettingsModal from './components/SettingsModal';
import { generateDraft } from './services/geminiService';
import { Message, OperatorProfile } from './types';
import { Icons } from './constants';
import { DEFAULT_PROFILE } from './defaults';
import { loadUserProfile, saveUserProfile, clearUserProfile } from './services/profileStorage';

const smartMergeProfile = (defaultP: OperatorProfile, userP: Partial<OperatorProfile>): OperatorProfile => {
  const merged = JSON.parse(JSON.stringify(defaultP));
  if (!userP || Object.keys(userP).length === 0) return merged;

  (Object.keys(userP) as Array<keyof OperatorProfile>).forEach(key => {
    const value = userP[key];
    if (key === 'customOpeners') {
      if (Array.isArray(value) && value.length > 0) {
        merged.customOpeners = JSON.parse(JSON.stringify(value));
      }
    } else if (typeof value === 'string' && value.trim() !== '') {
      (merged as any)[key] = value;
    }
  });
  return merged;
};

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [saveMessage, setSaveMessage] = useState('操作成功');
  const [kbTag, setKbTag] = useState<'1' | '2' | '3'>('1'); // 1成功 2避雷 3待筛
  
  const [userProfileData, setUserProfileData] = useState<Partial<OperatorProfile>>({});

  const activeProfile = useMemo(() => {
    return smartMergeProfile(DEFAULT_PROFILE, userProfileData);
  }, [userProfileData]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isLoadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 安全重置加载状态（带超时保护）
  const safeSetIsLoading = (value: boolean) => {
    setIsLoading(value);
    
    // 如果设置为 true，启动超时保护（60秒后自动重置）
    if (value === true) {
      if (isLoadingTimeoutRef.current) {
        clearTimeout(isLoadingTimeoutRef.current);
      }
      isLoadingTimeoutRef.current = setTimeout(() => {
        console.warn("检测到 isLoading 超时，自动重置");
        setIsLoading(false);
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
          abortControllerRef.current = null;
        }
        isLoadingTimeoutRef.current = null;
      }, 60000); // 60秒超时保护
    } else {
      // 如果设置为 false，清除超时
      if (isLoadingTimeoutRef.current) {
        clearTimeout(isLoadingTimeoutRef.current);
        isLoadingTimeoutRef.current = null;
      }
    }
  };

  // 清理函数：取消正在进行的请求
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (isLoadingTimeoutRef.current) {
        clearTimeout(isLoadingTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    (async () => {
      const loaded = await loadUserProfile();
      if (loaded && Object.keys(loaded).length > 0) {
        setUserProfileData(loaded);
      }
    })();
  }, []);

  const handleNewChat = (silent = false) => {
    // 立即重置加载状态，避免输入框被禁用（最关键！）
    safeSetIsLoading(false);
    
    // 如果有正在进行的请求，先取消它
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // 直接重置，不再使用阻塞的 window.confirm
    // 如果需要确认，可以在 UI 层面添加确认按钮
    setMessages([]);
    setInputValue('');
    safeSetIsLoading(false);
    
    if (!silent && messages.length > 0) {
      setSaveMessage('已开启全新对话');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 2000);
    }
    
    return true;
  };

  const handleSend = async (customInput?: string) => {
    const text = (customInput || inputValue).trim();
    if (!text) return;

    // 防止重复提交
    if (isLoading) {
      console.warn("请求进行中，请勿重复提交");
      return;
    }

    // 取消之前的请求（如果存在）
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // 创建新的 AbortController
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let displayContent = text;
    let apiInput = text;
    let finalHistory = [...messages];
    
    // 识别序号选择
    let opener = activeProfile.customOpeners.find(o => o.id === text);
    const isNumericOpener = !opener && /^\d+$/.test(text);
    if (isNumericOpener) {
      const index = parseInt(text, 10) - 1;
      if (index >= 0 && index < activeProfile.customOpeners.length) {
        opener = activeProfile.customOpeners[index];
      }
    }

    // 核心修复：如果是开启新话题（按钮点击或输入1-5），必须清理历史
    if (opener) {
      if (messages.length > 0) {
        // 使用 requestAnimationFrame 避免阻塞，但这里直接清除历史更安全
        // 如果用户需要确认，可以在 UI 层面添加确认按钮
        finalHistory = [];
        setMessages([]);
      } else {
        finalHistory = [];
      }
      displayContent = customInput ? `[拟定开场] ${opener.label}` : text;
      apiInput = text; 
    }

    const userMessage: Message = {
      role: 'user',
      content: displayContent,
      timestamp: Date.now(),
    };

    if (finalHistory.length === 0) {
      setMessages([userMessage]);
    } else {
      setMessages(prev => [...prev, userMessage]);
    }

    setInputValue('');
    safeSetIsLoading(true);

    try {
      const draft = await generateDraft(apiInput, activeProfile, finalHistory, abortController.signal);

      // 检查请求是否被取消
      if (abortController.signal.aborted) {
        safeSetIsLoading(false);
        abortControllerRef.current = null;
        return;
      }

      const assistantMessage: Message = {
        role: 'assistant',
        content: draft.reply,
        timestamp: Date.now(),
        draft: draft,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      // 如果是取消操作，不显示错误，但需要重置状态
      if (error?.message?.includes("取消") || abortController.signal.aborted) {
        console.log("请求已取消");
        safeSetIsLoading(false);
        abortControllerRef.current = null;
        return;
      }
      
      console.error(error);
      const msg = error?.message || '生成失败，请稍后再试';
      setSaveMessage(msg);
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    } finally {
      // 确保无论什么情况，只要请求完成就重置状态
      // 检查是否是当前请求的 controller
      if (abortControllerRef.current === abortController) {
        safeSetIsLoading(false);
        abortControllerRef.current = null;
      } else if (abortControllerRef.current === null) {
        // 如果 controller 已经被清空，也要重置状态（防止异常情况）
        safeSetIsLoading(false);
      }
    }
  };

  const handleSaveUserProfile = async (newUserData: OperatorProfile) => {
    try {
      await saveUserProfile(newUserData);
      setUserProfileData(newUserData);
      setSaveMessage('资料库已同步应用');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
      setIsSettingsOpen(false);
    } catch (error) {
      console.error('保存配置失败:', error);
      setSaveMessage('保存失败，请重试');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    }
  };

  const handleClearStorage = async () => {
    try {
      await clearUserProfile();
      setUserProfileData({});
      setSaveMessage('已恢复出厂配置');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    } catch (error) {
      console.error('清除配置失败:', error);
      setSaveMessage('清除失败，请重试');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    }
  };

  const handleSaveToKnowledge = async (msg: Message) => {
    try {
      const tagMap: Record<string, string> = {
        '1': '成功案例',
        '2': '避雷',
        '3': '待筛',
      };
      const tag = tagMap[kbTag] || '待筛';
      const roleLabel = msg.role === 'assistant' ? '助手回复' : '用户提问';

      const ts = (() => {
        const d = new Date();
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      })();

      // 将 knowledgeBase 视为由空行分隔的段落，追加新段
      // 使用 requestIdleCallback 或 setTimeout 避免阻塞主线程（如果 knowledgeBase 很大）
      const blocks = (activeProfile.knowledgeBase || '')
        .split('\n\n')
        .map(b => b.trim())
        .filter(Boolean);

      const snippet = `[${tag}] [${roleLabel}] ${ts}\n内容：${msg.content}`;
      blocks.push(snippet);

      const mergedKB = blocks.join('\n\n');
      const updatedProfile: OperatorProfile = { ...activeProfile, knowledgeBase: mergedKB };
      
      // 异步保存，避免阻塞
      await saveUserProfile(updatedProfile);
      setUserProfileData(updatedProfile);
      setSaveMessage('已保存到经验库');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 2000);
    } catch (error) {
      console.error('保存到经验库失败:', error);
      setSaveMessage('保存失败，请重试');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-slate-50 relative">
      {showSaveSuccess && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-xl flex items-center gap-2 animate-in slide-in-from-top-6 duration-300">
          <Icons.Check />
          <span className="text-sm font-bold">{saveMessage}</span>
        </div>
      )}

      <PersonaSidebar profile={activeProfile} onEdit={() => setIsSettingsOpen(true)} />

      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10 shrink-0 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <h1 className="text-lg font-bold text-slate-800">Evangelism 对话草拟</h1>
              <p className="text-[10px] text-slate-400">
                {activeProfile.displayName}
              </p>
            </div>
            <button 
              onClick={() => handleNewChat()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-xs font-bold hover:bg-blue-100 transition-colors border border-blue-100"
            >
              <Icons.Refresh />
              <span>新对话</span>
            </button>
            <div className="flex items-center gap-2 text-[10px] text-slate-500">
              <span>保存标签</span>
              <select
                value={kbTag}
                onChange={(e) => setKbTag((e.target.value as '1' | '2' | '3') || '1')}
                className="text-xs font-bold px-2 py-1 rounded-lg border border-slate-200 bg-white hover:border-blue-300 focus:ring-2 focus:ring-blue-200 outline-none"
                title="保存到经验库时使用的标签"
              >
                <option value="1">成功案例</option>
                <option value="2">避雷</option>
                <option value="3">待筛</option>
              </select>
            </div>
          </div>
          <div className="flex items-center space-x-2 max-w-[50%] overflow-x-auto pb-1 no-scrollbar">
            {activeProfile.customOpeners.map((opener, idx) => (
              <button
                key={opener.id}
                onClick={() => handleSend(opener.id)}
                className="px-3 py-1 rounded-full border border-slate-200 flex items-center justify-center text-[10px] whitespace-nowrap hover:bg-white hover:border-blue-400 hover:text-blue-600 transition-all bg-slate-50 font-medium text-slate-600"
              >
                <span className="opacity-40 mr-1">{idx + 1}.</span> {opener.label}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6 bg-[#fcfdfe]">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
              <div className="p-8 bg-white rounded-[2.5rem] shadow-sm border border-slate-100 max-w-sm text-center">
                <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 mx-auto text-blue-500">
                  <Icons.Bot />
                </div>
                <h3 className="text-slate-700 font-bold mb-2">开始您的灵魂对话</h3>
                <p className="text-sm leading-relaxed text-slate-500 text-left list-disc">
                  1. 输入序号 1-5 开启特定话题。<br/>
                  2. 换人聊天请务必点击 <b>“新对话”</b>。<br/>
                  3. AI 会根据你的策略协议草拟回复。
                </p>
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] lg:max-w-[70%] rounded-2xl p-4 shadow-sm border ${
                msg.role === 'user' ? 'bg-blue-600 text-white border-blue-700' : 'bg-white text-slate-800 border-slate-100'
              }`}>
                <div className="flex items-center gap-2 mb-2 opacity-70 text-[10px] uppercase tracking-wider font-bold">
                  {msg.role === 'user' ? <Icons.User /> : <Icons.Bot />}
                  <span>{msg.role === 'user' ? '用户' : activeProfile.displayName}</span>
                </div>
                {msg.draft?.analysis && (
                  <div className="mb-3 p-3 bg-slate-50 rounded-xl text-slate-600 text-[11px] border-l-4 border-blue-400 leading-relaxed">
                    <div className="text-[9px] text-blue-500 mb-1 uppercase tracking-tighter font-bold">Strategy Analysis</div>
                    {msg.draft.analysis}
                  </div>
                )}
                <div className="whitespace-pre-wrap text-sm leading-relaxed font-medium">
                  {msg.content}
                </div>
                {msg.role === 'assistant' && (
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <button onClick={() => navigator.clipboard.writeText(msg.content)} className="flex items-center gap-1.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-500 px-2.5 py-1 rounded-lg transition-colors">
                      <Icons.Copy /><span>复制回复</span>
                    </button>
                    <button onClick={() => handleSaveToKnowledge(msg)} className="flex items-center gap-1.5 text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-600 px-2.5 py-1 rounded-lg border border-emerald-100 transition-colors">
                      <Icons.Plus /><span>保存到经验库</span>
                    </button>
                  </div>
                )}
                {msg.role === 'user' && (
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <button onClick={() => handleSaveToKnowledge(msg)} className="flex items-center gap-1.5 text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-600 px-2.5 py-1 rounded-lg border border-emerald-100 transition-colors">
                      <Icons.Plus /><span>保存为“用户提问”</span>
                    </button>
                  </div>
                )}
              </div>
              <span className="text-[9px] text-slate-300 mt-1.5 px-2">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
          {isLoading && <div className="flex items-center gap-3 text-slate-400 animate-pulse px-4"><Icons.Bot /><div className="h-2 w-48 bg-slate-100 rounded"></div></div>}
          <div ref={messagesEndRef} />
        </div>

        <footer className="p-4 lg:p-6 bg-white border-t border-slate-200 shrink-0">
          <div className="max-w-4xl mx-auto relative group">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => { 
                if (e.key === 'Enter' && !e.shiftKey && !isLoading) { 
                  e.preventDefault(); 
                  handleSend(); 
                } 
              }}
              placeholder="输入序号 (1-5) 或直接对话..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 pr-16 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-inner resize-none min-h-[60px] disabled:opacity-50 disabled:cursor-not-allowed"
              rows={1}
              disabled={isLoading}
            />
            <button
              onClick={() => handleSend()}
              disabled={isLoading || !inputValue.trim()}
              className={`absolute right-3 bottom-3 p-3 rounded-xl transition-all shadow-md active:scale-95 ${!inputValue.trim() || isLoading ? 'bg-slate-200 text-slate-400' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'}`}
            >
              {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Icons.Send />}
            </button>
          </div>
        </footer>
      </main>

      {isSettingsOpen && (
        <SettingsModal profile={activeProfile} onSave={handleSaveUserProfile} onReset={handleClearStorage} onClose={() => setIsSettingsOpen(false)} />
      )}
    </div>
  );
};

export default App;
