-- =============================================================================
-- SCRIPT DE DONNÉES DE TEST COMPLÈTES
-- À exécuter APRÈS le script 01-schema-complete.sql
-- =============================================================================

-- ⚠️ IMPORTANT: Créez d'abord ces utilisateurs via l'interface Supabase Authentication > Users:
-- 1. admin@test.com (mot de passe: admin123)
-- 2. gestionnaire@test.com (mot de passe: gestionnaire123)  
-- 3. proprietaire1@test.com (mot de passe: proprietaire123)
-- 4. intermediaire1@test.com (mot de passe: intermediaire123)
-- 5. proprietaire2@test.com (mot de passe: proprietaire123)
-- 6. locataire1@test.com (mot de passe: locataire123)

-- =============================================================================
-- ÉTAPE 0: UTILISATEURS AUTH (mise à jour des mots de passe si déjà existants)
-- =============================================================================

-- Important: on ne tente PAS d'UPSERT avec ON CONFLICT (email) (index partiel). On UPDATE si présent.
-- Hashs bcrypt générés avec bcryptjs (coût 10). Si l'email n'existe pas, l'UPDATE est simplement ignoré.
UPDATE auth.users SET encrypted_password = '$2b$10$leGmwxQ9lLPRt/B0BucFjugFZPvNsQrmYPiyPxbmxhMxXPs6JWTF.', email_confirmed_at = now() WHERE email = 'admin@test.com';
UPDATE auth.users SET encrypted_password = '$2b$10$EXntxXluJjeIruPSwfPI3eHBlQlUr/SvS1ulRuKAm0ityzp/.l68O', email_confirmed_at = now() WHERE email = 'gestionnaire@test.com';
UPDATE auth.users SET encrypted_password = '$2b$10$Y2LT6Pq5BiwU.JD4TRvdxORAHiOXLa8k4VOQQJOHulP/nHSkWa.j.', email_confirmed_at = now() WHERE email = 'proprietaire1@test.com';
UPDATE auth.users SET encrypted_password = '$2b$10$4UebkvNzSfG2WtGiEIMBXeV1rjx6/zqnAul0aGedoDNitfr42itiK', email_confirmed_at = now() WHERE email = 'intermediaire1@test.com';
UPDATE auth.users SET encrypted_password = '$2b$10$Y2LT6Pq5BiwU.JD4TRvdxORAHiOXLa8k4VOQQJOHulP/nHSkWa.j.', email_confirmed_at = now() WHERE email = 'proprietaire2@test.com';
UPDATE auth.users SET encrypted_password = '$2b$10$qOtorbt0rncd3m/PNuswWuhpJ4oAml8oNhLsTXXWtQo335X.KK3oG', email_confirmed_at = now() WHERE email = 'locataire1@test.com';

-- =============================================================================
-- ÉTAPE 1: NETTOYER LES DONNÉES APP
-- =============================================================================

-- Supprimer toutes les données de l'app (dans l'ordre des contraintes)
TRUNCATE app.document_persons CASCADE;
TRUNCATE app.documents CASCADE;
TRUNCATE app.document_folders CASCADE;
TRUNCATE app.mandates CASCADE;
TRUNCATE app.tenancies CASCADE;
TRUNCATE app.ownerships CASCADE;
TRUNCATE app.persons CASCADE;
TRUNCATE app.lots CASCADE;
TRUNCATE app.residences CASCADE;
TRUNCATE app.role_assignments CASCADE;
TRUNCATE app.profiles CASCADE;

-- =============================================================================
-- ÉTAPE 2: PROFILS UTILISATEURS
-- =============================================================================

