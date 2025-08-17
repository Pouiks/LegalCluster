# 🚀 Installation Propre - 2 Scripts SQL

## 📋 **Prérequis**
- Projet Supabase créé
- Accès à l'éditeur SQL Supabase

## ⚠️ **IMPORTANT : Remise à zéro complète**
Ces scripts nettoient TOUT et repartent à zéro. Sauvegardez vos données si nécessaire.

## 🎯 **Installation en 2 étapes**

### **Étape 1 : Schéma complet**
```sql
-- Dans l'éditeur SQL Supabase
-- Copier/coller TOUT le contenu de :
db/01-schema-complete.sql
```
**Ce que ça fait :**
- ✅ Nettoie tout (DROP SCHEMA)
- ✅ Crée le schéma `app` complet
- ✅ Crée toutes les tables, fonctions, RLS
- ✅ Crée les vues `public` et triggers
- ✅ Configure tous les rôles et permissions
- ✅ Configure les permissions PostgreSQL
- ✅ Crée le bucket Storage

### **Étape 2 : Données de test COMPLÈTES**
```sql
-- Dans l'éditeur SQL Supabase
-- Copier/coller TOUT le contenu de :
db/02-test-data-complete.sql
```
**Ce que ça fait :**
- 🔥 **SUPPRIME TOUS LES UTILISATEURS EXISTANTS**
- ✅ Crée 6 utilisateurs complets avec auth + profils
- ✅ Crée 3 résidences avec 20 lots
- ✅ Crée les relations propriétaires/locataires/intermédiaires
- ✅ Crée des documents de test
- ✅ Configure tous les accès et permissions

## 🎯 **Comptes de test CRÉÉS AUTOMATIQUEMENT**

**AUTOMATIQUEMENT CRÉÉS** par le script `db/02-test-data-complete.sql` :

| Rôle | Email | Mot de passe | Accès |
|------|-------|--------------|--------|
| **Admin** | `admin@test.com` | `admin123` | Tout |
| **Gestionnaire** | `gestionnaire@test.com` | `gestionnaire123` | Résidences 1 & 2 |
| **Propriétaire 1** | `proprietaire1@test.com` | `proprietaire123` | 4 lots dans Résidence 1 |
| **Intermédiaire** | `intermediaire1@test.com` | `intermediaire123` | Lots du Propriétaire 1 |
| **Propriétaire 2** | `proprietaire2@test.com` | `proprietaire123` | 2 lots dans Résidence 2 |
| **Locataire** | `locataire1@test.com` | `locataire123` | 1 lot loué |

⚠️ **Les créer AVANT d'exécuter le script 02-test-data-simple.sql**

## 🏠 **Données créées**

### **3 Résidences :**
1. **Résidence Les Jardins** (Paris) - 8 lots
2. **Résidence Moderne** (Lyon) - 7 lots  
3. **Résidence du Parc** (Marseille) - 5 lots

### **Relations configurées :**
- **Jean Propriétaire** possède 4 lots (appartements + parking + cave)
- **Paul Intermédiaire** gère les biens de Jean
- **Sophie Dupont** possède un duplex + parking
- **Pierre Locataire** loue un appartement à Jean
- **Marie Gestionnaire** gère les résidences 1 & 2

### **Documents de test :**
- Contrats d'achat
- Baux de location
- Factures de charges
- Factures de travaux
- Taxes ordures ménagères

## ✅ **Vérification**

Après les 2 scripts, vous devriez voir :
- ✅ `✅ Schéma créé avec succès !`
- ✅ `✅ Données de test créées avec succès !`
- ✅ Statistiques affichées (utilisateurs, résidences, lots, documents)

## 🚀 **Test immédiat**

1. **Se connecter** avec `admin@test.com` / `admin123`
2. **Aller** sur `/dashboard/residences`
3. **Cliquer** "Voir les détails" sur "Résidence Les Jardins"
4. **Vérifier** que le bouton "Ajouter un lot" est visible
5. **Voir** les 8 lots avec propriétaires/locataires

## 🎯 **Cas de test complets**

### **Test Admin :**
- Voir toutes les résidences
- Créer/modifier des lots
- Créer des utilisateurs
- Gérer les rôles

### **Test Gestionnaire :**
- Voir résidences 1 & 2 seulement
- Créer des lots dans ses résidences
- Inviter des utilisateurs

### **Test Propriétaire :**
- Voir seulement ses lots
- Accéder à ses documents
- Pas de boutons de création

### **Test Intermédiaire :**
- Voir les lots de son mandant
- Mêmes accès que le propriétaire

## 🔧 **En cas de problème**

**Si erreur pendant l'exécution :**
1. Vérifier que le script 1 s'est bien terminé
2. Relancer le script qui a échoué
3. Les scripts sont idempotents (peuvent être relancés)

**Si erreur "duplicate key value violates unique constraint" :**
- C'est normal si vous avez déjà des utilisateurs
- Le script 02 gère maintenant les doublons avec `ON CONFLICT`
- Relancez le script 02, il va juste mettre à jour les données existantes

**Si les mots de passe ne marchent pas :**
- Les hashs dans le script sont des exemples
- Utilisez l'interface Supabase Auth pour créer les vrais comptes
- Ou modifiez les hashs avec de vrais hashs bcrypt

## 🎯 **Fini !**

**Vous avez maintenant :**
- ✅ Un schéma complet et fonctionnel
- ✅ Des données de test réalistes
- ✅ Tous les cas d'usage implémentés
- ✅ Des comptes pour tester chaque rôle
- ✅ Une base solide pour développer

**Plus besoin d'usine à gaz - tout est dans 2 scripts propres !** 🎯 