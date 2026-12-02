# SHIFA — Export contrôlé du schéma distant (sans modifier l'historique)

**Objectif :** exporter le schéma actuel de Supabase dans un dossier local isolé, sans toucher aux données et sans ajouter de migration dans l'historique distant.

Projet ciblé : `dxngxejuxeghsdafkkjp`  
Branche GitHub de travail : `shifa/backend-sync`

## Pourquoi cette procédure

Ne pas utiliser `supabase db pull --remote` à cette étape : la commande de migration peut proposer d'ajouter une entrée dans `supabase_migrations.schema_migrations` sur le projet distant. Nous ne voulons pas modifier cet historique avant d'avoir établi une stratégie de baseline.

Nous utilisons à la place l'export déclaratif du schéma. La documentation Supabase indique que `supabase db schema declarative generate --remote` exporte le schéma en fichiers et ne crée pas de migration ni ne modifie l'historique. Le dossier de sortie sera séparé du dépôt de l'application.

## Pré-requis sur Windows

1. Installer/ouvrir Docker Desktop et attendre l'état **Running**.
2. Installer Git et Supabase CLI.
3. Ouvrir PowerShell.
4. Ne pas utiliser le dossier du dépôt applicatif pour cette première extraction.

Vérifier les outils :

```powershell
git --version
docker version
supabase --version
supabase db schema declarative generate --help
```

Si la dernière commande ne reconnaît pas `declarative`, arrêter et transmettre la sortie : ne pas improviser une autre commande.

## Export isolé

Créer un nouveau dossier de travail :

```powershell
New-Item -ItemType Directory -Force C:\SHIFA-SCHEMA-AUDIT
Set-Location C:\SHIFA-SCHEMA-AUDIT
supabase init
supabase login
```

L'authentification se fait dans le navigateur. Ne jamais copier le token d'accès dans le chat ou dans un fichier du dépôt.

Exporter le schéma du projet explicitement ciblé :

```powershell
supabase db schema declarative generate --remote=dxngxejuxeghsdafkkjp --output-dir .\schema-export --strict-coverage
```

La commande peut demander le mot de passe de la base de données du projet. Le saisir uniquement dans l'invite CLI locale, jamais dans le chat. Si Docker n'est pas disponible ou si une confirmation inattendue apparaît, arrêter et transmettre le message exact.

## Contrôles locaux avant partage

Vérifier le nombre de fichiers et la taille de l'export :

```powershell
Get-ChildItem .\schema-export -Recurse -File | Measure-Object
Get-ChildItem .\schema-export -Recurse -File | Select-Object FullName,Length
```

Ne pas publier l'export immédiatement. Il faut d'abord examiner le contenu pour vérifier qu'il ne contient pas :
- de données réelles ou de lignes `INSERT` ;
- de secrets, tokens, clés API ou chaînes de connexion ;
- de valeurs personnelles codées en dur ;
- de paramètres spécifiques à un environnement qui ne doivent pas être versionnés.

L'export déclaratif est destiné au schéma, mais une inspection reste obligatoire avant tout partage.

## Ce qu'il ne faut surtout pas exécuter

Jusqu'à nouvel accord explicite :

```text
supabase db pull --remote
supabase db push --remote
supabase db reset --linked
supabase migration repair
supabase functions deploy
supabase secrets set
```

Ne pas supprimer, renommer ou remplacer les trois anciennes migrations GitHub à ce stade. Ne pas utiliser `.env` du dépôt applicatif pour cette extraction.

## Retour attendu

Partager le dossier `schema-export` en archive ZIP, ou transmettre la sortie des deux commandes de contrôle si l'export échoue. Le SQL sera ensuite analysé avant toute intégration dans GitHub.

## Référence officielle

- CLI : https://supabase.com/docs/reference/cli/supabase-db-dump
- Schémas déclaratifs : https://supabase.com/docs/guides/local-development/declarative-database-schemas
- Ciblage local/distant : https://supabase.com/docs/guides/local-development/local-and-hosted-projects
