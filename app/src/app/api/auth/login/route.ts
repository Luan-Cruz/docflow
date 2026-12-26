import axios from "axios";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
      return NextResponse.json({ message: "Informe e-mail e senha." }, { status: 400 });
    }

    const apiUrl = process.env.API_URL;
    if (!apiUrl) {
      return NextResponse.json({ message: "API não configurada." }, { status: 500 });
    }

    const { data } = await axios.post<{ access_token: string; user: { id: number; name: string; email: string } }>(
      `${apiUrl}/auth/login`,
      { email: body.email, password: body.password },
      { timeout: 10000 },
    );

    if (typeof data.access_token !== "string" || !data.access_token) {
      return NextResponse.json({ message: "Resposta inválida da API." }, { status: 502 });
    }

    const response = NextResponse.json({ user: data.user });
    response.cookies.set("docflow_session", data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 8 * 60 * 60,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      if (status === 401 || status === 400 || status === 429) {
        return NextResponse.json(
          { message: status === 401 ? "E-mail ou senha inválidos." : status === 429 ? "Muitas tentativas. Tente novamente mais tarde." : "Confira os dados informados." },
          { status },
        );
      }
    }
    return NextResponse.json({ message: "Não foi possível conectar ao serviço de autenticação." }, { status: 502 });
  }
}