'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
    Home,
    Building2,
    Users,
    FileText,
    Settings,
    LogOut,
    ChevronLeft,
    ChevronRight,
    Shield
} from 'lucide-react'
import { supabase } from '@/app/supabaseClient'

interface SidebarProps {
    userProfile: any
    isInternal: boolean
}

export default function Sidebar({ userProfile, isInternal }: SidebarProps) {
    const [isCollapsed, setIsCollapsed] = useState(false)
    const pathname = usePathname()
    const router = useRouter()

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        router.push('/auth')
    }

    const navigation = [
        { name: 'Accueil', href: '/dashboard', icon: Home, current: pathname === '/dashboard' },
        { name: 'Résidences', href: '/dashboard/residences', icon: Building2, current: pathname.startsWith('/dashboard/residences') },
        { name: 'Documents', href: '/dashboard/documents', icon: FileText, current: pathname.startsWith('/dashboard/documents') },
        ...(isInternal ? [
            { name: 'Utilisateurs', href: '/dashboard/users', icon: Users, current: pathname.startsWith('/dashboard/users') },
            { name: 'Rôles', href: '/dashboard/roles', icon: Shield, current: pathname.startsWith('/dashboard/roles') }
        ] : [])
    ]

    return (
        <div className={`bg-white border-r border-gray-200 transition-all duration-300 ${isCollapsed ? 'w-16' : 'w-64'}`}>
            <div className="flex flex-col h-full">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200">
                    {!isCollapsed && (
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">LegalCluster</h1>
                            <p className="text-sm text-gray-500">Gestion Documentaire</p>
                        </div>
                    )}
                    <button
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="p-1.5 rounded-md hover:bg-gray-100 transition-colors"
                    >
                        {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 px-4 py-4 space-y-2">
                    {navigation.map((item) => {
                        const Icon = item.icon
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`sidebar-item ${item.current ? 'sidebar-item-active' : 'sidebar-item-inactive'}`}
                                title={isCollapsed ? item.name : undefined}
                            >
                                <Icon size={20} className="flex-shrink-0" />
                                {!isCollapsed && <span className="ml-3">{item.name}</span>}
                            </Link>
                        )
                    })}
                </nav>

                {/* User Profile */}
                <div className="border-t border-gray-200 p-4">
                    {!isCollapsed && (
                        <div className="mb-3">
                            <p className="text-sm font-medium text-gray-900">{userProfile?.full_name || userProfile?.email}</p>
                            <p className="text-xs text-gray-500">
                                {isInternal ? 'Équipe interne' : 'Utilisateur externe'}
                            </p>
                        </div>
                    )}
                    <button
                        onClick={handleSignOut}
                        className={`flex items-center w-full text-left text-sm text-gray-600 hover:text-gray-900 transition-colors ${isCollapsed ? 'justify-center' : ''}`}
                        title={isCollapsed ? 'Se déconnecter' : undefined}
                    >
                        <LogOut size={20} className="flex-shrink-0" />
                        {!isCollapsed && <span className="ml-3">Se déconnecter</span>}
                    </button>
                </div>
            </div>
        </div>
    )
}