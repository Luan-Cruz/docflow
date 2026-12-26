"use client";

import { useState, type FormEvent } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { Box, Stack, Typography, TextField, Button, Alert } from "@mui/material";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setMessage("");
    setLoading(true);

    try {
      await axios.post(
        "/api/auth/login",
        { email: email.trim(), password },
        { timeout: 15000 },
      );
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      setMessage(typeof message === "string" ? message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", bgcolor: "#FFF7ED", color: "#431407" }}>
      <Box sx={{ display: { xs: "none", md: "flex" }, width: "45%", bgcolor: "secondary.main", color: "white", p: 8, flexDirection: "column", justifyContent: "center", gap: 3 }}>
        <Typography variant="h3" sx={{ fontWeight: 700 }}>Doc<Box component="span" sx={{ color: "#FB923C" }}>Flow</Box></Typography>
        <Typography variant="h4" sx={{ fontWeight: 600 }}>Seus documentos. Seus processos. Tudo conectado.</Typography>
        <Typography>Gerenciamento e tramitação de documentos.</Typography>
      </Box>
      <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", p: 3 }}>
        <Stack component="form" onSubmit={handleSubmit} spacing={3} sx={{ width: "100%", maxWidth: 400 }}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Bem-vindo de volta!</Typography>
          <Typography>Entre com suas credenciais.</Typography>
          <TextField label="E-mail" type="email" autoComplete="username" required fullWidth value={email} onChange={(event) => setEmail(event.target.value)} />
          <TextField label="Senha" type="password" autoComplete="current-password" required fullWidth value={password} onChange={(event) => setPassword(event.target.value)} />
          <Button type="submit" variant="contained" size="large" fullWidth disabled={loading}>{loading ? "Entrando..." : "Entrar"}</Button>
          {message && <Alert severity="error">{message}</Alert>}
          <Typography variant="caption" sx={{ textAlign: "center" }}>DocFlow © 2026</Typography>
        </Stack>
      </Box>
    </Box>
  );
}