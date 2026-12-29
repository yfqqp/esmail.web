"use client";

import { SocialPlatformIcon } from "../../components/social-platform-icon";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Platform = "github" | "instagram" | "linkedin" | "telegram" | "youtube" | "x" | "tiktok" | "website" | "vk" | "tellonym" | "other";
type SocialLink = { id: string; platform: Platform; displayName: string; username: string; url: string; isVisible: boolean; sortOrder: number };

function isSocialLink(value: unknown): value is SocialLink {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SocialLink>;
  const allowedPlatforms: Platform[] = ["github", "instagram", "linkedin", "telegram", "youtube", "x", "tiktok", "website", "vk", "tellonym", "other"];
  if (typeof item.id !== "string" || !item.id || item.id.length > 160) return false;
  if (typeof item.platform !== "string" || !allowedPlatforms.includes(item.platform as Platform)) return false;
  if (typeof item.displayName !== "string" || !item.displayName.trim() || item.displayName.length > 80) return false;
  if (typeof item.username !== "string" || !item.username.trim() || item.username.length > 120) return false;
  if (typeof item.url !== "string" || item.url.length > 2048) return false;
  try {
    const url = new URL(item.url);
    if (url.protocol !== "https:" || url.username || url.password) return false;
  } catch { return false; }
  return typeof item.isVisible === "boolean" && Number.isSafeInteger(item.sortOrder)
    && Number(item.sortOrder) >= 0 && Number(item.sortOrder) <= 10000;
}
const platformHosts: Partial<Record<Platform, string[]>> = {
  github: ["github.com"],
  instagram: ["instagram.com"],
  linkedin: ["linkedin.com"],
  telegram: ["t.me", "telegram.me", "telegram.org"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com", "twitter.com"],
  tiktok: ["tiktok.com"],
  vk: ["vk.com"],
  tellonym: ["tellonym.me"]
};
function isPlatformUrlAllowed(platform: Platform, url: URL) {
  const allowed = platformHosts[platform];
  return !allowed || allowed.some(host => url.hostname === host || url.hostname.endsWith("." + host));
}
const platforms: { value: Platform; label: string }[] = [
  { value: "github", label: "GitHub" }, { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" }, { value: "telegram", label: "Telegram" },
  { value: "youtube", label: "YouTube" }, { value: "x", label: "X" },
  { value: "tiktok", label: "TikTok" }, { value: "vk", label: "VK" }, { value: "tellonym", label: "Tellonym" }, { value: "website", label: "Website" }, { value: "other", label: "Other" }
];
const platformHome: Record<Platform, string> = {
  github: "https://github.com/", instagram: "https://instagram.com/", linkedin: "https://linkedin.com/in/",
  telegram: "https://t.me/", youtube: "https://youtube.com/", x: "https://x.com/", tiktok: "https://tiktok.com/@",
  vk: "https://vk.com/", tellonym: "https://tellonym.me/", website: "https://", other: "https://"
};
function suggestedProfileUrl(platform: Platform, username: string) {
  const handle = username.trim().replace(/^@/, "");
  const prefix: Partial<Record<Platform, string>> = {
    github: "https://github.com/", instagram: "https://instagram.com/", linkedin: "https://linkedin.com/in/",
    telegram: "https://t.me/", youtube: "https://youtube.com/@", x: "https://x.com/", tiktok: "https://tiktok.com/@",
    vk: "https://vk.com/", tellonym: "https://tellonym.me/"
  };
  return prefix[platform] ? prefix[platform] + encodeURIComponent(handle) : "";
}
const empty = (): SocialLink => ({ id: crypto.randomUUID().replace(/-/g, ""), platform: "github", displayName: "GitHub", username: "", url: "https://github.com/", isVisible: true, sortOrder: 0 });

export function SocialLinksManager({ csrfToken, locale }: { csrfToken: string; locale: "ar" | "en" | "ru" }) {
  const ar = locale === "ar";
  const ru = locale === "ru";
  const words = ar
    ? { title: "حساباتي وروابطي", desc: "أدر حساباتك هنا. الحساب المخفي لا يظهر للزوار، وتبقى بياناته محفوظة.", add: "إضافة حساب", retry: "إعادة تحميل الحسابات", platform: "المنصة", name: "الاسم الظاهر", username: "اسم المستخدم", url: "رابط الحساب", order: "الترتيب", visible: "ظاهر للزوار", hidden: "مخفي", save: "حفظ الحساب", cancel: "إلغاء", edit: "تعديل", hide: "إخفاء", show: "إظهار", remove: "حذف", empty: "لم تضف حسابات بعد.", saved: "تم حفظ الحساب.", failed: "تعذر حفظ التغيير. حاول مرة أخرى.", confirm: "هل تريد حذف هذا الحساب نهائيًا؟", moveUp: "رفع للأعلى", moveDown: "تنزيل للأسفل", preview: "معاينة الحساب", search: "ابحث بالاسم أو المنصة أو اسم المستخدم", all: "الكل", visibleCount: "ظاهر", hiddenCount: "مخفي", total: "الإجمالي", clearFilters: "مسح عوامل التصفية", results: "حسابات معروضة", noMatches: "لا توجد حسابات تطابق عوامل التصفية.", copyLink: "نسخ الرابط", copied: "تم نسخ الرابط.", copyFailed: "تعذّر النسخ من هذا المتصفح.", invalidDraft: "تحقق من الاسم واسم المستخدم والترتيب، واستخدم رابط HTTPS صالحاً دون بيانات دخول.", reorderHint: "امسح البحث وعوامل التصفية لإعادة ترتيب القائمة كاملة.", showFiltered: "إظهار النتائج المحددة", hideFiltered: "إخفاء النتائج المحددة", bulkDone: "تم تحديث ظهور {count} حسابات.", bulkPartial: "تم تحديث {done} حسابات وتعذر تحديث {failed}.", bulkNoop: "لا توجد حسابات تحتاج إلى تغيير.", confirmBulkHide: "سيتم إخفاء {count} حسابات عن الزوار. هل تريد المتابعة؟" }
    : ru
      ? { title: "Мои аккаунты и ссылки", desc: "Управляйте ссылками здесь. Скрытые аккаунты не видны посетителям.", add: "Добавить аккаунт", retry: "Обновить аккаунты", platform: "Платформа", name: "Отображаемое имя", username: "Имя пользователя", url: "Ссылка на аккаунт", order: "Порядок", visible: "Показывать посетителям", hidden: "Скрыт", save: "Сохранить", cancel: "Отмена", edit: "Изменить", hide: "Скрыть", show: "Показать", remove: "Удалить", empty: "Аккаунтов пока нет.", saved: "Аккаунт сохранён.", failed: "Не удалось сохранить изменения.", confirm: "Удалить этот аккаунт навсегда?", moveUp: "Выше", moveDown: "Ниже", preview: "Предпросмотр", search: "Поиск по имени, платформе или логину", all: "Все", visibleCount: "Видимые", hiddenCount: "Скрытые", total: "Всего", clearFilters: "Сбросить фильтры", results: "аккаунтов показано", noMatches: "Нет аккаунтов по выбранным фильтрам.", copyLink: "Копировать ссылку", copied: "Ссылка скопирована.", copyFailed: "Буфер обмена недоступен.", invalidDraft: "Проверьте имя, логин и порядок. Укажите корректную HTTPS-ссылку без данных авторизации.", reorderHint: "Сбросьте поиск и фильтры, чтобы изменить порядок всего списка.", showFiltered: "Показать выбранные результаты", hideFiltered: "Скрыть выбранные результаты", bulkDone: "Обновлено аккаунтов: {count}.", bulkPartial: "Обновлено: {done}; не удалось: {failed}.", bulkNoop: "Нет аккаунтов для изменения.", confirmBulkHide: "Аккаунты ({count}) будут скрыты от посетителей. Продолжить?" }
      : { title: "My accounts and links", desc: "Manage your social accounts here. Hidden accounts stay saved but are not shown to visitors.", add: "Add account", retry: "Reload accounts", platform: "Platform", name: "Display name", username: "Username", url: "Account URL", order: "Order", visible: "Visible to visitors", hidden: "Hidden", save: "Save account", cancel: "Cancel", edit: "Edit", hide: "Hide", show: "Show", remove: "Delete", empty: "No accounts added yet.", saved: "Account saved.", failed: "Could not save this change.", confirm: "Permanently delete this account?", moveUp: "Move up", moveDown: "Move down", preview: "Account preview", search: "Search by name, platform or username", all: "All", visibleCount: "Visible", hiddenCount: "Hidden", total: "Total", clearFilters: "Clear filters", results: "accounts shown", noMatches: "No accounts match these filters.", copyLink: "Copy link", copied: "Link copied.", copyFailed: "Clipboard access is unavailable.", invalidDraft: "Check the display name, username and order. Use a valid HTTPS URL without embedded credentials.", reorderHint: "Clear search and filters to reorder the complete list.", showFiltered: "Show filtered accounts", hideFiltered: "Hide filtered accounts", bulkDone: "Visibility updated for {count} accounts.", bulkPartial: "Updated {done}; failed {failed}.", bulkNoop: "No accounts need changing.", confirmBulkHide: "Hide {count} accounts from visitors? Continue?" };
  const [items, setItems] = useState<SocialLink[]>([]);
  const [draft, setDraft] = useState<SocialLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/social-links?admin=1", { cache: "no-store", credentials: "same-origin", signal });
    if (!response.ok) throw new Error("load");
    const payload = await response.json();
    if (!Array.isArray(payload.data) || !payload.data.every(isSocialLink)) throw new Error("invalid social links response");
    setItems(payload.data);
    setLoadFailed(false);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch(() => {
      if (!controller.signal.aborted) { setLoadFailed(true); setNotice(words.failed); }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [load, words.failed]);
  async function copySocialLink(url: string) {
    if (busy || loading) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(words.copied);
    } catch {
      setNotice(words.copyFailed);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || loading || !draft) return;
    let parsedUrl: URL | null = null;
    try { parsedUrl = new URL(draft.url.trim()); } catch { parsedUrl = null; }
    if (!draft.displayName.trim() || !draft.username.trim() || !Number.isSafeInteger(draft.sortOrder) || draft.sortOrder < 0 || draft.sortOrder > 10000 || !parsedUrl || parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || !isPlatformUrlAllowed(draft.platform, parsedUrl)) {
      setNotice(words.invalidDraft);
      return;
    }
    const normalizedDraft = { ...draft, displayName: draft.displayName.trim(), username: draft.username.trim(), url: parsedUrl.href };
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/social-links", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-csrf-token": csrfToken }, body: JSON.stringify(normalizedDraft) });
      if (!response.ok) throw new Error("save");
      await load(); setDraft(null); setNotice(words.saved);
    } catch { setNotice(words.failed); } finally { setBusy(false); }
  }
  async function toggle(item: SocialLink) {
    if (busy || loading || !canMutateList()) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/social-links", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-csrf-token": csrfToken }, body: JSON.stringify({ ...item, isVisible: !item.isVisible }) });
      if (!response.ok) throw new Error("toggle");
      await load();
    } catch { setNotice(words.failed); } finally { setBusy(false); }
  }

  async function setFilteredVisibility(visible: boolean) {
    if (busy || loading || !filteredItems.length || !canMutateList()) return;
    const targets = filteredItems.filter(item => item.isVisible !== visible);
    if (!targets.length) { setNotice(words.bulkNoop); return; }
    if (!visible && !window.confirm(words.confirmBulkHide.replace("{count}", String(targets.length)))) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/social-links", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ action: "bulk-visibility", ids: targets.map(item => item.id), isVisible: visible })
      });
      if (!response.ok) throw new Error("bulk-visibility");
      const payload: unknown = await response.json();
      const updated = payload && typeof payload === "object" ? (payload as { data?: { updated?: unknown } }).data?.updated : null;
      if (updated !== targets.length) throw new Error("bulk-visibility-count");
      await load();
      setNotice(words.bulkDone.replace("{count}", String(targets.length)));
    } catch {
      await load().catch(() => setLoadFailed(true));
      setNotice(words.failed);
    } finally { setBusy(false); }
  }
  async function move(item: SocialLink, direction: -1 | 1) {
    if (busy || loading || !canMutateList()) return;
    const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName));
    const index = ordered.findIndex(entry => entry.id === item.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    const normalized = ordered.map((entry, position) => ({ ...entry, sortOrder: (position + 1) * 10 }));
    setItems(normalized);
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/social-links", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-csrf-token": csrfToken }, body: JSON.stringify({ action: "reorder", items: normalized.map(entry => ({ id: entry.id })) }) });
      if (!response.ok) throw new Error("reorder");
      setNotice(locale === "ar" ? "تم تحديث ترتيب الحسابات." : locale === "ru" ? "Порядок аккаунтов обновлён." : "Account order updated.");
    } catch {
      await load().catch(() => setLoadFailed(true));
      setNotice(words.failed);
    } finally { setBusy(false); }
  }
  async function remove(item: SocialLink) {
    if (busy || loading || !window.confirm(words.confirm) || !canMutateList()) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/social-links?id=" + encodeURIComponent(item.id), { method: "DELETE", credentials: "same-origin", headers: { "x-csrf-token": csrfToken } });
      if (!response.ok) throw new Error("delete");
      await load();
    } catch { setNotice(words.failed); } finally { setBusy(false); }
  }
  const orderedItems = [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName));
  const normalizedQuery = query.trim().normalize("NFKC").toLocaleLowerCase();
  const filteredItems = orderedItems.filter(item => {
    const matchesQuery = !normalizedQuery || [item.displayName, item.username, item.url, item.platform].some(value => value.normalize("NFKC").toLocaleLowerCase().includes(normalizedQuery));
    const matchesVisibility = visibilityFilter === "all" || (visibilityFilter === "visible" ? item.isVisible : !item.isVisible);
    return matchesQuery && matchesVisibility;
  });
  const visibleCount = items.filter(item => item.isVisible).length;
  const hasActiveFilters = Boolean(normalizedQuery) || visibilityFilter !== "all";
  const hiddenCount = items.length - visibleCount;
  const inputStyle = { width: "100%", minHeight: 44, padding: "10px 12px", border: "1px solid #d6dbe2", borderRadius: 10, background: "#fff", color: "#0e1117", font: "inherit" };
  function draftHasChanges(value: SocialLink | null = draft) {
    if (!value) return false;
    const original = items.find((item) => item.id === value.id);
    if (original) return ["platform", "displayName", "username", "url", "isVisible", "sortOrder"].some((key) => value[key as keyof SocialLink] !== original[key as keyof SocialLink]);
    return value.platform !== "github" || value.displayName !== "GitHub" || value.username !== "" || value.url !== "https://github.com/" || !value.isVisible || value.sortOrder !== 0;
  }
  function mayReplaceDraft() {
    if (!draftHasChanges()) return true;
    return window.confirm(ar ? "لديك تغييرات غير محفوظة. هل تريد تجاهلها؟" : ru ? "Есть несохранённые изменения. Отменить их?" : "You have unsaved changes. Discard them?");
  }
  function closeDraft() {
    if (!mayReplaceDraft()) return;
    setDraft(null);
  }
  function canMutateList() {
    if (busy) return false;
    if (!draftHasChanges()) return true;
    const confirmed = window.confirm(ar ? "لديك تغييرات غير محفوظة. هل تريد تجاهلها قبل تعديل قائمة الحسابات؟" : ru ? "Есть несохранённые изменения. Отменить их перед изменением списка аккаунтов?" : "You have unsaved changes. Discard them before changing the account list?");
    if (!confirmed) return false;
    setDraft(null);
    return true;
  }
  return <section aria-labelledby="social-manager-title" aria-busy={busy || loading} style={{ margin: "24px 0", padding: "clamp(16px,3vw,26px)", border: "1px solid #dfe3e8", borderRadius: 18, background: "#fff", color: "#0e1117" }}>
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <div><p style={{ margin: 0, color: "#097969", fontSize: 11, letterSpacing: ".12em" }}>QAMARIYA / PROFILE</p><h2 id="social-manager-title" style={{ margin: "6px 0", fontSize: 22 }}>{words.title}</h2><p style={{ margin: 0, color: "#667085", fontSize: 13 }}>{words.desc}</p></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" disabled={busy || loading} onClick={() => { setLoading(true); setNotice(""); load().catch(() => { setLoadFailed(true); setNotice(words.failed); }).finally(() => setLoading(false)); }} style={{ minHeight: 44, padding: "10px 16px", border: "1px solid #d6dbe2", borderRadius: 999, background: "#fff", color: "#002d62", cursor: "pointer" }}>{words.retry}</button>
      <button type="button" disabled={busy || loading} onClick={() => { if (mayReplaceDraft()) setDraft(empty()); }} style={{ minHeight: 44, padding: "10px 16px", border: 0, borderRadius: 999, background: "#002d62", color: "#fff", cursor: "pointer" }}>{words.add}</button>
      </div>
    </div>
    {notice && <p role={notice === words.failed ? "alert" : "status"} aria-live={notice === words.failed ? "assertive" : "polite"} style={{ color: notice === words.failed ? "#a32626" : "#097969", fontSize: 13 }}>{notice}</p>}
    {loading && <p role="status" aria-live="polite" style={{ color: "#667085", fontSize: 13 }}>{locale === "ar" ? "جارٍ تحميل الحسابات…" : locale === "ru" ? "Загрузка аккаунтов…" : "Loading accounts…"}</p>}
    {draft && <div aria-label={words.preview} style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 18, padding: 14, border: "1px solid #e6e9ed", borderRadius: 14, background: "#fbfaf7" }}>
      <span style={{ width: 48, height: 48, display: "grid", placeItems: "center", borderRadius: 15, background: "#002d62", color: "#fff" }}><SocialPlatformIcon platform={draft.platform} size={26}/></span>
      <div style={{ minWidth: 0, flex: 1 }}><small style={{ color: "#8a6b3f" }}>{words.preview}</small><strong style={{ display: "block", overflowWrap: "anywhere" }}>{draft.displayName || platforms.find(p => p.value === draft.platform)?.label}</strong><span style={{ color: "#667085", fontSize: 13 }}>{draft.username || "@" + draft.platform}</span></div>
      <span style={{ color: draft.isVisible ? "#097969" : "#8a5b00", fontSize: 12 }}>{draft.isVisible ? words.visible : words.hidden}</span>
    </div>}
    {draft && draftHasChanges() && <p role="status" aria-live="polite" style={{ margin: "10px 0 0", color: "#8a5b00", fontSize: 12 }}>{ar ? "لديك تغييرات غير محفوظة." : ru ? "Есть несохранённые изменения." : "You have unsaved changes."}</p>}
    {draft && <form aria-label={words.title} aria-busy={busy || loading} onSubmit={save} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12, marginTop: 20, padding: 16, borderRadius: 14, background: "#f7f4ec" }}>
      <label style={{ display: "grid", gap: 6, fontSize: 13 }}>{words.platform}<span style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "8px 12px", border: "1px solid #d6dbe2", borderRadius: 10, background: "#fff" }}><span style={{ width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 9, background: "#002d62", color: "#fff" }}><SocialPlatformIcon platform={draft.platform} size={22}/></span><strong>{platforms.find(p => p.value === draft.platform)?.label}</strong></span><select disabled={busy || loading} style={inputStyle} value={draft.platform} onChange={e => { const next = e.target.value as Platform; const previousLabel = platforms.find(p => p.value === draft.platform)?.label; const nextLabel = platforms.find(p => p.value === next)?.label; const previousSuggested = suggestedProfileUrl(draft.platform, draft.username); const canReplaceName = !draft.displayName.trim() || draft.displayName === previousLabel; const canReplaceUrl = !draft.url.trim() || draft.url === previousSuggested || draft.url === platformHome[draft.platform]; const nextSuggested = suggestedProfileUrl(next, draft.username); setDraft({ ...draft, platform: next, displayName: canReplaceName ? (nextLabel ?? draft.displayName) : draft.displayName, url: canReplaceUrl ? (nextSuggested || platformHome[next]) : draft.url }); }}>{platforms.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
      <label style={{ display: "grid", gap: 6, fontSize: 13 }}>{words.name}<input disabled={busy || loading} required maxLength={80} style={inputStyle} value={draft.displayName} onChange={e => setDraft({ ...draft, displayName: e.target.value })}/></label>
      <label style={{ display: "grid", gap: 6, fontSize: 13 }}>{words.username}<input disabled={busy || loading} required maxLength={120} style={inputStyle} value={draft.username} onChange={e => { const username = e.target.value; const suggested = suggestedProfileUrl(draft.platform, username); const previousSuggested = suggestedProfileUrl(draft.platform, draft.username); setDraft({ ...draft, username, url: suggested && (!draft.url || draft.url === previousSuggested || draft.url === platformHome[draft.platform]) ? suggested : draft.url }); }}/></label>
      <label style={{ display: "grid", gap: 6, fontSize: 13 }}>{words.url}<input disabled={busy || loading} required type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={2048} pattern="https://.*" aria-describedby="social-url-guidance" style={inputStyle} value={draft.url} onChange={e => setDraft({ ...draft, url: e.target.value })}/><small id="social-url-guidance" style={{ color: "#667085", fontSize: 11 }}>{locale === "ar" ? "يمكنك تعديل الرابط المقترح يدوياً؛ تغيير المنصة لن يستبدل رابطك المخصص." : locale === "ru" ? "Вы можете изменить предложенную ссылку; смена платформы не заменит пользовательский URL." : "You can edit the suggested URL; changing platforms will preserve a custom link."}</small></label>
      <label style={{ display: "grid", gap: 6, fontSize: 13 }}>{words.order}<input disabled={busy || loading} required type="number" min={0} max={10000} step={1} inputMode="numeric" style={inputStyle} value={draft.sortOrder} onChange={e => setDraft({ ...draft, sortOrder: Number(e.target.value) })}/></label>
      <label style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 44, fontSize: 13 }}><input disabled={busy || loading} type="checkbox" checked={draft.isVisible} onChange={e => setDraft({ ...draft, isVisible: e.target.checked })}/>{words.visible}</label>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: 8 }}><button disabled={busy || loading} type="submit" style={{ minHeight: 44, padding: "10px 16px", border: 0, borderRadius: 10, background: "#002d62", color: "#fff" }}>{words.save}</button><button disabled={busy || loading} type="button" onClick={closeDraft} style={{ minHeight: 44, padding: "10px 16px", border: "1px solid #d6dbe2", borderRadius: 10, background: "#fff" }}>{words.cancel}</button></div>
    </form>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,130px),1fr))", gap: 10, marginTop: 22 }}>
      {[{ label: words.total, value: items.length }, { label: words.visibleCount, value: visibleCount }, { label: words.hiddenCount, value: hiddenCount }].map(metric => <div key={metric.label} style={{ padding: "13px 15px", border: "1px solid #e6e9ed", borderRadius: 12, background: "#fbfaf7" }}><small style={{ display: "block", color: "#667085", fontSize: 11 }}>{metric.label}</small><strong style={{ display: "block", marginTop: 4, fontSize: 22, fontVariantNumeric: "tabular-nums" }}>{metric.value}</strong></div>)}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,240px),1fr))", gap: 10, marginTop: 16 }}>
      <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#667085" }}>{words.search}<input type="search" autoComplete="off" maxLength={160} value={query} onChange={event => setQuery(event.target.value)} placeholder={words.search} style={inputStyle}/></label>
      <div role="group" aria-label={words.visibleCount + " / " + words.hiddenCount} style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: 6 }}>
        {(["all","visible","hidden"] as const).map(value => <button key={value} type="button" aria-pressed={visibilityFilter === value} onClick={() => setVisibilityFilter(value)} style={{ minHeight: 44, padding: "9px 13px", border: visibilityFilter === value ? "1px solid #002d62" : "1px solid #d6dbe2", borderRadius: 999, background: visibilityFilter === value ? "#002d620c" : "#fff", color: visibilityFilter === value ? "#002d62" : "#475467", cursor: "pointer", font: "inherit", fontSize: 12 }}>{value === "all" ? words.all : value === "visible" ? words.visibleCount : words.hiddenCount}</button>)}
      </div>
      <button type="button" disabled={!hasActiveFilters} onClick={() => { setQuery(""); setVisibilityFilter("all"); }} style={{ minHeight: 44, alignSelf: "end", padding: "9px 13px", border: "1px solid #d6dbe2", borderRadius: 999, background: "#fff", color: "#475467", font: "inherit", fontSize: 12, opacity: hasActiveFilters ? 1 : .5 }}>{words.clearFilters}</button>
    </div>
    <div role="group" aria-label={words.title + " · " + words.results} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
      <button type="button" disabled={busy || loading || !filteredItems.some(item => !item.isVisible)} onClick={() => void setFilteredVisibility(true)} style={{ minHeight: 40, padding: "8px 13px", border: "1px solid #08735b55", borderRadius: 999, background: "#08735b0b", color: "#08735b", cursor: "pointer", font: "inherit", fontSize: 12 }}>{words.showFiltered}</button>
      <button type="button" disabled={busy || loading || !filteredItems.some(item => item.isVisible)} onClick={() => void setFilteredVisibility(false)} style={{ minHeight: 40, padding: "8px 13px", border: "1px solid #d6dbe2", borderRadius: 999, background: "#fff", color: "#475467", cursor: "pointer", font: "inherit", fontSize: 12 }}>{words.hideFiltered}</button>
    </div>
    <p role="status" aria-live="polite" style={{ margin: "10px 0 0", color: "#667085", fontSize: 11 }}>{filteredItems.length} / {items.length} {words.results}</p>
    {hasActiveFilters && <p role="status" style={{ margin: "6px 0 0", color: "#8a5b00", fontSize: 11 }}>{words.reorderHint}</p>}
    <div role="list" aria-label={words.title} aria-busy={busy || loading} style={{ display: "grid", gap: 10, marginTop: 18 }}>
      {!loading && !loadFailed && items.length === 0 && <p role="status" style={{ color: "#667085", fontSize: 14 }}>{words.empty}</p>}
      {!loading && !loadFailed && items.length > 0 && filteredItems.length === 0 && <p role="status" style={{ color: "#667085", fontSize: 14 }}>{words.noMatches}</p>}
      {filteredItems.map(item => <article role="listitem" key={item.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 14, border: "1px solid #e6e9ed", borderRadius: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}><span style={{ width: 42, height: 42, flex: "0 0 auto", display: "grid", placeItems: "center", borderRadius: 13, background: "#002d62", color: "#fff" }}><SocialPlatformIcon platform={item.platform} size={22}/></span><div><strong>{item.displayName}</strong><p style={{ margin: "4px 0", color: "#667085", fontSize: 13 }}>{platforms.find(platform => platform.value === item.platform)?.label ?? item.platform} · {item.username}</p><a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={(locale === "ar" ? "فتح رابط " : locale === "ru" ? "Открыть ссылку " : "Open link for ") + item.displayName} style={{ display: "inline-block", maxWidth: "min(100%,520px)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#315b91", fontSize: 12, textDecoration: "underline", textUnderlineOffset: 3 }}>{item.url}</a><button type="button" disabled={busy || loading} onClick={() => void copySocialLink(item.url)} style={{ minHeight: 28, marginInlineStart: 7, padding: "4px 9px", border: "1px solid #d6dbe2", borderRadius: 999, background: "#fff", color: "#315b91", fontSize: 10, cursor: "pointer" }}>{words.copyLink}</button><small style={{ color: item.isVisible ? "#097969" : "#8a5b00" }}>{item.isVisible ? words.visible : words.hidden}</small></div></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><button disabled={busy || loading || hasActiveFilters || orderedItems.findIndex(x=>x.id===item.id)===0} type="button" aria-label={words.moveUp} title={words.moveUp} onClick={() => move(item,-1)} style={{ minHeight: 40, minWidth: 40, borderRadius: 9 }}>↑</button><button disabled={busy || loading || hasActiveFilters || items.slice().sort((a,b)=>a.sortOrder-b.sortOrder || a.displayName.localeCompare(b.displayName)).findIndex(x=>x.id===item.id)===items.length-1} type="button" aria-label={words.moveDown} title={words.moveDown} onClick={() => move(item,1)} style={{ minHeight: 40, minWidth: 40, borderRadius: 9 }}>↓</button><button disabled={busy || loading} type="button" onClick={() => { if (mayReplaceDraft()) setDraft({ ...item }); }} style={{ minHeight: 40, padding: "8px 12px", borderRadius: 9 }}>{words.edit}</button><button disabled={busy || loading} type="button" onClick={() => toggle(item)} style={{ minHeight: 40, padding: "8px 12px", borderRadius: 9 }}>{item.isVisible ? words.hide : words.show}</button><button disabled={busy || loading} type="button" onClick={() => remove(item)} style={{ minHeight: 40, padding: "8px 12px", borderRadius: 9 }}>{words.remove}</button></div>
      </article>)}
    </div>
  </section>;
}
