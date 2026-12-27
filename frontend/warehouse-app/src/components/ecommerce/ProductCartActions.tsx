"use client";

import React, { useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    Alert,
    Box,
    Button,
    IconButton,
    Snackbar,
    Typography,
} from "@mui/material";
import { useSession } from "next-auth/react";
import { Add, Remove } from "@mui/icons-material";
import { useCartStore } from "@/store/cartStore";
import { CartItem, EcommerceProduct } from "@/types/ecommerce";
import { formatPrice } from "@/utils/priceUtils";
import { ROUTES } from "@/utils/constants";

interface ProductCartActionsProps {
    measurementId: string;
    product: EcommerceProduct;
    discountPriceRaw: number;
    currency: string;
    disableAddToCart?: boolean;
}

export default function ProductCartActions({
    measurementId,
    product,
    discountPriceRaw,
    currency,
    disableAddToCart = false,
}: ProductCartActionsProps) {
    const router = useRouter();
    const { data: session, status } = useSession();
    const { addProductToCart, removeProductFromCart, cart } = useCartStore();
    const cartQuantity = cart?.find((item: CartItem) => item.product_id === product.id)?.quantity || 0;
    const stockQuantity = product.stock_quantity;
    const isOutOfStock = stockQuantity === 0;
    const formattedSubtotal = formatPrice(cartQuantity * discountPriceRaw, currency);
    const [cartError, setCartError] = React.useState<string | null>(null);
    const userId = (session?.user as any)?.user_id;
    const handleGoToCart = useCallback(() => {
        router.push(ROUTES.CART);
    }, [router]);

    const handleAddToCartClick = useCallback(async () => {
        try {
            await addProductToCart(
                product.id,
                1,
                measurementId,
                product.stock_quantity
            );
        } catch {
            setCartError("Unable to add this item to your cart.");
        }
    }, [
        addProductToCart,
        product.id,
        product.stock_quantity,
        measurementId,
    ]);

    const handleProductIncrement = useCallback(async () => {
        try {
            await addProductToCart(
                product.id,
                1,
                measurementId,
                product.stock_quantity
            );
        } catch {
            setCartError("Unable to add to your cart. Please try again.");
        }
    }, [
        addProductToCart,
        product.id,
        product.stock_quantity,
        measurementId,
    ]);

    return (
        <React.Fragment>
            <Snackbar
                open={Boolean(cartError)}
                autoHideDuration={4000}
                onClose={() => setCartError(null)}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
                sx={{
                    top: { xs: 16, sm: 24 },
                    right: { xs: 16, sm: 24 },
                    left: { xs: 16, sm: "auto" },
                    bottom: "auto",
                    width: { xs: "calc(100% - 32px)", sm: "auto" },
                    maxWidth: { xs: "none", sm: 420 },
                }}
            >
                <Alert
                    severity="error"
                    variant="filled"
                    onClose={() => setCartError(null)}
                    sx={{
                        width: "100%",
                        borderRadius: 2,
                        boxShadow: 4,
                    }}
                >
                    {cartError}
                </Alert>
            </Snackbar>

            {/* Quantity Controls */}
            {cartQuantity > 0 && (
                <Box sx={{ mb: 2 }}>
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 2,
                            mb: 2,
                        }}
                    >
                        <IconButton
                            onClick={() => removeProductFromCart(product.id)}
                            disabled={cartQuantity <= 0}
                            sx={{
                                border: "1px solid",
                                borderColor: (cartQuantity <= 0) ? "action.disabled" : "primary.main",
                                bgcolor: "action.hover",
                                color: (cartQuantity <= 0) ? "action.disabled" : "primary.main",
                                width: 40,
                                height: 40,
                                "&:hover:not(:disabled)": {
                                    bgcolor: "action.hover",
                                    borderColor: "primary.main",
                                },
                                "&:disabled": {
                                    borderColor: "action.disabled",
                                    color: "action.disabled",
                                    bgcolor: "action.hover",
                                    cursor: "not-allowed",
                                },
                            }}
                        >
                            <Remove />
                        </IconButton>

                        <Typography
                            variant="h6"
                            fontWeight={700}
                            sx={{
                                minWidth: 40,
                                textAlign: "center",
                                color: "text.primary",
                            }}
                        >
                            {cartQuantity}
                        </Typography>

                        <IconButton
                            onClick={handleProductIncrement}
                            disabled={
                                isOutOfStock ||
                                cartQuantity >= stockQuantity
                            }
                            sx={{
                                border: "1px solid",
                                borderColor:
                                    isOutOfStock ||
                                        cartQuantity >= stockQuantity
                                        ? "action.disabled"
                                        : "primary.main",
                                bgcolor: "action.hover",
                                color:
                                    isOutOfStock ||
                                        cartQuantity >= stockQuantity
                                        ? "action.disabled"
                                        : "primary.main",
                                width: 40,
                                height: 40,
                                "&:hover:not(:disabled)": {
                                    bgcolor: "action.hover",
                                    borderColor: "primary.main",
                                },
                                "&:disabled": {
                                    borderColor: "action.disabled",
                                    color: "action.disabled",
                                    bgcolor: "action.hover",
                                    cursor: "not-allowed",
                                },
                            }}
                        >
                            <Add />
                        </IconButton>

                        <Box sx={{ ml: "auto", textAlign: "right" }}>
                            <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ fontSize: "0.75rem" }}
                            >
                                Subtotal
                            </Typography>

                            <Typography
                                variant="h6"
                                fontWeight={700}
                                color="text.primary"
                            >
                                {formattedSubtotal}
                            </Typography>
                        </Box>
                    </Box>
                </Box>
            )}

            {/* Add to Cart / Go to Cart Button */}
            <Box sx={{ mb: 3 }}>
                {userId ? <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    size="large"
                    onClick={
                        cartQuantity > 0
                            ? handleGoToCart
                            : handleAddToCartClick
                    }
                    disabled={
                        isOutOfStock ||
                        (cartQuantity === 0 && disableAddToCart)
                    }
                    sx={{
                        py: 1.5,
                        borderRadius: 2,
                        fontWeight: 700,
                        fontSize: "0.95rem",
                        textTransform: "none",
                        boxShadow: 2,
                        "&:hover": {
                            boxShadow: 4,
                        },
                        "&:disabled": {
                            bgcolor: "action.disabledBackground",
                            color: "action.disabled",
                        },
                    }}
                >
                    {isOutOfStock
                        ? "Out of Stock"
                        : cartQuantity > 0
                            ? "Go To Cart"
                            : disableAddToCart
                                ? "Select a Measurement"
                                : "Add to Cart"}
                </Button> : 
                <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    size="large"
                    onClick={() => router.push("/sign-in")}

                    sx={{
                        py: 1.5,
                        borderRadius: 2,
                        fontWeight: 700,
                        fontSize: "0.95rem",
                        textTransform: "none",
                        boxShadow: 2,
                        "&:hover": {
                            boxShadow: 4,
                        },
                        "&:disabled": {
                            bgcolor: "action.disabledBackground",
                            color: "action.disabled",
                        },
                    }}
                >
                    Login to add
                </Button>}

            </Box>
        </React.Fragment>
    );
}