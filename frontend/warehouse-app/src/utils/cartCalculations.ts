import { getCartItemPricingSummary } from "./priceUtils";

export interface CartTotals {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  platform_fee: number;
  display_total: number;
  payable_total: number;
}

export const calculateCartTotals = (
    cartItems: any[],
    selectedItemIds: Set<string>,
    currency?: string,
    currencySymbol?: string,
    totalDeliveryFee: number = 0
): CartTotals => {
    if (!cartItems || cartItems.length === 0)
        return emptyTotals();

    const selectedItems = cartItems.filter((item) => 
        selectedItemIds.has(item.product_id)
    );

    if (selectedItems.length === 0)
        return emptyTotals();

    let subtotal = 0;
    let discount = 0;

    selectedItems.forEach((item) => {
        if (typeof item.total_price === "number") {
          subtotal += item.total_price;
        } else {
          const p = getCartItemPricingSummary(item, currencySymbol);

          subtotal += p.originalUnitPrice * p.quantity;
          discount += p.discountTotal;
        }
    });


    const discountedSubTotal = subtotal - discount;

    const baseTotal = discountedSubTotal + totalDeliveryFee;
    // const platformFee = baseTotal * 0.05; //TODO: Uncomment When we need to consider platform fee
    const platformFee = 0
    return {
        subtotal: round(subtotal),
        discount: round(discount),
        deliveryFee: round(totalDeliveryFee),
        platform_fee: round(platformFee),
        display_total: round(baseTotal),
        payable_total: round(baseTotal + platformFee),
    };
};

const round = (value: number) => Number(value.toFixed(2));

const emptyTotals = (): CartTotals => ({
    subtotal: 0,
    discount: 0,
    deliveryFee: 0,
    platform_fee: 0,
    display_total: 0,
    payable_total: 0,
});