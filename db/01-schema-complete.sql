-- =============================================================================
-- SCRIPT COMPLET - SCHÉMA ET CONFIGURATION
-- À exécuter en UNE FOIS dans l'éditeur SQL Supabase
-- =============================================================================

-- Nettoyer complètement (si nécessaire)
DROP SCHEMA IF EXISTS app CASCADE;
-- Ne PAS supprimer le schéma public dans Supabase (dépendances Auth/PostgREST)
-- On nettoie uniquement nos objets publics plus bas, puis on les recrée.

-- Créer le schéma app
CREATE SCHEMA app;

-- =============================================================================
-- ENUMS
-- =============================================================================

CREATE TYPE app.entity AS ENUM (
    'residence',
    'lot', 
    'user',
    'role',
    'folder',
    'document',
    'person'
);

CREATE TYPE app.doc_type AS ENUM (
    'owner_contract',
    'lease',
    'rent_invoice', 
    'charge_invoice',
    'work_invoice',
    'garbage_tax',
    'other'
);

CREATE TYPE app.scope_type AS ENUM (
    'global',
    'residence',
    'lot'
);

-- =============================================================================
-- TABLES PRINCIPALES
-- =============================================================================

-- Profiles (linked to auth.users)
CREATE TABLE app.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text,
    full_name text,
    is_internal boolean DEFAULT false,
    created_at timestamptz DEFAULT now()
);

-- RBAC - Rôles
CREATE TABLE app.roles (
    key text PRIMARY KEY,
    label text NOT NULL,
    is_internal boolean DEFAULT false
);

-- RBAC - Permissions des rôles
CREATE TABLE app.role_permissions (
    role_key text REFERENCES app.roles(key) ON DELETE CASCADE,
    entity app.entity NOT NULL,
    can_read boolean DEFAULT false,
    can_create boolean DEFAULT false,
    can_update boolean DEFAULT false,
    can_delete boolean DEFAULT false,
    PRIMARY KEY (role_key, entity)
);

-- RBAC - Assignations de rôles
CREATE TABLE app.role_assignments (
    id bigserial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    role_key text REFERENCES app.roles(key) ON DELETE CASCADE,
    scope_type app.scope_type DEFAULT 'global',
    scope_id bigint,
    created_at timestamptz DEFAULT now(),
    UNIQUE(user_id, role_key, scope_type, scope_id)
);

-- Résidences
CREATE TABLE app.residences (
    id bigserial PRIMARY KEY,
    name text NOT NULL,
    address text NOT NULL,
    city text NOT NULL,
    postal_code text NOT NULL,
    created_at timestamptz DEFAULT now()
);

-- Lots
CREATE TABLE app.lots (
    id bigserial PRIMARY KEY,
    residence_id bigint REFERENCES app.residences(id) ON DELETE CASCADE,
    number text NOT NULL,
    type text DEFAULT 'appartement',
    size_m2 decimal,
    created_at timestamptz DEFAULT now(),
    UNIQUE(residence_id, number)
);

-- Personnes (propriétaires, locataires, etc.)
CREATE TABLE app.persons (
    id bigserial PRIMARY KEY,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text,
    phone text,
    user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz DEFAULT now()
);

