import { createInternalUser } from '../users/user-service';
import { useState } from "react";
import { AppLink, useAppRouter } from "../../core/router/router";
import { useAuth } from "../../core/auth/AuthProvider";
import { Input } from "../../shared/crm/input";
import { Button } from "../../shared/crm/button";
import {OpenAISettings} from '../integrations/OpenAISettings';
import { WhatsAppConnectPanel } from "../integrations/WhatsAppConnectPanel";
import { NoticeSettings } from "./CalendarNoticePopup";
import { normalizeOrganizationPreferences, type OrganizationSettings, type BusinessHoursSchedule, type OrganizationPreferences } from "./core/settings-service";

const dayNames = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const card = "space-y-3 rounded-2xl border border-slate-200 bg-white/85 p-4 text-slate-900 shadow-sm backdrop-blur-md sm:p-5";

const days = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"] as const;
type Props = {
  settings: OrganizationSettings | null;
  loading: boolean;
  error: string | null;
  onSave: (data: OrganizationPreferences, message: string) => Promise<void>;
  advanced: () => void;
  users: () => void;
  integrations: () => void;
};

export function SettingsHome({settings,loading,error,onSave,advanced,users,integrations}: Props) {
  const auth=useAuth(), {navigate}=useAppRouter();
  const canManage=auth.hasPermission('settings.manage');
  const canIntegrate=auth.hasPermission('integrations.manage');
  const canSeeUsers=auth.hasPermission('users.manage')||auth.hasPermission('users.view')||auth.hasPermission('roles.view')||auth.hasPermission('roles.manage');
  const [tab,setTab] = useState<"geral" | "avisos">("geral");
  const [whatsappOpen,setWhatsappOpen]=useState(false);
  const [logoutError,setLogoutError]=useState(false);
  async function logout(){
    try {await auth.signOut();navigate("/interno/entrar",{replace:true})} catch {setLogoutError(true)}
  }
  return <div className="hp-agenda flex min-h-dvh bg-gradient-to-br from-slate-100 via-emerald-50 to-white text-slate-900">
  <main className="min-w-0 flex-1 p-5 md:p-8">
    <div className="mx-auto max-w-5xl space-y-4 pb-32">
      <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold tracking-tight">Configurar</h1><div className="flex gap-2"><Button variant="outline" asChild><AppLink href="/tutoriais">Tutoriais</AppLink></Button><Button variant="outline" onClick={() => void logout()}>Sair</Button></div></header>
      <div className="flex gap-2" role="tablist" aria-label="Configurações"><Button role="tab" aria-selected={tab==="geral"} variant={tab==="geral"?"default":"outline"} onClick={()=>setTab("geral")}>Geral</Button><Button role="tab" aria-selected={tab==="avisos"} variant={tab==="avisos"?"default":"outline"} onClick={()=>setTab("avisos")}>Notificações</Button></div>

      {logoutError&&<p role="alert">Não foi possível sair. Tente novamente.</p>}
      {tab==="avisos" && auth.user && <NoticeSettings key={auth.user.id} uid={auth.user.id} ws="harpia" />}
      {tab==="geral" && <>
        {loading&&<p role="status">Carregando configurações…</p>}
        {error&&<p role="alert" className="text-destructive">{error}</p>}
        {settings&&<section className={card}>
          <h2 className="font-semibold">Workspace ativo</h2>
          {canManage && <p className="text-sm">{auth.hasPermission('tutorials.manage') ? 'Superadministrador · Pode criar e editar tutoriais' : 'Administrador · Pode consultar tutoriais'}</p>}
          <select aria-label="Workspace ativo" className="max-w-full rounded-md border bg-background p-2 text-sm" value={settings.id} disabled>
            <option value={settings.id}>{settings.company_name || "Hárpia Patrimonial"}</option>
          </select>
        </section>}
        {(canIntegrate||auth.hasPermission("integrations.view"))&&<section className={card}>
          <h2 className="font-semibold">Integrações</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {canIntegrate&&<div className="space-y-2 rounded-lg border border-border p-4">
              <h3 className="font-medium">WhatsApp</h3>
              <p className="text-sm text-muted-foreground">Conecte seu número ao CRM pelo WhatsApp Web.</p>
              <Button type="button" onClick={() => setWhatsappOpen(true)}>Conectar por QR Code</Button>
            </div>}
            <OpenAISettings/>
            <div className="space-y-2 rounded-lg border border-border p-4">
              <h3 className="font-medium">Canais e serviços</h3>
              <Button type="button" variant="outline" onClick={integrations}>Gerenciar integrações</Button>
            </div>
          </div>
        </section>}
        {settings&&<Schedule key={settings.id} value={settings} allowed={canManage} save={onSave}/>}
        {canSeeUsers&&<section className={card}>
          <h2 className="font-semibold">Contas e workspaces</h2>
          {auth.hasPermission('users.manage')&&settings&&<SupportAccess workspace={settings.company_name || 'Hárpia Patrimonial'} />}
          <Button variant="outline" onClick={users}>Usuários e acessos</Button>
        </section>}
      </>}
      <Button type="button" variant="outline" onClick={advanced}>Configurações avançadas</Button>
    </div>
    {whatsappOpen&&canIntegrate&&<WhatsAppConnectPanel onClose={()=>setWhatsappOpen(false)}/>}
  </main></div>;
}

