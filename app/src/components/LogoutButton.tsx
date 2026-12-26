"use client";

import { useState } from "react";
import axios from "axios";
import { Alert, Box, Button } from "@mui/material";

export default function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    setError(false);
    try {
      await axios.post("/api/auth/logout", null, { timeout: 10000 });
      window.location.replace("/login");
    } catch {
      setError(true);
      setLoading(false);
    }
  }

  return (
    <Box sx={{ mt: "auto", pt: 3 }}>
      <Button fullWidth variant="outlined" onClick={handleLogout}
        disabled={loading} sx={{ color: "white", borderColor: "rgba(255,255,255,0.5)", "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,0.08)" } }}>
        {loading ? "Saindo..." : "Sair"}
      </Button>
      {error && <Alert severity="error" sx={{ mt: 1 }}>Não foi possível sair. Tente novamente.</Alert>}
    </Box>
  );
}