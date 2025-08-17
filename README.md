# Application de Gestion Documentaire - LegalCluster

Application de gestion de documents pour entreprise immobilière avec système RBAC granulaire.

## 🚀 Installation

### 1. Prérequis
- Node.js 18+
- Compte Supabase

### 2. Configuration Supabase

#### a) Créer le projet Supabase
1. Créez un nouveau projet sur [supabase.com](https://supabase.com)
2. Notez votre `Project URL` et `anon public key`

#### b) Exécuter les scripts SQL
Dans l'éditeur SQL Supabase, exécutez **dans l'ordre** :

1. **Schema complet** : `db/01-schema-complete.sql`
2. **Données de test** : `db/02-test-data-complete.sql`

⚠️ **IMPORTANT** : Vous devez d'abord créer manuellement les utilisateurs dans Supabase Auth > Users avant d'exécuter le script de données.

#### c) Configuration Storage (Manuel)
Dans Supabase Dashboard → Storage → Policies, créez ces politiques pour le bucket `documents` :

**SELECT (Lecture)** :
```sql
bucket_id = 'documents' AND EXISTS (
  SELECT 1 FROM app.documents d
  WHERE d.storage_path = objects.name
    AND app.has_permission(auth.uid(),'document','read', d.residence_id, d.lot_id)
)
```

**INSERT (Upload)** :
```sql
bucket_id = 'documents' AND EXISTS (
  SELECT 1 FROM app.documents d
  WHERE d.storage_path = objects.name
    AND app.has_permission(auth.uid(),'document','create', d.residence_id, d.lot_id)
)
```

**DELETE (Suppression)** :
```sql
bucket_id = 'documents' AND EXISTS (
  SELECT 1 FROM app.documents d
  WHERE d.storage_path = objects.name
    AND app.has_permission(auth.uid(),'document','delete', d.residence_id, d.lot_id)
)
```

### 3. Configuration Application

```bash
# Cloner et installer
git clone <repo>
cd LC
npm install

# Configuration environnement
cp .env.local.example .env.local
# Éditer .env.local avec vos clés Supabase

# Lancer en développement
npm run dev
```

## 🔐 Système de Rôles

### Rôles Internes
- **Administrateur** : Accès complet, gestion des utilisateurs et rôles
- **Gestionnaire** : Lecture de toutes les entités
- **Intermédiaire** : Lecture de toutes les entités
- **Membre** : Accès limité selon configuration
- **Invité** : Accès minimal selon configuration

### Rôles Externes
- **Propriétaire** : Accès aux documents de ses biens
- **Gestionnaire** : Gestion déléguée selon mandat
- **Membre** : Accès limité (conjoint, etc.)
- **Invité** : Accès temporaire
- **Aucun** : Pas de permissions spéciales

### Permissions par Défaut

| Entité | Lecture | Création | Modification | Suppression |
|--------|---------|----------|--------------|-------------|
| **Utilisateurs** | Admin, Gestionnaire, Intermédiaire, Propriétaire | Admin | Admin | Admin |
| **Résidences** | Admin, Gestionnaire, Intermédiaire, Propriétaire | Admin | Admin | Admin |
| **Lots** | Admin, Gestionnaire, Intermédiaire, Propriétaire | Admin | Admin | Admin |
| **Documents** | Admin, Gestionnaire, Intermédiaire, Propriétaire | Admin | Admin | Admin |

## 🧪 Test avec Admin

**Connexion de test** :
- Email : `admin@test.com`
- Mot de passe : `admin123`

## 📋 Fonctionnalités

### ✅ Implémenté
- [x] **Authentification** Supabase Auth
- [x] **Gestion des utilisateurs** (création par admin uniquement)
- [x] **Système RBAC** complet avec permissions granulaires
- [x] **Gestion des rôles** avec interface de configuration
- [x] **Gestion des résidences** (CRUD complet)
- [x] **Auto-admin** pour les 3 premiers utilisateurs
- [x] **Interface responsive** avec Tailwind CSS

### 🚧 En cours
- [ ] **Gestion des lots** (détail par résidence)
- [ ] **Upload de documents** avec attribution
- [ ] **Attribution lots ↔ propriétaires**
- [ ] **Système de mandats** et relations temporelles

### 🔮 Prévu
- [ ] **Notifications** et alertes
- [ ] **Audit trail** des actions
- [ ] **Export/Import** de données
- [ ] **API externe** pour intégrations

## 🏗️ Architecture

### Frontend
- **Next.js 14** (App Router)
- **TypeScript** pour la sécurité des types
- **Tailwind CSS** pour le styling
- **Lucide React** pour les icônes

### Backend
- **Supabase** (PostgreSQL + Auth + Storage)
- **Row Level Security** pour la sécurité des données
- **Fonctions PostgreSQL** pour la logique métier

### Sécurité
- **RBAC granulaire** par entité et action
- **Permissions temporelles** (propriétaires précédents)
- **Isolation des données** par résidence/lot
- **Audit automatique** des modifications

## 📁 Structure du Projet

```
LC/
├── app/                    # Next.js App Router
│   ├── auth/              # Pages d'authentification
│   ├── dashboard/         # Interface admin/utilisateur
│   │   ├── users/         # Gestion utilisateurs
│   │   ├── roles/         # Gestion rôles & permissions
│   │   ├── residences/    # Gestion résidences
│   │   └── documents/     # Gestion documents
│   ├── globals.css        # Styles globaux
│   └── supabaseClient.ts  # Configuration Supabase
├── components/            # Composants réutilisables
├── db/                    # Scripts SQL
└── README.md
```

## 🔧 Configuration des Permissions

Utilisez l'interface `/dashboard/roles` pour :
- ✅ Créer de nouveaux rôles
- ✅ Configurer les permissions par entité
- ✅ Modifier les droits existants
- ✅ Visualiser la matrice des permissions

Les permissions sont configurables en temps réel via l'interface d'administration.

## 🤝 Support

Pour toute question ou problème :
1. Vérifiez que tous les scripts SQL ont été exécutés
2. Confirmez la configuration des variables d'environnement
3. Testez avec le compte admin par défaut 