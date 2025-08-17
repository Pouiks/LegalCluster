'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/app/supabaseClient'
import { Building, Home, Plus, X } from 'lucide-react'

interface Residence {
    id: number
    name: string
    address: string
    city: string
    postal_code: string
}

interface Lot {
    id: number
    number: string
    residence_id: number
    residence?: Residence
}

interface UserAssignment {
    id?: number
    user_id: string
    residence_id?: number
    lot_id?: number
    residence?: Residence
    lot?: Lot
}

interface UserAssignmentsProps {
    userId: string
    userRole: string
    onClose: () => void
}

export default function UserAssignments({ userId, userRole, onClose }: UserAssignmentsProps) {
    const [residences, setResidences] = useState<Residence[]>([])
    const [lots, setLots] = useState<Lot[]>([])
    const [assignments, setAssignments] = useState<UserAssignment[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedResidence, setSelectedResidence] = useState<number | null>(null)

    useEffect(() => {
        fetchData()
    }, [userId])

    const fetchData = async () => {
        try {
            // Fetch residences
            const { data: residencesData } = await supabase
                .from('residences')
                .select('*')
                .order('name')

            // Fetch lots
            const { data: lotsData } = await supabase
                .from('lots')
                .select('*, residences(*)')
                .order('number')

            // Fetch current assignments based on role
            let assignmentsData: any[] = []

            if (userRole === 'proprietaire') {
                // Propriétaires: ownerships
                const { data } = await supabase
                    .from('ownerships')
                    .select(`
                        id,
                        user_id,
                        lot_id,
                        lots(*, residences(*))
                    `)
                    .eq('user_id', userId)
                    .is('end_date', null) // Propriétés actuelles

                assignmentsData = data?.map(o => ({
                    id: o.id,
                    user_id: o.user_id,
                    lot_id: o.lot_id,
                    lot: o.lots
                })) || []
            } else {
                // Gestionnaires/Intermédiaires: role_assignments avec scope
                const { data } = await supabase
                    .from('role_assignments')
                    .select(`
                        id,
                        user_id,
                        scope_id,
                        scope_type,
                        residences(*),
                        lots(*, residences(*))
                    `)
                    .eq('user_id', userId)
                    .in('scope_type', ['residence', 'lot'])

                assignmentsData = data?.map(ra => ({
                    id: ra.id,
                    user_id: ra.user_id,
                    residence_id: ra.scope_type === 'residence' ? ra.scope_id : undefined,
                    lot_id: ra.scope_type === 'lot' ? ra.scope_id : undefined,
                    residence: ra.residences,
                    lot: ra.lots
                })) || []
            }

            setResidences(residencesData || [])
            setLots(lotsData || [])
            setAssignments(assignmentsData)
        } catch (error) {
            console.error('Error fetching data:', error)
        } finally {
            setLoading(false)
        }
    }

    const addResidenceAssignment = async (residenceId: number) => {
        try {
            if (userRole === 'proprietaire') return // Propriétaires n'ont pas d'assignations de résidence

            const { data, error } = await supabase
                .from('role_assignments')
                .insert([{
                    user_id: userId,
                    role_key: userRole,
                    scope_type: 'residence',
                    scope_id: residenceId
                }])
                .select('*, residences(*)')

            if (error) throw error

            if (data?.[0]) {
                const newAssignment = {
                    id: data[0].id,
                    user_id: data[0].user_id,
                    residence_id: residenceId,
                    residence: data[0].residences
                }
                setAssignments(prev => [...prev, newAssignment])
            }
        } catch (error) {
            console.error('Error adding residence assignment:', error)
        }
    }

    const addLotAssignment = async (lotId: number) => {
        try {
            if (userRole === 'proprietaire') {
                // Créer un ownership
                const { data, error } = await supabase
                    .from('ownerships')
                    .insert([{
                        user_id: userId,
                        lot_id: lotId,
                        start_date: new Date().toISOString().split('T')[0]
                    }])
                    .select('*, lots(*, residences(*))')

                if (error) throw error

                if (data?.[0]) {
                    const newAssignment = {
                        id: data[0].id,
                        user_id: data[0].user_id,
                        lot_id: lotId,
                        lot: data[0].lots
                    }
                    setAssignments(prev => [...prev, newAssignment])
                }
            } else {
                // Créer un role_assignment
                const { data, error } = await supabase
                    .from('role_assignments')
                    .insert([{
                        user_id: userId,
                        role_key: userRole,
                        scope_type: 'lot',
                        scope_id: lotId
                    }])
                    .select('*, lots(*, residences(*))')

                if (error) throw error

                if (data?.[0]) {
                    const newAssignment = {
                        id: data[0].id,
                        user_id: data[0].user_id,
                        lot_id: lotId,
                        lot: data[0].lots
                    }
                    setAssignments(prev => [...prev, newAssignment])
                }
            }
        } catch (error) {
            console.error('Error adding lot assignment:', error)
        }
    }

    const removeAssignment = async (assignment: UserAssignment) => {
        try {
            if (userRole === 'proprietaire' && assignment.lot_id) {
                // Terminer l'ownership
                const { error } = await supabase
                    .from('ownerships')
                    .update({ end_date: new Date().toISOString().split('T')[0] })
                    .eq('id', assignment.id)

                if (error) throw error
            } else {
                // Supprimer le role_assignment
                const { error } = await supabase
                    .from('role_assignments')
                    .delete()
                    .eq('id', assignment.id)

                if (error) throw error
            }

            setAssignments(prev => prev.filter(a => a.id !== assignment.id))
        } catch (error) {
            console.error('Error removing assignment:', error)
        }
    }

    const availableResidences = residences.filter(r =>
        !assignments.some(a => a.residence_id === r.id)
    )

    const availableLots = lots.filter(l =>
        !assignments.some(a => a.lot_id === l.id) &&
        (!selectedResidence || l.residence_id === selectedResidence)
    )

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-lg p-6">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-2 text-center">Chargement...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-screen overflow-y-auto">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-medium text-gray-900">
                            Gestion des accès - {userRole === 'proprietaire' ? 'Propriétés' : 'Invitations'}
                        </h3>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <X size={24} />
                        </button>
                    </div>

                    {/* Assignations actuelles */}
                    <div className="mb-8">
                        <h4 className="text-md font-medium text-gray-900 mb-4">
                            {userRole === 'proprietaire' ? 'Propriétés actuelles' : 'Accès actuels'}
                        </h4>

                        {assignments.length === 0 ? (
                            <p className="text-gray-500 text-sm">
                                {userRole === 'proprietaire'
                                    ? 'Aucune propriété assignée'
                                    : 'Aucun accès spécifique'
                                }
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {assignments.map((assignment) => (
                                    <div key={assignment.id} className="border rounded-lg p-4 bg-gray-50">
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-start space-x-3">
                                                {assignment.residence_id ? (
                                                    <Building className="text-blue-500 mt-1" size={20} />
                                                ) : (
                                                    <Home className="text-green-500 mt-1" size={20} />
                                                )}
                                                <div>
                                                    {assignment.residence && (
                                                        <div>
                                                            <p className="font-medium">{assignment.residence.name}</p>
                                                            <p className="text-sm text-gray-600">
                                                                {assignment.residence.address}, {assignment.residence.postal_code} {assignment.residence.city}
                                                            </p>
                                                        </div>
                                                    )}
                                                    {assignment.lot && (
                                                        <div>
                                                            <p className="font-medium">Lot {assignment.lot.number}</p>
                                                            <p className="text-sm text-gray-600">
                                                                {assignment.lot.residence?.name}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => removeAssignment(assignment)}
                                                className="text-red-500 hover:text-red-700"
                                                title="Retirer l'accès"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Ajouter des accès */}
                    <div>
                        <h4 className="text-md font-medium text-gray-900 mb-4">
                            {userRole === 'proprietaire' ? 'Ajouter des propriétés' : 'Ajouter des accès'}
                        </h4>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Résidences (sauf pour propriétaires) */}
                            {userRole !== 'proprietaire' && (
                                <div>
                                    <h5 className="font-medium text-gray-700 mb-3 flex items-center">
                                        <Building className="mr-2" size={18} />
                                        Résidences
                                    </h5>
                                    <div className="space-y-2 max-h-60 overflow-y-auto">
                                        {availableResidences.length === 0 ? (
                                            <p className="text-sm text-gray-500">Toutes les résidences sont déjà assignées</p>
                                        ) : (
                                            availableResidences.map((residence) => (
                                                <div key={residence.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-gray-50">
                                                    <div>
                                                        <p className="font-medium text-sm">{residence.name}</p>
                                                        <p className="text-xs text-gray-600">
                                                            {residence.postal_code} {residence.city}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => addResidenceAssignment(residence.id)}
                                                        className="text-primary-600 hover:text-primary-800"
                                                        title="Ajouter l'accès"
                                                    >
                                                        <Plus size={16} />
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Lots */}
                            <div>
                                <h5 className="font-medium text-gray-700 mb-3 flex items-center">
                                    <Home className="mr-2" size={18} />
                                    {userRole === 'proprietaire' ? 'Lots à posséder' : 'Lots'}
                                </h5>

                                {userRole !== 'proprietaire' && (
                                    <select
                                        value={selectedResidence || ''}
                                        onChange={(e) => setSelectedResidence(e.target.value ? Number(e.target.value) : null)}
                                        className="w-full mb-3 px-3 py-2 border border-gray-300 rounded-md text-sm"
                                    >
                                        <option value="">Toutes les résidences</option>
                                        {residences.map((residence) => (
                                            <option key={residence.id} value={residence.id}>
                                                {residence.name}
                                            </option>
                                        ))}
                                    </select>
                                )}

                                <div className="space-y-2 max-h-60 overflow-y-auto">
                                    {availableLots.length === 0 ? (
                                        <p className="text-sm text-gray-500">
                                            {selectedResidence
                                                ? 'Tous les lots de cette résidence sont assignés'
                                                : 'Tous les lots sont assignés'
                                            }
                                        </p>
                                    ) : (
                                        availableLots.map((lot) => (
                                            <div key={lot.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-gray-50">
                                                <div>
                                                    <p className="font-medium text-sm">Lot {lot.number}</p>
                                                    <p className="text-xs text-gray-600">
                                                        {lot.residence?.name}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => addLotAssignment(lot.id)}
                                                    className="text-primary-600 hover:text-primary-800"
                                                    title={userRole === 'proprietaire' ? 'Devenir propriétaire' : 'Ajouter l\'accès'}
                                                >
                                                    <Plus size={16} />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
} 