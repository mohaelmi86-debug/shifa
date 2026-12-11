'use client';
import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';
import { useSupabaseRealtime } from '@/lib/hooks/useSupabaseRealtime';

interface HealthRecord {
  id: string;
  record_type: string;
  title: string;
  created_at: string;
}

export default function HealthSummary() {
  const { data: records, loading, error } = useSupabaseRealtime<HealthRecord>({
    table: 'health_records',
    orderBy: { column: 'created_at', ascending: false },
    limit: 5,
    enabled: true,
  });

  const latestConsultation = records.find((record) => record.record_type === 'consultation');
  const latestPrescription = records.find((record) => record.record_type === 'prescription');
  const latestRecord = records[0];

  return (
    <section className="card-base" aria-labelledby="health-summary-title">
      <div className="flex items-center justify-between mb-4">
        <h2 id="health-summary-title" className="text-base font-bold" style={{ color: 'var(--shifa-dark)' }}>Résumé de santé</h2>
        <Link href="/dossier-de-sant" className="text-xs font-semibold hover:underline" style={{ color: 'var(--shifa-blue)' }}>
          Voir le dossier
        </Link>
      </div>

      {loading ? (
        <div className="space-y-2" aria-label="Chargement du dossier de santé">
          <div className="h-12 rounded-xl bg-muted animate-pulse" />
          <div className="h-12 rounded-xl bg-muted animate-pulse" />
        </div>
      ) : error ? (
        <div className="p-3 rounded-xl text-sm" role="status" style={{ backgroundColor: 'rgba(239,68,68,0.06)', color: 'var(--shifa-red)' }}>
          Les informations de santé ne sont pas disponibles pour le moment.
        </div>
      ) : records.length === 0 ? (
        <div className="py-6 text-center">
          <div className="w-11 h-11 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: 'var(--muted)' }}>
            <Icon name="HeartIcon" size={21} style={{ color: 'var(--shifa-blue)' } as any} />
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Votre dossier de santé est prêt</p>
          <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: 'var(--muted-foreground)' }}>
            Vos consultations et informations médicales apparaîtront ici lorsqu'elles auront été ajoutées à votre dossier.
          </p>
          <Link href="/dossier-de-sant" className="inline-flex mt-3 text-xs font-semibold hover:underline" style={{ color: 'var(--shifa-blue)' }}>
            Accéder à mon dossier
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {latestConsultation && (
            <div className="p-3 rounded-xl border flex items-start gap-2" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
              <Icon name="ClipboardDocumentListIcon" size={16} style={{ color: 'var(--shifa-blue)' } as any} />
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>Dernière consultation</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>{latestConsultation.title}</p>
              </div>
            </div>
          )}
          {latestPrescription && (
            <div className="p-3 rounded-xl border flex items-start gap-2" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
              <Icon name="DocumentCheckIcon" size={16} style={{ color: 'var(--shifa-green)' } as any} />
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>Dernière ordonnance</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>{latestPrescription.title}</p>
              </div>
            </div>
          )}
          {!latestConsultation && !latestPrescription && latestRecord && (
            <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
              <p className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>Dernière information enregistrée</p>
              <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>{latestRecord.title}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
