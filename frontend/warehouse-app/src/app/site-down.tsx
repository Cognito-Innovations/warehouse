"use client";

import { Box, Button, Typography } from "@mui/material";
import React, { useEffect, useState } from "react";

const INK = "#1f1533";
const PURPLE = "#7c3aed";

// Random 30-59s delay so all visitors don't reload at the same moment
const retryDelay = () => 30 + Math.floor(Math.random() * 30);

const Shrug = () => (
  <Box
    aria-hidden="true"
    sx={{
      fontFamily: "Arial, Helvetica, sans-serif",
      fontSize: "clamp(2.5rem, 13vw, 4.5rem)",
      lineHeight: 1.4,
      whiteSpace: "nowrap",
      color: "#000",
    }}
  >
    {"¯\\_(ツ)_/¯"}
  </Box>
);

const SiteDown: React.FC = () => {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    setSeconds(retryDelay());
  }, []);

  useEffect(() => {
    if (seconds === null) return;
    if (seconds === 0) {
      window.location.reload();
      return;
    }
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100vh",
        bgcolor: "#fff",
        color: INK,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        px: 2,
        py: 3,
      }}
    >
      <Typography
        variant="h5"
        fontWeight="bold"
        color="primary"
        sx={{ letterSpacing: "-0.02em" }}
      >
        Palakart
      </Typography>

      <Box
        sx={{
          flex: 1,
          width: "100%",
          maxWidth: 440,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
        }}
      >
        <Shrug />

        <Typography variant="h4" component="h1" fontWeight={800}>
          We can’t load the store right now
        </Typography>

        <Typography color="text.secondary">
          Too many people are visiting at once. Please try again in a moment.
        </Typography>

        <Button
          variant="contained"
          size="large"
          disableElevation
          onClick={() => window.location.reload()}
          sx={{
            bgcolor: PURPLE,
            borderRadius: 99,
            px: 5,
            textTransform: "none",
            "&:hover": { bgcolor: "#6d28d9" },
          }}
        >
          Try again
        </Button>

        <Typography variant="body2" color="text.secondary" sx={{ minHeight: 20 }}>
          {seconds !== null && `Retrying automatically in ${seconds}s`}
        </Typography>
      </Box>
    </Box>
  );
};

export default SiteDown;
