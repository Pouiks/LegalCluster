'use client'

import { useEffect, useState } from 'react'
import { Building2, FileText, Users, AlertCircle } from 'lucide-react'
import { supabase } from '@/app/supabaseClient'

interface DashboardStats {
    residences: number
    lots: number
    documents: number
    users: number
}

export default function DashboardPage() {
    const [stats, setStats] = useState<DashboardStats>({ residences: 0, lots: 0, documents: 0, users: 0 })
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const [residencesRes, lotsRes, documentsRes, usersRes] = await Promise.all([
                    supabase.from('residences').select('id', { count: 'exact', head: true }),
                    supabase.from('lots').select('id', { count: 'exact', head: true }),
                    supabase.from('documents').select('id', { count: 'exact', head: true }),
                    supabase.from('profiles').select('id', { count: 'exact', head: true })
                ])

                setStats({
                    residences: residencesRes.count || 0,
                    lots: lotsRes.count || 0,
                    documents: documentsRes.count || 0,
                    users: usersRes.count || 0
                })
            } catch (error) {
                console.error('Error fetching stats:', error)
            } finally {
                setLoading(false)
            }
        }

        fetchStats()
    }, [])

    const statCards = [
        {
            name: 'Résidences',
            value: stats.residences,
            icon: Building2,
            color: 'text-blue-600',
            bgColor: 'bg-blue-50',
        },
        {
            name: 'Lots',
            value: stats.lots,
            icon: Building2,
            color: 'text-green-600',
            bgColor: 'bg-green-50',
        },
        {
            name: 'Documents',
            value: stats.documents,
            icon: FileText,
            color: 'text-purple-600',
            bgColor: 'bg-purple-50',
        },
        {
            name: 'Utilisateurs',
            value: stats.users,
            icon: Users,
            color: 'text-orange-600',
            bgColor: 'bg-orange-50',
        },
    ]

    return (
        <div className="p-6">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">Tableau de bord</h1>
                <p className="text-gray-600">Vue d'ensemble de votre plateforme documentaire</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {statCards.map((card) => {
                    const Icon = card.icon
                    return (
                        <div key={card.name} className="card">
                            <div className="flex items-center">
                                <div className={`flex-shrink-0 p-3 rounded-lg ${card.bgColor}`}>
                                    <Icon className={`h-6 w-6 ${card.color}`} />
                                </div>
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">{card.name}</p>
                                    <p className="text-2xl font-semibold text-gray-900">
                                        {loading ? '...' : card.value.toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Actions rapides</h3>
                    <div className="space-y-3">
                        <a
                            href="/dashboard/residences"
                            className="block p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <div className="flex items-center">
                                <Building2 className="h-5 w-5 text-gray-400 mr-3" />
                                <span className="font-medium">Gérer les résidences</span>
                            </div>
                        </a>
                        <a
                            href="/dashboard/documents"
                            className="block p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <div className="flex items-center">
                                <FileText className="h-5 w-5 text-gray-400 mr-3" />
                                <span className="font-medium">Parcourir les documents</span>
                            </div>
                        </a>
                        <a
                            href="/dashboard/users"
                            className="block p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <div className="flex items-center">
                                <Users className="h-5 w-5 text-gray-400 mr-3" />
                                <span className="font-medium">Gérer les utilisateurs</span>
                            </div>
                        </a>
                    </div>
                </div>

                <div className="card">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Informations importantes</h3>
                    <div className="space-y-3">
                        <div className="flex items-start p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <AlertCircle className="h-5 w-5 text-yellow-600 mr-3 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className="text-sm font-medium text-yellow-800">Configuration requise</p>
                                <p className="text-sm text-yellow-700 mt-1">
                                    N'oubliez pas de configurer les policies Storage dans le dashboard Supabase pour activer l'upload de documents.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
} 