import Link from "next/link";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-sm space-y-6 text-center">
        <h1 className="text-2xl font-bold">Recuperar Contraseña</h1>
        <p className="text-sm text-muted">
          Pide a un administrador de la polla un enlace para crear una contraseña nueva. El enlace
          funciona una sola vez y vence en 24 horas.
        </p>
        <p className="text-sm text-muted">
          <Link href="/login" className="text-primary hover:underline">
            Volver a iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
