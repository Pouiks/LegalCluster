'use client'

import { useState } from 'react'
import { supabase } from '@/app/supabaseClient'

interface UserOnboardingProps {
    userId: string
    email: string
    onComplete: () => void
}

export default function UserOnboarding({ userId, email, onComplete }: UserOnboardingProps) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
    })

    const handleComplete = async () => {
        setLoading(true)
        try {
            // Check if this is one of the first 3 users (bootstrap admins)
            const { count } = await supabase
                .from('profiles')
                .select('id', { count: 'exact', head: true })

            const isBootstrapAdmin = (count || 0) < 3

            // Update profile
            await supabase
                .from('profiles')
                .update({
                    full_name: `${formData.firstName} ${formData.lastName}`.trim() || email,
                    is_internal: isBootstrapAdmin // First 3 users are automatically internal
                })
                .eq('id', userId)

            // If bootstrap admin, assign admin role
            if (isBootstrapAdmin) {
                await supabase
                    .from('role_assignments')
                    .insert([{
                        user_id: userId,
                        role_key: 'admin',
                        scope_type: 'global'
                    }])
            }

            onComplete()
        } catch (error) {
            console.error('Erreur lors de la configuration:', error)
            alert('Erreur lors de la configuration du profil')
        } finally {
            setLoading(false)
        }
    }

    const isBootstrapAdmin = true // We'll check this properly in handleComplete

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Finalisation du profil</h2>

                <div className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Prénom *
                        </label>
                        <input
                            type="text"
                            value={formData.firstName}
                            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                            placeholder="Votre prénom"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Nom *
                        </label>
                        <input
                            type="text"
                            value={formData.lastName}
                            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                            placeholder="Votre nom"
                        />
                    </div>

                    <div className="p-4 bg-blue-50 border border-blue-200 rounded-md">
                        <p className="text-sm text-blue-800">
                            <strong>🎉 Compte administrateur</strong><br />
                            Vous êtes l'un des premiers utilisateurs et recevez automatiquement les droits d'administration.
                        </p>
                    </div>

                    <button
                        onClick={handleComplete}
                        disabled={loading || !formData.firstName.trim() || !formData.lastName.trim()}
                        className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Configuration...' : 'Finaliser mon profil'}
                    </button>
                </div>
            </div>
        </div>
    )
} 