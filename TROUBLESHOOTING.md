# 🔧 Guide de Dépannage - Problèmes Courants

## 🚨 **Problème : "Pas de possibilité d'ajouter un lot"**

### **Causes possibles :**

#### **1. Permissions utilisateur incorrectes**
**Symptôme :** Le bouton "Ajouter un lot" n'apparaît pas
**Solution :**
```sql
-- Exécuter dans l'éditeur SQL Supabase
db/debug-permissions.sql
```

#### **2. Rôles non attribués**
**Symptôme :** L'utilisateur n'a aucun rôle
**Solution :**
1. Aller sur `/dashboard/users`
2. Modifier votre utilisateur
3. Attribuer le rôle "Administrateur"

#### **3. Scripts SQL non exécutés**
**Symptôme :** Erreurs 404 ou permissions manquantes
**Solution :** Exécuter dans l'ordre :
```sql
1. db/schema.sql
2. db/configure-correct-roles.sql  
3. db/expose-tables-to-api.sql
4. db/fix-schema-permissions.sql
5. db/debug-permissions.sql (pour corriger)
```

## 🔍 **Diagnostic Rapide**

### **Étape 1 : Vérifier la console navigateur**
1. Ouvrir F12 → Console
2. Rechercher les logs :
   - `User profile loaded:` → Vérifier les rôles
   - `canCreateLots:` → Vérifier les permissions

### **Étape 2 : Vérifier l'interface**
- **Bouton "Ajouter un lot" visible ?** → Permissions OK
- **Erreur 404 dans Network ?** → Scripts SQL manquants
- **"Aucun rôle" affiché ?** → Attribution de rôle manquante

### **Étape 3 : Tests de base**
1. **Se connecter avec admin@test.com / admin123**
2. **Aller sur `/dashboard/residences`**
3. **Cliquer "Voir les détails" sur une résidence**
4. **Le bouton "Ajouter un lot" doit être visible**

## 🎯 **Solutions par Symptôme**

### **"Aucun lot dans cette résidence" + Pas de bouton**
```sql
-- Solution : Corriger les permissions
db/debug-permissions.sql
```

### **Erreur 404 sur les requêtes API**
```sql
-- Solution : Exposer les tables
db/expose-tables-to-api.sql
db/fix-schema-permissions.sql
```

### **"Permission denied for schema app"**
```sql
-- Solution : Corriger les permissions du schéma
db/fix-schema-permissions.sql
```

### **"null value in column user_id violates not-null constraint"**
**Cause :** Script exécuté dans l'éditeur SQL sans utilisateur connecté
**Solutions :**
1. **Méthode recommandée :** Modifiez l'email dans `db/make-user-admin-by-email.sql` puis exécutez
2. **Alternative :** Connectez-vous sur l'app web, puis exécutez le script depuis la console navigateur

### **Lots existants non affichés**
**Cause :** Requête SQL trop restrictive (inner join au lieu de left join)
**Solution :** Déjà corrigée dans le code

## 🔧 **Commandes de Debug**

### **1. Vérifier l'utilisateur connecté :**
```sql
SELECT auth.uid(), auth.email();
```

### **2. Vérifier les rôles de l'utilisateur :**
```sql
SELECT ra.role_key, r.label, r.is_internal
FROM app.role_assignments ra
JOIN app.roles r ON r.key = ra.role_key
WHERE ra.user_id = auth.uid();
```

### **3. Vérifier les permissions :**
```sql
SELECT 
  'lot create' as test,
  app.has_permission(auth.uid(), 'lot', 'create') as allowed;
```

### **4. Forcer le rôle admin :**
**Option A - Si vous êtes connecté sur l'application :**
```sql
-- Exécuter depuis l'interface web (pas l'éditeur SQL)
db/fix-current-user-admin.sql
```

**Option B - Par email (depuis l'éditeur SQL) :**
```sql
-- Modifier l'email dans le script puis exécuter
db/make-user-admin-by-email.sql
```

## 📋 **Checklist de Vérification**

### **Base de données :**
- [ ] Schéma `app` existe
- [ ] Tables `app.roles`, `app.role_assignments` existent
- [ ] Vues `public.roles`, `public.role_assignments` existent
- [ ] Triggers `INSTEAD OF` créés
- [ ] Permissions `GRANT` appliquées

### **Utilisateur :**
- [ ] Profil dans `app.profiles` existe
- [ ] Au moins un rôle dans `app.role_assignments`
- [ ] Rôle `admin` pour tests
- [ ] `is_internal = true` pour rôles internes

### **Interface :**
- [ ] Console sans erreurs 404
- [ ] Logs de debug visibles
- [ ] Boutons d'action visibles selon le rôle

## 🚀 **Test Complet de Fonctionnement**

### **Scénario 1 : Admin peut tout faire**
1. Se connecter comme admin
2. Créer une résidence
3. Ajouter des lots à la résidence
4. Créer des utilisateurs propriétaires
5. Attribuer les lots aux propriétaires

### **Scénario 2 : Propriétaire voit ses lots**
1. Se connecter comme propriétaire
2. Ne voir que ses lots
3. Ne pas voir les boutons de création
4. Accéder aux documents de ses lots

### **Si un test échoue :**
1. Vérifier les permissions dans la console
2. Exécuter `db/debug-permissions.sql`
3. Recharger la page
4. Répéter le test

## 🆘 **Réinitialisation Complète**

**En cas de problème majeur :**

```sql
-- 1. Supprimer toutes les données de test
TRUNCATE app.role_assignments CASCADE;
TRUNCATE app.lots CASCADE;
TRUNCATE app.residences CASCADE;

-- 2. Recréer les rôles
db/configure-correct-roles.sql

-- 3. Recréer l'admin
db/fake-admin.sql

-- 4. Corriger les permissions
db/fix-schema-permissions.sql

-- 5. Debug final
db/debug-permissions.sql
```

**Puis recharger l'application et retester.** 