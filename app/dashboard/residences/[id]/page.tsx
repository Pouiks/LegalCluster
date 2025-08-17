'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/app/supabaseClient'
import { Building, ArrowLeft, Home, Users, Plus } from 'lucide-react'

interface Residence {
    id: number
    name: string
    address: string
    city: string
    postal_code: string
    country?: string
    description?: string
    total_lots?: number
}

interface Lot {
    id: number
    number: string
    type: string
    size_m2?: number
    residence_id: number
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

export default function ResidenceDetailPage() {
    const params = useParams()
    const router = useRouter()
    const residenceId = params.id as string

    const [residence, setResidence] = useState<Residence | null>(null)
    const [lots, setLots] = useState<Lot[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchResidenceData()
    }, [residenceId])

    const fetchResidenceData = async () => {
        try {
            // Requête pour la résidence
            const { data: residenceData, error: residenceError } = await supabase
                .from('residences')
                .select('*')
                .eq('id', residenceId)
                .single()

            if (residenceError) throw residenceError

            // Requête pour les lots (simple, sans relations)
            const { data: lotsData, error: lotsError } = await supabase
                .from('lots')
                .select('*')
                .eq('residence_id', residenceId)
                .order('number')

            if (lotsError) throw lotsError

            // Optimisation : requêtes groupées au lieu de requêtes individuelles
            const lotIds = (lotsData || []).map(lot => lot.id)

            // Une seule requête pour tous les propriétaires
            const { data: ownerships } = await supabase
                .from('ownerships')
                .select('lot_id, user_id, profiles!inner(id, full_name, email)')
                .in('lot_id', lotIds)
                .is('end_date', null)

            // Une seule requête pour tous les locataires
            const { data: tenancies } = await supabase
                .from('tenancies')
                .select('lot_id, user_id, profiles!inner(id, full_name, email)')
                .in('lot_id', lotIds)
                .is('end_date', null)

            // Assembler les données
            const transformedLots = (lotsData || []).map(lot => {
                const ownership = ownerships?.find(o => o.lot_id === lot.id)
                const tenancy = tenancies?.find(t => t.lot_id === lot.id)

                return {
                    ...lot,
                    current_owner: ownership?.profiles || null,
                    current_tenant: tenancy?.profiles || null
                }
            })

            setResidence(residenceData)
            setLots(transformedLots)
        } catch (error) {
            console.error('Error fetching residence data:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        )
    }

    if (!residence) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500">Résidence non trouvée</p>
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
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-4">
                    <button
                        onClick={() => router.back()}
                        className="text-gray-600 hover:text-gray-900"
                    >
                        <ArrowLeft size={24} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                            <Building className="mr-3" size={32} />
                            {residence.name}
                        </h1>
                        <p className="text-gray-600 mt-1">
                            {residence.address}, {residence.postal_code} {residence.city}
                        </p>
                    </div>
                </div>
                <button className="btn-primary">
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter un lot
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white p-6 rounded-lg shadow">
                    <div className="flex items-center">
                        <div className="p-2 bg-blue-100 rounded-lg">
                            <Home className="h-6 w-6 text-blue-600" />
                        </div>
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Total des lots</p>
                            <p className="text-2xl font-bold text-gray-900">{lots.length}</p>
                        </div>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <div className="flex items-center">
                        <div className="p-2 bg-green-100 rounded-lg">
                            <Users className="h-6 w-6 text-green-600" />
                        </div>
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Lots occupés</p>
                            <p className="text-2xl font-bold text-gray-900">
                                {lots.filter(lot => lot.current_tenant).length}
                            </p>
                        </div>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <div className="flex items-center">
                        <div className="p-2 bg-yellow-100 rounded-lg">
                            <Home className="h-6 w-6 text-yellow-600" />
                        </div>
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Lots disponibles</p>
                            <p className="text-2xl font-bold text-gray-900">
                                {lots.filter(lot => !lot.current_tenant).length}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Liste des lots */}
            <div className="bg-white rounded-lg shadow">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-medium text-gray-900">Lots de la résidence</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Lot
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Type
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Propriétaire
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Locataire
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Statut
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {lots.map((lot) => (
                                <tr key={lot.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">
                                            Lot {lot.number}
                                        </div>
                                        {lot.size_m2 && (
                                            <div className="text-sm text-gray-500">
                                                {lot.size_m2}m²
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                                            {lot.type}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {lot.current_owner ? (
                                            <div>
                                                <div className="text-sm font-medium text-gray-900">
                                                    {lot.current_owner.full_name}
                                                </div>
                                                <div className="text-sm text-gray-500">
                                                    {lot.current_owner.email}
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-sm text-gray-500">Non assigné</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {lot.current_tenant ? (
                                            <div>
                                                <div className="text-sm font-medium text-gray-900">
                                                    {lot.current_tenant.full_name}
                                                </div>
                                                <div className="text-sm text-gray-500">
                                                    {lot.current_tenant.email}
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-sm text-gray-500">Libre</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${lot.current_tenant
                                                ? 'bg-green-100 text-green-800'
                                                : 'bg-yellow-100 text-yellow-800'
                                            }`}>
                                            {lot.current_tenant ? 'Occupé' : 'Disponible'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <button
                                            onClick={() => router.push(`/dashboard/lots/${lot.id}`)}
                                            className="text-blue-600 hover:text-blue-900"
                                        >
                                            Gérer
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}