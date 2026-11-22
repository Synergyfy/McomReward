"use client";

import { useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSsoExchange, useSsoLogin } from "@/services/auth/hook";
import api from "@/services/api";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  clearSsoState,
  getSsoState,
  hasAuthSession,
} from "@/lib/auth-cookies";

const processedCodes = new Set<string>();

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { mutateAsync: ssoExchange } = useSsoExchange();
  const { mutateAsync: ssoLogin } = useSsoLogin();
  const attempted = useRef(false);
  const mountedRef = useRef(true);

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const ssoToken = searchParams.get("sso_token") || searchParams.get("token");
  const roleParam = searchParams.get("role");
  const error = searchParams.get("error");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (attempted.current) return;

    if (error) {
      attempted.current = true;
      toast.error("SSO authentication failed. Please try again.");
      router.push("/login");
      return;
    }

    if (!code && !ssoToken) {
      attempted.current = true;
      router.push("/login");
      return;
    }

    if (code) {
      const storedState = getSsoState();
      if (storedState && state && storedState !== state) {
        attempted.current = true;
        console.error("SSO CSRF state mismatch: stored =", storedState, "received =", state);
        toast.error("CSRF security verification failed. Please try again.");
        router.push("/login");
        return;
      }
      clearSsoState();
    }

    attempted.current = true;

    const handleSuccess = async (data: any) => {
      if (!mountedRef.current) return;

      // Resolve the role FIRST. Consumers (and admins/staff) must never be sent
      // through the business entitlement/access-pass gate.
      const userRole = data?.role || data?.user?.role || roleParam;
      const isBusinessRole =
        userRole === "Business" || userRole === "business";
      const isAdminRole = userRole === "Admin" || userRole === "admin";
      const isStaffRole = userRole === "Staff" || userRole === "staff";

      if (!isBusinessRole && !isAdminRole && !isStaffRole) {
        toast.success("Welcome back!");
        router.push("/participant");
        return;
      }

      if (isAdminRole) {
        toast.success("Welcome back!");
        router.push("/admin/dashboard");
        return;
      }

      if (isStaffRole) {
        toast.success("Welcome back!");
        router.push("/staff/dashboard");
        return;
      }

      // Business roles keep the trial/membership entitlement gate.
      const entitlement = data?.entitlement;
      const isCentralAccessDenied =
        entitlement?.access && entitlement.access.hasAccess === false;

      if (isCentralAccessDenied) {
        // A local Access Pass is a valid standalone entitlement even when the
        // Central membership/plan does not include MCOM Rewards.
        let hasLocalAccessPass = false;
        try {
          const { data: localPass } = await api.get("/access-passes/me");
          hasLocalAccessPass = Boolean(localPass?.hasAccess);
        } catch {
          hasLocalAccessPass = false;
        }

        if (!hasLocalAccessPass) {
          const reason = entitlement?.access?.reason as string | undefined;
          const reasonCopy: Record<string, string> = {
            PLATFORM_NOT_IN_MEMBERSHIP:
              "Your MCOM Central membership does not include MCOM Rewards.",
            TRIAL_NO_TASKS:
              "Trial access is unavailable because MCOM Rewards has no active onboarding tasks.",
            TRIAL_EXPIRED: "Your MCOM trial window has ended.",
            UNVERIFIED: "Your MCOM verification fee has not been paid.",
            MEMBERSHIP_EXPIRED: "Your MCOM Central membership has expired.",
            NO_ACTIVE_ENTITLEMENT:
              "No active membership or access pass was found for MCOM Rewards.",
          };

          toast.info("Choose how to continue", {
            description: `${
              (reason && reasonCopy[reason]) || "MCOM Rewards access is not included."
            } Buy an Access Pass or redeem a code to unlock it.`,
          });
          router.push(
            `/dashboard/access-pass?source=sso${reason ? `&reason=${reason}` : ""}`,
          );
          return;
        }
      }

      toast.success("Welcome back!");

      try {
        const [{ data: status }, { data: progress }] = await Promise.all([
          api.get("/setup/status"),
          api.get("/loyalty-setup/progress"),
        ]);
        if (
          status?.hasReward ||
          status?.hasCampaign ||
          progress?.hasCompletedSetup
        ) {
          router.push("/dashboard");
          return;
        }
        router.push("/loyalty-setup");
      } catch {
        router.push("/dashboard");
      }
    };

    const handleError = (err: any) => {
      if (!mountedRef.current) return;

      console.error("SSO Authentication Error:", err);
      if (hasAuthSession()) {
        router.push("/loyalty-setup");
        return;
      }

      toast.error(err?.response?.data?.message || "Failed to complete SSO login. Please try again.");
      router.push("/login");
    };

    if (code) {
      if (processedCodes.has(code)) return;
      processedCodes.add(code);

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        (typeof window !== "undefined" ? window.location.origin : "http://localhost:3005");
      const redirectUri =
        process.env.NEXT_PUBLIC_MCOM_REDIRECT_URI || `${appUrl}/auth/callback`;

      ssoExchange({ code, redirectUri })
        .then(handleSuccess)
        .catch(handleError);
    } else if (ssoToken) {
      if (processedCodes.has(ssoToken)) return;
      processedCodes.add(ssoToken);

      ssoLogin(ssoToken)
        .then(handleSuccess)
        .catch(handleError);
    }
  }, [code, state, ssoToken, roleParam, error, router, ssoExchange, ssoLogin]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="p-8 bg-white rounded-2xl shadow-xl flex flex-col items-center gap-4">
        <Loader2 className="w-12 h-12 text-orange-600 animate-spin" />
        <h1 className="text-xl font-bold text-gray-900">Authenticating...</h1>
        <p className="text-gray-500">Please wait while we securely log you in.</p>
      </div>
    </div>
  );
}

export default function SSOCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
          <Loader2 className="w-12 h-12 text-orange-600 animate-spin" />
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}

