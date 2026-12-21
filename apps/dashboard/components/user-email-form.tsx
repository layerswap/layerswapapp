import * as React from "react"
import { useRouter } from "next/router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"

import { cn } from "@/lib/utils"
import { userAuthSchema } from "@/lib/validations/auth"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { toast } from "@/components/ui/use-toast"
import LayerSwapAuthApiClient from "@/lib/userAuthApiClient"
import { authReturnPath } from "@/lib/authReturnUrl"
import { clearPendingEmail, readPendingEmail, savePendingEmail } from "@/lib/pendingEmail"
import { useState } from "react";
import { useAuthDataUpdate, useAuthState } from "@/context/auth"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, Loading03Icon, Mail01Icon } from "@hugeicons/core-free-icons"
import TimerWithContext from "./pages-components/timer"
import { useTimerState } from "@/context/timer"

interface UserAuthFormProps extends React.HTMLAttributes<HTMLDivElement> { }

type FormData = z.infer<typeof userAuthSchema>

export function UserEmailForm({ className, ...props }: UserAuthFormProps) {
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(userAuthSchema),
  })
  const [isLoading, setIsLoading] = React.useState<boolean>(false)
  const { tempEmail } = useAuthState()
  const { updateTempEmail, updateAuthData } = useAuthDataUpdate()
  const [code, setCode] = useState('');
  const router = useRouter()
  const { startUntil, started } = useTimerState()

  React.useEffect(() => {
    const pending = readPendingEmail()
    if (pending) {
      updateTempEmail(pending.email)
      startUntil(pending.retryAt)
    }
  }, [startUntil, updateTempEmail])

  React.useEffect(() => {
    if (tempEmail && !started) clearPendingEmail()
  }, [tempEmail, started])

  async function onSubmit(data: FormData) {
    setIsLoading(true)
    try {
      const apiClient = new LayerSwapAuthApiClient();
      const { limited, seconds } = await apiClient.getCodeAsync(data.email)
      const retryAt = Date.now() + seconds * 1000
      savePendingEmail(data.email, retryAt)
      startUntil(retryAt)
      updateTempEmail(data.email)
      if (limited) return
      setCode("")
    } catch {
      return toast({
        title: "Something went wrong.",
        description: "Your sign in request failed. Please try again.",
        variant: "destructive",
      })
    } finally { setIsLoading(false) }

    return toast({
      title: "Check your email",
      description: "We sent you a code. Be sure to check your spam too.",
    })
  }

  async function onCodeSubmit(code: string) {
    if (tempEmail) {
      try {
        setIsLoading(true)
        var apiAuthClient = new LayerSwapAuthApiClient();
        const authRes = await apiAuthClient.connectAsync(tempEmail, code)
        clearPendingEmail()
        updateAuthData(authRes)
        router.push(authReturnPath(router.query.returnUrl))
      } catch {
        // DashboardAPI gives one answer for every failure, so it never reveals a lockout.
        setIsLoading(false)
        return toast({
          title: "Something went wrong.",
          description: "Your sign in request failed. Please try again.",
          variant: "destructive",
        })
      }
    }
  }

  if (tempEmail) {
    return (
      <div className={cn("flex flex-col gap-6", className)} {...props}>
        <form onSubmit={event => {
          event.preventDefault()
          if (!isLoading && code.length === 6) void onCodeSubmit(code)
        }} className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
              <HugeiconsIcon icon={Mail01Icon} className="size-3.5" />
              <span>Signing in as</span>
              <span className="font-medium text-foreground">{tempEmail}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Enter the latest 6-digit code from your email.
            </p>
          </div>

          <div className="flex flex-col items-center gap-5">
            <Label className="sr-only" htmlFor="otp-code">
              Verification code
            </Label>
            <InputOTP
              id="otp-code"
              maxLength={6}
              disabled={isLoading}
              value={code}
              onChange={(value) => {
                setCode(value)
                if (value.length === 6) onCodeSubmit(value)
              }}
              autoFocus
              containerClassName="gap-0"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>

            {errors?.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}

            <button
              type="submit"
              className={cn(buttonVariants({ size: "lg" }), "w-full text-sm font-semibold")}
              disabled={isLoading || code.length !== 6}
            >
              {isLoading && (
                <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
              )}
              {isLoading ? "Verifying" : "Confirm"}
            </button>

            <div className="flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <TimerWithContext
                waitingComponent={(remainingTime) => (
                  <span className="inline-flex items-center gap-1">
                    <span>You can request another code in</span>
                    <span role="timer" className="font-medium tabular-nums text-foreground">{remainingTime}</span>
                  </span>
                )}
              >
                <>
                  <span>Didn't receive a code?</span>
                  <button
                    type="button"
                    onClick={() => onSubmit({ email: tempEmail })}
                    disabled={isLoading}
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Resend
                  </button>
                </>
              </TimerWithContext>
            </div>
          </div>
        </form>

        <div className="flex justify-center">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              clearPendingEmail()
              reset({ email: "" })
              updateTempEmail('')
              setCode('')
            }}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-3" />
            <span>Use a different email</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label className="sr-only" htmlFor="email">
            Email
          </Label>
          <div className="relative">
            <HugeiconsIcon
              icon={Mail01Icon}
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="email"
              placeholder="name@example.com"
              type="email"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect="off"
              disabled={isLoading}
              aria-invalid={!!errors?.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="h-12 rounded-2xl pl-11 pr-4 text-base"
              {...register("email")}
            />
          </div>
          <div className="min-h-4">
            {errors?.email && (
              <p id="email-error" role="alert" className="px-1 text-xs text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-12 w-full rounded-2xl bg-foreground text-sm font-semibold text-background hover:bg-foreground/90"
          )}
          disabled={isLoading}
        >
          {isLoading ? (
            <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
          ) : (
            <span>Continue with email</span>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        We'll email you a 6-digit code to sign in
      </p>
    </div>
  )
}
