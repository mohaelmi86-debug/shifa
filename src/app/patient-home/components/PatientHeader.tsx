'use client';
import React from 'react';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getTranslations } from '@/lib/i18n';

const localeByLanguage: Record<string, string> = {
  fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-PT', ar: 'ar', zh: 'zh-CN',
};

const greetingByLanguage: Record<string, string> = {
  fr: 'Bonjour', en: 'Hello', es: 'Hola', pt: 'Olá', ar: 'مرحباً', zh: '你好',
};

export default function PatientHeader() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const tr = getTranslations(language);
  const locale = localeByLanguage[language] || 'fr-FR';
  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    '';
  const firstName = displayName.trim().split(/\s+/)[0];
  const today = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="flex items-start justify-between flex-wrap gap-4">
      <div>
        <p className="text-sm font-medium mb-1 capitalize" style={{ color: 'var(--muted-foreground)' }}>
          {today}
        </p>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--shifa-dark)' }}>
          {greetingByLanguage[language] || greetingByLanguage.fr}{firstName ? `, ${firstName}` : ''} 👋
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
          {language === 'en'
            ? 'Your personal health space, all in one place.'
            : language === 'ar'
              ? 'مساحتك الصحية الشخصية، كل شيء في مكان واحد.'
              : language === 'es'
                ? 'Tu espacio personal de salud, todo en un mismo lugar.'
                : language === 'pt'
                  ? 'Seu espaço pessoal de saúde, tudo em um só lugar.'
                  : language === 'zh'
                    ? '您的个人健康空间，所有信息尽在一处。'
                    : 'Retrouvez vos informations et services de santé au même endroit.'}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Icon name="ShieldCheckIcon" size={15} style={{ color: 'var(--shifa-green)' } as any} />
          <span style={{ color: 'var(--foreground)' }}>
            {language === 'en' ? 'Secure space' : language === 'ar' ? 'مساحة آمنة' : language === 'es' ? 'Espacio seguro' : language === 'pt' ? 'Espaço seguro' : language === 'zh' ? '安全空间' : 'Espace sécurisé'}
          </span>
        </div>
        <button
          type="button"
          aria-label={language === 'en' ? 'Notifications' : 'Notifications'}
          className="relative p-2.5 rounded-xl border transition-colors hover:bg-muted"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <Icon name="BellIcon" size={18} className="text-muted-foreground" />
        </button>
      </div>
    </div>
  );
}
