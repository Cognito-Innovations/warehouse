"use client";
import React from "react";
import { Box, Typography } from "@mui/material";

import { useGridSkeletonCount } from "@/hooks/useGridSkeletonCount";
import EcommerceProductCard from "./EcommerceProductCard";
import ProductCardSkeletonLoader from "./skeleton-loader/ProductCardSkeletonLoader";
import { EcommerceProduct, EcommerceProductsGridProps } from "@/types/ecommerce";

function NoProductsFound() {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        gridColumn: "1 / -1",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 280,
        px: 2,
        py: 6,
        textAlign: "center",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          width: 72,
          height: 72,
          mb: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          bgcolor: "action.hover",
          color: "text.secondary",
        }}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
          <path d="M8.5 11h5" />
        </svg>
      </Box>

      <Typography component="h2" variant="h6" fontWeight={600}>
        No products found
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ mt: 0.5, maxWidth: 360 }}
      >
        Try adjusting your search or filters to find what you&apos;re looking for.
      </Typography>
    </Box>
  );
}

export default function EcommerceProductsGrid({
  products,
  loading = false,
}: EcommerceProductsGridProps) {
  const skeletonCount = useGridSkeletonCount({
    itemHeight: 320,
    minCount: 4,
  });

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2, 1fr)",
          sm: "repeat(auto-fill, minmax(220px, 1fr))",
          md: "repeat(auto-fill, minmax(240px, 1fr))",
          lg: "repeat(auto-fill, minmax(260px, 1fr))",
        },
        gap: { xs: 1, sm: 2 },
      }}
    >
      {products.map((product: EcommerceProduct, index: number) => {
        return (
          <EcommerceProductCard
            key={`${product.id}-product-grid-${index}`}
            product={product}
          />
        );
      })}

      {products.length === 0 && !loading && <NoProductsFound />}

      {loading && (
        <>
          {[...Array(skeletonCount)].map((_, index) => (
            <ProductCardSkeletonLoader key={`skeleton-${index}`} />
          ))}
        </>
      )}
    </Box>
  );
}

