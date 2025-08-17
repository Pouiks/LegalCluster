import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
    title: 'LegalCluster - Gestion Documentaire',
    description: 'Plateforme de gestion documentaire pour l\'immobilier',
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="fr">
            <body className={inter.className}>
                {children}
            </body>
        </html>
    )
} 