function Schedule({value,allowed,save}:{value: OrganizationSettings; allowed:boolean; save: Props["onSave"]}) {
  const [hours,setHours]=useState(()=>{
    const p=normalizeOrganizationPreferences(value.preferences);
    return {timezone:p.regional.timezone,days:days.map(key=>p.crm.businessHours[key])};
  });
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const [problem,setProblem]=useState("");
  const reset=()=>{setProblem("");setSaved(false)};
  const updateDay = (index: number, patch: Partial<typeof hours.days[number]>) => {
    reset(); setHours(previous => ({ ...previous, days: previous.days.map((day, i) => i === index ? { ...day, ...patch } : day) }));
  };
  async function submit() {
    if(busy||!allowed)return;
    reset();
    const timezone=hours.timezone.trim();
    try { new Intl.DateTimeFormat("pt-BR",{timeZone:timezone}) } catch { setProblem("Fuso horário inválido.");return }
    if(hours.days.some(d=>d.enabled&&(!d.start||!d.end||d.start>=d.end))){
      setProblem("Em cada dia habilitado, informe o fim após o início.");return;
    }
    setBusy(true);
    try{
      const businessHours=Object.fromEntries(days.map((id,index)=>[id,hours.days[index]])) as BusinessHoursSchedule;
      await save({regional:{timezone},crm:{businessHours}},"Configurações salvas.");
      setSaved(true);
    }catch{setProblem("Não foi possível salvar o horário. Tente novamente.")}
    finally{setBusy(false)}
  }
  return <form onSubmit={event => { event.preventDefault(); void submit(); }} className="space-y-4">
      <fieldset disabled={!allowed || busy} className="grid gap-4">
        <section className={card}>
          <h2 className="font-semibold">Horário de atendimento</h2>
          <label className="block space-y-1 text-sm">Fuso horário<Input list="harpia-timezones" value={hours.timezone} onChange={event => {reset(); setHours({ ...hours, timezone: event.target.value });}} required /><datalist id="harpia-timezones">{["America/Sao_Paulo","America/Manaus","America/Cuiaba","America/Rio_Branco","America/Noronha","America/Belem","America/Fortaleza"].map(zone=><option key={zone} value={zone}/>)}</datalist></label>
          {hours.days.map((day, index) => <div key={dayNames[index]} className="grid grid-cols-[minmax(5rem,1fr)_1fr_1fr] items-center gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={day.enabled} onChange={event => updateDay(index, { enabled: event.target.checked })} />{dayNames[index]}</label>
            <Input type="time" onClick={event => { try { event.currentTarget.showPicker?.(); } catch { /* Keyboard editing remains available. */ } }} aria-label={`Início ${dayNames[index]}`} value={day.start} disabled={!day.enabled} required onChange={event => updateDay(index, { start: event.target.value })} />
            <Input type="time" onClick={event => { try { event.currentTarget.showPicker?.(); } catch { /* Keyboard editing remains available. */ } }} aria-label={`Fim ${dayNames[index]}`} value={day.end} disabled={!day.enabled} required onChange={event => updateDay(index, { end: event.target.value })} />
          </div>)}
        </section>

      </fieldset>
      {!allowed && <p className="text-sm">Somente leitura. A edição do horário está disponível para a administração deste perfil.</p>}
      {allowed && <Button type="submit" disabled={busy}>Salvar horário</Button>}
      {saved && <p role="status">Configurações salvas.</p>}
      {problem && <p role="alert" className="text-destructive">{problem}</p>}
    </form>;
}

function SupportAccess({workspace}:{workspace:string}) {
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget;
    const values=new FormData(form);
    const fullName=String(values.get('name')||'').trim();
    if(fullName.length<2){setNotice('Informe o nome completo.');return}
    setBusy(true);
    setNotice('');
    try {
      const result=await createInternalUser({fullName,email:String(values.get('email')||'').trim(),
        password:String(values.get('password')||''),groupIds:[],permissionOverrides:[]});
      form.reset();
      setNotice(result.warning||result.accessApplied===false?'Conta criada. Revise o acesso em Usuários e acessos.':'Acesso criado. Configure as permissões em Usuários e acessos.');
    }catch{
      setNotice('Não foi possível confirmar a criação. Confira a lista de usuários antes de tentar novamente.');
    }finally{
      const field=form.elements.namedItem('password');
      if(field instanceof HTMLInputElement)field.value='';
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="space-y-3">
    <label className="block space-y-1 text-sm">Tipo de acesso
      <select className="block w-full rounded-md border bg-background p-2" disabled>
        <option>Criar conta de suporte neste workspace · {workspace}</option>
      </select>
    </label>
    <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm">Nome<Input name="name" minLength={2} maxLength={120} required /></label>
        <label className="space-y-1 text-sm">E-mail<Input name="email" type="email" required /></label>
        <label className="space-y-1 text-sm">Senha inicial<Input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      </div>
    <Button type="submit" disabled={busy}>{busy?'Criando…':'Criar acesso'}</Button>
    {notice&&<p role="status">{notice}</p>}
  </form>
}
