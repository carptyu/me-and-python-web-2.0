import React from 'react';
import { PRIVACY_INTRO, PRIVACY_SECTIONS, PRIVACY_VERSION } from '../privacyData';
import { ItemList } from './ImportTermsPage';

// 版面沿用代購交易細則頁；/privacy#rights 這類錨點跳轉由 ScrollManager 處理
const PrivacyPage: React.FC = () => (
    <div className="pt-24 pb-20 bg-concrete-50 min-h-dvh">
        <div className="max-w-4xl mx-auto px-4 md:px-6">
            <h1 className="text-3xl md:text-4xl font-bold text-concrete-900 mb-2">隱私權政策</h1>
            <p className="text-sm text-zinc-600 mb-8">迷蟒 Me&amp;Python ・ 版本日期 {PRIVACY_VERSION.replace(/-/g, '/')}</p>

            <div className="bg-white p-5 md:p-8 rounded-2xl shadow-sm border border-concrete-200 space-y-10">
                <p className="text-concrete-900 leading-relaxed bg-urban-green/10 border border-urban-green/20 rounded-xl p-4 md:p-5">
                    {PRIVACY_INTRO}
                </p>

                <nav aria-label="政策目錄" className="flex flex-wrap gap-2">
                    {PRIVACY_SECTIONS.map(s => (
                        <a
                            key={s.id}
                            href={`#${s.id}`}
                            className="text-sm px-3 py-1 rounded-full border border-concrete-200 text-zinc-600 hover:border-urban-green hover:text-urban-green transition-colors"
                        >
                            {s.no}、{s.title}
                        </a>
                    ))}
                </nav>

                {PRIVACY_SECTIONS.map(s => (
                    <section key={s.id} id={s.id} className="scroll-mt-24">
                        <h2 className="text-xl font-bold text-concrete-900 mb-4">
                            <a href={`#${s.id}`} className="hover:text-urban-green transition-colors">
                                {s.no}、{s.title}
                            </a>
                        </h2>
                        {s.intro && <p className="text-zinc-600 leading-relaxed mb-3">{s.intro}</p>}
                        <ItemList items={s.items} />
                    </section>
                ))}
            </div>
        </div>
    </div>
);

export default PrivacyPage;
