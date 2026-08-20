"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";

export function AuthSubmitButton({ idleLabel }: { idleLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="button button-primary login-button" type="submit" disabled={pending}>
      {pending ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}
      {pending ? "Aguarde…" : idleLabel}
    </button>
  );
}
