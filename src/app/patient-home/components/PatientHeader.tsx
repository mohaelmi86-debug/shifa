'use client';
import React from 'react';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

const locales: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-PT', ar: 'ar', zh: 'zh-CN' };
const greetings: Record<string, string> = { fr: 'Bonjour', en: 'Hello', es: 'Hola', pt: 'Olá', ar: 'مرحباً', zh: '你好' };

export default function PatientHeader() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || '';
  const firstName = String(name).trim().split(/\s+/)[0];
  const today = new Intl.DateTimeFormat(locales[language] || 'fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());

  const subtitle: Record<string, string> = {
    fr: 'Retrouvez vos informations et services de santé au même endroit.',
    en: 'Your health information and services, all in one place.',
    es: 'Encuentra tu información y servicios de salud en un solo lugar.',
    pt: 'Suas informações e serviços de saúde em um só lugar.',
    ar: 'معلوماتك وخدماتك الصحية في مكان واحد.',
    zh: '您的健康信息和服务尽在一处。',
  };

  return (
    <div className="flex items-start justify-between flex-wrap gap-4">
      <div>
        <p className="text-sm font-medium mb-1 capitalize" style={{ color: 'var(--muted-foreground)' }}>{today}</p>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--shifa-dark)' }}>
          {greetings[language] || greetings.fr}{firstName ? `, ${firstName}` : ''} 👋
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
          {subtitle[language] || subtitle.fr}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <Icon name="ShieldCheckIcon" size={15} style={{ color: 'var(--shifa-green)' } as any} />
          <span style={{ color: 'var(--foreground)' }}>{language === 'en' ? 'Secure space' : language === 'ar' ? 'مساحة آمنة' : 'Espace sécurisé'}</span>
        </div>
        <button type="button" aria-label="Notifications" className="relative p-2.5 rounded-xl border transition-colors hover:bg-muted" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <Icon name="BellIcon" size={18} className="text-muted-foreground" />
        </button>
      </div>
    </div>
  );
}