-- Relations temporelles - Propriétés
CREATE TABLE app.ownerships (
    id bigserial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    lot_id bigint REFERENCES app.lots(id) ON DELETE CASCADE,
    start_date date NOT NULL,
    end_date date,
    created_at timestamptz DEFAULT now(),
    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- Relations temporelles - Locations
CREATE TABLE app.tenancies (
    id bigserial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    lot_id bigint REFERENCES app.lots(id) ON DELETE CASCADE,
    start_date date NOT NULL,
    end_date date,
    created_at timestamptz DEFAULT now(),
    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- Relations temporelles - Mandats (propriétaire ↔ intermédiaire)
CREATE TABLE app.mandates (
    id bigserial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    mandatary_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    start_date date NOT NULL,
    end_date date,
    created_at timestamptz DEFAULT now(),
    CHECK (end_date IS NULL OR end_date >= start_date),
    CHECK (user_id != mandatary_user_id)
);

-- Dossiers de documents
CREATE TABLE app.document_folders (
    id bigserial PRIMARY KEY,
    name text NOT NULL,
    residence_id bigint REFERENCES app.residences(id) ON DELETE CASCADE,
    lot_id bigint REFERENCES app.lots(id) ON DELETE CASCADE,
    parent_folder_id bigint REFERENCES app.document_folders(id) ON DELETE CASCADE,
    created_at timestamptz DEFAULT now(),
    CHECK (
        (residence_id IS NOT NULL AND lot_id IS NULL) OR
        (residence_id IS NULL AND lot_id IS NOT NULL)
    )
);

-- Documents
CREATE TABLE app.documents (
    id bigserial PRIMARY KEY,
    doc_type app.doc_type NOT NULL,
    residence_id bigint REFERENCES app.residences(id) ON DELETE CASCADE,
    lot_id bigint REFERENCES app.lots(id) ON DELETE CASCADE,
    folder_id bigint REFERENCES app.document_folders(id) ON DELETE SET NULL,
    uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    document_date date,
    title text NOT NULL,
    storage_path text UNIQUE,
    created_at timestamptz DEFAULT now(),
    CHECK (
        (residence_id IS NOT NULL AND lot_id IS NULL) OR
        (residence_id IS NULL AND lot_id IS NOT NULL)
    )
);

-- Relations documents ↔ personnes
CREATE TABLE app.document_persons (
    document_id bigint REFERENCES app.documents(id) ON DELETE CASCADE,
    person_id bigint REFERENCES app.persons(id) ON DELETE CASCADE,
    PRIMARY KEY (document_id, person_id)
);

-- =============================================================================
-- INDEX
-- =============================================================================

CREATE INDEX idx_role_assignments_user ON app.role_assignments(user_id);
CREATE INDEX idx_role_assignments_scope ON app.role_assignments(scope_type, scope_id);
CREATE INDEX idx_lots_residence ON app.lots(residence_id);
CREATE INDEX idx_ownerships_user ON app.ownerships(user_id);
CREATE INDEX idx_ownerships_lot ON app.ownerships(lot_id);
CREATE INDEX idx_tenancies_user ON app.tenancies(user_id);
CREATE INDEX idx_tenancies_lot ON app.tenancies(lot_id);
CREATE INDEX idx_documents_lot ON app.documents(lot_id);
CREATE INDEX idx_documents_residence ON app.documents(residence_id);

-- =============================================================================
-- FONCTIONS UTILITAIRES
-- =============================================================================

-- Vérifier si un utilisateur est interne
CREATE OR REPLACE FUNCTION app.user_is_internal(u uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT COALESCE(p.is_internal, false) OR EXISTS (
        SELECT 1 FROM app.role_assignments ra
        JOIN app.roles r ON r.key = ra.role_key
        WHERE ra.user_id = u AND r.is_internal
    )
    FROM app.profiles p WHERE p.id = u;
$$;

-- Fonction principale de vérification des permissions
CREATE OR REPLACE FUNCTION app.has_permission(
    u uuid,
    e app.entity,
    action text,
    residence_id_in bigint DEFAULT NULL,
    lot_id_in bigint DEFAULT NULL
) RETURNS boolean LANGUAGE sql STABLE AS $$
    WITH rp AS (
        SELECT DISTINCT
            rp.can_read,
            rp.can_create, 
            rp.can_update,
            rp.can_delete,
            ra.scope_type,
            ra.scope_id
        FROM app.role_assignments ra
        JOIN app.role_permissions rp ON rp.role_key = ra.role_key
        WHERE ra.user_id = u AND rp.entity = e
    )
    SELECT EXISTS (
        SELECT 1 FROM rp
        WHERE (
            CASE 
                WHEN action = 'read' THEN rp.can_read
                WHEN action = 'create' THEN rp.can_create
                WHEN action = 'update' THEN rp.can_update
                WHEN action = 'delete' THEN rp.can_delete
                ELSE false
            END
        ) AND (
            rp.scope_type = 'global' OR
            (rp.scope_type = 'residence' AND rp.scope_id = residence_id_in) OR
            (rp.scope_type = 'lot' AND rp.scope_id = lot_id_in)
        )
    );
$$;

-- Vérifier si un utilisateur peut lire une résidence
CREATE OR REPLACE FUNCTION app.can_read_residence(u uuid, residence_id bigint)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT app.has_permission(u, 'residence', 'read', residence_id);
$$;

-- Vérifier si un utilisateur peut lire un lot
CREATE OR REPLACE FUNCTION app.can_read_lot(u uuid, lot_id bigint)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT 
        app.has_permission(u, 'lot', 'read', NULL, lot_id) OR
        EXISTS (
            SELECT 1 FROM app.ownerships o
            JOIN app.lots l ON l.id = o.lot_id
            WHERE o.user_id = u AND o.lot_id = lot_id AND o.end_date IS NULL
        );
$$;

-- =============================================================================
-- RLS (ROW LEVEL SECURITY)
-- =============================================================================

-- Activer RLS sur toutes les tables
ALTER TABLE app.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.residences ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ownerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.mandates ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.document_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.document_persons ENABLE ROW LEVEL SECURITY;

-- Politiques RLS - Profiles
CREATE POLICY "profiles self" ON app.profiles
FOR ALL USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles admin" ON app.profiles
FOR ALL USING (app.has_permission(auth.uid(), 'user', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'user', 'create'));

-- Politiques RLS - Roles (admin seulement)
CREATE POLICY "roles admin" ON app.roles
FOR ALL USING (app.has_permission(auth.uid(), 'role', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'role', 'create'));

-- Politiques RLS - Role permissions (admin seulement)
CREATE POLICY "role_permissions admin" ON app.role_permissions
FOR ALL USING (app.has_permission(auth.uid(), 'role', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'role', 'create'));

-- Politiques RLS - Role assignments
CREATE POLICY "role_assignments admin" ON app.role_assignments
FOR ALL USING (app.has_permission(auth.uid(), 'user', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'user', 'create'));

CREATE POLICY "role_assignments self" ON app.role_assignments
FOR SELECT USING (user_id = auth.uid());

-- Politiques RLS - Residences
CREATE POLICY "residences read" ON app.residences
FOR SELECT USING (app.can_read_residence(auth.uid(), id));

CREATE POLICY "residences create" ON app.residences
FOR INSERT WITH CHECK (app.has_permission(auth.uid(), 'residence', 'create'));

CREATE POLICY "residences update" ON app.residences
FOR UPDATE USING (app.has_permission(auth.uid(), 'residence', 'update', id))
WITH CHECK (app.has_permission(auth.uid(), 'residence', 'update', id));

CREATE POLICY "residences delete" ON app.residences
FOR DELETE USING (app.has_permission(auth.uid(), 'residence', 'delete', id));

-- Politiques RLS - Lots
CREATE POLICY "lots read" ON app.lots
FOR SELECT USING (app.can_read_lot(auth.uid(), id));

CREATE POLICY "lots create" ON app.lots
FOR INSERT WITH CHECK (app.has_permission(auth.uid(), 'lot', 'create'));

CREATE POLICY "lots update" ON app.lots
FOR UPDATE USING (app.has_permission(auth.uid(), 'lot', 'update', NULL, id))
WITH CHECK (app.has_permission(auth.uid(), 'lot', 'update', NULL, id));

CREATE POLICY "lots delete" ON app.lots
FOR DELETE USING (app.has_permission(auth.uid(), 'lot', 'delete', NULL, id));

-- Politiques RLS - Persons
CREATE POLICY "persons admin" ON app.persons
FOR ALL USING (app.has_permission(auth.uid(), 'person', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'person', 'create'));

CREATE POLICY "persons self" ON app.persons
FOR ALL USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Politiques RLS - Ownerships
CREATE POLICY "ownerships admin" ON app.ownerships
FOR ALL USING (app.has_permission(auth.uid(), 'lot', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'lot', 'create'));

CREATE POLICY "ownerships self" ON app.ownerships
FOR SELECT USING (user_id = auth.uid());

-- Politiques RLS - Tenancies
CREATE POLICY "tenancies admin" ON app.tenancies
FOR ALL USING (app.has_permission(auth.uid(), 'lot', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'lot', 'create'));

CREATE POLICY "tenancies self" ON app.tenancies
FOR SELECT USING (user_id = auth.uid());

-- Politiques RLS - Mandates
CREATE POLICY "mandates admin" ON app.mandates
FOR ALL USING (app.has_permission(auth.uid(), 'person', 'read'))
WITH CHECK (app.has_permission(auth.uid(), 'person', 'create'));

CREATE POLICY "mandates self" ON app.mandates
FOR SELECT USING (user_id = auth.uid() OR mandatary_user_id = auth.uid());

-- Politiques RLS - Document folders
CREATE POLICY "document_folders read" ON app.document_folders
FOR SELECT USING (
    app.has_permission(auth.uid(), 'folder', 'read', residence_id, lot_id)
);

CREATE POLICY "document_folders create" ON app.document_folders
FOR INSERT WITH CHECK (
    app.has_permission(auth.uid(), 'folder', 'create', residence_id, lot_id)
);

-- Politiques RLS - Documents
CREATE POLICY "documents read" ON app.documents
FOR SELECT USING (
    app.has_permission(auth.uid(), 'document', 'read', residence_id, lot_id)
);

CREATE POLICY "documents create" ON app.documents
FOR INSERT WITH CHECK (
    app.has_permission(auth.uid(), 'document', 'create', residence_id, lot_id)
);

-- Politiques RLS - Document persons
CREATE POLICY "document_persons admin" ON app.document_persons
FOR ALL USING (app.user_is_internal(auth.uid()))
WITH CHECK (app.user_is_internal(auth.uid()));

-- =============================================================================
-- VUES PUBLIQUES ET TRIGGERS
-- =============================================================================

-- Créer les vues publiques pour l'API
CREATE OR REPLACE VIEW public.profiles AS SELECT * FROM app.profiles;
CREATE OR REPLACE VIEW public.roles AS SELECT * FROM app.roles;
CREATE OR REPLACE VIEW public.role_permissions AS SELECT * FROM app.role_permissions;
CREATE OR REPLACE VIEW public.role_assignments AS SELECT * FROM app.role_assignments;
CREATE OR REPLACE VIEW public.residences AS SELECT * FROM app.residences;
CREATE OR REPLACE VIEW public.lots AS SELECT * FROM app.lots;
CREATE OR REPLACE VIEW public.persons AS SELECT * FROM app.persons;
CREATE OR REPLACE VIEW public.ownerships AS SELECT * FROM app.ownerships;
CREATE OR REPLACE VIEW public.tenancies AS SELECT * FROM app.tenancies;
CREATE OR REPLACE VIEW public.mandates AS SELECT * FROM app.mandates;
CREATE OR REPLACE VIEW public.document_folders AS SELECT * FROM app.document_folders;
CREATE OR REPLACE VIEW public.documents AS SELECT * FROM app.documents;
CREATE OR REPLACE VIEW public.document_persons AS SELECT * FROM app.document_persons;

-- Fonctions pour les triggers INSTEAD OF
CREATE OR REPLACE FUNCTION public.profiles_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.profiles (id, email, full_name, is_internal)
        VALUES (NEW.id, NEW.email, NEW.full_name, NEW.is_internal);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.profiles SET
            email = NEW.email,
            full_name = NEW.full_name,
            is_internal = NEW.is_internal
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.profiles WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.roles_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.roles (key, label, is_internal)
        VALUES (NEW.key, NEW.label, NEW.is_internal);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.roles SET
            label = NEW.label,
            is_internal = NEW.is_internal
        WHERE key = OLD.key;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.roles WHERE key = OLD.key;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.role_permissions_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete)
        VALUES (NEW.role_key, NEW.entity, NEW.can_read, NEW.can_create, NEW.can_update, NEW.can_delete);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.role_permissions SET
            can_read = NEW.can_read,
            can_create = NEW.can_create,
            can_update = NEW.can_update,
            can_delete = NEW.can_delete
        WHERE role_key = OLD.role_key AND entity = OLD.entity;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.role_permissions WHERE role_key = OLD.role_key AND entity = OLD.entity;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.role_assignments_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.role_assignments (user_id, role_key, scope_type, scope_id)
        VALUES (NEW.user_id, NEW.role_key, NEW.scope_type, NEW.scope_id);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.role_assignments SET
            role_key = NEW.role_key,
            scope_type = NEW.scope_type,
            scope_id = NEW.scope_id
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.role_assignments WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.residences_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.residences (name, address, city, postal_code)
        VALUES (NEW.name, NEW.address, NEW.city, NEW.postal_code);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.residences SET
            name = NEW.name,
            address = NEW.address,
            city = NEW.city,
            postal_code = NEW.postal_code
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.residences WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.lots_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.lots (residence_id, number, type, size_m2)
        VALUES (NEW.residence_id, NEW.number, NEW.type, NEW.size_m2);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.lots SET
            residence_id = NEW.residence_id,
            number = NEW.number,
            type = NEW.type,
            size_m2 = NEW.size_m2
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.lots WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.persons_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.persons (first_name, last_name, email, phone, user_id)
        VALUES (NEW.first_name, NEW.last_name, NEW.email, NEW.phone, NEW.user_id);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.persons SET
            first_name = NEW.first_name,
            last_name = NEW.last_name,
            email = NEW.email,
            phone = NEW.phone,
            user_id = NEW.user_id
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.persons WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.ownerships_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.ownerships (user_id, lot_id, start_date, end_date)
        VALUES (NEW.user_id, NEW.lot_id, NEW.start_date, NEW.end_date);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.ownerships SET
            user_id = NEW.user_id,
            lot_id = NEW.lot_id,
            start_date = NEW.start_date,
            end_date = NEW.end_date
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.ownerships WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.tenancies_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.tenancies (user_id, lot_id, start_date, end_date)
        VALUES (NEW.user_id, NEW.lot_id, NEW.start_date, NEW.end_date);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.tenancies SET
            user_id = NEW.user_id,
            lot_id = NEW.lot_id,
            start_date = NEW.start_date,
            end_date = NEW.end_date
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.tenancies WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.mandates_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.mandates (user_id, mandatary_user_id, start_date, end_date)
        VALUES (NEW.user_id, NEW.mandatary_user_id, NEW.start_date, NEW.end_date);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.mandates SET
            user_id = NEW.user_id,
            mandatary_user_id = NEW.mandatary_user_id,
            start_date = NEW.start_date,
            end_date = NEW.end_date
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.mandates WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.documents_instead_of()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO app.documents (doc_type, residence_id, lot_id, folder_id, uploaded_by, document_date, title, storage_path)
        VALUES (NEW.doc_type, NEW.residence_id, NEW.lot_id, NEW.folder_id, NEW.uploaded_by, NEW.document_date, NEW.title, NEW.storage_path);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE app.documents SET
            doc_type = NEW.doc_type,
            residence_id = NEW.residence_id,
            lot_id = NEW.lot_id,
            folder_id = NEW.folder_id,
            uploaded_by = NEW.uploaded_by,
            document_date = NEW.document_date,
            title = NEW.title,
            storage_path = NEW.storage_path
        WHERE id = OLD.id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM app.documents WHERE id = OLD.id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Créer les triggers INSTEAD OF
CREATE TRIGGER profiles_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.profiles_instead_of();

CREATE TRIGGER roles_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.roles
    FOR EACH ROW EXECUTE FUNCTION public.roles_instead_of();

CREATE TRIGGER role_permissions_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.role_permissions
    FOR EACH ROW EXECUTE FUNCTION public.role_permissions_instead_of();

CREATE TRIGGER role_assignments_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.role_assignments
    FOR EACH ROW EXECUTE FUNCTION public.role_assignments_instead_of();

CREATE TRIGGER residences_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.residences
    FOR EACH ROW EXECUTE FUNCTION public.residences_instead_of();

CREATE TRIGGER lots_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.lots
    FOR EACH ROW EXECUTE FUNCTION public.lots_instead_of();

CREATE TRIGGER persons_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.persons
    FOR EACH ROW EXECUTE FUNCTION public.persons_instead_of();

CREATE TRIGGER ownerships_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.ownerships
    FOR EACH ROW EXECUTE FUNCTION public.ownerships_instead_of();

CREATE TRIGGER tenancies_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.tenancies
    FOR EACH ROW EXECUTE FUNCTION public.tenancies_instead_of();

CREATE TRIGGER mandates_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.mandates
    FOR EACH ROW EXECUTE FUNCTION public.mandates_instead_of();

CREATE TRIGGER documents_instead_of_trigger
    INSTEAD OF INSERT OR UPDATE OR DELETE ON public.documents
    FOR EACH ROW EXECUTE FUNCTION public.documents_instead_of();

-- =============================================================================
-- VUES PUBLIQUES (pour l'API PostgREST)
-- =============================================================================

-- Nettoyer les vues publiques existantes (si elles existent)
DROP VIEW IF EXISTS public.profiles CASCADE;
DROP VIEW IF EXISTS public.roles CASCADE;
DROP VIEW IF EXISTS public.role_permissions CASCADE;
DROP VIEW IF EXISTS public.role_assignments CASCADE;
DROP VIEW IF EXISTS public.residences CASCADE;
DROP VIEW IF EXISTS public.lots CASCADE;
DROP VIEW IF EXISTS public.persons CASCADE;
DROP VIEW IF EXISTS public.ownerships CASCADE;
DROP VIEW IF EXISTS public.tenancies CASCADE;
DROP VIEW IF EXISTS public.mandates CASCADE;
DROP VIEW IF EXISTS public.documents CASCADE;
DROP VIEW IF EXISTS public.document_folders CASCADE;
DROP VIEW IF EXISTS public.document_persons CASCADE;

-- Créer les vues publiques qui pointent vers les tables app
CREATE VIEW public.profiles AS SELECT * FROM app.profiles;
CREATE VIEW public.roles AS SELECT * FROM app.roles;
CREATE VIEW public.role_permissions AS SELECT * FROM app.role_permissions;
CREATE VIEW public.role_assignments AS SELECT * FROM app.role_assignments;
CREATE VIEW public.residences AS SELECT * FROM app.residences;
CREATE VIEW public.lots AS SELECT * FROM app.lots;
CREATE VIEW public.persons AS SELECT * FROM app.persons;
CREATE VIEW public.ownerships AS SELECT * FROM app.ownerships;
CREATE VIEW public.tenancies AS SELECT * FROM app.tenancies;
CREATE VIEW public.mandates AS SELECT * FROM app.mandates;
CREATE VIEW public.documents AS SELECT * FROM app.documents;
CREATE VIEW public.document_folders AS SELECT * FROM app.document_folders;
CREATE VIEW public.document_persons AS SELECT * FROM app.document_persons;

-- =============================================================================
-- PERMISSIONS
-- =============================================================================

-- Accorder les permissions sur le schéma app
GRANT USAGE ON SCHEMA app TO authenticated;
GRANT USAGE ON SCHEMA app TO anon;

-- Accorder les permissions sur toutes les tables du schéma app
GRANT ALL ON ALL TABLES IN SCHEMA app TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA app TO anon;

-- Accorder les permissions sur toutes les séquences du schéma app
GRANT ALL ON ALL SEQUENCES IN SCHEMA app TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA app TO anon;

-- Accorder les permissions sur toutes les fonctions du schéma app
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO anon;

-- Permissions par défaut pour les futurs objets
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT SELECT ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT USAGE ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT EXECUTE ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA app GRANT EXECUTE ON FUNCTIONS TO anon;

-- Permissions sur les vues publiques
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Critical: allow Supabase auth roles to use the public schema (we recreated it)
GRANT USAGE ON SCHEMA public TO authenticator;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;

-- =============================================================================
-- RÔLES ET PERMISSIONS PAR DÉFAUT
-- =============================================================================

-- Créer les rôles
INSERT INTO app.roles (key, label, is_internal) VALUES
('admin', 'Administrateur', true),
('gestionnaire', 'Gestionnaire', true),
('intermediaire', 'Intermédiaire', true),
('proprietaire', 'Propriétaire', false);

-- Permissions : Utilisateurs
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'user', true, true, true, true),
('gestionnaire', 'user', true, false, false, false),
('intermediaire', 'user', true, false, false, false),
('proprietaire', 'user', true, false, false, false);

-- Permissions : Résidences
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'residence', true, true, true, true),
('gestionnaire', 'residence', true, false, false, false),
('intermediaire', 'residence', true, false, false, false),
('proprietaire', 'residence', true, false, false, false);

-- Permissions : Lots
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'lot', true, true, true, true),
('gestionnaire', 'lot', true, false, false, false),
('intermediaire', 'lot', true, false, false, false),
('proprietaire', 'lot', true, false, false, false);

