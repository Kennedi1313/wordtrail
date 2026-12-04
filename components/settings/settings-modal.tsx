"use client";
import { FormModal, FormField } from "@/components/shared/form-modal";

import { FormEvent, useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useWordtrail } from "@/hooks/use-wordtrail";

export function SettingsModal({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const { settings, setSettings, ready } = useWordtrail();
  const router = useRouter();
  const pathname = usePathname();
  const [goal, setGoal] = useState(String(settings.dailyGoal));
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (ready) setGoal(String(settings.dailyGoal));
  }, [ready, settings.dailyGoal]);
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 2500);
    return () => window.clearTimeout(timer);
  }, [saved]);
  function close() {
    if (standalone) router.push("/");
    else router.replace(pathname);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const dailyGoal = Number(goal);
    if (
      saving ||
      !Number.isInteger(dailyGoal) ||
      dailyGoal < 1 ||
      dailyGoal > 1440
    )
      return;
    setError("");
    setSaving(true);
    setSaved(false);
    try {
      await setSettings({ ...settings, dailyGoal });
      if (standalone) close();
      else setSaved(true);
    } catch {
      setError("Não foi possível salvar as configurações.");
    } finally {
      setSaving(false);
    }
  }
  const [error, setError] = useState("");
  return (
    <FormModal
      title="Configurações"
      context="SEU CANTINHO"
      onClose={close}
      onSubmit={save}
      disabled={!ready || saving}
      submitLabel={saving ? "Salvando no servidor…" : "Salvar configurações"}
    >
      <FormField label="Meta diária de leitura (minutos)">
        <input
          className="field"
          id="daily-goal-modal"
          type="number"
          min="1"
          max="1440"
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
        />
      </FormField>
      {!standalone && (
        <FormField label="Aparência">
          <select
            className="field"
            id="theme-modal"
            value={settings.theme}
            onChange={(event) =>
              setSettings({
                ...settings,
                theme: event.target.value as "system" | "light" | "dark",
              })
            }
          >
            <option value="system">Usar preferência do sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </FormField>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={`toast ${saved ? "show" : ""}`} role="status">
        {saved && "Configurações salvas."}
      </div>
    </FormModal>
  );
}
