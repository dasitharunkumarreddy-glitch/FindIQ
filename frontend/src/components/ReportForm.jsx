import { useEffect, useRef, useState } from "react";
import { CalendarDays, LoaderCircle, CheckCircle2, AlertTriangle, UploadCloud, Image as ImageIcon, Replace, Trash2 } from "lucide-react";
import { createItem } from "../services/api";

const categories = ["Electronics", "ID Cards", "Wallets", "Books", "Accessories", "Keys", "Bags", "Clothing", "Other"];
const initialState = { itemName: "", category: "", description: "", color: "", brand: "", location: "", eventDate: "" };

export default function ReportForm({ reportType, onSuccess }) {
  const [form, setForm] = useState(initialState);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [publicPhoto, setPublicPhoto] = useState(false);
  const [privateDetails, setPrivateDetails] = useState("");
  const [cloudAiConsent, setCloudAiConsent] = useState(false);
  const fileInputRef = useRef(null);
  const isLost = reportType === "lost";

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const clearImage = () => {
    setImage(null);
    setPreviewUrl("");
    setErrors((current) => ({ ...current, image: undefined }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const selectImage = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrors((current) => ({ ...current, image: "Only JPEG, PNG and WebP images are supported." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((current) => ({ ...current, image: "Image exceeds the 5 MB maximum." }));
      return;
    }
    setErrors((current) => ({ ...current, image: undefined }));
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setImage(file);
  };

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.itemName.trim()) next.itemName = "Item name is required.";
    if (!form.category) next.category = "Choose a category.";
    if (!form.description.trim()) next.description = "Add a useful description.";
    if (!form.location.trim()) next.location = `Enter the ${isLost ? "last known" : "found"} location.`;
    if (!form.eventDate) next.eventDate = "Choose the date and time.";
    else if (Number.isNaN(new Date(form.eventDate).getTime())) next.eventDate = "Enter a valid date and time.";
    if (errors.image) next.image = errors.image;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setNotice(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      await createItem({
        reportType,
        itemName: form.itemName.trim(),
        category: form.category,
        description: form.description.trim(),
        color: form.color.trim(),
        brand: form.brand.trim(),
        location: form.location.trim(),
        eventDate: new Date(form.eventDate).toISOString(),
        image,
        imageVisibility: isLost && publicPhoto ? "public" : "private",
        privateDistinguishingDetails: isLost ? "" : privateDetails,
        cloudAiConsent,
      });
      setNotice({ type: "success", text: `${isLost ? "Lost" : "Found"} item reported successfully.` });
      setForm(initialState);
      clearImage();
      setPublicPhoto(false);
      setPrivateDetails("");
      setCloudAiConsent(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = "mt-2 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/10";
  const labelClass = "text-sm font-semibold text-slate-300";

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-slate-700/70 bg-slate-800/70 p-5 shadow-xl shadow-slate-950/10 md:p-7">
      {notice && (
        <div className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${notice.type === "success" ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : "border-red-400/20 bg-red-400/10 text-red-300"}`} role="alert">
          {notice.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          {notice.text}
        </div>
      )}
      <div className="mb-6">
        <label className={labelClass} htmlFor="item-image">Item photograph</label>
        <p className="mt-1 text-xs text-slate-500">{isLost ? "A previous photograph can improve future AI matching." : "A photograph is strongly encouraged, but remains optional."}</p>
        <input
          ref={fileInputRef}
          id="item-image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => selectImage(event.target.files?.[0])}
        />
        {image && previewUrl ? (
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-700 bg-slate-950/30">
            <img src={previewUrl} alt="Selected item preview" className="h-56 w-full object-contain" />
            <div className="flex flex-col gap-3 border-t border-slate-700 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <ImageIcon className="h-5 w-5 shrink-0 text-indigo-300" />
                <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-200">{image.name}</p><p className="text-xs text-slate-500">{(image.size / 1024 / 1024).toFixed(2)} MB</p></div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"><Replace className="h-3.5 w-3.5" />Replace</button>
                <button type="button" onClick={clearImage} className="inline-flex items-center gap-2 rounded-lg border border-red-400/20 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-400/10"><Trash2 className="h-3.5 w-3.5" />Remove</button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") fileInputRef.current?.click(); }}
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
            onDrop={(event) => {
              event.preventDefault();
              setDragActive(false);
              selectImage(event.dataTransfer.files?.[0]);
            }}
            className={`mt-3 flex w-full flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition ${dragActive ? "border-indigo-400 bg-indigo-400/10" : "border-slate-700 bg-slate-950/30 hover:border-slate-600"}`}
          >
            <UploadCloud className={`h-8 w-8 ${dragActive ? "text-indigo-300" : "text-slate-500"}`} />
            <span className="mt-3 text-sm font-bold text-slate-200">Drop a JPEG, PNG or WebP image</span>
            <span className="mt-1 text-xs text-slate-500">or click to browse • Maximum 5 MB • One image</span>
          </button>
        )}
        {errors.image && <p className="mt-1.5 text-xs text-red-400">{errors.image}</p>}
        {isLost && (
          <label className="mt-3 flex items-start gap-3 rounded-xl border border-slate-700/70 px-4 py-3">
            <input type="checkbox" checked={publicPhoto} onChange={(event) => setPublicPhoto(event.target.checked)} className="mt-0.5 h-4 w-4 accent-indigo-500" />
            <span className="text-xs leading-relaxed text-slate-400">Allow this lost-item photo to be visible on the local prototype. This is not available for found-item reports.</span>
          </label>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-500">Privacy: do not upload readable identification numbers, addresses, faces, financial information or other sensitive details. Image metadata is removed, but visible information in the photograph is not redacted.</p>
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-indigo-400/20 bg-indigo-400/5 px-4 py-3">
          <input type="checkbox" checked={cloudAiConsent} onChange={(event) => setCloudAiConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-indigo-500" />
          <span className="text-xs leading-relaxed text-slate-300">I consent to sending this report&apos;s non-sensitive description and eligible photograph to Google Gemini for AI matching. This is optional; without consent, FindIQ uses labeled structured matching. Do not consent for sensitive images. ID-card report photos are never sent.</span>
        </label>
        {!isLost && (
          <div className="mt-4">
            <label className={labelClass} htmlFor="privateDetails">Private distinguishing details</label>
            <textarea id="privateDetails" value={privateDetails} onChange={(event) => setPrivateDetails(event.target.value)} maxLength={1000} rows={3} placeholder="e.g. A small scratch on the bottom of the case or a particular sticker." className={`${fieldClass} resize-none`} />
            <p className="mt-1.5 text-xs text-slate-500">Optional. This private evidence is used for ownership verification and is not publicly displayed.</p>
          </div>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="itemName">Item name *</label>
          <input id="itemName" name="itemName" value={form.itemName} onChange={update} placeholder="e.g. Silver laptop" className={fieldClass} maxLength={100} />
          {errors.itemName && <p className="mt-1.5 text-xs text-red-400">{errors.itemName}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="category">Category *</label>
          <select id="category" name="category" value={form.category} onChange={update} className={fieldClass}>
            <option value="">Select category</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          {errors.category && <p className="mt-1.5 text-xs text-red-400">{errors.category}</p>}
        </div>
        <div className="md:col-span-2">
          <label className={labelClass} htmlFor="description">Description *</label>
          <textarea id="description" name="description" value={form.description} onChange={update} rows={4} maxLength={1000} placeholder="Describe visible details such as size, markings or condition." className={`${fieldClass} resize-none`} />
          <p className="mt-1.5 text-xs text-slate-500">Avoid private ownership details or identification numbers.</p>
          {errors.description && <p className="mt-1.5 text-xs text-red-400">{errors.description}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="color">Colour</label>
          <input id="color" name="color" value={form.color} onChange={update} placeholder="e.g. Black" className={fieldClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="brand">Brand</label>
          <input id="brand" name="brand" value={form.brand} onChange={update} placeholder="e.g. Dell, Casio" className={fieldClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="location">{isLost ? "Last known location" : "Location found"} *</label>
          <input id="location" name="location" value={form.location} onChange={update} placeholder="e.g. Central Library, 2nd floor" className={fieldClass} />
          {errors.location && <p className="mt-1.5 text-xs text-red-400">{errors.location}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="eventDate">Date and time *</label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input id="eventDate" name="eventDate" type="datetime-local" value={form.eventDate} onChange={update} className={`${fieldClass} pl-11`} />
          </div>
          {errors.eventDate && <p className="mt-1.5 text-xs text-red-400">{errors.eventDate}</p>}
        </div>
      </div>
      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-700/60 pt-5 sm:flex-row sm:justify-end">
        <button type="button" disabled={submitting} onClick={() => { setForm(initialState); setErrors({}); setNotice(null); clearImage(); setPublicPhoto(false); setPrivateDetails(""); setCloudAiConsent(false); }} className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50">Clear form</button>
        <button type="submit" disabled={submitting} className="inline-flex min-w-44 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60">
          {submitting ? <><LoaderCircle className="h-4 w-4 animate-spin" />Uploading & processing...</> : `Submit ${isLost ? "Lost" : "Found"} Report`}
        </button>
      </div>
    </form>
  );
}
