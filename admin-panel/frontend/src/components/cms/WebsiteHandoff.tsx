"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";

interface WebsiteUpload {
  id: string;
  fileName: string;
  size: number;
  uploadedAt: string;
}

const maxArchiveSize = 50 * 1024 * 1024;

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function WebsiteHandoff() {
  const { showToast } = useToast();
  const [uploads, setUploads] = useState<WebsiteUpload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");

  const loadUploads = useCallback(async () => {
    const response = await fetch("/api/website-handoff");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not load website source files.");
    }
    setUploads(data.uploads || []);
  }, []);

  useEffect(() => {
    loadUploads()
      .catch((loadError: unknown) => {
        const message = loadError instanceof Error ? loadError.message : "Could not load website source files.";
        setError(message);
      })
      .finally(() => setIsLoading(false));
  }, [loadUploads]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setError("");

    if (!file.name.toLowerCase().endsWith(".zip")) {
      setError("Upload a ZIP archive of the public website project.");
      input.value = "";
      return;
    }
    if (file.size > maxArchiveSize) {
      setError("The ZIP archive must be 50 MB or smaller.");
      input.value = "";
      return;
    }

    setIsUploading(true);
    try {
      const response = await fetch(
        `/api/website-handoff/upload?filename=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/zip" },
          body: file,
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Website source upload failed.");
      }

      await loadUploads();
      showToast("Website source received", `${file.name} is saved in the admin server folder.`, "success");
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Website source upload failed.";
      setError(message);
      showToast("Upload failed", message, "error");
    } finally {
      setIsUploading(false);
      input.value = "";
    }
  };

  const handleDelete = async (upload: WebsiteUpload) => {
    if (!window.confirm(`Delete ${upload.fileName} from the admin server?`)) return;
    setError("");
    try {
      const response = await fetch(`/api/website-handoff/${upload.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not delete the website source file.");
      }
      setUploads((current) => current.filter((item) => item.id !== upload.id));
      showToast("Source file deleted", upload.fileName, "success");
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : "Could not delete the website source file.";
      setError(message);
      showToast("Delete failed", message, "error");
    }
  };

  return (
    <section className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Website handoff</p>
        <h1 className="mt-1 font-headline text-2xl font-extrabold text-charcoal-accent">
          Public website source files
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-variant">
          Upload a ZIP of your public website project here so it can be reviewed and updated separately
          from this admin panel.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-border-clean bg-surface-card p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined rounded-xl bg-gold-subtle p-2 text-secondary">folder_zip</span>
            <div>
              <h2 className="font-headline text-base font-bold text-charcoal-accent">Add website project</h2>
              <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                Select a ZIP archive up to 50 MB. It will be stored on this admin server without being
                extracted or executed.
              </p>
            </div>
          </div>
          <label className="mt-5 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-clean bg-surface-subtle p-5 text-center transition-colors hover:border-secondary">
            <span className="material-symbols-outlined text-3xl text-secondary">upload_file</span>
            <span className="mt-2 text-sm font-bold text-charcoal-accent">
              {isUploading ? "Uploading website project..." : "Choose a website ZIP archive"}
            </span>
            <span className="mt-1 text-xs text-outline">ZIP only · 50 MB maximum</span>
            <input
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              disabled={isUploading}
              onChange={handleUpload}
            />
          </label>
          <p className="mt-4 text-xs leading-5 text-outline">
            Before uploading, remove <code>.env</code> files, passwords, API keys, and <code>node_modules</code>.
            Uploads stay on this server and are not published to your live website.
          </p>
        </div>

        <aside className="rounded-2xl border border-status-alert/20 bg-status-alert-bg p-5">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-status-alert">info</span>
            <div>
              <h2 className="font-headline text-sm font-bold text-charcoal-accent">Publishing is not connected</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-variant">
                This folder is a secure handoff for your website source. Uploading files does not deploy or
                change the public website. Once its source or publishing service is available, changes can be
                made and connected.
              </p>
              <p className="mt-3 text-xs font-medium text-on-surface-variant">
                Server folder: <code>backend/uploads/website-handoff</code>
              </p>
            </div>
          </div>
        </aside>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-status-alert/30 bg-status-alert-bg px-4 py-3 text-sm text-status-alert">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border-clean bg-surface-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border-clean px-5 py-4">
          <div>
            <h2 className="font-headline text-base font-bold text-charcoal-accent">Uploaded website projects</h2>
            <p className="mt-1 text-xs text-outline">Files are private to signed-in administrators.</p>
          </div>
          <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-bold text-on-surface-variant">
            {uploads.length} {uploads.length === 1 ? "file" : "files"}
          </span>
        </div>
        {isLoading ? (
          <p className="px-5 py-8 text-sm text-outline">Loading uploaded files...</p>
        ) : uploads.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <span className="material-symbols-outlined text-3xl text-outline">folder_open</span>
            <p className="mt-2 text-sm font-semibold text-charcoal-accent">No website projects uploaded yet</p>
            <p className="mt-1 text-xs text-outline">Your website ZIP will appear here after upload.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border-clean">
            {uploads.map((upload) => (
              <li key={upload.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="material-symbols-outlined text-secondary">inventory_2</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-charcoal-accent">{upload.fileName}</p>
                    <p className="mt-1 text-xs text-outline">
                      {formatFileSize(upload.size)} · {new Date(upload.uploadedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(upload)}
                  className="rounded-lg px-3 py-2 text-xs font-bold text-status-alert hover:bg-status-alert-bg"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