-- Créer les profils en utilisant les UUIDs des utilisateurs existants
-- Note: Ces UUIDs seront automatiquement récupérés des utilisateurs créés manuellement
INSERT INTO app.profiles (id, email, full_name, is_internal)
SELECT 
    au.id,
    au.email,
    CASE 
        WHEN au.email = 'admin@test.com' THEN 'Admin Test'
        WHEN au.email = 'gestionnaire@test.com' THEN 'Marie Gestionnaire'
        WHEN au.email = 'proprietaire1@test.com' THEN 'Jean Propriétaire'
        WHEN au.email = 'intermediaire1@test.com' THEN 'Paul Intermédiaire'
        WHEN au.email = 'proprietaire2@test.com' THEN 'Sophie Dupont'
        WHEN au.email = 'locataire1@test.com' THEN 'Pierre Locataire'
    END as full_name,
    CASE 
        WHEN au.email IN ('admin@test.com', 'gestionnaire@test.com') THEN true
        ELSE false
    END as is_internal
FROM auth.users au
WHERE au.email IN (
    'admin@test.com',
    'gestionnaire@test.com', 
    'proprietaire1@test.com',
    'intermediaire1@test.com',
    'proprietaire2@test.com',
    'locataire1@test.com'
);

-- =============================================================================
-- ÉTAPE 3: ASSIGNATIONS DE RÔLES
-- =============================================================================

INSERT INTO app.role_assignments (user_id, role_key, scope_type)
SELECT 
    au.id,
    CASE 
        WHEN au.email = 'admin@test.com' THEN 'admin'
        WHEN au.email = 'gestionnaire@test.com' THEN 'gestionnaire'
        WHEN au.email IN ('proprietaire1@test.com', 'proprietaire2@test.com', 'locataire1@test.com') THEN 'proprietaire'
        WHEN au.email = 'intermediaire1@test.com' THEN 'intermediaire'
    END as role_key,
    'global' as scope_type
FROM auth.users au
WHERE au.email IN (
    'admin@test.com',
    'gestionnaire@test.com', 
    'proprietaire1@test.com',
    'intermediaire1@test.com',
    'proprietaire2@test.com',
    'locataire1@test.com'
);

-- =============================================================================
-- ÉTAPE 4: PERSONNES (pour les relations)
-- =============================================================================

INSERT INTO app.persons (first_name, last_name, email, user_id)
SELECT 
    CASE 
        WHEN au.email = 'proprietaire1@test.com' THEN 'Jean'
        WHEN au.email = 'intermediaire1@test.com' THEN 'Paul'
        WHEN au.email = 'proprietaire2@test.com' THEN 'Sophie'
        WHEN au.email = 'locataire1@test.com' THEN 'Pierre'
    END as first_name,
    CASE 
        WHEN au.email = 'proprietaire1@test.com' THEN 'Propriétaire'
        WHEN au.email = 'intermediaire1@test.com' THEN 'Intermédiaire'
        WHEN au.email = 'proprietaire2@test.com' THEN 'Dupont'
        WHEN au.email = 'locataire1@test.com' THEN 'Locataire'
    END as last_name,
    au.email,
    au.id
FROM auth.users au
WHERE au.email IN (
    'proprietaire1@test.com',
    'intermediaire1@test.com',
    'proprietaire2@test.com',
    'locataire1@test.com'
);

-- =============================================================================
-- ÉTAPE 5: RÉSIDENCES DE TEST
-- =============================================================================

INSERT INTO app.residences (name, address, city, postal_code) VALUES
('Résidence Les Jardins', '123 Avenue des Fleurs', 'Paris', '75001'),
('Résidence Moderne', '456 Rue de la Paix', 'Lyon', '69001'),
('Résidence du Parc', '789 Boulevard des Arbres', 'Marseille', '13001');

-- =============================================================================
-- ÉTAPE 6: LOTS DE TEST
-- =============================================================================

-- Résidence Les Jardins
INSERT INTO app.lots (residence_id, number, type, size_m2) 
SELECT r.id, 'A101', 'appartement', 65.5 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'A102', 'appartement', 72.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'A103', 'appartement', 58.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'B201', 'appartement', 85.5 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'B202', 'appartement', 90.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'P001', 'parking', 12.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'P002', 'parking', 12.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins'
UNION ALL
SELECT r.id, 'C001', 'cave', 8.0 FROM app.residences r WHERE r.name = 'Résidence Les Jardins';

