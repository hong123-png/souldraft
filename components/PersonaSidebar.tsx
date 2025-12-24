
import React from 'react';
import { OperatorProfile } from '../types';
import { Icons } from '../constants';

interface PersonaSidebarProps {
  profile: OperatorProfile;
  onEdit: () => void;
}

const PersonaSidebar: React.FC<PersonaSidebarProps> = ({ profile, onEdit }) => {
  return (
    <div className="w-full lg:w-80 bg-white border-r border-slate-200 h-full flex flex-col p-6 overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-lg">
            {profile.displayName.charAt(0)}
          </div>
          <div className="overflow-hidden">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-900 truncate" title={profile.displayName}>{profile.displayName}</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">{profile.codename}</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate" title={profile.identityBrief}>{profile.identityBrief}</p>
          </div>
        </div>
        <button 
          onClick={onEdit}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
          title="编辑个人配置"
        >
          <Icons.Settings />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-6">
        {[
          { label: '工作', value: profile.work },
          { label: '籍贯', value: profile.origin },
          { label: '教育', value: profile.edu },
          { label: '受众', value: profile.targetAudience },
        ].map((item) => (
          <div key={item.label} className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
            <p className="text-[9px] text-slate-400">{item.label}</p>
            <p className="text-[11px] text-slate-700 line-clamp-2">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="space-y-5">
        <section className="bg-slate-50 border border-slate-100 rounded-2xl p-3">
          <div className="flex items-center gap-2 mb-2">
             <h3 className="text-[11px] font-semibold text-slate-600">核心气质</h3>
             <span className="text-[9px] bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full font-semibold">经验库已加载</span>
          </div>
          <p className="text-[12px] text-slate-700 leading-relaxed italic">
            “{profile.coreVibe}”
          </p>
          <p className="text-[11px] text-slate-500 mt-2">{profile.persona}</p>
        </section>

        <section className="bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">
          <h3 className="text-[11px] font-semibold text-slate-600 mb-2">见证概要 / 经历亮点</h3>
          <div className="flex flex-col gap-2">
            <p className="text-[12px] text-slate-700 leading-relaxed whitespace-pre-wrap">
              {profile.testimonyBrief}
            </p>
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-2 text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap">
              {profile.backgroundHighlights}
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold text-slate-600">快捷模板</h3>
            <span className="text-[9px] text-blue-500 font-semibold">输入序号发送</span>
          </div>
          <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
            {profile.customOpeners.map((opt, idx) => (
              <div key={opt.id} className="text-[11px] bg-slate-50 border border-slate-100 p-2 rounded-xl flex flex-col group hover:border-blue-200 transition-colors">
                <div className="flex items-center mb-1">
                  <span className="w-4 h-4 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mr-2 text-[9px] font-bold shrink-0 border border-blue-100">{idx + 1}</span>
                  <span className="text-slate-800 font-semibold truncate">{opt.label}</span>
                </div>
                <p className="text-[10px] text-slate-500 line-clamp-2">{opt.content}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-100 rounded-2xl p-3 shadow-sm space-y-2">
          <h3 className="text-[11px] font-semibold text-slate-600">边界 / 风格 / 下一步</h3>
          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-2 leading-relaxed">
            <span className="font-semibold text-slate-700">边界：</span>{profile.boundaries}
          </div>
          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-2 leading-relaxed">
            <span className="font-semibold text-slate-700">聊天风格：</span>{profile.chatStyle}
          </div>
          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-2 leading-relaxed">
            <span className="font-semibold text-slate-700">下一步策略：</span>{profile.nextStepPolicy}
          </div>
        </section>

        <section className="bg-white border border-slate-100 rounded-2xl p-3 shadow-sm">
          <h3 className="text-[11px] font-semibold text-slate-600 mb-2">福音核心</h3>
          <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap">{profile.gospelCore}</p>
        </section>
      </div>

      <div className="mt-auto pt-6 border-t border-slate-100 flex flex-col space-y-2">
        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span className="font-semibold">WeChat</span>
          <span>{profile.wechat}</span>
        </div>
        <div className="text-[9px] text-slate-300 text-center italic">
          Evangelism v1.4 Evolution
        </div>
      </div>
    </div>
  );
};

export default PersonaSidebar;
