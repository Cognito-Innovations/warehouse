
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
import { LOCATION_STORAGE_KEY, LOCATION_UPDATED_EVENT } from "@/utils/constants";

type LocationStatus =
  | "checking"
  | "required"
  | "requesting"
  | "error"
  | "ready";

interface UserLocation {
  latitude: number;
  longitude: number;
  updatedAt: string;
}



function isValidLocation(value: unknown): value is UserLocation {
  if (!value || typeof value !== "object") {
    return false;
  }

  const location = value as Record<string, unknown>;

  return (
    typeof location.latitude === "number" &&
    Number.isFinite(location.latitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    typeof location.longitude === "number" &&
    Number.isFinite(location.longitude) &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );
}

export default function LocationRequiredGate() {
  const [status, setStatus] = useState<LocationStatus>("checking");
  const [errorMessage, setErrorMessage] = useState("");

  const mountedRef = useRef(false);
  const requestInProgressRef = useRef(false);

  // Initialize location state.
  useEffect(() => {
    mountedRef.current = true;

    try {
      const savedLocation = localStorage.getItem(
        LOCATION_STORAGE_KEY,
      );

      if (savedLocation) {
        const parsedLocation: unknown = JSON.parse(savedLocation);

        if (isValidLocation(parsedLocation)) {
          setStatus("ready");
          return;
        }

        // Remove invalid stored location.
        localStorage.removeItem(LOCATION_STORAGE_KEY);
      }
    } catch {
      // Storage unavailable or invalid JSON.
    }

    setStatus("required");

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = () => {
    // Prevent duplicate requests.
    if (requestInProgressRef.current || !mountedRef.current) {
      return;
    }

    setErrorMessage("");

    if (!navigator.geolocation) {
      setErrorMessage(
        "Location is not supported by this browser.",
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

        const location: UserLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          updatedAt: new Date().toISOString(),
        };

        if (!isValidLocation(location)) {
          setErrorMessage("Received invalid location coordinates.");
          setStatus("error");
          return;
        }

        try {
          localStorage.setItem(
            LOCATION_STORAGE_KEY,
            JSON.stringify(location),
          );
        } catch {
          setErrorMessage(
            "Location was received, but could not be saved. Please check your browser storage settings.",
          );
          setStatus("error");
          return;
        }

        window.dispatchEvent(
          new CustomEvent(LOCATION_UPDATED_EVENT, {
            detail: location,
          }),
        );

        setStatus("ready");
      },
      (error) => {
        requestInProgressRef.current = false;

        if (!mountedRef.current) return;

        if (error.code === error.PERMISSION_DENIED) {
          setErrorMessage(
            "Location permission was denied. Enable it in your browser settings, then try again.",
          );
        } else if (error.code === error.TIMEOUT) {
          setErrorMessage(
            "Location request timed out. Please try again.",
          );
        } else {
          setErrorMessage(
            "We could not determine your location. Please try again.",
          );
        }

        setStatus("error");
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 300000,
      },
    );
  };

  // Don't render the dialog once location is available.
  if (status === "ready") {
    return null;
  }

  return (
    <Dialog
      open={status !== "ready"}
      disableEscapeKeyDown
      onClose={() => {
        // Location is required.
      }}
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
            Allow location access to continue. We use it to show
            recommendations and prices in local currency.
          </Typography>

          {status === "checking" && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
            >
              <CircularProgress size={20} />
              <Typography>
                Checking location…
              </Typography>
            </Stack>
          )}

          {status === "requesting" && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
            >
              <CircularProgress size={20} />
              <Typography>
                Detecting your location…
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
            ? "Requesting location…"
            : status === "error"
              ? "Try again"
              : "Allow location"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
