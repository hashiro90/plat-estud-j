"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { useEffect } from "react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="app-error-state" role="alert">
      <span><AlertTriangle size={25} /></span>
      <h1>Não foi possível carregar seus dados.</h1>
      <p>A conexão pode ter oscilado. Nenhuma alteração local foi descartada.</p>
      <button className="button button-primary" type="button" onClick={reset}><RefreshCw size={16} /> Tentar novamente</button>
      {error.digest && <small>Código: {error.digest}</small>}
    </div>
  );
}
