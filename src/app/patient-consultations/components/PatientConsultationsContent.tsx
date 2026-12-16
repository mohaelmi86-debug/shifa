'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/ui/AppIcon';
import { createClient } from '@/lib/supabase/client';

interface ConsultationRecord {
  id: string;
  title: string;
  content: Record<string, unknown> | null;
  is_signed: boolean;
  created_at: string;
  professionals: {
    first_name: string;
    last_name: string;
    specialty: string | null;
  } | null;
}

export default function PatientConsultationsContent() {
  const [records, setRecords] = useState<ConsultationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadConsultations = async () => {
      setLoading(true);
      setError('');
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Connectez-vous pour consulter votre historique médical.');
        const { data: patient, error: patientError } = await supabase
          .from('patients')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (patientError) throw patientError;
        if (!patient) throw new Error('Aucun dossier patient n’est associé à ce compte.');
        const { data, error: recordsError } = await supabase
          .from('health_records')
          .select('id, title, content, is_signed, created_at, professionals(first_name, last_name, specialty)')
          .eq('patient_id', patient.id)
          .eq('record_type', 'consultation')
          .order('created_at', { ascending: false });
        if (recordsError) throw recordsError;
        if (!cancelled) setRecords((data || []) as unknown as ConsultationRecord[]);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Impossible de charger votre historique.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadConsultations();
    return () => { cancelled = true; };
  }, []);

  const selected = useMemo(
    () => records.find((record) => record.id === selectedId) || null,
    [records, selectedId],
  );
  const currentYearCount = records.filter((record) => new Date(record.created_at).getFullYear() === new Date().getFullYear()).length;
  const signedCount = records.filter((record) => record.is_signed).length;

  return (
    <div className="px-6 lg:px-8 xl:px-10 py-6 max-w-screen-xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--shifa-dark)' }}>Mes consultations</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>Historique des consultations réellement enregistrées dans votre dossier médical.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Consultations enregistrées', value: records.length, icon: 'ClipboardDocumentListIcon', color: 'var(--shifa-blue)' },
          { label: 'Cette année', value: currentYearCount, icon: 'CalendarDaysIcon', color: 'var(--shifa-cyan)' },
          { label: 'Signées', value: signedCount, icon: 'ShieldCheckIcon', color: 'var(--shifa-green)' },
        ].map((stat) => (
          <div key={stat.label} className="card-base p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${stat.color}18` }}>
              <Icon name={stat.icon as any} size={20} style={{ color: stat.color } as any} />
            </div>
            <div>
              <p className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>{loading ? '—' : stat.value}</p>
              <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="card-base p-4 mb-4 text-sm" role="alert" style={{ color: '#dc2626' }}>
          <Icon name="ExclamationTriangleIcon" size={16} className="inline mr-2" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="card-base p-8 text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>Chargement de votre historique…</div>
          ) : records.length === 0 && !error ? (
            <div className="card-base p-12 text-center">
              <Icon name="ClipboardDocumentListIcon" size={40} className="mx-auto mb-3 opacity-40" />
              <p className="font-semibold" style={{ color: 'var(--foreground)' }}>Aucune consultation enregistrée</p>
              <p className="text-sm mt-2" style={{ color: 'var(--muted-foreground)' }}>Les consultations apparaîtront ici après leur enregistrement dans votre dossier.</p>
            </div>
          ) : records.map((record) => {
            const professional = record.professionals
              ? [record.professionals.first_name, record.professionals.last_name].filter(Boolean).join(' ')
              : 'Professionnel non renseigné';
            const motif = typeof record.content?.motif === 'string' ? record.content.motif : '';
            return (
              <button
                key={record.id}
                onClick={() => setSelectedId(record.id)}
                className="w-full text-left card-base p-4 transition-all hover:shadow-md"
                style={{ border: selectedId === record.id ? '1px solid var(--shifa-blue)' : '1px solid var(--border)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'rgba(0,102,255,0.08)' }}>
                      <Icon name="ClipboardDocumentListIcon" size={18} style={{ color: 'var(--shifa-blue)' } as any} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>{record.title}</p>
                      <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>{professional}{record.professionals?.specialty ? ` · ${record.professionals.specialty}` : ''}</p>
                      {motif && <p className="text-xs mt-1" style={{ color: 'var(--foreground)' }}>Motif : {motif}</p>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{new Date(record.created_at).toLocaleDateString('fr-FR')}</p>
                    <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full" style={{
                      backgroundColor: record.is_signed ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                      color: record.is_signed ? 'var(--shifa-green)' : 'var(--shifa-amber)',
                    }}>{record.is_signed ? 'Signée' : 'Non signée'}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <aside className="card-base p-5">
          {selected ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-sm" style={{ color: 'var(--foreground)' }}>Détail de la consultation</h2>
                <button onClick={() => setSelectedId(null)} className="p-1 rounded-lg hover:bg-muted" aria-label="Fermer le détail">
                  <Icon name="XMarkIcon" size={16} className="text-muted-foreground" />
                </button>
              </div>
              <p className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>{selected.title}</p>
              <p className="text-xs mt-1 mb-4" style={{ color: 'var(--muted-foreground)' }}>{new Date(selected.created_at).toLocaleString('fr-FR')}</p>
              {[
                { label: 'Motif', value: selected.content?.motif },
                { label: 'Anamnèse', value: selected.content?.anamnese },
                { label: 'Examen clinique', value: selected.content?.examen },
                { label: 'Évaluation', value: selected.content?.evaluation },
                { label: 'Diagnostic renseigné', value: selected.content?.diagnostic },
              ].filter((item) => typeof item.value === 'string' && item.value.trim()).map((item) => (
                <div key={item.label} className="mb-3">
                  <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted-foreground)' }}>{item.label}</p>
                  <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--foreground)' }}>{item.value as string}</p>
                </div>
              ))}
              {Array.isArray(selected.content?.vitals) && selected.content.vitals.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--muted-foreground)' }}>Constantes enregistrées</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(selected.content.vitals as Array<Record<string, unknown>>).map((vital, index) => (
                      <div key={index} className="rounded-lg p-2" style={{ backgroundColor: 'var(--muted)' }}>
                        <p className="text-[11px]" style={{ color: 'var(--muted-foreground)' }}>{typeof vital.label === 'string' ? vital.label : 'Mesure'}</p>
                        <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                          {typeof vital.value === 'string' || typeof vital.value === 'number' ? vital.value : '—'} {typeof vital.unit === 'string' ? vital.unit : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {Array.isArray(selected.content?.medications) && selected.content.medications.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--muted-foreground)' }}>Médicaments renseignés dans la consultation</p>
                  {(selected.content.medications as Array<Record<string, unknown>>).map((medication, index) => (
                    <p key={index} className="text-sm mb-1" style={{ color: 'var(--foreground)' }}>
                      {[medication.drug, medication.dosage, medication.frequency, medication.duration].filter((value) => typeof value === 'string' && value).join(' · ')}
                    </p>
                  ))}
                </div>
              )}
              <p className="text-xs mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}>
                Ce document indique le statut réel d’enregistrement. Une consultation non signée n’est pas une validation médicale.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Icon name="CursorArrowRaysIcon" size={36} className="mb-3 opacity-30" />
              <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Sélectionnez une consultation pour voir son contenu.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
