"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { useSession } from "next-auth/react";
import SignInForm from "../../components/SignIn/SignInForm";
import { ROUTES } from "@/utils/constants";
import { useDetectUserLocation } from "@/store/useDetectUserLocation";

function SignInContent() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const { currencyCode, countryCode, isLoaded } = useDetectUserLocation();
  const callbackUrl = searchParams.get("callbackUrl") ?? ROUTES.ROOT;

  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      window.location.href = callbackUrl;
    }
  }, [status, session, callbackUrl]);
  
  if (status === "loading") {
    return (
      <Box
        sx={{
          display: "flex",
          height: "100vh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#fff" }}>
      <Box
        sx={{
          flex: { xs: "1 1 100%", md: "1 1 40%", lg: "1 1 35%" },
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: { xs: 3, sm: 6 },
          zIndex: 1,
          bgcolor: "#fff"
        }}
      >
        <SignInForm callbackUrl={callbackUrl} currencyCode={currencyCode} />
      </Box>

      <Box
        sx={{
          flex: { xs: "0 0 0%", md: "1 1 60%", lg: "1 1 65%" },
          display: { xs: "none", md: "block" },
          backgroundImage: "url(/palakart-login.png)",
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundRepeat: "no-repeat",
        }}
      />
    </Box>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <Box sx={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center" }}>
          <CircularProgress />
        </Box>
      }
    >
      <SignInContent />
    </Suspense>
  );
}