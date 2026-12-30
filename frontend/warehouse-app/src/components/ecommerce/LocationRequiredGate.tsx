
"use client";

import { useEffect, useRef, useState } from "react";

import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

import { useDetectUserLocation } from "@/store/useDetectUserLocation";

type LocationStatus =
  | "checking"
  | "required"
  | "requesting"
  | "error"
  | "ready";

export default function LocationRequiredGate() {
  const [status, setStatus] =
    useState<LocationStatus>("checking");

  const [errorMessage, setErrorMessage] = useState("");

  const mountedRef = useRef(false);
  const requestInProgressRef = useRef(false);

  const setLocationFromCoordinates =
    useDetectUserLocation(
      (state) => state.setLocationFromCoordinates
    );

  // Hydrate Zustand from localStorage
  useEffect(() => {
    mountedRef.current = true;

    const initializeLocation = async () => {
      try {
        await useDetectUserLocation.persist.rehydrate();

        if (!mountedRef.current) return;

        const location = useDetectUserLocation.getState();

        if (
          location.latitude !== null &&
          location.longitude !== null
        ) {
          setStatus("ready");
        } else {
          setStatus("required");
        }
      } catch {
        if (mountedRef.current) {
          setStatus("required");
        }
      }
    };

    initializeLocation();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = () => {
    if (
      requestInProgressRef.current ||
      !mountedRef.current
    ) {
      return;
    }

    setErrorMessage("");

    if (!navigator.geolocation) {
      setErrorMessage(
        "Location is not supported by this browser."
      );

      setStatus("error");
      return;
    }

    requestInProgressRef.current = true;
    setStatus("requesting");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        requestInProgressRef.current = false;

        if (!mountedRef.current) return;

        const { latitude, longitude } = position.coords;

        // Update Zustand. Persist middleware handles storage.
        const success = setLocationFromCoordinates(
          latitude,
          longitude
        );

        if (!success) {
          setErrorMessage(
            "Unable to determine your country or currency."
          );

          setStatus("error");
          return;
        }

        setStatus("ready");
      },

      (error) => {
        requestInProgressRef.current = false;

        if (!mountedRef.current) return;

        if (error.code === error.PERMISSION_DENIED) {
          setErrorMessage(
            "Location permission was denied. Enable it in your browser settings, then try again."
          );
        } else if (error.code === error.TIMEOUT) {
          setErrorMessage(
            "Location request timed out. Please try again."
          );
        } else {
          setErrorMessage(
            "We could not determine your location. Please try again."
          );
        }

        setStatus("error");
      },

      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 300000,
      }
    );
  };

  if (status === "ready") {
    return null;
  }

  return (
    <Dialog
      open={status !== "ready"}
      disableEscapeKeyDown
      onClose={() => {}}
      maxWidth="xs"
      fullWidth
      aria-labelledby="location-required-title"
      aria-describedby="location-required-description"
    >
      <DialogTitle id="location-required-title">
        Location required
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2}>
          <Typography id="location-required-description">
            Allow location access to continue. We use it to
            show recommendations and prices in local currency.
          </Typography>

          {(status === "checking" ||
            status === "requesting") && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
            >
              <CircularProgress size={20} />

              <Typography>
                {status === "checking"
                  ? "Checking location..."
                  : "Detecting your location..."}
              </Typography>
            </Stack>
          )}

          {status === "error" && errorMessage && (
            <Alert severity="warning">
              {errorMessage}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button
          fullWidth
          variant="contained"
          onClick={requestLocation}
          disabled={
            status === "checking" ||
            status === "requesting"
          }
        >
          {status === "requesting"
            ? "Requesting location..."
            : status === "error"
              ? "Try again"
              : "Allow location"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