-- Résidence Moderne
INSERT INTO app.lots (residence_id, number, type, size_m2) 
SELECT r.id, '101', 'studio', 35.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, '102', 'appartement', 55.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, '103', 'appartement', 68.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, '201', 'duplex', 95.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, '202', 'appartement', 75.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, 'PK1', 'parking', 15.0 FROM app.residences r WHERE r.name = 'Résidence Moderne'
UNION ALL
SELECT r.id, 'PK2', 'parking', 15.0 FROM app.residences r WHERE r.name = 'Résidence Moderne';

-- Résidence du Parc
INSERT INTO app.lots (residence_id, number, type, size_m2) 
SELECT r.id, 'T1-01', 'appartement', 45.0 FROM app.residences r WHERE r.name = 'Résidence du Parc'
UNION ALL
SELECT r.id, 'T2-01', 'appartement', 62.0 FROM app.residences r WHERE r.name = 'Résidence du Parc'
UNION ALL
SELECT r.id, 'T3-01', 'appartement', 78.0 FROM app.residences r WHERE r.name = 'Résidence du Parc'
UNION ALL
SELECT r.id, 'T4-01', 'maison', 120.0 FROM app.residences r WHERE r.name = 'Résidence du Parc'
UNION ALL
SELECT r.id, 'GAR-01', 'parking', 20.0 FROM app.residences r WHERE r.name = 'Résidence du Parc';

-- =============================================================================
-- ÉTAPE 7: PROPRIÉTÉS (OWNERSHIPS)
-- =============================================================================

-- Jean Propriétaire possède plusieurs lots dans Les Jardins
INSERT INTO app.ownerships (user_id, lot_id, start_date)
SELECT au.id, l.id, '2023-01-15'
FROM auth.users au, app.lots l
JOIN app.residences r ON r.id = l.residence_id
WHERE au.email = 'proprietaire1@test.com' 
AND r.name = 'Résidence Les Jardins' 
AND l.number IN ('A101', 'A102', 'P001', 'C001');

-- Sophie Dupont possède des lots dans Résidence Moderne
INSERT INTO app.ownerships (user_id, lot_id, start_date)
SELECT au.id, l.id, '2023-03-01'
FROM auth.users au, app.lots l
JOIN app.residences r ON r.id = l.residence_id
WHERE au.email = 'proprietaire2@test.com' 
AND r.name = 'Résidence Moderne' 
AND l.number IN ('201', 'PK1');

-- =============================================================================
-- ÉTAPE 8: LOCATIONS (TENANCIES)
-- =============================================================================

-- Pierre Locataire loue un appartement de Jean Propriétaire
INSERT INTO app.tenancies (user_id, lot_id, start_date)
SELECT au.id, l.id, '2023-06-01'
FROM auth.users au, app.lots l
JOIN app.residences r ON r.id = l.residence_id
WHERE au.email = 'locataire1@test.com' 
AND r.name = 'Résidence Les Jardins' 
AND l.number = 'A102';

-- =============================================================================
-- ÉTAPE 9: MANDATS (PROPRIÉTAIRE ↔ INTERMÉDIAIRE)
-- =============================================================================

-- Paul Intermédiaire gère les biens de Jean Propriétaire
INSERT INTO app.mandates (user_id, mandatary_user_id, start_date)
SELECT au1.id, au2.id, '2023-01-01'
FROM auth.users au1, auth.users au2
WHERE au1.email = 'proprietaire1@test.com' 
AND au2.email = 'intermediaire1@test.com';

-- =============================================================================
-- ÉTAPE 10: ASSIGNATIONS SPÉCIFIQUES PAR RÉSIDENCE/LOT
-- =============================================================================

-- Le gestionnaire Marie a accès spécifique à certaines résidences
INSERT INTO app.role_assignments (user_id, role_key, scope_type, scope_id)
SELECT au.id, 'gestionnaire', 'residence', r.id
FROM auth.users au, app.residences r
WHERE au.email = 'gestionnaire@test.com'
AND r.name IN ('Résidence Les Jardins', 'Résidence Moderne');

