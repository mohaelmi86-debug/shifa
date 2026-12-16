'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/ui/AppIcon';
import { createClient } from '@/lib/supabase/client';

interface PrescriptionRecord {
  id: string;
  title: string;
  content: Record<string, unknown> | null;
  is_signed: boolean | null;
  created_at: string;
  patients: { first_name: string; last_name: string; shifa_id: string } | null;
}

function readMedicationNames(content: Record<string, unknown> | null): string[] {
  if (!content) return [];
  const raw = content.medications;
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object') {
      const medication = item as Record<string, unknown>;
      return [medication.drug, medication.dosage, medication.frequency, medication.duration]
        .filter((value) => typeof value === 'string' && value.trim())
        .join(' — ');
    }
    return '';
  }).filter(Boolean);
}

export default function ProPrescriptionsContent() {
  const [records, setRecords] = useState<PrescriptionRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadPrescriptions = async () => {
      setLoading(true);
      setError('');
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) throw new Error('Connectez-vous avec votre compte professionnel.');
        const { data: professional, error: professionalError } = await supabase
          .from('professionals')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (professionalError) throw professionalError;
        if (!professional) throw new Error('Profil professionnel introuvable.');
        const { data, error: queryError } = await supabase
          .from('health_records')
          .select('id, title, content, is_signed, created_at, patients(first_name, last_name, shifa_id)')
          .eq('professional_id', professional.id)
          .eq('record_type', 'prescription')
          .order('created_at', { ascending: false });
        if (queryError) throw queryError;
        if (!cancelled) setRecords((data || []) as unknown as PrescriptionRecord[]);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Impossible de charger les prescriptions.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadPrescriptions();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    if (!term) return records;
    return records.filter((record) => {
      const patientName = record.patients
        ? `${record.patients.first_name} ${record.patients.last_name}`
        : '';
      const medications = readMedicationNames(record.content).join(' ');
      return [record.title, patientName, record.patients?.shifa_id || '', medications]
        .some((value) => value.toLocaleLowerCase('fr').includes(term));
    });
  }, [records, search]);

  const signedCount = records.filter((record) => record.is_signed).length;

  return (
    <div className="px-6 lg:px-8 xl:px-10 py-6 max-w-screen-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--shifa-dark)' }}>Prescriptions</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>Ordonnances enregistrées dans les dossiers médicaux accessibles à votre compte.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6 max-w-xl">
        <div className="card-base text-center py-4">
          <p className="text-3xl font-bold" style={{ color: 'var(--shifa-blue)' }}>{loading ? '—' : records.length}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Prescriptions trouvées</p>
        </div>
        <div className="card-base text-center py-4">
          <p className="text-3xl font-bold" style={{ color: 'var(--shifa-green)' }}>{loading ? '—' : signedCount}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Signées</p>
        </div>
      </div>

      <div className="relative max-w-xl mb-5">
        <Icon name="MagnifyingGlassIcon" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          placeholder="Rechercher un patient, une référence ou un médicament..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm border focus:outline-none"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
        />
      </div>

      {error && (
        <div className="card-base p-4 mb-4 text-sm" role="alert" style={{ color: '#dc2626' }}>
          <Icon name="ExclamationTriangleIcon" size={16} className="inline mr-2" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="card-base p-8 text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>Chargement des prescriptions…</div>
      ) : filtered.length === 0 ? (
        <div className="card-base p-10 text-center">
          <Icon name="DocumentTextIcon" size={38} className="mx-auto mb-3 opacity-40" />
          <h2 className="font-semibold" style={{ color: 'var(--foreground)' }}>
            {search ? 'Aucun résultat' : 'Aucune prescription enregistrée'}
          </h2>
          <p className="text-sm mt-2 max-w-lg mx-auto" style={{ color: 'var(--muted-foreground)' }}>
            {search
              ? 'Aucune prescription accessible ne correspond à votre recherche.'
              : 'Les ordonnances apparaîtront ici lorsqu’un enregistrement de type « prescription » sera créé et accessible selon les règles de sécurité du dossier médical.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((record) => {
            const patientName = record.patients
              ? `${record.patients.first_name} ${record.patients.last_name}`
              : 'Patient non renseigné';
            const medications = readMedicationNames(record.content);
            return (
              <article key={record.id} className="card-base flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold" style={{ color: 'var(--foreground)' }}>{patientName}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>{record.patients?.shifa_id || 'Identifiant non disponible'}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold shrink-0" style={{
                    backgroundColor: record.is_signed ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                    color: record.is_signed ? 'var(--shifa-green)' : 'var(--shifa-amber)',
                  }}>{record.is_signed ? 'Signée' : 'Non signée'}</span>
                </div>
                <div>
                  <h3 className="font-semibold text-sm" style={{ color: 'var(--foreground)' }}>{record.title}</h3>
                  <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>
                    {new Date(record.created_at).toLocaleString('fr-FR')}
                  </p>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--background)', border: '1px solid var(--border)' }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--muted-foreground)' }}>Médicaments renseignés</p>
                  {medications.length ? medications.map((medication, index) => (
                    <p key={index} className="text-sm py-0.5" style={{ color: 'var(--foreground)' }}>• {medication}</p>
                  )) : <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Détail non disponible dans cet enregistrement.</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
