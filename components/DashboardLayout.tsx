'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/app/supabaseClient'
import Sidebar from './Sidebar'
import UserOnboarding from './UserOnboarding'

interface DashboardLayoutProps {
    children: React.ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
    const [user, setUser] = useState<any>(null)
    const [userProfile, setUserProfile] = useState<any>(null)
    const [isInternal, setIsInternal] = useState(false)
    const [needsOnboarding, setNeedsOnboarding] = useState(false)
    const [loading, setLoading] = useState(true)
    const router = useRouter()

    const fetchProfile = async (userId: string) => {
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single()

        if (error && error.code !== 'PGRST116') {
            console.error('Error fetching profile:', error)
            return null
        }

        return profile
    }

    useEffect(() => {
        const getProfile = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession()

                if (!session) {
                    router.push('/auth')
                    return
                }

                setUser(session.user)

                // Get user profile
                let profile = await fetchProfile(session.user.id)

                if (profile) {
                    setUserProfile(profile)
                    setIsInternal(profile.is_internal)

                    // Check if profile is complete
                    if (!profile.full_name || profile.full_name === session.user.email) {
                        setNeedsOnboarding(true)
                    }
                } else {
                    // Create basic profile and trigger onboarding
                    const { data: newProfile, error: createError } = await supabase
                        .from('profiles')
                        .insert([{
                            id: session.user.id,
                            email: session.user.email,
                            full_name: session.user.user_metadata?.full_name || session.user.email,
                            is_internal: false
                        }])
                        .select()
                        .single()

                    if (createError) {
                        console.error('Error creating profile:', createError)
                    } else {
                        setUserProfile(newProfile)
                        setIsInternal(false)
                        setNeedsOnboarding(true)
                    }
                }
            } catch (error) {
                console.error('Error:', error)
                router.push('/auth')
            } finally {
                setLoading(false)
            }
        }

        getProfile()

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_OUT' || !session) {
                router.push('/auth')
            }
        })

        return () => subscription.unsubscribe()
    }, [router])

    const handleOnboardingComplete = async () => {
        if (user) {
            // Refresh profile after onboarding
            const profile = await fetchProfile(user.id)
            if (profile) {
                setUserProfile(profile)
                setIsInternal(profile.is_internal)
            }
            setNeedsOnboarding(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Chargement...</p>
                </div>
            </div>
        )
    }

    if (needsOnboarding && user) {
        return (
            <UserOnboarding
                userId={user.id}
                email={user.email}
                onComplete={handleOnboardingComplete}
            />
        )
    }

    return (
        <div className="h-screen flex bg-gray-50">
            <Sidebar userProfile={userProfile} isInternal={isInternal} />
            <div className="flex-1 flex flex-col overflow-hidden">
                <main className="flex-1 overflow-auto">
                    {children}
                </main>
            </div>
        </div>
    )
} 