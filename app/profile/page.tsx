"use client";
import { SuccessToast, useSuccessToast } from "@/components/shared/success-toast";

import { LogOut } from "lucide-react";
import { FormEvent, useState } from "react";
import { useWordtrail } from "@/hooks/use-wordtrail";
import { FormField } from "@/components/shared/form-modal";
import { ProfileAvatar } from "@/components/shared/profile-avatar";

export default function ProfilePage() {
  const { ready, user } = useWordtrail();
  return ready && user ? (
    <AccountForm key={user.id} />
  ) : (
    <main aria-busy="true">Carregando perfil…</main>
  );
}

function AccountForm() {
  const { profile, user, updateProfile, settings, setSettings, signOut } =
    useWordtrail();
  const [name, setName] = useState(profile.displayName);
  const [pronouns, setPronouns] = useState(profile.pronouns);
  const [goal, setGoal] = useState(String(settings.dailyGoal));
  const [theme, setTheme] = useState(settings.theme);
  const [busy, setBusy] = useState(false);
  const toast = useSuccessToast();
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    toast.clear();
    setError("");
    setBusy(true);
    try {
      if (
        name.trim() !== profile.displayName ||
        pronouns.trim() !== profile.pronouns
      )
        await updateProfile({ displayName: name, pronouns });
      if (Number(goal) !== settings.dailyGoal || theme !== settings.theme)
        await setSettings((current) => ({
          ...current,
          dailyGoal: Number(goal),
          theme,
        }));
      toast.show("Perfil salvo.");
    } catch {
      setError("Não foi possível concluir o salvamento. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="profile-page">
      <header className="page-intro">
        <h1>Meu perfil</h1>

        <div className="profile-identity">
          <ProfileAvatar
            photoUrl={profile.photoUrl}
            name={profile.displayName}
          />
          <div>
            <strong>{profile.displayName}</strong>
            <p>{user?.email}</p>
          </div>
        </div>
        <button
          className="profile-signout"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await signOut();
            } catch {
              setError("Não foi possível sair da conta.");
              setBusy(false);
            }
          }}
        >
          <LogOut size={16} aria-hidden="true" /> Sair da conta
        </button>
      </header>
      <form onSubmit={save} className="profile-form">
        <section>
          <h2>Dados do perfil</h2>
          <FormField label="Nome de exibição">
            <input
              className="field"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <FormField label="Pronomes">
            <input
              className="field"
              placeholder="Ex.: ela/dela"
              value={pronouns}
              onChange={(e) => setPronouns(e.target.value)}
            />
          </FormField>
        </section>
        <section>
          <h2>Preferências de leitura</h2>
          <FormField label="Meta diária de leitura (minutos)">
            <input
              className="field"
              type="number"
              min="1"
              max="1440"
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </FormField>
          <FormField label="Aparência">
            <select
              className="field"
              value={theme}
              onChange={(e) => setTheme(e.target.value as typeof theme)}
            >
              <option value="system">Usar preferência do sistema</option>
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
            </select>
          </FormField>
        </section>
        <div className="profile-save">
          <button className="button" disabled={busy || !name.trim()}>
            {busy ? "Salvando…" : "Salvar alterações"}
          </button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      <SuccessToast text={toast.text} />
    </section>
  );
}