-- Permissions : Documents et dossiers
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'document', true, true, true, true),
('gestionnaire', 'document', true, false, false, false),
('intermediaire', 'document', true, false, false, false),
('proprietaire', 'document', true, false, false, false),
('admin', 'folder', true, true, true, true),
('gestionnaire', 'folder', true, false, false, false),
('intermediaire', 'folder', true, false, false, false),
('proprietaire', 'folder', true, false, false, false);

-- Permissions : Rôles (admin seulement)
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'role', true, true, true, true),
('gestionnaire', 'role', false, false, false, false),
('intermediaire', 'role', false, false, false, false),
('proprietaire', 'role', false, false, false, false);

-- Permissions : Personnes
INSERT INTO app.role_permissions (role_key, entity, can_read, can_create, can_update, can_delete) VALUES
('admin', 'person', true, true, true, true),
('gestionnaire', 'person', true, false, false, false),
('intermediaire', 'person', true, false, false, false),
('proprietaire', 'person', true, false, false, false);

-- =============================================================================
-- STORAGE
-- =============================================================================

-- Créer le bucket documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('documents', 'documents', false, null, null)
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- FINALISATION
-- =============================================================================

SELECT '✅ Schéma créé avec succès !' as message;
SELECT 'Rôles créés:' as info, COUNT(*) as count FROM app.roles;
SELECT 'Permissions configurées:' as info, COUNT(*) as count FROM app.role_permissions;
SELECT '🎯 Prêt pour le script de données de test !' as next_step; 