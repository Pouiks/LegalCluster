'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Shield, Check, X, Save } from 'lucide-react'
import { supabase } from '@/app/supabaseClient'

interface Role {
    key: string
    label: string
    is_internal: boolean
}

interface Permission {
    role_key: string
    entity: string
    can_read: boolean
    can_create: boolean
    can_update: boolean
    can_delete: boolean
}

interface CreateRoleModal {
    isOpen: boolean
    role?: Role
}

const ENTITIES = [
    { key: 'residence', label: 'Résidences' },
    { key: 'lot', label: 'Lots' },
    { key: 'user', label: 'Utilisateurs' },
    { key: 'role', label: 'Rôles' },
    { key: 'folder', label: 'Dossiers' },
    { key: 'document', label: 'Documents' },
    { key: 'person', label: 'Personnes' }
]

const ACTIONS = [
    { key: 'can_read', label: 'Lire', icon: '👁️' },
    { key: 'can_create', label: 'Créer', icon: '➕' },
    { key: 'can_update', label: 'Modifier', icon: '✏️' },
    { key: 'can_delete', label: 'Supprimer', icon: '🗑️' }
]

export default function RolesPage() {
    const [roles, setRoles] = useState<Role[]>([])
    const [permissions, setPermissions] = useState<Permission[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [modal, setModal] = useState<CreateRoleModal>({ isOpen: false })
    const [editingPermissions, setEditingPermissions] = useState<string | null>(null)
    const [pendingPermissions, setPendingPermissions] = useState<Permission[]>([])

    useEffect(() => {
        fetchRoles()
        fetchPermissions()
    }, [])

    const fetchRoles = async () => {
        try {
            const { data, error } = await supabase
                .from('roles')
                .select('key, label, is_internal')
                .order('label')

            if (error) throw error
            setRoles(data || [])
        } catch (error) {
            console.error('Error fetching roles:', error)
        } finally {
            setLoading(false)
        }
    }

    const fetchPermissions = async () => {
        try {
            const { data, error } = await supabase
                .from('role_permissions')
                .select('*')

            if (error) throw error
            setPermissions(data || [])
        } catch (error) {
            console.error('Error fetching permissions:', error)
        }
    }

    const filteredRoles = roles.filter(role =>
        role.label?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        role.key?.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const deleteRole = async (roleKey: string) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer ce rôle ? Tous les utilisateurs assignés perdront ce rôle.')) {
            return
        }

        try {
            const { error } = await supabase
                .from('roles')
                .delete()
                .eq('key', roleKey)

            if (error) throw error
            await fetchRoles()
            await fetchPermissions()
        } catch (error) {
            console.error('Error deleting role:', error)
            alert('Erreur lors de la suppression du rôle')
        }
    }

    const startEditingPermissions = (roleKey: string) => {
        // Initialize pending permissions with current permissions for this role
        const rolePermissions = permissions.filter(p => p.role_key === roleKey)
        const initialPermissions: Permission[] = []

        ENTITIES.forEach(entity => {
            const existing = rolePermissions.find(p => p.entity === entity.key)
            initialPermissions.push({
                role_key: roleKey,
                entity: entity.key,
                can_read: existing?.can_read || false,
                can_create: existing?.can_create || false,
                can_update: existing?.can_update || false,
                can_delete: existing?.can_delete || false
            })
        })

        setPendingPermissions(initialPermissions)
        setEditingPermissions(roleKey)
    }

    const updatePendingPermission = (entity: string, action: string, value: boolean) => {
        setPendingPermissions(prev =>
            prev.map(p =>
                p.entity === entity
                    ? { ...p, [action]: value }
                    : p
            )
        )
    }

    const savePermissions = async (roleKey: string) => {
        try {
            // Delete existing permissions for this role
            await supabase
                .from('role_permissions')
                .delete()
                .eq('role_key', roleKey)

            // Insert new permissions (only those with at least one permission)
            const permissionsToSave = pendingPermissions.filter(p =>
                p.can_read || p.can_create || p.can_update || p.can_delete
            )

            if (permissionsToSave.length > 0) {
                const { error } = await supabase
                    .from('role_permissions')
                    .insert(permissionsToSave)

                if (error) throw error
            }

            await fetchPermissions()
            setEditingPermissions(null)
            setPendingPermissions([])
        } catch (error) {
            console.error('Error saving permissions:', error)
            alert('Erreur lors de la sauvegarde des permissions')
        }
    }

    const cancelEditingPermissions = () => {
        setEditingPermissions(null)
        setPendingPermissions([])
    }

    const getRolePermissions = (roleKey: string) => {
        return editingPermissions === roleKey ? pendingPermissions : permissions.filter(p => p.role_key === roleKey)
    }

    const getPermissionForEntity = (roleKey: string, entity: string) => {
        const rolePermissions = getRolePermissions(roleKey)
        return rolePermissions.find(p => p.entity === entity) || {
            role_key: roleKey,
            entity,
            can_read: false,
            can_create: false,
            can_update: false,
            can_delete: false
        }
    }

    return (
        <div className="p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Gestion des rôles</h1>
                    <p className="text-gray-600">Configurer les rôles et leurs permissions granulaires</p>
                </div>
                <button
                    onClick={() => setModal({ isOpen: true })}
                    className="btn-primary flex items-center"
                >
                    <Plus size={20} className="mr-2" />
                    Nouveau rôle
                </button>
            </div>

            {/* Search */}
            <div className="mb-6">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Rechercher par nom ou clé..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                </div>
            </div>

            {/* Roles List */}
            {loading ? (
                <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Chargement des rôles...</p>
                </div>
            ) : filteredRoles.length === 0 ? (
                <div className="text-center py-12">
                    <Shield className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun rôle</h3>
                    <p className="text-gray-600 mb-4">Commencez par créer votre premier rôle</p>
                    <button
                        onClick={() => setModal({ isOpen: true })}
                        className="btn-primary"
                    >
                        Créer un rôle
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    {filteredRoles.map((role) => (
                        <div key={role.key} className="bg-white shadow-sm rounded-lg overflow-hidden">
                            {/* Role Header */}
                            <div className="px-6 py-4 border-b border-gray-200">
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center">
                                        <Shield className="text-primary-600 mr-3" size={24} />
                                        <div>
                                            <h3 className="text-lg font-medium text-gray-900">{role.label}</h3>
                                            <p className="text-sm text-gray-500">
                                                Clé: {role.key} • {role.is_internal ? 'Interne' : 'Externe'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        {editingPermissions === role.key ? (
                                            <>
                                                <button
                                                    onClick={() => savePermissions(role.key)}
                                                    className="btn-primary text-sm"
                                                >
                                                    <Save size={16} className="mr-1" />
                                                    Sauvegarder
                                                </button>
                                                <button
                                                    onClick={cancelEditingPermissions}
                                                    className="btn-secondary text-sm"
                                                >
                                                    Annuler
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => startEditingPermissions(role.key)}
                                                    className="text-primary-600 hover:text-primary-700"
                                                    title="Modifier les permissions"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => setModal({ isOpen: true, role })}
                                                    className="text-gray-600 hover:text-gray-700"
                                                    title="Modifier le rôle"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => deleteRole(role.key)}
                                                    className="text-red-600 hover:text-red-700"
                                                    title="Supprimer"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Permissions Matrix */}
                            <div className="p-6">
                                <h4 className="text-sm font-medium text-gray-900 mb-4">Permissions par entité</h4>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full">
                                        <thead>
                                            <tr>
                                                <th className="text-left text-sm font-medium text-gray-500 py-2">Entité</th>
                                                {ACTIONS.map(action => (
                                                    <th key={action.key} className="text-center text-sm font-medium text-gray-500 py-2 px-4">
                                                        <div className="flex flex-col items-center">
                                                            <span className="text-lg mb-1">{action.icon}</span>
                                                            <span>{action.label}</span>
                                                        </div>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                            {ENTITIES.map(entity => {
                                                const permission = getPermissionForEntity(role.key, entity.key)
                                                return (
                                                    <tr key={entity.key} className="hover:bg-gray-50">
                                                        <td className="py-3 text-sm font-medium text-gray-900">
                                                            {entity.label}
                                                        </td>
                                                        {ACTIONS.map(action => (
                                                            <td key={action.key} className="py-3 px-4 text-center">
                                                                {editingPermissions === role.key ? (
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={permission[action.key as keyof Permission] as boolean}
                                                                        onChange={(e) => updatePendingPermission(entity.key, action.key, e.target.checked)}
                                                                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                                                    />
                                                                ) : (
                                                                    permission[action.key as keyof Permission] ? (
                                                                        <Check className="text-green-600 mx-auto" size={20} />
                                                                    ) : (
                                                                        <X className="text-gray-300 mx-auto" size={20} />
                                                                    )
                                                                )}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create/Edit Role Modal */}
            {modal.isOpen && (
                <CreateRoleModal
                    role={modal.role}
                    onClose={() => setModal({ isOpen: false })}
                    onSuccess={() => {
                        setModal({ isOpen: false })
                        fetchRoles()
                    }}
                />
            )}
        </div>
    )
}

// Modal Component for Create/Edit Role
function CreateRoleModal({
    role,
    onClose,
    onSuccess
}: {
    role?: Role
    onClose: () => void
    onSuccess: () => void
}) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        key: role?.key || '',
        label: role?.label || '',
        is_internal: role?.is_internal || false
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            if (role) {
                // Update existing role
                const { error } = await supabase
                    .from('roles')
                    .update({
                        label: formData.label,
                        is_internal: formData.is_internal
                    })
                    .eq('key', role.key)

                if (error) throw error
            } else {
                // Create new role
                const { error } = await supabase
                    .from('roles')
                    .insert([formData])

                if (error) throw error
            }

            onSuccess()
        } catch (error) {
            console.error('Error creating/updating role:', error)
            alert('Erreur lors de la création/modification du rôle')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                <div className="p-6">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                        {role ? 'Modifier le rôle' : 'Créer un nouveau rôle'}
                    </h3>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Clé du rôle *
                            </label>
                            <input
                                type="text"
                                required
                                disabled={!!role}
                                value={formData.key}
                                onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
                                placeholder="gestionnaire_comptable"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Identifiant unique (lettres, chiffres, underscores)
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Libellé *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.label}
                                onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                placeholder="Gestionnaire Comptable"
                            />
                        </div>

                        <div>
                            <label className="flex items-center">
                                <input
                                    type="checkbox"
                                    checked={formData.is_internal}
                                    onChange={(e) => setFormData({ ...formData, is_internal: e.target.checked })}
                                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                />
                                <span className="ml-2 text-sm text-gray-700">Rôle interne</span>
                            </label>
                            <p className="text-xs text-gray-500 mt-1">
                                Les rôles internes sont destinés aux membres de l'équipe
                            </p>
                        </div>

                        <div className="flex justify-end space-x-3 pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn-secondary"
                            >
                                Annuler
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn-primary disabled:opacity-50"
                            >
                                {loading ? 'Traitement...' : (role ? 'Modifier' : 'Créer')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
} 