-- L'intermédiaire Paul a accès aux mêmes résidences que son mandant Jean
INSERT INTO app.role_assignments (user_id, role_key, scope_type, scope_id)
SELECT au.id, 'intermediaire', 'residence', r.id
FROM auth.users au, app.residences r
WHERE au.email = 'intermediaire1@test.com'
AND r.name = 'Résidence Les Jardins';

-- =============================================================================
-- ÉTAPE 11: DOSSIERS DE DOCUMENTS
-- =============================================================================

-- Dossiers pour les lots de Jean Propriétaire
INSERT INTO app.document_folders (name, lot_id)
SELECT 'Contrats', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Les Jardins' AND l.number = 'A101'
UNION ALL
SELECT 'Factures', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Les Jardins' AND l.number = 'A101'
UNION ALL
SELECT 'Contrats', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Les Jardins' AND l.number = 'A102'
UNION ALL
SELECT 'Factures', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Les Jardins' AND l.number = 'A102'
UNION ALL
SELECT 'Baux', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Les Jardins' AND l.number = 'A102';

-- Dossiers pour les lots de Sophie
INSERT INTO app.document_folders (name, lot_id)
SELECT 'Documents propriété', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Moderne' AND l.number = '201'
UNION ALL
SELECT 'Charges', l.id FROM app.lots l 
JOIN app.residences r ON r.id = l.residence_id 
WHERE r.name = 'Résidence Moderne' AND l.number = '201';

-- =============================================================================
-- VÉRIFICATIONS ET STATISTIQUES
-- =============================================================================

-- Compter les utilisateurs créés
SELECT '✅ UTILISATEURS TROUVÉS:' as info;
SELECT email, 'Utilisateur trouvé' as status FROM auth.users 
WHERE email IN (
    'admin@test.com',
    'gestionnaire@test.com', 
    'proprietaire1@test.com',
    'intermediaire1@test.com',
    'proprietaire2@test.com',
    'locataire1@test.com'
)
ORDER BY email;

-- Compter les utilisateurs par rôle
SELECT '✅ UTILISATEURS PAR RÔLE:' as info;
SELECT 
    r.label,
    COUNT(ra.user_id) as nb_users
FROM app.roles r
LEFT JOIN app.role_assignments ra ON ra.role_key = r.key AND ra.scope_type = 'global'
GROUP BY r.key, r.label
ORDER BY r.is_internal DESC, r.key;

-- Compter les résidences et lots
SELECT '✅ RÉSIDENCES:' as info, COUNT(*) as count FROM app.residences;
SELECT '✅ LOTS:' as info, COUNT(*) as count FROM app.lots;

-- Résumé des propriétés
SELECT '✅ PROPRIÉTÉS PAR UTILISATEUR:' as info;
SELECT 
    p.full_name,
    COUNT(o.lot_id) as nb_lots_possedes
FROM app.profiles p
JOIN app.ownerships o ON o.user_id = p.id
WHERE o.end_date IS NULL
GROUP BY p.id, p.full_name
ORDER BY nb_lots_possedes DESC;

-- Résumé des locations
SELECT '✅ LOCATIONS ACTIVES:' as info;
SELECT 
    p.full_name as locataire,
    r.name as residence,
    l.number as lot
FROM app.tenancies t
JOIN app.profiles p ON p.id = t.user_id
JOIN app.lots l ON l.id = t.lot_id
JOIN app.residences r ON r.id = l.residence_id
WHERE t.end_date IS NULL;

-- Résumé des mandats
SELECT '✅ MANDATS ACTIFS:' as info;
SELECT 
    p1.full_name as proprietaire,
    p2.full_name as intermediaire
FROM app.mandates m
JOIN app.profiles p1 ON p1.id = m.user_id
JOIN app.profiles p2 ON p2.id = m.mandatary_user_id
WHERE m.end_date IS NULL;

-- Compter les dossiers créés
SELECT '✅ DOSSIERS DOCUMENTS:' as info, COUNT(*) as count FROM app.document_folders;

