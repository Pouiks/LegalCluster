'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/app/supabaseClient'
import { Home, ArrowLeft, Users, Plus, Edit, X, Building, FileText, User, Folder, Upload, Download, MoreHorizontal, ChevronRight } from 'lucide-react'

interface Lot {
    id: number
    number: string
    type: string
    size_m2?: number
    residence_id: number
    residence?: {
        id: number
        name: string
        address: string
        city: string
        postal_code: string
    }
    current_owner?: {
        id: string
        full_name: string
        email: string
    }
    current_tenant?: {
        id: string
        full_name: string
        email: string
    }
}

interface User {
    id: string
    full_name: string
    email: string
    is_internal: boolean
    role_key?: string
}

interface DocumentFolder {
    id: number
    name: string
    parent_id?: number
    children?: DocumentFolder[]
}

interface Document {
    id: number
    title: string
    doc_type: string
    document_date?: string
    created_at: string
    storage_path?: string
    folder_id?: number
    uploaded_by: string
    profiles?: {
        full_name: string
    }
}

export default function LotDetailPage() {
    const params = useParams()
    const router = useRouter()
    const lotId = params.id as string

    const [lot, setLot] = useState<Lot | null>(null)
    const [loading, setLoading] = useState(true)
    const [showAssignOwner, setShowAssignOwner] = useState(false)
    const [showAssignTenant, setShowAssignTenant] = useState(false)
    const [activeTab, setActiveTab] = useState<'info' | 'documents' | 'users'>('info')
    const [documents, setDocuments] = useState<Document[]>([])
    const [availableUsers, setAvailableUsers] = useState<User[]>([])

    // États pour la gestion des documents
    const [folders, setFolders] = useState<DocumentFolder[]>([])
    const [selectedFolder, setSelectedFolder] = useState<number | null>(null)
    const [filteredDocuments, setFilteredDocuments] = useState<Document[]>([])

    // Types de documents
    const DOC_TYPES = [
        { value: 'owner_contract', label: 'Contrat de propriété' },
        { value: 'lease', label: 'Bail' },
        { value: 'rent_invoice', label: 'Facture de loyer' },
        { value: 'charge_invoice', label: 'Facture de charges' },
        { value: 'work_invoice', label: 'Facture de travaux' },
        { value: 'garbage_tax', label: 'Taxe ordures ménagères' },
        { value: 'diagnostic', label: 'Diagnostic' },
        { value: 'other', label: 'Autre' }
    ]

    // Dossiers par défaut (structure similaire à l'image)
    const defaultFolders: DocumentFolder[] = [
        {
            id: 1,
            name: 'Documents',
            children: [
                { id: 2, name: 'Diagnostic', parent_id: 1 },
                { id: 3, name: 'Factures loyers et charges', parent_id: 1 },
                { id: 4, name: 'Contrats', parent_id: 1 },
                { id: 5, name: 'Assurances', parent_id: 1 },
                { id: 6, name: 'Travaux', parent_id: 1 }
            ]
        }
    ]

    useEffect(() => {
        fetchLotData()
        // Initialiser avec les dossiers par défaut
        setFolders(defaultFolders)
    }, [lotId])

    const fetchLotData = async () => {
        try {
            // Requête simple pour le lot
            const { data: lotData, error: lotError } = await supabase
                .from('lots')
                .select('*')
                .eq('id', lotId)
                .single()

            if (lotError) throw lotError

            // Requête séparée pour la résidence
            const { data: residenceData } = await supabase
                .from('residences')
                .select('*')
                .eq('id', lotData.residence_id)
                .single()

            // Requête simple pour le propriétaire actuel
            const { data: ownershipData } = await supabase
                .from('ownerships')
                .select('user_id')
                .eq('lot_id', lotId)
                .is('end_date', null)
                .single()

            let current_owner = null
            if (ownershipData?.user_id) {
                const { data: ownerProfile } = await supabase
                    .from('profiles')
                    .select('id, full_name, email')
                    .eq('id', ownershipData.user_id)
                    .single()
                current_owner = ownerProfile
            }

            // Requête simple pour le locataire actuel
            const { data: tenancyData } = await supabase
                .from('tenancies')
                .select('user_id')
                .eq('lot_id', lotId)
                .is('end_date', null)
                .single()

            let current_tenant = null
            if (tenancyData?.user_id) {
                const { data: tenantProfile } = await supabase
                    .from('profiles')
                    .select('id, full_name, email')
                    .eq('id', tenancyData.user_id)
                    .single()
                current_tenant = tenantProfile
            }

            const transformedLot = {
                ...lotData,
                residence: residenceData,
                current_owner,
                current_tenant
            }

            setLot(transformedLot)
        } catch (error) {
            console.error('Error fetching lot data:', error)
        } finally {
            setLoading(false)
        }
    }

    const fetchDocuments = async () => {
        try {
            const { data: documentsData } = await supabase
                .from('documents')
                .select(`
                    id,
                    title,
                    doc_type,
                    document_date,
                    created_at,
                    storage_path,
                    folder_id,
                    uploaded_by,
                    profiles!uploaded_by(full_name)
                `)
                .eq('lot_id', lotId)
                .order('created_at', { ascending: false })

            setDocuments(documentsData || [])
            setFilteredDocuments(documentsData || [])
        } catch (error) {
            console.error('Error fetching documents:', error)
        }
    }

    useEffect(() => {
        if (activeTab === 'documents') {
            fetchDocuments()
        }
    }, [activeTab, lotId])

    // Filtrer les documents par dossier sélectionné
    useEffect(() => {
        if (selectedFolder === null) {
            setFilteredDocuments(documents)
        } else {
            setFilteredDocuments(documents.filter(doc => doc.folder_id === selectedFolder))
        }
    }, [documents, selectedFolder])

    // Composant d'affichage des documents (style Google Drive)
    const DocumentsTab = () => (
        <div className="h-[600px] flex border border-gray-200 rounded-lg overflow-hidden bg-white">
            {/* Sidebar avec arborescence */}
            <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
                {/* Header sidebar */}
                <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-gray-900">Lot {lot?.number}</h3>
                        <span className="text-xs text-gray-500">Appartement {lot?.type}</span>
                    </div>
                </div>

                {/* Navigation dossiers */}
                <div className="flex-1 p-2">
                    <button
                        onClick={() => setSelectedFolder(null)}
                        className={`w-full text-left px-3 py-2 rounded text-sm flex items-center ${selectedFolder === null
                            ? 'bg-blue-100 text-blue-700'
                            : 'text-gray-700 hover:bg-gray-100'
                            }`}
                    >
                        <Folder className="h-4 w-4 mr-2" />
                        Tous les documents
                        <span className="ml-auto text-xs text-gray-500">
                            {documents.length}
                        </span>
                    </button>

                    <div className="mt-2 space-y-1">
                        {defaultFolders[0]?.children?.map((folder) => {
                            const folderDocCount = documents.filter(doc => doc.folder_id === folder.id).length
                            return (
                                <button
                                    key={folder.id}
                                    onClick={() => setSelectedFolder(folder.id)}
                                    className={`w-full text-left px-3 py-2 rounded text-sm flex items-center ${selectedFolder === folder.id
                                        ? 'bg-blue-100 text-blue-700'
                                        : 'text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    <Folder className="h-4 w-4 mr-2" />
                                    {folder.name}
                                    <span className="ml-auto text-xs text-gray-500">
                                        {folderDocCount}
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </div>

                {/* Actions en bas */}
                <div className="p-2 border-t border-gray-200">
                    <button className="w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded flex items-center">
                        <Plus className="h-4 w-4 mr-2" />
                        Nouveau dossier
                    </button>
                </div>
            </div>

            {/* Zone principale */}
            <div className="flex-1 flex flex-col">
                {/* Header avec breadcrumb et actions */}
                <div className="px-6 py-4 border-b border-gray-200 bg-white">
                    <div className="flex items-center justify-between">
                        {/* Breadcrumb */}
                        <div className="flex items-center text-sm text-gray-600">
                            <span>Documents</span>
                            {selectedFolder && (
                                <>
                                    <ChevronRight className="h-4 w-4 mx-1" />
                                    <span className="text-gray-900">
                                        {defaultFolders[0]?.children?.find(f => f.id === selectedFolder)?.name}
                                    </span>
                                </>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center space-x-2">
                            <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center">
                                <Upload className="h-4 w-4 mr-1" />
                                Charger
                            </button>
                            <button className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center">
                                <Plus className="h-4 w-4 mr-1" />
                                Nouveau
                            </button>
                        </div>
                    </div>
                </div>

                {/* Grille des documents */}
                <div className="flex-1 overflow-auto">
                    {filteredDocuments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-gray-500">
                            <FileText className="h-12 w-12 text-gray-300 mb-4" />
                            <p className="text-lg font-medium">
                                {selectedFolder === null
                                    ? 'Aucun document'
                                    : 'Ce dossier est vide'
                                }
                            </p>
                            <p className="text-sm mt-1">
                                {selectedFolder === null
                                    ? 'Ajoutez des documents pour commencer'
                                    : 'Glissez-déposez des fichiers ici ou cliquez sur Charger'
                                }
                            </p>
                        </div>
                    ) : (
                        <table className="min-w-full">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Nom
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Description
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Dernière Modification
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Modifié par
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredDocuments.map((doc) => (
                                    <tr key={doc.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <FileText className="h-5 w-5 text-blue-500 mr-3" />
                                                <div>
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {doc.title}
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {DOC_TYPES.find(t => t.value === doc.doc_type)?.label || doc.doc_type}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-900">
                                                Document {doc.doc_type}
                                            </div>
                                            <div className="text-xs text-gray-500">
                                                {doc.document_date ? `Date: ${new Date(doc.document_date).toLocaleDateString()}` : 'Aucune date'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {new Date(doc.created_at).toLocaleDateString('fr-FR', {
                                                day: '2-digit',
                                                month: '2-digit',
                                                year: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                            })}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {doc.profiles?.full_name || 'Inconnu'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center space-x-2">
                                                <button className="text-blue-600 hover:text-blue-900 p-1">
                                                    <Download className="h-4 w-4" />
                                                </button>
                                                <button className="text-gray-400 hover:text-gray-600 p-1">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    )

    // Composant Gestion des accès
    const UsersTab = () => (
        <div className="space-y-6">
            {/* Propriétaire actuel */}
            <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-medium">Propriétaire</h3>
                    {lot?.current_owner ? (
                        <button
                            onClick={() => setShowAssignOwner(true)}
                            className="text-blue-600 hover:text-blue-900"
                        >
                            Changer le propriétaire
                        </button>
                    ) : (
                        <button
                            onClick={() => setShowAssignOwner(true)}
                            className="btn btn-primary"
                        >
                            Assigner un propriétaire
                        </button>
                    )}
                </div>

                {lot?.current_owner ? (
                    <div className="flex items-center">
                        <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                            <User className="h-5 w-5 text-green-600" />
                        </div>
                        <div className="ml-3">
                            <p className="text-sm font-medium text-gray-900">
                                {lot.current_owner.full_name}
                            </p>
                            <p className="text-sm text-gray-500">
                                {lot.current_owner.email}
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="text-gray-500">Aucun propriétaire assigné</p>
                )}
            </div>

            {/* Locataire actuel */}
            <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-medium">Locataire</h3>
                    {lot?.current_tenant ? (
                        <button
                            onClick={() => setShowAssignTenant(true)}
                            className="text-blue-600 hover:text-blue-900"
                        >
                            Changer le locataire
                        </button>
                    ) : (
                        <button
                            onClick={() => setShowAssignTenant(true)}
                            className="btn btn-primary"
                        >
                            Assigner un locataire
                        </button>
                    )}
                </div>

                {lot?.current_tenant ? (
                    <div className="flex items-center">
                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <User className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="ml-3">
                            <p className="text-sm font-medium text-gray-900">
                                {lot.current_tenant.full_name}
                            </p>
                            <p className="text-sm text-gray-500">
                                {lot.current_tenant.email}
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="text-gray-500">Aucun locataire assigné</p>
                )}
            </div>

            {/* Intermédiaires/Gestionnaires */}
            <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-medium">Gestionnaires/Intermédiaires</h3>
                    <button className="btn btn-primary">
                        <Plus className="h-4 w-4 mr-2" />
                        Ajouter un gestionnaire
                    </button>
                </div>
                <p className="text-gray-500">Fonctionnalité à venir</p>
            </div>
        </div>
    )

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        )
    }

    if (!lot) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500">Lot non trouvé</p>
                <button
                    onClick={() => router.back()}
                    className="mt-4 btn-primary"
                >
                    Retour
                </button>
            </div>
        )
    }

    return (
        <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <button
                        onClick={() => router.back()}
                        className="text-gray-600 hover:text-gray-900"
                    >
                        <ArrowLeft size={24} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                            <Home className="mr-3" size={32} />
                            Lot {lot.number}
                        </h1>
                        <p className="text-gray-600 mt-1">
                            <Building className="inline mr-1" size={16} />
                            {lot.residence?.name} - {lot.type}
                            {lot.size_m2 && ` • ${lot.size_m2}m²`}
                        </p>
                    </div>
                </div>
            </div>

            {/* Navigation par onglets */}
            <div className="border-b border-gray-200 mb-6">
                <nav className="flex space-x-8" aria-label="Tabs">
                    <button
                        onClick={() => setActiveTab('info')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'info'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                    >
                        Informations
                    </button>
                    <button
                        onClick={() => setActiveTab('documents')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'documents'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                    >
                        Documents
                    </button>
                    <button
                        onClick={() => setActiveTab('users')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'users'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                    >
                        Gestion des accès
                    </button>
                </nav>
            </div>

            {/* Contenu selon l'onglet actif */}
            {activeTab === 'info' && (
                // Contenu existant des informations du lot
                <div className="card p-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Informations du lot</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Résidence</p>
                            <p className="mt-1 text-lg text-gray-900">{lot.residence?.name}</p>
                            <p className="text-sm text-gray-600">
                                {lot.residence?.address}, {lot.residence?.postal_code} {lot.residence?.city}
                            </p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Détails</p>
                            <p className="mt-1 text-lg text-gray-900">
                                {lot.type} {lot.size_m2 && `• ${lot.size_m2}m²`}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'documents' && <DocumentsTab />}

            {activeTab === 'users' && <UsersTab />}

            {/* Modals */}
            {showAssignOwner && (
                <AssignUserModal
                    title="Attribuer un propriétaire"
                    lotId={lot.id}
                    type="owner"
                    onClose={() => setShowAssignOwner(false)}
                    onSuccess={() => {
                        setShowAssignOwner(false)
                        fetchLotData()
                    }}
                />
            )}

            {showAssignTenant && (
                <AssignUserModal
                    title="Attribuer un locataire"
                    lotId={lot.id}
                    type="tenant"
                    onClose={() => setShowAssignTenant(false)}
                    onSuccess={() => {
                        setShowAssignTenant(false)
                        fetchLotData()
                    }}
                />
            )}
        </div>
    )
}

// Modal pour attribuer un utilisateur (propriétaire ou locataire)
function AssignUserModal({
    title,
    lotId,
    type,
    onClose,
    onSuccess
}: {
    title: string
    lotId: number
    type: 'owner' | 'tenant'
    onClose: () => void
    onSuccess: () => void
}) {
    const [users, setUsers] = useState<User[]>([])
    const [selectedUser, setSelectedUser] = useState<string>('')
    const [loading, setLoading] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')

    useEffect(() => {
        fetchAvailableUsers()
    }, [])

    const fetchAvailableUsers = async () => {
        try {
            // Requête simple pour les profils
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, email, is_internal')
                .eq('is_internal', false)
                .order('full_name')

            // Requête séparée pour les rôles
            const { data: roleAssignments } = await supabase
                .from('role_assignments')
                .select('user_id, role_key')

            const transformedUsers = (profiles || []).map(profile => {
                const userRole = roleAssignments?.find(ra => ra.user_id === profile.id)
                return {
                    ...profile,
                    role_key: userRole?.role_key || null
                }
            })

            // Filtrer selon le type
            const filteredUsers = transformedUsers.filter(user => {
                if (type === 'owner') {
                    return user.role_key === 'proprietaire'
                } else {
                    // Pour les locataires, accepter tous les externes
                    return true
                }
            })

            setUsers(filteredUsers)
        } catch (error) {
            console.error('Error fetching users:', error)
        }
    }

    const handleAssign = async () => {
        if (!selectedUser) return

        setLoading(true)
        try {
            if (type === 'owner') {
                // Créer un ownership
                const { error } = await supabase
                    .from('ownerships')
                    .insert([{
                        user_id: selectedUser,
                        lot_id: lotId,
                        start_date: new Date().toISOString().split('T')[0]
                    }])

                if (error) throw error
            } else {
                // Créer une tenancy
                const { error } = await supabase
                    .from('tenancies')
                    .insert([{
                        user_id: selectedUser,
                        lot_id: lotId,
                        start_date: new Date().toISOString().split('T')[0]
                    }])

                if (error) throw error
            }

            onSuccess()
        } catch (error) {
            console.error('Error assigning user:', error)
            alert('Erreur lors de l\'attribution')
        } finally {
            setLoading(false)
        }
    }

    const filteredUsers = users.filter(user =>
        user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
    )

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-medium text-gray-900">{title}</h3>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <X size={24} />
                        </button>
                    </div>

                    <div className="mb-4">
                        <input
                            type="text"
                            placeholder="Rechercher un utilisateur..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                    </div>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Sélectionner un utilisateur
                        </label>
                        <select
                            value={selectedUser}
                            onChange={(e) => setSelectedUser(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                            <option value="">Choisir...</option>
                            {filteredUsers.map((user) => (
                                <option key={user.id} value={user.id}>
                                    {user.full_name} ({user.email})
                                </option>
                            ))}
                        </select>
                    </div>

                    {filteredUsers.length === 0 && (
                        <p className="text-sm text-gray-500 mb-4">
                            {type === 'owner'
                                ? 'Aucun propriétaire disponible. Créez d\'abord un utilisateur avec le rôle "Propriétaire".'
                                : 'Aucun utilisateur disponible.'
                            }
                        </p>
                    )}

                    <div className="flex justify-end space-x-3">
                        <button
                            onClick={onClose}
                            className="btn-secondary"
                        >
                            Annuler
                        </button>
                        <button
                            onClick={handleAssign}
                            disabled={loading || !selectedUser}
                            className="btn-primary disabled:opacity-50"
                        >
                            {loading ? 'Attribution...' : 'Attribuer'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}