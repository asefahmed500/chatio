"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeftIcon } from "lucide-react"

import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { api, ApiError, setAuthToken } from "@/lib/api"
import { useSession } from "@/stores/session"

const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number (at least 7 digits).")
    .regex(/^\+?[0-9\s-]+$/, "Phone numbers can only contain digits, spaces, and +."),
  name: z
    .string()
    .trim()
    .min(2, "Your name needs at least 2 characters.")
    .max(40, "Keep it under 40 characters."),
})

type LoginValues = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const setSession = useSession((s) => s.setSession)
  const [serverError, setServerError] = React.useState<string | null>(null)

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", name: "" },
  })

  const phoneInvalid = !!form.formState.errors.phone
  const nameInvalid = !!form.formState.errors.name

  async function onSubmit(values: LoginValues) {
    setServerError(null)
    try {
      const { token, user } = await api.login(values.phone, values.name)
      setAuthToken(token)
      setSession(token, user)
      router.replace("/app")
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Something went wrong. Please try again."
      )
    }
  }

  return (
    <main className="bg-section flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-sm transition-colors"
      >
        <ArrowLeftIcon data-icon="inline-start" className="size-4" />
        Back to home
      </Link>

      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mb-2 flex justify-center">
            <Logo size={44} />
          </div>
          <CardTitle className="text-2xl tracking-[-0.02em]">Welcome to ChatIO</CardTitle>
          <CardDescription>
            Enter your phone and name — new numbers are registered automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <Field data-invalid={phoneInvalid || undefined}>
                <FieldLabel htmlFor="phone">Phone number</FieldLabel>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+15551234567"
                  aria-invalid={phoneInvalid}
                  {...form.register("phone")}
                />
                {form.formState.errors.phone ? (
                  <FieldDescription>{form.formState.errors.phone.message}</FieldDescription>
                ) : (
                  <FieldDescription>We use it to find you on any device.</FieldDescription>
                )}
              </Field>

              <Field data-invalid={nameInvalid || undefined}>
                <FieldLabel htmlFor="name">Display name</FieldLabel>
                <Input
                  id="name"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  aria-invalid={nameInvalid}
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <FieldDescription>{form.formState.errors.name.message}</FieldDescription>
                )}
              </Field>

              {serverError && (
                <p role="alert" className="text-destructive text-sm">
                  {serverError}
                </p>
              )}

              <Button
                type="submit"
                className="btn-brand w-full"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting && <Spinner data-icon="inline-start" />}
                {form.formState.isSubmitting ? "Signing you in…" : "Start chatting"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
