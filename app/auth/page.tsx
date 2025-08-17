'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Auth } from '@supabase/auth-ui-react'
import { ThemeSupa } from '@supabase/auth-ui-shared'
import { supabase } from '@/app/supabaseClient'

export default function AuthPage() {
    const router = useRouter()

    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (session) {
                router.push('/dashboard')
            }
        })

        return () => subscription.unsubscribe()
    }, [router])

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="text-center">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">LegalCluster</h1>
                    <p className="text-gray-600">Gestion Documentaire Immobilier</p>
                </div>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                    <Auth
                        supabaseClient={supabase}
                        appearance={{
                            theme: ThemeSupa,
                            variables: {
                                default: {
                                    colors: {
                                        brand: '#2563eb',
                                        brandAccent: '#1d4ed8',
                                    },
                                },
                            },
                        }}
                        localization={{
                            variables: {
                                sign_in: {
                                    email_label: 'Adresse e-mail',
                                    password_label: 'Mot de passe',
                                    button_label: 'Se connecter',
                                    loading_button_label: 'Connexion en cours...',
                                    link_text: 'Vous avez déjà un compte ? Connectez-vous',
                                },
                                sign_up: {
                                    email_label: 'Adresse e-mail',
                                    password_label: 'Mot de passe',
                                    button_label: 'S\'inscrire',
                                    loading_button_label: 'Inscription en cours...',
                                    link_text: 'Vous n\'avez pas de compte ? Inscrivez-vous',
                                },
                            },
                        }}
                        providers={[]}
                    />
                </div>
            </div>
        </div>
    )
} 