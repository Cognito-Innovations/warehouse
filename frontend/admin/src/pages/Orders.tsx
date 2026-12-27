import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import { toast } from "sonner";

import { getOrders } from "../services/api.services";
import TopNavbar from "../components/Layout/TopNavbar";
import OrdersTable from "../components/Orders/OrdersTable";
import type { ColumnDefinition } from "../types/table";
// import EditOrderStatusModal from "../components/Orders/EditOrderStatusModal";
import ExportOrdersButton from "../components/Orders/ExportOrderButton";
import type { EcommerceOrderRow } from "../types/order";

const Orders: React.FC = () => {
  const [orders, setOrders] = useState<EcommerceOrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  // const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getOrders();
      setOrders(response);
    } catch (error) {
      toast.error("Error fetching orders:");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const columns: ColumnDefinition<EcommerceOrderRow>[] = [
    {
      header: "Customer",
      cell: (row) => <Typography variant="body2">{row.user_name}</Typography>,
      width: "15%",
    },
    {
      header: "Email",
      cell: (row) => <Typography variant="body2">{row.email_address}</Typography>,
      width: "15%",
    },
    {
      header: "Phone",
      cell: (row) => <Typography variant="body2">{row.phone_number}</Typography>,
      width: "12%",
    },
    {
      header: "Product",
      cell: (row) => <Typography variant="body2">{row.product_name}</Typography>,
      width: "18%",
    },
    {
      header: "Quantity",
      cell: (row) => <Typography variant="body2">{row.quantity}</Typography>,
      width: "10%",
    },
    {
      header: "Address",
      cell: (row) => <Typography variant="body2">{row.address}</Typography>,
      width: "20%",
    },
    {
      header: "Payment",
      cell: (row) => row.payment_file_url ? (
        <Typography
          component="a"
          href={row.payment_file_url}
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
        >
          View payment
        </Typography>
      ) : (
        <Typography variant="body2">Not provided</Typography>
      ),
      width: "10%",
    },
  ];

  // TODO: Uncomment when order status edit action is enabled
  // const handleEditStatus = useCallback((id: string | number) => {
  //   const idStr = typeof id === 'string' ? id : id.toString();
  //   const row = orders.find((r) => r.id === idStr);
  //   if (row) {
  //     setSelectedOrder(row);
  //   }
  // }, [orders]);

  // const handleCloseModal = useCallback(() => {
  //   setSelectedOrder(null);
  // }, []);

  return (
    <Box>
      <TopNavbar pageTitle="Orders" />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 2, my: 2 }}>
        <ExportOrdersButton orders={orders} />
      </Box>

      <Box sx={{ px: { xs: 0, sm: 2 } }}>
        <OrdersTable
          rows={orders}
          columns={columns}
          loading={loading}
          noDataMessage="No orders available"
          getIdentifier={(row) => row.email_address}
        />
      </Box>

      {/* TODO: Uncomment when order status edit flow is finalized */}
      {/* <EditOrderStatusModal
        open={!!selectedOrder}
        onClose={handleCloseModal}
        orderId={selectedOrder?.id || ''}
        orderNumber={selectedOrder?.order_number || ''}
        currentStatus={selectedOrder?.status || ''}
        statusOptions={ORDER_STATUS_OPTIONS}
        onOrderUpdated={fetchOrders}
      /> */}
    </Box>
  );
};

export default Orders;
