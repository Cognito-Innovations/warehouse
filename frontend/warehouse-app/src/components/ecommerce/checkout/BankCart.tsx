import { Card, CardContent, Stack, Typography, Box, IconButton } from "@mui/material";
import { ContentCopy } from "@mui/icons-material";
import { toast } from "sonner";

interface BankAccountDetails {
  account_number: string;
  name: string;
  currency: string;
  cvv: string;
}

interface BankDetailsCardProps {
  details: BankAccountDetails;
}

export const BankDetailsCard: React.FC<BankDetailsCardProps> = ({ details }) => {
  const copyToClipboard = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}`);
    }
  };

  const detailRows = [
    { label: "Account Number", value: details.account_number },
    { label: "Account Name", value: details.name },
    { label: "Currency", value: details.currency },
    { label: "CVV", value: details.cvv },
  ];

  return (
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
        <Typography
          variant="h6"
          fontWeight={600}
          color="text.primary"
          mb={2}
          sx={{ fontSize: { xs: "1rem", md: "1.25rem" } }}
        >
          Bank Details
        </Typography>

        <Stack spacing={1.5}>
          {detailRows.map(({ label, value }) => (
            <Box
              key={label}
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
                p: 1.5,
                borderRadius: 2,
                bgcolor: "grey.50",
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary">
                  {label}
                </Typography>
                <Typography fontWeight={600} sx={{ wordBreak: "break-all" }}>
                  {value || "—"}
                </Typography>
              </Box>
              <IconButton
                size="small"
                aria-label={`Copy ${label}`}
                onClick={() => copyToClipboard(label, value)}
                disabled={!value}
              >
                <ContentCopy fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
};