import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';

export default function RecentDocuments() {
  return (
    <section className="card-base" aria-labelledby="recent-documents-title">
      <div className="flex items-center justify-between mb-4">
        <h2 id="recent-documents-title" className="text-base font-bold" style={{ color: 'var(--shifa-dark)' }}>Documents récents</h2>
        <Link href="/patient-documents" className="text-xs font-semibold hover:underline" style={{ color: 'var(--shifa-blue)' }}>
          Tout voir
        </Link>
      </div>
      <div className="py-5 text-center">
        <div className="w-11 h-11 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: 'var(--muted)' }}>
          <Icon name="FolderOpenIcon" size={21} style={{ color: 'var(--shifa-blue)' } as any} />
        </div>
        <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Vos documents médicaux</p>
        <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--muted-foreground)' }}>
          Vos ordonnances, résultats et comptes rendus seront regroupés dans votre espace documentaire.
        </p>
        <Link href="/patient-documents" className="inline-flex mt-3 text-xs font-semibold hover:underline" style={{ color: 'var(--shifa-blue)' }}>
          Ouvrir mes documents
        </Link>
      </div>
      <div className="mt-2 p-4 rounded-2xl relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0A1B3D 0%, #0066FF 100%)' }}>
        <div className="relative z-10 flex items-center gap-3">
          <Icon name="ShieldCheckIcon" size={22} className="text-white" />
          <div>
            <p className="text-xs font-bold text-white">Vos données restent protégées</p>
            <p className="text-xs text-white/70 mt-0.5">Accès réservé à votre espace autorisé.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
