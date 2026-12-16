'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Icon from '@/components/ui/AppIcon';
import { useChat } from '@/lib/hooks/useChat';
import toast from 'react-hot-toast';

type EncounterSection = 'historique' | 'motif' | 'anamnese' | 'constantes' | 'examen' | 'evaluation' | 'prescription' | 'documents' | 'plan';

interface VitalSign {
  label: string;
  value: string;
  unit: string;
}

const sections: { key: EncounterSection; label: string; icon: string }[] = [
  { key: 'historique', label: 'Historique', icon: 'ClockIcon' },
  { key: 'motif', label: 'Motif', icon: 'ChatBubbleBottomCenterTextIcon' },
  { key: 'anamnese', label: 'Anamnèse', icon: 'ClipboardDocumentListIcon' },
  { key: 'constantes', label: 'Constantes', icon: 'HeartIcon' },
  { key: 'examen', label: 'Examen clinique', icon: 'MagnifyingGlassCircleIcon' },
  { key: 'evaluation', label: 'Évaluation', icon: 'LightBulbIcon' },
  { key: 'prescription', label: 'Prescription', icon: 'DocumentCheckIcon' },
  { key: 'documents', label: 'Documents', icon: 'PaperClipIcon' },
  { key: 'plan', label: 'Plan de soins', icon: 'CalendarDaysIcon' },
];

const emptyVitals: VitalSign[] = [
  { label: 'Tension artérielle', value: '', unit: 'mmHg' },
  { label: 'Fréquence cardiaque', value: '', unit: 'bpm' },
  { label: 'Température', value: '', unit: '°C' },
  { label: 'Saturation O₂', value: '', unit: '%' },
  { label: 'Fréquence respiratoire', value: '', unit: '/min' },
  { label: 'Poids', value: '', unit: 'kg' },
  { label: 'Taille', value: '', unit: 'cm' },
  { label: 'IMC', value: '', unit: 'kg/m²' },
];

interface ConsultationPatient {
  id: string;
  name: string;
  age: string;
  shifaId: string;
  dob: string;
  bloodType: string;
  allergies: string[];
  activeTreatments: string[];
  avatar: string;
}

interface ClinicalHistoryRecord {
  id: string;
  record_type: string;
  title: string;
  content: Record<string, unknown> | null;
  is_signed: boolean;
  created_at: string;
}

interface PrescriptionLine {
  id: string;
  drug: string;
  dosage: string;
  frequency: string;
  duration: string;
}

type AIMode = 'summary' | 'suggestions' | 'inconsistencies' | 'followup' | 'chat';

interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

const AI_MODES: { key: AIMode; label: string; icon: string; description: string }[] = [
  { key: 'summary', label: 'Résumé rencontre', icon: 'DocumentTextIcon', description: 'Synthèse automatique de la consultation' },
  { key: 'suggestions', label: 'Suggestions doc.', icon: 'PencilSquareIcon', description: 'Aide à la rédaction des notes cliniques' },
  { key: 'inconsistencies', label: 'Incohérences', icon: 'ExclamationTriangleIcon', description: 'Détection d\'incohérences cliniques' },
  { key: 'followup', label: 'Questions suivi', icon: 'QuestionMarkCircleIcon', description: 'Questions de suivi suggérées' },
  { key: 'chat', label: 'Assistance libre', icon: 'SparklesIcon', description: 'Posez une question clinique' },
];

