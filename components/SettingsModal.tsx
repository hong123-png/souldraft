
import React, { useState, useRef } from 'react';
import { OperatorProfile, CustomOpener } from '../types';
import { Icons } from '../constants';
import { DEFAULT_PROFILE } from '../defaults';

interface SettingsModalProps {
  profile: OperatorProfile;
  onSave: (profile: OperatorProfile) => void;
  onReset: () => void;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ profile, onSave, onReset, onClose }) => {
  const [formData, setFormData] = useState<OperatorProfile>(() => JSON.parse(JSON.stringify(profile)));
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenerChange = (id: string, field: keyof CustomOpener, value: string) => {
    setFormData(prev => ({
      ...prev,
      customOpeners: prev.customOpeners.map(o => o.id === id ? { ...o, [field]: value } : o)
    }));
  };

  const addOpener = () => {
    const newId = Date.now().toString();
    setFormData(prev => ({
      ...prev,
      customOpeners: [...prev.customOpeners, { id: newId, label: '新话题', content: '' }]
    }));
  };

  const removeOpener = (id: string) => {
    setFormData(prev => ({
      ...prev,
      customOpeners: prev.customOpeners.filter(o => o.id !== id)
    }));
  };

  const handleResetAction = () => {
    // 使用 requestAnimationFrame 避免阻塞，但直接执行更安全
    // 如果需要确认，可以在 UI 层面添加确认对话框组件
    const freshDefault = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    setFormData(freshDefault);
    onReset();
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(formData, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `SoulDraft_Config_${formData.displayName}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.displayName) {
          setFormData(json);
        } else {
          // 使用非阻塞的方式显示错误（可以通过状态管理显示错误提示）
          console.error('文件格式不正确。');
          // 如果需要用户提示，可以使用状态管理显示错误消息，而不是 alert
        }
      } catch (err) {
        // 使用非阻塞的方式显示错误
        console.error('文件解析失败。', err);
        // 如果需要用户提示，可以使用状态管理显示错误消息，而不是 alert
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // 确保异步操作不会阻塞
    try {
      await onSave(formData);
    } catch (error) {
      console.error('保存配置失败:', error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <header className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-800">配置个人资料库</h2>
            <p className="text-xs text-slate-500">所有的改动都会存储在您的浏览器本地。</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleExport} className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200"><Icons.Copy /> 导出</button>
            <button type="button" onClick={handleImportClick} className="px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-1.5 border border-blue-100"><Icons.Plus /> 导入</button>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".json" className="hidden" />
            <div className="w-px h-6 bg-slate-200 mx-1"></div>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><Icons.X /></button>
          </div>
        </header>

        <form onSubmit={handleSubmit} id="settings-form" className="flex-1 overflow-y-auto p-6 space-y-10">
          {/* Section 1 & 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-blue-500 rounded-full mr-2"></span>1. 身份识别</h3>
              <div className="space-y-3">
                <input name="displayName" placeholder="显示名称" value={formData.displayName} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <input name="identityBrief" placeholder="身份简述" value={formData.identityBrief} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <input name="codename" placeholder="代号 / 外号" value={formData.codename} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <div className="space-y-1">
                  <input
                    name="apiKey"
                    placeholder="API Key（仅保存在本地，不会上传）"
                    value={formData.apiKey || ''}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <input
                    name="apiBaseUrl"
                    placeholder="API 地址（如 https://api.vveai.com，留空使用 Gemini 原生 API）"
                    value={formData.apiBaseUrl || ''}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <input
                    name="model"
                    placeholder="模型名称（如 gpt-3.5-turbo, gpt-4, gemini-3-flash-preview，留空使用默认）"
                    value={formData.model || ''}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <p className="text-[10px] text-slate-400">API Key 需用户自行申请；留空则使用打包时的环境变量。如果使用第三方平台（sk- 开头的 Key），必须填写对应的 API 地址，将使用 OpenAI 兼容格式调用。</p>
                </div>
                <input name="work" placeholder="工作 / 服侍" value={formData.work} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <input name="origin" placeholder="籍贯 / 成长地" value={formData.origin} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <input name="edu" placeholder="教育背景" value={formData.edu} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                <input name="wechat" placeholder="WeChat ID" value={formData.wechat} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-blue-500 rounded-full mr-2"></span>2. 信仰经历亮点</h3>
              <textarea name="backgroundHighlights" placeholder="写下你的工作、大学、信仰历程关键点..." value={formData.backgroundHighlights} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-28 focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
            </div>
          </div>

          {/* Section 3 Persona & Style */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-purple-500 rounded-full mr-2"></span>3. 人格与调性</h3>
              <textarea name="persona" placeholder="人格/气质" value={formData.persona} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-20 focus:ring-2 focus:ring-purple-500 outline-none resize-none" />
              <textarea name="coreVibe" placeholder="核心氛围（场景/节奏/感觉）" value={formData.coreVibe} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-20 focus:ring-2 focus:ring-purple-500 outline-none resize-none" />
              <textarea name="targetAudience" placeholder="目标对象/群体特征" value={formData.targetAudience} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-20 focus:ring-2 focus:ring-purple-500 outline-none resize-none" />
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-amber-500 rounded-full mr-2"></span>4. 见证与福音核心</h3>
              <textarea name="testimonyBrief" placeholder="个人见证概要" value={formData.testimonyBrief} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-20 focus:ring-2 focus:ring-amber-500 outline-none resize-none" />
              <textarea name="gospelCore" placeholder="福音核心要点（要精简）" value={formData.gospelCore} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-24 focus:ring-2 focus:ring-amber-500 outline-none resize-none" />
            </div>
          </div>

          {/* Section 3 Topics */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center justify-between">
              <div className="flex items-center"><span className="w-1.5 h-4 bg-blue-500 rounded-full mr-2"></span>3. 常用开场模板</div>
              <button type="button" onClick={addOpener} className="text-blue-600 text-xs font-bold hover:bg-blue-50 px-3 py-1 rounded-full border border-blue-100 flex items-center gap-1"><Icons.Plus /> 添加</button>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {formData.customOpeners.map((opener) => (
                <div key={opener.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 relative group">
                  <button type="button" onClick={() => removeOpener(opener.id)} className="absolute top-2 right-2 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Icons.Trash /></button>
                  <input value={opener.label} onChange={(e) => handleOpenerChange(opener.id, 'label', e.target.value)} placeholder="标签" className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold mb-2" />
                  <textarea value={opener.content} onChange={(e) => handleOpenerChange(opener.id, 'content', e.target.value)} placeholder="开场白..." className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] h-16 resize-none" />
                </div>
              ))}
            </div>
          </div>

          {/* Section 4 Boundaries & Style */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-red-500 rounded-full mr-2"></span>5. 边界与止损</h3>
              <textarea name="boundaries" placeholder="边界/止损策略" value={formData.boundaries} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-24 focus:ring-2 focus:ring-red-500 outline-none resize-none" />
              <textarea name="nextStepPolicy" placeholder="下一步行动策略（加微信/继续聊/退出）" value={formData.nextStepPolicy} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-20 focus:ring-2 focus:ring-red-500 outline-none resize-none" />
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center"><span className="w-1.5 h-4 bg-teal-500 rounded-full mr-2"></span>6. 聊天风格</h3>
              <textarea name="chatStyle" placeholder="语气/长度/提问方式" value={formData.chatStyle} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm h-24 focus:ring-2 focus:ring-teal-500 outline-none resize-none" />
            </div>
          </div>

          {/* Section 5 Knowledge Base (The Evolution Part) */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center">
              <span className="w-1.5 h-4 bg-emerald-500 rounded-full mr-2"></span>
              7. 实战经验库 (Evolutionary Memory)
            </h3>
            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100">
              <p className="text-[10px] text-emerald-700 mb-3 font-medium">💡 这里是助手的“长期记忆”。你可以把表现好的聊天片段、对方的刁难回答、或者你总结出的“避雷针”都贴在这里。AI 会在回复前翻阅这些记录进行学习。</p>
              <textarea 
                name="knowledgeBase" 
                value={formData.knowledgeBase} 
                onChange={handleChange} 
                placeholder="例如：
[成功案例] 
对方问：你们信主是不是为了心理安慰？
我答：其实不只是安慰，更是一种...

[避雷指南]
遇到聊XX话题时，尽量不要提YY..." 
                className="w-full bg-white border border-emerald-200 rounded-xl px-4 py-3 text-sm h-64 focus:ring-2 focus:ring-emerald-500 outline-none shadow-inner font-mono leading-relaxed" 
              />
            </div>
          </div>
        </form>

        <footer className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
          <button type="button" onClick={handleResetAction} className="text-xs font-bold text-red-500 hover:underline">恢复出厂配置</button>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="px-6 py-2 text-sm text-slate-600 font-medium">取消</button>
            <button type="submit" form="settings-form" className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-lg transition-all active:scale-95">同步并应用进化</button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default SettingsModal;
