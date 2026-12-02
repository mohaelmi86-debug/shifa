# SHIFA HEALTH OS — Addendum d'audit backend (2026-12-02)

## Périmètre
Contrôles réalisés en lecture seule sur le projet Supabase existant `dxngxejuxeghsdafkkjp`. Aucun SQL de modification, déploiement, changement Auth/RLS ou écriture de données n'a été exécuté.

## État observé
- Le schéma public demeure constitué de 65 tables avec RLS activé.
- L'historique Supabase comporte 18 migrations enregistrées, alors que le dépôt GitHub contient seulement 3 migrations historiques dans `supabase/migrations/`.
- Trois Edge Functions actives : `confirm-payment` v4, `create-payment-intent` v4 et `send-transactional-email` v9. Les trois déclarent `verify_jwt=false`; le code doit donc continuer à assurer explicitement l'authentification et l'autorisation.
- Les contrôles Supabase signalent deux avertissements sécurité :
  1. Protection contre les mots de passe compromis désactivée.
  2. `public.review_registration_request(uuid,text,text)` est une fonction SECURITY DEFINER exécutable par `authenticated`. Son contrôle d'accès interne doit être revu et testé; ne pas retirer son droit d'exécution sans analyser le workflow d'approbation.
- Le linter performance remonte 187 occurrences de politiques RLS permissives multiples. C'est d'abord un sujet de complexité/performance; chaque groupe doit être examiné pour vérifier l'effet logique OR entre politiques, les rôles visés et le périmètre des données.
- Plusieurs politiques cliniques reposent sur des fonctions de portée privée et des identifiants patients/professionnels. Les relations réelles patient-soignant et l'appartenance organisationnelle doivent être vérifiées par tests d'accès croisés, pas seulement par inspection SQL.

## Point technique prioritaire — confirmation des paiements
La fonction `confirm-payment` vérifie le JWT utilisateur, le propriétaire du PaymentIntent, la concordance montant/devise et l'existence du paiement local. Elle utilise aussi une transition conditionnelle du paiement `pending` vers `completed` et un chemin idempotent.
Cependant, le code observé marque le paiement comme terminé avant de créer la facture. Si l'insertion de facture échoue, la fonction répond avec un état `invoicePending`; lors d'une nouvelle tentative, le chemin idempotent peut retourner un succès sans réparer la facture manquante. L'activation de l'abonnement est également journalisée en cas d'erreur sans faire échouer la réponse finale.
**Remédiation proposée :** concevoir une opération de finalisation transactionnelle/idempotente avec reprise explicite de facture et abonnement, puis tester les scénarios d'échec et de répétition. Aucun changement n'a été appliqué.

## CORS et fonctions publiques
Les fonctions observées utilisent un en-tête CORS permissif `Access-Control-Allow-Origin: *`. CORS n'est pas un mécanisme d'authentification; vérifier les origines réellement nécessaires, les limites de débit et les protections anti-abus, sans casser les webhooks ni les appels serveur.

## Plan d'action avant synchronisation
1. Obtenir un export déclaratif complet du schéma distant dans un répertoire isolé, avec contrôle de couverture stricte.
2. Comparer les objets exportés aux 3 migrations GitHub et aux 18 versions enregistrées; établir une baseline/reconstitution sans réécrire l'historique distant.
3. Auditer en détail les fonctions SECURITY DEFINER, privilèges EXECUTE, vues, triggers, policies et Storage.
4. Construire une matrice de tests RLS négatifs/positifs : patient A/B, professionnel sans relation/avec relation, organisation A/B, admin organisation, admin plateforme, utilisateur anonyme.
5. Corriger d'abord les risques d'accès aux données cliniques et financières, puis le flux de paiement et les performances RLS.
6. Ajouter les migrations versionnées au dépôt, exécuter tests et revue, puis préparer une PR. Aucun push de schéma en production sans validation explicite.

## Blocage actuel
L'export local n'a pas encore été reçu. Le runbook reste : `docs/SHIFA_SCHEMA_EXPORT_RUNBOOK.md`. Ne pas utiliser `supabase db pull`, `supabase db push`, `supabase db reset --linked`, `supabase migration repair` ou déployer les fonctions pour contourner cette étape.
