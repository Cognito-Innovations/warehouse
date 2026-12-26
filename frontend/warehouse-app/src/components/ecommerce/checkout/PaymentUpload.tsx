import { UploadFileOutlined } from "@mui/icons-material";
import Box from "@mui/material/Box";
import {Button, Typography} from "@mui/material";
import { useState } from "react";
import { toast } from "sonner";
import { ecommerceService } from "@/services/ecommerce.service";

interface PayPalPaymentConfig {
  orderId: string;
  orderCurrency: string;
}
interface PhotoOrPdfUploadProps {
  onPaymentSuccess: () => void;
  handlePaymentAndOrder: () => Promise<PayPalPaymentConfig | undefined>;
  onPaymentFailure: () => void;
}

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp"
]);

const PhotoOrPdfUpload: React.FC<PhotoOrPdfUploadProps> = ({
  onPaymentSuccess,
  handlePaymentAndOrder,
  onPaymentFailure
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false)
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const lastDotIndex = file.name.lastIndexOf(".");
    const extension =
      lastDotIndex > 0 ? file.name.slice(lastDotIndex + 1).toLowerCase() : "";
    const isImage =
      IMAGE_EXTENSIONS.has(extension) && file.type.startsWith("image/");
    const isPdf = extension === "pdf" && file.type === "application/pdf";

    if (!isImage && !isPdf) {
      toast.error("Please upload a valid image or PDF file.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);

    try{
      setIsLoading(true)
      const paymentConfig = await handlePaymentAndOrder()
      if(paymentConfig?.orderId){
        await ecommerceService.processOrderByImage(paymentConfig.orderId, file)
        onPaymentSuccess()
      }
    } catch(err){
      onPaymentFailure()
      console.log(err)
    } finally{
      setIsLoading(false)
    }
    
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Button
        component="label"
        variant="outlined"
        startIcon={<UploadFileOutlined />}
        fullWidth
      >
        { isLoading ? "Processing..." : 'Upload Payment Image or PDF'}
        <input
          type="file"
          hidden
          accept=".jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.pdf"
          onChange={handleFileChange}
        />
      </Button>

      {selectedFile && (
        <Typography variant="body2" color="text.secondary" mt={1}>
          Selected: {selectedFile.name}
        </Typography>
      )}
    </Box>
  );
};

export default PhotoOrPdfUpload;