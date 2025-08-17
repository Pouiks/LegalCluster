'use client'

import { useEffect, useState } from 'react'
import { Plus, Search, Edit, Trash2, Building2, MapPin } from 'lucide-react'
import { supabase } from '@/app/supabaseClient'

interface Residence {
    id: number
    name: string
    address: string
    city: string
    postal_code: string
    created_at: string
    lots_count?: number
}

interface CreateResidenceModal {
    isOpen: boolean
    residence?: Residence
}

export default function ResidencesPage() {
    const [residences, setResidences] = useState<Residence[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [modal, setModal] = useState<CreateResidenceModal>({ isOpen: false })

    useEffect(() => {
        fetchResidences()
    }, [])

    const fetchResidences = async () => {
        try {
            const { data: residences, error } = await supabase
                .from('residences')
                .select(`
          id,
          name,
          address,
          city,
          postal_code,
          created_at
        `)
                .order('created_at', { ascending: false })

            if (error) throw error

            // Get lots count for each residence
            const residencesWithCounts = await Promise.all(
                (residences || []).map(async (residence) => {
                    const { count } = await supabase
                        .from('lots')
                        .select('id', { count: 'exact', head: true })
                        .eq('residence_id', residence.id)

                    return {
                        ...residence,
                        lots_count: count || 0
                    }
                })
            )

            setResidences(residencesWithCounts)
        } catch (error) {
            console.error('Error fetching residences:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredResidences = residences.filter(residence =>
        residence.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        residence.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        residence.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        residence.postal_code?.includes(searchTerm)
    )

    const deleteResidence = async (id: number) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette résidence ? Tous les lots associés seront également supprimés.')) {
            return
        }

        try {
            const { error } = await supabase
                .from('residences')
                .delete()
                .eq('id', id)

            if (error) throw error
            await fetchResidences()
        } catch (error) {
            console.error('Error deleting residence:', error)
            alert('Erreur lors de la suppression de la résidence')
        }
    }

    return (
        <div className="p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Gestion des résidences</h1>
                    <p className="text-gray-600">Créer et gérer les résidences et leurs lots</p>
                </div>
                <button
                    onClick={() => setModal({ isOpen: true })}
                    className="btn-primary flex items-center"
                >
                    <Plus size={20} className="mr-2" />
                    Nouvelle résidence
                </button>
            </div>

            {/* Search */}
            <div className="mb-6">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Rechercher par nom, adresse, ville ou code postal..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                </div>
            </div>

            {/* Residences Grid */}
            {loading ? (
                <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Chargement des résidences...</p>
                </div>
            ) : filteredResidences.length === 0 ? (
                <div className="text-center py-12">
                    <Building2 className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Aucune résidence</h3>
                    <p className="text-gray-600 mb-4">Commencez par créer votre première résidence</p>
                    <button
                        onClick={() => setModal({ isOpen: true })}
                        className="btn-primary"
                    >
                        Créer une résidence
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredResidences.map((residence) => (
                        <div key={residence.id} className="card hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex-1">
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                                        {residence.name}
                                    </h3>
                                    <div className="flex items-start text-sm text-gray-600 mb-2">
                                        <MapPin size={16} className="mr-1 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <div>{residence.address}</div>
                                            <div>{residence.postal_code} {residence.city}</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex space-x-1">
                                    <button
                                        onClick={() => setModal({ isOpen: true, residence })}
                                        className="p-1 text-gray-400 hover:text-primary-600"
                                        title="Modifier"
                                    >
                                        <Edit size={16} />
                                    </button>
                                    <button
                                        onClick={() => deleteResidence(residence.id)}
                                        className="p-1 text-gray-400 hover:text-red-600"
                                        title="Supprimer"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                                <div className="flex items-center text-sm text-gray-600">
                                    <Building2 size={16} className="mr-1" />
                                    {residence.lots_count} lot{residence.lots_count !== 1 ? 's' : ''}
                                </div>
                                <button
                                    onClick={() => window.location.href = `/dashboard/residences/${residence.id}`}
                                    className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                                >
                                    Voir les détails →
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create/Edit Residence Modal */}
            {modal.isOpen && (
                <CreateResidenceModal
                    residence={modal.residence}
                    onClose={() => setModal({ isOpen: false })}
                    onSuccess={() => {
                        setModal({ isOpen: false })
                        fetchResidences()
                    }}
                />
            )}
        </div>
    )
}

// Modal Component for Create/Edit Residence
function CreateResidenceModal({
    residence,
    onClose,
    onSuccess
}: {
    residence?: Residence
    onClose: () => void
    onSuccess: () => void
}) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        name: residence?.name || '',
        address: residence?.address || '',
        city: residence?.city || '',
        postal_code: residence?.postal_code || ''
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            if (residence) {
                // Update existing residence
                const { error } = await supabase
                    .from('residences')
                    .update(formData)
                    .eq('id', residence.id)

                if (error) throw error
            } else {
                // Create new residence
                const { error } = await supabase
                    .from('residences')
                    .insert([formData])

                if (error) throw error
            }

            onSuccess()
        } catch (error) {
            console.error('Error creating/updating residence:', error)
            alert('Erreur lors de la création/modification de la résidence')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
                <div className="p-6">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                        {residence ? 'Modifier la résidence' : 'Créer une nouvelle résidence'}
                    </h3>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Nom de la résidence *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                placeholder="Résidence Archamps"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Adresse *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                placeholder="rue de la boétie"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Code postal *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.postal_code}
                                    onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="65880"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Ville *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.city}
                                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="Archamps"
                                />
                            </div>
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
                                {loading ? 'Traitement...' : (residence ? 'Modifier' : 'Créer')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
} 