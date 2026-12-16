'use client';
import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

const locales: Record<string, string> = {
  fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-PT', ar: 'ar', zh: 'zh-CN',
};
const greetings: Record<string, string> = {
  fr: 'Bonjour', en: 'Hello', es: 'Hola', pt: 'Olá', ar: 'مرحباً', zh: '你好',
};
const subtitles: Record<string, string> = {
  fr: 'Votre espace de travail et de suivi des patients.',
  en: 'Your workspace for patient care and follow-up.',
  es: 'Su espacio de trabajo y seguimiento de pacientes.',
  pt: 'Seu espaço de trabalho e acompanhamento de pacientes.',
  ar: 'مساحة عملك لمتابعة المرضى ورعايتهم.',
  zh: '您的患者护理与随访工作空间。',
};

export default function WorkspaceHeader() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const rawName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || '';
  const firstName = String(rawName).trim().split(/\\s+/)[0];
  const today = new Intl.DateTimeFormat(locales[language] || 'fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());

  return (
    <header className="flex items-start justify-between flex-wrap gap-4">
      <div>
        <p className="text-sm font-medium mb-1 capitalize" style={{ color: 'var(--muted-foreground)' }}>{today}</p>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--shifa-dark)' }}>
          {greetings[language] || greetings.fr}{firstName ? `, ${firstName}` : ''} 👋
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
          {subtitles[language] || subtitles.fr}
        </p>
      </div>
    </header>
  );
}
