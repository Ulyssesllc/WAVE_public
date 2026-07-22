import React, { useState } from 'react';
import { ArrowLeft, Save, Globe, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

export default function LanguageSettings({ onBack }: { onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const [selectedLang, setSelectedLang] = useState(i18n.language);

  const handleSave = () => {
    i18n.changeLanguage(selectedLang);
    toast.success('Language updated successfully.');
    onBack();
  };

  const languages = [
    { code: 'en-US', label: 'English (US)' },
    { code: 'en-GB', label: 'English (UK)' },
    { code: 'vi', label: 'Tiếng Việt (Vietnamese)' },
  ];

  return (
    <div className="flex flex-col h-full bg-app text-content1 max-w-2xl mx-auto w-full">
      <header className="flex h-[72px] shrink-0 items-center px-4 lg:px-8 border-b border-content2/5 bg-app/80 backdrop-blur-md sticky top-0 z-10">
        <button onClick={onBack} className="p-2 -ml-2 text-content2/40 hover:text-content2 transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-semibold ml-4 text-content2 font-serif">{t('languageConfig.title')}</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="space-y-6 bg-surface2 p-6 rounded-3xl border border-content2/5 shadow-xl">
          <div className="flex items-center space-x-2 mb-4">
            <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold tracking-wider text-indigo-600 dark:text-indigo-400 uppercase">{t('languageConfig.selectDesc')}</h2>
          </div>

          <div className="flex flex-col space-y-2">
            {languages.map((lang) => (
              <div 
                key={lang.code}
                onClick={() => setSelectedLang(lang.code)}
                className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                  selectedLang === lang.code 
                    ? 'border-indigo-500/50 bg-indigo-500/10' 
                    : 'border-content2/5 bg-surface1 hover:bg-content2/5'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <span className={`text-base font-medium ${selectedLang === lang.code ? 'text-indigo-500 dark:text-indigo-300' : 'text-content2/80'}`}>
                    {lang.label}
                  </span>
                </div>
                {selectedLang === lang.code && (
                  <Check className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 bg-app border-t border-content2/5 mt-auto shrink-0">
        <button
          onClick={handleSave}
          className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 font-medium flex items-center justify-center space-x-2 transition-all transform hover:scale-[1.02]"
        >
          <Save className="w-5 h-5" />
          <span>{t('languageConfig.save')}</span>
        </button>
      </div>
    </div>
  );
}
