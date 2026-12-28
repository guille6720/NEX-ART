"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"

const links = [
  { href: "/admin", label: "Traslados" },
  { href: "/admin/trips/new", label: "Cargar" },
  { href: "/admin/arts", label: "ARTs" },
  { href: "/admin/drivers", label: "Choferes" },
  { href: "/admin/vouchers", label: "Carpetas" },
  { href: "/admin/email", label: "Emails" },
  { href: "/admin/billing", label: "Facturación" },
  { href: "/admin/suscripcion", label: "Suscripción" },
]

export function AdminNav({ canManageCompanies }: { canManageCompanies: boolean }) {
  const pathname = usePathname()
  const visibleLinks = canManageCompanies ? [...links, { href: "/admin/empresas", label: "Empresas" }] : links

  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {visibleLinks.map((link) => {
        const active =
          link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href)

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-lg px-3 py-2 text-sm whitespace-nowrap",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
