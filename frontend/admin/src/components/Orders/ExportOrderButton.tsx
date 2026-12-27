import React from 'react';
import { AssessmentOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { toast } from "sonner";
import * as XLSX from 'xlsx';
import type { EcommerceOrderRow } from "../../types/order";

interface ExportOrdersButtonProps {
  orders: EcommerceOrderRow[];
}

const ExportOrdersButton: React.FC<ExportOrdersButtonProps> = ({ orders }) => {

  const handleExport = () => {
    if (!orders || orders.length === 0) {
      toast.error("No orders available to export.");
      return;
    }

    const data = orders.map((order) => ({
      "Customer Name": order.user_name,
      "Email": order.email_address,
      "Phone": order.phone_number,
      "Product": order.product_name,
      "Quantity": order.quantity,
      "Address": order.address,
      "Payment": order.payment_file_url || "Not provided",
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    XLSX.utils.book_append_sheet(wb, ws, 'Orders');

    // Generate file name with today's date
    const today = new Date().toISOString().split('T')[0];
    const fileName = `orders-report-${today}.xlsx`;

    // Download File
    XLSX.writeFile(wb, fileName);
    toast.success("Orders exported successfully!");
  };

  return (
    <Button
      variant="contained"
      startIcon={<AssessmentOutlined />} 
      onClick={handleExport}
      sx={{
        textTransform: 'none',
        borderRadius: 2,
        backgroundColor: '#7360F2',
        '&:hover': {
          backgroundColor: '#5b48d8',
        },
      }}
    >
      Export Orders
    </Button>
  );
};

export default ExportOrdersButton;