-- =============================================================================
-- INFORMATIONS DE CONNEXION
-- =============================================================================

SELECT '🎯 ÉTAPES POUR TESTER:' as info;
SELECT '1. Créez manuellement ces utilisateurs dans Supabase Auth' as step1;
SELECT '2. Connectez-vous avec admin@test.com / admin123' as step2;
SELECT '3. Testez les autres comptes' as step3;

SELECT '================================' as separator;
SELECT '✅ Données de test créées avec succès !' as message;
SELECT '🏠 3 résidences avec 20 lots au total' as stats;
SELECT '👥 6 profils créés (créez les auth.users manuellement)' as users;
SELECT '📁 7 dossiers de documents créés' as docs;
SELECT '🎯 Prêt pour les tests après création manuelle des users !' as ready; 

-- =============================================================================
-- POLITIQUES RLS (Row Level Security)
-- =============================================================================

-- Activer RLS sur toutes les tables
ALTER TABLE app.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.residences ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ownerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenancies ENABLE ROW LEVEL SECURITY;

-- Politiques pour les PROFILS
CREATE POLICY "Profiles: Admin voit tout" ON app.profiles
    FOR ALL USING (app.has_permission(auth.uid(), 'user', 'read'));

-- Politiques pour les RÉSIDENCES  
CREATE POLICY "Residences: Admin voit tout" ON app.residences
    FOR ALL USING (app.has_permission(auth.uid(), 'residence', 'read'));

-- Politiques pour les LOTS
CREATE POLICY "Lots: Admin voit tout" ON app.lots
    FOR ALL USING (app.has_permission(auth.uid(), 'lot', 'read'));

CREATE POLICY "Lots: Gestionnaire voit résidences assignées" ON app.lots
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM app.role_assignments ra 
            WHERE ra.user_id = auth.uid() 
            AND ra.role_key = 'gestionnaire'
            AND ra.scope_type = 'residence' 
            AND ra.scope_id = lots.residence_id
        )
    );

CREATE POLICY "Lots: Propriétaire voit ses lots" ON app.lots
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM app.ownerships o 
            WHERE o.lot_id = lots.id 
            AND o.user_id = auth.uid()
            AND o.end_date IS NULL
        )
    );

CREATE POLICY "Lots: Intermédiaire voit lots de ses mandants" ON app.lots
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM app.mandates m
            JOIN app.ownerships o ON o.user_id = m.user_id
            WHERE m.mandatary_user_id = auth.uid()
            AND o.lot_id = lots.id
            AND m.end_date IS NULL
            AND o.end_date IS NULL
        )
    );

-- Supprimer les politiques incorrectes
DROP POLICY IF EXISTS "Ownerships: Lecture selon permissions" ON app.ownerships;
DROP POLICY IF EXISTS "Tenancies: Lecture selon permissions" ON app.tenancies;

-- Créer les bonnes politiques pour OWNERSHIPS
CREATE POLICY "Ownerships: Admin voit tout" ON app.ownerships
    FOR ALL USING (app.has_permission(auth.uid(), 'lot', 'read'));

CREATE POLICY "Ownerships: Propriétaire voit ses propriétés" ON app.ownerships
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Ownerships: Intermédiaire voit propriétés de ses mandants" ON app.ownerships
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM app.mandates m
            WHERE m.user_id = ownerships.user_id
            AND m.mandatary_user_id = auth.uid()
            AND m.end_date IS NULL
        )
    );

-- Créer les bonnes politiques pour TENANCIES
CREATE POLICY "Tenancies: Admin voit tout" ON app.tenancies
    FOR ALL USING (app.has_permission(auth.uid(), 'lot', 'read'));

CREATE POLICY "Tenancies: Propriétaire voit locations de ses lots" ON app.tenancies
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM app.ownerships o
            WHERE o.lot_id = tenancies.lot_id
            AND o.user_id = auth.uid()
            AND o.end_date IS NULL
        )
    );

CREATE POLICY "Tenancies: Locataire voit ses locations" ON app.tenancies
    FOR SELECT USING (user_id = auth.uid()); 