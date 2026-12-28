"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Ambulance,
  Building2,
  CirclePlus,
  CreditCard,
  FolderOpen,
  Mail,
  Receipt,
  ShieldPlus,
  Users,
} from "lucide-react"
import { cn } from "cn"

const links = [
  { href: "/admin", label: "Traslados", icon: Ambulance },
  { href: "/admin/trips/new", label: "Cargar", icon: CirclePlus },
  { href: "/admin/arts", label: "ARTs", icon: ShieldPlus },
  { href: "/admin/drivers", label: "Choferes", icon: Users },
  { href: "/admin/vouchers", label: "Carpetas", icon: FolderOpen },
  { href: "/admin/email", label: "Emails", icon: Mail },
  { href: "/admin/billing", label: "Facturación", icon: Receipt },
  { href: "/admin/suscripcion", label: "Suscripción", icon: CreditCard },
]

export function AdminNav({ canManageCompanies }: { canManageCompanies: boolean }) {
  const pathname = usePathname()
  const visibleLinks = canManageCompanies ? [...links, { href: "/admin/empresas", label: "Empresas", icon: Building2 }] : links

  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl border bg-card p-2 shadow-sm md:flex-col">
      {visibleLinks.map((link) => {
        const active =
          link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href)

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-secondary-foreground hover:bg-secondary",
            )}
          >
            <link.icon className="size-5 shrink-0" aria-hidden />
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
