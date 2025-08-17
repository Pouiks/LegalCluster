'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Users, Shield, Settings, Building } from 'lucide-react'
import { supabase } from '@/app/supabaseClient'
import UserAssignments from '@/components/UserAssignments'

interface User {
    id: string
    email: string
    full_name: string
    is_internal: boolean
    created_at: string
    roles?: string[]
}

interface Role {
    key: string
    label: string
    is_internal: boolean
}

interface Residence {
    id: number
    name: string
    address: string
    city: string
    postal_code: string
}

interface CreateUserModal {
    isOpen: boolean
    user?: User
}

export default function UsersPage() {
    const [users, setUsers] = useState<User[]>([])
    const [roles, setRoles] = useState<Role[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [modal, setModal] = useState<CreateUserModal>({ isOpen: false })
    const [assignmentsModal, setAssignmentsModal] = useState<{ isOpen: boolean; user?: User }>({ isOpen: false })

    useEffect(() => {
        fetchUsers()
        fetchRoles()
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
        }
    }

    const fetchUsers = async () => {
        try {
            // Fetch profiles first
            const { data: profiles, error: profilesError } = await supabase
                .from('profiles')
                .select('id, email, full_name, is_internal, created_at')
                .order('created_at', { ascending: false })

            if (profilesError) throw profilesError

            // Fetch role assignments separately
            const { data: roleAssignments, error: rolesError } = await supabase
                .from('role_assignments')
                .select('user_id, role_key')

            if (rolesError) throw rolesError

            // Fetch role labels
            const { data: rolesData, error: rolesDataError } = await supabase
                .from('roles')
                .select('key, label')

            if (rolesDataError) throw rolesDataError

            // Create role lookup
            const roleLookup = rolesData?.reduce((acc, role) => {
                acc[role.key] = role.label
                return acc
            }, {} as Record<string, string>) || {}

            // Combine data
            const usersWithRoles = (profiles || []).map(profile => {
                const userRoles = roleAssignments?.filter(ra => ra.user_id === profile.id) || []
                return {
                    ...profile,
                    roles: userRoles.map(ra => roleLookup[ra.role_key] || ra.role_key)
                }
            })

            setUsers(usersWithRoles)
        } catch (error) {
            console.error('Error fetching users:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredUsers = users.filter(user =>
        user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const deleteUser = async (id: string) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
            return
        }

        try {
            // Delete from auth.users (will cascade to profiles)
            const { error } = await supabase.auth.admin.deleteUser(id)
            if (error) throw error

            await fetchUsers()
        } catch (error) {
            console.error('Error deleting user:', error)
            alert('Erreur lors de la suppression de l\'utilisateur')
        }
    }

    return (
        <div className="p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Gestion des utilisateurs</h1>
                    <p className="text-gray-600">Créer et gérer tous les utilisateurs de la plateforme</p>
                </div>
                <div className="flex space-x-3">
                    <a
                        href="/dashboard/roles"
                        className="btn-secondary flex items-center"
                    >
                        <Shield size={20} className="mr-2" />
                        Gérer les rôles
                    </a>
                    <button
                        onClick={() => setModal({ isOpen: true })}
                        className="btn-primary flex items-center"
                    >
                        <Plus size={20} className="mr-2" />
                        Nouvel utilisateur
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="mb-6">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Rechercher par email ou nom..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                </div>
            </div>

            {/* Users Table */}
            {loading ? (
                <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Chargement des utilisateurs...</p>
                </div>
            ) : filteredUsers.length === 0 ? (
                <div className="text-center py-12">
                    <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun utilisateur</h3>
                    <p className="text-gray-600 mb-4">Commencez par créer votre premier utilisateur</p>
                    <button
                        onClick={() => setModal({ isOpen: true })}
                        className="btn-primary"
                    >
                        Créer un utilisateur
                    </button>
                </div>
            ) : (
                <div className="bg-white shadow-sm rounded-lg overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Utilisateur
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Type
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Rôles
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Créé le
                                </th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">{user.full_name}</div>
                                            <div className="text-sm text-gray-500">{user.email}</div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${user.is_internal
                                            ? 'bg-blue-100 text-blue-800'
                                            : 'bg-green-100 text-green-800'
                                            }`}>
                                            {user.is_internal ? 'Interne' : 'Externe'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-wrap gap-1">
                                            {user.roles?.length ? user.roles.map((role, idx) => (
                                                <span key={idx} className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-800">
                                                    {role}
                                                </span>
                                            )) : (
                                                <span className="text-sm text-gray-400">Aucun rôle</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(user.created_at).toLocaleDateString('fr-FR')}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex justify-end space-x-2">
                                            <button
                                                onClick={() => setModal({ isOpen: true, user })}
                                                className="text-primary-600 hover:text-primary-900"
                                                title="Modifier"
                                            >
                                                <Edit size={16} />
                                            </button>
                                            {user.roles?.[0] && ['gestionnaire', 'intermediaire', 'proprietaire'].includes(user.roles[0]) && (
                                                <button
                                                    onClick={() => setAssignmentsModal({ isOpen: true, user })}
                                                    className="text-blue-600 hover:text-blue-900"
                                                    title="Gérer les accès"
                                                >
                                                    <Settings size={16} />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => deleteUser(user.id)}
                                                className="text-red-600 hover:text-red-900"
                                                title="Supprimer"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Create/Edit User Modal */}
            {modal.isOpen && (
                <CreateUserModal
                    user={modal.user}
                    roles={roles}
                    onClose={() => setModal({ isOpen: false })}
                    onSuccess={() => {
                        setModal({ isOpen: false })
                        fetchUsers()
                    }}
                />
            )}

            {/* User Assignments Modal */}
            {assignmentsModal.isOpen && assignmentsModal.user && (
                <UserAssignments
                    userId={assignmentsModal.user.id}
                    userRole={assignmentsModal.user.roles?.[0] || ''}
                    onClose={() => setAssignmentsModal({ isOpen: false })}
                />
            )}
        </div>
    )
}

// Modal Component for Create/Edit User
function CreateUserModal({
    user,
    roles,
    onClose,
    onSuccess
}: {
    user?: User
    roles: Role[]
    onClose: () => void
    onSuccess: () => void
}) {
    const [loading, setLoading] = useState(false)
    const [residences, setResidences] = useState<Residence[]>([])
    const [formData, setFormData] = useState({
        email: user?.email || '',
        firstName: user?.full_name?.split(' ')[0] || '',
        lastName: user?.full_name?.split(' ').slice(1).join(' ') || '',
        password: '',
        selectedRole: user?.roles?.[0] || '',
        selectedResidences: [] as number[], // Résidences à attribuer
        mandataryEmail: '', // Email de l'intermédiaire (pour propriétaires)
        mandataryName: '' // Nom de l'intermédiaire
    })

    // Déterminer le type d'utilisateur basé sur le rôle sélectionné
    const selectedRoleData = roles.find(r => r.key === formData.selectedRole)
    const isInternal = selectedRoleData?.is_internal ?? true
    const isProprietaire = formData.selectedRole === 'proprietaire'

    useEffect(() => {
        fetchResidences()
    }, [])

    const fetchResidences = async () => {
        try {
            const { data } = await supabase
                .from('residences')
                .select('id, name, address, city, postal_code')
                .order('name')

            setResidences(data || [])
        } catch (error) {
            console.error('Error fetching residences:', error)
        }
    }

    const handleRoleChange = (roleKey: string) => {
        setFormData(prev => ({
            ...prev,
            selectedRole: roleKey,
            selectedResidences: [], // Reset résidences lors du changement de rôle
            mandataryEmail: '',
            mandataryName: ''
        }))
    }

    const handleResidenceChange = (residenceId: number, checked: boolean) => {
        setFormData(prev => ({
            ...prev,
            selectedResidences: checked
                ? [...prev.selectedResidences, residenceId]
                : prev.selectedResidences.filter(id => id !== residenceId)
        }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            let userId = user?.id
            let mandataryUserId: string | null = null

            // Créer l'intermédiaire si spécifié (pour propriétaires)
            if (isProprietaire && formData.mandataryEmail && formData.mandataryName) {
                const { data: mandataryUser, error: mandataryError } = await supabase.auth.admin.createUser({
                    email: formData.mandataryEmail,
                    password: 'TempPassword123!', // Mot de passe temporaire
                    email_confirm: true
                })

                if (mandataryError) throw mandataryError
                mandataryUserId = mandataryUser.user.id

                // Créer le profil de l'intermédiaire
                const { error: mandataryProfileError } = await supabase
                    .from('profiles')
                    .insert([{
                        id: mandataryUserId,
                        email: formData.mandataryEmail,
                        full_name: formData.mandataryName,
                        is_internal: false
                    }])

                if (mandataryProfileError) throw mandataryProfileError

                // Assigner le rôle intermédiaire
                await supabase
                    .from('role_assignments')
                    .insert([{
                        user_id: mandataryUserId,
                        role_key: 'intermediaire',
                        scope_type: 'global'
                    }])

                // Créer l'enregistrement person pour l'intermédiaire
                await supabase
                    .from('persons')
                    .insert([{
                        first_name: formData.mandataryName.split(' ')[0],
                        last_name: formData.mandataryName.split(' ').slice(1).join(' '),
                        email: formData.mandataryEmail,
                        user_id: mandataryUserId
                    }])
            }

            if (user) {
                // Update existing user profile
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({
                        full_name: `${formData.firstName} ${formData.lastName}`.trim(),
                        is_internal: isInternal
                    })
                    .eq('id', user.id)

                if (profileError) throw profileError
            } else {
                // Create new user
                const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
                    email: formData.email,
                    password: formData.password,
                    email_confirm: true
                })

                if (authError) throw authError
                userId = authUser.user.id

                // Create profile
                const { error: profileError } = await supabase
                    .from('profiles')
                    .insert([{
                        id: userId,
                        email: formData.email,
                        full_name: `${formData.firstName} ${formData.lastName}`.trim(),
                        is_internal: isInternal
                    }])

                if (profileError) throw profileError

                // If external user, create person record
                if (!isInternal) {
                    const { error: personError } = await supabase
                        .from('persons')
                        .insert([{
                            first_name: formData.firstName,
                            last_name: formData.lastName,
                            email: formData.email,
                            user_id: userId
                        }])

                    if (personError) throw personError
                }
            }

            // Update role assignments
            if (userId) {
                // Remove existing role assignments
                await supabase
                    .from('role_assignments')
                    .delete()
                    .eq('user_id', userId)

                // Add new role assignment (UN seul rôle)
                if (formData.selectedRole) {
                    const { error: roleError } = await supabase
                        .from('role_assignments')
                        .insert([{
                            user_id: userId,
                            role_key: formData.selectedRole,
                            scope_type: 'global'
                        }])

                    if (roleError) throw roleError
                }

                // Attribuer les résidences sélectionnées
                if (formData.selectedResidences.length > 0) {
                    const residenceAssignments = formData.selectedResidences.map(residenceId => ({
                        user_id: userId,
                        role_key: formData.selectedRole,
                        scope_type: 'residence' as const,
                        scope_id: residenceId
                    }))

                    const { error: residenceError } = await supabase
                        .from('role_assignments')
                        .insert(residenceAssignments)

                    if (residenceError) throw residenceError

                    // Si c'est un propriétaire avec un intermédiaire, donner les mêmes accès à l'intermédiaire
                    if (isProprietaire && mandataryUserId) {
                        const mandataryAssignments = formData.selectedResidences.map(residenceId => ({
                            user_id: mandataryUserId,
                            role_key: 'intermediaire',
                            scope_type: 'residence' as const,
                            scope_id: residenceId
                        }))

                        await supabase
                            .from('role_assignments')
                            .insert(mandataryAssignments)

                        // Créer la relation de mandat
                        await supabase
                            .from('mandates')
                            .insert([{
                                user_id: userId, // Propriétaire
                                mandatary_user_id: mandataryUserId, // Intermédiaire
                                start_date: new Date().toISOString().split('T')[0]
                            }])
                    }
                }
            }

            onSuccess()
        } catch (error) {
            console.error('Error creating/updating user:', error)
            alert('Erreur lors de la création/modification de l\'utilisateur')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto">
                <div className="p-6">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                        {user ? 'Modifier l\'utilisateur' : 'Créer un nouvel utilisateur'}
                    </h3>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Email *
                            </label>
                            <input
                                type="email"
                                required
                                disabled={!!user}
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Prénom *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.firstName}
                                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nom *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.lastName}
                                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                />
                            </div>
                        </div>

                        {!user && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Mot de passe temporaire *
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="L'utilisateur pourra le changer"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Rôle *
                            </label>
                            <select
                                value={formData.selectedRole}
                                onChange={(e) => handleRoleChange(e.target.value)}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                            >
                                <option value="">Sélectionner un rôle</option>
                                {roles.map((role) => (
                                    <option key={role.key} value={role.key}>
                                        {role.label} {role.is_internal ? '(Interne)' : '(Externe)'}
                                    </option>
                                ))}
                            </select>
                            {selectedRoleData && (
                                <p className="mt-1 text-sm text-gray-500">
                                    Type: {selectedRoleData.is_internal ? 'Membre interne' : 'Utilisateur externe'}
                                </p>
                            )}
                        </div>

                        {/* Attribution de résidences (sauf pour admin) */}
                        {formData.selectedRole && formData.selectedRole !== 'admin' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    <Building className="inline mr-2" size={16} />
                                    Résidences à attribuer
                                </label>
                                <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-md p-3">
                                    {residences.length === 0 ? (
                                        <p className="text-sm text-gray-500">Aucune résidence disponible</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {residences.map((residence) => (
                                                <label key={residence.id} className="flex items-start">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.selectedResidences.includes(residence.id)}
                                                        onChange={(e) => handleResidenceChange(residence.id, e.target.checked)}
                                                        className="mt-1 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                                    />
                                                    <div className="ml-2">
                                                        <p className="text-sm font-medium text-gray-900">{residence.name}</p>
                                                        <p className="text-xs text-gray-600">
                                                            {residence.address}, {residence.postal_code} {residence.city}
                                                        </p>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <p className="mt-1 text-xs text-gray-500">
                                    {isProprietaire ? 'Résidences où ce propriétaire aura des lots' : 'Résidences auxquelles cet utilisateur aura accès'}
                                </p>
                            </div>
                        )}

                        {/* Intermédiaire pour propriétaires */}
                        {isProprietaire && !user && (
                            <div className="border-t pt-4">
                                <h4 className="text-md font-medium text-gray-900 mb-3">
                                    Intermédiaire (Optionnel)
                                </h4>
                                <p className="text-sm text-gray-600 mb-3">
                                    Créer automatiquement un compte pour l'intermédiaire de ce propriétaire
                                    (gestionnaire de patrimoine, comptable, etc.)
                                </p>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Nom complet de l'intermédiaire
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.mandataryName}
                                            onChange={(e) => setFormData({ ...formData, mandataryName: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                            placeholder="Ex: Jean Dupont"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Email de l'intermédiaire
                                        </label>
                                        <input
                                            type="email"
                                            value={formData.mandataryEmail}
                                            onChange={(e) => setFormData({ ...formData, mandataryEmail: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                            placeholder="jean.dupont@email.com"
                                        />
                                    </div>
                                </div>
                                <p className="mt-2 text-xs text-gray-500">
                                    L'intermédiaire aura accès aux mêmes résidences que le propriétaire et recevra
                                    un mot de passe temporaire par email.
                                </p>
                            </div>
                        )}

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
                                {loading ? 'Traitement...' : (user ? 'Modifier' : 'Créer')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
} 