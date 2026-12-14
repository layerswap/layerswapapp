import * as React from "react"
import { useRouter } from "next/router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { isAxiosError } from "axios"

import { cn } from "@/lib/utils"
import { userAuthSchema } from "@/lib/validations/auth"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { toast } from "@/components/ui/use-toast"
import LayerSwapAuthApiClient from "@/lib/userAuthApiClient"
import { authReturnPath } from "@/lib/authReturnUrl"
import { useState } from "react";
import { useAuthDataUpdate, useAuthState } from "@/context/auth"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, Loading03Icon, Mail01Icon } from "@hugeicons/core-free-icons"
import TimerWithContext from "./pages-components/timer"
import { useTimerState } from "@/context/timer"

interface UserAuthFormProps extends React.HTMLAttributes<HTMLDivElement> { }

// DashboardAPI allows one code per minute per email.
const resendSeconds = 60

type FormData = z.infer<typeof userAuthSchema>

export function UserEmailForm({ className, ...props }: UserAuthFormProps) {
  const {
    register,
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
  const { start: startTimer, started } = useTimerState()

  async function onSubmit(data: FormData) {
    setIsLoading(true)
    try {
      const apiClient = new LayerSwapAuthApiClient();
      await apiClient.getCodeAsync(data.email)
      startTimer(resendSeconds)
      updateTempEmail(data.email)
    } catch (e) {
      const error = e as { response?: { status?: number, data?: { error?: unknown } } }
      const limited = error.response?.status === 429 && typeof error.response.data?.error === "string"
      return toast({
        title: "Something went wrong.",
        description: limited ? error.response!.data!.error as string : "Your sign in request failed. Please try again.",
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
        updateAuthData(authRes)
        router.push(authReturnPath(router.query.returnUrl))
      } catch (error) {
        // Rejected codes share one answer without disclosing account or lockout state.
        const invalidCode = isAxiosError(error) && error.response?.status === 400 && error.response.data?.error === "invalid_login"
        setIsLoading(false)
        return toast({
          title: invalidCode ? "Incorrect code" : "Couldn’t verify code",
          description: invalidCode ? "The code is incorrect or has expired. Try again or request a new one." : "Please try again in a moment.",
          variant: "destructive",
        })
      }
    }
  }

  if (tempEmail) {
    return (
      <div className={cn("flex flex-col gap-6", className)} {...props}>
        <form onSubmit={handleSubmit(() => onCodeSubmit(code))} className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <Badge variant="outline" className="h-auto gap-2 border-border/60 bg-muted/40 px-3 py-1 font-normal text-muted-foreground [&_svg]:size-3.5!">
              <HugeiconsIcon icon={Mail01Icon} className="size-3.5" />
              <span>Code sent to</span>
              <span className="font-medium text-foreground">{tempEmail}</span>
            </Badge>
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code we just emailed you
            </p>
          </div>

          <div className="flex flex-col items-center gap-5">
            <Label className="sr-only" htmlFor="otp-code">
              Verification code
            </Label>
            <InputOTP
              id="otp-code"
              maxLength={6}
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
                isStarted={started}
                seconds={resendSeconds}
                waitingComponent={(remainingTime) => (
                  <span className="inline-flex items-center gap-1">
                    <span>Didn't receive it? Resend in</span>
                    <span className="font-medium tabular-nums text-foreground">{remainingTime}</span>
                  </span>
                )}
              >
                <>
                  <span>Didn't receive a code?</span>
                  <button
                    type="button"
                    onClick={() => onSubmit({ email: tempEmail })}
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
            onClick={() => {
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
              className="h-12 pl-11 pr-4 text-base"
              {...register("email")}
            />
          </div>
          {errors?.email && (
            <p className="px-1 text-xs text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-12 w-full bg-foreground text-sm font-semibold text-background hover:bg-foreground/90"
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