export default function ConsultationWorkspaceContent() {
  const [activeSection, setActiveSection] = useState<EncounterSection>('motif');
  const [motif, setMotif] = useState('');
  const [anamnese, setAnamnese] = useState('');
  const [examen, setExamen] = useState('');
  const [evaluation, setEvaluation] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [vitals, setVitals] = useState(emptyVitals);
  const [patient, setPatient] = useState<ConsultationPatient | null>(null);
  const [patientLoading, setPatientLoading] = useState(true);
  const [clinicalHistory, setClinicalHistory] = useState<ClinicalHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const searchParams = useSearchParams();
  const patientId = searchParams.get('patientId');
  const appointmentId = searchParams.get('appointmentId');
  const [validatedAppointmentId, setValidatedAppointmentId] = useState<string | null>(null);
  const [prescriptions, setPrescriptions] = useState<PrescriptionLine[]>([
    { id: 'rx1', drug: '', dosage: '', frequency: '', duration: '' },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigning] = useState(false);
  const [savedDraft, setSavedDraft] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [aiMode, setAiMode] = useState<AIMode>('summary');
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<AIMessage[]>([]);
  const [lastAIResult, setLastAIResult] = useState<string>('');
  const [hasGeneratedForMode, setHasGeneratedForMode] = useState<Partial<Record<AIMode, string>>>({});
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { response, isLoading, error, sendMessage } = useChat('OPEN_AI', 'gpt-4o', true);

  useEffect(() => {
    if (error) toast.error(error.message);
  }, [error]);

  // Capture completed streaming response
  useEffect(() => {
    if (!isLoading && response) {
      setLastAIResult(response);
      if (aiMode === 'chat') {
        setChatHistory(prev => {
          // Avoid duplicate assistant messages
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant' && last.content === response) return prev;
          // Replace streaming placeholder if present
          if (last?.role === 'assistant') {
            return [...prev.slice(0, -1), { role: 'assistant', content: response }];
          }
          return [...prev, { role: 'assistant', content: response }];
        });
      } else {
        setHasGeneratedForMode(prev => ({ ...prev, [aiMode]: response }));
      }
    }
  }, [isLoading, response, aiMode]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, response]);

  useEffect(() => {
    let cancelled = false;
    const loadPatient = async () => {
      setPatientLoading(true);
      setPatient(null);
      setValidatedAppointmentId(null);
      if (!patientId) {
        setPatientLoading(false);
        return;
      }
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Session professionnelle requise.');
        const { data: professional, error: professionalError } = await supabase
          .from('professionals').select('id').eq('user_id', user.id).maybeSingle();
        if (professionalError) throw professionalError;
        if (!professional) throw new Error('Profil professionnel introuvable.');
        if (appointmentId) {
          const { data: appointment, error: appointmentError } = await supabase
            .from('appointments')
            .select('id')
            .eq('id', appointmentId)
            .eq('professional_id', professional.id)
            .eq('patient_id', patientId)
            .maybeSingle();
          if (appointmentError) throw appointmentError;
          if (!appointment) throw new Error('Rendez-vous introuvable ou non attribué à votre compte professionnel.');
          if (!cancelled) setValidatedAppointmentId(appointment.id);
        }
        const { data: record, error: patientError } = await supabase
          .from('patients')
          .select('id, first_name, last_name, date_of_birth, shifa_id, blood_type')
          .eq('id', patientId).maybeSingle();
        if (patientError) throw patientError;
        if (!record) throw new Error('Patient introuvable ou accès non autorisé.');
        const age = record.date_of_birth
          ? Math.max(0, Math.floor((Date.now() - new Date(record.date_of_birth).getTime()) / 31557600000))
          : null;
        if (!cancelled) setPatient({
          id: record.id,
          name: [record.first_name, record.last_name].filter(Boolean).join(' ') || 'Patient',
          age: age === null ? 'Âge non renseigné' : age + ' ans',
          shifaId: record.shifa_id || '—',
          dob: record.date_of_birth ? new Date(record.date_of_birth).toLocaleDateString('fr-FR') : '—',
          bloodType: record.blood_type || 'Non renseigné',
          allergies: [],
          activeTreatments: [],
          avatar: ((record.first_name?.[0] || '') + (record.last_name?.[0] || '')).toUpperCase() || 'P',
        });
      } catch (loadError: any) {
        if (!cancelled) toast.error(loadError.message || 'Impossible de charger le patient.');
      } finally {
        if (!cancelled) setPatientLoading(false);
      }
    };
    void loadPatient();
    return () => { cancelled = true; };
  }, [patientId, appointmentId]);



  useEffect(() => {
    let cancelled = false;
    const loadClinicalHistory = async () => {
      if (!patient?.id) {
        setClinicalHistory([]);
        return;
      }
      setHistoryLoading(true);
      setHistoryError('');
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Session professionnelle requise.');
        const { data: professional, error: professionalError } = await supabase
          .from('professionals').select('id').eq('user_id', user.id).maybeSingle();
        if (professionalError) throw professionalError;
        if (!professional) throw new Error('Profil professionnel introuvable.');
        const { data, error: historyQueryError } = await supabase
          .from('health_records')
          .select('id, record_type, title, content, is_signed, created_at')
          .eq('patient_id', patient.id)
          .eq('professional_id', professional.id)
          .order('created_at', { ascending: false })
          .limit(25);
        if (historyQueryError) throw historyQueryError;
        if (!cancelled) setClinicalHistory((data || []) as ClinicalHistoryRecord[]);
      } catch (loadError) {
        if (!cancelled) setHistoryError(loadError instanceof Error ? loadError.message : 'Impossible de charger l’historique.');
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    };
    void loadClinicalHistory();
    return () => { cancelled = true; };
  }, [patient?.id]);

  const buildEncounterContext = () => {
    if (!patient) return 'Aucun patient sélectionné.';
    const parts: string[] = [];
    parts.push(`Patient: ${patient.name}, ${patient.age}`);
    parts.push(`Allergies: ${patient.allergies.length ? patient.allergies.join(', ') : 'Non renseignées dans le dossier consulté — à vérifier auprès du patient.'}`);
    parts.push(`Traitements actifs: ${patient.activeTreatments.length ? patient.activeTreatments.join(', ') : 'Non renseignés dans le dossier consulté — à vérifier.'}`);
    if (motif) parts.push(`Motif: ${motif}`);
    if (anamnese) parts.push(`Anamnèse: ${anamnese}`);
    const recordedVitals = vitals.filter(v => v.value.trim() !== '');
    const vitalStr = recordedVitals.map(v => `${v.label}: ${v.value} ${v.unit}`).join(', ');
    parts.push(`Constantes: ${vitalStr || 'Aucune constante renseignée dans cette consultation.'}`);
    if (examen) parts.push(`Examen clinique: ${examen}`);
    if (evaluation) parts.push(`Évaluation: ${evaluation}`);
    if (diagnosis) parts.push(`Diagnostic: ${diagnosis}`);
    const rxStr = prescriptions.filter(r => r.drug).map(r => `${r.drug} ${r.dosage} ${r.frequency} ${r.duration}`).join('; ');
    if (rxStr) parts.push(`Prescription: ${rxStr}`);
    return parts.join('\n');
  };

  const SYSTEM_PROMPT = `Tu es SHIFA AI, un assistant clinique IA intégré dans le système de santé SHIFA Health OS. 
Tu assistes les professionnels de santé en fournissant des suggestions documentaires, des résumés de consultation et un soutien à la décision clinique.
RÈGLES ABSOLUES:
- Tu ne poses JAMAIS de diagnostic définitif.
- Tu ne prescris JAMAIS de médicaments.
- Tu ne signes JAMAIS ni ne valides un acte clinique.
- Toutes tes réponses sont clairement étiquetées comme suggestions IA.
- Le professionnel de santé reste seul responsable de toutes les décisions cliniques.
- Réponds toujours en français.
- Sois concis, structuré et cliniquement pertinent.`;

  const handleGenerateAI = (mode: AIMode) => {
    const context = buildEncounterContext();
    let userPrompt = '';

    switch (mode) {
      case 'summary':
        userPrompt = `Voici les données de la consultation en cours:\n${context}\n\nGénère un résumé structuré de cette rencontre clinique en 3-5 points clés. Format: liste à puces courtes et précises.`;
        break;
      case 'suggestions':
        userPrompt = `Voici les données de la consultation:\n${context}\n\nSuggère des éléments à documenter ou à compléter dans les notes cliniques. Identifie les informations manquantes importantes. Format: liste à puces.`;
        break;
      case 'inconsistencies':
        userPrompt = `Voici les données de la consultation:\n${context}\n\nAnalyse ces données et identifie toute incohérence clinique potentielle, interaction médicamenteuse possible, ou point d'attention. Si aucune incohérence n'est détectée, indique-le clairement. Format: liste à puces avec niveau de priorité (⚠️ Attention / ℹ️ Information).`;
        break;
      case 'followup':
        userPrompt = `Voici les données de la consultation:\n${context}\n\nSuggère 4-6 questions de suivi pertinentes que le professionnel pourrait poser au patient pour compléter l'anamnèse ou le suivi. Format: liste numérotée.`;
        break;
      default:
        return;
    }

    setLastAIResult('');
    setHasGeneratedForMode(prev => ({ ...prev, [mode]: '' }));
    sendMessage([
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ], { max_completion_tokens: 600 });
  };

  const handleChatSend = () => {
    if (!chatInput.trim() || isLoading) return;
    const context = buildEncounterContext();
    const userMsg = chatInput.trim();
    setChatInput('');

    const newHistory: AIMessage[] = [...chatHistory, { role: 'user', content: userMsg }];
    setChatHistory(newHistory);

    const apiMessages = [
      { role: 'system' as const, content: SYSTEM_PROMPT },
      { role: 'user' as const, content: `Contexte de la consultation:\n${context}` },
      ...newHistory.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    ];

    sendMessage(apiMessages, { max_completion_tokens: 500 });
  };

  const handleModeChange = (mode: AIMode) => {
    setAiMode(mode);
    setLastAIResult(hasGeneratedForMode[mode] || '');
  };

  const handleSaveDraft = async () => {
    if (!patient) { toast.error('Sélectionnez un patient avant toute sauvegarde.'); return; }
    setIsSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error('Session professionnelle requise.');
      const { data: pro, error: proError } = await supabase
        .from('professionals').select('id').eq('user_id', user.id).maybeSingle();
      if (proError) throw proError;
      if (!pro) throw new Error('Profil professionnel introuvable.');
      const { error: insertError } = await supabase.from('health_records').insert({
        patient_id: patient.id,
        professional_id: pro.id,
        ...(validatedAppointmentId ? { appointment_id: validatedAppointmentId } : {}),
        record_type: 'consultation',
        title: motif.trim() || 'Consultation — brouillon',
        content: {
          motif, anamnese,
          vitals: vitals.filter(v => v.value.trim()).map(v => ({ label: v.label, value: v.value.trim(), unit: v.unit })),
          examen, evaluation, diagnostic: diagnosis,
          medications: prescriptions.filter(rx => rx.drug.trim()).map(rx => ({
            drug: rx.drug, dosage: rx.dosage, frequency: rx.frequency, duration: rx.duration,
          })),
        },
        is_signed: false,
        created_by: user.id,
      });
      if (insertError) throw insertError;
      setSavedDraft(true);
      toast.success('Brouillon enregistré dans le dossier du patient.');
      setTimeout(() => setSavedDraft(false), 3000);
    } catch (saveError: any) {
      toast.error(saveError.message || 'Échec de l’enregistrement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSign = () => {
    toast.error('La signature électronique sera activée après mise en place du processus de validation et de traçabilité.');
  };

  const addPrescriptionLine = () => {
    setPrescriptions(p => [...p, { id: `rx${Date.now()}`, drug: '', dosage: '', frequency: '', duration: '' }]);
  };

  const removePrescriptionLine = (id: string) => {
    setPrescriptions(p => p.filter(rx => rx.id !== id));
  };

  const updatePrescription = (id: string, field: keyof PrescriptionLine, value: string) => {
    setPrescriptions(p => p.map(rx => rx.id === id ? { ...rx, [field]: value } : rx));
  };

  const updateVital = (index: number, value: string) => {
    setVitals(v => v.map((vital, i) => i === index ? { ...vital, value } : vital));
  };

  const currentModeConfig = AI_MODES.find(m => m.key === aiMode)!;
  const displayedResult = aiMode === 'chat' ? '' : (isLoading ? response : (hasGeneratedForMode[aiMode] || ''));

  if (patientLoading) {
    return <div className="p-8 text-center text-sm" style={{ color: 'var(--muted-foreground)' }}>Chargement sécurisé du dossier patient…</div>;
  }
  if (!patient) {
    return <div className="max-w-3xl mx-auto p-8 text-center">
      <Icon name="UserCircleIcon" size={40} className="mx-auto mb-3 text-muted-foreground" />
      <h2 className="font-bold" style={{ color: 'var(--foreground)' }}>Aucun patient sélectionné</h2>
      <p className="text-sm mt-2" style={{ color: 'var(--muted-foreground)' }}>Ouvrez un patient depuis « Mes patients » pour préparer une consultation. Aucun dossier de démonstration n'est chargé.</p>
    </div>;
  }

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: 'var(--background)' }}>
      {/* Patient Header */}
      <div className="px-4 sm:px-6 py-4 border-b" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="max-w-screen-xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold text-white shrink-0" style={{ background: 'linear-gradient(135deg, var(--shifa-blue), var(--shifa-cyan))' }}>
                {patient.avatar}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-base" style={{ color: 'var(--foreground)' }}>{patient.name}</h2>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>{patient.age}</span>
                  <span className="text-xs font-mono" style={{ color: 'var(--shifa-blue)' }}>{patient.shifaId}</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {patient.allergies.map(a => (
                    <span key={a} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: '#EF4444' }}>
                      <Icon name="ExclamationTriangleIcon" size={11} />
                      {a}
                    </span>
                  ))}
                  {patient.activeTreatments.map(t => (
                    <span key={t} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(0,102,255,0.08)', color: 'var(--shifa-blue)' }}>{t}</span>
                  ))}
                  {patient.allergies.length === 0 && (
                    <span role="status" className="text-xs px-2 py-1 rounded-lg font-semibold" style={{ backgroundColor: 'rgba(245,158,11,0.12)', color: '#B45309' }}>
                      Allergies non renseignées — vérifier avant prescription
                    </span>
                  )}
                  {patient.activeTreatments.length === 0 && (
                    <span className="text-xs px-2 py-1 rounded-lg" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                      Traitements actifs non renseignés
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowAI(!showAI)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all"
                style={{ backgroundColor: showAI ? 'rgba(0,242,195,0.1)' : 'var(--background)', borderColor: showAI ? 'var(--shifa-cyan)' : 'var(--border)', color: showAI ? 'var(--shifa-cyan)' : 'var(--muted-foreground)' }}
              >
                <Icon name="SparklesIcon" size={14} />
                SHIFA AI
              </button>
              {savedDraft && (
                <span className="flex items-center gap-1 text-xs font-medium px-3 py-2 rounded-xl" style={{ backgroundColor: 'rgba(16,185,129,0.1)', color: '#10B981' }}>
                  <Icon name="CheckCircleIcon" size={14} />
                  Brouillon sauvegardé
                </span>
              )}
              <button
                onClick={handleSaveDraft}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-semibold transition-all disabled:opacity-60"
                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}
              >
                {isSaving ? <Icon name="ArrowPathIcon" size={14} className="animate-spin" /> : <Icon name="CloudArrowUpIcon" size={14} />}
                Sauvegarder
              </button>
              <button
                onClick={handleSign}
                disabled={true}
title="Signature désactivée en attente du circuit de validation sécurisé"
                className="btn-primary text-xs px-4 py-2 disabled:opacity-60"
              >
                {isSigning ? <Icon name="ArrowPathIcon" size={14} className="animate-spin" /> : <Icon name="PencilSquareIcon" size={14} />}
                Signer & Clôturer
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Section nav */}
        <div className="hidden md:flex flex-col w-48 border-r overflow-y-auto py-3 px-2 shrink-0" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          {sections.map(s => (
            <button
              key={s.key}
              onClick={() => setActiveSection(s.key)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold mb-0.5 text-left transition-all ${activeSection === s.key ? 'shadow-sm' : 'hover:bg-muted'}`}
              style={{
                backgroundColor: activeSection === s.key ? 'rgba(0,102,255,0.08)' : 'transparent',
                color: activeSection === s.key ? 'var(--shifa-blue)' : 'var(--muted-foreground)',
              }}
            >
              <Icon name={s.icon as any} size={15} />
              {s.label}
            </button>
          ))}
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-3xl mx-auto">
            {/* Mobile section selector */}
            <div className="md:hidden flex overflow-x-auto gap-2 mb-5 pb-1">
              {sections.map(s => (
                <button
                  key={s.key}
                  onClick={() => setActiveSection(s.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all shrink-0`}
                  style={{
                    backgroundColor: activeSection === s.key ? 'var(--shifa-blue)' : 'var(--muted)',
                    color: activeSection === s.key ? 'white' : 'var(--muted-foreground)',
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* SHIFA AI Panel — OpenAI powered */}
            {showAI && (
              <div className="rounded-2xl border mb-5 overflow-hidden" style={{ backgroundColor: 'rgba(0,242,195,0.03)', borderColor: 'rgba(0,242,195,0.2)' }}>
                {/* AI Panel Header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: 'rgba(0,242,195,0.15)', backgroundColor: 'rgba(0,242,195,0.06)' }}>
                  <Icon name="SparklesIcon" size={16} style={{ color: 'var(--shifa-cyan)' } as any} />
                  <span className="text-sm font-bold" style={{ color: 'var(--shifa-cyan)' }}>SHIFA AI — Assistance clinique</span>
                  <span className="text-xs px-2 py-0.5 rounded-full ml-auto font-medium" style={{ backgroundColor: 'rgba(0,242,195,0.15)', color: 'var(--shifa-cyan)' }}>
                    Propulsé par OpenAI
                  </span>
                </div>

                {/* Mode selector */}
                <div className="flex overflow-x-auto gap-1.5 px-4 py-3 border-b" style={{ borderColor: 'rgba(0,242,195,0.1)' }}>
                  {AI_MODES.map(mode => (
                    <button
                      key={mode.key}
                      onClick={() => handleModeChange(mode.key)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all shrink-0"
                      style={{
                        backgroundColor: aiMode === mode.key ? 'rgba(0,242,195,0.15)' : 'var(--background)',
                        color: aiMode === mode.key ? 'var(--shifa-cyan)' : 'var(--muted-foreground)',
                        border: `1px solid ${aiMode === mode.key ? 'rgba(0,242,195,0.3)' : 'var(--border)'}`,
                      }}
                    >
                      <Icon name={mode.icon as any} size={12} />
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* AI Content Area */}
                <div className="p-4">
                  {aiMode === 'chat' ? (
                    /* Chat mode */
                    <div className="flex flex-col gap-3">
                      <div className="min-h-[120px] max-h-64 overflow-y-auto flex flex-col gap-2" ref={chatEndRef}>
                        {chatHistory.length === 0 && !isLoading && (
                          <p className="text-xs text-center py-4" style={{ color: 'var(--muted-foreground)' }}>
                            Posez une question clinique en lien avec cette consultation. Le contexte du patient est automatiquement inclus.
                          </p>
                        )}
                        {chatHistory.map((msg, i) => (
                          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className="max-w-[85%] text-xs px-3 py-2 rounded-xl"
                              style={{
                                backgroundColor: msg.role === 'user' ? 'var(--shifa-blue)' : 'rgba(0,242,195,0.08)',
                                color: msg.role === 'user' ? 'white' : 'var(--foreground)',
                                border: msg.role === 'assistant' ? '1px solid rgba(0,242,195,0.15)' : 'none',
                              }}
                            >
                              {msg.role === 'assistant' && (
                                <div className="flex items-center gap-1 mb-1 opacity-60">
                                  <Icon name="SparklesIcon" size={10} />
                                  <span style={{ fontSize: '10px' }}>SHIFA AI</span>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            </div>
                          </div>
                        ))}
                        {isLoading && response && (
                          <div className="flex justify-start">
                            <div className="max-w-[85%] text-xs px-3 py-2 rounded-xl" style={{ backgroundColor: 'rgba(0,242,195,0.08)', color: 'var(--foreground)', border: '1px solid rgba(0,242,195,0.15)' }}>
                              <div className="flex items-center gap-1 mb-1 opacity-60">
                                <Icon name="SparklesIcon" size={10} />
                                <span style={{ fontSize: '10px' }}>SHIFA AI</span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed">{response}</p>
                            </div>
                          </div>
                        )}
                        {isLoading && !response && (
                          <div className="flex justify-start">
                            <div className="text-xs px-3 py-2 rounded-xl flex items-center gap-2" style={{ backgroundColor: 'rgba(0,242,195,0.08)', color: 'var(--muted-foreground)' }}>
                              <Icon name="ArrowPathIcon" size={12} className="animate-spin" />
                              Analyse en cours...
                            </div>
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          className="input-field flex-1 text-xs py-2"
                          placeholder="Ex: Quelles interactions vérifier avec la Metformine ?"
                          value={chatInput}
                          onChange={e => setChatInput(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend(); } }}
                          disabled={isLoading}
                        />
                        <button
                          onClick={handleChatSend}
                          disabled={isLoading || !chatInput.trim()}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                          style={{ backgroundColor: 'var(--shifa-cyan)', color: '#0A1B3D' }}
                        >
                          {isLoading ? <Icon name="ArrowPathIcon" size={13} className="animate-spin" /> : <Icon name="PaperAirplaneIcon" size={13} />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Structured AI modes */
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{currentModeConfig.description}</p>
                        <button
                          onClick={() => handleGenerateAI(aiMode)}
                          disabled={isLoading}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                          style={{ backgroundColor: 'rgba(0,242,195,0.15)', color: 'var(--shifa-cyan)', border: '1px solid rgba(0,242,195,0.3)' }}
                        >
                          {isLoading ? (
                            <><Icon name="ArrowPathIcon" size={12} className="animate-spin" /> Analyse...</>
                          ) : (
                            <><Icon name="SparklesIcon" size={12} /> Générer</>
                          )}
                        </button>
                      </div>

                      {/* Result area */}
                      {(displayedResult || (isLoading && response)) ? (
                        <div className="rounded-xl p-3 text-xs leading-relaxed whitespace-pre-wrap" style={{ backgroundColor: 'rgba(0,242,195,0.06)', color: 'var(--foreground)', border: '1px solid rgba(0,242,195,0.12)', minHeight: '80px' }}>
                          <div className="flex items-center gap-1.5 mb-2 pb-2 border-b" style={{ borderColor: 'rgba(0,242,195,0.15)' }}>
                            <Icon name="SparklesIcon" size={11} style={{ color: 'var(--shifa-cyan)' } as any} />
                            <span className="font-semibold" style={{ color: 'var(--shifa-cyan)', fontSize: '10px' }}>SUGGESTION IA — NON VALIDÉE CLINIQUEMENT</span>
                            {isLoading && <Icon name="ArrowPathIcon" size={10} className="animate-spin ml-auto" style={{ color: 'var(--shifa-cyan)' } as any} />}
                          </div>
                          {displayedResult || response}
                        </div>
                      ) : (
                        <div className="rounded-xl p-4 text-center" style={{ backgroundColor: 'rgba(0,242,195,0.04)', border: '1px dashed rgba(0,242,195,0.2)' }}>
                          <Icon name="SparklesIcon" size={20} className="mx-auto mb-2" style={{ color: 'rgba(0,242,195,0.4)' } as any} />
                          <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                            Cliquez sur <strong>Générer</strong> pour obtenir une analyse IA basée sur les données de la consultation.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Disclaimer */}
                <div className="px-4 py-2.5 border-t" style={{ borderColor: 'rgba(0,242,195,0.1)', backgroundColor: 'rgba(0,0,0,0.02)' }}>
                  <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    ⚠️ <strong>Suggestions IA uniquement.</strong> Le professionnel de santé reste seul responsable de toutes les décisions cliniques. Ne pas utiliser comme substitut au jugement médical.
                  </p>
                </div>
              </div>
            )}

            {/* Authorized clinical history for this professional */}
            {activeSection === 'historique' && (
              <section className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-bold" style={{ color: 'var(--foreground)' }}>Historique médical</h3>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Enregistrements de ce patient accessibles à votre compte professionnel.</p>
                  </div>
                  <span className="text-xs rounded-full px-2.5 py-1" style={{ backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}>{clinicalHistory.length} élément(s)</span>
                </div>
                {historyLoading ? (
                  <p className="text-sm py-6 text-center" style={{ color: 'var(--muted-foreground)' }}>Chargement de l’historique…</p>
                ) : historyError ? (
                  <p className="text-sm py-4" role="alert" style={{ color: '#dc2626' }}>{historyError}</p>
                ) : clinicalHistory.length === 0 ? (
                  <div className="text-center py-8">
                    <Icon name="FolderOpenIcon" size={34} className="mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>Aucun enregistrement clinique accessible</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Aucun enregistrement clinique accessible n’a été trouvé pour ce patient et votre compte.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {clinicalHistory.map((record) => (
                      <article key={record.id} className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--background)' }}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{record.title}</p>
                            <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>
                              {record.record_type.replaceAll('_', ' ')} · {new Date(record.created_at).toLocaleString('fr-FR')}
                            </p>
                          </div>
                          <span className="text-xs rounded-full px-2 py-1" style={{
                            backgroundColor: record.is_signed ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                            color: record.is_signed ? 'var(--shifa-green)' : 'var(--shifa-amber)',
                          }}>{record.is_signed ? 'Signé' : 'Non signé'}</span>
                        </div>
                        {typeof record.content?.motif === 'string' && record.content.motif && (
                          <p className="text-xs mt-2" style={{ color: 'var(--muted-foreground)' }}>Motif : {record.content.motif}</p>
                        )}
                        {typeof record.content?.diagnostic === 'string' && record.content.diagnostic && (
                          <p className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>Diagnostic renseigné : {record.content.diagnostic}</p>
                        )}
                        {[
                          { label: 'Anamnèse', value: record.content?.anamnese },
                          { label: 'Examen clinique', value: record.content?.examen },
                          { label: 'Évaluation', value: record.content?.evaluation },
                        ].filter((item) => typeof item.value === 'string' && item.value.trim()).map((item) => (
                          <div key={item.label} className="mt-2">
                            <p className="text-xs font-semibold" style={{ color: 'var(--muted-foreground)' }}>{item.label}</p>
                            <p className="text-xs mt-0.5 whitespace-pre-wrap" style={{ color: 'var(--foreground)' }}>{item.value as string}</p>
                          </div>
                        ))}
                        {Array.isArray(record.content?.vitals) && record.content.vitals.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-semibold mb-1" style={{ color: 'var(--muted-foreground)' }}>Constantes enregistrées</p>
                            <div className="flex flex-wrap gap-2">
                              {(record.content.vitals as Array<Record<string, unknown>>).map((vital, index) => (
                                <span key={index} className="text-xs rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--muted)', color: 'var(--foreground)' }}>
                                  {typeof vital.label === 'string' ? vital.label : 'Mesure'} : {typeof vital.value === 'string' || typeof vital.value === 'number' ? vital.value : '—'} {typeof vital.unit === 'string' ? vital.unit : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Section content */}
            {activeSection === 'motif' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Motif de consultation</h3>
                <textarea
                  className="input-field w-full resize-none"
                  rows={4}
                  placeholder="Décrivez le motif principal de la consultation..."
                  value={motif}
                  onChange={e => setMotif(e.target.value)}
                />
                <div className="mt-4">
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--muted-foreground)' }}>Motifs fréquents</p>
                  <div className="flex flex-wrap gap-2">
                    {['Douleur thoracique', 'Céphalées', 'Fièvre', 'Toux', 'Fatigue', 'Contrôle de routine', 'Renouvellement ordonnance'].map(m => (
                      <button key={m} onClick={() => setMotif(m)} className="text-xs px-2.5 py-1 rounded-full border transition-all hover:border-primary" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}>
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'anamnese' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Anamnèse</h3>
                <textarea
                  className="input-field w-full resize-none"
                  rows={8}
                  placeholder="Histoire de la maladie, antécédents pertinents, facteurs de risque..."
                  value={anamnese}
                  onChange={e => setAnamnese(e.target.value)}
                />
              </div>
            )}

            {activeSection === 'constantes' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Constantes vitales</h3>
                <p className="text-xs mb-4" style={{ color: 'var(--muted-foreground)' }}>Saisissez uniquement les mesures réellement prises. Les champs laissés vides ne seront pas enregistrés.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {vitals.map((vital, i) => (
                    <div key={vital.label} className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                      <p className="text-xs mb-2" style={{ color: 'var(--muted-foreground)' }}>{vital.label}</p>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          className="flex-1 text-sm font-bold bg-transparent border-none outline-none"
                          style={{ color: 'var(--foreground)' }}
                          value={vital.value}
                          onChange={e => updateVital(i, e.target.value)}
                        />
                        <span className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{vital.unit}</span>
                      </div>
                      <p className="text-[11px] mt-2" style={{ color: 'var(--muted-foreground)' }}>Valeur à renseigner</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'examen' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Examen clinique</h3>
                <textarea
                  className="input-field w-full resize-none"
                  rows={8}
                  placeholder="Résultats de l'examen physique par système (cardiovasculaire, respiratoire, abdomen, neurologique...)..."
                  value={examen}
                  onChange={e => setExamen(e.target.value)}
                />
              </div>
            )}

            {activeSection === 'evaluation' && (
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Évaluation & Observations</h3>
                  <textarea
                    className="input-field w-full resize-none"
                    rows={4}
                    placeholder="Synthèse clinique, hypothèses diagnostiques..."
                    value={evaluation}
                    onChange={e => setEvaluation(e.target.value)}
                  />
                </div>
                <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Diagnostic</h3>
                  <input
                    type="text"
                    className="input-field w-full"
                    placeholder="Diagnostic principal (CIM-10)..."
                    value={diagnosis}
                    onChange={e => setDiagnosis(e.target.value)}
                  />
                  <div className="mt-3">
                    <p className="text-xs font-semibold mb-2" style={{ color: 'var(--muted-foreground)' }}>Diagnostics fréquents</p>
                    <div className="flex flex-wrap gap-2">
                      {['J06.9 — Rhinopharyngite', 'J18.9 — Pneumonie', 'E11 — Diabète type 2', 'I10 — HTA', 'K29.7 — Gastrite'].map(d => (
                        <button key={d} onClick={() => setDiagnosis(d)} className="text-xs px-2.5 py-1 rounded-full border transition-all hover:border-primary" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}>
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'prescription' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold" style={{ color: 'var(--foreground)' }}>Prescription médicale</h3>
                  <button onClick={addPrescriptionLine} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl" style={{ backgroundColor: 'rgba(0,102,255,0.1)', color: 'var(--shifa-blue)' }}>
                    <Icon name="PlusIcon" size={14} />
                    Ajouter
                  </button>
                </div>
                <div className="flex flex-col gap-3">
                  {prescriptions.map((rx, i) => (
                    <div key={rx.id} className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0" style={{ backgroundColor: 'var(--shifa-blue)' }}>{i + 1}</span>
                        <input
                          type="text"
                          className="flex-1 text-sm font-semibold bg-transparent border-none outline-none"
                          placeholder="Médicament, DCI..."
                          style={{ color: 'var(--foreground)' }}
                          value={rx.drug}
                          onChange={e => updatePrescription(rx.id, 'drug', e.target.value)}
                        />
                        <button onClick={() => removePrescriptionLine(rx.id)} className="p-1 rounded-lg hover:bg-muted">
                          <Icon name="XMarkIcon" size={14} className="text-muted-foreground" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input type="text" className="input-field text-xs py-1.5" placeholder="Dosage" value={rx.dosage} onChange={e => updatePrescription(rx.id, 'dosage', e.target.value)} />
                        <input type="text" className="input-field text-xs py-1.5" placeholder="Fréquence" value={rx.frequency} onChange={e => updatePrescription(rx.id, 'frequency', e.target.value)} />
                        <input type="text" className="input-field text-xs py-1.5" placeholder="Durée" value={rx.duration} onChange={e => updatePrescription(rx.id, 'duration', e.target.value)} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 p-3 rounded-xl border" style={{ backgroundColor: 'rgba(0,102,255,0.04)', borderColor: 'rgba(0,102,255,0.15)' }}>
                  <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
                    ⚠️ La prescription sera signée électroniquement lors de la clôture de la consultation. Vérifiez les interactions médicamenteuses et les contre-indications.
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'documents' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Documents & Examens complémentaires</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {[
                    { label: 'Demande d\'analyse', icon: 'BeakerIcon' },
                    { label: 'Demande d\'imagerie', icon: 'PhotoIcon' },
                    { label: 'Certificat médical', icon: 'DocumentCheckIcon' },
                    { label: 'Arrêt de travail', icon: 'DocumentTextIcon' },
                  ].map(doc => (
                    <button key={doc.label} className="flex items-center gap-3 p-3 rounded-xl border text-sm font-medium transition-all hover:shadow-sm" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}>
                      <Icon name={doc.icon as any} size={18} style={{ color: 'var(--shifa-blue)' } as any} className="" />
                      {doc.label}
                    </button>
                  ))}
                </div>
                <div className="border-2 border-dashed rounded-xl p-6 text-center" style={{ borderColor: 'var(--border)' }}>
                  <Icon name="PaperClipIcon" size={24} className="text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>Glissez des fichiers ici ou cliquez pour joindre</p>
                </div>
              </div>
            )}

            {activeSection === 'plan' && (
              <div className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h3 className="font-bold mb-4" style={{ color: 'var(--foreground)' }}>Plan de soins & Suivi</h3>
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--foreground)' }}>Instructions au patient</label>
                    <textarea className="input-field w-full resize-none" rows={3} placeholder="Conseils, recommandations, mesures hygiéno-diététiques..." />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--foreground)' }}>Prochain rendez-vous</label>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="date" className="input-field" />
                      <select className="input-field">
                        <option>Consultation de suivi</option>
                        <option>Contrôle résultats</option>
                        <option>Urgence si aggravation</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--foreground)' }}>Orientation</label>
                    <div className="flex flex-wrap gap-2">
                      {['Spécialiste', 'Urgences', 'Hospitalisation', 'Rééducation', 'Psychologue'].map(o => (
                        <button key={o} className="text-xs px-3 py-1.5 rounded-full border transition-all hover:border-primary" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--foreground)' }}>
                          {o}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
