import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';

const categories = [
  { label: 'Médecins et spécialistes', icon: 'UserGroupIcon' },
  { label: 'Pharmacies', icon: 'BeakerIcon' },
  { label: 'Laboratoires', icon: 'BuildingOfficeIcon' },
  { label: 'Établissements de santé', icon: 'BuildingOffice2Icon' },
];

export default function NearbyProfessionals() {
  return (
    <section className="card-base" aria-labelledby="nearby-professionals-title">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 id="nearby-professionals-title" className="text-base font-bold" style={{ color: 'var(--shifa-dark)' }}>Trouver un professionnel</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Recherchez dans l'annuaire SHIFA.</p>
        </div>
        <Icon name="MapPinIcon" size={20} style={{ color: 'var(--shifa-blue)' } as any} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
        {categories.map((category) => (
          <div key={category.label} className="flex items-center gap-3 p-3 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(0,102,255,0.08)' }}>
              <Icon name={category.icon} size={18} style={{ color: 'var(--shifa-blue)' } as any} />
            </div>
            <span className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>{category.label}</span>
          </div>
        ))}
      </div>

      <div className="p-3 rounded-xl flex items-start gap-2 mb-4" style={{ backgroundColor: 'var(--muted)' }}>
        <Icon name="InformationCircleIcon" size={16} style={{ color: 'var(--muted-foreground)' } as any} />
        <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
          Les résultats et les disponibilités seront affichés à partir de l'annuaire réel. Aucun établissement fictif n'est présenté ici.
        </p>
      </div>
      <Link href="/patient-explorer" className="btn-primary w-full">
        <Icon name="MagnifyingGlassIcon" size={16} />
        Explorer l'annuaire
      </Link>
    </section>
  );
}
