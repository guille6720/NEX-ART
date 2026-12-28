import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { requireUser } from "@/lib/admin/session"

const monthlyAmount = 149_900
const formatAmount = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  currencyDisplay: "code",
  maximumFractionDigits: 0,
})

function getCheckoutUrl() {
  const checkout = URL.parse(process.env.MERCADO_PAGO_SUBSCRIPTION_CHECKOUT_URL?.trim() ?? "")
  if (!checkout || checkout.origin !== "https://www.mercadopago.com.ar") return null

  const planIds = checkout.searchParams.getAll("preapproval_plan_id")
  if (
    checkout.username ||
    checkout.password ||
    checkout.pathname !== "/subscriptions/checkout" ||
    planIds.length !== 1 ||
    !planIds[0].trim()
  ) return null

  return checkout.href
}

export default async function SubscriptionPage() {
  await requireUser()
  const checkoutUrl = getCheckoutUrl()

  return (
    <section aria-labelledby="subscription-heading" className="space-y-4">
      <h1 id="subscription-heading" className="text-2xl font-semibold">Suscripción</h1>
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Abono de NEX-ART</CardTitle>
          <CardDescription>
            {checkoutUrl
              ? "Autorizá el cobro mensual en Mercado Pago. Si ya estás suscripto, podés gestionar el abono desde tu cuenta de Mercado Pago."
              : "El cobro por Mercado Pago todavía no está disponible."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-2xl font-semibold">{formatAmount.format(monthlyAmount)} por mes</p>
          {checkoutUrl ? (
            <a href={checkoutUrl} className={buttonVariants()}>
              Suscribirme con Mercado Pago
            </a>
          ) : null}
        </CardContent>
      </Card>
    </section>
  )
}
