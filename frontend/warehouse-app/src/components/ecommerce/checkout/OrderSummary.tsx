"use client";

import React, { useState, useCallback, useEffect } from "react";
import { Card, CardContent, Stack, Typography, Box } from "@mui/material";
import { Payment } from "@mui/icons-material";
import { toast } from "sonner";

import { useDetectUserLocation } from "@/store/useDetectUserLocation";
import { useOrderPayment } from "@/hooks/useOrderPayment";
import { OrderSuccessModal } from "../OrderSuccessModal";
import { OrderItemsList } from "./OrderItemsList";
import { OrderTotals } from "./OrderTotals";
import PhotoOrPdfUpload from "./PaymentUpload";
import { ProcessingPaymentDialog } from "./ProcessingPaymentDialog";
import { CartItem } from "@/types/ecommerce";
import { convertToUSD } from "@/utils/priceUtils";
import { DEFAULT_CURRENCY_INFO } from "@/utils/constants";
import { OrderFailedModal } from "../orderFailedModal";
import { BankDetailsCard } from "./BankCart";

interface OrderTotalsData {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  platformFee: number;
  payable_total: number;
}
interface OrderSummaryProps {
  items: CartItem[];
  totals: OrderTotalsData;
  shippingAddress: string;
  user: any;
  formatLocalPrice: (amount: number) => string;
  addressLoading: boolean;
  onOrderSuccess?: () => void;
}

export const OrderSummary: React.FC<OrderSummaryProps> = ({
  items,
  totals,
  shippingAddress,
  formatLocalPrice,
  addressLoading,
  onOrderSuccess,
}) => {
  const { currencyCode, currencyRate } = useDetectUserLocation();
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showFailureModal, setShowFailureModal] = useState(false)
  const [isFinalizingPayment, setIsFinalizingPayment] = useState(false);
  const [bankAccountDetails, setBankAccountDetails] = useState({
    'account_number': '',
    'name': '',
    'currency': '',
    'cvv': ''
  })

  const formatPriceWithOptionalLocal = useCallback((amount: number) => {
    try {
      const usdAmount = convertToUSD(amount, currencyCode, currencyRate);
      const usdText = `$${usdAmount.toFixed(2)}`;
      if (currencyCode === DEFAULT_CURRENCY_INFO.code) {
        return usdText;
      }
      return `${usdText} (${formatLocalPrice(amount)})`;
    } catch (err) {
      return amount
    }
  }, [currencyCode, currencyRate]);

  const { isProcessing, initiateOrder } = useOrderPayment();

  const get_bank_details_based_country = (currencyCode: string) => {
    if (currencyCode == 'MVR') {
      setBankAccountDetails({
        'account_number': '7770000040234',
        'name': 'RB International Pvt Ltd',
        'currency': 'MVR',
        'cvv': '472'
      })
    } else if (currencyCode == 'LKR') {
      setBankAccountDetails({
        'account_number': '7770000040234',
        'name': 'RB International Pvt Ltd',
        'currency': 'MVR',
        'cvv': '472'
      })
    } else {
      setBankAccountDetails({
        'account_number': '7770000040234',
        'name': 'RB International Pvt Ltd',
        'currency': 'MVR',
        'cvv': '472'
      })
    }
  }

  useEffect(() => {
    if (currencyCode) get_bank_details_based_country(currencyCode)
  }, [currencyCode])

  const onPaymentSuccess = async () => {
    try {
      onOrderSuccess?.();
      setIsFinalizingPayment(false);
      setShowSuccessModal(true);
    }
    catch (error) {
      toast.error("Order update error");
    }
  };

  const onPaymentFailure = async () => {
    setShowFailureModal(true)
  }

  const handlePaymentAndOrder = useCallback(async () => {
    if (!items.length || !shippingAddress) {
      toast.error("No items to checkout.");
      return;
    }
    const paymentConfig = await initiateOrder(items, shippingAddress);
    if (!paymentConfig) {
      throw new Error("Unable to initiate order.");
    }
    return paymentConfig;
  }, [
    items,
    shippingAddress,
    initiateOrder
  ]);

  return (
    <Box>
      <Card
        variant="outlined"
        sx={{
          mb: { xs: 2, md: 3 },
          borderRadius: 3,
          border: "1px solid #e9ecef",
          boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
        }}
      >
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={1.5}
            mb={2}
            sx={{ flexWrap: { xs: "wrap", sm: "nowrap" } }}
          >
            <Payment
              sx={{
                color: "primary.main",
                fontSize: { xs: 24, md: 28 },
              }}
            />
            <Typography
              variant="h6"
              fontWeight={600}
              color="text.primary"
              sx={{ fontSize: { xs: "1rem", md: "1.25rem" } }}
            >
              Order Summary
            </Typography>
          </Stack>

          <OrderItemsList
            items={items}
            formatPrice={formatPriceWithOptionalLocal}
          />

          <OrderTotals
            subtotal={totals.subtotal}
            discount={totals.discount}
            deliveryFee={totals.deliveryFee}
            payable_total={totals.payable_total}
            formatPrice={formatPriceWithOptionalLocal}
          />
        </CardContent>
      </Card>
      <BankDetailsCard details={bankAccountDetails} />

      <PhotoOrPdfUpload handlePaymentAndOrder={handlePaymentAndOrder} onPaymentSuccess={onPaymentSuccess} onPaymentFailure={onPaymentFailure} />

      <Box sx={{ mt: { xs: 1.5, md: 2 }, textAlign: "center", px: { xs: 1, md: 0 } }}>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: { xs: "0.75rem", md: "0.875rem" } }}
        >
          By placing your order, you agree to our Terms of Service
        </Typography>
      </Box>

      <OrderSuccessModal
        open={showSuccessModal}
        onContinueShopping={() => setShowSuccessModal(false)}
        onViewOrders={() => setShowSuccessModal(false)}
      />

      <OrderFailedModal open={showFailureModal}
        onContinueShopping={() => setShowSuccessModal(false)}
        onViewOrders={() => setShowSuccessModal(false)} />

      <ProcessingPaymentDialog open={isFinalizingPayment} />
    </Box>
  );
};