'use client';
import React from 'react';
import Icon from '@/components/ui/AppIcon';
import type { Patient } from './PatientQueue';

export default function ConsultationWorkspace({ patient, onClearPatient }: {
  patient: Patient | null;
  onClearPatient: () => void;
}) {
  if (!patient) {
    return <section className="card-base border-2" style={{ borderColor: 'rgba(0, 102, 255, 0.15)' }}>
      <div className="flex flex-col items-center text-center py-10">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ backgroundColor: 'rgba(0, 102, 255, 0.08)' }}><Icon name="ClipboardDocumentListIcon" size={26} style={{ color: 'var(--shifa-blue)' } as any} /></div>
        <h2 className="font-bold" style={{ color: 'var(--foreground)' }}>Espace de consultation</h2>
        <p className="text-sm mt-2 max-w-md" style={{ color: 'var(--muted-foreground)' }}>Sélectionnez un patient dans la liste pour préparer son dossier de consultation. Aucun dossier fictif n'est chargé.</p>
      </div>
    </section>;
  }

  const initials = `${patient.first_name?.[0] || ''}${patient.last_name?.[0] || ''}`.toUpperCase();
  return <section className="card-base border-2" style={{ borderColor: 'rgba(0, 102, 255, 0.15)' }}>
    <div className="flex items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold text-white shrink-0" style={{ background: 'linear-gradient(135deg, var(--shifa-blue), var(--shifa-cyan))' }}>{initials || 'P'}</div>
        <div className="min-w-0">
          <h2 className="font-bold" style={{ color: 'var(--foreground)' }}>Préparation de consultation</h2>
          <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--foreground)' }}>{patient.first_name} {patient.last_name}</p>
          <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--muted-foreground)' }}>SHIFA ID : {patient.shifa_id || '—'} · {patient.gender === 'male' ? 'Homme' : patient.gender === 'female' ? 'Femme' : 'Genre non renseigné'} · {patient.phone || 'Téléphone non renseigné'}</p>
        </div>
      </div>
      <button onClick={onClearPatient} className="btn-secondary text-xs px-3 py-2"><Icon name="XMarkIcon" size={14} /> Fermer</button>
    </div>
    <div className="py-5">
      <div className="flex items-start gap-3 rounded-xl p-4 border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
        <Icon name="InformationCircleIcon" size={18} style={{ color: 'var(--shifa-blue)' } as any} />
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Patient sélectionné — consultation non démarrée</p>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>L'identité affichée provient de la fiche patient sélectionnée. L'enregistrement des observations, constantes et prescriptions sera activé après validation du rattachement du professionnel et des autorisations RLS. Rien n'est enregistré à ce stade.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}><p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>Date de naissance</p><p className="text-sm font-semibold mt-1" style={{ color: 'var(--foreground)' }}>{patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString('fr-FR') : 'Non renseignée'}</p></div>
        <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}><p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>Téléphone</p><p className="text-sm font-semibold mt-1" style={{ color: 'var(--foreground)' }}>{patient.phone || 'Non renseigné'}</p></div>
      </div>
    </div>
  </section>;
}